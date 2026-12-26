import {inlay,windRose} from './intarsio.js'
import * as T from 'three'
import {add,box,paint,prop,tube,PI} from './graphics.js'
import {decal} from './setdressing.js'
import {BUS_STOP,BUS_REAR,BUS_FRONT,BUS_HALF_TRACK,busAt,busDoorsAt} from './bus.js'

const lime=0xefe3c9,sand=0xc6a980,alabaster=0xf5ebd6,umber=0x684d3c,black=0x252a29
const iron=0x424744,brass=0xb88b4a
const sides=[-1,1]
const axis=.635

// Georeferenced details use the same local metres as navigation. The
// stonework does not impose a new step or obstacle on the playable area.
export function paving(c,w,d){
 let seed=3819
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function rect(x,z,a,b,color){
  c.fillStyle=color;c.fillRect(x-a/2,z-b/2,a,b)
 }
 const porphyry=['#948881','#977f74','#736766','#b1a09a','#9e897c','#90817a']
 rect(0,0,w,d,'#9b9184')
 // White perimeter sidewalk and fork to Via Lincoln.
 for(let row=0;row<d/.799;row++){
  const z=-d/2+(row+.5)*.799
  for(let x=-w/2;x<=w/2+.63;x+=.624){
   rect(x,z,.605,.779,['#d6c6ab','#ddc9ae','#d8c9af','#d7c3ac'][row+Math.floor(rand()*4)&3])
  }
 }
 for(const s of sides){
  const inner=axis+4.083*s
  for(let k=0;k<8;k++){
   const z=-21.18+4.825*k
   const x=inner+s*1.904
   rect(x,z,3.669,4.658,'#c7bfad')
   for(let j=0;j<28;j++){
    const u=z+(j-13.5)*.164
    for(let i=0;i<20;i++){
     rect(x+(i-9.5)*.18+(j%2-.5)*.06,u,.162,.148,porphyry[Math.floor(rand()*porphyry.length)])
    }
   }
  }
  for(const z of [-18.792,-9.141,.51,5.336]){
   rect(inner+1.904*s,z,3.659,.311,'#e1cfb1')
  }
 }
 rect(axis,-4.267,8.35,38.431,'#bfb297')
 const tones=['#d2c8bc','#ded1c1','#e6dbcf','#d8caba','#e2d5c3']
 for(let k=0;k<44;k++){
  const z=-23+(k+.5)*.864
  for(let j=0;j<10;j++)rect(axis+(j-4.5)*.829,z,.811,.844,tones[Math.floor(rand()*5)])
 }
 // A single wind rose on the SE side, in the stone circle seen from Via Roma.
 const {x:cx,z:cz}=windRose
 c.fillStyle='#bcad97';c.beginPath();c.arc(cx,cz,4.412,0,PI*2);c.fill()
 c.save();c.clip()
 for(let j=-6;j<=5;j++)for(let k=-6;k<=6;k++){
  rect(cx+(j+.5)*.81,cz+k*.819,.792,.803,tones[Math.floor(rand()*5)])
 }
 // Una fuga più scura sull'asse congiunge il disco e il monumento.
 rect(cx,cz-2.601,.016,3.546,'#796a55')
 rect(cx-.019,cz-2.601,.019,3.546,'#efe7dc')
 for(let j=0;j<90;j++)rect(cx,cz-.847-rand()*3.52,.012+rand()*.019,.01+rand()*.021,'#6d6459af')
 c.restore()
 c.strokeStyle='#976150';c.lineWidth=.081
 c.beginPath();c.arc(cx,cz,4.401,0,PI*2);c.stroke()
 // Screziature nel marmo di Trani. Restano visibili in controluce.
 for(let n=0;n<1180;n++){
  const x=axis+(rand()-.5)*8.134,z=rand()*38.34-23.4,r=.041+rand()*.31
  const gradient=c.createRadialGradient(x,z,0,x,z,r)
  gradient.addColorStop(0,rand()>.42?'#84634d22':'#ffeddc43')
  gradient.addColorStop(1,'#eedcca00')
  rect(x,z,2*r,2*r,gradient)
 }
 // Paving is raised by a single pale kerb around the monument.
 for(const s of sides)rect(axis+s*4.028,-16.128,.078,8.452,'#ad9980')
 rect(axis,-11.876,8.122,.095,'#99846c')
 rect(axis,-20.347,8.123,.067,'#99846c')
 rect(-10.82,-.27,3.411,d-.13,'#b8aea0')
 for(let j=0;j<112;j++){
  const z=-d/2+(j+.5)*.447
  for(let x=-12.314;x< -8.98;x+=.655)rect(x,z,.636,.43,tones[Math.floor(rand()*5)])
 }
}
// Le fronde rivolte alla strada si piegano verso l'alto sopra il tetto
// del bus. Si modifica la sola istanza sulla banchina, prima del batch.
function datePalm(g,x,z){
 const tree=prop(g,'dattilifera',x,.023,z)
 tree.rotation.y=x*3.59
 if(x<0)tree.scale.set(1.38,1.26,1.38)
 else tree.scale.set(.965,.902,.98)
 tree.updateMatrixWorld(true)
 const v=new T.Vector3(),inv=new T.Matrix4()
 tree.traverse(o=>{
  if(!o.isMesh)return
  const geo=o.geometry=o.geometry.clone()
  const pos=geo.attributes.position
  inv.copy(o.matrixWorld).invert()
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)
   if(v.z> -24.44||v.y>3.32)continue
   const towards=T.MathUtils.smoothstep(-v.z,24.44,25.13)
   v.y+=towards*Math.max(0,3.055-v.y)
   v.applyMatrix4(inv)
   pos.setXYZ(i,v.x,v.y,v.z)
  }
  geo.computeVertexNormals()
 })
}
function furniture(g,level,sign){
 inlay(g)
 for(const {x,z,w,d,kind} of level.walls){
  if(kind==='fontana'){
   prop(g,'brignone',x,.014,z)
   // Slim border around the shallow raised paving. The visible lip stays
   // below the character soles and beyond the body of the basin.
   for(const a of sides){
    box(g,x+a*4.039,.014,-16.128,.129,.033,8.489,lime)
    box(g,x,.014,-16.128+a*4.235,8.139,.033,.129,lime)
   }
  }
  if(kind==='panca')prop(g,'panca',x,0,z).rotation.y=PI/2
  if(kind==='sedile')prop(g,'sedile',x,0,z).rotation.y=PI
  if(kind==='tree'){
   tube(g,x,.019,z,.537,.038,umber,.534,9)
   datePalm(g,x,z)
  }
  if(kind==='paracarro'){
   tube(g,x,.131,z,.141,.262,sand,.133,8)
   tube(g,x,.301,z,.133,.079,lime,.084,8)
  }
  if(kind==='oleandro'||kind==='aiuola'){
   const upright=d>w
   const len=Math.max(w,d)
   box(g,x,.041,z,w,.083,d,sand)
   box(g,x,.086,z,w-.122,.026,d-.123,umber)
   const n=Math.ceil(len/.817)
   for(let j=0;j<n;j++){
    const u=((j+.5)/n-.5)*len
    const spiky=kind==='aiuola'&&z<0||x<0&&j%2===0
    const bush=prop(g,spiky?'yucca':'oleandro',x+(upright?0:u),.073,z+(upright?u:0))
    bush.rotation.y=j+x
    bush.scale.setScalar((kind==='aiuola'?1.064:.871)+.148*Math.sin(j+z))
   if(!upright&&kind==='oleandro')bush.scale.multiplyScalar(1.38)
   if(spiky){
    bush.scale.y*=1.32
    // I ciuffi bassi coprono la base nuda delle yucche in primo piano.
    const tips=prop(g,'yucca',bush.position.x,.082,bush.position.z)
    tips.scale.set(1.09,.472+.22*Math.cos(j+z),1.013)
    tips.rotation.y=.72*x-j
   }
   }
  }
  if(kind==='cipressi'){
   box(g,x,.332,z,w,.664,d,0x927c5d)
   for(let j=0;j<9;j++){
    const tree=prop(g,'cipresso',x,.12,z+(j-4)*.974)
    tree.scale.y=1.026+.171*Math.cos(j*2.166)
   }
  }
  if(kind==='vaso'){
   const r=.82
   tube(g,x,.265,z,r*.846,.521,0x985e39,r,9)
   tube(g,x,.545,z,r*1.015,.094,sand,r*1.014,9)
   tube(g,x,.59,z,r*.871,.036,umber,r*.887,9)
   prop(g,'oleandro',x,.589,z)
  }
  if(kind==='palina'){
   tube(g,x,1.548,z,.051,3.093,black,.046,8)
   box(g,x,2.638,z,.921,.76,.101,iron)
   box(g,x,2.636,z,.868,.698,.142,alabaster)
   sign(g,'BUS',x,2.729,z+.078,.738,.281,'#2c5061','#fff1d2')
   sign(g,'CAPOLINEA',x,2.517,z+.078,.749,.152,'#fff1d2','#153345')
   sign(g,'BUS',x,2.684,z-.078,.782,.318,'#2c5061','#fff1d2',PI)
   tube(g,x,.446,z,.211,.777,0x754f34,.243,8)
   tube(g,x,.836,z,.255,.099,black,.261,8)
   box(g,x+.602,.791,z+.036,.896,.051,.056,black).rotation.z=.081
   box(g,x,2.025,z-.04,.681,.188,.052,0xab4435)
   for(let j=0;j<4;j++)box(g,x+(j-1.5)*.163,2.025,z-.083,.121,.121,.047,[0x357aae,0xecc45c,0x4f9481,0xebe4c2][j])
  }
 }
}
function parkedCar(g,name,x,z,yaw,tint){
 const m=prop(g,name,x,-.162,z,4.213,1.386,1.722)
 m.rotation.y=yaw
 if(!tint)return
 const target=new T.Color(tint)
 m.traverse(o=>{
  if(!o.isMesh)return
  const colors=o.geometry.getAttribute('color')
  if(!colors)return
  const geom=o.geometry.clone()
  const rgb=geom.getAttribute('color')
  for(let i=0;i<rgb.count;i++){
   const r=rgb.getX(i),green=rgb.getY(i),b=rgb.getZ(i)
   const paintRed=r>green*3.54&&r>b*3.79&&r<.4
   const paintBlue=b>r*2.7&&green>r*2&&b>green*1.126&&b<.24
   if((name==='berlina'&&paintRed)||(name==='familiare'&&paintBlue)){
    const k=T.MathUtils.clamp((paintRed?r:b)/(paintRed?.263:.154),.337,1)
    rgb.setXYZ(i,target.r*k,target.g*k,target.b*k)
   }
  }
  o.geometry=geom
 })
}
// The stencils are part of the street geometry. The asphalt and the
// painted letters therefore receive exactly the same light and shadows.
function busMark(g,x,z){
 const letters=add(g,new T.Group(),x,-.143,z)
 letters.rotation.y=PI
 const line=(u,v,a,b)=>{
  const l=Math.hypot(a-u,b-v)
  const part=box(letters,(u+a)*.5,0,(v+b)*.5,l+.044,.013,.092,0xecc557)
  part.rotation.y=-Math.atan2(b-v,a-u)
 }
 const stroke=xy=>{
  for(let i=2;i<xy.length;i+=2)line(xy[i-2],xy[i-1],xy[i],xy[i+1])
 }
 stroke([-1.263,.738,-1.263,-.738,-.762,-.738,-.607,-.562,-.607,-.18,-.751,0,-1.263,0])
 stroke([-.751,0,-.583,.188,-.583,.564,-.783,.738,-1.263,.738])
 stroke([-.33,-.738,-.33,.532,-.176,.738,.176,.738,.33,.532,.33,-.738])
 stroke([1.299,-.461,1.299,-.588,1.139,-.738,.784,-.738,.632,-.575,.632,-.231,1.299,.198,
          1.299,.564,1.136,.738,.818,.738,.632,.581,.632,.473])
}
function bay(g){
 // I blocchetti in diagonale proseguono sotto la segnaletica gialla.
 // Sono una superficie unica con un campione di 1,70 m ripetuto.
 const pixels=new Uint8Array(256*256*4)
 let seed=1271
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const tones=Uint8Array.from({length:128},()=>166+random()*21)
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
  const row=y>>4,u=(x+(row%2)*16)&255,offset=4*(y*256+x)
  const grout=(u%32===0||y%16===0)
  const side=(u%32===1||y%16===1)
  const base=grout?104:tones[8*row+(u>>5)]+(side?13:0)
  const v=base*(.85+random()*.29)
  pixels[offset]=v;pixels[offset+1]=v-4;pixels[offset+2]=v-6;pixels[offset+3]=255
 }
 const pavers=new T.DataTexture(pixels,256,256,T.RGBAFormat)
 pavers.colorSpace=T.SRGBColorSpace
 pavers.generateMipmaps=true
 pavers.minFilter=T.LinearMipMapLinearFilter
 pavers.magFilter=T.LinearFilter
 pavers.needsUpdate=true
 pavers.wrapS=pavers.wrapT=T.RepeatWrapping
 pavers.anisotropy=4
 const geo=new T.PlaneGeometry(24.68,3.15),uv=geo.attributes.uv
 for(let i=0;i<uv.count;i++){
  const u=uv.getX(i)*24.68,v=uv.getY(i)*3.15
  uv.setXY(i,(u-v)*.416,(v+u)*.416)
 }
 const mesh=add(g,new T.Mesh(geo,new T.MeshLambertMaterial({map:pavers})),0,-.153,-26.769)
 mesh.rotation.x=-PI/2
 mesh.receiveShadow=true
}
function streets(g,level){
 const {w,d}=level
 box(g,0,-.478,0,268,.602,266,0x77756c)
 box(g,0,-.101,0,w,.194,d,lime)
 bay(g)
 for(const x of [-11.279,-3.39,4.13]){
  box(g,x,-.151,-27.851,6.91,.013,.105,0xe5b641)
 }
 for(const x of [-6.31,4.37])busMark(g,x,-26.418)
 // Sul lato del capolinea il marciapiede rientra intorno a un'aiuola
 // sabbiosa con due oleandri, tra la panchina e la palma più piccola.
 box(g,6.43,.004,-24.497,3.605,.011,1.147,0xac8655)
 for(const side of sides){
  box(g,6.43,.04,-24.497+side*.536,3.66,.08,.105,lime)
  box(g,6.43+side*1.78,.04,-24.497,.105,.08,1.167,lime)
  prop(g,'oleandro',6.43+side*.811,.014,-24.454).scale.set(.359,.493,.35)
 }
 const cars=[
  ['berlina',14.167,-19.854,PI/2,0xd1d3cb],
  ['familiare',14.192,-7.171,PI/2,0x457899],
  ['berlina',14.25,-1.364,PI/2,0xcac5be],
  ['berlina',14.116,16.989,PI/2,0x566270],
  ['familiare',20.574,-8.972,-PI/2,0xb0b9ba],
  ['berlina',-4.418,-33.656,.041,0xe9e9d8]
 ]
 for(const a of cars)parkedCar(g,...a)
 prop(g,'motorino',21.111,-.164,11.44).rotation.y=-.945
 // Due utilitarie nella prospettiva del capolinea, oltre il primo incrocio.
 parkedCar(g,'berlina',-42.29,-26.387,.028,0xb8c2bd)
 parkedCar(g,'familiare',-50.776,-26.414,.01,0x384858)
 // Low roadside hedge and an olive strip across Via Vittorio Emanuele.
 for(const z of [-13.452,-10.567,-8.22]){
  tube(g,21.749,.569,z,.094,1.197,umber,.083,7)
  const shrub=prop(g,'oleandro',21.651,.436,z)
  shrub.scale.set(1.403,.968,1.55)
 }
 // The white columns of the bus edge line up with the two seats.
 for(const x of [-10.287,-8.577,-5.684,-3.87,1.967,5.396]){
  tube(g,x,.097,-24.978,.148,.194,lime,.133,8)
  tube(g,x,.218,-24.978,.133,.05,alabaster,.081,8)
 }
 // Narrow kerbs at the three photographed intersections.
 for(const [x,z,width,depth] of [[22.556,-23.577,1.703,34.416],[22.457,22.966,1.775,32.668],
     [.942,-35.164,22.05,.764],[-17.421,-25.971,8.804,1.584]]){
  box(g,x,-.111,z,width,.142,depth,0xc5b6a2)
 }
 for(let j=0;j<6;j++){
  box(g,13.859+1.228*j,-.162,40.821,.63,.015,2.964,0xeee7d6)
 }
 // Painted road markings and the one-way sign visible in the SE view.
 const post=add(g,new T.Group(),21.38,0,15.815)
 tube(post,0,1.065,0,.036,2.485,iron,.041,8)
 tube(post,0,2.458,0,.302,.061,lime,.302,12).rotation.x=PI/2
 tube(post,0,2.458,-.039,.284,.033,0xab2828,.284,12).rotation.x=PI/2
 box(post,0,2.451,-.061,.438,.087,.013,lime)
 box(post,0,1.925,0,.612,.221,.039,0x255f83)
 box(post,-.053,1.927,-.024,.317,.052,.026,lime)
 for(const a of sides)box(post,.124,1.927+a*.027,-.03,.158,.046,.023,lime).rotation.z=a*.439
 for(const x of [-10.411,1.347,7.288]){
  const y=-.13,z=-33.727
  tube(g,x,y+.347,z,.337,.69,0xb3835b,.427,8)
  prop(g,'yucca',x,y+.642,z)
 }
 // Lunga prospettiva dietro il bus. Il terrapieno chiude il cannocchiale
 // tra i due isolati, lasciando a vista la svolta della linea dell'isola.
 const ridge=shell(g,-72.115,-27.033,16.386,5.802,3.407,0xc79973,PI/2)
 for(let k=0;k<4;k++)windowFrame(ridge,(k-1.5)*3.54,1.461,1.52,2.38,'verde')
 prop(g,'dattilifera',-67.52,-.13,-28.72).scale.set(1.47,1.52,1.32)
 parkedCar(g,'berlina',-42.419,-33.738,.089,0xcfcfde)
 parkedCar(g,'familiare',-36.268,-33.75,-.033,0x354347)
 for(const x of [-49.322,-46.71,-44.834]){
  tube(g,x,.765,-34.69,.105,1.852,umber,.078,6)
  prop(g,'yucca',x,1.196,-34.69).scale.set(2.17,1.178,2.016)
 }
}
// Every front has a local origin on the paving, with windows facing +Z.
// The long blank sides of the actual blocks are deliberately retained.
function shell(g,x,z,w,d,h,color,yaw=0){
 const f=add(g,new T.Group(),x,0,z)
 f.rotation.y=yaw
 box(f,0,h*.5-.133,-d/2,w,h,d,color)
 box(f,0,h-.134,-d/2,w+.138,.144,d+.116,color)
 box(f,0,h-.306,.021,w+.099,.084,.173,lime)
 box(f,0,.197,.032,w,.506,.097,0xbfa990)
 return f
}
function awning(f,x,y,w,c){
 box(f,x,y,.766,w,.084,1.638,c).rotation.x=.177
 box(f,x,y-.194,1.565,w,.124,.057,c)
 for(const s of sides)box(f,x+s*w*.455,y-.426,.814,.037,.046,1.524,iron).rotation.x=-.271
}
function windowFrame(f,x,y,w=1.054,h=1.527,style='tapparella',trim=lime){
 box(f,x,y,.047,w+.106,h+.094,.102,trim)
 box(f,x,y,.103,w,h,.064,0x413b30)
 const closed=style==='tapparella'||style==='verde'
 const fraction=closed?(.832+.147*Math.sin(x*3.43+y)):.996
 decal(f,style,x,y+h*(1-fraction)*.5,.143,w-.056,(h-.044)*fraction)
 if(closed&&fraction<.957)box(f,x,y-h*.455,.138,.022,h*.094,.017,lime)
 box(f,x,y-h*.5-.036,.127,w+.141,.069,.272,alabaster)
}
function entrance(f,x,width=1.24,color=umber,glazed=false,h=2.439){
 const w=width
 box(f,x,h*.5,.056,w+.152,h+.088,.146,lime)
 box(f,x,h*.5,.135,w,h,.072,black)
 for(const a of [-1,1]){
  const u=x+a*w*.244
  box(f,u,h*.5,.177,w*.462,h-.083,.042,color)
  if(glazed)decal(f,'apartment',u,h*.625,.206,w*.367,h*.669)
  else for(let j=0;j<3;j++){
   box(f,u,.387*h/2+j*h*.316,.209,w*.38,h*.263,.022,0x584133)
   box(f,u,.387*h/2+j*h*.316,.222,w*.329,h*.226,.022,color)
  }
  box(f,x+a*.071,1.055,.239,.041,.219,.039,brass)
 }
 box(f,x,.031,.18,w+.192,.058,.347,alabaster)
}
function balcony(f,x,y,w,decorated=false){
 const depth=1.043
 box(f,x,y,.49,w,.183,depth,alabaster)
 box(f,x,y-.116,.476,w-.173,.059,depth-.037,sand)
 const bars=Math.max(9,Math.ceil(w/.191))
 for(let i=0;i<=bars;i++){
  const t=w*(i/bars-.5)
  const dip=decorated&&Math.abs(t/w)>.19&&Math.abs(t/w)<.4?.126:0
  box(f,x+t,y+.581-dip*.5,.992,.023,1.013-dip,.029,black)
 }
 for(const s of sides){
  box(f,x+s*(w*.5-.021),y+1.083,.482,.044,.048,1.042,black)
  box(f,x+s*(w*.5-.021),y+.192,.482,.044,.048,1.042,black)
 }
 box(f,x,y+.188,.992,w,.046,.039,iron)
 if(decorated){
  box(f,x,y+1.081,.992,.319*w,.051,.041,black)
  for(const s of sides){
   box(f,x+s*.453*w,y+1.081,.992,.094*w,.051,.041,black)
   box(f,x+s*.283*w,y+.956,.992,.185*w,.051,.041,black)
   for(const a of sides)box(f,x+s*(.283+.108*a)*w,y+1.018,.992,.039*w,.044,.041,black).rotation.z=s*a*.42
  }
 }else box(f,x,y+1.081,.992,w,.049,.043,black)
}
function antenna(f,x,h,z){
 box(f,x,h+.626,z,.057,2.035,.057,iron)
 box(f,x,h+1.421,z,1.372,.028,.029,iron)
 for(let j=-3;j<=3;j++)box(f,x+j*.186,h+1.441,z,.025,.022,.79-j*.09,iron)
}
function airConditioner(f,x,y){
 box(f,x,y,.183,.787,.521,.339,0xd4cbbc)
 for(const s of sides)box(f,x+.296*s,y-.271,.176,.059,.046,.349,iron)
 tube(f,x-.114,y,.356,.185,.025,iron,.185,9).rotation.x=PI/2
 for(let j=-2;j<=2;j++)box(f,x-.115,y+j*.064,.372,.374,.013,.022,alabaster)
 box(f,x+.231,y+.107,.361,.109,.045,.02,0xae5950)
}
function lamp(f,x,y){
 box(f,x,y+.362,.078,.073,.611,.126,iron)
 box(f,x,y+.623,.291,.051,.046,.54,iron).rotation.x=.164
 box(f,x,y+.482,.567,.042,.216,.054,iron)
 tube(f,x,y+.39,.566,.207,.142,iron,.056,9)
 tube(f,x,y+.291,.566,.109,.062,0xffdb94,.139,9).material=paint(0xffdd94,false)
}
// NO • fronte dietro il capolinea, riconoscibile nelle due fotografie
// scattate in asse dalla rosa dei venti.
function north(g,sign){
 const artisan=shell(g,-6.69,-35.559,6.608,9.197,7.325,0xcba13c)
 box(artisan,0,6.069,.183,6.704,.197,.424,0x93603c)
 for(let j=0;j<28;j++)box(artisan,(j-13.5)*.242,6.114,.397,.179,.119,.201,0x915136)
 box(artisan,0,3.319,.166,6.722,.183,.364,0xa8623d)
 for(const s of sides){
  windowFrame(artisan,s*1.666,4.608,1.084,1.253,'apartment',umber)
  box(artisan,s*1.666,4.635,.192,.078,1.177,.066,umber)
 }
 entrance(artisan,-1.408,1.761,0x27748a,true)
 box(artisan,1.266,1.591,.155,1.961,1.985,.184,0x177394)
 decal(artisan,'ceramics',1.266,1.595,.251,1.718,1.717)
 sign(artisan,'ARTIGIANATO',-.325,2.968,.134,3.218,.401,'#e1c592','#273b46')
 antenna(artisan,1.651,7.329,-3.364)
 for(const x of [-9.824,-3.171,3.466,10.367]){
  const bush=prop(g,'oleandro',x,-.078,-34.797)
  bush.scale.set(.954,1.222,.591)
 }
 const white=shell(g,-1.455,-36.004,3.848,8.925,6.697,0xf5ebd8)
 balcony(white,0,3.134,3.746)
 for(const a of sides){
  windowFrame(white,a*1.052,4.507,.944,2.235,'shuttersRed',lime)
  entrance(white,a*1.079,1.168,0x664a36,true)
 }
 const peach=shell(g,6.356,-36.523,11.76,8.771,6.925,0xe7b599)
 peach.scale.y=1.026
 box(peach,-2.632,8.281,-3.218,6.468,3.126,6.382,0xd9a48d)
 box(peach,-2.632,9.798,-3.204,6.542,.167,6.441,0x9b6b59)
 box(peach,0,6.732,.064,11.812,.159,.319,0xa86245)
 balcony(peach,0,3.577,11.102,true)
 for(const x of [-4.18,-1.385,1.415,4.208]){
  windowFrame(peach,x,4.929,1.176,2.291)
  if(x<0)windowFrame(peach,x-.302,8.032,1.018,1.604)
 }
 for(const x of [-3.744,-1.206,1.746])windowFrame(peach,x,1.557,1.172,1.607,'tapparella')
 entrance(peach,4.338,1.217,0x6a4836)
 box(peach,-5.511,3.179,.205,.078,6.412,.086,0xd6c6ab)
 lamp(peach,-4.41,2.407)
 antenna(peach,3.38,6.84,-2.62)
 box(peach,0,3.864,.973,11.132,.358,.112,0xd29678)
 for(let j=0;j<3;j++){
  const u=(j-1)*3.78
  box(peach,u,4.226,.997,.723,.461,.141,0xd29678)
  box(peach,u,4.472,.997,.723,.062,.157,lime)
  for(const s of sides){
   box(peach,u+s*.464,4.222,.995,.217,.446,.14,0xd29678).rotation.z=s*.48
   box(peach,u+s*.464,4.246,1.022,.066,.552,.128,lime).rotation.z=s*.466
  }
 }
 for(const s of sides)box(peach,s*5.25,4.137,.991,.628,.69,.15,0xd29678)
 sign(peach,'PIAZZA BRIGNONE',4.68,2.986,.114,1.365,.218,'#ebdcba','#163452')
 // Intonaco giallo dietro l'incrocio e tapparelle verdi al piano basso.
 const lemon=shell(g,21.82,-46.981,8.258,4.417,9.724,0xe9c057,-PI/2)
 for(const x of [-2.26,.384,2.693]){
  entrance(lemon,x,1.089,0x3e6046)
  for(const y of [4.625,7.861])windowFrame(lemon,x,y,1.032,1.843,'verde')
 }
 balcony(lemon,1.306,3.571,5.119)
 const side=add(lemon,new T.Group(),4.131,0,-2.178)
 side.rotation.y=PI/2
 windowFrame(side,.115,7.3,1.53,1.942,'verde')
 windowFrame(side,.355,4.709,1.206,1.815,'verde')
 // Sullo sfondo di via Vittorio Emanuele si vede una seconda quinta bassa.
 const far=shell(g,26.171,-72.062,22.26,9.618,5.785,0xd4ae76)
 for(let j=0;j<4;j++)windowFrame(far,(j-1.5)*4.212,3.901,1.472,2.15,'verde')
}
// SO • testata cieca con balcone su via Lincoln e muro a secco dei cipressi.
function west(g){
 // Il fabbricato sulla via Lincoln ha solo una feritoia sulla parete
 // verso la vasca. Dallo spigolo lo sfondo scende di un intero piano.
 const wall=shell(g,-13.099,-10.229,7.94,8.949,7.866,0xf4f3ea,PI/2)
 wall.scale.y=1.045
 box(wall,0,.644,.064,7.783,.046,.069,0xaea490)
 for(const x of [-3.628,3.763]){
  box(wall,x,3.485,.101,.063,6.998,.08,0xe5ddd4)
  for(const y of [.634,2.854,5.776])box(wall,x,y,.117,.127,.039,.127,iron)
 }
 box(wall,0,6.988,.141,7.842,.183,.327,alabaster)
 box(wall,3.652,6.731,.132,.066,.619,.076,lime).rotation.z=.651
 windowFrame(wall,2.33,5.642,1.119,.433,'apartment',lime)
 entrance(wall,2.7,1.044,0xf0e9da,false,2.64)
 awning(wall,2.753,2.911,1.74,0xcac7b7)
 box(wall,-3.308,7.914,.033,.308,.342,.101,iron).rotation.x=.38
 const end=add(wall,new T.Group(),3.888,0,-4.487)
 end.rotation.y=PI/2
 for(const x of [-2.711,-.297,2.749]){
  windowFrame(end,x,5.41,.822,1.576,x>0?'shutters':'tapparella')
  for(const s of sides)box(end,x+s*.488,5.44,.084,.085,1.877,.118,sand)
 }
 for(let j=0;j<2;j++)box(end,0,3.297+j*.076,.166,8.996,.041,.046,black)
 box(end,-1.381,6.823,.218,.574,.413,.264,iron)
 box(end,-1.381,6.819,.368,.419,.298,.06,lime)
 antenna(end,1.93,7.67,-1.4)
 // Locale contiguo, calcinacci e tratto di recinzione in lamiera.
 const low=shell(g,-13.12,-17.073,5.653,8.601,3.631,0xe7d9c2,PI/2)
 box(low,0,3.239,.147,5.864,.141,.428,sand)
 entrance(low,1.456,1.332,0x4c584a,true)
 for(let j=0;j<38;j++){
  const t=(j-18.5)*.103
  box(low,t-.881,.927,.155, .112,1.827,.11,j%2?0xa9b4b1:0xd9e1d8)
  const h=.09+.26*Math.abs(Math.sin(211*j))
  box(low,t-.877,2.874-h*.5,.087,.121,h,.19,[0xb49272,0xccae87,0x937763,0xe2ceb2][j%4])
 }
 const rear=shell(g,-17.621,-19.62,10.519,7.968,7.131,0xf2e5d4,PI/2)
 for(let j=0;j<3;j++)windowFrame(rear,3.35*j-3.31,5.346,1.097,1.578)
 balcony(rear,-1.215,4.104,6.891)
 const row=shell(g,-13.915,-22.567,5.31,3.73,3.268,0xdac6a7,PI/2)
 windowFrame(row,-1.104,1.647,1.204,1.616,'verde')
 entrance(row,1.12,1.314,0x433f34)
 box(row,.959,2.897,.129,2.681,.473,.167,0xe8c95e)
 lamp(row,2.11,2.25)
 for(const j of [0,1,2]){
  const bush=prop(g,'yucca',-13.773+(j%2)*.31,0,-20.47-j*1.713)
  bush.scale.set(.759+j*.199,1.238+j*.654,1.663)
  bush.rotation.z=.078*Math.cos(4*j)
 }
 const east=add(wall,new T.Group(),-3.889,0,-4.447)
 east.rotation.y=-PI/2
 for(const x of [-2.982,.023,2.968]){
  windowFrame(east,x,4.556,1.102,2.222,'tapparella')
  windowFrame(east,x,1.438,1.169,2.501,'tapparella')
 }
 lamp(east,3.917,2.809)
 balcony(east,.169,3.196,7.917)
 airConditioner(east,-1.219,5.257)
 box(east,3.891,7.739,.012,.184,.307,.183,iron)
 box(east,3.891,7.996,.012,.278,.18,.273,0xffdd99,false)
 const back=shell(g,-13.096,14.16,7.748,13.752,4.338,0xe6ddc9,PI/2)
 entrance(back,-1.644,1.253,umber)
 windowFrame(back,1.29,1.411,1.611,1.283,'tapparella')
 box(back,0,3.211,.217,7.872,.152,.461,0xb9784a)
 const recess=shell(g,-16.664,20.504,4.977,8.969,4.562,0xe6d4bb,PI/2)
 windowFrame(recess,-.98,1.63,1.31,1.627,'verde')
 box(recess,0,3.526,.13,4.982,.143,.312,sand)
 box(back,0,4.072,.091,7.84,.146,.204,alabaster)
 box(g,-14.918,-.043,20.525,3.68,.112,4.99,0xbca885)
 const court=add(g,new T.Group(),-11.566,0,5.124)
 court.rotation.y=PI/2
 for(let j=-2;j<=2;j++)decal(court,'pietra',j*1.833,.329,.024,1.83,.662)
 // Il lato su Lincoln è un orto fra muri bassi. La quota della terra
 // scende sotto la piazza, il perimetro di pietra continua fino all'angolo.
 const garden=add(g,new T.Group(),-53.63,0,15.824)
 box(garden,0,-.074,0,81.29,.168,30.571,0x797746)
 box(garden,0,.51,-15.273,81.34,1.247,.424,0xb6a17e)
 box(garden,0,1.139,-15.273,81.39,.093,.473,lime)
 for(let j=0;j<20;j++)decal(garden,'pietra',(j-9.5)*4.064,.49,-15.501,4.063,1.136,PI)
 for(const x of [-18.23,-4.75,13.83,25.9])box(garden,x,.357,-4.883,.179,.713,20.77,0xa59973)
 box(garden,0,.46,4.853,81.271,.934,.277,0xaa9163)
 box(garden,-40.47,.431,0,.282,1.042,30.923,0x9b865e)
 for(let j=0;j<7;j++){
  const z=4.62+1.141*j
  box(g,-32.513,.037,z,12.214,.062,.609,j%2?0xa28559:0xa28960)
  box(g,-58.1,.035,z,22.857,.066,.616,j%2?0x746e3a:0x777543)
 }
 // I due anelli in muratura all'interno del cortile.
 for(const x of [-16.729,-57.551]){
  tube(g,x,.426,2.634,2.226,.832,0xb49b77,2.211,14)
  tube(g,x,.858,2.634,2.282,.154,alabaster,2.286,14)
  tube(g,x,.944,2.634,1.996,.023,0x71664d,1.986,14)
 }
 for(const [x,z,r] of [[-18.4,5.81,.81],[-21.08,2.52,1.15],[-25.12,6.1,1.26],[-31.81,3.76,1.42],
             [-34.2,3.54,1.47],[-38.54,5.67,1.21],[-50.11,14.23,1.1],[-69.11,10.1,1.07]]){
  const tree=prop(g,'yucca',x,0,z)
  tree.rotation.y=x
  tree.scale.set(1.59*r,1.74*r,1.61*r)
 }
 box(g,-31.12,.226,24.45,12.731,.48,6.826,0xafa591)
 // Marciapiedi su Lincoln e muretti fra case e strada.
 box(g,-54.39,-.115,-5.868,82.714,.146,1.061,0xbfb097)
 box(g,-54.39,-.116,-.053,82.692,.137,.829,0xbcae94)
 parkedCar(g,'berlina',-58.17,-2.974,.031,0x474b4d)
 parkedCar(g,'familiare',-36.265,-3.436,-.062,0xaf9985)
}
function archDoor(f,x,y,h,c){
 const r=.706
 tube(f,x,y+h,.095,r+.132,.133,lime,r+.132,16).rotation.x=PI/2
 tube(f,x,y+h,.161,r,.104,c,r,16).rotation.x=PI/2
 for(let j=0;j<5;j++){
  const a=PI*j/4
  box(f,x+Math.cos(a)*r*.461,y+h+Math.sin(a)*r*.461,.223,r*.923,.039,.037,black).rotation.z=a
 }
 entrance(f,x,1.39,c,false,h)
 for(let j=0;j<3;j++)box(f,x,.049+(.079*j),.298-.086*j,1.861-.193*j,.094,.582-.128*j,sand)
}
// Via Vittorio Emanuele. The weathered two-storey building across the
// street has narrow shutters, green double doors and a round-headed entrance.
function east(g){
 const giallo=shell(g,26.245,-44.463,7.83,10.45,9.425,0xe5bb5d,-PI/2)
 for(const x of [-2.156,1.638]){
  windowFrame(giallo,x,7.895,1.21,1.673,'verde')
  windowFrame(giallo,x,4.756,1.21,1.667,'verde')
  entrance(giallo,x,1.416,0x346159)
 }
 balcony(giallo,-.166,3.54,7.752)
 balcony(giallo,-.166,6.787,7.752)
 const plaster=shell(g,23.311,-28.895,22.621,16.688,9.314,0xe7dcbf,-PI/2)
 plaster.scale.y=1.135
 for(let j=0;j<4;j++)for(let row=0;row<2;row++){
  decal(plaster,'dryWall',-8.47+5.643*j,row*4.426+2.417,.024,5.646,4.43)
 }
 for(const y of [.347,4.355,8.612,8.731])box(plaster,0,y,.119,22.819,.117,.184,lime)
 for(const x of [-10.814,-2.116,5.862,10.949])box(plaster,x,4.4,.111,.063,8.811,.069,iron)
 for(let j=0;j<5;j++){
  const x=[-7.92,-3.006,1.776,6.955,10.031][j]
  const glazed=j===2||j===3
  windowFrame(plaster,x,6.182,1.26,glazed?2.833:2.238,glazed?'apartment':'shuttersRed',alabaster)
  if(j===2)balcony(plaster,x,4.685,1.565)
  if(j===3){
   balcony(plaster,x,4.682,3.06)
   awning(plaster,x,7.936,2.399,0xcdab83)
   for(const a of sides){
    box(plaster,x+a*.923,4.895,.954,.711,.274,.251,0x995332)
    tube(plaster,x+a*.923,5.124,.972,.294,.443,0x44633a,.097,6)
    box(plaster,x+a*1.238,4.269,.381,.133,.532,.742,sand)
   }
  }
  if(j===1)archDoor(plaster,x,0,2.966,0x754633)
  else if(j===2||j===3){
   entrance(plaster,x,1.621,0x275557,false,3.359)
   if(j===2)awning(plaster,x,3.841,2.261,0xbfa782)
  }else windowFrame(plaster,x,1.956,1.264,1.719,'verde')
 }
 for(let j=0;j<2;j++)box(plaster,0,3.954+j*.068,.147,22.672,.025,.023,iron)
 antenna(plaster,-9.991,9.302,-2.515)
 for(let j=0;j<27;j++)box(plaster,-11.149+j*.252,9.624,.024,.024,.787,.023,iron)
 box(plaster,-7.883,10.018,.024,6.642,.044,.042,iron)
 const corner=shell(g,23.481,-11.987,11.129,16.717,7.226,0xe2bf78,-PI/2)
 for(const x of [-3.822,-.227,3.31]){
  entrance(corner,x,1.437,0x5c5b43)
  windowFrame(corner,x,4.791,1.287,2.172,'verde')
 }
 box(corner,0,3.673,.044,11.324,.151,.239,lime)
 corner.scale.y=1.258
 const left=add(corner,new T.Group(),5.572,0,-8.351)
 left.rotation.y=PI/2
 for(const x of [-6.015,-2.203,1.672,5.904]){
  decal(left,'tapparella',x,1.34,.067,1.62,2.586)
  windowFrame(left,x,4.734,1.036,1.834,x<0?'verde':'apartment')
 }
 box(left,0,3.678,.089,16.762,.148,.156,lime)
 lamp(left,-7.742,2.941)
 box(g,35.22,-.107,-5.642,24.421,.163,1.401,0xc0ad8e)
 box(g,35.45,-.107,5.967,24.825,.157,1.098,0xb9a98e)
 const angolo=shell(g,23.365,11.606,10.091,16.842,10.265,0xebc99e,-PI/2)
 for(const x of [-3.319,.113,3.71]){
  windowFrame(angolo,x,x>0&&x<1?6.74:6.08,1.169,x>0&&x<1?1.905:2.592,x<0?'verde':x<1?'apartment':'shuttersRed')
  if(x<0)entrance(angolo,x,1.251,0x76513a,true,3.273)
  else if(x<1)archDoor(angolo,x,0,3.161,0x643a2c)
  else windowFrame(angolo,x,1.986,.969,2.194,'tapparella')
 }
 box(angolo,0,4.439,.172,10.262,.242,.46,lime)
 box(angolo,0,9.243,.209,10.258,.305,.533,alabaster)
 box(angolo,0,9.064,.146,10.258,.055,.288,umber)
 balcony(angolo,-3.246,4.686,3.743)
 box(angolo,-3.33,2.205,.034,3.517,4.264,.072,0xe8dc8d)
 lamp(angolo,-1.654,7.421)
 antenna(angolo,2.021,10.14,-2.131)
 box(g,29.415,11.524,15.006,3.623,2.861,4.248,0xceba90)
 box(g,29.415,13,15.006,3.865,.095,4.383,0xb2a386)
 const right=add(angolo,new T.Group(),-5.052,0,-8.414)
 right.rotation.y=-PI/2
 for(const x of [-6.31,-2.174,1.581,5.763]){
  decal(right,x<0?'verde':'apartment',x,1.897,.08,1.32,3.319)
  windowFrame(right,x,6.48,1.284,2.593,x>3?'shutters':'tapparella')
 }
 box(right,0,4.39,.074,16.804,.231,.273,lime)
 balcony(right,4.313,4.918,6.085)
 lamp(right,7.77,3.473)
 parkedCar(g,'berlina',32.705,4.17,-.017,0x284352)
 prop(g,'motorino',26.634,-.166,-4.146).rotation.y=-1.047
 const stone=shell(g,23.45,24.53,15.683,16.788,7.061,0xd5b87f,-PI/2)
 stone.scale.y=1.421
 for(let j=0;j<4;j++)for(let row=0;row<2;row++){
  decal(stone,'dryWall',(j-1.5)*3.879,1.76+row*3.35,.032,3.883,3.358)
 }
 for(const h of [3.576,6.855])box(stone,0,h,.067,15.724,.242,.235,sand)
 for(const x of [-6.323,-2.764,1.614,5.218]){
  windowFrame(stone,x,5.12,1.17,1.84,x>0?'verde':'apartment')
  if(x===-2.764)archDoor(stone,x,0,2.608,0x255e5b)
  else entrance(stone,x,1.172,x<0?umber:0x255e5b)
 }
 airConditioner(stone,-6.32,4.403)
 airConditioner(stone,-2.75,4.388)
 for(let j=0;j<13;j++)box(stone,(j-6)*1.198,7.037,.075,1.202,.136+.137*Math.sin(j*23)**2,.18,j%3?0xb7a078:0x99805b)
 antenna(stone,-3,7,-4.232)
 const coda=shell(g,23.364,35.988,7.309,16.718,10.097,0xc1ac8e,-PI/2)
 for(const x of [-2.006,1.514]){
  decal(coda,'verde',x,6.781,.073,1.342,2.287)
  decal(coda,'apartment',x,1.982,.073,1.313,2.928)
 }
 // I piccoli alberi, gli scooter e le auto visibili accanto al divieto.
 parkedCar(g,'berlina',20.189,14.177,PI/2,0xdfd7c8)
 parkedCar(g,'familiare',20.16,18.963,PI/2,0xa62421)
 parkedCar(g,'berlina',20.398,23.871,PI/2,0x29354a)
 for(const [x,z,r] of [[14.416,19.825,1.247],[14.932,22.406,1.116],[21.965,31.415,1.206]]){
  const tree=prop(g,'alberoViale',x,-.143,z)
  tree.scale.set(1.14*r,1.072*r,1.039*r)
  tree.rotation.y=z
  tube(g,x,-.071,z,.793,.172,0xa48d6d,.762,8)
  tube(g,x,.019,z,.676,.017,0x5c5131,.676,8)
 }
}
// SE, backs of the blocks on Via Roma. The Town Hall clock is in the
// gap along Via Vittorio, across the next intersection on Piazza Libertà.
function south(g){
 const casa=shell(g,-8.29,25.25,9.556,14.19,7.612,0xe4c4a8,PI)
 const attico=shell(g,-8.247,28.613,9.503,8.827,10.296,0xd4c0af,PI)
 for(const x of [-2.663,.011,2.668])decal(attico,'shutters',x,8.937,.081,1.073,1.505)
 for(const x of [-2.653,0,2.654]){
  windowFrame(casa,x,4.891,1.29,1.752,'verde')
  if(x===0)archDoor(casa,0,0,2.225,0xb18673)
  else windowFrame(casa,x,1.574,1.482,1.723,'shutters')
 }
 box(casa,0,3.714,.467,9.676,.153,1.181,lime)
 box(casa,0,3.919,1.012,9.664,.443,.113,0xe1bda6)
 antenna(casa,1.684,10.35,-4.442)
 // Sul lato di via Roma l'ortofoto include il perimetro dei balconi.
 // La parete dei piani alti è arretrata dentro quel perimetro. Resta
 // visibile la torre (25,27; 63,96) nello scorcio a lato della fontana.
 const terrace=shell(g,3.535,26.428,16.369,12.487,11.488,0xe0d5c9,PI)
 terrace.scale.x=.881
 const plinth=shell(g,11.732,26.82,1.899,11.527,3.125,0xc0ad95,PI)
 decal(plinth,'verde',.014,1.324,.114,1.27,2.52)
 const rise=shell(g,-1.119,30.655,4.984,4.478,14.638,0xcabea7,PI)
 decal(rise,'tapparella',1.22,13.33,.071,.717,.977)
 box(terrace,.14,11.358,.312,16.769,.197,.816,lime)
 for(const y of [3.061,5.882,8.704]){
  box(terrace,.439,y,.514,14.393,.236,1.142,alabaster)
  box(terrace,.439,y+.428,1.013,14.446,.733,.119,y>5?0xcbbfa6:0xe9e1d6)
  box(terrace,.439,y+.817,1.021,14.426,.057,.126,iron)
  for(const a of [-6.698,.419,7.581])box(terrace,a,y+.427,.573,.097,.832,.931,sand)
  for(const x of [-5.544,-1.51,2.608,6.054])windowFrame(terrace,x,y+1.231,1.448,2.161,x<2?'tapparella':'apartment')
  airConditioner(terrace,-6.726,y+2.108)
  airConditioner(terrace,4.221,y+2.052)
 }
 for(const x of [-4.731,-.937,2.787,6.681])entrance(terrace,x,1.777,0x695047,true)
 awning(terrace,2.381,2.827,8.934,0x356152)
 const side=add(terrace,new T.Group(),-8.19,0,-6.218)
 side.rotation.y=-PI/2
 for(const y of [1.681,4.53,7.269,10.196])for(const x of [-4.788,.24,5.212]){
  decal(side,y<2?'verde':'tapparella',x,y,.089,1.302,1.98)
 }
 // Piccolo collettore inclinato sopra la terrazza, visibile dalla fontana.
 box(terrace,-4.783,12.116,-1.942,2.119,1.433,.103,0x38545c).rotation.x=.729
 tube(terrace,-4.783,12.657,-2.415,.241,2.209,alabaster,.243,10).rotation.z=PI/2
 const tower=shell(g,30.946,54.218,17.719,17.422,11.82,0xdbbfbc,PI)
 const clock=add(tower,new T.Group(),5.681,0,-9.736)
 box(clock,0,13.749,0,4.665,4.018,4.922,0xe2c4b8)
 box(clock,0,15.702,0,4.942,.192,5.184,lime)
 for(const a of [0,PI/2,-PI/2]){
  const panel=add(clock,new T.Group())
  panel.rotation.y=a
  decal(panel,'campanile',0,14.093,a?2.36:2.487,1.733,1.734)
 }
 for(let j=0;j<4;j++)for(const y of [5.224,9.119])windowFrame(tower,(j-1.5)*4.19,y,1.443,2.31,'apartment')
 box(tower,0,7.139,.22,18.949,.239,.526,lime)
}
// Coarser context blocks, aligned with the next streets. No additional
// storefronts or transport destinations are assigned to these facades.
function outskirts(g){
 const entries=[
  [-43.884,-35.948,14.2,17.619,7.44,0],[-13.43,-62.12,28.24,13,6.97,0],[6.316,-62,12.44,18.21,7.76,0],
  [34.766,-47.81,23.03,13,6.58,0],[55.2,-28.617,20.18,13.07,8.55,-PI/2],
  [62.5,-17.688,21.21,16.368,11.098,-PI/2],[31.874,32.473,16.726,7.127,6.7,PI],[66.979,-34.2,9.986,14.671,8.454,0],
  [-24.4,33.316,14.19,6.53,7.476,PI],[-35.751,33.194,8.631,6.68,10.681,PI],[-42.812,33.146,5.56,6.75,4.67,PI],[-27.082,54.712,34.4,14.67,9.621,PI],
  [-36.825,-6.414,18.403,18.438,4.036,0],[-52.42,-6.46,13.31,18.549,7.122,0],
  [-24.762,-6.464,5.547,18.357,6.21,0],
  [-62.903,-6.35,12.42,11.253,6.426,0],[-75.445,-6.346,12.878,11.63,7.822,0],
  [-73.789,-17.817,7.342,7.61,6.537,0],[-86.58,-6.412,11.231,19.187,7.165,0],
  [-20.25,22.712,7.672,10.18,4.61,PI],[40.17,23.18,33.19,7.15,9.12,-PI/2],
  // In fondo a via Lincoln, oltre gli orti: fronti verso via Maccaferri
  // e retro delle case di via Roma. Sagome e quote dal SITR (v. dossier).
  [-47.6,33.05,4.05,6.82,4.72,PI],[-53.5,33.02,7.84,6.91,4.72,PI],
  [-62,32.9,9.22,7.08,6.33,PI],[-68.6,32.85,4.05,7.13,3.88,PI],
  [-72.8,32.81,4.42,7.14,6.82,PI],[-79.8,32.71,9.62,7.26,7.6,PI],
  [-89.94,32.62,10.71,7.39,7.09,PI],
  [-100.87,5.1,14.4,11.86,7.48,PI/2],[-101.2,15.52,7.48,13.07,6.17,PI/2],
  [-102.02,31.72,14.72,16.76,7.71,PI/2],[-105.81,-21.04,28.11,9.28,7.21,PI/2],
  [-115.89,-17.35,11.08,9.41,5.02,PI/2],[-118.95,.49,23.29,11.05,4.29,PI/2],
  // Oltre il capolinea, sul lato alto di via Molini.
  [-44.42,-63.18,27.23,14.08,10.17,0],[-25.12,-63.03,11.74,9.81,5.22,0],
  [-16.59,-62.91,8.35,13.41,11.19,0],
  // L'asse di via Zanardelli incrocia via Mazzini e arriva a piazza Garibaldi.
  [40.08,-23.48,33.18,7.43,5.03,-PI/2],[55.83,-12.39,10.32,7.22,9.19,-PI/2],
  [67.22,-12.03,11.05,7.91,15.88,-PI/2],
  [92.31,-10.97,23.66,11.12,9.22,-PI/2],[95.09,5.84,13.82,16.12,7.82,-PI/2],
  [96.2,16.08,8.36,9.38,5.28,-PI/2],[99.15,30.93,15.64,13.34,7.71,-PI/2],
  [112.6,32.51,17.42,17.88,9.83,-PI/2],[123.84,14.91,11.38,18.42,4.91,-PI/2],
  // Piazza Libertà e lo scorcio tra la casa comunale e via Roma.
  [64.28,54.24,18.22,29.3,9.24,PI],[35.5,72.09,23.83,16.37,10.11,PI],
  [-4.17,54.81,10.15,17.99,7.44,PI],
  [21.72,82.44,11.23,16.62,12.51,-PI/2],[21.81,110.52,18.75,19.1,5.21,-PI/2],
  [21.85,125.82,17.14,15.92,9.19,-PI/2],[21.73,156.24,21.32,15.66,9.21,-PI/2],
  [9.58,89.54,12.68,19.12,4.35,PI/2],[9.39,110.92,17.94,15.46,10.17,PI/2],
  [-124.46,-42.08,9.46,13.2,7.15,PI/2],[-121.48,-57.83,11.41,18.53,3.38,PI/2]
 ]
 for(const [j,[x,z,w,d,h,yaw]] of entries.entries()){
  const tone=[0xc9ac8e,0xd5cfb6,0xc4b49f,0x9b805f][j%4]
  const f=shell(g,x,z,w,d,h,tone,yaw)
  const n=Math.max(1,Math.floor(w/4.157))
  for(let k=0;k<n;k++){
   const p=(k-(n-1)*.5)*w/n
   for(let y=1.38;y<h-.97;y+=3.157)decal(f,(j+k)%3?'tapparella':'apartment',p,y,.138,1.336,y<2?2.628:1.814)
  }
  if(j%2&&Math.abs(x)<74)antenna(f,.579,h,-3.571)
  if(Math.abs(x)>62||z>94)continue
  // Windows along the return walls are visible down the intersecting streets.
  for(const s of sides){
   for(let z=1.668;z<d-1;z+=3.368){
    for(let y=1.493;y<h-.929;y+=3.022)decal(f,'apartment',s*(w*.5+.022),y,-z,1.113,1.646,s*PI/2)
   }
  }
 }
}
function houses(g,sign){
 north(g,sign)
 west(g)
 east(g)
 south(g)
 outskirts(g)
}

