// Prova integrale con main.js e doppiaggio locale. Richiede Vite già avviato.
// node art/suoni/prologo.mjs /tmp/nome    (non sovrascrive i file esistenti)
import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright-core'
import {opening} from '../../src/dialogue.js'
import {lines} from '../../src/intro.js'

const base=resolve(process.argv[2]||'/tmp/pitio-prologo-doppiato')
const url=process.env.URL||'http://127.0.0.1:5194'
for (const ext of ['.wav','.mp3']) assert(!existsSync(base+ext),'Usare un nome file libero')
const temp=mkdtempSync(join(tmpdir(),'pitio-prologo-'))
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
const page=await browser.newPage({viewport:{width:720,height:338},hasTouch:true,isMobile:true})
const errors=[]
page.on('pageerror',err=>errors.push(err.message))
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
await page.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})

try{
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect, start=AudioBufferSourceNode.prototype.start
    const outputs=new WeakMap(), bytes=new WeakMap(), files=new WeakMap()
    const read=Response.prototype.arrayBuffer, decode=BaseAudioContext.prototype.decodeAudioData
    const log=window.prologue={lines:[],synthesis:0,foley:0,score:0}
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices(){return []},cancel(){},speak(line){log.synthesis++;line.onstart?.();line.onend?.()}
    }})
    Response.prototype.arrayBuffer=async function(...args) {
      const body=await read.apply(this,args)
      if(this.ok&&this.url)bytes.set(body,new URL(this.url).pathname)
      return body
    }
    BaseAudioContext.prototype.decodeAudioData=async function(body,...args) {
      const data=await decode.call(this,body,...args)
      files.set(data,bytes.get(body))
      return data
    }
    AudioNode.prototype.connect=function(node,...args){
      if(node===this.context.destination && this.context instanceof AudioContext) {
        const silent=window.silent=this.context.createGain()
        silent.gain.value=0
        connect.call(this,silent)
        connect.call(silent,node)
        window.master=this
        return node
      }
      if(!outputs.has(this))outputs.set(this,node)
      return connect.call(this,node,...args)
    }
    let dialogue
    AudioBufferSourceNode.prototype.start=function(at,offset,...args){
      const path=files.get(this.buffer)
      if(path?.startsWith('/voices/')){
        const record={path,at,offset,duration:this.buffer.duration}
        log.lines.push(record)
        this.addEventListener('ended',()=>{record.end=this.context.currentTime})
        let node=this
        while(outputs.has(node)&&outputs.get(node)!==window.master)node=outputs.get(node)
        if(!dialogue) {
          dialogue=node
          connect.call(node,window.recorder,0,1)
        }
        record.gain=node.gain.value
      } else if(path==='/music/pelagie.mp3')log.score++
      else if(path==='/sound/rumori.mp3')log.foley++
      return start.call(this,at,offset,...args)
    }
    // Si misura rispetto al clic effettivo, non alla latenza di Playwright.
    document.addEventListener('click',e=>{
      if(e.target.closest('[data-do="start"]')) {
        log.origin=master.context.currentTime
        log.gain=master.gain.value
      }
    },true)
  })
  await page.goto(url)
  await page.locator('#start:enabled').waitFor({timeout:30000})
  const tap=key=>page.locator('[data-do="'+key+'"]:visible').first().tap({timeout:10000})
  await tap('sound')
  const worklet=`
    class Listen extends AudioWorkletProcessor {
      constructor(){
        super()
        this.data=new Float32Array(12288*3)
        this.pos=0
      }
      process(inputs){
        const [l,r]=inputs[0], speech=inputs[1][0]
        if(!this.pos)this.frame=currentFrame
        for(let i=0;i<128;i++) {
          this.data[this.pos++]=l?.[i]||0
          this.data[this.pos++]=r?.[i]||0
          this.data[this.pos++]=speech?.[i]||0
        }
        if(this.pos===this.data.length) {
          this.port.postMessage({at:this.frame,data:this.data},[this.data.buffer])
          this.data=new Float32Array(12288*3)
          this.pos=0
        }
        return true
      }
    }
    registerProcessor('listen',Listen)
  `
  const sr=await page.evaluate(async code=>{
    const ctx=master.context
    const path=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
    await ctx.audioWorklet.addModule(path)
    URL.revokeObjectURL(path)
    const recorder=window.recorder=new AudioWorkletNode(ctx,'listen',{
      numberOfInputs:2,channelCount:2,channelCountMode:'explicit',
    })
    window.frames=[]
    recorder.port.onmessage=e=>{
      if(frames.length<450)frames.push(e.data)
    }
    master.connect(recorder,0,0)
    recorder.connect(silent)
    return ctx.sampleRate
  },worklet)
  await tap('sound')
  await page.waitForFunction(()=>master.gain.value>.758)
  await tap('start')
  await page.waitForFunction(()=>prologue.origin!==undefined && !document.querySelector('#film').hidden)
  await page.waitForFunction(()=>master.context.currentTime>=prologue.origin+60.42,undefined,{timeout:85000})
  const info=await page.evaluate(()=>{
    recorder.port.onmessage=null
    return {...prologue,first:frames[0].at,n:frames.length,
      continuous:frames.every(({at},i)=>at===frames[0].at+12288*i)}
  })
  console.log('Frequenza',sr,'musica',info.score,'effetti',info.foley,'sintesi',info.synthesis)
  console.table(info.lines.map(l=>({voce:l.path.slice(8),a:+(l.at-info.origin).toFixed(3),
    offset:l.offset,durata:l.duration,fine:+(l.end-info.origin).toFixed(3),volume:l.gain.toFixed(2)})))
  assert.deepEqual(errors,[])
  assert(info.continuous && info.score>100 && info.foley>50)
  assert.equal(info.synthesis,0)
  assert.deepEqual(info.lines.map(l=>l.path),opening.map(k=>'/voices/'+k+'.mp3'))
  assert(info.lines.every(l=>Math.abs(l.gain-.9)<.001 && !l.offset))
  const chunks=[]
  for(let i=0;i<info.n;i+=8){
    const data=await page.evaluate(i=>frames.slice(i,i+8).map(({data:f})=>{
      const bytes=new Uint8Array(f.buffer)
      let s=''
      for(let j=0;j<bytes.length;j+=8192)s+=String.fromCharCode(...bytes.subarray(j,j+8192))
      return btoa(s)
    }),i)
    for(const block of data) chunks.push(Buffer.from(block,'base64'))
  }
  const bytes=Buffer.concat(chunks)
  const pcm=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
  const begin=Math.round(info.origin*sr)-info.first
  assert(begin>=0 && pcm.length>=3*(begin+60*sr))
  const mix=new Float32Array(60*sr*2)
  let peak=0
  for(let i=0;i<60*sr;i++) {
    for(let c=0;c<2;c++) {
      const x=pcm[(begin+i)*3+c]
      mix[2*i+c]=x
      peak=Math.max(peak,Math.abs(x))
    }
  }
  assert(peak>.02 && peak<1,'Picco fuori margine '+peak)
  const metrics=info.lines.map(({at,duration,path,end},index)=>{
    const start=at-info.origin
    let rms=0,bed=0
    const first=Math.round(start*sr),last=Math.min(60*sr,Math.round((start+duration)*sr))
    for(let i=first;i<last;i++) {
      const v=pcm[(begin+i)*3+2]*info.gain
      rms+=v*v
      bed+=((mix[2*i]-v)**2+(mix[2*i+1]-v)**2)/2
    }
    const margin=10*Math.log10(rms/bed)
    const gap=(info.lines[index+1]?.at||info.origin+60)-at-duration
    const drift=start-lines[index][0]
    return {voce:path.slice(8),ritardo:+drift.toFixed(3),pausa:+gap.toFixed(3),
      margine:+margin.toFixed(2),rms:+(10*Math.log10(rms/(last-first))).toFixed(1),terminata:(end-at)>duration-.024}
  })
  console.table(metrics)
  assert(metrics.every(l=>l.terminata&&l.pausa>=0&&l.ritardo<.65),'Ritmo del prologo da rivedere')
  const gain=.825/peak
  const raw=join(temp,'mix.f32')
  writeFileSync(raw,Buffer.from(mix.buffer))
  const convert=args=>execFileSync('ffmpeg',['-v','error','-n',...args])
  convert(['-f','f32le','-ar',String(sr),'-ac','2','-i',raw,'-af',
    'volume='+gain+',afade=t=in:st=0:d=0.009,afade=t=out:st=59.47:d=0.51',
    '-codec:a','pcm_s16le',base+'.wav'])
  convert(['-i',base+'.wav','-codec:a','libmp3lame','-q:a','2',base+'.mp3'])
  console.log({peak,gain,files:info.lines.length})
}finally{
  await browser.close()
  rmSync(temp,{recursive:true,force:true})
}
