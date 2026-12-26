// Dalla radice del progetto, con le dipendenze installate ed Edge e FFmpeg disponibili.
// node art/filmato/prologo.mjs tutto
// Oppure, in sequenza, audio, video, unisci. Il secondo parametro facoltativo
// indica un'altra bobina sotto output/film-prologo-v2. Non sovrascrive i film.
// WIDTH=960 node art/filmato/prologo.mjs prove provini
// WIDTH=1920 node art/filmato/prologo.mjs campione collaudo
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {mkdir,readFile,writeFile,rename,unlink} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash,randomUUID} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {lines,speakers} from '../../src/intro.js'
import {opening,script} from '../../src/dialogue.js'

const [command='tutto',reel='']=process.argv.slice(2)
assert.ok(['tutto','audio','video','prove','campione','unisci'].includes(command))
assert.match(reel,/^[\w-]*$/)
const root=fileURLToPath(new URL('../..',import.meta.url))
const base=resolve(root,'output/film-prologo-v2'),folder=join(base,reel)
const file=name=>join(folder,name)
const seconds=60,fps=30,frames=seconds*fps
const width=Number(process.env.WIDTH||(command==='prove'?960:1920)),height=width*9/16
assert.ok(Number.isInteger(width)&&width%32===0&&width>=640&&width<=1920)
const url='http://127.0.0.1:5293'
const webPath='/proiezione-'+randomUUID()
const queuePath='/fotogramma-'+randomUUID()
const runFFmpeg=args=>execFileSync('ffmpeg',['-hide_banner','-v','error','-n',...args],{stdio:['ignore','inherit','inherit']})
const cues=lines.map(([s,id,text],i)=>{
 assert.equal(script[opening[i]],text)
 return {start:s,end:lines[i+1]?.[0]??seconds,speaker:speakers[id],text,voice:opening[i]}
})
assert.equal(cues.length,12)
await mkdir(folder,{recursive:true})

async function fingerprint(names){
 const values={}
 for(const name of names)values[name]=createHash('sha256').update(await readFile(join(root,name))).digest('hex')
 return values
}
function unused(name){
 assert.ok(!existsSync(file(name)),name+' esiste già, scegliere una nuova bobina')
}
function writeReport(name,report){
 return writeFile(file(name),JSON.stringify(report,null,2)+'\n')
}

