"""P.I.T.I.O • Attrezzeria delle storie. Blender 5.2 in background.

blender -b --factory-startup --python-exit-code 1 -t 2 -P art/storie/storie.py
Aggiungere -- --prova bagagli radio per un provino separato in output.
Aggiungere -- --tavola per un render Workbench dell'intero laboratorio.
Le misure sono in metri. Disegno nel sistema di Three.js, +Y alto e +Z fronte.
"""
from contextlib import contextmanager
from functools import lru_cache
import json
from math import cos, sin, sqrt, pi, tau
from pathlib import Path
from random import Random
from struct import iter_unpack, pack, pack_into, unpack_from
import sys
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / 'output' / 'storie-blender'
OUT.mkdir(exist_ok=True, parents=True)
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
sample = '--prova' in args
samples = set(args) - {'--prova','--tavola'}
assert not samples or sample and samples <= {'bagagli','radio','palco','bar'}, args
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.name = 'P.I.T.I.O • Storie'
scene.unit_settings.system = 'METRIC'
scene.view_settings.view_transform = 'Standard'
material = bpy.data.materials.new('Smalto e tessuto • colori al vertice')
if material.node_tree is None:
    material.use_nodes = True
material.use_backface_culling = True
shader = material.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = .79
rgb = material.node_tree.nodes.new('ShaderNodeVertexColor')
rgb.layer_name = 'Tinta'
rgb.location = (-485, 330)
material.node_tree.links.new(rgb.outputs['Color'], shader.inputs['Base Color'])

# Tonalità sRGB. Ombre dipinte e mezzi toni restano leggibili nelle cabine.
ink, black, rubber = '132033', '0e131f', '282939'
slate, steel, zinc, bright = '465a67', '78919a', 'bdd0d1', 'e2eee9'
ivory, paper, butter = 'f7e4ba', 'fff3d4', 'fff0a5'
bronze, brass, gold, lemon = '8d502b', 'c88739', 'f6b548', 'ffda52'
walnut, saddle, leather, cork = '4d271e', '783b24', 'a4582e', 'da9654'
sea, teal, mist, navy = '15616a', '29938c', '88cabe', '1e3e5b'
red, scarlet, orange = 'b22a29', 'ed4532', 'ff752f'
mint = '83ffc2'
S = (-1, 1)
ZERO = (0, 0, 0)
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
points, paints, polygons, soft, objects = [], [], [], [], []
transform = Matrix.Identity(4)


@lru_cache(None)
def rgb8(c):
    return tuple(int(c[i:i+2], 16)/255 for i in (0, 2, 4))


def srgb(c):
    return rgb8(c) if isinstance(c, str) else c


def tint(c, gain):
    return tuple(min(1., max(0., v*gain)) for v in srgb(c))


def mix(a, b, t):
    return tuple(x*(1-t)+y*t for x, y in zip(srgb(a), srgb(b)))


@contextmanager
def frame(x=0, y=0, z=0, rx=0, ry=0, rz=0):
    """Sistema locale con rotazioni in radianti."""
    global transform
    old = transform
    transform = old @ Matrix.Translation((x, y, z))
    for angle, axis in ((ry, 'Y'), (rx, 'X'), (rz, 'Z')):
        if angle:
            transform = transform @ Matrix.Rotation(angle, 4, axis)
    try:
        yield
    finally:
        transform = old


def put(p, c):
    x, y, z = transform @ Vector(p)
    points.append((x, -z, y))
    paints.append(srgb(c))
    return len(points)-1


def face(ids, smooth=False):
    polygons.append(tuple(ids))
    soft.append(smooth)


def row(vertices, colors):
    if isinstance(colors, list):
        assert len(colors) == len(vertices)
        return [put(p, c) for p, c in zip(vertices, colors)]
    return [put(p, colors) for p in vertices]


def loft(sections, hues, ends='both', smooth=False, closed=True, reverse=False):
    """Anelli antiorari visti dalla testa, oppure sezioni di un nastro aperto."""
    assert len(sections) == len(hues)
    last = None
    for i, (vertices, colors) in enumerate(zip(sections, hues)):
        ring = row(vertices, colors)
        if i == 0 and ends in ('both', 'base'):
            face(ring[::-1] if not reverse else ring)
        if last is not None:
            assert len(ring) == len(last)
            for k in range(len(ring) if closed else len(ring)-1):
                j = (k+1) % len(ring)
                side = (last[k], last[j], ring[j], ring[k])
                face(side[::-1] if reverse else side, smooth)
        last = ring
    if ends in ('both', 'tip'):
        face(last if not reverse else last[::-1])


