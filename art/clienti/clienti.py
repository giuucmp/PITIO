"""I sei clienti di Piazza Brignone. Eseguire con Blender dalla radice.
PITIO_REFERENCES indica la cartella esterna delle foto. Se omessa, si
riutilizzano le sole texture compatte incorporate nel file clienti.blend.
PITIO_CLIENTI_OUT indica una cartella di prova per entrambe le uscite.
"""
import os,sys,math,random
from pathlib import Path
import bpy
from math import sin,cos,pi

HERE=Path(__file__).resolve().parent
PROJECT=HERE.parents[1]
OUT=os.getenv('PITIO_CLIENTI_OUT')
BLEND=(Path(OUT) if OUT else HERE)/'clienti.blend'
GLB=(Path(OUT) if OUT else PROJECT/'public/models')/'clienti.glb'
REF=Path(os.environ['PITIO_REFERENCES']) if os.getenv('PITIO_REFERENCES') else None
sys.path[:0]=[str(HERE),str(HERE.parent/'cast')]
sys.dont_write_bytecode=True
import cast as c
from fotografie import atlas

# Carnagione, capelli, tessuto, pantaloni, spalle, statura, corporatura.
CAST=[
 ('bf8058','302321','f3f0e5','293447',.884,1.036,False),
 ('c88971','2b2124','191e2a','43556c',.84,1.053,False),
 ('edb39c','833c28','49232b','292334',.905,.985,True),
 ('c68d72','241c21','222532','353b4b',.887,1.023,False),
 ('c18c63','291d1b','3f2a66','202338',.861,.977,False),
 ('dca28d','201b24','f0ede7','3b4860',.897,1.025,False)]
ids=['cliente'+str(i) for i in range(len(CAST))]
tint,point,lock,gem,loft,rod,edge=c.tint,c.point,c.lock,c.gem,c.loft,c.rod,c.edge

