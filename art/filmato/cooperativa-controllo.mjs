// node art/filmato/cooperativa-controllo.mjs output/film-coop-v3 [--edge]
// Confronta il file di consegna con i tempi delle quattro superfici e il PCM.
// --edge riproduce il film intero su loopback, a volume zero.
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {readFileSync,writeFileSync,statSync} from 'node:fs'
import {createServer} from 'node:http'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright-core'

const dir=resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))||'output/film-coop-v3')
const file=join(dir,'PITIO-cooperativa.mp4')
const json=(...parts)=>JSON.parse(readFileSync(join(dir,...parts),'utf8'))
const {frames,duration,fps,screens,times,lines,sr,maxSync,p95}=json('rapporto.json')
// Il tabellone mostra tutti i clienti in ordine da b0 a b5. Le trattative
// sono quelle di Giuseppe, Barbara, Miky e Kate, nell'ordine dei riquadri.
const piazza=json('piazza.json')
assert.deepEqual(piazza.board,['Salvo Loco','Sergio','La chiwawa','Pepè','Il Nano','Il custanchiolo'])
assert.deepEqual(piazza.offers,[1,3,0,4].map(i=>piazza.board[i]))
assert(times.incasso<times.clienti&&times.clienti+1.4<times.chiusura&&times.chiusura<times.risultati)
// Confrontiamo il modello decompresso da Edge con la copia della presa.
// In questo modo sei nomi aggiornati con i vecchi modelli non passano il controllo.
const glb=readFileSync(join(dir,'app','models','clienti.glb'))
const hash=createHash('sha256').update(glb).digest('hex')
assert.deepEqual(piazza.models,Array(4).fill(hash))
const model=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)))
const roots=model.scenes[model.scene??0].nodes.map(i=>model.nodes[i].name)
for(const i of piazza.board.keys())assert(roots.includes('cliente'+i),'Manca il modello di '+piazza.board[i])
const avatars=piazza.board.map((_,i)=>createHash('sha256')
 .update(readFileSync(join(dir,'app','art','ospite-'+i+'.webp'))).digest('hex'))
assert.equal(new Set(avatars).size,6,'Verificare i sei ritratti dei clienti')
console.log('Piazza Brignone ·',piazza.board.join(', '),'· modelli verificati sulle quattro finestre')
const probe=(...args)=>JSON.parse(execFileSync('ffprobe',['-v','error','-of','json',...args,file]))
const {streams,format}=probe('-show_streams','-show_format')
assert.equal(streams.length,2)
const [video,audio]=streams
assert.deepEqual([video.codec_name,video.pix_fmt,video.width,video.height,video.avg_frame_rate,
 video.color_space,video.color_range,+video.nb_frames],['h264','yuv420p',1688,780,'30/1','bt709','tv',1470])
assert.deepEqual([audio.codec_name,audio.profile,audio.channel_layout,audio.channels,+audio.sample_rate,audio.tags.language],
 ['aac','LC','stereo',2,48000,'ita'])
assert(+video.start_time===0&&+audio.start_time===0&&Math.abs(video.duration-audio.duration)<.002)
assert(Math.abs(format.duration-49)<.002&&Math.abs(video.duration-duration)<.001)
assert(!/https?:\/\/|\/Users\/|\/home\/|@/i.test(JSON.stringify([video.tags,audio.tags,format.tags])))
const bytes=readFileSync(file)
assert(bytes.indexOf('moov')>0&&bytes.indexOf('moov')<bytes.indexOf('mdat'))
const pts=probe('-select_streams','v','-show_entries','frame=best_effort_timestamp_time').frames
assert.equal(pts.length,frames)
for(const [i,t] of pts.entries())assert(Math.abs(t.best_effort_timestamp_time-i/fps)<.00001)
console.log(video.width+'×'+video.height,video.codec_name,frames,'fotogrammi a',fps,'fps',video.duration+' s')

