// Due telefoni in piazza. La posizione e i pezzi iniziali sono preparati
// sul server locale. Scambio, proposta e vendite usano solo i comandi touch.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import {createGameServer} from '../server.js'
import {names,objects} from '../src/world.js'

const server=createGameServer({password:''})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const host='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const see=(p,selector,hasText=/.*/)=>p.locator(selector+':visible').filter({hasText}).first().waitFor()
async function phone(width,height){
 const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
 p.setDefaultTimeout(9000)
 p.on('pageerror',err=>errors.push(err.message))
 await p.addInitScript(()=>localStorage.setItem('pitio.mute','true'))
 await p.goto(host)
 await p.locator('#start:enabled').waitFor({timeout:30000})
 await tap(p,'online')
 return p
}
try{
 const clients=await Promise.all([phone(844,390),phone(390,844)])
 const [a,b]=clients
 await tap(a,'host')
 await see(a,'.seat.me')
 const code=await a.locator('.ticketCode b').innerText()
 await b.fill('#invite',code)
 await b.tap('#joinForm button')
 await see(b,'.seat.me')
 const room=server.hub.rooms.get(code),g=room.game
 await tap(a,'departGroup')
 await Promise.all(clients.map(p=>see(p,'#film')))
 room.update(60)
 await Promise.all(clients.map(p=>see(p,'#hud')))
 for(let i=1;i<=8;i++)g.collectPiece(objects['p'+i],g.focus(room.members[i%2].hero))
 assert.ok(g.sail())
 room.flush()
 await Promise.all(clients.map(p=>see(p,'#film')))
 room.update(6.1)
 const targets=['b1','b0']
 for(const [i,id] of targets.entries()){
  const {x,z,level}=objects[id]
  Object.assign(g.focus(room.members[i].hero),{x,z,level})
  g.s.grace=60
 }
 room.refresh(true)
 await Promise.all(clients.map((p,i)=>see(p,'#prompt',objects[targets[i]].label)))
 const [first,second]=room.members.map(m=>m.hero)
 await tap(a,'interact')
 await see(a,'[data-buyer="b1"]')
 await a.tap('[data-delta="1"]')
 const edited=await a.inputValue('#price')
 // Il rifiuto deve conservare anche la cifra selezionata.
 for(const accept of [false,true]){
  await tap(b,'crew')
  await tap(b,'swap:'+first)
  await tap(a,accept?'swapYes':'swapNo')
  await b.locator('#teamVote').waitFor({state:'hidden'})
  if(!accept)assert.equal(await a.inputValue('#price'),edited)
 }
 assert.deepEqual(room.members.map(m=>m.hero),[second,first])
 // Anche con il vecchio pannello in primo piano il nome cambia nel DOM.
 await a.locator('#who').filter({hasText:names[second]}).waitFor({state:'attached'})
 assert.equal(await a.locator('[data-buyer]').count(),0,'La trattativa del ruolo precedente è rimasta aperta')
 assert.equal(g.stock,8)
 assert.equal(g.s.cash,0)
 const buyers=targets.reverse(),bids=buyers.map(id=>g.offer(id))
 await Promise.all(clients.map(async(p,i)=>{
  await see(p,'#prompt',objects[buyers[i]].label)
  await tap(p,'interact')
  await see(p,'[data-buyer="'+buyers[i]+'"]')
  assert.equal(Number(await p.inputValue('#price')),bids[i].floor)
 }))
 await Promise.all(clients.map(p=>tap(p,'trade')))
 const cash=bids.reduce((sum,o)=>sum+o.floor+o.bonus,0)
 await Promise.all(clients.map(p=>see(p,'#who',cash+' G')))
 assert.equal(g.stock,6)
 assert.equal(g.s.cash,cash)
 for(const [i,id] of buyers.entries()){
  assert.equal(g.s.deals.find(d=>d.buyer===id)?.hero,room.members[i].hero)
 }
 assert.deepEqual(errors,[])
 console.log('Edge • cambio rifiutato, cambio accettato, due nuovi clienti e incasso condiviso',cash)
}finally{
 await browser.close()
 server.hub.stop()
 await new Promise(resolve=>server.close(resolve))
}
