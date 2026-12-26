// Due telefoni emulati in Edge sulla WebSocket locale. Il lettore aggiunto
// alla build di prova osserva il segnale e la camera, senza scrivere lo stato.
import {chromium} from 'playwright-core'
import {build} from 'vite'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createGameServer} from '../server.js'
import {objects} from '../src/world.js'

const root='output/fumio-v2/alerts',out='output/playwright/fumio-v2/avvisi'
await mkdir(out,{recursive:true})
await build({configFile:false,logLevel:'error',build:{outDir:root,emptyOutDir:true},plugins:[{
 name:'osserva-avvisi',enforce:'pre',transform(src,id){
  if(!id.endsWith('/src/main.js'))return
  return src+'\nwindow.readNote=()=>{const g=state.game;return {ping:g.ping,hero:g.player.id,x:g.player.x,z:g.player.z,yaw:look.view.yaw,order:g.s.order,cash:g.s.cash}}'
 }
}]})
const browser=await chromium.launch({channel:'msedge',headless:true})
const server=createGameServer({root,password:''})
const errors=[]
const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const board=async p=>{await p.tap('#quick [data-do=phone]');await tap(p,'market')}
const shot=async(p,id)=>{
 await p.waitForTimeout(330)
 await p.screenshot({path:out+'/'+id+'.png'})
}
async function phone(width,height,code=''){
 const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
 p.setDefaultTimeout(7500)
 p.on('pageerror',err=>errors.push(err.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.addInitScript(()=>localStorage.setItem('pitio.mute','true'))
 await p.goto('http://127.0.0.1:5277/'+(code?'?stanza='+code:''))
 await p.locator('#start:enabled').waitFor({timeout:30000})
 if(code)await p.tap('#joinForm button')
 else{await tap(p,'online');await tap(p,'host')}
 await p.locator('.seat.me').waitFor()
 return p
}
async function note(p,id,near){
 await p.waitForFunction(([id,near])=>{
  const {ping}=readNote()
  return ping?.buyer===id&&document.querySelector('#clueArrow').hidden===near&&
   document.querySelector('#clue').textContent.includes('+'+ping.extra+' G')
 },[id,near])
 const {ping,x,z,yaw,hero,order}=await p.evaluate(()=>readNote())
 const target=objects[id]
 assert.equal(ping.to,hero)
 assert.equal(ping.expires,order.until)
 assert.deepEqual([ping.x,ping.z,ping.level],[target.x,target.z,3])
 const text=await p.locator('#clue').textContent()
 assert.ok(text.includes(target.label)&&text.includes('+'+ping.extra+' G'))
 assert.doesNotMatch(text,/Aiuto richiesto|Arrivo|prossimo contratto/i)
 if(near){
  assert.match(text,/Tocca la mano/i)
  assert.match(await p.locator('#prompt').textContent(),new RegExp(target.label,'i'))
 }else{
  const expected=Math.atan2(target.x-x,z-target.z)-yaw-Math.PI/2
  const rotation=await p.locator('#clueArrow').evaluate(el=>parseFloat(el.style.transform.slice(7)))
  assert.ok(Math.cos(rotation-expected)>.999,'La freccia non indica il cliente')
 }
}
try{
 server.listen(5277,'127.0.0.1')
 await once(server,'listening')
 const a=await phone(844,390),code=await a.locator('.ticketCode b').innerText(),b=await phone(390,844,code)
 const room=server.hub.rooms.get(code),g=room.game
 const both=fn=>Promise.all([a,b].map(fn))
 const place=(hero,id)=>{
  const {x,z,level}=objects[id]
  Object.assign(g.focus(hero),{x:x-.7,z:z+1.25,level})
  g.s.grace=180
  g.stash();room.refresh(true)
 }
 await tap(a,'departGroup')
 await both(p=>p.locator('#film').waitFor())
 room.update(60)
 await both(p=>p.locator('#hud').waitFor())
 g.s.pieces=Array.from({length:15},(_,i)=>'p'+(i+1))
 assert.ok(g.sail())
 room.flush()
 await both(p=>p.locator('#film').waitFor())
 room.update(6.1)
 await both(p=>p.locator('#hud').waitFor())
 place('giuseppe','b1');place('barbara','b3')
 await a.locator('#prompt').filter({hasText:'Sergio'}).waitFor()
 await b.locator('#prompt').filter({hasText:'Pepè'}).waitFor()
 await board(b);await tap(b,'marketAlert:b1.0.giuseppe')
 await note(a,'b1',true)
 await tap(a,'interact')
 await a.tap('[data-push]');await tap(a,'trade')
 await a.locator('#price[data-floor="54"]').waitFor()
 assert.equal(await a.evaluate(()=>readNote().ping?.buyer),'b1')
 await a.tap('[data-delta="1"]');await a.tap('[data-delta="1"]')
 await tap(a,'trade')
 await both(p=>p.waitForFunction(()=>readNote().cash===87&&!readNote().ping))
 await b.locator('#clue').filter({hasText:/Passaparola.*Pepè/i}).waitFor()
 await board(a);await shot(a,'avvisa-barbara')
 await tap(a,'marketAlert:b3.0.barbara')
 await note(b,'b3',true)
 await shot(b,'pepe-vicino')
 place('barbara','b2')
 await note(b,'b3',false)
 await shot(b,'direzione-pepe')
 place('barbara','b3')
 await note(b,'b3',true)
 await tap(b,'interact')
 await b.tap('[data-delta="1"]');await b.tap('[data-delta="1"]');await tap(b,'trade')
 await both(p=>p.waitForFunction(()=>readNote().cash===150&&!readNote().ping))
 assert.equal(g.s.deals.length,2)
 // Avviciniamo la scadenza, poi è il tick ordinario a cambiare giro.
 const lastSecond=()=>{g.s.time=g.contract.until-.8;room.refresh(true)}
 lastSecond()
 await a.waitForFunction(()=>readNote().order.id==='b0')
 await board(a);await tap(a,'marketAlert:b0.1.barbara')
 await note(b,'b0',false)
 lastSecond()
 await b.waitForFunction(()=>!readNote().ping&&readNote().order.id==='b5')
 await b.locator('#clue').filter({hasText:'Il custanchiolo'}).waitFor()
 assert.equal(g.stock,13)
 assert.deepEqual(errors,[])
 console.log('Edge • Avvisi touch a Giuseppe e Barbara, cliente vicino e lontano, revoca per vendita e scadenza OK')
}finally{
 await browser.close()
 server.hub.stop()
 await new Promise(resolve=>server.close(resolve))
}
