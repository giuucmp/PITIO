// Vite su 127.0.0.1:5278. Due contesti Edge isolati, prologo in tempo reale.
// Con --distintivo il primo browser conserva tre timbri di un viaggio
// precedente. Nei messaggi non salviamo né codici di stanza né ricevute.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const host='http://127.0.0.1:5278/',out='output/playwright/fotocamera'
const earned=process.argv.includes('--distintivo')
const errors=[],sockets=[],clients=[]
const browser=await chromium.launch({channel:'msedge',headless:true})
await mkdir(out,{recursive:true})
async function phone(width,height){
 const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1.25})
 const state={time:0,watch:false,moves:0}
 page.setDefaultTimeout(7500)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})
 page.on('websocket',ws=>{
  const {pathname}=new URL(ws.url())
  sockets.push(pathname)
  ws.on('framereceived',({payload})=>{
   const m=JSON.parse(payload)
   if(m.t==='state'&&m.body)state.time=m.body.time
  })
  ws.on('framesent',({payload})=>{
   if(!state.watch)return
   const m=JSON.parse(payload)
   if(m.t!=='move'||Object.keys(m).some(k=>!['t','seq','x','z','heading','pitch','sneak'].includes(k)))errors.push('Pacchetto inatteso nel mirino')
   else state.moves++
  })
 })
 await page.addInitScript(()=>localStorage.setItem('pitio.mute','true'))
 await page.goto(host)
 await page.locator('#start:enabled').waitFor({timeout:30000})
 const tap=id=>page.locator('[data-do="'+id+'"]:visible').first().tap()
 const lens=id=>page.locator('[data-fc="'+id+'"]:visible').first().tap()
 const pic=id=>page.screenshot({path:out+'/coop-'+(earned?'premio-':'')+id+'.png'})
 const count=n=>page.waitForFunction(n=>document.querySelector('.fc-gallery b')?.textContent===String(n),n)
 const client={page,state,tap,lens,pic,count}
 clients.push(client)
 await tap('online')
 return client
}
try{
 const a=await phone(844,390),b=await phone(390,844)
 if(earned)await a.page.evaluate(async()=>{
  const {createRoll}=await import('/src/fotocamera-rullino.js')
  await createRoll().load()
  const db=await new Promise(resolve=>{
   const req=indexedDB.open('pitio.fotocamera')
   req.onsuccess=()=>resolve(req.result)
  })
  const tx=db.transaction('timbri','readwrite')
  for(const id of ['targa','faro','fontana'])tx.objectStore('timbri').put(true,id)
  await new Promise(resolve=>tx.oncomplete=resolve)
  db.close()
 })
 await a.tap('host')
 await a.page.locator('.seat.me').waitFor()
 const code=await a.page.locator('.ticketCode b').innerText()
 await b.page.fill('#invite',code);await b.page.tap('#joinForm button')
 await b.page.locator('.seat.me').waitFor()
 await a.tap('departGroup')
 await Promise.all(clients.map(c=>c.page.locator('#film:visible').waitFor()))
 console.log('Edge • Due giocatori, prologo a tempo naturale')
 await Promise.all(clients.map(c=>c.page.locator('#hud:visible').waitFor({timeout:90000})))
 for(const c of clients){
  await c.tap('phone');await c.tap('camera');await c.count(0)
  c.state.watch=true
 }
 const start=a.state.time
 const dev=await a.page.context().newCDPSession(a.page)
 const touch=(type,...touchPoints)=>dev.send('Input.dispatchTouchEvent',{type,touchPoints})
 await touch('touchStart',{id:1,x:350,y:220})
 await touch('touchMove',{id:1,x:406.5,y:161})
 await touch('touchEnd')
 await a.lens('zoom:2')
 await a.page.locator('.fc-mark.is-ready').filter({hasText:'Un mare rotondo'}).waitFor()
 await a.lens('shutter')
 await a.count(1)
 await b.count(0)
 await a.lens('album')
 await a.page.locator('#hud.shooting.browsing').waitFor({state:'attached'})
 await b.lens('shutter');await b.count(1)
 await b.lens('gallery')
 assert.match(await b.page.locator('.fc-print').textContent(),/Scatto libero/)
 await b.pic('verticale')
 assert.equal(await a.page.locator('.fc-clue.is-done').count(),1)
 const note=await a.page.locator('.fc-note:visible').boundingBox()
 const area=await a.page.locator('.fc-scroll:visible').boundingBox()
 assert.ok(note.y+note.height<=area.y+area.height,'Avviso sul tempo tagliato nel primo ponte')
 await a.pic('orizzontale')
 if(earned){
  await b.lens('album')
  assert.equal(await b.page.locator('.fc-reward.is-won').count(),0)
  await b.pic('senza-distintivo')
  await a.lens('reward')
  await a.page.locator('.fc-souvenir .fc-save:visible').waitFor()
  await a.pic('ricordo')
 }
 const reading=a.state.time
 await a.page.keyboard.down('w')
 await a.page.waitForTimeout(1250)
 await a.page.keyboard.up('w')
 assert.ok(a.state.time>reading+850&&a.state.time>start+900,'Il tempo deve avanzare anche sfogliando le foto')
 for(const c of clients){
  c.state.watch=false
  assert.ok(c.state.moves>0)
 }
 assert.deepEqual(sockets,['/coop','/coop'])
 await b.lens('exit')
 await b.tap('pause');await b.tap('pauseGroup')
 await a.page.locator('#hud:not(.shooting) #joy:visible').waitFor()
 assert.ok(!await a.page.locator('#cameraApp').isVisible())
 await a.tap('voteNo')
 await b.page.locator('#teamVote').waitFor({state:'hidden'})
 await a.tap('phone');await a.tap('camera')
 await a.count(1)
 await b.tap('crew')
 await b.tap('swap:giuseppe')
 await a.tap('swapYes')
 await a.page.locator('#who').filter({hasText:'Barbara'}).waitFor()
 await b.page.locator('#who').filter({hasText:'Giuseppe'}).waitFor()
 for(const c of clients){
  await c.tap('phone');await c.tap('camera');await c.count(1)
  assert.equal(await c.page.locator('.fc-album small').textContent(),c===a?(earned?'4/18':'1/18'):'0/18')
  if(earned){
   await c.lens('album')
   assert.equal(await c.page.locator('.fc-reward.is-won').count(),c===a?1:0)
  }
  await c.lens('exit')
 }
 assert.deepEqual(errors,[])
 console.log('Edge • Rullini personali, orologio di squadra, solo messaggi di movimento, ritorno da voto e scambio di ruolo verificati')
}catch(error){
 for(const [i,c] of clients.entries())await c.pic('errore-'+i).catch(()=>{})
 throw error
}finally{await browser.close()}