// La pagina non legge nulla dall'esterno. I fotogrammi RGBA passano
// direttamente all'encoder su loopback, senza un passaggio intermedio in JPEG.
async function session(kind,work,receive){
 const isAudio=kind==='audio'
 const server=await createServer({
  root,configFile:false,logLevel:'error',cacheDir:join(base,'.vite'),
  server:{host:'127.0.0.1',port:5293,strictPort:true,hmr:false,watch:null,open:false,
   fs:{deny:['**/.env','**/.env.*','**/*.dat','**/output/private-voices/**','**/output/**/private-voices/**']}},
  plugins:[{name:'prologo',configureServer(vite){
   vite.middlewares.use(async(req,res,next)=>{
    if(req.url===webPath&&req.method==='GET'){
     res.setHeader('content-type','text/html;charset=utf-8')
     res.setHeader('permissions-policy','microphone=(), camera=(), display-capture=()')
     res.setHeader('content-security-policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' blob:; worker-src 'self' blob:; img-src 'self' data: blob:; connect-src 'self' blob:")
     res.end('<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">'+
      (isAudio?'<button id="via">Avvia il mix</button>':'<link rel="stylesheet" href="/src/style.css"><canvas></canvas>'))
     return
    }
    if(req.url!==queuePath||req.method!=='POST'||!receive)return next()
    try{
     assert.equal(req.headers.origin,url)
     await receive(req)
     res.statusCode=204;res.end()
    }catch(error){
     res.statusCode=500;res.end(error.message)
    }
   })
  }}]
 })
 let browser
 try{
  await server.listen()
  browser=await chromium.launch({channel:'msedge',headless:true,
   args:['--mute-audio',...(isAudio?['--disable-gpu']:[])]})
  const page=await browser.newPage({viewport:isAudio?{width:640,height:360}:{width,height},deviceScaleFactor:1,
   permissions:[],serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error'||/WebGL: INVALID_/.test(m.text()))errors.push(m.text().slice(0,800))})
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
  await page.goto(url+webPath)
  try{
   const report=await work(page,browser.version())
   assert.deepEqual(errors,[])
   return report
  }catch(e){if(errors.length)console.error(errors);throw e}
 }finally{
  await browser?.close()
  await server.close()
 }
}

// La colonna sonora usa i banchi, il mixer, gli effetti e la logica vocale
// della partita. Lo stesso schema a tre canali di art/suoni/prologo.mjs
// permette di misurare separatamente il parlato dopo il controllo delle voci.
async function openMixer(){
 const connect=AudioNode.prototype.connect,play=AudioBufferSourceNode.prototype.start
 const body=Response.prototype.arrayBuffer,decode=BaseAudioContext.prototype.decodeAudioData
 const bytes=new WeakMap(),buffers=new WeakMap(),next=new WeakMap()
 const events={voices:[],music:0,foley:0,background:0,synthetic:0,signals:[]}
 let master,silent,dialogue,recorder
 Object.defineProperty(window,'speechSynthesis',{value:{
  getVoices(){return []},cancel(){},speak(){events.synthetic++}
 }})
 Response.prototype.arrayBuffer=async function(...args){
  const packed=await body.apply(this,args)
  if(this.ok&&this.url)bytes.set(packed,new URL(this.url).pathname)
  return packed
 }
 BaseAudioContext.prototype.decodeAudioData=async function(data,...args){
  const unpacked=await decode.call(this,data,...args)
  buffers.set(unpacked,bytes.get(data))
  return unpacked
 }
 AudioNode.prototype.connect=function(node,...args){
  if(node===this.context.destination&&this.context instanceof AudioContext){
   // Non c'è collegamento udibile neppure prima dell'inizio della ripresa.
   silent=this.context.createGain()
   silent.gain.value=0
   connect.call(this,silent)
   connect.call(silent,node)
   master=this
   return node
  }
  if(!next.has(this))next.set(this,node)
  return connect.call(this,node,...args)
 }
 AudioBufferSourceNode.prototype.start=function(at,offset,...args){
  const path=buffers.get(this.buffer)
  if(path?.startsWith('/voices/')){
   let out=this
   while(next.has(out)&&next.get(out)!==master)out=next.get(out)
   if(!dialogue){
    dialogue=out
    connect.call(dialogue,recorder,0,1)
   }
   const entry={path,at,offset:offset||0,length:this.buffer.duration,volume:out.gain.value}
   events.voices.push(entry)
   this.addEventListener('ended',()=>{entry.ended=this.context.currentTime})
  }else if(path==='/music/pelagie.mp3')events.music++
  else if(path==='/sound/rumori.mp3')events.foley++
  else if(path==='/sound/ambienti.mp3')events.background++
  return play.call(this,at,offset,...args)
 }
 // Il registratore appartiene al grafo Web Audio della pagina. L'unico
 // ingresso è il gioco. Non legge né richiede dispositivi di acquisizione.
 function meter(){
  class Film extends AudioWorkletProcessor{
   constructor(){
    super()
    this.data=new Float32Array(12288*3)
    this.pos=0
   }
   process(inputs){
    const [left,right]=inputs[0],voice=inputs[1][0]
    if(!this.pos)this.frame=currentFrame
    for(let i=0;i<128;i++){
     this.data[this.pos++]=left?.[i]||0
     this.data[this.pos++]=right?.[i]||0
     this.data[this.pos++]=voice?.[i]||0
    }
    if(this.pos===this.data.length){
     this.port.postMessage({at:this.frame,data:this.data},[this.data.buffer])
     this.data=new Float32Array(12288*3)
     this.pos=0
    }
    return true
   }
  }
  registerProcessor('prologo',Film)
 }
 const {sound}=await import('/src/audio.js')
 const {Game}=await import('/src/game.js'),{levels}=await import('/src/world.js')
 const {prepareAmbience}=await import('/src/ambience.js')
 const {prepareScore}=await import('/src/score.js')
 const {lines}=await import('/src/intro.js')
 const {opening,url,playLine,readyLine}=await import('/src/dialogue.js')
 const game=new Game(levels),blocks=[]
 sound.setMode('pause')
 document.querySelector('#via').onclick=()=>{
  sound.start()
  window.mixing=record()
 }
 async function record(){
  const ctx=master.context
  await ctx.resume()
  const src=URL.createObjectURL(new Blob(['('+meter.toString()+')()'],{type:'text/javascript'}))
  await ctx.audioWorklet.addModule(src)
  URL.revokeObjectURL(src)
  recorder=new AudioWorkletNode(ctx,'prologo',{numberOfInputs:2,channelCount:2,channelCountMode:'explicit'})
  recorder.port.onmessage=e=>blocks.push(e.data)
  master.connect(recorder,0,0)
  recorder.connect(silent)
  await Promise.all([prepareScore(),prepareAmbience(),...opening.slice(0,2).map(key=>sound.preloadVoice(url(key)))])
  const deadline=performance.now()+12000
  while(master.gain.value<.758||blocks.length<1){
   if(performance.now()>deadline)throw Error('Il bus audio non è partito')
   await new Promise(r=>setTimeout(r,15))
  }
  const origin=ctx.currentTime,sr=ctx.sampleRate,gain=master.gain.value
  const scene={game,mode:'intro',paused:false,view:{yaw:0,pitch:.16},sneak:false,elapsed:0}
  let i=0
  function signal(name){
   events.signals.push({name,at:ctx.currentTime-origin})
   sound.play(name)
  }
  // Stesse entrate di main.js in mode('intro'), filmFrame() e audio().
  // Il riferimento è il tempo audio. Il costo di un frame HD non può
  // ritardare il cane, il carrello o troncare una battuta.
  sound.setMode('intro')
  sound.update(scene)
  signal('horn')
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>{clearInterval(timer);reject(Error('Il mixer si è fermato'))},83000)
   function tick(){
    const t=scene.elapsed=ctx.currentTime-origin
    if(t>=60.45){
     clearTimeout(timeout);clearInterval(timer);resolve();return
    }
    while(i<lines.length&&t>=lines[i][0]){
     if(i===5||i===6)signal('dog')
     if(i===11)signal('horn')
     playLine(opening[i],0)
     readyLine(opening[++i])
    }
    sound.update(scene)
   }
   const timer=setInterval(tick,8)
   tick()
  })
  recorder.port.onmessage=null
  sound.mute(true)
  await ctx.suspend()
  const first=blocks[0].at
  window.takeAudio=(start,count)=>blocks.slice(start,start+count).map(({data})=>{
   const bytes=new Uint8Array(data.buffer)
   let packed=''
   for(let j=0;j<bytes.length;j+=8192)packed+=String.fromCharCode(...bytes.subarray(j,j+8192))
   return btoa(packed)
  })
  return {...events,origin,sr,gain,first,count:blocks.length,silent:silent.gain.value===0,
   continuous:blocks.every(({at},j)=>at===first+j*12288)}
 }
}


