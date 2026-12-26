// Vite su 127.0.0.1:5278. Scene originali e posizioni predisposte.
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {subjects} from '../src/fotocamera-obiettivi.js'
import {poses} from './fotocamera-posizioni.js'

const dir='output/playwright/fotocamera',out=dir+'/soggetti',host='http://127.0.0.1:5278/'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
assert.deepEqual(Object.keys(poses).sort(),subjects.map(s=>s.id).sort())
try{
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})
 await page.route(host,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/src/style.css"><link rel="stylesheet" href="/src/telefono.css"><canvas id="screen"></canvas><div id="hud" class="shooting"></div><div id="cameraApp"></div>'}))
 await page.goto(host)
 await page.evaluate(async()=>{
  const {T,loadModels,levels,Game,playfield,video}=await import('/tests/view.js')
  const {subjects,createFocus}=await import('/src/fotocamera-obiettivi.js')
  const {busAt}=await import('/src/bus.js')
  const {expose}=await import('/src/fotocamera-rullino.js')
  const {createCameraApp}=await import('/src/fotocamera.js')
  const {hud}=await import('/src/hud.js')
  hud()
  await Promise.all([loadModels(),document.fonts.ready])
  const renderer=new T.WebGLRenderer({canvas:document.querySelector('#screen')})
  const field=playfield(),draw=video(renderer),game=new Game(levels),focus=createFocus()
  game.s.enemies=[]
  for(const h of game.s.heroes)h.hidden=h!==game.player
  for(let i=0;i<4;i++){
   game.regroup(i);game.s.time=i===3?2900:120
   field(2,game.s.time,game,false,0,{yaw:0,pitch:0},false,1)
  }
  const make=URL.createObjectURL.bind(URL),free=URL.revokeObjectURL.bind(URL)
  window.urls=new Set()
  URL.createObjectURL=b=>{const src=make(b);urls.add(src);return src}
  URL.revokeObjectURL=url=>{urls.delete(url);free(url)}
  const root=document.querySelector('#cameraApp'),view={yaw:0,pitch:0}
  window.sounds=[]
  window.app=createCameraApp({root,game:()=>game,view,exit:()=>app.close(),play:name=>sounds.push(name)})
  app.open()
  window.occlusion=()=>{
   function probe(id,x,z,time,cover=false,inCamera=false){
    const subject=subjects.find(s=>s.id===id),{level}=subject,[px,y,pz]=subject.spots[0]
    const bus=subject.moving&&busAt(time)
    const dx=(bus?bus.x:px)-x,dz=z-(bus?bus.z:pz)
    game.s.time=time;game.s.phase=level===3?'market':'ship'
    game.regroup(level,x,z)
    const actor=game.s.heroes.find(h=>h!==game.player)
    if(cover)Object.assign(actor,{x:x+dx*.21,z:z-dz*.21,hidden:false})
    const pose={yaw:Math.atan2(dx,dz),pitch:Math.atan2(1.6-y,Math.hypot(dx,dz))}
    const shot=field(844/390,time,game,false,0,pose,false,level===3&&!bus||id==='oblo'?3:1)
    const found=focus(shot,level)
    if(inCamera)app.frame(shot)
    if(cover){
     renderer.setSize(844,390,false)
     draw(shot,time,.76)
     if(inCamera)app.capture(renderer.domElement)
     window.actorView=renderer.domElement.toDataURL('image/jpeg',.9).split(',')[1]
    }
    actor.hidden=true
    return found?.locked?found.subject.id:found?.help||null
   }
   window.crossing=()=>{
    root.querySelector('[data-fc="zoom:3"]').click()
    probe('oblo',1.96,.14,430,false,true)
    const ready=!!root.querySelector('.fc-mark.is-ready')
    root.querySelector('.fc-shutter').click()
    probe('oblo',1.96,.14,430,true,true)
    return {ready,covered:!root.querySelector('.fc-mark.is-ready')}
   }
   game.player.fx=6
   const thermal=probe('gelo',-52.6,.6,1600)
   game.player.fx=0
   return {
    thermal,
    wall:probe('oblo',3.55,7.9,430),
    front:probe('oblo',1.96,.14,430),
    actor:probe('oblo',1.96,.14,430,true),
    dark:probe('gelo',-52.6,.6,1600),
    clock:probe('torre',-8,12,2860),
    moving:probe('autobus',.8,-19.45,2908),
    departed:probe('autobus',.8,-19.45,2970),
    returned:probe('autobus',.8,-19.45,3170)
   }
  }
  window.take=async({id,pose:[x,z,zoom,index=0],vertical})=>{
   const subject=subjects.find(s=>s.id===id),{level}=subject,[px,y,pz]=subject.spots[index]
   const time=level===3?2860:level===2?2180:level===1?1620:1360
   game.s.time=time
   game.s.phase=level===3?'market':'ship'
   game.s.light=!!subject.dark
   game.regroup(level,x,z)
   Object.assign(view,{yaw:Math.atan2(px-x,z-pz),pitch:Math.atan2(1.6-y,Math.hypot(px-x,z-pz))})
   root.querySelector('[data-fc="zoom:'+zoom+'"]').click()
   const [w,h]=vertical?[556,1204]:[1204,556]
   renderer.setSize(w,h,false)
   const shot=field(w/h,time,game,false,0,view,false,app.zoom)
   const now=performance.now()
   const match=focus(shot,level)
   const millis=performance.now()-now
   const samples=[]
   for(let i=0;i<4;i++){
    const t=performance.now()
    focus(shot,level);samples.push(performance.now()-t)
   }
   app.frame(shot)
   root.querySelector('.fc-shutter').click()
   app.frame(shot)
   draw(shot,time,.76)
   app.capture(renderer.domElement)
   const picture=await expose(renderer.domElement,{})
   const jpg=await new Promise(ok=>{
    const read=new FileReader()
    read.onload=()=>ok(read.result.split(',')[1])
    read.readAsDataURL(picture.image)
   })
   return {id,vertical,zoom,canStand:game.nav[level].open(x,z),found:match?.subject?.id||'-',help:match?.help||'',
     pitch:+view.pitch.toFixed(2),ms:+millis.toFixed(1),warm:+(samples.reduce((a,b)=>a+b)/samples.length).toFixed(2),jpg}
  }
 })
 const limits=await page.evaluate(()=>occlusion())
 await writeFile(out+'/ostacolo.jpg',Buffer.from(await page.evaluate(()=>actorView),'base64'))
 console.log('Controlli di visibilità',limits)
 assert.equal(limits.wall,null)
 assert.equal(limits.front,'oblo')
 assert.equal(limits.actor,null)
 assert.equal(limits.dark,'Serve la torcia')
 assert.equal(limits.thermal,'gelo')
 assert.equal(limits.clock,null)
 assert.equal(limits.moving,'autobus')
 assert.notEqual(limits.departed,'autobus')
 assert.equal(limits.returned,'autobus')
 const results=[]
 const route=['oblo','agrumi','faro','fontana']
 const targets=[...route,...Object.keys(poses).filter(id=>!route.includes(id))]
 const tap=id=>page.locator('[data-fc="'+id+'"]:visible').first().tap()
 const screenshot=name=>page.screenshot({path:dir+'/'+name+'.png'})
 for(const vertical of [false,true])for(const id of targets){
  if(vertical&&id===targets[0])await page.setViewportSize({width:390,height:844})
  const pose=poses[id]
  const {jpg,...result}=await page.evaluate(args=>take(args),{id,pose,vertical})
  results.push(result)
  await page.waitForFunction(n=>document.querySelector('.fc-gallery b').textContent===String(n),results.length)
  if(!vertical&&results.length===4){
   await tap('gallery')
   await page.evaluate(()=>app.frame({}))
   await screenshot('galleria-traversata')
   await tap('album');await tap('reward')
   await page.evaluate(()=>app.frame({}))
   await page.locator('.fc-save:visible').waitFor()
   const [file]=await Promise.all([page.waitForEvent('download'),page.locator('.fc-save').tap()])
   await file.saveAs(dir+'/ricordo-traversata.png')
   await tap('exit')
   assert.equal(await page.evaluate(()=>urls.size),0)
   await page.evaluate(()=>app.open())
  }
  await writeFile(out+'/'+id+(vertical?'-v':'')+'.jpg',Buffer.from(jpg,'base64'))
 }
 await tap('shutter')
 assert.match(await page.locator('.fc-status').textContent(),/Rullino pieno/)
 assert.equal(await page.evaluate(()=>sounds.filter(s=>s==='shutter').length),36)
 assert.equal(await page.locator('.fc-album small').textContent(),'18/18')
 assert.equal(await page.evaluate(()=>app.badge()),'Occhio di mare')
 await page.context().setOffline(true)
 await tap('album');await page.evaluate(()=>app.frame({}))
 await screenshot('album-completo')
 await tap('reward')
 await page.locator('.fc-save:visible').waitFor()
 await tap('choose')
 assert.ok(await page.locator('[data-fc="compose"]').isDisabled())
 for(const i of [17,16,15,14])await tap('pick:'+i)
 assert.equal(await page.locator('[data-fc^="pick:"][aria-pressed=true]').count(),4)
 assert.ok(await page.locator('[data-fc="pick:13"]').isDisabled())
 await tap('pick:15')
 assert.ok(await page.locator('[data-fc="compose"]').isDisabled())
 await tap('pick:15')
 await page.evaluate(()=>app.frame({}))
 await screenshot('scelta-verticale')
 await tap('compose')
 await page.locator('.fc-save:visible').waitFor()
 const [poster]=await Promise.all([page.waitForEvent('download'),page.locator('.fc-save').tap()])
 await poster.saveAs(dir+'/ricordo-verticale.png')
 await tap('choose')
 await tap('pick:32')
 await page.keyboard.press('Escape')
 await page.locator('.fc-save:visible').waitFor()
 await tap('back')
 await tap('gallery');await page.evaluate(()=>app.frame({}))
 await screenshot('rullino-pieno')
 assert.equal(await page.locator('.fc-print').count(),36)
 await tap('view:35')
 await page.waitForFunction(()=>document.querySelector('.fc-full figure img')?.naturalWidth>1000)
 await tap('delete');await tap('erase')
 await page.waitForFunction(()=>document.querySelectorAll('.fc-print').length===35)
 await tap('back')
 // Il passante entra dopo il bip ma prima del fotogramma fotografato.
 assert.deepEqual(await page.evaluate(()=>crossing()),{ready:true,covered:true})
 await page.waitForFunction(()=>document.querySelector('.fc-gallery b')?.textContent==='36')
 await tap('gallery')
 assert.match(await page.locator('.fc-print').first().textContent(),/Scatto libero/)
 await tap('exit')
 assert.equal(await page.evaluate(()=>urls.size),0)
 console.table(results)
 await writeFile(out+'/riscontri.json',JSON.stringify(results,null,2))
 assert.deepEqual(errors,[])
 for(const r of results){
  assert.ok(r.canStand,'Posizione non raggiungibile · '+r.id)
  assert.equal(r.found,r.id)
  assert.equal(r.help,'',r.id+' · '+r.help)
  assert.ok(Math.abs(r.pitch)<1.05)
 }
 console.log('Edge • '+results.length+' inquadrature su scene 3D, rullino pieno, lettura offline e rilascio delle URL verificati')
}finally{await browser.close()}
