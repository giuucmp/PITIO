// Quattro schede Edge con profili separati sul server Vite con /coop.
// LOBBY=1 limita la prova alla sala, OUT conserva gli screenshot.
import {chromium} from 'playwright-core'
import {decodeQR} from 'qr/decode.js'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const url=process.env.URL||'http://127.0.0.1:5244'
const out=process.env.OUT,errors=[],clients=[]
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const shot=(p,name)=>out&&p.screenshot({path:out+'/'+name+'.png'})
async function device(link,width,height){
 const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 clients.push(p)
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await p.routeWebSocket(u=>u.pathname==='/'&&u.searchParams.has('token'),()=>{})
 await p.addInitScript(()=>{
  localStorage.setItem('pitio.mute','true')
  window.shares=0
  Object.defineProperty(navigator,'share',{value:async()=>window.shares++})
 })
 await p.goto(link)
 await p.locator('#start:enabled').waitFor({timeout:50000})
 return p
}

// Legge esclusivamente i pixel già disegnati. Il decoder separato resta
// nel processo di test e non entra nel pacchetto del gioco.
async function scan(p,name){
 const png=await p.locator('.qrImage').screenshot()
 if(out)await writeFile(out+'/'+name+'-simbolo.png',png)
 const pixels=await p.evaluate(async bytes=>{
  const raw=Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))
  const image=await createImageBitmap(new Blob([raw],{type:'image/png'}))
  const {width,height}=image
  const ctx=new OffscreenCanvas(width,height).getContext('2d')
  ctx.drawImage(image,0,0)
  image.close()
  const {data}=ctx.getImageData(0,0,width,height)
  let s=''
  for(let i=0;i<data.length;i+=16384)s+=String.fromCharCode(...data.subarray(i,i+16384))
  return {width,height,data:btoa(s)}
 },png.toString('base64'))
 assert(pixels.width>=185&&pixels.height>=185)
 return decodeQR({...pixels,data:Uint8Array.from(Buffer.from(pixels.data,'base64'))})
}
async function exit(p){
 if(await p.locator('.qrBack').isVisible())await p.tap('.qrBack')
 if(await p.locator('#hud').isVisible())await tap(p,'pause')
 if(await p.locator('[data-do=confirmHome]').isVisible())await tap(p,'confirmHome')
 if(await p.locator('[data-do=home]').isVisible())await tap(p,'home')
}
try{
 const a=await device(url,390,844)
 await tap(a,'online')
 await tap(a,'host')
 await a.locator('.qrTrigger').waitFor()
 const code=await a.locator('.ticketCode b').innerText()
 const address=new URL(a.url())
 const expected=address.origin+address.pathname+'?stanza='+code
 const requests=[]
 const track=req=>requests.push(req.url())
 a.on('request',track)
 await a.tap('.qrTrigger')
 await a.locator('.qrBack:focus').waitFor()
 const link=await scan(a,'sala')
 assert.equal(link,expected)
 assert.equal(await a.inputValue('.copyField'),link)
 assert.equal(await a.evaluate(()=>window.shares),0)
 a.off('request',track)
 assert.deepEqual(requests,[],'La generazione del QR ha avviato richieste')
 await shot(a,'invito-aperto')
 const guests=await Promise.all([[844,390],[568,320],[320,568]].map(([w,h])=>device(link,w,h)))
 for(const [i,p] of guests.entries()){
  assert.equal(await p.inputValue('#invite'),code)
  await p.tap('#joinForm button')
  await p.locator('.seat.me').waitFor()
  await a.locator('.manifest strong span').filter({hasText:(i+2)+' / 4'}).waitFor({state:'attached'})
  await a.locator('.qrBack:focus').waitFor()
  assert.equal(await scan(a,'ingresso-'+(i+2)),link)
 }
 await a.tap('.qrBack')
 await a.locator('.qrTrigger:focus').waitFor()
 assert.equal(await a.locator('.manifest strong span').innerText(),'4 / 4')
 await shot(a,'quattro-in-sala')
 for(const [i,p] of guests.entries()){
  await p.click('.qrTrigger')
  assert.equal(await scan(p,'ospite-'+i),link)
  await shot(p,'ospite-'+i)
  await p.keyboard.press('Escape')
  await p.locator('.qrTrigger:focus').waitFor()
 }
 console.log('Edge • tre ingressi dal QR della sala, quattro letture concordi e ritorno al biglietto OK')
 if(!process.env.LOBBY){
  await tap(a,'departGroup')
  await Promise.all(clients.map(p=>p.locator('#hud:visible').waitFor({timeout:95000})))
  await tap(a,'pause')
  await a.tap('.qrTrigger')
  assert.equal(await scan(a,'pausa'),link)
  await shot(a,'invito-in-pausa')
  const [b,c,d]=guests
  await tap(b,'pause')
  await tap(b,'pauseGroup')
  for(const p of [c,d,a])await tap(p,'voteYes')
  await a.locator('[data-do=resumeGroup]').waitFor()
  assert(await a.evaluate(()=>{
   const overlay=document.querySelector('#overlay')
   const back=overlay.querySelector('.qrBack')
   const q=back.getBoundingClientRect()
   return overlay.inert&&!back.contains(document.elementFromPoint(q.x+q.width/2,q.y+q.height/2))
  }))
  await shot(a,'pausa-condivisa')
  await tap(b,'resumeGroup')
  await a.locator('#teamVote').waitFor({state:'hidden'})
  assert.equal(await scan(a,'ripresa'),link)
  await a.click('.qrBack')
  await a.locator('.qrTrigger:focus').waitFor()
  await tap(a,'close')
  await a.locator('#hud:visible').waitFor()
  console.log('Edge • stesso QR in pausa, blocco sotto il voto di squadra e ripresa OK')
 }
 for(const p of clients)assert.equal(await p.evaluate(()=>window.shares),0)
 assert.deepEqual(errors,[])
}catch(error){
 for(const [i,p] of clients.entries()){
  await shot(p,'errore-'+i)
  console.error((await p.locator('body').innerText()).slice(-320))
 }
 throw error
}finally{
 for(const p of clients)await exit(p).catch(()=>{})
 await browser.close()
}