async function mixAudio(page,edge){
 unused('gioco.wav');unused('parlato.wav')
 const assets=await fingerprint([
  'src/audio.js','src/score.js','src/ambience.js','public/music/pelagie.mp3',
  'public/sound/indice.json','public/sound/ambienti.mp3','public/sound/rumori.mp3',
  ...opening.map(id=>'public/voices/'+id+'.mp3')
 ])
 await page.evaluate(openMixer)
 await page.locator('#via').click()
 const log=await page.evaluate(()=>Promise.race([
  window.mixing,new Promise((_,reject)=>setTimeout(()=>reject(Error('Tempo del mixer scaduto')),93000))
 ]))
 const {origin,sr,count,gain}=log
 console.log('Edge',edge,sr,'Hz',log.music,'campioni orchestrali',log.foley,'effetti',log.background,'ambienti')
 assert.ok(log.silent&&log.continuous)
 assert.ok(log.music>100&&log.foley>50&&log.background>0)
 assert.equal(log.synthetic,0)
 assert.deepEqual(log.signals.map(o=>o.name),['horn','dog','dog','horn'])
 assert.deepEqual(log.voices.map(o=>o.path),cues.map(o=>'/voices/'+o.voice+'.mp3'))
 const blocks=[]
 for(let i=0;i<count;i+=10){
  const payload=await page.evaluate(i=>window.takeAudio(i,10),i)
  blocks.push(...payload.map(raw=>Buffer.from(raw,'base64')))
 }
 const bytes=Buffer.concat(blocks)
 const input=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
 const begin=Math.round(origin*sr)-log.first,N=sr*seconds
 assert.ok(begin>=0&&input.length>=3*(begin+N))
 const master=new Float32Array(N*2),voice=new Float32Array(N)
 let peak=0
 for(let j=0;j<N;j++){
  const at=3*(begin+j)
  voice[j]=input[at+2]*gain
  master[2*j]=input[at];master[2*j+1]=input[at+1]
  peak=Math.max(peak,Math.abs(master[2*j]),Math.abs(master[2*j+1]))
 }
 assert.ok(peak>.02&&peak<1,'Livello del mixer '+peak)
 const levels=log.voices.map(({at,path,offset,length,ended,volume},i)=>{
  const t=at-origin,start=Math.round(t*sr),end=Math.round((t+length)*sr)
  assert.ok(Math.abs(volume-.9)<.001&&offset===0)
  assert.ok(t>=cues[i].start-.01&&t<cues[i].start+.09,path+' attacco '+t)
  assert.ok(ended-at>=length-.025&&t+length<cues[i].end-.08,path+' finale')
  let pulse=0,bed=0
  for(let j=start;j<end;j++){
   pulse+=voice[j]**2
   bed+=((master[2*j]-voice[j])**2+(master[2*j+1]-voice[j])**2)*.5
  }
  assert.ok(pulse>1&&bed>0)
  return {key:cues[i].voice,start:t,end:t+length,gap:cues[i].end-t-length,
   rms:10*Math.log10(pulse/(end-start)),margin:10*Math.log10(pulse/bed)}
 })
 const last=levels.at(-1).end
 assert.ok(last<59.62,'Ultime parole troppo vicine alla dissolvenza')
 const ratio=.825/peak
 const convert=(samples,channels,name,filter)=>{
  execFileSync('ffmpeg',['-hide_banner','-v','error','-n','-f','f32le','-ar',String(sr),'-ac',String(channels),
   '-i','pipe:0','-af',filter,'-ar','48000','-codec:a','pcm_s24le',file(name)],
  {input:Buffer.from(samples.buffer)})
 }
 const fades='volume='+ratio+',afade=t=in:st=0:d=0.008,afade=t=out:st=59.64:d=0.35'
 convert(voice,1,'parlato.wav','volume='+ratio)
 convert(master,2,'gioco.wav',fades)
 console.table(levels.map(({key,start,end,gap,rms,margin})=>({key,attacco:start.toFixed(3),
  fine:end.toFixed(3),margine:margin.toFixed(1),rms:rms.toFixed(1),pausa:gap.toFixed(3)})))
 await writeReport('mix.json',{edge,peak,ratio,levels,...log,assets})
}

