// Con il server locale sulla porta 3000, URL=... per scegliere l'istanza.
// TEMPI=simulati isola il regolatore dal refresh dell'host. La modalità
// predefinita usa i timestamp di Edge e limita i callback a 20 e poi 30 Hz.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {levels} from '../src/world.js'
const simulated=process.env.TEMPI==='simulati'
const base=process.env.URL||'http://127.0.0.1:3000/'
const local=new Game(levels)
local.s.time=LINOSA
local.arrive()
const b=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2})
 page.setDefaultTimeout(45000)
 const issues=[]
 page.on('pageerror',err=>issues.push(err.message))
 await page.addInitScript(({local,simulated})=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(local))
  localStorage.setItem('pitio.mute','true')
  const raf=window.requestAnimationFrame.bind(window)
  let last=-1,clock=0
  window.testRate=20
  window.requestAnimationFrame=cb=>raf(function next(ts){
   if(last!==ts){
    if(!simulated&&last!==-1&&ts-last<1000/window.testRate-2)return raf(next)
    clock=simulated?clock+1000/window.testRate:ts
    last=ts
   }
   cb(clock)
  })
 },{local:local.save,simulated})
 await page.goto(base)
 const tap=act=>page.locator('[data-do="'+act+'"]:visible').first().tap()
 await page.locator('#start:enabled').waitFor()
 const screen=()=>page.locator('#screen').evaluate(c=>c.width)
 const initial=await screen()
 assert.equal(initial,1434)
 await tap('start')
 await page.locator('#hud:visible').waitFor()
 await page.waitForFunction(()=>document.querySelector('#screen').width===1276)
 await tap('pause')
 assert.equal(await screen(),1276)
 await page.evaluate(()=>window.testRate=30)
 await tap('close')
 const sample=rate=>page.evaluate(rate=>new Promise(resolve=>{
  let start,ticks=0,previous,last,changes=[]
  window.testRate=rate
  requestAnimationFrame(function tick(t){
   start??=t
   const w=document.querySelector('#screen').width
   if(w!==previous){changes.push({w,at:t-start});previous=w}
   if(last!==undefined)ticks++
   last=t
   if(t-start>=8400)return resolve({hz:ticks*1000/(t-start),changes})
   requestAnimationFrame(tick)
  })
 }),rate)
 const cap=await sample(30)
 console.log(simulated?'Tempi simulati':'Tempi Edge con limite a 30',JSON.stringify(cap))
 assert.ok(cap.hz>=28&&cap.hz<=31)
 assert.deepEqual(cap.changes.map(c=>c.w),[1276])
 if(simulated){
  const recovery=await sample(60)
  console.log('Ripresa con tempi simulati a 60',JSON.stringify(recovery))
  assert.deepEqual(recovery.changes.map(c=>c.w),[1276,1434])
  assert.ok(recovery.changes[1].at>=5000)
 }
 assert.equal(await page.locator('#hud:visible').count(),1)
 assert.deepEqual(issues,[])
} finally{await b.close()}