def contour(w, h, r=0, k=1):
    """Rettangolo raccordato nel piano XY."""
    a, b = w/2, h/2
    r = min(a*.98, b*.98, r)
    if r <= 0:
        return [(-a,-b), (a,-b), (a,b), (-a,b)]
    return [(sx*(a-r)+r*cos((q+j/k)*pi/2), sy*(b-r)+r*sin((q+j/k)*pi/2))
            for q,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))) for j in range(k+1)]


def plate(points2, z, c):
    """Motivo ritagliato sul piano di fronte."""
    area = sum(x*y1-y*x1 for (x,y),(x1,y1) in zip(points2,points2[1:]+points2[:1]))
    ids = row([(x,y,z) for x,y in points2], c)
    face(ids if area > 0 else ids[::-1])


def panel(x, y, z, w, h, c, r=0, k=1):
    plate([(x+a,y+b) for a,b in contour(w,h,r,k)],z,c)


def line(a, b, z, w, c):
    x,y = a
    u,v = b
    m = w*.5 / sqrt((u-x)**2+(v-y)**2)
    dx,dy = (v-y)*m, (x-u)*m
    plate([(x+dx,y+dy),(u+dx,v+dy),(u-dx,v-dy),(x-dx,y-dy)], z, c)


def stripe(x, y, z, w, h, edge, c, r=0, k=1):
    outer = contour(w,h,r,k)
    inner = contour(w-2*edge,h-2*edge,max(.0002, r-edge) if r else 0,k)
    loft([[(x+u,y+v,z) for u,v in ring] for ring in (outer,inner)], [c,c], ends=None)


def disk(x, y, z, r, c, n=10, inner=0, phase=0):
    cir = [(cos(phase+i*tau/n),sin(phase+i*tau/n)) for i in range(n)]
    if not inner:
        plate([(x+r*u,y+r*v) for u,v in cir],z,c)
        return
    loft([[(x+t*u,y+t*v,z) for u,v in cir] for t in (r,inner)], [c,c],ends=None)


def shell(x,y,z,w,h,d,c,r=0,b=0,k=1,ends='both'):
    """Carcassa con gli spigoli smussati e pittura più chiara sul bordo."""
    b = min(w*.22,h*.22,d*.46,b)
    cuts = [(-d/2,0,.84),(d/2,0,1.)] if not b else [
        (-d/2,b,.78),(-d/2+b,0,.86),(d/2-b,0,1.08),(d/2,b,1.)]
    sections, hues = [], []
    for offset, inset, gain in cuts:
        curve = contour(w-2*inset,h-2*inset,max(.0003,r-inset) if r else 0,k)
        sections.append([(x+a,y+t,z+offset) for a,t in curve])
        hues.append([tint(c,gain*(.952+.144*t/h)) for a,t in curve])
    loft(sections,hues,ends=ends)


def slab(x,y,z,w,h,d,c,r=0,b=0,k=1,ends='both'):
    with frame(x,y,z,rx=-pi/2):
        shell(0,0,0,w,d,h,c,r,b,k,ends)


def box(x,y,z,w,h,d,c):
    shell(x,y,z,w,h,d,c)


def axis_vectors(v):
    u = X if abs(v.x)<.94 else Z
    a = (u-v*u.dot(v)).normalized()
    return a, v.cross(a)


def lathe(base, axis, profile, n=10, ends='both', smooth=True, phase=0, lustre=0):
    """Tornitura con una tavolozza indipendente per ciascun anello."""
    v = Vector(axis).normalized()
    a, b = axis_vectors(v)
    sample_angles = [phase+i*tau/n for i in range(n)]
    dirs = [a*cos(t)+b*sin(t) for t in sample_angles]
    sections,hues = [],[]
    for length,r,c in profile:
        center = Vector(base)+v*length
        sections.append([center+q*r for q in dirs])
        if lustre:
            hues.append([tint(c,1+lustre*(.5*cos(3*u-.8)+.5*sin(7*u))) for u in sample_angles])
        else:
            hues.append(c)
    loft(sections,hues,ends=ends,smooth=smooth)


