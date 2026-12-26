// Prove mobili con la stessa regia, interfaccia e postproduzione della partita.
// Le sole sonde esistono nella build di prova in memoria, mai in produzione.
// node tests/regia-v2.mjs prove
// PRIMO=1 SCALDA=74 SCENE=menu@0,1.8,5,21.5,55 node tests/regia-v2.mjs primo
// RECOVERY=1 SCENE=menu@3,5.9,55.2,Linosa@4.7,Lampedusa@4.7 node tests/regia-v2.mjs ripresa
// CONFRONTA=/percorso/introduzione-precedente.js PERF=24 node tests/regia-v2.mjs confronto
// PERF=48 SCENE=menu@3,5.9,21.5,26.6,39.3,44.1,Linosa@4 node tests/regia-v2.mjs carico
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
const tag=process.argv[2]||'conferma'
assert.match(tag,/^[a-zA-Z0-9_-]+$/)
const destination=resolve('output/playwright/regia-v2',tag)
const temp=resolve('output/regia-v2')
const frames=Number(process.env.PERF||0)
assert.ok(Number.isInteger(frames)&&frames>=0)
const recovery=!!process.env.RECOVERY
if(recovery)assert.equal(frames,0,'Prove del contesto separate dalle misure dei tempi')
const dpr=Number(process.env.DPR||2)
const samples=(process.env.SCENE||'menu@3,menu@35,1.8,4,5.9,8.5,11.3,14,16.3,19,21.5,24.8,26.6,29,30.5,32.4,34.6,37,38.8,39.3,41.6,43.2,44.1,45.4,47.6,50,51.7,53.35,55.2,58,Linosa@1,Linosa@4.7,Lampedusa@1,Lampedusa@4.7').split(',').map(s=>{
 const [mode,val]=s.includes('@')?s.split('@'):['intro',s]
 assert.ok(['menu','intro','Linosa','Lampedusa'].includes(mode)&&Number.isFinite(+val))
 const key=mode==='menu'?'titolo':mode==='intro'?'molo':mode.toLowerCase()
 return {mode,time:+val,name:key+'-'+val}
})
const sizes=(process.env.MISURE||'844x390,390x844').split(',').map(pair=>{
 const [width,height]=pair.split('x').map(Number)
 assert.ok(width>0&&height>0)
 return {width,height}
})
const pair=process.env.CONFRONTA?await readFile(process.env.CONFRONTA,'utf8'):null
const injection=`
 renderer.info.autoReset=false
 const regGl=renderer.getContext()
 const regTimer=regGl.getExtension('EXT_disjoint_timer_query_webgl2')
 let regPasses=0,regShadows=0
 const baseRender=renderer.render.bind(renderer)
 renderer.render=(...args)=>{regPasses++;return baseRender(...args)}
 const baseShadow=renderer.shadowMap.render.bind(renderer.shadowMap)
 renderer.shadowMap.render=(...args)=>{
  const before=renderer.info.render.calls
  baseShadow(...args)
  regShadows+=renderer.info.render.calls-before
 }
 const versions=typeof cinemaRef==='function'?[view,cinemaRef()]:[view]
 window.inquadra=(m,s,version=0)=>{
  if(state.mode!==m)mode(m)
  state.elapsed=s
  if(m!=='menu')filmFrame()
  const shot=versions[version](innerWidth/innerHeight,s+3,m,s)
  renderer.info.reset()
  regPasses=regShadows=0
  draw(shot,s+3,.76)
  // Il ciclo di prova sostituisce update(). La copertina lascia spazio al primo frame.
  document.getElementById('boarding')?.remove()
  window.ripresa=shot
  const {render,memory,programs}=renderer.info
  const code=regGl.getError()
  if(code)throw Error('WebGL '+code+' · '+m+' '+s)
  return {nome:shot.camera.name,triangoli:render.triangles,disegni:render.calls,ombre:regShadows,passaggi:regPasses,
   texture:memory.textures,geometrie:memory.geometries,programmi:programs.length}
 }
 window.primo=async(m,s)=>{
  const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  await raf()
  const begin=performance.now(),frame=window.inquadra(m,s)
  const cpu=performance.now()-begin
  regGl.readPixels(0,0,1,1,regGl.RGBA,regGl.UNSIGNED_BYTE,new Uint8Array(4))
  const sync=performance.now()-begin
  await raf()
  frame.primo={cpu:+cpu.toFixed(2),sync:+sync.toFixed(2)}
  return frame
 }
 window.luna=()=>{
  const {scene,camera}=window.ripresa
  let axis
  scene.traverseVisible(o=>{if(o.material?.uniforms?.moon)axis=o.material.uniforms.moon.value})
  const lengths=[],point=axis.clone().applyQuaternion(camera.quaternion.clone().invert())
  const right=point.clone().set(0,1,0).cross(point).normalize()
  const up=point.clone().cross(right)
  const ray=point.clone(),p=point.clone().applyMatrix4(camera.projectionMatrix)
  const px=(p.x+1)*innerWidth/2,py=(1-p.y)*innerHeight/2
  for(let i=0;i<32;i++){
   const angle=Math.PI*i/16
   ray.copy(point).addScaledVector(right,.042*Math.cos(angle)).addScaledVector(up,.042*Math.sin(angle))
   ray.applyMatrix4(camera.projectionMatrix)
   lengths.push(Math.hypot((ray.x-p.x)*innerWidth/2,(ray.y-p.y)*innerHeight/2))
  }
  const r=Math.max(...lengths)
  function distance(selector){
   const node=document.querySelector(selector)
   const b=node.getBoundingClientRect(),m=new DOMMatrix(getComputedStyle(node).transform).inverse()
   const v=new DOMPoint(px-b.left-b.width/2,py-b.top-b.height/2,0,0).matrixTransform(m)
   return Math.hypot(Math.max(0,Math.abs(v.x)-node.offsetWidth/2),Math.max(0,Math.abs(v.y)-node.offsetHeight/2))-r
  }
  return {x:px,y:py,r,strumenti:distance('#tools'),titolo:distance('#brand'),
   bordi:Math.min(px,py,innerWidth-px,innerHeight-py)-r}
 }
 window.assetto=(m,s)=>{
  const {scene,camera,light}=window.ripresa
  let ferry=false,water=null,boat=false,shore=null,wings=false
  scene.traverseVisible(o=>{
   if(o.name==='nave')ferry=true
   if(o.name==='Motopesca')boat=true
   if(o.name==='Gabbiani')wings=true
   if(o.name==='linosa'||o.name==='lampedusa')shore=o.name
   if(o.isReflector){
    const target=o.getRenderTarget()
    water={width:target.width,height:target.height}
   }
  })
  let margin=null
  if(m==='Lampedusa'&&s>=2.7){
   margin=1
   // Estremi del murale sul modello Blender, parete inclusa.
   for(const x of [-40,-4])for(const y of [0,4.92]){
    const p=camera.position.clone().set(x,y,-89.48).project(camera)
    margin=Math.min(margin,(1-Math.abs(p.x))/2,(1-Math.abs(p.y))/2)
   }
  }
  return {ferry,water,boat,shore,wings,margin,staticShadow:light?.shadow.autoUpdate===false&&!!light.shadow.map}
 }
 window.ripristino=async(m,s)=>{
  const canvas=renderer.domElement,ext=regGl.getExtension('WEBGL_lose_context')
  if(!ext)throw Error('Ripristino WebGL non simulabile')
  function pixels(){
   window.inquadra(m,s)
   const {width:w,height:h}=canvas
   const frame=new Uint8Array(w*h*4)
   regGl.readPixels(0,0,w,h,regGl.RGBA,regGl.UNSIGNED_BYTE,frame)
   return frame
  }
  const listen=event=>new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Timeout di '+event)),4000)
   canvas.addEventListener(event,()=>{clearTimeout(timer);resolve()},{once:true})
  })
  const before=pixels(),lost=listen('webglcontextlost')
  ext.loseContext();await lost
  if(document.querySelector('#displayLost').hidden)throw Error('Manca avviso di perdita della grafica')
  await new Promise(resolve=>requestAnimationFrame(resolve))
  const restored=listen('webglcontextrestored')
  ext.restoreContext();await restored
  renderer.info.autoReset=false
  if(!document.querySelector('#displayLost').hidden)throw Error('Avviso rimasto a schermo')
  const after=pixels()
  if(before.length!==after.length)throw Error('Dimensione cambiata al ripristino')
  let gap=0,live=0
  for(let i=0;i<before.length;i+=4){
   gap+=Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2])
   if(after[i]+after[i+1]+after[i+2]>56)live++
  }
  return {error:gap/(before.length*.75),visible:live*4/after.length}
 }
 window.dati=()=>{
  const regGpu=regGl.getExtension('WEBGL_debug_renderer_info')
  return {gpu:regGpu?regGl.getParameter(regGpu.UNMASKED_RENDERER_WEBGL):'ND',dpr:renderer.getPixelRatio()}
 }
 window.rigenera=()=>{resize();return document.fonts.ready.then(()=>true)}
 window.costo=async(m,s,n)=>{
  const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  const media=a=>a.length?Number((a.reduce((x,y)=>x+y)/a.length).toFixed(3)):null
  const pct=(a,q)=>a.length?Number([...a].sort((x,y)=>x-y)[Math.floor(a.length*q)].toFixed(3)):null
  const trials=versions.map(()=>({count:null,cpu:[],delta:[],gpu:[],queries:[]}))
  // Alterna l'ordine AB/BA per attenuare gli effetti di carico e frequenza.
  const order=i=>trials.length===1?[0]:i%2?[1,0]:[0,1]
  for(let i=0;i<6;i++)for(const j of order(i)){
   await raf();window.inquadra(m,s+i/300,j)
  }
  if(regTimer)regGl.getParameter(regTimer.GPU_DISJOINT_EXT)
  let last=await raf()
  for(let i=0;i<n;i++)for(const j of order(i)){
   const trial=trials[j]
   const query=regTimer&&regGl.createQuery()
   if(query)regGl.beginQuery(regTimer.TIME_ELAPSED_EXT,query)
   const start=performance.now()
   trial.count=window.inquadra(m,s+i/(n*3),j)
   trial.cpu.push(performance.now()-start)
   if(query){regGl.endQuery(regTimer.TIME_ELAPSED_EXT);trial.queries.push(query)}
   const now=await raf()
   trial.delta.push(now-last);last=now
  }
  if(regTimer){
   await raf();await raf()
   const disjoint=regGl.getParameter(regTimer.GPU_DISJOINT_EXT)
   for(const trial of trials)for(const q of trial.queries){
    if(!disjoint&&regGl.getQueryParameter(q,regGl.QUERY_RESULT_AVAILABLE))trial.gpu.push(regGl.getQueryParameter(q,regGl.QUERY_RESULT)/1e6)
    regGl.deleteQuery(q)
   }
  }
  const [candidate,prior]=trials.map(({count,cpu,gpu,delta})=>({...count,cpu:media(cpu),gpu:media(gpu),
   cpu50:pct(cpu,.5),gpu50:pct(gpu,.5),gpu95:pct(gpu,.95),misure:gpu.length,fps:Math.round(1000/media(delta))}))
  return {...candidate,prior}
 }
`
const base=process.env.REGIA_BASE?await readFile(process.env.REGIA_BASE,'utf8'):null
await mkdir(destination,{recursive:true})
const server=await createServer({configFile:false,cacheDir:join(temp,'.vite'),logLevel:'error',
 server:{host:'127.0.0.1',port:5293,strictPort:true,hmr:false,watch:null},plugins:[{
  name:'regia-v2',enforce:'pre',transform(src,id){
   if(pair&&id.endsWith('/src/intro.js?regia-reference'))return pair
   if(base&&id.endsWith('/src/intro.js'))return base
   if(!id.endsWith('/src/main.js'))return
   if(!src.includes('renderer.setAnimationLoop(update)'))throw Error('Verificare il punto di osservazione in main.js')
   if(pair)src="import {cinema as cinemaRef} from './intro.js?regia-reference'\n"+src
   return src.replace('renderer.setAnimationLoop(update)',injection)
  }
 }]})
