"""P.I.T.I.O • Costanza I di Sicilia, Porto Empedocle e Pelagie.
Rigenera i quattro fondali con Blender 5.2 --background --python art/porto/porto.py.
Un metro per unità. Assi di Blender: X lungo la nave e Z verso l'alto.

Riferimenti di profilo e livrea (nessuna fotografia nel modello):
https://commons.wikimedia.org/wiki/File:Costanza_I_di_Sicilia.jpg
https://commons.wikimedia.org/wiki/File:Costanza_I_di_Sicilia_traghetto.jpg
https://www.regione.sicilia.it/la-regione-informa/lampedusa-prove-tecniche-traghetto-costanza-sicilia
https://www.bairdmaritime.com/passenger/ro-pax/vessel-review-costanza-i-di-sicilia-hybrid-lng-electric-ferry-to-serve-italys-sicily-region
Dimensioni esterne 138,4 m × 25,2 m. I dettagli, i profili dei porti e
le quote interne sono interpretazioni per il gioco, non rilievi nautici.
"""
from pathlib import Path
from math import sin, cos, pi, tau
from mathutils import Vector
import bpy
import random as R
import os

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
R.seed(1037282)
V, F, C, M = [], [], [], []
objects = {}
w='f5f2e9'
cold='b9c9cf'
edge='d7e1e2'
ink='112538'
steel='657e93'
slate='41586c'
ox='f15117'
ochre='e79f43'
sand='e2bc8c'
glass='194260'
light='ffcb74!'
white='fff2cc!'

def material(name, lit=False):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    nd=m.node_tree.nodes
    p=nd.get("Principled BSDF")
    p.inputs['Roughness'].default_value=.82
    if lit:
        p.inputs['Emission Color'].default_value=(1,.52,.15,1)
        p.inputs['Emission Strength'].default_value=.62
    vc=nd.new('ShaderNodeVertexColor')
    vc.layer_name='Col'
    vc.location=(-300,300)
    m.node_tree.links.new(vc.outputs['Color'],p.inputs['Base Color'])
    return m

mats=[material("Smalto"),material("Luci calde",True)]
font=Path('/System/Library/Fonts/Supplemental/Arial Black.ttf')
if not font.exists():
    font=Path('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')
typeface=bpy.data.fonts.load(str(font)) if font.exists() else None

def face(pts,c):
    if len(pts)<3: return
    F.append(tuple(range(len(V),len(V)+len(pts))))
    V.extend(pts)
    M.append(int(c.endswith('!')))
    C.append(c[:6])

