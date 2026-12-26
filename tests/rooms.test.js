import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../net/rooms.js'
import {readMotion,applyInventory} from '../src/packets.js'
import {objects,levels} from '../src/world.js'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {makeTrial} from '../src/seals.js'

const fake=()=>({messages:[],send(s){this.messages.push(JSON.parse(s))},close(){this.closed=true},
 last(t){return this.messages.findLast(x=>x.t===t)}})

function setup(n=2,start=true){
 const room=new Room('ABCDE2')
 const m=Array.from({length:n},()=>room.add(fake()))
 const send=(i,t,x={})=>room.receive(m[i],{t,...x})
 if(start){send(0,'start');room.update(60)}
 const at=(i,id)=>{
  const {x,z,level}=objects[id]
  Object.assign(room.game.focus(m[i].hero),{x,z,level})
 }
 return {room,m,send,at}
}
test('Stanza a quattro, posti e identità esclusivi, invito senza segreti degli altri',()=>{
 const {room,m,send}=setup(4,false)
 assert.ok(room.add(fake())==null)
 const roles=m.map(a=>a.hero)
 assert.equal(new Set(roles).size,4)
 send(1,'choose',{id:roles[0]});assert.equal(m[1].hero,roles[1])
 assert.ok(!JSON.stringify(m[2].ws.messages).includes(m[0].key))
 send(1,'start');assert.equal(room.mode,'lobby')
 send(0,'start');assert.equal(room.mode,'intro')
 room.update(59);send(0,'sail');assert.equal(room.mode,'intro')
 room.update(1);assert.equal(room.mode,'game')
})
test('Il primo ad uscire passa il comando, il biglietto ripristina il posto per 90 s',()=>{
 const {room,m}=setup(4)
 const previous=m[0].ws,hero=m[0].hero
 room.disconnect(m[0])
 assert.equal(room.host,m[1].id)
 assert.equal(room.add(fake(),'falso'),null)
 const returned=room.add(fake(),m[0].key)
 assert.equal(returned.hero,hero)
 assert.notEqual(returned.ws,previous)
 assert.equal(room.host,m[1].id)
 room.disconnect(returned)
 room.update(91)
 assert.equal(room.add(fake()).hero,hero)
})
test('Senza partecipanti attivi la simulazione si ferma, gli input scadono',()=>{
 const {room,m,send}=setup()
 send(0,'move',{x:0,z:1})
 for(let i=0;i<20;i++)room.update(.05)
 const p=room.game.focus(m[0].hero)
 assert.ok(p.z>.6&&p.z<2)
 send(0,'away',{value:true});send(1,'away',{value:true})
 const t=room.game.s.time
 room.update(5)
 assert.equal(room.game.s.time,t)
 send(1,'away',{value:false});room.update(.5)
 assert.equal(room.game.s.time,t+.5)
})
test('Una richiesta di aiuto non trasferisce il controllo di un umano. Un ruolo AI è disponibile',()=>{
 const {room,m,send,at}=setup()
 at(0,'p4')
 send(0,'use',{id:'p4'})
 assert.equal(m[0].hero,'giuseppe')
 assert.equal(m[1].ws.last('event').e.type,'ping')
 assert.equal(m[1].ws.last('event').e.to,'barbara')
 send(0,'call',{id:'miky'})
 assert.equal(m[0].hero,'miky')
 send(1,'call',{id:'miky'})
 assert.equal(m[1].hero,'barbara')
 assert.equal(room.game.s.pieces.length,0)
})
test('Richieste concorrenti sullo stesso pacco non duplicano inventario o contributi',()=>{
 const {room,m,send,at}=setup()
 at(0,'p1');at(1,'p1')
 send(0,'use',{id:'p9'})
 send(1,'use',{id:'p1'})
 send(0,'use',{id:'p1'})
 assert.deepEqual(room.game.s.pieces,['p1'])
 assert.equal(room.game.contribution(m[1].hero),1)
 assert.equal(room.game.contribution(m[0].hero),0)
 assert.equal(m[0].ws.messages.filter(x=>x.e?.type==='piece').length,1)
})
test('Letture e sigilli privati, tentativi e rilascio del blocco sono gestiti dalla stanza',()=>{
 const {room,m,send,at}=setup()
 at(0,'n1');send(0,'use',{id:'n1'})
 assert.equal(m[0].ws.last('event').e.type,'note')
 assert.ok(!m[1].ws.messages.some(x=>x.e?.type==='note'))
 room.game.s.time=LINOSA+2;room.game.s.gear=['chiave']
 at(0,'p12');at(1,'p12')
 send(0,'use',{id:'p12'})
 const seal=m[0].ws.last('event').e
 assert.equal(seal.type,'seal')
 send(1,'use',{id:'p12'})
 assert.equal(room.game.locks.size,1)
 send(1,'solve',{id:'p12',attempt:0,moves:[1]})
 assert.equal(room.game.s.pieces.length,0)
 send(0,'cancel')
 assert.equal(room.game.locks.size,0)
 at(1,'p4')
 send(1,'power');send(1,'use',{id:'p4'})
 const prompt=m[1].ws.last('event').e
 assert.equal(prompt.type,'seal')
 const moves=makeTrial('p4',prompt.seed+1).order
 send(1,'solve',{id:'p4',attempt:1,moves:[]})
 assert.equal(room.game.s.pieces.length,0)
 send(1,'solve',{id:'p4',attempt:1,moves})
 assert.deepEqual(room.game.s.pieces,['p4'])
 send(1,'solve',{id:'p4',attempt:1,moves})
 assert.equal(room.game.s.pieces.length,1)
})
test('L’ottavo pezzo apre lo sbarco solo con il consenso di tutti. Contratti e retry sono di gruppo',()=>{
 const {room,m,send,at}=setup(3)
 const g=room.game
 g.s.pieces=Array.from({length:7},(_,i)=>'p'+(i+1))
 const propose=()=>send(0,'propose',{kind:'lampedusa'})
 const yes=i=>send(i,'vote',{yes:true,id:room.vote.id})
 propose();assert.equal(room.vote,null)
 g.s.pieces.push('p8')
 propose();yes(1);assert.equal(g.s.phase,'ship')
 send(2,'vote',{yes:false,id:room.vote.id})
 assert.equal(room.vote,null)
 propose();yes(1);yes(2)
 assert.equal(g.s.time,LAMPEDUSA);assert.equal(room.mode,'Lampedusa')
 room.update(6)
 assert.equal(room.mode,'game')
 at(0,'b1');at(1,'b1')
 const {quote,min}=g.offer('b1')
 send(0,'trade',{price:min})
 assert.equal(g.stock,8)
 send(0,'trade',{price:min,quote});send(1,'trade',{price:min,quote})
 assert.equal(g.stock,7);assert.equal(g.s.sold,1)
 g.s.phase='caught';room.update(.2)
 send(1,'retry');assert.equal(g.s.phase,'caught')
 send(0,'retry');assert.equal(g.s.phase,'market')
 assert.equal(g.stock,8)
})
test('Un fermo può essere risolto con il comando azione sul compagno, una porta non basta',()=>{
 const {room,send,at}=setup()
 at(0,'n1');at(1,'n1')
 room.game.focus('barbara').held=40
 send(0,'rescue',{id:'barbara'})
 assert.equal(room.game.focus('barbara').held,0)
})
test('Una disconnessione durante una prova la annulla per gli altri e sblocca il pezzo',()=>{
 const {room,send,at,m}=setup()
 at(1,'p4');send(1,'power');send(1,'use',{id:'p4'})
 assert.equal(room.game.locks.size,1)
 room.disconnect(m[1])
 assert.equal(room.game.locks.size,0)
 assert.ok(!room.game.focus('barbara').busy)
})

