// Vite su 127.0.0.1:5279. Lo stato è locale alla pagina di prova.
// La misura usa font, stili, comandi, cartografia e voti del gioco.
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const root='http://127.0.0.1:5279/'
const out='output/playwright/hud-v2',report='output/hud-v2'
const extended=process.argv.includes('--esteso'),label=extended?'esteso':'dopo'
const sizes=[[320,480],[320,568],[360,640],[360,780],[375,667],[390,844,47],[412,916],[430,932,59],[768,1024],
 [480,320],[568,284],[568,320],[640,320],[667,375],[705,320],[720,360],[740,360,35],[780,360],
 [812,375,44],[844,390],[844,390,47],[932,430,59],[1024,768],[1440,900]]
if(extended)sizes.push([280,653],[320,640],[340,701],[354,690],[365,732],[388,700],[393,660,47],[420,760,50],
 [512,720],[600,600],[480,300],[520,300],[540,320],[568,268],[653,280],[667,320],[736,320],[752,320,30],
 [768,360,45],[776,330,47],[812,320,44],[844,320,47],[852,393,59],[1000,490],[1180,820,24],[1280,720],
 // Spazio rimasto quando la barra del browser è visibile.
 [568,249],[568,249,21],[600,265],[640,287],[667,276],[690,285],[736,309],[740,289,35],[812,295,44],
 [844,295,47],[853,293,59],[902,305,47],[932,325,59],[320,460],[375,552,20],[390,564,44],[414,610,44],
 [430,600,59],[320,640,24],[360,568,24],[375,580,44],[412,590,48],[706,323],[712,323],[800,270,28])
const cases=['partenza','staffetta','storia','passaggio','valigia','allarme','aiuto','fermo','soccorso','scambio','voto','mercato','ronda','ricerca','soccorritore','turno','fuori',
 'riposo','scoperto','effetto','pronto','scala']
