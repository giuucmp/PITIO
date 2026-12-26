"""Personaggi P.I.T.I.O, con articolazioni rigide e texture UV incorporate.
Esecuzione dalla radice del progetto
    blender --background --factory-startup --python-exit-code 1 --python art/cast/cast.py
Con -- render close genera i provini del gruppo e i primi piani in /tmp.
PITIO_REFERENCES indica la cartella delle foto di riferimento. Se mancano,
l'esportazione riutilizza le sole mappe UV incorporate in cast.blend.
PITIO_CAST_OUT imposta una cartella di prova per entrambi i file prodotti.
Coordinate di disegno come in Three, Y in alto, Z verso l'osservatore.
"""
from pathlib import Path
import json, math, sys, os
REF=Path(os.environ['PITIO_REFERENCES']) if os.environ.get('PITIO_REFERENCES') else None
import bpy
from mathutils import Vector as V

sin, cos, pi = math.sin, math.cos, math.pi
ASSET = Path(__file__).resolve().parent
sys.path.insert(0,str(ASSET))
sys.dont_write_bytecode=True
import tessuti, lineamenti, mobile
OUT = os.environ.get('PITIO_CAST_OUT')
GLB = (Path(OUT) if OUT else ASSET.parent.parent/'public/models')/'cast.glb'
BLEND = (Path(OUT) if OUT else ASSET)/'cast.blend'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
mat = bpy.data.materials.new('Smalto')
mat.use_nodes=True
pbr=mat.node_tree.nodes.get('Principled BSDF')
vcol=mat.node_tree.nodes.new('ShaderNodeVertexColor')
vcol.layer_name='Colore'
mat.node_tree.links.new(vcol.outputs[0],pbr.inputs[0])
pbr.inputs['Roughness'].default_value=.84
mat.diffuse_color=(1,1,1,1)
pbr.inputs['Metallic'].default_value=0
rigs=[]
patterns={}
def tint(c,m=1):
    if type(c)==str:
        c=tuple(int(c[i:i+2],16)/255 for i in (0,2,4))
    return tuple(min(1,x*m) for x in c[:3])
def bcoord(a): return (a[0],-a[2],a[1])
def start(name):
    global rig
    rig=bpy.data.objects.new(name,None)
    rig.empty_display_size=.11
    sc.collection.objects.link(rig)
    rigs.append(rig)
def rest(obj):
    if obj==rig: return V((0,0,0))
    return obj.location+rest(obj.parent)
def part(n,pt,parent=None):
    global verts,cols,faces,flat,pivot,ob,uv,pattern
    uv={}
    verts,cols,faces,flat=[],[],[],[]
    ob=bpy.data.objects.new(rig.name+'_'+n,bpy.data.meshes.new(rig.name+'_'+n))
    pattern=patterns[ob.name]={}
    sc.collection.objects.link(ob)
    ob.parent=parent or rig
    pivot=V(pt)
    ob.location=V(bcoord(pt))-rest(ob.parent)
def done(image=None):
    me=ob.data
    me.from_pydata(verts,[],faces)
    me.update()
    colors=me.color_attributes.new(name='Colore',type='BYTE_COLOR',domain='POINT')
    colors.data.foreach_set('color_srgb', [v for c in cols for v in (*c,1)])
    if uv:
        layer=me.uv_layers.new(name='Superficie')
        for loop in me.loops:
            layer.data[loop.index].uv=uv.get(loop.vertex_index,(.5,.021))
        if guy in portraits:
            me.materials.append(textured_material(image if image is not None else atlas(),'Pelle_'+guy,'EXTEND'))
        else:
            me.materials.append(crowd_faces)
    else:
        me.materials.append(mat)
    for p,f in zip(me.polygons,flat): p.use_smooth=not f
    return ob
def vertex(xyz,c):
    verts.append(bcoord(V(xyz)-pivot))
    cols.append(tint(c))
    return len(verts)-1
def face(indices,f=False):
    faces.append(indices)
    flat.append(f)
def join(rings,caps=True,hard=False):
    n=len(rings[0])
    for a,b in zip(rings,rings[1:]):
        for i in range(n):
            j=(i+1)%n
            face((a[i],a[j],b[j],b[i]),hard)
    if caps:
        face(rings[0][::-1],True)
        face(rings[-1],True)
def loft(c,rows,n=12,hard=False,fabric=None):
    # Sezioni dal basso, quota Y, raggi X/Z, centro Z/X, luce.
    lines=[]
    for row in rows:
        y,w,d,z,x,m=(*row,0,0,1)[:6]
        if len(row)<6: m=1
        lines.append([vertex((x+w*sin(a),y,z+d*cos(a)),tint(c,m*(.96+.04*cos(a)))) for a in (i*2*pi/n for i in range(n))])
        if fabric:
            kind,y0,y1=(fabric,rows[0][0],rows[-1][0]) if isinstance(fabric,str) else fabric
            for j,k in enumerate(lines[-1]):
                pattern[k]=(kind,j/n,(y-y0)/(y1-y0))
    join(lines,hard=hard)
    return lines
def gem(c,xyz,size,n=8,k=5,hard=False):
    x,y,z=xyz
    w,h,d=size
    loft(c,[(y+h*sin(a),w*cos(a),d*cos(a),z,x,.94+.08*sin(a)) for a in (-1.47+2.94*i/(k-1) for i in range(k))],n,hard)
def rod(c,pts,n=6,hard=False,fabric=None):
    # Trasporto parallelo del profilo lungo ciocche, braccia e bordi.
    lines=[]
    u=V((1,0,0))
    if fabric:
        kind,v0,v1=fabric
        arc=[0.]
        for a,b in zip(pts,pts[1:]):arc.append(arc[-1]+(V(b[:3])-V(a[:3])).length)
    for i,r in enumerate(pts):
        pos,w=V(r[:3]),r[3]
        d=r[4] if len(r)>4 else w
        m=r[5] if len(r)>5 else 1
        t=(V(pts[min(i+1,len(pts)-1)][:3])-V(pts[max(0,i-1)][:3])).normalized()
        if abs(t.dot(u))>.97: u=V((0,0,1)) if abs(t.z)<.95 else V((0,1,0))
        v=u.cross(t).normalized()
        u=t.cross(v).normalized()
        lines.append([vertex(pos+u*w*sin(a)+v*d*cos(a),tint(c,m*(.95+.05*cos(a)))) for a in (i*2*pi/n for i in range(n))])
        if fabric:
            for j,k in enumerate(lines[-1]):
                pattern[k]=(kind,(.5-j/n)%1,v0+(v1-v0)*arc[i]/arc[-1])
    join(lines,hard=hard)
    return lines
def edge(c,r,*points,n=5):
    rod(c,[(*p,r) for p in points],n)
def box(c,xyz,size,angle=0):
    x,y,z=xyz
    a,b,d=[v*.5 for v in size]
    join([[vertex((x+i*a,y+j*b*cos(angle)-k*d*sin(angle),z+k*d*cos(angle)+j*b*sin(angle)),tint(c,1+.06*j)) for i,k in ((-1,1),(1,1),(1,-1),(-1,-1))] for j in [-1,1]],hard=True)
def panel(c,*points,back=False):
    idx=[vertex(q,c) for q in points]
    if (V(points[1])-V(points[0])).cross(V(points[2])-V(points[0])).z < 0: idx=idx[::-1]
    face(idx[::-1] if back else idx,True)
def hoop(c,x,y,z,w,h,d):
    edge(c,d,*[(x+w*cos(t*pi/6),y+h*sin(t*pi/6),z) for t in range(13)])
def stripe(c,x,y0,y1,z,r=.003):
    edge(c,r,(x,y0,z),(x,y1,z))
def line(c,x0,x1,y,z,r=.003):
    edge(c,r,(x0,y,z),(x1,y,z))
ink='161522'
black='0e101b'
white='fff4e8'
silver='c4d2e0'
gold='ffbe45'
scarlet='e32541'
denim='293557'
suit='1e2537'
cap='1b2236'
red='a01c38'
teal='162d3f'
belt='322632'
leather='221c28'
trim='e4dbbd'
tan='bea080'
vest='d9e636'
police='151d35'
hi='425470'
dark='201924'
# Una proiezione a fasce, guidata da punti scelti a mano per correggere
# inclinazione e prospettiva del singolo riferimento. I punti sono in pixel.
# Ogni fascia contiene quota sul mento in mm, ordinata della foto,
# ascissa centrale e laterali, inclinazione e correzione della prospettiva.
portraits={
'barbara':('a6bf8ef5',[
 (0,326,156,120,190,-.11),(14,303,154,100,232,-.14),(28,275,150,81,257,-.13),
 (43,245,143,69,267,-.12),(54,222,133,61,267,-.14),(61,213,122,56,260,-.14),
 (70,199,119,53,253,-.16),(83,181,125,51,249,-.18),(106,152,125,48,247,-.19),
 (124,120,122,47,247,-.21),(140,92,118,55,225,-.16),(169,53,122,72,194,-.08),(188,32,127,81,178,0)]),
'giuseppe':('a8214095',[
 (0,232,279,260,307,.07),(13,218,280,242,325,.08),(43,191,284,229,339,.08),
 (62,165,287,223,347,.08),(72,156,288,222,350,.07),(106,126,290,220,356,.07),
 (124,108,291,222,354,.08),(149,85,292,225,352,.08),(184,51,293,240,350,.08)]),
'miky':('a00a27ba',[
 (0,735,718,623,806,-.02),(17,681,721,568,867,-.02),(43,601,722,540,910,-.02),
 (61,541,723,533,924,-.02),(73,513,723,525,930,-.02),(106,418,721,526,928,-.02),
 (124,365,717,525,915,-.03),(142,317,713,538,899,-.01),(180,205,698,558,844,.06)]),
'schiferio':('450bedce',[
 (0,375,269,226,294,-.045),(12,354,270,173,304,-.056),(27,327,272,143,313,-.05),
 (43,292,274,130,320,-.032),(53,271,274,130,322,-.022),(63,256,276,127,324,-.016),
 (71,245,279,128,325,-.012),(82,226,274,129,324,-.007),(94,207,269,133,324,-.004),
 (106,190,265,136,323,-.005),(121,160,262,142,323,-.011),(135,135,257,156,314,.007),
 (146,111,250,159,309,.029),(163,87,244,170,295,.035),(180,70,234,184,275,.045)]),
'kate':('4f86af9b',[
 (0,192,209,196,226,-.17),(14,183,208,184,239,-.15),(43,154,204,165,253,-.16),
 (61,137,202,162,254,-.16),(71,131,201,159,256,-.17),(106,104,200,154,250,-.18),
 (124,90,198,154,244,-.18),(144,70,194,158,236,-.17),(183,37,191,167,220,-.16)])}
def atlas():
    import numpy as np
    # In assenza degli originali si possono ricostruire gli asset dal .blend.
    tag,samples=portraits[guy]
    name='Ritratto_'+guy
    paths=sorted(REF.glob('*-'+tag+'-*.png')) if REF else []
    if not paths:
        with bpy.data.libraries.load(str(ASSET/'cast.blend')) as (_,dst):
            dst.images=[name]
        return bpy.data.images[name]
    src=bpy.data.images.load(str(paths[0]))
    w,h=src.size
    pixels=np.empty(w*h*4,dtype=np.float32)
    src.pixels.foreach_get(pixels)
    pixels=pixels.reshape(h,w,4)[::-1,:,:3]
    bpy.data.images.remove(src)
    # Un ritaglio da 256x320 circa più la fascia per le ciocche.
    W=320 if guy in ('miky','schiferio') else 224
    H=int(W*1.6)
    V,U=np.mgrid[.5:H,.5:W]
    u,v=(U/W-.5)/.46,(V/H-.235)*175/.73
    keys=np.array(samples).T
    py,c,l,r,roll=[np.interp(v,keys[0],k) for k in keys[1:]]
    axis=u
    if guy=='barbara':
        axis=u*(1+np.where(u<0,.52,.085)*(1-np.minimum(1,abs(u))))
    if guy=='schiferio':
        # L'asse della foto è obliquo. L'occhio lontano occupa una fascia
        # stretta, mentre il lato vicino mostra anche tempia e basetta.
        close=.1+.19*np.exp(-np.square((v-106)/23))+.51*np.exp(-np.square((v-43)/14))
        wide=.27+.61*np.exp(-np.square((v-101)/35))
        axis=u*(1+np.where(u<0,-close,wide)*(1-np.minimum(1,abs(u))))
    px=np.where(u<0,c+(c-l)*axis,c+(r-c)*axis)
    py=py+(px-c)*roll
    x,y=px.astype(int),py.astype(int)
    a,b=(px-x)[:,:,None],(py-y)[:,:,None]
    col=((1-a)*pixels[y,x]+a*pixels[y,x+1])*(1-b)+((1-a)*pixels[y+1,x]+a*pixels[y+1,x+1])*b
    def smooth(x):
        t=np.clip(x,0,1)
        return t*t*(3-2*t)
    weight=smooth((1-abs(u))/.24)*smooth(v/14)
    cutoff={'giuseppe':145,'barbara':164,'kate':164,'miky':147,'schiferio':170}[guy]
    weight*=smooth((cutoff-v)/19)
    if guy=='barbara':
        weight*=1-smooth((v-137)/9)*smooth((u-.17)/.15)
    # Neutralizzare la dominante dei flash e accordare tempie, mento e collo.
    correction={'barbara':[1.07,1.01,.92],'kate':[1.14,1.08,.94],'schiferio':[1.11,1.165,1.19],
                'giuseppe':[1.09,1,.92],'miky':[1.25,1.21,1.2]}[guy]
    col=col**.9*correction
    if guy!='miky':
        # Il dettaglio delle fotografie più piccole sopravvive ai mipmap.
        blur=sum(np.roll(col,(i,j),axis=(0,1)) for i in (-2,0,2) for j in (-2,0,2))/9
        col=np.clip(col+(col-blur)*.56,0,1)
    if guy=='kate': weight*=1-smooth((abs(u)-.48)/.39)*smooth((33-v)/27)
    if guy=='barbara':
        col[:,:,0]*=1.033
        col[:,:,1]*=.983
    if guy=='giuseppe':
        col[:,:,0]*=.975
        col[:,:,1]*=1.022
    if guy=='schiferio':
        # Riequilibrio della luce laterale per la scena notturna.
        col*=np.clip(1.05-.13*u-.25*smooth((u-.22)/.57),.65,1.11)[:,:,None]
        weight*=1-smooth((u-.69)/.29)*.51
        # La luce brucia guancia e narice sul lato in scorcio. Le porzioni
        # mancanti riprendono il lato leggibile della stessa fotografia.
        blend=smooth((u-.008)/.172)*(.91+.086*np.cos(v*.152))
        col=col*(1-blend[:,:,None])+col[:,::-1,:]*blend[:,:,None]*.986
    image=np.ones((H,W,4),dtype=np.float32)
    if guy=='miky':
        col[:,:,0]*=np.clip(1+.22*u,.86,1)
        col[:,:,2]*=np.clip(1-.38*u,1,1.4)
    image[:,:,:3]=col*weight[:,:,None]+(1-weight[:,:,None])*tuple(tint(skin))
    # Capelli nel margine, con fibre chiare, punte e radici più scure.
    rng=np.random.default_rng(23)
    swatch=np.clip(rng.normal(.93,.21,W),.5,1.36)
    bands=.89+.128*np.sin(U*.19)+.032*np.cos(U*1.1)+.034*np.sin(U*4.11-V*.11)
    grain=rng.normal(1,.052,(H,W))
    image[V/H<.17,:3]=np.repeat((bands*grain*swatch)[V/H<.17,None],3,axis=1)
    image[V/H<.049,:3]=1
    img=bpy.data.images.new(name,W,H,alpha=False)
    img.pixels.foreach_set(np.clip(image,0,1).reshape(-1))
    img.update()
    img.pack()
    return img
def textured_material(image,name,extension):
    material=mat.copy()
    material.name=name
    nodes=material.node_tree.nodes
    texture=nodes.new('ShaderNodeTexImage')
    texture.image=image
    texture.location=(-660,360)
    shader=nodes.get('Principled BSDF')
    texture.extension=extension
    mul=nodes.new('ShaderNodeMixRGB')
    mul.blend_type='MULTIPLY'
    mul.inputs[0].default_value=1
    mul.location=(-290,300)
    colors=next(n for n in nodes if n.type=='VERTEX_COLOR')
    colors.location=(-660,60)
    links=material.node_tree.links
    links.new(texture.outputs[0],mul.inputs[1])
    links.new(colors.outputs[0],mul.inputs[2])
    links.new(mul.outputs[0],shader.inputs[0])
    return material

def packed_texture(name,material,rgba):
    img=bpy.data.images.new(name,rgba.shape[1],rgba.shape[0],alpha=False)
    img.pixels.foreach_set(rgba.reshape(-1))
    img.update()
    img.pack()
    return textured_material(img,material,'EXTEND')

