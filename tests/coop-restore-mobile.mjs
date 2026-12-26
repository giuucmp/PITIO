// node --test tests/coop-restore-mobile.mjs · Edge touch e WebSocket locali.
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
import {LINOSA,LAMPEDUSA} from '../src/game.js'
import {objects} from '../src/world.js'

let browser,server,bundle,origin
before(async()=>{
 bundle=await mkdtemp(join(tmpdir(),'pitio-coop-restore-'))
 await build({root:fileURLToPath(new URL('../',import.meta.url)),configFile:false,logLevel:'error',build:{outDir:bundle}})
 server=createGameServer({root:bundle,password:''})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 origin='http://127.0.0.1:'+server.address().port
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
})
after(async()=>{
 await browser?.close()
 server?.hub.stop()
 server?.close()
 if(bundle)await rm(bundle,{recursive:true,force:true})
})

const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const wait=(p,selector)=>p.locator(selector+':visible').first().waitFor()
const text=(p,selector,hasText)=>p.locator(selector+':visible').filter({hasText}).first().waitFor()
async function until(check,label){
 const end=performance.now()+4000
 while(!check()){
  if(performance.now()>end)assert.fail('Room non ha ricevuto '+label)
  await delay(10)
 }
}

async function phones(t,count=2){
 const errors=[]
 t.after(()=>assert.deepEqual(errors,[]))
 return Promise.all([[844,390],[390,844],[568,320],[320,568]].slice(0,count).map(async([width,height])=>{
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'})
  t.after(()=>p.close())
  p.setDefaultTimeout(7500)
  p.on('pageerror',err=>errors.push(err.message))
  await p.route('**/*',r=>{
   if(new URL(r.request().url()).origin===origin)return r.continue()
   errors.push('Risorsa esterna')
   return r.abort()
  })
  await p.routeWebSocket(u=>u.host!==new URL(origin).host,ws=>{
   errors.push('Socket esterno')
   return ws.close()
  })
  await p.addInitScript(()=>localStorage.setItem('pitio.mute','true'))
  await p.goto(origin)
  await p.locator('#start:enabled').waitFor({timeout:30000})
  return p
 }))
}

async function board(players,resume=false){
 const [a,...others]=players
 await tap(a,'online')
 await tap(a,resume?'restore:'+LINOSA:'host')
 await wait(a,'.seat.me')
 const room=server.hub.rooms.get(await a.locator('.ticketCode b').innerText())
 if(resume){
  await tap(a,'choose:barbara')
  await text(a,'.seat.me b',/Barbara/i)
  assert.equal(room.members.length,1)
  assert.equal(room.owner.hero,'barbara')
 }
 for(const p of others){
  await tap(p,'online')
  await p.fill('#invite',room.code)
  await p.tap('#joinForm button')
  await wait(p,'.seat.me')
 }
 // I socket continuano a usare la Room. Solo il tempo del server viene
 // avanzato qui, separatamente dal timer dell'hub.
 server.hub.rooms.delete(room.code)
 await tap(a,'departGroup')
 await Promise.all(players.map(p=>resume?text(p,'#where',/Linosa/i):wait(p,'#film')))
 room.update(resume?6.1:60)
 await Promise.all(players.map(p=>wait(p,'#hud')))
 return room
}
async function leave(players){
 await Promise.all(players.map(async p=>{
  await tap(p,'pause')
  await tap(p,'confirmHome')
  await tap(p,'home')
  await wait(p,'#menu')
 }))
}

