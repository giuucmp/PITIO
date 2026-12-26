// Da sei salvataggi di prova dello scalo, senza inserire sonde nella build.
// Verifica le richieste, i campioni decodificati che raggiungono start() e la vendita.
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {levels} from '../src/world.js'
import {Game,LAMPEDUSA} from '../src/game.js'
import {clientLine} from '../src/market-characters.js'
const origin=process.env.URL||'http://127.0.0.1:5284/'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
const out='output/playwright/ospiti-'+(new URL(origin).protocol==='https:'?'online':'locale')
await mkdir(out,{recursive:true})
const failures=[]
function capture(save){
 localStorage.setItem('pitio.checkpoint',JSON.stringify(save))
 localStorage.setItem('pitio.captions','true')
 localStorage.setItem('pitio.mute','false')
 localStorage.setItem('pitio.voiceVolume','0.9')
 const urls=new WeakMap(),data=new WeakMap()
 const bytes=Response.prototype.arrayBuffer
 Response.prototype.arrayBuffer=async function(...args){
  const file=await bytes.apply(this,args)
  if(this.ok&&this.url.includes('/voices/'))urls.set(file,this.url.split('/').pop().split('.')[0])
  return file
 }
 const decode=BaseAudioContext.prototype.decodeAudioData
 BaseAudioContext.prototype.decodeAudioData=async function(buffer,...args){
  const result=await decode.call(this,buffer,...args)
  if(urls.has(buffer))data.set(result,urls.get(buffer))
  return result
 }
 window.cues=[]
 const start=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(...args){
  const result=start.apply(this,args),name=data.get(this.buffer)
  if(name){
   const line={name,duration:this.buffer.duration,ended:false,start:this.context.currentTime}
   this.addEventListener('ended',()=>{line.ended=true;line.played=this.context.currentTime-line.start},{once:true})
   window.cues.push(line)
  }
  return result
 }
}
async function customer(n){
 const g=new Game(levels)
 g.s.pieces=Array.from({length:15},(_,j)=>'p'+(j+1));g.s.time=LAMPEDUSA;g.arrive()
 const b=g.clients[n],nav=g.nav[3]
 let at
 for(const [x,z] of [[0,1.52],[.6,1.4],[-.65,1.35],[1.2,.34],[-1.2,0],[0,-1.3]]){
  const t={x:b.x+x,z:b.z+z}
  if(!nav.open(t.x,t.z)||!nav.clear(b,t))continue
  Object.assign(g.player,t)
  if(g.near()?.id===b.id){at=t;break}
 }
 assert.ok(at)
 const page=await browser.newPage({viewport:n%2?{width:844,height:390}:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'})
 page.setDefaultTimeout(15500)
 const tap=key=>page.locator('[data-do="'+key+'"]:visible').first().tap()
 const shot=key=>page.screenshot({path:out+'/b'+n+'-'+key+'.png'})
 const cue=async suffix=>{
  const key='cliente'+n+'-'+suffix
  await page.waitForFunction(k=>window.cues.some(x=>x.name===k&&x.ended),key,{timeout:8500})
  const lines=await page.evaluate(k=>window.cues.filter(x=>x.name===k),key)
  assert.equal(lines.length,1)
  assert.ok(lines[0].played+.05>=lines[0].duration,'Risposta tagliata '+key)
 }
 page.on('pageerror',err=>failures.push(err.message))
 try{
  await page.addInitScript(capture,g.s)
  await page.goto(origin)
  await page.locator('#start:enabled').waitFor({timeout:40000})
  assert.equal(await page.locator('#startLabel').textContent(),'Continua')
  await tap('start')
  await page.locator('#prompt:visible').waitFor()
  await tap('interact')
  const buyer=page.locator('[data-buyer="'+b.id+'"] .fumName')
  await buyer.waitFor()
  assert.equal(await buyer.locator('h2').textContent(),b.label)
  assert.equal(await buyer.locator('q').textContent(),clientLine(b.id,0))
  assert.equal(await buyer.locator('.fumPortrait image').getAttribute('href'),'/art/ospite-'+n+'.webp')
  await cue('0')
  await shot('trattativa')
  await tap('trade')
  await page.locator('#hud:visible').waitFor()
  await page.waitForTimeout(600)
  await shot('accordo')
  await cue('sold')
  await tap('phone');await tap('market')
  await page.locator('[data-board]').waitFor()
  assert.equal(await page.locator('.fumLine .fumPortrait').count(),6)
  await shot('clienti')
  console.log(n,b.label,'· battute complete, vendita e sei ritratti')
 }catch(e){await shot('verifica').catch(()=>{});failures.push([n,e.message.slice(0,240)])}
 finally{await page.close()}
}
try{
 const order=process.env.CLIENTI?.split(',').map(Number)??[0,1,2,3,4,5]
 for(const n of order)await customer(n)
 assert.deepEqual(failures,[])
}finally{await browser.close()}
