import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Group,Vector3,Matrix4,Texture} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import {Game,LAMPEDUSA} from '../src/game.js'
import {levels} from '../src/world.js'
import {cliente} from '../src/clienti.js'
import {actor,models} from '../src/graphics.js'
import {TeamGame} from '../net/team-game.js'
import {HEROES,inventory,motion,applyInventory,readMotion} from '../src/packets.js'

const glb=readFileSync(new URL('../public/models/clienti.glb',import.meta.url))
const {nodes}=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)))
const joints=new Map(nodes.map(n=>[n.name,n]))
const loader=new GLTFLoader().register(()=>({name:'senzaFinestra',loadTexture:async()=>new Texture()}))
const {scene}=await loader.parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'')
for(const model of scene.children)models[model.name]=model
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function setup(i,angle=0,distance=1.38){
 const game=new Game(levels),s=game.s
 s.pieces=Array.from({length:15},(_,j)=>'p'+(j+1))
 s.time=LAMPEDUSA
 game.arrive()
 const item=game.clients[i],hero=game.player
 hero.x=item.x+distance*Math.sin(angle)
 hero.z=item.z+distance*Math.cos(angle)
 const root=new Group(),model=new Group(),parts=[]
 root.add(model)
 root.scale.setScalar(i===4?.87:1)
 model.name='cliente'+i
 const get=key=>model.getObjectByName(model.name+'_'+key)
 for(const name of ['busto','testa','braccioL','braccioR','avambraccioL','avambraccioR']){
  const part=new Group()
  part.name=model.name+'_'+name
  part.position.fromArray(joints.get(part.name).translation)
  const parent=name.startsWith('avambraccio')?get('braccio'+name.at(-1)):model
  parent.add(part)
  parts.push(part)
 }
 for(const key of ['testa','braccioL','braccioR'])get('busto').attach(get(key))
 root.pose=(time,moving)=>{
  for(const p of parts)p.rotation.set(0,0,0)
  root.userData.moving=moving
 }
 const animate=cliente(root,item),head=get('testa').rotation
 const wrist=side=>get('busto').worldToLocal(get('avambraccio'+side)
  .localToWorld(new Vector3(side==='L'?.024:-.024,-.301,.089)))
 const frame=t=>{
  s.time=LAMPEDUSA+t
  animate(s.time,game,game.offer(item.id))
  return {x:item.x+root.position.x,z:item.z+root.position.z}
 }
 frame(0)
 return {game,s,hero,item,root,head,wrist,frame}
}

test('Salvo fugge dopo accordo e rifiuto, torna senza attraversare arredi o spostare il contratto',()=>{
 for(const yes of [true,false])for(const a of [-1.57,-.8,0,.54,1.3,1.91,2.4,3.14]){
  const {root,frame,game,item,hero}=setup(0,a,1.2)
  const before=structuredClone(item),from=frame(.3)
  const offer=game.offer(item.id)
  assert.equal(game.trade(yes?offer.floor:90,offer.quote).kind,yes?'sold':'rejected')
  let last=from,farthest=0,running=0,nearest=10
  for(let i=0;i<600;i++){
   const pos=frame(.3+i/60),step=d(pos,last)
   assert.ok(step<.093,'Salto di '+step+' m')
   assert.ok(game.nav[3].open(pos.x,pos.z))
   assert.ok(game.nav[3].clear(last,pos,.325))
   if(root.userData.moving&&step>.052)running++
   if(d(pos,before)>farthest)farthest=d(pos,before)
   nearest=Math.min(nearest,d(pos,hero))
   last=pos
  }
  assert.ok(farthest>5.7,'È rimasto fermo')
  assert.ok(running>55)
  assert.ok(nearest>.56,'Attraversa il giocatore')
  assert.ok(d(last,before)<.04)
  assert.deepEqual(item,before)
  assert.equal(game.offer(item.id).wait,yes?71:16)
  frame(.3+(yes?80:25))
  assert.equal(game.interaction().kind,'buyer')
 }
})