test('Ripresa da Linosa in quattro e in due dopo che il caposquadra cambia ruolo in sala',async t=>{
 const players=await phones(t,4),[a,b,c,d]=players
 const first=await board(players),g=first.game
 Object.assign(g.focus('miky'),{level:2,x:15,z:1})
 Object.assign(g.focus('kate'),{level:1,x:12,z:1})
 Object.assign(g.focus('giuseppe'),{level:1,x:-19,z:3})
 first.refresh(true)
 await text(a,'#prompt',/Nasconditi/i)
 await tap(a,'interact')
 await wait(a,'#hud.sheltered')
 await tap(a,'phone')
 await tap(a,'radar')
 await wait(a,'#sonar')
 await tap(b,'phone')
 await tap(b,'light')
 await wait(b,'#hud.torchOn')
 g.s.time=LINOSA-.02
 first.update(.05)
 await Promise.all(players.map(p=>text(p,'#where',/Linosa/i)))
 await a.waitForFunction(at=>!!JSON.parse(localStorage.getItem('pitio.cooperativa.'+at))?.record,LINOSA)
 const coords=s=>s.heroes.map(({id,x,z,level})=>[id,x,z,level])
 const expected=coords(g.save)
 assert.ok(g.save.teamViews.giuseppe.hidden&&g.save.teamViews.giuseppe.radar)
 assert.ok(g.save.teamViews.barbara.light)
 first.update(6.1)
 await Promise.all(players.map(p=>wait(p,'#hud')))
 await leave(players)
 for(const count of [4,2]){
  const party=players.slice(0,count)
  const room=await board(party,true)
  assert.deepEqual(coords(room.game.s).slice(0,count),expected.slice(0,count))
  await text(a,'#hud.torchOn #who',/Barbara/i)
  await text(b,'#hud.sheltered #who',/Giuseppe/i)
  await text(b,'#deck',/Al riparo/i)
  await wait(b,'#sonar')
  assert.equal(await b.locator('#hud.torchOn').count(),0)
  if(count===4){
   await text(c,'#deck',/Ponte sole/i)
   await text(d,'#deck',/Garage/i)
   await leave(party)
  }else{
   const team=room.game.s.heroes
   const occupied=new Set(team.filter(h=>room.game.occupied(h.id)).map(h=>h.level))
   assert.ok(team.every(h=>occupied.has(h.level)),'Gli aiutanti raggiungono un ponte con giocatori')
  }
 }
})

// Edge headless mantiene visibili anche le schede non attive. Si riproduce
// l'evento del documento e si attende il vero messaggio del client.
async function background(p,member,value){
 await p.evaluate(value=>{
  Object.defineProperties(document,{
   hidden:{value,configurable:true},
   visibilityState:{value:value?'hidden':'visible',configurable:true}
  })
  document.dispatchEvent(new Event('visibilitychange'))
 },value)
 await until(()=>member.away===value,'visibilità di '+member.hero)
}

async function stickRight(p,room,member){
 const cdp=await p.context().newCDPSession(p)
 const j=await p.locator('#joy').boundingBox()
 const point={x:j.x+j.width*.85,y:j.y+j.height/2,id:0}
 room.refresh(true)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
 try{
  await until(()=>member.input?.x>.8,'joystick di '+member.hero)
  room.update(.18)
  room.refresh(true)
 }finally{
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await cdp.detach()
 }
}

test('Riprova restituisce controllo, chiamate e poteri a Barbara dopo il fermo e la scadenza del compagno in pausa',async t=>{
 const [a,b]=await phones(t),room=await board([a,b])
 const [leader,other]=room.members,g=room.game
 const guard=g.s.enemies.find(e=>e.kind==='carabiniere'&&e.level===0)
 const barbara=g.focus('barbara')
 Object.assign(barbara,{level:0,x:16,z:-3.7})
 Object.assign(guard,{x:16,z:-4,yaw:0,scan:0,alert:99,pause:4,aid:0,pursuit:'barbara'})
 g.s.grace=0
 room.update(.18)
 room.refresh(true)
 await text(b,'#hud.detained #prompt',/Chiedi soccorso/i)
 const held=barbara.held,time=g.s.time
 await background(b,other,true)
 await tap(a,'pause')
 await tap(a,'pauseGroup')
 await text(a,'#teamVote',/Squadra in pausa/i)
 await background(b,other,false)
 await text(b,'#teamVote',/Squadra in pausa/i)
 await background(a,leader,true)
 assert.equal(room.host,other.id)
 room.update(89.98)
 assert.equal(room.members.length,2)
 assert.ok(room.paused)
 assert.equal(g.s.phase,'ship')
 assert.equal(g.s.time,time)
 assert.equal(barbara.held,held)
 room.update(.12)
 assert.equal(room.members.length,1)
 assert.equal(g.s.phase,'caught')
 assert.ok(!room.paused)
 await text(b,'.outcome',/Beccati/i)
 await text(a,'.entryError',/posto .*90 secondi/i)
 await tap(b,'retry')
 await text(b,'#hud:not(.detained) #who',/Barbara/i)
 await wait(b,'#joy')
 const restored=g.s.heroes.find(h=>h.id==='barbara')
 const before=restored.x
 await stickRight(b,room,other)
 assert.ok(restored.x>before,'Barbara deve avanzare dopo Riprova')
 assert.deepEqual([...g.online],['barbara'])
 assert.equal(g.parked.size,0)
 await tap(b,'phone')
 await b.locator('.apps [data-do="crew"]').tap()
 await tap(b,'call:giuseppe')
 await text(b,'#who',/Giuseppe/i)
 assert.equal(other.hero,'giuseppe')
 await tap(b,'power')
 await wait(b,'#hud.infrared')
 assert.ok(g.s.heroes.find(h=>h.id==='giuseppe').fx>0)
})

