import {orchestra,prepareScore} from './score.js'
import {createAmbience,prepareAmbience,voicePosition} from './ambience.js'
import {LAMPEDUSA} from './game.js'
import {cueActor} from './actor-voice.js'

const modes = new Set(['menu','intro','game','alarm','market','end','defeat','pause'])
// I movimenti di apertura e allarme hanno molti più ottoni ed energia.
// Il margine lascia leggibili oggetti e segnali anche senza dialoghi.
const musicHeadroom = {menu:.89,intro:.72,alarm:.78,end:.9,defeat:.87,Linosa:.9,Lampedusa:.87}
const atPort=mode=>mode==='Linosa'||mode==='Lampedusa'
const activityCues={light:'switch',safe:'paired',locked:'miss',radar:'peek'}
const voices = {
  barbara: [/alice|elsa|isabella|federica/i, 1.17, 1.06, 0],
  kate: [/federica|isabella|elsa|alice/i, 1.04, .98, 1],
  miky: [/luca|cosimo|diego|giorgio/i, 1.04, 1.16, 1],
  giuseppe: [/giorgio|diego|cosimo|luca/i, .96, 1, 0],
  carabiniere: [/cosimo|giorgio|diego|luca/i, .88, 1.07, 2],
  capitano: [/diego|giorgio|cosimo|luca/i, .78, .9, 3],
}

let ctx,master,music,musicGate,duck,presence,effects,world,voiceBus,score,ambience,synth
let mode='menu', muted=false, paused=false, walking=false, hasFrames=false
let musicVolume=.75, voiceVolume=.9, effectsVolume=.85, dark=false
let movement,lastTime,targetDark=false,doorAt=0
let utterance,speechTimer,recording,request=0,speaking=false,frame
const voiceFiles=new Map()
const level=v=>Math.max(0,Math.min(1,Number(v)||0))
const enabled=()=>ctx && !muted && !globalThis.document?.hidden
const audible=()=>enabled() && mode!=='pause' && !paused

// Il modulo principale applica prima le preferenze memorizzate. Con un
// cursore a zero risparmiamo sia il trasferimento sia la copia PCM del banco.
function prepareMix(){
  if(muted||globalThis.document?.hidden)return
  if(musicVolume)prepareScore()
  if(effectsVolume)prepareAmbience()
}
queueMicrotask(prepareMix)