def finish(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(V,[],F)
    for m in mats: mesh.materials.append(m)
    mesh.polygons.foreach_set('material_index', M)
    attr=mesh.color_attributes.new(name='Col', type='BYTE_COLOR', domain='CORNER')
    rgba={c:[int(c[j:j+2],16)/255 for j in (0,2,4)]+[1.] for c in set(C)}
    attr.data.foreach_set('color_srgb',[x for f,c in zip(F,C) for _ in f for x in rgba[c]])
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    objects[name]=obj
    print(name,len(mesh.vertices),'vertici prima di indicizzazione')
    V.clear()
    F.clear()
    M.clear()
    C.clear()

def loop(x,y,z,a,b,r=0):
    if r:
        return [(x+dx,y+dy,z) for dx,dy in [
            (-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]]
    return [(x-a,y-b,z),(x+a,y-b,z),(x+a,y+b,z),(x-a,y+b,z)]

def skin(bot,top,c):
    for i in range(len(top)):
        face([bot[i-1],bot[i],top[i],top[i-1]],c)

def solid(bot,top,c):
    face(bot[::-1],c)
    skin(bot,top,c)
    face(top,c)

def box(x,y,z,a,b,h,c,r=0):
    solid(loop(x,y,z-h/2,a/2,b/2,r),loop(x,y,z+h/2,a/2,b/2,r),c)

def cut(x,y,z,a,b,c,r=0,s=-1):
    face([(i,y,j) for i,j,_ in loop(x,z,0,a/2,b/2,r)][::-s],c)

def beam(p1,p2,rad,c,n=4,r2=None):
    a=Vector(p1)
    b=Vector(p2)
    d=(b-a).normalized()
    e=d.orthogonal().normalized()
    f=d.cross(e)
    t=[e*cos(tau*(i+.5)/n)+f*sin(tau*(i+.5)/n) for i in range(n)]
    solid([a+i*rad for i in t],[b+i*(r2 or rad) for i in t],c)

def mast(x,y,z,h,rad,c,n=6,r2=None):
    beam((x,y,z),(x,y,z+h),rad,c,n,r2)

def text(label,pos,width,height,col,dx=(1,0,0),dy=(0,0,1)):
    """Bake the ship's painted lettering into the same mesh as the hull."""
    curve=bpy.data.curves.new('Lettere','FONT')
    curve.body=label
    if typeface: curve.font=typeface
    curve.resolution_u=2
    o=bpy.data.objects.new("Lettere",curve)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.update()
    mesh=o.to_mesh()
    pts=[v.co.copy() for v in mesh.vertices]
    x0,x1=min(p.x for p in pts),max(p.x for p in pts)
    y0,y1=min(p.y for p in pts),max(p.y for p in pts)
    mapped=[Vector(pos)+Vector(dx)*width*((p.x-x0)/(x1-x0)-.5)+
            Vector(dy)*height*((p.y-y0)/(y1-y0)-.5) for p in pts]
    for poly in mesh.polygons:
        face([mapped[k] for k in poly.vertices],col)
    o.to_mesh_clear()
    bpy.data.objects.remove(o,do_unlink=True)
    bpy.data.curves.remove(curve)

def rail(start,end,n=8,h=1.1):
    a,b=Vector(start),Vector(end)
    up=Vector((0,0,h))
    for j in range(n+1):
        p=a.lerp(b,j/n)
        beam(p,p+up,.059,edge,3)
    for v in (.45,1):
        beam(a+up*v,b+up*v,.075,edge,3)

def hull():
    # One cross-section per station. The flare of the bow starts at a rising chine.
    st=[(-68.7,11.8,11.2,2.1),(-65,12.58,12.1,2.1),(-49,12.6,12.6,2.1),
        (4,12.6,12.6,2.1),(15,12.6,12.25,4.2),(26,12.6,11.5,7.8),
        (36,12.6,10.45,10.5),(45,12.6,9,12.3),(51,12.2,7.65,13.2),
        (56,11.3,6.1,13.36),(62,9.3,3.8,13.4),(66,6.6,2,13.4),
        (68,4,1.05,13.4),(68.82,2,.48,13.4),(69.2,.12,.08,13.4)]
    for s in (-1,1):
        last=None
        for x,t,k,h in st:
            row=[(x,s*wid,z) for wid,z in [(k*.8,-5.1),(k,-.2),(k,.84),(t,h),(t,15.4)]]
            if last:
                for j,col in enumerate(('802f2e','074582','cdd6d8',w)):
                    face([last[j],row[j],row[j+1],last[j+1]][::-s],col)
            last=row
    for a,b in zip(st,st[1:]):
        x,l,*_=a
        t,k,*_=b
        face([(x,-l,15.41),(t,-k,15.41),(t,k,15.41),(x,l,15.41)],cold)
    for x,t,k,h in (st[0],st[-1]):
        face([(x,-k,-3),(x,k,-3),(x,t,15.4),(x,-t,15.4)][::1 if x>0 else -1],cold)
    # Anchor wells wrap around the curved portion of the bow.
    for s in [-1,1]:
        a=Vector((61.5,s*7.33,8.35))
        across=Vector((1,-s*.4,0))
        up=Vector((0,s*.46,1))
        normal=Vector((.37,s,-.5))
        def panel(pos,width,height,col):
            face([pos+across*i*width+up*j*height for i,j in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]][::-s],col)
        panel(a,4.8,6.45,steel)
        panel(a+normal*.05,4.1,5.8,'20323b')
        for q in (-1,1):
            beam(a+up*(-1.45)+normal*.32,a+across*q*1.48-up*.65+normal*.32,.31,ink)
        beam(a+normal*.36-up*1.63,a+normal*.36+up*1.53,.39,slate,6)
        for x,y in [(54,11.83),(56.4,11.25),(58.7,10.49),(61,9.72),(64,8.03),(67,5.4)]:
            beam((x,s*(y-.18),14.24),(x,s*(y+.17),14.24),.32,slate,8)
        for x in [51,54.1]:
            y=7.65-(x-51)*.31+.46
            for sign in (-1,1):
                beam((x-.42,s*(y+.1),2.6-sign*.4),(x+.42,s*(y-.1),2.6+sign*.4),.072,ink)
        # Name on both sides, plus boarding stripes.
        text('COSTANZA I di SICILIA',(39.1,s*12.7,13.7),15.8,1.18,'103f74',dx=(-s,0,0))
        cut(48.2,s*12.64,14.18,1.45,.84,ink,.12,s)
        cut(48.2,s*12.66,14.18,1.45,.22,w,0,s)
        cut(49.1,s*12.65,14.15,.42,.46,'f04b36' if s==1 else '32c595',0,s)
        for x,y,z,d in [(-42,12.62,2.4,44),(-12,12.62,2.26,14),(-54,12.63,3.12,19)]:
            cut(x,s*y,z,d,.28,'9fadb3',.1,s)
            cut(x,s*y,z+.22,d,.24,edge,0,s)
        for j in range(5):
            cut(-66.2+j*1.41,s*12.65,8.9,1.26,2.55,slate,.15,s)
            cut(-66.2+j*1.41,s*12.69,9.42,.97,1.12,light if j in (1,4) else steel,.04,s)
        for x in (-65,-63):
            cut(x,s*12.7,13,1.38,1.7,steel,.24,s)
        for x in (-53,-50,-47):
            cut(x,s*12.72,12.83,2,2.75,'93a4ad',.28,s)
            for j in range(6):
                cut(x,s*12.75,11.93+.37*j,1.82,.12,slate,0,s)
        cut(-54.1,s*12.66,4.5,1.96,1,slate,.22,s)
        cut(-30,s*12.64,8,.12,10,cold,0,s)
        cut(-40,s*12.64,9.4,.15,12,cold,0,s)
    # Garage ramp at stern
    box(-68.85,0,7.67,.54,19.1,11.46,slate)
    box(-69,0,7.67,.32,18.3,10.83,cold)
    for j in range(-4,5): box(-69.12,j*2.15,7.67,.16,.29,10.81,w)
    for j in range(2): box(-69.12,0,4.53+6.53*j,.16,18.3,.24,w)
    text('COSTANZA I di SICILIA',(-68.77,0,14.36),10.5,.94,'113966',dx=(0,-1,0))
    text('IMO 1037282',(-68.78,10.52,12.4),1.85,.29,slate,dx=(0,-1,0))
    mast(66.78,0,15.4,6.4,.22,w,6,.1)
    box(66.78,0,20.54,.12,2.3,.14,w)
    box(66.78,0,21.88,.27,.25,.3,white)
    for sy in (-1,1):
        beam((66.78,0,19.14),(65.5,sy*1.42,15.4),.074,edge)
        for i in range(4): mast(54+i*2.27,sy*6.7,15.4,.65,.31,slate)
        box(56,sy*3.26,15.82,2.59,2.4,.88,steel,.35)
        rail((51.8,sy*11.83,15.4),(62.2,sy*9,15.4),6,.74)
        rail((62.2,sy*9,15.4),(67.2,sy*4.65,15.4),3,.74)

def lifeboat(s):
    # Recessed boat bay, two davits, and enclosed rescue launch.
    x,y=-8,s*11
    cut(x,12.63*s,15.58,16.3,7.73,'263846',.52,s)
    cut(x,12.65*s,15.26,15.84,7,'52646f',.36,s)
    cut(x,12.67*s,18.16,15.77,1.02,'33455a',.24,s)
    cut(x,12.7*s,11.84,16.3,.26,steel,0,s)
    for j in (-1,1):
        beam((x+6.8*j,s*12.8,11.9),(x+6.5*j,s*13.2,16.9),.29,cold,5)
        beam((x+6.5*j,s*13.2,16.9),(x+4.4*j,s*13.6,18.25),.25,w,4)
        beam((x+4.4*j,s*13.6,18.25),(x+4.4*j,s*13.6,15.16),.055,ink,4)
    loops=[loop(x,s*12.19,z,a,b,min(b*.82,1.67)) for a,b,z in [
        (4.3,.7,12.95),(5.5,1.54,14.51),(5.6,1.63,14.82),(5.16,1.55,15.61),
        (4.55,1.15,16.47),(3.4,.96,16.93)]]
    for bot,top,c in zip(loops,loops[1:],(edge,ink,'ff7227',ox,'fc7a2a')):
        skin(bot,top,c)
    face(loops[-1],'ff992d')
    for j in (-2,-1,0,1,2):
        cut(x+j*1.38,s*13.65,16.07,1.02,.52,'55291f',.1,s)
    for j in (-3.82,3.82):
        cut(x+j,s*13.82,15.21,.56,.27,w,.04,s)
    box(x+1.6,s*12.73,17.14,1.82,1.79,.65,ox,.23)
    cut(x+1.6,s*13.67,17.19,1.47,.31,ink,.06,s)
    cut(x,12.77*s,10.73,1.43,1.01,steel,.22,s)

def superstructure():
    # Forward raked front wall and stepped aft decks.
    solid(loop(24.85,0,15.4,26.8,12.6,2),loop(22.13,0,23.58,24.08,12.6,2),w)
    box(-33.7,0,17.1,67,24.97,3.4,w,1.4)
    box(-8.04,0,19.55,16.8,25.2,1.33,w)
    box(-2.2,0,21.75,1.85,25.2,3.89,w)
    box(-8.57,0,22.26,14.32,17.1,4.01,cold,.56)
    box(-9.68,0,23.73,17.72,23.4,.41,w,.15)
    for s in (-1,1):
        lifeboat(s)
        cut(-9,12.58*s,19.87,14.45,.37,steel,0,s)
        rail((-17,s*12.27,20.2),(-2.3,s*12.27,20.2),7)
        for i in range(4): box(-15.86+4.25*i,s*10.15,21.93,.19,.3,3.5,w)
        for x in (33.4,36.6):
            cut(x,s*12.66,15.9,2.59,1.95,'869eac',.47,s)
            for j in range(4):cut(x,s*12.71,15.28+.4*j,2.16,.11,steel,0,s)
        # Cabin windows and mullions. A second material makes light visible at dusk.
        for x in [30.11,27.7,25.3,22.9,20.5,18.12,13,10.58,8.16,5.74,3.32,1.48]+[-18.43-2.37*i for i in range(11)]:
            cut(x,12.66*s,14.71,1.65,2.84,slate,.33,s)
            cut(x,12.69*s,14.78,1.4,2.55,R.choice([glass,glass,'326381','214261',light,white]),.22,s)
            cut(x,12.73*s,14.76,.11,2.74,edge,0,s)
        for level,z in enumerate([18.95,22.03]):
            for i in range(16):
                x=29.72-i*1.91
                cut(x,12.66*s,z,.77,1.27,cold,.13,s)
                cut(x,12.71*s,z+.06,.57,1.06,light if R.random()<.32 else ink,.09,s)
        for i in range(9):
            cut(-18.5-i*2.32,12.54*s,17.44,.62,1.05,ink,.09,s)
        for x in (32.22,):cut(x,12.66*s,22.03,1,1.7,steel,.23,s)
        rail((-1.4,12.27*s,23.58),(27,12.27*s,23.58),15)
        # Upper forward deck
        box(32.75,8.33*s,24.89,12,5.7,2.63,edge,.49)
        for i in range(3):cut(29.36+i*3.4,11.21*s,24.91,1.81,1.49,slate,.17,s)
        rail((26.75,11.14*s,26.28),(38.67,11.14*s,26.28),7,.89)
    # Aft twin exhaust housings, with a lightly swept front edge.
    for s in (-1,1):
        a,b=-50.5,-31
        solid(loop(-40.75,8.4*s,18.8,9.75,4.15,.72),loop(-41.28,8.4*s,23.12,9.18,4.15,.73),w)
        for i in range(4):cut(-48.7,12.59*s,21.15+.35*i,1.98,.2,slate,0,s)
        for j in range(3):
            mast(-43.82+j*3.6,s*8.46,23.12,1.26,.83,edge,8)
            mast(-43.82+j*3.6,s*8.46,24.21,.41,.88,slate,8)
        x,y,z=-41,12.58*s,20.15
        cut(x,y,z,3.24,4.77,'913320',.36,s)
        cut(x,y*1.002,z,3,4.52,'d91d1a',.31,s)
        face([(x-1.42,y*1.004,z-2),(x+1.42,y*1.004,z-2),(x+s*1.42,y*1.004,z+2)],'ffbd28')
        for i in range(3):
            def cog(t,r=1.12):return (x+r*cos(t),y*1.007,z+r*sin(t))
            j=i*tau/3+.26
            beam(cog(j,.22),cog(j+.3),.15,w,4)
            beam(cog(j+.3),cog(j+1,1.24),.13,w,4)
        beam((x,y*1.008,z),(x,y*1.018,z),.43,w,8)
        cut(-55.8,12.55*s,16.69,5.84,2.74,'164279',.34,s)
        cut(-55.8+1.48*s,12.59*s,16.69,2.9,2.74,'e48717',.27,s)
        text('CT',(-55.8,12.64*s,16.72),4,1.96,w,dx=(-s,0,0))
        text('CARONTE & TOURIST',(-55.8,12.61*s,14.53),7.8,.55,ink,dx=(-s,0,0))
        text('ISOLE MINORI',(-55.8,12.62*s,13.67),6.12,.52,slate,dx=(-s,0,0))
        text('COSTANZA I di SICILIA',(-62.81,12.66*s,16.79),5.64,.52,'143f63',dx=(-s,0,0))
        for j in range(5):
            beam((-27+j*2.11,8.91*s,19.6),(-27+j*2.11,11.45*s,19.6),.74,w,8)
        rail((-31,12.17*s,18.8),(-17,12.17*s,18.8),8)
    box(-25,0,20.32,13.34,13.9,3.02,edge,.51)
    for x in range(-15,25,4):
        for y in range(-6,7,3):
            box(x,y,24.08,3.9,2.88,.21,'1d415b')
    mast(-32.8,0,23,5.12,.13,w)
    box(-32.8,0,28.25,.25,.26,.25,light)


def bridge():
    # Long rake from pilothouse to open foredeck, hollow passage under overhang.
    box(44.2,0,23.68,10.5,26.35,.49,edge,1)
    bot=loop(44.05,0,23.89,4.27,12.55,.95)
    top=loop(44.31,0,26.99,4.85,13.23,1.31)
    solid(bot,top,ink)
    for i,n in enumerate([1,4,1,13,1,4,1,10]):
        a,b,d,e=[Vector(p) for p in (bot[i-1],bot[i],top[i-1],top[i])]
        normal=(b-a).cross(d-a).normalized()
        for j in range(n):
            p=a.lerp(b,j/n)
            q=a.lerp(b,(j+1)/n)
            r=d.lerp(e,j/n)
            t=d.lerp(e,(j+1)/n)
            u=normal*.059
            pane=R.choice([glass,'245170','42718a',glass,light])
            face([p+u,q+u,t+u,r+u],pane)
            face([p+u*1.1,q+u*1.1,q.lerp(t,.29)+u*1.1,p.lerp(r,.29)+u*1.1],slate)
            face([p.lerp(r,.75)+u*1.1,q.lerp(t,.48)+u*1.1,t+u*1.1,r+u*1.1],
                 '50829a' if not pane.endswith('!') else white)
            beam(p+u,r+u,.089,w)
            beam(p.lerp(r,.36)+u*2,q.lerp(t,.36)+u*2,.056,edge)
    box(44.13,0,27.28,10.92,27.43,.57,w,1.32)
    rail((49.41,-11.87,23.84),(49.41,11.87,23.84),14)
    for s in (-1,1):
        rail((39.36,13*s,23.8),(48.15,13*s,23.8),6)
        for j in range(5):beam((39.96+1.91*j,11.25*s,22.26),(40.1+1.91*j,13*s,23.62),.135,cold)
        for i in range(4):mast(41.8,2.4*s+i*2.9*s,27.54,.8,.44,edge,8,.35)
    for j in range(-5,6):
        beam((45.6,j*2.14,22.47),(49.35,j*2.14,23.63),.18,cold)
        if j%2==0:box(49.25,2.14*j,23.27,.28,.53,.18,white)
    for s in (-1,1):
        box(43.1,13.38*s,26.08,.56,.45,.42,'f42e18' if s==1 else '47cc67')
    # Main mast has a tilted truss with a second, smaller radar tower in front.
    x=39.95
    for s in (-1,1):
        beam((x,s*2.12,27.34),(x,s*.31,36.73),.16,w,6)
        for j in (0,1):
            y=(1.87+1.64*j)*s
            mast(x,y,35.86,2.96,.053,edge,4)
            mast(x,y,38.82,.16,.104,white)
        beam((x,s*1.53,30.23),(x,s*3.5,35.83),.086,w)
        beam((x,s*1.7,30.92),(x,-s*1.3,32.9),.084,w)
        beam((x-2,s*1.65,26.67),(x,s*.86,34.63),.105,cold)
    for z,b in [(28.68,4.4),(30.62,3.54),(33,2.4),(35.87,7.44),(36.66,1.11)]:
        box(x,0,z,.23,b,.15,w)
    mast(x+3.41,0,27.46,7.28,.29,w,6,.2)
    for z in [30.07,33.34]:
        box(x+3.99,0,z,2.07,.42,.35,edge)
        box(x+4.78,0,z+.46,.43,3.2,.23,w)
    # Italian tricolour on a halyard
    for i,c in enumerate(('1b955f','fff6e2','d62529')):
        x0=39.88-i*1.01
        face([(x0,-3.3,34.63-i*.26),(x0-1.02,-3.21,34.38-i*.26),
              (x0-1.02,-3.21,32.7-i*.26),(x0,-3.3,32.96-i*.26)],c)
    beam((x,-3.27,35.79),(x,-3.27,32.2),.04,w)

def ship():
    hull()
    superstructure()
    bridge()
    finish('nave')

def export():
    target=ROOT/'public/models/porto.glb'
    target.parent.mkdir(exist_ok=True,parents=True)
    bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_animations=False,
        export_texcoords=False,export_cameras=False,export_lights=False,export_vertex_color='MATERIAL')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.shading.color_type='VERTEX'
                space.region_3d.view_distance=139
                space.region_3d.view_rotation=Vector((-.5,.8,-.25)).to_track_quat('-Z','Y')
                space.region_3d.view_location=(0,0,12)
                space.clip_end=4000
    for i,obj in enumerate(objects.values()):
        obj.location.y=i*320
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art/porto/Costanza.blend'),compress=True)