test('Si torna in sala dopo una partita intera con scadenza azzerata',()=>{
 const {room,send}=setup()
 room.clock=3705
 room.game.s.phase='end'
 send(0,'retry')
 assert.equal(room.mode,'lobby')
 assert.equal(room.lobbyExpired,false)
 room.update(1801)
 assert.equal(room.lobbyExpired,true)
})
test('Due umani si scambiano solo dopo il consenso del destinatario, senza scambiare i due corpi',()=>{
 const {room,m,send,at}=setup(4)
 at(0,'n1');at(1,'p5')
 send(0,'swap',{id:'barbara'})
 const right=room.swap.id
 assert.equal(m[0].hero,'giuseppe')
 send(2,'swapAnswer',{id:right,yes:true})
 assert.equal(m[0].hero,'giuseppe')
 send(1,'swapAnswer',{id:right,yes:true})
 assert.equal(room.swap,null)
 assert.equal(m[0].hero,'barbara');assert.equal(m[1].hero,'giuseppe')
 assert.equal(room.game.focus(m[0].hero).level,1)
 assert.equal(room.game.focus(m[1].hero).level,0)
 send(1,'swap',{id:'miky'})
 room.update(18)
 assert.equal(room.swap,null)
 assert.equal(m[1].hero,'giuseppe')
})
test('Il cambio non trasferisce una partita bloccata da una prova o da una disconnessione',()=>{
 const {room,m,send,at}=setup(3)
 at(1,'p4')
 send(0,'swap',{id:'barbara'})
 const req=room.swap.id
 send(1,'power');send(1,'use',{id:'p4'})
 send(1,'swapAnswer',{id:req,yes:true})
 assert.equal(m[0].hero,'giuseppe')
 assert.equal(m[1].hero,'barbara')
 send(1,'cancel')
 send(2,'swap',{id:'giuseppe'})
 assert.ok(room.swap)
 room.disconnect(m[0])
 assert.equal(room.swap,null)
})
test('Nella corsa a un pezzo il secondo riceve il nome del compagno che lo ha preso',()=>{
 const {m,send,at}=setup()
 at(0,'p1');at(1,'p1')
 send(1,'use',{id:'p1'})
 send(0,'use',{id:'p1'})
 assert.match(m[0].ws.last('event').e.text,/Barbara/)
})
test('Le reazioni distinguono quale potere ha fermato la guardia e terminano con il potere',()=>{
 const {room}=setup()
 const g=room.game,e=g.s.enemies[0]
 const b=g.focus('barbara')
 Object.assign(b,{x:e.x+2,z:e.z})
 g.power();g.tick(.1)
 assert.equal(e.diverted,'barbara')
 b.fx=0;g.tick(.1)
 assert.equal(e.diverted,null)
})
test('La pausa proposta prima o durante un sigillo non lascia il compagno immobile',()=>{
 for(const late of [false,true]){
  const {room,m,send,at}=setup()
  at(1,'p4')
  if(late)send(0,'propose',{kind:'pausa'})
  send(1,'power');send(1,'use',{id:'p4'})
  if(late)send(1,'vote',{id:room.vote.id,yes:true})
  else send(0,'propose',{kind:'pausa'})
  assert.equal(room.paused,false)
  assert.equal(room.vote,null)
  send(1,'cancel')
  assert.equal(room.game.locks.size,0)
  assert.equal(room.game.focus(m[1].hero).busy,false)
 }
})
test('Il telefono in background durante la pausa condivisa conserva ponte, riparo e radar',()=>{
 const {room,m,send,at}=setup()
 at(1,'h5')
 send(1,'use',{id:'h5'});send(1,'radar')
 assert.equal(room.game.s.hidden,true)
 assert.equal(room.game.s.radar,true)
 send(0,'propose',{kind:'pausa'})
 send(1,'vote',{id:room.vote.id,yes:true})
 assert.ok(room.paused)
 const expected=structuredClone(room.game.focus('barbara'))
 send(1,'away',{value:true});room.update(4)
 send(1,'away',{value:false})
 assert.deepEqual(room.game.focus('barbara'),expected)
 send(0,'resume')
 assert.ok(!room.paused)
 assert.deepEqual(room.game.focus('barbara'),expected)
 assert.equal(room.game.s.hidden,true)
 assert.equal(room.game.s.radar,true)
 room.update(.5)
 assert.equal(room.game.focus('barbara').level,1)
})
test('Il sigillo convalidato a ridosso dello scalo accredita l’ottavo pezzo prima della fine della salita',()=>{
 for(const stop of [LINOSA,LAMPEDUSA]){
  const {room,m,send,at}=setup()
  const g=room.game
  g.s.time=stop-1
  g.s.pieces=['p1','p2','p3','p4','p5','p7','p8']
  g.s.gear=['scala']
  at(0,'p6')
  send(0,'use',{id:'p6'})
  const {seed}=m[0].lock,t=makeTrial('p6',seed),moves=[]
  for(const k of t.path.slice(1,-1)){
   const tile=t.tiles[k],period=tile.straight?180:360
   for(let i=0;i<((period-tile.angle%period)%period)/90;i++)moves.push(k)
  }
  send(0,'solve',{id:'p6',attempt:0,moves})
  assert.equal(m[0].lock.climb,true)
  for(let i=0;i<25;i++)room.update(1/24)
  assert.equal(g.s.pieces.length,8)
  assert.equal(g.save.pieces.length,8)
  assert.equal(g.s.phase,stop===LINOSA?'ship':'market')
  assert.equal(g.locks.size,0)
 }
})

