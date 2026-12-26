// Percorso utente completo dal checkpoint di Lampedusa al riepilogo, in Edge.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {Game,LAMPEDUSA} from '../src/game.js'
import {levels} from '../src/world.js'

const browser=await chromium.launch({channel:'msedge',headless:true})
const url=process.env.URL||'http://127.0.0.1:5194'
const errors=[]
const out='output/playwright'
await mkdir(out,{recursive:true})
try{
 const g=new Game(levels)
 g.s.pieces=Array.from({length:15},(_,i)=>'p'+(i+1))
 g.s.time=LAMPEDUSA
 g.arrive()
 g.regroup(3,g.clients[1].x,g.clients[1].z)
 const id=g.contract.id, original=g.offer(id), before=g.score
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 if(!process.env.URL)await p.routeWebSocket('ws://127.0.0.1:5194/**',()=>{})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.addInitScript(saved=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
  localStorage.setItem('pitio.mute','true')
 },g.s)
 await p.goto(url)
 p.setDefaultTimeout(10000)
 const tap=act=>p.locator('[data-do="'+act+'"]:visible').first().tap()
 const shot=async label=>{
  await p.evaluate(()=>document.fonts.ready)
  // Quando il pannello è aperto il mondo alle spalle gira a 6 Hz.
  await p.waitForTimeout(320)
  await p.screenshot({path:out+'/market-'+label+'.png'})
 }
 await p.locator('#start:enabled').waitFor({timeout:30000})
 assert.equal(await p.locator('#startLabel').textContent(),'Continua')
 await tap('start')
 await tap('interact')
 const price=p.locator('#price')
 assert.equal(await price.inputValue(),String(original.floor))
 assert.equal(await price.getAttribute('data-quote'),original.quote)
 await shot('cliente')
 await p.locator('[data-delta="1"]').tap()
 assert.equal(await price.inputValue(),String(original.floor+1))
 await p.locator('[data-delta="-1"]').tap()
 assert.equal(await price.inputValue(),String(original.floor))
 const bar=await price.boundingBox()
 await p.touchscreen.tap(bar.x+bar.width*.75,bar.y+bar.height/2)
 assert(Number(await price.inputValue())>original.floor,'Il cursore non risponde al tocco')
 await price.fill('90')
 assert.match(await p.locator('.fumOutcome').innerText(),/Rifiuto certo/i)
 await price.fill('10')
 assert.match(await p.locator('.fumOutcome').innerText(),/-20 pt/i)
 await p.locator('[data-bid]').first().tap()
 const initialClock=await p.locator('.fumTime').innerText()
 await p.waitForTimeout(1100)
 assert.equal(await p.locator('.fumTime').innerText(),initialClock,'In singolo l’orologio deve fermarsi')
 for(let i=1;i<=original.rounds;i++){
  await p.locator('[data-bid]').last().tap()
  const ask=Number(await price.inputValue())
  assert.equal(g.trade(ask,g.offer(id).quote).kind,'counter')
  await tap('trade')
  const o=g.offer(id)
  await p.locator('#price[data-quote="'+o.quote+'"]').waitFor()
  assert.equal(await price.inputValue(),String(o.floor))
  assert.match(await p.locator('.fumDeal').innerText(),/Controfferta/i)
  if(i===1){
   await tap('close')
   await tap('interact')
   assert.equal(await price.inputValue(),String(o.floor))
  }
 }
 await p.setViewportSize({width:844,height:390})
 await shot('controfferta')
 const offer=g.offer(id)
 assert.equal(g.trade(offer.floor,offer.quote).kind,'sold')
 await tap('trade')
 await p.locator('#who').filter({hasText:g.s.cash+' G'}).waitFor()
 await p.locator('#quick [data-do="phone"]').tap()
 await tap('market')
 await p.locator('.fumLine.target').waitFor({state:'detached'})
 assert.match(await p.locator('.fumDeal').innerText(),/Contratto chiuso/i)
 assert.equal(await p.locator('[data-wait="'+id+'"]').isVisible(),true)
 assert.match(await p.locator('.fumBalances').innerText(),/14/)
 assert.match(await p.locator('.fumMedals summary').innerText(),new RegExp((g.score-before)+' PT','i'))
 await shot('piazza')
 await tap('map')
 await p.locator('#chart').waitFor()
 await p.locator('.panel .x').tap()
 await tap('market')
 await p.setViewportSize({width:390,height:844})
 await shot('offerte')
 await p.locator('.fumMedals summary').tap()
 assert.equal(await p.locator('.fumMedals[open]').count(),1)
 await tap('confirmFinish')
 await tap('finish')
 await p.locator('.results').waitFor()
 assert.match(await p.locator('.results .total').textContent(),new RegExp('^'+g.score+'\\b'))
 assert.match(await p.locator('.fumResult').innerText(),new RegExp((g.score-before)+' PT','i'))
 await shot('risultati')
 await p.close()
 assert.deepEqual(errors,[])
 console.log('Edge • prezzo, 2 rilanci, trattativa ripresa, vendita, contratto, mappa e conto finale OK')
}finally{await browser.close()}
