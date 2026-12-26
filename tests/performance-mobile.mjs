// Test the actual app, not an isolated renderer. This runs in an ephemeral
// Edge context and seeds only a local single-player checkpoint.
// THROTTLE=1 also tests automatic recovery on a VSync host above 50 FPS.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {levels} from '../src/world.js'
import {displayBudget} from '../src/performance.js'

const url=process.env.VITE_URL||'http://127.0.0.1:5194/'
const throttle=process.env.THROTTLE==='1'
const game=new Game(levels)
game.s.time=LINOSA
game.arrive()
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2})
 if(!process.env.VITE_URL)await page.routeWebSocket('ws://127.0.0.1:5194/**',()=>{})
 page.setDefaultTimeout(15000)
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(saved=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
  localStorage.setItem('pitio.mute','true')
 },game.save)
 if(throttle)await page.addInitScript(()=>{
  // Skip callbacks to simulate 20 FPS. Keep the actual browser timestamps.
  window.slowFrames=true
  const raf=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=cb=>raf(function next(ts){
   if(window.slowFrames&&Math.round(ts*60/1000)%3)raf(next)
   else cb(ts)
  })
 })
 await page.goto(url)
 const tap=act=>page.locator('[data-do="'+act+'"]:visible').first().tap()
 async function check(mode,showOptions=true){
  const {width:w,height:h}=page.viewportSize()
  const ratio=displayBudget(mode).ratio(2,w,h)
  const expected=[Math.floor(w*ratio),Math.floor(h*ratio)]
  await page.waitForFunction(([w,h])=>{
   const screen=document.querySelector('#screen')
   return screen.width===w&&screen.height===h
  },expected)
  const result=await page.evaluate(()=>{
   const {width,height}=document.querySelector('#screen').getBoundingClientRect()
   return {css:[width,height],mode:JSON.parse(localStorage.getItem('pitio.quality'))||'auto'}
  })
  assert.deepEqual(result.css,[w,h])
  assert.equal(result.mode,mode)
  if(showOptions){
   const label={auto:'Automatica',quality:'Fedele',performance:'Prestazioni'}[mode]
   assert.ok((await page.locator('[data-do="quality"]:visible').innerText()).toLowerCase().includes(label.toLowerCase()))
  }
  console.log(w+'×'+h,'DPR 2',mode,expected.join('×'))
 }
 await page.locator('#start:enabled').waitFor()
 if(throttle){
  await page.waitForTimeout(4250)
  await check('auto',false)
 }
 await tap('start')
 await page.locator('#hud:visible').waitFor()
 if(throttle){
  const width=Math.floor(844*1.7*.89)
  await page.waitForFunction(w=>document.querySelector('#screen').width===w,width)
  await tap('pause')
  await page.waitForTimeout(4100)
  assert.equal(await page.locator('#screen').evaluate(o=>o.width),width)
  await page.evaluate(()=>window.slowFrames=false)
  const now=Date.now()
  await tap('close')
  await check('auto',false)
  assert.ok(await page.locator('#hud').isVisible())
  assert.ok(Date.now()-now>=5000,'La ripresa della qualità è stata prematura')
  console.log('20 fps simulati, pausa e recupero verificati')
 }
 await tap('pause')
 await check('auto')
 await tap('quality');await check('quality')
 await tap('quality');await check('performance')
 await page.setViewportSize({width:390,height:844})
 await check('performance')
 await page.reload()
 await page.locator('#start:enabled').waitFor()
 await check('performance',false)
 await tap('start');await page.locator('#hud:visible').waitFor()
 await tap('phone');await tap('settings')
 await check('performance')
 await tap('quality');await check('auto')
 await page.setViewportSize({width:1280,height:720})
 await check('auto')
 await tap('quality');await check('quality')
 await tap('quality');await check('performance')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