function bus(out,volume=1) {
  const v=ctx.createGain()
  v.gain.value=volume
  v.connect(out)
  return v
}
function fade(node,value,duration=.027) {
  node.gain.setTargetAtTime(value,ctx.currentTime,duration)
}
function worldLevel(){
  if(!speaking)return 1
  return recording?.source ? .518 : .626
}
function speechMix(active) {
  speaking=active
  if(!active)cueActor()
  // Lascia spazio alle consonanti senza spegnere bassi e orchestra.
  // Un compagno a distanza ha bisogno di più spazio di una voce in primo piano.
  const bed=recording?.source ? .31 : mode==='intro' ? .495 : mode==='alarm' ? .37 : .407
  fade(duck,speaking?bed:1,speaking?.027:.182)
  fade(presence,speaking?-2.8:0,speaking?.02:.158)
  if (audible()) fade(world,worldLevel(),speaking?.034:.193)
}
function stopVoice() {
  request++
  if (utterance) {
    utterance=null
    synth?.cancel()
  }
  clearTimeout(speechTimer)
  if (recording) {
    recording.src.onended=null
    fade(recording.env,0,.006)
    recording.src.stop(ctx.currentTime+.036)
    recording=null
  }
  if (duck) speechMix(false)
}
function updateMusic(received=false) {
  const scene=frame?.mode,s=frame?.game?.s
  let next=mode,elapsed
  if (!audible()||!musicVolume) next='pause'
  else if (atPort(scene)&&(mode==='game'||mode==='market')) next=scene
  else if (mode==='game'||mode==='market') {
    // Evita stacchi ripetuti se l'allerta oscilla sulla soglia del 30%.
    if(movement==='alarm'&&s?.heat>15&&!s.hidden&&!s.grace&&scene==='game')next='alarm'
    else if(mode==='game'&&dark)next='dark'
  }
  if (next==='intro'||atPort(next)) {
    if(scene===next)elapsed=frame.elapsed
    lastTime=undefined
  } else if (next==='menu') lastTime=undefined
  else if (received&&scene==='game'&&s&&['game','dark','market'].includes(next)) {
    // Primo collegamento, ripresa in un'altra stanza o salto di turno.
    // Tra due fotogrammi normali il tempo lo tiene l'orologio audio.
    if(lastTime===undefined||Math.abs(s.time-lastTime)>1.5)
      elapsed=Math.max(0,s.time-(next==='market'?LAMPEDUSA:0))
    lastTime=s.time
  }
  if (movement!==next) {
    movement=next
    fade(musicGate,next==='pause'?0:musicHeadroom[next]??1,next==='pause'?.01:.047)
  } else if(elapsed===undefined)return
  score.cue(next,elapsed)
}
function updateMix() {
  if (!ctx) return
  const on=audible()
  if (!on) {
    stopVoice()
    ambience.silence(!enabled())
  }
  fade(master,enabled()?.76:0,.009)
  fade(world,on?worldLevel():0,.01)
  updateMusic()
}
function pump() {
  if (!audible() || ctx.state!=='running') return
  if (musicVolume) score.pump(frame?.game?.s.time)
  if (!hasFrames && walking && effectsVolume) ambience.legacyStep()
}
function start() {
  const Context=globalThis.AudioContext||globalThis.webkitAudioContext
  if (!Context) return
  if (!ctx) {
    try {ctx=new Context()} catch {return}
    master=bus(ctx.destination,0)
    music=bus(master,musicVolume)
    musicGate=bus(music)
    presence=ctx.createBiquadFilter()
    presence.type='peaking'
    presence.frequency.value=1780
    presence.Q.value=.73
    presence.gain.value=0
    presence.connect(musicGate)
    duck=bus(presence)
    score=orchestra(ctx,duck)
    effects=bus(master,effectsVolume)
    world=bus(effects)
    // I riscontri dei puzzle restano attivi mentre sono ferme le ronde.
    ambience=createAmbience(ctx,world,effects)
    voiceBus=bus(master,voiceVolume)
    synth=globalThis.speechSynthesis
    synth?.getVoices()
    globalThis.document?.addEventListener('visibilitychange',()=>{
      updateMix()
      if (document.hidden) ctx.suspend().catch(()=>{})
      else {prepareMix();ctx.resume().catch(()=>{})}
    })
    updateMix()
    setInterval(pump,72)
  }
  prepareMix()
  if (ctx.state!=='running') ctx.resume().then(pump).catch(()=>{})
}
function update(next) {
  if (!ctx) return
  if(frame&&frame.mode!==next.mode&&(frame.mode==='intro'||atPort(frame.mode)))stopVoice()
  frame=next
  hasFrames=true
  if(dark!==targetDark&&ctx.currentTime>=doorAt)dark=targetDark
  if (paused!==Boolean(frame.paused)) {
    paused=Boolean(frame.paused)
    updateMix()
  }
  if (!audible()) return
  updateMusic(true)
  if (effectsVolume) ambience.update(frame,dark)
  if (recording?.source&&ctx.currentTime>=recording.next) {
    const r=recording
    r.next=ctx.currentTime+.033
    const p=frame.mode==='game'&&voicePosition(frame.game,r.source,frame.view)
    if(!p){stopVoice();return}
    if(r.stereo&&r.pan!==p.pan)r.stereo.pan.setTargetAtTime(p.pan*.81,ctx.currentTime,.023)
    if(r.volume!==p.volume)fade(r.env,p.volume,.045)
    r.pan=p.pan
    r.volume=p.volume
  }
}
function play(name) {
  if (!enabled() || !effectsVolume || (!audible()&&!ambience.isControl(name))) return
  if (name==='checkpoint'&&atPort(frame?.mode)&&frame.elapsed>.25)return
  ambience.play(name)
}

