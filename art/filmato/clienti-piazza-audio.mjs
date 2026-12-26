// Montaggio digitale a velocità reale, senza canali di ingresso o
// collegamenti all'uscita audio del computer. Usa solo i banchi del gioco.
import {prepareScore,scoreSample,arrange} from '../../src/score.js'

export async function leggi(ctx,src){
 const response=await fetch(src)
 if(!response.ok)throw Error(src+' · '+response.status)
 return ctx.decodeAudioData(await response.arrayBuffer())
}
function rms(a){
 let sum=0
 for(const x of a)sum+=x*x
 return Math.sqrt(sum/a.length)
}
export async function mix({cues,seconds,fps,pipePath}){
 const rate=48000,total=seconds*rate
 const ctx=new OfflineAudioContext(2,total,rate)
 const [noises,street,index,voices]=await Promise.all([
  leggi(ctx,'/sound/rumori.mp3'),leggi(ctx,'/sound/centro.mp3'),
  fetch('/sound/indice.json').then(r=>r.json()),
  Promise.all(cues.map(c=>leggi(ctx,'/voices/'+c.voice+'.mp3'))),prepareScore()
 ])
 // «Giro di piazza», le prime due frasi della partitura del mercato.
 const tick=15/114
 let notes=0,fx=0
 for(let bar=0;bar<16;bar++)for(const event of arrange('market',bar)){
  const {data,clip,rate:speed}=scoreSample(event.voice,event.note)
  const t=(bar*16+event.beat)*tick
  const d=Math.min(clip.duration/speed,event.duration*tick)
  const node=ctx.createBufferSource(),gain=ctx.createGain(),v=event.velocity*.86
  node.buffer=data;node.playbackRate.value=speed
  gain.gain.setValueAtTime(v,t)
  gain.gain.setValueAtTime(v,t+d-Math.min(.235,d*.34))
  gain.gain.linearRampToValueAtTime(0,t+d)
  node.connect(gain);gain.connect(ctx.destination)
  node.start(t,clip.start,clip.duration)
  node.stop(t+d+.01)
  notes++
 }
 function sound(key,t,volume,pan=0,speed=1,limit=60,fade=.02){
  const scene=!!index.centro.clips[key]
  const [offset,length]=(scene?index.centro:index.rumori).clips[key]
  const duration=Math.min(limit,length/speed),end=t+duration
  const node=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createStereoPanner()
  node.buffer=scene?street:noises
  node.playbackRate.value=speed
  p.pan.value=pan
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume,t+Math.min(fade,duration*.18))
  g.gain.setValueAtTime(volume,Math.max(t+duration*.55,end-fade))
  g.gain.linearRampToValueAtTime(0,end)
  node.connect(g);g.connect(p);p.connect(ctx.destination)
  node.start(t,offset,length);node.stop(end+.004)
  fx++
 }
 sound('terrazza',0,.085,-.21,1,18.3,.77)
 sound('terrazza',16.84,.086,.16,1.023,18.1,.72)
 sound('freno',1.33,.047,-.56)
 const start=i=>cues[i].start/fps
 for(const c of cues)sound('scuff'+c.i%4,c.start/fps+.045,.205,c.i%2?-.23:.24,.92+.04*c.i)
 sound('rustle',start(2)+.18,.175,.1)
 sound('tags',start(2)+.4,.15,.13,1.52)
 sound('parcel1',start(3)+.112,.23,-.13,1.1)
 sound('scuff1',start(4)+.363,.247,-.22,.91)
 sound('rustle',start(5)+2.17,.146,.11)
 const encore=start(6)
 sound('keys',encore+.024,.29,-.21,1.4,.63,.11)
 sound('horn',encore+.12,.105,-.43,1.06,2.4,.37)
 for(let i=0;i<8;i++){
  sound('stone'+(i*5)%6,encore+2.409+.228*i,.42-i*.02,.06*(i%2?1:-1),1.03+.043*(i%3))
 }
 sound('scuff2',encore+4.185,.31,0,.91)
 const ambient=await ctx.startRendering()
 const a=ambient.getChannelData(0),b=ambient.getChannelData(1)
 const bed=.041/Math.sqrt((rms(a)**2+rms(b)**2)/2)
 const samples=new Float32Array(total*2)
 const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t))
 const slate=voices.map((buffer,i)=>{
  const wave=buffer.getChannelData(0),gain=.112/rms(wave)
  if(Math.abs(buffer.duration-cues[i].duration)>.045)throw Error('Durata della battuta '+i)
  return {wave,gain,begin:Math.round(cues[i].at*rate/fps)}
 })
 let section=0,peak=0
 const speech=slate.map(()=>({signal:0,under:0}))
 for(let k=0;k<total;k++){
  if(slate[section+1]&&k>=slate[section+1].begin-.41*rate)section++
  const {begin,gain,wave}=slate[section],local=k-begin
  const mute=smooth(1+local/(.242*rate))*smooth(1+(wave.length-local)/(.49*rate))
  const floor=bed*(1-.39*mute)*smooth(k/1400)*smooth((total-k)/(.59*rate))
  const dialog=(wave[local]||0)*gain
  const l=dialog+a[k]*floor,r=dialog+b[k]*floor
  samples[2*k]=l;samples[2*k+1]=r
  peak=Math.max(peak,Math.abs(l),Math.abs(r))
  if(local>=0&&local<wave.length){
   speech[section].signal+=dialog**2
   speech[section].under+=.5*(a[k]**2+b[k]**2)*floor*floor
  }
 }
 const ratio=Math.min(1.13,.822/peak)
 for(let k=0;k<samples.length;k++)samples[k]*=ratio
 const response=await fetch(pipePath,{method:'POST',headers:{'X-Frame':'stereo'},body:samples})
 if(!response.ok)throw Error(await response.text())
 return {notes,fx,peak:peak*ratio,rms:rms(samples),ratio,margins:speech.map(v=>10*Math.log10(v.signal/v.under))}
}

