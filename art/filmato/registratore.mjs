// Registrazione locale della superficie di Edge e del bus master di P.I.T.I.O.
// Non usa microfono, dispositivi di cattura o instradamento audio del sistema.
import {openSync,closeSync,writeSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Prima di avviare l'app si duplica l'uscita Web Audio. Il ramo inoltrato
// al dispositivo resta silenzioso per l'intera durata della prova.
export function preparaAudio(){
 const connect=AudioNode.prototype.connect
 const read=Response.prototype.arrayBuffer,decode=BaseAudioContext.prototype.decodeAudioData
 const bytes=new WeakMap(),names=new WeakMap(),start=AudioBufferSourceNode.prototype.start
 const state=window.ripresa={sync:[],voci:[],eventi:[],raf:[],blocks:[],music:0,foley:0}
 state.ora=()=>performance.timeOrigin+performance.now()
 Response.prototype.arrayBuffer=async function(...args){
  const buf=await read.apply(this,args)
  if(this.ok&&this.url)bytes.set(buf,new URL(this.url).pathname)
  return buf
 }
 BaseAudioContext.prototype.decodeAudioData=async function(body,...args){
  const data=await decode.call(this,body,...args)
  names.set(data,bytes.get(body))
  return data
 }
 AudioNode.prototype.connect=function(node,...args){
  if(node===this.context.destination&&this.context instanceof AudioContext&&!state.master){
   const silent=state.silent=this.context.createGain()
   silent.gain.value=0
   connect.call(this,silent)
   connect.call(silent,node)
   state.master=this
   return node
  }
  return connect.call(this,node,...args)
 }
 AudioBufferSourceNode.prototype.start=function(at,offset,...args){
  const path=names.get(this.buffer)
  if(path?.startsWith('/voices/')){
   const record={path,at,offset,duration:this.buffer.duration}
   state.voci.push(record)
   this.addEventListener('ended',()=>{record.end=this.context.currentTime})
  }else if(path==='/music/pelagie.mp3')state.music++
  else if(path==='/sound/rumori.mp3')state.foley++
  return start.call(this,at,offset,...args)
 }
 document.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(button)state.eventi.push({t:state.ora(),label:button.dataset.do||button.className})
 },true)
}

// Ogni blocco stereo conserva il numero del primo campione nel clock
// dell'AudioContext. Il file viene scritto dopo la ripresa per evitare scatti.
const worklet=`
class PresaDiretta extends AudioWorkletProcessor {
 constructor(){
  super()
  this.offset=0
  this.chunk=new Float32Array(4096*2)
 }
 process(inputs){
  const [l,r]=inputs[0]
  if(!this.offset)this.start=currentFrame
  for(let i=0;i<128;i++){
   this.chunk[this.offset++]=l?.[i]||0
   this.chunk[this.offset++]=r?.[i]||0
  }
  if(this.offset===this.chunk.length){
   this.port.postMessage({at:this.start,pcm:this.chunk},[this.chunk.buffer])
   this.chunk=new Float32Array(4096*2)
   this.offset=0
  }
  return true
 }
}
registerProcessor('presa-diretta',PresaDiretta)
`

export async function accendi(p){
 await p.evaluate(async code=>{
  const r=window.ripresa,ctx=r.master.context
  const path=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
  await ctx.audioWorklet.addModule(path)
  URL.revokeObjectURL(path)
  const sink=r.sink=new AudioWorkletNode(ctx,'presa-diretta',{channelCount:2,channelCountMode:'explicit'})
  sink.port.onmessage=e=>r.blocks.push(e.data)
  r.master.connect(sink)
  sink.connect(r.silent)
  function frame(t){
   const wall=r.ora()
   r.raf.push(performance.timeOrigin+t)
   r.sync.push([wall,ctx.currentTime])
   r.id=requestAnimationFrame(frame)
  }
  r.id=requestAnimationFrame(frame)
 },worklet)
}

function percentile(list,ratio){
 const a=list.slice().sort((x,y)=>x-y)
 return a[Math.floor((a.length-1)*ratio)]
}

function clockFit(sync){
 // Due mediane su un ampio intervallo evitano sia l'errore dei blocchi da
 // 128 campioni sia l'accumulo di deriva rispetto ai timestamp del display.
 const offset=sync[0][0]
 const third=Math.floor(sync.length/3)
 const midpoint=a=>{
  const wall=percentile(a.map(([w])=>w-offset),.5)
  const diff=percentile(a.map(([w,s])=>s*1000-(w-offset)),.5)
  return {wall,diff}
 }
 const first=midpoint(sync.slice(0,third)),last=midpoint(sync.slice(-third))
 const slope=(last.diff-first.diff)/(last.wall-first.wall)
 const intercept=first.diff-slope*first.wall
 const residual=sync.map(([w,s])=>Math.abs(s*1000-((w-offset)*(1+slope)+intercept)))
 return {offset,slope,intercept,p95:percentile(residual,.95),max:Math.max(...residual)}
}

