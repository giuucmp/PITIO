// Verifica la copia codificata confrontando il film e i dati di cattura.
// --edge riproduce l'intero MP4 a velocità normale in Edge locale silenzioso.
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {readFile,stat} from 'node:fs/promises'
import {join,basename} from 'node:path'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright-core'
import {roll,readJSON,writeJSON} from './storie-studio.mjs'
import {checkCuts,checkVoices} from './storie-riscontri.mjs'

const edition=process.argv.slice(2).find(a=>!a.startsWith('--'))||'montaggio'
assert(/^[a-z0-9_-]+$/i.test(edition))
const dir=join(roll,edition),file=join(dir,'PITIO-Storie.mp4')
const report=await readJSON(join(dir,'rapporto.json'))
const {cuts,actions,panels,markers}=await readJSON(join(dir,'tagli.json'))
const probe=(...args)=>JSON.parse(execFileSync('ffprobe',['-v','error','-of','json',...args,file],
 {encoding:'utf8',maxBuffer:6*1024*1024}))
const {streams,format}=probe('-show_streams','-show_format')
assert.equal(streams.length,2)
const [v,a]=streams
assert.deepEqual([v.codec_name,v.width,v.height,v.pix_fmt,v.avg_frame_rate,v.color_space,v.color_range],
 ['h264',1280,720,'yuv420p','30/1','bt709','tv'])
