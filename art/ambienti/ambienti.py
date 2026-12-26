"""Arredi originali di P.I.T.I.O. Dalla radice del progetto:
blender -b --factory-startup --python-exit-code 1 -t 3 -P art/ambienti/ambienti.py

Le coordinate di disegno sono quelle del gioco. Y verso l'alto, +Z verso
l'osservatore. I modelli sono distribuiti su una griglia nel file .blend
e centrati sul rispettivo perno alla base nell'esportazione glTF.
"""
from pathlib import Path
from math import sin, cos, pi, tau
import bpy
from mathutils import Vector

src = Path(__file__).resolve().parent
dst = src.parents[1] / 'public' / 'models' / 'ambienti.glb'

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
mat = bpy.data.materials.new('Smalto • arredi')
mat.use_nodes = True
rgb = mat.node_tree.nodes.new('ShaderNodeVertexColor')
rgb.layer_name = 'Tinta'
bsdf = mat.node_tree.nodes.get('Principled BSDF')
mat.node_tree.links.new(rgb.outputs[0], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = .85
verts, faces, colors, props = [], [], [], []
sides = (-1, 1)
ink = '111a24'
rubber = '26292d'
navy = '1c3548'
sea = '28686c'
fog = 'adbdbb'
silver = 'b7c8c8'
ivory = 'ecdfbb'
paper = 'f7edcf'
linen = 'e3dac6'
blue = '345070'
glass = '294356'
red = 'b53f31'
rust = '803933'
brass = 'bb8244'
gold = 'edb454'
timber = '7d412b'
teak = 'ae6f3a'
walnut = '4d271f'
pine = 'd59758'
steel = '6b8189'


def rgb_of(c):
    if isinstance(c, str):
        return [int(c[i:i+2],16)/255 for i in [0,2,4]]
    return c


def tone(c, value):
    return [max(0.,min(1.,a*value)) for a in rgb_of(c)]


def xyz(v):
    x,y,z = v
    return (x,-z,y)


def poly(positions,c,reverse=False):
    first=len(verts)
    if reverse:
        positions=positions[::-1]
    verts.extend(xyz(p) for p in positions)
    faces.append(tuple(range(first,first+len(positions))))
    if isinstance(c, str) or isinstance(c[0],(float,int)):
        colors.extend([rgb_of(c)]*len(positions))
    else:
        colors.extend(c[::-1] if reverse else c)


def rings(points,shades,cap=True,bottom=True):
    """Sections must start at the foot and be clockwise looking down."""
    n=len(points[0])
    start=len(verts)
    for k,row in enumerate(points):
        assert len(row)==n
        verts.extend(xyz(p) for p in row)
        colors.extend([rgb_of(shades[k])]*n)
        if k:
            a=start+(k-1)*n
            for j in range(n):
                b=(j+1)%n
                faces.append((a+j,a+j+n,a+b+n,a+b))
    if bottom:faces.append(tuple(range(start,start+n)))
    end=start+(len(points)-1)*n
    if cap:faces.append(tuple(range(end,end+n))[::-1])


def rectangle(x,y,z,w,d,r=0):
    a=w/2;b=d/2
    r=min(a*.92,b*.92,r)
    if r:
        coords=[(-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]
    else:
        coords=[(-a,-b),(a,-b),(a,b),(-a,b)]
    return [(x+xo,y,z+zo) for xo,zo in coords]


def box(x,y,z,w,h,d,c,r=0,base=.79,top=1.,bottom=True):
    rings([rectangle(x,y-h/2,z,w,d,r),rectangle(x,y+h/2,z,w,d,r)],
          [tone(c,base),tone(c,top)],bottom=bottom)


def loft(rows):
    # Rows are x, y, z, width, depth, corner radius, color.
    rings([rectangle(*r[:6]) for r in rows],[r[-1] for r in rows])


def pipe(a,b,r,c,rt=None,n=7,capped=True):
    a=Vector(a);b=Vector(b);v=(b-a).normalized()
    right=v.orthogonal().normalized()
    fwd=right.cross(v).normalized()
    section=[right*cos(j*tau/n)+fwd*sin(j*tau/n) for j in range(n)]
    rings([[a+q*r for q in section],[b+q*(r if rt is None else rt) for q in section]],
          [tone(c,.88),tone(c,1.)],capped,capped)


def cyl(x,y,z,r,h,c,rt=None,n=7):
    pipe((x,y,z),(x,y+h,z),r,c,rt,n)


def bevel(x,y,z,w,h,d,c,r=.035,t=.02):
    t=min(t,w*.23,d*.23,h*.4)
    loft([(x,y,z,w-2*t,d-2*t,r*.8,tone(c,.57)),
          (x,y+t,z,w,d,r,tone(c,.85)),
          (x,y+h-t,z,w,d,r,c),
          (x,y+h,z,w-2*t,d-2*t,r*.8,tone(c,1.08))])


def finish(name,limit=8000):
    obj_mesh=bpy.data.meshes.new(name)
    obj_mesh.from_pydata(verts,[],faces)
    obj_mesh.materials.append(mat)
    obj_mesh.update()
    assert not obj_mesh.validate(verbose=True), name
    color=obj_mesh.color_attributes.new(name='Tinta',domain='POINT',type='BYTE_COLOR')
    assert len(color.data)==len(colors), name
    for v,c in zip(color.data,colors):
        v.color_srgb=tuple(c)+(1.,)
    obj=bpy.data.objects.new(name,obj_mesh)
    bpy.context.collection.objects.link(obj)
    obj.location=(13*(len(props)%4),-8*(len(props)//4),0)
    props.append(obj)
    n=sum(len(face)-2 for face in faces)
    assert n<=limit,(name,n,limit)
    print(f'{name:>22} {n:5} triangoli')
    verts.clear();faces.clear();colors.clear()


for module in ['cabine','garage','ponte','bagno','piazza','autobus']:
    path=src/(module+'.py')
    if path.exists():exec(compile(path.read_text(),str(path),'exec'))

assert not verts and not faces and not colors
bpy.ops.wm.save_as_mainfile(filepath=str(src/'ambienti.blend'))
for obj in props:obj.location=(0,0,0)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(dst),export_format='GLB',export_yup=True)