function speak(persona,text) {
  if (!audible() || !voiceVolume || !text || !synth || !globalThis.SpeechSynthesisUtterance) return
  const [pattern,pitch,rate,index]=voices[String(persona).toLowerCase()]??voices.capitano
  const installed=synth.getVoices()
  const italian=installed.filter(v=>/^it(-|_|$)/i.test(v.lang))
  // Preferire le voci locali. Se manca l'italiano restano i sottotitoli.
  if (installed.length && !italian.length) return
  const local=italian.filter(v=>v.localService)
  const pool=local.length?local:italian
  const preferred=pool.filter(v=>pattern.test(v.name))
  const choices=preferred.length?preferred:pool
  const line=new SpeechSynthesisUtterance(text)
  line.lang='it-IT'
  if (choices.length) line.voice=choices[index%choices.length]
  line.pitch=pitch
  line.rate=rate
  line.volume=voiceVolume
  line.onstart=()=>{
    if (utterance!==line) return
    speechMix(true)
    // Alcuni motori mobili omettono onend se perdono l'uscita audio.
    speechTimer=setTimeout(()=>{if (utterance===line) stopVoice()},Math.max(8000,text.length*125))
  }
  line.onend=line.onerror=()=>{
    if (utterance===line) {
      utterance=null
      clearTimeout(speechTimer)
      speechMix(false)
    }
  }
  utterance=line
  try {synth.speak(line)} catch {stopVoice()}
}

// Massimo quattro battute in memoria. I file sono del gioco, sempre della
// stessa origine. Una risposta lenta non può sostituire la battuta successiva.
async function preloadVoice(url) {
  if (!enabled() || !voiceVolume || !url) return
  let src
  try {src=new URL(url,location.href)} catch {return}
  if (src.origin!==location.origin || !/^https?:$/.test(src.protocol)) return
  const key=src.href
  if (voiceFiles.has(key)) return voiceFiles.get(key)
  if (voiceFiles.size>=4) voiceFiles.delete(voiceFiles.keys().next().value)
  const loading=fetch(key).then(r=>{
    if (!r.ok) throw Error('Dialogo non disponibile')
    return r.arrayBuffer()
  }).then(data=>ctx.decodeAudioData(data)).catch(()=>{
    if (voiceFiles.get(key)===loading) voiceFiles.delete(key)
  })
  voiceFiles.set(key,loading)
  return loading
}

