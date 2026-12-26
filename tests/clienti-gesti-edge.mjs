// node tests/clienti-gesti-edge.mjs [bobina]
// Riprese e verifiche su Edge con la camera del gioco e un dettaglio dei polsi.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'

const tag=process.argv[2]||'conferma'
assert.match(tag,/^[\w-]+$/)
const output=resolve('output/playwright/clienti-gesti',tag)
const url='http://127.0.0.1:5293/'
await mkdir(output,{recursive:true})
const server=await createServer({configFile:false,cacheDir:join(output,'cache'),server:{
 host:'127.0.0.1',port:5293,strictPort:true,hmr:false,watch:null},logLevel:'error'})
let edge
try{
 await server.listen()
 edge=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 const errors=[]
 const page=await edge.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'})
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route('**/*',route=>{
  const target=route.request().url()
  if(!target.startsWith(url))return route.abort()
  if(target!==url)return route.continue()
  return route.fulfill({contentType:'text/html',body:
   '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,">'+
   '<link rel="stylesheet" href="/src/style.css"><canvas id="screen"></canvas>'})
 })
 await page.goto(url)
 const cast=await page.evaluate(async()=>{
  const {T,loadModels,levels,Game,playfield,video}=await import('/tests/view.js')
  const {models}=await import('/src/graphics.js')
  const {LAMPEDUSA}=await import('/src/game.js')
  await Promise.all([loadModels(),document.fonts.load('bold 44px "Barlow Condensed"'),document.fonts.load('36px Anton')])
  const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
  const gl=renderer.getContext(),draw=video(renderer),view=playfield()
  let wait
  T.DefaultLoadingManager.onStart=()=>{wait=new Promise(resolve=>{T.DefaultLoadingManager.onLoad=resolve})}
  renderer.info.autoReset=false
  window.prova=async(index,w,h,deal,portrait)=>{
   const game=new Game(levels),s=game.s
   s.time=LAMPEDUSA
   s.pieces=Array.from({length:15},(_,j)=>'p'+(j+1))
   game.arrive()
   s.order=null
   const item=game.clients[index]
   Object.assign(game.player,{x:item.x-(portrait?0:.78),z:item.z+1.42,level:3})
   if(game.near()?.id!==item.id)throw Error('Punto di trattativa '+item.id)
   const stages=deal?[.56,.94,1.71,2.7,3.8,5.2,6.7,8.94]:
    [[1.13,2.1],[1.84,3.3],[1.13,2.94],[.62,1.37],[1.36,1.63],[.92,3.26]][index]
   const wanted=new Set(stages.map(t=>Math.round(t*30)))
   const list=[]
   let outcome,group,ticket
   for(let f=0;f<=Math.max(...wanted);f++){
    s.time=LAMPEDUSA+f/30
    if(deal&&f===15){
     const offer=game.offer(item.id)
     outcome=game.trade(deal==='sold'?offer.floor:90,offer.quote).kind
     if(outcome!==deal)throw Error('Risposta '+outcome)
    }
    const before=JSON.stringify(s)
    const shot=view(w/h,s.time,game,false,0,{yaw:0,pitch:.153},false,portrait?1:0)
    if(wait)await wait
    if(JSON.stringify(s)!==before)throw Error('Modifica dello stato logico')
    if(!group){
     shot.scene.traverse(o=>{
      if(o.buyer&&Math.hypot(o.position.x-item.x,o.position.z-item.z)<.04)group=o
     })
     ticket=group.children.find(c=>c.isSprite)
    }
    const b=group.buyer,model=b.children[0]
    const x=group.position.x+b.position.x,z=group.position.z+b.position.z
    if(!game.nav[3].open(x,z))throw Error('Ostacolo sulla traiettoria '+x+' '+z)
    if(deal&&f>=93&&f<=178&&ticket.visible)throw Error('Cartello itinerante')
    if(!wanted.has(f))continue
    if(portrait){
     // Lo stesso mondo visto da vicino per controllare i polsi e il volto.
     const y=index===4?1.09:1.305
     const {camera}=shot
     camera.position.set(x+.047,y+.047,z+1.15)
     camera.fov=60;camera.aspect=w/h
     camera.updateProjectionMatrix()
     camera.lookAt(x,y,z)
     camera.updateMatrixWorld(true)
    }
    renderer.setSize(w,h,false);renderer.info.reset()
    draw(shot,s.time,.76)
    if(gl.getError()!==gl.NO_ERROR)throw Error('Stato WebGL')
    const point=new T.Vector3(),accessory=model.getObjectByName(index===2?'cuoricino':'diavolina')
    let projected
    if(accessory?.visible){
     accessory.getWorldPosition(point).project(shot.camera)
     projected=point.toArray()
    }
    list.push({i:index,model:model.name,t:f/30,x,z,yaw:b.rotation.y,dealing:deal,
     shift:b.position.length(),marker:ticket.visible,projected,portrait,calls:renderer.info.render.calls,
     triangles:renderer.info.render.triangles,maps:renderer.info.memory.textures,
     image:canvas.toDataURL('image/png').split(',')[1]})
   }
   return list
  }
  return Object.keys(models).filter(n=>/^cliente[0-5]$/.test(n)).sort()
 })
 const rows=[]
 assert.deepEqual(cast,Array.from({length:6},(_,i)=>'cliente'+i))
 async function capture(w,h,i,deal,portrait){
  const frames=await page.evaluate(args=>window.prova(...args),[i,w,h,deal,portrait])
  for(const [j,{image,...frame}] of frames.entries()){
   const name=[portrait?'dettaglio':w,deal||'incontro',i,j].join('-')
   await writeFile(join(output,name+'.png'),Buffer.from(image,'base64'))
   rows.push({...frame,name})
  }
  if(deal){
   assert.ok(frames.some(f=>f.shift>6.55))
   assert.ok(frames.at(-1).shift<.04)
  }
  if(portrait&&[2,3].includes(i))assert.ok(frames.some(f=>f.projected?.every(n=>Math.abs(n)<1)))
 }
 for(let i=0;i<6;i++)await capture(768,512,i,null,true)
 for(const [w,h] of [[844,390],[390,844]]){
  await page.setViewportSize({width:w,height:h})
  for(let i=0;i<6;i++)await capture(w,h,i,null,false)
  await capture(w,h,0,w>h?'sold':'rejected',false)
 }
 assert.deepEqual(errors,[])
 await writeFile(join(output,'risultati.json'),JSON.stringify({cast,version:edge.version(),rows},null,2))
 console.log(rows.length,'fotogrammi. Modelli',cast,output)
}finally{
 await edge?.close()
 await server.close()
}

