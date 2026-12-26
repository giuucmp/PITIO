import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {heroes,performer} from './attori-strumenti.js'
import {reactions} from '../src/reactions.js'
import {droppedBait} from '../src/graphics.js'

function stage(id){
 const actor=performer(id)
 const {joint}=actor,body=joint('busto')
 const hand=side=>body.worldToLocal(joint('avambraccio'+side)
  .localToWorld(new T.Vector3(side==='L'?.024:-.024,-.301,.089)))
 const local=name=>body.worldToLocal(joint(name).getWorldPosition(new T.Vector3()))
 return {...actor,hand,local,head:joint('testa'),body}
}

test('Durante una sosta ognuno interagisce con i propri accessori senza far scorrere i piedi',()=>{
 const p=new T.Vector3()
 for(const id of heroes){
  const {frame,hand,local,head}=stage(id)
  let near=Infinity,slides=0
  for(let i=0;i<=16*24;i++){
   slides+=frame(i/24).slip
   const right=hand('R')
   if(id==='barbara')near=Math.min(near,right.distanceTo(p.set(-.132,.59,.054)))
   if(id==='miky')near=Math.min(near,right.distanceTo(p.set(0,.381,.148)))
   if(id==='giuseppe'&&head.rotation.x>.17)near=Math.min(near,hand('L').distanceTo(local('ulefone')))
   if(id==='kate'&&head.rotation.x>.12)near=Math.min(near,right.distanceTo(local('vassoio')))
  }
  assert.ok(near<(id==='kate'?.177:.094),id+' resta immobile durante tutta la sosta')
  assert.ok(slides<.005,id+' scivola durante la sosta')
 }
})

test('Barbara porta la mano al viso, lancia il bacio e saluta con due colpi di polso',()=>{
 const {frame,hand,head,joint}=stage('barbara')
 const pt=new T.Vector3(),v=new T.Vector3()
 let lips=Infinity,reach=0,right=-Infinity,left=Infinity,toe=0,hipL=0,hipR=0
 for(let f=0;f<=4.6*60;f++){
  const t=f/60
  const {sway,shoes}=frame(t,0,0,false,16-t)
  const palm=hand('R')
  if(t>1&&t<1.5)lips=Math.min(lips,palm.distanceTo(pt.set(0,head.position.y+.045,.113)))
  if(t>1.5&&t<2.1)reach=Math.max(reach,palm.z)
  if(t>2&&t<2.78){left=Math.min(left,palm.x);right=Math.max(right,palm.x)}
  for(const s of ['L','R'])toe=Math.max(toe,-joint('piede'+s).getWorldDirection(v).y)
  hipL=Math.max(hipL,sway);hipR=Math.min(hipR,sway)
  assert.ok(shoes.some(s=>s.planted),'senza sostegno durante la riverenza')
 }
 assert.ok(lips<.086&&reach>.462,'bacio interrotto')
 assert.ok(right-left>.119,'manca il saluto laterale')
 assert.ok(toe>.18&&hipL-hipR>.066,'la riverenza non trasferisce il peso')
})

test('Giuseppe sorregge il telefono a due mani e segue con la testa la scansione a infrarossi',()=>{
 const {frame,hand,local,head,joint}=stage('giuseppe')
 const phone=joint('ulefone')
 const v=new T.Vector3()
 let support=0,high=-Infinity,low=Infinity,loss=0
 for(let i=0;i<5*60;i++){
  const t=i/60
  frame(t,0,0,false,24-t)
  if(t<.75)continue
  if(hand('L').distanceTo(local('ulefone'))<.109)support++
  const direction=phone.getWorldDirection(v).x
  low=Math.min(low,direction);high=Math.max(high,direction)
  loss=Math.max(loss,Math.abs(head.getWorldDirection(v).x-direction))
 }
 assert.ok(support>130,'seconda mano lontana dal telefono')
 assert.ok(high-low>.352,'la termica resta fissa')
 assert.ok(loss<.35,'mira e sguardo divergenti')
})

