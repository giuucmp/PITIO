// Controlli ripetibili sulla copia di montaggio e sul suo rapporto locale.
import {readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {spawnSync,execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const base=resolve(process.argv[2]||'/tmp/pitio-riprese/montaggio')
const path=join(base,'PITIO-in-gioco.mp4')
const report=JSON.parse(readFileSync(join(base,'rapporto.json'),'utf8'))
const probe=(...args)=>JSON.parse(execFileSync('ffprobe',['-v','error','-of','json',...args,path],{encoding:'utf-8'}))
const {streams,format}=probe('-show_streams','-show_format')
const mp4=readFileSync(path)
assert(mp4.indexOf('moov')>0&&mp4.indexOf('moov')<mp4.indexOf('mdat'),'Il file deve usare faststart')
assert.equal(streams.length,2)
const [video,audio]=streams
assert.equal(video.codec_name,'h264')
assert.equal(video.pix_fmt,'yuv420p')
assert.equal(video.avg_frame_rate,'30/1')
assert(video.width>video.height&&video.height>=720)
assert.equal(audio.codec_name,'aac')
assert.equal(+audio.sample_rate,48000)
assert.equal(audio.channels,2)
assert.equal(+video.nb_frames,report.frames)
assert(Math.abs(video.duration-audio.duration)<1/30)
assert(Math.abs(format.duration-report.duration)<1/30)
assert(format.duration>=40&&format.duration<=75)
const stamps=probe('-select_streams','v','-show_entries','frame=best_effort_timestamp_time').frames
assert.equal(stamps.length,report.frames)
for(const [i,t] of stamps.entries())assert(Math.abs(t.best_effort_timestamp_time-i/30)<.00001)
const lines=report.timeline.flatMap(part=>part.lines)
const invalid=lines.filter(line=>line.to-line.from<line.duration-.04||line.from<0||line.to>report.duration)
assert.deepEqual(invalid,[],'Dialogo interrotto')
const reels=new Map()
for(const {take} of report.timeline){
 if(reels.has(take))continue
 const data=JSON.parse(readFileSync(join(base,'..',take,'presa.json'),'utf8'))
 assert(data.music>0&&data.foley>0&&!data.gaps.length,'Presa stereo incompleta in '+take)
 reels.set(take,data)
}
function shot(take,key){
 const {marks}=reels.get(take)
 const point=marks.find(m=>m.name===key)
 assert(point,'Marcatore mancante in '+take+' • '+key)
 const sec=(point.ms-marks[0].ms)/1000
 assert(report.timeline.some(p=>p.take===take&&p.frames.some(f=>Math.abs(f.source-sec)<.2)),
  'Azione assente dal montaggio • '+key)
 return point
}
function diversion(take,key,hero,guard){
 const m=shot(take,key)
 assert(m.id===hero&&m.fx>0&&m.near.some(([type,,,who])=>type===guard&&who===hero),'Diversivo assente • '+hero)
}
diversion('cuore','cuore','barbara','carabiniere')
const container=shot('sonar','trovato')
assert(container.light&&container.at==='p7'&&container.kind==='seal')
assert.equal(shot('sonar','raccolto').pieces[5],'p7')
const thermal=shot('telefono','termica')
assert(thermal.id==='giuseppe'&&thermal.fx>0&&!thermal.light)
assert.equal(shot('telefono','risposta').id,'barbara')
assert.equal(shot('telefono','porta').panel,'wc')
diversion('bit','ritirata','miky','carabiniere')
assert.equal(shot('bit','bottino').pieces[6],'p1')
diversion('luna','scialuppa','kate','cane')
assert.equal(shot('luna','otto').pieces[7],'p8')
assert.equal(shot('luna','sbarco').mode,'Lampedusa')
const mercato=report.timeline.at(-1).take
const sale=shot(mercato,'vendita'),score=shot(mercato,'punteggio')
const counter=shot(mercato,'rilancio')
// Le bobine anteriori ai sei clienti non conservano il nome nel marcatore.
if(mercato==='sergio'||counter.cliente!=null){
 assert.equal(counter.cliente,'Sergio')
 assert.deepEqual(counter.clienti,['cliente0','cliente1','cliente2','cliente3','cliente4','cliente5'])
 assert.deepEqual([counter.prezzo,shot(mercato,'aumento').prezzo,shot(mercato,'pari').prezzo],[54,55,56])
}
assert(sale.id==='giuseppe'&&sale.sold===1&&sale.cash===87)
assert(score.phase==='end'&&score.stock===7&&score.score===457)
let still=0
for(const part of report.timeline){
 assert(part.maxFreeze<=5,'Fermo oltre il ritmo di aggiornamento dei menu')
 assert(part.sync<12,'Scarto audio eccessivo')
 assert(part.lines.every(line=>line.from>=part.offset-.04&&line.to<=part.offset+part.duration+.04))
 // Nei menu l'app congela la scena 3D e il browser consegna soltanto
 // le variazioni della grafica. Verifichiamo le immagini ripetute una per
 // una, ammettendole solo mentre è visibile un pannello o un sigillo.
 const {marks,eventi}=reels.get(part.take)
 const origin=marks[0].ms
 const at=name=>marks.find(m=>m.name===name)?.ms
 const panels=[[at('sigillo'),at('raccolto')||at('otto')],[at('richiesta'),at('chiamata')],
  [at('offerta'),at('vendita')],[at('punteggio'),at('fine')]]
 for(const [i,e] of eventi.entries()){
  if(e.label!=='phone')continue
  const end=eventi.slice(i+1).find(x=>/^(call:|sail:|finish|close)/.test(x.label))
  if(end)panels.push([e.t,end.t])
 }
 let previous=-1
 for(const frame of part.frames){
  if(frame.file===previous){
   const instant=frame.source*1000+origin
   assert(panels.some(([a,b])=>instant>=a-50&&instant<=b+50),'Scatto al fotogramma '+frame.frame)
   still++
  }
  previous=frame.file
 }
}
const check=spawnSync('ffmpeg',['-nostdin','-xerror','-i',path,'-af','silencedetect=n=-50dB:d=0.25,ebur128=peak=true',
 '-f','null','-'],{encoding:'utf-8',maxBuffer:4*1024*1024})
assert.equal(check.status,0,check.stderr.slice(-500))
const log=check.stderr
const peak=Number(log.match(/Peak:\s*(-?[.\d]+) dBFS/)?.[1])
const loudness=Number(log.match(/Integrated loudness:\s*I:\s*(-?[.\d]+) LUFS/)?.[1])
const silence=Math.max(0,...Array.from(log.matchAll(/silence_duration:\s*([.\d]+)/g),m=>Number(m[1])))
assert(peak<-.3&&peak>-4)
assert(loudness>-23&&loudness<-13)
assert(silence<1.6)
// Anche un file con due tracce identiche verrebbe dichiarato stereo.
// Confrontiamo i due canali dopo la decodifica AAC.
const bytes=execFileSync('ffmpeg',['-nostdin','-v','error','-i',path,'-map','0:a:0','-f','f32le','pipe:1'],
 {maxBuffer:40*1024*1024})
const pcm=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
let left=0,right=0,diff=0
for(let n=0;n<pcm.length;n+=2){
 left+=pcm[n]**2
 right+=pcm[n+1]**2
 diff+=(pcm[n]-pcm[n+1])**2
}
assert(left&&right&&diff/(left+right)>1e-5,'Stereo assente o canale muto')
console.log(video.width+'×'+video.height,video.codec_name,video.pix_fmt,video.duration+' s',video.nb_frames+' frame a 30 fps')
console.log('Master',audio.duration+' s',audio.codec_name,audio.sample_rate+' Hz',loudness+' LUFS',peak+' dBTP')
console.log('Scarto fra orologi p95',Math.max(...report.timeline.map(p=>p.sync)).toFixed(2)+' ms')
console.log(still,'fermi nei pannelli. Nessun fotogramma ripetuto nelle scene in movimento.')
console.log(lines.length,'battute intere. Pausa massima',silence.toFixed(2)+' s')
console.log('Canali distinti. Cinque scene convalidate, vendita',counter.cliente?'a '+counter.cliente:'in piazza','per',sale.cash,'G e',score.score,'punti.')
console.log('Avvio rapido, decodifica e cadenza verificati.',(mp4.length/1048576).toFixed(1)+' MiB')
