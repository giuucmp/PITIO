// Sottotitoli durante il gioco. Salvataggio privato del contesto Edge,
// audio spento, rubrica e poteri attivati con i normali comandi touch.
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {levels} from '../src/world.js'
import {script} from '../src/dialogue.js'
const out='output/playwright/sottotitoli'
await mkdir(out,{recursive:true})
const url=process.env.URL||'http://127.0.0.1:5194'
const browser=await chromium.launch({channel:'msedge',headless:true})
const game=new Game(levels),errors=[]
game.s.time=LINOSA
game.s.pieces=Array.from({length:8},(_,j)=>'p'+(j+1))
game.s.radar=true;game.s.light=true
game.arrive()
try{
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(4500)
 await p.addInitScript(saved=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
  localStorage.setItem('pitio.mute','true')
 },game.save)
 await p.goto(url)
 await p.locator('#start:enabled').waitFor({timeout:25000})
 const tap=act=>p.locator('[data-do="'+act+'"]:visible').first().tap()
 const call=async id=>{await tap('phone');await tap('crew');await tap('call:'+id)}
 const caption=p.locator('#voiceText')
 const option=p.locator('[data-do="captions"]')
 await tap('start')
 await tap('pause')
 assert.match(await option.innerText(),/solo filmati/i)
 await tap('captions')
 assert.match(await option.innerText(),/in gioco/i)
 await tap('close')
 for(const [w,h,id] of [[844,390,'barbara'],[390,844,'miky'],[320,568,'giuseppe'],[568,320,'kate'],[412,915,'barbara'],[1024,768,'giuseppe']]){
  await p.setViewportSize({width:w,height:h})
  await call(id)
  await caption.waitFor({state:'visible'})
  assert((await caption.textContent()).includes(script[id+'-call']))
  await p.waitForTimeout(140)
  const bad=await p.evaluate(()=>{
   const c=document.querySelector('#voiceText').getBoundingClientRect()
   return [...document.querySelectorAll('#joy, #quick, #buttons button, #prompt, #clue, #sonar, #status, #voyage, #snack')].filter(o=>{
    const a=o.getBoundingClientRect()
    if(!a.width||!a.height||getComputedStyle(o).visibility==='hidden')return false
    return Math.min(c.right,a.right)>Math.max(c.left,a.left)&&Math.min(c.bottom,a.bottom)>Math.max(c.top,a.top)
   }).map(o=>o.id||o.className)
  })
  assert.deepEqual(bad,[],'Sovrapposizione a '+w+' • '+bad)
  await p.screenshot({path:out+'/dialogo-'+w+'.png'})
  if(w===412||w===1024)continue
  await tap('power')
  await p.waitForTimeout(210)
  assert.ok(!(await p.locator('#snack').isVisible()),'Avviso duplicato per '+id)
  const shown=await p.locator('body').innerText()
  assert.equal(shown.split(script[id+'-power']).length-1,1,'Battuta singola per '+id)
  await tap('phone')
  assert.equal(await caption.isVisible(),false)
  await tap('close')
 }
 await p.reload()
 await tap('start');await tap('pause')
 assert.match(await option.innerText(),/in gioco/i)
 await tap('captions');await tap('close')
 await call('miky')
 await p.waitForTimeout(230)
 assert.equal(await caption.isVisible(),false)
 assert.deepEqual(errors,[])
 console.log('Edge • testi con audio spento, 6 formati, persistenza e disattivazione OK')
}finally{await browser.close()}
