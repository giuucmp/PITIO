import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {createArchive} from '../net/archive.js'
import {Room} from '../net/rooms.js'
import {LINOSA,LAMPEDUSA} from '../src/game.js'

function ws(){return {send(s){this.all.push(JSON.parse(s))},all:[]}}
test('Una squadra che lascia la stanza può riformarsi al checkpoint su un server riavviato',()=>{
 const secret=randomBytes(32)
 const room=new Room('ABC123',{archive:createArchive(secret)})
 const host=room.add(ws()),guest=room.add(ws())
 room.receive(host,{t:'start'})
 room.update(60)
 for(let i=1;i<=8;i++)room.game.collectPiece({id:'p'+i})
 room.game.s.gear=['chiave','scala']
 room.receive(host,{t:'propose',kind:'lampedusa'})
 room.receive(guest,{t:'vote',id:room.vote.id,yes:true})
 const records=host.ws.all.filter(m=>m.t==='save')
 assert.equal(records.length,2)
 assert.equal(records[0].at,LINOSA)
 assert.equal(records[1].at,LAMPEDUSA)
 assert.deepEqual(records,guest.ws.all.filter(m=>m.t==='save'))
 const archive=createArchive(secret)
 for(const {record,at} of records){
  const save=archive.open(record)
  assert.equal(save.time,at)
  assert.deepEqual(save.gear,['chiave','scala'])
  const next=new Room('X4CPTA',{archive,save})
  const first=next.add(ws())
  next.add(ws())
  next.receive(first,{t:'start'})
  assert.equal(next.mode,at===LINOSA?'Linosa':'Lampedusa')
  next.update(6.1)
  assert.equal(next.mode,'game')
  assert.equal(next.game.stock,8)
  assert.equal(next.game.s.time,at)
  assert.equal(next.game.s.phase,at===LINOSA?'ship':'market')
  assert.equal(next.game.save.time,at)
 }
})
test('Il server importa soltanto checkpoint emessi dallo stesso gioco',()=>{
 const archive=createArchive()
 const g=new Room('ABC234').game
 g.s.pieces=Array.from({length:8},(_,i)=>'p'+(i+1));g.sail()
 const record=archive.seal(g.save)
 assert.equal(archive.open(record).time,LAMPEDUSA)
 assert.equal(createArchive().open(record),null)
 for(const value of [false,null,{},2,'',record+'x',record.slice(3),'a'.repeat(25001)])assert.equal(archive.open(value),null)
})
test('Un ingresso tardivo riceve il checkpoint, senza ricevere ticket altrui',()=>{
 const room=new Room('CDKT57',{archive:createArchive()})
 const a=room.add(ws())
 room.add(ws())
 room.receive(a,{t:'start'});room.update(60)
 room.game.s.time=LINOSA-.1
 room.update(.12)
 assert.equal(room.mode,'Linosa')
 const b=room.add(ws())
 assert.equal(b.ws.all.find(e=>e.t==='save').at,LINOSA)
 assert.ok(!JSON.stringify(b.ws.all).includes(a.key))
})
test('Lo scalo a sigillo aperto libera le mani sulla nave e alla ripresa in un’altra stanza',()=>{
 const archive=createArchive(),room=new Room('CANT22',{archive})
 const a=room.add(ws()),b=room.add(ws())
 room.receive(a,{t:'start'});room.update(60)
 const g=room.game
 Object.assign(g.focus('barbara'),{x:-50,z:-5,level:0})
 room.receive(b,{t:'power'});room.receive(b,{t:'use',id:'p4'})
 assert.equal(g.locks.size,1)
 assert.equal(g.player.busy,true)
 g.s.time=LINOSA-.02
 room.update(.05)
 const packet=a.ws.all.find(e=>e.t==='save')
 assert.ok(packet)
 const restored=archive.open(packet.record)
 const free=world=>world.heroes.every(h=>!h.busy&&!h.held&&!h.moving)
 assert.ok(free(restored))
 assert.equal(g.locks.size,0)
 g.retry()
 assert.ok(free(g.s))
 restored.heroes.find(h=>h.id==='barbara').busy=true // salvataggio di una build intermedia
 const newer=new Room('TEST88',{archive,save:restored})
 const c=newer.add(ws()),d=newer.add(ws())
 newer.receive(c,{t:'start'});newer.update(6)
 assert.ok(free(newer.game.s))
 newer.receive(d,{t:'move',x:1});newer.update(.1)
 assert.ok(newer.game.focus('barbara').x>-50)
})

