"""Render the shipped game meshes, not AI mock-ups of their appearance."""
from pathlib import Path
import json,struct
import numpy as np
from PIL import Image,ImageDraw
import trimesh
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/preset-3d';manifest=json.loads((OUT/'manifest-v1.json').read_text());data=(OUT/'meshes-v1.bin').read_bytes();at=8

def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def render(mesh,meta,texture,yaw=-22,pitch=12,n=192):
 verts=mesh.vertices;normals=mesh.vertex_normals;a=np.deg2rad(yaw);b=np.deg2rad(pitch);rot=np.array([[np.cos(a),0,np.sin(a)],[np.sin(b)*np.sin(a),np.cos(b),-np.sin(b)*np.cos(a)],[-np.cos(b)*np.sin(a),np.sin(b),np.cos(b)*np.cos(a)]])
 world=verts@rot.T;vn=normals@rot.T;proj=world[:,:2]*(4.5/(4.5-world[:,2]))[:,None];lo=proj.min(axis=0);hi=proj.max(axis=0);scale=(n-24)/max(hi-lo);xy=(proj-(lo+hi)/2)*[scale,-scale]+n/2
 canvas=np.zeros((n,n,4),float);depth=np.full((n,n),-100.);base=np.array([int(meta['colour'][i:i+2],16) for i in (1,3,5)])/255;light=np.array([-.45,.65,1.]);light/=np.linalg.norm(light);half=light+[0,0,1];half/=np.linalg.norm(half)
 for ids in mesh.faces:
  p=xy[ids];d=np.linalg.det(np.array([p[1]-p[0],p[2]-p[0]]))
  if abs(d)<1e-6:continue
  if (vn[ids].mean(axis=0))[2]<-.05:continue
  x0,y0=np.maximum(0,np.floor(p.min(axis=0)).astype(int));x1,y1=np.minimum(n-1,np.ceil(p.max(axis=0)).astype(int))
  if x1<x0 or y1<y0:continue
  X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);q=np.stack([X-p[0,0],Y-p[0,1]],-1)
  w1=(q[...,0]*(p[2,1]-p[0,1])-q[...,1]*(p[2,0]-p[0,0]))/d;w2=((p[1,0]-p[0,0])*q[...,1]-(p[1,1]-p[0,1])*q[...,0])/d;w=np.stack([1-w1-w2,w1,w2],-1);z=w@world[ids,2];valid=(w.min(axis=-1)>=-1e-5)&(z>depth[y0:y1+1,x0:x1+1]);
  if not valid.any():continue
  N=w@vn[ids];N/=np.maximum(1e-8,np.linalg.norm(N,axis=-1,keepdims=True));rest=w@verts[ids];rn=w@normals[ids]
  U=np.clip((.5+rest[...,0]/2.15)*(texture.shape[1]-1),0,texture.shape[1]-1);V=np.clip((.5-rest[...,1]/2.15)*(texture.shape[0]-1),0,texture.shape[0]-1);u=U.astype(int);v=V.astype(int);uu=np.minimum(u+1,texture.shape[1]-1);vv=np.minimum(v+1,texture.shape[0]-1);fu=(U-u)[...,None];fv=(V-v)[...,None];tex=((texture[v,u]*(1-fu)+texture[v,uu]*fu)*(1-fv)+(texture[vv,u]*(1-fu)+texture[vv,uu]*fu)*fv)/255;mask=smooth(.35,.8,rn[...,2])*tex[...,3]
  rgb=base*(1-mask[...,None])+tex[...,:3]*mask[...,None];diff=np.maximum(0,N@light);spec=np.maximum(0,N@half)**(16+60*(1-meta['roughness']))*(.04+.35*(1-meta['roughness']));rgb=rgb*(.67+.33*diff[...,None])+spec[...,None]
  canvas[y0:y1+1,x0:x1+1,:3][valid]=np.clip(rgb[valid],0,1);canvas[y0:y1+1,x0:x1+1,3][valid]=1;depth[y0:y1+1,x0:x1+1][valid]=z[valid]
 return Image.fromarray(np.round(canvas*255).astype('uint8'))

atlas=Image.new('RGBA',(768,1536));sheet=Image.new('RGB',(960,32*224),'#fff7ec');draw=ImageDraw.Draw(sheet);inputs={r['id']:r for r in json.loads((OUT/'model-inputs.json').read_text())}
for i,meta in enumerate(manifest['models']):
 length=data[at];at+=1;pid=data[at:at+length].decode();at+=length;nv,nf=struct.unpack_from('<HH',data,at);at+=4;xyz=np.frombuffer(data,'<i2',nv*3,at).reshape(-1,3).astype(float)/16384;at+=nv*6;faces=np.frombuffer(data,'<u2',nf*3,at).reshape(-1,3);at+=nf*6+nv*2;mesh=trimesh.Trimesh(xyz,faces,process=False);meta={**meta,'colour':inputs[pid]['art']['base']};texture=np.asarray(Image.open(OUT/'textures'/f'{pid}.png').convert('RGBA'))
 preview=render(mesh,meta,texture,n=384).resize((192,192),Image.Resampling.LANCZOS);atlas.alpha_composite(preview,(i%4*192,i//4*192));draw.text((8,i*224+30),meta['name'],fill='#402d4d');draw.text((8,i*224+52),f"{meta['vertices']} vertices",fill='#402d4d')
 for j,angle in enumerate([-22,90,180]):
  im=render(mesh,meta,texture,yaw=angle,n=384).resize((224,224),Image.Resampling.LANCZOS);sheet.paste(im,(240+j*240,i*224),im)
 if pid in ['picture-polar-bear-v1','picture-cupcake-v1','picture-gold-axolotl-v1','picture-butter-cube-v1']:
  im=render(mesh,meta,texture,n=768);im.save('/tmp/'+pid+'-3d.png')
atlas.save(OUT/'preview-atlas-v1.png');sheet.save('/tmp/preset-3d-angle-check.png');print('Rendered all 32 true meshes at front, side and back angles')
