// Regressione 4003. Dopo la scadenza, un telefono in background non deve
// riaprire automaticamente il socket e occupare di nuovo il posto libero.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {createGameServer} from '../server.js'

const server=createGameServer({password:''})
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
try{
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const origin='http://127.0.0.1:'+server.address().port
 async function open(code=''){
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  p.setDefaultTimeout(5000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  // Solo il test carica i moduli sorgente, sullo stesso host del WS effettivo.
  await p.route(origin+'/src/*.js',r=>{
   const file=new URL(r.request().url()).pathname.split('/').pop()
   assert.match(file,/^[a-z-]+\.js$/)
   return r.fulfill({contentType:'text/javascript',path:fileURLToPath(new URL('../src/'+file,import.meta.url))})
  })
  await p.goto(origin+'/healthz')
  await p.evaluate(async code=>{
   const {Online}=await import('/src/online.js')
   window.events=[]
   window.client=new Online(code,(event,info)=>{
    if(['connected','offline','error'].includes(event))events.push([event,info])
   })
   window.background=value=>{
    Object.defineProperty(document,'hidden',{value,configurable:true})
    client.send('away',{value:document.hidden})
   }
  },code)
  await p.waitForFunction(()=>client.mode==='lobby'||client.closed)
   .catch(async err=>{throw new Error(JSON.stringify({errors,info:await p.evaluate(()=>[client.mode,events])}),{cause:err})})
  assert.equal(await p.evaluate(()=>client.mode),'lobby',JSON.stringify({errors,info:await p.evaluate(()=>events)}))
  return p
 }

 const host=await open()
 const code=await host.evaluate(()=>client.code)
 const room=server.hub.rooms.get(code)
 await Promise.all([open(code),open(code)])
 const guest=await open(code)
 await host.waitForFunction(()=>client.count===4)
 const id=await guest.evaluate(()=>client.id)
 const seat=room.members.find(m=>m.id===id)
 const hero=seat.hero
 await guest.evaluate(()=>background(true))
 await host.waitForFunction(()=>client.count===3)
 assert.equal(room.members.length,4)
 assert(room.game.parked.has(hero))
 await guest.evaluate(()=>background(false))
 await host.waitForFunction(()=>client.count===4)
 assert.equal(await guest.evaluate(()=>client.id),id)
 assert(!room.game.parked.has(hero))

 await guest.evaluate(()=>background(true))
 await host.waitForFunction(()=>client.count===3)
 seat.awayAt=room.clock-91 // Invecchia soltanto la prenotazione di prova.
 await host.waitForFunction(()=>client.peers.length===3)
 await guest.waitForTimeout(1250) // Il primo tentativo automatico partirebbe dopo 450 ms.
 const state=await guest.evaluate(()=>({
  events,closed:client.closed,ticket:sessionStorage.getItem('pitio.online'),
  invite:new URL(location.href).searchParams.has('stanza'),
 }))
 assert.deepEqual(state.events.map(([event])=>event),['connected','error'])
 assert.equal(state.events.at(-1)[1],'seat')
 assert.equal(state.closed,true)
 assert.equal(state.ticket,null)
 assert(!state.invite)
 assert.equal(room.members.length,3)
 const replacement=await open(code)
 await host.waitForFunction(()=>client.count===4)
 assert.notEqual(await replacement.evaluate(()=>client.id),id)
 assert.equal(await replacement.evaluate(()=>client.game.s.active),hero)
 assert.deepEqual(errors,[])
 console.log('Edge • posto mantenuto alla ripresa, scadenza 4003 definitiva e ruolo libero per il nuovo telefono')
}finally{
 await browser.close()
 server.hub.stop()
 await new Promise(resolve=>server.close(resolve))
}