def preview(subject):
    sc=bpy.context.scene
    sc.render.engine='CYCLES'
    sc.cycles.samples=4
    sc.cycles.use_denoising=True
    sc.cycles.max_bounces=2
    sc.render.resolution_x=1440
    sc.render.resolution_y=720
    sc.render.resolution_percentage=100
    sc.view_settings.view_transform='Standard'
    sc.world=bpy.data.worlds.new("Mare")
    sc.world.use_nodes=True
    bg=sc.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value=(.24,.39,.61,1)
    bg.inputs['Strength'].default_value=.94
    for name,obj in objects.items():
        obj.hide_render=subject!=name
        obj.location.y=0
    bpy.ops.object.light_add(type='SUN',location=(80,-40,40))
    sun=bpy.context.object
    sun.rotation_euler=Vector((-.9,.53,-.42)).to_track_quat('-Z','Y').to_euler()
    sun.data.energy=2.6
    sun.data.color=(1,.72,.44)
    bpy.ops.mesh.primitive_plane_add(size=1600, location=(0,0,0))
    sea=bpy.context.object
    mat=bpy.data.materials.new('Acqua')
    mat.use_nodes=True
    p=mat.node_tree.nodes.get("Principled BSDF")
    p.inputs['Base Color'].default_value=(.009,.12,.17,1)
    p.inputs['Roughness'].default_value=.24
    p.inputs['Metallic'].default_value=.55
    sea.data.materials.append(mat)
    if subject=='nave':
        cam=(115,-146,24)
        target=(12,0,15)
        lens=48
    else:
        cam=(43,-170,22)
        target=(0,0,17)
        lens=22
    bpy.ops.object.camera_add(location=cam)
    sc.camera=bpy.context.object
    sc.camera.data.lens=lens
    sc.camera.rotation_euler=(Vector(target)-Vector(cam)).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=str(Path(bpy.app.tempdir).parent)+'/'+subject+'.png'
    bpy.ops.render.render(write_still=True)