assert.deepEqual([a.codec_name,a.profile,a.channels,a.channel_layout,+a.sample_rate],['aac','LC',2,'stereo',48000])
assert(+a.bit_rate>=180000)
assert.equal(+v.nb_frames,report.frames)
assert.equal(+v.start_time,0);assert.equal(+a.start_time,0)
assert(Math.abs(v.duration-a.duration)<.002)
assert(Math.abs(format.duration-report.duration)<.002&&format.duration>=55&&format.duration<=95)
assert(!/\/Users\/|\/home\/|@|[a-z]:\\|https?:\/\//i.test(JSON.stringify([format.tags,v.tags,a.tags])))
const bytes=await readFile(file)
assert(bytes.indexOf('moov')>0&&bytes.indexOf('moov')<bytes.indexOf('mdat'))
const pts=probe('-select_streams','v','-show_entries','frame=best_effort_timestamp_time').frames
assert.equal(pts.length,report.frames)
for(const [i,t] of pts.entries())assert(Math.abs(t.best_effort_timestamp_time-i/30)<.00001)
const count=re=>actions.filter(e=>re.test(e.key)).length
assert(count(/^phone$/)>=1&&count(/^stories$/)>=1&&count(/^followStory:/)>=2)
assert.equal(count(/^tune$/),2)
assert.equal(count(/^route0$/),1)
assert.equal(count(/^peek$/),1)
assert.equal(count(/^tag\d+$/),12)
assert.equal(count(/^power$/),1)
assert.equal(count(/^serve$/),2)
assert.equal(count(/^add\d+$/),7)
assert.equal(count(/^lane\d$/),12)
assert.equal(count(/^shutter$/),4)
for(const key of ['camera','album','reward'])assert.equal(count(new RegExp('^'+key+'$')),1)
const lines=report.timeline.flatMap(part=>part.lines)
assert.deepEqual(lines.map(v=>v.name),[
 'giuseppe-story0','barbara-power','carabiniere-heart','barbara-story3','kate-story0','miky-story3'
],'Controllare le battute del montaggio')
const voices=new Set()
for(const line of lines){
 assert(Math.abs(line.to-line.from-line.duration)<.041,'Controllare la battuta '+line.name)
 if(line.name.includes('-story'))voices.add(line.name.split('-')[0])
}
assert.equal(voices.size,4)
let held=0,live=0,worstHold=0,highestSync=0
const shotStats=[]
for(const [index,part] of report.timeline.entries()){
 const [take,start,end]=cuts[index]
 assert.equal(take,part.take)
 const raw=await readJSON(join(roll,take,'presa.json'))
 const controls=await readJSON(join(roll,take,'controlli.json'))
 assert(controls.silent&&controls.current.music===0)
 assert(raw.music&&raw.foley&&!raw.gaps.length)
 assert.equal((await stat(join(roll,take,'master.f32'))).size,raw.n*4096*8)
 assert.equal((await stat(join(roll,take,'ripresa.mjpg'))).size,raw.video.at(-1).pos+raw.video.at(-1).bytes)
 assert(part.sync<10&&part.maxSync<16)
 assert(Math.abs(part.duration-(end-start))<.001)
 assert(part.lines.every(line=>line.from>=part.offset+.08&&line.to<=part.offset+part.duration-.08))
 let prev=-1,repeated=0
 for(const f of part.frames){
  const shot=raw.video[f.file]
  assert(shot.bytes>1000&&f.file>=prev)
  assert(Math.abs(shot.ms-raw.marks[0].ms-f.source*1000)<.01)
  const t=f.frame/report.fps
  const panel=panels.some(([from,to])=>t>=from-.07&&t<=to+.07)
  if(!panel)live++
  if(f.file===prev){
   assert(panel,'Fotogramma duplicato fuori dai pannelli '+take+' '+f.frame)
   assert(!(t>markers.disco.attacco+.15&&t<markers.disco.accordo-.08),'Nota in movimento ripetuta '+f.frame)
   held++;repeated++
  }
  prev=f.file
 }
 assert.equal(repeated,part.repeat)
 assert(part.maxFreeze<=5,'Fermo oltre il ciclo di ridisegno '+take)
 const name=basename(take)
 const success={radio:[1,1],bivio:[1,2],abito:[0,4],diva:[0,8],cucina:[3,1],disco:[2,6]}[name]
 if(success){
  const [chapter,stage]=success
  const stamp=raw.marks.find(m=>m.name==='tappa')
  assert(stamp&&stamp.step[chapter]===stage)
  assert(markers[name].tappa>part.offset&&markers[name].tappa<part.offset+part.duration)
 }
 worstHold=Math.max(worstHold,part.maxFreeze)
 highestSync=Math.max(highestSync,part.sync)
 shotStats.push({name,from:part.offset,to:part.offset+part.duration,frames:part.count,repeated,p95:part.sync})
}
const pass=spawnSync('ffmpeg',['-nostdin','-xerror','-hwaccel','none','-threads','2','-i',file,
 '-af','silencedetect=n=-50dB:d=0.25,ebur128=peak=true','-f','null','-'],
 {encoding:'utf8',maxBuffer:6*1024*1024})
assert.equal(pass.status,0,pass.stderr.slice(-500))
const log=pass.stderr
const peak=Number(log.match(/Peak:\s*(-?[.\d]+) dBFS/)?.[1])
const loudness=Number(log.match(/Integrated loudness:\s*I:\s*(-?[.\d]+) LUFS/)?.[1])
const silence=Math.max(0,...Array.from(log.matchAll(/silence_duration:\s*([.\d]+)/g),m=>Number(m[1])))
assert(peak<-.48&&peak>-4,'Picco fuori soglia '+peak)
assert(loudness>-22&&loudness<-14,'Livello fuori soglia '+loudness)
assert(silence<.72,'Interruzione audio '+silence)
const floats=b=>new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)
const reference=floats(await readFile(join(dir,'stereo.f32')))
const decoded=floats(execFileSync('ffmpeg',['-nostdin','-v','error','-i',file,'-vn','-f','f32le','pipe:1'],{maxBuffer:64*1024*1024}))
assert(Math.abs(reference.length-decoded.length)<2048)
let side=0,mid=0
for(let i=0;i<decoded.length;i+=2){
 side+=(decoded[i]-decoded[i+1])**2
 mid+=(decoded[i]+decoded[i+1])**2
}
const stereo=10*Math.log10(side/mid)
assert(stereo>-42&&stereo<1,'Campo stereo assente o anomalo')
// Confronto a ritardo nullo su ogni battuta, su tutti gli scatti e
// sull'attacco degli strumenti, dopo la rimozione del priming AAC.
const spots=[...lines.map(v=>v.from+.25),...actions.filter(e=>/^(shutter|lane\d|tune)$/.test(e.key)).map(e=>e.t)]
let minCorrelation=1
for(const t of spots){
 const start=2*Math.round(t*48000)
 let dot=0,xx=0,yy=0
 for(let i=start;i<start+2*12000;i++){
  const x=reference[i],y=decoded[i]
  dot+=x*y;xx+=x*x;yy+=y*y
 }
 minCorrelation=Math.min(minCorrelation,dot/Math.sqrt(xx*yy))
}
assert(minCorrelation>.94,'Verificare il ritardo dopo la codifica '+minCorrelation)
const audit={duration:+v.duration,frames:pts.length,audio:+a.duration,bytes:bytes.length,loudness,peak,stereo,silence,
 sha256:createHash('sha256').update(bytes).digest('hex'),
 minCorrelation,probes:spots.length,voices:[...voices],lines,held,live,worstHold,highestSync,shotStats}
