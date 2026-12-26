/** Regressioni su due pickup mobili contesi o temporaneamente indisponibili. */
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {Game,LINOSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {solveSeal} from './collect.mjs'

const url=process.env.URL||'http://127.0.0.1:5194'
const out='output/playwright'
await fs.mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]

async function run(id,prepare,check){
 const game=new Game(levels)
 const item=objects[id]
 if(item.hero)game.call(item.hero)
 game.regroup(item.level,item.x,item.z)
 prepare(game)
 game.s.time=LINOSA
 game.arrive()
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 p.on('pageerror',err=>errors.push(err.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.setDefaultTimeout(5000)
 try{
  if(!process.env.URL)await p.routeWebSocket('ws://127.0.0.1:5194/**',()=>{})
  await p.addInitScript(saved=>{
   localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
   localStorage.setItem('pitio.mute','true')
  },game.save)
  await p.goto(url)
  const tap=selector=>p.locator(selector).tap()
  const shot=stage=>p.screenshot({path:out+'/pickup-'+id+'-'+stage+'.png'})
  const prompt=p.locator('#prompt')
  await p.locator('#start:enabled').tap({timeout:30000})
  await prompt.waitFor()
  await check({p,prompt,tap,shot})
  await p.waitForFunction(()=>/\b1\s*\/\s*15\b/.test(document.querySelector('#who').textContent))
  await shot('sbloccato')
  console.log(id,'✓',item.label)
 }finally{await p.close()}
}

try{
 await run('p2',g=>g.regroup(0,-36.5,5.8),async({p,prompt,tap,shot})=>{
  assert.match(await prompt.textContent(),/manifesto/i)
  await prompt.tap()
  await p.locator('#overlay .paper').waitFor()
  await tap('#overlay [data-do=close].yes')
  assert.match(await prompt.textContent(),/torcia/i)
  await prompt.tap()
  assert.match(await prompt.textContent(),/cuccetta/i)
  await shot('dopo-indizio')
  await prompt.tap()
  assert.match(await prompt.textContent(),/manifesto/i)
 })
 await run('p4',g=>{
  g.power()
  g.cooldowns(g.player.cd-4)
 },async({p,prompt,tap,shot})=>{
  await p.locator('#hud .power.waiting').waitFor()
  await prompt.tap()
  assert(!(await p.locator('#puzzle').isVisible()))
  assert.match(await p.locator('#who').textContent(),/\b0\s*\/\s*15\b/)
  await shot('ricarica')
  await p.locator('#hud .power:not(.waiting)').waitFor({timeout:8000})
  await prompt.tap()
  assert(await p.locator('.powerOn').isVisible())
  await prompt.tap()
  await tap('.pzl-quit')
  assert.match(await p.locator('#who').textContent(),/\b0\s*\/\s*15\b/)
  await tap('#hud .interact')
  await solveSeal(p)
 })
 assert.deepEqual(errors,[])
 console.log('Edge • sovrapposizione nota, torcia, ricarica, rinuncia e riprova OK')
}finally{await browser.close()}