# Waterfront silhouettes. Quays are at zero depth, positive Y inland.
# Fort and terraces: https://www.kreuzfahrthafen.net/media/Porto-Empedocle.jpeg
# Linosa: https://italyformovies.it/app/img/thumbnail/location/isola_di_linosa_1_1546874708.webp
# Lampedusa: https://ilgiornaledellarchitettura.com/wp-content/uploads/2023/11/2.-Labitato-visto-dal-porto-%C2%A9Archivio-AutonomeForme-862x525.jpg
def backdrop(x,y,z,rx,ry,h,colors,peak=.29,n=15):
    last=None
    for j,(r,dz) in enumerate(((1,0),(.68,.27),(.47,.67),(peak,.97),(.1,1))):
        ring=[]
        for i in range(n):
            t=tau*(i+.22*(j%2))/n
            a=r*R.uniform(.91,1.08)
            ring.append((x+cos(t)*rx*a,y+sin(t)*ry*a,z+h*(dz+R.uniform(-.041,.033))))
        if last:
            for i in range(n):
                face([last[i-1],last[i],ring[i]],R.choice(colors))
                face([last[i-1],ring[i],ring[i-1]],R.choice(colors))
        last=ring
    face(last,colors[0])

def rocks(x,y,num,size,basalt=False):
    for i in range(num):
        a,b,h=R.uniform(1,2.1)*size,R.uniform(.9,1.62)*size,R.uniform(.63,1.55)*size
        dx=x+size*i*1.78
        dy=y+R.uniform(-.8,.8)*size
        bot=loop(dx,dy,-2,a,b,.6)
        top=loop(dx+a*.29,dy,h,a*.71,b*.83,.4)
        top=[(u,v,t+R.uniform(-.38,.38)*size) for u,v,t in top]
        color=R.choice(['574f51','464044','302f39','3a3743','6d5f55'] if basalt else ['b59277','cfac88','b88f63','d6b68d'])
        skin(bot,top,color)
        face(top,color)

