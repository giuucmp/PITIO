import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Vector3} from 'three'
import {cliente} from '../src/clienti.js'
import {levels} from '../src/world.js'
import {Game,LAMPEDUSA} from '../src/game.js'
import {TeamGame} from '../net/team-game.js'
import {inventory,motion,applyInventory,readMotion} from '../src/packets.js'

// I perni vengono dai sei modelli distribuiti. In Node si possono testare
// le articolazioni senza caricare le immagini o inizializzare WebGL.
const file=readFileSync(new URL('../public/models/cast.glb',import.meta.url))
const {nodes}=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)))
const joints=new Map(nodes.map(n=>[n.name,n]))
function figure(index){
 const name=index?'civile'+(index+1):'civile'
 const actor=new Group(),model=new Group(),parts={}
 model.name=name
 actor.add(model)
 for(const key of ['busto','testa','braccioL','braccioR','avambraccioL','avambraccioR']){
  const p=parts[key]=new Group()
  p.name=name+'_'+key
  p.position.fromArray(joints.get(p.name).translation)
  const parent=key.startsWith('avambraccio')?parts['braccio'+key.at(-1)]:model
  parent.add(p)
 }
 for(const p of [parts.testa,parts.braccioL,parts.braccioR])parts.busto.attach(p)
 const list=Object.values(parts)
 actor.pose=()=>{for(const p of list)p.rotation.set(0,0,0)}
 const hand=side=>parts.busto.worldToLocal(parts['avambraccio'+side]
  .localToWorld(new Vector3(side==='L'?.024:-.024,-.301,.089)))
 const pose=()=>[...actor.position,actor.rotation.y,...list.flatMap(p=>p.quaternion.toArray())]
 return {actor,head:parts.testa.rotation,hand,pose}
}
function game(Type=Game){
 const g=new Type(levels)
 g.s.pieces=Array.from({length:15},(_,i)=>'p'+(i+1))
 g.s.time=LAMPEDUSA
 g.arrive()
 return g
}
function stand(h,item,x=0,z=1.43){
 Object.assign(h,{x:item.x+x,z:item.z+z,level:3})
}
function setup(i,g=game()){
 const rig=figure(i),item=g.clients[i]
 const draw=cliente(rig.actor,item)
 function frame(t){
  g.s.time=LAMPEDUSA+t
  draw(g.s.time,g,g.offer(item.id))
 }
 return {...rig,item,frame,g}
}
const distance=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))

test('Ogni cliente riposa e ascolta in modo diverso, ignora chi è lontano e resta raggiungibile',()=>{
 const poses=new Set(),listening=new Set()
 for(let i=0;i<6;i++){
  const a=setup(i),b=setup(i)
  stand(a.g.player,a.item,-12,-12)
  stand(b.g.player,b.item,12,12)
  for(let f=0;f<=120;f++){
   a.frame(f/30);b.frame(f/30)
   assert.deepEqual(a.pose(),b.pose())
   assert.ok(a.pose().every(Number.isFinite))
  }
  poses.add(a.pose().slice(4).join())
  stand(a.g.player,a.item)
  for(let f=121;f<=178;f++)a.frame(f/30)
  assert.ok(distance(a.actor.rotation.y,0)<.06,a.item.label+' deve rivolgersi al giocatore')
  assert.equal(a.g.near().id,a.item.id)
  assert.equal(a.g.interaction().kind,'buyer')
  listening.add([...a.hand('L'),...a.hand('R')].map(v=>v.toFixed(2)).join())
  const before=structuredClone(a.g.s)
  a.frame(178/30)
  assert.deepEqual(a.g.s,before)
 }
 assert.equal(poses.size,6)
 assert.equal(listening.size,6)
})

test('Solo chi ha il contratto richiama, poi torna in posa senza accumulare rotazioni',()=>{
 const a=setup(1),b=setup(1)
 for(const f of [a,b])stand(f.g.player,f.item)
 b.g.s.order.done=true
 for(let f=0;f<=38;f++){a.frame(f/60);b.frame(f/60)}
 assert.ok(a.hand('R').y>.55)
 assert.ok(b.hand('R').y<.245)
 const frozen=a.pose()
 for(let i=0;i<20;i++)a.frame(38/60)
 assert.deepEqual(a.pose(),frozen)
 for(let f=39;f<=132;f++)a.frame(f/60)
 assert.ok(a.hand('R').y<.245)
})

