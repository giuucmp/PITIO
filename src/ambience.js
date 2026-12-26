import {audioBank,bankFile} from './banks.js'
import {streetSound,streetCues} from './street.js'
import {piazza} from './piazza-map.js'
import {deck,impact,release} from './director.js'
import {LINOSA,LAMPEDUSA} from './game.js'
import {scoreSample} from './score.js'

// I banchi sono indipendenti dalla partitura. Una rete lenta o un MP3
// mancante non impediscono di cominciare la partita né di usare i controlli.
const banks={}
let index
function soundBank(name,channels=2){
  return audioBank(async()=>{
    const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext
    const {clips,duration}=index[name]
    const response=await bankFile('/sound/'+name+'.mp3')
    const data=await new Offline(channels,1,24000).decodeAudioData(await response.arrayBuffer())
    if(Math.abs(data.duration-duration)>.12)throw Error('Banco audio incompleto')
    banks[name]={data,clips}
  })
}
const noises=soundBank('rumori'),background=soundBank('ambienti'),street=soundBank('centro',1)
const sampleCount={carpet:8,steel:5,stone:6,scuff:4,paw:4,bark:5}
// Il centro viene richiesto soltanto allo sbarco. Se l'indice arriva dopo
// la prima vista della piazza, il fotogramma successivo avvia il download.
function prepareTown(){if(index)street()}
export const prepareAmbience=audioBank(async()=>{
  if(!(globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext)||typeof fetch!=='function')return
  const depot=await (await bankFile('/sound/indice.json')).json()
  const required={
    rumori:['horn','latch','door','cart','parcel0','parcel1','parcel2','tags','rustle','zip','keys','buzz',
      'creak','plop','flush','heels','clasps','lid','break',
      ...Object.entries(sampleCount).flatMap(([key,n])=>Array.from({length:n},(_,i)=>key+i))],
    ambienti:['hull','water','wind','engine','birds'],
    centro:['terrazza','motore','partenza','freno','porte','chiusura']
  }
  for(const [name,names] of Object.entries(required)){
    const {clips,duration}=depot?.[name]??{}
    if(!clips||!Number.isFinite(duration)||duration<=0||names.some(k=>!Object.hasOwn(clips,k)))
      throw Error('Indice audio incompleto')
    for(const clip of Object.values(clips)){
      if(!Array.isArray(clip)||clip.length!==2||!clip.every(Number.isFinite)||
         clip[0]<0||clip[1]<=0||clip[0]+clip[1]>duration)throw Error('Tempi dei campioni non validi')
    }
  }
  index=depot
  await Promise.all([noises(),background()])
})

const {abs,min,max,hypot,sin,cos} = Math
const clamp = (x,lo=0,hi=1) => max(lo,min(hi,x))
export const surface = level => ['carpet','steel','steel','stone'][level] || 'carpet'

// Come in moveWithView, destra=(cos yaw, sin yaw) e avanti=(sin yaw, -cos yaw).
// Le spalle e le paratie tolgono gli acuti prima del volume. Il piccolo
// raggio intorno all'ascoltatore evita salti della panoramica al sorpasso.
export function spatial(listener,source,view={},blocked=false) {
  const dx=source.x-listener.x, dz=source.z-listener.z
  const d=hypot(dx,dz), r=hypot(d,.67), yaw=view.yaw||0
  const c=cos(yaw), s=sin(yaw)
  const pan=.94*(c*dx+s*dz)/r
  const rear=max(0,(c*dz-s*dx)/r)*cos(view.pitch||0)
  const range=source.level===listener.level ? clamp((14-d)/4)/(1+(d/3.75)**1.68) : 0
  return {pan, gain:range*(1-.18*rear)*(blocked?.27:1),
    cutoff:blocked?1050:max(2100,(14000-520*d)*(1-.68*rear))}
}

// Il panning è condiviso con i passi. Il parlato resta intelligibile anche
// all'estremo del raggio, ma svanisce dietro una paratia o su un altro ponte.
export function voicePosition(game,source,view) {
  const p=game.player
  if(p.level!==source.level||p===source)return null
  const q=spatial(p,source,view)
  if(q.gain<.034)return null
  const hidden=game.nav?.[p.level]&&!game.nav[p.level].clear(p,source)
  return {source,pan:q.pan,volume:(.52+q.gain*.48)*(hidden?.39:1)}
}

