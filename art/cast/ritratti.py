"""Busti di P.I.T.I.O per contatti, lobby e indicatore del personaggio.
Uso dalla radice del progetto
    blender -b --python-exit-code 1 -P art/cast/ritratti.py
PITIO_CAST_GLB seleziona il cast di prova, PITIO_PORTRAITS_OUT la destinazione.
Tutti i modelli, le texture e i dettagli visibili provengono dal GLB in gioco.
"""
from pathlib import Path
import bpy, math, os
from mathutils import Vector

public=Path(__file__).resolve().parents[2]/'public'
glb=Path(os.environ.get('PITIO_CAST_GLB',public/'models/cast.glb'))
out=Path(os.environ.get('PITIO_PORTRAITS_OUT',public/'portraits'))
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(glb))
actors={o.name:o for o in sc.objects if not o.parent}
for o in actors.values():o.location.x=9

def aim(o,p,q):
    o.location=p
    o.rotation_euler=(Vector(q)-o.location).to_track_quat('-Z','Y').to_euler()
def softbox(name,p,rgb,watts,size):
    source=bpy.data.lights.new(name,'AREA')
    source.energy=watts
    source.color=rgb
    source.shape='DISK'
    source.size=size
    o=bpy.data.objects.new(name,source)
    sc.collection.objects.link(o)
    aim(o,p,(0,0,1.525))
softbox('Luce diffusa',(-1.28,-2.36,2.52),(1,.898,.82),206,2.11)
softbox('Schiarita',(1.83,-2.65,1.54),(.71,.85,1),122,2.65)
softbox('Profilo',(1.37,1.04,2.14),(.52,.79,1),202,1.51)
softbox('Contorno',(-1.1,.94,2.6),(1,.72,.48),178,1.04)
sc.world=bpy.data.worlds.new("Luce del porto")
sc.world.color=(.09,.092,.141)
camera=bpy.data.objects.new('Busto',bpy.data.cameras.new('Busto'))
camera.data.type='ORTHO'
camera.data.ortho_scale=.386
sc.collection.objects.link(camera)
sc.camera=camera
sc.render.engine='CYCLES'
sc.cycles.samples=48
sc.cycles.use_denoising=True
sc.render.resolution_x=300
sc.render.resolution_y=320
sc.render.resolution_percentage=100
sc.render.film_transparent=True
sc.render.image_settings.file_format='WEBP'
sc.render.image_settings.color_mode='RGBA'
sc.render.image_settings.quality=96
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
for key,direction in [('barbara',1),('giuseppe',-1),('miky',1),('kate',-1)]:
    o=actors[key]
    o.rotation_mode='XYZ'
    o.rotation_euler.z=direction*.36
    head=bpy.data.objects[key+'_testa']
    head.rotation_mode='XYZ'
    head.rotation_euler.z=-direction*.145
    o.location=(0,0,1.45-head.location.z)
    # Margine costante sopra i capelli, per includere anche occhiali e ciuffi.
    bpy.context.view_layer.update()
    top=max((head.matrix_world@v.co).z for v in head.data.vertices)
    centre=top-.5*camera.data.ortho_scale+.0158
    aim(camera,(.003*direction,-5,centre+.19),(.003*direction,0,centre))
    sc.render.filepath=str(out/(key+'.webp'))
    bpy.ops.render.render(write_still=True)
    o.location.x=9
