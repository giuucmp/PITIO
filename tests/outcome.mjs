// Esito sul server Vite locale. OUT conserva le immagini di Edge.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'

const url=process.env.URL||'http://127.0.0.1:5194'
const out=process.env.OUT&&resolve(process.env.OUT)
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('pageerror',e=>errors.push(e.message))
 const route=new URL('/tests/pitio-risultati.html',url).href
 await page.routeWebSocket(u=>u.pathname==='/'&&u.searchParams.has('token'),()=>{})
 await page.route(route,r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
  <html lang="it"><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <link rel="stylesheet" href="/src/style.css"></head>
  <body><canvas id="screen"></canvas><div id="overlay"></div></body></html>`}))
 await page.goto(route)
 await page.evaluate(async capture=>{
  const {stats}=await import('/src/outcome.js')
  const {Game,T,levels,loadModels,playfield,video}=await import('/tests/view.js')
  const {marketStats}=await import('/src/market.js')
  const {LAMPEDUSA}=await import('/src/game.js')
  const {HEROES}=await import('/src/packets.js')
  const overlay=document.querySelector('#overlay')
  let gl,view,paint
  if(capture){
   await loadModels()
   gl=new T.WebGLRenderer({canvas:document.querySelector('#screen'),preserveDrawingBuffer:true})
   view=playfield()
   paint=video(gl)
  }
  window.renderResult=async variant=>{
   const g=new Game(levels),s=g.s
   const leader=variant==='leader'||variant==='max'
   const legacy=variant==='legacy'
   const sold=variant==='max'?15:variant==='crew'?0:legacy?1:7
   const count=variant==='crew'?8:15
   const assignment=variant==='solo'?Array(15).fill('barbara'):['giuseppe','miky','barbara','kate','barbara','miky','giuseppe','barbara','kate','giuseppe','barbara','giuseppe','kate','miky','giuseppe']
   s.pieces=Array.from({length:count},(_,i)=>'p'+(i+1))
   s.foundBy=legacy?{}:Object.fromEntries(s.pieces.map((id,i)=>[id,assignment[i]]))
   if(variant==='partial')delete s.foundBy.p1
   s.time=LAMPEDUSA
   g.arrive()
   g.regroup(3,3,-5)
   s.sold=sold
   s.deals=Array.from({length:sold},(_,i)=>({buyer:'b'+(i%6),slot:Math.floor(i*12/sold),round:i%2,hero:assignment[i],
    price:variant==='max'?82:legacy?10:48+3*i,bonus:!legacy&&i<3?20:0,piece:s.pieces[i]}))
   s.contracts=s.deals.filter(d=>d.bonus).length
   s.cash=s.deals.reduce((n,d)=>n+d.price+d.bonus,0)
   s.arts=legacy?[]:['a1','a2','a3','a4']
   s.jobs=legacy?0:variant==='max'?12:6
   s.links=legacy?undefined:variant==='crew'?2:variant==='solo'?0:variant==='max'?14:8
   s.bonus=s.jobs*25+10*(s.links??0)+(s.arts.length===4?50:0)
   s.phase='end'
   const record=variant==='crew'?1730:variant==='max'?2998:60
   const before=JSON.stringify(s)
   if(capture){
    gl.setSize(innerWidth,innerHeight,false)
    paint(view(innerWidth/innerHeight,s.time,g,false,0,{yaw:Math.PI-.088,pitch:.16}),s.time,.76)
   }
   if(leader||variant==='crew')g.net={leader}
   overlay.innerHTML='<section role="dialog" aria-modal="true" class="panel results">'+stats(g,record)+'</section>'
   await Promise.all([...overlay.querySelectorAll('img')].map(img=>img.decode()))
   await document.fonts.ready
   const motions=document.getAnimations()
   if(variant!=='leader'||innerWidth>420)for(const motion of motions)motion.finish()
   await Promise.all(motions.map(anim=>anim.finished))
   const root=overlay.firstElementChild
   const box=e=>e.getBoundingClientRect()
   const elements=sel=>[...root.querySelectorAll(sel)]
   const buttons=elements('button')
   const overlap=elements('.ocCargo div,.ocDetails div,.ocBounty dd,.ocBounty dt,.ocLinks,.ocPlace,button')
     .filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>[e.innerText,e.clientWidth,e.scrollWidth])
   for(const cap of elements('.ocMember figcaption')){
    const r=document.createRange()
    r.selectNodeContents(cap.firstChild)
    if(r.getBoundingClientRect().width>cap.clientWidth-4)overlap.push([cap.firstChild.textContent,cap.clientWidth,r.getBoundingClientRect().width])
   }
   const details=elements('details')
   const check=(c,t)=>{if(!c)throw Error(t)}
   check(before===JSON.stringify(s),'Risultato alterato')
   check(root.querySelector('.total').textContent.startsWith(g.score+' '),'Punteggio')
   check(root.innerText.includes('CONTI'),'Titolo')
   check(root.querySelector('.ocRecord').innerText.includes(String(Math.max(g.score,record))),'Record')
   check(root.querySelector('.ocLinks').innerText.includes((s.links??0)*10+' pt'),'Intesa')
   const values=selector=>elements(selector+' dd').map(e=>Number.parseInt(e.textContent))
   check(String(values('.ocCargo'))===String([s.pieces.length,s.sold]),'Recuperati e venduti')
   check(String(values('.ocBounty'))===String([s.cash,g.stock]),'Incasso e pezzi rimasti')
   check(String(values('.ocDetails'))===String([s.arts.length,s.jobs,s.contracts,s.bonus]),'Quadri, staffette, contratti e bonus')
   const note=root.querySelector('.ocMissing')?.innerText
   check(legacy?note?.includes('15 recuperi'):variant==='partial'?note?.includes('1 recupero'):!note,'Salvataggio senza attribuzione')
   check(new RegExp(marketStats(g).gain+' PT','i').test(root.querySelector('.fumResult').innerText),'fum.io')
   check(elements('.ocMember img').length===4&&details.length===2,'Ritratti e dettagli')
   for(const id of HEROES){
    const row=root.querySelector('[data-hero="'+id+'"]')
    check(row.querySelector('img').naturalWidth===300,'Ritratto '+id)
    const value=row.querySelector('b').textContent
    check(value===(legacy?'–':String(g.contribution(id))),'Contributo '+id)
   }
   check(elements('[data-do="home"]').length===1,'Torna al titolo')
   check(elements('[data-do="retry"]').length===Number(leader),'Caposquadra')
   return {size:[innerWidth,innerHeight],height:Math.round(box(root).height),
    scroll:[root.scrollWidth-root.clientWidth,root.scrollHeight-root.clientHeight],
    minButton:Math.min(...buttons.map(b=>box(b).height)),overlap}
  }
 },!!out)
 const issues=[]
 const variants=['leader','crew','legacy','partial','max','solo']
 const sizes=[[390,844],[844,390],[320,568],[568,320],[360,640],[640,360],[375,667],[667,375],[412,915],[915,412],[768,1024],[1024,768],
  [480,320],[533,320],[540,360],[740,360],[400,690],[540,710],[580,320,'9px 44px 21px'],[740,320,'9px 44px 21px'],
  [812,375,'9px 44px 21px'],[844,390,'9px 47px 21px'],[852,393,'9px 59px 21px'],
  [932,430,'9px 59px 21px'],[393,852,'59px 10px 34px'],[375,812,'44px 10px 34px']]
 for(const [width,height,insets] of sizes){
  await page.setViewportSize({width,height})
  const safe=insets?await page.addStyleTag({content:'#overlay{padding:'+insets+'!important}'}):null
  await page.emulateMedia({reducedMotion:insets?'reduce':'no-preference'})
  for(const variant of variants){
   const info=await page.evaluate(v=>window.renderResult(v),variant)
   if(info.scroll.some(d=>d>1)||info.overlap.length||info.minButton<43)issues.push({variant,insets,...info})
   if(out&&(['leader','legacy'].includes(variant)||variant==='max'&&width<=640))await page.screenshot({path:out+'/'+width+(insets?'-safe':'')+'-'+variant+'.png'})
  }
  if(safe)await safe.evaluate(node=>node.remove())
 }
 for(const [width,height] of [[320,568],[568,320],[844,390]]){
  await page.setViewportSize({width,height})
  await page.evaluate(()=>window.renderResult('leader'))
  for(const cls of ['ocScore','fumMedals']){
   await page.locator('.'+cls+' summary').tap()
   assert.equal(await page.locator('.'+cls+'[open]').count(),1)
  }
  if(out)await page.screenshot({path:out+'/'+width+'-aperto.png'})
  await page.locator('[data-do="retry"]').tap()
  await page.locator('[data-do="home"]').tap()
 }
 if(issues.length)console.log(JSON.stringify(issues))
 assert.deepEqual(errors,[])
 assert.equal(issues.length,0)
 console.log('Edge • '+sizes.length*variants.length+' esiti, espansione dettagli e pulsanti OK')
}finally{await browser.close()}
