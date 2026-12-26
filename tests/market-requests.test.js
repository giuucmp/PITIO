import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,LAMPEDUSA,END} from '../src/game.js'
import {TeamGame} from '../net/team-game.js'
import {inventory,motion,applyInventory,readMotion} from '../src/packets.js'
import {levels} from '../src/world.js'
import {marketStats,potential} from '../src/market.js'

function square(size=15,Type=Game){
 const g=new Type(levels)
 g.s.pieces=Array.from({length:size},(_,i)=>'p'+(i+1))
 g.s.time=LAMPEDUSA
 g.arrive()
 return g
}

function visit(g,id,hero='giuseppe'){
 if(g.focus)g.focus(hero)
 else g.s.active=hero
 const {x,z}=g.clients.find(c=>c.id===id)
 Object.assign(g.player,{x,z,level:3})
 assert.equal(g.near().id,id)
 return g.offer(id)
}

test('Sergio premia Giuseppe sul pari dopo una controfferta, mai sul sicuro o una seconda volta',()=>{
 const g=square(),before=g.score
 const start=visit(g,'b1')
 assert.equal(start.quote,'b1.0.0.0.51.20')
 assert.equal(start.request?.hero,'giuseppe')
 assert.equal(potential(start,52,'giuseppe').income,72)
 assert.equal(g.trade(67,start.quote).kind,'counter')
 assert.equal(g.stock,15)
 assert.equal(g.s.cash,0)
 const o=g.offer('b1')
 assert.equal(potential(o,54,'giuseppe').income,74)
 assert.equal(potential(o,55,'giuseppe').income,75)
 assert.equal(potential(o,56,'kate').income,76)
 assert.equal(potential(o,56,'giuseppe').income,87)
 assert.equal(g.trade(56,o.quote).kind,'sold')
 assert.equal(g.s.deals[0].bonus,20)
 assert.equal(g.s.deals[0].extra,11)
 assert.equal(g.trade(56,o.quote).kind,'stale')
 assert.equal(g.s.deals.length,1)
 assert.equal(g.stock,14)
 assert.equal(g.s.cash,87)
 assert.equal(g.s.contracts,1)
 assert.equal(g.score-before,57)
 assert.equal(marketStats(g).gain,57)
})

test('Sei richieste diverse, con prezzo, autore e numero di rilanci verificati dal gioco',()=>{
 // In ciascuna scena gli altri giri sono trascorsi senza alcuna vendita.
 for(const [slot,id,hero,steps,ask,extra] of [
  [0,'b1','giuseppe',[67],56,11], // un numero pari dopo la prima risposta
  [1,'b0','barbara',[],58,9],     // Salvo Loco accetta fino a tre in più
  [2,'b5','miky',[55],47,12],     // Il custanchiolo chiede un rilancio
  [3,'b4','kate',[],39,10],        // Il Nano vuole un multiplo di tre
  [4,'b3','giuseppe',[],46,8],     // cifra esatta di Pepè
  [5,'b2','barbara',[52,52],40,14], // La chiwawa vuole trattare due volte
 ]){
  const g=square()
  g.s.time+=slot*60
  g.newContract()
  const o=visit(g,id,hero)
  assert.equal(o.request?.hero,hero,id)
  for(const price of steps){
   assert.equal(g.trade(price,g.offer(id).quote).kind,'counter')
   assert.equal(g.s.cash,0)
  }
  const now=g.offer(id)
  assert.equal(potential(now,now.floor,hero).income,now.floor+o.bonus)
  assert.equal(potential(now,ask,hero).income,ask+o.bonus+extra)
  assert.equal(g.trade(ask,now.quote).kind,'sold',id)
  assert.equal(g.s.cash,ask+o.bonus+extra,id)
  assert.equal(g.s.deals[0].hero,hero)
  assert.equal(g.s.deals[0].extra,extra)
 }
})

test('Sbagliare cifra, momento o personaggio conserva la vendita ordinaria e il contratto',()=>{
 for(const [bids,hero,price] of [
  [[], 'giuseppe',52],[[67],'kate',56],[[67],'giuseppe',55],[[67,67],'giuseppe',58],
 ]){
  const g=square()
  visit(g,'b1',hero)
  for(const bid of bids)assert.equal(g.trade(bid).kind,'counter')
  assert.equal(g.trade(price).kind,'sold')
  assert.equal(g.s.cash,price+20)
  assert.equal(g.s.deals[0].extra||0,0)
  assert.equal(g.s.contracts,1)
  assert.equal(g.stock,14)
 }
})