test('Urto con un passeggero, il messaggio e il tempo di rumore restano sul telefono coinvolto',()=>{
 const {room,m,send}=setup(4)
 const g=room.game
 const walker=g.s.enemies.find(e=>e.kind==='civile'&&e.level===1)
 Object.assign(g.focus('giuseppe'),{level:1,x:walker.x,z:walker.z})
 send(0,'move',{x:1,z:0})
 room.update(1/24)
 room.refresh()
 assert.ok(g.views.giuseppe.noise>3)
 for(const [i,peer] of m.entries()){
  const impacts=peer.ws.messages.filter(x=>x.e?.text?.includes('Urto nella folla'))
  assert.equal(impacts.length,+(i===0))
  const client=new Game(levels)
  readMotion(client,peer.ws.last('state').body,peer.hero)
  assert.equal(client.s.noise>0,i===0)
 }
 send(0,'move',{x:0,z:0,sneak:true})
 room.update(3.7)
 room.refresh()
 const client=new Game(levels)
 readMotion(client,m[0].ws.last('state').body,m[0].hero)
 assert.equal(client.s.noise,0)
})

for(const reason of ['away','disconnect','reload','cancel']){
 test('La scala non perde un sigillo già risolto se il telefono si interrompe durante la salita • '+reason,()=>{
  const {room,m,send,at}=setup(4)
  const g=room.game
  g.s.gear=['scala']
  at(0,'p6')
  send(0,'use',{id:'p6'})
  const {seed}=m[0].lock,t=makeTrial('p6',seed),moves=[]
  for(const k of t.path.slice(1,-1)){
   const tile=t.tiles[k],period=tile.straight?180:360
   for(let i=0;i<((period-tile.angle%period)%period)/90;i++)moves.push(k)
  }
  send(0,'solve',{id:'p6',attempt:0,moves})
  assert.equal(m[0].lock.climb,true)
  room.update(.23)
  if(reason==='away')send(0,'away',{value:true})
  if(reason==='cancel')send(0,'cancel')
  if(reason==='disconnect')room.disconnect(m[0])
  if(reason==='reload'){
   const newWs=fake()
   room.add(newWs,m[0].key)
   assert.ok(!newWs.messages.some(x=>x.e?.type==='seal'))
  }
  room.update(3)
  assert.deepEqual(g.s.pieces,['p6'])
  assert.equal(g.s.foundBy.p6,'giuseppe')
  assert.equal(g.locks.size,0)
  assert.equal(m[1].ws.messages.filter(x=>x.e?.type==='piece').length,1)
  assert.equal(g.focus('giuseppe').busy,false)
 })
}

