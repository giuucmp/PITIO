// node art/filmato/clienti-piazza-controllo.mjs [tutto|audio] [bobina]
import {execFileSync,spawnSync} from 'node:child_process'
import {readFile,mkdir,writeFile,unlink} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {marketLines} from '../../src/market-characters.js'

const [command='tutto',reel='']=process.argv.slice(2)
assert.ok(command==='audio'||command==='tutto')
assert.match(reel,/^[\w-]*$/)
const folder=resolve('output/film-clienti',reel),path=p=>join(folder,p)
const audio=command==='audio',file=path(audio?'piazza.wav':'PITIO-Clienti.mp4')
const report={},hz=48000,seconds=34,fps=30
const digest=async f=>createHash('sha256').update(await readFile(f)).digest('hex')
const score=JSON.parse(await readFile(path('suono.json'),'utf8'))
assert.equal(score.sha,await digest(path('piazza.wav')))
assert.equal(score.cues.length,7)
assert.ok(score.notes>200&&score.fx>18)
assert.ok(Math.min(...score.margins)>7)
function pcm(f,channels){
 const b=execFileSync('ffmpeg',['-v','error','-i',f,'-map','0:a:0','-vn','-ar',String(hz),'-ac',String(channels),
  '-f','f32le','pipe:1'],{maxBuffer:24*1024*1024})
 return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)
}
function corr(a,b,from,end,skip=0){
 let aa=0,bb=0,ab=0
 for(let j=from;j<end;j++){
  const x=a[j],y=b[j+skip]
  aa+=x*x;bb+=y*y;ab+=x*y
 }
 return ab/Math.sqrt(Math.max(1e-14,aa*bb))
}
async function inspectAudio(){
 const master=pcm(path('piazza.wav'),2),played=audio?master:pcm(file,2)
 const samples=seconds*hz,mono=new Float32Array(samples)
 assert.equal(master.length,2*samples)
 assert.ok(played.length>=2*samples&&played.length<=2*(samples+1024))
 let peak=0,power=0,side=0
 for(let i=0;i<samples;i++){
  const a=played[2*i],b=played[2*i+1]
  mono[i]=(a+b)*.5
  side+=(a-b)**2
  power+=a*a+b*b
  peak=Math.max(peak,Math.abs(a),Math.abs(b))
 }
 const response=spawnSync('ffmpeg',['-hide_banner','-nostats','-i',file,'-map','0:a:0','-vn','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],{encoding:'utf8'})
 assert.equal(response.status,0,response.stderr)
 const ebu=response.stderr.split('Summary:').at(-1)
 const loudness=Number(ebu.match(/I:\s*([-\d.]+) LUFS/)?.[1])
 const truePeak=Number(ebu.match(/Peak:\s*([-\d.]+) dBFS/)?.[1])
 const tracks={truePeak,loudness,peak,wideness:side/power,corr:corr(master,played,0,master.length)}
 console.log(tracks)
 assert.ok(loudness>-22&&loudness<-12&&truePeak<-.25)
 assert.ok(tracks.corr>.97&&tracks.wideness>.00008)
 report.sound=tracks
 const dialogue=[]
 for(const cue of score.cues){
  assert.equal(cue.text,marketLines[cue.voice])
  const src='public/voices/'+cue.voice+'.mp3'
  assert.equal(cue.sha,await digest(src))
  const wave=pcm(src,1),offset=cue.at*hz/fps
  assert.ok(cue.end*hz/fps-offset-wave.length>hz*.4)
  const full=corr(wave,mono,0,wave.length,offset)
  let word=wave.length
  while(word>1200){
   let energy=0
   for(let j=word-1200;j<word;j++)energy+=wave[j]**2
   if(energy/1200>.000022)break
   word-=1200
  }
  const last=corr(wave,mono,word-Math.min(word,.416*hz),word,offset)
  dialogue.push({name:cue.name,key:cue.voice,text:cue.text,full,last,begin:cue.at/fps,end:(word+offset)/hz})
 }
 console.table(dialogue.map(({name,key,full,last})=>({name,key,full,last})))
 for(const row of dialogue)assert.ok(row.full>.85&&row.last>.46,row.key+' copertura del parlato')
 report.dialogue=dialogue
}
async function inspectVideo(){
 const {streams,format}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]))
 const [v,a]=streams
 assert.equal(streams.length,2)
 assert.equal(v.codec_name,'h264')
 assert.equal(v.width,1280);assert.equal(v.height,720)
 assert.equal(v.display_aspect_ratio,'16:9')
 for(const field of ['color_space','color_transfer','color_primaries'])assert.equal(v[field],'bt709')
 assert.equal(v.pix_fmt,'yuv420p')
 assert.equal(v.avg_frame_rate,'30/1');assert.equal(v.r_frame_rate,'30/1')
 assert.equal(+v.nb_frames,1020)
 assert.equal(a.codec_name,'aac');assert.equal(a.channels,2)
 assert.equal(a.tags.language,'ita');assert.equal(+a.sample_rate,hz)
 for(const x of [v,a,format])assert.ok(Math.abs(+x.duration-seconds)<.001)
 const video={codec:v.codec_name,width:v.width,height:v.height,duration:+v.duration,fps,pictures:+v.nb_frames,
  audio:a.codec_name,hz,channels:a.channels,bytes:+format.size,sha:await digest(file)}
 console.log(video)
 report.video=video
 const log=JSON.parse(await readFile(path('film.json'),'utf8'))
 assert.equal(log.frames.length,seconds*fps)
 assert.deepEqual(log.cues,score.cues)
 for(const [name,sha] of Object.entries(log.assets))assert.equal(sha,await digest(name))
 const chapters=[]
 for(const c of log.cues){
  const frames=log.frames.slice(c.start,c.end)
  const spoken=frames.filter(f=>f.frame>=c.at&&(f.frame-c.at)/fps<c.duration)
  const lips=Math.max(...spoken.map(f=>f.jaw))
  const accessory=frames.filter(f=>f.point?.every(x=>Math.abs(x)<1)).length
  const side=Math.max(...frames.map(f=>Math.abs(f.eye[0])))
  const high=Math.max(...frames.map(f=>Math.abs(f.eye[1])))
  const run=Math.max(...frames.map(f=>f.displacement))
  assert.ok(frames.every((f,k)=>f.i===c.i&&f.frame===c.start+k))
  chapters.push({chapter:c.i,name:c.name,frames:frames.length,lips,accessory,side,high,run})
 }
 console.table(chapters)
 for(const c of chapters){
  assert.ok(c.lips>.46,'Labiale di '+c.name)
  assert.ok(c.side<.88&&c.high<.91,'Inquadratura di '+c.name)
  if([2,3].includes(c.chapter))assert.ok(c.accessory>32)
  if(c.chapter===6)assert.ok(c.run>6.8&&log.frames.at(-1).pieces===1)
 }
 report.chapters=chapters
 // Il mascherino del CRT resta dietro la tipografia. Leggiamo il video
 // decodificato a un quarto di scala per rilevare salti o scritte perse.
 const grey=execFileSync('ffmpeg',['-hide_banner','-v','error','-threads','3','-i',file,'-an',
  '-vf','scale=320:180:flags=area','-fps_mode','passthrough','-pix_fmt','gray','-f','rawvideo','pipe:1'],
  {maxBuffer:72*1024*1024})
 const span=320*180
 assert.equal(grey.length,span*seconds*fps)
 let minName=Infinity,minLine=Infinity,minMove=Infinity
 for(const {frame:f,i,local} of log.frames){
  const c=log.cues[i],begin=f*span
  let delta=0,heading=0,dialogue=0
  if(f>0){
   for(let j=begin+320*42;j<begin+320*148;j+=5)delta+=Math.abs(grey[j]-grey[j-span])
   minMove=Math.min(minMove,delta*5/(106*320))
  }
  if(local/fps>.31&&f<c.end-10&&(i!==6||local/fps<3.51)){
   for(let y=21;y<=45;y++)for(let x=10;x<128;x++)if(grey[begin+y*320+x]>190)heading++
   minName=Math.min(minName,heading)
  }
  if(f>=c.at&&(f-c.at)/fps<c.duration){
   for(let y=149;y<167;y++)for(let x=18;x<302;x++)if(grey[begin+y*320+x]>213)dialogue++
   minLine=Math.min(minLine,dialogue)
  }
 }
 report.image={minName,minLine,minMove}
 console.log(report.image)
 assert.ok(minName>55&&minLine>40&&minMove>.004,'Fotogramma o didascalia incompleta')
 const stamp=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23).replace('.',',')
 const srt=log.cues.map(({i,at,duration,name,text})=>
  [i+1,stamp(at/fps-.09)+' --> '+stamp(at/fps+duration+.47),name.toUpperCase(),text,''].join('\n')).join('\n')
 await writeFile(path('PITIO-Clienti.it.srt'),srt)
}
if(!audio)await inspectVideo()
await inspectAudio()


