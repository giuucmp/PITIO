import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {reactions} from '../src/reactions.js'
import {TeamGame} from '../net/team-game.js'
import {Game} from '../src/game.js'
import {levels} from '../src/world.js'
import {applyInventory,inventory,motion,readMotion} from '../src/packets.js'
import {performer} from './attori-strumenti.js'

function room(t){
 let wall=5000
 t.mock.method(performance,'now',()=>wall)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera()
 const visual=reactions(scene)
 const net={epoch:1,paused:false,offline:false,mode:'game',lastFrame:wall}
 const h={id:'barbara',x:0,z:0,level:0,fx:16}
 const game={s:{time:20,heroes:[h],enemies:[]},net,playing:true,player:h}
 let stamp=20
 function frame(elapsed,packet,remaining){
  wall=5000+1000*elapsed
  if(packet!=null){
   game.s.time=packet
   net.lastFrame=wall
  }
  if(remaining!=null)h.fx=remaining
  const server=game.s.time
  const dt=Math.max(.001,Math.min(.2,server-stamp))
  stamp=server
  const state=visual.frame(server,dt,game,camera)
  return {time:state.time,delta:state.delta,fx:state.effect(h)}
 }
 return {net,h,game,frame}
}

test('I pacchetti a 12 Hz non bloccano né fanno scattare i gesti su schermi a 60 e 120 Hz',t=>{
 const {frame,h,game}=room(t)
 for(const fps of [60,120]){
  let last
  for(let f=0;f<=2*fps;f++){
   const age=Math.floor(f*12/fps)/12
   const stamp=20+age
   const remaining=Math.ceil((16-age)*10)/10
   const next=frame(f/fps,f%(fps/12)?null:stamp,remaining)
   if(last){
    const step=next.time-last.time
    assert.ok(step>.45/fps&&step<1.53/fps,'passo visivo '+step+' s a '+fps+' Hz')
    const phase=last.fx-next.fx
    assert.ok(phase>.35/fps&&phase<1.65/fps,'scatto del gesto di '+phase+' s')
    assert.ok(Math.abs(next.delta-step)<.00001)
   }
   assert.equal(h.fx,remaining)
   assert.equal(game.s.time,stamp)
   last=next
  }
 }
})

test('La distanza percorsa dal pilota tra i pacchetti entra davvero nella falcata',t=>{
 const {frame}=room(t),{person,joint}=performer('giuseppe')
 const feet=[joint('piedeL'),joint('piedeR')],point=new T.Vector3()
 let grounded=0,peak=0,previous
 for(let f=0;f<=120;f++){
  const out=frame(f/60,f%5===0?20+f/60:null)
  person.position.z=f*3.72/60
  person.pose(out.time,true)
  const pair=feet.map(foot=>foot.getWorldPosition(point).clone())
  if(f>25)for(const [i,p] of pair.entries()){
   peak=Math.max(peak,p.y)
   if(p.y<.096&&Math.abs(p.z-previous[i].z)<.003)grounded++
  }
  previous=pair
 }
 assert.ok(peak>.25&&grounded>17,'corsa spezzata fra aggiornamenti di rete')
})

test('La breve predizione locale durante un buco di rete non lascia le gambe ancorate dietro il pilota',t=>{
 const {frame,h}=room(t)
 const {person,joint}=performer(h.id)
 const hips=person.children[0],sole=joint('piedeR'),v=new T.Vector3()
 let stopped,still,signal
 for(let f=0;f<=120;f++){
  // Online.tick interrompe la predizione a 450 ms. Il tempo dei gesti
  // si ferma prima, dopo due mancati pacchetti a 12 Hz.
  const moving=f<=87
  const out=frame(f/60,f<=60&&f%5===0?20+f/60:null)
  if(moving)person.position.z+=3.72/60
  person.pose(out.time,moving,out.fx)
  sole.getWorldPosition(v)
  if(!out.delta&&f>60)signal??=out
  if(signal)assert.deepEqual(out,signal)
  assert.ok(hips.position.y>-.22,'il corpo affonda a '+hips.position.y+' m')
  assert.ok(Math.abs(person.position.z-v.z)<.62,'piede fuori portata')
  if(!moving){
   stopped??=v.clone()
   still??=hips.position.clone()
   assert.ok(stopped.distanceTo(v)<.00001)
   assert.ok(still.distanceTo(hips.position)<.00001)
  }
 }
 assert.ok(signal&&stopped)
})

test('Pausa, disconnessione e stanza silenziosa fermano il corpo e il potere',t=>{
 const {frame,net}=room(t)
 frame(0,20,16)
 frame(.1,20.1,15.9)
 const last=frame(.132)
 net.paused=true
 for(const elapsed of [.17,.24,1,6]){
  const frozen=frame(elapsed)
  assert.equal(frozen.time,last.time)
  assert.equal(frozen.fx,last.fx)
  assert.equal(frozen.delta,0)
 }
 net.paused=false
 const awake=frame(6.018,20.12,15.9)
 assert.ok(awake.time>=last.time&&awake.time-last.time<.05)
 net.offline=true
 const offline=frame(12)
 assert.deepEqual(offline,{...awake,delta:0})
 net.offline=false
 const restored=frame(12.1,26.2,9.8)
 assert.equal(restored.time,26.2)
 assert.equal(restored.fx,9.8)
 let stop
 for(let i=1;i<=180;i++){
  const next=frame(12.1+i/60)
  assert.ok(next.time>=26.2&&next.time<26.41)
  if(i===90)stop=next
  if(i>90)assert.deepEqual(next,stop)
 }
})

test('Il cambio di scalo, il ripristino e il ritorno in singolo ripartono dal tempo del gioco',t=>{
 const {frame,net,game,h}=room(t)
 frame(0,20)
 frame(.05)
 h.level=3
 net.epoch++
 assert.deepEqual(frame(.066,2850,0),{time:2850,delta:0,fx:0})
 frame(.115)
 assert.deepEqual(frame(.131,72,8),{time:72,delta:0,fx:8})
 game.net=null
 assert.deepEqual(frame(.17,72.05,7.982),{time:72.05,delta:72.05-72,fx:7.982})
})

test('Al rientro 21,5 s residui distinguono il lancio normale dall’esca prolungata già a terra',()=>{
 for(const extended of [false,true]){
  const host=new TeamGame(levels),local=new Game(levels)
  host.setRoster(['kate','giuseppe'])
  const actor=host.focus('kate')
  if(extended)host.s.notes=['n1','n2','n3','n4']
  host.power()
  host.cooldowns(extended?8.5:.5)
  applyInventory(local,inventory(host))
  readMotion(local,motion(host,actor,true),'kate')
  const h=local.player,{person,joint}=performer(h.id)
  assert.equal(h.fx,21.5)
  assert.equal(local.s.decoy.ttl,h.fx)
  person.pose(120,false,h.fx,false,false,local.s.notes.length>=4)
  assert.equal(person.userData.throwing,!extended)
  assert.equal(joint('arancina').visible,!extended)
 }
})