async function prepareFilm({width,height,labels}){
 const {T,loadModels,cinema,video}=await import('/tests/view.js')
 const loading=T.DefaultLoadingManager
 let waiting
 loading.onStart=()=>{waiting=new Promise(done=>{loading.onLoad=done})}
 await Promise.all([
  loadModels(),document.fonts.load('400 64px Anton'),
  document.fonts.load('700 48px Barlow'),document.fonts.load('700 36px "Barlow Condensed"')
 ])
 await document.fonts.ready
 for(const spec of ['400 64px Anton','700 48px Barlow','700 36px "Barlow Condensed"']){
  if(!document.fonts.check(spec))throw Error('Carattere mancante '+spec)
 }
 const view=cinema()
 const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})
 // Il campo utile è 2∶1, come sull'ampio display del telefono. Lasciamo
 // le due bande fuori dal fotogramma 3D per non tagliare teste e piedi.
 const h=width/2,offset=(height-h)/2
 renderer.setSize(width,h,false)
 const draw=video(renderer),gl=renderer.getContext()
 const display=document.querySelector('canvas')
 display.width=width;display.height=height
 const ctx=display.getContext('2d',{alpha:false,willReadFrequently:true})
 const factor=width/1920
 ctx.scale(factor,factor)
 const under=ctx.createLinearGradient(0,727,0,1020)
 under.addColorStop(0,'rgba(4,10,20,0)')
 under.addColorStop(.31,'rgba(4,10,20,.14)')
 under.addColorStop(.72,'rgba(4,10,20,.57)')
 under.addColorStop(1,'rgba(4,10,20,.80)')
 const bar='#050a13',cream='#fff2cf',orange='#ffa060'
 ctx.lineJoin='round'
 const body='700 49px Barlow',actor='700 37px "Barlow Condensed"'
 ctx.font=body
 const textMetrics=labels.map(row=>({name:row.speaker,width:ctx.measureText(row.text).width}))
 if(textMetrics.some(m=>m.width>1736))throw Error('Testo oltre il margine '+JSON.stringify(textMetrics))
 function text(s,font,x,y,tone,edge,spacing=0){
  ctx.font=font;ctx.letterSpacing=spacing+'px'
  ctx.strokeStyle='#060c1adb'
  ctx.lineWidth=edge
  ctx.shadowOffsetY=3*factor;ctx.shadowBlur=6*factor;ctx.shadowColor='#030616d9'
  ctx.strokeText(s,x,y)
  ctx.shadowColor='transparent'
  ctx.fillStyle=tone
  ctx.fillText(s,x,y)
 }
 // I sottotitoli sono tracciati alla risoluzione di consegna sopra la
 // maschera CRT, con il nome del parlante nel colore originale del gioco.
 function letters(n){
  const {speaker,text:line}=labels[n]
  ctx.fillStyle=under;ctx.fillRect(0,727,1920,293)
  ctx.textAlign='center'
  text(speaker.toUpperCase(),actor,960,922,orange,5,2.4)
  text(line,body,960,984,'#fffdfa',6)
  if(n!==0&&n!==labels.length-1)return
  ctx.save()
  ctx.translate(89,165)
  ctx.rotate(-Math.PI/60)
  ctx.textAlign='left'
  text(n===0?'PORTO EMPEDOCLE':'COSTANZA I DI SICILIA','400 62px Anton',0,0,cream,6)
  text(n===0?'22:58 · MOLO DI IMBARCO':'23:00 · IN NAVIGAZIONE','700 40px "Barlow Condensed"',1,56,orange,5,2.8)
  ctx.restore()
 }
 if(waiting)await waiting
 // L'uscita è indipendente dai tempi della GPU. Lo stesso indice produce
 // la stessa espressione, posizione di camera e battuta del gioco.
 window.sviluppa=async(frame,format,path)=>{
  const t=frame/30
  const shot=view(2,t+3,'intro',t)
  if(waiting)await waiting
  draw(shot,t+3,.76)
  if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL al fotogramma '+frame)
  ctx.fillStyle=bar;ctx.fillRect(0,0,1920,1080)
  ctx.drawImage(renderer.domElement,0,offset/factor,1920,h/factor)
  const n=labels.findLastIndex(row=>row.start<=t)
  letters(n)
  const result={frame,camera:shot.camera.name,line:n}
  if(format==='png')result.image=display.toDataURL('image/png').split(',')[1]
  else if(format==='stream'){
   const raw=ctx.getImageData(0,0,width,height).data
   const response=await fetch(path,{method:'POST',headers:{'X-Frame':String(frame)},body:raw})
   if(!response.ok)throw Error('Trasferimento interrotto '+await response.text())
  }
  return result
 }
 return {textMetrics,ratio:width/height,scene:[width,h],borders:offset}
}