const master=json('giuseppe','presa.json'),begin=master.marks.find(m=>m.name==='inizio').ms
assert(master.music&&master.foley&&master.sr===sr&&maxSync<16&&p95<10)
assert.equal(statSync(join(dir,'giuseppe','master.f32')).size,master.n*4096*8)
assert.deepEqual(screens.map(s=>s.hero),['giuseppe','barbara','miky','kate'])
const sources=[]
for(const {hero,received,repeat,maxFreeze} of screens){
 const {video:source}=json(hero,'presa.json'),panels=json(hero,'pannelli.json')
 assert.equal(source.length,received)
 assert.equal(statSync(join(dir,hero,'ripresa.mjpg')).size,source.at(-1).pos+source.at(-1).bytes)
 const captions=panels.filter(p=>p.subtitle)
 assert(captions.length>0&&panels.some(p=>p.mode==='film'),'Sottotitoli o scalo assenti per '+hero)
 if(hero==='giuseppe'){
  for(const re of [/termica attiva/i,/sono otto/i,/Sergio .*fatto/i,/affare fatto/i])assert(captions.some(p=>re.test(p.subtitle)),String(re))
 }
 // Durante un pannello la scena 3D del gioco si aggiorna a 6 Hz.
 // Separiamo i fotogrammi mantenuti dal compositore nei tratti in movimento.
 let pos=0,previous=-1,holds=0,active=0,run=0,longest=0
 for(let f=0;f<frames;f++){
  const t=begin+1000*f/fps
  while(pos+1<source.length&&source[pos+1].ms<=t+1000/120)pos++
  const held=pos===previous
  if(held)holds++
  const moving=panels.findLast(p=>p.ms<=t)?.mode!=='pannello'&&!panels.some(p=>Math.abs(p.ms-t)<110)
  if(held&&moving){active++;longest=Math.max(longest,++run)}
  else run=0
  previous=pos
 }
 assert.equal(holds,repeat)
 const entry={hero,received,captions:captions.length,holds,maxFreeze,active,longest}
 sources.push(entry)
 console.log(hero,'· didascalie',captions.length,'· ripetizioni in movimento',active,'· serie più lunga',longest)
 assert(longest<=2,'Verificare il movimento di '+hero)
}
// La piazza può aggiungere voci dei clienti. Controlliamo tutte le clip
// effettivamente avviate dal gioco, incluse quelle durante la trattativa.
const recorded=master.voci.filter(v=>v.at>=master.first/sr)
assert.deepEqual(lines.map(l=>'/voices/'+l.name+'.mp3'),recorded.map(v=>v.path))
assert.deepEqual(lines.slice(0,4).map(l=>l.name.replace(/^[a-z]+-piece$/,'recupero')),
 ['giuseppe-power','recupero','barbara-eight','capitano-lampedusa'])
const market=lines.filter(l=>l.from>=times.piazza&&l.to<=times.risultati)
assert.deepEqual(market.filter(l=>l.name.startsWith('cliente1-')||l.name==='giuseppe-deal').map(l=>l.name),
 ['cliente1-0','cliente1-1','cliente1-sold','giuseppe-deal'])
assert.equal(lines.at(-1)?.name,'barbara-finish')
for(const line of lines){
 assert(line.from>0&&line.to<=duration-.467&&line.to-line.from>=line.duration-line.offset-.055,line.name)
}
const scan=spawnSync('ffmpeg',['-nostdin','-hide_banner','-xerror','-threads','3','-i',file,
 '-af','silencedetect=n=-50dB:d=0.25,ebur128=peak=true','-f','null','-'],{encoding:'utf8',maxBuffer:6*1024*1024})