test('Una richiesta vocale può ricevere una sola risposta di chi è stato chiamato',()=>{
 const {room,m,send}=setup(4)
 send(0,'call',{id:'kate'})
 const request=m[3].ws.last('event').e
 assert.equal(request.type,'ping')
 assert.equal(request.to,'kate')
 const count=i=>m[i].ws.messages.filter(x=>x.e?.type==='ack').length
 send(1,'respond',{id:request.id})
 send(0,'respond',{id:request.id})
 assert.equal(count(0),0)
 send(3,'respond',{id:request.id})
 send(3,'respond',{id:request.id})
 assert.deepEqual(m.map((_,i)=>count(i)),[1,0,0,1])
 assert.equal(m[0].ws.last('event').e.hero,'kate')
 assert.equal(m[3].ws.last('event').e.to,'giuseppe')
 room.update(2)
 send(2,'ping',{kind:'here'})
 const meetup=m[0].ws.last('event').e
 send(0,'respond',{id:meetup.id})
 send(1,'respond',{id:meetup.id})
 assert.equal(count(2),2)
 room.update(25.1)
 send(3,'respond',{id:meetup.id})
 assert.equal(count(2),2)
})
test('Il segnale decade al cambio di ruolo e il pericolo non richiama il compagno',()=>{
 const {room,m,send}=setup(2)
 send(0,'ping',{kind:'danger'})
 send(1,'respond',{id:m[1].ws.last('event').e.id})
 room.update(2)
 send(0,'call',{id:'barbara'})
 const id=m[1].ws.last('event').e.id
 send(0,'call',{id:'miky'})
 send(1,'respond',{id})
 assert.ok(!m[0].ws.messages.some(x=>x.e?.type==='ack'))
})

