// Vite su 127.0.0.1:5278. Il mirino, i testi e le aree di tocco sono
// misurati sopra una scena reale. L'allerta è tenuta all'87% nel test.
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out='output/playwright/fotocamera/formati',host='http://127.0.0.1:5278/'
const errors=[],checks=[],sizes=[[280,653],[320,480],[320,568],[360,740],[375,667],[390,844],[430,932],[480,320],
 [568,284],[568,320],[640,360],[667,375],[844,390],[932,430],[768,1024],[1024,768],[1180,820],[412,412],
 [393,852,[10,59,34]],[852,393,[59,7,21]],[740,360,[35,8,17]],[1366,768]]
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 p.setDefaultTimeout(7500)
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})
 await p.route(host,route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="it">
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="/src/style.css"><link rel="stylesheet" href="/src/telefono.css">
  <canvas id="screen"></canvas><div id="hud" class="shooting"></div><div id="cameraApp"></div>
  <div id="snack" hidden>Giuseppe • Lo distraggo io, muoviti!</div>`}))
 await p.goto(host)
 await p.evaluate(async()=>{
  const {T,loadModels,levels,Game,playfield,video}=await import('/tests/view.js')
  const {createCameraApp}=await import('/src/fotocamera.js')
  const {subjects}=await import('/src/fotocamera-obiettivi.js')
  const {hud}=await import('/src/hud.js')
  hud()
  await Promise.all([loadModels(),document.fonts.ready])
  const renderer=new T.WebGLRenderer({canvas:document.querySelector('#screen'),preserveDrawingBuffer:true})
  const field=playfield(),draw=video(renderer),game=new Game(levels),view={yaw:0,pitch:0},sounds=[]
  const root=document.querySelector('#cameraApp'),hudRoot=document.querySelector('#hud')
  game.s.phase='market';game.s.time=2860
  for(const h of game.s.heroes)h.hidden=h!==game.player
  game.s.enemies=[]
  const app=createCameraApp({root,game:()=>game,view,play:name=>sounds.push(name),exit:()=>app.close()})
  window.sounds=sounds
  window.app=app
  window.showScene=(id='autobus',x=.8,z=-19.45)=>{
   const s=subjects.find(s=>s.id===id),[px,y,pz]=s.spots[0]
   game.regroup(s.level,x,z)
   game.s.heat=87
   view.yaw=Math.atan2(px-x,z-pz);view.pitch=Math.atan2(1.6-y,Math.hypot(px-x,z-pz))
   renderer.setSize(innerWidth,innerHeight,false)
   const shot=field(innerWidth/innerHeight,game.s.time,game,false,0,view,false,app.zoom)
   app.frame(shot)
   draw(shot,game.s.time,.76)
   app.capture(renderer.domElement)
   hudRoot.classList.toggle('browsing',app.browsing)
  }
  window.fresh=()=>{
   app.frame({})
   hudRoot.classList.toggle('browsing',app.browsing)
  }
  app.open();showScene()
 })
 const tap=id=>p.locator('[data-fc="'+id+'"]:visible').first().tap()
 await p.locator('.fc-mark.is-ready').waitFor()
 await p.waitForFunction(()=>document.querySelector('.fc-status')?.textContent?.length>0)
 await tap('shutter')
 await p.evaluate(()=>showScene())
 await p.waitForFunction(()=>document.querySelector('.fc-gallery b')?.textContent==='1')
 assert.deepEqual(await p.evaluate(()=>sounds),['focus','shutter'])
 for(const [id,x,z,zoom,count] of [['rosa',.52,10.65,2,2],['fontana',-3.73,-5.18,2,3],['ceramiche',5.15,-22.15,3,4]]){
  await tap('zoom:'+zoom)
  await tap('shutter')
  await p.evaluate(args=>showScene(...args),[id,x,z])
  await p.waitForFunction(n=>document.querySelector('.fc-album small')?.textContent===n+'/18',count)
 }
 for(const [width,height,safe] of sizes){
  await p.setViewportSize({width,height})
  await p.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height])
  await p.evaluate(inset=>{
   const root=document.querySelector('#cameraApp'),hud=document.querySelector('#hud')
   for(const e of [root,hud])for(const [i,name] of ['left','right','top','bottom'].entries()){
    const key=e===root?'--f'+name[0]:'--'+name
    if(inset)e.style.setProperty(key,inset[[0,0,1,2][i]]+'px')
    else e.style.removeProperty(key)
   }
  },safe)
  const check=async name=>{
   const result=await p.evaluate(async mode=>{
    const root=document.querySelector('#cameraApp'),issues=[]
    const snack=document.querySelector('#snack'),notice=root.querySelector('.fc-status')
    snack.hidden=mode!=='avvisi'
    if(mode==='avvisi'){
     notice.hidden=false
     notice.textContent='Nuovo soggetto · 12/18'
    }else if(mode==='guida')notice.hidden=true
    await Promise.all([...root.querySelectorAll('img[src]')].map(e=>e.decode().catch(()=>{})))
    const scroller=root.querySelector('.fc-scroll')
    if(scroller&&scroller.scrollWidth>scroller.clientWidth+1)issues.push('larghezza del rullino')
    const within=(a,b)=>a.left>=b.left-.7&&a.right<=b.right+.7&&a.top>=b.top-.7&&a.bottom<=b.bottom+.7
    const intersect=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>.7&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.7
    const bounds=root.getBoundingClientRect()
    const rect=el=>el.getBoundingClientRect()
    // Il pulsante Componi sta sotto il rullino. Le righe oltre il
    // bordo di scorrimento non lo coprono e restano accessibili più
    // avanti. Il centro di ogni riga viene provato anche dopo lo scroll.
    const clipped=el=>{
     const r=rect(el)
     if(!scroller?.contains(el))return r
     const v=rect(scroller)
     return {left:r.left,right:r.right,top:Math.max(v.top,r.top),bottom:Math.min(v.bottom,r.bottom)}
    }
    let tested=0
    const shown=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
    const nodes=[...root.querySelectorAll('button,a,figure[tabindex]')].filter(shown)
    if(['mirino','guida','avvisi'].includes(mode))nodes.push(document.querySelector('#joy'))
    for(const node of nodes){
     const title=node.dataset.fc||node.id||'scarica'
     if(scroller?.contains(node))node.scrollIntoView({block:'center'})
     const r=rect(node)
     if(!within(r,bounds))issues.push(title+' esce dallo schermo')
     if(r.width<43.95||r.height<43.95)issues.push(title+' area ridotta')
     if(!node.disabled&&!node.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2)))issues.push(title+' coperto')
     if(node.scrollWidth>node.clientWidth+1)issues.push(title+' testo fuori')
     tested++
    }
    if(scroller)scroller.scrollTop=0
    const extra=[...root.querySelectorAll('.fc-time,.fc-caption,.fc-mark span,.fc-where small,.fc-status')].filter(shown)
    if(!snack.hidden)extra.push(snack)
    for(const el of extra){
     const e=rect(el)
     if(!within(e,bounds))issues.push((el.className||el.textContent)+' testo oltre schermo')
     for(const button of nodes){
      if(intersect(e,clipped(button)))issues.push((el.className||el.textContent)+' sopra '+(button.dataset.fc||button.id))
     }
    }
    for(let i=0;i<extra.length;i++)for(let j=i+1;j<extra.length;j++){
     if(intersect(rect(extra[i]),rect(extra[j])))issues.push((extra[i].className||extra[i].textContent)+' copre '+(extra[j].className||extra[j].textContent))
    }
    for(const b of nodes)for(const other of nodes){
     if(b!==other&&intersect(clipped(b),clipped(other)))issues.push((b.dataset.fc||b.id)+' sopra '+(other.dataset.fc||other.id))
    }
    return {tested,issues:[...new Set(issues)]}
   },name)
   checks.push({width,height,name,...result})
   if(result.issues.length||[280,320,390,480,568,844,852].includes(width))await p.screenshot({path:out+'/'+width+'x'+height+'-'+name+'.png'})
  }
  await tap('zoom:1')
  await p.evaluate(()=>showScene())
  await check('mirino')
  await check('avvisi')
  await tap('album');await p.evaluate(()=>fresh())
  await check('indizi')
  await tap('reward');await p.evaluate(()=>fresh())
  await p.locator('.fc-save:visible').waitFor()
  await check('ricordo')
  await tap('choose');await p.evaluate(()=>fresh())
  await tap('pick:1')
  await check('scelta')
  await tap('back');await tap('back')
  await tap('clue:fermata')
  await p.evaluate(()=>showScene())
  await check('guida')
  await tap('untrack')
  await tap('album');await p.evaluate(()=>fresh())
  await tap('gallery');await p.evaluate(()=>fresh())
  await check('rullino')
  await tap('view:0');await p.evaluate(()=>fresh())
  await check('foto')
  await tap('back');await tap('back')
 }
 await writeFile(out+'/controlli.json',JSON.stringify(checks,null,2))
 const bad=checks.filter(c=>c.issues.length)
 if(bad.length)console.log(bad)
 assert.deepEqual(errors,[])
 assert.equal(bad.length,0)
 console.log('Edge • '+sizes.length+' finestre, '+checks.length+' schermate e '+checks.reduce((n,c)=>n+c.tested,0)+' controlli accessibili')
}finally{await browser.close()}
