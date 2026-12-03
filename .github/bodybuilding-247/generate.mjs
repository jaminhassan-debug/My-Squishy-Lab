import RunwayML, { TaskFailedError, TaskTimedOutError } from '@runwayml/sdk';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.env.VIDEO_OUTPUT_DIR || path.join(root, 'output'));
const scenes = JSON.parse(await readFile(path.join(root, 'scenes.json'), 'utf8'));
if (scenes.length !== 6 || scenes.some(s => !s.prompt || s.prompt.length > 1000 || !s.narration || s.narration.length > 1000)) {
  throw new Error('Expected six scenes with valid prompts and narration.');
}
if (process.argv.includes('--check')) {
  console.log(`Validated ${scenes.length} scenes; ${scenes.map(s => s.narration).join(' ').split(/\s+/).length} narration words.`);
  process.exit(0);
}
await mkdir(out, { recursive: true });
const checkpointPath = path.join(out, 'tasks.json');
let checkpoint = existsSync(checkpointPath) ? JSON.parse(await readFile(checkpointPath, 'utf8')) : {};
const save = () => writeFile(checkpointPath, JSON.stringify(checkpoint, null, 2));
function command(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${program} failed: ${result.error?.message || result.stderr?.slice(-1800)}`);
  return result.stdout.trim();
}
function duration(file) {
  const result = Number(command('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file]));
  if (!Number.isFinite(result) || result <= 0) throw new Error('Invalid media duration.');
  return result;
}
async function download(url, destination) {
  if (!url?.startsWith('https://')) throw new Error('No valid generated media URL returned.');
  const response = await fetch(url, { signal: AbortSignal.timeout(180000) });
  if (!response.ok) throw new Error(`Media download failed (${response.status}).`);
  await writeFile(destination, Buffer.from(await response.arrayBuffer()));
  if ((await stat(destination)).size < 100) throw new Error('Empty generated media.');
}
function assTime(seconds) {
  const c = Math.round(seconds * 100);
  return `${Math.floor(c/360000)}:${String(Math.floor(c/6000)%60).padStart(2,'0')}:${String(Math.floor(c/100)%60).padStart(2,'0')}.${String(c%100).padStart(2,'0')}`;
}
function subtitles(text, seconds) {
  const words = text.split(/\s+/);
  const header = `[Script Info]\nScriptType: v4.00+\nPlayResX: 720\nPlayResY: 1280\nWrapStyle: 0\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Caption,DejaVu Sans,42,&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,3,1,2,52,52,215,1\nStyle: Brand,DejaVu Sans,25,&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,-1,0,0,0,100,100,1,0,1,2,0,8,50,50,100,1\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;
  let events = `Dialogue: 0,0:00:00.00,${assTime(seconds)},Brand,,0,0,0,,BODYBUILDING 247\n`;
  for (let i = 0; i < words.length; i += 6) {
    const start = seconds * i / words.length;
    const end = seconds * Math.min(i + 6, words.length) / words.length;
    const text = words.slice(i, i+6).join(' ').replace(/[{}\\]/g, '');
    events += `Dialogue: 1,${assTime(start)},${assTime(end)},Caption,,0,0,0,,${text}\n`;
  }
  return header + events;
}

