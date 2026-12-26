import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels} from '../src/world.js'
import {Room} from '../net/rooms.js'
const fresh=()=>new Game(levels)
const fake=()=>({send(){},close(){}})
function pair(){
 const room=new Room('SEAMAP')
 const peers=[room.add(fake()),room.add(fake())]
 const send=(i,t,data={})=>room.receive(peers[i],{t,...data})
 send(0,'start');room.update(60)
 return {room,send,g:room.game}
}
test('Si ricarica al sicuro fino all’ultimo potere, nessun oggetto o turno viene regalato',()=>{
 const g=fresh()
 assert.equal(g.recharge,null)
 g.power()
 g.tick(3)
 g.call('kate');g.power()
 const before=g.s.enemies[0].x
 const next=g.recharge
 assert.equal(next.kind,'ricarica')
 assert.equal(next.ready,true)
 assert.equal(next.until,51)
 assert.equal(g.advanceBreak(50,'ricarica'),false)
 assert.equal(g.advanceBreak(next.until,'ricarica'),true)
 assert.equal(g.s.time,51)
 assert.equal(g.s.turn,0)
 assert.equal(g.s.decoy,null)
 assert.equal(g.s.pieces.length,0)
 assert.equal(g.s.jobs,0)
 assert.ok(g.s.heroes.every(h=>h.fx===0&&h.cd===0))
 assert.notEqual(g.s.enemies[0].x,before)
 assert.equal(g.recharge,null)
})
test('Il riposo non è una via di fuga, non supera un cambio turno o uno scalo',()=>{
 const g=fresh()
 g.power()
 g.player.x=9
 const next=g.recharge
 assert.equal(next.ready,false)
 assert.equal(g.advanceBreak(next.until,'ricarica'),false)
 g.s.hidden=true
 assert.equal(g.recharge.ready,true)
 assert.equal(g.advanceBreak(next.until,'ricarica'),true)
 assert.ok(g.s.hidden)
 for(const edge of [240,LINOSA,LAMPEDUSA]){
  const h=fresh()
  h.s.time=edge-3;h.changeShift();h.power()
  assert.equal(h.recharge,null)
 }
})
test('Voto della stanza ricontrollato quando l’ultimo giocatore conferma, compreso chi esce prima del sì',()=>{
 const {room,g,send}=pair()
 send(0,'power')
 const until=g.recharge.until
 send(0,'propose',{kind:'ricarica',until:800})
 assert.equal(room.vote,null)
 send(0,'propose',{kind:'ricarica',until})
 const first=room.vote.id
 send(1,'vote',{id:first,yes:false})
 assert.equal(room.vote,null)
 assert.equal(g.s.time,0)
 send(0,'propose',{kind:'ricarica',until})
 const second=room.vote.id
 send(1,'move',{x:-1,z:0,seq:1})
 g.s.heroes[1].x=-7
 send(1,'vote',{id:second,yes:true})
 assert.equal(g.s.time,0)
 assert.equal(room.vote,null)
 g.s.heroes[1].x=-1
 send(1,'move',{x:0,z:0,seq:2})
 send(0,'propose',{kind:'ricarica',until})
 const third=room.vote.id
 room.update(.3)
 send(1,'vote',{id:third,yes:true})
 assert.equal(g.s.time,until)
 assert.equal(g.s.heroes[0].cd,0)
 assert.equal(g.recharge,null)
})
test('Una nuova abilità fra proposta e voto non può prolungare una sosta già concordata',()=>{
 const {room,g,send}=pair()
 send(0,'power')
 const until=g.recharge.until
 send(0,'propose',{kind:'ricarica',until})
 const id=room.vote.id
 room.update(.5)
 send(1,'power')
 send(1,'vote',{id,yes:true})
 assert.ok(g.s.time<1)
 assert.equal(room.vote,null)
})

