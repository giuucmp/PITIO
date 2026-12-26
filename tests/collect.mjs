/**
 * Prove singole su salvataggi di Linosa con l'attrezzo eventualmente richiesto.
 * Da Continua in poi il test usa soltanto gesti touch e legge l'interfaccia.
 * Nessun cambio all'orologio o al generatore casuale dei sigilli.
 *
 * URL=https://… node tests/collect.mjs
 * PIECES=p4,p8,p15 PORTRAIT=1 node tests/collect.mjs
 * CALL=phone node tests/collect.mjs       # chiamata dalla rubrica
 * CALL=direct node tests/collect.mjs      # chiamata dal pulsante contestuale
 */
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {Game, LINOSA} from '../src/game.js'
import {levels, names, objects} from '../src/world.js'

const url=process.env.URL||'http://127.0.0.1:5194'
const out='output/playwright'
const all=Array.from({length:15},(_,i)=>'p'+(i+1))
const ids=process.env.PIECES?.split(',')||all
const call=process.env.CALL||'equipped'
assert(['equipped','phone','direct'].includes(call),'CALL deve essere equipped, phone o direct')
assert(ids.length&&ids.every(id=>all.includes(id)),'PIECES deve indicare uno o più ID da p1 a p15')
const portrait=process.env.PORTRAIT==='1'
const viewport=portrait?{width:390,height:844}:{width:844,height:390}
const name=(id,stage)=>out+'/pickup-'+id+(portrait?'-verticale':'')+(call==='equipped'?'':'-'+call)+'-'+stage+'.png'

function fixture(item){
 const game=new Game(levels)
 const {level,hero,need}=item
 const nav=game.nav[level]
 // Inizia a più di tre metri. Il punto deve permettere un avvicinamento
 // a piedi senza attraversare muri né incrociare il raggio di altri oggetti.
 const angles=[0,Math.PI/2,-Math.PI/2,Math.PI]
 const at=(a,d)=>({x:item.x-Math.sin(a)*d,z:item.z+Math.cos(a)*d})
 const yaw=angles.find(a=>{
  const spawn=at(a,3.35)
  if(!nav.open(spawn.x,spawn.z)||!nav.clear(spawn,item,.29))return false
  return levels[level].items.every(other=>{
   if(other.id===item.id)return true
   for(const d of [1,1.5,2,2.5,3,3.35]){
    const p=at(a,d)
    if(Math.hypot(p.x-other.x,p.z-other.z)<1.98)return false
   }
   return true
  })
 })
 assert(yaw!=null,'Nessun accesso rettilineo libero per '+item.id)
 const spawn=at(yaw,3.35)
 if(hero)game.call(call==='equipped'?hero:hero==='giuseppe'?'barbara':'giuseppe')
 game.regroup(level,spawn.x,spawn.z)
 if(need)game.s.gear=need==='badge'?['chiave','badge']:[need]
 game.s.time=LINOSA
 game.arrive()
 assert.equal(game.s.pieces.length,0)
 assert.equal(game.near(),null)
 return {save:game.save,yaw}
}

async function approach(page,yaw){
 const session=await page.context().newCDPSession(page)
 const send=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 const {width:w,height:h}=page.viewportSize()
 if(yaw){
  const x=yaw>0?w*.21:w*.76, y=h*.49
  const dx=yaw/Math.PI*.6*Math.min(w,h)
  assert.equal(await page.evaluate(([x,y])=>document.elementFromPoint(x,y).id,[x,y]),'screen')
  await send('touchStart',{x,y})
  for(let n=1;n<=6;n++)await send('touchMove',{x:x+dx*n/6,y})
  await send('touchEnd')
 }
 const b=await page.locator('#joy').boundingBox()
 const stick={x:b.x+b.width/2,y:b.y+b.height/2}
 await send('touchStart',stick)
 try{
  await send('touchMove',{...stick,y:stick.y-b.width*.4})
  await page.waitForFunction(()=>document.querySelector('#prompt')?.hidden===false,null,{timeout:3000})
 }finally{await send('touchEnd')}
}

