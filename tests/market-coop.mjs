// Quattro telefoni sulla build locale. Solo il trasferimento in piazza e le
// posizioni iniziali sono predisposti. Serve la porta 5277 libera.
import {chromium} from 'playwright-core'
import {build} from 'vite'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createGameServer} from '../server.js'
import {objects} from '../src/world.js'

const root='output/fumio-v2/coop',out='output/playwright/fumio-v2/coop'
await mkdir(out,{recursive:true})
await build({configFile:false,logLevel:'error',build:{outDir:root,emptyOutDir:true}})
const browser=await chromium.launch({channel:'msedge',headless:true})
const server=createGameServer({root,password:''})
const phones=[],errors=[]
const target=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first()
const tap=(p,id)=>target(p,id).tap()
const see=(p,sel,text=/.*/)=>p.locator(sel+':visible').filter({hasText:text}).first().waitFor()
const all=fn=>Promise.all(phones.map(fn))
const price=p=>p.locator('#price')
const add=async(p,count)=>{for(let i=0;i<count;i++)await p.tap('[data-delta="1"]')}
async function shot(p,id){
 await p.evaluate(()=>Promise.all([document.fonts.ready,...Array.from(document.querySelectorAll('.panel img'),i=>i.decode())]))
 await p.waitForTimeout(500)
 await p.screenshot({path:out+'/'+id+'.png'})
}
const openBoard=async p=>{await p.tap('#quick [data-do=phone]');await tap(p,'market');await see(p,'[data-board]')}
try{
 server.listen(5277,'127.0.0.1')
 await once(server,'listening')
 let code
 for(let i=0;i<4;i++){
  const [width,height]=i%2?[390,844]:[844,390]
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1})
  phones.push(p)
  p.setDefaultTimeout(11000)
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>localStorage.setItem('pitio.mute','true'))
  await p.goto('http://127.0.0.1:5277/'+(i?'?stanza='+code:''))
  await p.locator('#start:enabled').waitFor({timeout:30000})
  if(i)await p.tap('#joinForm button')
  else{await tap(p,'online');await tap(p,'host')}
  await see(p,'.seat.me')
  if(!i)code=await p.locator('.ticketCode b').innerText()
 }
 const room=server.hub.rooms.get(code),g=room.game,leader=phones[0]
 const {giuseppe:a,barbara:b,miky:c,kate:d}=Object.fromEntries(room.members.map((m,i)=>[m.hero,phones[i]]))
 await tap(leader,'departGroup')
 await all(p=>see(p,'#film'))
 room.update(60)
 await all(p=>see(p,'#hud'))
 for(let i=1;i<=15;i++)g.collectPiece(objects['p'+i],g.focus('giuseppe'))
 assert.ok(g.sail())
 room.flush()
 await all(p=>see(p,'#film'))
 room.update(6.1)
 for(const [hero,id] of Object.entries({giuseppe:'b1',barbara:'b3',miky:'b4',kate:'b1'})){
  const {x,z,level}=objects[id]
  Object.assign(g.focus(hero),{x:x+(hero==='kate'?.75:-.7),z:z+1.2,level})
  g.s.grace=70
 }
 g.stash();room.refresh(true)
 await all(p=>see(p,'#prompt',/Sergio|Pepè|Il Nano/i))
 await all(p=>tap(p,'interact'))
 await all(p=>see(p,'#price'))
 await see(d,'[data-do="marketAlert:b1.0.giuseppe"]',/avvisa/i)
 await add(b,2)
 const input=await price(b).elementHandle(),quote=await price(b).getAttribute('data-quote')
 assert.equal(await price(b).inputValue(),'37')
 await see(b,'.fumOutcome',/37 G.*\+7 pt/i)
 await a.tap('[data-push]');await tap(a,'trade')
 await see(a,'.fumDeal',/Controfferta/i)
 await see(d,'[data-refresh]')
 await d.tap('[data-refresh]')
 assert.equal(await price(d).inputValue(),'54')
 await add(a,2)
 await see(a,'.fumOutcome',/87 G.*\+57 pt/i)
 await tap(a,'trade')
 await see(a,'#who','87 G')
 await see(b,'.fumOutcome',/63 G.*\+33 pt/i)
 await see(d,'[data-refresh]:disabled')
 assert.equal(await input.evaluate(el=>el.isConnected),true)
 assert.equal(await price(b).getAttribute('data-quote'),quote)
 assert.equal(await price(b).inputValue(),'37')
 assert.equal(g.s.sold,1)
 assert.equal(g.s.order.pass.id,'b3')
 await shot(b,'passaparola')
 // Un terzo partecipante ricarica la propria pagina, senza liberare il posto.
 await c.reload()
 await see(c,'#who','87 G')
 await openBoard(c)
 await see(c,'.fumPass',/avvisa Barbara/i)
 await shot(c,'rientro')
 await tap(c,'marketAlert:b3.0.barbara')
 await see(c,'#snack',/Barbara.*Pepè/i)
 assert.equal(await input.evaluate(el=>el.isConnected),true)
 await tap(c,'interact')
 await see(c,'#price')
 await tap(d,'close')
 assert.equal(await price(b).inputValue(),'37')
 await Promise.all([tap(b,'trade'),tap(c,'trade')])
 await all(p=>see(p,'#who','183 G'))
 assert.equal(g.stock,12)
 assert.equal(g.s.contracts,1)
 assert.equal(g.s.deals.length,3)
 assert.equal(g.s.deals.reduce((sum,d)=>sum+(d.extra||0),0),37)
 assert.equal(new Set(g.s.deals.map(d=>d.piece)).size,3)
 const approve=async()=>Promise.all(phones.slice(1).map(async p=>{await see(p,'#teamVote');await tap(p,'voteYes')}))
 const until=g.contract.until
 await openBoard(leader);await tap(leader,'waitUntil:'+until);await tap(leader,'advance:'+until)
 await approve()
 await all(p=>see(p,'#hud'))
 await leader.waitForTimeout(350)
 assert.ok(g.s.time>=until)
 assert.equal(g.s.order.pass,undefined)
 assert.equal(g.s.cash,183)
 await openBoard(leader);await tap(leader,'confirmFinish');await tap(leader,'finish')
 await approve()
 await all(p=>see(p,'.results'))
 await all(async p=>{
  assert.equal(await p.locator('.total').textContent(),g.score+' PT')
  await p.tap('.fumMedals summary')
  assert.deepEqual(await p.locator('.fumReceipts li b').allTextContents(),['87 G','63 G','33 G','0 G'])
  assert.equal(await p.locator('.fumReceipts tbody tr').count(),3)
  assert.equal(await p.locator('.fumReceipts h3 span').innerText(),'183 G')
 })
 await b.locator('.fumReceipts').scrollIntoViewIfNeeded()
 await shot(b,'ricevute')
 assert.deepEqual(errors,[])
 console.log('Edge • Quattro telefoni, offerta simultanea, passaparola, rientro, voti e ricevute • 183 G, 12 pezzi, '+g.score+' punti')
}finally{
 await browser.close()
 server.hub.stop()
 await new Promise(resolve=>server.close(resolve))
}
