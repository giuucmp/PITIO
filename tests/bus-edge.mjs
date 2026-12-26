// Vite già attivo sulla 5194. Solo Edge, senza client HMR né stanza online.
// node tests/bus-edge.mjs /tmp/pitio-bus/edge
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'

const url='http://127.0.0.1:5194/',dir=process.argv[2]||'/tmp/pitio-bus/edge'
const errors=[]
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1152,height:648},isMobile:true,hasTouch:true})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('websocket',ws=>errors.push('WebSocket inatteso '+ws.url()))
 await page.route('**/*',route=>{
  const u=route.request().url()
  if(u===url)return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0;overflow:hidden"><canvas></canvas>'})
  if(u.startsWith(url)&&!u.includes('/@vite/client'))return route.continue()
  errors.push('Risorsa inattesa '+u)
  return route.abort()
 })
 await page.goto(url)
 const report=await page.evaluate(async()=>{
  const {T,loadModels,Game,levels,playfield,video}=await import('/tests/view.js')
  const {BUS_DEPARTURE,BUS_ARRIVAL,busAt}=await import('/src/bus.js')
  const font=new FontFace('Barlow Condensed','url(/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2)',{weight:'700'})
  document.fonts.add(font)
  await Promise.all([loadModels(),font.load()])
  const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
  renderer.setSize(innerWidth,innerHeight)
  const draw=video(renderer),game=new Game(levels),view=playfield()
  game.s.phase='market'
  function frame(t,x,z,tx,tz,play=false){
   game.regroup(3,x,z)
   game.s.time=t
   const aspect=innerWidth/innerHeight,yaw=Math.atan2(tx-x,z-tz)
   const shot=view(aspect,t,game,false,0,{yaw,pitch:.055})
   if(!play){
    const {scene,camera}=shot
    camera.position.set(x,1.58,z)
    camera.lookAt(tx,1.28,tz)
    camera.fov=aspect<1?72:51
    camera.updateProjectionMatrix()
    scene.traverse(o=>{
     if(o.pose||o.tick||o.isSprite||o.geometry?.type==='RingGeometry')o.visible=false
    })
   }
   return shot
  }
  const first=frame(2820,-3.3,-17.5,-5,-26.5)
  const root=first.scene.getObjectByName('bus'),animate=root.parent.userData.animate
  const check=(ok,message)=>{if(!ok)throw Error(message)}
  function inspect(t){
   animate(t)
   root.updateMatrixWorld(true)
   const bus=busAt(t)
   check(root.visible===!!bus,'Visibilità errata a '+t)
   let triangles=0,meshes=0
   const buffers=new Set()
   root.traverseVisible(o=>{
    if(!o.isMesh)return
    const g=o.geometry
    triangles+=Math.min(g.index.count,g.drawRange.count)/3
    meshes++
    buffers.add(g.index)
    check(o.matrixWorld.elements.every(Number.isFinite),'Matrice non valida')
   })
   if(bus){
    check(root.position.x===bus.x&&root.position.z===bus.z&&root.rotation.y===bus.yaw,'Audio e scena disallineati')
    check(triangles===4425&&buffers.size===2,'Parti perse o duplicate del GLB')
   }
   return {t,meshes,triangles,buffers:buffers.size}
  }
  const states=[inspect(2820)]
  const paint=root.children[0].children.map(o=>o.geometry)
  const original=paint.map(g=>g.attributes.position.array.slice())
  function doors(t,open){
   animate(t)
   root.updateMatrixWorld(true)
   const moved=new Set()
   paint.forEach((g,k)=>{
    const before=original[k],after=g.attributes.position.array
    for(let i=0;i<g.index.count;i+=3){
     const a=g.index.getX(i)*3,dx=after[a]-before[a],dz=after[a+2]-before[a+2]
     for(let j=0;j<3;j++){
      const b=g.index.getX(i+j)*3
      check(Math.abs(after[b]-before[b]-dx)<.00001&&Math.abs(after[b+2]-before[b+2]-dz)<.00001,
       'Triangolo deformato durante lo scorrimento delle ante')
      if(!dx&&!dz)continue
      check(after[b+2]<-25.3&&before[b+2]<after[b+2],'Anta sulla banchina')
      moved.add(dx.toFixed(3))
     }
    }
   })
   check(moved.size===(open?4:0),'Apertura o chiusura incompleta')
   const steps=root.children[1]
   check(steps.visible===open,'Visibilità dei gradini errata')
   if(open){
    const box=new T.Box3().setFromObject(steps)
    check(box.min.x> -9.5&&box.max.x< -3.7&&box.min.z> -25.5&&box.max.z< -25.3,'Gradini fuori dalla porta')
   }
  }
  doors(2901.2,true)
  doors(BUS_DEPARTURE,false)
  states.push(inspect(BUS_DEPARTURE+2))
  const hubs=root.children[0].children.filter(o=>o.isGroup)
  check(hubs.length===4,'Numero di ruote errato')
  const previous=hubs.map(o=>o.rotation.z)
  states.push(inspect(BUS_DEPARTURE+2.01))
  check(hubs.every((o,i)=>o.rotation.z<previous[i]),'Ruote ferme o contromano')
  let slip=0
  for(const start of [BUS_DEPARTURE+6,BUS_ARRIVAL-16,BUS_ARRIVAL-7]){
   const centers=hubs.map(()=>new T.Vector3()),angles=[],point=new T.Vector3()
   for(let j=0;j<=360;j++){
    animate(start+j/60)
    root.updateMatrixWorld(true)
    hubs.forEach((hub,i)=>{
     hub.getWorldPosition(point)
     const rolled=Math.abs(hub.rotation.z-angles[i])*.434
     if(j)slip=Math.max(slip,Math.abs(rolled-point.distanceTo(centers[i])))
     centers[i].copy(point)
     angles[i]=hub.rotation.z
    })
   }
  }
  check(slip<.0005,'Scorrimento dello pneumatico in curva '+slip)
  states.push(inspect(BUS_DEPARTURE+9))
  check(hubs.filter(o=>o.rotation.y>.4).length===2,'Assi sterzanti errati')
  states.push(inspect(3000),inspect(BUS_ARRIVAL-5))
  const reversing=hubs.map(o=>o.rotation.z)
  states.push(inspect(BUS_ARRIVAL-4.99),inspect(BUS_ARRIVAL))
  check(hubs.every((o,i)=>o.rotation.z>reversing[i]),'Senso di rotolamento in retromarcia')
  check(states[0].meshes===2&&states.at(-1).meshes===2&&states[4].meshes===0,'Costo della sosta')
  doors(BUS_ARRIVAL+4,true)
  doors(BUS_ARRIVAL+16,false)
  // Vicino allo stacco, accendere o spegnere il veicolo dietro le case
  // deve produrre gli stessi pixel anche dalle estremità dell'area pedonale.
  let occluded=0
  for(const direction of [1,-1]){
   let t=direction>0?BUS_DEPARTURE:BUS_ARRIVAL
   while(busAt(t+direction/30))t+=direction/30
   for(const x of [-12.68,-6,0,6,12.68]){
    const shot=frame(t,x,-24.86,busAt(t).x,busAt(t).z)
    check(root.visible,'Campione di stacco assente')
    draw(shot,t)
    const visible=canvas.toDataURL()
    root.visible=false
    draw(shot,t)
    check(visible===canvas.toDataURL(),'Stacco in vista da x='+x+' a '+t)
    root.visible=true
    occluded++
   }
  }
  window.take=([t,x,z,tx,tz,play])=>{
   renderer.setSize(innerWidth,innerHeight)
   const shot=frame(t,x,z,tx,tz,play)
   draw(shot,t)
  }
  return {states,occluded,doors:4,maxWheelSlipMm:slip*1000}
 })
 // Prima le inquadrature fisse, poi la camera di gioco con i personaggi.
 const shots=[
  ['01-fermata',2820,-3.3,-17.5,-5,-26.5],
  ['02-partenza',2908,-3.3,-17.5,-5,-26.5],
  ['03-passaggio',2910,8.5,-16.1,5.3,-27.5],
  ['04-svolta',2913,11.67,-22.42,15,-30],
  ['05-piazzola-libera',3000,-3.3,-17.5,-5,-26.5],
  ['06-rientro',3105,-3.14,-23.8,-13,-29.3],
  ['07-frenata',3108,-3.3,-17.5,-5,-26.5],
  ['08-manovra',3116,-3.3,-17.5,-5,-26.5],
  ['09-fermata',3120,-3.3,-17.5,-5,-26.5],
  ['09b-porte',3124,-3.3,-17.5,-5,-26.5],
  ['09c-gradini',3124,-8.92,-22.3,-8.7,-26.5],
  ['10-gioco',2909,3.8,-19.2,.9,-27,true],
  ['11-verticale',3118,-3.8,-15.7,-6.8,-26.8,true]
 ]
 for(const [name,...args] of shots){
  if(name==='10-gioco')await page.setViewportSize({width:844,height:390})
  if(name==='11-verticale')await page.setViewportSize({width:390,height:844})
  await page.evaluate(a=>window.take(a),args)
  await page.screenshot({path:join(dir,name+'.png')})
 }
 assert.deepEqual(errors,[])
 const result=JSON.stringify({edge:browser.version(),...report,shots,errors},null,2)
 await writeFile(join(dir,'report.json'),result+'\n')
 console.log(result)
}finally{await browser.close()}
