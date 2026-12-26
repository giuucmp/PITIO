// node art/filmato/prologo-controllo.mjs [tutto|audio|campione] [bobina]
// Tutte le misure sono effettuate nel file decodificato o sul bus
// digitale del gioco. Non è previsto accesso a ingressi audio.
import {spawn,execFileSync,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {readFile,mkdir,writeFile,unlink} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {lines,speakers} from '../../src/intro.js'
import {opening,script} from '../../src/dialogue.js'

const [command='tutto',reel='']=process.argv.slice(2)
assert.ok(['tutto','campione','audio'].includes(command))
assert.match(reel,/^[\w-]*$/)
const root=fileURLToPath(new URL('../..',import.meta.url))
const dir=resolve(root,'output/film-prologo-v2',reel)
const path=name=>join(dir,name)
const shot=command==='campione',fps=30,rate=48000,seconds=shot?4:60
const film=path(shot?'campione.mp4':'PITIO-prologo.mp4')
const report={}
const fetchJSON=async name=>JSON.parse(await readFile(path(name),'utf8'))
const round=n=>+n.toFixed(5)

function metadata(){
 const raw=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',film]))
 const {streams,format}=raw
 const [v,a]=streams
 assert.equal(streams.length,shot?1:2)
 assert.equal(v.codec_name,'h264')
 assert.equal(v.pix_fmt,'yuv420p')
 for(const key of ['color_space','color_transfer','color_primaries'])assert.equal(v[key],'bt709',key)
 assert.equal(v.color_range,'tv')
 assert.equal(v.sample_aspect_ratio,'1:1')
 assert.equal(v.display_aspect_ratio,'16:9')
 assert.equal(v.width*9,v.height*16)
 assert.ok(shot||v.width>=1440&&v.width<=1920)
 assert.equal(v.avg_frame_rate,'30/1')
 assert.equal(v.r_frame_rate,'30/1')
 assert.equal(+v.nb_frames,fps*seconds)
 assert.equal(+v.start_time,0)
 assert.equal(+v.duration,seconds)
 assert.ok(Math.abs(+format.duration-seconds)<.001)
 if(!shot){
  assert.equal(a.codec_name,'aac')
  assert.equal(a.profile,'LC')
  assert.equal(+a.start_time,0)
  assert.equal(a.channels,2)
  assert.equal(a.channel_layout,'stereo')
  assert.equal(+a.sample_rate,rate)
  assert.equal(a.tags.language,'ita')
  assert.ok(Math.abs(+a.duration-seconds)<.001)
 }
 const {packets}=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0',
  '-show_entries','packet=pts_time,duration_time,flags','-of','json',film]))
 // I B-frame sono in ordine di decodifica. Misuriamo i tempi in ordine
 // di presentazione e i punti di accesso per chi riascolta una battuta.
 packets.sort((a,b)=>a.pts_time-b.pts_time)
 assert.equal(packets.length,fps*seconds)
 for(const [i,p] of packets.entries()){
  assert.ok(Math.abs(+p.pts_time-i/fps)<.000001,'Tempo del fotogramma '+i)
  assert.ok(Math.abs(+p.duration_time-1/fps)<.000001,'Durata del fotogramma '+i)
 }
 if(!shot)for(const [start] of lines)assert.ok(packets[start*fps].flags.includes('K'))
 report.video={codec:v.codec_name,pix_fmt:v.pix_fmt,width:v.width,height:v.height,
  aspect:v.display_aspect_ratio,primaries:v.color_primaries,transfer:v.color_transfer,
  keyframes:packets.filter(p=>p.flags.includes('K')).length,
  duration:+format.duration,pictures:+v.nb_frames,fps,bitrate:+v.bit_rate,bytes:+format.size}
 if(a)report.track={codec:a.codec_name,hz:+a.sample_rate,channels:a.channels,duration:+a.duration,bitrate:+a.bit_rate}
 console.log(report.video,report.track??'Provino')
}
function pcm(file,channels){
 const b=execFileSync('ffmpeg',['-v','error','-threads','1','-i',file,'-vn','-map','0:a:0',
  '-ac',String(channels),'-ar',String(rate),'-f','f32le','pipe:1'],{maxBuffer:48*1024*1024})
 return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)
}

