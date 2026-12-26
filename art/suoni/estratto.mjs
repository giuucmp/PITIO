// Registra dal master Web Audio del gioco, senza attivare gli altoparlanti.
// Una sequenza di posizioni e azioni copre una traversata in un minuto.
// Uso: URL=http://127.0.0.1:5194 node art/suoni/estratto.mjs /tmp/nome
import {chromium} from 'playwright-core'
import {execFileSync} from 'node:child_process'
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'

const base=resolve(process.argv[2]||'/tmp/pitio-mix-gioco')
for(const ext of ['.wav','.mp3']) assert(!existsSync(base+ext),'Usare un nome file libero')
const temp=mkdtempSync(join(tmpdir(),'pitio-registrazione-'))
const url=process.env.URL||'http://127.0.0.1:5194'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
const errors=[]
page.on('pageerror',err=>errors.push(err.message))
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})

try {
  await page.route('**/__registrazione',r=>r.fulfill({contentType:'text/html',body:'<button>Registra</button>'}))
  await page.goto(url+'/__registrazione')
  await page.evaluate(async () => {
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(node,...args) {
      if(node===this.context.destination && this.context instanceof AudioContext) {
        const silent=this.context.createGain()
        silent.gain.value=0
        connect.call(this,silent)
        connect.call(silent,node)
        window.master=this
        window.silent=silent
        return node
      }
      return connect.call(this,node,...args)
    }
    const start=AudioBufferSourceNode.prototype.start
    window.counts={orchestra:0,foley:0,ambienti:0}
    AudioBufferSourceNode.prototype.start=function(...args) {
      if(this.buffer.duration>100) counts.orchestra++
      else if(this.loop) counts.ambienti++
      else counts.foley++
      return start.apply(this,args)
    }
    const {Game}=await import('/src/game.js')
    const {levels}=await import('/src/world.js')
    const {sound}=await import('/src/audio.js')
    const {prepareAmbience}=await import('/src/ambience.js')
    await prepareAmbience()
    const game=new Game(levels),view={yaw:0,pitch:.16}
    const dog=game.s.enemies.find(e=>e.kind==='cane'&&e.level===1)
    sound.setMode('pause')
    document.querySelector('button').onclick=()=>{
      sound.start()
      window.ready=true
    }
    window.capture=async(worklet,duration)=>{
      const ctx=master.context
      const blob=new Blob([worklet],{type:'text/javascript'})
      const path=URL.createObjectURL(blob)
      await ctx.audioWorklet.addModule(path)
      URL.revokeObjectURL(path)
      const sink=new AudioWorkletNode(ctx,'recorder',{channelCount:2,channelCountMode:'explicit',
        processorOptions:{samples:duration*ctx.sampleRate}})
      window.frames=[]
      sink.port.onmessage=e=>{
        if(e.data.done) {
          window.done=true
          clearInterval(id)
          sound.mute(true)
        } else frames.push(e.data)
      }
      master.connect(sink)
      sink.connect(silent)
      const anchor=ctx.currentTime
      let then=-1,scene=''
      const entered=key=>{
        if(key===scene) return false
        scene=key
        return true
      }
      const update=()=>{
        const t=ctx.currentTime-anchor
        const event=at=>then<at && at<=t
        let mode='game',elapsed=t,sneak=false
        if(t<26.95) {
          mode='intro'
          elapsed=t<11.25?t:t<15.8?22.52+t-11.25:t<20.15?36.49+t-15.8:41.38+t-20.15
          sound.setMode('intro')
          if(event(0)) sound.play('horn')
          if(event(12.73)) sound.play('dog')
        } else if(t<33.46) {
          if(entered('cabina')) game.regroup(0,0,0)
          sound.setMode('game')
          const u=t-26.95
          Object.assign(game.player,{x:0,z:Math.min(5.83,u*3.72),moving:u<1.57})
          if(event(29.16)) sound.play('pickup')
          if(event(30.58)) sound.play('phone')
          if(event(31.84)) game.call('kate')
        } else if(t<41.8) {
          if(entered('motori')) game.regroup(1,16,9)
          const u=t-33.46
          sneak=u<3.64
          Object.assign(game.player,{x:16-Math.min(4.44,u*1.48),z:9,moving:u<3})
          if(event(35.22)) sound.play('radar')
          if(t>37.5) {
            const dt=t-37.5
            view.yaw=Math.min(Math.PI,dt*1.345)
            const heat=dt<2.8?Math.min(84,15+dt*31):Math.max(0,84-110*(dt-2.8))
            Object.assign(dog,{x:game.player.x+3.1-dt*.42,z:8.6,moving:dt<2.78,alert:heat,memory:2})
            game.s.heat=heat
            game.s.hidden=dt>2.8
            if(event(40.3)) sound.play('hide')
          }
          sound.setMode(game.s.heat>30?'alarm':'game')
        } else if(t<46.65) {
          if(entered('ponte')) game.regroup(2,0,6)
          sound.setMode('game')
          const u=t-41.8
          view.yaw=2.14-u*.45
          Object.assign(game.player,{x:0,z:Math.min(10.98,6+u*3.72),moving:u<1.32})
          if(event(44.24)) sound.play('team')
        } else if(t<52.65) {
          mode='Lampedusa'
          elapsed=t-46.65
          if(entered('scalo')) {
            game.regroup(3)
            game.s.phase='market'
            sound.setMode('market')
            sound.play('checkpoint')
          }
        } else {
          const u=t-52.65
          view.yaw=-.48+u*.247
          Object.assign(game.player,{x:Math.min(3.83,u*2.7),z:-2.3,moving:u<1.41})
          if(event(55.57)) sound.play('cash')
        }
        sound.update({game,view,mode,sneak,elapsed,paused:false})
        then=t
      }
      update()
      const id=setInterval(update,16)
      return ctx.sampleRate
    }
  })
  await page.locator('button').tap()
  await page.waitForFunction(()=>window.ready)
  const seconds=60
  const worklet=`
    class Recorder extends AudioWorkletProcessor {
      constructor(options) {
        super()
        this.left=options.processorOptions.samples
        this.data=new Float32Array(32768)
        this.pos=0
      }
      process(inputs,outputs){
        const [l,r]=inputs[0]
        if(!l) return true
        for(let i=0;i<l.length && this.left;i++) {
          this.data[this.pos++]=l[i]
          this.data[this.pos++]=(r||l)[i]
          this.left--
          if(this.pos===this.data.length || !this.left) {
            this.port.postMessage(this.data.subarray(0,this.pos),[this.data.buffer])
            this.data=new Float32Array(32768)
            this.pos=0
          }
        }
        if(!this.left) this.port.postMessage({done:true})
        return !!this.left
      }
    }
    registerProcessor('recorder',Recorder)
  `
  const sr=await page.evaluate(([code,seconds])=>window.capture(code,seconds),[worklet,seconds])
  await page.waitForFunction(()=>window.done,undefined,{timeout:1000*(seconds+30)})
  const {n,counts}=await page.evaluate(()=>({n:frames.length,counts}))
  assert.deepEqual(errors,[])
  assert(counts.orchestra>100 && counts.ambienti>6 && counts.foley>18,JSON.stringify(counts))
  const chunks=[]
  for(let i=0;i<n;i+=8){
    const data=await page.evaluate(i=>frames.slice(i,i+8).map(f=>{
      const bytes=new Uint8Array(f.buffer,0,f.byteLength)
      let s=''
      for(let j=0;j<bytes.length;j+=8192) s+=String.fromCharCode(...bytes.subarray(j,j+8192))
      return btoa(s)
    }),i)
    for(const block of data) chunks.push(Buffer.from(block,'base64'))
  }
  const bytes=Buffer.concat(chunks)
  assert.equal(bytes.length,seconds*sr*2*4)
  const pcm=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
  const peak=pcm.reduce((m,x)=>Math.max(m,Math.abs(x)),0)
  assert(peak>.02 && peak<1,'Picco fuori margine '+peak)
  const gain=.826/peak
  const raw=join(temp,'mix.f32')
  writeFileSync(raw,bytes)
  const convert=args=>execFileSync('ffmpeg',['-v','error','-n',...args])
  convert(['-f','f32le','-ar',String(sr),'-ac','2','-i',raw,'-af',
    'volume='+gain+',afade=t=in:st=0:d=0.053,afade=t=out:st='+(seconds-2.9)+':d=2.82',
    '-codec:a','pcm_s16le',base+'.wav'])
  convert(['-i',base+'.wav','-codec:a','libmp3lame','-q:a','2',base+'.mp3'])
  console.log({sr,seconds,counts,peak,gain})
} finally {
  await browser.close()
  rmSync(temp,{recursive:true,force:true})
}