test('Una squadra che riparte in due conserva i ripari personali e richiama gli altri due sul ponte attivo',()=>{
 const archive=createArchive(),first=new Room('CDKT58',{archive})
 const all=Array.from({length:4},()=>first.add(ws()))
 const [a,b]=all
 first.receive(a,{t:'start'});first.update(60)
 const g=first.game
 Object.assign(g.focus('miky'),{level:1,x:-19,z:3})
 Object.assign(g.focus('kate'),{level:1,x:12,z:1})
 Object.assign(g.focus('giuseppe'),{level:0,x:9,z:-7})
 first.receive(a,{t:'use',id:'h1'});first.receive(a,{t:'radar'})
 first.receive(b,{t:'light'})
 g.s.time=LINOSA-.02
 first.update(.05)
 const packet=a.ws.all.find(e=>e.t==='save')
 assert.ok(packet)
 const restored=new Room('CDKT59',{archive,save:archive.open(packet.record)})
 const host=restored.add(ws())
 restored.add(ws())
 restored.receive(host,{t:'start'})
 restored.update(6.1)
 const team=restored.game
 for(const h of team.s.heroes)assert.equal(h.level,0,h.id)
 for(const retry of [false,true]){
  if(retry)team.retry()
  team.focus('giuseppe')
  assert.ok(team.s.hidden&&team.s.radar&&!team.s.light)
  team.focus('barbara')
  assert.ok(!team.s.hidden&&!team.s.radar&&team.s.light)
  assert.equal(team.focus('miky').level,0)
 }
})

test('Cambiare ruolo prima degli altri ingressi non altera il checkpoint di Linosa',()=>{
 const archive=createArchive(),first=new Room('CDKT88',{archive})
 const [a,b]=Array.from({length:4},()=>first.add(ws()))
 first.receive(a,{t:'start'});first.update(60)
 const g=first.game
 Object.assign(g.focus('miky'),{level:2,x:15,z:1})
 Object.assign(g.focus('kate'),{level:1,x:12,z:1})
 Object.assign(g.focus('giuseppe'),{level:1,x:-19,z:3})
 first.receive(a,{t:'use',id:'h5'});first.receive(a,{t:'radar'})
 first.receive(b,{t:'light'})
 g.s.time=LINOSA-.02
 first.update(.05)
 const packet=a.ws.all.find(e=>e.t==='save'),save=archive.open(packet.record)
 const coords=s=>s.heroes.map(({id,x,z,level})=>[id,x,z,level])
 const expected=coords(save)
 assert.equal(save.teamViews.giuseppe.hidden,true)
 for(const full of [true,false]){
  const restored=new Room('CDKT89',{archive,save})
  const host=restored.add(ws())
  restored.receive(host,{t:'choose',id:'barbara'})
  assert.equal(host.hero,'barbara')
  restored.add(ws())
  if(full){restored.add(ws());restored.add(ws())}
  restored.receive(host,{t:'start'})
  restored.update(6.1)
  const team=restored.game
  assert.deepEqual(coords(team.s).slice(0,2),expected.slice(0,2))
  if(full)assert.deepEqual(coords(team.s),expected)
  team.focus('giuseppe')
  assert.ok(team.s.hidden&&team.s.radar)
  team.focus('barbara')
  assert.equal(team.s.light,true)
 }
})
