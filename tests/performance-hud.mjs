// Run with the Vite server. Render the real HUD, including its loaded fonts,
// without a WebGL scene so screen rotations cannot affect the world state.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const root=process.env.VITE_URL||'http://127.0.0.1:5194/'
const sizes=[[320,568],[360,640],[360,780],[375,667],[390,844],[412,916],[480,320],[568,320],
 [667,375],[780,360],[844,390],[932,430],[1024,768],[768,1024],[1440,900],[844,390,true],[390,844,true]]
const browser=await chromium.launch({channel:'msedge',headless:true})
const problems=[]
let trials=0
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:2})
 const devtools=await page.context().newCDPSession(page)
 await page.route(root,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><div id="hud"></div><div id="teamVote" hidden></div><div id="snack" hidden></div>'}))
 await page.goto(root)
 await page.evaluate(async()=>{
  await import('/src/style.css')
  const {hud}=await import('/src/hud.js')
  const {teamBanner}=await import('/src/lobby.js')
  const {Game,LINOSA,LAMPEDUSA}=await import('/src/game.js')
  const {levels}=await import('/src/world.js')
  const ui=hud()
  const $=s=>document.querySelector(s)
  window.showLayout=name=>{
   const g=new Game(levels),s=g.s
   s.time=name==='market'?LAMPEDUSA:LINOSA
   s.pieces=['p1','p2','p3','p4','p5','p6','p8','p9','p10','p11']
   g.arrive()
   if(name==='market')s.cash=1349
   const dark=['dark','expanded','vote','swap'].includes(name)
   if(name!=='market')g.regroup(dark?1:0,dark?52:-36.5,dark?-5:3.27)
   if(name!=='solo')g.net={count:4,id:'me',mode:'game'}
   if(name==='vote')g.net.vote={kind:'lampedusa',remaining:12,yes:['other']}
   if(name==='swap'){
    g.net.swap={from:'other',to:'me',remaining:12}
    g.net.peers=[{id:'other',hero:'giuseppe'}]
   }
   if(name==='pinned')g.trackedTurn=s.turn
   s.radar=name!=='solo'
   s.light=dark
   ui.update(g,{yaw:0})
   teamBanner(g.net)
   const note=$('#snack')
   note.hidden=!['notice','vote'].includes(name)
   note.textContent=name==='vote'?'Giuseppe · +1 pezzo · Squadra 14/15 · Intesa +10 pt · Ricarica −8 s':
    'Barbara • Qui vicino! Biglietto di Kate'
   if(name==='expanded')$('#clue').setAttribute('aria-expanded','true')
  }
  window.showLayout('dark')
  await document.fonts.ready
 })
 for(const [width,height,notch] of sizes){
  await page.setViewportSize({width,height})
  const insets=!notch?{left:0,right:0,top:0,bottom:0}:width>height?
    {left:47,right:47,top:0,bottom:21}:{top:47,right:0,bottom:34,left:0}
  await devtools.send('Emulation.setSafeAreaInsetsOverride',{insets})
  for(const name of ['solo','notice','dark','expanded','market','pinned','vote','swap']){
   const issues=await page.evaluate(({name,insets})=>{
    window.showLayout(name)
    const boxes=[...document.querySelectorAll('#status,#voyage,#quick,#sonar,#joy,#buttons button,#clue,#prompt,#snack,#teamVote')]
     .map(o=>({id:o.id||o.className,r:o.getBoundingClientRect()})).filter(o=>o.r.width)
    const errors=[]
    for(const [j,{r,id}] of boxes.entries()){
     if(r.left<insets.left-.5||r.top<insets.top-.5||r.right>innerWidth-insets.right+.5||
      r.bottom>innerHeight-insets.bottom+.5)errors.push(id+' fuori area utile')
     for(const other of boxes.slice(j+1)){
      const b=other.r
      if(Math.min(r.right,b.right)-Math.max(r.left,b.left)>1&&Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>1)errors.push(id+' copre '+other.id)
     }
    }
    for(const button of document.querySelectorAll('#hud button,#joy,#teamVote button')){
     const r=button.getBoundingClientRect()
     if(r.width&&!button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))){
      errors.push((button.id||button.dataset.do)+' non raggiungibile')
     }
    }
    const rect=id=>document.querySelector(id).getBoundingClientRect()
    if(name==='solo'){
     if(innerWidth>innerHeight&&rect('#voyage').left<innerWidth*.58)errors.push('orologio al centro dei cartelli')
     if(innerWidth<innerHeight&&innerHeight<700&&rect('#clue').bottom>innerHeight*.181)errors.push('indizio sul nome della cabina')
    }
    for(const el of document.querySelectorAll('#prompt,#voyage,#dest,#clue b,#clue small')){
     if(el.clientWidth&&(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1))errors.push((el.id||el.tagName)+' troncato')
    }
    return errors
   },{name,insets})
   trials++
   if(issues.length)problems.push([width,height,name,...issues])
  }
 }
 console.log('Edge • '+trials+' prove HUD, '+problems.length+' anomalie',JSON.stringify(problems))
 assert.deepEqual(problems,[])
}finally{await browser.close()}
