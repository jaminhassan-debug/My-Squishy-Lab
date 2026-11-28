"""Original game meshes estimated from real squishy toy shape families.
The research URLs describe visual references, not licensed scans or exact replicas.
"""
from pathlib import Path
import json,struct,zipfile,colorsys
import numpy as np
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
import trimesh
from PIL import Image
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/preset-3d';OUT.mkdir(exist_ok=True)
INPUT=json.loads((OUT/'model-inputs.json').read_text())
SOURCES={
'cube':{'url':'https://schylling.com/product/needoh-nice-cube/','basis':'Rounded cube, full width/depth, softly bevelled edges.'},
'bear':{'url':'https://schylling.com/product/needoh-gummy-bear/','basis':'Raised round ears, thick belly, short arms and projecting feet. Published dimensions 2.13 x 2.25 x 3.75 inches are a shape reference, not model scale.'},
'cat':{'url':'https://schylling.com/product/cool-cats-needoh/','basis':'Cat ears and tiny legs on a rounded three-dimensional body.'},
'pig':{'url':'https://schylling.com/product/needoh-dig-it-pig/','basis':'Rounded body, projecting snout, ears and feet; published 2 x 3 x 2.5 inch product proportions inform depth.'},
'axolotl':{'url':'https://www.fidgetsensorysquad.co.uk/products/ktl-cute-squishy-axolotl','basis':'Broad head, lateral gills, short limbs and a thick tail, estimated from listing photos.'},
'butter':{'url':'https://ssquishy.com/products/classic-butter-stick-slow-rise-squishy','basis':'Thick rounded rectangular butter bar; original markings omitted.'},
'dumpling':{'url':'https://www.thetoyshop.com/brands/crazy-fun-squishy-dumplings','basis':'Rounded bao body and gathered pleated crown. Colours and faces remain original game designs.'},
'cupcake':{'url':'https://toybloom.co.uk/product/sq-ice-cream-cupcake-slow-rise/','basis':'Tapered fluted cup with a raised swirled frosting mound.'},
'doughnut':{'url':'https://www.thetoyshop.com/sensory-toys/squishies/The-Big-Squij-Donut-Squishy-Sensory-Toy-%28Styles-Vary%29/p/585742','basis':'Thick rounded doughnut ring; the game uses a smaller central hole to retain its face.'},
'round':{'url':'https://schylling.com/brand/needoh/','basis':'Full round sensory-toy volumes; textures and character features are original estimates.'},
'food':{'url':'https://squeezu.com/collections/food-fruit-squishies','basis':'Recognisable fruit and snack forms with rounded, thick toy proportions.'},
'paw':{'url':'https://squeezu.com/collections/animal-character-squishies','basis':'Thick paw-pad squishy proportions, with raised toe pads.'}}

SOURCES.update({
 'bird':{'url':'https://squeezy.store/products/squishy-animal-stress-relief-toy','basis':'Penguin and owl squishy forms with a rounded body and small protruding beak.'},
 'frog':{'url':'https://stemeducationtoys.co.uk/product/cute-squishy-pet-by-hgl/','basis':'Rounded frog form with raised eyes; details adapted to the existing game design.'},
 'cow':{'url':'https://www.bmstores.co.uk/products/squeezy-highland-cow-toy-assorted-430924','basis':'Chunky cow squishy depth and small raised horns. The game retains its original calf markings.'}})

def smoothmin(a,b,k=.13):
 h=np.maximum(k-np.abs(a-b),0)/k
 return np.minimum(a,b)-h*h*k*.25

def family(name):
 if name in ['siamese','hero-cat']:return 'cat'
 if name in ['polar-bear','gummy-bear','glitter-bear','chipmunk','yeti','calf']:return 'bear'
 if 'axolotl' in name:return 'axolotl'
 if 'dumpling' in name:return 'dumpling'
 if name in ['butter-cube','galaxy-cube','rainbow-cube','heart-cube','cheese']:return 'cube'
 if name=='butter-bar':return 'butter'
 if name in ['pig','cupcake','doughnut','paw']:return name
 if name in ['strawberry','pear','ice-lolly']:return 'food'
 if name in ['rainbow-fluff','swirl-ball']:return 'round'
 return 'bear'

