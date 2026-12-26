// Prove di lettura su scene 3D del gioco a posizioni ripetibili.
// Avvia prima Vite su 127.0.0.1:5279. Nessun dato sul server o nei salvataggi.
// Con --proiezioni verifica anche ogni angolazione della cabina col doppio bersaglio.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
const url='http://127.0.0.1:5279/',out='output/playwright/hud-v2/scena'
const projections=process.argv.includes('--proiezioni')
const browser=await chromium.launch({channel:'msedge',headless:true})
const issues=[],checks=[]
await mkdir(out,{recursive:true})
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:2})
 page.on('pageerror',e=>issues.push(e.stack))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 const cdp=await page.context().newCDPSession(page)
 const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 await page.routeWebSocket(/^ws:\/\/127\.0\.0\.1:5279\/\?/,()=>{})
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:`<!doctype html><html lang="it">
 <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
 <canvas id="screen"></canvas><div id="hud"></div><div id="teamVote" hidden></div><div id="snack" hidden></div></html>`}))
 await page.goto(url)
 await page.evaluate(async()=>{
  await import('/src/style.css')
  const {T,loadModels,Game,levels,playfield,video}=await import('/tests/view.js')
  const {hud,$}=await import('/src/hud.js')
  const {teamBanner}=await import('/src/lobby.js')
  await import('/src/telefono.css')
  const {offscreenHeading}=await import('/src/touch-pick.js')
  const {LAMPEDUSA}=await import('/src/game.js')
  const {routeFor}=await import('/src/stories.js')
  const ui=hud()
  const canvas=$('#screen'),renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true,powerPreference:'high-performance'})
  await Promise.all([loadModels(),document.fonts.ready])
  const gl=renderer.getContext(),draw=video(renderer),field=playfield()
  renderer.setPixelRatio(1.7)
  const desk=routeFor(0,0)[0].target,radio=routeFor(1,0)[0].target
  const shots={
   partenza:[0,0,0,0,-12,.175,2],
   radio:[0,17.4,-3.1,radio.x,radio.z,.105,495],
   scala:[0,6.7,6.6,7.5,6.6,.105,718],
   azione:[0,desk.x,desk.z-1.6,desk.x,desk.z,.145,1275],
   riposo:[0,0,0,0,-12,.175,1220],
   ruolo:[0,-48.9,-4.95,-50.5,-5,.09,1240],
   pericolo:[0,31,5.9,39,5.7,.13,960],
   voto:[0,-36.5,5.75,-36,9,.163,1940],
   fuori:[0,-36.5,6.15,-36.5+3*Math.sin(.15),6.15+3*Math.cos(.15),-.2,1940],
   piazza:[3,0,0,0,-7,.14,LAMPEDUSA]
  }
  window.scene=async (name,pose)=>{
   const g=new Game(levels),s=g.s
   const [level,x,z,tx,tz,pitch,t]=pose?[0,-36.5,pose.z,-36.5,9,pose.pitch,1940]:shots[name]
   const view={yaw:Math.atan2(tx-x,z-tz)+(pose?.yaw||0),pitch}
   const team=['pericolo','voto'].includes(name)
   const start=name==='partenza'
   s.time=t
   if(!start){
    s.notes=['n1','n2','n6'];s.briefed=true
    const skip=name==='ruolo'?'p4':'p2'
    s.pieces=Array.from({length:10},(_,i)=>'p'+(i+1)).filter(id=>id!==skip)
    s.foundBy=Object.fromEntries(s.pieces.map((id,i)=>[id,s.heroes[i%4].id]))
    s.radar=true;g.changeShift()
    if(name==='piazza'){
     s.pieces=Array.from({length:15},(_,i)=>'p'+(i+1))
     g.arrive();s.cash=1349;s.sold=2
    }else{
     if(name==='azione')s.active='barbara'
     g.regroup(level,x,z)
    }
    for(const h of s.heroes)if(h!==g.player)h.level=1
   }
   if(name==='radio'||name==='scala'||name==='azione'){
    g.hints=false
    g.trackedStory=name==='azione'?0:1
    if(name==='scala')s.stories[1].step=1
    if(g.storyHint.ready!==(name==='azione'))throw Error('Posizione non valida per '+name)
   }
   if(team){
    g.net={count:4,id:'me',mode:'game'}
    g.occupied=()=>true
    const e=s.enemies.find(a=>a.level===0&&a.kind==='cane')
    Object.assign(e,{x:name==='pericolo'?35:-35.5,z:name==='pericolo'?6:2,yaw:-Math.PI/2,alert:68,pursuit:g.player.id})
    Object.assign(s.heroes[2],{level:0,x:name==='pericolo'?38:-32,z:name==='pericolo'?7:9})
    s.heat=68;s.light=true
    if(name==='voto')g.net.vote={kind:'lampedusa',remaining:19,yes:['other']}
   }
   if(name==='fuori')s.light=true
   if(name==='riposo'){
    g.player.cd=14.5
    s.heroes[1].cd=24.6
    if(g.recharge?.seconds!==25||!g.recharge.ready)throw Error('Sosta non disponibile')
   }
   ui.update(g,view)
   teamBanner(g.net)
   $('#snack').hidden=!team
   $('#snack').textContent='Barbara · +1 pezzo · Squadra 9/15 · Intesa +10 pt · Ricarica −8 s'
   $('#voiceText').hidden=!team
   $('#voiceText b').textContent='Brigadiere'
   $('#voiceText span').textContent='Brigadiè! Rex ha fiutato quacche cosa!'
   renderer.setSize(innerWidth,innerHeight,false)
   let frame,loaded
   T.DefaultLoadingManager.onStart=()=>{loaded=new Promise(done=>{T.DefaultLoadingManager.onLoad=done})}
   for(let i=pose?2:5;i>=0;i--)frame=field(innerWidth/innerHeight,t-i*.14,g,false,0,view)
   if(loaded)await loaded
   draw(frame,t,.76)
   const marks=field.tappable.targets(innerWidth,innerHeight)
   const angle=offscreenHeading(g,view,marks),label=$('#prompt')
   if(angle===null)label.removeAttribute('data-way')
   else{
    label.dataset.way=Math.abs(angle)>2.58?'back':angle>0?'right':'left'
    label.style.setProperty('--toward',angle+'rad')
   }
   await Promise.all([document.fonts.ready,...Array.from(document.images,img=>img.decode())])
   if(gl.getError()!==gl.NO_ERROR)throw new Error('Errore WebGL')
   const overlap=[]
   const boxes=[...document.querySelectorAll('#status,#clue,#voyage,#quick button,#joy,#buttons button,#sonar,#prompt,#voiceText,#teamVote,#snack')].map(e=>[e.id||e.dataset.do,e.getBoundingClientRect()]).filter(([,r])=>r.width)
   for(const [j,[id,a]] of boxes.entries())for(const [other,b] of boxes.slice(j+1)){
    if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)overlap.push(id+' / '+other)
   }
   const targets=marks.map(({id,x,y,r})=>{
    const hit=document.elementFromPoint(x,y)
    if(hit!==canvas)overlap.push(id+' / '+(hit?.closest('button,#joy')?.id||hit?.closest('button')?.dataset.do||hit?.tagName))
    return {id,x,y,r}
   })
   return {title:$('#clueText b').textContent,prompt:label.textContent,way:label.dataset.way,loot:$('#who .loot b').textContent.trim(),targets,overlap}
  }
 })
 const sizes=projections?[[568,249,0],[568,320,0],[667,375,0],[812,375,44],[844,390,47],[932,430,59],
  [320,568,0],[320,480,0],[375,667,0],[390,844,47],[412,590,48],[430,932,59]]:
  [[320,568,0],[568,284,0],[390,844,47],[844,390,47]]
 for(const [width,height,notch] of sizes){
  await page.setViewportSize({width,height})
  const insets=width>height?{left:notch,right:notch,top:0,bottom:notch?21:0}:{top:notch,left:0,right:0,bottom:notch?34:0}
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets})
  if(projections){
   let double=false
   for(const z of [5.67,6.15,6.35,6.52])for(const pitch of [-.36,-.2,-.12,-.05,.08,.17,.42])for(const yaw of [-.15,0,.22,.46]){
    const pose={z,pitch,yaw}
    const check=await page.evaluate(p=>window.scene('fuori',p),pose)
    if(check.targets.some(t=>t.id==='p2')&&check.targets.some(t=>t.id==='n4'))double=true
    checks.push({width,height,...pose,...check})
    if(check.overlap.length)issues.push([width,height,pose,...check.overlap])
    if(z===5.67&&pitch===-.36&&yaw===.46)await page.screenshot({path:out+'/'+width+'x'+height+'-bersagli.png',scale:'css'})
   }
   if(!double)issues.push([width,height,'bersagli mancanti'])
   continue
  }
  for(const name of ['partenza','radio','scala','azione','riposo','ruolo','pericolo','voto','fuori','piazza']){
   const check=await page.evaluate(n=>window.scene(n),name)
   checks.push({width,height,name,...check})
   if(check.overlap.length)issues.push([width,height,name,...check.overlap])
   if(name==='radio'){
    const pad=await page.locator('#joy').boundingBox()
    const finger={id:0,x:pad.x+pad.width*.5,y:pad.y+pad.height*.5}
    await touch('touchStart',finger)
    await touch('touchMove',{...finger,x:finger.x+pad.width*.12,y:finger.y-pad.height*.24})
    await page.locator('#joy.engaged').waitFor()
   }
   await page.screenshot({path:out+'/'+width+'x'+height+'-'+name+'.png'})
   if(name==='radio')await touch('touchEnd')
  }
 }
 await writeFile('output/hud-v2/'+(projections?'proiezioni':'scene')+'.json',JSON.stringify({issues,checks},null,2))
 assert.deepEqual(issues,[])
 console.log('Edge • '+checks.length+' scene 3D con HUD, nessuna sovrapposizione')
}finally{await browser.close()}