function similarity(a,b,start,end,offset=0,step=1){
 let xx=0,xy=0,yy=0
 for(let k=start;k<end;k+=step){
  const x=a[k],y=b[k+offset]
  xx+=x*x;xy+=x*y;yy+=y*y
 }
 return xy/Math.sqrt(Math.max(1e-14,xx*yy))
}

// Si confronta ogni MP3 originale con il bus del parlato. La ricerca di
// pochi millisecondi copre gli arrotondamenti e l'eventuale priming del decoder.
function alignment(source,voice,expected){
 let best=-1,offset=expected
 for(const [delta,stride,step] of [[2304,8,79],[12,1,16]]){
  const center=offset
  for(let i=center-delta;i<=center+delta;i+=stride){
   if(i<0||i+source.length>voice.length)continue
   const c=similarity(source,voice,1600,source.length-720,i,step)
   if(c>best){best=c;offset=i}
  }
 }
 return offset
}
function lastWord(source){
 const size=1200
 for(let end=source.length;end>=size;end-=size){
  let sum=0
  for(let i=end-size;i<end;i++)sum+=source[i]**2
  if(sum/size>.000022)return end
 }
 throw Error('Sorgente vocale muta')
}

async function audio(){
 const mix=await fetchJSON('mix.json')
 assert.deepEqual(mix.levels.map(o=>o.key),opening)
 assert.equal(mix.synthetic,0)
 assert.ok(mix.silent&&mix.continuous)
 assert.deepEqual(mix.signals.map(o=>o.name),['horn','dog','dog','horn'])
 for(const [i,t] of [0,24,30,54].entries()){
  assert.ok(Math.abs(mix.signals[i].at-t)<.05,'Effetto fuori tempo a '+t+' s')
 }
 const master=pcm(path('gioco.wav'),2),voice=pcm(path('parlato.wav'),1)
 const encoded=command==='audio'?master:pcm(film,2)
 const samples=seconds*rate
 assert.equal(master.length,2*samples)
 assert.equal(voice.length,samples)
 assert.ok(encoded.length>=2*samples&&encoded.length<=2*(samples+1024))
 const mono=new Float32Array(samples)
 let peak=0,power=0,side=0
 for(let k=0;k<samples;k++){
  const l=encoded[k*2],r=encoded[k*2+1]
  mono[k]=.5*(l+r)
  power+=l*l+r*r
  side+=(l-r)**2
  peak=Math.max(peak,Math.abs(l),Math.abs(r))
 }
 const fit=similarity(master,encoded,0,master.length)
 report.mix={peak:round(peak),rms:round(Math.sqrt(power/master.length)),correlation:round(fit),
  stereo:round(side/power),music:mix.music,foley:mix.foley,ambience:mix.background}
 const stats=spawnSync('ffmpeg',['-hide_banner','-nostats','-i',command==='audio'?path('gioco.wav'):film,
  '-map','0:a:0','-vn','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],{encoding:'utf8'})
 assert.equal(stats.status,0,stats.stderr)
 const ebu=stats.stderr.split('Summary:').at(-1)
 const loudness=Number(ebu.match(/I:\s*([-\d.]+) LUFS/)?.[1])
 const truePeak=Number(ebu.match(/Peak:\s*([-\d.]+) dBFS/)?.[1])
 assert.ok(loudness>-24&&loudness<-11&&truePeak<-.25,'Volume fuori margine '+ebu)
 Object.assign(report.mix,{loudnessLUFS:loudness,truePeakDBTP:truePeak})
 console.log(report.mix)
 assert.ok(peak>.21&&peak<1,'Livello audio fuori margine')
 assert.ok(side/power>.00001,'Traccia monofonica replicata')
 assert.ok(fit>.97,'Scarto dal mix del gioco')
 const results=[]
 for(const [index,entry] of mix.levels.entries()){
  const source=pcm(join(root,'public','voices',entry.key+'.mp3'),1)
  const expected=Math.round(entry.start*rate)
  const offset=alignment(source,voice,expected)
  const word=lastWord(source)
  const at=Math.max(0,word-Math.round(.44*rate))
  const recording=similarity(source,voice,0,source.length,offset)
  const tail=similarity(source,voice,at,word,offset)
  const final=similarity(source,mono,at,word,offset)
  const match=similarity(source,mono,0,source.length,offset)
  const remaining=(lines[index+1]?.[0]??seconds)-(offset+word)/rate
  results.push({key:entry.key,from:round(offset/rate),to:round((offset+word)/rate),remaining:round(remaining),
   recording:round(recording),tail:round(tail),match:round(match),final:round(final),margin:round(entry.margin)})
 }
 console.table(results)
 report.lines=results
 for(const [index,row] of results.entries()){
  assert.ok(Math.abs(row.from-lines[index][0])<.091,row.key+' sincronismo')
  assert.ok(row.recording>.98&&row.tail>.98,row.key+' presa incompleta')
  assert.ok(row.match>.55&&row.final>.19&&row.remaining>.08,row.key+' finale non leggibile nel mix')
 }
}

async function timeline(){
 const log=await fetchJSON(shot?'campione.json':'pellicola.json')
 assert.equal(log.frames,seconds*fps)
 assert.equal(log.width,report.video.width)
 assert.equal(log.height,report.video.height)
 assert.ok(log.textMetrics.every(m=>m.width<=1736))
 if(shot)return
 const captions=(await readFile(path('PITIO-prologo.it.srt'),'utf8')).trim().split('\n\n')
 assert.equal(captions.length,12)
 const rows=log.changes.filter((c,i,a)=>i===0||c.line!==a[i-1].line)
 assert.equal(rows.length,lines.length)
 for(const [i,[start,id,text]] of lines.entries()){
  assert.equal(rows[i].frame,start*fps)
  assert.equal(rows[i].line,i)
  assert.equal(log.cues[i].text,text)
  assert.equal(script[opening[i]],text)
  const [number,range]=captions[i].split('\n')
  assert.equal(+number,i+1)
  const times=range.split(' --> ').map(mark=>{
   const [hh,mm,ss,ms]=mark.split(/[:,]/).map(Number)
   return ((hh*60+mm)*60+ss)*1000+ms
  })
  assert.deepEqual(times,[start*1000,(lines[i+1]?.[0]??seconds)*1000])
  assert.ok(captions[i].endsWith(speakers[id].toUpperCase()+'\n'+text))
 }
 report.subtitles=captions.length
 report.cameras=[...new Set(log.changes.map(c=>c.camera))]
 assert.ok(report.cameras.length>=16)
}


// Tutti i fotogrammi del film finito vengono decodificati. Si controllano
// sia l'azione centrale sia le due righe a contrasto fuori dalla griglia CRT.
async function images(){
 const w=640,h=360,sz=w*h*3
 const decoder=spawn('ffmpeg',['-hide_banner','-v','error','-threads','3','-i',film,'-an',
  '-filter_threads','1','-vf','scale=640:360:flags=area','-fps_mode','passthrough',
  '-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{stdio:['ignore','pipe','inherit']})
 const done=once(decoder,'close')
 let buffer=Buffer.alloc(sz),before=Buffer.alloc(sz),pos=0
 const rows=[],captions=[]
 for await(const part of decoder.stdout){
  let j=0
  while(j<part.length){
   const take=Math.min(part.length-j,sz-pos)
   part.copy(buffer,pos,j,j+take);pos+=take;j+=take
   if(pos!==sz)continue
   let luminance=0,pairs=0,delta=0,amber=0,ink=0,bright=0,mask=0,same=0
   const cue=lines.findLastIndex(([s])=>rows.length>=s*fps)
   const first=!shot&&rows.length===lines[cue][0]*fps
   if(first)captions.push({n:0,pixels:Buffer.alloc(21*w)})
   for(let y=26;y<286;y+=3){
    for(let x=22;x<618;x+=3){
     const at=3*(y*w+x)
     const g=buffer[at+1]
     luminance+=.212*buffer[at]+.715*g+.073*buffer[at+2]
     delta+=Math.abs(g-before[at+1])
     pairs++
    }
   }
   for(let y=291;y<335;y++){
    for(let x=24;x<w-24;x++){
     const at=3*(y*w+x),r=buffer[at],g=buffer[at+1],b=buffer[at+2]
     if(y>=294&&y<=310&&x>w*.393&&x<w*.607&&r>170&&r>g+19&&g>b+20)amber++
     if(y>=314&&Math.min(r,g,b)>201){
      ink++;bright+=g
      if(!shot){
       const j=(y-314)*w+x
       if(first)captions[cue].pixels[j]=1
       same+=captions[cue].pixels[j]
      }
     }
    }
   }
   for(const y of [8,352])for(let x=20;x<w-20;x+=2)mask=Math.max(mask,buffer[(y*w+x)*3+1])
   // Confronto di tutte le lettere bianche con la prima immagine di
   // ogni battuta, anche nei cambi macchina che attraversano una frase.
   if(first)captions[cue].n=ink
   const match=shot?1:round(2*same/(ink+captions[cue].n||1))
   rows.push({frame:rows.length,luma:round(luminance/pairs),delta:round(delta/pairs),amber,ink,white:round(bright/Math.max(1,ink)),match,mask})
   const swap=before;before=buffer;buffer=swap;pos=0
  }
 }
 assert.equal((await done)[0],0)
 assert.equal(pos,0)
 assert.equal(rows.length,fps*seconds)
 const min=key=>rows.reduce((a,b)=>a[key]<b[key]?a:b)
 const max=key=>rows.reduce((a,b)=>a[key]>b[key]?a:b)
 report.frames={count:rows.length,minLight:min('luma').luma,maxLight:max('luma').luma,
  minCaption:min('ink'),minSpeaker:min('amber'),minMovement:min('delta'),maxMask:max('mask').mask}
 if(!shot){
  report.frames.minMatch=min('match')
  assert.equal(captions.length,lines.length)
  assert.ok(min('match').match>.84,'Testo cambiato al fotogramma '+min('match').frame)
  for(let i=1;i<captions.length;i++){
   const a=captions[i-1],b=captions[i]
   let common=0
   for(let j=0;j<a.pixels.length;j++)common+=a.pixels[j]*b.pixels[j]
   assert.ok(2*common/(a.n+b.n)<.78,'Testo precedente rimasto sulla battuta '+i)
  }
 }
 console.log(report.frames)
 assert.ok(min('luma').luma>16&&max('luma').luma<225)
 assert.ok(max('mask').mask<31,'Bande irregolari')
 assert.ok(min('amber').amber>14,'Nome del parlante mancante')
 assert.ok(min('ink').ink>150&&min('white').white>212,'Riga del sottotitolo mancante')
 assert.ok(min('delta').delta>.005,'Fotogramma duplicato')
}

// Lo stesso file H.264/AAC usato dall'edizione, senza ricodifica.
async function play(){
 const folder=path('verifica')
 await mkdir(folder,{recursive:true})
 // L’edizione si apre dall’archivio estratto. Come in Apri.html,
 // la sorgente è un percorso locale e deve funzionare senza rete.
 const ticket=path('.proiezione-'+process.pid+'.html')
 await writeFile(ticket,'<!doctype html><meta charset="utf-8">'+
  '<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,">'+
  '<style>body{margin:0;background:#050a13}video{display:block;width:100vw;height:100vh;object-fit:contain}</style>'+
  '<video muted playsinline preload="auto" src="PITIO-prologo.mp4"></video>',{flag:'wx'})
 let browser
 try{
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,permissions:[],serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('Richiesta di rete')})
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(ticket).href)
  await page.evaluate(()=>document.querySelector('video').play())
  await page.waitForFunction(()=>document.querySelector('video').currentTime>.18,null,{timeout:7500})
  report.edge=await page.evaluate(()=>{
   const v=document.querySelector('video')
   v.pause()
   return {width:v.videoWidth,height:v.videoHeight,duration:v.duration,muted:v.muted,src:new URL(v.currentSrc).pathname.split('/').pop(),offline:!navigator.onLine}
  })
  report.edge.version=browser.version()
  assert.ok(report.edge.offline)
  assert.equal(report.edge.src,'PITIO-prologo.mp4')
  assert.equal(report.edge.width,report.video.width)
  assert.equal(report.edge.height,report.video.height)
  assert.ok(report.edge.muted&&Math.abs(report.edge.duration-60)<.06)
  for(const [index,time] of [1.8,5.9,8.5,11.3,16.3,19,21.5,24.88,27.85,30.5,34.8,39.3,41.6,44.1,47.6,51.7,55.2,58,59.9].entries()){
   if(index===18)await page.setViewportSize({width:844,height:390})
   await page.evaluate(t=>new Promise((resolve,reject)=>{
    const v=document.querySelector('video')
    const timer=setTimeout(()=>reject(Error('Ricerca al secondo '+t)),4500)
    v.onseeked=()=>{
     clearTimeout(timer)
     requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(v.error||Math.abs(v.currentTime-t)>.07)reject(Error('Posizione errata'))
      else resolve()
     }))
    }
    v.currentTime=t
   }),time)
   await page.screenshot({path:join(folder,'secondo-'+time+'.png')})
  }
  // L'ultima inquadratura è controllata in formato telefono. Da qui
  // ricominciamo a velocità normale, senza salti o acquisizioni intermedie.
  report.edge.playback=await page.evaluate(async()=>{
   // Un video appena creato parte da contatori a zero. Il seek sull'altro
   // decoder avrebbe già contato anche il gruppo di avvio in anticipo.
   const seek=document.querySelector('video'),v=document.createElement('video')
   v.muted=true
   v.playsInline=true
   seek.replaceWith(v)
   v.src=seek.currentSrc
   const start=performance.now()
   await new Promise((resolve,reject)=>{
    const limit=setTimeout(()=>reject(Error('Lettura interrotta')),75000)
    v.onended=()=>{clearTimeout(limit);resolve()}
    v.onerror=()=>{clearTimeout(limit);reject(Error('Impossibile leggere il filmato'))}
    v.play().catch(reject)
   })
   const quality=v.getVideoPlaybackQuality()
   return {elapsed:(performance.now()-start)/1000,ended:v.ended,position:v.currentTime,
    frames:quality.totalVideoFrames,dropped:quality.droppedVideoFrames,
    width:innerWidth,height:innerHeight}
  })
  const reading=report.edge.playback
  assert.ok(reading.ended&&Math.abs(reading.position-60)<.06)
  assert.ok(Math.abs(reading.elapsed-60)<3)
  assert.ok(reading.frames>=1795&&reading.dropped<reading.frames*.02)
  assert.deepEqual(errors,[])
  console.log('Riproduzione in Edge',report.edge)
 }finally{
  await browser?.close()
  await unlink(ticket)
 }
}

if(command!=='audio'){
 metadata()
 await timeline()
 await images()
}
if(!shot)await audio()
if(command==='tutto')await play()
const check=shot?'controllo-campione.json':command==='audio'?'controllo-audio.json':'controllo.json'
await writeFile(path(check),JSON.stringify(report,null,2)+'\n')
console.log('Controlli completati',path(check))
