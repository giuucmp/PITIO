import test from 'node:test'
import assert from 'node:assert/strict'
import {levels,objects,darkRoomAt,darkRooms} from '../src/world.js'
import {Game} from '../src/game.js'
import {moveWithView,castCamera,shoulderPose,updateView} from '../src/view.js'

test('Muoversi segue la direzione dello sguardo e il passo furtivo',()=>{
 for (const [yaw,forward,right] of [[0,[0,-1],[1,0]],[Math.PI/2,[1,0],[0,1]],[Math.PI,[0,1],[-1,0]]]){
  for (const [x,z,dir] of [[0,-1,forward],[1,0,right]]){
   const v=moveWithView({x,z,sneak:true},yaw)
   assert(v.sneak&&Math.abs(v.x-dir[0])<1e-6&&Math.abs(v.z-dir[1])<1e-6)
  }
 }
})
test('Il trascinamento non permette mai una visuale zenitale',()=>{
 const v={yaw:0,pitch:.16}
 updateView(v,Math.PI,12)
 assert(Math.abs(Math.cos(v.yaw)+1)<.001)
 assert(v.pitch<.6)
 updateView(v,0,-12)
 assert(v.pitch>-.5)
})
test('La telecamera si ferma prima dei muri e non incastra il giocatore',()=>{
 const box={x:0,z:1.6,w:12,d:.3,kind:'wall'}
 const level={w:12,d:6,walls:[box]}
 const from={x:0,y:1.5,z:0},to={x:0,y:1.95,z:2.5}
 const t=castCamera(level,from,to,()=>3.2)
 assert(t>.37&&t<.58)
 assert.equal(castCamera(level,from,to,()=>.9),1)
 for(const aspect of [.46,1,2.1])for(const x of [0,5.69]){
  for(let n=0;n<36;n++){
   const v=shoulderPose({x,z:0},level,{yaw:n*Math.PI/18,pitch:.16},aspect,false,()=>3.2)
   assert(v.z<1.46&&Math.abs(v.x)<6&&Math.abs(v.z)<3)
   assert(v.y>1.3&&v.y<2.4)
  }
 }
})
test('Le tre stanze al buio hanno porte agibili e pacchi da illuminare',()=>{
 const g=new Game(levels)
 assert.equal(darkRooms.length,3)
 for(const i of ['p2','p7','p13']){
  const obj=objects[i],r=darkRoomAt(obj)
  assert(obj.dark&&r&&r.level===obj.level)
  assert.equal(darkRoomAt({...obj,level:2}),null)
  for(const d of r.doors){
   const nav=g.nav[r.level]
   assert(nav.open(d.x,d.z))
   assert(nav.path(d,obj).length>0)
  }
 }
 assert.equal(darkRoomAt({level:0,x:0,z:0}),null)
})
test('Buio e torcia incidono sulla vista delle guardie, il fiuto rimane attivo',()=>{
 const g=new Game(levels),hero=g.player
 Object.assign(hero,{level:0,x:-36,z:7})
 const e={...g.s.enemies[0],x:-32,z:7,yaw:-Math.PI/2,level:0,kind:'carabiniere',pause:1}
 const nav=g.nav[0]
 g.watch(e,hero,nav,.1,false,false)
 assert.equal(e.alert,0)
 g.toggleLight()
 e.yaw=-Math.PI/2
 g.watch(e,hero,nav,.1,false,false)
 assert(e.alert>0)
 e.kind='cane';e.alert=0;e.range=5.5
 g.toggleLight()
 g.watch(e,hero,nav,.1,false,false)
 assert(e.alert>0)
})

test('Le due salite mantengono il personaggio visibile e le porte restano sopra la testa',async()=>{
 const {climbPose}=await import('../src/view.js')
 const {obstacleHeight}=await import('../src/architecture.js')
 for(const obj of [objects.p6,objects.p10]){
  const pose=climbPose(obj,levels[obj.level],2.1,obstacleHeight)
  assert(pose.distance>2.38)
  assert.equal(pose.firstPerson,false)
 }
 const v=shoulderPose({x:-36.5,z:5.5},levels[0],{yaw:Math.PI,pitch:.52},.47,false,obstacleHeight)
 assert(v.y<2.2)
})
test('Il vecchio checkpoint conserva il bottino e riposiziona gli attori dentro una nuova paratia',()=>{
 const g=new Game(levels)
 g.s.time=1920;g.s.pieces=['p1'];g.arrive()
 Object.assign(g.save.heroes[0],{x:-34,z:4.25})
 Object.assign(g.save.enemies[0],{x:-34,z:4.25})
 const restored=new Game(levels,JSON.parse(JSON.stringify(g.save)))
 assert.equal(restored.s.time,1920)
 assert.deepEqual(restored.s.pieces,['p1'])
 for(const obj of [restored.player,restored.s.enemies[0]])assert(restored.nav[0].open(obj.x,obj.z))
})