# Sezioni anatomiche in millimetri. L'indice 0 è la mezzeria, seguono
# ala del naso, palpebra, zigomo, tempia, contorno mandibolare e nuca.
front=[0,.072,.149,.22,.297,.38,.454,.54,.64,.76,.874,.955,1]
profile=[
 (0,10,74,74,74,73,73,72,72,71,70,69,67,65,62,54),
 (5,27,83,83,82,82,81,80,79,77,74,70,65,58,51,36),
 (14,45,87,87,86,85,84,82,79,76,72,65,54,36,22,6),
 (25,55,85,85,84,83,82,80,76,73,68,59,46,26,10,-10),
 (32,59,88,88,87,86,85,82,78,74,69,60,45,25,5,-18),
 (37,61,91,91,90,88,87,84,80,76,70,60,44,24,5,-26),
 (42,62,92,92,91,89,87,84,80,76,70,60,44,21,3,-32),
 (44,63,91,91,90,88,86,84,80,76,70,60,44,21,2,-40),
 (47,64,94,94,93,91,88,84,80,76,70,60,44,21,2,-47),
 (51,65,92,93,92,90,87,83,80,77,72,62,45,21,2,-51),
 (56,66,91,92,91,89,86,83,80,77,72,62,46,21,1,-57),
 (60,67,93,93,92,91,87,84,81,78,73,63,47,22,1,-61),
 (63,67,98,97,96,95,88,85,82,79,74,64,48,23,0,-66),
 (67,68,107,105,99,98,91,85,82,79,74,64,48,23,0,-72),
 (71,69,110,109,102,97,91,86,84,80,75,65,50,24,0,-79),
 (76,70,109,107,99,93,90,87,85,82,76,66,51,24,0,-86),
 (83,71,103,101,96,92,89,86,85,83,78,68,52,25,0,-92),
 (90,72,99,97,93,90,86,84,83,81,77,67,52,25,0,-96),
 (96,72,95,94,90,86,83,82,81,79,75,65,49,24,0,-99),
 (102,71,93,92,88,84,82,84,85,82,75,62,47,23,0,-101),
 (106,71,92,90,87,83,83,85,86,83,75,61,46,23,0,-103),
 (110,71,91,90,86,83,84,85,86,83,75,61,46,23,0,-105),
 (115,71,92,91,89,87,87,86,85,81,75,63,47,24,0,-106),
 (122,72,94,94,93,93,92,91,89,86,80,67,49,25,0,-108),
 (129,72,94,94,93,92,91,89,88,85,79,66,49,25,0,-108),
 (143,73,92,92,91,90,89,87,85,82,76,64,48,25,0,-106),
 (164,73,87,87,86,85,84,82,79,75,69,58,44,23,0,-101),
 (181,71,79,79,78,77,76,74,71,67,62,53,41,20,0,-94),
 (196,65,69,69,68,67,66,64,61,58,54,47,37,19,0,-82),
 (207,55,55,55,54,53,52,50,48,45,40,34,27,15,-3,-69),
 (215,40,39,39,38,37,36,34,32,30,27,23,19,10,-5,-54),
 (221,24,18,18,17,17,16,15,14,13,12,10,7,3,-6,-37),
 (224,8,1,1,0,0,0,-1,-1,-2,-2,-3,-4,-5,-8,-16)]
# Regolarizza la curvatura laterale della mandibola mantenendo intatti
# dorso del naso e labbra, che richiedono cambi di pendenza più netti.
for _ in range(3):
    adjusted=list(profile)
    for i in range(2,len(profile)-1):
        a,b,c=profile[i-1:i+2]
        t=(b[0]-a[0])/(c[0]-a[0])
        adjusted[i]=tuple(v if k!=1 and k<9 else .56*v+.44*(a[k]*(1-t)+c[k]*t) for k,v in enumerate(b))
    profile=adjusted
def point(x,y,z):
    return (.001*x,1.452+.001*y,.001*z+.012)
def portrait_head():
    rings=[]
    for y,width,*depths in profile:
        ring=[]
        width*=dict(barbara=.975,kate=.944,giuseppe=1.062,miky=1.023).get(guy,1.04)
        if guy=='miky':width+=3.8*math.exp(-((y-28)/21)**2)
        if guy=='schiferio':width+=6.2*math.exp(-((y-33)/27)**2)
        if guy=='giuseppe':width+=5.1*math.exp(-((y-37)/26)**2)
        if guy=='kate':width+=3.1*math.exp(-((y-61)/29)**2)
        if guy=='barbara':width+=2.6*math.exp(-((y-74)/36)**2)
        for k in range(1-len(front),len(front)):
            u=front[abs(k)]*(-1 if k<0 else 1)
            z=depths[abs(k)]
            if F:
                z-=max(0,z-91)*.22
            if guy=='barbara':
                z+=2*math.exp(-((y-81)/20)**2-((abs(u)-.56)/.24)**2)
                z+=1.9*math.exp(-((y-43)/11)**2-((abs(u)-.38)/.16)**2)
            if guy=='giuseppe':
                z+=1.7*math.exp(-((y-72)/19)**2-((abs(u)-.61)/.2)**2)
            if guy=='schiferio':
                z+=3.6*math.exp(-((y-76)/16)**2-(u/.21)**2)+1.4*math.exp(-((y-22)/18)**2-(u/.55)**2)
            if guy=='kate':
                z+=1.4*math.exp(-((y-44)/8)**2-(u/.41)**2)
            c='ffffff'
            if guy=='schiferio' and y<74:
                # La barba prosegue dalla zona fotografata alla mandibola.
                mix=max(0,min(1,(abs(u)-.65)*2.87))*max(0,min(1,(68-y)*.06))
                c=tint(c,1-mix*(.21+.047*cos(y*2+u*1.5)))
            v=vertex(point(u*width,y,z),c)
            if guy in portraits:
                # Manteniamo integre le fotografie già impacchettate. Compensiamo
                # la prospettiva sulla superficie e non sui pixel del viso.
                du=0
                if guy=='giuseppe':
                    du=(.116 if u<0 else .058)*math.exp(-((y-106)/23)**2)
                if guy=='barbara':
                    du=.042*math.exp(-((y-108)/22)**2)-.08*math.exp(-((y-44)/9)**2)
                if guy=='miky':du=.022*math.exp(-((y-109)/29)**2)
                uv[v]=(.5+.46*u*(1+du*4*abs(u)*(1-abs(u))),.235+.73*min(y/175,1))
            ring.append(v)
        side,back=depths[-2:]
        for j in range(1,11):
            a=pi*j/11
            v=vertex(point(width*cos(a),y,side+(back-side)*sin(a)),'ffffff')
            if guy in portraits: uv[v]=(.5+.46*cos(a),.97)
            ring.append(v)
        rings.append(ring)
    join(rings)
    for s in (-1,1):
        x=s*(68 if F else 74)
        gem(skin,point(x,90,3),(.012,.029,.016),8,6)
        gem(tint(skin,.77),point(x+s*9,93,3),(.004,.02,.011),8,5)
        edge(skin,.0032,*[point(x+s*9,y,z) for y,z in [(72,0),(79,-6),(94,-10),(106,-9),(113,-1),(111,8),(107,12),(98,14)]])
        edge(tint(skin,.89),.0025,*[point(x+s*12,y,z) for y,z in [(79,4),(86,-1),(96,1),(102,7)]])
        gem(tint(skin,.69),point(x+s*12,89,6),(.002,.006,.005),5,4)
        gem(tint(skin,.9),point(x+s*4,68,3),(.008,.01,.009),7,4)
        if F or (guy=='miky' and s==1):
            hoop(gold if F else silver,*point(x+s*5,60,4),.008,.011,.0013)

def lock(c, rows, n=5):
    # Interpolazione cubica per evitare gli spigoli sulle onde lunghe.
    origin=len(verts)
    if F or guy in ('miky','schiferio'):
        pts=[]
        samples=2 if (F or guy=='schiferio') and len(rows)>7 and n>=5 else 1
        for i in range(len(rows)-1):
            a,b,d,e=rows[max(0,i-1)],rows[i],rows[i+1],rows[min(i+2,len(rows)-1)]
            for j in range(samples):
                t=j/samples
                pts.append(tuple(.5*(2*B+(D-A)*t+(2*A-5*B+4*D-E)*t*t+(-A+3*B-3*D+E)*t*t*t) for A,B,D,E in zip(a,b,d,e)))
        rows=pts+[rows[-1]]
    if F:
        rows=[(x,y,z-min(26,max(0,(51-y)*.34)) if z>0 else z+min(34,max(0,(43-y)*(.11 if guy=='kate' else .17))),
                rx,rz,m) for x,y,z,rx,rz,m in rows]
    rod(c,[(*point(x,y,z),rx*.001,rz*.001,m) for x,y,z,rx,rz,m in rows],n)
    for i in range(len(rows)):
        for j in range(n):
            if guy not in portraits:continue
            u=(.04+(origin%101)*.002+.35*(1+sin(j*2*pi/n))) if F else (.05+(origin%117)*.0057+.109*(1+sin(j*2*pi/n)))
            uv[origin+i*n+j]=(u,.061+.095*i/(len(rows)-1))
def hair_base():
    import numpy as np
    # La calotta segue le stesse sezioni del cranio e si raccorda alla nuca.
    # Il bordo irregolare aiuta ad attenuare il distacco alle tempie.
    table=np.array(profile).T
    lines=[]
    n=len(front)
    for j in range(10):
        line=[]
        for i in range(-n+1,n+10):
            if i<n:
                u=front[abs(i)]
                y0=([171,172,174,175,175,173,170,165,161,151,138,111,105] if F else
                    [155,154,152,152,149,150,151,148,142,133,126,104,75])[abs(i)]
                y0+=2.5*sin(2.42*i)
                if guy=='schiferio':y0+=[7,7,8,7,8,7,7,7,7,8,7,2,3][abs(i)]-sin(2.42*i)*2
            else:
                y0=[83,76,66,61,57,56,60,68,76,84][i-n]
            y=y0+(224-y0)*[0,.045,.089,.2,.39,.61,.755,.87,.96,1][j]
            _,width,*depths=[np.interp(y,table[0],k) for k in table]
            width*=dict(barbara=.975,kate=.944,giuseppe=1.062,miky=1.023).get(guy,1.04)
            if i<n:
                x=math.copysign(width*u,i)
                z=depths[abs(i)]
            else:
                a=(i-n+1)*pi/11
                x=width*cos(a)
                z=depths[-2]+(depths[-1]-depths[-2])*sin(a)
            scale=[.995,1.02,1.035,1.056,1.064,1.065,1.07,1.065,1.059,1.02][j]
            h=[0,0,.4,.7,1,2,4,6,7,9][j]
            tone=tint(hair,(.83+.07*sin(i*1.65))*(.86+.044*j))
            if j<3:
                blend=([.9,.55,.23] if guy=='giuseppe' else [.76,.35,.08])[j]
                tone=tuple(a*(1-blend)+b*blend for a,b in zip(tone,tint(skin)))
            v=vertex(point(x*scale,y+h,z*scale),tone)
            if guy in portraits: uv[v]=(.05+.9*(i+n-1)/(2*n+8),.062+.093*j/9)
            line.append(v)
        lines.append(line)
    join(lines)
def hair_long():
    kate=guy=='kate'
    colors=['382724','402d27','302222','493228','342527'] if kate else ['d1a96e','e6bf78','ba9259','edce8f','e2b875']
    parting=-13 if kate else 18
    for s in [-1,1]:
        for i in range(11):
            a=1.006+i*.212
            x=s*sin(a)
            z=cos(a)
            w=14.9+2.7*sin(i*1.7)
            c=colors[(i+s)%len(colors)]
            wave=8*sin(i*2.7+s)
            end=-148+24*sin(i*1.32+s)+13*cos(i*2.7+s)+(-42 if kate else 3)
            front=i<3
            depth=(135 if kate else 119) if front else (-147 if kate else -144)
            z1=depth*(.83+abs(z)*.21)
            side=x*(102+sin(i*1.39+s)*7)
            vol=1.97 if kate else .91
            tips=2.13 if kate else 1.06
            drift=6*sin(s*1.75+i*.76)+5*cos(i+s)
            l1=.32+sin(1.37*i+s)*.071
            l2=.604+cos(1.27*i+s)*.074
            lock(c,[(parting,228,z*35,14,13,.64),
              (x*39+parting*.4,224+wave*.4,z*73,w*1.2,w,.91),
              (x*72,193+wave*.3,z*97,w*1.14,w,1.04),
              (x*84,149,z*114,w*1.22,w*1.18,.92),
              (x*90,99,z*120,w*1.23,w,.84),
              (x*95+wave*.48,56,z*124,w,w,1.02),
              (x*94+wave*vol*.6,14,z*76+z1*.44,w*1.17,w*1.06,.83),
              (side+wave,-16,z*.26*100+z1*.82,w*1.28,w*1.18,.97),
              (side-wave*vol,end*l1,z1,w*1.143,w*1.05,tips*.64),
              (side+drift-wave*1.29,end*l2,z1*1.055,w*.81,w*.87,tips*.81),
              (side+drift+wave*vol,end*.772,z1*1.073+wave,w*.671,w*.694,tips),
              (side+drift*.68+wave*1.3,end*.91,z1*1.095-wave,w*.36,w*.37,tips*.9),
              (side+drift+wave*.5,end,z1*1.116-3,1,1,tips)],5)
            if not front and i%2==s%2:
                # Riflessi sulla massa posteriore, con lunghezze e punte sfalsate.
                lock(tint(c,1.22),[(x*42,211,z*97,3.8,3.7,.67),
                     (x*91,151,z*132,4.2,3.2,1.01),
                     (x*102+drift*.44,64,z*135,3.8,3.9,.92),
                     (x*105+wave,9,z*85+z1*.54,4.6,4.4,.91),
                     (side+wave*1.4,-12,z*.31*100+z1*.868,4.4,4.3,.96),
                     (side-wave*vol,end*l1,z1*1.093,4.4,3.7,tips*.62),
                     (side+drift-wave,end*l2,z1*1.127,3.5,3.9,tips*.78),
                     (side+drift+wave*vol,end*.83,z1*1.14+wave,2.4,2.3,tips*.81),
                     (side+drift+wave*2,end*1.04,z1*1.128-12,.3,.3,tips*.87)],4)
        for i in range(4):
            off=5*i
            c=colors[(i*2-s)%len(colors)]
            angle=s*8 if not kate else -s*6
            lock(c,[(parting,177+off*2,89-off,6,8,.56),
              (parting*.86+s*16,189+off*1.3,96-off,12,10,.79),
              (s*42+parting*.7,188+off*1.6,94-off*.52,12,11,1.03),
              (s*55+parting*.42,167+off*1.55,87+off*.4,12,10,.98),
              (s*(70+off*.65),144+off+angle,75+off,9,10,.86),
              (s*(78+off*.89),107+off,58+off*.8,10,9,.78),
              (s*(83+off),68,62-wave,11,10,.94),
              (s*(78+off),31,77+off,11,10,1.02),
              (s*(84+off),-4,91 if kate else 82,9,8,.87),
              (s*(102+off),-28,(113 if kate else 98)-wave,9,8,1.25 if kate else 1.03),
              (s*(104+off),-56,128 if kate else 117,8,8,1.72 if kate else 1.01),
              (s*(83+off),-83,149 if kate else 124,5,4,1.96 if kate else .89),
              (s*(89+off),-127+off,155 if kate else 127,1,1,2.1 if kate else 1.06)],5)
        for i in range(3):
            off=9*i
            # Fili isolati sopra l'attaccatura e accanto alle orecchie.
            lock(colors[i],[(parting,176+off,88,3,2,.52),
                (parting*.71+s*34,184+off,99,4,3,.76),
                (s*58+parting*.5,168+off,93,4,3,.92),
                (s*69,147+off*.75,88+off*.28,3,3,.84),
                (s*(77+off*.53),116+off,77,2,2,.88),
                (s*(84+off*.31),77,83,1.8,1.5,.75),
                (s*(91+off*.5),46,91,1.1,.9,.93),
                (s*(84+off*.5),21,104,.32,.4,1)],4)
        if kate:
            # Occhiali alzati sul capo
            points=[(4,202,112),(12,224,104),(65,229,94),(76,217,89),(70,194,98),(54,184,111),(17,185,115)]
            rim=[point(s*x,y,z+1) for x,y,z in points]
            poly=[vertex(p,'1c1719') for p in rim]
            face(poly if s<0 else poly[::-1])
            edge('110f13',.0036,*rim,rim[0])
            edge('17151c',.0037,point(s*68,223,99),point(s*95,201,41),point(s*96,151,-4),point(s*86,120,-16))
            edge('81726a',.0018,point(s*11,220,111),point(s*53,222,102))
            edge('17151c',.003,point(0,210,113),point(s*11,209,112))
