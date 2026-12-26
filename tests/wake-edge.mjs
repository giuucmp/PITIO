// node tests/wake-edge.mjs [serie] [passerella,luna,poppa] [verticale] [leggero] [moto] [profilo] [ambiti] [gioco]
// Con "film" e FFmpeg produce anche tre secondi a 30 Hz per inquadratura.
// "compatto" usa 568 × 320, "senzaCRT" disattiva la maschera video.
// "ripristino" aggiunto a "gioco" prova anche la perdita del contesto WebGL.
// Mantiene la camera della partita, il CRT e il movimento della nave. Usa
// l'ora di simulazione anche per la grana, così le inquadrature sono ripetibili.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'

const [tag='verifica',filter='',...options]=process.argv.slice(2)
assert.match(tag,/^[a-zA-Z0-9_-]+$/)
const folder=join('output/playwright/mare-v2',tag),results='output/mare-v2'
const vertical=options.includes('verticale'),crt=options.includes('senzaCRT')?0:.76
const [long,short]=options.includes('compatto')?[568,320]:[844,390]
const viewport=vertical?{width:short,height:long}:{width:long,height:short}
const low=options.includes('leggero')
const port=5280,url='http://127.0.0.1:'+port+'/'
// X, Z, mira X e Z, inclinazione, istante e zoom facoltativo.
const views={
 passerella:[4,9,22,9,.092,100],sole:[0,6,0,-6,.13,100],
 luna:[6,-10,vertical?1.45:.66,-19,.062,580],sciabordo:[8,10,9,26,.22,720],
 poppa:[-52,6,-82,0,.142,720],prua:[51,7,82,12,.14,720],
 bordo:[-20,-10,-15,-20,.4,840],battagliola:[-26,11,-23,18,.4,872,1],
 ondaPrua:[53,3,68,4,.38,720,1],fanale:[-48,-1.8,-54,-2,.013,720],
 acqua:[8,-11,6,-20,.14,720,1],eliche:[-53,4,-83,1,.28,720,1],
 teleobiettivo:[8,-11,5,-20,.216,720,3],sciaZoom:[-53,4,-83,1,.27,720,3],
 senzaLuna:[-2,11,0,22,.135,850,1],
 linosaLontana:[27,10,vertical?40:48,26,.055,1650],
 linosaVicina:[27,10,vertical?40:48,26,.055,1850],linosa:[-4,8,-3,14,.042,1965],
 sosta:[-53,4,-83,1,.28,1965,1],
 ripartenza:[-44,10,-55,26,.12,2100],
 alba:[0,6,0,-6,.13,2600],aurora:[6,-10,vertical?1.45:.66,-19,.054,2260],
 giorno:[-21,-10,-21,-19,.083,2499],
 lampedusaLontana:[29,-10,vertical?37:33,-30,.04,2590],
 lampedusa:[33,-10,42,-28,.036,2770],
 porto:[6,-10,8,-30,.01,2781],molo:[-9,-11,-10,-26,.095,2802],
}
const selected=filter?filter.split(',').map(name=>[name,views[name]]):Object.entries(views)
assert.ok(selected.length>0)
for(const [name,args] of selected)assert.ok(args,'Inquadratura sconosciuta '+name)
const movie=join(results,tag+'.mp4')
if(options.includes('film'))assert.ok(!existsSync(movie),'Scegli una serie nuova per evitare di sovrascrivere '+movie)
await mkdir(folder,{recursive:true})
await mkdir(results,{recursive:true})
const server=await createServer({configFile:false,cacheDir:join(results,'.vite'),
 server:{port,host:'127.0.0.1',strictPort:true,hmr:false,watch:null}})
