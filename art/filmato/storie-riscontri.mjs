// Riscontri indipendenti sulla decodifica finale. Solo file locali.
import {execFileSync} from 'node:child_process'
import {open} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {roll,readJSON} from './storie-studio.mjs'

const ff=(args,input)=>execFileSync('ffmpeg',['-nostdin','-v','error','-hwaccel','none','-threads','1',
 '-filter_threads','1',...args,'pipe:1'],{input,maxBuffer:40*1024*1024})

// Ricerca del ritardo sul segnale originale già distribuito col gioco.
// Il confronto include l'orchestra, il riverbero e l'ambiente registrato.
export function checkVoices(decoded,lines){
 const mono=new Float32Array(decoded.length/2)
 for(let i=0;i<mono.length;i++)mono[i]=(decoded[i*2]+decoded[i*2+1])*.5
 return lines.map(({name,from})=>{
  assert(/^[a-z0-9-]+$/.test(name))
  const path=fileURLToPath(new URL('../../public/voices/'+name+'.mp3',import.meta.url))
  const audio=ff(['-i',path,'-vn','-ar','48000','-ac','1','-f','f32le'])
  const reference=new Float32Array(audio.buffer,audio.byteOffset,audio.byteLength/4)
  const start=Math.round(from*48000)
  const correlate=(lag,step)=>{
   let xx=0,yy=0,xy=0
   for(let i=0;i<reference.length;i+=step){
    const x=reference[i],y=mono[start+lag+i]
    xx+=x*x;yy+=y*y;xy+=x*y
   }
   return xy/Math.sqrt(xx*yy)
  }
  let peak=0,lag=0
  for(let n=-384;n<=384;n++){
   const r=correlate(n,43)
   if(r>peak){peak=r;lag=n}
  }
  const correlation=correlate(lag,1)
  assert(correlation>.87&&Math.abs(lag)<=3,'Riscontro voce '+name+' '+lag+' campioni, r='+correlation)
  return {name,lag,correlation}
 })
}

// Confronto di luminanza prima e dopo ciascuna giunzione. L'immagine
// di riferimento è il JPEG inviato da Edge, individuato nella ripresa grezza.
export async function checkCuts(file,parts,decoded){
 const list=[]
 for(const [i,p] of parts.entries()){
  const raw=await readJSON(join(roll,p.take,'presa.json'))
  const stream=await open(join(roll,p.take,'ripresa.mjpg'),'r')
  try{
   const frames=[...(i?p.frames.slice(0,2):[]),...(i<parts.length-1?p.frames.slice(-2):[])]
   for(const f of frames){
    const {pos,bytes}=raw.video[f.file],buffer=Buffer.allocUnsafe(bytes)
    const result=await stream.read(buffer,0,bytes,pos)
    assert.equal(result.bytesRead,bytes)
    list.push({frame:f.frame,buffer})
   }
  }finally{await stream.close()}
 }
 const filter='scale=160:90:flags=area,format=gray'
 const project=['-pix_fmt','gray','-fps_mode','passthrough','-threads','1','-f','rawvideo']
 const expected=ff(['-f','mjpeg','-i','pipe:0','-vf',
  'scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=pc:out_range=tv,format=yuv420p,'+filter,
  ...project],Buffer.concat(list.map(item=>item.buffer)))
 const pick=list.map(v=>'eq(n,'+v.frame+')').join('+')
 const actual=ff(['-i',file,'-an','-vf',"select='"+pick+"',"+filter,...project])
 const pixels=160*90
 assert.equal(expected.length,list.length*pixels)
 assert.equal(actual.length,expected.length)
 let maxError=0,maxJump=0
 for(const [n,{frame}] of list.entries()){
  let diff=0
  for(let i=n*pixels;i<(n+1)*pixels;i++)diff+=Math.abs(expected[i]-actual[i])
  maxError=Math.max(maxError,diff/pixels)
  assert(diff<3*pixels,'Verificare il fotogramma '+frame)
  if(n%4===2){
   const j=frame*1600*2
   maxJump=Math.max(maxJump,Math.abs(decoded[j]-decoded[j-2]),Math.abs(decoded[j+1]-decoded[j-1]))
  }
 }
 assert(maxJump<.22,'Salto al taglio oltre la soglia')
 return {cuts:parts.length-1,checked:list.length,maxError,maxJump}
}
