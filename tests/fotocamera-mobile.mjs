// Vite su 127.0.0.1:5278. Il salvataggio iniziale prepara solo la posizione.
// Inquadratura, comandi, rullino e scaricamento passano per il telefono reale.
import {chromium} from 'playwright-core'
import {mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels} from '../src/world.js'
import {subjects} from '../src/fotocamera-obiettivi.js'

const root='http://127.0.0.1:5278/',out='output/playwright/fotocamera'
const errors=[]
const browser=await chromium.launch({channel:'msedge',headless:true})
await mkdir(out,{recursive:true})
const size={width:844,height:390}
function checkpoint(level,x,z){
 const g=new Game(levels)
 g.s.pieces=Array.from({length:8},(_,i)=>'p'+(i+1))
 g.s.foundBy=Object.fromEntries(g.s.pieces.map(id=>[id,g.s.active]))
 g.s.time=level===3?LAMPEDUSA:LINOSA;g.arrive()
 g.regroup(level,x,z);g.s.grace=200
 return g.s
}
async function phone(block=false){
 const p=await browser.newPage({viewport:size,deviceScaleFactor:1.75,hasTouch:true,isMobile:true,acceptDownloads:true})
 p.setDefaultTimeout(5800)
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(root))errors.push(r.url())})
 await p.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})
 await p.addInitScript(({saved,block})=>{
  window.vibrations=[]
  navigator.vibrate=value=>{vibrations.push(value);return true}
  const normal=indexedDB.open.bind(indexedDB)
  const all=IDBObjectStore.prototype.getAll
  window.photoReads=0
  IDBObjectStore.prototype.getAll=function(...args){
   if(this.transaction.db.name==='pitio.fotocamera'&&this.name==='foto')window.photoReads++
   return all.apply(this,args)
  }
  const put=IDBObjectStore.prototype.add
  window.full=false
  IDBObjectStore.prototype.add=function(...args){
   if(window.full&&this.transaction.db.name==='pitio.fotocamera')throw new DOMException('Pieno','QuotaExceededError')
   return put.apply(this,args)
  }
  window.opens=0
  indexedDB.open=(name,...args)=>{
   if(name==='pitio.fotocamera'){
    opens++
    if(block)throw new DOMException('Negato','SecurityError')
   }
   return normal(name,...args)
  }
  localStorage.setItem('pitio.mute','true')
  if(!localStorage.getItem('pitio.checkpoint'))localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
 },{saved:checkpoint(0,1.96,.14),block})
 const cdp=await p.context().newCDPSession(p)
 const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 const tap=id=>p.locator('[data-do="'+id+'"]:visible').first().tap()
 const lens=id=>p.locator('[data-fc="'+id+'"]:visible').first().tap()
 const picture=name=>p.screenshot({path:out+'/'+name+'.png'})
 const count=n=>p.waitForFunction(n=>document.querySelector('.fc-gallery b')?.textContent===String(n),n)
 let first=true
 async function start(saved){
  if(saved)await p.evaluate(s=>localStorage.setItem('pitio.checkpoint',JSON.stringify(s)),saved)
  await p.goto(root)
  await p.locator('#start:enabled').waitFor({timeout:30000})
  assert.equal(await p.evaluate(()=>photoReads),0)
  if(first){
   assert.equal(await p.evaluate(()=>opens),0)
   assert.ok(!await p.evaluate(async()=>(await indexedDB.databases()).some(s=>s.name==='pitio.fotocamera')))
   first=false
  }
  await tap('start')
  await p.locator('#hud:visible').waitFor()
  await tap('phone')
  await tap('camera')
  await p.locator('#hud.shooting #joy:visible').waitFor()
  await p.locator('.fc-shutter:visible').waitFor()
  assert.ok(await p.evaluate(()=>opens>=1))
 }
 async function aim(id,x,z,zoom=1){
  const s=subjects.find(s=>s.id===id),[px,y,pz]=s.spots[0]
  const v=p.viewportSize(),d=Math.min(v.width,v.height)
  const yaw=Math.atan2(px-x,z-pz),pitch=Math.atan2(1.6-y,Math.hypot(px-x,z-pz))
  const dx=yaw*d*.6/Math.PI,dy=(pitch-.175)*d/1.45
  const from={id:1,x:v.width/2-dx/2,y:v.height/2-dy/2}
  await touch('touchStart',from)
  await touch('touchMove',{...from,x:from.x+dx,y:from.y+dy})
  await touch('touchEnd')
  if(zoom!==1)await lens('zoom:'+zoom)
  try{await p.locator('.fc-mark.is-ready').filter({hasText:s.title}).waitFor()}
  catch(e){await picture('problema-'+id);throw e}
 }
 async function download(file){
  const [event]=await Promise.all([p.waitForEvent('download'),p.locator('.fc-save').tap()])
  assert.match(event.suggestedFilename(),/^PITIO-.*\.jpg$/)
  await event.saveAs(out+'/'+file+'.jpg')
  const data=await readFile(out+'/'+file+'.jpg')
  assert.equal(data.readUInt16BE(),0xffd8)
  assert.ok(data.length>10000)
 }
 return {p,tap,lens,start,picture,aim,touch,count,download}
}
try{
 const {p,tap,lens,start,picture,aim,touch,count,download}=await phone()
 await start()
 const snapshot=()=>p.evaluate(()=>localStorage.getItem('pitio.checkpoint'))
 const initial=await snapshot()
 await picture('partenza')
 await lens('album')
 await p.locator('#hud.browsing').waitFor({state:'attached'})
 assert.ok(!await p.locator('#joy').isVisible())
 await picture('album')
 await p.setViewportSize({width:390,height:844})
 await picture('album-verticale')
 await lens('place:3')
 const scroll=p.locator('.fc-scroll')
 await touch('touchStart',{id:1,x:232,y:704})
 await touch('touchMove',{id:1,x:232,y:579})
 await touch('touchMove',{id:1,x:232,y:336})
 await touch('touchEnd')
 await p.waitForFunction(()=>document.querySelector('.fc-scroll')?.scrollTop>8)
 assert.ok(await scroll.isVisible(),'Lo scorrimento non deve uscire dall’album')
 await lens('place:0')
 await p.waitForFunction(()=>document.querySelector('.fc-browse .fc-time')?.textContent?.startsWith('06:31'),null,{timeout:11000})
 console.log('Edge • Scorrimento touch e orologio attivo in singolo con l’album aperto')
 await lens('clue:oblo')
 await p.locator('.fc-guide:visible').waitFor()
 await p.setViewportSize(size)
 await picture('indicatore')
 await aim('oblo',1.96,.14,2)
 await picture('mirino')
 await lens('shutter')
 await count(1)
 await picture('prima-foto')
 await lens('gallery')
 await lens('view:0')
 await picture('dettaglio')
 await download('scaricata')
 assert.ok((await p.locator('.fc-caption').textContent()).includes('Un mare rotondo'))
 await p.locator('.fc-full figure').tap()
 await p.locator('.fc-full figure.is-large').waitFor()
 const pictureTransform=()=>p.locator('.fc-full figure img').evaluate(el=>el.style.transform)
 const original=await pictureTransform()
 await touch('touchStart',{id:1,x:340,y:180})
 await touch('touchMove',{id:1,x:414,y:180})
 await touch('touchEnd')
 assert.notEqual(await pictureTransform(),original)
 await p.keyboard.press('Escape')
 assert.ok(await p.locator('.fc-full figure:not(.is-large)').isVisible())
 await touch('touchStart',{id:1,x:390,y:180},{id:2,x:470,y:180})
 await touch('touchMove',{id:1,x:300,y:180},{id:2,x:560,y:180})
 await touch('touchEnd')
 await p.locator('.fc-full figure.is-large').waitFor()
 await p.locator('.fc-full figure').tap()
 assert.ok(await p.locator('.fc-full figure:not(.is-large)').isVisible())
 await p.keyboard.press('Escape')
 await lens('album')
 await picture('primo-timbro')
 await p.keyboard.press('Escape')
 await p.keyboard.press('Escape')
 assert.equal(await p.locator('#cameraApp').isVisible(),false)
 assert.equal(await p.locator('#hud.shooting').count(),0)
 await p.locator('#quick [data-do=phone]:visible').waitFor()
 assert.equal(await snapshot(),initial)
 assert.deepEqual(await p.evaluate(()=>vibrations),[16])
 await tap('phone');await tap('camera')
 await count(1)
 await p.keyboard.press('3')
 assert.equal(await p.locator('.fc-zoom [aria-pressed=true]').textContent(),'3×')
 const center=async(selector,id)=>{
  const b=await p.locator(selector).boundingBox()
  return {x:b.x+b.width/2,y:b.y+b.height/2,id}
 }
 const stick=await center('#joy',1),button=await center('.fc-shutter',2)
 const zoom=await center('[data-fc="zoom:2"]',2)
 await touch('touchStart',stick)
 await touch('touchStart',stick,zoom)
 await touch('touchEnd')
 assert.equal(await p.locator('.fc-zoom [aria-pressed=true]').textContent(),'2×','Zoom con il secondo dito')
 await touch('touchStart',stick)
 await touch('touchStart',stick,button)
 await touch('touchEnd')
 await count(2)
 await p.waitForTimeout(300)
 assert.equal(await p.locator('.fc-gallery b').textContent(),'2')
 await p.keyboard.press('f')
 await p.locator('#hud:not(.shooting) #joy:visible').waitFor()
 console.log('Edge • Primo scatto, tocco, tastiera, rientro e salvataggio JPEG verificati')
 await start()
 await count(2)
 await p.keyboard.press('Space')
 await count(3)
 await lens('gallery')
 assert.equal(await p.locator('.fc-print').count(),3)
 assert.match(await p.locator('.fc-print').first().textContent(),/Scatto libero/)
 await lens('view:0')
 await lens('delete');await lens('cancel')
 assert.ok(await p.locator('.fc-caption').isVisible())
 await lens('delete');await lens('erase')
 await p.waitForFunction(()=>document.querySelectorAll('.fc-print').length===2)
 await lens('back')
 await count(2)
 await start()
 await count(2)
 assert.equal(await snapshot(),initial)
 console.log('Edge • Scatto libero, multitocco, nuova apertura, rimozione e salvataggio verificati')
 await p.evaluate(()=>window.full=true)
 await lens('shutter')
 await count(3)
 await lens('gallery')
 assert.equal(await p.locator('.fc-print').filter({hasText:'Temporanea'}).count(),1)
 await lens('view:0')
 await lens('retry')
 await p.locator('.fc-temp').filter({hasText:/Memoria non disponibile/}).waitFor()
 await picture('quota-esaurita')
 await p.evaluate(()=>window.full=false)
 await lens('retry')
 await p.locator('.fc-temp').waitFor({state:'detached'})
 await start()
 await count(3)
 assert.equal(await snapshot(),initial)
 console.log('Edge • Quota finita, nuovo tentativo dopo il ripristino dello spazio e nessuna sostituzione di foto')
 await p.evaluate(()=>{
  document.querySelector('.fc-shutter').click()
  document.querySelector('.fc-live [data-fc=exit]').click()
 })
 await tap('phone');await tap('camera')
 await count(3)
 await p.evaluate(()=>{
  const normal=HTMLCanvasElement.prototype.toBlob
  HTMLCanvasElement.prototype.toBlob=function(cb,...args){
   if(window.failFrame){cb(null);return}
   return normal.call(this,cb,...args)
  }
  window.failFrame=true
 })
 await lens('shutter')
 await p.locator('.fc-status').filter({hasText:'Scatto non riuscito'}).waitFor()
 assert.equal(await p.locator('.fc-gallery b').textContent(),'3')
 await p.evaluate(()=>window.failFrame=false)
 await lens('gallery');await lens('view:0')
 await p.locator('.fc-full figure').tap()
 await p.evaluate(()=>new Promise(resolve=>{
  const canvas=document.querySelector('#screen')
  window.loss=canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
  canvas.addEventListener('webglcontextlost',()=>resolve(true),{once:true})
  window.loss.loseContext()
 }))
 await p.locator('#displayLost:visible').waitFor()
 assert.ok(!await p.locator('#cameraApp').isVisible())
 assert.equal(await p.locator('#cameraApp>*').count(),0)
 await p.setViewportSize({width:390,height:844})
 await p.evaluate(()=>window.loss.restoreContext())
 await p.locator('#displayLost').waitFor({state:'hidden',timeout:12000})
 await tap('close')
 await tap('phone');await tap('camera')
 await count(3)
 assert.equal(await p.locator('.fc-zoom [aria-pressed=true]').textContent(),'1×')
 await lens('shutter')
 await count(4)
 await lens('gallery');await lens('view:0')
 await p.waitForFunction(()=>document.querySelector('.fc-full figure img')?.naturalHeight>1000)
 await picture('rientro-verticale')
 assert.equal(await snapshot(),initial)
 console.log('Edge • Cancellazione, errore di codifica, perdita del contesto WebGL e ripristino verticale verificati')
 await p.close()

 const piazza=await phone()
 let n=0
 for(const [id,x,z,zoom] of [['fontana',-3.73,-5.18,2],['fermata',5.05,-14.5,3],['rosa',.52,10.65,2],['autobus',.8,-19.45,1]]){
  if(n===0)await piazza.p.goto(root)
  await piazza.start(checkpoint(3,x,z))
  await piazza.count(n)
  await piazza.aim(id,x,z,zoom)
  await piazza.picture('piazza-'+id)
  await piazza.lens('shutter')
  await piazza.count(++n)
  assert.equal(await piazza.p.locator('.fc-album small').textContent(),n+'/'+subjects.length)
 }
 await piazza.lens('album')
 await piazza.p.locator('.fc-reward.is-won').waitFor()
 await piazza.picture('distintivo')
 await piazza.lens('reward')
 await piazza.p.locator('.fc-souvenir .fc-save:visible').waitFor()
 const [prize]=await Promise.all([piazza.p.waitForEvent('download'),piazza.p.locator('.fc-souvenir .fc-save').tap()])
 assert.equal(prize.suggestedFilename(),'PITIO-Occhio-di-mare.png')
 await prize.saveAs(out+'/ricordo.png')
 const stamp=await readFile(out+'/ricordo.png')
 assert.equal(stamp.readUInt32BE(),0x89504e47)
 assert.ok(stamp.readUInt32BE(16)>=1200&&stamp.readUInt32BE(20)>=850)
 await piazza.picture('ricordo-aperto')
 await piazza.p.locator('.fc-souvenir figure').tap()
 await piazza.p.locator('.fc-souvenir figure.is-large').waitFor()
 await piazza.p.keyboard.press('Escape')
 await piazza.p.locator('.fc-souvenir figure:not(.is-large)').waitFor()
 await piazza.lens('back')
 await piazza.lens('gallery')
 await piazza.picture('galleria')
 await piazza.lens('view:0');await piazza.lens('next')
 assert.match(await piazza.p.locator('.fc-caption').textContent(),/Otto venti/)
 await piazza.touch('touchStart',{id:1,x:280,y:190})
 await piazza.touch('touchMove',{id:1,x:560,y:190})
 await piazza.touch('touchEnd')
 await piazza.p.locator('.fc-caption').filter({hasText:'Andata e ritorno'}).waitFor()
 await piazza.lens('exit')
 for(const id of ['phone','market','confirmFinish','finish'])await piazza.tap(id)
 await piazza.p.locator('.ocPhoto').waitFor()
 assert.match(await piazza.p.locator('.ocPhoto').textContent(),/Occhio di mare/)
 assert.match(await piazza.p.locator('.total').textContent(),/400/)
 await piazza.p.waitForTimeout(900)
 await piazza.picture('esito-piazza')
 // Il distintivo deve ricomparire anche se alla ripresa non si apre Foto.
 await piazza.p.setViewportSize({width:390,height:844})
 await piazza.p.reload()
 await piazza.p.locator('#start:enabled').waitFor({timeout:30000})
 for(const id of ['start','phone','market','confirmFinish','finish'])await piazza.tap(id)
 await piazza.p.locator('.ocBoard').waitFor()
 await piazza.p.waitForTimeout(900)
 await piazza.picture('esito-senza-riaprire')
 assert.equal(await piazza.p.locator('.ocPhoto').count(),1,'Distintivo perso alla ripresa senza riaprire Foto')
 assert.equal(await piazza.p.evaluate(()=>photoReads),0)
 await piazza.start()
 await piazza.count(4)
 await piazza.lens('gallery')
 for(let left=4;left>0;left--){
  await piazza.lens('view:0')
  await piazza.lens('delete')
  await piazza.lens('erase')
  await piazza.p.waitForFunction(n=>!document.querySelector('.fc-full')&&document.querySelectorAll('.fc-print').length===n,left-1)
 }
 await piazza.p.locator('.fc-blank').waitFor()
 await piazza.lens('album');await piazza.lens('reward')
 await piazza.p.locator('.fc-souvenir .fc-save:visible').waitFor()
 await piazza.picture('timbri-senza-foto')
 await piazza.p.reload()
 await piazza.p.locator('#start:enabled').waitFor({timeout:30000})
 for(const id of ['start','phone','market','confirmFinish','finish'])await piazza.tap(id)
 await piazza.p.locator('.ocPhoto').filter({hasText:'Occhio di mare'}).waitFor()
 assert.equal(await piazza.p.evaluate(()=>photoReads),0)
 await piazza.p.close()
 console.log('Edge • Quattro soggetti solo in piazza, 400 punti invariati e badge dopo due ricariche senza riaprire Foto, anche a rullino vuoto')

 const little=await phone()
 await little.start()
 await little.aim('oblo',1.96,.14,2)
 await little.p.evaluate(()=>window.full=true)
 await little.lens('shutter')
 await little.count(1)
 await little.p.locator('.fc-status').filter({hasText:/temporanea/i}).waitFor()
 await little.start()
 await little.p.waitForFunction(()=>document.querySelector('.fc-album small')?.textContent==='1/18')
 await little.count(0)
 await little.p.close()
 console.log('Edge • Memoria sufficiente solo per il timbro, progressi ancora disponibili dopo la ricarica')

 const denied=await phone(true)
 await denied.start()
 await denied.lens('shutter')
 await denied.count(1)
 await denied.p.locator('.fc-status').filter({hasText:/temporanea/i}).waitFor()
 await denied.lens('exit')
 await denied.tap('phone');await denied.tap('camera')
 await denied.lens('gallery')
 await denied.lens('view:0')
 await denied.p.locator('.fc-temp').waitFor()
 await denied.download('temporanea')
 await denied.picture('memoria-negata')
 await denied.p.close()
 console.log('Edge • Memoria negata, scatto ancora consultabile e scaricabile')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
