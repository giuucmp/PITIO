import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game.js'
import {levels} from '../src/world.js'
import {Room} from '../net/rooms.js'
const fake=()=>({messages:[],send(s){this.messages.push(JSON.parse(s))},close(){}})
function pair(){
 const room=new Room('ABCDE2')
 const a=room.add(fake()),b=room.add(fake())
 room.receive(a,{t:'start'});room.update(60)
 return {room,a,b,g:room.game}
}
test('Barbara blocca la guardia su richiesta senza rubare il controllo del protagonista',()=>{
 const g=new Game(levels),p=g.player
 const h=g.s.heroes.find(h=>h.id==='barbara')
 const pos={x:h.x,z:h.z}
 assert.ok(g.support('barbara'))
 assert.equal(p,g.player)
 assert.equal(h.fx,16)
 assert.equal(h.cd,46)
 assert.equal(p.cd,0)
 const guard={x:h.x,z:h.z+.1,level:0,aid:0,kind:'carabiniere'}
 assert.ok(g.divert(guard,g.nav[0],.1))
 assert.equal(guard.diverted,'barbara')
 assert.equal(g.support('barbara'),false)
 assert.equal(g.events.filter(e=>e.ability).length,1)
 g.tick(.2)
 assert.equal(h.x,pos.x);assert.equal(h.z,pos.z)
})
test('Il compagno agisce dal suo posto, l’esca conserva il bonus, il radar di Giuseppe si condivide solo vicino',()=>{
 const g=new Game(levels),s=g.s
 g.call('miky')
 const h=s.heroes.find(h=>h.id==='kate')
 s.notes=['n1','n2','n3','n4']
 assert.ok(g.support(h.id))
 assert.deepEqual(s.decoy,{x:h.x,z:h.z,level:h.level,ttl:30})
 s.light=true
 assert.ok(g.support('giuseppe'))
 assert.ok(s.light&&s.radar)
 assert.ok(g.sharedRadar)
 assert.ok(!g.antenna)
 const phone=s.heroes.find(a=>a.id==='giuseppe')
 phone.x+=25
 assert.equal(g.sharedRadar,false)
 phone.x-=25;phone.fx=0
 assert.equal(g.sharedRadar,false)
})
test('Non si comanda chi è lontano, di guardia in un’altra zona, in missione o in fermo',()=>{
 const g=new Game(levels),s=g.s,h=s.heroes.find(a=>a.id==='kate')
 for(const values of [{busy:true},{mission:{id:'p1'}},{held:6},{level:2},{x:17},{cd:2}]){
  const was={...h}
  Object.assign(h,values)
  assert.equal(g.support('kate'),false)
  assert.equal(h.fx,0)
  for(const key of Object.keys(values))h[key]=was[key]
 }
 s.hidden=true
 assert.equal(g.support('miky'),false)
 s.hidden=false
 assert.equal(g.support(s.active),false)
 assert.equal(g.support('nessuno'),false)
 assert.ok(g.support('miky'))
})
test('I giocatori umani e i posti parcheggiati restano autonomi, anche con due richieste contemporanee',()=>{
 const {room,a,b,g}=pair()
 const press=(who,id)=>room.receive(who,{t:'support',id})
 const h=id=>g.s.heroes.find(p=>p.id===id)
 press(a,'barbara')
 assert.equal(h('barbara').fx,0)
 press(a,'kate');press(b,'kate')
 assert.equal(h('kate').fx,22)
 assert.deepEqual(g.s.decoy,{x:h('kate').x,z:h('kate').z,level:0,ttl:22})
 assert.equal(a.ws.messages.filter(m=>m.e?.ability&&m.e.speaker==='kate').length,1)
 assert.equal(b.ws.messages.filter(m=>m.e?.type==='heard'&&m.e.hero==='kate').length,1)
 room.receive(b,{t:'away',value:true})
 press(a,'barbara')
 assert.equal(h('barbara').fx,0)
 assert.equal(a.hero,'giuseppe')
})
