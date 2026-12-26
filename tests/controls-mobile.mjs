import {chromium} from 'playwright-core'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels} from '../src/world.js'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir='output/playwright/controlli'
await mkdir(dir,{recursive:true})
const url=process.env.URL||'http://127.0.0.1:5244'
const browser=await chromium.launch({channel:'msedge',headless:true})
const err=[]
const viewports=[[320,568],[360,780],[390,844],[412,916],[568,320],[667,375],[780,360],[844,390],[932,430],[1024,768],[768,1024],[1440,900]]
const g=new Game(levels)
g.s.time=LINOSA;g.s.pieces=Array.from({length:8},(_,i)=>'p'+(i+1));g.s.radar=true;g.s.light=true
g.regroup(0,-36.5,5.75)
g.arrive()
const checks=[]
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true})
 page.setDefaultTimeout(10000)
 page.on('pageerror',e=>err.push(e.message))
 if(url.includes('5244'))await page.routeWebSocket(/^ws:\/\/127\.0\.0\.1:5244\/(?!coop)/,()=>{})
 await page.addInitScript(saved=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
  localStorage.setItem('pitio.mute','true')
 },g.save)
 await page.goto(url)
 const tap=act=>page.locator('[data-do="'+act+'"]:visible').first().tap()
 async function capture(name,selector,inside=false){
  for(const [width,height] of viewports){
   await page.setViewportSize({width,height})
   await page.waitForTimeout(85)
   const result=await page.evaluate(({selector,inside})=>{
    const nodes=[...document.querySelectorAll(selector)].map(el=>{
     const r=el.getBoundingClientRect()
     return {el,r,id:el.id||el.dataset.do||el.className}
    }).filter(o=>o.r.width&&o.r.height)
    const problems=[]
    for(const [i,{el,r,id}] of nodes.entries()){
     if(r.x<-.75||r.right>innerWidth+.75||r.y<-.75||r.bottom>innerHeight+.75&&!inside)problems.push('fuori '+id)
     if(!inside&&el.matches('button,#joy')&&!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))problems.push('coperto '+id)
     for(const other of nodes.slice(i+1)){
      const s=other.r
      if(Math.min(r.right,s.right)-Math.max(r.left,s.left)>2&&Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)>2)problems.push(id+' x '+other.id)
     }
    }
    const panel=document.querySelector('#overlay:not([hidden]) .panel')
    if(panel&&panel.scrollWidth>panel.clientWidth+1)problems.push('scorrimento orizzontale')
    if(panel&&!inside&&panel.scrollHeight>panel.clientHeight+3)problems.push('pannello troppo alto '+(panel.scrollHeight-panel.clientHeight))
    return problems
   },{selector,inside})
   if(result.length)err.push([name,width+'x'+height,...result])
   if(result.length||[320,390,568,844,1440].includes(width))await page.screenshot({path:dir+'/'+name+'-'+width+'.png'})
   checks.push(width)
  }
 }
 await page.locator('#start:enabled').waitFor({timeout:40000})
 await capture('titolo','#brand,#menu button,#menu footer,#tools')
 await tap('online')
 await capture('multi','.bookingPanel .playbill,.bookingPanel form,.bookingPanel .strong',true)
 await tap('host')
 await page.locator('.seat.me').waitFor()
 await capture('imbarco','.seat,.ticketCode,.awaiting,[data-do=departGroup],.lobbyHint')
 await tap('home');await tap('start')
 await page.waitForTimeout(3600)
 await capture('in-gioco','#status,#voyage,#clue,#sonar,#joy,#quick button,#buttons button,#prompt')
 await tap('phone')
 await capture('smartphone','.panel.phone .app,.panel.phone [data-do=depart],.phoneclock')
 await tap('depart');await tap('sail:lampedusa')
 await page.locator('#hud:visible').waitFor({timeout:13000})
 await page.waitForTimeout(3700)
 await capture('in-piazza','#status,#voyage,#clue,#sonar,#joy,#quick button,#buttons button,#prompt')
 console.log('Edge • '+checks.length+' controlli, '+err.length+' problemi',JSON.stringify(err))
 assert.deepEqual(err,[])
} finally{await browser.close()}
