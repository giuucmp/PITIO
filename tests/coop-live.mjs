// Circa 61 minuti di orologio reale, compresi filmati, pausa e risveglio.
// Esegue la simulazione dell'app senza sostituire timer o richiamare update().
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {END,LINOSA,LAMPEDUSA} from '../src/game.js'
import {fourClients} from './coop-journey.mjs'

await fourClients(async t=>{
 const [a,b,c,d]=t.clients
 const started=performance.now()
 const until=async time=>{
  const left=Math.max(0,time-a.game.s.time)
  await t.expect(()=>{
   if(t.clients.some(p=>['caught','lost'].includes(p.game.s.phase)))throw new Error('Partita interrotta al secondo '+a.game.s.time)
   return t.every(p=>p.state.mode==='game'&&p.game.s.time>=time)
  },'ora di gioco '+time,left*1000+120000,300)
 }
 async function sleepAndWake(){
  const before=t.clients.map(p=>p.stats.pings)
  for(const p of t.clients){p.away=true;p.send('away',{value:true})}
  await t.expect(()=>t.every(p=>p.room.peers.every(actor=>!actor.online)),'quattro app in background')
  const stopped=t.room.game.s.time
  await delay(24000)
  assert.equal(t.room.game.s.time,stopped)
  assert(t.every(p=>p.stats.pings>before[p.index]),'Heartbeat assente in background')
  for(const p of t.clients){p.away=false;p.send('away',{value:false})}
  await t.expect(()=>t.every(p=>p.room.peers.every(actor=>actor.online)),'risveglio')
  await t.team(g=>g.s.time>stopped,'ripartenza del tempo')
  t.report('risveglio',{secondsPaused:24,pings:t.clients.map(p=>p.stats.pings)})
 }

 await t.start()
 await t.travel()
 // Come Online.tick a joystick fermo. Il traffico non sostituisce i ping WS.
 const idle=setInterval(()=>{
  for(const p of t.clients){
   if(p.connected&&!p.away&&p.state.mode==='game'&&!p.room.paused&&p.game.playing&&!p.game.player.busy)p.move()
  }
 },248)
 const progress=setInterval(()=>t.report('misura',{time:a.game.s.time,...t.metrics()}),300000)
 try{
  await until(25);await t.collect(a,'p1',{race:true})
  await until(85);await t.gear(a,'chiave')
  await until(180);await t.collect(c,'p2')
  await until(270);await t.collect(d,'p3')
  await until(350);await t.collect(b,'p4',{invalid:true})
  await until(480);await t.reconnect(b,25000)
  await until(610);await t.collect(a,'p5')
  await until(715);await t.gear(c,'scala')
  await until(755);await t.collect(c,'p6')
  await until(890);await t.collect(b,'p7')
  await until(1010);await t.collect(d,'p8')
  await until(1170);await t.pause(12000)
  await until(1300);await t.collect(c,'p9')
  await until(1530);await t.collect(d,'p10')
  await until(1660);await t.gear(a,'badge')
  await until(1760);await sleepAndWake()
  await until(LINOSA-4);await t.checkpoint('Linosa')
  assert.equal(a.game.stock,10)
  await until(2020);await t.collect(a,'p11')
  await until(2140);await t.collect(d,'p12')
  await until(2250);await t.collect(b,'p13')
  await until(2360);await t.collect(c,'p14')
  await until(2470);await t.collect(b,'p15')
  await until(2630)
  const previous=t.leader()
  await t.reconnect(previous,10000)
  assert.notEqual(t.leader(),previous,'Il comando deve passare al compagno rimasto')
  await until(LAMPEDUSA-4);await t.checkpoint('Lampedusa')
  assert.equal(a.game.stock,15)
  for(const p of t.clients)await t.hide(p)
  for(let i=0;i<12;i++){
   await until(LAMPEDUSA+i*60+6)
   await t.trade(i%4,i===0)
   for(const p of t.clients)await t.hide(p)
  }
  await until(END)
  await t.team(g=>g.s.phase==='end'&&g.s.time===END&&g.stock===3&&g.s.contracts===12,'conclusione naturale')
  assert.equal(new Set(t.clients.map(p=>p.game.score)).size,1)
  const duration=(performance.now()-started)/1000
  assert(duration>=3600,'La prova deve durare almeno un’ora')
  assert(t.every(p=>p.stats.pings>=120))
  const {sync}=t.metrics()
  assert(sync.frames>=30000)
  assert.equal(sync.desync,0)
  t.report('arrivo',{duration,score:a.game.score,cash:a.game.s.cash,stock:a.game.stock,contracts:a.game.s.contracts,...t.metrics()})
  await t.toLobby()
 }finally{
  clearInterval(idle)
  clearInterval(progress)
 }
})
