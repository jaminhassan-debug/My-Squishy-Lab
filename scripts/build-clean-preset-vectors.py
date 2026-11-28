"""Build smooth colouring shapes, excluding photographic shading boundaries."""
from pathlib import Path
import json, colorsys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT=Path(__file__).resolve().parents[1]
meta=json.loads((ROOT/'assets/studio-presets/colour-regions-v1.json').read_text())
atlas=np.asarray(Image.open(ROOT/'assets/studio-presets/colour-regions-v1.png').convert('RGBA'))
N=192

def contour(mask):
    # Binary boundaries are only tracing input. The delivered paths are smooth
    # vectors, with a fixed error tolerance independent of display resolution.
    mask=nd.binary_fill_holes(nd.gaussian_filter(mask.astype(float),1.05)>.45)
    edges={}
    def edge(a,b):edges.setdefault(a,[]).append(b)
    for y,x in zip(*np.where(mask)):
        if y==0 or not mask[y-1,x]:edge((x,y),(x+1,y))
        if x==N-1 or not mask[y,x+1]:edge((x+1,y),(x+1,y+1))
        if y==N-1 or not mask[y+1,x]:edge((x+1,y+1),(x,y+1))
        if x==0 or not mask[y,x-1]:edge((x,y+1),(x,y))
    loops=[]
    while edges:
        start=next(iter(edges));p=start;loop=[]
        while True:
            loop.append(p);q=edges[p].pop()
            if not edges[p]:del edges[p]
            p=q
            if p==start:break
        if len(loop)>8:loops.append(loop)
    if not loops:return []
    p=max(loops,key=len)
    # Split the closed curve opposite its starting point before simplification.
    def rdp(seq,tol=1.25):
        if len(seq)<=2:return seq
        a=np.array(seq[0],float);b=np.array(seq[-1],float);v=b-a
        q=np.asarray(seq,float);t=np.clip(((q-a)@v)/(v@v or 1),0,1)
        d=np.linalg.norm(q-(a+t[:,None]*v),axis=1);j=int(d.argmax())
        return rdp(seq[:j+1],tol)[:-1]+rdp(seq[j:],tol) if d[j]>tol else [seq[0],seq[-1]]
    k=len(p)//2;p=rdp(p[:k+1])[:-1]+rdp(p[k:]+[p[0]])[:-1]
    return [[round(x/N,5),round(y/N,5)] for x,y in p]

def chroma(c):
    r,g,b=[int(c[i:i+2],16)/255 for i in (1,3,5)]
    h,s,v=colorsys.rgb_to_hsv(r,g,b)
    return h,s,v,(r+g+b)/3

def colour_shape(part):
    # Retain semantic colour changes (ears, cheeks, masks, accessories), never
    # the darker/lighter bands produced by a gradient on the same material.
    return nd.binary_fill_holes(nd.binary_closing(part,iterations=1))

def oval(cx,cy,rx,ry,angle=0):
    return [[round(cx+rx*np.cos(a)*np.cos(angle)-ry*np.sin(a)*np.sin(angle),5),round(cy+rx*np.cos(a)*np.sin(angle)+ry*np.sin(a)*np.cos(angle),5)] for a in np.linspace(0,2*np.pi,32,endpoint=False)]
def shape(role,colour,points):return {'role':role,'colour':colour,'path':points}
def star(cx,cy,r):
    return [[round(cx+np.cos(a)*r*(1 if i%2==0 else .43),5),round(cy+np.sin(a)*r*(1 if i%2==0 else .43),5)] for i,a in enumerate(np.arange(10)*np.pi/5-np.pi/2)]
def smile(cx,cy,w=.12):
    return [[cx-w/2,cy],[cx,cy+.035],[cx+w/2,cy],[cx+w*.4,cy+.035],[cx,cy+.065],[cx-w*.4,cy+.035]]

