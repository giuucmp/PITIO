// Con Vite attivo sulla porta 5194. Nessuna modifica al gioco sul server.
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=process.argv[2]||'output/playwright/briefing'
await mkdir(out,{recursive:true})
const url='http://127.0.0.1:5194/'
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:320,height:568}})
 page.on('pageerror',e=>errors.push(e.message))
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><meta charset="utf-8"><link rel="stylesheet" href="/src/style.css"><div id="overlay"></div>'}))
 await page.goto(url)
 await page.evaluate(async()=>{
  const {Game,levels}=await import('/tests/view.js')
  const {panel}=await import('/src/panels.js')
  const {LINOSA}=await import('/src/game.js')
  window.visit=(count,key,late)=>{
   const game=new Game(levels)
   game.s.pieces=Array.from({length:count},(_,i)=>'p'+(i+1))
   game.s.gear=key?['chiave']:[]
   game.s.notes=key?['n1','n2']:[]
   if(late){game.s.time=LINOSA;game.arrive()}
   game.interact()
   panel('hub',{game,mode:'game'})
  }
  window.visit(0,false,false)
  await document.fonts.ready
 })
 const sizes=[[320,568],[360,740],[390,844],[412,720],[568,320],[667,375],[844,390],[932,430],[768,1024],[1024,768]]
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height})
  for(const [count,key,late] of [[0,false,false],[4,true,false],[8,true,false],[12,true,true],[15,true,true]]){
   await page.evaluate(a=>window.visit(...a),[count,key,late])
   const status=await page.locator('#overlay .panel').evaluate((p,{count,key})=>{
    const issues=[]
    const explore=p.querySelector('[data-do="close"].yes')
    const go=p.querySelector('[data-do="depart"]')
    if(!explore||!!go!==(count>=8))issues.push('comandi')
    if(p.scrollWidth>p.clientWidth+1)issues.push('larghezza')
    if(!p.textContent.includes(count+' / 15'))issues.push('totale')
    if(!count&&!/facoltativa/i.test(p.textContent))issues.push('priorità')
    if(key&&/perso la chiave|cerca la chiave/i.test(p.textContent))issues.push('chiave già trovata')
    if(!count&&explore.compareDocumentPosition(p.querySelector('[data-do="track"]'))&Node.DOCUMENT_POSITION_PRECEDING)issues.push('ordine pulsanti')
    for(const node of [explore,go].filter(Boolean)){
     const a=node.getBoundingClientRect(),b=p.getBoundingClientRect()
     if(a.height<44||a.top<b.top||a.bottom>b.bottom+.5||!node.contains(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2)))issues.push(node.textContent+' y='+Math.round(a.bottom))
    }
    return issues
   },{count,key})
   if(status.length)errors.push(width+'×'+height+' '+count+' pezzi · '+status.join(' · '))
   if([0,8].includes(count))await page.screenshot({path:out+'/'+width+'-'+count+'.png'})
  }
 }
 if(errors.length)console.log(errors.slice(0,7))
 assert.equal(errors.length,0)
 console.log('Edge • 10 schermi, 50 stati della cabina, azioni visibili e indicazioni aggiornate')
}finally{
 await browser.close()
}
