import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA,END} from '../src/game.js'
import {levels} from '../src/world.js'

function shift(t=0){
 const g=new Game(levels)
 g.s.time=t
 g.changeShift()
 g.s.jobStep=g.job.total
 return g
}
test('L’attesa si sblocca dopo la staffetta e solo al riparo',()=>{
 const g=new Game(levels)
 assert.equal(g.nextBreak,null)
 assert.equal(g.advanceBreak(240),false)
 g.s.jobStep=g.job.total
 g.regroup(0,-11,0)
 assert.equal(g.nextBreak.ready,false)
 assert.equal(g.advanceBreak(240),false)
 g.s.hidden=true
 assert.equal(g.nextBreak.kind,'turno')
 assert.equal(g.nextBreak.ready,true)
 assert.equal(g.advanceBreak(480),false)
 assert.equal(g.advanceBreak('240'),false)
 const score=g.score
 assert.ok(g.advanceBreak(240))
 assert.equal(g.s.time,240)
 assert.equal(g.s.turn,1)
 assert.equal(g.s.jobStep,0)
 assert.ok(g.s.hidden)
 assert.equal(g.nextBreak,null)
 assert.equal(g.advanceBreak(240),false)
 assert.equal(g.score,score)
 assert.deepEqual(g.s.pieces,[])
})
test('Il turno successivo lascia avanzare ronda e ricarica senza saltare gli scali',()=>{
 const g=shift(274)
 g.power()
 assert.ok(g.player.fx)
 const before=JSON.stringify(g.s.enemies)
 assert.ok(g.advanceBreak(480))
 assert.equal(g.player.fx,0)
 assert.equal(g.player.cd,0)
 assert.notEqual(JSON.stringify(g.s.enemies),before)
 assert.equal(g.save,null)
 for(const t of [LINOSA-200,LINOSA-.2,LAMPEDUSA-60,LAMPEDUSA-.1]){
  const h=shift(t)
  assert.equal(h.nextBreak,null)
  assert.equal(h.advanceBreak(t<LINOSA?LINOSA:LAMPEDUSA),false)
  assert.equal(h.s.time,t)
 }
})
test('Dopo il bonus cambia il contratto. Nessun incasso extra e nessun salto del finale',()=>{
 const g=shift()
 for(let n=1;n<=15;n++)g.collectPiece({id:'p'+n})
 g.sail()
 assert.equal(g.nextBreak,null)
 for(let slot=0;slot<12;slot++){
  const id=g.contract.id,client=g.clients.find(c=>c.id===id)
  const offer=g.offer(id)
  Object.assign(g.player,{x:client.x,z:client.z})
  assert.equal(g.trade(offer.floor,offer.quote).kind,'sold')
  const cash=g.s.cash,stock=g.stock
  assert.ok(g.contract.done)
  if(slot===11)break
  assert.equal(g.nextBreak.kind,'contratto')
  assert.ok(g.advanceBreak(g.contract.until))
  assert.equal(g.nextBreak,null)
  assert.equal(g.s.time,LAMPEDUSA+(slot+1)*60)
  assert.equal(g.offer(id).wait,20)
  assert.equal(g.s.cash,cash)
  assert.equal(g.stock,stock)
 }
 assert.equal(g.nextBreak,null)
 assert.equal(g.advanceBreak(END),false)
 assert.equal(g.stock,3)
 assert.equal(g.s.contracts,12)
 assert.equal(g.s.phase,'market')
})
