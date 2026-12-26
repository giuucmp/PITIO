import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {levels,objects,darkRoomAt} from '../src/world.js'

const url=process.env.URL||'http://127.0.0.1:5194'
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const tap=sel=>page.locator(sel).tap({timeout:8000})
 await page.goto(url)
 for(const id of ['p2','p7','p13']){
  const game=new Game(levels),obj=objects[id]
  game.s.gear=['badge'];game.s.time=LINOSA;game.arrive()
  game.regroup(obj.level,obj.x,obj.z)
  await page.evaluate(s=>{
   localStorage.setItem('pitio.checkpoint',JSON.stringify(s))
   localStorage.setItem('pitio.mute','true')
  },game.s)
  await page.reload()
  await tap('#start:enabled')
  const prompt=page.locator('#prompt')
  assert.equal(await page.locator('#deck').textContent(),darkRoomAt(obj).name)
  assert.equal(await prompt.textContent(),'Accendi la torcia')
  await tap('#prompt')
  assert.equal(await page.locator('#quick [data-do=light]').getAttribute('aria-pressed'),'true')
  assert.equal(await prompt.textContent(),obj.label)
  await tap('.interact')
  if(id==='p7'){
   await page.locator('.pzl-shell').waitFor({timeout:3000})
   await tap('.pzl-quit')
  }else assert.match(await page.locator('#who').textContent(),/1\/15/)
  console.log(id,obj.label,'OK')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