def hair_short():
    if guy=='schiferio':
        # Riga laterale, ciuffo a onda e basette corte.
        for s in (-1,1):
            for i in range(8):
                z=65-i*20
                tx=sin(i*1.72+s)*5
                shade=tint(hair,1.116+.198*cos(i*2.7+s))
                lock(shade,[(s*19,217,z*.58,14,15,.9),
                     (s*54,209+tx,z*.74,13,14,1.13),(s*74,185+tx,z*.92,13,15,1.05),
                     (s*77,159+tx,z-1,11,15,1.06),(s*74,132+tx,z-6,9,10,.88),
                     (s*69,112+13*sin(i*.8),z-14,2,3,.77)],5)
            for i in range(6):
                d=12*i
                k=1 if s==1 else -.25
                depth=95-d*.858
                shade=tint(hair,1.19+.44*sin(1.48*i+s+1))
                curl=sin(i*1.78+s)*5
                lock(shade,[(-17,163+d*.214,79-d*.66,6,6,.71),
                     (-17+s*10,179+d*.48,86-d*.81,10,9,.98),
                     (-16+s*26,192+d*.365,93-d*.82,12,11,1.26),
                     (-10+s*47,194+7*k+d*.34,depth-9+curl,11,13,1.27),
                     (s*56,187+8*k+d*.25,depth-11+curl,12,12,1.05),
                     (s*(69+i),174+13*k+d*.18,depth-19,9,10,1.19),
                     (s*(77-i),163+14*k+d*.085,depth-29,7,6,1.077),
                     (s*(75-i),148+14*k+d*.067,depth-43,.35,.37,.81)],5)
                if i<4:
                    lock(tint(shade,1.27),[(-13,161+d*.5,86-d*.63,3.8,3,.71),
                         (-17+s*19,191+d*.396,101-d*.67,3.9,4,1.27),
                         (-11+s*44,199+k*7+d*.44,98-d*.63,4.2,4,1.16),
                         (s*53,191+8*k+d*.29,91-d*.72,3.1,3.3,1.22),
                         (s*72,169+12*k+d*.23,79-d*.83,2.1,2.5,1.11),
                         (s*78,164+11*k+d*.201,63-d*.85,1.52,1.22,1.07),
                         (s*81,159+13*k+d*.12,53-d*.86,.31,.25,.97)],4)
            for i in range(4):
                x=s*(76-2*i)
                lock(tint(hair,.847),[(x,141,25-i*4,7,8,.97),
                      (x,118-i*3,18-i*5,5,4,.83),(x-s*2,88+i*3,15-i*5,1.2,1.6,.72)],4)
        for i in range(10):
            a=i*2*pi/10
            x,z=sin(a),cos(a)
            lock(tint(hair,1.22+.221*sin(i*1.76)),[(-17,186,63,5,9,.69),
                 (-11+x*38,225,44+z*28,12,12,1.05),
                 (x*54,225+5*sin(i*1.24),z*47-2,13,12,1.25),
                 (x*68,211,z*71-10,11,12,1.05),
                 (x*69,179,z*92-19,9,11,.99),(x*64,147,z*91-26,3,4,.89)],5)
        return
    if guy=='giuseppe':
        # Ricci irregolari, più corti verso le tempie e la nuca.
        for j,(count,r,h) in enumerate([(20,78,149),(19,78,176),(17,68,198),(14,54,218),(10,32,231),(4,14,235)]):
            for i in range(count):
                a=i*2*pi/count+j*.22+.037*sin(i*1.3)
                ox,oz=sin(a)*r,cos(a)*r*1.21-4
                oy=h+7*sin(2.18*i+2*j)+(13*max(0,cos(a)) if j==0 else 0)
                c=tint(hair,1.21+.32*sin(a*7+2*j))
                rows=[]
                for l in range(7):
                    t=l*(.79+.18*sin(i+j*.3))+i*2.22+j*1.81
                    radius=(8.9+3.1*sin(2.4*i+1.3*j))*(.787 if j==0 else 1)
                    w=[4,8,10.6,9,7,4.7,.42][l]*(.82 if j==0 else 1)
                    depth=[-11,-4,1,6,9,10,8][l]*(.78 if j==0 else 1)
                    rows.append((ox+cos(a)*sin(t)*radius+sin(a)*depth,oy+cos(t)*radius+6-l*2.31,
                                 oz-sin(a)*sin(t)*radius+cos(a)*depth,w,w*.921,.95+.24*cos(t)))
                lock(c,rows,4)
        for i in range(12):
            a=2*pi*i/12
            sx,sz=sin(a),cos(a)
            if sz>.63:continue
            ox,oz=79*sx,103*sz
            oy=126+11*sin(i*3.08)
            lock(tint(hair,1.07),[(ox*.99,oy+21,oz*.95,7,9,.95),
                (ox*1.08+sz*3,oy+15,oz*1.06,9,10,1.02),
                (ox*1.1+sz*6,oy+8,oz*1.06,8,7,1.14),
                (ox*1.05,oy-1,oz*1.03,5,4,1.02),(ox*.99,oy-9,oz,2,2,.97)],4)
        for j in range(8):
            x=-62+17*j
            z=97-abs(x)*.36
            y=149+8*sin(j*2.43)
            d=1 if j not in (0,2,3,6) else -1
            lock(tint(hair,1.21),[(x-9*d,y+49,z-10,10,8,.96),(x,y+40,z+4,11,9,1.03),
                (x+5*d,y+21,z+6,9,8,1.12),(x-3*d,y+10,z+7,6,6,1.02),(x-4*d,y+3,z+7,4,4,.9),
                (x,y,z+6,4,4,.98),(x+5*d,y+1,z+4,3,3,.94),(x+6*d,y+6,z+2,1,1,.95)],5)
        return
    for s in (-1,1):
        for i in range(5):
            z=-60+31*i
            lock(tint(hair,1.26),[(s*45,218,z,13,16,1.12),(s*77,179,z,12,16,1),
                (s*81,149,z,9,13,1.17),(s*76,120+6*sin(3.33*i),z+13,1,3,.91)],5)
    for k in range(3):
        for i in range(14):
            a=i*2*pi/14+k*.31
            x,z=sin(a),cos(a)
            c=tint(hair,1.14+.353*sin(3.81*i+.6*k))
            w=11.2+3.3*sin(a*3.1+k*.8)
            h=9*sin(2.77*i+k*2.19)+5*cos(i*.7)
            dx=13*sin(1.73*i+k)
            dz=9*cos(1.39*i+k)
            lock(c,[(x*16-7,222,z*32,w,w,.92),
              (x*39-9,233+h,z*49+dz,w,w*.82,1.13),(x*64+dx*.45,223+h,z*75+dz,w,w,1.045),
              (x*(76+7*k)+dx,204+h,z*84+dz,w*.91,w*.94,.98),
              (x*(87+6*k)+dx*.4,185+h,z*101,w*.78,w*.88,1.12),
              (x*(84+5*k),165+h,z*107,w*.44,w*.56,1.03),
              (x*(72+6*k)+dx,145+h*1.9,z*108+dx*.44,.65,.82,1.12)],5)
            if k==1:
                # Ciocche pettinate dal vento sopra la riga.
                lock(tint(c,1.16),[(x*26,225,z*55,4,3,.94),(x*56-10,239+h,z*69,6,5,.99),
                      (x*88+dx*.52,218+h,z*93+dz,5,4,1.08),
                      (x*96+dx,197+h,z*104,3.8,3.8,1.2),
                      (x*101,178+h,z*109,2,2,.97),
                      (x*102-dx*.81,165+h,z*116,1,1,1.13),
                      (x*111-dx*.75,162+h,z*119,.16,.17,1.19)],4)
    for j in range(17):
        x=-68+8*j
        z=87-abs(x)*.21
        y=153+8*cos(j*1.73)
        d=15*sin(3.7*j)
        lock(tint(hair,1.47+.4*cos(j)),[(x*.8,y+68,z,6,6,.83),
            (x+d*.5,y+44,z+11,5,6,1),(x+d,y+26,z+23,4,5,1.08),
            (x-d*.14,y+11,z+14,2.4,2.5,1.25),(x+d*.15,y-4,z+8,.45,.6,.86)],4)
    for j in range(9):
        x=-67+16*j
        z=97-abs(x)*.26
        y=164+10*sin(j*2.67)
        drift=1 if j>3 else -1
        drift*=.6+.93*cos(j*1.32)
        lock(tint(hair,1.5+.25*sin(j*2)),[(x*.6,y+64,z-33,13,12,.95),
              (x-7*drift,y+49,z-4,14,12,1.14),(x,y+29,z+14,11,10,1.22),
              (x+12*drift,y+12,z+15,7,7,.98),(x+12*drift,y,z+12,3,4,.89),
              (x+7*drift,y-14,z+8,.5,.5,1.07)],5)

def civilian_head():
    # Versione leggera del profilo dei protagonisti. Occhi, rughe e barba
    # condividono una sola mappa, senza geometria sospesa sulle palpebre.
    rings=[]
    jaw=lineamenti.FEATURES[guy][-2]
    base=.965 if F else 1.03
    sections=[-12,-11,-10,-8,-6,-4,-2,0,2,4,6,8,10,11,12]
    for i,(y,width,*depths) in enumerate(profile):
        if y not in (0,5,14,25,32,42,47,56,63,71,76,90,102,110,122,129,143,164,181,196,215,224):continue
        ring=[]
        width*=base+(jaw-base)*math.exp(-((y-39)/38)**2)
        for k in sections:
            x=front[abs(k)]*(-1 if k<0 else 1)
            z=depths[abs(k)]
            if F:z-=max(0,z-90)*.26
            if guy in ('security','civile5'):z-=max(0,z-96)*.21
            if guy in ('civile3','civile6'):z+=3.8*math.exp(-((y-71)/18)**2-(x/.23)**2)
            v=vertex(point(width*x,y,z),'ffffff')
            uv[v]=lineamenti.coords(guy,x,y)
            ring.append(v)
        side,back=depths[-2:]
        for j in range(1,8):
            a=pi*j/8
            ring.append(vertex(point(width*cos(a),y,side+(back-side)*sin(a)),skin))
        rings.append(ring)
    # La parte posteriore della testa usa il bordo uniforme della stessa
    # scheda. Nessun triangolo interpola coordinate di schede differenti.
    for ring in rings:
        for i,k in enumerate(ring[len(sections):]):
            uv[k]=lineamenti.coords(guy,1 if i==0 else -1 if i==6 else 0,177)
            cols[k]=tint('ffffff')
    join(rings)
    for s in (-1,1):
        x=s*(68 if F else 74)
        gem(skin,point(x,90,3),(.012,.029,.016),6,5)
        gem(tint(skin,.764),point(x+s*9,93,3),(.004,.02,.011),5,4)
        edge(skin,.0031,*[point(x+s*8,y,z) for y,z in
                 [(72,0),(82,-8),(102,-8),(111,0),(102,11)]],n=4)
        if F:hoop(gold,*point(x+s*7,62,4),.008,.012,.00172)
    # Calotta bassa con attaccatura raccordata alla linea delle basette.
    rings=[]
    for y,w,d,z,m in [(72,65,56,-31,.73),(110,77,85,-24,.846),(142,78,99,-13,.98),
                      (169,78,101,-9,1.015),(191,72,86,-8,1.07),(217,44,50,-7,1.09),
                      (232,9,13,-8,.98)]:
        row=[]
        for j in range(16):
            a=j*pi/8
            forward=max(0,cos(a))
            lift=forward**.72*max(0,163-y)+(1 if y<175 else 0)*sin(3*a)*2
            q=vertex(point(w*sin(a),y+lift,z+d*cos(a)),tint(hair,m*(.954+.065*sin(a*5))))
            row.append(q)
        rings.append(row)
    join(rings)
    if guy in ('carabiniere','security','civile'):
        start=len(verts)
        hat()
        for i in range(start,len(verts)):
            x,z,y=verts[i]
            if guy=='civile':
                verts[i]=(x*.71,z*.89+.003,(y-.156)*.74+.144)
            else:
                verts[i]=(x*.674,z*.813-.003,(y-.156)*.86+.149)
    if guy in ('civile2','civile4'):
        bob=guy=='civile2'
        for i in range(13):
            a=.902+i*.372
            x,z=sin(a),cos(a)
            f=sin(2.71*i)
            bottom=(-45+18*f if bob else 73+21*f)
            lock(tint(hair,1.08+.227*f),[(x*22,221,z*41,16,15,.95),
                (x*69,196+9*f,z*89,23,19,1.10),(x*81,156,z*104,21,21,1.02),
                (x*87+f*6,117,z*111,21,22,.958),
                (x*91-f*9,72 if bob else 108,z*122,19,18,.937),
                (x*92+f*5,13 if bob else 93,z*118-8,20 if bob else 10,17,.989),
                (x*85+f*11,bottom,z*124-10,4,6,.86)],5)
        for s in (-1,1):
            lock(tint(hair,1.22),[(-16,164,89,8,8,.93),(-7+s*26,192,87,14,13,1.15),
                 (s*54,187,78,15,12,1.03),(s*71,156,62,13,17,1.06),
                 (s*78,119,51,9,11,.99),(s*72,78,55,2,3,.914)],6)
        if not bob:
            gem(hair,point(0,205,-99),(.058,.057,.061),9,6)
            for s in (-1,1):
                hoop('754937',*point(s*32,106,94),.028,.018,.0018)
                edge('754937',.0021,point(s*6,110,94),point(0,112,97),n=4)
                edge('754937',.0021,point(s*58,111,94),point(s*77,111,35),point(s*76,102,-7),n=4)
            loft('a67946',[(1.647,.041,.046,-.06),(1.655,.043,.049,-.061)],9)
    if guy=='civile3':
        # Coppola di lana con visiera corta.
        loft('283348',[(1.591,.092,.115,.008),(1.615,.105,.144,.024),
                       (1.641,.107,.136,.013),(1.671,.092,.107,-.009),
                       (1.694,.058,.074,-.028),(1.697,.036,.048,-.031)],14)
        loft('1a2030',[(1.591,.089,.056,.092),(1.596,.09,.062,.093),(1.611,.082,.043,.089)],12)
        edge('455265',.0025,(0,1.622,.168),(0,1.641,.151),(0,1.675,.097),
             (0,1.699,-.014),(0,1.681,-.097),(0,1.642,-.124),n=4)
        gem('73644c',(0,1.7,-.019),(.008,.006,.008),6,4)
    if guy=='civile5':
        # Cappellino indossato al contrario e chiusura regolabile.
        loft('7c2929',[(1.599,.086,.107,.009),(1.62,.092,.117,.007),
            (1.671,.087,.109,.008),(1.696,.057,.086,.003),(1.708,.018,.024,.002)],12)
        loft('542229',[(1.603,.087,.082,-.095),(1.614,.091,.087,-.098),
            (1.629,.081,.064,-.074)],12)
        box('32272b',(0,1.617,.121),(.086,.024,.009))
        for i in [-2,-1,0,1,2]:gem('be8763',(i*.013,1.617,.126),(.002,.003,.001),4,3)
        gem('662027',(0,1.71,.003),(.009,.007,.01),6,4)
        edge('9a4742',.0021,(-.087,1.625,.008),(-.081,1.671,.007),
             (-.052,1.698,.006),(0,1.71,.004),(.058,1.698,.006),(.086,1.671,.006),(.093,1.626,.008),n=4)
    if guy=='civile6':
        # Panama, nastro in gros-grain e occhiali ambrati.
        loft('d8bc84',[(1.604,.142,.164,-.004),(1.615,.147,.162,-.004),
             (1.631,.104,.125,-.006),(1.708,.089,.104,-.009),
             (1.722,.067,.088,-.005),(1.713,.043,.056,-.004)],14)
        loft('512e2c',[(1.62,.109,.13,-.006),(1.647,.104,.122,-.006)],14)
        for s in (-1,1):
            gem('372524',point(s*32,106,94),(.028,.017,.007),8,4)
            edge('b49362',.0024,point(s*6,110,94),point(0,111,98),n=4)
            edge('795838',.002,point(s*59,112,92),point(s*78,108,25),point(s*78,106,0),n=4)

def hat():
    if guy=='civile':
        loft('175070',[(1.594,.131,.138,-.008),(1.65,.133,.137,-.012),
           (1.702,.12,.128,-.017),(1.748,.093,.104,-.041),(1.771,.054,.061,-.053)],12)
        loft('32708c',[(1.594,.137,.143,-.01),(1.609,.138,.144,-.01),(1.64,.137,.143,-.01)],12)
        loft('16435b',[(1.596,.138,.144,-.01),(1.603,.139,.145,-.01)],12)
        box(trim,(.062,1.616,.121),(.04,.023,.024))
        edge('224557',.003,(.052,1.613,.134),(.071,1.617,.134),n=4)
    if guy in ('carabiniere','security'):
        officer=guy=='carabiniere'
        c=police if officer else teal
        crown=[(1.597,.131,.144,-.006),(1.645,.135,.145,0)]
        if officer:
            crown.extend([(1.692,.178,.18,.009),(1.714,.158,.167,.013),(1.74,.048,.045,0)])
        else:
            crown.extend([(1.687,.126,.137,.004),(1.72,.094,.092,.005),(1.739,.043,.045,0)])
        loft(c,crown,14)
        loft(black,[(1.586,.117,.091,.103),(1.598,.12,.097,.102),(1.61,.111,.087,.1)],12)
        loft(scarlet if officer else vest,[(1.624,.14,.153,0),(1.633,.14,.153,0)],14)
        if officer:
            loft(silver,[(1.603,.138,.152,0),(1.619,.139,.152,0)],14)
            for s in (-1,1):
                gem(silver,(s*.133,1.612,.04),(.009,.011,.01),6,4)
                edge('596576',.005,(s*.136,1.612,.04),(s*.098,1.608,.111),(0,1.609,.154),n=4)
            gem(silver,(0,1.661,.177),(.019,.017,.007))
            for s in [-1,0,1]:
                rod(white,[(s*.008,1.665,.18,.009),(s*.016+.006,1.682,.185,.006),
                     (s*.014-.002,1.696,.191,.0035),(s*.014+.007,1.708,.19,.0009)],5)
        else:
            loft('193040',[(1.611,.139,.154,.0),(1.626,.139,.154,.0)],14)
            patch('ebdc90',0,1.66,.151,.025,.022)
            patch('374452',0,1.662,.157,.018,.014)
            gem('c7d786',(0,1.666,.159),(.006,.007,.004),6,4)
def jacket(c,rows,open_width,kind='bomber'):
    for s in (-1,1):
        rings=[]
        for (y,w,d,z,m),width in zip(rows,open_width):
            a=math.asin(width/w)
            rings.append([vertex((s*w*sin(b),y,z+d*cos(b)),tint(c,m*(.95+.05*cos(b)))) for b in (a+(pi-a)*i/8 for i in range(9))])
            for i,k in enumerate(rings[-1]):
                pattern[k]=(kind,(s*(a+(pi-a)*i/8)/(2*pi))%1,(y-rows[0][0])/(rows[-1][0]-rows[0][0]))
        for a,b in zip(rings,rings[1:]):
            for i in range(8):
                idx=(a[i],a[i+1],b[i+1],b[i])
                face(idx if s==1 else idx[::-1])
        edge(tint(c,1.3),.006,*[(s*e,y,z+d*math.sqrt(1-(e/w)**2)) for (y,w,d,z,m),e in zip(rows,open_width)])
        for i in range(len(rings)-1):
            k1,k2=rings[i][0],rings[i+1][0]
            rear=[]
            for k in (k1,k2):
                q=V(verts[k]); q.y+=.045
                rear.append(len(verts)); verts.append(q);cols.append(tint(c,.67))
            ids=(k1,k2,rear[1],rear[0])
            face(ids if s==1 else ids[::-1])

def patch(c,x,y,z,w,h):
    panel(c,(x-w,y+h,z),(x+w,y+h,z),(x+w*.91,y-h*.41,z),(x,y-h,z),(x-w*.91,y-h*.41,z))

