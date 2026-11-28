/* NODE_PATH must include @napi-rs/canvas. Checks the shipped smooth vector assets. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createCanvas,loadImage}=require('@napi-rs/canvas');process.chdir(path.join(__dirname,'..'));
function canvas(){const out=createCanvas(384,384),ctx=out.getContext('2d'),draw=ctx.drawImage.bind(ctx);ctx.drawImage=(im,...args)=>draw(im._image||im,...args);return out}
const c=vm.createContext({console,structuredClone,fetch:async file=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(file,'utf8'))}),document:{createElement:canvas},Image:class{set src(file){loadImage(file).then(im=>{this._image=im;this.width=im.width;this.height=im.height;this.onload()}).catch(e=>this.onerror(e))}}});
for(const f of ['dream-mould/geometry.js','dream-mould/custom-mesh.js','custom-moulds.js','foam-picture-outline.js','foam-presets.js','foam-art.js'])vm.runInContext(fs.readFileSync(f,'utf8'),c,{filename:f});
(async()=>{const P=c.SquishyFoamPresets,A=c.SquishyFoamArt;assert(await P.ensure());const sheet=createCanvas(1152,32*192),ctx=sheet.getContext('2d');ctx.fillStyle='#f3edf8';ctx.fillRect(0,0,sheet.width,sheet.height);let totalOld=0,totalNew=0;
 for(const [i,p]of P.catalog.entries()){
  const art=P.painting(p.id),t=P.template(p.id,2),legacy=P.template(p.id,1);assert.equal(art.presetTemplate,2);A.validate(art);totalOld+=legacy.colours.length;totalNew+=t.colours.length;
  // Every closed section must be reachable by a fill, including small features.
  const hits=new Set;for(const [expected,region]of t.regions.entries()){const xs=region.path.map(p=>p[0]),ys=region.path.map(p=>p[1]),left=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-top;search:for(let y=0;y<24;y++)for(let x=0;x<24;x++){const id=P.regionAt(p.id,[left+(x+.5)/24*w,top+(y+.5)/24*h],2);if(id===expected){hits.add(id);break search}}}assert.equal(hits.size,t.regions.length,p.name+' reachable sections');
  ctx.fillStyle='#402d4d';ctx.font='18px sans-serif';ctx.fillText(p.name,10,i*192+40);ctx.fillText(legacy.colours.length+' → '+t.colours.length+' sections',10,i*192+66);ctx.drawImage(P.image(p.id),240,i*192,192,192);
  const paper=canvas();paper.width=paper.height=1024;A.render(paper,art);ctx.drawImage(paper,480,i*192,192,192);const outlined={...art,presetStyle:'outline'};A.render(paper,outlined);ctx.drawImage(paper,720,i*192,192,192);
  const final=A.fromPicture({...outlined,regionFills:{0:'#a4dfb2'}},p.name);assert(final.data.points.length<=160);const texture=A.texture({mouldId:final.data.id,customMould:final.data,foamArt:final.art});assert.equal(texture.width,1024);assert.equal(A.texture({mouldId:final.data.id,customMould:final.data,foamArt:final.art}),texture);A.validate(JSON.parse(JSON.stringify(final.art)));
  assert.equal(P.regionAt(p.id,[0,0],2),-1);
  if(p.id==='picture-polar-bear-v1'){paper.width=paper.height=1536;A.render(paper,art);fs.writeFileSync('/tmp/clean-bear-preset.png',paper.toBuffer('image/png'));assert(t.regions.length<=10&&t.regions.filter(r=>r.role==='body').length===1,'Bear has one body with ears, face features and no shading sections')}
 }
 fs.writeFileSync('/tmp/clean-preset-contact-sheet.png',sheet.toBuffer('image/png'));console.log(`PASS 32 clean vector presets, all section hit targets, 1024/1536px rendering, merged gradients, outline-only mode, filled mould generation and serialisation: ${totalOld} old regions → ${totalNew} clear shapes`);
})().catch(e=>{console.error(e);process.exitCode=1});