audit.dialogue=checkVoices(decoded,lines)
audit.edits=await checkCuts(file,report.timeline,decoded)
console.log('H.264 1280×720 •',audit.duration,'s •',audit.frames,'fotogrammi a 30 fps •',(audit.bytes/1048576).toFixed(2),'MiB')
console.log('AAC LC 48 kHz stereo •',audit.audio,'s •',loudness,'LUFS •',peak,'dBTP • pausa max',silence,'s')
console.log('Orologi p95',highestSync.toFixed(2),'ms •',spots.length,'confronti PCM/AAC • correlazione minima',minCorrelation.toFixed(5))
console.log(held,'fotogrammi mantenuti soltanto nei pannelli •',live,'fotogrammi fuori menu senza duplicazioni')
console.log(lines.length,'battute intere •',voices.size,'personaggi nei vocali •',count(/^shutter$/),'foto')
console.log(audit.edits.cuts,'giunzioni •',audit.edits.checked,'fotogrammi confrontati con Edge • scarto massimo delle voci',
 Math.max(...audit.dialogue.map(v=>Math.abs(v.lag))),'campioni')
if(process.argv.includes('--edge')){
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--disable-background-networking']})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720},permissions:[],offline:true})
  await p.setContent('<body style="margin:0"><input type="file" hidden><video playsinline></video></body>')
  await p.locator('input').setInputFiles(file)
  audit.edge=await p.evaluate(async()=>{
   const v=document.querySelector('video')
   const url=URL.createObjectURL(document.querySelector('input').files[0])
   const ctx=new AudioContext({sampleRate:48000}),mute=ctx.createGain(),meter=ctx.createAnalyser()
   mute.gain.value=0
   ctx.createMediaElementSource(v).connect(meter).connect(mute).connect(ctx.destination)
   v.src=url
   await ctx.resume()
   let signal=0
   const samples=new Float32Array(512)
   const id=setInterval(()=>{
    meter.getFloatTimeDomainData(samples)
    if(samples.some(x=>Math.abs(x)>.005))signal++
   },100)
   const timeout=AbortSignal.timeout(115000)
   await new Promise((ok,fail)=>{
    timeout.onabort=()=>fail(Error('Fine del film non raggiunta'))
    v.onended=ok;v.onerror=()=>fail(Error('Errore di decodifica Edge'))
    v.play().catch(fail)
   })
   clearInterval(id)
   const q=v.getVideoPlaybackQuality()
   const result={version:navigator.userAgent.match(/Edg\/[0-9.]+/)?.[0],muted:mute.gain.value===0,ended:v.ended,signal,
    duration:v.duration,width:v.videoWidth,height:v.videoHeight,frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,
    decodedAudio:v.webkitAudioDecodedByteCount,decodedVideo:v.webkitVideoDecodedByteCount}
   await ctx.close()
   URL.revokeObjectURL(url)
   return result
  })
  console.log('Riproduzione in Edge',audit.edge)
  const edge=audit.edge
  assert(edge.version&&edge.muted&&edge.ended&&edge.width===1280&&edge.height===720)
  assert(Math.abs(edge.duration-audit.duration)<.002&&edge.frames>=pts.length-1)
  assert(edge.signal>500,'Il lettore non ha decodificato la colonna sonora')
 }finally{await browser.close()}
}
await writeJSON(join(dir,'controllo.json'),audit)