const motor={x:16,z:9,level:1}, fountain={...piazza.walls.find(b=>b.kind==='fontana'),level:3}
export function locationMix({game,view,mode,elapsed=0}) {
  const p=game?.player, s=game?.s
  const mix={hull:0,water:0,wind:0,engine:0,birds:0,waterPan:0,enginePan:0}
  if(mode==='game'&&s?.phase==='caught')return mix
  const dock=mode==='Linosa'||mode==='Lampedusa'||mode==='game'&&s?.phase==='lost'
  if (mode!=='game'||!p||dock) {
    const pier=mode==='intro' && elapsed>=3.42 && elapsed<50.79
    if (mode==='intro' && elapsed>=50.79 && elapsed<57) {
      mix.hull=.135
      mix.engine=elapsed<54 ? .092 : .032
      mix.water=.046
      return mix
    }
    mix.hull=pier?.064:.115
    mix.water=pier?.156:.243
    mix.wind=pier?.073:.106
    if (dock) mix.birds=mode==='Linosa'?.052:.085
    return mix
  }
  const rail=clamp((abs(p.z)-4)/7.6),t=s?.time??0
  if (p.level===3) {
    const spring=spatial(p,fountain,view)
    mix.birds=.103
    mix.water=.006+.151*spring.gain
    mix.waterPan=spring.pan*.83
    mix.wind=.038
  } else if (p.level===2) {
    mix.hull=.073
    // La luce precede Linosa di 195 secondi, come nel cielo della scena.
    // I richiami sono vicini ai porti e quasi assenti in mare aperto.
    const dawn=clamp((t-LINOSA+195)/185)
    const coast=max(clamp((t-LINOSA+68)/68)*clamp((LINOSA+151-t)/51),clamp((t-LAMPEDUSA+93)/93))
    mix.birds=dawn*(.012+.072*coast)
    mix.wind=(.122+rail*.036)*(1+.126*sin(.213*t)+.087*sin(.051*t))*(s?.turn===10?1.19:1)
    mix.water=.17+rail*.146
    mix.waterPan=rail*.38*Math.sign(p.z)*sin(view?.yaw||0)
  } else if (p.level===1) {
    const diesel=spatial(p,motor,view)
    mix.hull=.144
    mix.engine=.094+.195*diesel.gain
    mix.enginePan=.62*diesel.pan*clamp(diesel.gain*3)
  } else {
    mix.hull=.159
    mix.engine=.027
    mix.water=.028+rail*.095
  }
  if(p.level<3){
    // La risacca non ha lo stesso periodo del vento o della vibrazione
    // del ponte. In sosta il motore resta al minimo, poi riprende i giri.
    const berthed=clamp((t-LINOSA+27)/27)*clamp((LINOSA+124-t)/24)
    mix.hull*=(1+.061*sin(t*.337))*(1-.18*berthed)
    mix.water*=(1+.126*sin(t*.719)+.089*sin(t*.149))*(1-.2*berthed)
    mix.engine*=(1-.53*berthed)*(1+.041*sin(t*.419))
  }
  const scale=(s?.hidden?.47:1)*(s?.heat>30?.76:1)
  for (const k of ['water','wind','engine','birds','hull']) mix[k]*=scale
  return mix
}

// Tempi di cinema.view in intro.js. Ogni riga descrive secondo, campione,
// volume, velocità, posizione stereo, eventuale offset e durata della fetta.
export const prologue = [
  [3.46,'cart',.332,.904,-.24,.106,4.59],
  [10.55,'keys',.335,1.235,.097,.012,.84],
  [13.66,'rustle',.123,1.14,-.132,.089,.37],
  [21.72,'tags',.125,.98,.69], [25.39,'tags',.135,.91,.36],
  [28.58,'paw1',.14,.92,.35], [28.87,'paw0',.117,.85,.39],
  [33.22,'tags',.094,1.14,.19],
  [36.98,'clasps',.435,1.16,.116], [37.2,'zip',.344,1.04,.046],
  [37.3,'creak',.127,.78,.063,.323,.571],
  [39.78,'rustle',.167,.89,.23], [41.97,'lid',.411,.821,.161],
  [43.43,'rustle',.292,1.55,.075,.09,.421],
  [impact,'break',.645,1.085,.102], [impact,'steel3',.338,.72,-.063],
  [44.3,'cart',.353,.984,-.026,0,4.51],
  [48.77,'cart',.371,1.123,-.252,.115,4.757],
  [55.78,'carpet2',.156,.96,.027], [56.26,'carpet5',.152,1.02,.185],
  [56.75,'carpet1',.131,1.09,.311],
]
for (let i=0;i<11;i++) {
  prologue.push([3.56+i*.467,'stone'+(i%6),.105+i*.004,1.05+(i%3)*.06,-.57+i*.056])
  prologue.push([21.36+i*.384,'paw'+(i%4),.065+i*.009,1.09,.73-i*.037])
}
for (let i=0;i<9;i++) {
  prologue.push([23.36+i*.526,'steel'+(i%5),.084+i*.007,.78+(i%2)*.036,.76-i*.041])
}
// Stessa altezza e velocità verticale di fragment() in director.js.
// Il colpo corrisponde al primo contatto, non all'uscita dal carrello.
for (let i=0;i<15;i++) {
  const kick=.22+.16*cos(i*2.7),g=9.81
  const at=release(i)+(kick+Math.sqrt(kick*kick+2*g*deck))/g
  const pan=i===14 ? .08 : .397-.053*i
  prologue.push([at,'parcel'+i%3,i===14?.322:.247-(i%4)*.025,1.16+i%5*.105,pan])
  if (i%2===0) prologue.push([at+.043,'rustle',.102,1.65,pan,.05,.23])
}
prologue.sort((a,b)=>a[0]-b[0])

const stories=['story0','story1','story2','story3']
const cooldowns={wcOpen:1.55,wcFlush:3.1,wcRun:2.55,dog:3.75,horn:5,alarm:5,pursuit:3.8,safe:4,scalo:4,door:.48,stairs:.48,ladder:2,
  call:.5,phone:.28,pickup:.22,team:.3,gear:.3,checkpoint:1.55,jail:1.6,power:.45,
  solved:.4,error:.23,locked:.36,hide:.35,light:.11,radar:.2,delivery:.54,story:1.25,focus:.78,shutter:.19,wave:.16}