test('Il Passaparola è facoltativo e usa un secondo pezzo, senza contare come secondo contratto',()=>{
 const g=square(8),before=g.score
 const pending=visit(g,'b3','barbara')
 assert.equal(pending.request,null)
 const original=visit(g,'b1')
 const reply=g.trade(51,original.quote)
 assert.equal(reply.kind,'sold')
 assert.match(reply.text,/Pepè/)
 assert.equal(g.s.cash,71)
 assert.equal(g.stock,7)
 assert.equal(g.nextBreak.kind,'contratto')
 const pepe=visit(g,'b3','barbara')
 assert.equal(pepe.quote,pending.quote)
 assert.equal(pepe.request?.from,'b1')
 assert.equal(pepe.request?.hero,'barbara')
 assert.equal(potential(pepe,37,'giuseppe').income,37)
 assert.equal(potential(pepe,37,'barbara').income,63)
 const sold=g.trade(37,pending.quote)
 assert.equal(sold.kind,'sold')
 assert.match(sold.text,/\+26 G/)
 assert.equal(g.s.cash,134)
 assert.equal(g.stock,6)
 assert.equal(g.s.contracts,1)
 assert.equal(g.s.deals[1].from,'b1')
 assert.equal(g.s.deals[1].bonus,0)
 assert.equal(g.s.deals[1].extra,26)
 assert.equal(marketStats(g).extra,26)
 assert.equal(marketStats(g).referrals,1)
 assert.equal(marketStats(g).streak,1)
 assert.equal(g.score-before,74)
 assert.equal(g.clients.filter(c=>g.offer(c.id).request).length,0)
 assert.equal(g.trade(37,pending.quote).kind,'stale')
 assert.equal(g.nextBreak.kind,'contratto')
})

test('La dritta parte solo dopo il bonus e non manda la squadra da chi ha già comprato',()=>{
 const g=square()
 visit(g,'b1')
 assert.equal(g.trade(50).kind,'sold')
 assert.equal(g.s.contracts,0)
 assert.equal(g.clients.filter(c=>g.offer(c.id).request).length,0)
 g.resume()
 visit(g,'b3')
 assert.equal(g.trade(35).kind,'sold')
 visit(g,'b1')
 assert.equal(g.trade(51).kind,'sold')
 const chosen=g.clients.filter(c=>g.offer(c.id).request?.from)
 assert.equal(chosen.length,1)
 assert.ok(!['b1','b3'].includes(chosen[0].id))
 assert.equal(g.offer(chosen[0].id).wait,0)
 assert.equal(g.advanceBreak(g.nextBreak.until),true)
 assert.equal(g.clients.filter(c=>g.offer(c.id).request?.from).length,0)
 assert.equal(g.s.cash,106)
 assert.equal(g.stock,13)
})

test('Un cliente impegnato in un rilancio resta prenotato anche se è l’ultimo rimasto',()=>{
 const g=square()
 const offer=visit(g,'b3','barbara')
 assert.equal(g.trade(offer.max,offer.quote).kind,'counter')
 const held=g.offer('b3')
 for(const id of ['b0','b2','b4','b5']){
  const o=visit(g,id)
  assert.equal(g.trade(o.floor,o.quote).kind,'sold')
 }
 visit(g,'b1')
 assert.equal(g.trade(51).kind,'sold')
 assert.equal(g.contract.pass,undefined)
 assert.equal(g.nextBreak.kind,'contratto')
 assert.deepEqual(visit(g,'b3','barbara'),held)
 assert.equal(g.trade(held.floor,held.quote).kind,'sold')
 assert.equal(g.s.deals.at(-1).round,1)
 assert.equal(g.s.deals.at(-1).extra,undefined)
 assert.equal(g.stock,9)
})

test('Un cliente consigliato accetta anche il prezzo sicuro e chiude il Passaparola senza extra',()=>{
 const g=square(8)
 visit(g,'b1')
 g.trade(51)
 const o=visit(g,g.contract.pass.id,g.contract.pass.hero)
 assert.equal(g.trade(o.floor,o.quote).kind,'sold')
 assert.equal(g.contract.pass,undefined)
 assert.equal(g.trade(o.floor,o.quote).kind,'stale')
 assert.equal(g.s.cash,71+o.floor)
 assert.equal(g.s.contracts,1)
 assert.equal(g.stock,6)
 assert.equal(marketStats(g).referrals,0)
 assert.equal(marketStats(g).extra,0)
})

test('Un telefono rientrato ricostruisce extra, ruolo e prezzo dal pacchetto della squadra',()=>{
 const team=square(15,TeamGame),local=square()
 team.setRoster(['giuseppe','barbara'])
 function sync(){
  team.stash()
  applyInventory(local,structuredClone(inventory(team)))
  readMotion(local,motion(team,team.s.heroes[1],true),'barbara')
  assert.equal(local.score,team.score)
 }
 visit(team,'b3','barbara')
 visit(team,'b1')
 assert.equal(team.trade(67).kind,'counter')
 assert.equal(team.trade(56).kind,'sold')
 sync()
 const open=local.offer('b3')
 assert.equal(open.request?.hero,local.player.id)
 assert.deepEqual(open,team.offer('b3'))
 team.focus('barbara')
 assert.equal(team.trade(37,open.quote).kind,'sold')
 sync()
 assert.equal(local.s.cash,150)
 assert.equal(local.stock,13)
 assert.equal(marketStats(local).extra,37)
 assert.deepEqual(local.s.deals,team.s.deals)
 assert.deepEqual(marketStats(local),marketStats(team))
})

