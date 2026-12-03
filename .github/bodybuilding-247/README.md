# Bodybuilding 247 video generator

Generates a vertical narrated Reel about rest between sets. Six original eight-second gym clips are generated with Runway, followed by narration and caption rendering with FFmpeg. The game files and its workflows are independent of this tool.

Add a real Runway Dev project key as the repository Actions secret `RUNWAYML_API_SECRET`. Never put the key in source files. The key's project needs sufficient API credits; these are separate from Runway web app credits.

Open Actions > Bodybuilding 247 Video > Run workflow. Download the **Bodybuilding-247-Video** artifact after it completes. Generation can take several minutes per scene. Each new run generates billable media. Do not rerun a job to check its progress.

The first generation starts when `start-rest-between-sets.txt` is added. Later runs are manual. There is no recurring schedule or Facebook publishing.

If generation fails, the **Bodybuilding-247-Progress** artifact contains completed media and `tasks.json`. Inspect the recorded task before submitting another generation. The script reuses saved task IDs and downloaded assets when run with that output folder; a fresh GitHub run does not automatically download prior artifacts.

Local use: `npm ci`, then `npm run check`, then `npm run generate`. Node 22+, FFmpeg and a server environment variable named `RUNWAYML_API_SECRET` are required. Output files stay outside Git. Captions use proportional timing within each scene, rather than word-level speech alignment.
