"""Ricostruisce la scena Blender modificabile in metri e con le texture incluse.
Eseguire dopo esporta.mjs. L'argomento dopo -- è il percorso degli intermedi.
"""
from pathlib import Path
import math
import sys
import json
import bpy
from mathutils import Vector, Matrix

directory=Path(sys.argv[sys.argv.index('--')+1]).resolve()
model=directory/'Brignone.glb'
metadata=json.loads((directory/'scena.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.import_scene.gltf(filepath=str(model),import_pack_images=True,import_shading='NORMALS')
scene=bpy.context.scene
scene.name='P.I.T.I.O • Piazza Brignone'
scene.unit_settings.system='METRIC'
scene.unit_settings.length_unit='METERS'
scene.unit_settings.scale_length=1
scene.frame_start=1
scene.frame_end=300
scene.render.fps=30
scene.render.resolution_x=1440
scene.render.resolution_y=810
scene.render.resolution_percentage=100
scene.render.filepath='//render/Brignone-'
scene.render.image_settings.file_format='PNG'
scene.render.engine='CYCLES'
scene.cycles.samples=16
scene.cycles.preview_samples=6
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.view_settings.view_transform='Standard'
scene.view_settings.exposure=-.08

def collection(name):
    col=bpy.data.collections.get(name)
    if not col:
        col=bpy.data.collections.new(name)
        scene.collection.children.link(col)
    return col

# Le superfici di un singolo fabbricato possono usare intonaco e legno diversi.
# Condividono un'origine e il genitore. Il basamento è alla quota del suolo.
by_ref={}
for row in metadata['index']:
    obj=bpy.data.objects[row['object']]
    col=collection(row['layer'])
    if obj.name not in col.objects:col.objects.link(obj)
    for old in list(obj.users_collection):
        if old!=col:old.objects.unlink(obj)
    by_ref.setdefault(row['ref'],[]).append(obj)

for ref,parts in by_ref.items():
    first=parts[0]
    col=first.users_collection[0]
    coords=[o.matrix_world@Vector(v) for o in parts for v in o.bound_box]
    point=Vector(((min(p.x for p in coords)+max(p.x for p in coords))*.5,
                  (min(p.y for p in coords)+max(p.y for p in coords))*.5,
                  min(p.z for p in coords)))
    title=first.name[5:]
    group=None
    if len(parts)>1:
        group=bpy.data.objects.new(title,None)
        group.empty_display_size=.19
        group.empty_display_type='PLAIN_AXES'
        group.location=point
        col.objects.link(group)
    for i,o in enumerate(parts):
        if o.data.users>1:o.data=o.data.copy()
        o.data.transform(Matrix.Translation(-point)@o.matrix_world)
        o.matrix_world=Matrix.Identity(4)
        o.parent=group
        if not group:o.location=point
        o.name=title+(' • '+str(i+1) if group else '')
        o.data.name=o.name
        o['Settore']=col.name
        if title=='Fontana Cascella':
            o['Riferimento']='Centro vasca 0,635 m / 15,598 m'
        o.data.update()
for col in list(bpy.data.collections):
    if not col.objects and not col.children:bpy.data.collections.remove(col)
for o in list(bpy.data.objects):
    if o.type=='EMPTY' and not o.children:bpy.data.objects.remove(o,do_unlink=True)

# Luce radente del mattino e cielo graduato. Le superfici conservano i colori
# ai vertici e le mappe diffuse generate dal motore, senza risorse esterne.
studio=collection('10 Sole e inquadrature')
sun=bpy.data.lights.new('Sole di Lampedusa',type='SUN')
sun.energy=3.12
sun.angle=.029
sun.color=(1,.919,.82)
obj=bpy.data.objects.new('Mattino',sun)
studio.objects.link(obj)
obj.location=(10,-8,14)
obj.rotation_euler=Vector((-10,8,-14)).to_track_quat('-Z','Y').to_euler()
world=bpy.data.worlds.new('Cielo delle Pelagie')
scene.world=world
world.use_nodes=True
tree=world.node_tree
nodes=tree.nodes
bg=nodes.get('Background')
coords=nodes.new('ShaderNodeTexCoord')
coords.location=(-1000,0)
axis=nodes.new('ShaderNodeSeparateXYZ')
axis.location=(-825,0)
tree.links.new(coords.outputs['Generated'],axis.inputs[0])
distance=nodes.new('ShaderNodeMath')
distance.operation='MULTIPLY'
distance.inputs[1].default_value=-1.85
distance.location=(-656,0)
tree.links.new(axis.outputs[2],distance.inputs[0])
ramp=nodes.new('ShaderNodeValToRGB')
ramp.location=(-495,0)
ramp.color_ramp.elements[0].color=(.68,.846,1,1)
ramp.color_ramp.elements[1].color=(.076,.277,.711,1)
tree.links.new(distance.outputs[0],ramp.inputs[0])
ray=nodes.new('ShaderNodeLightPath')
ray.location=(-501,415)
mix=nodes.new('ShaderNodeMixRGB')
mix.location=(-118,325)
mix.inputs[1].default_value=(.51,.61,.754,1)
tree.links.new(ray.outputs['Is Camera Ray'],mix.inputs[0])
tree.links.new(ramp.outputs[0],mix.inputs[2])
tree.links.new(mix.outputs[0],bg.inputs[0])
bg.location=(149,242)
nodes.get('World Output').location=(385,242)
bg.inputs[1].default_value=1.03

# Sensore verticale per conservare le pose calibrate anche nel formato 16:9.
for i,(ref,view) in enumerate(metadata['views'].items()):
    x,y,z,yaw,pitch,vfov=view['pose']
    cam=bpy.data.cameras.new(view['name'])
    cam.sensor_fit='VERTICAL'
    cam.sensor_height=24
    cam.lens=12/math.tan(math.radians(vfov*.5))
    cam.clip_start=.062
    cam.clip_end=350
    cam.display_size=.32
    cam.passepartout_alpha=1
    o=bpy.data.objects.new(str(i+1).zfill(2)+' '+cam.name,cam)
    o['Formato originale']=' × '.join(map(str,view['size']))
    studio.objects.link(o)
    o.location=(x,-z,y)
    f=Vector((math.sin(yaw)*math.cos(pitch),math.cos(yaw)*math.cos(pitch),math.sin(pitch)))
    o.rotation_euler=f.to_track_quat('-Z','Y').to_euler()
    stamp=scene.timeline_markers.new(view['name'],frame=1+i*60)
    stamp.camera=o
    if not i:scene.camera=o
scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=scene.camera
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type!='VIEW_3D':continue
        sp=area.spaces.active
        sp.clip_end=400
        sp.clip_start=.05
        sp.overlay.show_extras=False
        sp.overlay.show_floor=False
        sp.overlay.show_axis_x=False
        sp.overlay.show_axis_y=False
        sp.shading.type='MATERIAL'
        sp.shading.use_scene_lights=True
        sp.shading.use_scene_world=True
        sp.region_3d.view_perspective='CAMERA'
        sp.region_3d.view_camera_zoom=8
        sp.region_3d.view_distance=21
        sp.region_3d.view_location=(0,12,1.3)

about=bpy.data.texts.new('LEGGIMI • Piazza Brignone')
about.write("""P.I.T.I.O • Lampedusa
Una unità equivale a un metro. Origine al centro del perimetro pedonale.
L'asse X guarda a nord-est. L'asse Y guarda verso la banchina del bus.
Le cinque camere si selezionano anche sulla linea del tempo ai fotogrammi
1, 61, 121, 181 e 241. L'inquadratura iniziale è a lato della fontana.
I gruppi per edificio si possono spostare selezionando il relativo genitore.
Insegne, finiture e disegni di facciata sono su strati dedicati nel settore.
Per le animazioni dei mezzi, il filtro CRT e i personaggi apri il gioco.

Modelli originali. Fonti e stime nel dossier art/piazza/riferimenti.md.
Carta tecnica e ortofoto della Regione Siciliana, SITR.
Dati cartografici © OpenStreetMap contributors, ODbL 1.0.
https://www.openstreetmap.org/copyright
""")
for img in bpy.data.images:
    if img.source!='FILE':continue
    if not img.packed_file:img.pack()
    assert img.packed_file,img.name
    img.filepath_raw='//texture/'+img.name.replace('/','_').replace('\\','_')+'.png'
assert not bpy.data.libraries
assert len([o for o in scene.objects if o.type=='CAMERA'])==5
assert len([o for o in scene.objects if o.type=='MESH'])==len(metadata['index'])
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(directory/'Piazza-Brignone.blend'),compress=True)
print('Pronto',len(scene.objects),'oggetti',len(bpy.data.images),'immagini',metadata['triangles'],'triangoli')