assert.equal(scan.status,0,scan.stderr.slice(-500))
const log=scan.stderr
const peak=Number(log.match(/Peak:\s*(-?[.\d]+) dBFS/)?.[1])
const loudness=Number(log.match(/Integrated loudness:\s*I:\s*(-?[.\d]+) LUFS/)?.[1])
const pause=Math.max(0,...Array.from(log.matchAll(/silence_duration:\s*([.\d]+)/g),m=>Number(m[1])))
console.log('AAC stereo 48 kHz ·',loudness,'LUFS ·',peak,'dBTP · pausa massima',pause,'s')
assert(peak<-.3&&peak>-4&&loudness>-23&&loudness<-13&&pause<1.6)
const pcm=(...args)=>{
 const b=execFileSync('ffmpeg',['-nostdin','-v','error',...args,'-vn','-ar','48000','-f','f32le','pipe:1'],
  {maxBuffer:32*1024*1024})
 return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)
}
const ref=pcm('-f','f32le','-ac','2','-ar',String(sr),'-i',join(dir,'master-mix.f32'))
const aac=pcm('-i',file)
assert(Math.abs(ref.length-aac.length)<2048)
// Anche un master con una voce muta passerebbe il confronto con la sua
// codifica AAC. Cerchiamo ogni battuta originale nel mix, senza spostarla.
for(const line of lines){
 const voice=pcm('-i',join(dir,'app','voices',line.name+'.mp3'),'-ac','1')
 const start=Math.round(48000*line.from),skip=Math.round(48000*line.offset)
 let xx=0,xy=0,yy=0
 for(let i=skip;i<voice.length;i++){
  const j=2*(start+i-skip)
  const x=voice[i],y=(aac[j]+aac[j+1])*.5
  xx+=x*x;xy+=x*y;yy+=y*y
 }
 line.correlation=xy/Math.sqrt(xx*yy)
 assert(line.correlation>.8,'Controllare la battuta '+line.name+' nel mix stereo')
}
let side=0,mid=0
for(let i=0;i<aac.length;i+=2){
 side+=(aac[i]-aac[i+1])**2
 mid+=(aac[i]+aac[i+1])**2
}
const stereo=10*Math.log10(side/mid)
assert(stereo>-45&&stereo<1,'Canali identici o fuori fase')
// Correlazione senza spostare i campioni AAC. Ogni battuta e ogni scena
// principale devono essere nello stesso punto della traccia di montaggio.
const points=[...lines.map(l=>l.from+.25),times.sigilli,times.piazza,times.controfferta,times.vendite]
let correlation=1
for(const t of points){
 const start=2*Math.round(t*48000)
 let xx=0,xy=0,yy=0
 for(let j=start;j<start+24000;j++){
  const x=ref[j],y=aac[j]
  xx+=x*x;xy+=x*y;yy+=y*y
 }
 correlation=Math.min(correlation,xy/Math.sqrt(xx*yy))
}
console.log(lines.length,'battute · scarto p95',p95.toFixed(2),'ms · correlazione minima',correlation.toFixed(5))
assert(correlation>.94)
const stills={
 '01-poteri':times.poteri+.94,'02-sigilli':times.sigilli+1.51,'03-raccolta':times.raccolta+.72,
 '04-piazza':times.offerte-.56,'05-controfferta':times.passaparola-.34,
 '06-passaparola':times.passaparola+.58,'07-risultati':times.risultati+1.64
}
for(const [name,time] of Object.entries(stills)){
 const path=join(dir,name+'.png')
 execFileSync('ffmpeg',['-nostdin','-v','error','-y','-threads','2','-ss',String(time),'-i',file,
  '-frames:v','1','-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24','-threads','2',path])
 const png=readFileSync(path)
 assert.equal(png.readUInt32BE(16),video.width)
 assert.equal(png.readUInt32BE(20),video.height)
}
const audit={duration,frames,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),
 piazza:{board:piazza.board,offers:piazza.offers,modelsSha256:hash,portraitsSha256:avatars},
 audio:+audio.duration,loudness,peak,pause,stereo,correlation,points:points.length,p95,maxSync,lines,sources,stills}
if(process.argv.includes('--edge')){
 const server=createServer((req,res)=>{
  if(req.url==='/'){
   res.writeHead(200,{'Content-Type':'text/html'})
   return res.end('<!doctype html><meta name="viewport" content="width=device-width"><video style="width:100%" muted playsinline src="/film.mp4"></video>')
  }
  if(req.url!=='/film.mp4'){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':bytes.length})
  res.end(bytes)
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const host='http://127.0.0.1:'+server.address().port
 let browser
 try{
  browser=await chromium.launch({channel:'msedge',headless:true,args:[
   '--mute-audio','--disable-speech-api','--disable-background-networking',
   '--disable-gpu','--disable-accelerated-video-decode',
   '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'
  ]})
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,permissions:[],serviceWorkers:'block'})
  await p.route('**/*',r=>new URL(r.request().url()).origin===host?r.continue():r.abort())
  await p.goto(host,{waitUntil:'domcontentloaded'})
  audit.edge=await p.evaluate(async()=>{
   const v=document.querySelector('video')
   v.muted=true;v.volume=0
   await new Promise((ok,fail)=>{
    AbortSignal.timeout(70000).onabort=()=>fail(Error('Fine del film non raggiunta'))
    v.onended=ok;v.onerror=()=>fail(Error('Errore di decodifica Edge'))
    v.play().catch(fail)
   })
   const q=v.getVideoPlaybackQuality()
   return {version:navigator.userAgent.match(/Edg\/[0-9.]+/)?.[0],muted:v.muted,ended:v.ended,duration:v.duration,
    width:v.videoWidth,height:v.videoHeight,frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,
    corrupted:q.corruptedVideoFrames,audio:v.webkitAudioDecodedByteCount,video:v.webkitVideoDecodedByteCount}
  })
  console.log('Riproduzione in Edge',audit.edge)
  const e=audit.edge
  assert(e.version&&e.muted&&e.ended&&e.width===video.width&&e.height===video.height)
  assert(Math.abs(e.duration-duration)<.002&&e.frames>=frames-1&&e.audio>0&&e.video>0)
  assert(e.dropped===0&&e.corrupted===0,'Fotogrammi persi o corrotti')
 }finally{
  await browser?.close()
  server.close()
 }
}
writeFileSync(join(dir,'controllo.json'),JSON.stringify(audit,null,2))
console.log('Verificati',file,'e',Object.keys(stills).length,'PNG')
