import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {levels} from '../src/world.js'
import fs from 'node:fs/promises'
const out='output/playwright'
await fs.mkdir(out,{recursive:true})
const g=new Game(levels)
g.s.gear=['scala']
g.s.time=LINOSA
g.arrive()
g.regroup(1,43,3.8)
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 p.on('pageerror',console.error)
 await p.addInitScript(s=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(s))
  localStorage.setItem('pitio.mute','true')
 },g.s)
 await p.goto(process.env.URL||'http://127.0.0.1:5194')
 await p.locator('#start:enabled').tap()
 await p.locator('.interact').tap()
 await p.locator('.pzl-chart').waitFor({timeout:5000})
 await p.screenshot({path:out+'/sigillo.png'})
 const pick=await p.evaluate(()=>{
  const order=[0,1,2,5,4,3,6,7,8]
  const first=document.querySelector('.pzl-harbor span').style.transform
  if(!first.includes('90deg'))order.splice(0,9,0,3,6,7,4,1,2,5,8)
  const angle=v=>({'-3':0,'1':90,'3':180,'-1':270})[v]
  const steps=[]
  for(let n=1;n<8;n++){
   const k=order[n],a=angle(order[n-1]-k),b=angle(order[n+1]-k)
   const mod=Math.abs(a-b)===180?180:360
   const dir=mod===180||(b-a+360)%360===90?a:b
   const turn=Number(document.querySelector('[data-pad="'+k+'"] svg').style.transform.match(/\d+/)[0])
   if((turn-dir)%mod)steps.push(k)
  }
  return steps
 })
 assert.equal(pick.length,3)
 for(const n of pick)await p.locator('[data-pad="'+n+'"]').tap()
 await p.locator('#puzzle').waitFor({state:'hidden',timeout:4500})
 await p.waitForTimeout(1150)
 await p.screenshot({path:out+'/scala.png'})
 await p.locator('#hud').waitFor({timeout:4200})
 assert.match(await p.locator('#who').textContent(),/1\/15/)
 console.log('Edge • sigillo, scala e recupero p6 OK')
}finally{await browser.close()}
