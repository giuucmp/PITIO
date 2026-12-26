// node tests/attesa-rete.mjs --sito=http://127.0.0.1:5282
// PITIO_TEST_RECEIPTS può indicare gli scali di team-journey.mjs per questo
// servizio. In tal caso la squadra riparte in un'altra stanza da Lampedusa.
// Con --solo-contratto si verifica esclusivamente la ripresa in piazza.
// La sala è su un servizio esterno al test. Quattro connessioni WebSocket,
// nessuna modifica a orologio, inventario o posizione dei personaggi.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFile} from 'node:fs/promises'
import {fourClients} from './coop-journey.mjs'
import {LAMPEDUSA} from '../src/game.js'
import {objects} from '../src/world.js'

const site=process.argv.find(a=>a.startsWith('--sito='))?.slice(7)
assert.ok(site,'Indica il server di prova con --sito=')
const origin=new URL(site).origin
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const safe=h=>h.hidden||h.level===0&&Math.hypot(h.x,h.z)<=4
const goods=g=>[g.s.pieces,g.s.gear,g.s.notes,g.s.arts,g.s.foundBy,g.s.jobs,
 g.s.contracts,g.s.sold,g.s.deals,g.stock,g.s.cash,g.s.bonus,g.score]

// Il joystick sceglie una direzione a ogni nuovo stato. L'accompagnatore
// usa il diversivo passando nel corridoio e può soccorrere chi è fermato.
async function walk(t,players,id,divert){
 const target=objects[id],last=new Map(),used=new Set()
 let maxHeat=0
 await t.expect(()=>{
  let arrived=true
  for(const p of players){
   const g=p.game,h=g.player,nav=g.nav[h.level]
   assert.ok(g.playing,'Fermo di squadra andando a '+id)
   assert.equal(h.level,target.level)
   const friend=g.s.heroes.find(k=>k!==h&&k.held)
   const goal=friend||target,dist=distance(h,goal)
   maxHeat=Math.max(maxHeat,g.s.heat)
   const close=!h.held&&!friend&&g.near()?.id===id&&dist<=1.4
   if(!close)arrived=false
   if(h.held||last.get(p)===g.s.time)continue
   last.set(p,g.s.time)
   if(close){p.move();continue}
   if(friend&&dist<2.4&&nav.clear(h,friend)){
    p.move();p.send('rescue',{id:friend.id});continue
   }
   if(divert?.(h)&&!used.has(p)){
    p.send('power');used.add(p)
   }
   const to=nav.clear(h,goal,.31)?goal:nav.path(h,goal).find(v=>nav.clear(h,v,.30))
   assert.ok(to,'Nessuna rotta per '+id)
   const d=Math.max(.48,distance(h,to))
   p.move((to.x-h.x)/d,(to.z-h.z)/d)
  }
  return arrived
 },'Percorso verso '+id,42000,12)
 for(const p of players)p.move()
 await t.expect(()=>players.every(c=>c.state.seq>=c.seq&&!c.game.player.moving),'Arresto vicino a '+id)
 for(const p of players)assert.equal(p.game.near()?.id,id)
 t.report('tappa',{id,time:players[0].game.s.time,maxHeat,diversion:[...used].map(p=>p.hero)})
}

async function ballot(t,kind,until){
 const [a,...others]=t.clients
 const initial=goods(a.game),epoch=a.state.epoch,before=a.game.s.time
 // Alla conferma, il nuovo orologio deve essere già visibile su ogni telefono.
 const confirmations=new Map()
 for(const c of t.clients){
  const receive=bytes=>{
   const msg=JSON.parse(bytes)
   if(msg.t!=='event'||msg.e.type!=='waited')return
   confirmations.set(c,c.game.s.time)
   c.ws.off('message',receive)
  }
  c.ws.on('message',receive)
 }
 for(const yes of [false,true]){
  a.send('propose',{kind,until})
  await t.expect(()=>t.every(c=>c.room.vote?.kind===kind&&c.room.vote.until===until),'Proposta '+kind)
  const {id}=a.room.vote
  for(const [i,p] of others.entries()){
   const last=i===others.length-1
   p.send('vote',{id,yes:yes||!last})
   if(!last)await t.expect(()=>t.every(c=>c.room.vote?.yes.includes(p.id)),'Voto di '+p.hero)
  }
  await t.expect(()=>t.every(p=>!p.room.vote),'Esito '+kind)
  if(!yes){
   assert(t.every(p=>p.game.s.time<until))
   assert(t.every(c=>!c.events.some(e=>e.type==='waited'&&e.kind===kind)))
   t.report('rifiuto',{kind,time:a.game.s.time})
  }
 }
 await t.team((g,c)=>g.s.time>=until&&c.events.some(e=>e.type==='waited'&&e.kind===kind),'Conferma di tutti')
 const frames=t.metrics().sync.frames
 for(const c of t.clients){
  assert.equal(c.state.epoch,epoch)
  assert.equal(confirmations.get(c),until,'Il nuovo orologio deve precedere la conferma')
  assert.equal(c.events.filter(e=>e.type==='waited'&&e.kind===kind).length,1)
  assert.deepEqual(goods(c.game),initial)
  assert.equal(c.game.nextBreak,null)
 }
 await t.expect(()=>t.metrics().sync.frames>frames,'Stati condivisi dopo il voto')
 t.report('unanimità',{kind,before,until,score:a.game.score,stock:a.game.stock,cash:a.game.s.cash})
}