def terrace(x,y,z,width,depth,base,h,c):
    a=loop(x,y+depth*.5,base,width/2,depth*.5)
    b=loop(x,y+depth*.5,z,width/2,depth*.5)
    skin(a,b,c)
    face(b,c)
    colors=['967261','946f57','ac8263','b59777','a37a58','996852']
    for i in range(h):
        u=width*(i/h-.5)
        p=[(x+u,y-.3,base),(x+u+width/h,y-.3,base),
           (x+u+width/h,y-.3,z-1.42),(x+u+width/(2*h),y-.3,z-.83)]
        face(p,R.choice(colors))

def palm(x,y,z,h):
    p=Vector((x+R.uniform(-1.6,1.6),y,z+h))
    beam((x,y,z),p,.39,'7a4c31',6,.22)
    for i in range(10):
        d=tau*i/10
        a=h*R.uniform(.36,.51)
        vec=Vector((cos(d),sin(d),R.uniform(-.41,.4)))
        normal=Vector((-sin(d),cos(d),0))
        mid=p+vec*a*.53+Vector((0,0,.85))
        tip=p+vec*a
        l=mid-normal*a*.16
        r=mid+normal*a*.16
        face([p,l,tip],R.choice(['246350','367751','3e7752']))
        face([p,tip,r],R.choice(['345842','27503e','375742']))