const asphalt=-.169,radius=.434
// Le ruote fanno parte della stessa mesh della carrozzeria in ambienti.glb.
// Isoliamo i dischi dentro i passaruota (raggio interno 46,4 cm) in coda
// agli indici. Le quattro viste condividono tutti i buffer della vernice.
function busWheels(vehicle){
 const wheels=[],bodies=[]
 for(const mesh of [...vehicle.children]){
  const geo=mesh.geometry,p=geo.attributes.position,index=geo.index.array
  const body=[],tyres=[[],[],[],[]]
  for(let i=0;i<index.length;i+=3){
   const j=index[i],x=p.getX(j)-BUS_STOP.x,z=p.getZ(j)-BUS_STOP.z
   const dx=x-(x<0?BUS_REAR:BUS_FRONT),dy=p.getY(j)-asphalt-radius
   const wheel=Math.abs(z)>.879 && dx*dx+dy*dy<.435**2
   const list=wheel?tyres[(x>0?2:0)+(z>0?1:0)]:body
   list.push(j,index[i+1],index[i+2])
  }
  if(body.length===index.length)continue
  index.set(body)
  let offset=body.length
  bodies.push({geo,count:offset})
  for(const [i,faces] of tyres.entries()){
   if(!faces.length)continue
   const front=i>=2,side=i%2?1:-1
   const x=BUS_STOP.x+(front?BUS_FRONT:BUS_REAR),y=asphalt+radius,z=BUS_STOP.z+side*BUS_HALF_TRACK
   const hub=add(vehicle,new T.Group(),x,y,z)
   index.set(faces,offset)
   const disc=new T.BufferGeometry()
   for(const [key,attr] of Object.entries(geo.attributes))disc.setAttribute(key,attr)
   disc.setIndex(geo.index)
   disc.setDrawRange(offset,faces.length)
   disc.boundingSphere=new T.Sphere(new T.Vector3(x,y,z),.46)
   offset+=faces.length
   const tyre=add(hub,new T.Mesh(disc,mesh.material),-x,-y,-z)
   tyre.receiveShadow=tyre.castShadow=true
   wheels.push({hub,front,side})
  }
  geo.index.needsUpdate=true
 }
 return b=>{
  // In sosta le ruote tornano nella stessa chiamata di disegno del telaio.
  for(const {geo,count} of bodies)geo.setDrawRange(0,b===BUS_STOP?Infinity:count)
  for(const {hub,front,side} of wheels){
   hub.visible=b!==BUS_STOP
   if(!hub.visible)continue
   const offset=side*BUS_HALF_TRACK
   const steer=front?Math.atan2((BUS_FRONT-BUS_REAR)*b.turn,1+offset*b.turn):0
   const metres=front?(side<0?b.left:b.right):b.travel+offset*b.yaw
   hub.rotation.set(0,steer,-metres/radius,'YXZ')
  }
 }
}