let browser,encoder
try{
 await server.listen()
 browser=await chromium.launch({channel:'msedge',headless:true})
 const errors=[]
 const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:low?2:1.5})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
 page.on('pageerror',err=>errors.push(err.message))
 // L'importazione dello stile delle cartoline carica il client Vite.
 // Come in postcards.mjs la prova non usa l'aggiornamento a caldo.
 await page.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:
  '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;overflow:hidden"><canvas style="position:fixed;inset:0;width:100vw;height:100vh"></canvas>'}))
 await page.goto(url)
 const gpu=await page.evaluate(async({low,crt})=>{
  const {T,loadModels,Game,levels,playfield,video}=await import('/tests/view.js')
  const {displayBudget}=await import('/src/performance.js')
  const font=new FontFace('Barlow Condensed','url(/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2)',{weight:'700'})
  document.fonts.add(font)
  await Promise.all([loadModels(),font.load()])
  const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
  const {info}=renderer,gl=renderer.getContext(),post=video(renderer),game=new Game(levels),view=playfield()
  const draw=(shot,t,strength)=>post(shot,t,crt?strength:0)
  const gpu=gl.getExtension('WEBGL_debug_renderer_info'),timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  info.autoReset=false
  const budget=displayBudget(low?'performance':'quality')
  renderer.setPixelRatio(budget.ratio(devicePixelRatio,innerWidth,innerHeight))
  renderer.setSize(innerWidth,innerHeight,false)
  const aspect=innerWidth/innerHeight
  const pixels=new Uint8Array(4*canvas.width*canvas.height)
  window.take=async([x,z,tx,tz,pitch,t,zoom=0])=>{
   const yaw=Math.atan2(tx-x,z-tz)
   if(!game.nav[2].open(x,z))throw Error('Posizione non raggiungibile sulla coperta')
   game.regroup(2,x,z);game.s.time=t
   for(const h of game.s.heroes)if(h!==game.player)h.level=1
   let frame,loaded
   T.DefaultLoadingManager.onStart=()=>{loaded=new Promise(done=>{T.DefaultLoadingManager.onLoad=done})}
   for(let j=7;j>=0;j--)frame=view(aspect,t-j*.17,game,false,0,{yaw,pitch},low,zoom)
   if(loaded)await loaded
   const sea=frame.scene.getObjectByName('Mare dalla coperta')
   if(!sea?.visible||!sea.isMesh)throw Error('Superficie del mare assente')
   window.frameAt=j=>{
    const now=game.s.time=t+j/30
    draw(view(aspect,now,game,false,0,{yaw,pitch},low,zoom),now,.76)
    return canvas.toDataURL('image/jpeg',.965).split(',')[1]
   }
   info.reset()
   draw(frame,t,.76)
   if(gl.getError()!==gl.NO_ERROR)throw Error('Errore WebGL')
   gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   let sum=0
   for(let j=0;j<pixels.length;j+=4)sum+=pixels[j]*.21+pixels[j+1]*.72+pixels[j+2]*.07
   return {calls:info.render.calls,triangles:info.render.triangles,luma:Math.round(sum*400/pixels.length)/100}
  }
  window.profile=async args=>{
   const {profile}=await import('/tests/wake-profile.mjs')
   return profile({T,game,view,gl,timer,info,draw,aspect,low,renderer},args)
  }
  window.motion=async args=>{
   const {motion}=await import('/tests/wake-motion.mjs')
   return motion({game,view,gl,draw,aspect,low,renderer},args)
  }
  window.scope=async()=>{
   const {scope}=await import('/tests/wake-scope.mjs')
   return scope({T,game,view,gl,draw,aspect,low,renderer})
  }
  return {renderer:gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),timer:!!timer,
   dpr:devicePixelRatio,size:[canvas.clientWidth,canvas.clientHeight],buffer:[canvas.width,canvas.height]}
 },{low,crt})
 assert.deepEqual(gpu.size,[viewport.width,viewport.height])
 const report={edge:browser.version(),viewport,low,crt,gpu,views:{}}
 console.log(report)
 if(options.includes('film')){
  encoder=spawn('ffmpeg',['-n','-v','error','-f','mjpeg','-framerate','30','-i','pipe:0',
   '-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-preset','fast','-crf','17',
   '-pix_fmt','yuv420p','-movflags','+faststart',movie],{stdio:['pipe','ignore','inherit']})
  await once(encoder,'spawn')
 }
 for(const [name,args] of selected){
  const m=await page.evaluate(a=>window.take(a),args)
  assert.deepEqual(errors,[])
  assert.ok(m.triangles>1000&&m.luma>3&&m.luma<225,name+' non visibile')
  report.views[name]=m
  console.log(name,m)
  await page.screenshot({path:join(folder,name+'.png')})
  if(encoder)for(let j=0;j<90;j++){
   const bytes=Buffer.from(await page.evaluate(k=>window.frameAt(k),j),'base64')
   if(!encoder.stdin.write(bytes))await once(encoder.stdin,'drain')
  }
  if(options.includes('moto')){
   const motion=m.motion=await page.evaluate(a=>window.motion(a),args)
   console.log(motion)
   if(['acqua','senzaLuna','eliche','sosta','luna','aurora','teleobiettivo','sciaZoom'].includes(name)){
    assert.ok(motion.waterPercent>8&&motion.meanChange>.03,name+' mare assente o fermo')
    assert.ok(motion.over80Percent<1,name+' troppi salti di luminosità a 30 Hz')
   }
   if(['luna','acqua','aurora','teleobiettivo'].includes(name)){
    assert.ok(motion.goldenCenter!==null&&motion.moonReflectionX!==null)
    assert.ok(Math.abs(motion.goldenCenter-motion.moonReflectionX)<.06,name+' riflesso fuori asse')
   }
   if(name==='acqua')assert.ok(motion.bestShiftPx<0)
   if(name==='senzaLuna')assert.ok(motion.bestShiftPx>0)
  }
  if(options.includes('profilo')){
   m.profile=await page.evaluate(a=>window.profile(a),args)
   console.log(m.profile)
   assert.equal(m.profile.callsPerFrame,1)
   assert.equal(m.profile.triangles,low?1800:3600)
   assert.ok(m.profile.geoBytes+m.profile.tileBytes<150*1024)
  }
 }
 if(encoder){
  const finished=once(encoder,'close')
  encoder.stdin.end()
  assert.equal((await finished)[0],0)
  encoder=null
 }
 const {eliche,sosta}=report.views
 if(eliche?.motion&&sosta?.motion)assert.ok(eliche.motion.meanChange>sosta.motion.meanChange*3,'Scia durante la sosta')
 if(options.includes('ambiti')){
  report.scope=await page.evaluate(()=>window.scope())
  console.log(report.scope)
  assert.ok(report.scope.maxStep<8,'Salto di foschia sul bordo semitrasparente')
 }
 if(options.includes('gioco')){
  await page.close()
  const {play}=await import('./wake-play.mjs')
  report.game=await play(browser,url,folder,viewport,low,crt,selected,options.includes('ripristino'))
  console.log(report.game)
 }
 assert.deepEqual(errors,[])
 await writeFile(join(results,tag+'.json'),JSON.stringify(report,null,2))
}finally{
 encoder?.kill()
 await browser?.close()
 await server.close()
}
