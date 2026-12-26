// node tests/seal-interrupt.mjs • Edge, due telefoni e una build privata.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {after,before,test} from 'node:test'
import {setTimeout as delay} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright-core'
import {build} from 'vite'
import {createGameServer} from '../server.js'
import {LAMPEDUSA} from '../src/game.js'
import {objects} from '../src/world.js'

const seven=['p1','p2','p3','p4','p5','p7','p8']
const eight=[...seven,'p6']
let browser,server,bundle
before(async()=>{
 bundle=await mkdtemp(join(tmpdir(),'pitio-seal-'))
 await build({root:fileURLToPath(new URL('../',import.meta.url)),configLoader:'native',logLevel:'error',build:{outDir:bundle}})
 server=createGameServer({root:bundle,password:''})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 browser=await chromium.launch({channel:'msedge',headless:true})
})
after(async()=>{
 await browser?.close()
 server?.hub.stop()
 server?.close()
 if(bundle)await rm(bundle,{recursive:true,force:true})
})

const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const text=(p,selector,hasText)=>p.locator(selector+':visible').filter({hasText}).waitFor()
async function until(check,label){
 const end=performance.now()+4000
 while(!check()){
  if(performance.now()>end)assert.fail('Room non ha ricevuto '+label)
  await delay(10)
 }
}

async function setup(t){
 const errors=[]
 async function phone(width,height,controlTime=false){
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1})
  t.after(()=>p.close())
  p.on('pageerror',err=>errors.push(err.message))
  p.setDefaultTimeout(7500)
  if(controlTime)await p.clock.install()
  await p.addInitScript(()=>localStorage.setItem('pitio.mute','true'))
  await p.goto('http://127.0.0.1:'+server.address().port)
  await p.locator('#start:enabled').waitFor({timeout:30000})
  await tap(p,'online')
  return p
 }
 const [a,b]=await Promise.all([phone(844,390,true),phone(390,844)])
 await tap(a,'host')
 const code=await a.locator('.ticketCode b').innerText()
 await b.fill('#invite',code)
 await b.tap('#joinForm button')
 await b.locator('.seat.me').waitFor()
 const room=server.hub.rooms.get(code)
 // I socket restano collegati alla vera Room. Solo questo test ne avanza
 // l'orologio, senza la concorrenza del timer a 24 Hz dell'hub.
 server.hub.rooms.delete(code)
 const [actor,other]=room.members,g=room.game,solutions=[]
 actor.ws.on('message',data=>{
  const msg=JSON.parse(data)
  if(msg.t==='solve')solutions.push(msg)
 })
 await tap(a,'departGroup')
 await b.locator('#film:visible').waitFor()
 room.update(60)
 g.s.gear=['scala']
 g.s.pieces=[...seven]
 g.s.foundBy=Object.fromEntries(seven.map(id=>[id,other.hero]))
 g.s.time=LAMPEDUSA-.277
 const {level,x,z}=objects.p6
 for(const [member,dx] of [[actor,0],[other,-3]]){
  Object.assign(g.focus(member.hero),{level,x:x+dx,z})
  g.s.grace=10
 }
 room.refresh(true)
 await Promise.all([a,b].map(p=>text(p,'#who',/7\/15/)))
 await text(a,'#prompt',objects.p6.label)
 return {a,b,room,g,actor,solutions,errors}
}

// Edge headless mantiene visibili anche le schede non attive. Si simula
// soltanto la visibilità del documento. È il gioco a inviare "away".
async function background({a,actor,room},hidden){
 await a.evaluate(value=>{
  Object.defineProperties(document,{
   hidden:{configurable:true,value},
   visibilityState:{configurable:true,value:value?'hidden':'visible'}
  })
  document.dispatchEvent(new Event('visibilitychange'))
 },hidden)
 await until(()=>actor.away===hidden,'away='+hidden)
 assert.equal(room.active.length,hidden?1:2)
}

async function interrupt(ctx,delivery){
 const {a,b,room,g,actor,solutions}=ctx
 const ws=actor.ws,send=ws.send,queue=[]
 // Trattieni l'intera risposta, inclusi gli aggiornamenti successivi,
 // per riprodurre sia la consegna in background sia quella al risveglio.
 if(delivery!=='durante la prova')ws.send=packet=>queue.push(packet)
 await tap(a,'interact')
 await until(()=>actor.lock?.id==='p6','la prima richiesta di p6')
 const first=actor.lock
 if(delivery==='durante la prova'){
  await a.locator('.pzl-chart').waitFor()
  await a.locator('[data-pad="1"]').tap()
 }else{
  assert(queue.some(s=>JSON.parse(s).e?.type==='seal'))
  assert(await a.locator('#puzzle').isHidden())
 }
 await background(ctx,true)
 assert.equal(actor.lock,null)
 assert.equal(g.locks.size,0)
 assert.equal(g.focus(actor.hero).busy,false)
 assert.deepEqual(g.s.pieces,seven)
 if(delivery==='al rientro')await background(ctx,false)
 ws.send=send
 for(const packet of queue)ws.send(packet)
 // Il messaggio di coda assicura che il client abbia elaborato anche la
 // risposta tardiva prima di controllare che il minigioco sia chiuso.
 room.say(actor,'Risposta consegnata')
 await text(a,'#snack','Risposta consegnata')
 if(actor.away)await background(ctx,false)
 assert(await a.locator('#puzzle').isHidden(),'Il telefono propone un sigillo già liberato da Room')
 await text(a,'#prompt',objects.p6.label)
 await Promise.all([a,b].map(p=>text(p,'#who',/7\/15/)))
 assert.deepEqual(solutions,[],'Nessuna soluzione prima di completare il sigillo')
 assert.equal(g.s.foundBy.p6,undefined)
 return first
}