const photos=[0,1.8,4.85,5.1,5.9,8.5,11.3,14,16.3,19,21.5,24.1,24.88,25.36,26.6,
 27.85,29,30.5,32.4,34.6,37,38.8,39.3,41.6,43.2,44.1,45.4,47.6,50,51.7,53.35,54.1,55.2,56.9,58,59.965]
const tests=[1.8,5.82,8.5,16.3,24.03,26.5,35,41.6,44.1,50.98,55.1,58.4]
const trial=tests.flatMap(t=>Array.from({length:10},(_,i)=>Math.round(t*fps)+i))
const all=Array.from({length:frames},(_,i)=>i)
const cuts=report=>report.filter((o,i,a)=>i===0||o.camera!==a[i-1].camera||o.line!==a[i-1].line)
function tag(j){return String(j).padStart(4,'0')}
async function init(page){
 return page.evaluate(prepareFilm,{width,height,labels:cues})
}
async function stills(page,edge){
 const setup=await init(page)
 const record=[]
 for(const t of photos){
  const n=Math.round(t*fps)
  const {image,...info}=await page.evaluate(j=>window.sviluppa(j,'png'),n)
  record.push(info)
  await writeFile(file(tag(n)+'.png'),Buffer.from(image,'base64'),{flag:'wx'})
 }
 console.log('Provini',record.length,'in',folder)
 await writeReport('fotogrammi.json',{edge,width,height,...setup,record})
}