test('Sospensione di tutti, i ripari, il radar e i ponti rimangono personali al ritorno',()=>{
 const {room,m,send,at}=setup()
 for(const i of [0,1]){
  at(i,'h5')
  send(i,'use',{id:'h5'})
  send(i,'radar')
 }
 const g=room.game
 send(0,'away',{value:true});send(1,'away',{value:true})
 room.update(22)
 assert.equal(g.s.time,0)
 send(1,'away',{value:false});send(0,'away',{value:false})
 for(const a of m){
  assert.equal(g.focus(a.hero).level,1)
  assert.ok(g.s.hidden&&g.s.radar)
 }
 room.update(60)
 assert.ok(g.playing)
 assert.ok(g.s.heroes.every(a=>!a.held))
})
test('Il fermo non scompare passando in background o attraversando una riconnessione',()=>{
 for(const disconnect of [false,true]){
  const {room,m,send}=setup()
  room.game.focus('barbara').held=42
  if(disconnect)room.disconnect(m[1])
  else send(1,'away',{value:true})
  room.update(1.2)
  if(disconnect)room.add(fake(),m[1].key)
  else send(1,'away',{value:false})
  const h=room.game.focus('barbara')
  assert.ok(h.held>39&&h.held<41)
 }
})
test('Un telefono in background scade al novantesimo secondo anche se il browser mantiene la connessione',()=>{
 const {room,m,send}=setup(4,false)
 const guest=m[3],old=guest.ws
 send(3,'away',{value:true})
 assert.ok(room.game.parked.has(guest.hero))
 room.update(89.98)
 assert.equal(room.add(fake()),null)
 room.update(.05)
 assert.ok(old.closed)
 assert.ok(!room.game.parked.has(guest.hero)&&!room.game.occupied(guest.hero))
 const joined=room.add(fake())
 assert.ok(joined)
 assert.equal(joined.hero,'kate')
 assert.notEqual(joined.id,guest.id)
})
test('Se esce l’ultimo giocatore libero il gruppo è catturato senza un’attesa impossibile',()=>{
 const {room,send}=setup()
 room.game.focus('barbara').held=38
 send(0,'leave')
 room.update(.1)
 assert.equal(room.game.s.phase,'caught')
 send(1,'retry')
 assert.equal(room.game.s.phase,'ship')
 assert.equal(room.game.focus('barbara').held,0)
})
test('Gli altri telefoni vedono un sigillo occupato, solo il proprietario riceve la prova valida',()=>{
 const {room,m,send,at}=setup()
 at(0,'p6');at(1,'p6')
 room.game.s.gear=['scala']
 send(0,'use',{id:'p6'})
 const one=m[0].ws.last('state'),two=m[1].ws.last('state')
 assert.equal(one.trial.id,'p6')
 assert.equal(one.trial.seed,m[0].lock.seed)
 assert.ok(!two.trial)
 const g=new Game(levels)
 applyInventory(g,two.data);readMotion(g,two.body,'barbara')
 assert.equal(g.interaction().kind,'busy')
 send(0,'away',{value:true})
 send(0,'away',{value:false})
 room.refresh()
 assert.ok(!m[0].ws.last('state').trial)
 applyInventory(g,m[1].ws.last('state').data)
 assert.equal(g.interaction().kind,'seal')
 send(0,'use',{id:'p6'})
 assert.notEqual(m[0].ws.last('state').trial.seed,one.trial.seed)
})