async function openAndSolve({a,b,actor,g},oldLock){
 await tap(a,'interact')
 await a.locator('.pzl-chart').waitFor()
 assert.equal(actor.lock?.id,'p6')
 assert.notEqual(actor.lock,oldLock)
 assert.equal(g.locks.get('p6'),actor.id)
 assert(await b.locator('#puzzle').isHidden())
 const {seed}=actor.lock
 // Come in ladder.mjs, ricava le tre rotazioni dal disegno sul telefono,
 // senza leggere la soluzione sul server né inviare prove artificiali.
 const steps=await a.evaluate(()=>{
  const horizontal=document.querySelector('.pzl-harbor span').style.transform.includes('90deg')
  const path=horizontal?[0,1,2,5,4,3,6,7,8]:[0,3,6,7,4,1,2,5,8]
  const angle=d=>({'-3':0,'1':90,'3':180,'-1':270})[d]
  return path.slice(1,-1).filter((k,i)=>{
   const from=angle(path[i]-k),to=angle(path[i+2]-k)
   const period=Math.abs(from-to)===180?180:360
   const target=period===180||(to-from+360)%360===90?from:to
   const tile=document.querySelector('[data-pad="'+k+'"] svg')
   return (Number(tile.style.transform.match(/\d+/)[0])-target)%period!==0
  })
 })
 assert.equal(steps.length,3)
 const rotate=k=>a.locator('[data-pad="'+k+'"]').tap()
 await rotate(steps[0])
 await rotate(steps[1])
 // Ferma i timer prima del tocco decisivo. Il costo di rendering di Edge
 // non deve allungare la finestra utile per l'invio della soluzione.
 await a.clock.pauseAt(new Date(await a.evaluate(()=>Date.now()+1000)))
 await rotate(steps[2])
 return {t:'solve',id:'p6',seed,attempt:0,moves:steps}
}

async function arrive(ctx,expected,suspend){
 const {a,b,room,g,actor,solutions,errors}=ctx
 await a.clock.runFor(115)
 room.update(.115)
 if(suspend){
  await background(ctx,true)
  assert.deepEqual(g.s.pieces,eight,'Il passaggio in background a 115 ms ha perso il pezzo risolto')
  room.refresh(true)
  await text(b,'#who',/8\/15/)
  await background(ctx,false)
 }
 await a.clock.runFor(162)
 if(suspend)await text(a,'#who',/8\/15/)
 room.update(.162)
 assert.deepEqual(g.s.pieces,eight,'A 277 ms dall’ultimo tocco la squadra deve avere otto pezzi')
 assert.deepEqual(solutions,[expected],'Room deve ricevere una sola prova del sigillo corrente')
 assert.equal(g.s.foundBy.p6,actor.hero)
 assert.equal(g.contribution(actor.hero),1)
 assert.equal(g.locks.size,0)
 assert.equal(actor.lock,null)
 assert.equal(g.focus(actor.hero).busy,false)
 assert.equal(room.mode,'Lampedusa')
 assert.equal(g.s.phase,'market')
 assert.equal(g.save.time,LAMPEDUSA)
 assert.deepEqual(g.save.pieces,eight)
 await Promise.all([a,b].map(p=>text(p,'#where','Lampedusa')))
 // Supera anche la vecchia conferma a 480 ms e controlla che non vi sia
 // un secondo invio rimasto in attesa dopo la transizione.
 await a.clock.fastForward(500)
 await a.clock.resume()
 room.update(6)
 await Promise.all([a,b].map(async p=>{
  await text(p,'#who',/8\/15/)
  await text(p,'#who',/8 pz/)
  assert(await p.locator('#puzzle').isHidden())
  const receipt=await p.evaluate(at=>JSON.parse(localStorage.getItem('pitio.cooperativa.'+at)),LAMPEDUSA)
  assert.equal(receipt.total,8)
  assert.deepEqual(room.archive.open(receipt.record),JSON.parse(JSON.stringify(g.save)))
  await tap(p,'crew')
  await text(p,'.panel .tag',/8\s*\/\s*15/)
  const contributions=await p.locator('.crewMain strong').allTextContents()
  assert.deepEqual(contributions,g.s.heroes.map(h=>String(g.contribution(h.id))))
 }))
 assert.equal(solutions.length,1)
 assert.deepEqual(errors,[])
}

test('p6 risolto 277 ms prima dell’arrivo • Lampedusa su entrambi i telefoni',async t=>{
 const ctx=await setup(t)
 await arrive(ctx,await openAndSolve(ctx),false)
})
test('p6 risolto • telefono sospeso dopo 115 ms',async t=>{
 const ctx=await setup(t)
 await arrive(ctx,await openAndSolve(ctx),true)
})
for(const delivery of ['in background','al rientro','durante la prova']){
 test('p6 interrotto • '+delivery+' • nuova apertura e sbarco',async t=>{
  const ctx=await setup(t)
  const old=await interrupt(ctx,delivery)
  await arrive(ctx,await openAndSolve(ctx,old),false)
 })
}