def quay(width,depth,height=2.2,lamps=15):
    box(0,depth/2,height*.5-1,width,depth,height+2,'957968')
    box(0,depth/2,height-.27,width+1,depth+.64,.55,'cfb598')
    box(0,2.2,height+.03,width,.2,.04,'eec753')
    # Tie-up cleats, iron lamp standards and warm pools of light
    for i in range(lamps):
        x=width*((i+.35)/lamps-.5)
        mast(x,1.2,height,.76,.53,ink,6)
        mast(x,1.2,height+.7,.19,.72,ink,6)
        mast(x+2,5,height,7.77,.16,slate,5)
        beam((x+2,5,height+7.61),(x+3.75,4.7,height+8.37),.125,slate)
        box(x+4,4.72,height+8.41,1.67,.63,.36,slate)
        box(x+4,4.72,height+8.14,1.37,.57,.23,white)
        cut(x,-.06,height-.33,.74,2.37,ink,.2)
        cut(x,-.39,height-.33,.95,.25,ochre)
        cut(x+.15,-.41,height-.79,.72,.28,ochre)

def boat(x,y,r,paint,flag=False):
    # Narrow pointed fishing boats moored lengthwise.
    def ring(scale,z):
        return [(x+dx*r*scale,y+dy*r*scale,z*r) for dx,dy in
            [(-6,-1.7),(1,-1.8),(4,-1.17),(6.3,0),(4,1.17),(1,1.8),(-6,1.7)]]
    skin(ring(.85,-.54),ring(.99,.88),'205f70')
    skin(ring(.99,.88),ring(1,1.45),w)
    skin(ring(1,1.45),ring(1,1.74),paint)
    face(ring(1,1.74),cold)
    box(x+1.16*r,y,2.83*r,3.8*r,3.21*r,2.21*r,edge)
    cut(x+1.16*r,y-1.64*r,3.01*r,3.43*r,1.02*r,glass)
    cut(x+1.16*r,y-1.69*r,3.01*r,.18*r,1.02*r,w)
    box(x+1.16*r,y,4.02*r,4.43*r,3.61*r,.31*r,paint)
    mast(x+1.47*r,y,4.07*r,r*4.84,.104*r,edge,4)
    if flag:
        box(x+1.47*r,y,8.94*r,.26*r,.26*r,.34*r,white)
        beam((x+1.47*r,y,8*r),(x-5*r,y,2.1*r),.045*r,slate,3)
        beam((x+1.47*r,y,8*r),(x+5.4*r,y,2.1*r),.045*r,slate,3)
    for i in range(3):
        cut(x-(1.4+1.68*i)*r,y-r*1.81,1.33*r,.69*r,.75*r,ink,.19*r)