try {
  if (!process.argv.includes('--render-only')) {
    const secret = process.env.RUNWAYML_API_SECRET?.trim();
    if (!secret) throw new Error('Missing GitHub Actions secret RUNWAYML_API_SECRET.');
    if (secret === 'key_123456789012345678901234567890') throw new Error('The saved secret is the example key. Replace it with a real Runway Dev project key.');
    const client = new RunwayML({ apiKey: secret, maxRetries: 0 });
    const account = await client.organization.retrieve();
    console.log('Runway authentication and credit check succeeded.');
    if (account.creditBalance < 650 && Object.keys(checkpoint).length === 0) throw new Error('Fewer than 650 credits available. Stopped before generating the six-scene video.');
    async function getAsset(key, create, destination) {
      if (existsSync(destination) && (await stat(destination)).size > 100) return;
      let task;
      if (checkpoint[key]) {
        console.log(`Resuming saved task ${checkpoint[key]}.`);
        task = await client.tasks.retrieve(checkpoint[key]).waitForTaskOutput({ timeout: 1200000 });
      } else {
        const request = create();
        const finished = request.waitForTaskOutput({ timeout: 1200000 });
        // Persist the ID as soon as task creation succeeds, before waiting for completion.
        void request.then(async value => { checkpoint[key] = value.id; await save(); }).catch(() => {});
        task = await finished;
        checkpoint[key] = task.id;
        await save();
      }
      await download(task.output?.[0], destination);
    }
    for (let i = 0; i < scenes.length; i++) {
      const n = i + 1;
      console.log(`Generating scene ${n} of ${scenes.length}.`);
      await getAsset(`video-${n}`, () => client.textToVideo.create({ model: 'gen4.5', promptText: scenes[i].prompt, ratio: '720:1280', duration: 8 }), path.join(out, `video-${n}.mp4`));
      await getAsset(`voice-${n}`, () => client.textToSpeech.create({ model: 'eleven_multilingual_v2', promptText: scenes[i].narration, voice: { type: 'runway-preset', presetId: 'James' } }), path.join(out, `voice-${n}.mp3`));
    }
  }
  console.log('Rendering captioned Reel.');
  const segments = [];
  for (let i = 0; i < scenes.length; i++) {
    const n = i + 1;
    const video = path.join(out, `video-${n}.mp4`);
    const audio = path.join(out, `voice-${n}.mp3`);
    const seconds = duration(audio) + 0.20;
    const ass = path.join(out, `captions-${n}.ass`);
    await writeFile(ass, subtitles(scenes[i].narration, seconds));
    const clipSeconds = duration(video);
    const timing = seconds / clipSeconds;
    const segment = path.join(out, `segment-${n}.mp4`);
    command('ffmpeg', ['-y', '-v', 'error', '-i', video, '-i', audio,
      '-vf', `setpts=${timing}*PTS,scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,setsar=1,fps=30,ass=${ass}`,
      '-af', 'apad=pad_dur=0.20', '-t', String(seconds), '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', segment]);
    segments.push(segment);
  }
  const concat = path.join(out, 'concat.txt');
  await writeFile(concat, segments.map(p => `file '${p}'`).join('\n'));
  const final = path.join(out, 'Bodybuilding_247_Rest_Between_Sets.mp4');
  command('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', concat, '-c', 'copy', '-movflags', '+faststart', final]);
  const seconds = duration(final);
  await writeFile(path.join(out, 'narration.txt'), scenes.map(s => s.narration).join('\n\n'));
  await writeFile(path.join(out, 'sources.txt'), 'Singer et al. (2024), Give it a rest: a systematic review with Bayesian meta-analysis on the effect of inter-set rest interval duration on muscle hypertrophy. Frontiers in Sports and Active Living. DOI: 10.3389/fspor.2024.1429789\nhttps://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2024.1429789/full\nVisuals and narration are AI-generated. Captions are timed proportionally within each narrated scene.\n');
  console.log(`Finished ${seconds.toFixed(1)}-second vertical MP4 with narration and captions.`);
  if (process.env.GITHUB_STEP_SUMMARY) await writeFile(process.env.GITHUB_STEP_SUMMARY, `## Bodybuilding 247 video ready\n\nDownload **Bodybuilding-247-Video** from this run's Artifacts section.\n\nVertical 720 x 1280 MP4, ${seconds.toFixed(1)} seconds, narrated with burned-in captions. AI-generated illustrative gym scenes.\n`, { flag: 'a' });
} catch (error) {
  if (error instanceof TaskFailedError || error instanceof TaskTimedOutError) {
    console.error(`Runway task ${error.taskDetails?.id}: ${error.taskDetails?.failureCode || error.name}`);
    console.error(String(error.taskDetails?.failure || 'Task did not complete. Use the saved task ID to inspect it before retrying.'));
  } else if (error?.status) {
    console.error(`Runway request failed (HTTP ${error.status}). Check the project key, access and credit balance. No automatic generation retry was submitted.`);
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
}
