// node --test tests/ascolto-edge.mjs
// Edge legge i veri MP3 dal progetto. Nessun server, WebGL o altoparlante.
import {after, before, test} from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {suite,traversata} from './ascolto-sessione.mjs'

let browser, page
const measurements={},dir='output/playwright/ascolto-v2'
const errors=[]
before(async()=>{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
 page.on('pageerror',err=>errors.push(err.message))
 const origin='http://127.0.0.1:19890'
 await page.route('**/*',route=>{
  const {origin:host,pathname}=new URL(route.request().url())
  if(host!==origin||!/^\/(?:$|(?:src|node_modules\/three|music|sound|voices)\/)/.test(pathname)){
   errors.push(host+pathname)
   return route.abort()
  }
  if(pathname==='/')return route.fulfill({contentType:'text/html',body:
   '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})
  const path=/^\/(music|sound|voices)\//.test(pathname)?'/public'+pathname:pathname
  return route.fulfill({path:fileURLToPath(new URL('..'+path,import.meta.url))})
 })
 await page.goto(origin)
 await page.evaluate(async()=>{
  const {createAmbience,prepareAmbience}=await import('/src/ambience.js')
  const {orchestra,prepareScore}=await import('/src/score.js')
  const {Game}=await import('/src/game.js'),{levels}=await import('/src/world.js')
  await Promise.all([prepareAmbience(),prepareScore()])
  // Ogni prova riparte dalla stessa posizione nei letti ambientali.
  Math.random=()=>.492
  function context(seconds,channels=2){
   const ctx=new OfflineAudioContext(channels,Math.round(seconds*32000),32000)
   // Il trasporto programma le note anche mentre il motore offline è
   // fermo per acquisire un fotogramma. Il rendering resta nativo.
   Object.defineProperty(ctx,'state',{value:'running'})
   return ctx
  }
  async function render(ctx,frame,step=.05){
   await frame(0)
   const steps=[]
   for(let i=1;i*step<ctx.length/ctx.sampleRate;i++){
    steps.push(ctx.suspend(i*step).then(async()=>{
     await frame(ctx.currentTime)
     return ctx.resume()
    }))
   }
   const buffer=await ctx.startRendering()
   await Promise.all(steps)
   return buffer
  }
  function levelsOf(buffer,from=0,to=buffer.duration,ref){
   const first=Math.round(from*buffer.sampleRate),last=Math.round(to*buffer.sampleRate)
   const l=buffer.getChannelData(0),r=buffer.getChannelData(1)
   const a=ref?.getChannelData(0),b=ref?.getChannelData(1)
   let left=0,right=0,mono=0,peak=0
   for(let i=first;i<last;i++){
    const x=l[i]-(a?.[i]??0),y=r[i]-(b?.[i]??0)
    left+=x*x;right+=y*y;mono+=((x+y)/2)**2
    peak=Math.max(peak,Math.abs(x),Math.abs(y))
   }
   return {pan:10*Math.log10((right+1e-12)/(left+1e-12)),mono:Math.sqrt(mono/(last-first)),peak}
  }
  function fixture(){
   const game=new Game(levels),view={yaw:0,pitch:.16}
   game.s.enemies=[]
   return {game,view,mode:'game',elapsed:0}
  }
  Object.assign(window,{createAmbience,orchestra,context,render,levelsOf,fixture})
  const {opening}=await import('/src/dialogue.js'),{lines}=await import('/src/intro.js')
  // Nessun motore di sintesi viene invocato, anche in caso di guasto.
  Object.defineProperty(window,'speechSynthesis',{value:{
   getVoices:()=>[],cancel(){},speak(){throw Error('Battuta MP3 assente')}
  }})
  window.mix=async function(id,duration,maximum=false){
   const {sound}=await import('/src/audio.js?mix='+id+'-'+maximum)
   const ctx=context(duration,3),dry=ctx.createChannelMerger(3),pair=ctx.createChannelSplitter(2)
   const tap=AudioNode.prototype.connect,play=AudioBufferSourceNode.prototype.start
   const edges=new WeakMap()
   let master,dialogue,voices=0,live=0,maxLive=0
   pair.connect(dry,0,0)
   pair.connect(dry,1,1)
   dry.connect(ctx.destination)
   AudioNode.prototype.connect=function(node,...args){
    if(this.context===ctx&&node===ctx.destination){
     master=this
     return tap.call(this,pair)
    }
    if(!edges.has(this))edges.set(this,node)
    return tap.call(this,node,...args)
   }
   AudioBufferSourceNode.prototype.start=function(...args){
    if(this.context===ctx){
     live++
     maxLive=Math.max(maxLive,live)
     this.addEventListener('ended',()=>live--)
     if(this.buffer.duration<10){
      voices++
      let n=this
      while(edges.has(n)&&edges.get(n)!==master)n=edges.get(n)
      if(!dialogue&&edges.get(n)===master){
       dialogue=n
       tap.call(n,dry,0,2)
      }
     }
    }
    return play.apply(this,args)
   }
   const real=window.AudioContext,interval=window.setInterval
   let pump,seed=1701
   Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
   window.AudioContext=class {constructor(){return ctx}}
   window.setInterval=f=>{pump=f}
   sound.setMode('pause')
   if(maximum){
    sound.setMusicVolume(1)
    sound.setEffectsVolume(1)
    sound.setVoiceVolume(1)
   }
   sound.start()
   window.setInterval=interval
   window.AudioContext=real
   const frame=fixture(),{game,view}=frame
   let then=-1
   const buffer=await render(ctx,async time=>{
    const cue=s=>then<s&&time>=s
    const speak=key=>sound.playVoice('/voices/'+key+'.mp3')
    if(id==='prologo'){
     frame.mode='intro'
     frame.elapsed=time
     sound.setMode('intro')
     sound.update(frame)
     if(cue(0)||cue(54))sound.play('horn')
     if(cue(24)||cue(30))sound.play('dog')
     for(const [i,[at]] of lines.entries())if(cue(at))await speak(opening[i])
    }else{
     const {s,player:p}=game
     s.time=time<11?time:time<23?1470+time:time<29?1920:time<42?2010+time:time<48?2820:2820+time-48
     s.phase=time<42?'ship':'market'
     frame.mode=time>=23&&time<29?'Linosa':time>=42&&time<48?'Lampedusa':'game'
     frame.elapsed=time-(time>=42?42:23)
     view.yaw=time<11?0:time<23?Math.PI*Math.min(1,(time-11)/6):.5
     p.moving=time<7||time>11&&time<19||time>=29&&time<37||time>48&&time<52
     p.level=time<11?0:time<23?1:time<42?2:3
     p.x=time<11?0:time<23?16:0
     p.z=time<11?Math.min(time*2.7,6):time<23?9:time<42?10:-12
     s.hidden=time>=18.5&&time<21
     s.heat=time>12&&time<20?Math.max(0,Math.min(89,(time-12)*21,(20-time)*57)):0
     if(cue(11))s.enemies=[{kind:'cane',x:19,z:9,level:1,patrol:0,memory:2,moving:true}]
     if(s.enemies[0])s.enemies[0].alert=s.heat
     sound.setDark(time>7.5&&time<11)
     sound.setMode(s.heat>30?'alarm':s.phase==='market'?'market':'game')
     sound.update(frame)
     if(cue(4))sound.play('pickup')
     if(cue(8))sound.play('light')
     if(cue(18.5))sound.play('hide')
     if(cue(23)||cue(42))sound.play('checkpoint')
     if(cue(34))sound.play('focus')
     if(cue(34.56))sound.play('shutter')
     if(cue(38))sound.play('story2')
     if(cue(52))sound.play('cash')
     for(const [at,key] of [[4.32,'barbara-piece'],[13.52,'carabiniere-dog'],[23,'capitano-linosa'],
       [42,'capitano-lampedusa'],[52.3,'giuseppe-deal']])if(cue(at))await speak(key)
    }
    pump()
    then=time
   })
   AudioNode.prototype.connect=tap
   AudioBufferSourceNode.prototype.start=play
   Math.random=()=>.492
   const left=buffer.getChannelData(0),right=buffer.getChannelData(1),voice=buffer.getChannelData(2)
   const result={voices,maxLive,...levelsOf(buffer),margins:[]}
   const points=id==='prologo'?lines.map(([s])=>s):[4.32,13.52,23,42,52.3]
   for(const [i,s] of points.entries()){
    let speech=0,bed=0
    const end=Math.round((points[i+1]??duration)*32000)
    // Blocchi da 20 ms con voce sopra -46 dBFS, pause escluse.
    for(let n=Math.round(s*32000);n<end;n+=640){
     let dialog=0,bg=0
     for(let q=n;q<Math.min(n+640,end);q++){
      const v=voice[q]*.76
      dialog+=v*v
      bg+=((left[q]-v)**2+(right[q]-v)**2)/2
     }
     if(dialog<640*.005**2)continue
     speech+=dialog
     bed+=bg
    }
    result.margins.push(+(10*Math.log10(speech/bed)).toFixed(2))
   }
   if(!maximum)window.recorded=buffer
   return result
  }
 })
})
after(async()=>{
 await browser?.close()
 assert.deepEqual(errors,[])
 if(process.env.ASCOLTO_MISURE==='1'){
  mkdirSync(dir,{recursive:true})
  writeFileSync(dir+'/misure.json',JSON.stringify(measurements))
 }
})

async function save(name){
 mkdirSync(dir,{recursive:true})
 const chunks=[]
 const length=await page.evaluate(()=>window.recorded.length)
 for(let offset=0;offset<length;offset+=128000){
  const block=await page.evaluate(offset=>{
   const count=Math.min(128000,window.recorded.length-offset),samples=new Int16Array(count*2)
   for(let c=0;c<2;c++){
    const data=window.recorded.getChannelData(c)
    for(let n=0;n<count;n++)samples[n*2+c]=Math.round(data[n+offset]*32767)
   }
   const bytes=new Uint8Array(samples.buffer)
   let s=''
   for(let n=0;n<bytes.length;n+=8192)s+=String.fromCharCode(...bytes.subarray(n,n+8192))
   return btoa(s)
  },offset)
  chunks.push(Buffer.from(block,'base64'))
 }
 execFileSync('ffmpeg',['-v','error','-y','-f','s16le','-ar','32000','-ac','2','-i','pipe:0',
   '-af','afade=t=out:st='+(length/32000-.85)+':d=0.85','-c:a','libmp3lame','-b:a','160k',dir+'/'+name+'.mp3'],{input:Buffer.concat(chunks)})
}

for(const name of ['prologo','viaggio'])test('Mix stereo '+name+' • banchi e voci reali senza uscita fisica',async t=>{
 const mix=await page.evaluate(name=>window.mix(name,60),name)
 t.diagnostic(JSON.stringify(mix))
 assert.equal(mix.voices,name==='prologo'?12:5)
 assert.ok(mix.peak>.1&&mix.peak<.96)
 assert.ok(mix.maxLive<46)
 assert.ok(mix.margins.every(m=>m>6))
 if(process.env.ASCOLTO_ESTRATTO==='1')await save(name)
 await page.evaluate(()=>window.recorded=null)
 const full=await page.evaluate(name=>window.mix(name,60,true),name)
 measurements[name]={mix,full}
 t.diagnostic('Tre cursori al massimo '+JSON.stringify(full))
 assert.equal(full.voices,mix.voices)
 assert.ok(full.peak>=mix.peak&&full.peak<.98)
 assert.ok(full.margins.every(m=>m>5))
})

test('Lo stacco cancella gli attacchi anticipati della scena precedente',async t=>{
 const result=await page.evaluate(async()=>{
  const ctx=context(.75),score=orchestra(ctx,ctx.destination),notes=[]
  const make=ctx.createBufferSource.bind(ctx)
  ctx.createBufferSource=()=>{
   const src=make(),start=src.start.bind(src),stop=src.stop.bind(src)
   const note={}
   notes.push(note)
   src.start=(at,...args)=>{note.at=at;return start(at,...args)}
   src.stop=at=>{note.end=at;return stop(at)}
   return src
  }
  score.cue('intro')
  await render(ctx,time=>{
   if(time>=.3)score.cue('pause')
   score.pump()
  })
  return notes.filter(n=>n.at>.3)
 })
 t.diagnostic(JSON.stringify(result))
 assert.ok(result.length&&result.every(n=>n.end<=n.at))
})

test('Cambio turno, urto e passaggio di ruolo fra due ponti senza scale fantasma',async t=>{
 const result=await page.evaluate(async()=>{
  const ctx=context(2),frame=fixture(),game=frame.game
  const fx=createAmbience(ctx,ctx.destination,ctx.destination)
  const labels=(await (await fetch('/sound/indice.json')).json()).rumori.clips
  const make=ctx.createBufferSource.bind(ctx),osc=ctx.createOscillator.bind(ctx),sounds=[],tones=[]
  ctx.createBufferSource=()=>{
   const n=make(),start=n.start.bind(n)
   n.start=(at,offset,...args)=>{
    if(!n.loop)sounds.push([at,Object.entries(labels).find(([, [a,d]])=>offset>=a&&offset<a+d)?.[0]])
    return start(at,offset,...args)
   }
   return n
  }
  ctx.createOscillator=()=>{
   const n=osc(),start=n.start.bind(n)
   n.start=at=>{tones.push(at);return start(at)}
   return n
  }
  await render(ctx,time=>{
   game.s.turn=time<.2?0:1
   game.s.time=239.8+time
   if(time>.7){
    game.s.noise=3.5-(time-.7)
    game.s.enemies=[{kind:'civile',level:0,x:1,z:0}]
   }
   if(time>1.3){
    game.s.active='kate'
    game.player.level=1
   }
   fx.update(frame)
  })
  return {sounds,tones}
 })
 t.diagnostic(JSON.stringify(result))
 assert.ok(result.tones.some(at=>at>=.19&&at<.65),'Segnale del turno')
 assert.equal(result.sounds.filter(([,name])=>name==='rustle').length,1)
 assert.ok(!result.sounds.some(([,name])=>name==='door'))
 assert.ok(result.tones.some(at=>at>1.3),'Cambio di ruolo')
})

test('La guardia a sinistra mi insegue, la telecamera a destra sta seguendo Kate',async t=>{
 const result=await page.evaluate(async()=>{
  async function danger(yaw,alert,other=false){
   const ctx=context(.65),frame=fixture()
   const fx=createAmbience(ctx,ctx.destination,ctx.destination)
   const {s}=frame.game
   frame.view.yaw=yaw
   s.heat=alert
   if(alert)s.enemies.push({level:0,kind:'carabiniere',x:-2.3,z:0,alert,patrol:0,pursuit:'giuseppe'})
   if(other)s.enemies.push({level:0,kind:'camera',x:2.3,z:0,alert:92,patrol:1,pursuit:'kate'})
   return render(ctx,()=>fx.update(frame))
  }
  const ref=await danger(0,0)
  const hear=async(...args)=>levelsOf(await danger(...args),0,.57,ref)
  return [await hear(0,39,true),await hear(Math.PI,39,true),await hear(0,14),await hear(0,0,true)]
 })
 const [left,right,hint,other]=result
 measurements.alert=[left.pan,right.pan]
 t.diagnostic(JSON.stringify(result))
 assert.ok(left.pan< -6&&right.pan>6,'L’allarme deve seguire la mia ronda anche dopo la rotazione')
 assert.ok(hint.pan< -6&&hint.mono>.001,'Prima di 30% si deve sentire da che parte arriva il pericolo')
 assert.ok(other.peak<.00001,'Nessun allarme personale per una ronda su un compagno')
})

test('Rientro in cooperativa al secondo 20 del film e ripresa a metà battuta',async t=>{
 const result=await page.evaluate(async()=>{
  async function excerpt(section,seconds,transition){
   const ctx=context(.85),score=orchestra(ctx,ctx.destination),notes=[]
   const make=ctx.createBufferSource.bind(ctx)
   ctx.createBufferSource=()=>{
    const n=make(),start=n.start.bind(n)
    n.start=(at,offset,...args)=>{
     notes.push({at,offset,rate:n.playbackRate.value})
     return start(at,offset,...args)
    }
    return n
   }
   score.cue(section,seconds)
   let changed=false
   const buffer=await render(ctx,time=>{
    if(transition&&time>.38&&!changed){
     changed=true
     score.cue(transition)
    }
    score.pump()
   })
   return {notes,peak:levelsOf(buffer).peak}
  }
  return [await excerpt('intro',0),await excerpt('intro',20),await excerpt('game',0,'dark')]
 })
 const [intro,reprise,dark]=result
 assert.ok(result.every(v=>v.peak>.003))
 // Il primo colpo grave non si ripete alla soglia del locale buio.
 const opening=dark.notes.filter(note=>note.at<.04)
 const repeated=dark.notes.filter(note=>note.at>.38&&note.at<.48&&opening.some(a=>a.offset===note.offset))
 t.diagnostic('Riattacchi della stessa nota sulla soglia '+JSON.stringify(repeated))
 assert.deepEqual(repeated,[])
 assert.notDeepEqual(reprise.notes,intro.notes,'Il ritornello a 20 s ha un organico diverso dall’inizio')
})

test('Lo scalo tardivo non ripete la sirena da zero e non sposta lo sferragliare delle chiavi',async t=>{
 const shots=await page.evaluate(async()=>{
  async function arrival(elapsed){
   const ctx=context(.1),fx=createAmbience(ctx,ctx.destination,ctx.destination)
   const make=ctx.createBufferSource.bind(ctx),clips=[]
   ctx.createBufferSource=()=>{
    const n=make(),start=n.start.bind(n)
    n.start=(at,offset,...args)=>{
     if(!n.loop)clips.push({at,offset})
     return start(at,offset,...args)
    }
    return n
   }
   fx.update({mode:'Linosa',elapsed})
   return clips
  }
  return [await arrival(0),await arrival(2),await arrival(4.5)]
 })
 t.diagnostic(JSON.stringify(shots))
 const [full,late,end]=shots
 assert.equal(full.length,2)
 assert.equal(late.length,2)
 assert.ok(late[0].offset>full[0].offset+1.1&&late[0].at<.1)
 assert.ok(Math.abs(full[1].at-late[1].at-2)<.01)
 assert.ok(end.length<=1)
})

test('Consegne, storie e fotografia restano distinguibili in mono col mondo in pausa',async t=>{
 const cues=await page.evaluate(async()=>{
  const result=[]
  for(const name of ['delivery','story0','story1','story2','story3','shutter','focus']){
   const ctx=context(1.2),world=ctx.createGain(),fx=createAmbience(ctx,world,ctx.destination)
   fx.play(name)
   const buffer=await ctx.startRendering()
   result.push({name,control:fx.isControl(name),...levelsOf(buffer)})
  }
  return result
 })
 t.diagnostic(JSON.stringify(cues))
 assert.ok(cues.every(x=>x.control&&x.mono>.002&&x.peak<.36))
 assert.equal(new Set(cues.map(x=>x.mono.toFixed(5))).size,cues.length)
})

test('Una battuta di Kate in corso segue lo sguardo anche con soli dialoghi attivi',async t=>{
 const result=await page.evaluate(async()=>{
  const {sound}=await import('/src/audio.js')
  const {callouts}=await import('/src/callouts.js')
  const ctx=context(2.4),frame=fixture(),{game,view}=frame
  const source=game.s.heroes.find(h=>h.id==='kate')
  Object.assign(source,{x:2,z:0})
  const RealAudioContext=window.AudioContext
  window.AudioContext=class {constructor(){return ctx}}
  sound.setMusicVolume(0)
  sound.setEffectsVolume(0)
  sound.setMode('game')
  sound.start()
  window.AudioContext=RealAudioContext
  await sound.preloadVoice('/voices/kate-power.mp3')
  const spoken=callouts()
  const buffer=await render(ctx,async time=>{
   if(time>.64)view.yaw=Math.PI
   if(time>1.45)source.level=1
   sound.update(frame)
   if(!time){
    spoken.queue('kate-power',{source,delay:0,priority:1})
    spoken.update(game,0,view,true)
    await new Promise(resolve=>setTimeout(resolve,0))
   }
  })
  return [levelsOf(buffer,.09,.59),levelsOf(buffer,.86,1.43),levelsOf(buffer,1.78,2.4)]
 })
 t.diagnostic(JSON.stringify(result))
 const [right,left,away]=result
 measurements.speech=[right.pan,left.pan]
 assert.ok(right.pan>6&&left.pan< -6&&left.mono>.003)
 assert.ok(away.peak<.0001,'La voce non deve attraversare un cambio di ponte')
})

test('Tre pad, metronomo e radio sul bus comandi • sedicesimi a 180 e 120 ms',async t=>{
 const result=await page.evaluate(async()=>{
  async function rhythm(gap){
   const pattern=[0,0,1,1,2,2,0,2,1,0,1,2,2,2,1,0,0,1]
   const ctx=context(pattern.length*gap+.95),world=ctx.createGain(),fx=createAmbience(ctx,world,ctx.destination)
   const play=i=>{
    if(i===pattern.length){fx.play('wave');return}
    fx.play('band'+pattern[i])
    if(i%4===0)fx.play('metro')
   }
   const tasks=[]
   play(0)
   for(let i=1;i<=pattern.length;i++)
    tasks.push(ctx.suspend(i*gap).then(()=>{play(i);return ctx.resume()}))
   const buffer=await ctx.startRendering()
   await Promise.all(tasks)
   const taps=pattern.map((pad,i)=>levelsOf(buffer,gap*i+.004,gap*i+.047).mono)
   const wave=levelsOf(buffer,gap*pattern.length+.17,gap*pattern.length+.45)
   return {first:Math.min(...taps),wave:wave.mono,peak:levelsOf(buffer).peak}
  }
  const solo=[]
  for(const name of ['band0','band1','band2','metro','wave']){
   const ctx=context(.85),world=ctx.createGain(),fx=createAmbience(ctx,world,ctx.destination)
   fx.play(name)
   const buffer=await ctx.startRendering()
   solo.push({name,control:fx.isControl(name),...levelsOf(buffer)})
  }
  return {solo,rapid:await rhythm(.12),normal:await rhythm(.18)}
 })
 t.diagnostic(JSON.stringify(result))
 assert.ok(result.solo.every(x=>x.control&&x.mono>.002&&x.peak<.5))
 const pads=result.solo.slice(0,3).map(x=>x.mono)
 measurements.pads={range:20*Math.log10(Math.max(...pads)/Math.min(...pads)),peak:Math.max(result.normal.peak,result.rapid.peak)}
 assert.ok(result.solo[3].mono<Math.min(...pads))
 assert.ok(Math.max(...pads)<Math.min(...pads)*1.65,'Gli strumenti devono restare nella stessa fascia di volume')
 for(const rhythm of [result.normal,result.rapid]){
  assert.ok(rhythm.first>.008)
  assert.ok(rhythm.wave>.005)
  assert.ok(rhythm.peak<.55)
 }
})

test('Massimo volume senza dialoghi • prologo, inseguimento, titoli, finale e fermo',async t=>{
 const result=await page.evaluate(async()=>{
  const sections={}
  for(const [mode,seconds] of [['menu',60],['intro',60],['alarm',28],['end',42],['defeat',18]]){
   const {sound}=await import('/src/audio.js?forte='+mode)
   const ctx=context(seconds),frame=fixture()
   const real=window.AudioContext,interval=window.setInterval
   let pump,seed=571
   Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
   window.AudioContext=class {constructor(){return ctx}}
   window.setInterval=f=>{pump=f}
   sound.setMode(mode)
   sound.setVoiceVolume(0)
   sound.setMusicVolume(1)
   sound.setEffectsVolume(1)
   sound.start()
   window.setInterval=interval
   window.AudioContext=real
   frame.mode=mode==='menu'||mode==='intro'?mode:'game'
   if(mode==='end')frame.game.s.phase='end'
   if(mode==='defeat')frame.game.s.phase='caught'
   if(mode==='alarm'){
    frame.game.s.heat=88
    frame.game.s.enemies=[{kind:'cane',level:0,x:1,z:0,alert:88,patrol:0,memory:2,moving:true}]
   }
   let previous=-1
   const buffer=await render(ctx,time=>{
    const cue=s=>previous<s&&time>=s
    frame.elapsed=time
    sound.update(frame)
    if(mode==='intro'){
     if(cue(0)||cue(54))sound.play('horn')
     if(cue(24)||cue(30))sound.play('dog')
    }
    if(mode==='defeat'&&cue(0))sound.play('jail')
    if(mode==='end'&&cue(0))sound.play('checkpoint')
    previous=time
    pump()
   })
   sections[mode]=levelsOf(buffer)
  }
  Math.random=()=>.492
  return sections
 })
 t.diagnostic(JSON.stringify(result))
 for(const [mode,m] of Object.entries(result)){
  assert.ok(m.peak>.1&&m.peak<.98,mode+' picco '+m.peak)
  assert.ok(m.mono>.01)
 }
})

test('Il richiamo della ronda e il suggerimento vengono dal ponte, il soccorso arriva via radio',async t=>{
 const result=await page.evaluate(async()=>{
  const {sound}=await import('/src/audio.js?guardie')
  const ctx=context(5.2),frame=fixture(),{game}=frame
  const real=window.AudioContext,interval=window.setInterval
  window.AudioContext=class {constructor(){return ctx}}
  window.setInterval=()=>{}
  sound.setMusicVolume(0)
  sound.setEffectsVolume(0)
  sound.setMode('game')
  sound.start()
  window.setInterval=interval
  window.AudioContext=real
  game.s.enemies=[
   {kind:'carabiniere',level:0,x:2,z:0,pursuit:'kate',alert:80},
   {kind:'carabiniere',level:0,x:-2,z:0,pursuit:'giuseppe',alert:34}
  ]
  const kate=game.s.heroes.find(h=>h.id==='kate')
  Object.assign(kate,{x:2,z:0})
  const buffer=await render(ctx,async time=>{
   sound.update(frame)
   if(time===0)await sound.playVoice('/voices/carabiniere-warn0.mp3',{persona:'carabiniere'})
   if(time===1.6)await sound.playVoice('/voices/kate-clue.mp3',{persona:'kate'})
   if(time===3.2){
    kate.level=2
    await sound.playVoice('/voices/kate-ping.mp3',{persona:'kate'})
   }
  })
  return [levelsOf(buffer,.12,1.52),levelsOf(buffer,1.72,3.04),levelsOf(buffer,3.33,5.2)]
 })
 t.diagnostic(JSON.stringify(result))
 assert.ok(result[0].pan< -6&&result[1].pan>6)
 assert.ok(Math.abs(result[2].pan)<.1)
 assert.ok(result.every(v=>v.mono>.01&&v.peak<.85))
})

test('Oscillare sulla soglia di una stanza non moltiplica le sorgenti musicali',async t=>{
 const result=await page.evaluate(async()=>{
  const {sound}=await import('/src/audio.js?soglia')
  const ctx=context(6),frame=fixture()
  const real=window.AudioContext,interval=window.setInterval
  let pump,notes=0,live=0,peak=0
  window.AudioContext=class {constructor(){return ctx}}
  window.setInterval=f=>{pump=f}
  const make=ctx.createBufferSource.bind(ctx)
  ctx.createBufferSource=()=>{
   const src=make(),start=src.start.bind(src)
   src.start=(...args)=>{
    notes++
    peak=Math.max(peak,++live)
    src.addEventListener('ended',()=>live--)
    return start(...args)
   }
   return src
  }
  sound.setEffectsVolume(0)
  sound.setMode('game')
  sound.start()
  window.setInterval=interval
  window.AudioContext=real
  const buffer=await render(ctx,time=>{
   frame.game.s.time=time
   sound.setDark(time<4?Math.round(time/.05)%2===1:true)
   sound.update(frame)
   pump()
  })
  return {notes,livePeak:peak,...levelsOf(buffer)}
 })
 t.diagnostic(JSON.stringify(result))
 assert.ok(result.notes<50&&result.livePeak<18)
 measurements.threshold={notes:result.notes,live:result.livePeak}
 assert.ok(result.peak>.03&&result.peak<.96)
})

if(process.env.ASCOLTO_ORA==='1')test('Partitura integrale in finestre di un minuto',async t=>{
 const movements=await traversata(page)
 measurements.movements=movements
 t.diagnostic(JSON.stringify(movements))
 assert.equal(movements.reduce((s,m)=>s+m.length,0),3612)
 for(const m of movements){
  assert.ok(m.notes>0&&m.peak>.04&&m.peak<.98)
  assert.ok(m.quiet<=6&&m.maxLive<46)
 }
})

if(process.env.ASCOLTO_ESTRATTO==='1')test('Pelagie • montaggio strumentale',async t=>{
 const result=await suite(page)
 t.diagnostic(JSON.stringify(result))
 assert.ok(result.peak>.05&&result.peak<.98)
 await save('pelagie')
 await page.evaluate(()=>window.recorded=null)
})

test('Lo scalo tronca anche i rumori differiti della porta del bagno',async t=>{
 const result=await page.evaluate(async()=>{
  const ctx=context(2),frame=fixture()
  const fx=createAmbience(ctx,ctx.destination,ctx.destination)
  const {rumori:{clips}}=await (await fetch('/sound/indice.json')).json()
  const make=ctx.createBufferSource.bind(ctx),events=[]
  ctx.createBufferSource=()=>{
   const src=make(),start=src.start.bind(src),stop=src.stop.bind(src)
   const note={}
   src.start=(at,offset,...args)=>{
    if(!src.loop){
     note.at=at
     note.name=Object.keys(clips).find(k=>offset>=clips[k][0]&&offset<clips[k][0]+clips[k][1])
     events.push(note)
    }
    return start(at,offset,...args)
   }
   src.stop=at=>{note.stop=at;return stop(at)}
   return src
  }
  await render(ctx,time=>{
   if(time>=.4){frame.mode='Linosa';frame.elapsed=time-.4}
   fx.update(frame)
   if(!time)fx.play('wcOpen')
  })
  return events
 })
 t.diagnostic(JSON.stringify(result))
 assert.ok(result.find(e=>e.name==='plop').stop<.46)
 assert.ok(result.find(e=>e.name==='creak').stop<.46)
 assert.ok(result.some(e=>e.name==='horn'&&e.at>1&&!e.stop))
})

test('Un fermo radio non blocca il proprio allarme e il fermato non sente il cessato pericolo',async t=>{
 const result=await page.evaluate(async()=>{
  const ctx=context(2),frame=fixture(),fx=createAmbience(ctx,ctx.destination,ctx.destination)
  const osc=ctx.createOscillator.bind(ctx),tones=[]
  ctx.createOscillator=()=>{
   const n=osc(),start=n.start.bind(n)
   n.start=at=>{tones.push(at);return start(at)}
   return n
  }
  const {s,player}=frame.game
  s.enemies=[{kind:'camera',level:0,x:2,z:0,pursuit:'giuseppe',patrol:0,alert:0}]
  await render(ctx,time=>{
   if(!time)fx.play('alarm')
   s.heat=s.enemies[0].alert=time>=.7&&time<1.46?39:0
   if(time>=1.46)player.held=45
   fx.update(frame)
  })
  return tones
 })
 t.diagnostic(JSON.stringify(result))
 assert.ok(result.some(t=>t>.7&&t<1.1))
 assert.ok(!result.some(t=>t>=1.46))
})

test('Lo sbarco sotto quota ferma la gag, riprovare interrompe la voce della sconfitta',async t=>{
 const result=await page.evaluate(async()=>{
  const {sound}=await import('/src/audio.js?ripresa')
  const ctx=context(3.2),frame=fixture()
  const real=window.AudioContext,interval=window.setInterval
  window.AudioContext=class {constructor(){return ctx}}
  window.setInterval=()=>{}
  sound.setMusicVolume(0)
  sound.setEffectsVolume(0)
  sound.setMode('game')
  sound.start()
  window.setInterval=interval
  window.AudioContext=real
  const audio=await render(ctx,async time=>{
   if(time===.8){frame.game.s.phase='lost';sound.setMode('defeat')}
   if(time===2.4){frame.game.resume();sound.setMode('game')}
   sound.update(frame)
   if(!time)await sound.playVoice('/voices/kate-wc.mp3')
   if(time===1.6)await sound.playVoice('/voices/capitano-lost.mp3',{pa:true})
  })
  return [levelsOf(audio,.1,.76),levelsOf(audio,1,1.58),levelsOf(audio,1.7,2.38),levelsOf(audio,2.65,3.2)]
 })
 t.diagnostic(JSON.stringify(result))
 assert.ok(result[0].peak>.02&&result[2].peak>.02)
 assert.ok(result[1].peak<.0001&&result[3].peak<.0001)
})

test('Tutto il parlato italiano è decodificabile e il prologo lascia terminare le frasi',async t=>{
 const result=await page.evaluate(async()=>{
  const {script,opening,url}=await import('/src/dialogue.js')
  const {lines}=await import('/src/intro.js')
  const ctx=new OfflineAudioContext(1,1,32000)
  let peak=0,quietest=1,total=0,gap=Infinity
  for(const key of Object.keys(script)){
   const bytes=await (await fetch(url(key))).arrayBuffer()
   const buffer=await ctx.decodeAudioData(bytes)
   const mono=buffer.getChannelData(0)
   let energy=0
   for(const v of mono){peak=Math.max(peak,Math.abs(v));energy+=v*v}
   total+=buffer.duration
   quietest=Math.min(quietest,Math.sqrt(energy/mono.length))
   const i=opening.indexOf(key)
   if(i>=0)gap=Math.min(gap,(lines[i+1]?.[0]??60)-lines[i][0]-buffer.duration)
  }
  return {count:Object.keys(script).length,total,peak,quietest,gap}
 })
 t.diagnostic(JSON.stringify(result))
 assert.equal(result.count,105)
 measurements.lines=result
 assert.ok(result.peak<1&&result.quietest>.016)
 assert.ok(result.gap>0)
})

test('Nel pannello si sentono spie, abbinamenti e strumenti senza falsi allarmi di gioco',async t=>{
 const result=await page.evaluate(async()=>{
  const {sound}=await import('/src/audio.js?attivita')
  const ctx=context(6.6),real=window.AudioContext,interval=window.setInterval
  window.AudioContext=class {constructor(){return ctx}}
  window.setInterval=()=>{}
  sound.setMode('pause')
  sound.start()
  window.setInterval=interval
  window.AudioContext=real
  const keys=['light','light','safe','safe','locked','radar','metro','band0','band1','band2','wave']
  let step=-1
  const buffer=await render(ctx,time=>{
   const i=Math.round(time*2)
   if(i===step||time<i/2)return
   step=i
   if(i<keys.length)sound.playActivity(keys[i])
   else if(i===keys.length) sound.play('alarm')
   else if(i===keys.length+1){sound.setEffectsVolume(0);sound.playActivity('band0')}
  })
  return [...keys,'alarm','muted'].map((key,i)=>[key,levelsOf(buffer,i/2+(i<keys.length?.006:.065),i/2+.345).peak])
 })
 t.diagnostic(JSON.stringify(result))
 assert.ok(result.slice(0,-2).every(([,peak])=>peak>.001))
 assert.ok(result.slice(-2).every(([,peak])=>peak<.0001))
})

test('Il complesso resta suonabile sul solo diffusore del telefono anche senza MP3',async t=>{
 await page.reload()
 const pads=await page.evaluate(async()=>{
  const {createAmbience}=await import('/src/ambience.js')
  const result=[]
  for(const name of ['band0','band1','band2','metro','wave']){
   const ctx=new OfflineAudioContext(1,16000,32000)
   const fx=createAmbience(ctx,ctx.createGain(),ctx.destination)
   fx.play(name)
   const data=(await ctx.startRendering()).getChannelData(0)
   result.push(Math.sqrt(data.reduce((s,v)=>s+v*v,0)/data.length))
  }
  return result
 })
 t.diagnostic('RMS mono '+JSON.stringify(pads))
 assert.ok(pads.every(v=>v>.004&&v<.09))
})

test('Un indice con coordinate mancanti viene ritentato prima di usare i campioni',async t=>{
 await page.reload()
 const result=await page.evaluate(async()=>{
  const native=window.fetch,requests=[]
  window.fetch=async(path,...args)=>{
   const response=await native(path,...args)
   requests.push(path)
   if(path==='/sound/indice.json'&&requests.length<=2){
    const data=await response.json()
    if(requests.length===1)delete data.ambienti.clips.hull
    else data.centro.clips.motore=[null,-1]
    return Response.json(data)
   }
   return response
  }
  const {prepareAmbience}=await import('/src/ambience.js')
  await prepareAmbience()
  window.dispatchEvent(new Event('online'))
  await prepareAmbience()
  window.dispatchEvent(new Event('online'))
  await prepareAmbience()
  return requests
 })
 t.diagnostic(JSON.stringify(result))
 assert.deepEqual(result.slice(0,3),Array(3).fill('/sound/indice.json'))
 assert.deepEqual(result.slice(3).sort(),['/sound/ambienti.mp3','/sound/rumori.mp3'])
})

test('A volume zero non parte alcun banco, riattivazione indipendente al primo tocco',async t=>{
 await page.reload()
 // Come in main.js, la preferenza viene applicata nel modulo che importa
 // il mixer. Non basta cambiare il volume dopo il completamento del fetch.
 await page.addScriptTag({type:'module',content:`
  import {sound} from '/src/audio.js'
  const nativeFetch=window.fetch
  window.requested=[]
  window.fetch=(url,...args)=>{
   requested.push(new URL(url,location.href).pathname)
   return nativeFetch(url,...args)
  }
  window.AudioContext=class {
   constructor(){
    const ctx=new OfflineAudioContext(2,32000,32000)
    Object.defineProperty(ctx,'state',{value:'running'})
    return ctx
   }
  }
  sound.mute(true)
  sound.setMusicVolume(0)
  sound.setEffectsVolume(0)
  sound.setVoiceVolume(0)
  sound.start()
  sound.preloadVoice('/voices/giuseppe-call.mp3')
  window.mixer=sound
 `})
 await page.waitForFunction(()=>window.mixer)
 const requests=()=>page.evaluate(()=>requested.slice().sort())
 assert.deepEqual(await requests(),[])
 await page.evaluate(()=>{
  mixer.mute(false)
  mixer.setMusicVolume(.75)
  mixer.setMusicVolume(.6)
 })
 await page.waitForFunction(()=>requested.includes('/music/pelagie.mp3'))
 assert.deepEqual(await requests(),['/music/pelagie.mp3'])
 await page.evaluate(async()=>{
  mixer.setEffectsVolume(.85)
  mixer.setVoiceVolume(.9)
  await mixer.preloadVoice('/voices/giuseppe-call.mp3')
  mixer.start()
 })
 await page.waitForFunction(()=>requested.includes('/sound/ambienti.mp3'))
 const final=await requests()
 t.diagnostic(JSON.stringify(final))
 assert.deepEqual(final,['/music/pelagie.mp3','/sound/ambienti.mp3','/sound/indice.json','/sound/rumori.mp3','/voices/giuseppe-call.mp3'])
})