def pipe(a,b,r,c,rt=None,n=7,ends='both',smooth=True):
    axis=Vector(b)-Vector(a)
    lathe(a,axis,[(0,r,tint(c,.87)),(axis.length,rt if rt is not None else r,c)],n,ends,smooth)


def cyl(x,y,z,r,h,c,rt=None,n=10,ends='both',smooth=True):
    pipe((x,y,z),(x,y+h,z),r,c,rt,n,ends,smooth)


def rod(x,y,z,r,d,c,rt=None,n=10,ends='both',smooth=True):
    pipe((x,y,z),(x,y,z+d),r,c,rt,n,ends,smooth)


def cable(path, r, c, n=5, ends='both'):
    """Trasporta la sezione lungo la curva senza torcerla nei gomiti."""
    p = [Vector(q) for q in path]
    segments = [(b-a).normalized() for a,b in zip(p,p[1:])]
    sections = []
    previous=segments[0]
    a,_=axis_vectors(previous)
    for i, point in enumerate(p):
        direction=(segments[max(i-1,0)]+segments[min(i,len(segments)-1)]).normalized()
        a = previous.rotation_difference(direction) @ a
        b = direction.cross(a)
        previous=direction
        sections.append([point+(a*cos(j*tau/n)+b*sin(j*tau/n))*r for j in range(n)])
    loft(sections,[c]*len(p),ends=ends,smooth=True)


def foot(x,y,z,r,axis=X):
    """Ruota gommata con anello esterno e mozzo."""
    with frame(x,y,z,ry=pi/2 if axis==X else 0):
        lathe(ZERO,Z,[(-.42*r,.69*r,slate),(-.36*r,r,black),
                      (.36*r,r,black),(.42*r,.69*r,slate)],8)
        for side in S:
            with frame(ry=pi if side<0 else 0):
                disk(0,0,.445*r,r*.295,zinc,6)


def chip(x,y,z,length,c=ivory,angle=0):
    with frame(x,y,z,rz=angle):
        plate([(-length*.48,0),(-length*.21,length*.11),(-length*.08,length*.05),
               (length*.5,length*.08),(-length*.19,-length*.055)],0,c)


# Tratti disegnati su una griglia 3 × 3, senza font o immagini esterne.
GLYPHS = {
    '0':'02860', '1':'17', '2':'025368', '6':'206853',
    'A':'6028 35', 'C':'2068', 'E':'2068 34',
    'F':'206 35', 'H':'06 28 35', 'I':'02 17 68', 'L':'068',
    'M':'60428', 'N':'6082', 'O':'02860', 'P':'60253', 'R':'60253 48',
    'T':'02 17', 'V':'072', 'X':'08 26', 'Z':'0268',
}
CURVES = {
    'B': [[(-1,-1),(-1,1),(.48,1),(.93,.76),(.93,.28),(.45,0),(-1,0)],
          [(.45,0),(1,-.22),(1,-.73),(.46,-1),(-1,-1)]],
    'D': [[(-1,-1),(-1,1),(.33,1),(1,.58),(1,-.58),(.33,-1),(-1,-1)]],
    'J': [[(.19,1),(1,1),(1,-.65),(.55,-1),(-.54,-1),(-1,-.72),(-1,-.39)]],
}


