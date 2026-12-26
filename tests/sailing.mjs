// Edge mobile, checkpoint reale di Linosa, pulsanti e filmato senza saltare il tempo.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {Game,LINOSA,LAMPEDUSA,END} from '../src/game.js'
import {levels,objects} from '../src/world.js'

const url=process.env.URL||'http://127.0.0.1:5194'
const out='output/playwright'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})

function fixture(count,entry){
 const g=new Game(levels)
 for(let i=1;i<=count;i++)g.collectPiece(objects['p'+i])
 g.s.gear=['chiave','scala']
 g.s.time=LINOSA
 g.arrive()
 if(entry==='phone')g.regroup(2)
 else {
  g.regroup(0,0,-1.45)
  assert.equal(g.near().id,'hub')
 }
 return g.s
}

async function play(viewport,entry,count=8){
 const initial=fixture(count,entry)
 const name='sailing-'+entry+'-'+viewport.width+'-'+count, errors=[]
 const p=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1})
 p.setDefaultTimeout(7500)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 if(!process.env.URL)await p.routeWebSocket('ws://127.0.0.1:5194/**',()=>{})
 const button=id=>p.locator('[data-do="'+id+'"]:visible').first()
 const tap=id=>button(id).tap()
 const shot=step=>p.screenshot({path:out+'/'+name+'-'+step+'.png'})
 const checkpoint=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('pitio.checkpoint')))
 const phone=()=>p.locator('#quick [data-do="phone"]').tap()
 const start=async()=>{
  await p.locator('#start:enabled').waitFor({timeout:30000})
  assert.equal(await p.locator('#startLabel').textContent(),'Continua')
  await tap('start')
  await p.locator('#hud').waitFor()
 }
 const openEntry=async()=>{
  if(entry==='phone'){
   await phone()
   await p.locator('.panel.phone').waitFor()
  }else{
   await tap('interact')
   assert.match(await p.locator('.panel').innerText(),/Briefing/i)
  }
 }
 const assertOnScreen=async id=>{
  const b=await button(id).boundingBox()
  assert(b&&b.x>=0&&b.y>=0&&b.x+b.width<=viewport.width+.5&&b.y+b.height<=viewport.height+.5,
   name+' • '+id+' non disponibile sullo schermo '+JSON.stringify(b))
 }
 try{
  await p.addInitScript(saved=>{
   // Alla seconda navigazione deve essere il gioco ad avere salvato la piazza.
   if(sessionStorage.getItem('sailing.fixture'))return
   localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
   localStorage.setItem('pitio.mute','true')
   sessionStorage.setItem('sailing.fixture','1')
  },initial)
  await p.goto(url)
  await start()
  assert.match(await p.locator('#who').textContent(),new RegExp(count+'/15'))
  await openEntry()
  if(count<8){
   assert.equal(await p.locator('[data-do="depart"]').count(),0)
   assert.equal(await p.locator('[data-do="sail:lampedusa"]').count(),0)
   assert.equal((await checkpoint()).time,LINOSA)
   assert.deepEqual(errors,[])
   console.log(name+' • sbarco bloccato sotto soglia')
   return
  }
  await shot('accesso')
  await assertOnScreen('depart')
  await tap('depart')
  assert.match(await p.locator('.panel').innerText(),/8\s*\/\s*15/)
  assert.equal(await p.locator('[data-do="sail:linosa"]').count(),0)
  await assertOnScreen('sail:lampedusa')
  await shot('scelta')
  await p.locator('[data-do="close"]').filter({hasText:/continua a cercare/i}).tap()
  await p.locator('#hud').waitFor()
  assert.match(await p.locator('#who').textContent(),/8\/15/)
  assert.match(await p.locator('#dest').textContent(),/Lampedusa/i)
  assert.equal((await checkpoint()).time,LINOSA)
  assert.equal(await p.locator('#film').isVisible(),false)
  await openEntry()
  await tap('depart')

  const film=p.locator('#film')
  await film.evaluate(el=>{
   const times=[]
   const observer=new MutationObserver(()=>{
    times.push({hidden:el.hidden,at:performance.now()})
    if(times.length===2)observer.disconnect()
   })
   observer.observe(el,{attributes:true,attributeFilter:['hidden']})
   window.sailingTimes=times
  })
  await tap('sail:lampedusa')
  await film.waitFor()
  assert.match(await p.locator('#where').textContent(),/Lampedusa/i)
  assert.match(await p.locator('#lines').textContent(),/Checkpoint 02/i)
  assert.equal(await p.locator('#hud').isVisible(),false)
  const save=await checkpoint()
  assert.equal(save.phase,'market')
  assert.equal(save.time,LAMPEDUSA)
  assert.equal(END-save.time,720)
  assert.deepEqual(save.pieces,initial.pieces)
  assert.deepEqual(save.foundBy,initial.foundBy)
  assert.deepEqual(save.gear,initial.gear)
  assert.equal(save.active,initial.active)
  assert(save.heroes.every(h=>h.level===3))
  assert.equal(save.sold,0)
  assert.equal(save.cash,0)
  assert.equal(save.order.until-save.time,60)
  assert.equal(save.order.done,false)
  await p.waitForTimeout(1250)
  await shot('attracco')
  await p.touchscreen.tap(viewport.width/2,viewport.height/2)
  await p.keyboard.press('Escape')
  assert(await film.isVisible())
  await film.waitFor({state:'hidden',timeout:20000})
  const [begin,end]=await p.evaluate(()=>window.sailingTimes)
  assert.equal(begin.hidden,false)
  assert.equal(end.hidden,true)
  const elapsed=Math.round(end.at-begin.at)
  assert(elapsed>=5500,'Filmato interrotto dopo '+elapsed+' ms')
  await p.locator('#hud').waitFor()
  assert.match(await p.locator('#deck').textContent(),/Piazza Brignone/i)
  await phone()
  assert.equal(await p.locator('[data-do="depart"]').count(),0)
  await tap('market')
  const contract=await p.locator('.fumDeal').textContent()
  assert(contract.includes(save.order.label)&&contract.includes(save.order.min+' G')&&contract.includes('+'+save.order.bonus+' G'))
  assert.match(await p.locator('.fumBalances').textContent(),/Pezzi\s*8/i)
  assert.equal(await p.locator('.fumLine.target').count(),1)
  await shot('contratto')

  await p.reload()
  await start()
  assert.equal((await checkpoint()).time,LAMPEDUSA)
  assert.equal(await film.isVisible(),false)
  assert.match(await p.locator('#deck').textContent(),/Piazza Brignone/i)
  await phone()
  await tap('market')
  assert.equal(await p.locator('.fumDeal').textContent(),contract)
  assert.deepEqual(errors,[])
  console.log(name+' • annulla, attracco '+elapsed+' ms, 8 pezzi, contratto '+save.order.label+', salvataggio e ripresa OK')
 }catch(error){
  await shot('errore').catch(()=>{})
  throw new Error(name+' · '+error.message+' '+errors.join(' '),{cause:error})
 }finally{await p.close()}
}

try{
 const portrait={width:390,height:844},landscape={width:844,height:390}
 for(const [viewport,entry] of [[portrait,'phone'],[landscape,'cabin']])await play(viewport,entry,7)
 for(const entry of ['phone','cabin']){
  const checks=await Promise.allSettled([portrait,landscape].map(viewport=>play(viewport,entry)))
  for(const result of checks)if(result.status==='rejected')throw result.reason
 }
}finally{await browser.close()}