async function render(proof=false){
 const timeline=proof?trial:all
 const assets=await fingerprint([
  'public/models/porto.glb','public/models/scena.glb','public/models/cast.glb',
  'src/intro.js','src/quayside.js','src/director.js','src/graphics.js','src/footwork.js',
  'src/actor-batch.js','src/voice-shape.js','src/actor-voice.js','src/video.js','src/sea.js',
  'node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2',
  'node_modules/@fontsource/barlow/files/barlow-latin-700-normal.woff2',
  'node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2'
 ])
 const target=proof?'campione':'pellicola',movie=target+'.mp4'
 unused(movie)
 const partial=file('.'+target+'-'+process.pid+'.mp4')
 const start=performance.now()
 let count=0,film,pipelineExit,pipeError
 async function write(req){
  const expected=timeline[count]
  assert.equal(Number(req.headers['x-frame']),expected,'Ordine dei fotogrammi')
  assert.equal(Number(req.headers['content-length']),width*height*4,'Dimensione RGBA')
  let size=0
  for await(const chunk of req){
   if(pipeError)throw pipeError
   if(!film.stdin.write(chunk))await once(film.stdin,'drain')
   size+=chunk.length
  }
  assert.equal(size,width*height*4)
  count++
 }
 try{
  const log=await session('video',async(page,edge)=>{
   const setup=await init(page)
   film=spawn('ffmpeg',['-hide_banner','-v','error','-n','-f','rawvideo','-pixel_format','rgba',
    '-video_size',width+'x'+height,'-framerate',String(fps),'-i','pipe:0','-an',
    // Impostiamo il formato anche sul filtro. FFmpeg 8.1 con il solo
    // parametro in uscita lascia indeterminate primarie, curva e SAR.
    '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,'+
     'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
    '-c:v','libx264','-threads','5','-preset','medium','-profile:v','high','-level:v','4.1',
    '-crf','18','-maxrate','22M','-bufsize','32M','-g','60',
    ...(proof?[]:['-force_key_frames',cues.map(c=>c.start).join(',')]),
    '-movflags','+faststart',partial],{stdio:['pipe','ignore','inherit']})
   film.stdin.on('error',e=>{pipeError=e})
   pipelineExit=once(film,'close')
   await once(film,'spawn')
   const record=[]
   for(let i=0;i<timeline.length;i+=30){
    const sequence=timeline.slice(i,i+30)
    const batch=await page.evaluate(async({sequence,path})=>{
     const list=[]
     for(const frame of sequence)list.push(await window.sviluppa(frame,'stream',path))
     return list
    },{sequence,path:queuePath})
    record.push(...batch)
    if(i===0||count%150===0||count===timeline.length){
     console.log(count+'/'+timeline.length,((performance.now()-start)/1000).toFixed(2)+' s')
    }
   }
   assert.equal(count,timeline.length)
   assert.deepEqual(record.map(o=>o.frame),timeline)
   if(!proof){
    for(const [index,cue] of cues.entries()){
     const seen=record.filter(o=>o.line===index)
     assert.equal(seen.length,(cue.end-cue.start)*fps)
     assert.equal(seen[0].frame,cue.start*fps)
     assert.equal(seen.at(-1).frame,cue.end*fps-1)
    }
   }
   film.stdin.end()
   assert.equal((await pipelineExit)[0],0,'Codifica video')
   return {edge,width,height,fps,frames:count,...setup,cues,assets,changes:cuts(record),elapsed:(performance.now()-start)/1000}
  },write)
  await writeReport(target+'.json',log)
  await rename(partial,file(movie))
 }finally{
  if(film&&film.exitCode===null){
   film.stdin.destroy()
   film.kill()
   if(pipelineExit)await pipelineExit.catch(()=>{})
  }
  if(existsSync(partial))await unlink(partial)
 }
}
function srtStamp(t){
 return '00:'+String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')+',000'
}
async function assemble(){
 const movie='PITIO-prologo.mp4'
 unused(movie)
 const soundtrack=JSON.parse(await readFile(file('mix.json'),'utf8'))
 const picture=JSON.parse(await readFile(file('pellicola.json'),'utf8'))
 assert.deepEqual(picture.cues,cues)
 assert.deepEqual(soundtrack.levels.map(l=>l.key),opening)
 assert.equal(picture.frames,frames)
 assert.equal(picture.fps,fps)
 for(const {assets} of [picture,soundtrack]){
  assert.deepEqual(await fingerprint(Object.keys(assets)),assets,'Le sorgenti sono cambiate dopo la registrazione')
 }
 const captions=cues.map((o,i)=>[i+1,srtStamp(o.start)+' --> '+srtStamp(o.end),
  o.speaker.toUpperCase(),o.text,''].join('\n')).join('\n')
 await writeFile(file('PITIO-prologo.it.srt'),captions)
 // La traccia contiene già 60 s esatti e si conclude oltre l'ultima parola.
 // Nessun taglio basato sulla durata della più breve delle due sorgenti.
 const temp=file('.film-'+process.pid+'.mp4')
 try{
  runFFmpeg(['-i',file('pellicola.mp4'),'-i',file('gioco.wav'),'-map','0:v:0','-map','1:a:0',
   '-c:v','copy','-c:a','aac','-b:a','224k','-ac','2','-ar','48000',
   '-metadata:s:a:0','language=ita','-metadata','title=P.I.T.I.O · Prologo',
   '-metadata','comment=Edizione 1.1 · Porto Empedocle','-movflags','+faststart',temp])
  await rename(temp,file(movie))
 }finally{if(existsSync(temp))await unlink(temp)}
 console.log(file(movie))
}

if(command==='tutto'||command==='audio')await session('audio',mixAudio)
if(command==='prove')await session('video',stills)
if(command==='campione')await render(true)
if(command==='tutto'||command==='video')await render()
if(command==='tutto'||command==='unisci')await assemble()