def field_for(name,grid):
 X,Y,Z=grid;field=np.full_like(X,10.)
 def ell(c,r,angle=0,k=.12):
  nonlocal field
  x=X-c[0];y=Y-c[1];z=Z-c[2];ca=np.cos(angle);sa=np.sin(angle);xx=ca*x+sa*y;yy=-sa*x+ca*y
  d=(np.sqrt((xx/r[0])**2+(yy/r[1])**2+(z/r[2])**2)-1)*min(r)
  field=smoothmin(field,d,k)
 def box(c,r,rounding=.15,k=.1):
  nonlocal field
  q=np.stack([np.abs(X-c[0])-r[0]+rounding,np.abs(Y-c[1])-r[1]+rounding,np.abs(Z-c[2])-r[2]+rounding],-1)
  d=np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(np.max(q,axis=-1),0)-rounding
  field=smoothmin(field,d,k)
 def cone(c,height,rx,rz,k=.12):
  nonlocal field
  t=(Y-c[1])/height;radius=np.maximum(1-np.clip(t,0,1),.03)
  d=np.maximum((np.sqrt(((X-c[0])/rx)**2+((Z-c[2])/rz)**2)-radius)*min(rx,rz),np.maximum(-t,t-1)*height)
  field=smoothmin(field,d,k)
 f=family(name)
 if f=='cube':
  box((0,0,0),(.8,.8,.72),.18)
  if name=='cheese':
   for x,y,r in [(-.42,.4,.16),(.4,.37,.13),(-.45,-.36,.17),(.45,-.4,.15),(0,-.5,.12)]:
    hole=np.sqrt((X-x)**2+(Y-y)**2+(Z-.72)**2)-r;field=np.maximum(field,-hole)
   for x,z in [(-.35,.2),(.35,-.2)]:field=np.maximum(field,-(np.sqrt((X-x)**2+(Y-.8)**2+(Z-z)**2)-.15))
 elif f=='butter':box((0,0,0),(.92,.43,.4),.14)
 elif f=='round':
  ell((0,0,0),(.82,.82,.79))
  if name=='rainbow-fluff':field+=.026*np.cos(np.arctan2(Y,X)*20)*np.sin(np.arctan2(np.sqrt(X*X+Y*Y),Z)*18)**2
 elif f=='doughnut':
  field=np.sqrt((np.sqrt(X*X+Y*Y)-.47)**2+(Z/.8)**2)-.38
 elif f=='cupcake':
  t=np.clip((Y+.8)/.95,0,1);a=np.arctan2(Z,X);radius=.43+.17*t+.025*np.cos(a*12)
  field=np.maximum(np.sqrt(X*X+Z*Z)-radius,np.maximum(-.8-Y,Y-.15))
  ell((0,.18,0),(.72,.26,.66),k=.08);ell((-.05,.4,0),(.55,.3,.52));ell((.04,.64,0),(.33,.25,.32));cone((.0,.7,0),.3,.19,.19)
 elif f=='paw':
  ell((0,-.25,0),(.68,.52,.27))
  for x,y,rx,ry in [(-.67,.3,.25,.3),(-.26,.65,.23,.3),(.26,.65,.23,.3),(.67,.3,.25,.3)]:ell((x,y,0),(rx,ry,.27),k=.18)
  for x,y in [(-.67,.3),(-.26,.65),(.26,.65),(.67,.3)]:ell((x,y,.21),(.18,.22,.13))
  ell((0,-.18,.23),(.4,.32,.16))
 elif name=='strawberry':
  r=.68*np.sqrt(np.maximum(.01,1-((Y-.05)/.82)**2))*(.78+.25*np.clip(Y+.6,0,1.4))
  field=np.maximum(np.sqrt(X*X+(Z/0.86)**2)-r,np.maximum(-.8-Y,Y-.8))
  for a in np.arange(5)*np.pi*2/5:ell((.22*np.cos(a),.7,.22*np.sin(a)),(.28,.08,.18),angle=.4*np.sin(a),k=.08)
  ell((0,.85,0),(.09,.19,.09),k=.08)
 elif name=='pear':
  ell((0,-.28,0),(.69,.58,.61));ell((0,.3,0),(.43,.6,.4));ell((-.03,.87,0),(.085,.19,.08),angle=-.18);ell((.2,.81,0),(.26,.095,.1),angle=.35)
 elif name=='ice-lolly':box((0,.12,0),(.56,.75,.33),.28);box((0,-.76,0),(.13,.34,.13),.1)
 elif f=='axolotl':
  ell((0,-.3,-.04),(.41,.52,.36));ell((0,.35,.03),(.65,.43,.43))
  for side in [-1,1]:
   for y,a in [(.6,.38),(.34,0),(.1,-.38)]:ell((side*.7,y,0),(.31,.14,.19),angle=side*a,k=.13)
   ell((side*.38,-.32,.19),(.2,.15,.2));ell((side*.25,-.73,.1),(.22,.13,.22))
  for x,y,z,r in [(.24,-.7,-.17,.22),(.46,-.62,-.23,.19),(.6,-.43,-.25,.15),(.62,-.23,-.26,.1)]:ell((x,y,z),(r,r*.9,r*.65),k=.13)
 else:
  # Connected anatomical pieces create a thick body with an actual front and
  # back. They are not copies of the flat drawing stacked behind one another.
  ell((0,-.35,-.04),(.62,.6,.43));ell((0,.28,.01),(.66,.52,.48))
  for side in [-1,1]:
   ell((side*.52,-.24,.18),(.2,.3,.22),angle=side*.2)
   ell((side*.31,-.77,.19),(.25,.17,.27))
  if name in ['siamese','hero-cat']:
   for side in [-1,1]:cone((side*.47,.56,0),.4,.25,.24)
   # Tail curves out from the back and stays connected to the rump.
   for x,y in [(.44,-.56),(.66,-.46),(.72,-.25)]:ell((x,y,-.3),(.17,.22,.16),k=.15)
  elif name in ['polar-bear','gummy-bear','glitter-bear','chipmunk','yeti','calf']:
   for side in [-1,1]:ell((side*.49,.73,0),(.23,.23,.22))
   if name in ['polar-bear','chipmunk']:ell((0,.05,.41),(.27,.2,.13))
   if name in ['yeti','calf']:
    for side in [-1,1]:cone((side*.38,.75,0),.3,.12,.12)
  elif name=='pig':
   for side in [-1,1]:ell((side*.48,.68,.04),(.23,.23,.16),angle=side*.3)
   ell((0,.12,.46),(.24,.16,.18))
  elif name=='frog':
   for side in [-1,1]:ell((side*.43,.62,.08),(.25,.26,.25));ell((side*.53,-.68,.2),(.32,.16,.28))
  elif name in ['penguin','owl']:
   for side in [-1,1]:ell((side*.6,-.15,-.02),(.18,.41,.24),angle=side*.25)
   ell((0,.1,.46),(.14,.1,.18))
   if name=='owl':
    for side in [-1,1]:cone((side*.46,.56,0),.27,.19,.18)
  elif name=='ladybird':
   ell((0,-.2,-.05),(.74,.7,.57))
   for side in [-1,1]:ell((side*.35,.79,.05),(.08,.2,.075),angle=-side*.3);ell((side*.4,.94,.05),(.13,.13,.13))
 return field

