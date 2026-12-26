// node tests/cartelli-tocco-edge.mjs
// Il gioco resta fermo dopo il primo disegno. Solo la posa iniziale di
// Kate viene preparata dalla sonda, i tocchi arrivano al canvas del gioco.
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const dir=resolve(process.env.OUT||'output/playwright/cartelli-v2/gesti')
await mkdir(dir,{recursive:true})
const url='http://127.0.0.1:5486/'
const probe=`
 globalThis.placeKate=yaw=>{
  if(state.panel)close()
  resize()
  const g=state.game=new Game(levels)
  g.s.time=LAMPEDUSA
  g.s.pieces=['p1','p2','p3','p10','p5','p4','p9','p8']
  g.arrive()
  g.s.active='kate'
  g.s.time+=2.01
  g.events.length=0
  Object.assign(g.player,{x:.96,z:14.67,level:3})
  mode('game')
  Object.assign(look.view,{yaw,pitch:.175})
  for(let i=0;i<18;i++){
   field(innerWidth/innerHeight,g.s.time,g,false,0,look.view,false)
   g.s.time+=1/30
  }
  previous=performance.now();nextHud=0
  update(previous+16)
  const {scene,camera}=globalThis.marketShot
  const buyers=[]
  scene.traverse(o=>{if(o.buyer)buyers.push(o)})
  const owner=buyers[g.clients.findIndex(i=>i.id==='b4')]
  const mark=owner.children.find(o=>o.isSprite)
  const p=new T.Vector3(),w=innerWidth,h=innerHeight
  const project=o=>{
   o.getWorldPosition(p).applyMatrix4(camera.matrixWorldInverse)
   const scale=-h*camera.projectionMatrix.elements[5]/(2*p.z)
   p.applyMatrix4(camera.projectionMatrix)
   return [(1+p.x)*w/2,(1-p.y)*h/2,scale]
  }
  const [x,y,scale]=project(mark)
  const dx=mark.scale.x*scale,dy=mark.scale.y*scale
  const center=[x+(.5-mark.center.x)*dx,y+(mark.center.y-.5)*dy]
  const foot=project(owner.buyer).slice(0,2)
  const empty=[center[0],(center[1]+foot[1])*.5]
  return {center,foot,empty,target:tappable.targets(w,h).find(q=>q.id==='b4')}
 }
 globalThis.tradeState=()=>[state.panel,state.detail]
`
const server=await createServer({configFile:false,cacheDir:dir+'/cache',server:{host:'127.0.0.1',port:5486,strictPort:true,hmr:false,watch:null},logLevel:'error',
 plugins:[{name:'posa-cartelli',enforce:'pre',transform(src,id){
  if(id.endsWith('/src/main.js'))return src.replace('renderer.setAnimationLoop(update)',probe)
    .replace('draw(shot,time,state.crt)','globalThis.marketShot=shot;draw(shot,time,state.crt)')
 }}]})
let edge
try{
 await server.listen()
 edge=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 const errors=[],rows=[]
 const p=await edge.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort())
 await p.addInitScript(()=>localStorage.setItem('pitio.mute','true'))
 await p.goto(url)
 await p.waitForFunction(()=>window.placeKate!==undefined)
 for(const [width,height,yaw] of [[390,844,.95],[320,568,1.1]]){
  await p.setViewportSize({width,height})
  for(const name of ['center','foot','empty']){
   const points=await p.evaluate(y=>window.placeKate(y),yaw)
   const [x,y]=points[name].map(Math.round)
   const surface=await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,y])
   if(name==='center')await p.screenshot({path:dir+'/'+width+'-prima.png'})
   await p.touchscreen.tap(x,y)
   const panel=await p.evaluate(()=>window.tradeState())
   rows.push({width,height,name,surface,x,y,panel,points})
   console.log(width,name,surface,x,y,panel)
   if(name==='center')await p.screenshot({path:dir+'/'+width+'-dopo.png'})
  }
 }
 await writeFile(dir+'/tocchi.json',JSON.stringify(rows,null,2))
 assert.deepEqual(errors,[])
 for(const {width,name,panel} of rows){
  if(name==='empty')assert.equal(panel[0],'',width+' tocco fantasma')
  else assert.deepEqual(panel,['buyer','b4'],width+' '+name)
 }
}finally{await edge?.close();await server.close()}
