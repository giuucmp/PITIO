// node tests/clienti-modelli-parlato-edge.mjs
// Decodifica locale delle frasi della piazza e posa sui modelli distribuiti.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright-core'

const edge=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
try{
 const page=await edge.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[],origin='https://clienti-pitio.invalid'
 page.on('pageerror',err=>errors.push(err.message))
 await page.route('**/*',route=>{
  const {origin:host,pathname}=new URL(route.request().url())
  if(host!==origin)return route.abort()
  if(pathname==='/')return route.fulfill({contentType:'text/html',body:
   '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})
  if(pathname==='/clienti.glb')return route.fulfill({path:process.env.PITIO_CLIENTI_GLB||
    fileURLToPath(new URL('../public/models/clienti.glb',import.meta.url))})
  if(/^\/voices\/cliente[0-5]-[\w]+\.mp3$/.test(pathname)){
   return route.fulfill({path:fileURLToPath(new URL('../public'+pathname,import.meta.url))})
  }
  if(!/^\/(src|node_modules\/three)\/.*\.js$/.test(pathname))return route.abort()
  return route.fulfill({path:fileURLToPath(new URL('..'+pathname,import.meta.url))})
 })
 await page.goto(origin)
 const report=await page.evaluate(async()=>{
  const T=await import('three')
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  const {actor,models}=await import('/src/graphics.js')
  const {marketLines}=await import('/src/market-characters.js')
  const {cueActor}=await import('/src/actor-voice.js')
  const {scene}=await new GLTFLoader().loadAsync('/clienti.glb')
  const camera=new T.PerspectiveCamera(),group=new T.Group(),p=new T.Vector3()
  camera.position.set(0,1.52,3)
  camera.updateMatrixWorld()
  const cast=scene.children.map(model=>{
   const id=model.name
   models[id]=model
   const body=actor(group,id,0,0),head=body.getObjectByName(id+'_testa')
   if(id==='cliente4')body.scale.setScalar(.87)
   body.pose(0,false)
   // Misuriamo la posizione reale sotto il labbro, in coordinate locali,
   // così un cenno del capo non può essere scambiato per una sillaba.
   const positions=head.geometry.attributes.position
   const target=new T.Vector3(0,.034,.096)
   let closest=-1,distance=Infinity
   for(let i=0;i<positions.count;i++){
    const gap=p.fromBufferAttribute(positions,i).distanceToSquared(target)
    if(gap<distance){closest=i;distance=gap}
   }
   const rest=head.getVertexPosition(closest,p).y
   return {id,body,opening:()=>rest-head.getVertexPosition(closest,p).y}
  })
  const context=new OfflineAudioContext(1,1,44100),clock={currentTime:0}
  const results=[]
  for(const key of Object.keys(marketLines)){
   const [id]=key.split('-')
   const speaker=cast.find(c=>c.id===id)
   const data=await fetch('/voices/'+key+'.mp3')
   const buffer=await context.decodeAudioData(await data.arrayBuffer())
   const start=clock.currentTime+.073
   cueActor(id,buffer,clock,start)
   speaker.body.speakLine(camera)
   const before=speaker.opening(),signal=buffer.getChannelData(0)
   const radius=Math.round(buffer.sampleRate*.02)
   let opened=0,others=0,quiet=0,closed=0,loud=0,active=0
   for(let f=0;f<=Math.ceil(buffer.duration*30)+1;f++){
    clock.currentTime=start+f/30
    for(const c of cast){
     c.body.pose(clock.currentTime,false)
     c.body.speakLine(camera)
     if(c===speaker)opened=Math.max(opened,c.opening())
     else others=Math.max(others,Math.abs(c.opening()))
    }
    // Confronto indipendente con l'energia dell'MP3 attorno al fotogramma.
    const mid=Math.round(f/30*buffer.sampleRate)
    if(mid<radius||mid+radius>=signal.length)continue
    let power=0
    for(let j=mid-radius;j<mid+radius;j++)power+=signal[j]**2
    const rms=Math.sqrt(power/(2*radius))
    if(rms<.001){quiet++;if(speaker.opening()<.001)closed++}
    if(rms>.055){loud++;if(speaker.opening()>.002)active++}
   }
   results.push({key,id,before,opened,others,after:speaker.opening(),quiet,closed,loud,active})
  }
  cueActor()
  return results
 })
 assert.deepEqual(errors,[])
 assert.equal(report.length,37)
 assert.equal(new Set(report.map(line=>line.id)).size,6)
 for(const {key,before,opened,others,after} of report){
  assert.equal(others,0,key+' fa parlare anche un altro cliente')
  assert.equal(before,0,key+' inizia con la bocca aperta')
  assert.ok(opened>.003&&opened<.009,key+' apertura di '+opened+' m')
  assert.equal(after,0,key+' non richiude la bocca')
 }
 const openings=report.map(line=>line.opened*1000)
 const sum=k=>report.reduce((s,line)=>s+line[k],0)
 console.log('Fotogrammi a riposo',sum('closed'),'su',sum('quiet'),', in voce',sum('active'),'su',sum('loud'))
 assert.ok(sum('quiet')>30&&sum('closed')/sum('quiet')>.88,'le pause della voce non coincidono con la bocca chiusa')
 assert.ok(sum('loud')>100&&sum('active')/sum('loud')>.83,'il parlato non coincide con la bocca aperta')
 console.log(edge.version(),report.length,'frasi su sei clienti. Apertura massima in mm',
  Math.min(...openings).toFixed(2),Math.max(...openings).toFixed(2))
}finally{await edge.close()}