const uiCues=new Set(['wcOpen','wcFlush','wcRun','click','phone','puzzle','tick','error','solved',
  'pad0','pad1','pad2','pad3','ladder','delivery','focus','shutter','band0','band1','band2','metro','wave',
  'switch','paired','miss','peek',...stories])
const bend = () => .951+Math.random()*.098

// Un solo panner e un filtro per sorgente in moto, condivisi dai suoi passi,
// latrati e segnali. Gli altri effetti vanno direttamente al bus di scena.
function channel(ctx,out) {
  const gain=ctx.createGain(), filter=ctx.createBiquadFilter()
  const pan=ctx.createStereoPanner?.()
  filter.type='lowpass'
  filter.Q.value=-2
  if (pan) { filter.connect(pan); pan.connect(gain) }
  else filter.connect(gain)
  gain.connect(out)
  return {input:filter, gain:gain.gain, cutoff:filter.frequency, pan:pan?.pan}
}

function aim(ctx,bus,gain,pan,cutoff,smooth) {
  const at=ctx.currentTime
  // Non riscrivere gli stessi parametri 30 volte al secondo su ogni voce.
  if(bus.level!==gain)bus.gain.setTargetAtTime(gain,at,smooth)
  if(bus.side!==pan)bus.pan?.setTargetAtTime(pan,at,smooth*.55)
  if(bus.hz!==cutoff)bus.cutoff.setTargetAtTime(cutoff,at,smooth)
  bus.level=gain
  bus.side=pan
  bus.hz=cutoff
}