def fitted(rows,x,y,depth=.006,back=True):
    """Proiezione di tasche, nastri e risvolti sulla sezione del capo."""
    for a,b in zip(rows,rows[1:]):
        if y<=b[0]:break
    t=max(0,min(1,(y-a[0])/(b[0]-a[0])))
    w,d,z=[a[k]*(1-t)+b[k]*t for k in (1,2,3)]
    return x,y,z+(-1 if back else 1)*(depth+d*math.sqrt(max(.025,1-(x/w)**2)))

def sash(rows,c,detail,route,width,back=True,depth=.009):
    # Tracolla aderente al tessuto e profili in rilievo.
    lines=[]
    for i,(x,y) in enumerate(route):
        ax,ay=route[max(0,i-1)]
        bx,by=route[min(i+1,len(route)-1)]
        k=.5*width/math.hypot(by-ay,bx-ax)
        lines.append([fitted(rows,x+k*(by-ay)*s,y-k*(bx-ax)*s,depth,back) for s in (-1,1)])
    for a,b in zip(lines,lines[1:]):panel(c,a[0],a[1],b[1],b[0],back=back)
    for i in [0,1]:
        edge(detail,.00185 if width>.022 else .00145,*[r[i] for r in lines],n=4)

def shoulder_band(x,y,width,length,c,detail):
    rings=[]
    for angle in (-1.71,-1.23,-.76,-.38,0,.38,.76,1.23,1.71):
        py=y+.027*cos(angle)
        pz=length*sin(angle)
        rings.append([vertex((x+s*width*.5,py,pz),tint(c,.87+.13*cos(angle))) for s in (-1,1)])
    for a,b in zip(rings,rings[1:]):face((a[1],a[0],b[0],b[1]))
    for i in (-1,1):
        edge(detail,.0018,*[(x+i*width*.5,y+.027*cos(a),length*sin(a)) for a in
            (-1.71,-1.23,-.76,-.38,0,.38,.76,1.23,1.71)],n=4)

def satchel(pos,width,height,angle,case,flap,metal,band=False):
    # Borsa sagomata in pelle con soffietto, bordo e tiralampo.
    def p(x,y,d):
        x,y=x*width,y*height
        return pos[0]+x*cos(angle)-y*sin(angle),pos[1]+y*cos(angle)+x*sin(angle),pos[2]-d
    outline=[(-.45,-.5),(-.5,-.35),(-.5,.34),(-.44,.5),(.44,.5),(.5,.34),(.5,-.35),(.45,-.5)]
    rings=[]
    for f,d,m in [(.92,-.019,.72),(1,.007,.98),(.98,.039,1.08),(.93,.05,.95)]:
        rings.append([vertex(p(x*f,y*f,d),tint(case,m)) for x,y in outline])
    join(rings)
    edge(flap,.0027,*[p(x*.93,y*.93,.051) for x,y in outline+[outline[0]]],n=4)
    if band:
        panel(flap,p(-.46,.22,.053),p(.46,.22,.053),p(.455,.13,.057),p(-.455,.1,.057),back=True)
        edge(metal,.002,*[p(x,y,.056) for x,y in ((-.438,.215),(-.182,.232),(.442,.215))],n=4)
        edge(metal,.0041,p(.32,.204,.056),p(.34,.094,.069),p(.32,-.033,.069),n=5)
        panel('b7672c',p(-.318,.032,.055),p(-.106,.032,.055),p(-.106,-.16,.055),p(-.318,-.16,.055),back=True)
        for i in (-1,1):edge('293242',.003,p(.11*i,-.435,.053),p(.11*i,-.216,.056),n=4)
    else:
        panel(flap,p(-.46,.394,.055),p(.46,.394,.055),p(.44,.058,.056),
              p(.0,-.17,.062),p(-.44,.058,.056),back=True)
        edge(metal,.0017,p(-.44,.058,.058),p(.0,-.17,.064),p(.44,.058,.058),n=4)
        gem(metal,p(0,-.097,.064),(.012,.012,.003),7,4)
        for k in (-1,1):
            hoop(metal,*p(.42*k,.493,.033),.009,.013,.0026)

def hood():
    # Linee successive dal vertice sul dorso fino all'interno del cappuccio.
    arch=[(-1,.03),(-.87,.52),(-.57,.82),(-.29,.94),(0,1),(.29,.94),(.57,.82),(.87,.52),(1,.03)]
    sections=[
        (.056,1.152,-.128,.01,.024,.72),
        (.103,1.203,-.141,.036,.075,.87),
        (.153,1.254,-.138,.061,.061,.97),
        (.169,1.291,-.121,.079,.053,1.06),
        (.171,1.322,-.106,.086,.036,.93),
        (.16,1.339,-.102,.098,.029,1.18),
        (.151,1.353,-.098,.089,.028,1.09),
        (.142,1.345,-.093,.082,.026,.81),
        (.133,1.308,-.093,.082,.041,.65),
        (.111,1.292,-.087,.041,.046,.53),
        (.089,1.345,-.06,.023,.02,.67),
        (.084,1.397,-.025,.012,.013,.78)]
    rings=[]
    for j,(w,y,z,d,rise,m) in enumerate(sections):
        ring=[]
        for i,(u,v) in enumerate(arch):
            px=u*w+sin(j*.8+2*u)*.005
            py=y+rise*abs(u)+.006*cos(6*u+.8)
            pz=z-v*d+.0025*sin(i*1.7)
            k=vertex((px,py,pz),tint(tan,m*(.96+.06*sin(i*2.7+.14*j))))
            pattern[k]=('felpa',.29+.0525*i,j*.08)
            ring.append(k)
        rings.append(ring)
    for a,b in zip(rings,rings[1:]):
        for i in range(len(arch)-1):
            face((a[i],b[i],b[i+1],a[i+1]))
    def point_of(k):
        x,z,y=verts[k]
        return x+pivot.x,y+pivot.y,-z+pivot.z-.001
    edge('ded0b3',.0038,*[point_of(k) for k in rings[5]],n=5)
    for i in [2,6]:
        edge('ad8b6a',.0021,*[point_of(k[i]) for k in rings[1:6]],n=4)
    for s in [-1,1]:
        rod(tan,[(s*.132,1.289,-.102,.046,.047),(s*.14,1.331,-.088,.043,.051),
                 (s*.126,1.364,-.052,.049,.043),(s*.103,1.39,.006,.039,.037),
                 (s*.095,1.379,.066,.037,.036),(s*.101,1.35,.105,.032,.028),
                 (s*.089,1.31,.114,.019,.018)],8)
        edge('dcc5a6',.004,(s*.143,1.373,-.086),(s*.123,1.415,-.01),
             (s*.109,1.409,.058),(s*.098,1.382,.104),(s*.081,1.343,.13))

def waist(belted=True):
    main=pants
    # La forcella si raccorda ai due tubi delle gambe sotto il taglio
    # delle tasche. La sezione terminale resta nascosta fra le cosce.
    rows=[(.811,.051,.021,-.005,0,.821),(.837,.127,.061,-.005,0,.934),
          (.864,.171,.112,-.007,0,.978),
          (.895,.182,.12,-.008,0,1.02),(.922,.182,.119,-.006,0,.995),
          (.951,.16 if F else .172,.111,-.004,0,.93),(.996,.15 if F else .168,.101,0,0,.93)]
    loft(main,rows,16,fabric=('denim' if guy=='kate' else 'abito' if guy=='miky' else 'pantalone',.084,1.004))
    w=.157 if F else .174
    if belted and guy not in ('miky','schiferio') and not guy.startswith('civile'):
        loft(leather,[(.951,w+.005,.12),(.969,w+.004,.117),(1.0,w-.004,.113)],16)
        box(gold if F else silver,(0,.976,.118),(.058,.034,.013))
        box(belt,(0,.976,.127),(.035,.019,.008))
    if guy=='barbara':
        for s in [-1,1]:
            for i in range(3):gem(gold,(s*(.047+i*.024),.974,.111-i*.01),(.004,.004,.004),5,3)
            for a in [.63,2.38,2.89]:
                edge('4f2c37',.006,(s*.162*sin(a),.948,.121*cos(a)),(s*.158*sin(a),.998,.116*cos(a)),n=4)
            for i in range(3):
                a=.156+i*.241
                gem(gold,(s*.161*sin(a),.976,-.12*cos(a)),(.0034,.0036,.0034),5,3)
    if guy in ('barbara','kate'):
        # Patta e impunture seguono la curvatura del tessuto.
        contrast=tint(pants,.717)
        thread=tint(pants,1.26)
        edge(contrast,.0023,*[fitted(rows,x,y,.0023,False) for x,y in
            ((.001,.851),(.014,.879),(.015,.913),(.013,.952))],n=4)
        edge(thread,.0015,*[fitted(rows,x,y,.0023,False) for x,y in
            ((-.002,.856),(-.003,.879),(-.003,.914),(-.003,.949))],n=4)
        for s in [-1,1]:
            mouth=[fitted(rows,s*x,y,.003,False) for x,y in
                   ((.074,.954),(.094,.932),(.12,.919),(.153,.916))]
            edge(contrast,.003,*mouth,n=4)
            edge(thread,.0017,*[(x,y-.005,z+.0017) for x,y,z in mouth],n=4)
            color='ca624e' if guy=='barbara' else 'b48f61'
            side=[fitted(rows,s*x,y,d) for x,y,d in ((.019,.931,.006),(.073,.933,.006),(.132,.94,.006),(.121,.892,.022),(.074,.873,.014),(.028,.885,.006))]
            panel(tint(pants,.855),side[0],side[1],side[4],side[5],back=True)
            panel(tint(pants,.916),side[1],side[2],side[3],side[4],back=True)
            edge(color,.0017,*side,side[0],n=4)
            edge(color,.0016,side[0],fitted(rows,s*.075,.911,.012),side[2],n=4)
            gem(gold,side[2],(.004,.004,.004),5,3)
            edge(tint(pants,1.18),.002,(0,.86,-.122),(0,.895,-.129),(0,.939,-.124),n=5)

def monogram():
    # A I R, tre piccoli ricami geometrici.
    y=1.264
    for s in [-1,1]:
        edge(red,.0018,(-.043+s*.01,y-.012,.119),(-.043,y+.012,.119))
    line(red,-.049,-.037,y-.002,.119,.0018)
    stripe(red,0,y-.012,y+.012,.124,.0018)
    edge(red,.0018,(.035,y-.012,.121),(.035,y+.012,.121),(.049,y+.012,.119),(.054,y+.004,.117),(.049,y,.117),(.035,y,.121))
    edge(red,.0018,(.043,y,.12),(.055,y-.012,.116))

def gala():
    # Giacca scura aperta, colletto di seta e cravatta già allentata.
    inner=[(.952,.181,.113,0,0,.817),(1.054,.169,.108,0,0,.93),
           (1.193,.193,.123,.002,0,.984),(1.274,.198,.119,.0,0,.99),
           (1.342,.183,.105,0,0,1.026),(1.39,.076,.064,.0,0,.96)]
    loft('e9e3da',inner,16,fabric='maglia')
    outer=[(.856,.212,.151,0,.839),(.938,.209,.148,0,.973),(1.013,.191,.138,0,1.01),
           (1.123,.192,.135,0,1),(1.227,.218,.14,.0,1.025),
           (1.32,.247,.131,0,1.03),(1.356,.226,.118,0,1.08),(1.395,.094,.069,0,.943)]
    jacket(shirt,outer,[.02,.014,.006,.02,.055,.086,.092,.057],'maglia')
    jacket('e3ded8',[(1.37,.092,.076,-.001,1),(1.403,.077,.068,-.003,1.055)],
           [.056,.048],'maglia')
    for s in (-1,1):
        x=s*.059
        panel(tint(skin,.96),(0,1.315,.138),(s*.058,1.382,.102),(0,1.387,.098))
        panel(tint(skin,.948),(0,1.387,.098),(s*.058,1.382,.102),(s*.049,1.407,.033),(0,1.407,.047))
        panel('27282c',(x,1.398,.066),(s*.152,1.324,.114),(s*.098,1.318,.134),(s*.022,1.124,.142))
        panel('2c2d31',(s*.103,1.327,.133),(s*.161,1.303,.113),(s*.015,1.102,.145))
        panel('1a1d21',(x,1.398,.066),(s*.151,1.326,.115),(s*.137,1.364,.059),(s*.071,1.394,0))
        panel('fff7ea',(s*.05,1.403,.059),(s*.089,1.371,.094),
              (s*.079,1.325+(.004 if s==1 else -.015),.15),(s*.028,1.343,.138))
        panel('f2ede1',(s*.05,1.403,.059),(s*.089,1.371,.094),(s*.083,1.385,.004),(s*.056,1.41,.006))
        for u,v in ((.043,.101),(.101,.162)):
            panel('27292d',*[fitted(outer,s*x,y+x*.076,.007,False) for x,y in
                  ((u,.952),(v,.952),(v,.987),(u,.987))])
        edge('272a2e',.0028,*[fitted(outer,s*x,.992+x*.076,.01,False) for x in (.043,.101,.162)],n=4)
        edge('49584e',.011,(s*.063,1.373,.1),(s*.034,1.345,.133),(.012,1.309,.143),n=6)
    tie=[(.977,.004,.004,.153,-.031,.86),(1.027,.036,.009,.16,-.023,.97),
         (1.118,.029,.008,.154,-.009,.946),(1.23,.019,.01,.139,.004,1.06),
         (1.282,.016,.008,.134,.009,.87),(1.294,.014,.01,.148,.012,.79)]
    loft('819284',tie,8)
    loft('8b9b8b',[(1.286,.016,.012,.144,.012,.72),(1.301,.023,.014,.151,.012,1.03),
                   (1.331,.031,.013,.146,.014,1.14),(1.336,.026,.012,.141,.017,.967)],8)
    for y,width,depth,x,_ in [(r[0],r[1],r[3],r[4],r[5]) for r in tie[1:4]]:
        gem('b4b99e',(x+width*.31,y,depth+.009),(.002,.003,.001),4,3)
    for i in range(2):gem('505661',(.016,1.106-.079*i,.143+.004*i),(.008,.009,.005),6,4)
    edge('44464c',.004,(.092,1.23,.131),(.164,1.244,.104),n=4)
    edge('373941',.002,(0,.857,-.154),(0,.93,-.149),(0,1.045,-.139),n=4)

def ashore():
    # Clienti della piazza, riconoscibili dai due lati già sullo schermo
    # piccolo. Su tutti restano disponibili gli stessi assi articolari.
    sailor=guy=='civile3'
    backpack=guy=='civile5'
    blouse=guy=='civile4'
    rows=[(.938,.171 if blouse else .193,.123,0,0,.849),
          (1.002,.163 if blouse else .194,.127,0,0,1.014),
          (1.082,.151 if blouse else .192,.12,0,0,.967),
          (1.206,.172 if blouse else .21,.135,.006,0,1.02),
          (1.269,.183 if blouse else .219,.131,.004,0,.987),
          (1.341,.199 if blouse else .231,.11,0,0,1.054),
          (1.357,.174 if blouse else .21,.098,0,0,1.028),
          (1.383,.093,.069,-.001,0,1.018)]
    if not sailor:loft(shirt,rows,12,fabric='maglia')
    if sailor:
        # Righe sulla stessa superficie, senza due capi sovrapposti.
        stripes=[]
        heights=[.941]+[.971+i*.059+d for i in range(6) for d in (-.0015,0,.023,.0245)]+[1.34,1.357,1.383]
        for h in heights:
            for a,b in zip(rows,rows[1:]):
                if h<=b[0]:break
            t=(h-a[0])/(b[0]-a[0])
            stripes.append(tuple(a[k]*(1-t)+b[k]*t for k in range(6)))
        rings=loft(shirt,stripes,12,fabric='maglia')
        for i in range(6):
            for k in rings[i*4+2]+rings[i*4+3]:cols[k]=tint('283247')
        loft('283247',[(1.363,.161,.093,-.002),(1.389,.084,.071,.003)],12)
        edge('ad4535',.019,(-.08,1.396,.055),(0,1.324,.129),(.083,1.397,.052))
        rod('9f392f',[(.0,1.334,.129,.019),(.017,1.28,.14,.026),(.063,1.22,.144,.012)],5)
        return
    for s in (-1,1):
        panel(tint(shirt,.886),(s*.058,1.398,.068),(0,1.354,.118),(s*.071,1.304,.141),(s*.124,1.357,.096))
    if blouse:
        sash(rows,'683537','b58148',[(.122,1.348),(.071,1.259),(-.035,1.122),(-.113,1.003)],.025)
        sash(rows,'683537','b58148',[(.122,1.348),(.061,1.245),(-.023,1.126),(-.104,1.029)],.025,False,.011)
        satchel((-.089,.983,-.126),.159,.134,.093,'562e2e','854337','daaf56')
        edge('ffcd84',.003,(-.09,1.373,.069),(0,1.224,.156),(.093,1.368,.074),n=4)
        gem('cc8d33',(0,1.223,.156),(.015,.021,.005),6,4)
        return
    for i in range(5):
        gem(tint(shirt,.598),fitted(rows,0,1.298-i*.062,.008,False),(.006,.006,.0035),5,3)
    if backpack:
        for s in (-1,1):
            sash(rows,'30323c','584d40',[(s*.151,1.35),(s*.122,1.277),
                              (s*.108,1.159),(s*.119,1.091),(s*.176,1.02)],.043,False,.014)
            shoulder_band(s*.151,1.344,.043,.088,'30323c','584d40')
            edge('30323c',.015,(s*.151,1.345,-.086),(s*.107,1.301,-.149),n=5)
            edge('30323c',.016,(s*.172,1.022,.076),(s*.192,1.005,.014),
                 (s*.187,1.01,-.05),(s*.142,1.021,-.131),n=5)
        loft('945526',[(.961,.11,.041,-.158),(.999,.157,.082,-.166),(1.251,.146,.079,-.162),
             (1.314,.126,.069,-.163),(1.349,.077,.061,-.162)],10,fabric='bomber')
        edge('474040',.008,(-.139,1.071,-.201),(-.121,1.299,-.216),(0,1.337,-.225),
             (.123,1.296,-.217),(.135,1.073,-.202),n=5)
        satchel((0,1.104,-.245),.216,.164,0,'985628','5c3a2d','f7cd77',True)
        return
    # Camicia di lino sciallata e tasca a filetto.
    panel(skin,(-.056,1.389,.083),(0,1.302,.144),(.062,1.391,.079))
    patch('baaa8c',.107,1.233,.135,.053,.045)
    line(white,.061,.148,1.268,.14,.0032)
    gem('765840',(.107,1.248,.145),(.006,.006,.004),6,3)

