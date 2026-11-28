/* Infer a single mould from finished pixels, retaining concave ears, tails and limbs. */
(()=>{'use strict';
function outline(image){const {width:w,height:h,data}=image;if(w!==h||w<32||w>512||data.length!==w*h*4)throw Error('The drawing could not be read.');const mask=new Uint8Array(w*h),seen=new Uint8Array(w*h),components=[];for(let i=0;i<mask.length;i++)if(data[i*4+3]>=24)mask[i]=1;
function neighbors(i,fn){const x=i%w,y=Math.floor(i/w);if(x)fn(i-1);if(x<w-1)fn(i+1);if(y)fn(i-w);if(y<h-1)fn(i+w)}
// A one-pixel soft border closes hairline raster gaps without replacing the outline with a hull.
const soft=mask.slice();for(let i=0;i<mask.length;i++)if(mask[i])neighbors(i,j=>soft[j]=1);
// Fill enclosed paper before finding parts: eyes and mouths inside an outline
// are artwork on the body, rather than disconnected pieces of the toy.
const paper=new Uint8Array(w*h),flood=[];function visit(i){if(!soft[i]&&!paper[i]){paper[i]=1;flood.push(i)}}for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x)}for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1)}while(flood.length)neighbors(flood.pop(),visit);for(let i=0;i<soft.length;i++)if(!paper[i])soft[i]=1;
for(let i=0;i<soft.length;i++)if(soft[i]&&!seen[i]){const pixels=[],queue=[i];seen[i]=1;while(queue.length){const j=queue.pop();pixels.push(j);neighbors(j,k=>{if(soft[k]&&!seen[k]){seen[k]=1;queue.push(k)}})}components.push(pixels)}components.sort((a,b)=>b.length-a.length);if(!components.length||components[0].length<100)throw Error('Draw a bigger picture first, then bring it to life.');
mask.fill(0);for(const i of components[0])mask[i]=1;
const pending=components.slice(1).filter(c=>c.length>24),limit=Math.max(3,Math.round(w*.08));
while(pending.length){
 const rim=[];for(let i=0;i<mask.length;i++)if(mask[i]){let edge=false;neighbors(i,j=>{if(!mask[j])edge=true});if(edge)rim.push(i)}
 let best=Infinity,chosen=-1,from=0,to=0;
 for(let c=0;c<pending.length;c++)for(const i of pending[c]){let edge=false;neighbors(i,j=>{if(!soft[j])edge=true});if(!edge)continue;for(const j of rim){const dx=i%w-j%w,dy=Math.floor(i/w)-Math.floor(j/w);if(Math.abs(dx)>limit||Math.abs(dy)>limit)continue;const d=dx*dx+dy*dy;if(d<best){best=d;chosen=c;from=j;to=i}}}
 if(chosen<0||best>limit*limit)throw Error('Join the separate parts of your picture with a brush stroke so they become one squishy.');
 for(const i of pending.splice(chosen,1)[0])mask[i]=1;
 const steps=Math.ceil(Math.sqrt(best)*2);for(let k=0;k<=steps;k++){const x=Math.round(from%w+(to%w-from%w)*k/steps),y=Math.round(Math.floor(from/w)+(Math.floor(to/w)-Math.floor(from/w))*k/steps),i=y*w+x;mask[i]=1;neighbors(i,j=>mask[j]=1)}
}
// Interior blank paper becomes the body, so closed line drawings also make solid toys.
const outside=new Uint8Array(w*h),queue=[];function add(i){if(!mask[i]&&!outside[i]){outside[i]=1;queue.push(i)}}for(let x=0;x<w;x++){add(x);add((h-1)*w+x)}for(let y=0;y<h;y++){add(y*w);add(y*w+w-1)}while(queue.length)neighbors(queue.pop(),add);for(let i=0;i<mask.length;i++)if(!outside[i])mask[i]=1;
const edges=new Map,key=(x,y)=>y*(w+1)+x;function edge(x,y,xx,yy){const a=key(x,y);if(!edges.has(a))edges.set(a,[]);edges.get(a).push(key(xx,yy))}for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!mask[i])continue;if(!y||!mask[i-w])edge(x,y,x+1,y);if(x===w-1||!mask[i+1])edge(x+1,y,x+1,y+1);if(y===h-1||!mask[i+w])edge(x+1,y+1,x,y+1);if(!x||!mask[i-1])edge(x,y+1,x,y)}
const loops=[];while(edges.size){const start=edges.keys().next().value,loop=[];let p=start,guard=0;do{loop.push([p%(w+1)/w,Math.floor(p/(w+1))/h]);const next=edges.get(p);if(!next?.length)throw Error('Round off very thin parts of your picture and try again.');const q=next.pop();if(!next.length)edges.delete(p);p=q;if(++guard>w*h*4)throw Error('Try a simpler drawing.')}while(p!==start);loops.push(loop)}loops.sort((a,b)=>Math.abs(DreamGeometry.area(b))-Math.abs(DreamGeometry.area(a)));let raw=loops[0];
// Subsample by arc length before geometry processing, which accepts at most 4,000 points.
const filtered=[];for(const p of raw)if(!filtered.length||Math.hypot(p[0]-filtered.at(-1)[0],p[1]-filtered.at(-1)[1])>.004)filtered.push(p);raw=filtered;const xs=raw.map(p=>p[0]),ys=raw.map(p=>p[1]),left=Math.min(...xs),top=Math.min(...ys),dx=Math.max(...xs)-left,dy=Math.max(...ys)-top;if(Math.min(dx,dy)<.08)throw Error('Give your picture a wider, fuller body for the foam.');raw.push([...raw[0]]);return {raw,frame:[left+dx/2,top+dy/2,Math.max(dx,dy)]}}
globalThis.SquishyFoamPictureOutline={outline};
})();