export async function registra(p,cdp,cartella,profilo){
 // I preparativi del checkpoint possono durare oltre un minuto. Il materiale
 // di montaggio inizia con questo preroll, non con i suoni dei menu.
 await p.evaluate(()=>{
  const {blocks,sync,raf,master}=ripresa,ctx=master.context
  const cutoff=Math.max(1,ctx.currentTime-.23)
  const first=blocks.findIndex(block=>block.at>=ctx.sampleRate*cutoff)
  if(first>0)blocks.splice(0,first)
  while(sync.length&&sync[0][1]<cutoff)sync.shift()
  raf.length=0
 })
 const file=openSync(join(cartella,'ripresa.mjpg'),'wx')
 const video=[],marks=[],faults=[]
 let pos=0,ended=false
 const handler=({data,sessionId,metadata:m})=>{
  cdp.send('Page.screencastFrameAck',{sessionId}).catch(e=>{if(!ended)faults.push(e.message)})
  if(ended)return
  const image=Buffer.from(data,'base64')
  const bytes=writeSync(file,image)
  if(bytes!==image.length)faults.push('Fotogramma incompleto')
  video.push({ms:1000*m.timestamp,pos,bytes})
  pos+=bytes
 }
 cdp.on('Page.screencastFrame',handler)
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:profilo.qualita,
  maxWidth:Math.round(profilo.width*profilo.dpr),maxHeight:Math.round(profilo.height*profilo.dpr),everyNthFrame:1})
 async function mark(name){
  const item=await p.evaluate(name=>({name,ms:ripresa.ora(),...watchShot()}),name)
  marks.push(item)
  return item
 }
 async function finish(){
  if(ended)return
  await cdp.send('Page.stopScreencast')
  ended=true
  cdp.off('Page.screencastFrame',handler)
  closeSync(file)
  const info=await p.evaluate(()=>{
   const {sink,blocks,master,sync,raf,eventi,voci,music,foley,id}=window.ripresa
   cancelAnimationFrame(id)
   sink.port.onmessage=null
   const gaps=[]
   for(let i=1;i<blocks.length;i++){
    const gap=blocks[i].at-blocks[i-1].at-4096
    if(gap)gaps.push([i,blocks[i].at,gap])
   }
   return {sync,raf,eventi,voci,music,foley,sr:master.context.sampleRate,first:blocks[0].at,n:blocks.length,gaps}
  })
  assert(video.length>12&&faults.length===0,'Fotogrammi non ricevuti')
  const pcm=openSync(join(cartella,'master.f32'),'wx')
  try{
   for(let i=0;i<info.n;i+=16){
    const piece=await p.evaluate(i=>ripresa.blocks.slice(i,i+16).map(({pcm})=>{
     const block=new Uint8Array(pcm.buffer)
     let str=''
     for(let j=0;j<block.length;j+=8192)str+=String.fromCharCode(...block.subarray(j,j+8192))
     return btoa(str)
    }),i)
    for(const chunk of piece)writeSync(pcm,Buffer.from(chunk,'base64'))
   }
  } finally {closeSync(pcm)}
  const fit=clockFit(info.sync)
  const start=marks[0]?.ms||video[0].ms, end=marks.at(-1)?.ms||video.at(-1).ms
  const ms=video.map(f=>f.ms).filter(t=>t>=start&&t<=end)
  const intervals=ms.slice(1).map((t,i)=>t-ms[i])
  const report={frames:ms.length,fps:ms.length*1000/(end-start),p95:percentile(intervals,.95),
   max:Math.max(...intervals),stalls:intervals.filter(d=>d>55).length,fit,rate:info.sr}
  const index={profilo,marks,report,video,...info}
  writeFileSync(join(cartella,'presa.json'),JSON.stringify(index))
  console.log('Fotogrammi',ms.length,'fps',report.fps.toFixed(2),'p95',report.p95.toFixed(1),
   'max',report.max.toFixed(1),'fermate',report.stalls,'audio p95',fit.p95.toFixed(2),'ms',info.sr,'Hz')
  console.log('Voci',info.voci.map(v=>v.path.slice(8,-4)).join(' / '))
  if(info.gaps.length)console.log('Scarti audio',info.gaps.length,info.gaps.slice(0,4))
  assert(!info.gaps.length,'Discontinuità nella registrazione audio')
  assert(ms.length>10)
  assert(info.music>0&&info.foley>0)
  return index
 }
 return {mark,finish}
}
