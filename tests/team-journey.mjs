// Dalla cabina alla piazza. Con dist già compilata, dalla radice esegui
//   node tests/team-journey.mjs              per lo sbarco diretto a 8/15 (~110 s)
//   node tests/team-journey.mjs --completo   per Linosa e tutti i 15 pezzi (~200 s)
// Per un rilascio, --sito=https://... usa il server indicato tramite il
// protocollo ordinario. La configurazione predefinita ascolta su 127.0.0.1.
// Quattro socket e protocollo del joystick. La mappa e i sigilli sono noti
// ai piloti automatici. Nessun accesso alla simulazione della stanza, nessuna
// modifica a posizioni o tempo. Anche il prologo dura il minuto ordinario.
// Con --riprendi verifica anche entrambi gli scali su due nuove stanze.
// PITIO_TEST_RECEIPTS salva in un nuovo file solo gli scali di prova,
// da riaprire sullo stesso servizio dopo un rilascio con deploy-restore.
// Questa prova non misura rendering, precisione dei tocchi o latenza mobile.
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {fourClients} from './coop-journey.mjs'
import {objects} from '../src/world.js'
import {makeTrial} from '../src/seals.js'
import {LINOSA,LAMPEDUSA} from '../src/game.js'

const endpoint=process.argv.find(a=>a.startsWith('--sito='))?.slice(7)
const full=process.argv.includes('--completo')
const count=full?15:8
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

// Usa il seme privato ricevuto dal server. Lascia scorrere in tempo reale
// la sequenza, la lancetta o i tocchi sui tratti come in src/puzzles.js.
async function solve(p,id,seed){
 const trial=makeTrial(id,seed)
 let moves,ms
 if(trial.order){
  moves=trial.order
  ms=moves.length*(770-trial.level*55+340)
 }else if(trial.offsets){
  let angle=115
  moves=trial.offsets.map(delta=>{
   const hit=angle%360
   angle+=delta
   return hit
  })
  ms=(angle-trial.offsets.at(-1))*(2850-trial.level*235)/360
 }else{
  moves=trial.path.slice(1,-1).flatMap(k=>{
   const {straight,angle}=trial.tiles[k],period=straight?180:360
   return Array((period-angle%period)%period/90).fill(k)
  })
  ms=420*moves.length
 }
 await delay(1100+ms)
 p.send('solve',{id,attempt:0,moves})
}

