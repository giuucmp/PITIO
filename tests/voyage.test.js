import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA,END,bathroomElapsed,WC_DURATION,watchingBathroom} from '../src/game.js'
import {levels,objects} from '../src/world.js'
function game(n,time=67){
 const g=new Game(levels)
 g.s.time=time
 for(let i=1;i<=n;i++)g.collectPiece(objects['p'+i])
 g.events.length=0
 return g
}
test('Con sette pezzi non si anticipa il viaggio',()=>{
 const g=game(7)
 assert.equal(g.sail(),false)
 assert.equal(g.s.time,67)
 assert.equal(g.save,null)
})
test('Con otto pezzi si va direttamente in piazza da qualsiasi ponte',()=>{
 for(const t of [5,LINOSA-2,LINOSA,LINOSA+1,LAMPEDUSA-1]){
  const g=game(8,t)
  g.regroup(2)
  g.call('kate')
  g.power()
  assert.equal(g.sail(),true)
  assert.equal(g.s.phase,'market')
  assert.equal(g.s.time,LAMPEDUSA)
  assert.equal(g.player.level,3)
  assert.equal(g.player.id,'kate')
  assert.equal(g.s.decoy,null)
  assert.equal(g.stock,8)
  assert.equal(g.save.time,LAMPEDUSA)
  if(t<LINOSA){
   assert.equal(g.linosa.time,LINOSA)
   assert.equal(g.linosa.pieces.length,8)
   assert.equal(g.linosa.phase,'ship')
  }
  assert.equal(g.events.filter(e=>e.type==='checkpoint').length,1)
  assert.equal(g.sail(),false)
  assert.equal(END-g.s.time,720)
 }
})
test('A otto si può anche scegliere solo Linosa',()=>{
 const g=game(8)
 assert.equal(g.sail(LINOSA),true)
 assert.equal(g.s.time,LINOSA)
 assert.equal(g.s.phase,'ship')
 assert.equal(g.sail(LINOSA),false)
 g.sail()
 assert.equal(g.linosa.time,LINOSA)
})
test('La gag dello stanzino si attiva una sola volta e non dà un pezzo fantasma',()=>{
 const g=game(0)
 Object.assign(g.player,{x:-8.8,z:-7.7})
 assert.equal(g.near().id,'wc')
 g.interact()
 assert.equal(g.s.wc.hero,g.player.id)
 assert.equal(g.near(),null)
 g.interact()
 assert.equal(g.events.filter(e=>e.type==='wc').length,1)
 assert.equal(g.stock,0)
})

test('Schiferio rimane visibile per una scena sola e lo scalo non riavvia le battute',()=>{
 for(const when of [LINOSA,LAMPEDUSA]){
  const g=game(8,when-.4)
  g.regroup(0,-8.8,-7.7)
  assert.equal(bathroomElapsed(g.s),null)
  g.interact()
  assert.equal(bathroomElapsed(g.s),0)
  assert.ok(watchingBathroom(g.s,'giuseppe'))
  assert.ok(!watchingBathroom(g.s,'miky'))
  g.tick(.2)
  assert.ok(Math.abs(bathroomElapsed(g.s)-.2)<.00001)
  g.tick(.2)
  assert.equal(g.save.time,when)
  for(const s of [g.s,g.save,new Game(levels,g.save).s]){
   assert.ok(s.wc)
   assert.equal(watchingBathroom(s),false)
   assert.ok(bathroomElapsed(s)>=WC_DURATION)
  }
 }
 const atLinosa=game(8,LINOSA)
 atLinosa.regroup(0,-8.8,-7.7)
 atLinosa.interact()
 assert.equal(bathroomElapsed(atLinosa.s),0)
 atLinosa.tick(9.5)
 assert.ok(watchingBathroom(atLinosa.s))
 atLinosa.tick(.2)
 assert.equal(watchingBathroom(atLinosa.s),false)
})