def lettering(text,x,y,z,height,c,weight=.15,aspect=.62):
    width=aspect*height
    advance=width+height*.31
    thickness=height*weight
    for i,char in enumerate(text):
        if char==' ':
            continue
        cx=x+(i-(len(text)-1)*.5)*advance
        paths = CURVES.get(char)
        if not paths:
            paths=[[(int(j)%3-1,1-int(j)//3) for j in t] for t in GLYPHS[char].split()]
        for trace in paths:
            coords=[(cx+u*width/2,y+v*height/2) for u,v in trace]
            for a,b in zip(coords,coords[1:]):
                dx,dy=b[0]-a[0],b[1]-a[1]
                extra=thickness*.46/sqrt(dx*dx+dy*dy)
                line((a[0]-dx*extra,a[1]-dy*extra),(b[0]+dx*extra,b[1]+dy*extra),z,thickness,c)


def shade(mesh, height):
    """Occlusione locale precalcolata. Nessun costo per pixel sul telefono."""
    tree=BVHTree.FromPolygons([v.co[:] for v in mesh.vertices],polygons,all_triangles=False)
    layer=mesh.color_attributes.new(name='Tinta',domain='POINT',type='BYTE_COLOR')
    dirs=[]
    for i in range(12):
        a,b=i*2.39996323,sqrt((i+.5)/12)
        dirs.append((b*cos(a),b*sin(a),sqrt(1-b*b)))
    radius=.087
    for v,c,slot in zip(mesh.vertices,paints,layer.data):
        normal=v.normal.normalized()
        a,b=axis_vectors(normal)
        origin=v.co+normal*.0015
        blocked=0
        for dx,dy,dz in dirs:
            hit=tree.ray_cast(origin,a*dx+b*dy+normal*dz,radius)[3]
            if hit is not None:
                blocked+=1-hit/radius
        factor=(1-.19*blocked/len(dirs))*(.957+.05*v.co.z/height)
        slot.color_srgb=(*tint(c,factor),1.)


def finish(name, height, pos):
    """Centra l'ingombro effettivo, conservando il perno esatto sul ponte."""
    ranges=[(min(q),max(q)) for q in zip(*points)]
    low,high=ranges[2]
    offx,offy=[(lo+hi)/2 for lo,hi in ranges[:2]]
    scale=height/(high-low)
    assert .935 < scale < 1.075, (name,high-low,height)
    pts=[((x-offx)*scale,(y-offy)*scale,(z-low)*scale) for x,y,z in points]
    size=[(b-a)*scale for a,b in ranges[:2]]
    assert size[0] <= 1.24 and size[1] <= .8, (name,size)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(pts,[],polygons)
    mesh.materials.append(material)
    mesh.update()
    assert not mesh.validate(verbose=True), name
    for poly,flag in zip(mesh.polygons,soft):
        poly.use_smooth=flag
    shade(mesh,height)
    obj=bpy.data.objects.new(name,mesh)
    collection.objects.link(obj)
    obj.location=(offset_x+pos,aisle,0)
    objects.append(obj)
    tris=sum(len(f)-2 for f in polygons)
    print(f'{name:>14}  {size[0]:.3f} × {height:.3f} × {size[1]:.3f} m   {tris:>5} triangoli',flush=True)
    for data in (points,paints,polygons,soft):
        data.clear()


def pack_attributes(source,target):
    """Normali snorm8 e tinte lineari RGBA8, senza decoder o texture."""
    raw=source.read_bytes()
    signature,version,size,offset,name=unpack_from('<4sIII4s',raw)
    assert (signature,version,size,name)==(b'glTF',2,len(raw),b'JSON')
    payload=json.loads(raw[20:20+offset])
    binary=raw[offset+28:]
    destination=bytearray()
    accs=payload['accessors']
    normals,colors={},{}
    for mesh in payload['meshes']:
        primitive,=mesh['primitives']
        acc=accs[primitive['attributes']['NORMAL']]
        normals[acc['bufferView']]=acc
        acc=accs[primitive['attributes']['COLOR_0']]
        colors[acc['bufferView']]=acc
    for i,view in enumerate(payload['bufferViews']):
        start=view.get('byteOffset',0)
        block=binary[start:start+view['byteLength']]
        if i in normals:
            acc=normals[i]
            assert acc['componentType']==5126 and len(block)==acc['count']*12 and not acc.get('byteOffset')
            packed=bytearray(acc['count']*4)
            for j,xyz in enumerate(iter_unpack('<fff',block)):
                pack_into('<bbbx',packed,j*4,*(min(127,max(-127,round(v*127))) for v in xyz))
            block=packed
            acc.update(componentType=5120,normalized=True)
            view['byteStride']=4
        if i in colors:
            acc=colors[i]
            assert acc['componentType']==5126 and acc['type']=='VEC3' and len(block)==acc['count']*12
            packed=bytearray(acc['count']*4)
            for j,color in enumerate(iter_unpack('<fff',block)):
                pack_into('<4B',packed,j*4,*(round(v*255) for v in color),255)
            block=packed
            acc.update(componentType=5121,type='VEC4',normalized=True)
        view.update(byteLength=len(block),byteOffset=len(destination))
        destination.extend(block)
        destination.extend(b'\x00'*(-len(destination)%4))
    payload['buffers'][0]['byteLength']=len(destination)
    for key in ('extensionsUsed','extensionsRequired'):
        payload.setdefault(key,[]).append('KHR_mesh_quantization')
    table=json.dumps(payload,separators=(',',':'),ensure_ascii=False).encode()
    table+=b' '*(-len(table)%4)
    header=pack('<4sIII4s',b'glTF',2,len(table)+len(destination)+28,len(table),b'JSON')
    tmp=OUT/'compresso.glb'
    tmp.write_bytes(header+table+pack('<I4s',len(destination),b'BIN\x00')+destination)
    target.parent.mkdir(exist_ok=True,parents=True)
    tmp.replace(target)
    print('GLB',target.name, target.stat().st_size, 'byte')


def laboratory():
    """Solo per il provino, dopo il salvataggio dei due file definitivi."""
    for obj,pos in zip(objects,positions):
        obj.location=pos
    scene.render.engine='BLENDER_WORKBENCH'
    scene.render.resolution_x=1710
    scene.render.resolution_y=972
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    shading=scene.display.shading
    shading.light='STUDIO'
    shading.studio_light='paint.sl'
    shading.color_type='VERTEX'
    shading.show_cavity=True
    shading.cavity_type='WORLD'
    shading.show_shadows=True
    shading.shadow_intensity=.41
    scene.display.shadow_shift=.113
    scene.display.light_direction=(-.37,-.43,.78)
    scene.display.matcap_ssao_distance=.126
    scene.view_settings.exposure=.42
    scene.display.render_aa='8'
    camera=bpy.data.objects.new('Vista provvisoria',bpy.data.cameras.new('Vista provvisoria'))
    scene.collection.objects.link(camera)
    scene.camera=camera
    camera.rotation_euler=rotation.to_euler()
    camera.location=target+rotation @ Vector((0,0,9))
    camera.data.type='ORTHO'
    camera.data.ortho_scale=8.97
    bpy.ops.mesh.primitive_plane_add(size=70,location=(0,0,-.0002))
    floor=bpy.context.object.data
    layer=floor.color_attributes.new(name='Tinta',domain='POINT',type='BYTE_COLOR')
    for point in layer.data:
        point.color_srgb=(.205,.291,.350,1)
    folder=ROOT/'output/playwright/storie-blender'
    folder.mkdir(parents=True,exist_ok=True)
    scene.render.filepath=str(folder/'laboratorio.png')
    bpy.ops.render.render(write_still=True)


library = HERE/'officina.py'
exec(compile(library.read_text(),str(library),'exec'))
for module,label,offset_x,aisle in [
    ('bagagli','01 • Bagagli e guardaroba',-1.99,1.632),
    ('radio','02 • Strumenti di bordo',1.99,1.632),
    ('palco','03 • Palco del pianobar',-1.99,-1.632),
    ('bar','04 • Servizio del bar',1.99,-1.632),
]:
    if samples and module not in samples:
        continue
    collection=bpy.data.collections.new(label)
    scene.collection.children.link(collection)
    path=HERE/(module+'.py')
    exec(compile(path.read_text(),str(path),'exec'))
    assert not points and not polygons and not paints

positions=[obj.location.copy() for obj in objects]
target=Vector((0,0,.465))
rotation=Vector((.21,-.792,.583)).to_track_quat('Z','Y')
if not sample:
    assert len(objects)==13
    # Colori visibili subito anche nella vista solida, tavole divise per storia.
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.color_type='VERTEX'
            space.shading.light='STUDIO'
            space.shading.studio_light='paint.sl'
            space.shading.show_cavity=True
            space.overlay.show_overlays=False
            view=space.region_3d
            view.view_distance=8.97
            view.view_location=target
            view.view_rotation=rotation
            view.view_perspective='ORTHO'
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'storie.blend'),compress=True)
for obj in objects:
    obj.location=ZERO
bpy.context.view_layer.update()
source=OUT/'originale.glb'
bpy.ops.export_scene.gltf(filepath=str(source),export_format='GLB',export_yup=True,export_animations=False)
pack_attributes(source,(OUT if sample else ROOT/'public'/'models')/'storie.glb')
if '--tavola' in args:
    laboratory()