export function createAmbience(ctx,world,ui) {
  const active=new Map(), controls=new WeakSet(), actors=new Map(), loops=new Map(), last=new Map()
  const variants={}
  let previous, outcome=null, activeHero, floor, alarm=false, nextBeat=0, nextMix=0, nextFrame=0
  let introCursor=0, lastIntro=-1, nextDog=0, localStep=0, side=1, lastPlayer
  let sourceOfBark=null, pendingHorn=null, nextWarning=0, turn, noise=0, nextSwell=0
  let echo
  function reflection() {
    // Un'unica riflessione corta per i rumori interni. I letti stereo
    // e i comandi dello schermo non passano attraverso il vano metallico.
    if(!echo){
      const delay=ctx.createDelay(.08),filter=ctx.createBiquadFilter(),level=ctx.createGain()
      delay.delayTime.value=.036
      filter.type='lowpass'
      filter.frequency.value=2860
      filter.Q.value=-.8
      level.gain.value=0
      delay.connect(filter)
      filter.connect(level)
      level.connect(world)
      echo={delay,level}
    }
    if(echo.floor!==floor){
      echo.level.gain.setTargetAtTime(floor===1?.146:.046,ctx.currentTime,.016)
      echo.floor=floor
    }
    return echo.delay
  }
  function variant(name) {
    const n=sampleCount[name]
    const prev=variants[name]??-1
    variants[name]=(prev+1+Math.floor(Math.random()*(n-1)))%n
    return name+variants[name]
  }
  function route(src,out,peak,at,length,pan,attack,tail,decay=false) {
    const env=ctx.createGain()
    env.gain.setValueAtTime(0,at)
    env.gain.linearRampToValueAtTime(peak,at+attack)
    if (decay) env.gain.exponentialRampToValueAtTime(.0001,at+length)
    else {
      env.gain.setValueAtTime(peak,at+length-tail)
      env.gain.linearRampToValueAtTime(0,at+length)
    }
    src.connect(env)
    let tailNode=env
    if (pan && ctx.createStereoPanner) {
      const stereo=ctx.createStereoPanner()
      stereo.pan.value=clamp(pan,-1,1)
      env.connect(stereo)
      tailNode=stereo
    }
    tailNode.connect(out)
    if(out===world&&floor<2&&previous==='game')tailNode.connect(reflection())
    active.set(src,{gain:env.gain,at})
    if (out===ui) controls.add(src)
    src.onended=()=>active.delete(src)
  }
  function stopTransients(all) {
    const now=ctx.currentTime
    for (const [src,{gain,at}] of active) {
      if(!all&&controls.has(src))continue
      if(at<=now){
        if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now)
        else {
          const value=gain.value
          gain.cancelScheduledValues(now)
          gain.setValueAtTime(value,now)
        }
        gain.linearRampToValueAtTime(0,now+.031)
      }
      src.stop(at>now?now:now+.035)
      active.delete(src)
    }
  }

  function sample(name,volume,rate=1,pan=0,delay=0,out=world,skip=0,take=Infinity) {
    const bank=banks.rumori?.clips[name]?banks.rumori:banks.centro?.clips[name]?banks.centro:banks.ambienti
    const clip=bank?.clips[name]
    if (!clip || active.size>=22) return
    const length=min(clip[1]-skip,take)/rate, at=ctx.currentTime+delay
    if (length<.012) return
    const src=ctx.createBufferSource()
    src.buffer=bank.data
    src.playbackRate.value=rate
    const swell=bank===banks.ambienti
    route(src,out,volume,at,length,pan,swell?length*.39:.003,swell?length*.49:min(.039,length*.19))
    src.start(at,clip[0]+skip,length*rate)
  }

  // Brevi segnali di interfaccia disponibili anche senza rete.
  function tone(out,freq,volume,length,delay=0,to=freq,pan=0,type='sine',attack=.005) {
    if (active.size>=26) return
    const osc=ctx.createOscillator(), at=ctx.currentTime+delay
    osc.type=type
    osc.frequency.setValueAtTime(freq,at)
    if (to!==freq) osc.frequency.exponentialRampToValueAtTime(to,at+length)
    route(osc,out,volume,at,length,pan,attack,0,true)
    osc.start(at)
    osc.stop(at+length+.005)
  }

  function instrument(name,key,volume,duration,skip=0,pan=0){
    const note=scoreSample(name,key)
    if(!note||active.size>=22)return false
    const {data,clip,rate}=note
    const src=ctx.createBufferSource(),at=ctx.currentTime
    src.buffer=data
    src.playbackRate.value=rate
    route(src,ui,volume,at,duration,pan,.004,duration*.32)
    src.start(at,clip.start+skip,duration*rate)
    return true
  }

  let lastStreet=NaN
  function cityLoop(key,gain,pan,hz,rate=1) {
    const source=banks.centro
    let track=loops.get(key)
    if(!source||gain<.0005){
      if(track){
        track.bus.gain.setTargetAtTime(0,ctx.currentTime,.071)
        track.node.stop(ctx.currentTime+.46);loops.delete(key)
      }
      return
    }
    if(!track){
      const [start,duration]=source.clips[key],node=ctx.createBufferSource(),bus=channel(ctx,world)
      bus.gain.value=0
      node.buffer=source.data
      node.loop=true;node.loopStart=start;node.loopEnd=start+duration
      node.connect(bus.input)
      node.start(ctx.currentTime,start+Math.random()*duration)
      track={node,bus}
      loops.set(key,track)
    }
    aim(ctx,track.bus,gain,pan,hz,.135)
    if(track.rate!==rate){
      track.node.playbackRate.setTargetAtTime(rate,ctx.currentTime,.127)
      track.rate=rate
    }
  }
  function street({game,view,mode}){
    if(mode==='Lampedusa')prepareTown()
    if(mode!=='game'||game?.s?.phase!=='market'){
      if(Number.isFinite(lastStreet)){
        cityLoop('motore',0);cityLoop('terrazza',0)
        lastStreet=NaN
      }
      return
    }
    prepareTown()
    const {time:t,hidden}=game.s,p=game.player
    const m=streetSound(p,t,view,spatial),quiet=hidden?.34:1
    cityLoop('terrazza',m.bar*quiet,m.pan,m.lowpass)
    cityLoop('motore',m.engine*quiet,m.vehiclePan,5200,m.rate)
    if(m.gain>.002)for(const [,key,gain] of streetCues(lastStreet,t)){
      const amount=gain*m.gain*quiet
      if(key==='retro'){
        if(m.reverse)tone(world,982,amount*.65,.31,0,981,m.vehiclePan,'sine',.009)
      }else sample(key,amount,1,m.vehiclePan)
    }
    lastStreet=t
  }
  function updateLoops(frame,dark) {
    street(frame)
    const bank=banks.ambienti
    if (!bank) return
    const mix=locationMix(frame)
    const {game,view}=frame
    const inside=frame.mode==='game'&&game?.playing&&game.player.level<2
    if(!game?.playing)dark=false
    if(frame.mode==='game'&&game?.s.phase==='ship'&&ctx.currentTime>=nextSwell){
      // I frangenti e la vibrazione delle paratie non devono ripetersi
      // nello stesso punto del campione continuo. Un solo strato di 2–4 s.
      nextSwell=ctx.currentTime+17+Math.random()*21
      if(!game.s.hidden&&game.s.heat<8&&!dark&&active.size<10){
        const p=game.player,rail=p.z<0?-12:12
        const side=spatial(p,{level:p.level,x:p.x+(Math.random()<.5?-5:5),z:rail},view).pan
        const key=p.level===2?'water':'hull',take=2.1+Math.random()*1.38
        const offset=Math.random()*(bank.clips[key][1]-take)
        sample(key,p.level===2?.107:.072,.814+Math.random()*.23,.73*side,0,world,offset,take)
      }
    }
    for (const [name,[start,length]] of Object.entries(bank.clips)) {
      let loop=loops.get(name)
      const gain=mix[name]
      if (!gain && !loop) continue
      if (!loop) {
        const node=ctx.createBufferSource()
        const bus=channel(ctx,world)
        bus.gain.value=0
        node.buffer=bank.data
        node.loop=true
        node.loopStart=start
        node.loopEnd=start+length
        node.connect(bus.input)
        // Gli ambienti ripartono da una posizione diversa a ogni ingresso.
        node.start(ctx.currentTime,start+Math.random()*length)
        loop={node,bus}
        loops.set(name,loop)
      }
      const cutoff=dark?990:game?.playing&&game.s.hidden?1470:inside && name!=='engine'?2150:inside?4100:12000
      const factor=gain*(dark?.64:1)
      const pan=mix[name+'Pan']||0
      aim(ctx,loop.bus,factor,pan,cutoff,.245)
      if (!gain) {
        loop.node.stop(ctx.currentTime+1.24)
        loops.delete(name)
      }
    }
  }

  function bark(out,pan=0,volume=.68) {
    const rate=.751+bend()*.093
    sample(variant('bark'),volume,rate,pan,0,out)
    sample(variant('bark'),volume*.81,rate*.946,pan,.368,out)
    sample('tags',.125,1.08,pan,.032,out,0,.316)
  }

  function horn(volume,delay=0,rate=.98) {
    if (!banks.rumori) {
      pendingHorn={volume,rate,at:ctx.currentTime+delay}
      return
    }
    sample('horn',volume,rate,-.16,max(0,delay),world,max(0,-delay)*rate)
  }

  function play(name,origin) {
    const t=ctx.currentTime
    const tag=name==='alarm'&&origin?'pursuit':stories.includes(name)?'story':name
    if (t-(last.get(tag)??-Infinity)<(cooldowns[tag]??.052)) return
    if (['delivery','solved'].includes(name)&&t-(last.get('story')??-Infinity)<.78) return
    last.set(tag,t)
    // Dal telefono arriva già la conferma del tasto. Il secondo squillo
    // serve solo al cambio diretto, prima della risposta del compagno.
    if (name==='call' && t-(last.get('phone')??-Infinity)<.16) return
    const out=uiCues.has(name)?ui:world
    const ping=(...args)=>tone(out,...args)
    const fx=(key,gain,rate=1,pan=0,delay=0,skip=0,take=Infinity)=>
      sample(key,gain,rate,pan,delay,out,skip,take)
    switch (name) {
      case 'click':
        ping(910,.084,.057,0,510)
        break
      case 'focus':
        ping(987.77,.061,.123,0)
        ping(1318.51,.062,.141,.069)
        break
      case 'shutter':
        // Due scatti ravvicinati. Il primo transiente cade sotto il dito.
        fx('clasps',.242,1.53,-.075,0,.043,.115)
        fx('latch',.191,1.42,.09,.009,.083,.194)
        ping(1030,.085,.064,0,233,0,'triangle',.002)
        ping(471,.063,.071,.089,166,0,'triangle',.003)
        break
      case 'band0':
        // Fa maggiore. Ogni tasto conserva la sua nota anche se il banco
        // orchestrale è ancora in viaggio o Musica è a zero dall'avvio.
        ping(174.61,.137,.279,0,174.61,0,'triangle')
        ping(87.31,.102,.279)
        if(!instrument('drum',0,.19,.208,.016))ping(172,.11,.153,0,54)
        break
      case 'band1':
        if(!instrument('lute',60,.256,.269,.008,-.15)){
          ping(261.63,.217,.313,0,261.63,-.15,'triangle')
          ping(523.25,.136,.203,0,523.25,-.15)
        }
        if(!instrument('snare',0,.109,.133,.012))fx('clasps',.127,1.56,0,0,.049,.156)
        break
      case 'band2':
        if(!instrument('horns',69,.245,.224,.437,.16)){
          ping(440,.194,.338,0,440,.16,'triangle',.016)
          ping(880,.128,.257,0,880,.16,'triangle',.019)
        }
        if(!instrument('crash',0,.108,.122,.025))ping(1760,.053,.141,0,1640,.13)
        break
      case 'metro':
        ping(1396.91,.068,.096,0,1244.51,0,'sine',.002)
        ping(698.46,.049,.083,.002)
        break
      case 'wave':
        fx('buzz',.095,1.89,-.115,0,.136,.284)
        ping(334,.064,.175,0,987.77,.116,'triangle',.041)
        ping(659.26,.088,.273,.113)
        ping(987.77,.076,.326,.219)
        break
      case 'switch':
        fx('latch',.193,1.79,.084,0,.066,.136)
        ping(832,.064,.109,.006,523)
        break
      case 'paired':
        ping(698.46,.079,.208)
        ping(1046.5,.075,.253,.085)
        break
      case 'miss':
        ping(294,.109,.163,0,161,0,'triangle')
        ping(196,.068,.168,.061,149)
        break
      case 'peek':
        ping(1318.51,.073,.416,0,1174.66,-.14)
        ping(1174.66,.044,.275,.127,1046.5,.23)
        break
      case 'tick':
        ping(795,.113,.108,0,639)
        fx('latch',.097,1.8,0,0,.027,.136)
        break
      case 'pad0':case 'pad1':case 'pad2':case 'pad3': {
        const i=Number(name.at(-1)), f=[440,554.37,659.26,880][i], pan=i%2?.34:-.34
        ping(f,.167,.393,0,f,pan)
        ping(f*2.016,.036,.166,.003,f*2,pan)
        break
      }
      case 'puzzle':
        fx('latch',.275,1.23)
        ping(497,.114,.28,.044,745)
        break
      case 'error':
        ping(302,.122,.251,0,169,0,'triangle')
        ping(206,.086,.165,.085,126)
        break
      case 'solved':
        fx('latch',.236,1.28)
        ping(740,.113,.34,.02,988)
        ping(987.77,.091,.334,.125)
        break
      case 'delivery':
        // La quinta di Pelagie, brevissima per le consegne intermedie.
        fx('clasps',.127,1.42,.09,0,0,.24)
        ping(587.33,.084,.257,.018)
        ping(880,.091,.318,.118)
        break
      case 'story0':
        // Barbara • cerniera, due passi e un inchino.
        fx('zip',.169,1.34,-.16,0,.39,.45)
        fx('heels',.162,1.14,.24,.18,.12,.65)
        ping(587.33,.089,.37,.11)
        ping(880,.094,.413,.255)
        ping(698.46,.079,.589,.43)
        break
      case 'story1':
        // Giuseppe • sintonia della radio e conferma del segnale.
        fx('buzz',.172,1.4,-.14,0,.123,.36)
        ping(420,.065,.285,.025,1318.51,.155,'triangle',.048)
        ping(880,.084,.143,.231)
        ping(880,.084,.143,.36)
        ping(1174.66,.08,.428,.49)
        break
      case 'story2':
        // Miky • un relè e le prime quattro note del tema dall'impianto.
        fx('latch',.148,1.84,0,0,.03,.225)
        for(const [i,f] of [293.66,440,392,349.23].entries()){
          const at=[.09,.312,.534,.646][i]
          ping(f,.094,.52,at,f,i%2?.2:-.2,'triangle',.014)
          ping(f*2,.031,.29,at+.008)
        }
        break
      case 'story3':
        // Kate • cartoccio, vassoio e una risposta in maggiore.
        fx('rustle',.216,1.26,-.16,0,.046,.33)
        fx('lid',.144,1.47,.128,.144)
        ping(349.23,.093,.426,.089)
        ping(523.25,.098,.389,.24)
        ping(698.46,.077,.467,.379)
        ping(880,.068,.525,.43)
        break
      case 'dog':
        if (previous==='intro') bark(world,lastIntro<28?.365:-.24,.624)
        else if (t>=nextDog && sourceOfBark) {
          bark(sourceOfBark.input)
          nextDog=t+3.86
        } else if (t>=nextDog && !previous) bark(world)
        break
      case 'horn':
        horn(.314)
        break
      case 'scalo': {
        const elapsed=origin?.elapsed||0
        horn(.236,.72-elapsed,origin?.mode==='Lampedusa'?.95:1.046)
        if(elapsed<2.77)fx('keys',.093,.74,.5,2.77-elapsed,.07,1.3)
        break
      }
      case 'alarm': {
        // Il fermo di un compagno è un avviso radio centrale. Il proprio
        // allarme ruota con la ronda che ci ha visto, anche dopo l'attacco.
        const alert=origin||world
        tone(alert,414,.192,.326,.012,811,0,'triangle',.023)
        tone(alert,610,.168,.32,.196,956,0,'triangle',.024)
        ping(185,origin?.058:.128,.328,.04,88)
        break
      }
      case 'safe':
        ping(588,.073,.433,0,393)
        ping(392,.063,.341,.118)
        break
      case 'shift':
        // Carillon dell'altoparlante, appena prima della voce del comandante.
        ping(440,.071,.382,0)
        ping([587.33,659.26,698.46][origin%3],.057,.513,.129)
        break
      case 'jail':
        // Picchi misurati sul banco a 280 e 220 ms. La battuta visiva
        // avviene a 500 ms e il fermo scatta a 640 ms.
        fx('creak',.18,1.14,-.27,0,.01,.58)
        fx('door',.72,.8,.05,.15)
        fx('latch',.41,1,.11,.42)
        fx('keys',.22,.84,.16,.54,.12,1.24)
        ping(126,.174,1.55,.48,43,0,'triangle',.024)
        break
      case 'door':case 'stairs':
        fx('latch',.293,.97)
        fx('door',.412,name==='door'?1:1.125,.077,.015)
        if (name==='stairs') {
          fx('steel1',.258,1.04,-.085,.146)
          fx('steel3',.221,1.08,.109,.339)
        }
        break
      case 'ladder':
        fx('tags',.268,.8)
        for (let i=0;i<6;i++) fx('steel'+i%5,.275,.85+.064*i,i%2?.13:-.13,.14+i*.401)
        break
      case 'wcOpen':
        fx('latch',.227,1.17,-.09,0,0,.32)
        fx('creak',.175,1.415,-.136,.104,.054,1.171)
        fx('plop',.445,.865,.228,1.149)
        break
      case 'wcFlush':
        fx('flush',.399,1.098,.089)
        break
      case 'wcRun':
        fx('heels',.455,.858,.41)
        // Il colpo della suola si allontana insieme ai tacchi.
        for (let i=0;i<7;i++) fx('stone'+(i%6),.181*.76**i,1.3-i*.029,.12+.081*i,.028+i*.203)
        break
      case 'locked':
        fx('latch',.272,.825)
        fx('tags',.156,.78,-.04,.182,0,.262)
        ping(278,.076,.187,.178,156)
        break
      case 'phone':
        fx('buzz',.209,1.21,0,0,0,.334)
        ping(659,.076,.196,0,709)
        ping(831,.073,.201,.132)
        break
      case 'call':
        ping(975,.071,.165,0,925)
        ping(1300,.059,.245,.091,1280)
        fx('buzz',.128,1.4,.08,0,.102,.218)
        break
      case 'light':
        fx('latch',.217,1.72,.094,0,.03,.184)
        ping(787,.05,.083,.012,334)
        break
      case 'radar':
        ping(1413,.094,.641,0,1331,-.114)
        ping(1273,.037,.58,.197,1234,.251)
        break
      case 'hide':
        fx('rustle',.239,.91)
        fx('parcel0',.159,.733,.108,.142)
        break
      case 'power':
        fx('rustle',.13,1.38)
        ping(222,.154,.588,0,959,0,'triangle',.169)
        ping(454,.062,.395,.073,1558)
        break
      case 'gear':
        fx('keys',.166,1.27,.1,.047,.07,.63)
        fx('zip',.223,1.68)
        ping(928,.085,.293,.156,1266)
        break
      case 'pickup':case 'team': {
        const team=name==='team'
        fx(team?'rustle':'zip',team?.194:.269,1.74,0,0,.097,.634)
        const f=team?523.25:587.33
        ping(f,.113,.313,.018)
        ping(1.5*f,.104,.371,.095)
        if (!team) ping(2*f,.084,.483,.184)
        break
      }
      case 'cash':
        fx('keys',.199,1.36,-.09,0,0,.584)
        ping(1352,.101,.48,.034)
        ping(1760,.071,.473,.101)
        break
      case 'checkpoint':
        ping(587.33,.102,.835,0)
        ping(880,.091,.873,.143)
        ping(1174.66,.08,.91,.279)
        break
    }
  }

  function foot(material,amp,rate,out,pan=0,soft=false) {
    sample(variant(material),amp,rate*bend(),pan,0,out)
    if (material==='stone' || soft || material==='steel' && Math.random()<.39) {
      sample(variant('scuff'),amp*(soft?.35:.23),rate*1.12,pan,.063,out)
    }
  }

  function playerSteps(p,sneak,now) {
    if (!p.moving) {
      lastPlayer=null
      return
    }
    const distance=lastPlayer?hypot(p.x-lastPlayer.x,p.z-lastPlayer.z):0
    const age=lastPlayer?now-lastPlayer.time:0
    lastPlayer={x:p.x,z:p.z,time:now}
    if (now<localStep) return
    const slow=sneak || (age>.009 && distance>0 && distance/age<2.1)
    const material=surface(p.level)
    side=-side
    foot(material,(material==='steel'?.288:.246)*(sneak?.335:slow?.79:1),
      sneak?.869:slow?.965:1.04,world,side*.091,sneak)
    localStep=now+(sneak?.48:slow?.376:.271)+(side<0?.009:-.009)
  }

  function actorSounds(game,view,sneak,now) {
    const {s,player:p}=game, nav=game.nav?.[p.level]
    let ally, guard, dog, camera, civilian, closest=Infinity, strongestAlert=0, strongest, crowd=1.8
    let allyD=5.8, guardD=13.8, dogD=13.8
    for (const h of s.heroes) {
      if (h.level!==p.level||h.id===p.id||!h.moving) continue
      const d=hypot(h.x-p.x,h.z-p.z)
      if (d<allyD) {ally=h;allyD=d}
    }
    for (const e of s.enemies) {
      if (e.level!==p.level) continue
      const d=hypot(e.x-p.x,e.z-p.z)
      if (d>14) continue
      // In cooperativa l'allerta degli altri non è la nostra. Tra due
      // ronde dello stesso tipo manteniamo il canale di quella più urgente.
      const mine=(!e.pursuit||e.pursuit===p.id)&&e.alert>0
      const priority=mine?-e.alert:d
      if (e.kind==='cane') {
        if (priority<dogD) {dog=e;dogD=priority}
      } else if (e.kind==='camera') {
        if (mine && priority<closest) {camera=e;closest=priority}
      } else if (e.kind==='civile') {
        if(s.noise>3&&d<crowd){civilian=e;crowd=d}
      } else {
        if (priority<guardD) {guard=e;guardD=priority}
      }
    }
    if(civilian&&noise<1){
      const pan=spatial(p,civilian,view).pan
      sample('rustle',.392,1.26*bend(),pan,0,world,.076,.35)
      sample(variant('scuff'),.269,.96,pan,.073)
    }
    noise=s.noise||0
    sourceOfBark=null
    for (const a of [dog,guard,ally,camera]) {
      if (!a) continue
      const id=a.id||a.kind+':'+a.patrol
      let track=actors.get(id)
      if (!track) {
        const bus=channel(ctx,world)
        bus.gain.value=0
        track={bus,next:now+(a===ally?.095:0),last:0}
        actors.set(id,track)
      }
      const {bus}=track
      const {gain,pan,cutoff}=spatial(p,a,view,nav&&!nav.clear(p,a))
      aim(ctx,bus,gain,pan,cutoff,.033)
      track.last=now
      if(a.alert<3||a.pursuit&&a.pursuit!==p.id)track.warned=false
      if (a===dog) {
        sourceOfBark=bus
        if (a.alert>12 && now>=nextDog && !s.hidden) play('dog')
      }
      if ((!a.pursuit||a.pursuit===p.id)&&a.alert>strongestAlert) {
        strongestAlert=a.alert
        strongest=track
        track.actor=a
      }
      if (a===camera || !a.moving || now<track.next) continue
      if (a===dog) {
        sample(variant('paw'),.244,.97*bend(),0,0,bus.input)
        if (Math.random()<.13) sample('tags',.123,1.08,0,.027,bus.input,0,.25)
        track.next=now+(a.memory>0?.216:.341)*bend()
      } else if (a===ally) {
        foot(surface(p.level),sneak?.038:.093,1.1,bus.input)
        track.next=now+(allyD>3?.369:.574)*bend()
      } else {
        foot(surface(p.level),.352,a.memory>0?.981:.859,bus.input)
        track.next=now+(a.memory>0?.294:.531)*bend()
      }
    }
    for (const [id,track] of actors) {
      if (track.last===now) continue
      if (now-track.last>.78) actors.delete(id)
      else if(track.bus.level!==0){
        track.bus.gain.setTargetAtTime(0,now,.093)
        track.bus.level=0
      }
    }
    if(strongest&&s.heat>=8&&s.heat<=30&&!alarm&&!s.hidden&&now>=nextWarning){
      // Sospetto prima della sirena. Una sola volta per avvistamento.
      // Il collare e il latrato del cane hanno già il loro segnale.
      const {actor,bus}=strongest
      if(!strongest.warned&&!actor.diverted&&actor!==dog){
        if(actor===camera){
          sample('buzz',.174,1.65,0,0,bus.input,.062,.36)
          tone(bus.input,782,.118,.254,.067,1244,0,'triangle',.024)
        }else{
          sample('keys',.261,1.08*bend(),0,0,bus.input,.078,.405)
          tone(bus.input,294,.109,.346,.041,440,0,'triangle',.031)
        }
        strongest.warned=true
        nextWarning=now+3.8
      }
    }
    if (s.heat>30 && !alarm) {
      alarm=true
      play('alarm',strongest?.bus.input||world)
      nextBeat=now+.44
    } else if (s.heat<11 && alarm) {
      alarm=false
      if(!p.held)play('safe')
    }
    if (alarm && s.heat>50 && now>=nextBeat) {
      const gain=.09+.079*clamp((s.heat-50)/45)
      tone(world,123,gain,.218,0,58,0,'sine',.018)
      tone(world,92,gain*.78,.15,.13,54,0,'sine',.012)
      // La componente superiore resta percepibile sugli altoparlanti piccoli.
      tone(world,294,gain*.42,.202,.005,179,0,'triangle',.019)
      nextBeat=now+.753-.0033*s.heat
    }
  }

  function update(frame,dark=false) {
    const {game,mode,elapsed=0,view,sneak}=frame
    const p=game?.player, now=ctx.currentTime
    const inGame=mode==='game' && game?.playing
    const moved=inGame && previous==='game' && floor!==p.level
    const switched=inGame && previous==='game' && activeHero!==p.id
    const terminal=mode==='game'&&!game?.playing?game?.s.phase:null
    const changed=previous!==mode||moved||switched||terminal!==outcome
    if (changed) {
      // I rumori del bagno e della scala sono comandi anche a gioco fermo.
      // A uno stacco di scena vanno cancellati prima della sirena di arrivo.
      if(previous==='game'&&(mode!=='game'||terminal==='lost'||outcome))stopTransients(true)
      if (switched&&!outcome) {last.delete('pursuit');play('call')}
      else if (moved&&!outcome&&floor!==3&&p.level!==3) play('stairs')
      if (mode==='Linosa'||mode==='Lampedusa') play('scalo',frame)
      if (mode==='intro') { introCursor=0; lastIntro=-1 }
      for (const track of actors.values()) track.bus.gain.setTargetAtTime(0,now,.024)
      actors.clear()
      sourceOfBark=null
      nextWarning=nextDog=nextMix=nextFrame=localStep=0
      nextSwell=now+11+Math.random()*17
      noise=game?.s.noise||0
      lastPlayer=null
      alarm=false
    }
    if(inGame&&game.s.phase==='ship'&&!changed&&game.s.turn>turn&&game.s.heat<12&&
       now-(last.get('phone')??-Infinity)>.65&&now-(last.get('story')??-Infinity)>1.24)
      play('shift',game.s.turn)
    turn=game?.s.turn
    activeHero=p?.id
    floor=p?.level
    previous=mode
    outcome=terminal
    if (pendingHorn && banks.rumori) {
      const {volume,rate,at}=pendingHorn
      if (now-at<1.4) sample('horn',volume,rate,-.16,max(0,at-now),world,max(0,now-at)*rate)
      pendingHorn=null
    }
    if (now>=nextMix) {
      updateLoops(frame,dark)
      nextMix=now+.12
    }
    if (mode==='intro') {
      const joining=lastIntro<0 || elapsed-lastIntro>.32 || elapsed<lastIntro-.25
      if (joining) introCursor=0
      lastIntro=elapsed
      // Compensa i 30 ms di attacco. In cooperativa si può entrare a film
      // già iniziato. Riprende solo la rotazione in corso, dal punto giusto.
      while (introCursor<prologue.length && prologue[introCursor][0]<=elapsed+.039) {
        const [at,key,gain,rate,pan,skip=0,take]=prologue[introCursor++]
        if (joining && at<elapsed) {
          const used=(elapsed-at)*rate
          if (key==='cart' && used<take) sample(key,gain,rate,pan,0,world,skip+used,take-used)
        } else sample(key,gain,rate,pan,max(0,at-elapsed-.031),world,skip,take)
      }
    }
    if (!inGame || now<nextFrame) return
    nextFrame=now+.03
    if (game.s.hidden) lastPlayer=null
    else playerSteps(p,sneak,now)
    actorSounds(game,view,sneak,now)
  }

  function silence(all=false) {
    const now=ctx.currentTime
    stopTransients(all)
    for (const {node} of loops.values()) node.stop(now+.035)
    loops.clear()
    lastStreet=NaN
    actors.clear()
    nextMix=nextFrame=localStep=0
    pendingHorn=sourceOfBark=lastPlayer=null
  }

  return {update,play,silence,isControl:name=>uiCues.has(name),legacyStep() {
    if (ctx.currentTime>=localStep) {
      foot('carpet',.236,1,world)
      localStep=ctx.currentTime+.286
    }
  }}
}
