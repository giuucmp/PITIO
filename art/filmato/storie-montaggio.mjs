// I tagli seguono le azioni e la pulsazione (96 bpm) del tema originale.
// Nessuna interpolazione delle immagini, nessun cambio di velocità.
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {roll,readJSON,writeJSON} from './storie-studio.mjs'

const reel=process.env.BOBINA||'prima',version=process.argv[2]||'montaggio'
assert([reel,version].every(s=>/^[a-z0-9_-]+$/i.test(s)))
const target=join(roll,version)
const movie=join(target,'PITIO-Storie.mp4')
assert(!existsSync(movie),'Scegli un nome diverso per la copia di montaggio')
await mkdir(target,{recursive:true})
const parts=[
 // scena, numero di pulsazioni, marcatore di uscita, coda in secondi
 ['titolo',3,'continua',.033],
 ['partenza',16,'segui',.91],
 ['radio',15,'tappa',1.18],
 ['bivio',10,'tappa',1.14],
 ['abito',15,'tappa',1.08],
 ['diva',20,'saluto',.29],
 ['cucina',26,'tappa',1.06],
 ['basso',3,'prova',-.17],
 ['disco',24,'saluto',.306],
 ['agrumi',4,'scatto',.47],
 ['arancine',2,'scatto',.47],
 ['piano',2,'scatto',.47],
 ['faro',11,'ricordo',2.92]
]
const fps=30,hz=48000,beat=60/96
const cuts=[],actions=[],panels=[],markers={}
let elapsed=0,frames=0
for(const [name,beats,endAt,tail] of parts){
 const dir=join(roll,reel,name)
 const {marks,video,gaps,sr,voci}=await readJSON(join(dir,'presa.json'))
 const {silent,taps,current}=await readJSON(join(dir,'controlli.json'))
 assert(silent&&current.music===0,'Isolamento della presa '+name)
 assert(!gaps.length&&sr>=32000&&sr<=192000,'Controllare la registrazione '+name)
 const origin=marks[0].ms,time=ms=>(ms-origin)/1000
 const mark=Object.fromEntries(marks.map(m=>[m.name,time(m.ms)]))
 const n=Math.round((elapsed+beats)*beat*fps)-frames,duration=n/fps
 // Da «Altre storie» restiamo nell'elenco. Il breve rientro nel
 // telefono durante il cambio di giocatore è fuori dall'inquadratura.
 const start=name==='cucina'?mark.indice+.14:
  Math.max(time(video[0].ms)+.085,mark[endAt]+tail-duration)
 const stop=start+duration
 assert(Number.isFinite(start)&&stop<time(video.at(-1).ms)-.052,'Ripresa troppo corta '+name)
 const offset=frames/fps-start
 const stamp=t=>t+offset
 markers[name]=Object.fromEntries(Object.entries(mark).map(([k,t])=>[k,stamp(t)]))
 for(const t of taps){
  const at=time(t.at)
  if(at>=start&&at<stop)actions.push({t:stamp(at),key:t.key})
 }
 // Solo i menu in pausa dell'app hanno un aggiornamento a 6 Hz.
 const panel=(a,b)=>panels.push([Math.max(stamp(a),frames/fps),Math.min(stamp(b),stamp(stop))])
 if(mark.telefono!=null)panel(mark.telefono-.12,mark.segui??mark.mirino)
 if(mark.prova!=null&&mark.prova<stop)panel(mark.prova-.1,mark.tappa)
 if(mark.premio!=null)panel(mark.tappa-.07,mark.fine)
 assert(voci.every(v=>v.end&&v.offset===0),'Voce incompleta nella presa '+name)
 cuts.push([join(reel,name),start,stop])
 elapsed+=beats
 frames+=n
}
const duration=frames/fps
assert(duration>=55&&duration<=95)
await writeJSON(join(target,'tagli.json'),{cuts,actions,panels,markers})
const editor=fileURLToPath(new URL('./montaggio.mjs',import.meta.url))
execFileSync(process.execPath,[editor,roll,version],{stdio:'inherit',
 env:{...process.env,MONTAGGIO:JSON.stringify(cuts),SOLO_DATI:'1'}})