async function offline(){
 const output=path('verifica')
 await mkdir(output,{recursive:true})
 const local=path('.cinema-'+process.pid+'.html')
 let edge
 await writeFile(local,'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">'+
  '<style>body{margin:0;background:#050c1b}video{display:block;width:100vw;height:100dvh;object-fit:contain}</style>'+
  '<video muted playsinline src="PITIO-Clienti.mp4"></video>',{flag:'wx'})
 try{
  edge=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
  const page=await edge.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(local).href)
  const played=await page.evaluate(async()=>{
   const v=document.querySelector('video')
   const begin=performance.now()
   await new Promise((ok,fail)=>{
    const limit=setTimeout(()=>fail(Error('Filmato interrotto')),45600)
    v.onended=()=>{clearTimeout(limit);ok()}
    v.onerror=()=>{clearTimeout(limit);fail(Error('Lettura file'))}
    v.play().catch(fail)
   })
   const q=v.getVideoPlaybackQuality()
   return {width:v.videoWidth,height:v.videoHeight,muted:v.muted,offline:!navigator.onLine,elapsed:(performance.now()-begin)/1000,
    duration:v.duration,frames:q.totalVideoFrames,dropped:q.droppedVideoFrames}
  })
  console.log(played)
  assert.ok(played.offline&&played.muted)
  assert.equal(played.width,1280);assert.equal(played.height,720)
  assert.ok(played.frames>=1018&&played.dropped<20&&Math.abs(played.elapsed-seconds)<2)
  await page.setViewportSize({width:1280,height:720})
  for(const c of score.cues){
   const times=c.i===6?[.91,1.3,1.76,2.53,3.55,4.7,5.51]:[1.13,1.95,2.68]
   for(const t of times){
    await page.evaluate(sec=>new Promise((resolve,reject)=>{
     const v=document.querySelector('video')
     const timer=setTimeout(()=>reject(Error('Ricerca al secondo '+sec)),4100)
     v.onseeked=()=>{
      clearTimeout(timer)
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
       if(v.error||Math.abs(v.currentTime-sec)>.065)reject(Error('Ricerca imprecisa'))
       else resolve()
      }))
     }
     v.currentTime=sec
    }),c.start/fps+t)
    await page.screenshot({path:join(output,c.i+'-'+t+'.png')})
   }
  }
  assert.deepEqual(errors,[])
  report.edge={version:edge.version(),...played}
 }finally{
  await edge?.close()
  await unlink(local)
 }
}
if(!audio)await offline()
await writeFile(path(audio?'controllo-audio.json':'controllo.json'),JSON.stringify(report,null,2)+'\n')

