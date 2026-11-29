(() => {'use strict';
const V=SquishyScene09Volume,{add,mul}=V.math;
function halves(shape){const base=V.mesh(shape);
 return [-1,1].map(side=>{const points=[],lookup=new Map,selected=[];
 function index(p){const key=p.map(v=>Math.round(v*1e9)).join(':');if(!lookup.has(key)){lookup.set(key,points.length);points.push(p)}return lookup.get(key)}
 for(const ids of base.triangles){const polygon=[];for(let j=0;j<3;j++){const a=base.nodes[ids[j]].rest,b=base.nodes[ids[(j+1)%3]].rest,inside=side*a[0]>=0,next=side*b[0]>=0;if(inside)polygon.push(a);if(inside!==next){const t=a[0]/(a[0]-b[0]);polygon.push([0,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t])}}const indices=polygon.map(index).filter((v,i,a)=>i===0||v!==a[i-1]);if(indices.length>1&&indices[0]===indices.at(-1))indices.pop();for(let j=1;j<indices.length-1;j++){const t=[indices[0],indices[j],indices[j+1]],a=points[t[0]],b=points[t[1]],c=points[t[2]],u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-12)selected.push(t)}}
 const count=points.length,nodes=[...points.map(p=>{const rest=mul(p,1.105);return{rest,p:[...rest]}}),...points.map(p=>{const rest=mul(p,1.035);return{rest,p:[...rest]}})],triangles=[...selected.map(t=>[...t]),...selected.map(t=>[t[2]+count,t[1]+count,t[0]+count])],edges=new Map;
 for(const t of selected)for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3],key=[a,b].sort((a,b)=>a-b).join(',');const old=edges.get(key);edges.set(key,old?{...old,count:old.count+1}:{a,b,count:1})}
 for(const e of edges.values())if(e.count===1)triangles.push([e.a,e.b,e.a+count],[e.b,e.b+count,e.a+count]);
 const shell={volume:true,shape,nodes,triangles,side,outerScale:1.105,innerScale:1.035,getInterior:()=>({particles:[]}),getStatus:()=>({contacts:0,auto:false,recovering:false}),getGesture:()=> 'ready',getDepth:()=>0};
 shell.pose=open=>{
  const angle=side*open*.56,c=Math.cos(angle),s=Math.sin(angle);
  for(const n of nodes){
   const [x,y,z]=n.rest;
   // The seam flexes first. The outside of each silicone half lags behind the lip.
   const edge=Math.exp(-Math.abs(x)*4),bend=open*edge*(.13+.10*Math.max(0,y));
   const xx=x+side*bend,zz=z+bend*(.65+z*.25);
   n.p=[xx*c+zz*s,y-open*.06-bend*.35,-xx*s+zz*c];
  }
 };shell.pose(0);return shell});
}
function bounds(shape){const body=V.mesh(shape),min=[0,1,2].map(k=>Math.min(...body.nodes.map(n=>n.rest[k]))),max=[0,1,2].map(k=>Math.max(...body.nodes.map(n=>n.rest[k])));return {shape,body:min.map((v,i)=>max[i]-v),inner:min.map((v,i)=>(max[i]-v)*1.035),outer:min.map((v,i)=>(max[i]-v)*1.105),wallScale:.07}}
const fits=new Map;
function cameraFit(shape,yaw=-18,pitch=12){const key=[shape,yaw,pitch].join(':');if(fits.has(key))return fits.get(key);const points=[],a=pitch*Math.PI/180;for(const rotation of [-.62,0,.62]){const t=yaw*Math.PI/180+rotation,c=Math.cos(t),s=Math.sin(t);for(const n of V.mesh(shape.startsWith('dumpling_')?'dumpling_xl':shape).nodes){const [x,y,z]=mul(n.rest,1.105),xx=c*x+s*z,zz=-s*x+c*z,yy=Math.cos(a)*y-Math.sin(a)*zz,depth=Math.sin(a)*y+Math.cos(a)*zz,f=4.5/(4.5-depth);points.push([xx*f,yy*f])}}const min=[0,1].map(k=>Math.min(...points.map(p=>p[k]))),max=[0,1].map(k=>Math.max(...points.map(p=>p[k]))),scale=464/Math.max(max[0]-min[0],max[1]-min[1]),fit={scale,center:[256-(min[0]+max[0])*scale/2,256+(min[1]+max[1])*scale/2]};fits.set(key,fit);return fit}
globalThis.SquishyMouldGeometry={halves,bounds,cameraFit};})();
