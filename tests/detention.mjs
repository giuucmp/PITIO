// Vite locale, stessa scena e pannello di sconfitta della partita.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const out=process.env.OUT,url=process.env.URL||'http://127.0.0.1:5194'
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 const sample=new URL('/tests/petrusa.html',url).href
 await p.routeWebSocket(u=>u.pathname==='/'&&u.searchParams.has('token'),()=>{})
 await p.route(sample,r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
  <html lang="it"><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <link rel="stylesheet" href="/src/style.css"></head>
  <body><canvas id="screen"></canvas><div id="overlay"></div></body></html>`}))
 await p.goto(sample)
 await p.evaluate(async()=>{
  const {T,loadModels,Game,levels,jail,video}=await import('/tests/view.js')
  const {panel}=await import('/src/panels.js')
  const game=new Game(levels)
  game.s.phase='caught'
  panel('caught',{game,saveName:'Lampedusa'})
  await Promise.all([loadModels(),document.fonts.ready])
  const r=new T.WebGLRenderer({canvas:document.querySelector('#screen'),preserveDrawingBuffer:true})
  r.info.autoReset=false
  const paint=video(r),cell=jail(),ray=new T.Raycaster()
  window.guest=value=>panel('caught',{game,saveName:'Lampedusa',net:value?{leader:false}:null})
  window.check=(id,t,render)=>{
   const w=innerWidth,h=innerHeight
   const target=cell(w/h,t,id)
   const {scene,camera,light}=target
   if(render){
    r.info.reset()
    r.setSize(w,h,false)
    paint(target,t,.76)
   }else{
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
   }
   const issues=[]
   const box=document.querySelector('#overlay .panel').getBoundingClientRect()
   const bars=scene.getObjectByName('Grata')
   const label=scene.getObjectByName('Petrusa')
   const bolt=scene.getObjectByName('Fermi')
   const prefix=w+'×'+h+' / '+id+' / '+t.toFixed(2)+' s'
   if(!light.castShadow)issues.push(prefix+' ombre')
   if((t===0&&bars.position.y<1)||(t===.5&&bars.position.y!==0)||(t>.75&&bars.position.y!==0))issues.push(prefix+' impatto')
   if(t>=.64&&Math.abs(bolt.scale.x-1)>.0001)issues.push(prefix+' fermo')
   function visible(q,name){
    const ndc=q.clone().project(camera)
    const x=(1+ndc.x)*w*.5,y=(1-ndc.y)*h*.5
    if(x<4||x>w-4||y<4||y>h-4)issues.push(prefix+' '+name+' fuori campo')
    if(x>box.left-6&&x<box.right+6&&y>box.top-6&&y<box.bottom+6)issues.push(prefix+' '+name+' sotto il pannello')
   }
   for(const a of [-1,1])for(const b of [-1,1])visible(label.localToWorld(new T.Vector3(a*.936,b*.124,0)),'targa')
   for(const actor of game.s.heroes){
    const head=scene.getObjectByName(actor.id+'_testa')
    if(!head.material.map)issues.push(prefix+' '+actor.id+' senza mappa del volto')
    for(const x of [-.067,0,.067])for(const y of [.042,.109,.174]){
     const q=head.localToWorld(new T.Vector3(x,y,.096))
     visible(q,actor.id)
     const delta=q.sub(camera.position)
     ray.far=delta.length()
     ray.set(camera.position,delta.normalize())
     if(ray.intersectObject(bars,true).length)issues.push(prefix+' '+actor.id+' dietro le sbarre')
    }
   }
   return {issues:[...new Set(issues)],calls:r.info.render.calls}
  }
 })
 const sizes=[[844,390],[390,844],[320,568],[568,320],[480,320],[375,812],[812,375],[768,1024],[1024,768],[540,640],[932,430],[320,480],[540,554],[896,368]]
 let count=0
 const issues=[]
 for(const [w,h] of sizes){
  await p.setViewportSize({width:w,height:h})
  const result=await p.evaluate(()=>{
   const problems=[]
   let frames=0
   for(const guest of [true,false]){
    window.guest(guest)
    for(const id of ['giuseppe','barbara','kate','miky'])for(const t of [0,.24,.46,.5,.518,.56,.64,.74,1.3,1.9,3.8,5.1,10.4]){
     problems.push(...window.check(id,t,false).issues)
     frames++
    }
   }
   return {frames,problems}
  })
  issues.push(...result.problems)
  count+=result.frames
  const shots=[['giuseppe',1.91]]
  if(out&&w===844)shots.push(['giuseppe',0],['giuseppe',.42],['giuseppe',.52],['giuseppe',5],['barbara',2],['miky',2],['kate',2])
  if(out&&w===390)shots.push(['giuseppe',0],['barbara',2],['kate',2])
  for(const [id,t] of shots){
   const res=await p.evaluate(([i,time])=>window.check(i,time,true),[id,t])
   issues.push(...res.issues)
   if(out)await p.screenshot({path:out+'/'+w+'x'+h+'-'+id+'-'+t+'.png'})
  }
 }
 const [moving,,still]=await p.evaluate(()=>[.5,4.4,5].map(t=>window.check('giuseppe',t,true).calls))
 assert(still<moving,'Mappa delle ombre rigenerata a riposo')
 if(issues.length)console.log(issues.length,issues.slice(0,9))
 assert.deepEqual(errors,[])
 assert.equal(issues.length,0)
 console.log('Edge • '+count+' inquadrature di Petrusa, tempi, volti e pannello OK. Chiamate di disegno '+moving+' in caduta, '+still+' a riposo')
}finally{await browser.close()}
