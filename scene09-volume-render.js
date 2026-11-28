(() => {
'use strict';
const V=SquishyScene09Volume,{add,sub,mul,dot,cross,norm,clamp}=V.math,legacy=SquishyScene09Renderer;
function fitPlayCamera(nodes,transform,safe,maxScale=190){const points=nodes.map(n=>{const q=transform(n.p),f=4.5/(4.5-q[2]);return [q[0]*f,q[1]*f]}),min=[0,1].map(k=>Math.min(...points.map(p=>p[k]))),max=[0,1].map(k=>Math.max(...points.map(p=>p[k]))),scale=Math.min(maxScale,(safe[2]-24)/Math.max(.001,max[0]-min[0]),(safe[3]-24)/Math.max(.001,max[1]-min[1]));return {scale,center:[safe[0]+safe[2]/2-(min[0]+max[0])*scale/2,safe[1]+safe[3]-12+min[1]*scale]}}
function create(canvas,{skipLegacy=false}={}){const c=canvas.getContext('2d'),flat=skipLegacy?{ready:Promise.resolve([true]),size(){},draw(){},point(){},hit(){}}:legacy.create(canvas),gpu=globalThis.SquishyScene09WebGL?.create(),images={},artReady=Promise.all(Object.entries({dumplingRelief:'assets/dumpling-v09/relief.png',dumplingClosed:'assets/fill-v11/dumpling_closed.png',sparkles:'assets/polish-v10/sparkles.png',closed:'assets/style-v08/closed_shells.png',relief:'assets/polish-v10/neutral_bodies.png',cushion:'assets/scene09/cushion.png',pourBits:globalThis.SquishyScene06Atlas?.bits.image,poke:'assets/scene09/v04/poke.png',grip:'assets/scene09/v04/grip.png',stretch:'assets/scene09/v04/stretch.png'}).filter(([,src])=>src).map(([key,src])=>new Promise(resolve=>{const im=new Image();im.onload=()=>{images[key]=im;resolve(true)};im.onerror=()=>resolve(key==='pourBits');im.src=globalThis.SquishyEmbeddedImages?.[src]||src})));const ready=Promise.all([artReady,flat.ready,globalThis.SquishyFoamPresets?.ensure()||Promise.resolve(true)]).then(([a,b])=>[...a,...b]);let ref=[1024,768],camera={yaw:0,pitch:12},center=[512,320],scale=250,currentRelief=null,picks=[],lastSolver=null,lastContext=null,heldFit=null,bodyBounds=null,rect=[250,100,524,420];
 function size(w,h,portrait=false,immersive=false,density=1.5){heldFit=null;flat.size(w,h,portrait);ref=immersive?[w,h]:portrait?[768,1024]:[1024,768];const ratio=immersive?Math.min(density,Math.sqrt(900000/(w*h))):1.5;canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));center=portrait?[384,374]:[512,320];scale=portrait?240:250;rect=[center[0]-scale*1.2,center[1]-scale*1.1,scale*2.4,scale*2.2]}
 function transform(p){const y=camera.yaw*Math.PI/180,a=camera.pitch*Math.PI/180,x=Math.cos(y)*p[0]+Math.sin(y)*p[2],z=-Math.sin(y)*p[0]+Math.cos(y)*p[2];return [x,Math.cos(a)*p[1]-Math.sin(a)*z,Math.sin(a)*p[1]+Math.cos(a)*z]}
 function inverse(p){const y=camera.yaw*Math.PI/180,a=camera.pitch*Math.PI/180,yy=Math.cos(a)*p[1]+Math.sin(a)*p[2],z=-Math.sin(a)*p[1]+Math.cos(a)*p[2];return [Math.cos(y)*p[0]-Math.sin(y)*z,yy,Math.sin(y)*p[0]+Math.cos(y)*z]}
 function project(p){const q=transform(p),f=4.5/(4.5-q[2]);return {x:center[0]+q[0]*scale*f,y:center[1]-q[1]*scale*f,z:q[2],f}}
 function bary(x,y,a,b,c){const d=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);if(Math.abs(d)<1e-9)return null;const u=((b.y-c.y)*(x-c.x)+(c.x-b.x)*(y-c.y))/d,v=((c.y-a.y)*(x-c.x)+(a.x-c.x)*(y-c.y))/d,w=1-u-v;return u>=-.001&&v>=-.001&&w>=-.001?[u,v,w]:null}
 function colour(hex,normal,material,position){const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),n=norm(transform(normal)),light=norm([-.45,.7,1]),diff=Math.max(0,dot(n,light)),rough=material==='foam',spec=Math.max(0,dot(n,norm(add(light,[0,0,1]))))**(rough?7:65)*(rough?.10:.75),rim=(1-Math.max(0,n[2]))**3*(rough?.03:.22),grain=rough?(Math.sin(position[0]*170+position[1]*98)*Math.sin(position[2]*127-position[1]*59))*.025:0;return 'rgb('+rgb.map((v,i)=>Math.round(clamp(v*(.55+diff*.43+grain)+255*spec+[210,235,255][i]*rim,0,255))).join(',')+')'}
 function paintTriangle(item,image){const uv=item.rest.map(p=>[(.5+p[0]/2.15)*image.width,(.5-p[1]/2.15)*image.height]),p=item.p,[a,b,d]=uv,den=(b[0]-a[0])*(d[1]-a[1])-(d[0]-a[0])*(b[1]-a[1]);if(Math.abs(den)<.00001)return;const sx=b[0]-a[0],sy=b[1]-a[1],tx=d[0]-a[0],ty=d[1]-a[1],dx=p[1].x-p[0].x,dy=p[1].y-p[0].y,ex=p[2].x-p[0].x,ey=p[2].y-p[0].y,A=(dx*ty-ex*sy)/den,B=(dy*ty-ey*sy)/den,C=(ex*sx-dx*tx)/den,D=(ey*sx-dy*tx)/den;const center={x:(p[0].x+p[1].x+p[2].x)/3,y:(p[0].y+p[1].y+p[2].y)/3},expanded=p.map(q=>{const dx=q.x-center.x,dy=q.y-center.y,l=Math.hypot(dx,dy)||1;return{x:q.x+dx/l*.45,y:q.y+dy/l*.45}});c.save();c.beginPath();expanded.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.closePath();c.clip();c.transform(A,B,C,D,p[0].x-A*a[0]-C*a[1],p[0].y-B*a[0]-D*a[1]);c.drawImage(image,0,0);c.restore();}

 function triangle(points,fill,alpha=1){c.globalAlpha=alpha;c.fillStyle=fill;c.strokeStyle=fill;c.lineWidth=.45;c.beginPath();c.moveTo(points[0].x,points[0].y);c.lineTo(points[1].x,points[1].y);c.lineTo(points[2].x,points[2].y);c.closePath();c.fill();c.stroke();c.globalAlpha=1}
 const faceAnchors=new Map();
 function surfaceAt(solver,x,y){
  const key=x+','+y;
  if(!faceAnchors.has(key)){
   let best=null;
   for(const ids of solver.triangles){
    const rest=ids.map(i=>({x:solver.nodes[i].rest[0],y:solver.nodes[i].rest[1]}));
    const weights=bary(x,y,...rest);
    if(!weights)continue;
    const z=ids.reduce((sum,id,i)=>sum+solver.nodes[id].rest[2]*weights[i],0);
    if(!best||z>best.z)best={ids,weights,z};
   }
   faceAnchors.set(key,best);
  }
  const anchor=faceAnchors.get(key);
  return anchor?.ids.reduce((point,id,i)=>add(point,mul(solver.nodes[id].p,anchor.weights[i])),[0,0,0]);
 }
 function face(context,solver,items){const id=(context.recipe.faceId||'none').replace(/^face_/,'');if(id==='none'||transform([0,0,1])[2]<.18)return;const fs=solver.modelScale||1;const points=[[-.23,.10],[.23,.10],[-.16,-.15],[0,-.24],[.16,-.15]].map(([x,y])=>{const p=surfaceAt(solver,x*fs,y*fs);return p?project(p):null});if(points.some(p=>!p))return;c.strokeStyle=c.fillStyle='#302142';c.lineWidth=5;c.lineCap='round';const covered=p=>items.some(t=>t.hand&&t.z>p.z+.02&&bary(p.x,p.y,...t.p));for(const [eye,p] of points.slice(0,2).entries()){if(covered(p))continue;c.beginPath();if(['sleepy','cheer'].includes(id)||id==='wink'&&eye===1){c.moveTo(p.x-8,p.y);c.quadraticCurveTo(p.x,p.y+6,p.x+8,p.y);c.stroke()}else{const eye=c.createRadialGradient?.(p.x-3,p.y-4,1,p.x,p.y,23*p.f);if(eye){eye.addColorStop(0,'#6B3F7B');eye.addColorStop(.55,'#2C153A');eye.addColorStop(1,'#130D20');c.fillStyle=eye}c.ellipse(p.x,p.y,17*fs*p.f*Math.max(.3,Math.abs(transform([0,0,1])[2])),22*fs*p.f,0,0,Math.PI*2);c.fill();c.fillStyle='#fff';c.beginPath();c.ellipse(p.x-2,p.y-3,5.4*fs,5.4*fs,0,0,Math.PI*2);c.fill();c.fillStyle='#302142'}}if(points.slice(2).some(covered))return;c.beginPath();if(id==='surprise'){c.ellipse(points[3].x,points[3].y-5,8,12,0,0,Math.PI*2)}else if(id==='neutral'){c.moveTo(points[2].x,points[2].y);c.lineTo(points[4].x,points[4].y)}else{c.moveTo(points[2].x,points[2].y);c.quadraticCurveTo(points[3].x,points[3].y+(id==='cheer'?8:0),points[4].x,points[4].y)}c.stroke();if(['blush','cheer'].includes(id)){c.fillStyle='#FF88AF77';for(const x of [-.34,.34]){const pp=surfaceAt(solver,x,-.03);if(!pp)continue;const q=project(pp);if(covered(q))continue;c.beginPath();c.ellipse(q.x,q.y,18,7,0,0,Math.PI*2);c.fill()}}if(id==='curious'){const p=points[0];c.beginPath();c.moveTo(p.x-10,p.y-18);c.lineTo(p.x+10,p.y-23);c.stroke()}}
 function paintIngredients(items, ingredients){
  const im=images.pourBits;
  if(!ingredients.length)return;
  const {crops}=SquishyScene06Atlas.bits;
  c.save();
  c.beginPath();
  for(const {p} of items){
   c.moveTo(p[0].x,p[0].y);
   c.lineTo(p[1].x,p[1].y);
   c.lineTo(p[2].x,p[2].y);
   c.closePath();
  }
  c.clip();
  for(const {q,frame,axis,up,diameter,opacity,charm} of ingredients.sort((a,b)=>a.q.z-b.q.z)){
   c.save();
   c.translate(q.x,q.y);
   if(charm&&up)c.transform(axis[0],-axis[1],-up[0],up[1],0,0);else c.rotate(Math.atan2(-axis[1],axis[0]));
   c.globalAlpha=opacity;
   if(charm)SquishyCharms.draw(c,charm,-diameter/2,-diameter*.67,diameter,diameter*1.34);else if(im&&crops[frame])c.drawImage(im,...crops[frame],-diameter/2,-diameter/2,diameter,diameter);
   c.restore();
  }
  c.restore();
 }
 function draw(context,solver,options={}){if(!solver.volume){lastSolver=solver;return flat.draw(context,solver,options)}if(lastSolver!==solver){faceAnchors.clear();const xs=solver.nodes.map(n=>n.rest[0]),ys=solver.nodes.map(n=>n.rest[1]),x=Math.min(...xs),y=Math.min(...ys);bodyBounds=[x,y,Math.max(.1,Math.max(...xs)-x),Math.max(.1,Math.max(...ys)-y)];heldFit=null}lastSolver=solver;lastContext=context;const dumpling=globalThis.SquishyDumplings?.get(context.recipe.mouldId);if(dumpling)context={...context,recipe:{...context.recipe,_artGrid:options.cover?[1,1]:[3,2],_artFrame:0}};const custom=globalThis.SquishyCustomMoulds?.is(context.recipe.mouldId);const painted=globalThis.SquishyFoamArt?.texture(context.recipe);const nextRelief=painted||(custom?null:dumpling?(options.cover?images.dumplingClosed:images.dumplingRelief):(options.cover?images.closed:images.relief));if(gpu&&currentRelief!==nextRelief){gpu.setRelief?.(nextRelief);currentRelief=nextRelief}camera={yaw:options.rotation||0,pitch:clamp(options.pitch??12,-89,89)};if(options.texture){ref=[512,512];center=[256,256];scale=238;if(globalThis.SquishyMouldGeometry){const fit=SquishyMouldGeometry.cameraFit(context.recipe.mouldId,camera.yaw,camera.pitch);center=fit.center;scale=fit.scale}canvas.width=canvas.height=512}else{const upright=options.immersive&&ref[1]>ref[0],safe=options.immersive?(upright?[24,180,ref[0]-48,Math.max(240,ref[1]*.64-180)]:[ref[0]/2-360,108,720,ref[1]-232]):ref[0]===768?[160,276,448,364]:[260,202,504,300],fit=heldFit||fitPlayCamera(solver.nodes,transform,safe,options.immersive?260:190);scale=fit.scale;center=fit.center;rect=[...safe]}c.setTransform(canvas.width/ref[0],0,0,canvas.height/ref[1],0,0);c.clearRect(0,0,...ref);const pad=options.immersive?(ref[1]>ref[0]?[ref[0]/2-272,ref[1]*.64-4,544,80]:[ref[0]/2-272,ref[1]-150,544,80]):ref[0]===768?[160,618,448,90]:[280,478,464,74];if(!options.heroOnly&&images.cushion)c.drawImage(window.SquishyRoomDecor?.getCushion(images.cushion)||images.cushion,...pad);c.save();c.globalAlpha=options.heroOnly?0:.15;c.fillStyle='#49345d';c.beginPath();c.ellipse(center[0],center[1]+scale*.91,scale*.85,scale*.12,0,0,Math.PI*2);c.fill();c.restore();const appearance=painted?{...SquishyScene04Model.appearance(context.recipe),tones:[context.recipe.foamArt.base],target:context.recipe.foamArt.base,swirl:false}:SquishyScene04Model.appearance(context.recipe),items=[];picks=[];
  const vertexNormals=solver.nodes.map(()=>[0,0,0]),projected=solver.nodes.map(node=>project(node.p));
  const triangleNormals=solver.triangles.map(ids=>{
    const [a,b,d]=ids.map(i=>solver.nodes[i].p),n=cross(sub(b,a),sub(d,a));
    for(const id of ids)vertexNormals[id]=add(vertexNormals[id],n);
    return norm(n);
  });for(let i=0;i<vertexNormals.length;i++)vertexNormals[i]=norm(vertexNormals[i]);
  for(const [index,ids] of solver.triangles.entries()){const rest=ids.map(i=>solver.nodes[i].rest),normal=triangleNormals[index];if(transform(normal)[2]<=0)continue;const r=mul(add(add(rest[0],rest[1]),rest[2]),1/3),phase=(Math.atan2(r[1],r[0])+(context.recipe.swirlAngle||0)+Math.hypot(r[0],r[1])*5+r[2]*2)/(Math.PI*2),i=((Math.floor(phase*appearance.tones.length)%appearance.tones.length)+appearance.tones.length)%appearance.tones.length,hex=appearance.swirl?appearance.tones[i]:appearance.target,points=ids.map(i=>projected[i]),z=points.reduce((s,p)=>s+p.z,0)/3;const item={p:points,z,shade:()=>colour(hex,normal,context.recipe.materialId,r),ids,normal,rest,normals:ids.map(i=>vertexNormals[i])};items.push(item);picks.push(item)}
  const bins=new Map(),cell=24;const particles=solver.getInterior?.()?.particles||[];for(const t of particles.length?picks:[]){const xx=t.p.map(p=>p.x),yy=t.p.map(p=>p.y);for(let x=Math.floor(Math.min(...xx)/cell);x<=Math.floor(Math.max(...xx)/cell);x++)for(let y=Math.floor(Math.min(...yy)/cell);y<=Math.floor(Math.max(...yy)/cell);y++){const key=x+':'+y;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(t)}}const glints=[];const interior=solver.getInterior?.();if(!interior&&globalThis.SquishyInterior)solver.configureInterior(context.recipe,context.seed);const inclusions=[],ingredients=[];
  for(const particle of options.cover?[]:particles){const q=project(particle.p);let front=null;
   for(const t of bins.get(Math.floor(q.x/cell)+':'+Math.floor(q.y/cell))||[]){const weights=bary(q.x,q.y,...t.p);if(!weights)continue;const z=t.p.reduce((sum,p,i)=>sum+p.z*weights[i],0);if(front===null||z>front)front=z}
   if(front===null||front<q.z)continue;if(particle.glitter){const n=norm(transform(SquishyInterior.rotate([0,0,1],particle.axis,particle.angle))),shine=Math.abs(dot(n,norm([-.3,.45,1])))**14;if(shine>.32)glints.push({q,shine,particle})}const path=Math.max(.01,front-q.z),attenuation=Math.exp(-path*(context.recipe.materialId==='foam'?18:1.15));
   if((images.pourBits||globalThis.SquishyCharms?.is(particle.familyId))&&!particle.glitter){
    const frame=SquishyScene06Model.frame(particle.familyId,particle.subtype);
    const opacity=Math.exp(-path*({foam:3.2,gel:1.35,bounce:1.1}[context.recipe.materialId]??1.35));
    const axis=transform(globalThis.SquishyCharmMotion?.is(particle.familyId)?SquishyCharmMotion.orient(particle,[1,0,0]):SquishyInterior.rotate([1,0,0],particle.axis,particle.angle));
    if(opacity>.13)ingredients.push({q,frame,axis,up:globalThis.SquishyCharmMotion?.is(particle.familyId)?transform(SquishyCharmMotion.orient(particle,[0,1,0])):null,opacity,charm:globalThis.SquishyCharms?.is(particle.familyId)?particle.familyId:null,diameter:particle.size*scale*q.f*4.5});
    continue;
   }
   const model=particle.geometry||(particle.geometry=SquishyInterior.geometry(particle));
   const points=model.vertices.map(v=>add(particle.p,SquishyInterior.rotate(v,particle.axis,particle.angle)));
   for(const [faceIndex,ids] of model.triangles.entries()){const world=ids.map(i=>points[i]),n=norm(cross(sub(world[1],world[0]),sub(world[2],world[0])));if(transform(n)[2]<0)continue;inclusions.push({p:world.map(project),world,normal:n,normals:model.smooth?ids.map(i=>SquishyInterior.rotate(norm(model.vertices[i]),particle.axis,particle.angle)):[n,n,n],rest:world,shade:()=>colour(model.faceColours?.[faceIndex]||model.colour,n,'gel',particle.p),tint:model.faceColours?.[faceIndex]||model.colour,solid:true,metal:model.metal,attenuation,z:q.z})}
  }
  if(gpu?.draw(items,appearance,{...context.recipe,_bodyBounds:bodyBounds},ref,canvas.width,canvas.height,transform,inclusions))c.drawImage(gpu.canvas,0,0,...ref);else {
   items.sort((a,b)=>a.z-b.z);
   for(const item of [...items,...inclusions])item.fill=item.shade();
   // Software path preserves containment and depth order; lower-fidelity shading than GPU.
   c.save();c.beginPath();for(const t of items){c.moveTo(t.p[0].x,t.p[0].y);c.lineTo(t.p[1].x,t.p[1].y);c.lineTo(t.p[2].x,t.p[2].y);c.closePath()}c.clip();
   for(const item of items)triangle(item.p,item.fill,1);for(const t of inclusions.sort((a,b)=>a.z-b.z))triangle(t.p,t.fill,t.attenuation);
   for(const item of items){if(painted)paintTriangle(item,painted);else triangle(item.p,item.fill,context.recipe.materialId==='foam'?1:.35)}if(painted){const xs=items.flatMap(t=>t.p.map(p=>p.x)),ys=items.flatMap(t=>t.p.map(p=>p.y)),left=Math.min(...xs),top=Math.min(...ys),right=Math.max(...xs),bottom=Math.max(...ys),light=c.createLinearGradient(left,top,right,bottom);light.addColorStop(0,'#ffffff55');light.addColorStop(.45,'#ffffff00');light.addColorStop(1,'#30243f55');c.fillStyle=light;c.fillRect(left,top,right-left,bottom-top)}if(images.relief&&!custom){const im=dumpling?images.dumplingRelief:images.relief,index=dumpling?0:Math.max(0,['cube','star','heart','cloud','bear','blob'].indexOf(context.recipe.mouldId)),pts=items.flatMap(t=>t.p),x=Math.min(...pts.map(p=>p.x)),y=Math.min(...pts.map(p=>p.y)),w=Math.max(...pts.map(p=>p.x))-x,h=Math.max(...pts.map(p=>p.y))-y;c.globalCompositeOperation='soft-light';c.globalAlpha=.85;c.drawImage(im,index%3*im.width/3,Math.floor(index/3)*im.height/2,im.width/3,im.height/2,x,y,w,h);c.globalCompositeOperation='source-over';c.globalAlpha=1}c.restore()
  }paintIngredients(items,ingredients);if(glints.length){c.save();c.beginPath();for(const t of items){c.moveTo(t.p[0].x,t.p[0].y);c.lineTo(t.p[1].x,t.p[1].y);c.lineTo(t.p[2].x,t.p[2].y);c.closePath()}c.clip();for(const {q,shine,particle} of glints){const size=(3+shine*6)*(solver.modelScale||1);c.globalAlpha=shine*.75;if(images.sparkles){const im=images.sparkles,frame=Math.min(3,Math.floor(shine*4)),sw=im.width/4,sh=im.height/2;c.drawImage(im,frame*sw,0,sw,sh,q.x-size*1.7,q.y-size*1.7,size*3.4,size*3.4);continue}c.fillStyle=particle.colour;c.beginPath();c.moveTo(q.x-size,q.y);c.lineTo(q.x-size*.15,q.y-size*.15);c.lineTo(q.x,q.y-size);c.lineTo(q.x+size*.15,q.y-size*.15);c.lineTo(q.x+size,q.y);c.lineTo(q.x+size*.15,q.y+size*.15);c.lineTo(q.x,q.y+size);c.lineTo(q.x-size*.15,q.y+size*.15);c.closePath();c.fill()}c.restore()}face(context,solver,items);
  return {rect:[...rect],triangles:solver.triangles.length,rotation:camera.yaw,pitch:camera.pitch,mesh3D:true,interiorParticles:solver.getInterior?.()?.particles.length||0};
 }
 function point(clientX,clientY,bounds,hitTest=true){if(lastSolver&&!lastSolver.volume)return flat.point(clientX,clientY,bounds);const sx=(clientX-bounds.left)/bounds.width*ref[0],sy=(clientY-bounds.top)/bounds.height*ref[1],x=(sx-center[0])/scale,y=(center[1]-sy)/scale,plane=inverse([x,y,0]);let hit=null;for(const t of hitTest?picks:[]){const raw=bary(sx,sy,...t.p);if(!raw)continue;const projected=raw.map((w,i)=>w/(4.5-t.p[i].z)),total=projected.reduce((a,b)=>a+b,0),b=projected.map(w=>w/total),z=t.p.reduce((s,p,i)=>s+p.z*b[i],0);if(!hit||z>hit.z){const surface=t.ids.reduce((p,id,i)=>add(p,mul(lastSolver.nodes[id].p,b[i])),[0,0,0]);hit={z,surface,normal:t.normal,indices:t.ids,weights:b}}}return {x,y,plane,right:inverse([1,0,0]),up:inverse([0,1,0]),...hit}}
 return {ready,size,draw,point,holdCamera:()=>{heldFit??={scale,center:[...center]}},releaseCamera:()=>{heldFit=null},hit:(solver,p)=>solver.volume?(p.surface?p:null):flat.hit(solver,p),getGeometry:()=>lastSolver&&!lastSolver.volume?flat.getGeometry():({rect:[...rect],rotation:camera.yaw,pitch:camera.pitch,center:[...center],scale,mesh3D:true,renderer:gpu?'WebGL smooth shading':'Canvas fallback'}),project,transform,inverse};
}
globalThis.SquishyScene09Renderer={create,fitPlayCamera};
})();
