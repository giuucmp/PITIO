import test from 'node:test'
import assert from 'node:assert/strict'
import {Game, LAMPEDUSA, END, PRICE_MIN, PRICE_MAX} from '../src/game.js'
import {levels} from '../src/world.js'
import {marketStats, marketTime, potential} from '../src/market.js'

function piazza(count=15){
 const g=new Game(levels)
 g.s.time=LAMPEDUSA
 g.s.pieces=Array.from({length:count},(_,i)=>'p'+(i+1))
 g.arrive()
 return g
}
function at(g,id){
 const {x,z}=g.clients.find(client=>client.id===id)
 Object.assign(g.player,{x,z,level:3})
 assert.equal(g.near().id,id)
 return g.offer(id)
}

test('I sei clienti della piazza mantengono gli identificativi delle vendite e il proprio profilo',()=>{
 const g=piazza()
 assert.deepEqual(g.clients.map(({id,label})=>[id,label,g.offer(id).profile]),[
  ['b0','Salvo Loco','Spavaldo'],
  ['b1','Sergio','Distratto'],
  ['b2','La chiwawa','Affettuosa'],
  ['b3','Pepè','Nervoso'],
  ['b4','Il Nano','Scontroso'],
  ['b5','Il custanchiolo','Burlone'],
 ])
})

test('fum.io, sei profili e dodici giri con fasce e scadenze coerenti',()=>{
 const g=piazza(), seen=new Set()
 assert.equal(marketTime(g).remaining,720)
 assert.equal(new Set(g.clients.map(c=>g.offer(c.id).profile)).size,6)
 for(let slot=0;slot<12;slot++){
  g.s.time=LAMPEDUSA+slot*60
  g.newContract()
  const t=marketTime(g)
  assert.equal(t.slot,slot)
  assert.equal(t.seconds,60)
  for(const client of g.clients){
   const o=g.offer(client.id)
   assert(o.min>=PRICE_MIN && o.min<o.floor+1 && o.floor<o.max && o.max<=PRICE_MAX)
   assert(o.floor<o.raise && o.raise<=o.max)
   assert(!seen.has(o.quote))
   seen.add(o.quote)
   assert.deepEqual(o,g.offer(client.id))
   assert.equal(o.bonus,g.contract.id===client.id?g.contract.bonus:0)
   if(o.bonus)assert.equal(o.floor,g.contract.min)
   assert.equal(o.forecast==null,slot===11)
  }
  g.s.time+=59.95
  assert.equal(marketTime(g).seconds,1)
 }
 assert.equal(seen.size,72)
 g.s.time=END
 assert.equal(marketTime(g).seconds,0)
 assert.equal(marketTime(g).remaining,0)
})

test('Un preventivo scaduto, malformato o intestato a un altro cliente non muove merce',()=>{
 const g=piazza(), id=g.contract.id, original=at(g,id)
 const wrong=g.offer('b0').quote
 for(const value of [0,-5,NaN,null,undefined,PRICE_MAX+1,'55',17.5])assert.equal(g.trade(value,original.quote).kind,'invalid')
 for(const code of [wrong,'',null,{}])assert.equal(g.trade(original.floor,code).kind,'stale')
 assert.deepEqual(g.s.buyers,{})
 g.s.time=LAMPEDUSA+60
 g.newContract()
 assert.equal(g.trade(original.floor,original.quote).kind,'stale')
 g.player.x=0;g.player.z=0
 assert.equal(g.trade(PRICE_MIN,g.offer(id).quote).kind,'invalid')
 assert.equal(g.s.sold,0)
 assert.equal(g.s.cash,0)
 assert.equal(g.s.contracts,0)
})