test('Accordo e rifiuto dopo la chiusura del pannello, senza il mezzo giro istantaneo',()=>{
 const yes=setup(1),no=setup(3)
 for(const f of [yes,no]){
  stand(f.g.player,f.item)
  for(let i=0;i<=36;i++)f.frame(i/60)
  const prior=f.pose()
  const bid=f.g.offer(f.item.id)
  assert.equal(f.g.trade(f===yes?bid.floor:90,bid.quote).kind,f===yes?'sold':'rejected')
  f.frame(.6)
  assert.deepEqual(f.pose(),prior,'Alla conferma il gioco può ancora avere l’orologio fermo')
 }
 const shakes=[]
 for(let i=1;i<=180;i++){
  for(const f of [yes,no]){
   const yaw=f.actor.rotation.y
   f.frame((i+36)/60)
   assert.ok(distance(yaw,f.actor.rotation.y)<.053)
  }
  if(i===11)assert.ok(yes.head.x>.23,'Manca il cenno del capo')
  if(i>=14&&i<=53)shakes.push(no.head.y)
  if(i===44){
   assert.ok(yes.hand('R').y>.54)
   assert.ok(no.hand('L').x>.44&&no.hand('R').x<-.44)
  }
 }
 assert.ok(Math.max(...shakes)-Math.min(...shakes)>.54)
 for(const f of [yes,no]){
  assert.ok(distance(f.actor.rotation.y,0)>.79)
  assert.equal(f.g.interaction().kind,'wait')
 }
})

test('Da osservatore il saluto è rivolto a chi ha venduto anche con due affari nello stesso pacchetto',()=>{
 const team=game(TeamGame),local=game()
 team.setRoster(['giuseppe','barbara','miky'])
 local.occupied=id=>team.occupied(id)
 const {item,frame,actor,hand}=setup(1,local)
 const viewer=team.focus('giuseppe')
 stand(viewer,item,1,0)
 stand(team.focus('barbara'),item)
 stand(team.focus('miky'),team.clients[0])
 function sync(){
  team.stash()
  applyInventory(local,structuredClone(inventory(team)))
  readMotion(local,motion(team,viewer,true),'giuseppe')
 }
 sync()
 frame(0)
 assert.ok(distance(actor.rotation.y,Math.PI/2)<.01)
 for(const id of ['barbara','miky']){
  team.focus(id)
  assert.equal(team.trade(10).kind,'sold')
 }
 sync()
 assert.equal(local.s.active,'giuseppe')
 assert.equal(local.s.deals[0].hero,'barbara')
 assert.equal(local.s.deals[1].hero,'miky')
 for(let i=0;i<24;i++)frame(i/30)
 assert.ok(distance(actor.rotation.y,0)<.12)
 assert.ok(hand('R').y>.5)
})

test('Un rilancio veloce passa dalla controfferta al saluto senza uno scatto del braccio',()=>{
 const a=setup(1)
 const {g,item}=a
 stand(g.player,item)
 a.frame(0)
 const first=g.offer(item.id)
 assert.equal(g.trade(first.max,first.quote).kind,'counter')
 for(let i=0;i<17;i++)a.frame(i/30)
 assert.ok(a.hand('L').z>.4)
 assert.equal(g.interaction().kind,'buyer')
 const second=g.offer(item.id),before=a.pose()
 assert.equal(g.trade(second.floor,second.quote).kind,'sold')
 a.frame(16/30)
 assert.deepEqual(a.pose(),before)
 for(let i=17;i<40;i++)a.frame(i/30)
 assert.ok(a.hand('R').y>.5)
 assert.equal(g.interaction().kind,'wait')
})

test('Ai due offerenti senza scontrino il cliente risponde al centro del gruppo',()=>{
 const g=game(TeamGame)
 g.setRoster(['giuseppe','barbara'])
 const a=setup(3,g)
 stand(g.focus('giuseppe'),a.item,-1.08,.97)
 stand(g.focus('barbara'),a.item,1.08,.97)
 a.frame(0)
 assert.equal(g.trade(90).kind,'rejected')
 for(let i=0;i<26;i++)a.frame(i/30)
 assert.ok(distance(a.actor.rotation.y,0)<.1)
 assert.ok(a.hand('L').x>.44)
})

test('Il passo di cortesia resta continuo anche attraversando il centro del cliente',()=>{
 const {actor,g,item,frame}=setup(4)
 stand(g.player,item,-1.62,0)
 frame(0)
 for(let i=1;i<=60;i++){
  const last=actor.position.clone(),yaw=actor.rotation.y
  stand(g.player,item,-1.62+i*.054,0)
  frame(i/60)
  assert.ok(actor.position.distanceTo(last)<.046)
  assert.ok(distance(actor.rotation.y,yaw)<.053)
  assert.ok(actor.position.length()<.95)
  const gap=Math.hypot(g.player.x-item.x-actor.position.x,g.player.z-item.z-actor.position.z)
  assert.ok(gap>.48,'I due corpi si sovrappongono a '+gap.toFixed(2)+' m')
  assert.equal(g.near().id,item.id)
 }
})

test('Una ripresa durante il tempo di attesa non ripete la vendita e lascia libero il cliente quando scade',()=>{
 const g=game(),item=g.clients[0]
 stand(g.player,item)
 assert.equal(g.trade(10).kind,'sold')
 const {frame,hand,actor}=setup(0,g)
 for(let i=0;i<60;i++){
  frame(i/30)
  assert.ok(hand('R').y<.39,'La vendita è avvenuta prima del rientro')
 }
 assert.equal(g.interaction().kind,'wait')
 for(let i=0;i<60;i++)frame(80+i/30)
 assert.ok(distance(actor.rotation.y,0)<.1)
 assert.equal(g.interaction().kind,'buyer')
 assert.equal(g.s.deals.length,1)
})
