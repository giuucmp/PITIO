// Con Vite attivo sulla porta 5194. I salvataggi vivono solo nei profili temporanei di Edge.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels} from '../src/world.js'

const url=process.env.URL||'http://127.0.0.1:5194/'
const out=process.argv[2]||'/tmp/pitio-mappa/edge'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const sizes=[[320,568],[568,320],[390,844],[844,390],[480,320],[360,740],
 [412,720],[667,375],[932,430],[768,1024],[1024,768],[1440,900]]
const errors=[]

async function run(square){
 const game=new Game(levels)
 if(square)game.s.pieces=Array.from({length:8},(_,i)=>'p'+(i+1))
 game.s.time=square?LAMPEDUSA:LINOSA
 game.arrive()
 const p=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true,deviceScaleFactor:2})
 p.setDefaultTimeout(7500)
 p.on('pageerror',e=>errors.push(e.message))
 await p.routeWebSocket('ws://127.0.0.1:5194/**',()=>{})
 await p.addInitScript(s=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(s))
  localStorage.setItem('pitio.mute','true')
 },game.s)
 const tap=act=>p.locator('[data-do="'+act+'"]:visible').first().tap()
 const zoom=act=>p.locator('[data-chart="'+act+'"]').tap()
 const shot=name=>p.screenshot({path:out+'/'+(square?'piazza':'bordo')+'-'+name+'.png',scale:'css'})
 const chart=p.locator('#chart'),box=p.locator('.chartWindow')
 const info=()=>box.evaluate(el=>{
  const c=el.querySelector('canvas'),p=el.closest('.mapPanel')
  const hit=[...p.querySelectorAll('.x,.tabs button,[data-chart]')].every(b=>{
   const r=b.getBoundingClientRect()
   return r.bottom<=p.getBoundingClientRect().bottom+1&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  })
  return {hit,overflow:p.scrollWidth-p.clientWidth,width:c.clientWidth,height:c.clientHeight,
   w:c.width,h:c.height,left:el.scrollLeft,top:el.scrollTop,maxX:el.scrollWidth-el.clientWidth,maxY:el.scrollHeight-el.clientHeight}
 })
 const orange=()=>chart.evaluate(c=>{
  const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  let count=0
  for(let i=0;i<data.length;i+=4)if(data[i]===255&&data[i+1]===125&&data[i+2]===67)count++
  return count
 })
 const session=await p.context().newCDPSession(p)
 const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 async function swipe(vertical=false){
  const r=await box.boundingBox()
  const point=f=>({id:0,x:r.x+r.width*(vertical ? .5 : f),y:r.y+r.height*(vertical ? f : .5)})
  await touch('touchStart',point(.78))
  for(let i=1;i<=10;i++)await touch('touchMove',point(.78-.05*i))
  await touch('touchEnd')
  await p.waitForTimeout(430)
 }
 try{
  await p.goto(url)
  await p.locator('#start:enabled').waitFor({timeout:30000})
  assert.equal(await p.locator('#startLabel').textContent(),'Continua')
  await tap('start');await tap('phone');await tap('map')
  await chart.waitFor()
  if(!square)assert.equal(await orange(),0,'Pezzi visibili senza gli infrarossi')
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(120)
   await zoom('center')
   const initial=await info()
   const label=(square?'Piazza ':'Bordo ')+width+'×'+height
   assert.equal(initial.overflow,0,label+' eccede lo schermo')
   assert.ok(initial.hit,label+' comandi coperti')
   assert.deepEqual([initial.w,initial.h],square?[480,650]:[900,228])
   assert.ok(initial.width/initial.w>=.89,label+' etichette troppo piccole')
   await shot(width)
   await zoom('in')
   assert.ok((await info()).width>initial.width,label+' zoom avanti')
   await zoom('out')
   assert.equal((await info()).width,initial.width,label+' zoom indietro')
   if(width===320){
    await zoom('in');await zoom('in')
    assert.ok(await p.locator('[data-chart="in"]').isDisabled())
    await shot('dettaglio')
   }
   await zoom('fit')
   const fit=await info()
   assert.equal(fit.maxX+fit.maxY,0,label+' la vista intera taglia la mappa')
   if(width===320){
    await shot('intera')
    const r=await chart.boundingBox()
    await p.touchscreen.tap(r.x+r.width*.09,r.y+r.height*.07)
    const detail=await info()
    assert.ok(detail.left<1&&detail.top<1&&detail.width===initial.width,label+' zona scelta dalla vista intera')
   }
   if(!square){
    await zoom('aft');assert.ok((await info()).left<=1,label+' poppa')
    await zoom('bow')
    const right=await info()
    assert.ok(right.maxX>0&&right.left>=right.maxX-1,label+' prua')
   }else assert.equal(await p.locator('.chartAxis,.mapPanel .tabs').count(),0)
   await zoom('center')
   const center=await info()
   assert.ok(Math.abs(center.left-center.maxX/2)<4,label+' posizione')
   await swipe(square)
   const moved=await info()
   assert.ok((square?moved.top-center.top:moved.left-center.left)>24,label+' trascinamento')
   console.log(label+' · dimensioni, zoom, vista intera, centratura e trascinamento OK')
  }
  await p.setViewportSize({width:320,height:568})
  if(!square){
   for(const deck of [1,2,0]){
    await tap('level:'+deck)
    assert.equal(await p.locator('.chartHead h2').textContent(),levels[deck].name)
    assert.equal(await p.locator('.chartAxis button').first().innerText(),'POPPA')
    assert.equal(await p.locator('.chartAxis button').last().innerText(),'PRUA')
    await zoom('aft');await shot('poppa-'+deck)
    await zoom('bow');await shot('prua-'+deck)
    await zoom('in')
    const prior=await info()
    await tap('level:'+deck)
    const next=await info()
    assert.equal(next.width,prior.width,'Zoom perso al ridisegno del pannello')
    assert.ok(Math.abs(next.left-prior.left)<2,'Posizione persa al ridisegno del pannello')
   }
   await zoom('center')
   await swipe(true)
   assert.ok(await p.locator('.mapPanel').evaluate(el=>el.scrollTop>20),'Note irraggiungibili dal centro della mappa')
  }
  await p.locator('.mapPanel [data-do="radar"]').tap()
  await p.locator('#sonar:visible').waitFor()
  assert.deepEqual(await p.locator('#sonar canvas').evaluate(c=>[c.width,c.height]),[236,162])
  if(!square)await tap('power')
  await p.locator('#sonar').tap()
  await chart.waitFor()
  if(!square){
   assert.ok(await orange()>30,'Gli infrarossi non mostrano i pezzi')
   await shot('infrarossi')
  }
  await p.locator('.mapPanel .x').tap()
  await p.locator('.phone').waitFor()
 }catch(e){await shot('errore').catch(()=>{});throw e}
 finally{await p.close()}
}
try{
 await run(false)
 await run(true)
 assert.deepEqual(errors,[])
 console.log('Edge · tre ponti, piazza, rotazione, radar, infrarossi e ritorno al telefono OK')
}finally{await browser.close()}
