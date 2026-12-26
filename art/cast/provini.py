"""Reimporta il GLB esatto e prepara i provini dei personaggi in Blender.
Esempio da radice progetto
 blender -b --python art/cast/provini.py -- /tmp/pitio-prove front back walk
Facoltativo PITIO_CAST_GLB per provare una build non ancora pubblicata.
"""
import bpy, os, sys, math
from mathutils import Vector
from pathlib import Path
src=Path(os.environ.get("PITIO_CAST_GLB",Path(__file__).resolve().parents[2]/'public/models/cast.glb'))
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
folder=Path(args[0]) if args else Path('/tmp/pitio-prove')
folder.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(src))
cast={o.name:o for o in sc.objects if not o.parent}
def orient(ob,p,q):
    ob.location=p
    ob.rotation_euler=(Vector(q)-ob.location).to_track_quat('-Z','Y').to_euler()
def lamp(name,p,color,power,size):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.shape='DISK'
    data.color=color
    data.size=size
    obj=bpy.data.objects.new(name,data)
    sc.collection.objects.link(obj)
    orient(obj,p,(0,0,.98))
lamp('Faro',(-2,-4,4),(1,.84,.75),410,5)
lamp('Cielo',(4,-2,3),(.72,.83,1),250,5)
lamp('Contorno',(1,3,3),(1,.92,.78),525,4)
camera=bpy.data.objects.new('Formazione',bpy.data.cameras.new('Formazione'))
camera.data.type='ORTHO'
sc.collection.objects.link(camera)
sc.camera=camera
sc.world=bpy.data.worlds.new("Blu porto")
sc.world.color=(.088,.123,.16)
sc.render.engine='CYCLES'
sc.cycles.samples=6
sc.cycles.use_denoising=True
sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.render.image_settings.file_format='PNG'
hero=['barbara','giuseppe','miky','kate']
order=[*hero,'carabiniere','security','civile','cane']
others=[k for k in sorted(cast) if k.startswith('civile')]
def pose_lineup(keys,spacing,angle,z,w,h,top,filename,camheight=0.56,mode=None):
    for ob in cast.values():
        ob.location.x=52
        for child in ob.children_recursive:
            child.rotation_mode='XYZ'
            child.rotation_euler=(0,0,0)
    for i,key in enumerate(keys):
        o=cast[key]
        o.rotation_mode='XYZ'
        a=angle if type(angle) in (float,int) else angle[i]
        o.rotation_euler.z=a
        o.location=((i-(len(keys)-1)/2)*spacing,0,0)
        if mode=='head':
            o.location.z=1.451-bpy.data.objects[key+'_testa'].location.z
        if mode in ('walk','run','power','sit'):
            values={'braccioL':-.4,'braccioR':.48,'gambaL':.54,'gambaR':-.58,
                'avambraccioL':-.87,'avambraccioR':-.78,'tibiaL':.51,'tibiaR':.19}
            if key=='kate':values.update(braccioL=-.08,avambraccioL=0)
            if key=='giuseppe':values.update(braccioR=-.08,avambraccioR=0)
            if mode=='sit':
                values.update(braccioL=-.363,braccioR=-.395,avambraccioL=-.62,
                             avambraccioR=-.66,gambaL=-1.51,gambaR=-1.51,
                             tibiaL=1.51,tibiaR=1.51)
                o.location.z=-.411
            if mode=='power':
                if key=='kate':values.update(braccioR=-1.42)
                elif key=='miky':values.update(braccioL=-1.37,braccioR=-1.1)
                elif key=='barbara':values.update(braccioR=-1.71,avambraccioR=-.17)
                elif key=='giuseppe':values.update(braccioR=-1.5,ulefone=1.42)
            for part,v in values.items():
                ob=bpy.data.objects.get(key+'_'+part)
                if ob:ob.rotation_euler.x=v
            if mode=='sit':
                bpy.context.view_layer.update()
                for part in ('gambaL','gambaR','busto','piedeL','piedeR'):
                    ob=bpy.data.objects.get(key+'_'+part)
                    print('Appoggio',part,min((ob.matrix_world@v.co).z for v in ob.data.vertices))
        for child in o.children_recursive:
            for m in getattr(child.data,'materials',[]):
                m.use_backface_culling=True
    orient(camera,(0,-10,camheight+z),(0,0,z))
    camera.data.ortho_scale=top
    sc.render.resolution_x=w
    sc.render.resolution_y=h
    sc.render.filepath=str(folder/(filename+'.png'))
    bpy.ops.render.render(write_still=True)
views={
    'front':(hero,.751,.12,.91,1600,1040,3.04),
    'back':(hero,.751,math.pi+.12,.91,1600,1040,3.04),
    'shoulder':(hero,.677,math.pi+.34,1.3,2100,870,2.77,1.42),
    'profile':(hero,.795,[1.39,-1.47,1.44,-1.37],.91,1600,992,3.16),
    'walk':(hero,.995,[-1.31,-.68,1.23,1.31],.91,1824,888,4.04,.46,'walk'),
    'run':(hero,.83,[2.73,2.79,3.43,3.53],.91,1710,980,3.4,.46,'run'),
    'power':(hero,.91,[-.17,.73,-.51,-.82],.91,1824,976,3.68,.46,'power'),
    'close':(hero,.374,.0,1.545,1700,584,1.5,.04,'head'),
    'three':(hero,.391,.68,1.545,1740,572,1.564,.04,'head'),
    'quarters':(hero,.712,.64,1.283,1950,786,2.877,.5),
    'npc':(['carabiniere','security','civile'],.774,.13,.91,1300,1060,2.35),
    'npc-back':(['carabiniere','security','civile'],.774,math.pi+.11,.91,1300,1060,2.35),
    'npc-face':(['carabiniere','security','civile'],.365,.04,1.556,1520,680,1.1,.07,'head'),
    'crowd':(others,.727,.115,.91,2130,910,len(others)*.738),
    'crowd-back':(others,.727,math.pi+.115,.91,2130,910,len(others)*.738),
    'crowd-face':(others,.356,.16,1.556,2220,467,len(others)*.367,.06,'head'),
    'dog':(['cane'],1,1.3,.534,1300,860,1.7,.76),
    'dog-front':(['cane'],1,.52,.535,1300,982,1.54,1.8),
    'dog-back':(['cane'],1,2.36,.522,1250,912,1.7,1.6),
    'cameo':(['schiferio'],1,.353,.916,676,1138,1.922),
    'cameo-back':(['schiferio'],1,2.76,.916,676,1138,1.922),
    'cameo-face':(['schiferio'],1,.486,1.543,756,864,.428,.14,'head'),
    'cameo-front':(['schiferio'],1,.01,1.543,756,864,.428,.14,'head'),
    'cameo-sit':(['schiferio'],1,.883,.701,778,1076,1.555,.6,'sit'),
    'cameo-run':(['schiferio'],1,1.011,.922,942,1112,1.932,.6,'walk'),
    'all':(order,.775,[.2,.2,-.12,-.16,.19,-.19,.25,-.94],.91,2560,808,6.53)
}
for name in args[1:] or ['front','back','all']:
    view=views[name]
    pose_lineup(*view[:7],name,*view[7:])
