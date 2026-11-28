/* Run with NODE_PATH pointing to installed @napi-rs/canvas. Uses actual preset PNGs. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
process.chdir(path.join(__dirname,'..'));
function canvas(){const out=createCanvas(384,384),ctx=out.getContext('2d'),draw=ctx.drawImage.bind(ctx);ctx.drawImage=(im,...args)=>draw(im._image||im,...args);return out}
const c=vm.createContext({console,structuredClone,fetch:process.argv.includes('--use-assets')?async file=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(file,'utf8'))}):undefined,window:{},document:{createElement:canvas},Image:class{set src(file){loadImage(file).then(im=>{this._image=im;this.width=im.width;this.height=im.height;this.onload()}).catch(e=>this.onerror(e))}}});
for(const file of ['dream-mould/geometry.js','dream-mould/custom-mesh.js','custom-moulds.js','foam-picture-outline.js','foam-presets.js','foam-art.js','dumpling-catalog.js','vendor/spectral.min.js','scene04-model.js','scene09-volume.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c,{filename:file});
c.SquishyScene09Renderer={};vm.runInContext(fs.readFileSync('scene09-volume-render.js','utf8'),c);
(async()=>{
 const P=c.SquishyFoamPresets,A=c.SquishyFoamArt;assert(await P.ensure());let count=0,max=0;const atlas=createCanvas(768,1536),atlasCtx=atlas.getContext('2d'),manifest={version:1,size:192,presets:{}};
 const sheet=createCanvas(900,800),sheetCtx=sheet.getContext('2d');sheetCtx.fillStyle='#fff7ec';sheetCtx.fillRect(0,0,900,800);
 for(const preset of P.catalog){
  console.log('Checking',preset.name);const art={...P.painting(preset.id),presetTemplate:1},t=P.template(preset.id);assert(t.colours.length>1&&t.colours.length<=96);max=Math.max(max,t.colours.length);const encoded=atlasCtx.createImageData(192,192);for(let i=0;i<t.mask.length;i++)if(t.mask[i])encoded.data.set([t.regions[i]+1,t.lines[i]?255:0,0,255],i*4);atlasCtx.putImageData(encoded,(count%4)*192,Math.floor(count/4)*192);manifest.presets[preset.id]={frame:count,colours:t.colours,dominant:t.dominant};
  const cleared={...art,presetStyle:'outline'},paper=canvas();A.render(paper,cleared);const before=paper.getContext('2d').getImageData(0,0,384,384).data;
  const region=t.regions.find(v=>v>=0);cleared.regionFills={[region]:'#ef637d'};A.validate(cleared);A.render(paper,cleared);const after=paper.getContext('2d').getImageData(0,0,384,384).data;
  let changed=0;for(let i=0;i<t.regions.length;i++){const x=i%192,y=Math.floor(i/192),k=((y*2)*384+x*2)*4;if(t.regions[i]===region&&!t.lines[i]){if(after[k]!==before[k]||after[k+1]!==before[k+1])changed++}if(t.lines[i])assert.equal(after[k+3],before[k+3]);if(t.regions[i]!==region&&!t.lines[i]&&[i-1,i+1,i-192,i+192].every(j=>t.regions[j]===t.regions[i]&&!t.lines[j])){assert.equal(after[k],before[k]);assert.equal(after[k+1],before[k+1]);assert.equal(after[k+2],before[k+2])}if(!t.mask[i])assert.equal(after[k+3],before[k+3])}assert(changed>0,'Fill changes chosen section');
  const final=A.fromPicture(cleared,preset.name),solver=c.SquishyScene09Volume.create({shape:final.data.id,material:'foam',interactive:true});assert(solver.nodes.every(n=>n.rest.every(Number.isFinite)));assert(solver.nodes.length<1800);count++;
  if(preset.id==='picture-gummy-bear-v1'&&!process.argv.includes('--skip-render')){
   const preview=canvas(),renderer=c.SquishyScene09Renderer.create(preview,{skipLegacy:true});await renderer.ready;
   const solid=A.fromPicture(art,preset.name),body=c.SquishyScene09Volume.create({shape:solid.data.id,material:'foam'}),context={recipe:{mouldId:solid.data.id,customMould:solid.data,foamArt:solid.art,materialId:'foam',colourIds:['pink'],mixAmount:0,faceId:'none'},seed:42};
   for(const [j,rotation]of [0,90,180].entries()){renderer.draw(context,body,{texture:true,heroOnly:true,rotation,pitch:12});sheetCtx.drawImage(preview,j*300,0,300,300)}
   sheetCtx.drawImage(P.image(preset.id),0,400,240,240);A.render(paper,art);sheetCtx.drawImage(paper,300,400,240,240);A.render(paper,{...art,presetStyle:'outline'});sheetCtx.drawImage(paper,600,400,240,240);
  }
 }
 if(process.argv.includes('--write-assets')){fs.writeFileSync('assets/studio-presets/colour-regions-v1.png',atlas.toBuffer('image/png'));fs.writeFileSync('assets/studio-presets/colour-regions-v1.json',JSON.stringify(manifest))}
 if(!process.argv.includes('--skip-render'))fs.writeFileSync('/tmp/squishy-colouring-render-check.png',sheet.toBuffer('image/png'));
 console.log(`PASS ${count} real presets: bounded colour regions, outline-only mode, section fills, unchanged exterior, 3D geometry; maximum ${max} regions. ${process.argv.includes('--skip-render')?'Region assets verified.':'Front/side/back rendered to /tmp/squishy-colouring-render-check.png'}`);
})().catch(e=>{console.error(e);process.exitCode=1});
