import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../net/rooms.js'
import {objects} from '../src/world.js'
import {LAMPEDUSA} from '../src/game.js'

function setup(n=4){
 const room=new Room('CDKT88'),g=room.game
 const members=Array.from({length:n},()=>room.add({
  messages:[],send(s){this.messages.push(JSON.parse(s))},close(){},
  last(t){return this.messages.findLast(m=>m.t===t)},
 }))
 const send=(i,t,data={})=>room.receive(members[i],{t,...data})
 const at=(i,id)=>{
  const {x,z,level}=objects[id]
  Object.assign(g.focus(members[i].hero),{x,z,level})
 }
 const propose=(kind='turno',until=240)=>send(0,'propose',{kind,until})
 const vote=(i,yes=true,id=room.vote?.id)=>send(i,'vote',{id,yes})
 function shift(){
  const plan=g.assignments[g.s.turn]
  for(const {hero,target,mode} of plan.steps){
   const p=g.focus(hero)
   Object.assign(p,{x:target.x,z:target.z,level:target.level})
   if(mode==='power')g.power()
   else if(mode!=='sneak')g.s[mode]=true
   g.checkJob(p,g.nav[p.level],mode==='sneak')
   Object.assign(p,{x:0,z:0,level:0})
  }
  assert.ok(g.job.done)
  room.flush()
 }
 function market(){
  for(let i=1;i<=8;i++)g.collectPiece(objects['p'+i])
  assert.ok(g.sail())
  room.flush();room.update(6)
  assert.equal(g.s.phase,'market')
 }
 function contract(){
  const {id}=g.contract
  at(0,id)
  const {floor,quote}=g.offer(id)
  send(0,'trade',{price:floor,quote})
  assert.ok(g.contract.done)
 }
 send(0,'start');room.update(60)
 return {room,g,members,send,at,propose,vote,shift,market,contract}
}

for(const kind of ['turno','contratto']){
 const market=kind==='contratto',until=market?LAMPEDUSA+60:240
 test(kind+' · serve il traguardo giusto, poi i quattro sì fanno avanzare solo il tempo residuo',()=>{
  const t=setup(),{room,g,members,send,propose,vote}=t
  if(market)t.market()
  propose(kind,until)
  assert.equal(room.vote,null)
  if(market)t.contract()
  else t.shift()
  for(const bad of [{kind},{kind,until:String(until)},{kind,until:until+1},{kind:market?'turno':'contratto',until}]){
   send(0,'propose',bad)
   assert.equal(room.vote,null)
  }
  const before=g.s.time,epoch=room.epoch
  const goods=()=>structuredClone([g.s.pieces,g.s.gear,g.s.notes,g.s.arts,g.s.foundBy,g.s.sold,g.s.deals,
   g.s.contracts,g.s.jobs,g.s.cash,g.s.bonus,g.score,g.save])
  const initial=goods()
  propose(kind,until)
  assert.equal(room.vote?.until,until)
  vote(1);vote(2);vote(2)
  assert.equal(g.s.time,before)
  for(const [i,m] of members.entries()){
   assert.equal(m.ws.last('room').vote.kind,kind)
   send(i,'move',{x:1,z:0,seq:7})
   m.ws.messages.length=0
  }
  const positions=g.s.heroes.map(h=>[h.x,h.z])
  vote(3)
  assert.equal(room.mode,'game')
  assert.equal(room.epoch,epoch)
  assert.equal(g.s.time,until)
  assert.equal(room.vote,null)
  assert.equal(market?g.contract.done:g.job.done,false)
  assert.deepEqual(goods(),initial)
  for(const {ws,input} of members){
   assert.equal(input,null)
   assert.equal(ws.last('room').vote,null)
   assert.equal(ws.last('state').body.time,until*1000)
   assert.equal(ws.last('state').body.e.length,g.s.enemies.length)
   assert.ok(ws.last('state').data)
   assert.equal(ws.last('save'),undefined)
   assert.deepEqual(ws.messages.filter(m=>m.e?.type==='waited').map(m=>m.e),[{type:'waited',kind}])
  }
  room.update(.05)
  assert.deepEqual(g.s.heroes.map(h=>[h.x,h.z]),positions)
 })
 test(kind+' · rifiuto, passaggio naturale e vecchi voti non anticipano il giro successivo',()=>{
  const t=setup(),{room,g,propose,vote}=t
  if(market){t.market();t.contract()}else t.shift()
  const before=g.s.time
  propose(kind,until);vote(1,false)
  assert.equal(room.vote,null)
  assert.equal(g.s.time,before)
  g.s.time=until-20
  if(market)t.at(0,'h12')
  for(const h of g.s.heroes){g.focus(h.id);g.s.grace=60}
  propose(kind,until)
  const id=room.vote.id
  assert.equal(t.members[0].ws.last('room').vote.remaining,20)
  vote(1);vote(2)
  room.update(20)
  assert.equal(room.vote,null)
  assert.equal(g.s.time,until)
  if(market)t.contract()
  else t.shift()
  propose(kind,until)
  assert.equal(room.vote,null)
  propose(kind,until+(market?60:240))
  assert.ok(room.vote)
  vote(1);vote(2);vote(3,true,id)
  assert.equal(g.s.time,until)
  assert.equal(room.vote.yes.size,3)
 })
}