test('La controfferta conserva la scorta, resta valida quando si riapre e si chiude una volta',()=>{
 const g=piazza(), id=g.contract.id, offer=at(g,id)
 const before=g.score
 assert.equal(g.trade(offer.max,offer.quote).kind,'counter')
 const next=g.offer(id)
 assert(next.floor>offer.floor && next.floor<offer.max)
 assert.equal(next.counter,next.floor)
 assert.equal(next.round,1)
 assert.equal(next.wait,0)
 assert.equal(g.s.cash,0)
 assert.equal(g.stock,15)
 assert.equal(g.trade(offer.max,offer.quote).kind,'stale')
 const restored=new Game(levels,JSON.parse(JSON.stringify(g.s)))
 assert.equal(restored.offer(id).quote,next.quote)
 const gain=potential(next,next.counter)
 const sale=restored.trade(next.counter,next.quote)
 assert.equal(sale.kind,'sold')
 assert.equal(restored.stock,14)
 assert.equal(restored.s.cash,next.counter+offer.bonus)
 assert.equal(restored.s.contracts,1)
 assert.equal(restored.score-before,gain.points)
 assert.equal(restored.s.deals.length,1)
 assert.equal(restored.s.deals[0].piece,'p1')
 assert.equal(restored.s.deals[0].round,1)
 assert.equal(restored.offer(id).wait,80)
 assert.equal(restored.trade(next.counter,next.quote).kind,'stale')
 assert.equal(restored.s.sold,1)
})

test('Rilanci esauriti, rinuncia, soglia contrattuale e riapertura del minuto seguente',()=>{
 const g=piazza(),id=g.contract.id
 let o=at(g,id)
 assert.equal(o.rounds,2)
 for(let i=0;i<o.rounds;i++){
  const result=g.trade(o.max,o.quote)
  assert.equal(result.kind,'counter')
  o=g.offer(id)
 }
 assert.equal(g.trade(PRICE_MAX,o.quote).kind,'rejected')
 assert.equal(g.offer(id).wait,25)
 assert.equal(g.trade(PRICE_MIN).kind,'wait')
 assert.equal(g.s.contracts,0)
 assert.equal(g.s.cash,0)
 g.s.time+=26
 o=g.offer(id)
 assert.equal(o.round,0)
 assert.equal(g.trade(g.contract.min-1,o.quote).kind,'sold')
 assert.equal(g.s.contracts,0)
 assert.equal(g.s.cash,g.contract.min-1)
 g.s.time=LAMPEDUSA+60
 g.newContract()
 assert.notEqual(g.contract.id,id)
 assert.equal(g.offer(id).wait,46)
})

test('Le offerte concorrenti con un solo pezzo non duplicano la vendita o il premio',()=>{
 const g=piazza()
 // Finestre aperte in parallelo su due telefoni e stato elaborato dal server.
 const id=g.contract.id,q1=at(g,id),q2=at(g,'b0')
 g.s.sold=14
 at(g,id)
 assert.equal(g.trade(q1.floor,q1.quote).kind,'sold')
 assert.equal(g.s.phase,'end')
 assert.equal(g.stock,0)
 g.s.active='barbara'
 Object.assign(g.player,g.clients[0])
 assert.notEqual(g.trade(q2.floor,q2.quote).kind,'sold')
 assert.equal(g.s.sold,15)
 assert.equal(g.s.deals.length,1)
 assert.equal(g.s.deals[0].piece,'p15')
 assert.equal(g.s.cash,q1.floor+q1.bonus)
 assert.equal(g.s.contracts,1)
})

test('La squadra può concludere due proposte diverse nello stesso giro usando due pezzi distinti',()=>{
 const g=piazza(), id=g.contract.id
 const a=at(g,id), b=g.offer('b0')
 assert.equal(g.trade(a.floor,a.quote).kind,'sold')
 g.s.active='kate'
 at(g,'b0')
 assert.equal(g.trade(b.floor,b.quote).kind,'sold')
 assert.deepEqual(g.s.deals.map(d=>[d.hero,d.piece]),[['giuseppe','p1'],['kate','p2']])
 assert.equal(g.stock,13)
 assert.equal(g.s.contracts,1)
})