def bao():
 seg=48;rings=24;verts=[[0,-.52,0]];faces=[]
 for j in range(1,rings):
  u=j/rings;t=max(0,(u-.22)/.78);radius=.88*np.sin(u/.22*np.pi/2)**.55 if u<.22 else .88*np.cos(t*np.pi/2)**.82;y=-.52+u*.3 if u<.22 else -.454+t*1.27;pleat=np.sin(np.pi*t)**1.15
  for i in range(seg):
   a=i/seg*2*np.pi;fold=np.cos(10*(a+t*.24));r=radius*(1+pleat*(.14*fold-.025*np.cos(20*(a+t*.24))))
   verts.append([np.cos(a)*r,y+fold*pleat*.045,np.sin(a)*r*.82])
 top=len(verts);verts.append([0,.816,0])
 for i in range(seg):faces.append([0,1+(i+1)%seg,1+i])
 for j in range(rings-2):
  for i in range(seg):a=1+j*seg+i;b=1+j*seg+(i+1)%seg;faces.extend([[a,b,a+seg],[b,b+seg,a+seg]])
 for i in range(seg):faces.append([top,1+(rings-2)*seg+i,1+(rings-2)*seg+(i+1)%seg])
 return trimesh.Trimesh(np.array(verts),np.array(faces),process=True)