test('Tutti al riparo alla proposta e ancora al riparo all’ultimo voto',()=>{
 const {room,g,at,send,shift,propose,vote}=setup(2)
 shift();at(1,'h1')
 propose()
 assert.equal(room.vote,null)
 send(1,'use',{id:'h1'})
 propose()
 assert.ok(room.vote)
 send(1,'use',{id:'h1'})
 vote(1)
 assert.equal(room.vote,null)
 assert.equal(g.s.time,0)
 send(1,'use',{id:'h1'})
 propose();vote(1)
 assert.equal(g.s.time,240)
})

test('Fermo, sigillo e scena del bagno bloccano sia la proposta sia il consenso finale',()=>{
 for(const reason of ['held','busy','wc']){
  const {room,g,members,shift,propose,vote}=setup(2)
  shift();propose()
  assert.ok(room.vote)
  if(reason==='wc')g.s.wc={hero:members[1].hero,start:g.s.time}
  else g.s.heroes[1][reason]=reason==='held'?45:true
  vote(1)
  assert.equal(room.vote,null)
  propose()
  assert.equal(room.vote,null)
  assert.equal(g.s.time,0)
  assert.equal(members[0].ws.messages.some(m=>m.e?.type==='waited'),false)
 }
})

test('Un telefono in background annulla il voto, non blocca un nuovo accordo dei presenti e si riallinea al rientro',()=>{
 const {room,g,members,shift,at,send,propose,vote}=setup(3)
 shift();propose()
 const old=room.vote.id
 at(2,'h1')
 send(2,'away',{value:true})
 assert.equal(room.vote,null)
 propose()
 vote(1,true,old)
 assert.equal(g.s.time,0)
 vote(1)
 assert.equal(g.s.time,240)
 assert.deepEqual(members[2].ws.last('event').e,{type:'waited',kind:'turno'})
 send(2,'away',{value:false})
 assert.equal(members[2].ws.last('state').body.time,240000)
 assert.equal(members[2].ws.last('state').data.turn,1)
})

test('Dopo 25 secondi scade solo la proposta, il turno non cambia',()=>{
 const {room,g,members,shift,propose,vote}=setup(2)
 shift();propose()
 const id=room.vote.id
 assert.equal(members[1].ws.last('room').vote.remaining,25)
 room.update(25)
 assert.equal(room.vote,null)
 vote(1,true,id)
 assert.equal(g.s.time,25)
 assert.equal(g.s.jobs,1)
 assert.equal(g.s.turn,0)
})