const report=await readJSON(join(target,'rapporto.json'))
assert.equal(report.frames,frames)
const lines=report.timeline.flatMap(part=>{
 for(const line of part.lines){
  assert(line.from>part.offset+.084&&line.to<part.offset+part.duration-.084&&
   line.to-line.from>=line.duration-.028,'Dialogo tagliato '+line.name)
 }
 return part.lines
})
for(const role of ['barbara','giuseppe','miky','kate']){
 assert(lines.some(v=>v.name.startsWith(role+'-story')),'Nota vocale mancante '+role)
}
const pcm=async path=>{
 const data=await readFile(path)
 return new Float32Array(data.buffer,data.byteOffset,data.byteLength/4)
}
const direct=await pcm(join(target,'mix.f32'))
const music=await pcm(join(roll,'orchestra.f32'))
const source=await readJSON(join(roll,'orchestra.json'))
assert(source.gaps===0&&source.voices===0&&source.foley===0&&source.bpm===96)
const first=Math.round(source.sr*source.attack)-source.first
assert.equal(direct.length,frames*2*hz/fps)
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const between=(t,start,end,attack,release)=>ease((t-start)/attack+1)*ease((end-t)/release+1)
const band=markers.disco
const handoff=(band.attacco+band.accordo)/2
const reprise=40*4*beat-duration
const sample=time=>{
 const x=first+time*source.sr,idx=Math.floor(x)
 return [idx*2,x-idx]
}
// Le parole restano nel mix di presa diretta. Al conteggio di Miky gli
// strumenti suonati dal giocatore prendono il posto del tema. Il tema
// rientra sulla risposta del ritornello e si risolve sul ricordo.
const final=new Float32Array(direct.length)
let peak=0
for(let n=0;n<direct.length/2;n++){
 const t=n/hz
 let voice=0,trim=1
 for(const {from,to,name} of lines){
  voice=Math.max(voice,between(t,from,to,.22,.46))
  if(name==='barbara-power')trim-=.16*between(t,from,to,.095,.028)
  if(name==='carabiniere-heart')trim+=.22*between(t,from,to,.028,.13)
 }
 const bandPart=between(t,band.attacco-.03,band.accordo+.09,.63,.61)
 const fade=Math.min(ease(t/.077),ease((duration-t)/.8))
 const bed=(.778-.59*voice)*(1-.931*bandPart)*fade
 const instrument=between(t,band.attacco-.08,band.accordo+.23,.49,.21)
 const sound=trim*(1.055+.42*instrument)/report.level
 const [a,k]=sample(t),[b,k2]=sample(t+reprise)
 const blend=ease((t-handoff+.31)/.62)
 for(let channel=0;channel<2;channel++){
  const i=2*n+channel
  const p=music[a+channel]+(music[a+2+channel]-music[a+channel])*k
  const q=music[b+channel]+(music[b+2+channel]-music[b+channel])*k2
  final[i]=sound*direct[i]+bed*((1-blend)*p+blend*q)
  peak=Math.max(peak,Math.abs(final[i]))
 }
}
assert(Number.isFinite(peak)&&peak>.02)
// Guadagno comune sulle due uscite. Il limite interviene solo sui picchi,
// compensando in campioni i 5 ms di anticipo del filtro.
const input=Buffer.from(final.buffer)
const pcmArgs=['-nostdin','-v','error','-f','f32le','-ar',String(hz),'-ac','2','-i','pipe:0']
const level=Math.min(1.575,1.08/peak)
const rendered=execFileSync('ffmpeg',[...pcmArgs,'-af',
 'volume='+level+',alimiter=limit=0.812:attack=5:release=90:level=0:latency=1',
 '-f','f32le','pipe:1'],{input,maxBuffer:input.length+65536})
assert.equal(rendered.length,input.length,'Il limitatore ha cambiato la durata')
const stereo=join(target,'stereo.f32')
await writeFile(stereo,rendered)
console.log('Presa diretta e orchestra •',lines.map(l=>l.name).join(' / '),'• guadagno',level.toFixed(3))
const filter='scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=pc:out_range=tv,format=yuv420p,'+
 'fade=t=in:start_frame=0:nb_frames=5,fade=t=out:start_frame='+(frames-19)+':nb_frames=18'
execFileSync('ffmpeg',['-nostdin','-v','error','-n','-hwaccel','none','-threads','1','-filter_threads','1',
 '-f','mjpeg','-framerate',String(fps),
 '-i',join(target,'fotogrammi.mjpg'),'-f','f32le','-ar',String(hz),'-ac','2','-i',stereo,
 '-map','0:v:0','-map','1:a:0','-map_metadata','-1','-vf',filter,
 '-fps_mode','cfr','-r',String(fps),'-c:v','libx264','-preset',process.env.PRESET||'slow',
 '-crf',process.env.CRF||'16.5','-threads',process.env.THREADS||'6','-pix_fmt','yuv420p','-profile:v','high','-level:v','4.1',
 '-g','60','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-color_range','tv',
 '-c:a','aac','-b:a','224k','-movflags','+faststart',
 '-metadata','title=P.I.T.I.O 1.1 • Storie di bordo',
 '-metadata','comment=Gameplay mobile registrato in Microsoft Edge. Musica, dialoghi ed effetti del gioco.',
 movie],{stdio:'inherit'})
console.log(movie)
