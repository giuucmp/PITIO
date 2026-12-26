import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels} from '../src/world.js'
import fs from 'node:fs/promises'
const out='output/playwright'
await fs.mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const url=process.env.URL||'http://127.0.0.1:5194'
const errors=[]
async function setup(market,change=()=>{}){
 const g=new Game(levels)
 g.s.pieces=Array.from({length:market?15:10},(_,i)=>'p'+(i+1))
 g.s.time=market?LAMPEDUSA:LINOSA;g.arrive()
 change(g)
 const p=await browser.newPage({viewport:{width:375,height:667},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await p.addInitScript(saved=>{localStorage.setItem('pitio.checkpoint',JSON.stringify(saved));localStorage.setItem('pitio.mute','true')},g.s)
 await p.goto(url)
 const tap=act=>p.locator('[data-do="'+act+'"]:visible').first().tap({timeout:10000})
 const shot=async n=>{await p.waitForTimeout(330);await p.screenshot({path:out+'/'+n+'.png'})}
 await p.locator('#start:enabled').waitFor({timeout:30000})
 assert.equal(await p.locator('#startLabel').textContent(),'Continua')
 await tap('start')
 return {p,tap,shot,g}
}
try{
 {
  const {p,tap,shot}=await setup(false)
  const cdp=await p.context().newCDPSession(p)
  const pos=async q=>{const b=await p.locator(q).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2}}
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const stick={...await pos('#joy'),id:0},power={...await pos('.power'),id:1}
  await touch('touchStart',[stick]);await touch('touchStart',[stick,power])
  await touch('touchEnd',[])
  await p.waitForTimeout(500)
  assert(await p.locator('.powerOn').count(),'Potere non attivato con due dita')
  await shot('infrarossi')
  await tap('phone');await tap('quests')
  await shot('incarichi')
  await p.close()
 }
 {
  const {p,tap,shot}=await setup(true,g=>{g.regroup(3,g.clients[1].x,g.clients[1].z);g.s.light=true})
  await p.waitForTimeout(3500)
  await shot('piazza-touch')
  for(const w of [320,360,375,390,430]){
   await p.setViewportSize({width:w,height:690})
   const a=await p.locator('#status').boundingBox(),b=await p.locator('#voyage').boundingBox()
   assert(a.x+a.width<=b.x||a.y+a.height<=b.y,'Sovrapposizione HUD a '+w)
  }
  await p.setViewportSize({width:844,height:390})
  await tap('interact')
  await shot('offerta')
  await p.locator('#price').fill('10')
  await tap('trade')
  await p.waitForTimeout(380)
  assert((await p.locator('#who').textContent()).includes('10 G'))
  await tap('phone');await tap('market');await shot('fumio')
  await tap('confirmFinish');await tap('finish')
  await shot('statistiche')
  assert((await p.locator('.panel').innerText()).includes('CONTI'))
  await p.close()
 }
 {
  const {p,tap,shot}=await setup(false,g=>{
   const dog=g.s.enemies.find(e=>e.kind==='cane'&&e.level===0)
   g.regroup(0,dog.x,dog.z)
   g.s.grace=0;g.s.assist=99;dog.alert=93;dog.pause=2
  })
  await p.locator('.outcome').waitFor({timeout:5000})
  await shot('petrusa')
  assert(await p.locator('[data-do="retry"]').isVisible())
  await p.close()
 }
 assert.deepEqual(errors,[])
 console.log('Edge • multitocco, checkpoint, mercato, record, carcere OK')
}finally{await browser.close()}
