import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {CODE_PATTERN} from '../src/packets.js'
const url=process.env.URL||'http://127.0.0.1:5244'
const browser=await chromium.launch({channel:'msedge',headless:true})
const output='output/playwright'
const issues=[]
await mkdir(output,{recursive:true})
const shot=(p,id)=>p.screenshot({path:output+'/room-'+id+'.png',timeout:30000})
const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const clients=[]
async function device(n,width,height,link=url){
 const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>{issues.push(e.message);console.log('Error',n,e.message)})
 p.on('console',e=>{if(e.type()==='error')console.log('Browser',n,e.text().slice(0,200))})
 if(url.includes('5244'))await p.routeWebSocket(/^ws:\/\/127\.0\.0\.1:5244\/(?!coop)/,()=>{})
 await p.addInitScript(()=>localStorage.setItem('pitio.mute','true'))
 await p.goto(link)
 await p.locator('#start:enabled').waitFor({timeout:50000})
 clients.push(p)
 return p
}
async function join(p,code,fromLink=false){
 if(!fromLink){await tap(p,'online');await p.fill('#invite',code)}
 else assert.equal(await p.inputValue('#invite'),code)
 await p.tap('#joinForm button')
 await p.locator('.seat.me').waitFor()
}
try{
 const a=await device(0,844,390)
 await shot(a,'title')
 await tap(a,'online')
 await shot(a,'entry')
 await tap(a,'host')
 await a.locator('.seat.me').waitFor()
 const code=await a.locator('.ticketCode b').innerText()
 assert.ok(CODE_PATTERN.test(code))
 const b=await device(1,390,844,url+'?stanza='+code)
 await shot(b,'link')
 await join(b,code,true)
 await tap(b,'choose:kate')
 await b.locator('.seat.me.kate, .seat.me .kate').waitFor()
 await shot(b,'duo')
 const c=await device(2,740,360)
 await join(c,code)
 const d=await device(3,360,760)
 await join(d,code)
 await a.locator('.manifest strong span').filter({hasText:'4 / 4'}).waitFor()
 assert.equal((await a.locator('.seat:disabled').count()),4)
 await shot(a,'team')
 await shot(d,'team-v')
 const identities=await Promise.all(clients.map(p=>p.locator('.seat.me b').innerText()))
 assert.equal(new Set(identities).size,4)
 console.log('Quattro in sala',identities)
 if(!process.env.LOBBY){
  const before=Date.now()
  await tap(a,'departGroup')
  await Promise.all(clients.map(p=>p.locator('#film:visible').waitFor()))
  await a.waitForTimeout(6500)
  await shot(a,'intro');await shot(b,'intro-v')
  await Promise.all(clients.map(p=>p.locator('#hud:visible').waitFor({timeout:90000})))
  console.log('In cabina dopo',(Date.now()-before)/1000,'s')
  assert.ok(Date.now()-before>=58500)
  await shot(a,'cabin');await shot(b,'cabin-v')
  await tap(b,'power')
  await b.locator('.powerOn').waitFor()
  await tap(a,'phone');await tap(a,'crew')
  await shot(a,'roster')
  await tap(a,'call:kate')
  await b.locator('#snack:visible').filter({hasText:/Aiuto|Giuseppe/i}).waitFor()
  await b.locator('#clue[aria-label*="Conferma"]').waitFor()
  await shot(b,'aiuto')
  await b.tap('#clue')
  await a.locator('#snack:visible').filter({hasText:/Kate.*arrivando/i}).waitFor()
  await shot(a,'conferma')
  await tap(a,'pause');await tap(a,'pauseGroup')
  for(const p of [c,d,b])await tap(p,'voteYes')
  await a.locator('[data-do=resumeGroup]').waitFor()
  await shot(b,'pause')
  await tap(c,'resumeGroup')
  await b.reload()
  await b.locator('#hud:visible').waitFor({timeout:40000})
  assert.match(await b.locator('#who').innerText(),/kate/i)
  await b.keyboard.down('s');await b.waitForTimeout(1250);await b.keyboard.up('s')
  await b.waitForTimeout(550)
  await shot(b,'walk');await shot(a,'remote')
  await tap(a,'pause');await tap(a,'confirmHome');await tap(a,'home')
  await a.locator('#menu:visible').waitFor()
  await b.locator('#hud:visible').waitFor()
  console.log('Avvio online, potere, chiamata, pausa di gruppo, rientro e uscita caposquadra OK')
 }
 assert.deepEqual(issues,[])
} catch(e){
 for(const [i,p] of clients.entries()){
  await shot(p,'failure'+i).catch(()=>{})
  console.log('UI',i,(await p.locator('body').innerText()).slice(-420))
 }
 throw e
} finally {
 for(const p of clients){
  try{if(await p.locator('.ticketCode').isVisible()&&await p.locator('[data-do=home]').isVisible())await tap(p,'home')}catch{}
 }
 await browser.close()
}