test('Un vecchio scalo senza registro permette di ottenere tutti i premi dei dodici giri',()=>{
 const save=structuredClone(square().save)
 delete save.deals
 const g=new Game(levels,save),before=g.score
 const heroes=new Set(),people=new Set()
 g.s.grace=800
 for(let slot=0;slot<12;slot++){
  const {id}=g.contract
  let o=g.offer(id)
  assert.ok(o.request,'Contratto senza richiesta al giro '+(slot+1))
  const {hero,extra}=o.request
  heroes.add(hero);people.add(id)
  visit(g,id,hero)
  while(o.request.need){
   assert.equal(g.trade(o.max,o.quote).kind,'counter')
   o=g.offer(id)
  }
  const price=o.request.first
  assert.ok(price>o.floor&&price<=o.max)
  assert.equal(g.trade(price,o.quote).kind,'sold')
  assert.equal(g.s.deals.at(-1).extra,extra)
  const pass=g.clients.find(c=>g.offer(c.id).request?.from===id)
  assert.ok(pass)
  assert.notEqual(g.offer(pass.id).request.hero,hero)
  g.tick(60)
 }
 assert.equal(g.s.time,END)
 assert.equal(g.s.phase,'end')
 assert.equal(g.stock,3)
 assert.equal(g.s.contracts,12)
 assert.equal(g.s.sold,12)
 assert.equal(heroes.size,4)
 assert.equal(people.size,6)
 assert.equal(marketStats(g).streak,12)
 assert.equal(marketStats(g).extra,128)
 assert.equal(g.score-before,g.s.cash-360)
 g.resume()
 assert.equal(g.s.cash,0)
 assert.equal(g.stock,15)
 assert.equal(marketStats(g).extra,0)
})

test('Con un solo pezzo nessuna seconda visita e nessun premio differito',()=>{
 const g=square(8)
 g.s.sold=7
 visit(g,'b1')
 assert.equal(g.trade(67).kind,'counter')
 assert.equal(g.trade(56).kind,'sold')
 assert.equal(g.s.phase,'end')
 assert.equal(g.s.cash,87)
 assert.equal(g.s.order.pass,undefined)
 assert.equal(g.stock,0)
 assert.equal(g.trade(56).kind,'invalid')
})

test('Chi ha già ricevuto il suo extra si ricorda della squadra e cambia richiesta al ritorno',()=>{
 for(const [slot,id,rounds,rule] of [
  [0,'b1',1,(n)=>n%2===1],
  [1,'b0',1,(n,f)=>n===f+1],
  [2,'b5',0,(n,f)=>n>=f+4],
  [3,'b4',1,(n)=>n%2===0],
  [4,'b3',0,(n)=>n%2===1],
  [5,'b2',1,(n,f)=>n===f+3],
 ]){
  const g=square()
  g.s.time+=slot*60
  g.newContract()
  const first=g.offer(id).request
  visit(g,id,first.hero)
  let o=g.offer(id)
  while(o.request.need){
   assert.equal(g.trade(o.max,o.quote).kind,'counter')
   o=g.offer(id)
  }
  assert.equal(g.trade(o.request.first,o.quote).kind,'sold')
  g.s.time+=360
  g.newContract()
  assert.equal(g.contract.id,id)
  const next=g.offer(id).request
  assert.ok(next?.again,id)
  assert.notEqual(next.hero,first.hero)
  assert.equal(next.need,rounds)
  visit(g,id,next.hero)
  for(let n=0;n<rounds;n++){
   o=g.offer(id)
   assert.equal(g.trade(o.max,o.quote).kind,'counter')
  }
  o=g.offer(id)
  for(let value=o.floor+1;value<o.max;value++){
   assert.equal(potential(o,value,next.hero).extra>0,rule(value,o.floor),id+' a '+value+' G')
  }
  assert.equal(g.trade(o.request.first,o.quote).kind,'sold')
  assert.ok(g.s.deals[1].extra>0)
 }
})

test('Una vendita comune non brucia la prima richiesta del cliente',()=>{
 const g=square()
 visit(g,'b1')
 assert.equal(g.trade(51).kind,'sold')
 g.s.time+=360
 g.newContract()
 const next=g.offer('b1')
 assert.equal(next.request?.again,false)
 assert.equal(next.request?.hero,'miky')
})