test('Riprova dopo una pausa e la scadenza del caposquadra restituisce il controllo a chi resta',()=>{
 const {room,m,send}=setup()
 const g=room.game
 g.focus('barbara').held=40
 send(1,'away',{value:true})
 send(0,'propose',{kind:'pausa'})
 assert.ok(room.paused)
 send(1,'away',{value:false})
 send(0,'away',{value:true})
 room.update(90.1)
 assert.equal(g.s.phase,'caught')
 assert.equal(room.host,m[1].id)
 send(1,'retry')
 assert.equal(g.s.phase,'ship')
 assert.deepEqual([...g.online],['barbara'])
 assert.equal(g.parked.size,0)
 const start=g.focus('barbara').x
 send(1,'move',{x:1,z:0})
 room.update(.18)
 assert.ok(g.focus('barbara').x>start)
 send(1,'call',{id:'giuseppe'})
 assert.equal(m[1].hero,'giuseppe')
})

test('Quattro abilità simultanee su tre ponti mantengono quattro messaggi vocali personali',()=>{
 const {room,m,send,at}=setup(4)
 ;['p5','p4','p9','p8'].forEach((id,i)=>at(i,id))
 m.forEach((_,i)=>send(i,'power'))
 for(const member of m){
  const events=member.ws.messages.filter(x=>x.t==='event').map(x=>x.e)
  assert.deepEqual(events.filter(e=>e.speaker).map(e=>e.speaker),[member.hero])
  assert.equal(events.filter(e=>e.type==='heard').length,0)
 }
 assert.ok(room.game.s.heroes.every(p=>p.fx>0))
})

test('Un potere a portata di voce arriva al compagno vicino senza sovrascrivere i suoi messaggi',()=>{
 const {m,send,at}=setup(4)
 at(0,'n1');at(1,'n1')
 at(2,'p10');at(3,'p3')
 send(0,'power')
 const events=m.map(p=>p.ws.messages.filter(x=>x.e?.type==='heard').map(x=>x.e))
 assert.deepEqual(events.map(list=>list.length),[0,1,0,0])
 assert.equal(events[1][0].hero,'giuseppe')
 assert.equal(m[1].ws.messages.some(x=>x.e?.type==='toast'),false)
})

test('Due pattuglie su ponti differenti avvertono solo i rispettivi giocatori',()=>{
 const {room,m,at}=setup()
 const g=room.game
 at(0,'p4');at(1,'p5')
 for(const member of m){
  const p=g.focus(member.hero)
  const e=g.s.enemies.find(a=>a.level===p.level&&['carabiniere','cane'].includes(a.kind))
  Object.assign(e,{x:p.x+.3,z:p.z,yaw:0,alert:41,memory:0,aid:0,pause:3})
  g.watch(e,p,g.nav[p.level],.02,false,false)
  room.flush()
 }
 for(const q of m){
  const warnings=q.ws.messages.filter(x=>x.e?.speaker==='carabiniere')
  assert.equal(warnings.length,1)
  assert.equal(warnings[0].e.only,q.hero)
 }
})

test('Quattro vendite nello stesso giro mostrano a ognuno la propria conferma e a tutti l’incasso comune',()=>{
 const {room,m,send,at}=setup(4)
 const g=room.game
 g.s.pieces=Array.from({length:8},(_,i)=>'p'+(i+1))
 g.s.time=LAMPEDUSA
 g.arrive();room.flush();room.update(6.1)
 const buyers=['b0','b3','b1','b2']
 const bids=buyers.map(id=>g.offer(id))
 for(const [i,id] of buyers.entries()){
  at(i,id)
  send(i,'trade',{price:bids[i].floor,quote:bids[i].quote})
 }
 assert.equal(g.stock,4)
 for(const [i,member] of m.entries()){
  const sales=member.ws.messages.filter(x=>x.e?.voice?.endsWith('-deal'))
  assert.equal(sales.length,1)
  assert.equal(sales[0].e.voice,member.hero+'-deal')
  assert.ok(sales[0].e.text.includes('+'+bids[i].floor+' G'))
  assert.equal(member.ws.last('state').data.cash,g.s.cash)
  assert.equal(member.ws.last('state').data.deals.length,4)
 }
})