# La trama del tessuto si ripete a dimensione ridotta per contenere
# l'occupazione di memoria del secondo gruppo di personaggi.
fabric=c.tessuti.atlas()
h,w,_=fabric.shape
c.cloth=c.packed_texture('Trama_clienti','Tela in piazza',fabric.reshape(h//2,2,w//2,2,4).mean(axis=(1,3)))

def curls(i):
    # I ricci di Salvo sono più grossi, quelli del Custanchiolo ricadono
    # sulla fronte lasciando rasate le tempie e il contorno delle orecchie.
    rng=random.Random(i+77)
    for layer,count in enumerate([11,12,10,9,7]):
        for n in range(count):
            u=(n+.5)/count*2-1
            x=72*u+3*sin(n*3.1)
            z=[84,65,41,12,-23][layer]*(1-.31*u*u)
            base=[170,192,209,216,208][layer]-u*u*(29 if i==0 else 21)
            radius=9.4+3.9*rng.random()
            rows=[]
            for j in range(8):
                t=j/7
                phase=t*pi*1.83+n*2.381+layer*.918
                mass=radius*(.65+.49*sin(pi*t))*(1-.82*t**5)
                drop=(28 if i==5 else 10) if not layer else 4
                rows.append((x+10*sin(phase)+u*7*t,
                    base+14*sin(t*pi)+9*cos(phase)+8*t-drop*t*t,
                    z+18*t+5*cos(phase*1.53),mass,mass*.89,.79+.33*sin(t*pi)+rng.random()*.15))
            lock(tint(c.hair,.872+rng.random()*.49),rows,5)

def quiff(i):
    # La riga a sinistra di Pepè separa i ricci rivolti alla tempia dalla
    # massa pettinata in diagonale. Sergio ha una sommità più regolare.
    for j in range(19):
        u=(j-9)/9
        x=68*u
        side=1-abs(u)**3
        high=i==1
        height=(225-24*u**4 if high else 214-19*u*u+10*sin(1.13-2.9*u))
        peak=height+1.94*sin(7*j+.34)
        sweep=7*side if high else (29 if j>4 else -10)*side
        z=78-38*u*u
        base=(154 if high else 142+12*side+5*cos(1.24+u*2.7))-18*u*u
        lock(tint(c.hair,1.04+.095*sin(j*2.94)),[
         (x,base,z,5,4,.79),(x+sweep*.14,base+15,z+4,8,7,.95),
         (x+sweep*.39,185-22*u*u,z+7,10,12,1.076),
         (x+sweep*.74,peak-22,z+3,11,13,1.122),
         (x+sweep*.97,peak-9,z-8,11,14,1.147),
         (x+sweep*.73,peak-3,36-11*u*u,11,13,1.12),
         (x+sweep*.32,peak-3,-1,9,9,1.09),
         (x,197-21*u*u,-43,6,6,.93),(x*.95,170-36*u*u,-71,1,1,.75)],6)
    if i==3:
        for j in range(8):
            f=j/7
            lock(tint('30292b',.89+.152*cos(j*22.5521)),[
             (-43+3*f,158+4*f,64-5*f,4,5,.71),
             (-42+7*f,178+8*f,77-11*f,8,8,.97),
             (-27+5*f,194+7*f,86-16*f,11,9,1.048),
             (-6+3*f,204+10*f,88-20*f,11,11,1.1),
             (19+2*f,201+12*f,86-23*f,11,11,1.22),
             (41+5*f,189+14*f,76-18*f,11,9,1.11),
             (58+6*f,166+14*f,57-13*f,9,8,.95),(68,140+18*f,33,1,2,.81)],6)

def spikes():
    rng=random.Random(853)
    for k in range(72):
        r=math.sqrt((k+.5)/72)
        a=k*2.399963
        u=r*cos(a)
        x=68*u
        z=24+65*r*sin(a)
        base=216-.008*z*z-.007*x*x
        h=20+13*rng.random()
        dx=5+15*(rng.random()-.5)+9*u
        dz=5+14*(rng.random()-.5)
        start=len(c.verts)
        lock(c.hair,[(x,base-3,z,9,9,.85),(x+.19*dx,base+h*.42,z+.32*dz,10,11,1.05),
            (x+.63*dx,base+h*.85,z+dz*.83,6,7,1.18),(x+dx,base+h*1.25,z+dz,1.03,1.07,1.18)],5)
        for n in range(start+10,len(c.verts)):
            c.cols[n]=tint('c58747' if n>=start+15 else '68482d',.87+.27*sin(k*2.15))

def copper():
    # Onde lunghe con riga laterale, strati dietro la nuca e punte
    # di diversa lunghezza sulla sciarpa di lana.
    palette=['7e3929','9f472e','b15c39','793227','9c462b']
    for s in (-1,1):
        for j in range(12):
            f=j/11
            z=88-183*f
            root=22*(1-f)+3*sin(6.23*j)
            h=213+8*sin(pi*f)-3*s
            end=-.001*(168+28*sin(j*12.23+s*1.41))
            depth=96-211*f
            def x(r):return s*r+4*sin(j*4.19)
            lock(palette[(j+s)%len(palette)],[
             (root,h+9,60-115*f,13,13,.96),
             (x(31)+root*.51,h+3,68-132*f,19,18,1.14),
             (x(59),194-13*f,z*.94,18,19,1.18),
             (x(75),163,z,18,19,1.065),
             (x(84),107,z+5,18,22,.95),
             (x(91),52,depth+7,20,19,1.025),
             (x(113),3,depth*1.28,24,17,1.12),
             (x(125),-52,depth*1.55,24,17,1.17),
             (x(122+12*cos(j)),-102,depth*1.61,18,15,1),
             (x(126+9*cos(j)),end*860,depth*1.79,11,8,.886),
             (x(108+18*sin(j*2)),end*1000,depth*1.93,2,2,.768)],5)
        for j in range(5):
            x=s*(77+4*j)
            lock(palette[j],[(s*19,210,65,6,9,.94),(s*61,173,81-j*6,11,12,1.08),
              (x,116,76-j*4,11,14,.98),(x-4*s,58,87-j*5,12,11,1.03),
              (x+2*s,11,101-j*3,12,11,.96),(x+18*s,-36,142-j*5,14,10,1.146),
              (x+10*s,-122,188-j*4,13,9,1.011),(x+s*24,-183-8*sin(j),201-j*5,1.7,1.5,.87)],5)
    for j in range(5):
        f=j/4
        lock(palette[j],[(29+6*f,202+5*f,62+10*f,8,9,.84),
            (17+8*f,212+4*f,71+6*f,11,11,1.21),
            (-9+12*f,207+9*f,79+6*f,12,12,1.16),
            (-38+5*f,187+11*f,90,11,12,1.12),(-55+2*f,162+16*f,81,10,9,1.08),
            (-66-9*f,132+17*f,69,7,9,1),(-73-16*f,91+8*f,62,3,4,.97)],6)
    for k in range(13):
        u=k/6-1
        lock(palette[k%5],[(u*46,204,-64,17,11,1.08),(u*62,136,-114+20*u*u,18,13,1.09),
            (u*81,68,-126+25*u*u,18,16,.91),(u*86,-7,-124+12*u*u,19,14,1.05),
            (u*117,-72,-146,19,15,1.07),(u*123,-144,-153,17,11,1.05),
            (u*117,-202+19*cos(k),-145,2,2,.94)],5)

def head(i):
    c.part('testa',(0,1.451,0))
    c.portrait_head()
    begin=len(c.verts)
    c.hair_base()
    if i!=2:
        for index in range(begin,len(c.verts)):
            x,z,y=c.verts[index]
            fade=max(0,min(1,(.166-y)/.082))
            blur=[.67,.43,0,.31,.73,.68][i]*fade
            c.cols[index]=tuple(a*(1-blur)+b*blur for a,b in zip(c.cols[index],tint(c.skin,.77)))
    if i in (0,5):curls(i)
    elif i in (1,3):quiff(i)
    elif i==4:spikes()
    else:copper()
    if i==0:
        edge('888c9f',.0013,point(58,125,65),point(54,116,73))
        for x,y,z in [(58,125,68),(54,116,75)]:
            gem('1d38ae',point(x,y,z),(.0038,.0038,.0039),8,5)
            gem('b6defb',point(x-.9,y+.7,z+3.4),(.00091,.00091,.00087),5,3)
    if i==3:
        gem('f6f0e6',point(-82,91,9),(.009,.013,.011),8,5)
        rod('efe8df',[(*point(-85,91,13),.006),(*point(-86,78,17),.006),
            (*point(-85,63,21),.0046),(*point(-85,60,21),.0032)],7)
        gem('293443',point(-89,93,13),(.0028,.004,.004),6,4)
        edge('515150',.0014,point(-87,64,24),point(-83,64,24))
    image=atlas(i,REF,HERE/'clienti.blend',tint(c.skin))
    obj=c.done(image)
    # La mandibola e le tempie hanno larghezze individuali. L'attaccatura
    # si muove insieme a esse per non separarsi durante una rotazione.
    for v in obj.data.vertices:
        x,z,y=v.co
        jaw=math.exp(-((y-.035)/.041)**2)
        v.co.x*=([.993,.977,1.055,.974,1.035,.989][i]+jaw*[.014,-.044,.032,.022,.038,.053][i])
        v.co.z*=[1.016,1.028,.989,.998,.996,.981][i]
        if y>.145:v.co.z-=max(0,y-.145)*[.06,.04,.05,.118,.053,.04][i]
    obj.data.update()

def scarf(i):
    color='201c26' if i==2 else '2b2348'
    for k in range(3):
        q=(1.34 if i==2 else 1.335)+k*.034
        lines=loft(tint(color,1.04-.046*k),[
         (q-.045,.101,.103,.007,0,.81),(q-.015,.117,.11,.008,0,1.019),
         (q+.012,.115,.105,.004,0,1.197),(q+.028,.098,.091,.004,0,.92)],16,fabric='maglia')
        for ring in lines:
            for j,idx in enumerate(ring):
                x,z,y=c.verts[idx]
                c.verts[idx]=(x,z,y+.011*sin(j*.785+2*k)+.008*sin(j*.393+k))
    if i==2:
        for j in range(6):
            x=(j-3)*.016
            rod(tint(color,.869+.29*cos(j*2.14)),[(x+.051,1.408,.104,.018,.02),
                (x+.023,1.355,.143,.021,.025),(x-.014,1.28,.157,.021,.025),
                (x-.028,1.216,.165,.019,.02),(x-.029,1.179+.014*sin(j),.158,.013,.015)],6,fabric=('maglia',1,.01))
            for s in (-1,1):
                edge(color,.0025,(x-.029+s*.004,1.185+.014*sin(j),.164),
                    (x-.034+s*.007,1.138+.017*sin(j),.159),n=4)

def body(i):
    c.part('busto',(0,.908,0))
    c.waist(belted=False)
    c.throat()
    cloth=c.shirt
    inner=['343636','171b27','221d2a','442028','e1dacf','211f2a'][i]
    tone=cloth if i==1 else inner
    loft(tone,[(.94,.18,.124,0,0,.855),(1.041,.175,.117),
        (1.183,.18,.125,.001),(1.246,.196,.125,.007),
        (1.315,.217,.113,.002),(1.352,.204,.1),(1.388,.075,.067)],16,fabric='maglia')
    if i==1:
        loft('242936',[(1.378,.095,.075),(1.399,.073,.064),(1.402,.065,.059)],16)
        loft(tint(cloth,.85),[(.928,.181,.126),(.937,.185,.127),(.95,.18,.123)],14)
        c.edge('2b313f',.002,(.152,1.021,.067),(.149,1.161,.076),(.19,1.312,.067))
    else:
        wide=i in (0,4)
        hem=.901 if i!=2 else .812
        rows=[(hem,.196,.135,0,.79),(hem+.027,.2,.14,0,.97),
              (.99,.209,.144,-.001,1.02),(1.062,.193,.133,0,.919),
              (1.13,.207,.142,0,1.047),(1.196,.212,.149,.006,.985),
              (1.26,.224,.141,.005,1.031),(1.327,.236,.127,.002,1.048),
              (1.362,.202,.109,0,1.02),(1.396,.118,.089,0,.986)]
        widths=[.009,.008,.01,.009,.012,.014,.021,.046,.069,.076]
        if i in (2,5):widths=[.043,.051,.056,.055,.062,.066,.08,.096,.088,.079]
        if i==0:widths=[.006,.005,.006,.006,.005,.006,.006,.012,.027,.054]
        c.jacket(cloth,rows,widths,'bomber' if wide else 'felpa' if i==5 else 'pelle')
        for s in [-1,1]:
            border=[(s*e,y,z+d*math.sqrt(1-(e/w)**2)+.003) for (y,w,d,z,m),e in zip(rows,widths)]
            edge(tint(cloth,.63) if i!=0 else '526067',.0027,*border,n=5)
            edge(tint(cloth,.71),.006,(s*.158,1.086,.1),(s*.126,1.031,.126),(s*.089,.976,.14))
            edge(tint(cloth,1.139),.0034,(s*.161,1.092,.1),(s*.127,1.036,.127),(s*.091,.983,.142))
        if i not in (2,5):
            for j in (0,1):
                c.box('989ba1',(.009,1.259-j*.017,.152),(.012,.022,.008))
        if i==5:
            c.tan=cloth
            c.hood()
            for s in [-1,1]:
                x=s*.086
                gem('2c3940',(x,1.353,.125),(.009,.008,.007),6,4)
                edge('cfc8ba',.0043,(x,1.352,.127),
                    (x+s*.008,1.309,.145),(x+s*.02,1.225,.153))
                c.box('303a43',(x+s*.02,1.224,.156),(.014,.025,.014))
        if i==0:
            # Guscio bianco chiuso al mento, fettuccia e due fermacorda.
            c.jacket(cloth,[(1.332,.188,.113,0,.93),(1.371,.17,.127,0,.97),
               (1.394,.138,.119,-.006,1.08),(1.421,.106,.102,-.007,1.02),
               (1.427,.105,.096,-.01,.934)],[.028,.016,.005,.028,.034],'felpa')
            c.box('162a31',(.024,1.394,.12),(.025,.038,.007))
            edge('e1dcd5',.006,(0,1.26,.152),(0,1.328,.137),(0,1.378,.129),(0,1.398,.113))
            for s in (-1,1):
                edge('4a5d63',.003,(s*.075,1.415,.071),(s*.098,1.395,.102),(s*.118,1.391,.095))
                gem('253840',(s*.103,1.392,.101),(.014,.011,.01),8,4)
                edge('cdc8bd',.0029,(s*.021,1.163,.158),(s*.119,1.183,.132),(s*.19,1.202,.078))
                edge('4b5a5d',.0036,(s*.075,1.266,.151),(s*.131,1.269,.134),(s*.179,1.286,.1))
                c.box('334249',(s*.077,1.256,.152),(.008,.021,.006))
        if i in (2,4):scarf(i)
        if i==3:
            c.jacket('272a35',[(1.365,.119,.099,0,.89),(1.402,.107,.095,-.006,.988),
               (1.429,.088,.08,-.003,1.138)],[.077,.059,.052],'bomber')
            for s in [-1,1]:
                edge('444754',.0027,(s*.195,1.352,.074),(s*.171,1.313,.103),(s*.117,1.236,.134))
            edge('444653',.004,(.064,1.232,.147),(.14,1.227,.123))
        if i==4:
            for s in (-1,1):
                edge('e8e0da',.012,(s*.038,1.356,.126),(s*.071,1.345,.127),
                    (s*.127,1.331,.117),(s*.184,1.335,.092))
                edge('856caf',.003,(s*.038,1.335,.137),(s*.076,1.324,.136),
                    (s*.128,1.31,.124),(s*.184,1.312,.098))
    c.done()

def client(i):
    name=ids[i]
    c.guy=name
    c.skin,c.hair,c.shirt,c.pants,_,_,c.F=CAST[i]
    c.portraits[name]=True
    c.lineamenti.CAST[name]=CAST[i]
    c.start(name)
    head(i)
    body(i)
    for s in (-1,1):
        c.arm_model(s,short_sleeve=i==1,fist=i==4 and s==-1)
        c.leg_model(s)
    c.tailor()

for i in range(len(CAST)):client(i)
GLB.parent.mkdir(parents=True,exist_ok=True)
bpy.context.view_layer.update()
for obj in c.sc.objects:obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(GLB),export_format='GLB',use_selection=True,
    export_yup=True,export_vertex_color='ACTIVE',export_animations=False,
    export_cameras=False,export_lights=False,export_texcoords=True,export_extras=True)
def validate(payload,parts):
    names={'Trama_clienti',*('Ritratto_'+name for name in ids)}
    images=payload['images']
    assert len(images)==len(names) and {m['name'] for m in images}==names
    assert all('uri' not in im and parts[im['bufferView']].startswith(b'\x89PNG') for im in images)
    assert len(payload['meshes'])==len(CAST)*12
    assert all(len(mesh['primitives'])==1 for mesh in payload['meshes'])
c.mobile.quantize(GLB,GLB,validate)
# Solo nel file di lavoro. In gioco la scala del Nano è assegnata al gruppo
# del compratore. Al caricamento i perni devono restare in scala 1 per tutti.
for i,r in enumerate(c.rigs):
    r.location.x=(i-2.5)*.736
    r.rotation_euler.z=-.142
    if i==4:r.scale=(.87,)*3
bpy.ops.object.select_all(action='DESELECT')

def aim(obj,xyz,target):
    obj.location=c.bcoord(xyz)
    obj.rotation_euler=(c.V(c.bcoord(target))-obj.location).to_track_quat('-Z','Y').to_euler()

def lamp(name,xyz,col,power,scale):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.shape='DISK'
    data.color=col
    data.size=scale
    obj=bpy.data.objects.new(name,data)
    c.sc.collection.objects.link(obj)
    aim(obj,xyz,(0,.97,0))

lamp('Faro',(-2,4,4),(1,.85,.77),425,5)
lamp('Cielo',(4,3,2),(.8,.87,1),250,5)
lamp('Contorno',(1,3,-3),(1,.90,.70),550,4)
lamp('Riempimento',(-4,2.1,2.6),(.78,.89,1),114,3.8)
camera=bpy.data.objects.new('Piazza',bpy.data.cameras.new('Piazza'))
camera.data.type='ORTHO'
camera.data.ortho_scale=4.5
c.sc.collection.objects.link(camera)
aim(camera,(0,1.29,10),(0,.875,0))
c.sc.camera=camera
c.sc.world=bpy.data.worlds.new("Blu porto")
c.sc.world.color=(.148,.208,.28)
c.sc.render.engine='CYCLES'
c.sc.cycles.samples=8
c.sc.cycles.use_denoising=True
c.sc.render.resolution_x=2250
c.sc.render.resolution_y=994
c.sc.render.resolution_percentage=100
c.sc.view_settings.view_transform='AgX'
c.sc.view_settings.look='AgX - Medium High Contrast'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.type='MATERIAL'
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
linked=[lib for lib in bpy.data.libraries if Path(lib.filepath).resolve()==(HERE/'clienti.blend').resolve()]
if linked:bpy.data.batch_remove(ids=linked)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True)
