// Quattro client Edge e la classe Room in memoria. Il trasporto locale
// sostituisce la connessione al server, i pulsanti passano da main.js.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {Game,LAMPEDUSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {Room} from '../net/rooms.js'

const url=process.env.URL||'http://127.0.0.1:5194'
const out=process.env.OUT
if(out)await mkdir(out,{recursive:true})
const seed=new Game(levels)
for(let n=0;n<15;n++){
 seed.collectPiece(objects['p'+(n+1)],seed.s.heroes[n%4])
 seed.s.time+=n%3===0?166:58
}
seed.s.time=LAMPEDUSA
seed.arrive()
const room=new Room('TEST42',{save:seed.save}),g=room.game
assert.equal(g.s.phase,'market')
const buyer=g.clients.find(c=>c.id===g.contract.id)
g.regroup(3,buyer.x,buyer.z)
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[],clients=[]
const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()
async function device([width,height]){
 const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 p.setDefaultTimeout(14000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await p.routeWebSocket(u=>u.pathname==='/'&&u.searchParams.has('token'),()=>{})
 await p.routeWebSocket(u=>u.pathname==='/coop',ws=>{
  let member
  const peer={send:s=>ws.send(s),close:code=>ws.close({code})}
  ws.onClose(()=>{if(member?.ws===peer)room.disconnect(member)})
  ws.onMessage(s=>{
   const msg=JSON.parse(s)
   if(!member&&(msg.t==='create'||msg.t==='join'))member=room.add(peer)
   else room.receive(member,msg)
   if(room.mode==='Lampedusa')room.update(6)
  })
 })
 await p.addInitScript(()=>localStorage.setItem('pitio.mute','true'))
 await p.goto(url)
 await p.locator('#start:enabled').waitFor({timeout:50000})
 await tap(p,'online')
 return p
}
try{
 clients.push(...await Promise.all([[844,390],[390,844],[568,320],[320,568]].map(device)))
 const [a,b,c,d]=clients
 await tap(a,'host')
 await a.locator('.seat.me').waitFor()
 for(const p of [b,c,d]){
  await p.fill('#invite',room.code)
  await p.tap('#joinForm button')
  await p.locator('.seat.me').waitFor()
 }
 await tap(a,'departGroup')
 await Promise.all(clients.map(p=>p.locator('#hud:visible').waitFor()))
 await tap(a,'interact')
 await tap(a,'trade')
 await a.locator('#who').filter({hasText:/[1-9]\d+ G/}).waitFor()
 assert.equal(g.s.sold,1)
 for(const id of ['phone','market','confirmFinish','finish'])await tap(a,id)
 for(const p of [b,c,d])await tap(p,'voteYes')
 await Promise.all(clients.map(async(p,i)=>{
  await p.locator('.results').waitFor()
  assert.equal(await p.locator('.results [data-do=retry]').count(),Number(i===0))
  assert.equal(await p.locator('.results [data-do=home]').count(),1)
  assert.equal(await p.locator('.results .total').textContent(),g.score+' PT')
  assert.deepEqual(await p.locator('.ocMember figcaption b').allTextContents(),g.s.heroes.map(h=>String(g.contribution(h.id))))
  assert.deepEqual(await p.locator('.ocBounty dd').evaluateAll(nodes=>nodes.map(el=>parseInt(el.textContent))),[g.s.cash,g.stock])
  if(out){
   await p.evaluate(()=>Promise.all(document.getAnimations().filter(m=>m.animationName?.startsWith('oc')).map(m=>m.finished)))
   await p.screenshot({path:out+'/squadra-'+i+'.png'})
  }
 }))
 await tap(a,'home')
 await a.locator('#menu:visible').waitFor()
 await b.locator('.results [data-do=retry]').waitFor()
 assert.equal(await c.locator('.results [data-do=retry]').count(),0)
 await tap(b,'retry')
 for(const p of [b,c,d])await p.locator('.seat.me').waitFor()
 assert.equal(room.mode,'lobby')
 assert.equal(room.members.length,3)
 assert.equal(room.game.score,0)
 assert.deepEqual(errors,[])
 console.log('Edge • Quattro esiti concordi, voto, uscita del caposquadra e rientro dei tre in sala OK')
}catch(error){
 for(const p of clients)console.error((await p.locator('body').innerText()).slice(-300))
 throw error
}finally{await browser.close()}