test('È possibile giocare tutti i dodici minuti, rispettare i contratti e conservare tre pezzi',()=>{
 const g=piazza(),before=g.score
 for(let slot=0;slot<12;slot++){
  const {id,min}=g.contract
  const o=at(g,id)
  assert.equal(o.wait,0)
  assert.equal(g.trade(min,o.quote).kind,'sold')
  Object.assign(g.player,{x:0,z:0})
  g.s.grace=61
  g.tick(60)
 }
 assert.equal(g.s.phase,'end')
 assert.equal(g.stock,3)
 const stats=marketStats(g)
 assert.equal(g.s.contracts,12)
 assert.equal(stats.gain,g.s.cash-30*g.s.sold)
 assert.equal(g.score-before,stats.gain)
 assert.equal(stats.clients,6)
 assert.equal(stats.streak,12)
 assert(stats.badges.filter(b=>b.done).length>=2)
 g.resume()
 assert.equal(g.s.cash,0)
 assert.equal(g.stock,15)
 assert.equal(marketStats(g).streak,0)
})

test('Un giocatore attento può superare le offerte sicure e chiudere con tutti i traguardi',()=>{
 const g=piazza(),safe=piazza()
 for(let slot=0;slot<12;slot++){
  const {id}=g.contract
  const minimum=at(safe,id)
  assert.equal(safe.trade(minimum.floor,minimum.quote).kind,'sold')
  let o=at(g,id),result
  do{
   const ask=slot===10?70:o.round<o.rounds?o.raise:o.floor
   result=g.trade(ask,o.quote)
   o=g.offer(id)
  }while(result.kind==='counter')
  assert.equal(result.kind,'sold')
  for(const game of [g,safe]){
   game.s.grace=61
   game.tick(60)
  }
 }
 assert.equal(g.stock,3)
 assert.equal(g.s.contracts,12)
 assert(g.score>safe.score)
 assert.equal(marketStats(g).badges.filter(b=>b.done).length,4)
 assert(marketStats(g).negotiated>0)
 assert.equal(marketStats(safe).negotiated,0)
})

test('Dal minimo di sbarco, accettare sempre sotto i 30 punti riduce il totale',()=>{
 const g=piazza(8)
 const before=g.score, o=at(g,'b5')
 assert(o.floor<30)
 assert.equal(g.trade(o.floor,o.quote).kind,'sold')
 assert.equal(g.stock,7)
 assert.equal(g.score-before,o.floor-30)
 assert.equal(marketStats(g).gain,o.floor-30)
 assert.equal(g.s.phase,'market')
})

test('Il quarto incarico collega i tre attrezzi alla stima di Giuseppe per fum.io',()=>{
 const g=new Game(levels)
 const mission=()=>g.quests.find(q=>q.id==='giuseppe')
 assert.equal(g.quests.length,4)
 assert.equal(mission().done,false)
 for(const [k,id] of ['chiave','badge','scala'].entries()){
  const level=levels.findIndex(deck=>deck.items.some(i=>i.id===id))
  const {x,z}=levels[level].items.find(i=>i.id===id)
  g.regroup(level,x,z)
  g.interact(id)
  g.interact(id)
  assert.equal(mission().count,k+1)
 }
 assert.equal(mission().done,true)
 assert.equal(g.s.bonus,50)
 g.s.pieces=Array.from({length:9},(_,i)=>'p'+(i+1))
 g.sail(LAMPEDUSA)
 const play=new Game(levels,g.save)
 const empty=piazza(9)
 let margins=new Set()
 for(let n=0;n<12;n++){
  for(const client of play.clients){
   const first=at(play,client.id),other=at(empty,client.id)
   assert.equal(other.margin,null)
   assert.equal(first.quote,other.quote)
   assert.ok(['stretto','medio','ampio'].includes(first.margin))
   margins.add(first.margin)
  }
  play.s.time+=60;empty.s.time+=60
 }
 assert.equal(margins.size,3)
})

test('L’ultimo pezzo rimasto viene annunciato al singolare',()=>{
 const g=piazza(8)
 g.s.sold=6
 const next=at(g,'b0')
 assert.match(g.trade(next.floor).text,/Resta 1 pezzo$/)
 assert.equal(g.stock,1)
})
