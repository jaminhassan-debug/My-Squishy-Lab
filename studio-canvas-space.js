/* One isotropic coordinate system spans the entire rectangular drawing surface. */
(()=>{'use strict';const unit=(w,h)=>Math.max(1,w,h),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function point(x,y,w,h){const u=unit(w,h);return[clamp(x,0,w)/u,clamp(y,0,h)/u]}
function project(p,w,h){const u=unit(w,h);return[p[0]*u,p[1]*u]}
function fits(points,w,h){const u=unit(w,h);return points.every(([x,y])=>x>=0&&y>=0&&x<=w/u+1e-8&&y<=h/u+1e-8)}
function fit(points,w,h,padding=12){if(!points.length||w<=0||h<=0)return points.map(p=>[...p]);const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),left=Math.min(...xs),top=Math.min(...ys),dx=Math.max(...xs)-left,dy=Math.max(...ys)-top,u=unit(w,h),pad=Math.min(padding,w*.1,h*.1),scale=Math.min((w-pad*2)/Math.max(dx,.00001),(h-pad*2)/Math.max(dy,.00001)),ox=(w-dx*scale)/2,oy=(h-dy*scale)/2;return points.map(([x,y])=>[(ox+(x-left)*scale)/u,(oy+(y-top)*scale)/u])}
function outline(points){if(!points.length)return[];const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),left=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-top;if(Math.min(w,h)<.02||Math.max(w,h)<.05)throw Error('Draw a bigger shape so we can make your squishy.');const scale=.82/Math.max(w,h);return points.map(([x,y])=>[(x-left-w/2)*scale+.5,(y-top-h/2)*scale+.5])}
globalThis.DreamCanvasSpace={point,project,fit,fits,outline};if(typeof module!=='undefined')module.exports=globalThis.DreamCanvasSpace;})();