// Le due ante scorrono prima verso l'esterno e poi una davanti all'altra.
// Muoviamo solo i vertici dei quattro pannelli del GLB, lasciando fermi
// soglie, specchi e cartelli. Niente copie della carrozzeria o delle texture.
function busDoors(root,vehicle,batch){
 const doors=[[3.629,1.176],[-.71,1.266]],panels=[]
 const interior=new T.Group(),panel=new T.PlaneGeometry(1,1)
 const detail=(x,y,z,w,h,c)=>add(interior,new T.Mesh(panel,paint(c)),x,y,z).scale.set(w,h,1)
 for(const [x,w] of doors){
  // Finestrino opposto e schienali nella penombra dietro i corrimano.
  detail(x,1.784,1.152,w*.755,.849,0x243440)
  detail(x,2.079,1.156,w*.76,.033,0x101926)
  detail(x,1.785,1.156,.032,.855,0x101926)
  for(const s of sides)detail(x+s*w*.191,1.397,1.16,w*.318,.368,0x131e29)
  for(let i=0;i<3;i++){
   detail(x,.465+i*.161,1.153,w*(.86-i*.088),.063,0x353d40)
   detail(x,.493+i*.161,1.157,w*(.86-i*.088),.018,i?0x858787:0xc2a464)
  }
  for(const s of sides)detail(x+s*w*.354,1.445,1.169,.032,1.673,0xb59b57)
 }
 // Riutilizza la finitura già compilata per la carrozzeria anche all'apertura.
 batch(interior)
 for(const part of interior.children)part.castShadow=false
 root.add(interior)
 for(const mesh of vehicle.children){
  if(!mesh.isMesh)continue
  const p=mesh.geometry.attributes.position,vertices=[]
  for(let i=0;i<p.count;i++){
   const z=p.getZ(i)-BUS_STOP.z,y=p.getY(i)-asphalt,x=p.getX(i)-BUS_STOP.x
   // Le quattro superfici piane di autobus.py sono a 1149/52/54/56 mm.
   if(z<1.148||z>1.1561||Math.abs(z*1000-Math.round(z*1000))>.01)continue
   if(z>1.153&&(y<.375||y>2.42))continue
   for(const [center,w] of doors){
    if(Math.abs(x-center)>w*.47)continue
    const right=x>center
    vertices.push({i,x:p.getX(i),z:p.getZ(i),slide:w*(right?.982:.5),lift:right?.07:.035})
   }
  }
  if(vertices.length)panels.push({p,vertices})
 }
 return amount=>{
  const lift=Math.min(1,amount/.16),slide=Math.max(0,(amount-.16)/.84)
  interior.visible=slide>0
  for(const {p,vertices} of panels){
   for(const v of vertices){
    p.setX(v.i,v.x-v.slide*slide)
    p.setZ(v.i,v.z+v.lift*lift)
   }
   const start=vertices[0].i
   p.clearUpdateRanges()
   p.addUpdateRange(start*3,(vertices.at(-1).i-start+1)*3)
   p.needsUpdate=true
  }
 }
}

