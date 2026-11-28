(() => {
'use strict';
function create(){if(!globalThis.document?.createElement)return null;const canvas=document.createElement('canvas');let gl;try{gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,stencil:true,preserveDrawingBuffer:true});if(!gl?.createShader)return null;let lost=false;canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;window.dispatchEvent(new CustomEvent('squishylab:3d-context-lost'))});
 const vertex='attribute vec4 a_clip;attribute vec3 a_normal;attribute vec3 a_rest;attribute float a_kind;attribute vec3 a_colour;attribute float a_atten;attribute float a_artFacing;varying vec3 v_normal;varying vec3 v_rest;varying float v_kind;varying vec3 v_colour;varying float v_atten;varying float v_artFacing;void main(){gl_Position=vec4(a_clip.xyz*a_clip.w,a_clip.w);v_normal=a_normal;v_rest=a_rest;v_kind=a_kind;v_colour=a_colour;v_atten=a_atten;v_artFacing=a_artFacing;}';
 const fragment=`precision mediump float;varying vec3 v_normal;varying vec3 v_rest;varying float v_kind;varying vec3 v_colour;varying float v_atten;varying float v_artFacing;uniform vec3 u_tone0,u_tone1,u_tone2,u_tone3;uniform float u_count,u_swirl,u_angle,u_foam,u_layer,u_shape,u_painted,u_hasRelief;uniform sampler2D u_relief;uniform vec4 u_bounds;uniform vec2 u_grid;
 vec3 tone(float i){if(i<.5)return u_tone0;if(i<1.5)return u_tone1;if(i<2.5)return u_tone2;return u_tone3;}
 void main(){vec3 n=normalize(v_normal);vec3 base=u_tone0;if(u_swirl>.5){float a=atan(v_rest.y,v_rest.x)+length(v_rest.xy)*5.0+v_rest.z*2.0+u_angle;vec3 sum=vec3(0.0);float total=0.0;for(int i=0;i<4;i++){float k=float(i);if(k<u_count){float w=exp(4.0*cos(a+k*6.2831853/u_count));sum+=tone(k)*w;total+=w;}}base=sum/max(total,.001);}float foam=u_foam;vec3 light=normalize(vec3(-.45,.65,1.0));float ndl=max(dot(n,light),0.0);float facing=clamp(n.z,0.0,1.0);float rim=pow(1.0-facing,2.5);float fresnel=.04+.96*pow(1.0-facing,5.0);
 vec2 local=clamp((v_rest.xy-u_bounds.xy)/u_bounds.zw,0.0,1.0);vec2 uv=vec2(.12+.76*local.x,.12+.76*(1.0-local.y));uv=(uv+vec2(mod(u_shape,u_grid.x),floor(u_shape/u_grid.x)))/u_grid;if(u_painted>.5)uv=vec2(.5+v_rest.x/2.15,.5-v_rest.y/2.15);vec4 art=texture2D(u_relief,uv);if(u_painted>.5)base=mix(base,art.rgb,art.a*smoothstep(.55,.90,v_artFacing)*smoothstep(.12,.32,abs(n.z)));float relief=mix(1.0,.66+dot(art.rgb,vec3(.2126,.7152,.0722))*.48,art.a*max(facing,0.0)*.8*u_hasRelief);
 if(u_painted>.5)relief=1.0;float spec=pow(max(dot(n,normalize(light+vec3(0.0,0.0,1.0))),0.0),mix(88.0,9.0,foam));float window=exp(-pow((n.x+.30)/.16,2.0)-pow((n.y-.32)/.40,2.0));float ribbon=exp(-pow((n.x-.58)/.045,2.0)-pow((n.y+.1)/.75,2.0));float grain=sin(v_rest.x*170.0+v_rest.y*98.0)*sin(v_rest.z*127.0-v_rest.y*59.0)*.014*foam;
 vec3 tint=pow(base,vec3(2.2));vec3 scatter=mix(tint,vec3(1.0,.92,.98),(.12+.13*facing)*(1.0-foam*.6));vec3 linear=scatter*(.60+ndl*.40+grain)*relief;linear=mix(linear,tint*.50+vec3(.20,.15,.27),rim*.34*(1.0-foam));linear+=vec3(1.0,.97,.94)*spec*mix(1.1,.035,foam)+vec3(1.0)*window*mix(.75,.025,foam)+vec3(.58,.90,1.0)*ribbon*.52*(1.0-foam)+vec3(.65,.48,1.0)*rim*.12*(1.0-foam);
 float opacity=u_layer<.5?1.0:mix(.18+.34*rim+.38*window,1.0,foam);
 if(v_kind>.5){linear=pow(v_colour,vec3(2.2))*(.50+.50*ndl)*v_atten;linear+=vec3(1.0)*spec*(v_kind>1.5?2.4:.35);if(v_kind>1.5){float flash=pow(abs(dot(n,normalize(vec3(-.30,.45,1.0)))),16.0);linear+=mix(vec3(.30,.8,1.0),vec3(1.0,.55,.9),n.x*.5+.5)*flash*.8;}opacity=1.0;}
 gl_FragColor=vec4(pow(clamp(linear,0.0,1.0),vec3(1.0/2.2)),opacity);}`;
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('3D shader unavailable');return s}
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);const names=[['a_clip',4],['a_normal',3],['a_rest',3],['a_kind',1],['a_colour',3],['a_atten',1],['a_artFacing',1]];let offset=0;for(const[name,size]of names){const at=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,size,gl.FLOAT,false,64,offset*4);offset+=size}gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 const reliefTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,reliefTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,0]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 function setRelief(image){if(lost)return;if(!image){gl.bindTexture(gl.TEXTURE_2D,reliefTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,0]));return}gl.bindTexture(gl.TEXTURE_2D,reliefTexture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)}
 const colours=new Map(), uniforms=new Map();
 function rgb(hex){
  if(!colours.has(hex))colours.set(hex,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255));
  return colours.get(hex);
 }
 function uniform(name){
  if(!uniforms.has(name))uniforms.set(name,gl.getUniformLocation(program,name));
  return uniforms.get(name);
 }
 let vertexData=new Float32Array(0);
 function draw(items,appearance,recipe,ref,width,height,transform,inclusions=[]){if(lost||gl.isContextLost())return false;if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);gl.useProgram(program);
  const length=(items.length+inclusions.length)*48;
  if(vertexData.length<length)vertexData=new Float32Array(length);
  let k=0;
  for(const batch of [items,inclusions])for(const item of batch)for(let j=0;j<3;j++){
   const p=item.p[j],normal=transform(item.normals?.[j]||item.normal||[0,0,1]);
   const rest=item.rest?.[j]||item.world?.[j]||[0,0,0],colour=rgb(item.tint||'#FFFFFF');
   vertexData[k++]=p.x/ref[0]*2-1;
   vertexData[k++]=1-p.y/ref[1]*2;
   vertexData[k++]=-p.z/4.5;
   vertexData[k++]=4.5-p.z;
   for(const value of normal)vertexData[k++]=value;
   for(const value of rest)vertexData[k++]=value;
   vertexData[k++]=item.solid?(item.metal?2:1):0;
   for(const value of colour)vertexData[k++]=value;
   vertexData[k++]=item.attenuation??1;vertexData[k++]=item.artFacing?.[j]??1;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,vertexData.subarray(0,length),gl.DYNAMIC_DRAW);
  const bodyCount=items.length*3;
  const drawBody=()=>gl.drawArrays(gl.TRIANGLES,0,bodyCount);
  for(let i=0;i<4;i++)gl.uniform3fv(uniform('u_tone'+i),rgb(appearance.tones[i]||appearance.tones[0]));gl.uniform1f(uniform('u_count'),appearance.tones.length);gl.uniform1f(uniform('u_swirl'),appearance.swirl?1:0);gl.uniform1f(uniform('u_angle'),recipe.swirlAngle||0);gl.uniform1f(uniform('u_foam'),recipe._surfaceRoughness??(recipe.materialId==='foam'?1:0));gl.uniform1f(uniform('u_painted'),recipe.foamArt?1:0);gl.uniform1f(uniform('u_hasRelief'),recipe._hasRelief?1:0);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,reliefTexture);gl.uniform1i(uniform('u_relief'),0);gl.uniform2fv(uniform('u_grid'),recipe._artGrid||[3,2]);gl.uniform1f(uniform('u_shape'),recipe._artFrame??Math.max(0,['cube','star','heart','cloud','bear','blob'].indexOf(recipe.mouldId)));gl.uniform4fv(uniform('u_bounds'),recipe._bodyBounds||[-1,-1,2,2]);
  // 1: opaque scattering body + silhouette. 2: true3D interiors. 3: glossy front skin.
  gl.uniform1f(uniform('u_layer'),0);
  gl.enable(gl.STENCIL_TEST);gl.stencilMask(255);gl.stencilFunc(gl.ALWAYS,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);gl.colorMask(true,true,true,true);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);drawBody();
  if(!inclusions.length){gl.disable(gl.STENCIL_TEST);return true}
  gl.colorMask(true,true,true,true);gl.stencilFunc(gl.EQUAL,1,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,bodyCount,inclusions.length*3);
  // Resolve the nearest skin surface before blending, including concave grip dents.
  gl.clear(gl.DEPTH_BUFFER_BIT);gl.colorMask(false,false,false,false);gl.depthMask(true);drawBody();gl.colorMask(true,true,true,true);
  gl.uniform1f(uniform('u_layer'),1);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);drawBody();gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.STENCIL_TEST);return true}
 return {canvas,draw,setRelief};
 }catch{return null}}
globalThis.SquishyScene09WebGL={create};
})();
