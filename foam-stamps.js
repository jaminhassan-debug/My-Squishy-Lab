/* Drawing helpers expand to ordinary vector paint marks, so existing saves need no new format. */
(()=>{'use strict';
const catalog=[['circle','Circle'],['oval','Oval'],['square','Square'],['triangle','Triangle'],['star','Star'],['heart','Heart'],['cloud','Cloud'],['eyes','Happy eyes'],['sleepy','Sleepy eyes'],['wink','Winking eyes'],['smile','Smile'],['mouth','Open mouth'],['nose','Button nose'],['cat-nose','Cat nose'],['blush','Rosy cheeks']].map(([id,name])=>({id,name}));
function create(id,point,size,colour,style='solid'){
 if(!catalog.some(s=>s.id===id)||!Array.isArray(point)||point.length!==2||point.some(n=>!Number.isFinite(n)||n<0||n>1)||!Number.isFinite(size)||size<.08||size>.5||!/^#[a-f0-9]{6}$/i.test(colour)||!['solid','outline'].includes(style))throw Error('Choose a stamp, colour and size.');
 const cx=Math.max(size*.55,Math.min(1-size*.55,point[0])),cy=Math.max(size*.55,Math.min(1-size*.55,point[1])),marks=[],ink='#30243f',map=pts=>pts.map(([x,y])=>[cx+x*size,cy+y*size]);
 const fill=(pts,c)=>marks.push({tool:'shape',colour:c,size:.01,points:map(pts)}),line=(pts,c=ink,w=.035)=>marks.push({tool:'brush',colour:c,size:Math.max(.003,size*w),points:map(pts)});
 const ellipse=(x,y,rx,ry)=>Array.from({length:48},(_,i)=>{const t=i/48*Math.PI*2;return[x+Math.cos(t)*rx,y+Math.sin(t)*ry]}),arc=(x,y,rx,ry,from,to)=>Array.from({length:25},(_,i)=>{const t=from+(to-from)*i/24;return[x+Math.cos(t)*rx,y+Math.sin(t)*ry]});
 const eye=x=>{fill(ellipse(x,0,.105,.15),ink);fill(ellipse(x-.025,-.045,.033,.044),'#ffffff')};
 let p;
 switch(id){
 case 'circle':p=ellipse(0,0,.46,.46);break;
 case 'oval':p=ellipse(0,0,.48,.32);break;
 case 'square':p=[[-.44,-.44],[.44,-.44],[.44,.44],[-.44,.44]];break;
 case 'triangle':p=[[0,-.48],[.48,.4],[-.48,.4]];break;
 case 'star':p=Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,r=i%2?.22:.49;return[Math.cos(a)*r,Math.sin(a)*r]});break;
 case 'heart':p=Array.from({length:64},(_,i)=>{const t=i/64*Math.PI*2;return[Math.sin(t)**3*.46,-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*.028]});break;
 case 'cloud':{const segments=[[[ -.40,.27],[-.65,.10],[-.48,-.25],[-.24,-.16]],[[-.24,-.16],[-.24,-.52],[.22,-.52],[.27,-.20]],[[.27,-.20],[.53,-.28],[.65,.13],[.40,.27]],[[.40,.27],[.16,.29],[-.16,.29],[-.40,.27]]];p=segments.flatMap(([a,b,c,d])=>Array.from({length:16},(_,i)=>{const t=i/16,u=1-t;return[0,1].map(k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k])}));break;}
 case 'eyes':eye(-.25);eye(.25);break;
 case 'sleepy':line(arc(-.25,-.02,.14,.1,0,Math.PI));line(arc(.25,-.02,.14,.1,0,Math.PI));break;
 case 'wink':eye(-.25);line([[.12,-.09],[.32,0],[.12,.09]]);break;
 case 'smile':line(arc(0,-.12,.35,.32,0,Math.PI));break;
 case 'mouth':fill(ellipse(0,0,.27,.35),ink);fill(ellipse(0,.18,.18,.1),'#ef637d');break;
 case 'nose':fill(ellipse(0,0,.19,.14),colour);line([...ellipse(0,0,.19,.14),[.19,0]]);break;
 case 'cat-nose':fill([[-.22,-.12],[.22,-.12],[0,.10]],colour);line([[-.22,-.12],[.22,-.12],[0,.10],[-.22,-.12]]);line([[0,.10],[0,.27],[-.12,.33]]);line([[0,.27],[.12,.33]]);break;
 case 'blush':fill(ellipse(-.29,0,.18,.11),colour);fill(ellipse(.29,0,.18,.11),colour);break;
 }
 if(p){fill(p,style==='outline'?'#ffffff':colour);line([...p,p[0]])}
 SquishyFoamArt.validate({version:2,base:'#ffffff',marks});return marks;
}
globalThis.SquishyFoamStamps={catalog,create};
})();
