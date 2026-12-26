// Due finestre Edge della build di produzione in una stanza locale.
// Solo il processo del test dispone dei punti di partenza e della simulazione.
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createGameServer} from '../server.js'
import {objects} from '../src/world.js'
import {LINOSA} from '../src/game.js'

const browser=await chromium.launch({channel:'msedge',headless:true})
const server=createGameServer({password:''})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const host='http://127.0.0.1:'+server.address().port
const out='output/playwright/equipaggio'
await mkdir(out,{recursive:true})
const errors=[],all=[]
async function device(width,height,limit=false){
 const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 p.on('pageerror',err=>errors.push(err.message))
 p.setDefaultTimeout(7500)
 await p.addInitScript(limit=>{
  localStorage.setItem('pitio.mute','true')
  if(!limit)return
  const set=Storage.prototype.setItem
  Storage.prototype.setItem=function(key,value){
   if(key.startsWith('pitio.cooperativa.'))throw new DOMException('Memoria piena','QuotaExceededError')
   return set.call(this,key,value)
  }
 },limit)
 await p.goto(host)
 await p.locator('#start:enabled').waitFor({timeout:30000})
 all.push(p)
 return p
}
const shot=(p,name)=>p.screenshot({path:out+'/'+name+'.png'})
const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const wait=(p,selector)=>p.locator(selector+':visible').first().waitFor()
const text=(p,selector,re)=>p.locator(selector+':visible').filter({hasText:re}).first().waitFor()
const away=(p,hide)=>p.evaluate(hidden=>{
 Object.defineProperty(document,'hidden',{value:hidden,configurable:true})
 document.dispatchEvent(new Event('visibilitychange'))
},hide)
try{
 const [a,b]=await Promise.all([device(844,390,true),device(390,844)])
 await tap(a,'online');await tap(a,'host')
 await wait(a,'.seat.me')
 const code=await a.locator('.ticketCode b').innerText()
 await tap(b,'online');await b.fill('#invite',code);await b.tap('#joinForm button')
 await wait(b,'.seat.me')
 const room=server.hub.rooms.get(code),g=room.game
 await tap(a,'departGroup')
 await wait(b,'#film')
 room.update(60)
 await Promise.all(all.map(p=>wait(p,'#hud')))
 const put=(hero,id)=>{
  const {x,z,level}=objects[id]
  Object.assign(g.focus(hero),{x,z,level})
  g.s.grace=20
  room.refresh(true)
 }
 for(const id of ['giuseppe','barbara'])put(id,'h5')
 for(const p of [a,b]){
  await text(p,'#prompt',/Nasconditi/i)
  await tap(p,'interact')
  await text(p,'#deck',/Al riparo/i)
  await tap(p,'phone');await tap(p,'radar')
  await wait(p,'#sonar')
 }
 await away(b,true)
 await away(a,true)
 await a.waitForTimeout(140)
 assert.equal(room.active.length,0)
 const frozen=g.s.time
 room.update(22)
 assert.equal(g.s.time,frozen)
 await away(a,false);await away(b,false)
 for(const p of [a,b]){
  await text(p,'#deck',/Al riparo/i)
  await wait(p,'#sonar')
  await tap(p,'interact')
  await text(p,'#prompt',/Nasconditi/i)
 }
 g.s.gear=['scala']
 for(const id of ['giuseppe','barbara'])put(id,'p6')
 await text(a,'#prompt',/Telone/)
 await tap(a,'interact');await wait(a,'.pzl-shell')
 await text(b,'#prompt',/Sigillo occupato/)
 await text(b,'#clue',/Sigillo occupato/)
 await shot(b,'occupato')
 await a.tap('.pzl-quit')
 await text(b,'#prompt',/Telone/)
 for(const id of ['giuseppe','barbara'])put(id,'hub')
 await tap(b,'ping')
 await text(a,'#clue',/Barbara.*Raduno/i)
 await tap(a,'crew')
 await tap(a,'swap:barbara')
 await tap(b,'swapYes')
 await text(a,'#who',/Barbara/i)
 await a.waitForTimeout(1720) // Il server ammette un segnale ogni 1,6 s.
 assert.doesNotMatch(await a.locator('#clue').innerText(),/Raduno/)
 await tap(b,'ping')
 await text(a,'#clue',/Giuseppe.*Raduno/i)
 await away(b,true)
 await a.waitForTimeout(350)
 assert.doesNotMatch(await a.locator('#clue').innerText(),/Raduno/)
 await away(b,false)
 Object.assign(g.focus('barbara'),{held:31})
 room.refresh(true)
 await text(a,'#prompt',/Chiedi soccorso/i)
 await away(a,true);await a.waitForTimeout(220);await away(a,false)
 await text(a,'#prompt',/Chiedi soccorso/i)
 assert(g.focus('barbara').held>25)
 for(const modal of ['pause','phone']){
  await tap(a,modal);await a.waitForTimeout(460);await wait(a,'#overlay')
  await tap(a,'close')
 }
 await text(b,'#prompt',/Libera Barbara/)
 await tap(b,'interact')
 await text(a,'#prompt',/Briefing/)
 await a.waitForTimeout(160)
 g.s.time=LINOSA-.12
 room.refresh(true)
 await text(a,'#lines',/temporaneo/i)
 await text(b,'#lines',/Checkpoint 01/i)
 await shot(a,'quota')
 room.update(6.1)
 await wait(a,'#hud')
 await tap(a,'pause');await tap(a,'confirmHome');await tap(a,'home')
 await tap(a,'online')
 await text(a,'[data-do="restore:'+LINOSA+'"]',/Temporaneo/i)
 await shot(a,'salvataggio-temporaneo')
 await tap(a,'restore:'+LINOSA)
 await wait(a,'.seat.me')
 assert.notEqual(await a.locator('.ticketCode b').innerText(),code)
 assert.deepEqual(errors,[])
 console.log('Edge • pausa di due telefoni, riparo, sigillo occupato, ruoli, fermo, soccorso e ripristino senza spazio OK')
}catch(err){
 for(const [j,p] of all.entries()){
  await shot(p,'errore'+j).catch(()=>{})
  console.log(j,(await p.locator('body').innerText()).slice(-320))
 }
 console.log(errors)
 throw err
}finally{
 await browser.close();server.hub.stop();server.close()
}