test('Miky indica la spilla, disegna la salita del Bitcoin e apre le braccia per concludere',()=>{
 const {frame,hand}=stage('miky')
 let pin=Infinity,top=-Infinity,bottom=Infinity,left=Infinity,right=-Infinity,spread=0
 const p=new T.Vector3()
 for(let i=0;i<5.4*60;i++){
  const t=i/60
  frame(t,0,0,false,14-t)
  const r=hand('R')
  if(t<.85)pin=Math.min(pin,r.distanceTo(p.set(.077,.34,.15)))
  if(t>.85&&t<2.6){
   bottom=Math.min(bottom,r.y);top=Math.max(top,r.y)
   right=Math.max(right,r.x);left=Math.min(left,r.x)
  }
  if(t>2.65)spread=Math.max(spread,hand('L').x-r.x)
 }
 assert.ok(pin<.089,'spilla ignorata')
 assert.ok(top-bottom>.294&&right-left>.294,'gesto del grafico troppo piccolo')
 assert.ok(spread>.758,'la spiegazione non si apre al pubblico')
})

test('L’arancina lascia il vassoio, sale dopo il rilascio e ricade nel punto della distrazione',()=>{
 for(const seconds of [22,30])for(const fps of [20,30,60]){
  const {frame,joint,person}=stage('kate')
  const snack=joint('arancina'),v=new T.Vector3()
  let center,top=0,last,visible=false,starts=0
  for(let i=0;i<=fps*2;i++){
   const t=i/fps
   frame(t,1.48,0,true,seconds-t)
   if(!visible&&person.userData.throwing)starts++
   visible=person.userData.throwing
   if(visible)last=snack.getWorldPosition(v).clone()
   if(t>=.62&&t<.67&&center==null)center=last.y
   if(t>.69&&t<.97)top=Math.max(top,last.y)
  }
  assert.equal(starts,1)
  assert.ok(top-center>.04,'il pezzo cade senza essere lanciato')
  assert.ok(Math.hypot(last.x,last.z)<.142,'esca distante dal punto di partenza')
  assert.equal(snack.visible,false)
  assert.equal(visible,false)
 }
})

test('Barbara e Miky seguono la guardia distratta sul loro ponte anche quando cambia lato',()=>{
 const camera=new T.PerspectiveCamera(),p=new T.Vector3()
 for(const id of ['barbara','miky']){
  const {frame,head,person,joint}=stage(id)
  const rx=reactions(person.parent)
  let last
  for(let f=0;f<=120;f++){
   const t=f/60,side=f<60?-1:1,fx=(id==='barbara'?16:14)-t
   const h=Object.freeze({id,x:0,z:0,level:0,fx})
   const guard=Object.freeze({kind:'carabiniere',x:side*2,z:1.324,level:0,diverted:id})
   const enemies=[{...guard,x:-side*.12,level:1},{...guard,x:-side*4},guard]
   const game={s:{heroes:[h],enemies}}
   frame(t,0,0,false,fx)
   const ankle=joint('piedeL').getWorldPosition(new T.Vector3())
   rx.frame(t,1/60,game,camera)
   rx.hero(person,h,0)
   const gaze=head.getWorldDirection(p).x
   if(f===59||f===120)assert.ok(gaze*side>.446,'lo sguardo di '+id+' non raggiunge la guardia')
   if(last!=null)assert.ok(Math.abs(gaze-last)<.278,'scatto al cambio di direzione')
   last=gaze
   assert.ok(ankle.distanceTo(joint('piedeL').getWorldPosition(p))<.0001)
  }
 }
})

test('L’ultimo fotogramma del lancio si raccorda alla stessa arancina a terra',()=>{
 const {frame,joint}=stage('kate')
 const piece=joint('arancina'),p=new T.Vector3(),up=new T.Vector3()
 for(let i=0;i<120;i++)frame(i/100,0,0,false,22-i/100)
 const last=piece.getWorldPosition(p).clone()
 assert.ok(last.y<.078,'il pezzo sparisce sopra il pavimento')
 up.set(0,1,0).applyQuaternion(piece.getWorldQuaternion(new T.Quaternion()))
 assert.ok(up.y>.965,'rotazione interrotta al contatto')
 const floor=droppedBait(new T.Scene())
 assert.notEqual(floor,piece)
 assert.equal(floor.geometry,piece.geometry)
 assert.equal(floor.material.map,piece.material.map)
 assert.ok(floor.getWorldPosition(p).distanceTo(last)<.036)
 const level=new T.Box3().setFromObject(floor,true).min.y
 assert.ok(level>=0&&level<.004,'l’arancina non poggia sul ponte')
 frame(1.21,0,0,false,20.79)
 assert.ok(!piece.visible&&floor.visible)
})

