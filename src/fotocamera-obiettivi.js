import {Box3,BufferGeometry,Matrix4,Mesh,Ray,Raycaster,Vector3} from 'three'
import {BUS_STOP,BUS_ARRIVAL} from './bus.js'
import {windRose} from './intarsio.js'
import {views} from './piazza-views.js'
import {levels,clock} from './world.js'

export const goal=4
export const prize='Occhio di mare'

// Coordinate delle superfici nelle mesh di architecture e piazza. Dopo XYZ
// l'eventuale normale XZ esclude il retro di una scritta o di un manifesto.
// Più esemplari dello stesso disegno valgono sempre un solo timbro.
const both=[-1,1]
const vehicles=levels[1].walls.filter(p=>p.kind==='van'||p.kind==='truck')
function logos(filter){
 return vehicles.filter(filter).flatMap(({x,z,d,kind})=>{
  const truck=kind==='truck',centre=x+Math.sign(x)*(truck?1.315:1.21)
  return both.map(s=>[centre,truck?2.002:1.49,z+s*d*(truck?1.27/2.99:1.101/2.676),0,s])
 })
}
const boats=levels[2].walls.filter(p=>p.kind==='boat'&&p.x<0)
export const subjects=[
 {level:0,id:'oblo',title:'Un mare rotondo',clue:'Nella 07, tra le tende rosse, il mare è racchiuso in un cerchio d’ottone.',
  spots:[[3.55,1.83,-3.75,0,1]],size:.67},
 {level:0,id:'linosa',title:'Isola di fuoco',clue:'Guarda verso l’uscita della 07. Sul manifesto di Linosa c’è un vulcano.',
  spots:[[3.5,1.75,3.754,0,-1]],size:.71},
 {level:0,id:'piano',title:'Notturno a poppa',clue:'Al piano bar, oltre il salone di poppa, punta sui tasti bianchi e neri.',
  spots:[[-51.97,.91,-2.46,0,1]],size:.93,depth:.34},
 {level:0,id:'arancine',title:'Dieci per viaggio',clue:'Al bar di prua cerca il vassoio sotto la lampada. Kate le ha contate tutte.',
  spots:[[50.844,1.16,-2.64,0,1]],size:.76,depth:.22},
 {level:1,id:'pelagie',title:'Mare su ruote',clue:'I primi due furgoni in fondo alle scale portano una nave dipinta sul fianco.',
  spots:logos(p=>p.kind==='van'&&Math.abs(p.x)<14),size:1.29},
 {level:1,id:'targa',title:'Cifre sospette',clue:'Fra le auto di fronte alle scale leggi la targa con lo zoom. Ti ricorda qualcosa?',
  spots:both.map(s=>[s*2.988,.381,-4,-s,0]),size:.33,depth:.12},
 {level:1,id:'agrumi',title:'Profumo di Ribera',clue:'Sui mezzi più lunghi cerca due arance con le foglie verdi.',
  spots:logos(p=>p.kind==='truck'?p.x>0:Math.abs(p.x)>14),size:1.54},
 {level:1,id:'gelo',title:'Sotto zero',clue:'Accendi la torcia prima di aprire Foto. Nella cella frigo di poppa cerca le tre ventole.',
  spots:[[-52,3,5.18,0,-1]],size:1.38,dark:true,depth:.19},
 {level:2,id:'camini',title:'I gemelli',clue:'Sopra le griglie di poppa si alzano due fumaioli. Allontanati e guarda in alto.',
  spots:both.map(s=>[-8+s*1.45,5.53,.21]),size:1.89,depth:1.18},
 {level:2,id:'scialuppa',title:'Salvataggio 02',clue:'Vicino alle scialuppe di poppa cerca il numero 02 sullo scafo.',
  spots:boats.flatMap(({x,z,d})=>both.map(s=>[x-.051*Math.sign(z),.657,z-.038*Math.sign(z)+s*d*.469,0,s])),size:1.07,depth:.17},
 {level:2,id:'faro',title:'Luce di coda',clue:'Oltre la ringhiera di poppa si accende un fanale a righe bianche e rosse.',
  spots:[[-55.25,2.77,-1.82]],size:1.36,depth:.51,sample:.15},
 {level:2,id:'plancia',title:'Agli ordini',clue:'In fondo a prua, sopra i vetri, cerca la scritta PLANCIA.',
  spots:[[54.079,2.915,-4.6,-1,0]],size:1.12,depth:.25},
 {level:3,id:'rosa',title:'Otto venti',clue:'Nel grande cerchio di pietra verso via Roma guarda a terra. Fai tre passi indietro.',
  spots:[[windRose.x,.006,windRose.z]],size:.81,depth:.04},
 {level:3,id:'fontana',title:'Vela di pietra',clue:'Al centro della piazza, inquadra la sagoma chiara sopra la vasca della fontana.',
  spots:[[.635,2.42,-17.07]],size:1.75,depth:.95},
 {level:3,id:'fermata',title:'Ultima corsa',clue:'Sotto le palme del capolinea alza lo sguardo verso la palina del bus.',
  spots:[[6.667,2.654,-21.219]],size:.54,depth:.13},
 {level:3,id:'autobus',title:'Andata e ritorno',clue:'Oltre la fontana cerca il bus arancione. Se lo perdi, torna alle '+clock(BUS_ARRIVAL)+'.',
  spots:[[BUS_STOP.x,1.36,BUS_STOP.z]],size:3.26,moving:true},
 {level:3,id:'ceramiche',title:'Fatte a mano',clue:'Dal capolinea guarda la bottega gialla oltre la strada. Cerca i vasi in vetrina.',
  spots:[[-5.424,1.595,-35.308,0,1]],size:1.05,vantage:[5.15,-22.15]},
 {level:3,id:'torre',title:'L’ora dell’isola',clue:'Dalla fontana guarda in alto verso via Roma. Usa lo zoom per trovare l’orologio fra i tetti.',
  spots:[[25.265,14.093,61.467,0,-1]],size:2.41,depth:.21,
  vantage:[views.orologio.pose[0],views.orologio.pose[2]]}
]