test('Un rilancio è ancora una trattativa, la fuga non si ripete al ripristino',()=>{
 const {game,item,frame,root}=setup(0)
 const offer=game.offer(item.id)
 assert.equal(game.trade(offer.max,offer.quote).kind,'counter')
 for(let f=0;f<120;f++){
  frame(f/30)
  assert.ok(root.position.length()<.05)
 }
 assert.equal(game.trade(10).kind,'sold')
 frame(4)
 const pos=frame(6.5)
 assert.ok(d(pos,item)>2)
 for(let f=0;f<8;f++)assert.deepEqual(frame(6.5),pos)
 game.s=structuredClone(game.s)
 assert.ok(d(frame(6.6),item)<.06)
})

test('Se occupo il posto di Salvo durante lo scatto, rientra al mio fianco',()=>{
 for(let i=0;i<8;i++){
  const {game,item,frame,hero}=setup(0)
  game.trade(10)
  const a=i*Math.PI/4
  let prev=frame(0)
  for(let n=1;n<590;n++){
   if(n===180){
    hero.x=item.x+.31*Math.sin(a)
    hero.z=item.z+.31*Math.cos(a)
   }
   const pos=frame(n/60)
   assert.ok(d(pos,hero)>.55,'I due corpi si attraversano a '+(n/60).toFixed(2)+' s')
   assert.ok(game.nav[3].clear(prev,pos,.33))
   assert.ok(d(pos,prev)<.095)
   prev=pos
  }
  assert.ok(d(prev,item)<.96)
  hero.z=item.z+1.6
  for(let f=590;f<670;f++)prev=frame(f/60)
  assert.ok(d(prev,item)<.02)
 }
})

test('La stessa fuga sui quattro client anche se nella piazza si chiudono due trattative insieme',()=>{
 for(const price of [10,90]){
  const team=new TeamGame(levels)
  team.setRoster(HEROES)
  team.s.pieces=Array.from({length:15},(_,j)=>'p'+(j+1))
  team.s.time=LAMPEDUSA
  team.arrive()
  const [salvo,sergio]=team.clients
  const clients=HEROES.map((id,i)=>{
   const visitor=team.focus(id),item=id==='miky'?sergio:salvo
   Object.assign(visitor,{x:item.x+[1.27,2.1,0,-.8][i],z:item.z+[.44,1.3,1.32,1.17][i]})
   const {game,frame}=setup(0)
   game.occupied=hero=>team.occupied(hero)
   const update=()=>{
    team.stash()
    applyInventory(game,structuredClone(inventory(team)))
    readMotion(game,motion(team,visitor,true),id)
   }
   return {game,frame,update,id}
  })
  for(const client of clients){
   client.update()
   for(let f=0;f<=24;f++)client.frame(f/30)
  }
  team.s.time+=.8
  team.focus('miky')
  assert.equal(team.trade(10).kind,'sold')
  team.focus('kate')
  assert.equal(team.trade(price).kind,price===10?'sold':'rejected')
  for(const c of clients)c.update()
  for(let f=0;f<250;f++){
   const positions=clients.map(c=>c.frame(.8+f/30))
   for(const p of positions)assert.ok(d(p,positions[0])<.001)
   if(f===100)assert.ok(d(positions[0],salvo)>6)
  }
  for(const {game,id} of clients){
   assert.equal(game.s.active,id)
   assert.equal(game.s.sold,price===10?2:1)
   assert.equal(game.s.cash,team.s.cash)
  }
 }
})

test('Il cuore e il cartoncino seguono busto e polso senza lasciare copie nella scena',()=>{
 for(const [index,name,parent] of [[2,'cuoricino','busto'],[3,'diavolina','avambraccioR']]){
  const {root,frame}=setup(index)
  const shown=new Set()
  let samples=0
  for(let i=0;i<420;i++){
   frame(i/30)
   root.traverse(o=>{
    if(o.name===name&&o.visible){
     samples++;shown.add(o)
     assert.ok(o.parent.name.endsWith('_'+parent))
     assert.ok(o.position.toArray().every(Number.isFinite))
    }
   })
  }
  assert.equal(shown.size,1)
  assert.ok(samples>30)
 }
})

