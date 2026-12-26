// Vite locale, oppure la build servita da createGameServer sulla stessa porta.
// Un vecchio scalo con due personaggi già in piazza. Dopo "Continua"
// usiamo solo i comandi touch. Nessun accesso allo stato dentro al browser.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {Game,LAMPEDUSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'

const g=new Game(levels)
g.s.time=LAMPEDUSA
g.s.pieces=Array.from({length:15},(_,i)=>'p'+(i+1))
g.s.gear=['chiave','badge','scala']
g.arrive()
for(const [i,id] of ['b1','b3'].entries()){
 const {x,z}=objects[id]
 Object.assign(g.s.heroes[i],{x:x-.91,z:z+1.50,level:3})
}
g.s.grace=60
// Durante il diversivo Barbara rimane dove l'abbiamo lasciata.
g.s.heroes[1].fx=16
g.s.heroes[1].cd=46
const out='output/playwright/fumio-v2'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2})
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(saved=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
  localStorage.setItem('pitio.mute','true')
 },g.s)
 await page.goto('http://127.0.0.1:5277')
 const el=s=>page.locator(s+':visible').first()
 const tap=id=>el('[data-do="'+id+'"]').tap()
 const see=(s,re)=>el(s).filter({hasText:re}).waitFor()
 const enter=async name=>{await see('#prompt',name);await tap('interact');await see('.fumName',name)}
 const board=async()=>{await page.tap('#quick [data-do=phone]');await tap('market');await el('[data-board]').waitFor()}
 const shot=async label=>{
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForTimeout(330)
  await page.screenshot({path:out+'/'+label+'.png'})
 }
 const turn=async(width,height)=>{await page.setViewportSize({width,height});await page.waitForTimeout(350)}
 const price=el('#price')
 const add=()=>el('[data-delta="1"]').tap()
 await el('#start:enabled').waitFor({timeout:30000})
 page.setDefaultTimeout(7500)
 await tap('start')
 await see('#prompt','Sergio')
 await page.locator('#snack').waitFor({state:'hidden'})
 await shot('piazza-sergio-verticale')
 await board()
 assert.match(await el('.fumSummary').textContent(),/Giuseppe/)
 await shot('contratto-verticale')
 await tap('phone');await tap('close')
 await enter('Sergio')
 assert.match(await el('.fumRequest').textContent(),/Giuseppe/)
 assert.match(await el('.fumRequest').textContent(),/\+11 G/)
 await shot('richiesta-verticale')
 await page.tap('[data-push]')
 assert.equal(await price.inputValue(),'67')
 await tap('trade')
 await see('.fumDeal','Controfferta')
 assert.equal(await page.locator('#snack:visible').count(),0,'Una seconda notifica copre la trattativa già aggiornata')
 assert.equal(await price.inputValue(),'54')
 assert.match(await el('.fumRequest').textContent(),/pari/)
 await add()
 assert.match(await el('.fumOutcome').textContent(),/75 G/)
 await add()
 assert.equal(await price.inputValue(),'56')
 assert.match(await el('.fumOutcome').textContent(),/87 G.*\+57 pt/i)
 await turn(844,390)
 await shot('sergio-pari-orizzontale')
 await tap('trade')
 await see('#who','87 G')
 await see('#snack','Pepè')
 await shot('piazza-risposta-orizzontale')
 await board()
 await see('.fumSummary',/Passaparola/i)
 await see('.fumSummary','Pepè')
 await see('.fumSummary','Barbara')
 await see('.fumSummary','+26 G')
 assert.equal(await el('[data-wait=b1]').isVisible(),true)
 assert.equal(await el('.fumNext').isVisible(),true)
 await shot('passaparola-orizzontale')
 await turn(390,844)
 await shot('passaparola-verticale')
 await tap('call:barbara')
 await see('#who','Barbara')
 await see('#prompt','Pepè')
 await page.locator('#snack').waitFor({state:'hidden'})
 await shot('piazza-pepe-verticale')
 await enter('Pepè')
 assert.equal(await price.inputValue(),'35')
 await add();await add()
 assert.match(await el('.fumOutcome').textContent(),/63 G.*\+33 pt/i)
 await shot('pepe-verticale')
 await tap('trade')
 await see('#who','150 G')
 await board()
 await el('.fumMedals summary').tap()
 const receipt=async()=>{
  await see('.fumReceipts h3','150 G')
  const rows=page.locator('.fumReceipts tbody tr')
  assert.equal(await rows.count(),2)
  assert.deepEqual(await rows.nth(1).locator('td').allTextContents(),['01','Giuseppe','Sergio','56 G','+20','+11'])
  assert.deepEqual(await rows.nth(0).locator('td').allTextContents(),['01','Barbara','Pepè','37 G','—','+26'])
  assert.deepEqual(await page.locator('.fumReceipts li b').allTextContents(),['87 G','63 G','0 G','0 G'])
 }
 await receipt()
 await shot('registro-verticale')
 await tap('confirmFinish')
 await tap('finish')
 await see('.results .total','840')
 await el('.fumMedals summary').tap()
 await receipt()
 await el('.fumReceipts').scrollIntoViewIfNeeded()
 await shot('risultati-verticale')
 assert.deepEqual(errors,[])
 console.log('Edge • Sergio e Pepè, ruoli, controfferta, Passaparola e registro • 150 G, 13 pezzi, 840 punti')
}finally{await browser.close()}
