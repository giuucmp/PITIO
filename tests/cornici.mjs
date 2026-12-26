// Con Vite in esecuzione. La scena deve caricare soltanto le texture di bordo.
// Se viene indicata PNG_DIR controlla i pixel dei file forniti contro i WebP.
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {posters} from '../src/world.js'
const host=process.env.VITE_URL||'http://127.0.0.1:5194/'
const out=process.env.OUT||'output/playwright/cornici'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[],requests=[]
try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1})
 p.on('pageerror',err=>errors.push(err.message))
 p.on('request',req=>{if(new URL(req.url()).pathname.startsWith('/art/'))requests.push(new URL(req.url()).pathname)})
 await p.route(host,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/src/style.css"><canvas id="screen"></canvas>'}))
 if(process.env.PNG_DIR){
  const files=Object.values(posters).map(([id])=>id+'.png')
  await p.route('**/originali/*',route=>{
   const name=new URL(route.request().url()).pathname.split('/').pop()
   return files.includes(name)?route.fulfill({path:resolve(process.env.PNG_DIR,name)}):route.abort()
  })
 }
 await p.goto(host)
 await p.evaluate(async()=>{
  const {T,loadModels,Game,levels,playfield,video}=await import('/tests/view.js')
  const {objects,posters}=await import('/src/world.js')
  await Promise.all([loadModels(),document.fonts.ready])
  const renderer=new T.WebGLRenderer({canvas:document.querySelector('#screen'),preserveDrawingBuffer:true})
  const draw=video(renderer),field=playfield(),g=new Game(levels),mgr=T.DefaultLoadingManager
  renderer.setSize(innerWidth*1.6,innerHeight*1.6,false)
  let started=false
  mgr.onStart=()=>{started=true}
  const done=new Promise(resolve=>mgr.onLoad=resolve)
  const time=1550
  g.s.time=time
  for(let i=0;i<3;i++){
   g.regroup(i)
   field(innerWidth/innerHeight,time,g,false,0,{yaw:0,pitch:.16})
  }
  if(started)await done
  window.expose=id=>{
   const item=objects[id],back=id==='a4',side=back?-1:1
   g.regroup(item.level,item.x-.63*side,item.z+1.4*side)
   const shot=field(innerWidth/innerHeight,time,g,false,0,{yaw:back?Math.PI:0,pitch:.16})
   draw(shot,time,.76)
   let itemInfo=null
   shot.scene.traverseVisible(node=>{
    const bitmap=node.material?.map?.image
    if(!bitmap?.src?.includes('/art/')||!bitmap.src.includes(posters[id][0]))return
    const width=bitmap.naturalWidth,height=bitmap.naturalHeight
    const bounds=new T.Box3().setFromObject(node).getSize(new T.Vector3())
    const aspect=bounds.x/bounds.y
    const n=new T.Vector3(0,0,1).transformDirection(node.matrixWorld)
    itemInfo={id,width,height,aspect,side:n.z*side}
   })
   return itemInfo
  }
 })
 const stats=[]
 for(const id of Object.keys(posters)){
  const result=await p.evaluate(id=>expose(id),id)
  await p.screenshot({path:out+'/'+id+'.png'})
  stats.push(result)
 }
 console.log('Dipinti 3D',JSON.stringify(stats))
 assert.deepEqual(requests.sort(),Object.values(posters).map(([name])=>'/art/'+name+'-cornice.webp').sort())
 for(const item of stats){
  assert.ok(item&&item.width&&item.height<=640)
  assert.ok(Math.abs(item.aspect-item.width/item.height)<.001,'Rapporto errato '+item.id)
  assert.ok(item.side>.99,'Quadro rivolto verso la parete')
 }
 if(process.env.PNG_DIR){
  for(const [file] of Object.values(posters)){
   const result=await p.evaluate(async base=>{
    async function read(src){
     const pic=new Image()
     pic.src=src
     await pic.decode()
     const c=document.createElement('canvas')
     const w=c.width=pic.naturalWidth,h=c.height=pic.naturalHeight
     const ctx=c.getContext('2d',{willReadFrequently:true})
     ctx.drawImage(pic,0,0)
     return {w,h,data:ctx.getImageData(0,0,w,h).data}
    }
    const a=await read('/originali/'+base+'.png'),b=await read('/art/'+base+'.webp')
    return {size:[b.w,b.h],equal:a.w===b.w&&a.h===b.h&&a.data.every((v,i)=>v===b.data[i])}
   },file)
   console.log('Immagine intera',result)
   assert.ok(result.equal)
  }
 }
 assert.deepEqual(errors,[])
} finally{await browser.close()}
