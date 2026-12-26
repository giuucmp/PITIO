// Un solo master stereo e fotogrammi originali. Selettore per timestamp,
// senza duplicare la velocità di gioco o interpolare le immagini.
import {openSync,closeSync,readSync,writeSync,readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {tagli} from './tagli.mjs'

const roll=resolve(process.argv[2]||'/tmp/pitio-riprese')
const out=join(roll,process.argv[3]||'montaggio')
mkdirSync(out,{recursive:true})
const fps=30,hz=48000,perFrame=hz/fps
const scratch=join(out,'fotogrammi.mjpg'),audio=join(out,'mix.f32')
const file=join(out,'PITIO-in-gioco.mp4')
const report=join(out,'rapporto.json')
const raw=process.env.MONTAGGIO
const parts=raw?JSON.parse(raw):tagli
const indexed=parts.map(([take,from,to])=>{
 const folder=join(roll,take)
 const source=JSON.parse(readFileSync(join(folder,'presa.json'),'utf8'))
 const {marks,video,sync,sr,first,voci,gaps}=source
 const origin=marks[0].ms
 function wall(offset){
  if(typeof offset==='number')return origin+offset*1000
  const [key,seconds]=Array.isArray(offset)?offset:[offset,0]
  const mark=marks.find(m=>m.name===key)
  assert(mark,'Punto di taglio mancante: '+key)
  return mark.ms+seconds*1000
 }
 const start=wall(from),end=wall(to),count=Math.round((end-start)*fps/1000)
 assert(!gaps.length&&count>0,'Audio da verificare: '+take)
 assert(start>=video[0].ms-20&&end<=video.at(-1).ms+30,'Taglio fuori dalla ripresa: '+take)
 // Sincronizzazione per inquadratura. Il centro dell'intervallo robusto
 // bilancia la deriva fra inizio e fine senza cambiare la velocità del master.
 const offsets=sync.filter(([ms])=>ms>=start&&ms<end).map(([ms,s])=>s*1000-(ms-start)).sort((a,b)=>a-b)
 assert(offsets.length>=10)
 const trim=Math.floor(offsets.length*.01)
 const delta=(offsets[trim]+offsets.at(-trim-1))/2
 const residual=offsets.map(v=>Math.abs(v-delta)).sort((a,b)=>a-b)
 const fit={p95:residual[Math.floor(offsets.length*.95)],max:residual.at(-1)}
 assert(fit.p95<12&&fit.max<17,'Sincronizzazione da verificare: '+take)
 const sample=ms=>Math.round((ms-start+delta)*sr/1000)-first
 const toWall=s=>start+s*1000-delta
 const lines=voci.filter(l=>toWall(l.at)<end&&toWall(l.end??l.at+l.duration)>start)
  .map(l=>({name:l.path.slice(8,-4),from:(toWall(l.at)-start)/1000,to:(toWall(l.end??l.at+l.duration)-start)/1000,duration:l.duration}))
 const events=source.eventi.filter(e=>e.t>=start&&e.t<end).map(e=>({...e,t:(e.t-start)/1000}))
 return {take,folder,start,end,count,video,fit,sample,sr,lines,events,origin}
})
const frames=indexed.reduce((n,x)=>n+x.count,0)
const duration=frames/fps
const bytes=Buffer.allocUnsafe(3*1024*1024)
const track=new Float32Array(frames*perFrame*2)
const output=openSync(scratch,'w')
const timeline=[]
let videoOffset=0
for(const [part,source] of indexed.entries()){
 const {take,folder,start,count,video,fit,sample,sr,lines,events,origin}=source
 const offset=videoOffset/fps
 const stats={take,offset,count,duration:count/fps,frames:[],sync:fit.p95,maxSync:fit.max,repeat:0,maxFreeze:0,
  lines:lines.map(v=>({...v,from:v.from+offset,to:v.to+offset})),
  events:events.map(e=>({...e,t:e.t+offset}))}
 const f=openSync(join(folder,'ripresa.mjpg'),'r')
 let cursor=0,last=-1,still=0
 for(let i=0;i<count;i++){
  const t=start+1000*i/fps
  // La superficie di Edge viene letta a 60 Hz. Durante i menu statici
  // conserviamo l'immagine a video invece di anticipare il fotogramma
  // della scena successiva per tutta la durata del caricamento.
  while(cursor+1<video.length&&video[cursor+1].ms<=t+1000/120)cursor++
  const frame=video[cursor]
  if(cursor===last){
   stats.repeat++
   still++
   stats.maxFreeze=Math.max(stats.maxFreeze,still)
  }else still=0
  last=cursor
  assert(frame.bytes<=bytes.length)
  assert.equal(readSync(f,bytes,0,frame.bytes,frame.pos),frame.bytes)
  assert.equal(writeSync(output,bytes,0,frame.bytes),frame.bytes)
  stats.frames.push({frame:videoOffset+i,file:cursor,source:(frame.ms-origin)/1000,errMs:frame.ms-t})
 }
 closeSync(f)
 const buf=readFileSync(join(folder,'master.f32'))
 const pcm=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4)
 // Raccordo breve a potenza costante. Nessuna base esterna e nessun
 // ritocco della voce. A 48 kHz ciascun campione entra una volta sola.
 const pre=part?Math.round(.046*hz):0
 const tail=part+1<indexed.length?Math.round(.046*hz):0
 const begin=sample(start),num=count*perFrame
 const step=sr/hz
 assert(begin>=pre*step&&begin+(num+tail)*step+1<=pcm.length/2,'Audio insufficiente in '+take)
 for(let n=-pre;n<num+tail;n++){
  const pos=begin+n*step
  const i=Math.floor(pos),fraction=pos-i
  let w=1
  if(pre&&n<pre)w=Math.sin(Math.PI*(n+pre)/(4*pre))
  if(tail&&n>num-tail)w=Math.cos(Math.PI*(n-num+tail)/(4*tail))
  for(let c=0;c<2;c++){
   const k=i*2+c
   const v=pcm[k]+(pcm[k+2]-pcm[k])*fraction
   track[(videoOffset*perFrame+n)*2+c]+=w*v
  }
 }
 console.log(take,offset.toFixed(2)+'–'+(offset+count/fps).toFixed(2)+'s',stats.repeat,'ripetuti, max',stats.maxFreeze,'fotogrammi',stats.lines.map(l=>l.name).join(' / '))
 timeline.push(stats)
 videoOffset+=count
}
closeSync(output)
let peak=0,power=0
for(const x of track){peak=Math.max(peak,Math.abs(x));power+=x*x}
assert(peak>0&&Number.isFinite(peak))
const level=.88/peak
for(let n=0;n<track.length/2;n++){
 const fade=Math.min(1,n/(.126*hz),(track.length/2-1-n)/(.62*hz))
 const gain=level*Math.sin(Math.PI*fade*.5)
 track[n*2]*=gain;track[n*2+1]*=gain
}
const rms=10*Math.log10(level*level*power/track.length)
console.log('Durata',duration.toFixed(3),'fotogrammi',frames,'picco originale',peak.toFixed(5),'guadagno',level.toFixed(3),'RMS',rms.toFixed(2))
writeFileSync(report,JSON.stringify({fps,hz,frames,duration,level,peak,rms,timeline}))
writeFileSync(audio,Buffer.from(track.buffer))
if(process.env.SOLO_DATI)process.exit(0)
assert(!existsSync(file),'Scegli una nuova cartella per la variante')
const visual='scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=pc:out_range=tv,format=yuv420p,'+
 'fade=t=in:start_frame=0:nb_frames=5,fade=t=out:start_frame='+(frames-17)+':nb_frames=16'
execFileSync('ffmpeg',['-nostdin','-v','error','-n','-f','mjpeg','-framerate',String(fps),'-i',scratch,
 '-f','f32le','-ar',String(hz),'-ac','2','-i',audio,
 '-map','0:v:0','-map','1:a:0','-vf',visual,'-fps_mode','cfr','-r',String(fps),
 '-c:v','libx264','-preset',process.env.PRESET||'slow','-crf',process.env.CRF||'20',
 '-g','60','-profile:v','high','-level:v','4.1','-pix_fmt','yuv420p','-threads','6',
 '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-color_range','tv',
 '-c:a','aac','-b:a','192k','-movflags','+faststart',
 '-metadata','title=P.I.T.I.O • In gioco',
 '-metadata','comment=Gameplay mobile da checkpoint di prova. Registrato in Microsoft Edge.',
 file],{stdio:'inherit'})
console.log(file)