let browser
try{
 await server.listen()
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 const errors=[]
 const p=await browser.newPage({viewport:sizes[0],isMobile:true,hasTouch:true,deviceScaleFactor:dpr,serviceWorkers:'block'})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(process.env.VERBOSE&&m.type()!=='debug')console.warn(m.type(),m.text().slice(0,350))})
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',r=>new URL(r.request().url()).host==='127.0.0.1:5293'?r.continue():r.abort())
 await p.addInitScript(()=>localStorage.setItem('pitio.mute','true'))
 await p.goto('http://127.0.0.1:5293/')
 await p.waitForFunction(()=>window.inquadra&&window.dati)
 const data={edge:browser.version(),frames,dpr,measurements:[]}
 for(const size of sizes){
  await p.setViewportSize(size)
  await p.evaluate(()=>window.rigenera())
  data.render=await p.evaluate(()=>window.dati())
  if(process.env.SCALDA&&!data.warm){
   data.warm=await p.evaluate(async frames=>{
    const report=[]
    for(let i=0;i<frames;i++)report.push(await window.primo('menu',i/60))
    return report
   },+process.env.SCALDA)
  }
  for(const sample of samples){
   const value=await p.evaluate(([sample,frames,first])=>frames?window.costo(sample.mode,sample.time,frames):
    first?window.primo(sample.mode,sample.time):window.inquadra(sample.mode,sample.time),[sample,frames,!!process.env.PRIMO])
   if(!frames&&sample.mode==='menu')value.luna=await p.evaluate(()=>window.luna())
   if(recovery){
    value.restore=await p.evaluate(({mode,time})=>window.ripristino(mode,time),sample)
    assert.ok(value.restore.error<.5&&value.restore.visible>.15,'Ripristino '+sample.name+' '+JSON.stringify(value.restore))
   }
   if(!frames&&!base){
    const info=value.set=await p.evaluate(({mode,time})=>window.assetto(mode,time),sample)
    const stop=['Linosa','Lampedusa'].includes(sample.mode),close=stop&&sample.time>=2.7
    const action=sample.mode==='intro'&&sample.time>=5&&sample.time<57
    assert.equal(info.wings,stop)
    assert.equal(info.shore,stop?sample.mode.toLowerCase():null)
    assert.equal(info.ferry,!action&&!close)
    assert.equal(info.boat,action&&!!info.water)
    assert.equal(info.staticShadow,close)
    if(info.margin!==null)assert.ok(info.margin>.03,'Murale troppo vicino al bordo')
    if(info.water){
     assert.ok(info.water.width*info.water.height<=576*320)
     assert.equal(info.water.width<info.water.height,size.width/size.height<=.94)
    }
   }
   data.measurements.push({...size,...sample,...value})
   assert.ok(value.disegni>3&&value.triangoli>0)
   if(pair&&frames)assert.equal(value.prior?.nome,value.nome,'Le due versioni devono inquadrare lo stesso soggetto')
   if(!frames&&!process.env.SENZAFOTO)await p.screenshot({path:join(destination,sample.name+'-'+size.width+'.png'),scale:'css'})
  }
 }
 await writeFile(join(destination,'misure.json'),JSON.stringify(data,null,2))
 console.log('Edge '+data.edge,JSON.stringify({dpr,frames,scene:samples.length,misure:sizes,render:data.render}))
 assert.deepEqual(errors,[])
 const overlaps=data.measurements.filter(o=>o.luna&&Math.min(o.luna.strumenti,o.luna.titolo,o.luna.bordi)<0)
 assert.deepEqual(overlaps.map(o=>[o.width,o.height,o.time]),[],'La luna è coperta da titolo, strumenti o margini')
}finally{
 await browser?.close()
 await server.close()
}
