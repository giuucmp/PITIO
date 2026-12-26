// Richiede npm run build e Microsoft Edge. Estensione standard di test
// WebGL2, due sessioni touch con il loro vero socket, nessun accesso esterno.
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {test,after} from 'node:test'
import {Game,LINOSA} from '../src/game.js'
import {levels} from '../src/world.js'
import {createGameServer} from '../server.js'
const out='output/playwright/ripresa'
await mkdir(out,{recursive:true})
const server=createGameServer({password:''})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const host='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
async function phone(save){
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 p.on('pageerror',err=>errors.push(err.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.setDefaultTimeout(4500)
 await p.addInitScript(saved=>{
  if(saved)localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
  localStorage.setItem('pitio.mute','true')
 },save)
 await p.goto(host)
 await p.waitForSelector('#start:enabled',{timeout:25000})
 await p.evaluate(()=>{
  const el=document.querySelector('#screen')
  const gl=el.getContext('webgl2')
  let ext
  const suspend=(type,run)=>new Promise(resolve=>{
   el.addEventListener(type,()=>resolve(true),{once:true})
   run()
  })
  window.drop=()=>suspend('webglcontextlost',()=>{
   ext=gl.getExtension('WEBGL_lose_context')
   ext.loseContext()
  })
  window.restore=()=>suspend('webglcontextrestored',()=>ext.restoreContext())
  window.tab=value=>{
   Object.defineProperty(document,'hidden',{value,configurable:true})
   document.dispatchEvent(new Event('visibilitychange'))
  }
  window.framePresent=()=>new Promise(resolve=>{
   // Leggi nello stesso fotogramma, prima che il compositore cancelli il buffer.
   const last=performance.now()
   function frame(){
    const a=new Uint8Array(4)
    for(let i=1;i<7;i++){
     gl.readPixels(Math.floor(gl.drawingBufferWidth*i/7),Math.floor(gl.drawingBufferHeight*.55),1,1,gl.RGBA,gl.UNSIGNED_BYTE,a)
     if(a[0]+a[1]+a[2]>45)return resolve(true)
    }
    if(performance.now()-last>2500)return resolve(false)
    requestAnimationFrame(frame)
   }
   requestAnimationFrame(frame)
  })
 })
 return p
}
const tap=(p,t)=>p.locator('[data-do="'+t+'"]:visible').first().tap()
const wait=(p,s)=>p.waitForSelector(s+':visible').then(()=>true)
after(async()=>{
 await browser.close()
 server.hub.stop()
 await new Promise(resolve=>server.close(resolve))
 assert.deepEqual(errors,[])
})

test('Un calo di memoria grafica mette al riparo la partita locale e recupera la vista verticale',async t=>{
 const g=new Game(levels)
 g.s.time=LINOSA;g.s.pieces=['p1','p2','p3','p4','p5','p6','p7','p8']
 g.regroup(0,-36.5,8.2)
 g.arrive()
 const p=await phone(g.s)
 t.after(()=>p.close())
 await tap(p,'start')
 await wait(p,'#hud')
 await tap(p,'light')
 await p.waitForTimeout(380)
 assert.ok(await p.evaluate(()=>framePresent()))
 const inventory=await p.innerText('#status')
 await p.evaluate(()=>drop())
 await p.waitForTimeout(340)
 await p.screenshot({path:out+'/schermo-interrotto.png'})
 await p.setViewportSize({width:390,height:844})
 await p.evaluate(()=>restore())
 await p.waitForTimeout(460)
 assert.match(await p.textContent('#overlay'),/In pausa/i)
 await tap(p,'close')
 assert.ok(await p.evaluate(()=>framePresent()),'Ripresa della scena 3D')
 assert.equal(await p.innerText('#status'),inventory)
 await tap(p,'power')
 await wait(p,'.powerOn')
 await p.screenshot({path:out+'/schermo-ripreso.png'})
})

test('Un giocatore senza grafica resta in squadra ma non viene mosso finché non vede di nuovo la scena',async t=>{
 const [a,b]=await Promise.all([phone(),phone()])
 t.after(()=>Promise.all([a.close(),b.close()]))
 await tap(a,'online');await tap(a,'host')
 const code=await a.locator('.ticketCode b').innerText()
 const room=server.hub.rooms.get(code)
 await tap(b,'online');await b.fill('#invite',code);await b.tap('#joinForm button')
 await wait(b,'.seat.me')
 await tap(a,'departGroup')
 await wait(b,'#film')
 room.update(60)
 await Promise.all([wait(a,'#hud'),wait(b,'#hud')])
 const [owner,member]=room.members
 const p=room.game.focus(member.hero)
 assert.ok(!room.game.parked.has(member.hero))
 await b.evaluate(()=>drop())
 await b.waitForTimeout(440)
 assert.equal(room.active.length,1)
 assert.equal(room.active[0],owner)
 assert.ok(room.game.parked.has(member.hero))
 const origin=[p.x,p.z]
 await b.evaluate(()=>tab(true))
 await b.evaluate(()=>restore())
 await b.waitForTimeout(200)
 assert.equal(room.active.length,1)
 await b.evaluate(()=>tab(false))
 await b.waitForTimeout(400)
 assert.equal(room.active.length,2)
 assert.equal(room.members[1],member)
 assert.deepEqual([p.x,p.z],origin)
 assert.ok(await b.evaluate(()=>framePresent()))
 await tap(b,'power')
 await wait(b,'.powerOn')
})