def neckline():
    # La V segue la curvatura del busto fino alla clavicola. Le file
    # condividono le normali, senza una diagonale piatta sotto la collana.
    rings=[]
    for y,width,side,centre,light in [
            (1.241,.001,.155,.155,.95),(1.263,.019,.149,.153,.958),
            (1.300,.05,.136,.141,.987),(1.341,.084,.119,.126,1.015),
            (1.364,.102,.109,.115,.961),(1.381,.089,.093,.099,.939),
            (1.395,.065,.065,.074,.904),(1.408,.046,.032,.052,.927)]:
        ring=[]
        for u in (-1,-.72,-.38,0,.38,.72,1):
            d=centre+(side-centre)*u*u
            ring.append(vertex((width*u,y,d),tint(skin,light*(1-.055*u*u))))
        rings.append(ring)
    for a,b in zip(rings,rings[1:]):
        for i in range(len(a)-1):
            face((a[i],a[i+1],b[i+1],b[i]))

def throat():
    # I due fasci del collo salgono dalle clavicole verso le orecchie.
    # La testa ruota da sola, quindi il raccordo resta interno alla
    # mandibola. La sua ombra è sfumata nei vertici, senza nuovi materiali.
    rings=[]
    for y,w,d,z,chin,light in [
            (1.303,.082,.067,.009,0,.78),(1.383,.079,.067,.001,0,.86),
            (1.405,.071,.058,-.003,0,.98),(1.419,.062,.054,-.007,0,1.),
            (1.432,.057,.055,-.007,0,.94),(1.446,.056,.057,-.007,.008,.88),
            (1.461,.058,.058,-.007,.017,.84),(1.481,.062,.06,-.008,.013,.81),
            (1.518,.066,.064,-.008,.002,.716),(1.548,.062,.062,-.008,0,.66)]:
        ring=[]
        band=.26+14*(y-1.39)
        shadow=min(1,max(0,(y-1.419)/.034))
        for i in range(-9,9):
            a=i*pi/9
            front=max(0,cos(a))
            muscle=math.exp(-((abs(a)-band)/.29)**2-((y-1.433)/.043)**2)
            relief=.003*muscle
            larynx=.0024*math.exp(-(a/.32)**2-((y-1.422)/.011)**2)
            depth=z+(d+relief)*cos(a)+chin*front**3+larynx
            if guy=='miky':
                # La V più profonda lascia intravedere le clavicole.
                depth+=.012*front**2*max(0,min(1,(y-1.36)/.02,(1.421-y)/.016))
            shade=light*(.945+.055*cos(a)+.061*muscle-shadow*(.095+.105*front))
            ring.append(vertex(((w+relief)*sin(a),y,depth),tint(skin,shade)))
        rings.append(ring)
    join(rings)

def collar():
    # Il girocollo della maglietta e il piedino della camicia si aprono
    # davanti. Il lembo interno finisce sotto la pelle alla base del collo.
    crew=guy=='giuseppe'
    fabric_color='ebe6db' if crew else 'edf0ef'
    rings=[]
    rows=[(1.376,.093,.077,.001,0,.83),(1.386,.088,.074,0,.009,.93),
          (1.388,.086,.073,0,.011,.82),(1.391,.084,.071,0,.013,.97),
          (1.397,.081,.068,0,.015,.995),(1.399,.077,.065,0,.016,1.02),
          (1.398,.069,.061,0,.016,.78),(1.389,.067,.054,.001,.016,.64)] if crew else [
          (1.366,.091,.108,.008,.021,.84),(1.38,.086,.089,.006,.02,.94),
          (1.391,.078,.073,.002,.033,1.035),(1.392,.074,.069,.002,.033,.99),
          (1.39,.068,.057,.001,.033,.78),(1.382,.064,.052,.001,.025,.66)]
    for y,w,d,z,rise,light in rows:
        ring=[]
        for j in range(18):
            a=j*pi/9
            c=cos(a)
            h=y+rise*(1-max(0,c)**(2 if crew else 3))
            width,depth=w,d
            if not crew:
                # Alla nuca la giacca copre il risvolto della camicia.
                back=min(1,max(0,.84-1.6*c))
                h-=rise*.34*max(0,-c)
                width-=max(0,w-.077)*back
                depth-=max(0,d-z-.067)*back
            ring.append(vertex((width*sin(a),h,z+depth*c),tint(fabric_color,light*(.96+.04*c))))
        rings.append(ring)
    join(rings,caps=False)

def collar_point(s):
    # La piega sopra la cravatta segue il bordo del colletto.
    rows=[]
    for light,points in [
            (.85,[(0,1.392,.081),(.024,1.396,.076),(.046,1.405,.056),(.064,1.413,.035)]),
            (.96,[(0,1.386,.129),(.022,1.396,.101),(.044,1.409,.071),(.064,1.417,.043)]),
            (1,[(.016,1.367,.14),(.034,1.376,.134),(.06,1.389,.106),(.079,1.402,.071)]),
            (.945,[(.046,1.317,.145),(.061,1.34,.138),(.077,1.358,.127),(.092,1.385,.106)]),
            (.76,[(.046,1.316,.141),(.061,1.339,.134),(.077,1.357,.123),(.092,1.384,.102)])]:
        rows.append([vertex((s*x,y,z),tint('e7e9ef',light)) for x,y,z in points])
    for a,b in zip(rows,rows[1:]):
        for i in range(len(a)-1):
            ids=(a[i],b[i],b[i+1],a[i+1])
            face(ids if s==1 else ids[::-1])
    ids=tuple(row[-1] for row in rows)
    face(ids if s==1 else ids[::-1],True)

def body_model():
    part('busto',(0,.908,0))
    waist()
    if guy in ('giuseppe','miky'):throat()
    else:
        n=.048 if F else .058
        loft(skin,[(1.303,.082,.067,.009,0,.78),(1.384,n+.014,.058,0,0,.87),
             (1.411,n+.006,.053,-.005,0,.96),(1.436,n,.052,-.007,0,.953),
             (1.473,n+.003,.054,-.008,0,.81),(1.518,n+.009,.067,-.007,0,.68),
             (1.549,n+.005,.066,-.009,0,.68)])
    if guy=='barbara':
        rows=[(.976,.148,.108,0,0,.86),(1.012,.151,.108,-.002,0,.97),(1.029,.142,.103,0,0,.95),
          (1.06,.14,.104,0,0,1.04),(1.166,.153,.115,.008,0,1.03),(1.222,.166,.133,.017,0,.985),
          (1.264,.173,.129,.014,0,.99),(1.323,.198,.107,0,0,1.02),(1.362,.182,.098,0,0,1.05),(1.387,.082,.067,0,0,.89)]
        loft(shirt,rows,16,fabric='maglia')
        # La base del collo si allarga verso le clavicole.
        loft(skin,[(1.33,.102,.098,.014),(1.355,.118,.089,.016),
            (1.372,.104,.081,.017),(1.388,.074,.071,.011),(1.406,.047,.049,.001)],16)
        # Scollatura e due catene.
        neckline()
        for s in [-1,1]:
            panel(shirt,(s*.108,1.37,.108),(s*.124,1.348,.016),(s*.106,1.32,.081),(0,1.241,.156))
            panel(skin,(s*.108,1.37,.108),(s*.047,1.405,.039),(s*.044,1.39,.003),(s*.123,1.349,.01))
            edge('454052',.005,(0,1.24,.156),(s*.055,1.304,.14),(s*.108,1.37,.108))
            edge(gold,.002,(s*.049,1.406,.042),(s*.052,1.37,.117),(0,1.307,.145))
            edge(gold,.0017,(s*.05,1.406,.041),(s*.051,1.372,.118),(0,1.341,.136))
        gem(gold,(0,1.303,.14),(.012,.017,.007))
        gem('45d4be',(0,1.304,.147),(.008,.01,.004),6,4)
        for side in (-1,1):
            edge('3e3442',.0025,(side*.115,.991,.072),(side*.111,1.097,.073),(side*.144,1.235,.089))
        route=[(-.139,1.348),(-.109,1.309),(-.044,1.232),(.012,1.165),(.072,1.092),(.107,1.048)]
        sash(rows,'501e2c','d7a55e',route,.018,depth=.009)
        shoulder_band(-.139,1.344,.021,.067,'501e2c','d7a55e')
        sash(rows,'501e2c','d7a55e',[(-.139,1.348),(-.111,1.312),(-.078,1.26),(-.044,1.222),
                                      (0,1.16),(.049,1.095),(.101,1.023),(.146,.977)],.018,False,.011)
        satchel((.09,.984,-.115),.161,.118,.15,'57202e','862d40','d8a149')
        edge('735138',.005,(.142,1.028,-.106),(.156,1.043,-.114),(.166,1.045,-.141))
        edge('735138',.004,(.017,1.022,-.147),(-.003,1.017,-.119),(-.012,1.003,-.115))
    elif guy=='schiferio':
        gala()
    elif guy=='miky':
        loft(white,[(1.319,.072,.089,.029),(1.366,.091,.087,.024),
          (1.377,.088,.081,.025),(1.385,.069,.057,.001)],16)
        rows=[(.868,.192,.142,0,0,.835),(.89,.189,.142,0,0,.938),(.931,.186,.139,0,0,.981),
            (.985,.18,.13,0,0,.99),(1.048,.174,.119,0,0,1.01),(1.138,.182,.123,0,0,.997),
            (1.243,.202,.125,0,0,1),(1.321,.231,.118,0,0,1.025),
            (1.369,.211,.106,0,0,1.04),(1.397,.084,.068,0,0,.96)]
        loft(suit,rows,18,fabric='giacca')
        # Colletto ribaltato, spacco singolo e tasche con patta.
        jacket('303749',[(1.382,.102,.079,-.002,.96),(1.392,.093,.076,-.004,1.039),
                         (1.401,.075,.064,-.008,.99)],[.074,.068,.063],'maglia')
        collar()
        panel('111621',(-.009,.868,-.144),(.008,.868,-.144),(.004,1.011,-.127),back=True)
        edge('323b54',.002,(.008,.868,-.145),(.007,.936,-.142),(.003,1.005,-.132),(0,1.064,-.121),n=4)
        for s in (-1,1):
            panel(white,(s*.083,1.378,.102),(0,1.377,.119),(0,1.306,.128),(s*.058,1.306,.123))
            panel(white,(s*.058,1.306,.123),(0,1.306,.128),(0,1.14,.135))
            panel(white,(s*.06,1.409,.049),(s*.083,1.378,.102),(0,1.377,.119),(0,1.383,.088))
            panel(white,(s*.06,1.409,.049),(s*.083,1.378,.102),(s*.091,1.353,.038),(s*.065,1.39,.008))
            panel('2c3143',(s*.085,1.386,.105),(s*.143,1.319,.093),(s*.141,1.321,.041),(s*.091,1.376,.033))
            panel('323444',(s*.09,1.389,.087),(s*.143,1.319,.093),(s*.092,1.321,.121),(0,1.133,.14))
            panel('2a3046',(s*.099,1.32,.119),(s*.146,1.29,.105),(0,1.123,.141))
            collar_point(s)
            for u,v in ((.046,.102),(.102,.156)):
                panel('2a3244',*[fitted(rows,s*x,y+x*.088,.007,False) for x,y in
                     ((u,.968),(v,.968),(v,1.005),(u,1.005))])
            edge('3e4b62',.0026,*[fitted(rows,s*a,1.006+a*.088,.009,False) for a in (.046,.103,.155)],n=4)
        loft('7d8494',[(1.138,.004,.005,.137),(1.202,.03,.008,.135),(1.329,.016,.009,.123),(1.35,.022,.01,.123),(1.376,.026,.014,.134)],6)
        loft('8994a1',[(1.346,.012,.007,.134,0,.79),(1.354,.02,.009,.136,0,.954),
             (1.376,.027,.014,.136,0,1.057),(1.38,.021,.011,.133,0,.946)],8)
        for i in range(4):
            edge('bdbecc',.002,(-.019,1.212+.03*i,.144-.0028*i),(.017,1.231+.03*i,.143-.0028*i))
        for i in range(2):gem(black,(0,1.111-.079*i,.123+.002*i),(.011,.011,.006))
        # Piccola spilla Bitcoin sulla giacca.
        q=(.11,1.287,.118)
        gem(gold,q,(.022,.022,.008),12,5)
        for dy in (-.006,.006):
            hoop(white,.11,1.287+dy,.127,.006,.005,.0015)
        for dx in (-.006,-.002):stripe(white,.11+dx,1.271,1.303,.127,.0013)
        panel('f6e8d0',(.099,1.227,.117),(.115,1.249,.108),(.132,1.232,.101),(.143,1.244,.098),(.15,1.231,.093))
        edge(white,.0034,(.092,1.225,.118),(.151,1.231,.092),n=4)
    elif guy in ('civile3','civile4','civile5','civile6'):
        ashore()
    elif guy in ('giuseppe','kate','civile','civile2'):
        loft('ffebce' if F else 'f2f1e8',[(.929,.164,.119,0,0,.88),(1.064,.153,.108),
          (1.191,.169,.123,.009),(1.273,.181,.118,.004),(1.339,.194,.099),(1.385,.08,.07)],14,fabric='maglia')
        if guy=='giuseppe':
            collar()
            monogram()
        else:
            loft('c1b6ab',[(1.376,.092,.077),(1.389,.077,.072)],12)
        rows=[(.921 if F else .866,.186 if F else .198,.138,0,.77),
          (.947 if F else .903,.184 if F else .199,.139,0,.926),
          (.958 if F else .921,.186 if F else .209,.147,0,1.03),
          (.991,.18 if F else .209,.148,0,.98),(1.085,.165 if F else .201,.146,0,.95),
          (1.109,.168 if F else .2,.143,0,.94),
          (1.225,.185 if F else .214,.151,.008,1.04),(1.321,.207 if F else .24,.13,0,1.06),
          (1.37,.183 if F else .205,.118,0,1),(1.414,.102,.091,0,.89)]
        jacket(shirt,rows,[.036,.03,.029,.022,.043,.048,.077,.081,.071,.058],
               {'giuseppe':'felpa','kate':'pelle'}.get(guy,'bomber'))
        for s in (-1,1):
            c=gold if F else 'eedabb' if guy=='giuseppe' else 'e76f3c'
            edge(c,.004,(s*.036,.921 if F else .866,.143),(s*.022,.991,.15),(s*.048,1.109,.14),
                 (s*.077,1.225,.15),(s*.081,1.321,.124),(s*.071,1.37,.114))
            side=.142 if F else .173
            edge(tint(shirt,.66),.009,(s*side,1.115,.092),(s*.086,1.016,.134))
            if guy in ('giuseppe','kate'):
                panel(tint(shirt,1.19),(s*.069,1.403,.077),(s*.167,1.34,.105),(s*.106,1.258,.155),(s*.077,1.324,.145))
            if guy=='giuseppe':
                gem('75604f',(s*.11,1.33,.142),(.008,.008,.005),6,4)
                edge(trim,.005,(s*.108,1.329,.143),(s*.09,1.26,.162),(s*.094,1.176,.154))
                box(silver,(s*.094,1.176,.154),(.012,.023,.013))
        if guy=='giuseppe':
            hood()
            shoulder_band(.185,1.35,.043,.075,'2c3343','424656')
            sash(rows,'2c3343','444b59',[(.185,1.354),(.154,1.312),(.11,1.249),
                 (.053,1.19),(-.018,1.132),(-.08,1.064)],.046,True,.013)
            sash(rows,'2c3343','424656',[(.185,1.354),(.172,1.335),(.151,1.309),
                 (.126,1.269),(.104,1.224),(.061,1.164),(.013,1.099),(-.042,1.045),
                 (-.088,1.006),(-.16,.975),(-.19,.968)],.042,False,.013)
            satchel((-.069,1.012,-.149),.261,.158,.245,'273040','445167','a7b6ac',True)
            edge('2e3342',.012,(-.179,.966,-.143),(-.201,.95,-.061),(-.21,.954,.034),(-.187,.968,.083))
        if guy=='kate':
            edge(gold,.002,(-.05,1.387,.071),(0,1.282,.124),(.05,1.387,.071))
            gem(gold,(0,1.28,.128),(.011,.013,.005))
            for s in (-1,1):
                edge('59616d',.0036,*[fitted(rows,s*x,y,.004) for x,y in
                     ((0,1.188),(.061,1.216),(.126,1.258),(.184,1.31))],n=5)
                for i in range(3):
                    edge('465264',.002,*[fitted(rows,s*x,y+i*.019,.002) for x,y in
                         ((.022,1.204),(.088,1.247),(.161,1.288))],n=4)
                edge('414b5a',.0034,*[fitted(rows,s*x,y,.005) for x,y in
                     ((.115,.934),(.103,1.005),(.092,1.086),(.097,1.162),(.105,1.245))],n=4)
                gem('c7a375',(s*.118,1.316,.136),(.0065,.007,.004),6,4)
            jacket('121c29',[(.929,.188,.14,0,.87),(.944,.188,.142,0,.994),(.951,.185,.142,0,1)],
                 [.039,.035,.034],'bomber')
            box('ae8745',(-.052,.955,-.143),(.056,.026,.008))
            box('202936',(-.052,.955,-.15),(.043,.013,.004))
        if guy=='civile2':
            loft('276961',[(1.314,.116,.111,.023),(1.355,.135,.124,.021),(1.387,.109,.116,.016),
                 (1.421,.089,.082,.009)],12)
            rod('408e84',[(-.044,1.371,.14,.038,.025),(-.064,1.274,.152,.036,.023),
                 (-.053,1.163,.165,.029,.018),(-.072,1.101,.167,.033,.014)],6)
            gem('d3a048',(-.047,1.356,.155),(.013,.015,.006),7,4)
    else:
        cop=guy=='carabiniere'
        loft(shirt,[(.971,.169,.111),(1.079,.176,.117),(1.236,.214,.133),(1.34,.23,.112),(1.369,.205,.094),(1.399,.082,.074)],16,fabric='maglia')
        for s in (-1,1):
            panel(hi,(s*.068,1.402,.059),(0,1.36,.124),(s*.058,1.32,.13),(s*.103,1.375,.082))
            edge(black,.012,(s*.087,1.388,.026),(s*.214,1.355,.02))
            gem(silver,(s*.135,1.385,.035),(.009,.008,.009))
        box(black,(-.165,.937,.092),(.076,.124,.068))
        box('39455a',(-.165,.966,.128),(.076,.045,.009))
        if cop:
            for i in range(5):gem(silver,(0,1.296-.061*i,.133-.0045*i),(.008,.008,.006),7,4)
            for s in (-1,1):
                patch('26314b',s*.11,1.221,.12,.044,.042)
                edge(scarlet,.003,(s*.068,1.26,.136),(s*.156,1.26,.115))
                gem(silver,(s*.11,1.244,.129),(.007,.007,.004),6,4)
            for side in (1,-1):
                rod(white,[(-.165,1.37,.082*side,.026,.008),(-.098,1.289,.131*side,.026,.008),(.057,1.109,.13*side,.026,.008),(.15,1,.088*side,.026,.008)],6)
            loft(white,[(.955,.18,.128),(.998,.178,.124)],14)
            box(silver,(0,.975,.131),(.061,.039,.011))
            patch(scarlet,.13,1.28,.114,.036,.01)
            patch(white,.118,1.28,.118,.011,.01)
            patch('42a470',.101,1.28,.121,.009,.01)
        else:
            jacket(vest,[(1.008,.19,.133,0,.76),(1.12,.196,.137,0,1),(1.24,.227,.146,0,1),(1.33,.217,.132,0,.99),(1.377,.18,.102,0,.82)],[.018,.018,.036,.065,.09])
            for yy,w,d in [(1.057,.202,.147),(1.125,.211,.15)]:
                loft('d7e8ee',[(yy,w,d),(yy+.034,w+.004,d+.002)],14)
            box(teal,(0,1.254,-.149),(.277,.078,.016))
            box(teal,(.123,1.268,.135),(.105,.042,.016))
            for i in range(3):line(silver,.083,.167,1.256+i*.01,.145,.002)
            box(black,(-.131,1.265,.128),(.069,.101,.047))
            stripe(black,-.151,1.288,1.415,.128,.006)
            for i in range(4):line(hi,-.154,-.108,1.24+i*.012,.155,.003)
            gem(scarlet,(-.124,1.299,.155),(.005,.005,.003))
            edge(black,.005,(-.099,1.298,.143),(-.115,1.368,.09),(-.093,1.414,-.028),(-.111,1.533,-.017))
            # Scritta dorso SECURITY in tratti (vista da -Z).
            glyphs=[[(4,6),(0,6),(0,3),(4,3),(4,0),(0,0)],[(4,6),(0,6),(0,3),(3,3),(0,3),(0,0),(4,0)],[(4,6),(0,6),(0,0),(4,0)],[(0,6),(0,0),(4,0),(4,6)],[(0,0),(0,6),(4,6),(4,3),(0,3),(4,0)],[(2,0),(2,6)],[(0,6),(4,6),(2,6),(2,0)],[(0,6),(2,3),(4,6),(2,3),(2,0)]]
            for i,g in enumerate(glyphs):
                edge(white,.0034,*[(.12-(i*6+x)*.0052,1.232+y*.007,-.161) for x,y in g],n=4)
    done()

