/* Single-value atomic profile commit. No UI grant is published before setItem succeeds. */
(() => {
'use strict';
function create({read,write,adopt,lock}={}){let queue=Promise.resolve();
 function transact(transform){const perform=async()=>{let prior,result;try{prior=await read();result=await transform(prior);if(JSON.stringify(result.state)!==JSON.stringify(prior)){result.state.profileRevision=(prior.profileRevision||0)+1;await write(result.state,prior,result)}await adopt(result.state);return {durable:true,...result}}catch(error){return {durable:false,error:error.message||'Storage unavailable',state:prior?structuredClone(prior):null}}};const task=()=>lock?lock(perform):perform();queue=queue.catch(()=>{}).then(task);return queue}
 return {save:(draftId,expected,at)=>transact(prior=>SquishyScene10Model.commit(prior,draftId,expected,at)),transact};
}
function browser(api){const key=api.storageKey,store=api.profileStore;let expected;return create({read:async()=>{await api.ready?.();const raw=store?await store.read():localStorage.getItem(key);expected=raw;return raw?SquishyHubModel.normalize(JSON.parse(raw)):api.getState()},write:async(next,prior,result)=>{const data=SquishyHubModel.serialize(next),backup=SquishyHubModel.serialize(prior);if(store){await store.write(data,{rollback:backup,operation:result?.operation,expected});return}localStorage.setItem(key+'.rollback',backup);if(['import','reset','purge'].includes(result?.operation))localStorage.setItem(key+'.rollback.'+result.operation,backup);localStorage.setItem(key,data)},adopt:next=>api.adoptCommittedSnapshot(next),lock:store?fn=>store.lock(fn):globalThis.navigator?.locks?.request?fn=>navigator.locks.request('squishylab.profile.commit',{mode:'exclusive'},fn):null})}
globalThis.SquishyScene10Storage={create,browser};
})();
