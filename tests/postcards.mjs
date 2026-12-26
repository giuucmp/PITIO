import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {Game,LAMPEDUSA} from '../src/game.js'
import {levels} from '../src/world.js'
const out='output/playwright/cartoline'
const url=process.env.URL||'http://127.0.0.1:5194'
const browser=await chromium.launch({channel:'msedge',headless:true})
const game=new Game(levels),errors=[]
game.s.time=LAMPEDUSA
game.s.pieces=Array.from({length:15},(_,j)=>'p'+(j+1))
game.s.foundBy=Object.fromEntries(game.s.pieces.map((id,j)=>[id,game.s.heroes[j%4].id]))
game.s.gear=['chiave','badge','scala']
game.arrive()
const list=['squadra','fontana','rosa','bus','retro','orologio']
await mkdir(out,{recursive:true})
try{
 const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1.5,acceptDownloads:true})
 page.setDefaultTimeout(7500)
 page.on('pageerror',err=>{errors.push(err.message);console.log(err)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})
 await page.addInitScript(saved=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
  localStorage.setItem('pitio.mute','true')
 },game.save)
 await page.goto(url)
 await page.locator('#start:enabled').waitFor({timeout:30000})
 const tap=act=>page.locator('[data-do="'+act+'"]:visible').first().tap()
 await tap('start')
 await tap('phone');await tap('market');await tap('confirmFinish');await tap('finish')
 await page.locator('.results').waitFor()
 const points=await page.locator('.total').textContent()
 const shot=id=>page.screenshot({path:out+'/'+id+'.png'})
 await shot('finale')
 await tap('album')
 for(const [i,name] of list.entries()){
  if(i)await tap('card:1')
  await page.waitForFunction(()=>document.querySelector('#photo')?.naturalWidth>1000)
  const [file]=await Promise.all([page.waitForEvent('download'),page.tap('#takePhoto')])
  assert.equal(file.suggestedFilename(),'PITIO-Lampedusa-'+name+'.png')
  await file.saveAs(out+'/'+file.suggestedFilename())
  const buf=await readFile(out+'/'+file.suggestedFilename())
  assert.equal(buf[0],137);assert(buf.byteLength>70000)
  console.log(name,buf.readUInt32BE(16),buf.readUInt32BE(20),buf.byteLength)
  await shot('gioco-'+name)
 }
 for(const [width,height] of [[320,568],[568,320],[390,844],[844,390],[412,720],[480,320],[768,1024]]){
  await page.setViewportSize({width,height})
  await tap('card:1')
  await page.waitForFunction(()=>document.querySelector('#photo')?.naturalWidth>1000)
  const issues=await page.evaluate(()=>{
   const errors=[]
   const view=document.querySelector('.albumView')
   if(view.scrollWidth>view.clientWidth+1||view.scrollHeight>view.clientHeight+1)errors.push('ingombro')
   for(const node of view.querySelectorAll('button,a')){
    const r=node.getBoundingClientRect()
    if(r.height<43||r.left<0||r.right>innerWidth||r.bottom>innerHeight||
      !node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))errors.push(node.textContent)
   }
   return errors
  })
  if(issues.length)console.log(width,issues)
  await shot('schermo-'+width)
  errors.push(...issues)
 }
 await tap('end')
 assert.equal(await page.locator('.total').textContent(),points)
 await tap('home')
 await tap('start')
 await page.locator('#hud:visible').waitFor()
 await page.waitForTimeout(600)
 await shot('rientro')
 assert.deepEqual(errors,[])
 console.log('Edge • 6 PNG, 7 orientamenti, punti invariati e ripresa del livello OK')
}finally{await browser.close()}
