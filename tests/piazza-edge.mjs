// Orizzonte urbano dalla piazza, senza passanti e senza autobus. Avviare
// Vite sulla porta 5194, poi node tests/piazza-edge.mjs /tmp/orizzonte.
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'output/playwright/orizzonte'
const root='http://127.0.0.1:5194/'
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
try{
 await mkdir(dir,{recursive:true})
 const p=await browser.newPage()
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.route(root,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><canvas></canvas>'}))
 await p.goto(root)
 const report=await p.evaluate(async()=>{
  const {T,loadModels,levels,Game,playfield,video}=await import('/tests/view.js')
  const {architecture}=await import('/src/architecture.js')
  await loadModels()
  const rt=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:false,preserveDrawingBuffer:true})
  const scene=new T.Scene(),map=architecture(3,levels[3])
  map.userData.animate(2960)
  scene.add(map)
  scene.overrideMaterial=new T.MeshBasicMaterial({color:0xffffff})
  rt.setClearColor(0x000000,1)
  // 4 lati adiacenti di una cubemap. La riga centrale ha altezza costante.
  const w=1024,h=5
  const camera=new T.PerspectiveCamera(Math.atan(h/w)*360/Math.PI,w/h,.05,160)
  rt.setSize(w,h)
  const gl=rt.getContext(),buffer=new Uint8Array(w*4)
  const yaw=k=>+(90*Math.floor(k/w)+180/Math.PI*Math.atan(2*(k%w)/w-1)).toFixed(2)
  const spots=[[5.42,-17.08],[-5.7,-19.94],[.52,8.07],[4.83,-21.52],[-7.22,-4.11],[.35,22],
    ...[-10,0,10].flatMap(x=>[-21,-9,-2,7,17,23].map(z=>[x,z]))]
  const results=[]
  for(const [x,z] of spots){
   camera.position.set(x,1.58,z)
   const mask=[]
   for(let side=0;side<4;side++){
    camera.rotation.set(0,-side*Math.PI/2,0)
    rt.render(scene,camera)
    gl.readPixels(0,2,w,1,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
    for(let i=0;i<w;i++)mask.push(buffer[i*4]===0)
   }
   const gaps=[]
   for(let i=0;i<mask.length;i++){
    if(!mask[i]||mask[(i+mask.length-1)%mask.length])continue
    let j=i
    while(mask[j%mask.length]&&j-i<mask.length)j++
    gaps.push([yaw(i),yaw(j),+(yaw(j)-yaw(i)).toFixed(2)])
   }
   if(mask.every(Boolean))throw Error('Manca la geometria della piazza')
   results.push({x,z,gaps:gaps.sort((a,b)=>b[2]-a[2])})
  }
  rt.setSize(928,522)
  const game=new Game(levels),view=playfield(),draw=video(rt)
  game.s.phase='market'
  window.quartiere=(x,z,deg,vertical=.042,fov=52)=>{
   const yaw=deg*Math.PI/180
   game.regroup(3,x,z)
   game.s.time=2960
   const frame=view(16/9,2960,game,false,0,{yaw,pitch:.055})
   frame.scene.traverse(o=>{if(o.pose||o.tick||o.isSprite||o.geometry?.type==='RingGeometry')o.visible=false})
   frame.camera.position.set(x,1.58,z)
   frame.camera.rotation.set(vertical,-yaw,0,'YXZ')
   frame.camera.fov=fov
   frame.camera.updateProjectionMatrix()
   draw(frame,2960,.75)
   return rt.domElement.toDataURL('image/png').split(',')[1]
  }
  return results
 })
 const shots=[
  ['lincoln',5.42,-17.08,236],['cortile',-8.99,-1.98,271],['dietro',0,1.7,-117],
  ['centro',0,-2,90],['municipio',10,16,167],['capolinea',4,-21,-55],['incrocio',10,-21,65],
  ['sud',-8.4,21.38,229],['viale',8.49,4,36]
 ]
 for(const [name,...args] of shots){
  const out=await p.evaluate(args=>window.quartiere(...args),args)
  await writeFile(join(dir,name+'.png'),Buffer.from(out,'base64'))
 }
 await writeFile(join(dir,'orizzonte.json'),JSON.stringify(report))
 const widest=report.map(r=>({x:r.x,z:r.z,width:r.gaps[0]?.[2]||0,from:r.gaps[0]?.[0]})).sort((a,b)=>b.width-a.width)
 console.log('Edge • '+report.length+' posizioni, '+shots.length+' viste. Varchi maggiori in gradi',widest.slice(0,5))
 assert.deepEqual(errors,[])
 assert(widest[0].width<2,'Striscia di sfondo vuota dietro gli isolati')
}finally{
 await browser.close()
}
