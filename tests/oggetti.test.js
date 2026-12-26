import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game.js'
import {levels} from '../src/world.js'
import {shoulderPose,focusAmount} from '../src/view.js'
import {hitObject} from '../src/touch-pick.js'

test('Due oggetti a portata: il tocco sul pezzo prevale sul foglio e scade allontanandosi',()=>{
 const g=new Game(levels)
 Object.assign(g.player,{x:-36.5,z:5.8})
 assert.equal(g.near().id,'n4')
 assert.equal(g.pointAt('p2'),true)
 assert.equal(g.near().id,'p2')
 assert.equal(g.pointAt('p1'),false)
 assert.equal(g.near().id,'p2')
 assert.equal(g.interaction().kind,'light')
 g.toggleLight()
 g.interact()
 assert.equal(g.near().id,'n4')
 assert.equal(g.s.pieces.length,1)
 assert.equal(g.s.notes.length,0)
 assert.equal(g.pointAt('p2'),false)
})
test('Il tocco non attraversa porte o pareti, non scavalca i requisiti e non cambia i comandi dei ripari',()=>{
 const g=new Game(levels)
 Object.assign(g.player,{x:-36.5,z:5.8})
 assert.ok(g.pointAt('p2'))
 Object.assign(g.player,{x:-36.5,z:3.1})
 assert.equal(g.pointAt('p2'),false)
 assert.equal(g.near(),null)
 Object.assign(g.player,{x:-36.5,z:5.8})
 assert.equal(g.near().id,'n4')
 g.s.hidden=true
 assert.equal(g.pointAt('p2'),false)
 assert.equal(g.interaction().kind,'exit')
})
test('Il bersaglio deve essere davanti alla lente e nel cerchio toccato. Prevale quello sotto il polpastrello',()=>{
 const marks=[
  {id:'x',x:200,y:175,r:18,z:2},
  {id:'y',x:205,y:194,r:18,z:1},
  {id:'z',x:201,y:176,r:19,z:-1}
 ]
 assert.equal(hitObject(marks,201,176)?.id,'x')
 assert.equal(hitObject(marks,202,190)?.id,'y')
 assert.equal(hitObject(marks,101,176),null)
})
test('L’inquadratura lascia sul lato il corpo, senza alzare la camera o forzare l’orientamento',()=>{
 const level={w:50,d:50,walls:[]},p={x:0,z:0},view={yaw:0,pitch:.175}
 const t={x:0,z:-1.6}
 assert.equal(focusAmount(p,null,view),0)
 assert.equal(focusAmount(p,t,{...view,yaw:Math.PI}),0)
 assert.equal(focusAmount(p,{...t,z:-4},view),0)
 for(const ratio of [.46,1,1.9,2.4]){
  const pose=focus=>shoulderPose(p,level,view,ratio,false,()=>4,4,1,focus)
  const screen=q=>q.x/q.z-q.x/(q.z+1.6)
  const before=pose(0),after=pose(focusAmount(p,t,view))
  assert.ok(screen(after)>screen(before)*1.5)
  assert.equal(after.yaw,before.yaw)
  assert.ok(after.y<=2.12)
  assert.ok(after.pitch<.4)
 }
})

test('Il piccolo richiamo sul comando distingue sinistra, destra e dietro, e tace a simbolo visibile',async()=>{
 const {offscreenHeading}=await import('../src/touch-pick.js')
 const g=new Game(levels)
 Object.assign(g.player,{x:15,z:3.58})
 const aim=(yaw,shown=[])=>offscreenHeading(g,{yaw},shown)
 assert.equal(aim(0),null)
 assert.ok(aim(-Math.PI/2)>1.5)
 assert.ok(aim(Math.PI/2)<-1.5)
 assert.ok(Math.abs(aim(Math.PI))>3)
 assert.equal(aim(Math.PI,[{id:'p1'}]),null)
 g.s.hidden=true
 assert.equal(aim(Math.PI),null)
})


test('Il server accetta lo stesso limite visibile inviato in centimetri, senza ampliare la presa oltre 1,95 m arrotondati',async()=>{
 const {TeamGame}=await import('../net/team-game.js')
 const {motion,readMotion}=await import('../src/packets.js')
 const server=new TeamGame(levels),local=new Game(levels)
 server.setRoster(['giuseppe','barbara'])
 const p=server.focus('giuseppe')
 for(const [x,allowed] of [[16.946,true],[16.954,true],[16.956,false],[16.96,false]]){
  Object.assign(p,{x,z:2,level:0})
  readMotion(local,motion(server,p,true),p.id)
  assert.equal(local.near()?.id==='p1',allowed,'client a '+x)
  assert.equal(server.near()?.id==='p1',allowed,'server a '+x)
 }
})

