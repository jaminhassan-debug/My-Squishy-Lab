/* Local surface patches round each part of a drawing into one closed squishy. */
(()=>{'use strict';const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function triangulate(points){const ids=points.map((_,i)=>i),triangles=[];if(DreamGeometry.area(points)<0)ids.reverse();let guard=0;while(ids.length>3){let found=false;for(let i=0;i<ids.length;i++){const a=ids[(i+ids.length-1)%ids.length],b=ids[i],c=ids[(i+1)%ids.length];if(cross(points[a],points[b],points[c])<1e-10)continue;const contains=ids.some(j=>j!==a&&j!==b&&j!==c&&cross(points[a],points[b],points[j])>=-1e-10&&cross(points[b],points[c],points[j])>=-1e-10&&cross(points[c],points[a],points[j])>=-1e-10);if(contains)continue;triangles.push([a,b,c]);ids.splice(i,1);found=true;break}if(!found||guard++>500)throw Error('Please round off narrow or overlapping parts of your drawing.')}triangles.push([...ids]);return triangles}
// Refine shared edges before rounding. Every section gets local surface patches;
// no face spans from one limb across the rest of the character.
function mesh(outline){
 const vertices=outline.map(([x,y])=>[(x-.5)*2.15,(.5-y)*2.15]);
 const boundary=new Set(vertices.map((_,i)=>i)),key=(a,b)=>a<b?a+':'+b:b+':'+a;
 let caps=triangulate(vertices),rim=new Set(vertices.map((_,i)=>key(i,(i+1)%vertices.length)));
 // Seed a staggered local lattice inside the outline. Subdividing the old
 // long triangles would multiply their skinny slivers and cost tablet frames.
 for(let row=0,y=-.88;y<.89;row++,y+=.075)for(let x=-.88+(row%2)*.0375;x<.89;x+=.075){
  const p=[x+Math.sin(row*7+x*13)*.00017,y+.00013];
  let near=false;for(let i=0;i<outline.length;i++){const a=vertices[i],b=vertices[(i+1)%outline.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));if(Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)<.022){near=true;break}}
  if(near)continue;
  for(let i=0;i<caps.length;i++){const t=caps[i],v=t.map(j=>vertices[j]);if([cross(v[0],v[1],p),cross(v[1],v[2],p),cross(v[2],v[0],p)].some(n=>n<=1e-10))continue;
   const id=vertices.length;vertices.push(p);caps.splice(i,1,[t[0],t[1],id],[t[1],t[2],id],[t[2],t[0],id]);break;
  }
 }
 // Swap internal diagonals to remove the thin, directional triangles left by
 // ear clipping. Boundary edges and concave silhouettes remain fixed.
 const ccw=t=>cross(...t.map(i=>vertices[i]))>0?t:[t[0],t[2],t[1]];
 const angle=(a,b,c)=>{const u=vertices[a].map((v,k)=>v-vertices[c][k]),v=vertices[b].map((n,k)=>n-vertices[c][k]);return Math.atan2(Math.abs(u[0]*v[1]-u[1]*v[0]),u[0]*v[0]+u[1]*v[1])};
 for(let pass=0;pass<240;pass++){
  const adjacent=new Map,used=new Set;let changed=0;
  for(let i=0;i<caps.length;i++)for(let j=0;j<3;j++){const a=caps[i][j],b=caps[i][(j+1)%3],k=key(a,b);if(!adjacent.has(k))adjacent.set(k,[]);adjacent.get(k).push({i,a,b,c:caps[i][(j+2)%3]})}
  for(const [k,pair]of adjacent){if(rim.has(k)||pair.length!==2)continue;const [p,q]=pair;if(used.has(p.i)||used.has(q.i))continue;const {a,b,c}=p,d=q.c;
   if(c===d||adjacent.has(key(c,d)))continue;
   if(cross(vertices[c],vertices[d],vertices[a])*cross(vertices[c],vertices[d],vertices[b])>=-1e-14)continue;
   if(angle(a,b,c)+angle(a,b,d)<=Math.PI+1e-7)continue;
   caps[p.i]=ccw([c,d,a]);caps[q.i]=ccw([d,c,b]);used.add(p.i);used.add(q.i);changed++;
  }
  if(!changed)break;
 }
 // An interior diagonal between rim samples needs its own interior vertex,
 // otherwise front and back would share an extra edge through a narrow tip.
 const seamMids=new Map;
 for(const t of caps)for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3],k=key(a,b);if(boundary.has(a)&&boundary.has(b)&&!rim.has(k)&&!seamMids.has(k)){seamMids.set(k,vertices.length);vertices.push(vertices[a].map((v,k)=>(v+vertices[b][k])/2))}}
 for(const [edge,id]of seamMids){const [a,b]=edge.split(':').map(Number);caps=caps.flatMap(t=>{if(!t.includes(a)||!t.includes(b))return[t];const c=t.find(v=>v!==a&&v!==b);return[ccw([a,id,c]),ccw([id,b,c])]})}
 // Give narrow ears and tips an interior sample too, rather than dropping their
 // all-boundary triangles (which leaves holes in the finished toy).
 caps=caps.flatMap(t=>{if(!t.every(i=>boundary.has(i)))return[t];const id=vertices.length;vertices.push([0,1].map(k=>t.reduce((s,i)=>s+vertices[i][k],0)/3));return[[t[0],t[1],id],[t[1],t[2],id],[t[2],t[0],id]]});
 const outlineWorld=outline.map(([x,y])=>[(x-.5)*2.15,(.5-y)*2.15]);
 function edgeDistance(p){let best=Infinity;for(let i=0;i<outlineWorld.length;i++){const a=outlineWorld[i],b=outlineWorld[(i+1)%outlineWorld.length],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));best=Math.min(best,Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy))}return best}
 // Thickness follows the nearest local outline, so heads, bodies and limbs
 // round independently and meet at a shared seam without overlapping shells.
 const nodes=[],front=[],back=[];
 for(let i=0;i<vertices.length;i++){const [x,y]=vertices[i],z=boundary.has(i)?0:.34*Math.sqrt(1-Math.exp(-edgeDistance(vertices[i])*13));front[i]=nodes.length;nodes.push({rest:[x,y,z],p:[x,y,z]});if(boundary.has(i))back[i]=front[i];else{back[i]=nodes.length;nodes.push({rest:[x,y,-z],p:[x,y,-z]})}}
 const triangles=[...caps.map(t=>t.map(i=>front[i])),...caps.map(t=>[back[t[2]],back[t[1]],back[t[0]]])],opposite=new Map;
 for(let i=0;i<front.length;i++){opposite.set(front[i],back[i]);opposite.set(back[i],front[i])}
 return{nodes,triangles,depth:.34,shape:'custom',frontTriangles:caps.map(t=>t.map(i=>front[i])),opposite}
}
globalThis.DreamMesh={mesh,triangulate};})();