test('La corsa fra due pacchetti non sposta il punto di caduta comunicato dal server',()=>{
 const camera=new T.PerspectiveCamera(),p=new T.Vector3()
 for(const delay of [.1,.79,1.19]){
  const {person,joint}=stage('kate'),piece=joint('arancina')
  const rx=reactions(person.parent)
  const decoy=Object.freeze({level:1,x:4.15,z:-3.24,ttl:22-delay})
  const h={id:'kate',level:1,x:decoy.x,z:decoy.z}
  const game={s:{heroes:[h],enemies:[],decoy}}
  for(let f=Math.round(delay*100);f<120;f++){
   const time=f/100
   h.fx=22-time
   rx.frame(time,.01,game,camera)
   person.position.set(h.x+time*2.7,0,h.z-time*2.56)
   person.pose(time,true,h.fx)
   rx.hero(person,h,0)
  }
  const {x,z}=piece.getWorldPosition(p)
  assert.ok(Math.hypot(x-decoy.x,z-decoy.z)<.06,'esca fuori bersaglio dopo '+delay+' s')
 }
})

test('Se Kate cambia ponte durante il lancio l’esca resta sul ponte di partenza',()=>{
 const {person,joint}=stage('kate'),piece=joint('arancina')
 const rx=reactions(person.parent),camera=new T.PerspectiveCamera()
 const decoy=Object.freeze({level:0,x:0,z:0,ttl:22})
 const h={id:'kate',level:0,x:0,z:0},game={s:{heroes:[h],enemies:[],decoy}}
 for(let i=0;i<35;i++){
  const t=i/30
  h.fx=22-t
  if(i===18){h.level=1;person.position.set(45,0,-8)}
  rx.frame(t,1/30,game,camera)
  person.pose(t,false,h.fx)
  rx.hero(person,h,0)
  assert.equal(!!person.userData.throwing,h.level===0)
  assert.equal(piece.visible,h.level===0)
 }
 person.pose(23,false,0)
 assert.equal(piece.visible,true)
})

test('Un bagliore caldo rende leggibile l’esca sul ponte senza un nuovo gruppo di effetti',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),fx=reactions(scene)
 const piece=droppedBait(scene),count=scene.children.length
 const layer=scene.getObjectByName('Reazioni')
 camera.position.set(1,1.08,2)
 let on=0
 for(let f=0;f<=120;f++){
  fx.frame(f/30,1/30,{s:{heroes:[],enemies:[]}},camera)
  fx.bait(piece)
  if(layer.visible){
   assert.ok(layer.geometry.drawRange.count<=48)
   on++
  }
 }
 assert.ok(on>6&&on<100,'il bagliore deve lasciare visibile la panatura')
 assert.equal(scene.children.length,count)
})

test('Nel saluto Barbara alza le dita, Miky offre la spiegazione a palmi aperti',()=>{
 const local=new T.Quaternion(),arm=new T.Quaternion(),p=new T.Vector3()
 const {frame,joint,body}=stage('barbara')
 let vertical=0
 for(let f=0;f<=160;f++){
  const t=f/60
  frame(t,0,0,false,16-t)
  if(t>2.12&&t<2.66){
   local.copy(body.getWorldQuaternion(local)).invert().multiply(joint('avambraccioR').getWorldQuaternion(arm))
   if(p.set(0,-1,0).applyQuaternion(local).y>.841)vertical++
  }
 }
 assert.ok(vertical>19,'le dita puntano in avanti anziché verso l’alto')
 const pitch=stage('miky')
 pitch.frame(3.12,0,0,false,10.88)
 for(const side of ['L','R']){
  pitch.joint('avambraccio'+side).getWorldQuaternion(arm)
  assert.ok(p.set(side==='L'?-1:1,0,0).applyQuaternion(arm).y>.48,'palmo di Miky chiuso in basso')
 }
})