async function sonar(page){
 const signals=await page.locator('.pzl-meter i').count()
 assert(signals>=3)
 await page.locator('.pzl-action').tap()
 const sequence=[]
 for(let n=1;n<=signals;n++){
  const signal=await page.waitForFunction(n=>{
   const pad=document.querySelector('.pzl-pad.pzl-on')
   if(pad&&document.querySelectorAll('.pzl-meter .pzl-lit').length===n)return pad.dataset.pad
  },n,{timeout:3500})
  sequence.push(await signal.jsonValue())
 }
 await page.locator('.pzl-shell[data-phase="active"]').waitFor()
 for(const n of sequence)await page.locator('.pzl-pad[data-pad="'+n+'"]').tap()
}

async function tide(page){
 const required=await page.locator('.pzl-meter i').count()
 assert(required>=3)
 await page.locator('.pzl-action').tap()
 for(let n=0;n<required;n++){
  await page.waitForFunction(()=>{
   const needle=document.querySelector('.pzl-needle')
   const arc=document.querySelector('.pzl-target')
   if(!needle?.getAttribute('transform')||!arc)return false
   const degrees=el=>Number(el.getAttribute('transform').match(/rotate\(([-.\d]+)/)[1])
   const width=parseFloat(arc.getAttribute('stroke-dasharray'))
   // La lancetta parte dal nord, il segmento del cerchio da est.
   const fraction=((degrees(needle)-degrees(arc)-90+720)%360)/width
   return fraction>.20&&fraction<.49
  },null,{timeout:5000})
  await page.locator('.pzl-face').tap()
  assert(!await page.locator('.pzl-shell[data-phase="failed"]').count(),'Lancetta fuori dalla fascia')
 }
}

async function course(page){
 // Segui i collegamenti disegnati dagli SVG a partire dalla nave.
 const cells=await page.locator('.pzl-chart > *').evaluateAll(nodes=>nodes.map(node=>{
  const harbor=node.classList.contains('pzl-harbor')
  const shape=node.querySelector(harbor?'span':'svg')
  const angle=Number(shape.style.transform.match(/rotate\((\d+)deg/)[1])/90
  const bend=!harbor&&shape.querySelector('path').getAttribute('d').includes('Q')
  return {angle,bend}
 }))
 assert.equal(cells.length,9)
 const mod=n=>(n+4)%4
 const next=(k,dir)=>k+[ -3,1,3,-1 ][mod(dir)]
 function walk(k,entry,seen,steps){
  if(k===8)return seen.size===8&&mod(cells[k].angle)===entry?steps:null
  if(k<0||k>8||seen.has(k))return null
  const {angle,bend}=cells[k]
  for(let turns=0;turns<(bend?4:2);turns++){
   const a=mod(angle+turns), b=mod(a+(bend?1:2))
   if(entry!==a&&entry!==b)continue
   const exit=a===entry?b:a
   const neighbor=next(k,exit)
   if(Math.abs(neighbor%3-k%3)>1)continue
   const found=walk(neighbor,mod(exit+2),new Set([...seen,k]),[...steps,...Array(turns).fill(k)])
   if(found)return found
  }
  return null
 }
 const start=cells[0].angle
 const steps=walk(next(0,start),mod(start+2),new Set([0]),[])
 assert(steps?.length,'La rotta mostrata non ha un percorso continuo')
 for(const n of steps)await page.locator('.pzl-tile[data-pad="'+n+'"]').tap()
}

export async function solveSeal(page){
 const title=await page.locator('.pzl-title').textContent()
 const solve={'Eco sonar':sonar,'Alta marea':tide,'Rotta':course}[title]
 assert(solve,'Sigillo sconosciuto '+title)
 await solve(page)
 await page.locator('#puzzle').waitFor({state:'hidden',timeout:3500})
 return title
}

async function play(browser,id){
 const item=objects[id]
 const {save,yaw}=fixture(item)
 const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1})
 page.setDefaultTimeout(5000)
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const shot=stage=>page.screenshot({path:name(id,stage)})
 const tap=selector=>page.locator(selector).tap()
 try{
  if(!process.env.URL)await page.routeWebSocket('ws://127.0.0.1:5194/**',()=>{})
  await page.addInitScript(saved=>{
   localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
   localStorage.setItem('pitio.mute','true')
  },save)
  await page.goto(url)
  await page.locator('#start:enabled').waitFor({timeout:30000})
  assert.equal(await page.locator('#startLabel').textContent(),'Continua')
  await tap('#start')
  await page.locator('#hud').waitFor()
  await page.waitForTimeout(330)
  assert(!(await page.locator('#prompt').isVisible()),'Il personaggio parte già accanto a un oggetto')
  await approach(page,yaw)
  const prompt=page.locator('#prompt')
  if(item.dark){
   if(id==='p2')await prompt.tap()
   else await tap('#quick [data-do="light"]')
   assert.equal(await page.locator('#quick [data-do="light"]').getAttribute('aria-pressed'),'true')
  }
  if(item.hero){
   if(call!=='equipped'){
    // Lascia ai compagni il tempo di assumere la formazione di marcia.
    // È proprio dopo questo intervallo che la rubrica perdeva p4, p8 e p15.
    await page.waitForTimeout(2100)
    await shot('requisito')
    if(call==='phone'){
     await tap('#quick [data-do="phone"]')
     await tap('#overlay [data-do="crew"]')
     await tap('#overlay [data-do="call:'+item.hero+'"]')
    }else await prompt.tap()
    assert((await page.locator('#who').textContent()).includes(names[item.hero]),'Chiamata fallita')
    assert(await prompt.isVisible(),'Il cambio di eroe ha fatto perdere il contatto col pezzo')
   }
   await tap(call==='direct'?'#prompt':'#hud .power')
   await page.locator('#hud .powerOn').waitFor({timeout:1500})
  }
  const label=await prompt.textContent()
  assert(label.toLowerCase().includes(item.label.toLowerCase()),'Atteso '+item.label+', mostrato '+label)
  await shot('prima')
  await tap(Number(id.slice(1))%2?'#prompt':'#hud .interact')
  const number=Number(id.slice(1))
  let trial
  if(number>=4&&number<=12){
   await page.locator('.pzl-shell').waitFor({timeout:2500})
   assert.equal(await page.locator('.pzl-tag strong').textContent(),item.label)
   await shot('sigillo')
   trial=await solveSeal(page)
  }
  await page.locator('#hud').waitFor({timeout:6000})
  await page.waitForFunction(()=>/\b1\s*\/\s*15\b/.test(document.querySelector('#who')?.textContent),null,{timeout:1800})
  assert.match(await page.locator('#status').getAttribute('aria-label'),/Tu · 1 pz/i,'Il pezzo deve risultare al giocatore che lo ha preso')
  assert(!(await prompt.isVisible())||!(await prompt.textContent()).includes(item.label),'Pacco ancora selezionabile dopo la raccolta')
  assert.deepEqual(errors,[])
  await shot('preso')
  return trial
 }catch(err){
  await shot('errore').catch(()=>{})
  const ui=await page.locator('#who,#snack,#prompt,.pzl-state,.panel h2').allTextContents().catch(()=>[])
  throw new Error([id,err.message,...ui,...errors].filter(Boolean).join(' · '))
 }finally{await page.close()}
}

async function main(){
 await fs.mkdir(out,{recursive:true})
 const browser=await chromium.launch({channel:'msedge',headless:true})
 const errors=[]
 let collected=0,seals=0
 try{
  for(const id of ids){
   try{
    const trial=await play(browser,id)
    if(trial)seals++
    collected++
    console.log(id,objects[id].label,'✓',trial||'raccolta diretta')
   }catch(error){errors.push(error);console.error(error.message)}
  }
 }finally{await browser.close()}
 console.log('Edge •',collected+'/'+ids.length,'pezzi,',seals,'sigilli')
 if(errors.length)throw new AggregateError(errors,'Raccolte non riuscite')
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main()
