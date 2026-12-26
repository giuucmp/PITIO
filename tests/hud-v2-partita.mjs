// Partita effettiva da Continua, in un profilo temporaneo di Edge.
// Tutte le selezioni passano dagli stessi pulsanti del giocatore.
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {episodes,routeFor} from '../src/stories.js'
import {levels} from '../src/world.js'

const url='http://127.0.0.1:5279/',out='output/playwright/hud-v2/partita'
const g=new Game(levels)
g.s.time=LINOSA
g.s.radar=true
g.s.nextScout=LINOSA+240
g.arrive()
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:320,height:568},deviceScaleFactor:2})
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(7500)
 const c=await page.context().newCDPSession(page)
 const touch=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints})
 const tap=id=>page.locator('[data-do="'+id+'"]:visible').first().tap()
 const shot=id=>page.screenshot({path:out+'/'+id+'.png',scale:'css'})
 async function resume(saved){
  await page.evaluate(data=>localStorage.setItem('pitio.checkpoint',JSON.stringify(data)),saved)
  await page.reload()
  await page.locator('#start:enabled').waitFor({timeout:40000})
  await tap('start')
 }
 async function center(selector,id){
  const r=await page.locator(selector).boundingBox()
  return {x:r.x+r.width/2,y:r.y+r.height/2,id}
 }
 await page.routeWebSocket(/^ws:\/\/127\.0\.0\.1:5279\/\?/,()=>{})
 await page.addInitScript(data=>{
  if(!localStorage.getItem('pitio.checkpoint'))localStorage.setItem('pitio.checkpoint',JSON.stringify(data))
  localStorage.setItem('pitio.mute','true')
  localStorage.setItem('pitio.hints','false')
 },g.save)
 await page.goto(url)
 await page.locator('#start:enabled').waitFor({timeout:40000})
 await tap('start')
 const clue=page.locator('#clue')
 await page.locator('#hud:visible').waitFor()
 await clue.waitFor({state:'hidden'})
 await tap('crew');await tap('scout:miky')
 await page.locator('#crewTask:visible').filter({hasText:'Miky cerca'}).waitFor()
 await shot('in-ricerca')
 await tap('crew');await tap('recall:miky')
 await page.locator('#hud:visible').waitFor()
 await page.locator('#crewTask').waitFor({state:'hidden'})
 async function halfTurn(sign){
  const {width:w,height:h}=page.viewportSize(),dx=.6*Math.min(w,h)*sign
  const start={x:w*.5-dx/2,y:h*.49,id:0}
  await touch('touchStart',start)
  for(let i=1;i<=8;i++)await touch('touchMove',{...start,x:start.x+dx*i/8})
  await touch('touchEnd')
 }
 await halfTurn(1)
 await page.locator('#prompt[data-way="back"]').waitFor()
 assert.match(await page.locator('#prompt').textContent(),/Briefing/)
 await shot('fuori-campo')
 await halfTurn(-1)
 await page.locator('#prompt:not([data-way])').waitFor()
 await page.evaluate(()=>{
  window.opened=[]
  new MutationObserver(list=>{
   for(const e of list)for(const child of e.addedNodes)if(child.matches?.('section.panel'))window.opened.push(child.className)
  }).observe(document.querySelector('#overlay'),{childList:true})
 })
 for(const [i,[width,height]] of [[320,568],[568,284],[844,390],[390,844]].entries()){
  await page.setViewportSize({width,height})
  await tap('phone');await tap('stories');await tap('episode:'+i);await tap('followStory:'+i)
  await page.locator('#clue[data-do="storyGuide"]:visible').waitFor()
  assert.equal(await clue.getAttribute('aria-expanded'),'true')
  assert.equal(await page.locator('#clueText b').textContent(),routeFor(i,0)[0].title)
  assert.ok(await page.locator('#clueArrow').isVisible())
  assert.doesNotMatch(await page.locator('#clue small').textContent(),/\d\d:\d\d/)
  await shot('guida-'+width)
  if(i===2){
   await page.locator('#sonar').tap()
   await page.locator('#chart').waitFor()
   assert.match(await page.locator('.chartKey').innerText(),/Storia/i)
   await shot('planimetria')
   await tap('phone');await tap('close')
  }
  await page.evaluate(()=>window.opened.length=0)
  if(i%2===0){
   const thumb=await center('#joy',0),second=await center('#clue',1)
   await touch('touchStart',thumb)
   await page.locator('#joy.engaged').waitFor()
   await touch('touchStart',thumb,second)
   await page.locator('.stOpen').waitFor()
   await touch('touchEnd')
  }else await clue.tap()
  await page.locator('.stOpen').waitFor()
  assert.equal(await page.locator('.stIdentity h2').textContent(),episodes[i].title)
  const opened=await page.evaluate(()=>window.opened)
  assert.equal(opened.length,1,'tocco doppio '+JSON.stringify(opened))
  assert.match(opened[0],/stOpen/)
  await tap('leaveStory')
  await page.locator('#hud:visible').waitFor()
  await clue.waitFor({state:'hidden'})
  assert.equal(await clue.getAttribute('data-do'),null)
  assert.match(await page.locator('#prompt').textContent(),/Briefing/)
  assert.equal(await page.locator('#joy.engaged').count(),0)
 }
 await tap('phone');await tap('quests');await tap('track')
 await page.locator('#clue.pinned:visible').waitFor()
 assert.match(await page.locator('#clue small').textContent(),/\d\d:\d\d$/)
 await clue.tap()
 await page.locator('[data-do=track]:visible').waitFor()
 await tap('track')
 await clue.waitFor({state:'hidden'})
 await tap('phone');await tap('camera')
 await page.locator('#hud.shooting #joy:visible').waitFor()
 assert.equal(await page.locator('#hud button:visible').count(),0)
 await page.locator('[data-fc=album]').tap()
 await page.locator('#hud.browsing #joy').waitFor({state:'hidden'})
 await page.keyboard.press('Escape')
 await page.locator('.fc-live:visible').waitFor()
 await page.locator('[data-fc=exit]').tap()
 await page.locator('#hud .interact:visible').waitFor()
 // Primo episodio dall'indice zero. La prova è vicina, il radar è già
 // potenziato e l'azione deve funzionare sia sul testo sia sulla mano.
 const [first,next]=routeFor(0,0),t=first.target
 g.s.active='barbara'
 // A portata di mano, ma fuori quadro anche col margine dello sprite.
 g.regroup(t.level,t.x,t.z-1.82)
 g.s.stories[1]={step:routeFor(1,0).length,path:0}
 g.arrive()
 await resume(g.save)
 await tap('phone');await tap('stories');await tap('episode:0');await tap('followStory:0')
 await page.locator('#prompt[data-kind="story"]').waitFor()
 assert.equal(await page.locator('#prompt').textContent(),'Storia · '+first.title)
 await page.locator('#prompt[data-kind="story"][data-way="back"]').waitFor()
 await shot('sul-posto')
 await halfTurn(1)
 await page.locator('#prompt[data-kind="story"]:not([data-way])').waitFor()
 await page.locator('#prompt').tap()
 await page.locator('[data-act=quit]').tap()
 await page.locator('#buttons .interact.story').tap()
 await page.locator('.acTag').first().waitFor()
 await shot('prova-coppie')
 await page.locator('[data-act=peek]').tap()
 const cards=page.locator('.acTag')
 const visible=await cards.evaluateAll(els=>els.map(el=>el.getAttribute('aria-label')))
 const order=[...new Set(visible)].flatMap(label=>visible.flatMap((v,i)=>v===label?[i]:[]))
 assert.equal(new Set(visible).size*2,visible.length)
 await page.locator('.acTag.face').first().waitFor({state:'hidden'})
 for(const i of order)await cards.nth(i).tap()
 await page.locator('#clueText b').filter({hasText:next.title}).waitFor()
 assert.match(await page.locator('#clueRoute').textContent(),/garage/i)
 assert.equal(await page.locator('#buttons .interact.story').count(),0)
 await shot('dopo-la-prova')
 await page.locator('#sonar').tap()
 assert.match(await page.locator('.chartKey').innerText(),/Pezzo entro 10 m/i)
 await tap('level:1')
 assert.match(await page.locator('.chartKey').innerText(),/Storia/i)
 assert.doesNotMatch(await page.locator('.chartKey').innerText(),/Pezzo entro 10 m/i)
 // In cabina il tempo del gruppo comprende anche il recupero più lungo.
 g.s.active='giuseppe'
 g.regroup(0,0,0)
 g.player.cd=14.5
 g.s.heroes[1].cd=24.6
 g.arrive()
 await resume(g.save)
 const rest=page.locator('#buttons .power.canRest')
 await rest.waitFor()
 assert.match(await rest.getAttribute('aria-label'),/^Riposa · 2[3-5] s$/)
 await shot('in-cabina')
 await rest.tap()
 await page.locator('[data-do=restPower]').waitFor()
 await tap('close')
 await rest.tap()
 await tap('restPower')
 await page.locator('#buttons .power:not(.canRest):not(.waiting)').waitFor()
 assert.equal(await page.locator('#buttons .power').getAttribute('aria-label'),'Infrarossi')
 await tap('power')
 await page.locator('#buttons .power.powerOn').waitFor()
 assert.match(await page.locator('#buttons .power').getAttribute('aria-label'),/Durata residua/)
 if(process.argv.includes('--bersagli')){
  // Riproduzione di una posa reale. Il primo tocco seleziona il pacco
  // accanto al foglio. Il secondo apre la nota dove comparirà «Conserva».
  const cabin=new Game(levels)
  cabin.s.time=LINOSA
  cabin.regroup(0,-36.5,5.67)
  cabin.s.nextScout=LINOSA+240
  cabin.s.briefed=cabin.s.radar=cabin.s.light=true
  cabin.arrive()
  const width=844,height=390
  await page.setViewportSize({width,height})
  await c.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:47,right:47,top:0,bottom:21}})
  await resume(cabin.save)
  await page.locator('#prompt:visible').filter({hasText:'Manifesto di carico'}).waitFor()
  const start={x:width*.3,y:height*.53,id:0}
  const dx=height*.6*(1+.46/Math.PI),dy=height*(-.36-.175)/1.45
  await touch('touchStart',start)
  for(let i=1;i<=12;i++)await touch('touchMove',{...start,x:start.x+dx*i/12,y:start.y+dy*i/12})
  await touch('touchEnd')
  await page.waitForTimeout(380)
  await shot('bersagli')
  await page.touchscreen.tap(370,286)
  await page.locator('#who .loot b').filter({hasText:'1/15'}).waitFor()
  await page.touchscreen.tap(319,286)
  await page.waitForTimeout(350)
  assert.ok(await page.locator('.panel .paper:visible').count(),'La nota si è richiusa con lo stesso tocco')
  await shot('nota')
  await tap('close')
  console.log('Edge • p2 raccolto e n4 leggibile dopo il tocco sul simbolo')
 }
 assert.deepEqual(errors,[])
 console.log('Edge • storie 0–3, indizi spenti, due dita, staffetta, mirino, azioni fuori campo, prova di Barbara, mappa, antenna e riposo OK')
}finally{await browser.close()}