async function ship(t){
 await t.start()
 const [giuseppe,barbara,miky]=t.clients
 giuseppe.send('use',{id:'hub'})
 await t.expect(()=>giuseppe.has('hub','hub'),'Briefing in cabina')
 await walk(t,[giuseppe,miky],'n2',h=>h.id==='miky'&&h.x<-10)
 giuseppe.send('use',{id:'n2'})
 await t.expect(()=>giuseppe.has('note','n2'),'Giornale di bordo')
 giuseppe.send('radar')
 await t.team(x=>x.job.step===1,'Primo passaggio della staffetta')
 await walk(t,[giuseppe,miky],'hub')
 await walk(t,[giuseppe,barbara],'p1',h=>h.id==='barbara'&&h.x>10)
 giuseppe.send('power')
 await t.team(x=>x.job.done&&x.s.jobs===1&&x.score===25,'Secondo passaggio della staffetta')
 assert.ok(giuseppe.game.player.fx>0)
 giuseppe.send('use',{id:'p1'})
 await t.team(x=>x.s.foundBy.p1==='giuseppe'&&x.stock===1,'Pezzo del salottino')
 await walk(t,[giuseppe,barbara],'h1')
 for(const p of [giuseppe,barbara])p.send('use',{id:'h1'})
 await t.team(x=>x.s.heroes.every(safe)&&x.s.heroes.slice(0,2).every(h=>h.hidden),'Squadra al riparo')
 await ballot(t,'turno',240)
 await t.team(x=>x.s.turn===1&&x.job.step===0&&x.s.jobs===1&&x.score===75,'Nuova staffetta')
 assert(t.every(p=>!p.saves.size))
}

async function square(t,path){
 let checkpoint
 try{checkpoint=JSON.parse(await readFile(path,'utf8'))[LAMPEDUSA]}
 catch{throw Error('Impossibile leggere gli scali di prova')}
 assert.ok(checkpoint?.record&&checkpoint.total>=8,'Manca lo scalo a Lampedusa')
 // Si lasciano i vecchi posti e si rientra dalle stesse quattro connessioni
 // logiche, con socket nuovi. Solo il primo dispositivo presenta la ricevuta.
 await Promise.all(t.clients.map(async c=>{
  c.expectedClose=true
  const closed=once(c.ws,'close')
  c.send('leave')
  const [status]=await closed
  assert.equal(status,1000)
 }))
 const [leader,...guests]=t.clients
 await leader.connect(null,checkpoint.record)
 for(const p of guests)await p.connect(leader.code)
 await t.expect(()=>t.every(p=>p.room.peers.length===4),'Quattro in sala allo scalo')
 leader.send('start')
 await t.checkpoint('Lampedusa')
 const seller=t.clients[2]
 const {id,bonus,until}=seller.game.contract
 assert.equal(until,LAMPEDUSA+60)
 await walk(t,[seller],id,h=>h.id==='miky'&&h.z<-3)
 seller.send('use',{id})
 await t.expect(()=>seller.has('buyer',id),'Apertura della trattativa')
 const {floor,quote}=seller.game.offer(id)
 seller.send('trade',{price:floor,quote})
 await t.team(g=>g.contract.done&&g.s.cash===floor+bonus&&g.stock===checkpoint.total-1,'Contratto concluso')
 await ballot(t,'contratto',until)
 await t.team(g=>!g.contract.done&&g.contract.until===until+60&&g.s.contracts===1,'Giro successivo senza doppi premi')
 await t.vote('fine')
 await t.team(g=>g.s.phase==='end','Conto di squadra')
 assert.equal(new Set(t.clients.map(p=>p.game.score)).size,1)
}

const receipts=process.env.PITIO_TEST_RECEIPTS
const onlyMarket=process.argv.includes('--solo-contratto')
assert(!onlyMarket||receipts,'Per --solo-contratto serve PITIO_TEST_RECEIPTS')
await fourClients(async t=>{
 if(!onlyMarket)await ship(t)
 if(receipts)await square(t,receipts)
 assert.equal(t.metrics().sync.desync,0)
},origin)