await fourClients(async t=>{
 const [giuseppe,barbara,miky,kate]=t.clients
 const stats=t.clients.map(p=>({hero:p.hero,moves:0,metres:0,maxHeat:0,walking:false}))
 let together=false

 // Decidi la direzione a ogni nuovo fotogramma ricevuto. Fermati solo
 // quando la mano seleziona davvero il bersaglio, anche fra oggetti vicini.
 async function walk(p,id,range){
  const g=p.game,item=objects[id],nav=g.nav[item.level],record=stats[p.index]
  assert.equal(g.player.level,item.level,'Ponte per '+id)
  record.walking=true
  let last,previous,called=false
  await t.expect(()=>{
   if(!g.playing)throw Error('Partita interrotta durante il percorso verso '+id)
   if(last===g.s.time)return
   const pos=g.player,delta=distance(pos,item)
   if(previous){
    // Posizioni arrotondate al centimetro e tempo al millisecondo.
    const step=distance(pos,previous)
    assert(step<=3.72*(g.s.time-last)+.03,'Movimento troppo veloce per '+p.hero+' verso '+id)
    record.metres+=step
   }
   previous={x:pos.x,z:pos.z}
   last=g.s.time
   record.maxHeat=Math.max(record.maxHeat,g.s.heat)
   if(g.s.heroes.every(h=>h.moving))together=true

   // Un fermo sospende il percorso. Il compagno sullo stesso ponte
   // devia verso chi chiede aiuto e lo libera solo a portata di mano.
   if(pos.held){
    if(!called){p.send('ping',{kind:'rescue'});called=true}
    return
   }
   called=false
   const other=g.s.heroes.find(h=>h.held&&h.level===pos.level&&distance(h,pos)<14)
   if(other&&distance(pos,other)<2.5&&nav.clear(pos,other)){
    p.move()
    p.send('rescue',{id:other.id})
    return
   }
   if(!other&&g.near()?.id===id&&delta<=1.55)return true
   if(!other&&range&&delta<range&&!pos.cd&&!pos.fx)p.send('power')
   const goal=other||item
   const to=nav.clear(pos,goal,.31)?goal:nav.path(pos,goal).find(v=>nav.clear(pos,v,.30))
   assert(to,'Nessuna rotta per '+id+' da '+JSON.stringify(previous))
   const length=Math.max(.42,distance(pos,to))
   p.move((to.x-pos.x)/length,(to.z-pos.z)/length)
   record.moves++
  },p.hero+' verso '+id,35000,12)
  p.move()
  const stop=p.seq
  await t.expect(()=>p.state.seq>=stop&&!g.player.moving,'Arresto di '+p.hero+' presso '+id)
  assert.equal(g.near()?.id,id,'Oggetto selezionato al rilascio del joystick')
  record.walking=false
 }

 async function go(p,id,range){
  const g=p.game,target=objects[id],name=p.hero+' '+id
  await walk(p,id,range)
  const action=g.interaction().kind
  if(action==='power'||action==='light'){
   p.send('use',{id})
   await t.expect(()=>g.interaction().kind!==action,'Requisito di '+name)
  }
  const interaction=g.interaction().kind
  p.send('use',{id})
  switch(target.type){
   case 'hub':case 'note':case 'buyer':
    await t.expect(()=>p.has(target.type,id),name)
    assert(t.every(q=>p===q||!q.has(target.type,id)),'Pannello privato di '+name)
    break
   case 'gear':await t.team(game=>game.s.gear.includes(id),name);break
   case 'portal':await t.expect(()=>g.player.level===target.to,name);break
   case 'hide':await t.expect(()=>g.s.hidden,name);break
   case 'piece':
    if(interaction==='seal'){
     await t.expect(()=>p.has('seal',id)&&g.player.busy,'Sigillo di '+name)
     assert(t.every(q=>p===q||!q.has('seal',id)))
     const {seed}=p.events.find(e=>e.type==='seal'&&e.id===id)
     await solve(p,id,seed)
     if(target.need==='scala')await t.expect(()=>p.has('climb',id),'Salita di '+name)
    }else assert.equal(interaction,'take',name)
    await t.team((game,q)=>game.s.foundBy[id]===p.hero&&q.has('piece',id)&&!game.s.heroes[p.index].busy,'Raccolta di '+name)
    const event=p.events.find(e=>e.type==='piece'&&e.id===id)
    assert.equal(event.hero,p.hero)
    t.report('raccolta',{id,hero:p.hero,total:event.total,time:g.s.time})
    break
   default:throw Error('Interazione imprevista '+id)
  }
  if(target.dark&&g.s.light){p.send('light');await t.expect(()=>!g.s.light,'Torcia spenta')}
 }

 // Il numero facoltativo dopo l'identificatore indica a quanti metri
 // attivare il potere lungo il cammino, prima di entrare nella ronda.
 async function route(p,commands){
  for(const cmd of commands.split(' ')){
   const [id,range]=cmd.split(':')
   await go(p,id,Number(range))
  }
 }

 async function secondLeg(){
  await t.vote('linosa')
  await t.checkpoint('Linosa')
  async function bridge(){
   await route(barbara,'chiave:14 p12 h2')
   await t.expect(()=>barbara.game.player.cd<=10,'Ricarica di Barbara al riparo',55000)
   await route(barbara,'up p15:37 h10')
  }
  await Promise.all([
   route(giuseppe,'h6 h8 h5 p5:12 h7 h5'),
   bridge(),
   route(miky,'cab2 down p14:9 h8'),
   route(kate,'cab2 down badge h5 p13:30 h7 h5')
  ])
  await t.team(g=>g.stock===13,'Garage e plancia')
  await Promise.all([route(giuseppe,'cab1 p11:15'),route(kate,'cab1 p3:22')])
  await t.team(g=>g.stock===15,'Tutti i pezzi a bordo')
 }

 await t.start()
 const idle=setInterval(()=>{
  for(const p of t.clients){
   if(p.connected&&p.state.mode==='game'&&p.game.playing&&!p.game.player.busy&&!p.game.player.held&&!stats[p.index].walking)p.move()
  }
 },250)
 try{
  await go(giuseppe,'hub')
  await Promise.all([
   route(giuseppe,'down scala p6 p7:11'),
   route(barbara,'n1 h2 n4 p2 p4:15 h4'),
   route(miky,'p1 up p9:20 h10'),
   route(kate,'up p8:12 p10 h11')
  ])
  assert(together,'I quattro giocatori devono muoversi anche simultaneamente')
  assert(stats.every(s=>s.metres>50),'Percorso incompleto dalla cabina')
  await t.team(g=>g.stock===8&&g.s.heroes.every(h=>g.contribution(h.id)===2),'Due pezzi a testa')
  if(full)await secondLeg()
  for(const p of t.clients){
   const totals=p.events.filter(e=>e.type==='piece').map(e=>e.total)
   assert.deepEqual(totals,Array.from({length:count},(_,i)=>i+1),'Contatore della squadra')
   const actors=kind=>p.events.filter(e=>e.type===kind).map(e=>e.hero).sort()
   assert.deepEqual(actors('rescue'),actors('held'),'Ogni fermo deve risolversi con il soccorso')
   assert(!p.game.player.held)
  }
  const events=t.clients.flatMap(p=>p.events)
  assert.equal(events.filter(e=>e.type==='seal').length,full?9:6)
  assert.equal(events.filter(e=>e.type==='climb').length,2)
  const rescues=giuseppe.events.filter(e=>e.type==='rescue')
  t.report('squadra',{stats,rescues,links:giuseppe.game.s.links,foundBy:giuseppe.game.s.foundBy})

  await t.vote('lampedusa')
  await t.checkpoint('Lampedusa')
  for(const p of t.clients){
   assert.equal(p.saves.get(LINOSA)?.total,8)
   assert.equal(p.saves.get(LAMPEDUSA)?.total,count)
   assert.equal(p.game.s.phase,'market')
   assert.equal(p.game.player.level,3)
  }

  // Quattro clienti distinti e una controfferta sul contratto del turno.
  const {id,bonus}=miky.game.contract
  const buyers=['b0','b3',id,'b2']
  assert.equal(new Set(buyers).size,4)
  await Promise.all(t.clients.map((p,i)=>go(p,buyers[i])))
  const offer=miky.game.offer(id)
  miky.send('trade',{price:offer.max,quote:offer.quote})
  await t.team(g=>g.offer(id).round===1&&g.stock===count,'Controfferta condivisa')
  const bids=t.clients.map((p,i)=>p.game.offer(buyers[i]))
  const cash=bids.reduce((sum,o)=>sum+o.floor,bonus)
  t.clients.forEach((p,i)=>p.send('trade',{price:bids[i].floor,quote:bids[i].quote}))
  await t.team(g=>g.stock===count-4&&g.s.sold===4&&g.s.cash===cash&&g.s.order.done,'Vendite simultanee')
  for(const p of t.clients){
   const {deals}=p.game.s
   assert.equal(deals.length,4)
   assert.equal(new Set(deals.map(d=>d.piece)).size,4)
   for(const [i,q] of t.clients.entries()){
    const deal=deals.find(d=>d.hero===q.hero)
    assert.equal(deal.buyer,buyers[i])
    assert.equal(deal.price,bids[i].floor)
   }
  }
  await t.vote('fine')
  await t.team(g=>g.s.phase==='end','Conclusione della serata')
  assert.equal(new Set(t.clients.map(p=>p.game.score)).size,1)
  assert(t.every(p=>p.stats.connections===1&&p.stats.pings>0&&p.room.peers.filter(x=>x.online).length===4))
  t.report('fine',{deals:miky.game.s.deals,cash,score:miky.game.score})
  if(process.env.PITIO_TEST_RECEIPTS){
   const {writeFile}=await import('node:fs/promises')
   await writeFile(process.env.PITIO_TEST_RECEIPTS,JSON.stringify(Object.fromEntries(giuseppe.saves)),{mode:0o600,flag:'wx'})
  }
  if(process.argv.includes('--riprendi'))return kate.saves
 }catch(error){
  t.report('interruzione',{stats,positions:t.clients.map(p=>{
   const {id,x,z,level,held}=p.game.player
   return {id,x,z,level,held,time:p.game.s.time,near:p.game.near()?.id}
  })})
  throw error
 }finally{clearInterval(idle)}
},endpoint?new URL(endpoint).origin:null)