// La guida facoltativa non assegna il timbro. Per i soggetti fuori dalla
// piazza conduce alla posizione da cui si vedono, poi orienta lo sguardo.
export function guideTo(subject,player,view,shot){
 let best=Infinity,turn=0,tilt=0,text='',spots=subject.spots
 if(subject.moving){
  const bus=shot.scene.getObjectByName('bus')
  if(!bus?.visible)return {text:'Il bus torna alle '+clock(BUS_ARRIVAL),angle:null}
  spots=[[bus.position.x,1.36,bus.position.z]]
 }
 if(subject.vantage){
  const [x,z]=subject.vantage
  if(Math.hypot(x-player.x,z-player.z)>1.85){
   spots=[[x,shot.camera.position.y,z]]
   text='Punto di vista'
  }
 }
 for(const [x,y,z] of spots){
  const dx=x-player.x,dz=z-player.z,d=Math.hypot(dx,dz)
  if(d>=best)continue
  best=d
  turn=Math.atan2(dx,-dz)-view.yaw
  tilt=Math.atan2(shot.camera.position.y-y,d)-view.pitch
 }
 const tolerance=.16/(view.zoom||1)
 if(!text&&Math.cos(turn)>Math.cos(tolerance)&&Math.abs(tilt)>tolerance){
  if(tilt<0)return {angle:-Math.PI/2,text:'Alza l’obiettivo'}
  return {angle:Math.PI/2,text:'Abbassa l’obiettivo'}
 }
 return {angle:turn-Math.PI/2,text:(text||subject.title)+' · '+Math.round(best)+' m'}
}

// Le sagome degli attori usano perni nascosti e un lotto di vertici
// spostati dalla GPU. Per i raggi servono le geometrie sui perni veri.
function surfaces(scene,camera){
 const meshes=[]
 scene.updateMatrixWorld()
 scene.traverseVisible(o=>{
  if(!o.isMesh||o.geometry.attributes.joint||o.material.visible===false||
     o.material.transparent&&o.material.opacity<.65||o.material.depthTest===false)return
  if(!o.layers.test(camera.layers)&&!(o.layers.mask===0&&o.name.includes('_')))return
  meshes.push(o)
 })
 return meshes
}

