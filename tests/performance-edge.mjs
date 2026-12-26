// Run with the existing Vite server: node tests/performance-edge.mjs > /tmp/pitio-profile.json
// Optional: FRAMES=120 RESOLUTIONS=844x390,390x844 MODES=quality,performance
// SHADOW_RADII=0,11 compares the baseline against an experimental actor radius.
// The production 3D renderer, shadows and CRT run together. This excludes
// HTML overlays, audio, input and networking. A touch viewport is not a phone GPU.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const root=process.env.VITE_URL||'http://127.0.0.1:5194/'
const frames=Number(process.env.FRAMES||72)
const sizes=(process.env.RESOLUTIONS||'844x390,390x844,1280x720').split(',')
const modes=(process.env.MODES||'quality,performance').split(',')
const scenes=(process.env.SCENES||'imbarco,cabina,garage,torcia,sole,piazza').split(',')
const dpr=Number(process.env.DPR||2)
const radii=(process.env.SHADOW_RADII||'0').split(',').map(Number)
assert.ok(Number.isInteger(frames)&&frames>=12)
const browser=await chromium.launch({channel:'msedge',headless:true})
const report={edge:browser.version(),frames,scenes,measurements:[]}
try{
 for(const size of sizes){
  const [width,height]=size.split('x').map(Number)
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:dpr})
  const devtools=await p.context().newCDPSession(p)
  const errors=[]
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('pageerror',err=>errors.push(err.message))
  await p.route(root,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name=viewport content="width=device-width, initial-scale=1"><body style="margin:0;overflow:hidden"><canvas style="position:fixed;inset:0;width:100vw;height:100vh"></canvas>'}))
  await p.goto(root)
  const cfg=await p.evaluate(async()=>{
   const {T,loadModels,Game,levels,playfield,cinema,video}=await import('/tests/view.js')
   const {displayBudget}=await import('/src/performance.js')
   const f=new FontFace('Barlow Condensed','url(/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2)',{weight:'700'})
   document.fonts.add(f)
   const canvas=document.querySelector('canvas')
   const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
   const gl=renderer.getContext(),gpu=gl.getExtension('WEBGL_debug_renderer_info')
   const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
   const {info}=renderer
   // Three normally resets on each pass. Reset only once before drawing
   // the world so the final full-screen quad doesn't hide the scene cost.
   info.autoReset=false
   const MiB=x=>Math.round(x/104857.6)/10
   // Track live buffer and immutable texture allocation requests. This is
   // payload size only: excludes driver overhead, backbuffers and padding.
   const allocations=new WeakMap()
   const bytes={buffer:0,texture:0}
   const charge=(key,kind,size)=>{
    if(!key)return
    bytes[kind]+=size-(allocations.get(key)||0)
    allocations.set(key,size)
   }
   const monitor=(name,after)=>{
    const original=gl[name].bind(gl)
    gl[name]=(...args)=>{const result=original(...args);after(...args);return result}
   }
   monitor('bufferData',(target,data,usage,offset=0,length)=>{
    if(target!==gl.ARRAY_BUFFER&&target!==gl.ELEMENT_ARRAY_BUFFER)return
    const key=gl.getParameter(target===gl.ARRAY_BUFFER?gl.ARRAY_BUFFER_BINDING:gl.ELEMENT_ARRAY_BUFFER_BINDING)
    const bpe=data.BYTES_PER_ELEMENT||1
    charge(key,'buffer',typeof data==='number'?data:length?length*bpe:data.byteLength-offset*bpe)
   })
   const byteSize=new Map([[gl.R8,1],[gl.RG8,2],[gl.RGB8,3],[gl.SRGB8,3],[gl.RGBA8,4],[gl.SRGB8_ALPHA8,4],
    [gl.R16F,2],[gl.RG16F,4],[gl.RG32F,8],[gl.RGBA16F,8],[gl.RGBA32F,16],[gl.DEPTH_COMPONENT16,2],[gl.DEPTH_COMPONENT24,3],[gl.DEPTH_COMPONENT32F,4],[gl.DEPTH24_STENCIL8,4]])
   const unknownFormats=new Set()
   monitor('texStorage2D',(target,levels,format,w,h)=>{
    if(target!==gl.TEXTURE_2D)return
    if(!byteSize.has(format)){unknownFormats.add(format);return}
    let pixels=0
    for(let i=0;i<levels;i++)pixels+=Math.max(1,w>>i)*Math.max(1,h>>i)
    charge(gl.getParameter(gl.TEXTURE_BINDING_2D),'texture',pixels*byteSize.get(format))
   })
   monitor('deleteBuffer',key=>charge(key,'buffer',0))
   monitor('deleteTexture',key=>charge(key,'texture',0))

   await Promise.all([loadModels(),document.fonts.load('700 18px "Barlow Condensed"')])
   const budget=displayBudget()
   const field=playfield(),intro=cinema(),draw=video(renderer),game=new Game(levels)
   const setup={
    imbarco:[-1,0,0,37],cabina:[0,0,0,240],garage:[1,0,6,784],
    torcia:[1,0,6,784],sole:[2,0,6,1915],piazza:[3,.5,4,2891]
   }
   const width=innerWidth,height=innerHeight,aspect=width/height
   const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
   let shadowCalls=0,worldSize=null,collect=false,queries=[]
   const shadow=renderer.shadowMap.render.bind(renderer.shadowMap)
   renderer.shadowMap.render=(...args)=>{
    const before=info.render.calls
    shadow(...args)
    shadowCalls+=info.render.calls-before
   }
   const render=renderer.render.bind(renderer)
   renderer.render=(...args)=>{
    const target=renderer.getRenderTarget()
    if(target)worldSize=target.width+'x'+target.height
    const q=timer&&collect&&gl.createQuery()
    if(q)gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
    render(...args)
    if(q){gl.endQuery(timer.TIME_ELAPSED_EXT);queries.push([target?'world':'panel',q])}
   }
   const round=x=>Math.round(x*100)/100
   const mean=a=>a.length?round(a.reduce((sum,n)=>sum+n,0)/a.length):null
   const p95=a=>round([...a].sort((a,b)=>a-b)[Math.ceil(.95*a.length)-1])
   window.sceneTrial=async(name,mode,num,radius)=>{
    const [level,x,z,t0]=setup[name]
    budget.setMode(mode)
    const ratio=budget.ratio(devicePixelRatio,width,height)
    renderer.setPixelRatio(ratio)
    renderer.setSize(width,height,false)
    if(innerWidth!==width||innerHeight!==height||canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio)){
     throw Error('Variazione inattesa delle dimensioni della viewport o del buffer')
    }
    game.regroup(Math.max(level,0),x,z)
    game.s.phase=level===3?'market':'ship'
    game.s.light=name==='torcia'
    const cpu=[],intervals=[],calls=[],triangles=[],shadows=[],times={world:[],panel:[]}
    const suppressed=[]
    const frame=j=>{
     const seconds=t0+j/60
     game.s.time=seconds
     const shot=level<0?intro(aspect,seconds,'intro',seconds):
      field(aspect,seconds,game,false,0,{yaw:Math.sin(j*.051)*.068,pitch:.175},budget.lightweight)
     if(j===0&&radius>0&&!suppressed.length&&level>=0){
      // A local, static camera trial only. Keep the contact discs intact.
      const here=new T.Vector3(x,0,z),point=new T.Vector3()
      shot.scene.traverseVisible(actor=>{
       if(!actor.pose||actor.getWorldPosition(point).distanceToSquared(here)<radius*radius)return
       actor.traverse(o=>{if(o.isMesh&&o.castShadow){suppressed.push(o);o.castShadow=false}})
      })
     }
     info.reset();shadowCalls=0
     draw(shot,seconds,.76)
    }
    for(let j=0;j<20;j++){await raf();frame(j)}
    if(timer)gl.getParameter(timer.GPU_DISJOINT_EXT)
    let previous=await raf()
    for(let j=0;j<num;j++){
     collect=j%3===0
     const start=performance.now()
     frame(j)
     cpu.push(performance.now()-start)
     calls.push(info.render.calls);triangles.push(info.render.triangles);shadows.push(shadowCalls)
     const now=await raf()
     intervals.push(now-previous)
     previous=now
    }
    collect=false
    const disjoint=timer&&gl.getParameter(timer.GPU_DISJOINT_EXT)
    for(const [pass,q] of queries){
     if(!disjoint&&gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){
      times[pass].push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
     }
     gl.deleteQuery(q)
    }
    queries=[]
    if(gl.getError()!==gl.NO_ERROR)throw Error('Errore WebGL in '+name)
    for(const mesh of suppressed)mesh.castShadow=true
    return {scene:name,mode,lightweight:budget.lightweight,experimentalShadowRadius:radius||null,buffer:canvas.width+'x'+canvas.height,world:worldSize,
     fps:round(num*1000/intervals.reduce((a,b)=>a+b)),frameP95:p95(intervals),cpuSubmitMs:mean(cpu),
     worldGPUms:mean(times.world),panelGPUms:mean(times.panel),gpuSamples:times.world.length,
     calls:mean(calls),shadowCalls:mean(shadows),triangles:Math.round(mean(triangles)),
     ...info.memory,programs:info.programs.length,bufferMiB:MiB(bytes.buffer),textureMiB:MiB(bytes.texture),
     unknownFormats:[...unknownFormats]}
   }
   return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,
    gpu:gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),timer:!!timer}
  })
  assert.deepEqual([cfg.width,cfg.height,cfg.dpr],[width,height,dpr])
  if(!report.gpu)report.gpu=cfg.gpu
  for(const name of scenes)for(const mode of modes)for(const radius of radii){
   const trial=await p.evaluate(args=>window.sceneTrial(...args),[name,mode,frames,radius])
   const heap=await devtools.send('Runtime.getHeapUsage')
   const jsHeapMiB=Math.round(heap.usedSize/104857.6)/10
   const externalMiB=Math.round(heap.backingStorageSize/104857.6)/10
   assert.equal(trial.unknownFormats.length,0,'Nuovo formato texture da contabilizzare '+trial.unknownFormats.map(x=>x.toString(16)).join(','))
   assert.ok(trial.calls>2&&trial.triangles>1000,'Scena non renderizzata')
   assert.equal(errors.length,0,errors.join('\n'))
   report.measurements.push({size,dpr,...trial,jsHeapMiB,externalMiB})
   console.error(size,mode,name,radius||'game',trial.fps+' fps',trial.calls+' draw',trial.shadowCalls+' ombre',trial.worldGPUms,trial.panelGPUms)
  }
  await p.close()
 }
 console.log(JSON.stringify(report,null,2))
}finally{await browser.close()}