def shoe(s,x,boot,formal):
    # Il plantare ha un arco interno, una punta più larga e un tacco.
    # La tomaia ruota con il piede. Il gambale segue invece la tibia.
    scale=.863 if F else .975
    boot=boot or guy=='barbara'
    foot='221d28' if guy=='barbara' else '1b1821' if formal else '9f2d43' if F else '1b293e' if boot else 'e6d9c6'
    sole='27242a' if formal or boot else 'ece4d7'
    tread='19161e' if formal or boot else 'a68c73'
    panel_tone='3b313d' if formal else '71283a' if F else '303c50' if boot else 'b2a292'
    casual=guy.startswith('civile')
    if casual:
        foot,sole,panel_tone={
            'civile':('744630','302528','bc9f7b'),
            'civile2':('382835','1d1922','8a5a58'),
            'civile3':('3b302b','1d222b','855638'),
            'civile4':('b97945','5d3c32','e6c694'),
            'civile5':('476681','cebc99','bd5c3c'),
            'civile6':('774533','312729','b0875c'),
        }[guy]
    sides=[(0,.202),(.042,.197),(.065,.166),(.069,.11),(.061,.047),(.058,-.031),
           (.042,-.067),(0,-.076),(-.042,-.067),(-.057,-.039),(-.052,.042),(-.067,.106),
           (-.062,.162),(-.045,.195)]
    if s<0:sides=sides[::-1]
    def outline(c,sections):
        rings=[]
        for y,w,d,z,m,raise_toe in sections:
            ring=[]
            for dx,dz in sides:
                depth=dz*d+z
                ry=y+max(0,dz-.137)*raise_toe
                ring.append(vertex((x+s*dx*scale*w,ry,depth),tint(c,m)))
            rings.append(ring)
        join(rings)
    heel=.018 if guy=='barbara' else .008 if formal else .001
    if formal:
        loft(tread,[(.002,.048*scale,.048,-.022,x,.88),(heel+.014,.057*scale,.057,-.018,x,.995)],9)
    base=.022+heel*.44 if formal else .032
    outline(sole,[(.003,.938,.961,.003,.68,.131),(.008,.994,.996,.001,.89,.12),
                  (base-.005,1.02,1.008,0,1.03,.12),(base,1,1,.0,.98,.12)])
    outline(foot,[(base-.001,.99,.986,0,.83,.13),(base+.015,.99,.973,.0,1.046,.125),
                  (.069,.951,.93,-.001,1.06,.0),(.087,.874,.688,-.012,1.1,-.034),
                  (.109,.81,.436,-.022,.97,-.061),
                  (.125,.734,.385,-.022,.86,-.062)])
    if casual:
        edge(panel_tone,.0033,(x-.047*scale,.064,.148),(x,.078,.152),(x+.047*scale,.064,.148),n=4)
        for i in range(2):
            line(panel_tone,x-.021,x+.021,.095+.011*i,.112-.023*i,.0023)
        return
    if not formal or guy=='carabiniere':
        lace='423e40' if boot else white
        edge(panel_tone,.006,(x+s*.055*scale,.111,-.051),(x+s*.061*scale,.071,-.034),
             (x+s*.061*scale,.056,.024),(x+s*.066*scale,.078,.073),
             (x+s*.056*scale,.095,.082),n=4)
        for i in range(4):
            y=.085+.01*i
            z=.146-.021*i
            edge(lace,.0028,(x-.03*scale,y-.004,z-.008),(x,y+.002,z),(x+.031*scale,y-.003,z-.015),n=4)
        edge(panel_tone,.0033,(x-s*.048*scale,.063,.17),(x,.074,.178),
             (x+s*.047*scale,.064,.167),n=4)
        box(panel_tone,(x,.085,-.067),(.047,.036,.009))
    else:
        edge('514454',.0021,(x-.05*scale,.062,.157),(x,.08,.157),(x+.052*scale,.062,.157),n=4)
        if guy=='barbara':
            edge('6c4a3e',.004,(x+s*.054*scale,.075,.016),(x+s*.055*scale,.086,-.035),(x,.09,-.069),n=4)
            gem('c99a55',(x+s*.058*scale,.082,-.012),(.004,.006,.008),6,4)
        else:
            for i in range(3):line('443843',x-.025,x+.025,.096+.008*i,.11-.016*i,.0021)
    for i in range(4):
        box(tread,(x,.003,.079+.022*i),(.097*scale,.005,.009))
    box(tread,(x,.005,-.02),(.072*scale,.009,.061))

def leg_model(s):
    boot=guy in ('carabiniere','security')
    formal=guy in ('barbara','miky','carabiniere','schiferio')
    wide=guy in ('barbara','giuseppe','miky','schiferio')
    x=s*(.098 if F else .106)
    part('gamba'+('L' if s==1 else 'R'),(s*.085,.891,0))
    cut=.16 if boot or guy=='kate' else .129
    r=.075 if wide else .067 if guy.startswith('civile') else .059
    rows=[(cut,r,r*1.1,.008,x,.812),(cut+.021,r+.002,r*1.1+.003,.008,x,1.06),(.224,r*.93,.074,-.005,x,.92),(.279,r*.959,.078,-.01,x,.965),
        (.338,.073,.09,-.014,x,1.01),(.398,.069,.085,-.013,x,1.024),(.443,.064,.079,.005,x,.92),(.477,.068,.084,.013,x,.964),
        (.505,.07,.085,.014,x,1.035),(.545,.071,.085,.009,x,.96),(.624,.081,.093,.003,s*.097,.99),(.732,.089,.104,-.003,s*.094,1.03),
        (.815,.093,.109,-.005,s*.089,.986),(.859,.088,.099,-.003,s*.087,.932),(.914,.075,.078,-.003,s*.087,.81)]
    # Le calotte si sovrappongono attorno all'asse di flessione.
    lower=rows[:8]+[(.503,.059,.069,.013,x,.91),(.527,.029,.035,.013,x,.85)]
    upper=[(.423,.031,.038,.013,x,.82),(.443,.056,.069,.013,x,.93),(.467,.069,.083,.013,x,.98)]+rows[8:]
    def trouser(rows):
        texture={'kate':'denim','giuseppe':'denim','miky':'abito'}.get(guy,'pantalone')
        loft(pants,rows,10 if guy in portraits else 8,fabric=(texture,cut,.94))
        if guy=='carabiniere':
            edge(scarlet,.009,*[(row[4]+s*row[1]*.96,row[0],row[3]) for row in rows],n=5)
        elif guy in ('barbara','kate','giuseppe'):
            edge(tint(pants,1.19),.0025,*[(cx+s*w*.954,y,z+.014) for y,w,d,z,cx,m in rows],n=4)
    trouser(upper)
    if guy in ('security','giuseppe'):
        loft(tint(pants,1.13),[(.616,.016,.051,-.002,x+s*.082,.8),
            (.629,.025,.073,-.002,x+s*.082,1.04),(.72,.027,.077,.001,x+s*.085,1.01),
            (.746,.015,.071,.002,x+s*.08,.91)],8)
        loft(tint(pants,1.285),[(.713,.015,.071,.002,x+s*.101,.83),(.725,.016,.077,.002,x+s*.099,1.03),
            (.754,.017,.074,.002,x+s*.09,1.0)],8)
        gem(silver,(x+s*.117,.727,.012),(.0045,.006,.007),6,4)
    if guy=='kate':
        for i in (0,1):
            y=.58+i*.026+.013*s
            edge('987869',.0037,(x-.026,y,.09),(x+.003,y+.002,.097),(x+.034,y+.006,.088),n=4)
            edge('91a2ae',.002,(x-.031,y+.003,.09),(x+.003,y+.005,.097),(x+.024,y+.009,.092),n=4)
    hip=done()
    part('tibia'+('L' if s==1 else 'R'),(x,.477,.013),hip)
    if wide:
        lower[2:2]=[(.166,r*.93,.076,.0,x,.912),(.184,r*.998,.081,.001,x,1.058),(.196,r*.98,.077,.001,x,.953)]
    trouser(lower)
    if guy=='kate': loft('42618c',[(cut,.064,.073,.008,x),(cut+.048,.066,.075,.008,x)],10)
    # Una sovrapposizione conica nasconde l'articolazione nelle falcate
    # lunghe e durante gli spostamenti rasenti al suolo.
    lining={'kate':'8f283c','giuseppe':'c7b9a2','barbara':'241e27',
            'security':'182537','carabiniere':'1a1922'}.get(guy,'28232a')
    loft(lining,[(.071,.029,.03,.004,x,.81),(.087,.043,.045,.002,x,.93),
         (.109,.051,.056,.001,x,1.02),(cut+.016,.052,.059,.003,x,.918)],9)
    if boot or guy=='kate':
        loft(tint(lining,1.14),[(.139,.053,.061,.003,x),(.148,.054,.062,.003,x)],9)
    shin=done()
    part('piede'+('L' if s==1 else 'R'),(x,.092,.003),shin)
    shoe(s,x,boot,formal)
    done()