models=[];chunks=[b'SQ3D',struct.pack('<HH',1,len(INPUT))];manifest={'version':1,'estimated':True,'downloadArchive':'My_Squishy_Lab_3D_Assets.zip','sources':SOURCES,'models':[]}
for item in INPUT:
 pid=item['id'];name=pid.removeprefix('picture-').removesuffix('-v1');fam=family(name);refkey={'penguin':'bird','owl':'bird','frog':'frog','calf':'cow'}.get(name,fam)
 if fam=='dumpling':mesh=bao()
 else:
  for n in [32,30,28,26,24,22]:
   lo=-1.35;hi=1.35;v=np.linspace(lo,hi,n);grid=np.meshgrid(v,v,v,indexing='ij');field=field_for(name,grid)
   verts,faces,_,_=marching_cubes(field,0,spacing=((hi-lo)/(n-1),)*3,allow_degenerate=False,gradient_direction='ascent')
   mesh=trimesh.Trimesh(verts+lo,faces,process=True);mesh.fix_normals()
   parts=mesh.split(only_watertight=False)
   if len(parts)>1:mesh=max(parts,key=lambda p:p.area)
   if len(mesh.vertices)<=1800:break
 mesh.fix_normals()
 if mesh.volume<0:mesh.invert()
 assert mesh.is_watertight and mesh.is_winding_consistent,pid
 trimesh.smoothing.filter_taubin(mesh,lamb=.5,nu=.53,iterations=4)
 # Fit the source drawing frame so colouring lands at the same x/y positions.
 target=np.array(item['outline'])*[2.15,-2.15]+[-1.075,1.075]
 oldmin=mesh.bounds[0].copy();oldsize=mesh.extents.copy();newmin=target.min(axis=0);newsize=target.ptp(axis=0) if hasattr(target,'ptp') else np.ptp(target,axis=0)
 mesh.vertices[:,:2]=(mesh.vertices[:,:2]-oldmin[:2])/oldsize[:2]*newsize+newmin
 mesh.vertices[:,2]*=np.mean(newsize/oldsize[:2])
 if name in ['glitter-bear','galaxy-dumpling','rainbow-cube']:mesh.vertices[:,2]*=1.025
 mesh.vertices=np.round(mesh.vertices*16384)/16384
 mesh.merge_vertices(digits_vertex=6);mesh.update_faces(mesh.nondegenerate_faces(height=1e-7));mesh.remove_unreferenced_vertices();mesh.fix_normals()
 if not mesh.is_watertight:trimesh.repair.fill_holes(mesh)
 assert mesh.is_watertight and mesh.is_winding_consistent,pid+' quantised topology'
 normals=mesh.vertex_normals.copy()
 xyz=np.round(mesh.vertices*16384).astype('<i2');indices=mesh.faces.astype('<u2');reflected=mesh.vertices.copy();reflected[:,2]*=-1;opposite=cKDTree(mesh.vertices).query(reflected)[1].astype('<u2')
 assert len(mesh.vertices)<1801 and len(mesh.faces)<4000,(pid,len(mesh.vertices))
 encoded=pid.encode();chunks.extend([struct.pack('<B',len(encoded)),encoded,struct.pack('<HH',len(xyz),len(indices)),xyz.tobytes(),indices.tobytes(),opposite.tobytes()])
 rough=.22 if fam in ['cube','bear','axolotl','round','paw','dumpling'] else .78
 colour=item['art']['base'];rgba=[int(colour[i:i+2],16) for i in [1,3,5]]+[255]
 texture=Image.open(OUT/'textures'/f'{pid}.png').convert('RGBA')
 front=trimesh.visual.material.PBRMaterial(name='Colourable face',baseColorTexture=texture,metallicFactor=0,roughnessFactor=rough)
 body=trimesh.visual.material.PBRMaterial(name='Solid rounded sides and back',baseColorFactor=rgba,metallicFactor=0,roughnessFactor=rough)
 uvs=np.column_stack([.5+mesh.vertices[:,0]/2.15,.5+mesh.vertices[:,1]/2.15]);is_front=(mesh.face_normals[:,2]>.4)&(mesh.triangles_center[:,2]>0)
 mesh.visual=trimesh.visual.texture.TextureVisuals(uv=uvs,material=trimesh.visual.material.MultiMaterial([front,body]),face_materials=np.where(is_front,0,1))
 mesh.vertex_normals=normals
 scene=trimesh.Scene(mesh);scene.metadata={'name':item['name'],'estimatedFromRealToyReferences':True,'source':SOURCES[refkey]['url']};(OUT/f'{pid}.glb').write_bytes(scene.export(file_type='glb'))
 entry={'id':pid,'name':item['name'],'family':fam,'vertices':len(xyz),'triangles':len(indices),'roughness':rough,'estimated':True,'reference':SOURCES[refkey]['url'],'depthRatio':round(float(mesh.extents[2]/max(mesh.extents[:2])),3),'glb':f'{pid}.glb'}
 models.append(entry);manifest['models'].append(entry);print(item['name'],len(xyz),len(indices),entry['depthRatio'])
(OUT/'meshes-v1.bin').write_bytes(b''.join(chunks));(OUT/'manifest-v1.json').write_text(json.dumps(manifest,separators=(',',':')))
with zipfile.ZipFile(OUT/'My_Squishy_Lab_3D_Assets.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in OUT.glob('*.glb'):z.write(f,f.name)
 z.write(OUT/'manifest-v1.json','references-and-models.json')
 if (OUT/'README.md').exists():z.write(OUT/'README.md','REFERENCE_GUIDE.md')
 z.writestr('README.txt','32 original estimated squishy toy meshes. Reference products inform proportions, not exact copies or licensed scans.\nGLB files contain embedded face textures and a solid side/back material. No external textures are needed.\nThe live game uses the same geometry from meshes-v1.bin, preserving colouring and squeeze/recovery.\n')
print('Built 32 GLB assets, runtime mesh bundle and asset ZIP')