const browser=await chromium.launch({channel:'msedge',headless:true})
const issues=[],checks=[],errors=[]
let stages=0
await Promise.all([mkdir(out+'/'+label,{recursive:true}),mkdir(report,{recursive:true})])
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:2})
 page.on('pageerror',e=>errors.push(e.message))
 const dev=await page.context().newCDPSession(page)
 await page.routeWebSocket(/^ws:\/\/127\.0\.0\.1:5279\/\?/,()=>{})
 await page.route(root,r=>r.fulfill({contentType:'text/html',body:`<!doctype html><html lang="it">
 <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
 <canvas id="screen" style="background:linear-gradient(130deg,#756350,#293448,#c4bdaa)"></canvas>
 <div id="hud"></div><div id="teamVote" hidden></div><div id="snack" hidden></div></html>`}))
 await page.goto(root)
 await page.evaluate(async()=>{
  await import('/src/style.css')
  const {hud,$}=await import('/src/hud.js')
  const {teamBanner}=await import('/src/lobby.js')
  await import('/src/telefono.css')
  const {Game,LINOSA,LAMPEDUSA}=await import('/src/game.js')
  const {levels}=await import('/src/world.js')
  const ui=hud()
  window.show=name=>{
   const g=new Game(levels),s=g.s,isStory=['storia','passaggio','valigia','allarme','aiuto','soccorso','fermo','scambio','voto','fuori'].includes(name)
   const ready=['valigia','fermo','soccorso','scambio','voto','fuori'].includes(name)
   const busy=['allarme','aiuto','scambio','voto','turno','fuori'].includes(name)
   const market=name==='mercato'||name==='ronda'
   const crew={count:4,id:'me',mode:'game',peers:[{id:'other',hero:'barbara'}]}
   if(name!=='partenza'){
    s.time=market?LAMPEDUSA:LINOSA
    s.pieces=Array.from({length:market?15:9},(_,i)=>'p'+(i+1))
    s.notes=['n1','n2']
    g.arrive()
    s.cash=market?1349:0
    if(!market)g.regroup(0,-36.5,5.75)
    g.net=crew
    g.occupied=()=>true
    g.trackedTurn=s.turn
    s.light=s.radar=true
   }
   if(isStory){
    g.hints=false
    const target={level:name==='passaggio'?2:0,x:ready?-36.4:-29,z:4.7}
    const title=name==='fuori'?'Consegna al marinaio':'Apri la valigia'
    Object.defineProperty(g,'storyHint',{value:{title,detail:'Cerca la targhetta di ottone sul sedile di poppa.',icon:'bag',target,ready}})
   }
   if(name==='fermo')g.player.held=12
   if(name==='scala'){
    g.net=null;g.trackedTurn=null
    s.time=2;s.pieces=[];s.gear=['scala']
    g.regroup(1,43,1.6)
   }
   if(['riposo','scoperto','effetto','pronto'].includes(name)){
    g.net=null
    if(name!=='scoperto')g.regroup(0,0,0)
    if(name!=='pronto')g.player.cd=14.5
    if(name==='effetto')g.player.fx=6
    // Il tempo della sosta include il recupero del compagno più lento.
    s.heroes[1].cd=24.6
   }
   if(name==='ricerca'||name==='soccorritore'){
    s.active='miky'
    crew.count=2
    g.occupied=id=>id==='miky'||id==='kate'
    g.regroup(1,52,-5)
    if(name==='ricerca')s.heroes[0].mission={id:'badge'}
    else{
     s.heat=29;s.assist=90
     Object.assign(s.enemies.find(e=>e.level===1),{x:48,z:-1,helper:'giuseppe',aid:2,pursuit:'miky',alert:29})
    }
   }
   if(name==='soccorso'){
    s.heroes[1].held=19
    g.closestHeld=()=>s.heroes[1]
   }
   if(name==='allarme'||name==='voto'||name==='ronda'){
    const threat=s.enemies.find(e=>e.level===g.player.level&&(market||e.kind==='cane')&&e.kind!=='civile')
    threat.x=g.player.x-4;threat.z=g.player.z-6;threat.alert=s.heat=market?99:76
   }
   if(name==='aiuto')g.ping={id:3,hero:'barbara',x:25,z:4,level:2,kind:'help',label:'Aiuto',expires:s.time+15}
   if(name==='scambio')crew.swap={from:'other',to:'me',remaining:19}
   if(name==='voto'||name==='turno')crew.vote={kind:'lampedusa',remaining:24,yes:['other']}
   if(name==='turno'){s.time=7*240;g.changeShift()}
   ui.update(g,{yaw:.2})
   const prompt=$('#prompt')
   if(name==='fuori'){
    prompt.dataset.way='right'
    prompt.style.setProperty('--toward','1.2rad')
   }else prompt.removeAttribute('data-way')
   teamBanner(g.net)
   const note=$('#snack'),voice=$('#voiceText')
   note.hidden=!busy&&name!=='storia'&&name!=='staffetta'
   note.textContent=busy?'Giuseppe · +1 pezzo · Squadra 14/15 · Intesa +10 pt · Ricarica −8 s':'Barbara • Qui vicino! Biglietto di Kate'
   if(name==='turno')note.textContent=g.duty.name+' • '+g.duty.text
   voice.hidden=!busy&&name!=='valigia'
   voice.querySelector('b').textContent='Brigadiere'
   voice.querySelector('span').textContent='Uè, brigadiè! Guardate a Rex, s’è impuntato vicino ’a valigia!'
  }
  const {episodes,routeFor}=await import('/src/stories.js')
  window.testStages=()=>{
   const g=new Game(levels),s=g.s,bad=[],clue=$('#clue'),prompt=$('#prompt')
   g.net={count:4,id:'me',mode:'game',vote:{kind:'lampedusa',remaining:19,yes:['other']}}
   g.occupied=()=>true
   g.hints=false
   s.notes=['n1'];s.radar=s.light=true;s.time=1120;g.changeShift()
   teamBanner(g.net)
   $('#snack').hidden=$('#voiceText').hidden=false
   $('#snack').textContent='Giuseppe · +1 pezzo · Squadra 14/15 · Intesa +10 pt · Ricarica −8 s'
   const obstacles=[...document.querySelectorAll('#joy,#buttons button,#sonar,#voyage,#snack,#teamVote,#voiceText')]
   let count=0
   for(const [id] of episodes.entries())for(const path of [0,1]){
    g.trackedStory=id
    const steps=routeFor(id,path)
    for(const [step,a] of steps.entries()){
     const t=a.target
     s.stories[id]={step,path}
     if(steps[step-1]?.start)s.stories[id].at=s.time+steps[step-1].start
     for(const where of ['qui','vicino','altrove']){
      if(where==='qui')g.regroup(t.level,t.x,t.z)
      else if(where==='vicino')g.regroup(t.level,0,0)
      else g.regroup(t.level===2?1:2,0,0)
      ui.update(g,{yaw:Math.PI})
      if(where==='qui'){
       prompt.dataset.way=['left','right','back'][step%3]
       prompt.style.setProperty('--toward',[-1.45,1.45,3.1][step%3]+'rad')
      }else prompt.removeAttribute('data-way')
      const h=g.storyHint,problems=[]
      if(!clue.offsetWidth||clue.dataset.do!=='storyGuide'||$('#clue small').textContent!==h.detail||
       $('#clueText b').textContent!==h.title||$('#clueText path').getAttribute('d')==='undefined')problems.push('testo o icona')
      if(where==='qui'&&(prompt.hidden||prompt.textContent!=='Storia · '+h.title))problems.push('azione')
      for(const el of [clue,prompt]){
       const r=el.getBoundingClientRect()
       if(!r.width)continue
       for(const obs of obstacles){
        const o=obs.getBoundingClientRect()
        if(Math.min(r.right,o.right)-Math.max(r.left,o.left)>1&&Math.min(r.bottom,o.bottom)-Math.max(r.top,o.top)>1)problems.push(el.id+' / '+(obs.id||obs.dataset.do))
       }
      }
      count++
      if(problems.length)bad.push([id+'-'+path+'-'+step+' '+where,...problems])
     }
    }
   }
   return {count,bad}
  }
  window.show('allarme')
  await document.fonts.ready
 })
 for(const [width,height,notch=0] of sizes){
  const inset=width>height?{left:notch,right:notch,top:0,bottom:notch?21:0}:{top:notch,left:0,right:0,bottom:notch?34:0}
  await page.setViewportSize({width,height})
  await dev.send('Emulation.setSafeAreaInsetsOverride',{insets:inset})
  const size=width+'x'+height+(notch?'-safe':'')
  for(const name of cases){
   const check=await page.evaluate(({name,inset})=>{
    window.show(name)
    const $=q=>document.querySelector(q),visible=el=>el.getBoundingClientRect().width>0&&getComputedStyle(el).visibility!=='hidden'
    const rects={},bad=[],fonts={},hits=[],targets=[]
    for(const el of document.querySelectorAll('#status,#voyage,#quick button,#sonar,#joy,#buttons button,#clue,#prompt,#voiceText,#snack,#teamVote')){
     const id=el.id||el.dataset.do
     if(!visible(el)){
      if(!el.hidden&&(el.id==='clue'||el.id==='snack'||el.id==='prompt'||el.id==='voiceText'))bad.push(id+' invisibile')
      continue
     }
     const box=el.getBoundingClientRect()
     const {x,y,width:w,height:h}=box
     if(x<inset.left-.51||y<inset.top-.51||box.right>innerWidth-inset.right+.51||box.bottom>innerHeight-inset.bottom+.51)bad.push(id+' fuori area')
     for(const [key,[a,b,c,d]] of Object.entries(rects)){
      if(Math.min(a+c,x+w)-Math.max(x,a)>1&&Math.min(b+d,y+h)-Math.max(y,b)>1)bad.push(key+' / '+id)
     }
     rects[id]=[x,y,w,h]
    }
    for(const el of document.querySelectorAll('#hud button,#joy,#teamVote button')){
     if(!visible(el))continue
     const {x,y,width:w,height:h}=el.getBoundingClientRect(),id=el.id||el.dataset.do
     hits.push([id,w,h])
     for(const [dx,dy] of [[0,0],[.31,0],[-.31,0],[0,.31],[0,-.31]]){
      if(!el.contains(document.elementFromPoint(x+w*(.5+dx),y+h*(.5+dy)))){bad.push(id+' coperto');break}
     }
     if((name==='allarme'&&el.matches('#quick button'))||(id==='clue'&&h<44)){
      // L'area touch comprende i margini trasparenti intorno al comando.
      const axis=vertical=>Array.from({length:60},(_,i)=>document.elementFromPoint(
       x+w/2+(vertical?0:i-29.5),y+h/2+(vertical?i-29.5:0))).filter(point=>el.contains(point)).length
      const tw=id==='clue'?w:axis(false),th=axis(true)
      targets.push([id,tw,th])
      if(tw<40||th<44)bad.push(id+' area touch insufficiente')
     }
    }
    const status=$('#status').getBoundingClientRect()
    if(document.elementFromPoint(innerWidth/2,innerHeight/2).id!=='screen')bad.push('centro non libero')
    if(name==='mercato'||name==='ronda'){
     const cash=$('#who .cash')
     if(cash?.textContent!=='1349 G'||cash.getBoundingClientRect().left<$('#deck').getBoundingClientRect().right+2)bad.push('cassa non leggibile')
     if(!$('.heroName').textContent.includes('Scorta 15 pz'))bad.push('scorta assente')
    }
    if(name==='ricerca'||name==='soccorritore'){
     const role=$('#crewTask')
     if(!role||!visible(role)||role.textContent!==(name==='ricerca'?'Giuseppe cerca':'Giuseppe aiuta'))bad.push('ruolo compagno assente')
     else if(role.getBoundingClientRect().left<$('#deck').getBoundingClientRect().right+2)bad.push('ruolo coperto')
    }else if($('#crewTask')&&visible($('#crewTask')))bad.push('ruolo scaduto')
    for(const el of document.querySelectorAll('#who img,#who small,#who .heroName,#who .loot b,#deck')){
     const r=el.getBoundingClientRect()
     if(r.left<status.left+2||r.right>status.right-1||r.top<status.top||r.bottom>status.bottom)bad.push((el.className||el.tagName)+' fuori ritratto')
    }
    for(const q of ['#who','#who small','.heroName','.loot b','#deck','#voyage','#dest','#clueText b','#clue small','#clueRoute','#prompt','.power small','#voiceText','#snack']){
     const el=$(q)
     if(!el||!visible(el))continue
     const size=parseFloat(getComputedStyle(el).fontSize)
     fonts[q]=size
     if(el.clientWidth&&(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1))bad.push(q+' troncato')
     if(size<11||size<12&&q==='#clue small')bad.push(q+' troppo piccolo')
    }
    if(['storia','valigia','passaggio','scambio','fuori'].includes(name)){
     if($('#clue').dataset.do!=='storyGuide'||!visible($('#clueArrow'))||$('#clue').getAttribute('aria-expanded')!=='true')bad.push('guida storia assente')
     if($('#clue small').textContent!=='Cerca la targhetta di ottone sul sedile di poppa.')bad.push('testo storia diverso')
     if(name==='passaggio'&&!$('#clue').innerText.toLowerCase().includes('sali al ponte sole'))bad.push('scala assente')
    }else if($('#clue').hasAttribute('data-do'))bad.push('azione storia non rimossa')
    if(name==='valigia'&&($('#prompt').textContent!=='Storia · Apri la valigia'||$('.interact').getAttribute('aria-label')!==$('#prompt').textContent))bad.push('azione storia assente')
    if(name==='fuori'){
     const triangle=getComputedStyle($('#prompt'),'::before')
     if(triangle.content==='none'||triangle.order!=='1'||triangle.transform==='none')bad.push('triangolo fuori campo assente')
    }
    if(name==='fermo'&&!/Chiedi soccorso/.test($('#prompt').textContent))bad.push('SOS assente')
    if(name==='scala'){
     if($('#prompt').dataset.kind!=='seal'||$('#clue').getAttribute('aria-expanded')!=='true')bad.push('sigillo assente')
     if(innerWidth>innerHeight&&$('#clue').getBoundingClientRect().right>230.1)bad.push('indizio sul simbolo della scala')
    }
    const power=$('#buttons .power'),caption=power.querySelector('small')
    if(power.dataset.do!=='power')bad.push('comando potere cambiato')
    if(name==='riposo'){
     if(caption.textContent!=='Riposa · 25 s'||power.getAttribute('aria-label')!==caption.textContent)bad.push('durata sosta errata')
     const r=power.getBoundingClientRect(),t=caption.getBoundingClientRect()
     if(t.left<r.left+3||t.right>r.right-3||t.bottom>r.bottom-4)bad.push('sosta fuori tasto')
    }else if(/Riposa/.test(power.textContent+power.getAttribute('aria-label')))bad.push('sosta non disponibile')
    const expected={scoperto:'00:15',effetto:'6 s',pronto:'Infrarossi'}[name]
    if(expected&&caption.textContent!==expected)bad.push('stato potere errato')
    if(name==='soccorso'&&!/Libera Barbara/.test($('#prompt').textContent))bad.push('liberazione assente')
    if(name==='aiuto'&&!/Conferma/.test($('#clue').getAttribute('aria-label')))bad.push('risposta assente')
    if(name==='staffetta'&&(!$('#clue').classList.contains('pinned')||!/[0-9]{2}:[0-9]{2}$/.test($('#clue small').textContent)))bad.push('staffetta assente')
    if(['allarme','voto','ronda'].includes(name)){
     if(!visible($('#warningArc'))||!$('#clue').classList.contains('urgent'))bad.push('allarme assente')
     const needle=getComputedStyle($('#deck'),'::after')
     if(needle.content==='none'||needle.transform==='none')bad.push('direzione minaccia assente')
    }
    return {name,bad,fonts,hits,targets,rects}
   },{name,inset})
   checks.push({size,...check})
   if(check.bad.length)issues.push([size,name,...check.bad])
   if(!extended&&[320,568,844,390].includes(width)&&[568,284,390,844].includes(height)&&['storia','allarme','voto','valigia','riposo'].includes(name)){
    await page.screenshot({path:out+'/'+label+'/'+size+'-'+name+'.png',scale:'css'})
   }
  }
  if(extended){
   const result=await page.evaluate(()=>window.testStages())
   stages+=result.count
   for(const issue of result.bad)issues.push([size,...issue])
  }
 }
 const summary={}
 for(const [,,...bad] of issues)for(const issue of bad)summary[issue]=(summary[issue]||0)+1
 // Minimi in pixel CSS. I margini interattivi verificati sostituiscono
 // il rettangolo grafico solo per il suggerimento e i comandi superiori.
 const hitboxes={},fonts={}
 for(const check of checks){
  const boxes=check.hits.filter(([id,,h])=>!['ping','phone','pause','light'].includes(id)&&!(id==='clue'&&h<44))
  for(const [id,w,h] of [...boxes,...check.targets]){
   const [x,y]=hitboxes[id]||[w,h]
   hitboxes[id]=[Math.min(x,w),Math.min(y,h)]
  }
  for(const [key,f] of Object.entries(check.fonts))fonts[key]=Math.min(fonts[key]??f,f)
 }
 const metrics={version:browser.version(),formats:sizes.length,checks:checks.length,stages,issues:issues.length,errors,summary,hitboxes,fonts}
 console.log(metrics)
 await writeFile(report+'/'+label+'.json',JSON.stringify({metrics,issues,checks},null,1))
 assert.deepEqual(errors,[])
 assert.equal(issues.length,0,JSON.stringify(issues.slice(0,8)))
}finally{await browser.close()}