def arm_model(s,short_sleeve=False,fist=False):
    short=short_sleeve or guy in ('barbara','security','civile3','civile4','civile5','civile6')
    phone=guy=='giuseppe' and s==-1
    tray=guy=='kate' and s==1
    sx=.174 if F else .201
    x=s*sx
    w=(.059 if short else .063) if F else .077 if guy=='giuseppe' else .073
    part('braccio'+('L' if s==1 else 'R'),(x,1.326,0))
    elbow=(x+s*.054,1.041,-.021)
    wrist=(x+s*.089,.803,.054)
    if tray: wrist=(.284,1.055,.231)
    if phone:wrist=(-.278,.925,.194)
    cuff=tuple(V(elbow)*.1+V(wrist)*.9)
    segments=10 if guy in portraits else 8
    fabric='gessato' if guy=='miky' else 'manica'
    # La tromba della manica è un corpo unico fino al gomito. L'orlo
    # svasato di quelle corte copre la pelle anche in torsione.
    sleeve=[(x-s*.042,1.353,0,w*.42,w*.72,1.0),(x-s*.009,1.348,0,w*.81,w*.98,1.085),
            (x+s*.007,1.334,0,w*.94,w*1.09,1.03),(x+s*.021,1.311,.003,w*1.022,w*1.13,1.05),
            (x+s*.032,1.258,.003,w*1.01,w*1.054,1.01),(x+s*.036,1.206,.0,w*.96,w*1.01,.99)]
    # La testa della manica segue la pendenza della clavicola. Il primo
    # anello rientra sotto il corpetto anche quando il braccio si alza.
    drop={'barbara':.019,'miky':.015,'giuseppe':.013,'kate':.01,
          'civile':.012,'civile2':.01,'civile3':.032,'civile6':.03}.get(guy,.02)
    sleeve=[(px-s*inset,py-drop*lower,pz,rx,rz,m) for
            (px,py,pz,rx,rz,m),inset,lower in zip(sleeve,
             (.009,.008,.004,.002,0,0),(.72,1,1,.87,.31,0))]
    if short:
        sleeve.extend([(x+s*.039,1.18,-.004,w*.918,w*.949,.929),
            (x+s*.041,1.153,-.006,w*.97,w*.986,1.03),(x+s*.041,1.144,-.006,w*.97,w*.998,.87)])
        rod(shirt,sleeve,segments,fabric=(fabric,1,.54))
        trim_color=vest if guy=='security' else tint(shirt,1.25)
        rod(trim_color,[(x+s*.04,1.16,-.005,w*.982,w*1.009),(x+s*.041,1.152,-.006,w*.992,w*1.003)],segments)
    if guy=='carabiniere':
        edge(scarlet,.005,(x+s*.041,1.345,.044),(x+s*.063,1.324,.035),(x+s*.084,1.284,.023))
        box('39455a',(x+s*.095,1.243,0),(.016,.065,.067))
        for i,c in enumerate(('ef3654','efefed','27a660')):
            box(c,(x+s*.105,1.246,.017*i-.017),(.008,.04,.016))
    c=skin if short else shirt
    if short:
        w*=.856
        sleeve=[(x+s*.039,1.167,-.005,w*.82,w*.80,.821),(x+s*.042,1.136,-.007,w*.975,w*.941,.96)]
    else:
        sleeve.extend([(x+s*.041,1.163,-.005,w*.92,w*.93,.94),
                 (x+s*.044,1.133,-.008,w*.938,w*.927,1.052),(x+s*.045,1.11,-.009,w*.84,w*.845,.91)])
    v=V(wrist)-V(elbow)
    sleeve.append((x+s*.047,1.09,-.013,w*.89,w*.89,1.02))
    if not short:
        sleeve.extend([(x+s*.052,1.065,-.016,w*.935,w*.919,1.05),
                       (x+s*.053,1.052,-.019,w*.951,w*.95,.953)])
    sleeve.extend([(*elbow,w*(.856 if short else .943),w*(.841 if short else .937),.998),
          (*(V(elbow)+V((0,-w*.17,0))),w*(.848 if short else .913),w*(.824 if short else .908),.986),
          (*(V(elbow)+V((0,-w*.49,0))),w*.74,w*.728,.962),
          (*(V(elbow)+V((0,-w*.82,0))),w*.36,w*.38,.87)])
    rod(c,sleeve,segments,fabric=None if short else (fabric,1,.375))
    shoulder=done()
    part('avambraccio'+('L' if s==1 else 'R'),elbow,shoulder)
    lower=[(*(V(elbow)-v.normalized()*w*.72),w*.32,w*.31,.89),
         (*(V(elbow)-v.normalized()*w*.39),w*.74,w*.68,.95),(*elbow,w*.831,w*.824,.975),
         (*(V(elbow)+v*.124),w*.862,w*.878,.98),(*(V(elbow)+v*.24),w*.855,w*.88,1.02)]
    if not short:
        lower.extend([(*(V(elbow)+v*.357),w*.768,w*.779,.926),(*(V(elbow)+v*.403),w*.798,w*.819,1.075)])
    lower.extend([(*(V(elbow)+v*.548),w*.76,w*.764,.975),(*(V(elbow)+v*.764),w*.696,w*.701,1.02),
                (*(V(elbow)+v*.884),w*.61,w*.676,.997),(*wrist,w*.562,w*.607,.91)])
    rod(c,lower,segments,fabric=None if short else (fabric,.561,0))
    cc=gold if guy=='barbara' else black if short else tint(shirt,.70)
    rod(cc,[(*cuff,w*.672,w*.72),(*(V(wrist)-v*.082),w*.69,w*.73),(*wrist,w*.662,w*.67)],segments)
    if guy in ('miky','schiferio'):
        rod(white,[(*wrist,w*.57,w*.61),(*(V(wrist)+v*.034),w*.55,w*.59)],9)
        for i in range(3):
            gem(silver,(wrist[0]+s*w*.61,wrist[1]+.044+.022*i,wrist[2]-.01),(.005,.006,.006),5,4)
    if guy=='barbara' and s==-1: gem('408b7d',(wrist[0],wrist[1]+.012,wrist[2]+.035),(.021,.017,.007))
    hand=V(wrist)+v*.19
    if tray:hand=V((.287,1.058,.285))
    hx,hy,hz=hand
    if phone:
        # Il polso può compensare l'inclinazione del braccio. Mano e Ulefone
        # ruotano insieme per mantenere la presa durante la visione termica.
        lower_arm=done()
        part('ulefone',wrist,lower_arm)
        # La destra tiene il lato del guscio. Le falangi passano dietro
        # allo spigolo e il pollice si appoggia sulla faccia del display.
        palm=V(wrist)+V((-.01,-.029,.041))
        hx,hy,hz=palm
        rod(skin,[(*(V(wrist)-v.normalized()*.014),.024,.029,.84),
              (*V(wrist),.034,.036,.97),(*palm,.042,.044,1.05),
              (hx-.013,hy-.008,hz+.024,.036,.039,.96)],8)
        rod(skin,[(hx+.012,hy+.019,hz-.005,.018),(hx+.036,hy+.039,hz+.008,.017),
                   (hx+.051,hy+.062,hz+.012,.013),(hx+.047,hy+.071,hz+.013,.008)],6)
        for i in range(4):
            y=hy+.032-i*.019
            z=hz+.034-(y-hy)*.133
            length=[.029,.038,.033,.023][i]
            rod(skin,[(hx-.019,y-.004,z-.021,.011),(hx-.026,y,z,.011),
                       (hx-.019,y-.001,z+.019,.011),(hx-.016+length,y-.004,z+.022,.009),
                       (hx-.01+length,y-.005,z+.021,.005)],7)
        x,y,z=hx+.03,hy+.04,hz+.031
        box('141520',(x,y,z),(.101,.189,.026),-.133)
        box('d68c27',(x,y,z),(.104,.154,.021),-.133)
        box('213039',(x,y,z+.006),(.094,.181,.019),-.133)
        box('10131a',(x,y+.048,z+.012),(.073,.057,.019),-.133)
        box('0a1016',(x,y,z-.013),(.085,.17,.008),-.133)
        screen=[]
        for i,j in [(1,-1),(-1,-1),(-1,1),(1,1)]:
            k=vertex((x+.0405*i,y+.08*j*cos(-.133)+.002*sin(-.133),
                     z-.018+.08*j*sin(-.133)-.002*cos(-.133)),'ffffff')
            screen.append(k)
            pattern[k]=('telefono',.5-.5*i,.5+.5*j)
        face(screen,True)
        box('e5a041',(x,y-.051,z+.022),(.028,.005,.003),-.133)
        for i in range(2):
            gem('50616e',(x-.018+i*.035,y+.047,z+.024),(.012,.012,.005))
            gem('74bdde',(x-.018+i*.035,y+.047,z+.028),(.006,.006,.003))
    elif fist:
        hand=V(wrist)+v.normalized()*.049
        hx,hy,hz=hand
        rod(skin,[(*(V(wrist)-v.normalized()*.017),.029,.026,.81),
                  (*V(wrist),.034,.029,.93),(*hand,.045,.033,1.),(hx,hy-.027,hz,.041,.025,.92)],9)
        for i in range(4):
            z=hz+.034-.022*i
            rod(skin,[(hx,hy-.01,z,.012,.014),(hx+.006*s,hy-.035,z,.014,.013),
              (hx-.011*s,hy-.047,z,.013,.012),(hx-.033*s,hy-.044,z,.012,.012),
              (hx-.038*s,hy-.023,z,.012,.011),(hx-.027*s,hy-.012,z,.01,.009)],6)
        rod(skin,[(hx-s*.011,hy+.014,hz+.038,.018),(hx-s*.037,hy-.002,hz+.041,.017),
            (hx-s*.05,hy-.016,hz+.023,.015),(hx-s*.046,hy-.023,hz+.004,.012)],7)
    elif not tray:
        hand=V(wrist)+v.normalized()*.051
        hx,hy,hz=hand
        thick=.025 if F else .029
        rod(skin,[(*(V(wrist)-v.normalized()*.022),thick*.88,.028,.83),
                  (*V(wrist),thick*.95,.032,.87),(*(hand-v.normalized()*.017),thick,.038,1.02),
                  (*hand,thick*.89,.042,1.02),(*(hand+v.normalized()*.022),thick*.73,.039,.97),(*(hand+v.normalized()*.031),thick*.41,.036,.89)],9)
        rod(skin,[(hx,hy+.026,hz+.024,.017),(hx-s*.024,hy-.004,hz+.041,.016),
                  (hx-s*.032,hy-.029,hz+.042,.011),(hx-s*.034,hy-.043,hz+.035,.008)],7)
        for i in range(4):
            length=[.073,.081,.076,.06][i]
            z=hz+.031-.021*i
            rod(skin,[(hx,hy-.014,z,.013,.012,.97),(hx+.006*s,hy-.036,z,.012,.011,1.03),
                      (hx-s*.006,hy-length*.79,z+.003,.010,.009,.97),
                      (hx-s*.023,hy-length,z+.004,.008,.008,.93),
                      (hx-s*.025,hy-length-.004,z+.005,.004,.005,.89)],7 if guy in portraits else 4)
    else:
        gem(skin,hand,(.059,.035,.061),8,5)
        gem(skin,(hx-.059,hy+.014,hz+.021),(.024,.03,.026),6,4)
    arm=done()
    if phone:
        start=tessuti.coords('telefono',0,0)[0]
        end=tessuti.coords('telefono',1,0)[0]
        arm['schermo']=[start,end,tessuti.coords('infrarossi',0,0)[0]-start]
    if tray:
        part('vassoio',hand,arm)
        x,y,z=hand
        box('b85431',(x,y+.035,z),(.32,.016,.223))
        box('fff0cd',(x,y+.044,z),(.307,.013,.21))
        for i in (-1,1):
            box('bd4d2b',(x,y+.058,z+i*.108),(.32,.041,.013))
            box('bd4d2b',(x+i*.157,y+.058,z),(.01,.041,.21))
            box('ffca6c',(x,y+.076,z+i*.108),(.32,.008,.015))
            box('ffdb83',(x+i*.157,y+.078,z),(.011,.005,.207))
            box('ffde9a',(x,y+.041,z+i*.11),(.317,.004,.014))
            box('ec9a52',(x+i*.162,y+.056,z),(.004,.006,.178))
        marks={'M':[(0,0),(0,6),(2,2),(4,6),(4,0)],'A':[(0,0),(2,6),(4,0),(3,2),(1,2)],
               'R':[(0,0),(0,6),(4,6),(4,3),(0,3),(4,0)],'T':[(0,6),(4,6),(2,6),(2,0)],
               'O':[(0,0),(4,0),(4,6),(0,6),(0,0)],'N':[(0,0),(0,6),(4,0),(4,6)]}
        for i,ch in enumerate('MARTORANA'):
            edge(white,.00185,*[(x+(.0046*(6*i+dx-26)),y+.044+.0039*dy,z+.116) for dx,dy in marks[ch]],n=4)
        for i in (0,1,-1):
            for j in (1,-1):
                cx,cz=x+i*.097,z+j*.049
                # L'ultimo pezzo sul bordo destro è afferrabile da Kate.
                if (i,j)==(-1,-1):
                    dish=done()
                    part('arancina',(cx,y+.097,cz),dish)
                h=.154+.009*sin(2.17*i+j)
                d=.005*cos(2*i+1.528*j)
                rings=loft('ee8f28' if i!=0 else 'd07522',[(y+.051,.028,.028,cz,cx,.74),
                  (y+.068,.043,.043,cz,cx,.86),(y+.087,.047,.046,cz,cx,1),
                  (y+.108,.041,.042,cz,cx+.002,1.08),(y+h-.012,.021,.022,cz+d,cx+d,1.13),
                  (y+h,.009,.009,cz+d,cx+d,.978)],9,fabric='panatura')
                for n,ring in enumerate(rings):
                    for t,k in enumerate(ring):
                        dx,dy,dz=verts[k]
                        verts[k]=(dx+.0012*sin(17*t+8*n),dy+.0014*sin(8*t+i*1.52+n),dz+.0017*cos(2*n+t*1.7+j))
                        cols[k]=tint(cols[k],.95+.123*cos(2.43*t+n*3.4))
                for k in range(3):
                    gem('ffb33f',(cx-.022+k*.019,y+.116+k*.005,cz+.031),(.003,.003,.003),4,3)
        done()
def tailoring_material():
    return packed_texture('Twill','Cotone',tessuti.atlas())
def bake_seams():
    # Occlusione locale precalcolata su pieghe e dettagli, senza ombre direzionali.
    from mathutils.bvhtree import BVHTree
    from itertools import product
    rays=[V(axis).normalized() for axis in product([-1,1],repeat=3)]
    pieces=[p for p in rig.children_recursive if rig.name=='cane' or not p.name.endswith('testa')]
    coords,polys=[],[]
    for p in pieces:
        start=len(coords)
        origin=rest(p)
        coords.extend(v.co+origin for v in p.data.vertices)
        polys.extend([start+k for k in f.vertices] for f in p.data.polygons)
    bvh=BVHTree.FromPolygons(coords,polys)
    for part in pieces:
        me=part.data
        layer=me.uv_layers.new(name='Trama')
        colors=me.color_attributes['Colore'].data
        # La cucitura UV cade sul davanti. Le facce che attraversano lo
        # zero usano il bordo destro dello stesso pannello del cartamodello.
        uvmap=patterns[part.name]
        plain=('base',.5,.5)
        for poly in me.polygons:
            items=[uvmap.get(k,plain) for k in poly.vertices]
            if len(items)>4 or len(set(q[0] for q in items))>1:
                items=[plain]*len(items)
            us=[q[1] for q in items]
            seam=items[0][0]!='telefono' and max(us)-min(us)>.5
            for idx,(kind,u,v) in zip(poly.loop_indices,items):
                layer.data[idx].uv=tessuti.coords(kind,1 if seam and u<.5 else u,v)
        origin=rest(part)
        me.materials[0]=cloth
        for v in me.vertices:
            n=v.normal
            p=v.co+origin+n*.002
            occ=0
            for d in rays:
                if d.dot(n)<.04: continue
                dist=bvh.ray_cast(p,d,.058)[3]
                if dist is not None:occ+=1-dist/.058
            c=colors[v.index]
            if part.name.endswith(('braccioL','braccioR')):
                elbow=part if 'avambraccio' in part.name else part.children[0]
                dist=(p-rest(elbow)).length
                occ*=min(1,max(.05,(dist-.075)*20))
            if rig.name!='cane':
                # Non imprimere la sovrapposizione a riposo del tessuto
                # su due parti destinate a muoversi indipendentemente.
                if part.name.endswith(('gambaL','gambaR','_busto')) and .79<p.z<.948:occ*=.29
            gain=1.074 if v.index in uvmap else 1.028
            c.color_srgb=(*tint(c.color_srgb,gain-.058*occ),1)
def tailor():
    # Dimensioni del busto e degli arti, compresi i perni di rotazione.
    # Si modificano le coordinate, non la scala dei nodi, per preservare
    # la cinematica usata durante la camminata e le mosse speciali.
    if guy in lineamenti.CAST:
        sx,sy=lineamenti.CAST[guy][4:6]
    else:
        sx={'barbara':.818,'kate':.827,'giuseppe':.85,'miky':.798,'schiferio':.846}[guy]
        sy={'barbara':.994,'kate':.997,'giuseppe':1.031,'miky':1.045,'schiferio':1.024}[guy]
    sz=.899 if F else .93
    def shape(p,part):
        x,z,y=p
        if part=='testa':
            return V((x*1.03,z*1.018,(y-1.452)*1.021+1.445*sy))
        if part.startswith(('braccio','avambraccio','vassoio','ulefone')):
            # Lieve inclinazione interna di polso e gomito in posizione di riposo.
            x*=1-.087*min(1,max(0,1.29-y)*3.1)
            y-=max(0,.97-y)*.06
        if part.startswith(('gamba','tibia')):
            t=min(1,max(0,(.8-y)/.38))
            x*=.99+.02*t
        if part=='busto' and y>1.36:
            x*=1+.13*max(0,min(1,(y-1.36)/.056))
        return V((x*sx,z*sz,y*sy))
    origins={obj:rest(obj) for obj in rig.children_recursive}
    pivots={obj:shape(p,obj.name.split('_')[1]) for obj,p in origins.items()}
    if guy=='kate':
        snack=bpy.data.objects['kate_arancina']
        pivots[snack]=pivots[snack.parent]+(origins[snack]-origins[snack.parent])*.86
    for obj,pivot in origins.items():
        stem=obj.name.split('_')[1]
        obj.location=pivots[obj]-pivots.get(obj.parent,V((0,0,0)))
        for v in obj.data.vertices:
            if stem in ('vassoio','arancina'): v.co*=.86
            else: v.co=shape(pivot+v.co,stem)-pivots[obj]
        obj.data.update()

    # Pieghe localizzate in prossimità di cinturino, gomito e ginocchio.
    for obj,origin in pivots.items():
        stem=obj.name.split('_')[1]
        if stem in ('testa','vassoio'):continue
        for v in obj.data.vertices:
            x,z,y=v.co+origin
            if stem.startswith(('braccio','avambraccio')):
                if y>1.3:
                    v.co.z-=max(0,(y-1.3)*.14)
                if (y<1.098 and y>.845 and guy not in ('barbara','security')) or y>1.158:
                    strength=.0035*math.exp(-((y-1.061)/.076)**2)+.0023*math.exp(-((y-.886)/.079)**2)
                    v.co.y+=strength*sin(119*y+51*x)
            if stem=='busto' and y>1.34 and abs(x)>.143:
                v.co.z-=.072*(abs(x)-.143)
            if stem.startswith(('gamba','tibia')) and .19<y<.56:
                v.co.y+=.003*sin(67*y+47*x)
            if stem=='busto' and 1.014<y<1.199 and guy!='miky':
                v.co.y+=.0034*sin(108*y+31*x)
        obj.data.update()
    bake_seams()
    # Attorno alla cucitura il pantalone passa da due gambe articolate
    # a una cintura unica. Avviciniamo le normali dei due lembi allo
    # stesso profilo ellittico, conservando tasche e bordi netti.
    for obj,origin in pivots.items():
        if obj.name.split('_')[1] not in ('busto','gambaL','gambaR'):continue
        mesh=obj.data
        normals=[(0,0,0)]*len(mesh.vertices)
        for i,(texture,_,_) in patterns[obj.name].items():
            if texture not in ('denim','abito','pantalone'):continue
            v=mesh.vertices[i]
            x,y,h=v.co+origin
            t=max(0,min(1,1.8-abs(h/sy-.855)/.055))
            if not t:continue
            target=V((.47*x,y,-.021)).normalized()
            normals[i]=v.normal.lerp(target,.819*t).normalized()
        mesh.normals_split_custom_set([normals[l.vertex_index] for l in mesh.loops])

def human(name,skin_color,hair_color,top,trousers):
    global guy,skin,hair,shirt,pants,F
    guy,skin,hair,shirt,pants=name,skin_color,hair_color,top,trousers
    F=guy in ('barbara','kate') or guy in lineamenti.CAST and lineamenti.CAST[guy][-1]
    start(guy)
    part('testa',(0,1.451,0))
    if guy in portraits:
        portrait_head()
        hair_base()
        if F:hair_long()
        else:hair_short()
    else:
        civilian_head()
    if guy in ('giuseppe','miky','civile'): ob.location.z+=.003
    done()
    body_model()
    for s in (-1,1):
        arm_model(s)
        leg_model(s)
    tailor()

