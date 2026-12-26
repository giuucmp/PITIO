// Prova di regia a tempo deterministico, con i modelli e lo shader del gioco.
// URL=http://127.0.0.1:5194 FRAMES=11,25,41,Linosa@4 node tests/intro.mjs
import {chromium} from 'playwright-core'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const out='output/playwright'
const cases=(process.env.FRAMES||'menu@3,1.8,4,5.9,8.5,11.3,14,16.3,19,21.5,24.8,26.6,29,30.5,32.4,34.6,37,38.8,39.3,41.6,43.2,44.1,45.4,47.6,50,51.7,53.35,55.2,58,Linosa@1,Linosa@4.7,Lampedusa@1,Lampedusa@4.7').split(',')
await fs.mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.on('pageerror',e=>errors.push(e.message))
 const route=new URL('/tests/intro-screen.html',process.env.URL||'http://127.0.0.1:5194').href
 await p.route(route,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/src/style.css"><canvas id="screen"></canvas>'}))
 await p.goto(route)
 await p.evaluate(async()=>{
  const {T,loadModels,cinema,video}=await import('/tests/view.js')
  await Promise.all([loadModels(),document.fonts.load('bold 56px "Barlow Condensed"')])
  const canvas=document.querySelector('#screen')
  const renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
  const view=cinema(),draw=video(renderer)
  // Oggetti già trasformati dalla gerarchia e dai perni del GLB reale.
  // La verifica delle sole curve non intercetterebbe un attore smontato.
  const metrics={hands:0,faces:0,packets:0,frames:0}
  const check=(ok,message)=>{if(!ok)throw new Error(message)}
  const frame=(aspect,t)=>{
   const shot=view(aspect,t+3,'intro',t)
   shot.scene.updateMatrixWorld(true)
   shot.camera.updateMatrixWorld()
   return shot
  }
  const position=(node,x=0,y=0,z=0)=>node.localToWorld(new T.Vector3(x,y,z))
  for(const ratio of [844/390,390/844,1]){
   // Un salto intenzionale cambia inquadratura. All'interno di uno
   // stesso piano non superare 3° fra due fotogrammi a 24 fotogrammi/s.
   for(const [mode,duration] of [['intro',60],['Linosa',6],['Lampedusa',6]]){
    const cuts=new Set(),last=new T.Quaternion()
    let previous=''
    for(let i=0;i<duration*24;i++){
     const t=i/24,{camera}=view(ratio,t+3,mode,t)
     check(camera.projectionMatrix.elements.every(Number.isFinite),'Proiezione non valida a '+t)
     if(previous===camera.name)check(last.angleTo(camera.quaternion)<Math.PI/60,'Scatto a '+t)
     previous=camera.name
     cuts.add(previous);last.copy(camera.quaternion);metrics.frames++
    }
    if(mode!=='intro')check(cuts.has('Approdo')&&cuts.has(mode),'Scalo mancante per '+mode)
   }
   const cast=[[8.5,'barbara'],[11.3,'miky'],[16.3,'kate'],[21.5,'giuseppe'],[30.5,'barbara'],[47.6,'miky'],[50,'kate'],[55.2,'giuseppe']]
   for(const [t,name] of cast){
    const {scene,camera}=frame(ratio,t)
    const head=scene.getObjectByName(name+'_testa')
    const eyes=position(head,0,.104,.094),screen=eyes.clone().project(camera)
    check(eyes.y>3.32&&eyes.y<3.86,'Altezza del volto di '+name+' a '+t)
    check(Math.abs(screen.x)<.79&&screen.y<.69&&screen.y>-.36,'Volto fuori campo a '+t)
    check(head.material.map,'Texture mancante sul volto di '+name)
    metrics.faces++
   }
   for(const [t,name] of [[5.9,'miky'],[39.24,'Brigadiere'],[40.6,'Brigadiere'],[41.6,'Brigadiere'],[43.35,'Brigadiere'],[51.7,'Addetto']]){
    const {scene}=frame(ratio,t),holding=name==='Brigadiere'
    const target=scene.getObjectByName(holding?'Panetto':'Carrello')
    for(const dir of [-1,1]){
     const palm=scene.getObjectByName(name+'_presa'+(dir>0?'L':'R'))
     const mark=holding?position(target,dir*.266,.039,0):position(target,-.559,1.018,-dir*.191)
     const distance=mark.distanceTo(position(palm))
     check(distance<.012,'Presa di '+name+' a '+t+' con scarto '+distance+' m')
     metrics.hands++
    }
   }
   for(const t of [43.76,44.1,53.8]){
    const {scene,camera}=frame(ratio,t)
    check(scene.getObjectByName('Panetto').visible===(t<43.78),'Involucro a '+t)
    const pieces=scene.getObjectByName('Pezzi'),matrix=new T.Matrix4()
    check(pieces.count===15&&pieces.visible===(t>=43.78),'Pezzi a '+t)
    if(!pieces.visible)continue
    pieces.geometry.computeBoundingBox()
    for(let i=0;i<pieces.count;i++){
     pieces.getMatrixAt(i,matrix)
     const center=pieces.geometry.boundingBox.getCenter(new T.Vector3())
     pieces.localToWorld(center.applyMatrix4(matrix))
     if(t===44.1){
      const p=center.project(camera)
      check(Math.abs(p.x)<.96&&Math.abs(p.y)<.69,'Pezzo '+i+' fuori campo')
      metrics.packets++
     }
     if(t===53.8)check(Math.abs(center.y-2.038)<.002,'Pezzo non atterrato')
    }
   }
  }
  window.metrics=metrics
  window.snap=({mode,time,ratio})=>{
   const shot=view(innerWidth/innerHeight,time+3,mode,time)
   renderer.setSize(Math.round(innerWidth*ratio),Math.round(innerHeight*ratio),false)
   draw(shot,time,.76)
   return {png:canvas.toDataURL(),name:shot.camera.name}
  }
 })
 console.log('Edge',await p.evaluate(()=>window.metrics))
 for(const [tag,width,height] of [['h',844,390],['v',390,844]]){
  if(process.env.AXIS&&tag!==process.env.AXIS)continue
  await p.setViewportSize({width,height})
  for(const sample of cases){
   const [mode,number]=sample.includes('@')?sample.split('@'):['intro',sample]
   const {png,name}=await p.evaluate(arg=>window.snap(arg),{mode,time:+number,ratio:+(process.env.SCALE||1)})
   const path=out+'/director-'+tag+'-'+mode+'-'+String(number).padStart(2,'0')+'.png'
   assert(png.length>12000)
   await fs.writeFile(path,Buffer.from(png.split(',')[1],'base64'))
   console.log(tag,mode,number+'s',name)
  }
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
