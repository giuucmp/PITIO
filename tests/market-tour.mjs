// Vite locale. Parte da uno scalo di prova, poi pilota solo il joystick
// e i pulsanti del gioco. FULLTIME=1 aspetta la scadenza dei 12 giri.
// BOTTINO=1 sbarca con 8 pezzi e tenta i quattro traguardi tenendone 3.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {Game,LAMPEDUSA,END} from '../src/game.js'
import {levels,objects} from '../src/world.js'

const early=process.env.BOTTINO==='1',size=early?8:15
const natural=!early&&process.env.FULLTIME==='1'
const root='http://127.0.0.1:5277/'
const out='output/playwright/fumio-v2/'+(early?'otto':natural?'naturale':'giri')
await mkdir(out,{recursive:true})
const g=new Game(levels),nav=g.nav[3]
g.s.pieces=Array.from({length:size},(_,i)=>'p'+(i+1))
if(early)g.s.pieces.forEach((id,i)=>{g.s.foundBy[id]=g.s.heroes[i%4].id})
g.s.time=LAMPEDUSA
g.arrive()
const browser=await chromium.launch({channel:'msedge',headless:true})
const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1})
const errors=[]
p.on('pageerror',err=>errors.push(err.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
p.setDefaultTimeout(7500)
const input=await p.context().newCDPSession(p)
const touch=(type,...touchPoints)=>input.send('Input.dispatchTouchEvent',{type,touchPoints})
const tap=id=>p.locator('[data-do="'+id+'"]:visible').first().tap()
const hud=()=>p.locator('#hud:visible').waitFor()
const watch=()=>p.evaluate(()=>readMarket())
const board=async()=>{await tap('phone');await tap('market');await p.locator('[data-board]').waitFor()}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
async function shot(name){
 await p.waitForTimeout(250)
 await p.screenshot({path:out+'/'+name+'.png'})
}
let peak=0,counters=0
async function walk(id){
 const target=objects[id],box=await p.locator('#joy').boundingBox()
 const stick={id:0,x:box.x+box.width/2,y:box.y+box.height/2}
 let a=await watch()
 const start=a.time
 if(a.at===id)return
 if(a.hero!=='giuseppe'&&!a.cd)await tap('power')
 await touch('touchStart',stick)
 try{
  while(a.at!==id){
   assert.ok(a.phase==='market'&&!a.panel&&a.time-start<25,'Percorso interrotto per '+id+' '+JSON.stringify(a))
   const to=nav.clear(a,target,.30)?target:nav.path(a,target).find(pt=>nav.clear(a,pt,.29))
   assert.ok(to,'Passaggio mancante per '+id)
   // Il 15% centrale del joystick è neutro. Anche davanti all’aiuola,
   // l’ultimo passo verso il vertice deve andare oltre la zona neutra.
   const d=distance(a,to)||1,k=box.width*(.055+.285*Math.min(1,d/.41))/d
   const dx=to.x-a.x,dz=to.z-a.z,c=Math.cos(a.yaw),s=Math.sin(a.yaw)
   await touch('touchMove',{id:0,x:stick.x+(dx*c+dz*s)*k,y:stick.y+(dz*c-dx*s)*k})
   await p.waitForTimeout(41)
   a=await watch()
   peak=Math.max(peak,a.heat)
  }
 }finally{await touch('touchEnd')}
 await p.waitForTimeout(90)
 assert.equal((await watch()).at,id)
}
async function serve(slot,pass=false){
 const before=await watch(),id=pass?before.order.pass?.id:before.order.id
 assert.ok(id,'Cliente assente al giro '+(slot+1))
 await board()
 const hero=await p.locator('.fumSummary [data-hero]').getAttribute('data-hero')
 if(before.hero===hero){await tap('phone');await tap('close')}
 else await tap('call:'+hero)
 await hud()
 assert.equal((await watch()).hero,hero)
 await walk(id)
 await tap('interact')
 await p.locator('[data-buyer="'+id+'"]').waitFor()
 for(let n=0;await p.locator('[data-push]').count();n++){
  assert.ok(n<2)
  await p.tap('[data-push]')
  await tap('trade')
  assert.equal((await watch()).stock,before.stock)
  counters++
 }
 const value=Number(await p.inputValue('#price'))
 // Il cliente può cambiare idea al ritorno. Il primo prezzo che soddisfa
 // la richiesta si riconosce dal segno di spunta sul telefono.
 let steps=0
 while(!await p.locator('.fumAdvice.matched').count()){
  assert.ok(++steps<=4,'Nessuna proposta utile per '+id)
  await p.tap('[data-delta="1"]')
 }
 await p.locator('.fumAdvice.matched').waitFor()
 if(!pass&&[0,3,5,6,11].includes(slot))await shot('richiesta-'+(slot+1))
 await tap('trade')
 const after=await watch()
 assert.equal(after.stock,before.stock-1)
 assert.equal(after.contracts,slot+1)
 assert.equal(after.last.hero,hero)
 assert.equal(after.last.buyer,id)
 assert.equal(!!after.last.from,pass)
 assert.ok(after.last.extra>0)
 assert.equal(after.last.price,value+steps)
 assert.equal(after.cash,before.cash+after.last.price+after.last.bonus+after.last.extra)
 assert.equal(after.score-before.score,after.cash-before.cash-30)
 console.log(slot+1,pass?'Passaparola':'Contratto',hero,objects[id].label,after.cash+' G',after.stock+' pz',Math.round(after.time-LAMPEDUSA)+' s')
}
async function shelter(id,until){
 await walk(id)
 await tap('interact')
 assert.equal((await watch()).hidden,true)
 await p.waitForFunction(until=>readMarket().time>=until||readMarket().phase!=='market',until,{timeout:85000})
}
async function keepThree(){
 // Alla quinta offerta Pepè non raggiunge i 70 G. Ci teniamo il pezzo
 // per la visita successiva a Sergio, anche senza un contratto con lui.
 const now=await watch()
 assert.equal(now.stock,4)
 assert.equal(now.contracts,4)
 await board()
 assert.match(await p.locator('.fumLine').filter({hasText:'Sergio'}).textContent(),/63 G/)
 await shot('previsione')
 await tap('phone');await tap('close');await hud()
 await shelter('h12',now.order.until)
 await tap('phone');await tap('crew');await tap('call:giuseppe');await hud()
 await walk('b1')
 await tap('interact')
 assert.equal(await p.inputValue('#price'),'63')
 for(let i=0;i<7;i++)await p.tap('[data-delta="1"]')
 await shot('mano-oro')
 await tap('trade')
 const won=await watch()
 assert.equal(won.cash,now.cash+70)
 assert.equal(won.stock,3)
 assert.equal(won.last.extra,undefined)
 await board();await tap('call:barbara');await hud()
 await walk('b2')
 await tap('interact')
 assert.match(await p.locator('.fumAsk').textContent(),/Doppio bottino a rischio/)
 await shot('ultimo-avviso')
 await tap('close');await hud()
 await board();await tap('confirmFinish');await tap('finish')
}
try{
 await p.addInitScript(saved=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
  localStorage.setItem('pitio.mute','true')
 },g.save)
 await p.route(root+'src/main.js*',async route=>{
  const response=await route.fetch()
  const body=await response.text()
  await route.fulfill({response,body:body+'\n'+
   'globalThis.readMarket=()=>{const {game:g,view,panel}=state,s=g.s,p=g.player;return {x:p.x,z:p.z,hero:p.id,cd:p.cd,'+
   'yaw:view.yaw,at:g.near()?.id,time:s.time,phase:s.phase,heat:s.heat,hidden:s.hidden,order:s.order,contracts:s.contracts,'+
   'panel,stock:g.stock,score:g.score,cash:s.cash,last:s.deals?.at(-1)}}'})
 })
 await p.goto(root)
 await p.locator('#start:enabled').waitFor({timeout:30000})
 await tap('start');await hud()
 for(let slot=0;slot<(early?4:12);slot++){
  await serve(slot)
  if(!natural&&!early&&[0,4,8].includes(slot))await serve(slot,true)
  const now=await watch()
  if(natural){
   await shelter(['b1','b2','b3'].includes(now.order.id)?'h13':'h12',now.order.until)
  }else if(slot<11){
   await board()
   await tap('waitUntil:'+now.order.until);await tap('advance:'+now.order.until)
   await hud()
   assert.equal((await watch()).stock,now.stock)
  }
  if(slot===5){await p.setViewportSize({width:390,height:844});await p.waitForTimeout(350)}
 }
 if(early){
  await p.setViewportSize({width:390,height:844});await p.waitForTimeout(350)
  await keepThree()
 }
 const done=await watch()
 assert.equal(done.phase,'end')
 assert.equal(done.stock,natural||early?3:0)
 if(natural)assert.equal(done.time,END)
 await p.locator('.results').waitFor()
 await p.tap('.fumMedals summary')
 assert.equal(await p.locator('.fumReceipts tbody tr').count(),size-done.stock)
 if(early)assert.equal(await p.locator('.fumMedals .won span b').count(),4)
 assert.equal(await p.locator('.fumReceipts h3 span').innerText(),done.cash+' G')
 const receipts=await p.locator('.fumReceipts li b').allTextContents()
 assert.equal(receipts.reduce((total,x)=>total+parseInt(x),0),done.cash)
 assert.equal(done.score,done.cash+size*20+done.stock*30)
 await p.locator('.fumReceipts').scrollIntoViewIfNeeded()
 await shot('scontrini')
 if(early){
  await p.locator('.fumMedals .won').last().scrollIntoViewIfNeeded()
  await shot('traguardi')
 }
 assert.deepEqual(errors,[])
 console.log('Edge • '+done.contracts+' contratti, '+counters+' controfferte, '+done.cash+' G, '+done.stock+' pz, '+done.score+' pt, allerta massima '+Math.ceil(peak)+'%')
}catch(e){
 await shot('interruzione')
 console.error(await watch().catch(()=>null))
 throw e
}finally{await browser.close()}