def house(x,y,z,width,stories,paint,trim,style=0):
    depth=R.uniform(9.1,13.8)
    h=stories*3.71
    box(x,y+depth/2,z+h/2,width,depth,h,paint)
    box(x,y+depth/2,z+h,width+.5,depth+.7,.51,trim)
    if R.random()>.3:
        box(x-width*.19,y+depth/2,z+h+1.31,width*.39,depth*.51,2.18,paint)
    step=4.26 if style==0 else 3.48
    columns=max(round(width/step),2)
    for j in range(stories):
        wz=z+j*3.71+1.99
        if style==1 and j>0: cut(x,y-.04,wz-1.62,width,.29,trim)
        for k in range(columns):
            wx=x+width*((k+.5)/columns-.5)
            if R.random()<.14 and j>0:continue
            if style==0:
                cut(wx,y-.17,wz,1.68,1.83,R.choice([slate,ink,steel,light,white]))
                continue
            c=R.choice(['225974','17364e','3b4d60',light,white])
            if j==0:
                cut(wx,y-.08,wz-.49,2.25,3,trim)
                cut(wx,y-.15,wz-.49,1.85,2.8,c)
            else:
                cut(wx,y-.1,wz,1.82,2.44,trim)
                cut(wx,y-.18,wz,1.39,2.14,c)
            if j>0 and (k==0 or k==columns-1) and style==2:
                side=1 if k!=0 else -1
                cut(wx+.99*side,y-.14,wz,.58,2.22,'34726e')
        if j>0 and style!=0 and (style==1 or j%2==1):
            box(x,y-.5,wz-1.25,width-.94,1.3,.24,trim)
            cut(x,y-1.16,wz-.76,width-.94,.72,steel)
            cut(x,y-1.2,wz-.38,width-.94,.09,cold)
            for k in range(columns+1):cut(x+(width-1.13)*(k/columns-.5),y-1.23,wz-.76,.1,.79,slate)
    if style and R.random()>.44:
        awning=R.choice(['ae3d2c','d38e2d','21636b'])
        for j in range(11):
            a=x+width*(j/11-.5)
            b=a+width/11
            col=awning if j%2==0 else 'fff0ca'
            face([(a,y-2.43,z+2.42),(b,y-2.43,z+2.42),(b,y,z+3.24),(a,y,z+3.24)],col)
            cut((a+b)*.5,y-2.44,z+2.27,b-a,.32,col)

def tower(x,y,z):
    # Torre di Carlo V. Sloping stonework, recessed windows, raised parapet.
    solid(loop(x,y,z,13.7,12.53),loop(x,y,z+15.79,11.67,10.36),'c5a479')
    box(x,y,z+16,23.9,21.13,.61,'97694d')
    box(x,y,z+18.28,23.22,20.65,4.1,'d9b786')
    box(x,y-5.31,z+22.99,23.22,10.05,5.55,'e2c18f')
    box(x+5,y+5.6,z+21.74,7.27,5.42,3.95,'e8c99a')
    box(x,y-5.32,z+25.7,23.68,10.32,.42,'b48b60')
    for j in range(6):
        cut(x+j*3.91-9.78,y-10.43,z+23.32,1,1.81,'402f2b')
        cut(x+j*3.91-9.78,y-10.43,z+19.23,.52,.86,'735043')
    for s in (-1,1):
        for i in range(2):
            h=5+6.78*i
            face([(x+5.42*s+j,y-12.67+.1374*(h+k),z+h+k) for j,k in [(-.62,-1.17),(.62,-1.17),(.62,1.17),(-.62,1.17)]],'503e31')
            face([(x+s*(13.79-.1285*(h+k)),y+j,z+h+k) for j,k in [(-.59,-1.47),(.59,-1.47),(.59,1.47),(-.59,1.47)]],'64432c')
    for a in range(5):
        cut(x+4.4*a-9.1,y-10.45,z+21.66,.47,.35,'8d6a4b')

def crane(x,y,h,s):
    c='d56e31'
    for k in (-1,1):
        for j in (-1,1):
            beam((x+k*6,y+5*j,1.4),(x+k*1.31,y+1.34*j,h*.68),.85,c)
    box(x,y,h*.66,9,8.5,2.3,slate)
    box(x+3.22*s,y,h*.72,3.68,3.88,3.51,ochre)
    cut(x+3.22*s,y-2,h*.75,3.41,1.27,glass)
    for j in [-1,1]:
        a=Vector((x-8*s,y+1.6*j,h*.69))
        b=Vector((x+26*s,y+1.6*j,h*1.27))
        beam(a,b,.36,ochre)
        beam(a+Vector((0,0,2.26)),b+Vector((0,0,2.26)),.28,ochre)
        for i in range(9):
            beam(a.lerp(b,i/9)+Vector((0,0,2.26*(i%2))),a.lerp(b,(i+1)/9)+Vector((0,0,2.26*((i+1)%2))),.21,c)
        beam(b,b-Vector((0,0,h*.54)),.07,ink,3)
    box(x+26*s,y,h*.73,2.2,3.6,1.12,c)
    box(x+26*s,y,h*1.27+2.43,.93,.97,.62,light)