test('A 38 secondi dallo sbarco la guida cambia quando il compagno prenota e libera p7',async t=>{
 const [a,b]=await phones(t),room=await board([a,b]),g=room.game
 const pieces=['p1','p2','p3','p4','p5','p6','p8']
 Object.assign(g.s,{pieces,foundBy:Object.fromEntries(pieces.map(id=>[id,'giuseppe'])),
  briefed:true,notes:Array.from({length:8},(_,i)=>'n'+(i+1)),gear:['chiave','scala','badge'],time:LAMPEDUSA-38})
 const {level,x,z,label}=objects.p7
 Object.assign(g.focus('giuseppe'),{level,x,z})
 Object.assign(g.focus('barbara'),{level,x:x-5,z})
 room.refresh(true)
 await text(b,'#hud.inDark #who',/7\/15/)
 await text(b,'#dest',/0:38/)
 const torch=async()=>{
  await text(b,'#clueText',/Stanza al buio/i)
  assert.match(await b.locator('#clue small').textContent(),/torcia/i)
 }
 await torch()
 await text(a,'#prompt',/Accendi la torcia/i)
 await tap(a,'interact')
 await text(a,'#prompt',label)
 await tap(a,'interact')
 await wait(a,'.pzl-shell')
 assert.equal(g.locks.get('p7'),room.owner.id)
 try{
  await text(b,'#clue.urgent #clueText',/Manca 1 pezzo/i)
 }catch(error){
  t.diagnostic('Indizio con p7 riservato: '+await b.locator('#clue').textContent())
  throw error
 }
 assert.doesNotMatch(await b.locator('#clue').textContent(),/torcia/i)
 await a.locator('.pzl-quit').tap()
 await until(()=>!g.locks.has('p7'),'rinuncia a p7')
 await torch()
})

test('La scena del bagno lascia subito il posto allo scalo su entrambi i telefoni',async t=>{
 const [a,b]=await phones(t)
 for(const [at,port] of [[LINOSA,'Linosa'],[LAMPEDUSA,'Lampedusa']]){
  const room=await board([a,b]),g=room.game
  g.s.time=at-.4
  for(let i=1;i<=8;i++)g.collectPiece(objects['p'+i])
  g.events.length=0
  g.regroup(0,-8.8,-7.7)
  const owner=room.owner
  Object.assign(g.focus(owner.hero),{level:0,x:-8.8,z:-7.7})
  room.refresh(true)
  await text(a,'#prompt',/bagno/i)
  await tap(a,'interact')
  await text(a,'#where',/Schiferio/)
  await wait(b,'#hud')
  room.update(.4)
  await Promise.all([a,b].map(p=>text(p,'#where',port)))
  room.update(6.1)
  await Promise.all([a,b].map(p=>wait(p,'#hud')))
  assert.equal(await a.locator('#film').isVisible(),false)
  await tap(a,'phone')
  await tap(a,'radar')
  await wait(a,'#sonar')
  assert.equal(g.focus(owner.hero).id,owner.hero)
  assert.ok(g.s.radar)
  const {x,z}=g.player
  const stick=await a.locator('#joy').boundingBox()
  const touch=await a.context().newCDPSession(a)
  const point={x:stick.x+stick.width/2,y:stick.y+stick.height/2,id:1}
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,x:point.x+stick.width*.4}]})
  await until(()=>Math.hypot(owner.input?.x||0,owner.input?.z||0)>.2,'joystick')
  room.update(.1)
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  const after=g.focus(owner.hero)
  assert.ok(Math.hypot(after.x-x,after.z-z)>.1,'Blocco comandi a '+port)
  await leave([a,b])
 }
})