test('Sergio si distrae, Il Nano agita il pugno e il custanchiolo ride',()=>{
 const s=setup(1),nano=setup(4),c=setup(5)
 const yaw=[],fist=[],roll=[]
 for(let i=0;i<360;i++){
  const t=i/30
  s.frame(t);nano.frame(t);c.frame(t)
  yaw.push(s.head.y)
  fist.push(nano.wrist('R').y)
  roll.push(c.head.x)
 }
 assert.ok(Math.max(...yaw)-Math.min(...yaw)>.44)
 assert.ok(fist.filter(y=>y>.4).length>65)
 assert.ok(Math.max(...roll)-Math.min(...roll)>.28)
})

test('Un cliente già in movimento passa al saluto senza scatti di testa e mani',()=>{
 for(let i=0;i<6;i++)for(const wait of [.5,1,2.5,4,6.5]){
  const {game,item,hero,wrist,head,frame}=setup(i,0,6)
  game.s.order=null
  let l,r,yaw
  for(let f=0;f<250;f++){
   hero.z=item.z+Math.max(1.35,6-f*.042)
   frame(wait+f/60)
   const nextL=wrist('L'),nextR=wrist('R')
   if(f>2){
    const step=Math.max(l.distanceTo(nextL),r.distanceTo(nextR))
    assert.ok(step<.115,item.label+' spostamento in un fotogramma '+step.toFixed(3)+' m')
    assert.ok(Math.abs(head.y-yaw)<.12,item.label+' rotazione troppo rapida')
   }
   l=nextL;r=nextR;yaw=head.y
  }
 }
})

function inScena(i,heading=0){
 const {game,item}=setup(i,heading)
 game.s.order=null
 const body=actor(new Group(),'cliente'+i,0,0)
 const draw=cliente(body,item)
 const frame=t=>{
  game.s.time=LAMPEDUSA+t
  draw(game.s.time,game,game.offer(item.id))
  body.updateMatrixWorld(true)
 }
 return {body,frame,game,item}
}

test('La mano di Pepè tiene la confezione senza attraversare la scritta, anche alla risposta',()=>{
 const vertex=new Vector3(),relative=new Matrix4()
 for(const price of [0,10,90]){
  const {body,frame,game}=inScena(3)
  const pack=body.getObjectByName('diavolina')
  const hand=pack.parent,points=hand.geometry.attributes.position
  pack.geometry.computeBoundingBox()
  const box=pack.geometry.boundingBox
  let samples=0
  for(let n=0;n<345;n++){
   if(n===93&&price)game.trade(price)
   frame(n/60)
   if(!pack.visible||pack.scale.x<.99)continue
   samples++
   relative.copy(pack.matrixWorld).invert().multiply(hand.matrixWorld)
   let margin=Infinity,grip=Infinity
   for(let j=0;j<points.count;j++){
    vertex.fromBufferAttribute(points,j)
    if(vertex.y>-.196)continue
    vertex.applyMatrix4(relative)
    grip=Math.min(grip,box.distanceToPoint(vertex))
    if(vertex.x>box.min.x+.005&&vertex.x<box.max.x-.005&&
       vertex.y>box.min.y+.005&&vertex.y<box.max.y-.005){
     margin=Math.min(margin,box.max.z-vertex.z)
    }
   }
   assert.ok(margin>.001,'Dita sull’etichetta al fotogramma '+n)
   assert.ok(grip<.003,'Scatola a '+(grip*1000).toFixed(2)+' mm dalle dita')
  }
  assert.ok(samples>120)
 }
})

test('Appoggio delle scarpe di Salvo durante lo scatto e la frenata a 24 fotogrammi al secondo',()=>{
 const vertex=new Vector3()
 for(let i=0;i<8;i++){
  const {body,frame,game}=inScena(0,i*Math.PI/4)
  const feet=['L','R'].map(s=>body.getObjectByName('cliente0_piede'+s))
  for(let n=0;n<211;n++){
   if(n===15)game.trade(i%2?10:90)
   frame(n/24)
   let contact=Infinity
   for(const foot of feet){
    const points=foot.geometry.attributes.position
    for(let j=0;j<points.count;j++)contact=Math.min(contact,vertex.fromBufferAttribute(points,j).applyMatrix4(foot.matrixWorld).y)
   }
   assert.ok(contact>-.003&&contact<.035,'Altezza delle suole '+contact)
  }
 }
})