def empedocle():
    backdrop(-121,160,-3,270,115,31,['685d59','6e6a51','78795f'])
    backdrop(112,172,-3,220,128,40,['928173','796b5e','73685b'])
    terrace(0,48,18,403,127,-2,31,'886045')
    quay(492,77)
    colors=['c49071','c27b51','deb07e','d4a681','e5c28c','dec6a3','bb7264','edd7ae']
    for j in range(22):
        x=(j-10)*17.32
        house(x,R.uniform(55,83),18,R.uniform(13,17),R.randint(5,10),R.choice(colors),sand)
    for x in range(-175,188,19):
        if -73<x<-35:continue
        house(x,R.uniform(18,30),2.2,R.uniform(15,19),R.randint(3,5),R.choice(colors),'e9cfa3',1)
    tower(-54,26,2.2)
    for x in (-142,-104,-80,-68,-37,-16,13,39,58,112,142):
        palm(x,11,2.2,R.uniform(8.7,12.9))
    crane(-192,12,39,1)
    crane(198,24,52,-1)
    for j in range(3):
        for s in [-1,1]:
            for i in range(1+int(j==1)):
                box((216+j*10)*s,16,3.95+i*3.5,9.96,9,3.45,R.choice([steel,'bf4e38','1d4e5e','b6752b']))
    for x in [-149,-126,-90,-61,-19,23,45,68,124,159]:
        boat(x,R.uniform(-7,-3.1),R.uniform(.76,1.44),R.choice(['075ca1','bd3f31','eeae27']),True)
    finish('porto')

def linosa():
    # Dark volcanic cones, exposed tuff, a few very brightly coloured houses.
    backdrop(-145,182,-2,191,98,68,['67574a','534641','675c49','534d3d'],.21,27)
    backdrop(94,195,-2,215,105,82,['665a48','636144','645241','795b48','57563f'],.25)
    terrace(0,41,12,422,100,-3,18,'534941')
    quay(240,58,1.83,6)
    rocks(-263,21,24,4.88,True)
    rocks(87,11,21,5.72,True)
    rocks(40,0,14,2.65,True)
    rocks(-130,0,9,2.67,True)
    for x in (-88,-67,-52,-36,-13,6,25,48,73,91):
        house(x,R.uniform(15,26),1.83,R.uniform(11,15),R.choice([1,1,2]),R.choice(['f0b22f','6cb7da','ee8856','f4e3c4','fff0c8']),'e4d6bb',2)
    for x in range(-160,171,24):
        house(x,R.uniform(53,78),12,R.uniform(11,16),R.choice([1,1,2]),R.choice(['d59f58','ad6646','e4c49b']),'efd8bc')
    for x in [-98,-80,-43,-21,14,35,67]:
        palm(x,10,1.83,R.uniform(6,9))
    for j,x in enumerate([-68,-47,-30,0,19]):
        boat(x,R.uniform(-9,-4),R.uniform(.63,1.27),'006eae' if j%2 else '2b866e',j%2)
    mast(-88,7,1.83,7,.6,'d54728')
    mast(-88,7,8.83,.52,1,white)
    finish('linosa')

def lampedusa():
    backdrop(38,123,-3,326,105,24,['a48365','8f8261','96826e'],.48)
    terrace(0,38,10,422,110,-3,21,'99785b')
    quay(418,69,2.04,13)
    # Low, flat Mediterranean houses in tightly grouped rows.
    paint=['ecc496','e6d6c3','d89b85','efdfa8','f2e7cb','edd8b6','eab05e','efaf78']
    for j in range(27):
        x=(j-13)*14.62
        house(x,R.uniform(44,76),10,R.uniform(12.5,16.3),R.randint(2,5),R.choice(paint),'f2e1cd')
    for j in range(22):
        x=(j-11)*15.9
        house(x,R.uniform(14,26),2.04,R.uniform(13.9,16.1),R.randint(2,4),R.choice(paint),'f1dfbf',2)
    for x in [-122,-100,-86,-47,-34,3,19,32,63,74,89,101,147]:
        palm(x,11,2.04,R.uniform(7.7,10.62))
    rocks(-212,1,18,3.82)
    rocks(133,1,16,3.41)
    rocks(-63,1,10,2.5)
    # Port entrance with the painted welcome mural.
    box(-42,-3,2.21,36,2.77,5.43,'eac490')
    text('I',(-58.1,-4.51,2.83),.73,2.78,'085a9e')
    text('LAMPEDUSA',(-39.25,-4.51,2.83),27.3,2.78,'0a5ba0')
    face([(-55.16+u,-4.53,2.76+v) for u,v in [(0,-1.37),(1.72,.41),(1.53,1.16),(.72,1.48),(0,.93),(-.72,1.48),(-1.53,1.16),(-1.72,.41)]],'d62227')
    mast(-23,0,1.92,9.78,.78,'cd2e2f')
    mast(-23,0,11.62,.24,1.32,slate)
    mast(-23,0,11.83,.82,.59,white)
    for i,x in enumerate([-137,-119,-93,-75,-9,10,31,53,76,105,126]):
        r=R.uniform(.7,1.35)
        y=R.uniform(-8,-4)
        boat(x,y,r,R.choice(['2e84ba','0f5197','d44424','eea325']),True)
        if i%3==0:
            mast(x,y,1.7,18,.12,cold,4)
            beam((x,y,19),(x+4.8*r,y,1.4),.042,cold,3)
    finish('lampedusa')

ship()
empedocle()
linosa()
lampedusa()
export()
if os.getenv('PREVIEW'):preview(os.environ['PREVIEW'])