def shepherd():
    start('cane')
    dark='272225'
    mask='1f1b1e'
    saddle='342a27'
    mid='68442b'
    rust='935f35'
    tan='b57d49'
    pale='c99460'
    chest='e0b286'
    cuff='745038'

    def fur(rows,pattern,segments=12):
        # La prima colonna corre sotto l'addome, l'ultima lungo il dorso.
        # La direzione della trama segue la muscolatura e il pelo lungo.
        rings=rod(tan,rows,segments,fabric=('mantello',.005,.995))
        for i,ring in enumerate(rings):
            colors=pattern[min(i,len(pattern)-1)]
            for j,k in enumerate(ring):
                h=round(min(j,segments-j)*2*(len(colors)-1)/segments)
                cols[k]=tint(colors[h],1.006+.068*sin(i*1.1+j*3.1)+.032*sin(j*2.7))
        return rings

    part('busto',(0,.517,.002))
    rump=[tan,tan,rust,mid,saddle,dark,saddle]
    side=[pale,tan,rust,rust,saddle,dark,dark]
    fur([(0,.482,-.402,.042,.062),(0,.486,-.362,.093,.106),
         (0,.486,-.309,.119,.125),(0,.492,-.218,.135,.138),
         (0,.501,-.102,.122,.136),(0,.495,.012,.119,.153),
         (0,.487,.111,.135,.173),(0,.492,.222,.145,.177),
         (0,.498,.302,.117,.145),(0,.521,.351,.089,.092),
         (0,.548,.376,.053,.058)],
        [rump,rump,rump,side,side,side,side,side,
         [pale,tan,tan,rust,mid,saddle,dark],
         [chest,pale,tan,rust,mid,saddle,dark],
         [chest,pale,pale,tan,mid,saddle,dark]])
    ruff=[chest,pale,tan,rust,mid,saddle,dark]
    fur([(0,.467,.245,.1,.095),(0,.523,.263,.124,.136),
         (0,.575,.293,.128,.145),(0,.631,.322,.127,.148),
         (0,.694,.359,.116,.127),(0,.748,.392,.098,.096),(0,.776,.423,.064,.073)],
        [ruff,ruff,[chest,chest,pale,tan,mid,saddle,dark],ruff,ruff,
         [chest,tan,tan,rust,mid,saddle,mask],[pale,tan,rust,rust,mid,mask,mask]])
    for s in (-1,1):
        for i in range(3):
            y=.626-.046*i
            z=.379-.015*i
            rod(tint(pale,1.04-.061*i),[(s*.066,y,z,.044,.038),
                (s*.067,y-.037,z+.035,.031,.029),(s*(.077-.016*i),y-.077,z+.048,.001,.002)],
                5,fabric=('mantello',.089,.95))

    # Pettorina imbottita con fettucce rifrangenti, fibbie e maniglia.
    navy='1b2434'
    webbing='354357'
    rod(navy,[(0,.493,-.123,.133,.151),(0,.493,-.087,.14,.157),
        (0,.492,.019,.142,.176),(0,.492,.123,.155,.191),
        (0,.505,.178,.163,.194)],12,fabric=('bomber',.91,.094))
    for z,ry,rz in [(-.096,.143,.162),(.14,.164,.198)]:
        rod(webbing,[(0,.5,z-.017,ry,rz),(0,.5,z+.016,ry+.004,rz+.004)],12)
        rod('748795',[(0,.501,z-.008,ry+.006,rz+.006),(0,.501,z-.002,ry+.006,rz+.006)],12)
    edge(black,.014,(0,.649,-.091),(0,.72,-.059),(0,.735,.082),(0,.691,.142))
    edge(webbing,.006,(0,.723,-.056),(0,.736,.081),n=5)
    for s in (-1,1):
        edge('272f3a',.017,(s*.117,.606,.148),(s*.137,.564,.237),
             (s*.116,.523,.315),(s*.093,.506,.382),(s*.063,.495,.407),(0,.48,.412))
        box('535d6b',(s*.137,.54,.265),(.017,.051,.056),-.536)
        box('151922',(s*.146,.54,.266),(.012,.036,.041),-.536)
        x=.154*s
        box('111824',(x,.526,.014),(.017,.111,.164))
        box('3a4659',(x+s*.008,.532,.014),(.006,.091,.149))
        box('16202e',(x+s*.011,.532,.014),(.007,.082,.14))
        x+=.016*s
        # I due lati hanno lo stesso orientamento di lettura.
        def k9(y,z):
            return x,.532+y,.014-z*s
        edge(white,.0057,k9(-.028,-.051),k9(.028,-.051),n=5)
        edge(white,.0057,k9(.028,-.014),k9(0,-.05),k9(-.028,-.014),n=5)
        edge(white,.0057,k9(0,.049),k9(0,.012),k9(.028,.012),
             k9(.028,.049),k9(-.027,.049),k9(-.027,.012),n=5)
        for i,col in enumerate(('27835c','efefdd','c32638')):
            box(col,k9(-.052,-.014+i*.014),(.006,.009,.014))
    rod('9f1f2c',[(0,.649,.333,.132,.153),(0,.682,.354,.128,.139),
                   (0,.697,.363,.122,.135)],14)
    rod('ce3944',[(0,.681,.354,.131,.142),(0,.691,.361,.129,.139)],14)
    edge('c8985e',.004,(-.025,.623,.469),(0,.597,.474),(.025,.623,.469),n=5)
    gem('cca05b',(0,.588,.471),(.018,.021,.005),8,4)
    done()

    part('testa',(0,.716,.37))
    skull=[chest,tan,tan,rust,rust,mid,mid]
    fur([(0,.764,.304,.049,.063),(0,.772,.339,.086,.091),
         (0,.779,.387,.11,.11),(0,.78,.436,.116,.112),
         (0,.777,.474,.106,.106),(0,.77,.511,.088,.089),
         (0,.76,.542,.07,.07),(0,.748,.574,.062,.047),
         (0,.746,.611,.054,.041),(0,.747,.653,.047,.036),
         (0,.75,.675,.034,.027)],[
          [tan,rust,mid,mid,saddle,saddle,dark],skull,skull,skull,
          [pale,tan,rust,rust,mid,rust,mid],
          [tan,rust,mid,mask,dark,rust,mid],
          [saddle,saddle,mask,mask,mask,saddle,mid],
          [dark,mask,mask,mask,dark,saddle,saddle],
          [mask,mask,mask,mask,mask,dark,saddle],
          [dark,mask,mask,mask,mask,dark,dark],
          [mask,mask,mask,mask,dark,dark,dark]],14)
    for s in (-1,1):
        # Padiglione eretto con cavità scura e margine chiaro.
        ear=[(.827,.048,.044,.393,s*.066,.91),(.866,.046,.039,.398,s*.072,.963),
             (.907,.038,.03,.398,s*.082,1.04),(.957,.021,.019,.392,s*.099,1.05),
             (.987,.009,.009,.386,s*.108,.92),(.998,.003,.003,.384,s*.112,.77)]
        loft(mid,ear,8,fabric='mantello')
        panel('262022',(s*.04,.872,.428),(s*.108,.873,.424),
              (s*.111,.978,.397),(s*.076,.931,.418))
        panel('684037',(s*.055,.886,.432),(s*.099,.889,.43),(s*.104,.959,.407))
        edge(tan,.0043,(s*.038,.857,.432),(s*.062,.903,.429),
             (s*.091,.961,.408),(s*.111,.99,.39),n=4)
        # Occhi incassati nella maschera scura e sopracciglia color miele.
        rod(mask,[(s*.032,.797,.535,.009,.009),
              (s*.06,.801,.522,.016,.018),(s*.079,.806,.506,.014,.012),
              (s*.095,.815,.48,.002,.003)],7)
        rod(tan,[(s*.038,.823,.532,.003,.003),(s*.058,.83,.515,.01,.009),
              (s*.078,.831,.5,.006,.007),(s*.089,.826,.482,.002,.002)],6)
        gem('985728',(s*.064,.802,.539),(.014,.012,.011),8,5)
        gem('161116',(s*.065,.802,.546),(.0095,.009,.0067),7,4)
        gem('efeddb',(s*.066,.807,.552),(.0026,.0027,.0024),5,3)
        edge(dark,.0026,(s*.05,.805,.547),(s*.062,.813,.545),(s*.073,.811,.538),
             (s*.079,.805,.518),n=4)
        # Vibrisse e piega delle labbra.
        edge('100f14',.0035,(s*.077,.727,.51),(s*.062,.713,.561),
             (s*.049,.716,.612),(s*.033,.719,.669),n=4)
        for i in range(3):
            gem('130f15',(s*(.052-.003*i),.742-.005*(i%2),.619+i*.014),(.002,.003,.003),4,3)
    # Tartufo a dorso largo, due narici e riflesso superiore.
    loft('17171a',[(.737,.024,.016,.671),(.749,.033,.024,.676),
         (.765,.039,.024,.675),(.777,.038,.02,.672),(.782,.028,.016,.67)],10)
    for s in (-1,1):
        gem('09090c',(s*.018,.762,.696),(.009,.005,.004),6,4)
        edge('484248',.0019,(s*.025,.773,.69),(s*.013,.775,.694),n=4)
        rod('dfcfaf',[(s*.044,.721,.62,.005), (s*.043,.709,.619,.002)],5)
    head=done()
    part('mandibola',(0,.728,.512),head)
    rod('2f2522',[(0,.721,.469,.056,.047),(0,.697,.531,.063,.029),
         (0,.685,.586,.047,.022),(0,.691,.632,.039,.017),(0,.698,.657,.026,.014)],9)
    rod('462628',[(0,.721,.538,.054,.024),(0,.705,.595,.045,.013),(0,.701,.647,.034,.008)],8)
    rod('aa5256',[(0,.701,.585,.031,.01),(0,.711,.644,.023,.009),
                   (0,.702,.659,.019,.007),(0,.698,.668,.01,.005)],7)
    done()

    for s in (-1,1):
        for fore in (True,False):
            x=s*(.098 if fore else .102)
            z=.222 if fore else -.287
            suffix='L' if s==1 else 'R'
            part(('braccio' if fore else 'gamba')+suffix,(x,.506,z))
            if fore:
                knee=(x,.318,.214)
                upper=[(x*.724,.58,.23,.023,.032),(x,.554,.233,.048,.066),(x,.525,.239,.064,.079),
                   (x,.444,.238,.063,.087),(x,.373,.225,.052,.064),
                   (*knee,.043,.048),(x,.291,.215,.03,.031)]
            else:
                knee=(x,.321,-.201)
                upper=[(x*.683,.581,-.292,.018,.036),(x*.818,.564,-.289,.045,.065),
                   (x*.947,.535,-.287,.062,.088),(x,.494,-.284,.069,.096),
                   (x,.448,-.27,.072,.097),(x,.38,-.228,.067,.083),
                   (*knee,.057,.061),(x,.285,-.202,.034,.033)]
            fur(upper,[[saddle,saddle,mid,mid,mid],[mid,mid,rust,rust,tan],
               [saddle,mid,mid,rust,tan],[mid,rust,rust,tan,tan],
               [rust,rust,tan,tan,pale],[tan,tan,tan,tan,pale]],8)
            parent=done()
            part(('avambraccio' if fore else 'tibia')+suffix,knee,parent)
            if fore:
                lower=[(x,.349,.211,.024,.026),(*knee,.042,.046),(x,.272,.23,.036,.038),
                     (x,.157,.257,.027,.03),(x,.112,.257,.031,.032),(x,.056,.273,.026,.032)]
                paw=.281
            else:
                lower=[(x,.354,-.19,.041,.04),(*knee,.054,.055),
                     (x,.263,-.253,.043,.048),(x,.199,-.328,.034,.042),
                     (x,.175,-.354,.033,.042),(x,.133,-.34,.026,.03),(x,.056,-.315,.026,.027)]
                paw=-.304
            fur(lower,[[rust,rust,tan,tan,tan],[rust,tan,tan,tan,tan],
                       [rust,tan,tan,tan,pale],[tan,tan,tan,pale,pale],
                       [tan,tan,pale,pale,pale]],8)
            shank=done()
            part(('zampa' if fore else 'piede')+suffix,(x,.063,paw),shank)
            loft(tan,[(.007,.043,.062,paw+.018,x,.75),(.023,.047,.071,paw+.019,x,.99),
                 (.054,.042,.055,paw+.011,x,1.09),(.079,.029,.035,paw-.004,x,1.01),
                 (.091,.014,.022,paw-.012,x,.84)],8,fabric='mantello')
            for i in [-1,0,1]:
                tip=paw+.078-.008*abs(i)
                gem(pale,(x+.025*i,.029,tip),(.016,.022,.028),6,4)
                gem(cuff,(x+.025*i,.015,tip+.022),(.006,.009,.014),5,3)
            done()
    part('coda',(0,.532,-.355))
    colors=[dark,saddle,mid,rust,tan]
    fur([(0,.531,-.349,.041,.042),(.009,.512,-.429,.04,.047),
         (.028,.443,-.512,.05,.058),(.056,.335,-.593,.054,.064),
         (.081,.232,-.646,.048,.054),(.105,.156,-.712,.035,.041),
         (.119,.129,-.76,.021,.026),(.128,.134,-.791,.003,.007)],
        [[dark,dark,saddle,mid,rust],colors,colors,colors,colors,
            [mask,dark,saddle,mid,rust],[mask,mask,dark,saddle,saddle]],8)
    done()
    bake_seams()


if __name__=="__main__":
    cloth=tailoring_material()
    crowd_faces=packed_texture('Passeggeri','Visi del porto',lineamenti.atlas())
    human('barbara','d9a189','c29254','191b29','b62340')
    human('giuseppe','d28c6b','271d21',tan,'333c50')
    human('miky','b87555','251c1c',suit,suit)
    human('kate','df997a','35241f','222635','2d486e')
    human('schiferio','c38366','382924','17191f','181920')
    for name,details in lineamenti.CAST.items():
        human(name,*details[:4])
    shepherd()

    GLB.parent.mkdir(parents=True,exist_ok=True)
    bpy.context.view_layer.update()
    for x in bpy.context.scene.objects: x.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(GLB),export_format='GLB',use_selection=True,
        export_yup=True,export_vertex_color='ACTIVE',export_animations=False,
        export_cameras=False,export_lights=False,export_texcoords=True,export_extras=True)
    mobile.quantize(GLB,GLB)
    # Valida il file appena scritto, prima di disporre i modelli in posa per Blender.
    with GLB.open('rb') as glb:
        header = glb.read(20)
        assert header[:4] == b'glTF' and header[16:] == b'JSON'
        payload = json.loads(glb.read(int.from_bytes(header[12:16], 'little')))
    nodes = payload['nodes']
    roots = {nodes[k]['name']:nodes[k] for k in payload['scenes'][0]['nodes']}
    assert set(roots) == {*portraits,*lineamenti.CAST,'cane'}
    for name, root in roots.items():
        assert not any(root.get('translation', [])), name
        parts = {nodes[k]['name'] for k in root['children']}
        assert all(f'{name}_{part}' in parts for part in ('testa','busto','braccioL','braccioR','gambaL','gambaR')), name
        for side in ('L','R'):
            for parent,child in [('gamba','tibia'),('braccio','avambraccio')]:
                source=next(n for n in nodes if n['name']==f'{name}_{parent}{side}')
                assert nodes[source['children'][0]]['name']==f'{name}_{child}{side}'
                if parent=='gamba' or name=='cane':
                    segment=nodes[source['children'][0]]
                    foot='piede' if parent=='gamba' else 'zampa'
                    assert nodes[segment['children'][0]]['name']==f'{name}_{foot}{side}'
        if name=='cane':
            assert 'cane_coda' in parts
            assert nodes[next(n for n in nodes if n['name']=='cane_testa')['children'][0]]['name']=='cane_mandibola'
        if name in ('kate','giuseppe'):
            source=next(n for n in nodes if n['name']==('kate_avambraccioL' if name=='kate' else 'giuseppe_avambraccioR'))
            assert nodes[source['children'][0]]['name']==('kate_vassoio' if name=='kate' else 'giuseppe_ulefone')
            if name=='kate':
                tray=nodes[source['children'][0]]
                assert nodes[tray['children'][0]]['name']=='kate_arancina'
    assert {i['name'] for i in payload['images']}=={'Twill','Passeggeri', *('Ritratto_'+k for k in portraits)}
    for mesh in payload['meshes']:
        assert len(mesh['primitives']) == 1
        assert 'COLOR_0' in mesh['primitives'][0]['attributes']
    for i,r in enumerate(rigs):
        r.location.x=(i-(len(rigs)-1)*.5)*.79+(.075 if r.name=='cane' else -.07)
        r.rotation_euler.z=-.9 if r.name=='cane' else -.19
    bpy.ops.object.select_all(action='DESELECT')
    def orient(obj,xyz,target):
        obj.location=bcoord(xyz)
        obj.rotation_euler=(V(bcoord(target))-obj.location).to_track_quat('-Z','Y').to_euler()
    def lamp(name,xyz,col,power,scale):
        data=bpy.data.lights.new(name,'AREA')
        data.energy=power
        data.shape='DISK'
        data.color=col
        data.size=scale
        obj=bpy.data.objects.new(name,data)
        sc.collection.objects.link(obj)
        orient(obj,xyz,(0,.9,0))
    lamp('Faro',(-2,4,4),(1,.85,.77),430,5)
    lamp('Cielo',(4,3,2),(.8,.87,1),250,5)
    lamp('Contorno',(1,3,-3),(1,.90,.70),550,4)
    lamp('Luce fondale',(-5,2.1,2.6),(.78,.89,1),122,3.8)
    camera=bpy.data.objects.new('Formazione',bpy.data.cameras.new('Formazione'))
    camera.data.type='ORTHO'
    camera.data.ortho_scale=len(rigs)*.81+.86
    sc.collection.objects.link(camera)
    orient(camera,(.106,1.71,10),(.106,.873,0))
    sc.camera=camera
    sc.world=bpy.data.worlds.new("Blu porto")
    sc.world.color=(.148,.208,.28)
    sc.render.engine='CYCLES'
    sc.cycles.samples=6
    sc.cycles.use_denoising=True
    sc.render.resolution_x=3900
    sc.render.resolution_y=786
    sc.render.resolution_percentage=100
    sc.view_settings.view_transform='AgX'
    sc.view_settings.look='AgX - Medium High Contrast'
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.shading.type='MATERIAL'
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.overlay.show_overlays=False
    # Se le texture provengono dal .blend, Blender conserva comunque un
    # riferimento inutilizzato alla libreria e impedisce di risalvare il file.
    linked=[lib for lib in bpy.data.libraries if Path(lib.filepath).resolve()==(ASSET/'cast.blend').resolve()]
    if linked: bpy.data.batch_remove(ids=linked)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True)
    if 'render' in sys.argv:
        sc.render.filepath='/tmp/pitio-cast.png'
        bpy.ops.render.render(write_still=True)

    if 'close' in sys.argv:
        for i,r in enumerate(rigs[:4]):
            r.location.x=(i-1.5)*.365
        for i,r in enumerate(rigs[4:]): r.location.x=3+i
        orient(camera,(0,1.565,7),(0,1.565,0))
        camera.data.ortho_scale=1.45
        sc.render.resolution_x=2000
        sc.render.resolution_y=546
        sc.cycles.samples=6
        for i,a in enumerate((0,.738,1.56)):
            for r in rigs[:4]:
                r.rotation_euler.z=a
                r.location.z=1.451-bpy.data.objects[r.name+'_testa'].location.z
            sc.render.filepath='/tmp/pitio-face-'+str(i)+'.png'
            bpy.ops.render.render(write_still=True)
