(() => {
'use strict';
const M=globalThis.SquishyHubModel,$=id=>document.getElementById(id),stage=$('stage'),panel=$('panel'),world=$('world'),pip=$('pip'),cube=$('demo-cube');
const KEY='squishylab.scene02.v1',positions={star:'0% 0%',blob:'50% 0%',bear:'100% 0%',cloud:'0% 100%',cube:'50% 100%',heart:'100% 100%'};
const profileStore=globalThis.SquishyProfileStore?.create({key:KEY});let readyPromise=Promise.resolve(),lastStorageError='';
let state=M.empty(),memoryOnly=false,readFailure=false,previousFocus,lock=false,blinkTimer,delightTimer,releaseTimer,playContext=null;
try{const raw=localStorage.getItem(KEY);if(raw)state=M.normalize(JSON.parse(raw))}catch{memoryOnly=true;readFailure=true}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const announce=text=>$('status').textContent=text;
function motion(){stage.classList.toggle('quiet',state.settings.quiet||reduced.matches);$('quiet').setAttribute('aria-pressed',String(state.settings.quiet));$('quiet').textContent=state.settings.quiet?'Quiet mode: on':'Quiet mode: off'}
let checkpointQueue=Promise.resolve();
function checkpoint(next){const perform=async()=>{await readyPromise;next??=state;state=next;if(readFailure){announce('Stored data could not be read. Your original data is kept.');return false}try{const raw=profileStore?await profileStore.read():localStorage.getItem(KEY),prior=raw?JSON.parse(raw):null;next.profileRevision=Math.max(state.profileRevision||0,prior?.profileRevision||0,next.profileRevision||0)+1;const data=M.serialize(next);if(profileStore)await profileStore.write(data,{expected:raw});else localStorage.setItem(KEY,data);memoryOnly=false;lastStorageError='';return true}catch(error){memoryOnly=true;lastStorageError=profileStore?.errorMessage(error)||error.message||'Storage is unavailable.';announce(lastStorageError);return false}};const task=()=>profileStore?profileStore.lock(perform):perform();const result=checkpointQueue.catch(()=>{}).then(task);checkpointQueue=result;return result}

function artwork(el,toy){if(toy?.recipe&&globalThis.SquishyCollectionArt){el.replaceChildren();el.classList.remove('placeholder');SquishyCollectionArt.attach(el,toy);return}el.replaceChildren();el.style.backgroundImage='';el.classList.remove('placeholder');if(toy?.thumbnail&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(toy.thumbnail)&&toy.thumbnail.length<2000000){const img=document.createElement('img');img.src=toy.thumbnail;img.alt='';el.append(img)}else if(!toy){return}else{el.classList.add('placeholder');el.textContent=toy.name+' · preview unavailable'}}
function refresh(){const c=M.displayed(state);$('latest_toy').hidden=!c;$('change_squishy').hidden=!c;stage.classList.toggle('has-saved-toy',!!c);if(c)artwork($('latest-art'),c);$('latest_toy').setAttribute('aria-label',c?'Squish '+c.name:'Squish your saved toy');$('requests').hidden=false;$('decorate').hidden=!M.unlocked(state);const slots=$('cabinet-toys');slots.replaceChildren();[...state.creations].sort((a,b)=>(Number(b.savedAt)||0)-(Number(a.savedAt)||0)).slice(0,6).forEach(c=>{const t=document.createElement('div');t.className='cabinet-toy';artwork(t,c);slots.append(t)});motion()}
function release(){clearTimeout(releaseTimer);cube.classList.remove('pressed')}
function close(){release();panel.hidden=true;$('scrim').hidden=true;world.inert=false;world.removeAttribute('aria-hidden');lock=false;stage.classList.remove('paused');previousFocus?.focus();scheduleBlink()}
function open(title,copy,mode='notice'){
  release();clearTimeout(blinkTimer);pip.classList.remove('blink');if(panel.hidden)previousFocus=document.activeElement;
  panel.hidden=false;$('scrim').hidden=false;world.inert=true;world.setAttribute('aria-hidden','true');stage.classList.add('paused');panel.dataset.mode=mode;$('close-panel').textContent=mode==='draft_choice'?'Back':'Return to workshop';
  $('panel-title').textContent=title;$('panel-copy').textContent=copy;$('panel-actions').replaceChildren();$('collection').replaceChildren();$('page-label').textContent='';cube.hidden=true;$('auto-squeeze').hidden=true;
  $('close-panel').focus();
}
function action(label,fn){const b=document.createElement('button');b.className='plain';b.textContent=label;b.addEventListener('click',fn);$('panel-actions').append(b);return b}
function missing(scene,context){open('Ready for the next scene','Scene '+scene+' is specified in the blueprint. Connect its renderer to this route to continue. Your workshop state is kept.');announce('Scene '+scene+' route prepared')}
async function route(scene,context={}){
 if(lock)return;lock=true;await checkpoint();release();
 const detail={from:'02',scene,context:structuredClone(context),durable:!memoryOnly};
 const handled=!window.dispatchEvent(new CustomEvent('squishylab:navigate',{detail,cancelable:true}));
 if(handled){lock=false;return}
 lock=false;
 if(scene==='01'){if(memoryOnly&&Object.keys(state.drafts).length){open('Your squishy is safe here','Storage is unavailable. Stay in this workshop to keep your unfinished squishy in this session. Try again to save before going Home.');action('Retry Home',()=>route('01'));return}window.location.href='scene_01/preview.html';return}
 if(scene==='09'){showSquish(context);return}
 if(scene==='11'){showShelf();return}
 missing(scene,context);
}
async function newDraft(){await readyPromise;if(lock)return;lock=true;const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);await checkpoint(M.fresh(state,'draft-'+uid(),'creation-'+uid(),Math.floor(Math.random()*2147483647)));refresh();close();return route('03',{draftId:state.activeDraftId})}
function make(){const draft=state.drafts[state.activeDraftId];if(draft&&!draft.savedCreationId){open('Continue your squishy?','Resume your unfinished creation, or start a new one. Your previous draft will be kept.','draft_choice');action('Resume',async()=>{close();await route(draft.lastSafeStep,{draftId:draft.id})});action('New squishy',newDraft)}else newDraft()}
function squish(id){try{playContext=M.squishContext(state,id);if(!playContext){open('Let’s make your first squishy','Choose a mould and create a squishy. After you save it, you can play with it here.');action('Make a squishy',()=>{close();make()});return}route('09',playContext)}catch(e){open('Let’s try that again',e.message);action('Retry',()=>squish(id));action('Return to workshop',close)}}
function showSquish(context){const toy=state.creations.find(c=>c.id===context.creationId);if(!toy){open('Let’s make a squishy','Your saved squishy will appear here after you create one.');return}open(toy.name,'Press and hold, then release. This is a 2D response preview of your saved squishy.');artwork($('demo-art'),toy);cube.hidden=false;$('auto-squeeze').hidden=false;announce('Playing saved creation '+toy.name)}
function showShelf(){if(window.SquishyLabScene11){close();window.SquishyLabScene11.enter({from:'02'});return}open('My shelf',state.creations.length?'Choose one of your saved squishies.':'Your shelf is empty. Make your first squishy and save its photo to put it here.');if(!state.creations.length){action('Make a squishy',()=>{close();make()});return}let page=0;const draw=()=>{const list=$('collection');list.replaceChildren();[...state.creations].sort((a,b)=>(Number(b.savedAt)||0)-(Number(a.savedAt)||0)).slice(page*6,page*6+6).forEach(c=>{const b=document.createElement('button');b.className='saved-toy';const art=document.createElement('div');art.className='art';artwork(art,c);const name=document.createElement('span');name.textContent=c.name;b.append(art,name);b.addEventListener('click',()=>{close();squish(c.id)});list.append(b)});$('page-label').textContent='Page '+(page+1)+' of '+Math.ceil(state.creations.length/6)};draw();if(state.creations.length>6){action('Previous page',()=>{page=Math.max(0,page-1);draw()});action('Next page',()=>{page=Math.min(Math.ceil(state.creations.length/6)-1,page+1);draw()})}}
function requests(){
 const model=globalThis.SquishyScene12Model;
 if(!model)return;
 const board=model.board(state),count=board.filter(card=>card.status==='Gift delivered').length;
 open('Friends',count+' of '+board.length+' gifts delivered. Pick a friend’s idea or give them a squishy from your shelf.','friends');
 const list=$('panel-actions'),pageSize=3;
 let page=Math.max(0,Math.floor(board.findIndex(card=>card.status==='Gift ready'||card.status==='In progress')/pageSize));
 function draw(){
  list.replaceChildren();
  const cards=document.createElement('div');
  cards.className='friends-cards';
  for(const card of board.slice(page*pageSize,(page+1)*pageSize)){
   const button=document.createElement('button');
   button.className='plain friends-card';
   const portrait=document.createElement('span'),swatch=document.createElement('i'),title=document.createElement('strong'),idea=document.createElement('span'),status=document.createElement('small');
   portrait.className='friend-portrait';
   portrait.dataset.friend=card.friendId;
   portrait.setAttribute('aria-hidden','true');
   swatch.style.background=SquishyScene04Model.palette[card.colourId];
   swatch.setAttribute('aria-hidden','true');
   title.textContent=card.name;
   idea.textContent=card.colourId[0].toUpperCase()+card.colourId.slice(1)+' '+card.shapeId;
   status.textContent=card.status;
   button.append(portrait,swatch,title,idea,status);
   button.addEventListener('click',()=>{close();route('12',{catalogueId:card.id})});
   cards.append(button);
  }
  list.append(cards);
  if(page>0)action('Previous',()=>{page--;draw();$('panel-actions').querySelector('button')?.focus();});
  if((page+1)*pageSize<board.length)action('More friends',()=>{page++;draw();$('panel-actions').querySelector('button')?.focus();});
 }
 draw();
}
async function startWeeklyRecipe(idea){
 if(lock)return;
 lock=true;
 const id=crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
 const next=SquishyScene03Model.select(M.fresh(state,'draft-'+id,'creation-'+id,Math.floor(Math.random()*2147483647)),idea.shape).state;
 const recipe=next.drafts[next.activeDraftId].recipe;
 recipe.colourIds=[idea.colour];
 await checkpoint(next);
 refresh();
 close();
 await route('03',{draftId:next.activeDraftId});
}
function dailyWorkshop(message=''){
 const daily=SquishyDailyWorkshop,progress=daily.summary(state);
 open('Daily Workshop',message||'Collect coins when you visit and try a new recipe each week.','daily');
 const actions=$('panel-actions'),art=document.createElement('img');
 art.className='daily-art';
 art.src='assets/daily/workshop.jpg';
 art.alt='';
 actions.append(art);
 if(message.includes('coins added')&&!state.settings.quiet&&!reduced.matches){
  const sparks=document.createElement('div');
  sparks.className='daily-sparks';
  sparks.setAttribute('aria-hidden','true');
  for(let i=0;i<8;i++){
   const spark=document.createElement('span');
   const angle=i*Math.PI/4;
   spark.style.setProperty('--dx',Math.round(Math.cos(angle)*85)+'px');
   spark.style.setProperty('--dy',Math.round(Math.sin(angle)*45)+'px');
   spark.textContent='✦';
   sparks.append(spark);
  }
  actions.append(sparks);
  sparks.addEventListener('animationend',()=>sparks.remove(),{once:true});
 }
 const heading=document.createElement('strong'),detail=document.createElement('p');
 heading.textContent='This week · '+progress.idea.name;
 detail.textContent='Save a '+progress.idea.colour+' '+(SquishyDumplings.get(progress.idea.shape)?'dumpling':progress.idea.shape)+' to earn '+daily.weeklyCoins+' coins.';
 actions.append(heading,detail);
 function claim(kind){
  return async()=>{
   if(lock)return;
   const messageToken=panel.dataset.mode;
   lock=true;
   const result=await SquishyScene10Storage.browser(window.SquishyLabHub).transact(snapshot=>daily.claim(snapshot,kind));
   lock=false;
   if(panel.hidden||panel.dataset.mode!==messageToken)return;
   if(result.durable&&result.coins)window.SquishyAudio?.play('reward');
   dailyWorkshop(result.durable?(result.coins?result.coins+' coins added. Balance: '+(state.profile.wallet||0)+'.':'This reward has already been collected.'):'The reward could not be saved. Try again.');
  };
 }
 if(progress.dailyAvailable)action('Claim '+daily.dailyCoins+' daily coins',claim('daily'));
 else{const status=document.createElement('small');status.textContent='Daily coins collected';actions.append(status);}
 if(progress.weeklyAvailable)action('Claim '+daily.weeklyCoins+' recipe coins',claim('weekly'));
 else if(state.profile.workshopRewards?.weeklyDay===progress.week){const status=document.createElement('small');status.textContent='Weekly recipe reward collected';actions.append(status);}
 else action('Make '+progress.idea.name,()=>startWeeklyRecipe(progress.idea));action('Challenges & collection goals',()=>challengeBoard());
}
function challengeBoard(message=''){
 const model=SquishyChallenges,board=model.summary(state);open('Workshop Challenges',message||'Try a little goal, save your creations, then collect your coins. Daily goals change each day.','challenges');
 const container=document.createElement('section');container.className='challenge-board';
 const header=document.createElement('div');header.className='challenge-heading';const balance=document.createElement('p');balance.textContent='Your balance: '+(state.profile.wallet||0)+' coins';header.append(balance);container.append(header);
 for(const [title,tasks]of [['Today’s challenges',board.daily],['Collection goals',board.collection]]){
  const heading=document.createElement('h3');heading.textContent=title;container.append(heading);const cards=document.createElement('div');cards.className='challenge-cards';
  for(const task of tasks){const card=document.createElement('article');card.className='challenge-card'+(task.complete?' complete':'');const name=document.createElement('h4'),copy=document.createElement('p'),meter=document.createElement('progress'),progress=document.createElement('small'),button=document.createElement('button');name.textContent=task.title;copy.textContent=task.copy;meter.max=task.target;meter.value=task.claimed?task.target:task.progress;meter.setAttribute('aria-label',task.title+' progress');progress.textContent=task.claimed?'Reward collected':task.progress+' / '+task.target+' · '+task.coins+' coins';button.className='plain';button.setAttribute('aria-label',task.title+(task.claimed?' reward collected':task.complete?' claim '+task.coins+' coins':' keep creating'));button.textContent=task.claimed?'Collected':task.complete?'Claim '+task.coins+' coins':'Keep creating';button.disabled=task.claimed;
   button.onclick=async()=>{if(lock)return;if(!task.complete){close();make();return}lock=true;button.disabled=true;const result=await SquishyScene10Storage.browser(window.SquishyLabHub).transact(s=>model.claim(s,task.key));lock=false;if(result.durable&&result.coins)window.SquishyAudio?.play('reward');if(!panel.hidden&&panel.dataset.mode==='challenges')challengeBoard(result.durable?(result.coins?result.coins+' coins added. Well made!':'You have already collected this reward.'):'The reward could not be saved. Your progress is kept; try again.');};
   card.append(name,copy,meter,progress,button);cards.append(card);
  }container.append(cards);
 }$('panel-actions').append(container);action('Make a squishy',()=>{close();make()});action('Daily Workshop',()=>dailyWorkshop());if(state.profile.pendingCelebrations?.some(x=>!x.acknowledged))action('See new discoveries',()=>{close();route('13',{returnScene:'02'})});
}
function decorate(){if(M.unlocked(state))route('14',{equippedCosmetics:state.cosmetics})}
function pause(){open('Take a little pause','Your workshop is here when you are ready.','pause');action('Keep playing',close);action('Quiet mode',async()=>{state.settings.quiet=!state.settings.quiet;await checkpoint();motion()});action('Home',()=>route('01'));}
function delight(){if(state.settings.quiet||reduced.matches)return;clearTimeout(delightTimer);pip.classList.remove('blink');pip.classList.add('delight');delightTimer=setTimeout(()=>pip.classList.remove('delight'),800)}
const commands={CHANGE_CENTRE:()=>route('11',{selectionPurpose:'workshop',creationId:M.displayed(state)?.id}),MAKE:make,SQUISH:()=>squish(),SHELF:()=>route('11'),WELCOME:()=>route('01'),GLOBAL_PAUSE:pause,REQUEST:requests,DECORATE:decorate,DAILY:()=>challengeBoard(),PIP_HELP:()=>{delight();open('What shall we make?','Choose the mould tray to make, the squishy to play, or the cabinet to see your saved toys.')}};
$('daily-workshop').textContent='✦ Challenges';
world.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>{if(!lock)commands[b.dataset.action]?.()}));
$('close-panel').addEventListener('click',close);
cube.addEventListener('pointerdown',e=>{if(e.button!==0||cube.hidden)return;cube.setPointerCapture(e.pointerId);cube.classList.add('pressed')});for(const type of ['pointerup','pointercancel','lostpointercapture'])cube.addEventListener(type,release);
function autoSqueeze(){release();cube.classList.add('pressed');releaseTimer=setTimeout(release,350)}
$('auto-squeeze').addEventListener('click',autoSqueeze);cube.addEventListener('click',e=>{if(e.detail===0)autoSqueeze()});
panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close()}if(e.key==='Tab'){const a=[...panel.querySelectorAll('button')].filter(b=>!b.hidden&&!b.closest('[hidden]'));if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();a.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===a.at(-1)){e.preventDefault();a[0].focus()}}});
$('quiet').addEventListener('click',async()=>{state.settings.quiet=!state.settings.quiet;await checkpoint();motion()});
function scheduleBlink(){if(globalThis.SquishyPauseRuntime?.paused)return;clearTimeout(blinkTimer);if(document.hidden)return;blinkTimer=setTimeout(()=>{if(panel.hidden&&!state.settings.quiet&&!reduced.matches){pip.classList.add('blink');setTimeout(()=>pip.classList.remove('blink'),140)}scheduleBlink()},4300)}
reduced.addEventListener('change',motion);
document.addEventListener('visibilitychange',()=>{release();stage.classList.toggle('page-hidden',document.hidden);if(document.hidden){clearTimeout(blinkTimer);pip.classList.remove('blink');checkpoint()}else{refresh();scheduleBlink()}});window.addEventListener('blur',release);window.addEventListener('pagehide',()=>{release();checkpoint()});
// A host consumes cancelable navigate events with preventDefault and mounts the destination.
// Only the host save system may supply immutable saved creations and progression.
window.addEventListener('squishylab:collection-art-ready',refresh);
window.addEventListener('squishylab:creation-saved',e=>{const ready=SquishyChallenges.summary(state).daily.filter(t=>t.complete&&!t.claimed).length;const toast=document.createElement('div');toast.className='challenge-toast';toast.setAttribute('role','status');toast.textContent=ready?'Saved! '+ready+' daily challenge reward'+(ready===1?' is':'s are')+' ready in Challenges.':'Saved! Your new squishy is on the workshop bench.';document.body.append(toast);setTimeout(()=>toast.remove(),4500);});
window.SquishyLabHub={ready:()=>readyPromise,profileStore,storageError:()=>lastStorageError,pauseForOverlay:async()=>{release();clearTimeout(blinkTimer);clearTimeout(delightTimer);return {durable:await checkpoint()}},resumeFromOverlay:()=>{refresh();scheduleBlink()},adoptCommittedSnapshot:snapshot=>{state=M.normalize(snapshot);memoryOnly=false;try{refresh()}catch{}},getState:()=>structuredClone(state),getAudioSettings:()=>({...state.settings}),isDurable:()=>!memoryOnly&&!readFailure,replaceSnapshot:async snapshot=>{const next=M.normalize(snapshot);await checkpoint(next);if(!stage.hidden)refresh();return {durable:!memoryOnly}},resume:()=>{readyPromise.then(()=>{lock=false;close();refresh();window.dispatchEvent(new CustomEvent('squishylab:safe-boundary'))})},checkpoint,storageKey:KEY};
if(profileStore){stage.inert=true;readyPromise=profileStore.ready.then(async()=>{const raw=await profileStore.read();if(raw)state=M.normalize(JSON.parse(raw));readFailure=false;memoryOnly=false;refresh();window.dispatchEvent(new CustomEvent('squishylab:profile-ready'));window.dispatchEvent(new CustomEvent('squishylab:settings-changed'));window.SquishyAudio?.apply()}).catch(error=>{readFailure=true;memoryOnly=true;lastStorageError=profileStore.errorMessage(error);announce(lastStorageError)}).finally(()=>{stage.inert=false});}
refresh();scheduleBlink();if(memoryOnly)announce('Storage unavailable. Changes stay in this session; existing stored data is kept.');
})();
