// Prove sui campioni effettivi. Vite già avviato sulla 5194, Edge in muto.
// Il primo contesto non ha uscita fisica, il secondo passa da un bus a zero.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {Game,LINOSA} from '../src/game.js'
import {levels} from '../src/world.js'

const url=process.env.URL||'http://127.0.0.1:5194'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
const errors=[]
const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
await page.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})
page.on('pageerror',err=>errors.push(err.message))
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})

try {
  await page.route('**/__ambience',r=>r.fulfill({contentType:'text/html',body:'<button>Audio</button>'}))
  await page.goto(url+'/__ambience')
  const offline=await page.evaluate(async () => {
    const {createAmbience,prepareAmbience}=await import('/src/ambience.js')
    const {Game}=await import('/src/game.js')
    const {levels}=await import('/src/world.js')
    const index=await (await fetch('/sound/indice.json')).json()
    await prepareAmbience()
    const original=AudioBufferSourceNode.prototype.start
    let events=[]
    AudioBufferSourceNode.prototype.start=function(at,offset,...args) {
      if (!this.loop && this.buffer?.numberOfChannels===1) {
        const name=Object.entries(index.rumori.clips).find(([, [a,d]])=>offset>=a && offset<a+d)?.[0]
        events.push({name,at,offset})
      }
      return original.call(this,at,offset,...args)
    }
    const fs=32000
    const db=x=>20*Math.log10(x+1e-10)
    const measure=(buffer,start=0,end=buffer.duration,ref)=>{
      let peak=0
      const rms=[0,1].map(c=>{
        const values=buffer.getChannelData(c), base=ref?.getChannelData(c)
        let sum=0
        for(let i=Math.round(start*fs);i<Math.round(end*fs);i++) {
          const v=values[i]-(base?base[i]:0)
          peak=Math.max(peak,Math.abs(v))
          sum+=v*v
        }
        return Math.sqrt(sum/Math.round((end-start)*fs))
      })
      return {peak,db:db(Math.hypot(...rms)),balance:db(rms[1])-db(rms[0])}
    }
    const random=Math.random
    // Gli stessi punti di avvio isolano il suono del singolo attore.
    Math.random=()=>.492
    const render=async({kind,blocked=false,yaw=0,turn=false,level=2,run=false,sneak=false}={})=>{
      const ctx=new OfflineAudioContext(2,fs*2,fs)
      const fx=createAmbience(ctx,ctx.destination,ctx.destination)
      const game=new Game(levels),view={yaw,pitch:.12}
      Object.assign(game.player,{level,x:0,z:6,moving:run})
      game.s.heroes=[game.player]
      game.s.enemies=[]
      game.nav[level]={clear:()=>!blocked}
      if (kind) {
        const a={level,x:2.4,z:6,moving:true}
        if (kind==='ally') game.s.heroes.push({...a,id:'kate'})
        else game.s.enemies=[{...a,kind,patrol:0,alert:kind==='cane'?24:0}]
      }
      const frame={game,mode:'game',view,sneak}
      events=[]
      fx.update(frame)
      const points=[]
      for(let i=1;i<40;i++) {
        const t=i*.05
        points.push(ctx.suspend(t).then(()=>{
          if(turn&&t>=.335) view.yaw=Math.PI
          if(run) game.player.x=(sneak?1.48:3.72)*t
          fx.update(frame)
          return ctx.resume()
        }))
      }
      const buffer=await ctx.startRendering()
      await Promise.all(points)
      return {buffer,events}
    }
    const ref=(await render()).buffer
    const actors={}
    for(const kind of ['cane','carabiniere','ally']) {
      const normal=await render({kind}), reverse=await render({kind,yaw:Math.PI})
      const blocked=await render({kind,blocked:true})
      actors[kind]=[normal,reverse,blocked].map(({buffer})=>measure(buffer,0,1,ref))
    }
    const turning=await render({kind:'cane',turn:true})
    const rotation=[measure(turning.buffer,.06,.298,ref),measure(turning.buffer,.442,.645,ref)]
    const steps=[]
    for(const level of [0,1,2,3]) {
      const base=(await render({level})).buffer
      const normal=await render({level,run:true}), quiet=await render({level,run:true,sneak:true})
      steps.push([normal,quiet].map(({buffer,events})=>({
        ...measure(buffer,0,2,base), clips:events.map(e=>e.name).filter(k=>!k.startsWith('scuff'))
      })))
    }
    const lateEntry=async(seconds)=>{
      const ctx=new OfflineAudioContext(2,fs*.3,fs)
      const fx=createAmbience(ctx,ctx.destination,ctx.destination)
      events=[]
      fx.update({mode:'intro',elapsed:seconds})
      fx.update({mode:'intro',elapsed:seconds+.016})
      await ctx.startRendering()
      return events.map(({name,offset})=>[name,offset-index.rumori.clips[name][0]])
    }
    const late=[await lateEntry(10.591),await lateEntry(43.86),await lateEntry(48.37),await lateEntry(53.26)]
    Math.random=random
    const cues={}
    for (const name of ['click','phone','call','pickup','team','gear','cash','power','jail','checkpoint',
        'door','stairs','dog','scalo','horn','alarm','safe','locked','hide','light','radar','ladder',
        'puzzle','tick','pad0','pad1','pad2','pad3','error','solved','wcOpen','wcFlush','wcRun']) {
      const ctx=new OfflineAudioContext(2,fs*2,fs)
      const fx=createAmbience(ctx,ctx.destination,ctx.destination)
      fx.play(name)
      const rendered=await ctx.startRendering()
      cues[name]=measure(rendered).peak
    }
    AudioBufferSourceNode.prototype.start=original
    return {actors,rotation,steps,cues,late}
  })
  assert.deepEqual(offline.late.map(group=>group.map(([name])=>name)),[[],[],['cart'],[]])
  assert(offline.late[2][0][1]>3.9,'Le ruote ripartono dal punto di ingresso')
  for (const [kind,[right,left,wall]] of Object.entries(offline.actors)) {
    assert(right.balance>9 && left.balance< -9,kind+' '+JSON.stringify([right,left]))
    assert(wall.db<right.db-8,kind+' attraverso parete')
  }
  assert(offline.rotation[0].balance>9 && offline.rotation[1].balance< -9,JSON.stringify(offline.rotation))
  for (const [level,[run,sneak]] of offline.steps.entries()) {
    const material=['carpet','steel','steel','stone'][level]
    assert(run.clips.length>=6 && sneak.clips.length<run.clips.length,JSON.stringify([run,sneak]))
    assert([...run.clips,...sneak.clips].every(c=>c.startsWith(material)))
    assert(sneak.db<run.db-6,JSON.stringify([run,sneak]))
  }
  for(const [name,peak] of Object.entries(offline.cues)) assert(peak>.005 && peak<.95,name+' '+peak)
  console.log('Edge offline •',Object.keys(offline.cues).length,'cue, 4 ponti, corsa e furtivo, 3 attori e paratie. Rotazione in pieno latrato:',
    offline.rotation.map(v=>v.balance.toFixed(1)+' dB').join(' → '))

  const save=new Game(levels)
  save.s.time=LINOSA
  save.arrive()
  await page.addInitScript(saved=>{
    localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
    const connect=AudioNode.prototype.connect
    let analyser
    const voices=[]
    const values=new Float32Array(4096)
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices(){return []},cancel(){},speak(line){voices.push(line.text);line.onstart?.();line.onend?.()}
    }})
    AudioNode.prototype.connect=function(node,...args){
      if(node===this.context.destination && this.context instanceof AudioContext) {
        const silent=this.context.createGain()
        silent.gain.value=0
        analyser=this.context.createAnalyser()
        analyser.fftSize=values.length
        connect.call(this,analyser)
        connect.call(analyser,silent)
        connect.call(silent,node)
        return node
      }
      return connect.call(this,node,...args)
    }
    window.measure=()=>{
      analyser?.getFloatTimeDomainData(values)
      return {voices,peak:values.reduce((p,x)=>Math.max(p,Math.abs(x)),0),now:analyser?.context.currentTime}
    }
  },save.save)

  await page.route('**/__bad-voice',r=>r.fulfill({contentType:'audio/mpeg',body:'invalido'}))
  await page.goto(url+'/__ambience')
  await page.evaluate(async()=>{
    const {sound}=await import('/src/audio.js')
    const {prepareAmbience}=await import('/src/ambience.js')
    const {Game}=await import('/src/game.js')
    const {levels}=await import('/src/world.js')
    await prepareAmbience()
    const game=new Game(levels)
    const frame={game,mode:'game',view:{yaw:0,pitch:.19},elapsed:0,paused:false}
    window.s=sound
    window.frame=frame
    sound.setMusicVolume(0)
    document.querySelector('button').onclick=()=>{
      sound.start()
      sound.setMode('game')
      sound.update(frame)
      setInterval(()=>sound.update(frame),33)
    }
  })
  await page.locator('button').tap()
  const heard=()=>page.waitForFunction(()=>measure().peak>.003,undefined,{timeout:5000})
  const silent=()=>page.waitForFunction(()=>measure().peak<.00005,undefined,{timeout:5000})
  await heard()
  await page.evaluate(()=>s.setEffectsVolume(0))
  await silent()
  await page.evaluate(()=>{s.play('pickup');s.play('alarm')})
  await page.waitForFunction(t=>measure().now>t+.23,await page.evaluate(()=>measure().now))
  assert((await page.evaluate(()=>measure().peak))<.00005)
  // Musica ed effetti sono a zero. Si sente soltanto il file di Kate.
  await page.evaluate(()=>s.say('kate','Non usare la sintesi','/voices/kate-call.mp3'))
  await heard()
  assert.deepEqual(await page.evaluate(()=>measure().voices),[])
  await page.evaluate(()=>s.setVoiceVolume(0))
  await silent()
  await page.evaluate(async()=>{
    s.setVoiceVolume(.9)
    await s.playVoice('/voices/kate-call.mp3',{offset:99})
  })
  await page.waitForFunction(t=>measure().now>t+.23,await page.evaluate(()=>measure().now))
  assert((await page.evaluate(()=>measure().peak))<.00005,'Battuta già terminata')
  await page.evaluate(async()=>{
    await s.playVoice('/__bad-voice',{persona:'kate',text:'Ripiego'})
    const previous=s.say('kate','Vecchia','/voices/kate-call.mp3')
    s.say('kate','Nuova')
    await previous
  })
  assert.deepEqual(await page.evaluate(()=>measure().voices),['Ripiego','Nuova'])
  await page.waitForFunction(t=>measure().now>t+.23,await page.evaluate(()=>measure().now))
  assert((await page.evaluate(()=>measure().peak))<.00005,'La battuta vecchia non deve partire')
  await page.evaluate(()=>s.setEffectsVolume(.85))
  await heard()
  await page.evaluate(()=>s.setMode('pause'))
  await silent()
  await page.evaluate(()=>s.play('pad2'))
  await heard()
  await silent()
  await page.evaluate(()=>{s.setMode('game');s.mute(true);s.play('pad0')})
  await silent()
  await page.evaluate(()=>s.mute(false))
  await heard()
  await page.evaluate(()=>{frame.paused=true})
  await silent()
  await page.evaluate(()=>{frame.paused=false})
  await heard()
  await page.evaluate(()=>s.mute(true))
  await silent()
  console.log('Edge live • uscita muta, effetti isolati, voce su file, volume a zero, pausa e puzzle OK')

  const tap=act=>page.locator('[data-do="'+act+'"]:visible').first().tap({timeout:15000})
  const slider=page.locator('input[data-volume="effectsVolume"]')
  for(const value of [85,29]) {
    if(value===85) await page.goto(url)
    else await page.reload()
    await page.locator('#start:enabled').waitFor({timeout:30000})
    await tap('start')
    await heard()
    await tap('pause')
    await silent()
    assert.equal(await slider.inputValue(),String(value))
    assert.equal(await page.locator('#effectsVolumeLabel').textContent(),value+'%')
    await slider.fill('29')
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pitio.effectsVolume'))),.29)
  }
  assert.deepEqual(errors,[])
  console.log('Edge live • Effetti 85% al primo avvio, 29% dopo ricarica OK')
} finally {
  await browser.close()
}