for(const [stop,name] of [[LINOSA,'Linosa'],[LAMPEDUSA,'Lampedusa']]){
 test('Porta del bagno aperta a 0,4 s da '+name+' · liberi allo scalo e alla ripresa',()=>{
  const {room,m,send,at}=setup(2), g=room.game
  g.s.pieces=Array.from({length:8},(_,i)=>'p'+(i+1))
  g.s.time=stop-.4
  at(0,'wc')
  send(0,'use',{id:'wc'})
  assert.equal(g.s.wc.hero,m[0].hero)
  send(0,'radar')
  send(1,'propose',{kind:'pausa'})
  assert.equal(g.views[m[0].hero].radar,false)
  assert.equal(room.vote,null)
  room.update(.4)
  assert.equal(room.mode,name)
  room.update(6.01)
  assert.equal(room.mode,'game')
  assert.ok(g.s.wc)
  const p=g.focus(m[0].hero), before=p.x
  send(0,'move',{x:1});room.update(.1)
  assert.ok(p.x>before+.1,'Joystick bloccato allo sbarco')
  send(0,'radar')
  assert.equal(g.focus(m[0].hero).id,m[0].hero)
  assert.equal(g.s.radar,true)
  send(1,'propose',{kind:'pausa'})
  assert.equal(room.vote?.kind,'pausa')
  // Anche un salvataggio vecchio può avere ancora il tempo iniziale della scena.
  const resume=new Room('CDKT58',{save:{...g.save,wc:{hero:m[0].hero,start:stop-.4}}})
  const host=resume.add(fake()), other=resume.add(fake())
  resume.receive(host,{t:'start'});resume.update(6.01)
  const player=resume.game.focus(host.hero), x=player.x
  assert.ok(resume.game.s.wc)
  assert.ok(!resume.game.nearby().some(i=>i.type==='wc'))
  resume.receive(host,{t:'move',x:1});resume.update(.1)
  assert.ok(player.x>x+.1,'Joystick bloccato al caricamento')
  resume.receive(other,{t:'propose',kind:'pausa'})
  assert.equal(resume.vote?.kind,'pausa')
 })
}

test('Il conto alla rovescia di voti e scambi non arrotonda a un secondo in più',()=>{
 const {room,m,send}=setup()
 room.update(.001)
 send(0,'propose',{kind:'pausa'})
 assert.equal(m[1].ws.last('room').vote.remaining,25)
 send(1,'vote',{id:room.vote.id,yes:false})
 send(0,'swap',{id:m[1].hero})
 assert.equal(m[1].ws.last('room').swap.remaining,16)
})

test('Niente uscita lasciando un compagno in fermo. L’ultima vendita aspetta il soccorso',()=>{
 const {room,send,at}=setup()
 const g=room.game
 g.s.pieces=Array.from({length:8},(_,i)=>'p'+(1+i))
 assert.ok(g.sail());room.flush();room.update(6.1)
 const sell=id=>{
  at(0,id)
  const {quote,floor,wait}=g.offer(id)
  assert.equal(wait,0)
  send(0,'trade',{price:floor,quote})
 }
 for(const i of [1,3,4,0,2,5])sell('b'+i)
 g.s.time=LAMPEDUSA+85;g.newContract();sell('b1')
 const cash=g.s.cash
 assert.equal(g.stock,1)
 at(1,'b2');g.focus('barbara').held=42
 sell('b2')
 assert.equal(g.s.phase,'market')
 assert.equal(g.stock,1)
 assert.equal(g.s.cash,cash)
 send(0,'rescue',{id:'barbara'})
 assert.equal(g.focus('barbara').held,0)
 sell('b2')
 assert.equal(g.s.phase,'end')
 assert.equal(g.stock,0)
 assert.ok(g.s.cash>cash)
})
test('L’ultimo secondo della piazza non annulla un fermo irrisolto',()=>{
 const {room}=setup()
 const g=room.game
 g.s.pieces=Array.from({length:8},(_,i)=>'p'+(1+i))
 assert.ok(g.sail());room.flush();room.update(6.1)
 g.s.time=LAMPEDUSA+719.9
 g.focus('barbara').held=25
 room.update(.2)
 assert.equal(g.s.phase,'caught')
 assert.equal(g.save.time,LAMPEDUSA)
})