out={'version':2,'presets':{}}
for pid,record in meta['presets'].items():
    frame=record['frame'];tile=atlas[frame//4*N:(frame//4+1)*N,frame%4*N:(frame%4+1)*N]
    labels=tile[:,:,0].astype(int)-1;mask=tile[:,:,3]>96
    colours=record['colours'];base=colours[record['dominant']];bh,bs,bv,bl=chroma(base)
    name=pid.removeprefix('picture-').removesuffix('-v1')
    gradient=any(v in name for v in ['rainbow','swirl','glitter','galaxy','heart-cube','dumpling','axolotl'])
    roles={};role_colours={}
    def add(role,part,colour):
        roles[role]=roles.get(role,np.zeros((N,N),bool))|part
        role_colours.setdefault(role,[]).append((int(part.sum()),colour))
    for i,c in enumerate(colours):
        if i==record['dominant']:continue
        part=(labels==i)&mask;area=int(part.sum())
        if area<4:continue
        yy,xx=np.where(part);x=(xx.mean()+.5)/N;y=(yy.mean()+.5)/N
        h,s,v,l=chroma(c);dh=min(abs(h-bh),1-abs(h-bh));colour_change=(dh>.10 and s>.22 and bs>.15) or abs(s-bs)>.32
        in_face=.22<x<.78 and .28<y<.66
        if l<.28 and in_face and area<650:
            add('90-ink',part,'#30243f');continue
        if name=='siamese' and in_face and l<.45 and area>200:
            add('10-face',part,c);continue
        pink=(h<.075 or h>.91) and s>.18 and v>.48
        if pink and ((area<450 and .25<y<.65 and abs(x-.5)>.055 and (colour_change or in_face)) or (area<1000 and y<.32 and abs(x-.5)>.13)):
            add('70-pink',part,c);continue
        if gradient:
            # Axolotl gills and lolly sticks are discrete physical parts.
            if 'axolotl' in name and pink and area>35:add('60-gills',part,c)
            continue
        if y<.34 and abs(x-.5)>.14 and 25<area<650 and colour_change:
            add('30-ear-'+str(round(h*6)%6),part,c);continue
        if name in ['penguin','frog','pear','hero-cat','chipmunk'] and y>.5 and area>120 and (colour_change or abs(l-bl)>.35):
            add('20-patch-'+str(round(h*6)%6),part,c);continue
        if name in ['ladybird','strawberry','doughnut','cupcake','cheese','ice-lolly','paw','owl','calf'] and area>35 and (colour_change or l<.28):
            add('40-detail-'+str(round(h*8)%8)+('-dark' if l<.3 else ''),part,c)
    bodypath=contour(mask)
    regions=[{'colour':base,'role':'body','path':bodypath}]
    for role,part in sorted(roles.items()):
        part=colour_shape(part)&mask
        components,count=nd.label(part)
        for k in range(1,count+1):
            piece=components==k;area=int(piece.sum())
            if area<(4 if role=='90-ink' else 25):continue
            p=contour(piece)
            if len(p)<3:continue
            colour=max(role_colours[role])[1]
            yy,xx=np.where(piece);cx=(xx.min()+xx.max()+1)/2/N;cy=(yy.min()+yy.max()+1)/2/N
            if (role=='90-ink' and .32<cy<.6 and abs(cx-.5)>.07 and area<300) or (role=='70-pink' and .32<cy<.65):
                rx=(xx.max()-xx.min()+1)/2/N;ry=(yy.max()-yy.min()+1)/2/N
                p=[[round(cx+rx*np.cos(a),5),round(cy+ry*np.sin(a),5)] for a in np.linspace(0,2*np.pi,24,endpoint=False)]
            regions.append({'colour':colour,'role':role.split('-',1)[1],'path':p})
    if name=='polar-bear':
        # Photo shadows join the ear highlights and muzzle. Use the actual
        # features as clean whole shapes, rather than keeping those shadows.
        def ellipse(cx,cy,rx,ry,angle=0):
            return [[round(cx+rx*np.cos(a)*np.cos(angle)-ry*np.sin(a)*np.sin(angle),5),round(cy+rx*np.cos(a)*np.sin(angle)+ry*np.sin(a)*np.cos(angle),5)] for a in np.linspace(0,2*np.pi,32,endpoint=False)]
        regions=[regions[0],
            {'colour':'#efb29e','role':'inner-ear','path':ellipse(.264,.19,.05,.06,-.4)},
            {'colour':'#efb29e','role':'inner-ear','path':ellipse(.75,.19,.05,.06,.4)},
            {'colour':'#f79da5','role':'cheek','path':ellipse(.295,.48,.044,.033)},
            {'colour':'#f79da5','role':'cheek','path':ellipse(.728,.48,.044,.033)},
            {'colour':'#30243f','role':'eye','path':ellipse(.352,.402,.044,.044)},
            {'colour':'#30243f','role':'eye','path':ellipse(.674,.402,.043,.044)},
            {'colour':'#30243f','role':'nose','path':ellipse(.508,.425,.037,.024)},
            {'colour':'#ffffff','role':'smile','path':[[.415,.515],[.458,.544],[.505,.55],[.552,.544],[.595,.515],[.56,.565],[.505,.585],[.45,.565]]}]
    # Whole physical features remain colourable. Their interior lighting never
    # creates another boundary. Small photo highlights are deliberately omitted.
    if name=='siamese':regions.insert(1,shape('belly','#805b47',oval(.5,.76,.145,.105)))
    if name=='penguin':
        regions=[shape('body','#34343b',bodypath),shape('white-front','#fff2d5',[[.3,.52],[.32,.38],[.41,.27],[.5,.35],[.59,.27],[.68,.38],[.7,.52],[.64,.58],[.67,.75],[.59,.85],[.41,.85],[.33,.75],[.36,.58]])]
        for x in [.4,.6]:regions.append(shape('eye','#30243f',oval(x,.435,.035,.04)))
        for x in [.345,.655]:regions.append(shape('cheek','#f79da5',oval(x,.49,.03,.021)))
        regions.append(shape('beak','#ffc75b',oval(.5,.48,.047,.026)))
    if name=='yeti':
        regions[1:1]=[shape('horn','#ffc75b',[[.265,.22],[.27,.12],[.31,.17],[.34,.22]]),shape('horn','#ffc75b',[[.66,.22],[.69,.17],[.73,.12],[.735,.22]]),shape('face','#fff0d6',oval(.5,.395,.19,.115))]
    if name=='frog':
        regions=[r for r in regions if r['role']=='body' or r['role'].startswith('patch')]
        for x in [.34,.66]:regions.append(shape('eye','#30243f',oval(x,.27,.034,.04)))
        for x in [.35,.65]:regions.append(shape('cheek','#f79da5',oval(x,.43,.035,.026)))
        regions.append(shape('smile','#30243f',smile(.5,.415,.15)))
    if name=='hero-cat':
        regions.insert(1,shape('hero-mask','#20b6c8',[[.25,.37],[.35,.33],[.5,.37],[.65,.33],[.75,.37],[.68,.46],[.5,.43],[.32,.46]]))
    if name=='pig':
        regions.append(shape('snout','#f186a0',oval(.5,.47,.073,.047)))
        for x in [.472,.528]:regions.append(shape('nostril','#744d39',oval(x,.47,.012,.018)))
    if name=='gummy-bear':regions=[r for r in regions if r['role'] in ['body','ink','pink']]
    if name=='ice-lolly':
        regions=[r for r in regions if r['role'] in ['body','ink','pink']]
        regions[0]['colour']='#66ccd9'
        regions.insert(1,shape('stick','#eab77c',[[.46,.77],[.54,.77],[.54,.91],[.46,.91]]))
    if name=='paw':
        regions=[regions[0]]
        for x,y,rx,ry,angle in [(.29,.4,.06,.08,-.5),(.42,.275,.055,.075,-.1),(.58,.275,.055,.075,.1),(.72,.4,.06,.08,.5)]:regions.append(shape('toe-pad','#f79da5',oval(x,y,rx,ry,angle)))
        regions.append(shape('main-pad','#ef637d',[[.28,.65],[.37,.55],[.43,.45],[.5,.42],[.57,.45],[.63,.55],[.72,.65],[.69,.72],[.5,.7],[.31,.72]]))
    if name=='cheese':
        regions=[r for r in regions if r['role'] in ['body','ink','pink']]
        regions[0]['colour']='#ffc528'
        for x,y,rx,ry in [(.31,.25,.065,.027),(.56,.23,.055,.025),(.74,.3,.04,.025),(.27,.48,.046,.065),(.74,.68,.044,.064),(.49,.76,.035,.045),(.3,.76,.043,.04)]:regions.insert(1,shape('cheese-hole','#e9a124',oval(x,y,rx,ry)))
    if name in ['galaxy-cube','pink-dumpling','mint-dumpling','galaxy-dumpling','heart-cube']:
        regions=[r for r in regions if r['role'] in ['body','ink','pink']]
        # Only the face cheeks survive as pink sections on gradient bodies.
        regions=[r for r in regions if r['role']!='pink' or .38<np.mean(r['path'],axis=0)[1]<.66]
        for x,y in [(.32,.3),(.7,.7),(.3,.75)]:regions.insert(1,shape('star','#ffc75b',star(x,y,.055)))
    # Discard completely covered slivers so every advertised section is tappable.
    def sampled(points):
        q=np.asarray(points);res=[]
        for i,p in enumerate(q):
            a=(q[i-1]+p)/2;b=(q[(i+1)%len(q)]+p)/2
            for t in np.linspace(0,1,6,endpoint=False):res.append(tuple(((1-t)**2*a+2*t*(1-t)*p+t*t*b)*768))
        return res
    from PIL import ImageDraw
    coverage=Image.new('I',(768,768),-1);draw=ImageDraw.Draw(coverage)
    for i,region in enumerate(regions):draw.polygon(sampled(region['path']),fill=i)
    visible=np.asarray(coverage)
    regions=[r for i,r in enumerate(regions) if np.count_nonzero(visible==i)>3]
    assert 1<len(regions)<40,(pid,len(regions))
    out['presets'][pid]={'regions':regions,'dominant':0}
    print(name,len(regions))
(ROOT/'assets/studio-presets/colour-vectors-v2.json').write_text(json.dumps(out,separators=(',',':')))
