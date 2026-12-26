"""Accessori e arredi a colori per vertice. Lancio con blender -b -t 3 -P art/scena/scena.py"""
import bpy, math, mathutils, pathlib
from math import sin,cos,pi
base=pathlib.Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
mat=bpy.data.materials.new('Smalto')
mat.use_nodes=True
vc=mat.node_tree.nodes.new('ShaderNodeVertexColor')
vc.layer_name='Col'
mat.node_tree.links.new(vc.outputs['Color'],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
mat.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.84
v=[]; faces=[];colors=[]
def add(verts,f,c):
 n=len(v); v.extend([(x,-z,y) for x,y,z in verts])
 faces.extend([tuple(n+i for i in row) for row in f])
 colors.extend([tuple(((int(c[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)]*len(verts))
def box(x,y,z,w,h,d,c):
 add([(x+i*w/2,y+j*h/2,z+k*d/2) for k in (-1,1) for j in (-1,1) for i in (-1,1)],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],c)
def pipe(a,b,r,c,rt=None,n=12):
 u=mathutils.Vector(a);t=mathutils.Vector(b);q=(t-u).normalized();s=q.orthogonal().normalized();k=q.cross(s)
 add([p+(cos(i*pi*2/n)*s+sin(i*pi*2/n)*k)*rad for p,rad in [(u,r),(t,rt if rt!=None else r)] for i in range(n)],[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))],c)
def cyl(x,y,z,r,h,c,rt=None,n=12):pipe((x,y,z),(x,y+h,z),r,c,rt,n)
def save(name):
 m=bpy.data.meshes.new(name);m.from_pydata(v,[],faces);m.materials.append(mat);m.update()
 attr=m.color_attributes.new(name='Col',domain='POINT',type='BYTE_COLOR')
 for pt,col in zip(attr.data,colors):pt.color=col
 obj=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(obj)
 v.clear();faces.clear();colors.clear()
ink='192839'; blue='315284';ivory='f6e5bb';steel='8ea6a7';gold='f5ae41';red='da4d2e';aqua='2496a0'
for x in [-.25,.25]:
 box(x,.88,0,.045,1.76,.08,steel);box(x,.05,0,.06,.10,.10,ink)
for j in range(6):box(0,.19+j*.28,0,.48,.05,.06,gold)
save('scala')
script=pathlib.Path(__file__).with_name('equipaggio.py')
exec(compile(script.read_text(),str(script),'exec'))
equipaggio(add,box,pipe,cyl,save)
box(0,.06,0,.92,.11,.66,ink);box(0,.15,0,.77,.1,.54,'924830')
for x in [-.29,-.06,.2]:box(x,.15,0,.075,.11,.55,gold)
for s in [-1,1]:box(s*.45,.13,0,.045,.15,.65,blue);box(0,.12,s*.31,.9,.13,.04,blue)
save('valigia')
for x in [-.37,.37]:
 for z in [-.28,.28]:cyl(x,0,z,.026,.64,ink)
box(0,.66,0,.91,.06,.68,'a87042');box(0,.70,0,.56,.01,.52,ivory)
for j in range(5):box(-.08,.71,-.18+j*.09,.24,.004,.015,blue)
cyl(.32,.71,.18,.067,.16,'e7f2ef')
cyl(.32,.872,.18,.056,.003,'4a2d23')
save('scrivania')
for s in [-1,1]:
 for t in [-1,1]:box(s*.48,1,t*1.03,.047,2,.047,steel)
for y in [.31,1.56]:
 box(0,y,0,1,.12,2.1,blue);box(0,y+.105,0,.95,.1,2,'eee4cc');box(0,y+.21,-.72,.74,.12,.35,'f8f6ec')
 box(0,y+.19,.34,.977,.09,1.29,aqua)
 for j in range(2):box(0,y+.24,-.26+j*.06,.97,.012,.022,ivory)
for x in [.12,.4]:box(x,.84,1.08,.025,1.68,.04,steel)
for y in range(5):box(.26,.26+y*.26,1.08,.29,.03,.04,steel)
save('cuccetta')
for x in [-1,1]:
 box(x*.78,.29,0,.065,.58,.72,ink)
 box(x*.78,.67,0,.085,.055,.74,ivory)
box(0,.45,0,1.87,.17,.81,aqua);box(0,.83,-.35,1.86,.68,.18,blue)
for x in [-.47,.47]:box(x,.97,-.33,.91,.40,.22,aqua)
save('sedile')
for s in [-1,1]:
 for x in [-1.34,1.34]:
  pipe((x,.39,s*.79),(x,.39,s*.99),.378,ink);pipe((x,.39,s*.98),(x,.39,s*1.01),.203,steel)
 box(s*2.15,.42,0,.18,.19,1.84,ink)
 for t in [-1,1]:box(s*2.16,.71,t*.63,.10,.21,.38,red if s<0 else ivory)
box(0,.75,0,4.27,.53,1.82,'ce5b32')
box(-.17,1.18,0,2.59,.41,1.68,'16364b')
box(-.17,1.4,0,2.35,.13,1.73,'ecb271')
for s in [-1,1]:
 for x in [-1.403,-.2,1.06]:box(x,1.19,s*.855,.079,.52,.056,'c15538')
 box(.91,1.13,s*.95,.18,.16,.18,ink)
 box(-.1,.64,s*.92,2.06,.075,.045,'932b20')
save('auto')
box(0,1,0,3.8,2,2.2,red)
for s in [-1,1]:
 for j in range(16):box(-1.78+j*.24,1,s*1.11,.115,1.9,.05,'af3f32')
 for j in range(3):box(s*1.915,1,-.77+j*.77,.04,1.9,.05,steel)
for j in range(12):box(-1.72+j*.303,2.01,0,.071,.036,2.2,'ee7b3b')
save('cassa')
for j,(y,w,h,col) in enumerate([(0,.34,.12,ink),(.12,.22,.48,'293951'),(.6,.32,.11,ink)]):cyl(0,y,0,w,h,col)
for j in range(3):cyl(0,.2+j*.075,0,.245,.07,'af8151')
save('bitta')
for i in range(3):cyl(0,.15*i,0,2.08-i*.18,.15,'d9c3aa',n=24)
cyl(0,.45,0,1.52,.04,'64c8be',n=24)
for j in range(3):
 cyl(0,.46+.43*j,0,1.35-j*.15,.42,'f5ddbb',.86-j*.14,9)
for i in [-1,1]:
 pipe((i*.35,1.59,0),(i*.73,2.37,0),.48,'f5ddbb',.24,7)
 pipe((i*.73,2.37,0),(i*.24,2.83,0),.24,'f5ddbb',.32,7)
save('fontana')
cyl(0,0,0,.28,4.2,'80553b',.13,8)
for i in range(14):
 a=2*pi*i/14;t=3.1+(i%3)*.51;r=2.3-(i%3)*.28
 x=cos(a)*r;z=sin(a)*r
 pipe((0,4,0),(x*.58,t+.91,z*.58),.12,'42946c',.34,4)
 pipe((x*.58,t+.91,z*.58),(x,t-.3,z),.34,'246858',.024,4)
save('palma')
cyl(0,0,0,.24,.28,ink);cyl(0,.25,0,.072,3.42,ink)
cyl(0,3.66,0,.18,.55,'ffda7e',.31,6);cyl(0,4.21,0,.38,.26,ink,.01,6)
save('lampione')
for x in [-.15,.15]:
 for z in [-.09,.09]:cyl(x,0,z,.068,.25,gold,.024,7)
box(0,.025,0,.55,.04,.39,ivory)
save('esca')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'art/scena/scena.blend'))
bpy.ops.export_scene.gltf(filepath=str(base/'public/models/scena.glb'),export_format='GLB',export_yup=True)