// Gli avvisi immediati del motore arrivano con la voce, senza il riferimento
// all'attore. Soltanto quelli pronunciati sul posto seguono la visuale.
function nearbySpeaker(url,persona) {
  if(frame?.mode!=='game'||!frame.game?.playing)return
  const {s,player}=frame.game
  if(url==='/voices/'+persona+'-clue.mp3'||url==='/voices/'+persona+'-help.mp3')
    return s.heroes.find(h=>h.id===persona&&h!==player&&h.level===player.level)
  if(!/^\/voices\/carabiniere-warn[0-2]\.mp3$/.test(url))return
  let guard
  for(const a of s.enemies){
    if(a.kind!=='carabiniere'||a.level!==player.level||a.pursuit&&a.pursuit!==player.id)continue
    if(a.alert>(guard?.alert??0))guard=a
  }
  return guard
}
async function playVoice(url,{persona,text,offset=0,position=null,pa=false,memo=false}={}) {
  // Il telefono mette il viaggio in pausa in singolo, non la nota che
  // si sta ascoltando. Rispetta comunque il muto e il volume delle voci.
  const allowed=memo?enabled:audible
  if (!allowed() || !voiceVolume) return
  stopVoice()
  const id=request, at=ctx.currentTime,source=position?position.source:nearbySpeaker(url,persona)
  const data=await preloadVoice(url)
  if (id!==request || !allowed() || !voiceVolume) return
  // Se si entra a scena iniziata, anche il tempo di caricamento conta.
  // La sintesi non permette di cercare il punto medio di una battuta.
  const lag=ctx.currentTime-at
  const scene=frame?.mode
  const start=offset>0 ? Number(offset)+lag : (scene==='intro'||atPort(scene))&&lag>.22?lag:0
  // La persona può essersi spostata mentre decodificavamo l'MP3. Gli
  // avvisi via telefono senza sorgente restano centrali fra tutti i ponti.
  if(source&&frame){
    position=frame.mode==='game'&&voicePosition(frame.game,source,frame.view)
    if(!position)return
  }
  if (!data) return !memo && start===0 ? speak(persona,text) : undefined
  if (start>=data.duration) return
  let output=voiceBus,stereo
  if(position&&ctx.createStereoPanner){
    stereo=ctx.createStereoPanner()
    stereo.pan.value=Math.max(-.84,Math.min(.84,position.pan*.81))
    stereo.connect(voiceBus)
    output=stereo
  }
  if(pa){
    // L'altoparlante della nave toglie i bassi e restituisce una sola
    // riflessione. I dialoghi in primo piano e i sottotitoli restano uguali.
    const high=ctx.createBiquadFilter(),low=ctx.createBiquadFilter()
    high.type='highpass';high.frequency.value=295;high.Q.value=-.7
    low.type='lowpass';low.frequency.value=4090;low.Q.value=-.2
    high.connect(low);low.connect(output)
    const echo=ctx.createDelay(.3)
    echo.delayTime.value=.114
    low.connect(echo);echo.connect(bus(output,.126));output=high
  }
  const src=ctx.createBufferSource(), env=bus(output,0)
  src.buffer=data
  src.connect(env)
  const when=ctx.currentTime+.012
  recording={src,env,stereo,next:0,memo:memo?url:null,when,source:position?.source,pan:position?.pan,volume:position?.volume}
  src.onended=()=>{
    if (recording?.src!==src) return
    recording=null
    speechMix(false)
  }
  speechMix(true)
  fade(env,position?.volume??1,.005)
  src.start(when,start)
  if(scene==='game'&&!memo)cueActor(persona,data,ctx,when,start)
  return true
}
function say(persona,text,url) {
  if (url) return playVoice(url,{persona,text})
  if (!text || !audible() || !voiceVolume) return
  stopVoice()
  speak(persona,text)
}
export const sound = {
  start,play,update,say,playVoice,preloadVoice,stopVoice,
  playActivity(name){
    const cue=Object.hasOwn(activityCues,name)?activityCues[name]:name
    if(ambience?.isControl(cue))play(cue)
  },
  get speaking(){return speaking},
  get memo(){
    if(!recording?.memo)return null
    return {url:recording.memo,progress:level((ctx.currentTime-recording.when)/recording.src.buffer.duration)}
  },
  setMode(value) {
    if (!modes.has(value) || mode===value) return
    // Arrivo sotto quota e Riprova cambiano scena senza lasciare «game».
    if(mode==='defeat'||mode==='end'||value==='defeat'||value==='end')stopVoice()
    mode=value
    walking=false
    updateMix()
  },
  setMusicVolume(value) {
    musicVolume=level(value)
    if (music) {
      if(musicVolume&&enabled())prepareScore()
      fade(music,musicVolume)
      updateMusic()
    }
  },
  setEffectsVolume(value) {
    effectsVolume=level(value)
    if (effects) {
      fade(effects,effectsVolume,.009)
      if (!effectsVolume) ambience.silence(true)
      else if(enabled())prepareAmbience()
    }
  },
  setVoiceVolume(value) {
    voiceVolume=level(value)
    if (voiceBus) fade(voiceBus,voiceVolume)
    if (!voiceVolume) stopVoice()
  },
  setDark(value) {
    if (targetDark===Boolean(value)) return
    targetDark=Boolean(value)
    // Piccole correzioni di posizione sulla soglia non devono creare un
    // nuovo gruppo orchestrale a ogni frame. L'allarme resta immediato.
    if(ctx&&hasFrames&&mode==='game')doorAt=ctx.currentTime+.12
    else {
      dark=targetDark
      if(ctx&&mode==='game')updateMusic()
    }
  },
  mute(value) {
    muted=Boolean(value)
    if(ctx)prepareMix()
    updateMix()
  },
  footsteps(value) {walking=Boolean(value)},
}