function serviceBus(g,batch){
 // Stessa finitura in coordinate mondo della piazza originale, poi si
 // riporta il perno al centro del veicolo senza spostarne la livrea.
 const vehicle=new T.Group()
 prop(vehicle,'bus',BUS_STOP.x,asphalt,BUS_STOP.z)
 batch(vehicle)
 const root=add(g,new T.Group(),BUS_STOP.x,asphalt,BUS_STOP.z)
 root.name='bus'
 add(root,vehicle,-BUS_STOP.x,-asphalt,-BUS_STOP.z)
 let turnWheels,openDoors,last=BUS_STOP,doors=0
 g.userData.animate=t=>{
  const b=busAt(t)
  const open=b===BUS_STOP?busDoorsAt(t):0
  if(open!==doors){
   openDoors??=busDoors(root,vehicle,batch)
   openDoors(open)
   doors=open
  }
  if(b===last)return
  last=b
  root.visible=!!b
  if(!b)return
  root.position.set(b.x,asphalt,b.z)
  root.rotation.y=b.yaw
  if(b!==BUS_STOP)turnWheels??=busWheels(vehicle)
  turnWheels?.(b)
 }
}
export function piazzaSetting(g,level,sign){
 const steps=prepareSquare(g,level,sign)
 let item
 do item=steps.next();while(!item.done)
 return item.value
}
export function* prepareSquare(g,level,sign){
 streets(g,level)
 yield
 houses(g,sign)
 yield
 furniture(g,level,sign)
 return batch=>serviceBus(g,batch)
}