// Il renderer riunisce in poche mesh l'intero quartiere. Scorrere tutte
// le facce a ogni raggio costa più del mirino. Raggruppiamo solo i triangoli
// statici contigui per ingombro, senza copiare vertici né toccare il drawRange
// della scena. Le porte e i passanti restano sulle geometrie animate.
const blocks=new WeakMap()
function batches(o){
 if(blocks.has(o))return blocks.get(o)
 const {index,attributes:{position}}=o.geometry
 const count=index?.count??position.count,chunk=3*64
 const segment=new BufferGeometry().setAttribute('position',position).setIndex(index)
 const proxy=new Mesh(segment,o.material),v=new Vector3(),boxes=[]
 for(let i=0;i<count;i+=chunk){
  const box=new Box3(),end=Math.min(i+chunk,count)
  for(let j=i;j<end;j++)box.expandByPoint(v.fromBufferAttribute(position,index?index.getX(j):j))
  boxes.push(box)
 }
 const local=new Ray(),inv=new Matrix4()
 const cast=(ray,hits)=>{
  proxy.matrixWorld.copy(o.matrixWorld)
  local.copy(ray.ray).applyMatrix4(inv.copy(o.matrixWorld).invert())
  for(let i=0;i<boxes.length;i++){
   if(!local.intersectsBox(boxes[i]))continue
   segment.setDrawRange(i*chunk,chunk)
   proxy.raycast(ray,hits)
  }
 }
 blocks.set(o,cast)
 return cast
}

export function createFocus(){
 const ray=new Raycaster(),eye=new Vector3(),point=new Vector3(),screen=new Vector3(),dir=new Vector3()
 const side=new Vector3(),sample=new Vector3(),hits=[]
 function visible(meshes,p,{bus,subject}){
  const span=bus?6:subject.depth??.075
  const distance=dir.subVectors(p,eye).length()
  ray.set(eye,dir.normalize());ray.far=distance+span
  hits.length=0
  for(const o of meshes){
   if(o.parent?.name.startsWith('Scena • ')&&o.geometry.attributes.position.count>2000&&
      !o.isInstancedMesh&&!Array.isArray(o.material))batches(o)(ray,hits)
   else o.raycast(ray,hits)
  }
  let first
  for(const hit of hits)if(!first||hit.distance<first.distance)first=hit
  if(!first)return false
  if(!bus)return first.distance>=distance-span
  for(let node=first.object;node;node=node.parent)if(node===bus)return true
  return false
 }
 return function focus({scene,camera,torch,thermal},level,zoom=1){
  camera.updateWorldMatrix(true,false)
  eye.setFromMatrixPosition(camera.matrixWorld)
  const candidates=[],aspect=camera.aspect
  for(const s of subjects){
   if(s.level!==level)continue
   const bus=s.moving?scene.getObjectByName('bus'):null
   if(s.moving&&!bus?.visible)continue
   bus?.updateWorldMatrix(true,false)
   for(const [x,y,z,nx=0,nz=0] of s.spots){
    if(bus)point.set(0,y,0).applyMatrix4(bus.matrixWorld)
    else point.set(x,y,z)
    dir.subVectors(eye,point)
    if((nx||nz)&&dir.x*nx+dir.z*nz<.48*Math.hypot(dir.x,dir.z))continue
    screen.copy(point).applyMatrix4(camera.matrixWorldInverse)
    const depth=-screen.z
    if(depth<=camera.near||depth>camera.far)continue
    const scale=s.size*camera.projectionMatrix.elements[5]/(depth*Math.min(1,aspect))
    if(scale<.058||scale>3)continue
    screen.applyMatrix4(camera.projectionMatrix)
    if(Math.abs(screen.x)>.75||Math.abs(screen.y)>.75)continue
    const offset=Math.hypot(screen.x*aspect,screen.y)/Math.min(1,aspect)
    if(offset>.75)continue
    const help=s.dark&&!torch&&!thermal?'Serve la torcia':
     scale<.14?zoom<3?'Prova lo zoom':'Avvicinati':
     scale>1.18?zoom>1?'Riduci lo zoom':'Fai un passo indietro':
     offset>.315?'Centra il soggetto':''
    candidates.push({subject:s,point:point.clone(),nx,nz,bus,help,locked:!help,offset})
   }
  }
  if(!candidates.length)return null
  candidates.sort((a,b)=>Number(b.locked)-Number(a.locked)||a.offset-b.offset)
  const meshes=surfaces(scene,camera)
  ray.near=camera.near
  ray.camera=camera
  for(const candidate of candidates){
   const {point:p,nx,nz,subject}=candidate
   if(!visible(meshes,p,candidate))continue
   // Oltre al centro deve essere leggibile almeno un lato. Un singolo
   // pixel fra le sbarre di una ringhiera non sblocca il soggetto.
   if(nx||nz)side.set(nz,0,-nx)
   else side.set(eye.z-p.z,0,p.x-eye.x).normalize()
   const radius=subject.sample??subject.size*.27
   if(visible(meshes,sample.copy(p).addScaledVector(side,radius),candidate)||
      visible(meshes,sample.copy(p).addScaledVector(side,-radius),candidate))return candidate
  }
  return null
 }
}
