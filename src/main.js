import {scrollingRanges} from './slider-touch.js'
import {voiceNotes} from './voice-note.js'
import {offscreenHeading} from './touch-pick.js'
import {activityPanel} from './activity-ui.js'
import {storyAccess,storyAt,storyKey,completeStory,isStory} from './stories.js'
import {storyNotice} from './story-ui.js'
import './style.css'
import * as T from 'three'
import {loadModels} from './graphics.js'
import {cinema,lines,speakers} from './intro.js'
import {playfield,jail} from './playfield.js'
import {video} from './video.js'
import {displayBudget} from './performance.js'
import {icon} from './icons.js'
import {Online,inviteCode,returning} from './online.js'
import {wireInvitation,teamBanner,invite,swapParticipant} from './lobby.js'
import {syncTrade} from './trade-ui.js'
import {soloSaves,teamSaves} from './saves.js'
import {Game,LINOSA,LAMPEDUSA,bathroomElapsed,WC_DURATION} from './game.js'
import {levels,darkRoomAt,names,objects,clock} from './world.js'
import {lookControls,moveWithView} from './view.js'
import {$,hud,radar,dest,left} from './hud.js'
import {panel,panelClocks} from './panels.js'
import {sound} from './audio.js'
import {postcardPrinter,postcardCount} from './postcards.js'
import {createCameraApp} from './fotocamera.js'
import {callouts} from './callouts.js'
import {script,playLine,hearCustomer,readyLine,sayAction,opening,bathroomReply,showLinesWith} from './dialogue.js'
import {puzzle} from './puzzles.js'

const storage={
 read(k,fallback=null){try{return JSON.parse(localStorage.getItem('pitio.'+k))??fallback}catch{return fallback}},
 set(k,data){try{localStorage.setItem('pitio.'+k,JSON.stringify(data));return true}catch{return false}}
}
const volume=(key,defaultValue)=>{
 const saved=storage.read(key)
 return Number.isFinite(saved)?Math.max(0,Math.min(1,saved)):defaultValue
}
const solo=soloSaves(storage,levels),team=teamSaves(storage)
const state={
 readTeam:team.read,temporary:team.temporary,
 get earlier(){return !this.net&&solo.earlier},
 effectsVolume:volume('effectsVolume',.85),musicVolume:volume('musicVolume',.75),voiceVolume:volume('voiceVolume',.9),
 game:solo.start(),mode:'menu',panel:'',detail:null,elapsed:0,captions:storage.read('captions',false)===true,
 quality:storage.read('quality','auto'),hints:storage.read('hints',true),best:storage.read('best',0),muted:storage.read('mute',false),crt:storage.read('crt',.76),
 get saveName(){return this.game.save?(this.game.save.time===LINOSA?'Linosa':'Lampedusa'):''}
}
// Tieni in memoria i quattro avatar dal menu in poi. Una schermata
// ricostruita dopo una vendita non deve far lampeggiare i ritratti.
const faces=Object.keys(names).map(id=>{
 const image=new Image()
 image.src='/portraits/'+id+'.webp'
 return image
})
const chatter=callouts()
const budget=displayBudget(state.quality)
let fitScreen=()=>{},cards,tappable
const film=$('#film'),sub=$('#lines'),where=$('#where'),ui=hud()
const waitingForTeam=()=>!!(state.net?.paused||state.net?.offline)
const look=lookControls($('#screen'),()=>state.mode==='game'&&!state.panel&&state.game.playing&&!waitingForTeam()&&!lens.browsing,()=>state.game.player.yaw,reachItem)
state.view=look.view
const lens=createCameraApp({root:$('#cameraApp'),game:()=>state.game,view:look.view,exit:leaveCamera,play:name=>sound.play(name)})
state.photoBadge=lens.badge
function leaveCamera(){
 if(!lens.active)return
 lens.close()
 $('#hud').classList.remove('shooting','browsing')
 ui.stop();look.cancel();nextHud=0
 delete look.view.zoom
 look.view.pitch=T.MathUtils.clamp(look.view.pitch,-.36,.52)
}
function aimCamera(){
 if(!state.game.playing||state.game.player.held)return
 close()
 lens.open()
 $('#hud').classList.add('shooting')
 look.view.zoom=lens.zoom
}
function cameraInput(){
 if(!lens.active)return
 if(waitingForTeam()||state.net?.vote||swapParticipant(state.net)||state.game.player.held||!state.game.playing)return leaveCamera()
 look.view.zoom=lens.zoom
 const bar=$('#hud')
 if(bar.classList.contains('browsing')!==lens.browsing){
  bar.classList.toggle('browsing',lens.browsing)
  ui.stop();look.cancel()
 }
 if(lens.browsing)ui.stop()
}
const snack=$('#snack'),notesAudio=voiceNotes(state,toast)
let displayLost=false
const unavailable=()=>document.hidden||displayLost
const speech=$('#voiceText')
let lineTimer
function clearLine(){
 clearTimeout(lineTimer)
 speech.hidden=true
}
showLinesWith((speaker,line)=>{
 clearLine()
 // I filmati hanno la propria regia. Le azioni già sottotitolate
 // nella fascia degli avvisi non devono apparire una seconda volta.
 if(!state.captions||state.panel||state.mode!=='game'||!state.game.playing||unavailable())return
 if(!snack.hidden){
  const words=text=>text.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
  if(words(snack.textContent)===words(line))snack.hidden=true
  else if(snack.textContent.includes(line))return
 }
 speech.querySelector('b').textContent=speakers[speaker]??objects['b'+speaker.slice(7)]?.label??''
 speech.querySelector('span').textContent=line
 speech.hidden=false
 lineTimer=setTimeout(clearLine,Math.max(2400,650+line.length*68))
})
let jailStart=0,climb=0,snackId=0,cleanPuzzle=null,lastLine=-1,previous=0,time=0,nextHud=0,ready=false
document.querySelectorAll('[data-i]').forEach(x=>x.innerHTML=icon(x.dataset.i))
function toast(msg){
 clearTimeout(snackId);snack.hidden=false;snack.textContent=msg
 snackId=setTimeout(()=>snack.hidden=true,3200)
}
// Riprendiamo solo la voce. Fischio della nave, cane e cambio di scena
// rimangono legati al primo attraversamento del fotogramma.
let filmInterrupted=false
function audio(){
 const m=state.mode,s=state.game.s
 const frozen=waitingForTeam()
 if(state.panel==='episode'){
  if(frozen)notesAudio.stop()
  else notesAudio.paint()
 }
 const paused=frozen||!!state.panel&&!['wc','climbing','puzzle','caught','lost','end'].includes(state.panel)
 let cue=m
 if(frozen||state.panel&&state.panel!=='wc'&&state.game.playing)cue='pause'
 else if(m!=='menu'&&m!=='intro'){
  if(!state.game.playing)cue=s.phase==='end'?'end':'defeat'
  else cue=s.heat>30?'alarm':s.phase==='market'?'market':'game'
 }
 sound.setDark(m==='game'&&!!darkRoomAt(state.game.player))
 sound.setMode(cue)
 sound.update({game:state.game,view:look.view,sneak:ui.input().sneak,mode:m,elapsed:state.elapsed,paused})
 cleanPuzzle?.suspend?.(frozen||unavailable())
 if(frozen||state.muted||unavailable())filmInterrupted=true
 else if(filmInterrupted){
  filmInterrupted=false
  if(m==='intro'&&lastLine>=0)playLine(opening[lastLine],Math.max(0,state.elapsed-lines[lastLine][0]))
  else if(m==='Linosa'||m==='Lampedusa')playLine('capitano-'+m.toLowerCase(),state.elapsed)
 }
 sound.footsteps(!frozen&&m==='game'&&!state.panel&&state.game.playing&&state.game.player.moving)
}
function syncSound(){
 if(state.muted)filmInterrupted=true
 sound.mute(state.muted);$('#sound').innerHTML=icon(state.muted?'mute':'sound')
 $('#sound').setAttribute('aria-label',state.muted?'Attiva audio':'Disattiva audio')
}
syncSound()
sound.setMusicVolume(state.musicVolume)
sound.setVoiceVolume(state.voiceVolume)
sound.setEffectsVolume?.(state.effectsVolume)
scrollingRanges($('#overlay'))
$('#overlay').addEventListener('input',event=>{
 const key=event.target.dataset.volume
 if(key!=='musicVolume'&&key!=='voiceVolume'&&key!=='effectsVolume')return
 const value=Number(event.target.value)/100
 state[key]=value
 storage.set(key,value)
 if(key==='musicVolume')sound.setMusicVolume(value)
 else if(key==='effectsVolume')sound.setEffectsVolume?.(value)
 else sound.setVoiceVolume(value)
 $('#'+key+'Label').textContent=event.target.value+'%'
})
// Il conto è già chiuso per tutti. Se è stato Salvo a prendere l’ultimo
// pezzo, chi lo aveva davanti può assistere al suo scatto prima del riepilogo.
const finalSale=$('#lastTrade'),shownReceipts=new WeakSet()
let farewell=null
function dismissSale(){
 if(farewell===null)return
 finalSale.hidden=true
 farewell=null
 if(state.panel==='end')$('#overlay').hidden=false
}
finalSale.onclick=dismissSale
function showSale(g){
 const last=g.s.deals?.at(-1)
 if(g.stock||last?.buyer!=='b0'||last.hero!==g.player.id||shownReceipts.has(g.s)||
    matchMedia('(prefers-reduced-motion: reduce)').matches)return
 shownReceipts.add(g.s)
 farewell=0;$('#overlay').hidden=true
 finalSale.hidden=false
 playLine('cliente0-sold')
}
function close(){
 dismissSale()
 if(state.panel==='buyer')sound.stopVoice()
 if(state.panel==='episode')notesAudio.stop()
 $('#danger').hidden=true
 const unlocked=state.award
 state.award=null
 leaveCamera();clearLine()
 if(state.panel==='album')cards?.clear()
 if(cleanPuzzle){cleanPuzzle();cleanPuzzle=null}
 state.panel='';state.detail=null
 $('#menu').inert=false
 $('#overlay').hidden=true;$('#puzzle').hidden=true;$('#overlay').replaceChildren()
 ui.stop();look.cancel();nextHud=0
 $('#hud').hidden=state.mode!=='game'||!state.game.playing
 $('#tools').hidden=!['menu','intro'].includes(state.mode)
 if(unlocked&&state.mode==='game'&&state.game.playing){
  toast(unlocked);sound.play('solved')
 }
 audio()
}
function open(id,detail){
 if(farewell!==null)dismissSale()
 if(state.panel==='buyer'&&id!=='buyer')sound.stopVoice()
 if(state.panel==='episode'&&id!=='episode')notesAudio.stop()
 leaveCamera();clearLine()
 if(id==='close')return close()
 if(state.panel==='album')cards?.clear()
 if(id==='album'&&state.game.s.phase!=='end')return
 if(id==='map'&&detail==null)detail=state.game.player.level
 ui.stop();look.cancel()
 $('#menu').inert=true
 state.panel=id;state.detail=detail
 $('#hud').hidden=snack.hidden=$('#tools').hidden=true
 state.sneak=ui.input().sneak;panel(id,state);audio()
 if(id==='episode')notesAudio.listen()
 if(id==='buyer'&&state.game.playing&&!waitingForTeam())hearCustomer(state.game,detail)
 if(id==='online')wireInvitation(online)
 if(id==='album')cards?.expose(detail||0,state.game,state.crt)
}
function passage(){
 budget.sample(0,false)
 const wipe=$('#passage')
 if(!wipe||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 wipe.getAnimations().forEach(a=>a.cancel())
 wipe.animate([{opacity:.95,transform:'scaleY(1)'},{opacity:.4,offset:.46},{opacity:0,transform:'scaleY(.66)'}],
  {duration:280,easing:'ease-out'})
}
function mode(m){
 if(m==='menu'||m==='intro'){
  ui.reset()
  state.award=null
 }
 if(m==='game'&&state.mode!=='Linosa')look.reset()
 // Anche il mixer, riattivato da close(), entra nel punto corretto della scena.
 state.mode=m;state.elapsed=state.net&&['intro','Linosa','Lampedusa'].includes(m)?state.net.elapsed||0:0
 lastLine=-1;filmInterrupted=false;snack.hidden=true;close()
 $('#menu').hidden=m!=='menu'
 film.hidden=['menu','game'].includes(m)
 $('#startLabel').textContent=state.saveName?'Continua':'Nuova partita'
 $('#restart').hidden=!state.saveName
 $('#restart').textContent=state.earlier?'Salvataggi':'Nuova partita'
 sub.textContent='';where.textContent=''
 if(m==='intro'){
  if(!state.net||state.net.elapsed<.2)sound.play('horn')
  readyLine(opening[0]);readyLine(opening[1])
 }
 if(m==='menu')sound.stopVoice()
 state.game.hints=state.hints
 if(m==='game')ui.update(state.game,look.view)
 if(m==='Linosa'||m==='Lampedusa'){
  const first=m==='Linosa'
  if(!first)state.game.trackedStory=null
  where.innerHTML=m+'<small>'+(first?'06:30 · Scalo':'08:30 · Arrivo')+'</small>'
  sub.innerHTML='<b>Checkpoint '+(first?'01':'02')+'</b>'+(first?'Cinque nuovi pezzi accessibili a bordo.':'Piazza Brignone · Apri fum.io per trovare i clienti.')
  if(state.net&&team.temporary(first?LINOSA:LAMPEDUSA))sub.innerHTML='<b>Spazio esaurito</b>Checkpoint temporaneo · Tieni aperta questa scheda.'
  sound.play('checkpoint')
  playLine('capitano-'+m.toLowerCase(),state.net?.elapsed||0)
 }
 audio()
}
function events() {
 const g=state.game
 for(const e of g.events.splice(0)){
  chatter.observe(g,e)
  if(['lift','supply','piece'].includes(e.type))g.lift={id:e.id,hero:e.hero,start:g.s.time}
  if(e.type==='toast'){
   if(!state.panel||e.speaker!=='carabiniere')toast(e.text)
   if(e.ability&&e.only!==e.speaker&&state.net)sound.play('power')
   if(e.speaker)sayAction(e.speaker,e.text)
   if(e.clientReply&&!state.panel&&g.playing&&!waitingForTeam())playLine(e.clientReply)
   if(e.text.includes('zaino'))sound.play('gear')
   if(e.text.includes('+50 punti'))sound.play('solved')
   if(e.text.includes('Affare')||e.text.includes('Contratto concluso'))sound.play('cash')
  }else if(e.type==='story'){
   sound.play(e.done?'story'+e.id:'delivery')
   if(e.done&&g.trackedStory===e.id){
    g.trackedStory=null
    if(!state.panel&&g.playing&&!state.net)open('episode',e.id)
   }
   if(!state.panel||state.panel==='episode')toast(storyNotice(g,e))
  }else if(e.type==='piece'){
   sound.play(e.automatic||e.hero!==g.player.id?'team':'pickup')
   if(e.total===8)playLine('barbara-eight')
   else if(e.automatic||e.total%3===1)playLine(e.hero+'-piece')
   toast(names[e.hero]+' · +1 pezzo · Squadra '+e.total+'/15'+(e.total===8?' · Sbarco garantito':e.total===15?' · Bottino completo':e.link?' · Intesa +10 pt · Ricarica −8 s':''))
  }else if(e.type==='supply'){
   sound.play('gear');toast(names[e.hero]+' ha recuperato '+(e.id==='badge'?'il ':'la ')+objects[e.id].label.toLowerCase())
  }else if(e.type==='wc'){
   if(e.hero===g.player.id)beginWC(e.hero)
   else toast(names[e.hero]+' ha trovato Schiferio!')
  }else if(e.type==='autosave'){
   solo.write(g)
  }else if(e.type==='checkpoint'){
   const ok=solo.write(g)
   mode(e.text)
   if(!ok)toast('Memoria del browser non disponibile. Checkpoint valido solo in questa sessione.')
  }else if(['note','art','buyer','hub'].includes(e.type)){
   state.award=e.unlock||null
   open(e.type,e.id)
  }
 }
 if(!g.playing&&!state.panel){
  chatter.end(g)
  if(g.s.phase==='caught'){jailStart=time;sound.stopVoice();sound.play('jail')}
  if(g.s.phase==='end'){
   state.best=Math.max(state.best,g.score);storage.set('best',state.best)
   sound.play('checkpoint')
  }
  open(g.s.phase)
  if(g.s.phase==='end')showSale(g)
 }
}
let gag=null
function beginWC(hero){
 close();ui.stop();look.cancel()
 gag={hero,previous:-1}
 state.panel='wc';$('#hud').hidden=true
 film.hidden=false;sub.textContent='';where.innerHTML='Schiferio<small>Ponte cabine · WC</small>'
 readyLine(hero+'-wc');readyLine(bathroomReply[hero]+'-joke')
 bathroomFrame()
}
function bathroomFrame(){
 if(!gag)return
 const {hero,previous}=gag,at=bathroomElapsed(state.game.s)
 // Un attracco può troncare la scena. Non accodare le battute saltate
 // sopra l'annuncio del comandante.
 if(at==null||at>=WC_DURATION||state.mode!=='game'||!state.game.playing){
  gag=null;film.hidden=true;sub.textContent=where.textContent=''
  if(state.panel==='wc')close()
  return
 }
 const cue=(sec)=>previous<sec&&at>=sec
 if(cue(0))sound.play('wcOpen')
 if(cue(1.95))sound.play('wcFlush')
 if(cue(2.85))sound.play('wcRun')
 function caption(id,tag){
  const key=id+'-'+tag
  playLine(key)
  sub.innerHTML='<b>'+names[id]+'</b>'+script[key]
 }
 if(cue(2.1))caption(hero,'wc')
 if(cue(6.4))caption(bathroomReply[hero],'joke')
 gag.previous=at
}
function warnInPanel(g){
 const button=$('#danger'),heat=Math.round(g.s.heat)
 const warn=g.playing&&!g.player.held&&!g.s.hidden&&!waitingForTeam()&&
  !!state.panel&&!['climbing','wc','puzzle'].includes(state.panel)&&heat>=(button.hidden?30:14)
 if(!warn){button.hidden=true;return}
 if(button.hidden){notesAudio.stop();sound.play('error')}
 button.hidden=false
 button.querySelector('b').textContent=heat+'%'
 button.style.setProperty('--risk',heat+'%')
}
function updatePanel(data){
 const id=state.panel,game=state.game,s=game.s
 warnInPanel(game)
 if(!id)return
 if(['charge','episode','route','crew','hub','map','quests','waitUntil','confirmFinish','pause'].includes(id))panelClocks(game)
 if(id==='buyer'||id==='market')syncTrade($('#overlay'),game)
 const update=data.inventory&&['stories','episode','route','phone','crew','hub','map','inventory','notes','quests','depart','waitUntil','confirmFinish'].includes(id)
 if(update||data.freed||data.crew&&id==='crew'){
  const scroller=()=>$('.contactsBody')||$('.panel')
  const pos=scroller()?.scrollTop||0
  panel(id,state)
  if(id==='episode')notesAudio.listen()
  if(pos&&scroller())scroller().scrollTop=pos
 }else if(id==='phone'){
  const time=clock(s.time),label=dest(s)+' fra '+left(s)
  if($('.phoneclock').textContent!==time)$('.phoneclock').textContent=time
  if($('.phonedate').textContent!==label)$('.phonedate').textContent=label
 }else if(id==='map'&&$('#chart'))radar($('#chart'),game,false,Number(state.detail),state.sneak,look.view)
}
function partWays(){
 state.net?.leave()
 state.net=null;climb=0;gag=null
 teamBanner(null)
 state.game=solo.start()
 mode('menu')
}
function online(code='',checkpoint){
 if(state.net)return
 sound.start()
 const n=state.net=new Online(code,(event,data)=>{
  if(n!==state.net)return
  const g=n.game
  if(event==='connected'&&displayLost&&!document.hidden)n.send('away',{value:true})
  if(event==='error'){
   partWays()
   open('online',data)
   return
  }
  if(event==='save'){
   if(!team.write(data))toast('Spazio esaurito · Checkpoint disponibile finché questa scheda resta aperta.')
   return
  }
  if(event==='offline'){
   ui.stop();look.cancel()
   if(state.panel==='climbing'){climb=0;g.climbItem=null;close()}
   if(state.panel==='puzzle')close()
   if(state.panel==='lobby')open('lobby')
  }
  if(event==='state'){
   if(data.stage){
    state.game=g;gag=null;climb=0;g.climbItem=g.lift=g.ping=null
    if(n.mode==='lobby'){mode('menu');open('lobby')}
    else{
     mode(n.mode)
     state.elapsed=n.elapsed

    }
   }else if(data.changedLevel||data.changedHero){
    look.reset()
    if(data.changedLevel)passage()
    if(data.changedHero)ui.stop()
    // L'offerta appartiene al cliente davanti al personaggio precedente.
    if(state.panel==='buyer'||data.changedHero&&state.panel==='crew')close()
   }
   if(n.mode==='game'){
    if(data.newHold&&state.panel&&g.playing)close()
    if(state.panel==='puzzle'&&(!n.trial||n.trial.seed!==state.detail))close()
    if(!g.playing&&state.panel!==g.s.phase&&!(state.panel==='album'&&g.s.phase==='end')){gag=null;climb=0;film.hidden=true;close();events()}
    if(data.phase&&g.playing&&state.panel&&!['climbing','wc'].includes(state.panel))close()
    if(!n.paused)updatePanel(data)
    if(data.changedHero||data.changedLevel||data.stage)ui.update(g,look.view)
   }
  }else if(event==='room'){
   if(['lobby','crew','caught','lost','end'].includes(state.panel))open(state.panel)
   if(n.paused||$('#hud').inert){ui.stop();look.cancel()}
  }else if(event==='event'){
   const e=data
   if(e.type==='challenge'){
    if(!unavailable()&&!n.offline&&n.trial?.seed===e.seed&&n.trial.id===storyKey(e.id))openActivity(e.id,e.step,e.seed)
   }else if(e.type==='seal'){
    if(!unavailable()&&!n.offline&&n.trial?.seed===e.seed&&n.trial.id===e.id)openSeal(objects[e.id],e.seed)
   }
   else if(e.type==='climb'){if(!unavailable()&&!n.offline)climbing(objects[e.id])}
   else if(e.type==='expired'){close();toast(e.story?'Tempo scaduto · Riprova la tappa':'Tempo scaduto · Riprova il sigillo')}
   else if(e.type==='waited'){
    g.ping=g.lift=null;close();passage();sound.play('phone')
    if(e.kind==='ricarica')toast('Poteri ricaricati · '+clock(g.s.time))
   }
   else if(e.type==='heard'){
    const source=g.s.heroes.find(h=>h.id===e.hero)
    if(source&&source.level===g.player.level&&!state.panel)chatter.queue(e.hero+'-power',{priority:1,delay:.25,life:1.55,cooldown:3,source})
   }
   else if(e.type==='call'){sound.play('call');playLine(e.hero+'-call')}
   else if(e.type==='held'){
    chatter.observe(g,e)
    toast(names[e.hero]+' in fermo · 45 s per il soccorso')
    sound.play('alarm');playLine(e.hero+'-ping')
   }else if(e.type==='rescue'){
    if(g.ping?.hero===e.hero)g.ping=null
    sound.play('safe');playLine(e.hero+'-thanks')
    toast(names[e.by]+' ha liberato '+names[e.hero])
   }else if(e.type==='ack'){
    if(e.hero===g.player.id){
     if(g.ping?.id===e.id)g.ping.replied=true
     toast('Hai risposto a '+names[e.to]+' · Arrivo!')
    }else toast(names[e.hero]+' · Sto arrivando!')
    sound.play('safe')
    chatter.queue(e.hero+'-onmyway',{priority:5,cooldown:6})
   }else if(e.type==='marketAlert'){
    sound.play('radar')
    if(!state.panel)toast(names[e.hero]+' ti segnala '+e.label+' · +'+e.extra+' G')
   }else if(e.type==='ping'){
    if(!e.to||e.to===g.s.active||e.hero===g.s.active){
     const label=e.kind==='danger'?'Pericolo':e.kind==='here'?'Raduno':e.kind==='rescue'?'Soccorso':'Aiuto richiesto'
     if(e.hero!==g.s.active){
      g.ping={...e,label,expires:g.s.time+25}
      playLine(e.hero+(e.kind==='danger'?'-watch':'-ping'))
     }
     sound.play('radar')
     toast(names[e.hero]+' · '+label+' · '+levels[e.level].name+(e.to?' · '+names[e.to]:''))
    }
   }else{
    g.events.push(e)
    events()
   }
  }
  if(event!=='state'||data.stage)teamBanner(n)
 },checkpoint)
 open('lobby')
}
function climbing(item){
 state.panel='climbing';climb=.001;state.game.climbItem=item
 $('#hud').hidden=true;sound.play('ladder')
}
function openSeal(item,seed){
 const g=state.game,n=state.net
 if(cleanPuzzle)close()
 ui.stop();look.cancel();state.panel='puzzle';state.detail=seed
 $('#hud').hidden=snack.hidden=true;$('#puzzle').hidden=false
 sound.play('puzzle')
 cleanPuzzle=puzzle($('#puzzle'),item,(won,proof)=>{
  if(n){
   const sent=n.send(won?'solve':'cancel',{id:item.id,seed,...proof})
   close()
   if(!sent)toast('Collegamento interrotto · Verifica il pezzo al rientro')
   return
  }
  close()
  if(won&&item.need==='scala')climbing(item)
  else if(won)g.interact(item.id)
  events()
 },seed,!!n)
}
function openActivity(id,step,seed=Math.floor(Math.random()*2147483647)){
 const g=state.game,n=state.net
 if(!isStory(id)||!storyAt(g.s,id)||g.s.stories[id].step!==step)return
 close()
 state.panel='puzzle';state.detail=seed
 $('#hud').hidden=snack.hidden=true;$('#puzzle').hidden=false
 sound.play('puzzle')
 cleanPuzzle=activityPanel($('#puzzle'),g,id,seed,moves=>{
  if(n){
   const sent=n.send(moves?'solve':'cancel',{id:storyKey(id),seed,moves})
   close()
   if(!sent)toast('Collegamento interrotto · Verifica la tappa al rientro')
   return
  }
  close()
  if(moves&&!completeStory(g,id,step,seed,moves))toast('Riprova la tappa')
  events()
 },name=>sound.playActivity(name))
}
function storyHand(){
 const g=state.game,n=state.net
 if(!g.storyHint?.ready||g.player.held||g.closestHeld?.()||g.s.hidden)return false
 const id=g.trackedStory,access=storyAccess(g,id),step=g.s.stories[id].step
 const kind=access.kind
 if(['power','light','radar'].includes(kind))sound.play(kind)
 if(n){
  n.send('story',{id,step})
  return true
 }
 if(kind==='play'){
  if(storyAt(g.s,id).kind==='stop')completeStory(g,id,step,0,[])
  else openActivity(id,step)
 }else if(kind==='power')g.power()
 else if(kind==='light')g.toggleLight()
 else if(kind==='radar')g.toggleRadar()
 else if(kind==='call'){g.call(access.hero,id);sound.play('call');playLine(access.hero+'-call')}
 else toast(access.label)
 events()
 return true
}
function networkAction(id,arg){
 const n=state.net,g=n.game
 if(g.player.held&&['light','radar','camera','power','support','swap','call','recall','scout','sail','advance','restPower'].includes(id)){
  if(id==='call'){close();n.send('ping',{kind:'rescue'})}
  else toast('Sei in fermo · Chiedi soccorso')
  return true
 }
 switch(id){
  case 'choose':n.send('choose',{id:arg});break
  case 'departGroup':n.send('start');break
  case 'invite':invite(n,toast);break
  case 'home':partWays();break
  case 'close':if(state.panel==='lobby')partWays();else return false;break
  case 'retry':ui.reset();n.send('retry');break
  case 'resumeGroup':n.send('resume');break
  case 'pauseGroup':close();n.send('propose',{kind:'pausa'});break
  case 'swap':close();n.send('swap',{id:arg});break
  case 'swapYes':case 'swapNo':n.send('swapAnswer',{id:n.swap?.id,yes:id==='swapYes'});break
  case 'voteYes':case 'voteNo':n.send('vote',{id:n.vote?.id,yes:id==='voteYes'});break
  case 'sail':close();n.send('propose',{kind:arg});break
  case 'restPower':{
   const until=Number($('[data-charge]')?.dataset.charge)
   close()
   if(!g.recharge?.ready||Math.abs(until-g.recharge.until)>.12)toast('Sosta non disponibile')
   else n.send('propose',{kind:'ricarica',until})
   break
  }
  case 'advance':{
   const next=g.nextBreak
   close()
   if(!next?.ready||next.until!==Number(arg))toast('Attesa non disponibile')
   else n.send('propose',{kind:next.kind,until:next.until})
   break
  }
  case 'finish':close();n.send('propose',{kind:'fine'});break
  case 'ping':close();n.send('ping',{kind:arg||'here'});break
  case 'trade':{
   const f=$('#price')
   if(f){n.send('trade',{price:Number(f.value),quote:f.dataset.quote});close()}
   break
  }
  case 'interact':{
   if(g.player.held){n.send('ping',{kind:'rescue'});break}
   const rescued=g.closestHeld()
   if(rescued){n.send('rescue',{id:rescued.id});break}
   const i=g.near(),a=g.interaction(i)
   const cue={power:'power',light:'light',hide:'hide',later:'locked',gear:'locked',cooldown:'locked'}[a.kind]
   if(cue)sound.play(cue)
   n.send('use',{id:i?.id})
   break
  }
  case 'call':case 'support':case 'scout':case 'recall':case 'power':case 'light':case 'radar':
   if(state.panel)close()
   n.send(id,{id:arg})
   if(id==='light'||id==='radar'||id==='power'&&!g.player.cd)sound.play(id)
   break
  case 'marketAlert':{
   const [buyer,slot,to]=arg.split('.')
   close()
   n.send(id,{buyer,slot:Number(slot),to})
   break
  }
  default:return false
 }
 return true
}

const promptLabel=$('#prompt')
function orientPrompt(game){
 if(!tappable||promptLabel.hidden)return
 const angle=offscreenHeading(game,look.view,tappable.targets(innerWidth,innerHeight))
 if(angle===null){
  if(promptLabel.hasAttribute('data-way'))promptLabel.removeAttribute('data-way')
  return
 }
 const side=Math.abs(angle)>2.58?'back':angle>0?'right':'left'
 if(promptLabel.dataset.way!==side)promptLabel.dataset.way=side
 promptLabel.style.setProperty('--toward',angle+'rad')
}
function reachItem(x,y){
 if(!tappable||lens.active||state.panel||state.mode!=='game'||!state.game.playing)return false
 const g=state.game
 if(g.s.hidden||g.player.held||g.closestHeld?.())return false
 const id=tappable.at(x,y,innerWidth,innerHeight)
 if(!id)return false
 if(id==='story'){
  if(!g.storyHint?.ready)return false
 }else if(!g.pointAt(id))return false
 action('interact')
 return true
}
function interact(){
 const g=state.game,i=g.near(),act=g.interaction(i)
 if(act.kind==='light'){g.toggleLight();sound.play('light');return}
 if(act.kind==='call'){g.call(act.hero);sound.play('call');playLine(act.hero+'-call');return}
 if(act.kind==='power'){g.power();sound.play('power');return}
 if(act.kind==='seal')openSeal(i)
 else{
  if(['gear','cooldown','later'].includes(act.kind))sound.play('locked')
  if(act.kind==='hide')sound.play('hide')
  g.interact()
 }
}
function startOver(){
 solo.reset()
 state.game=new Game(levels)
 mode('intro')
}
function action(raw){
 if(displayLost)return
 const [id,arg]=raw.split(':'),g=state.game
 if(state.net&&['new','start','startOver','fromLinosa'].includes(id))return
 if(state.net&&(state.net.offline||state.net.paused||['voteYes','voteNo','swapYes','swapNo'].includes(id))){
  if(['home','resumeGroup','voteYes','voteNo','swapYes','swapNo'].includes(id))networkAction(id,arg)
  return
 }
 if(['puzzle','climbing','wc'].includes(state.panel))return
 sound.start()
 if(id==='sound'){
  state.muted=!state.muted;storage.set('mute',state.muted);syncSound()
  if(state.panel)open(state.panel,state.detail)
  return
 }
 if(id==='full'){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>toast('Schermo intero non disponibile'))
  else toast('Usa Aggiungi alla schermata Home per giocare a schermo intero.')
  return
 }
 if(!ready||state.mode==='intro'||film.hidden===false)return
 sound.play(id==='phone'||id==='call'?'phone':'click')
 if(id==='power'&&!g.player.fx&&g.player.cd>0&&g.recharge?.ready){
  open('charge')
  return
 }
 if(id==='interact'&&storyHand())return
 if(state.net&&networkAction(id,arg))return
 switch(id){
  case 'camera':aimCamera();break
  case 'host':online();break
  case 'restore':online('',state.readTeam(Number(arg))?.record);break
  case 'card':open('album',((state.detail||0)+Number(arg)+postcardCount)%postcardCount);break
  case 'fromLinosa':{
   const next=solo.start('linosa')
   if(!next.save){toast('Checkpoint non disponibile');break}
   state.game=next
   mode('game');toast('Ripresa da Linosa')
   break
  }
  case 'start': if(g.save){g.resume();mode('game');toast('Ripresa da '+state.saveName)}else startOver();break
  case 'startOver':startOver();break
  case 'home':state.game=solo.start();mode('menu');break
  case 'close':close();break
  case 'retry':ui.reset();g.lift=g.ping=null;g.resume();mode('game');break
  case 'listen':notesAudio.listen(true);break
  case 'storyGuide':if(isStory(g.trackedStory))open('episode',g.trackedStory);break
  case 'storyHere':close();action('interact');return
  case 'leaveStory':g.trackedStory=null;close();break
  case 'followStory':{
   const i=Number(arg)
   if(!isStory(i)||g.s.phase!=='ship'||!storyAt(g.s,i))return
   g.trackedStory=i;g.trackedTurn=g.focusedItem=null;close()
   break
  }
  case 'track':g.trackedStory=null;g.trackedTurn=g.trackedTurn===g.s.turn?null:g.s.turn;close();break
  case 'quality':{
   state.quality={auto:'quality',quality:'performance',performance:'auto'}[state.quality]||'auto'
   storage.set('quality',state.quality)
   if(budget.setMode(state.quality))fitScreen()
   open(state.panel)
   break
  }
  case 'hints':state.hints=!state.hints;g.hints=state.hints;storage.set('hints',state.hints);open(state.panel);break
  case 'captions':state.captions=!state.captions;storage.set('captions',state.captions);open(state.panel);break
  case 'crt':state.crt=state.crt===1?0:state.crt===0?.76:1;storage.set('crt',state.crt);open(state.panel);break
  case 'level':open('map',+arg);break
  case 'call':close();g.call(arg);sound.play('call');playLine(arg+'-call');break
  case 'scout':close();g.scout(arg);sound.play('team');break
  case 'recall':close();g.recall(arg);break
  case 'light':if(state.panel)close();g.toggleLight();sound.play('light');break
  case 'radar':close();g.toggleRadar();sound.play('radar');break
  case 'sneak':ui.toggle();break
  case 'support':close();if(g.support(arg))sound.play('power');break
  case 'power':if(g.player.cd<=0)sound.play('power');g.power();break
  case 'interact':{
   const level=g.player.level
   interact()
   if(level!==g.player.level){look.reset();passage()}
   break
  }
  case 'restPower':{
   const until=Number($('[data-charge]')?.dataset.charge)
   close()
   if(g.advanceBreak(until,'ricarica')){
    g.lift=null;passage();sound.play('safe');toast('Poteri ricaricati · '+clock(g.s.time))
   }else toast('Sosta non disponibile')
   break
  }
  case 'rest':close();g.rest();break
  case 'advance':
   close()
   if(g.advanceBreak(Number(arg))){g.lift=null;passage();sound.play('phone')}
   else toast('Attesa non disponibile')
   break
  case 'sail':
   close();g.sail(arg==='linosa'?LINOSA:LAMPEDUSA)
   break
  case 'trade':{
   const field=$('#price'),r=g.trade(Number(field.value),field.dataset.quote)
   close()
   if(r?.kind==='counter')open('buyer',r.id)
   break
  }
  case 'finish':close();g.finish();break
  default:open(id,arg)
 }
 events()
 if(state.mode==='game'&&!state.panel)ui.update(g,look.view)
}
// I tocchi secondari non generano click su tutti i browser mobili.
const touches=new Set()
$('#hud').addEventListener('pointerdown',e=>{
 const button=e.target.closest('button[data-do]')
 if(!button||e.pointerType!=='touch'||e.isPrimary)return
 e.preventDefault()
 touches.add(e.pointerId)
 action(button.dataset.do)
})
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{
 if(touches.has(e.pointerId))setTimeout(()=>touches.delete(e.pointerId),500)
})
$('#clue').addEventListener('click',()=>{if($('#clue').classList.contains('pinned'))action('quests')})
document.addEventListener('click',e=>{
 if(touches.has(e.pointerId))return
 const button=e.target.closest('button[data-do]')
 if(button&&!button.disabled)action(button.dataset.do)
})
addEventListener('keydown',e=>{
 if(e.repeat||!ready||!film.hidden||displayLost||lens.active)return
 if(state.panel==='album'){
  if(e.code==='Escape')action('end')
  if(e.code==='ArrowRight')action('card:1')
  if(e.code==='ArrowLeft')action('card:-1')
  return
 }
 if(e.code==='Space'&&e.target?.closest?.('button:focus-visible,input,summary'))return
 if(e.code==='Escape'){
  if(farewell!==null)return dismissSale()
  if(state.panel&&(state.mode==='menu'||state.game.playing))action('close')
  else if(state.mode==='game'&&state.game.playing)action('pause')
  return
 }
 if(state.mode!=='game'||!state.game.playing||state.panel)return
 const act={Space:'power',KeyE:'interact',KeyF:'phone',KeyM:'map',KeyQ:'light',KeyR:'radar',Digit1:'call:giuseppe',Digit2:'call:barbara',Digit3:'call:miky',Digit4:'call:kate'}[e.code]
 if(act){e.preventDefault();action(act)}
})
function availability(){
 const absent=unavailable()
 previous=0
 if(absent){filmInterrupted=true;notesAudio.stop();clearLine();ui.stop();look.cancel()}
 cleanPuzzle?.suspend?.(absent||waitingForTeam())
 state.net?.send('away',{value:absent})
 if(absent&&state.net){
  state.net.trial=null
  if(state.panel==='climbing'){climb=0;state.game.climbItem=null;close()}
  else if(state.panel==='puzzle')close()
 }
 if(absent&&!state.net&&state.mode==='game'&&!state.panel&&state.game.playing)open('pause')
 sound.mute(state.muted||absent)
}
document.addEventListener('visibilitychange',availability)

// Su un telefono il browser può recuperare la memoria di WebGL mentre la
// scheda è ancora in primo piano. Il posto online segue ENTRAMBI i segnali.
function monitorDisplay(canvas){
 const message=$('#displayLost'),explain=$('#displayLost p'),reload=$('#reloadGame')
 let timer
 canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  if(displayLost)return
  displayLost=true
  availability()
  message.hidden=false
  explain.textContent=state.net?'Il posto resta riservato per 90 secondi.':state.mode==='menu'?'Attendi qualche secondo.':'Partita sospesa. I progressi sono ancora qui.'
  timer=setTimeout(()=>{
   reload.hidden=false
   explain.textContent=state.net?'Se la stanza è ancora aperta, ricarica per rientrare.':state.saveName?'Ricaricando ripartirai dal salvataggio di '+state.saveName+'.':'Ricaricando tornerai al titolo e perderai i progressi non salvati.'
  },10000)
 })
 reload.onclick=()=>location.reload()
 canvas.addEventListener('webglcontextrestored',()=>{
  if(!displayLost)return
  clearTimeout(timer)
  message.hidden=reload.hidden=true
  displayLost=false
  budget.sample(0,false)
  fitScreen()
  availability()
 })
}
function filmFrame(){
 const s=state.elapsed
 if(state.mode!=='intro'){
  if(s>=6&&!state.net){mode('game');toast(state.game.s.phase==='market'?'Apri fum.io dal telefono':'Turno diurno · nuovi pezzi a bordo')}
  return
 }
 if(s>=60){
  if(state.net)return
  mode('game')

  return
 }
 const i=lines.findLastIndex(([t])=>t<=s)
 if(i===lastLine)return
 lastLine=i;filmInterrupted=false
 const [,speaker,txt]=lines[i]
 where.innerHTML=i===0?'Porto Empedocle<small>22:58 · Molo di imbarco</small>':i===11?'Costanza I di Sicilia<small>23:00 · In navigazione</small>':''
 sub.innerHTML='<b>'+speakers[speaker]+'</b>'+txt
 const late=s-lines[i][0]
 if((i===5||i===6)&&late<.25)sound.play('dog')
 if(i===11&&late<.25)sound.play('horn')
 playLine(opening[i],late>.25?late:0)
 readyLine(opening[i+1])
}
async function boot(){
 let cover=$('#boarding')
 const renderer=new T.WebGLRenderer({canvas:$('#screen'),antialias:false,powerPreference:'high-performance'})
 let resized=false
 function resize(){
  resized=true
  renderer.setPixelRatio(budget.ratio(window.devicePixelRatio,innerWidth,innerHeight))
  renderer.setSize(innerWidth,innerHeight,false)
 }
 fitScreen=resize
 monitorDisplay(renderer.domElement)
 resize();addEventListener('resize',()=>{budget.sample(0,false);resize()})
 await Promise.all([document.fonts.ready,...faces.map(face=>face.decode().catch(()=>{})),loadModels((n,total)=>{
  if(!$('#start').disabled)return
  $('#startLabel').textContent='Imbarco '+n+'/'+total
  $('#start').style.setProperty('--done',n/total*100+'%')
 })])
 const view=cinema(),draw=video(renderer),field=playfield(),cell=jail()
 tappable=field.tappable
 cards=postcardPrinter(renderer,draw,field.square)
 mode('menu')
 ready=true;$('#start').disabled=$('#guide').disabled=false
 document.documentElement.classList.remove('loading')
 const linkState=()=>{
  $('#multi').disabled=!navigator.onLine
  $('#multi b').textContent=navigator.onLine?'2–4':'Offline'
  document.body.classList.toggle('noNet',!navigator.onLine)
 }
 linkState();addEventListener('online',linkState);addEventListener('offline',linkState)
 if(inviteCode()&&navigator.onLine){
  if(returning())online(inviteCode())
  else open('online')
 }
 // Solo una traversata che raggiunge davvero Lampedusa alloca la piazza.
 // La ripresa diretta di un salvataggio resta sempre possibile a metà lavoro.
 function* landing(game){
  while(!field.prepareSquare())yield
  yield
  const shot=field(innerWidth/innerHeight,game.s.time,game,false,0,undefined,budget.lightweight)
  yield
  let compiled=false
  const done=()=>{compiled=true}
  // Limita il lavoro alla piazza. Three compila anche i ponti già
  // visitati ma fuori campo quando riceve l'intera scena.
  draw.compile(shot,field.square().parent).then(done,done)
  yield
  // Spedisci le texture alla GPU un poco alla volta. I materiali condivisi
  // fra gli arredi, fra i personaggi e con gli altri ponti si caricano una volta.
  const maps=new Set()
  shot.scene.traverseVisible(o=>{if(o.material?.map?.image)maps.add(o.material.map)})
  let n=0
  for(const map of maps){
   renderer.initTexture(map)
   if(++n%3===0)yield
  }
  while(!compiled)yield
  yield
  // Renderizza solo il mondo nel buffer usato dal gioco. La scena dello scalo
  // rimane l'unica immagine presentata sul telefono.
  draw(shot,time,state.crt,true)
 }
 let still=false,arrival=null,prepared=false
 const update=ms=>{
  if(unavailable())return
  const dt=previous?Math.min(.25,(ms-previous)/1000):0
  previous=ms;time+=dt
  const game=state.game,aspect=innerWidth/innerHeight
  const wasStill=still,n=state.net
  let refreshed=false
  cameraInput()
  const playing=state.mode==='game'&&game.playing&&!state.panel&&!n?.paused&&!n?.offline&&!document.hidden
  if(budget.sample(dt,playing))resize()
  if(n){
   // I pannelli online bloccano lo stick, non la postura. Altrimenti una
   // guardia vedrebbe più lontano proprio mentre si consulta la mappa.
   const stance=ui.input()
   const active=!state.panel&&state.mode==='game'&&!n.paused&&!lens.browsing
   n.tick(dt,active?moveWithView(stance,look.view.yaw):{x:0,z:0,sneak:stance.sneak},look.view)
   if(n.vote||n.swap){
    const t=$('#teamVote time')
    if(t)t.textContent=Math.max(0,Math.ceil(((n.vote||n.swap).deadline-performance.now())/1000))
   }
  }
  if(!waitingForTeam()&&climb&&(climb+=dt)>2.7){
   climb=0;close()
   if(!n)game.interact(game.climbItem.id)
   game.climbItem=null;events()
  }
  if(state.panel==='wc'&&!waitingForTeam()){
   if(!state.net)game.tick(dt)
   bathroomFrame()
  }
  if(farewell!==null&&(farewell+=dt)>=3.90)dismissSale()
  still=waitingForTeam()||farewell===null&&!!state.panel&&state.panel!=='caught'&&state.panel!=='wc'&&!climb
  if(!state.panel&&!waitingForTeam()){
   state.elapsed=n?n.elapsed:state.elapsed+dt
   if(state.mode==='game'){
    look.update(dt)
    if(!n)game.tick(dt,moveWithView(ui.input(),look.view.yaw))
    events()
    if(time>=nextHud){ui.update(game,look.view);nextHud=time+.066;refreshed=true}
   }else if(state.mode!=='menu')filmFrame()
  }
  audio()
  if(state.mode==='game')chatter.update(game,time,look.view,!waitingForTeam()&&(!state.panel||!game.playing))
  if(still&&wasStill&&!resized&&Math.floor(time*6)===Math.floor((time-dt)*6))return
  resized=false
  const shot=state.mode!=='game'?view(aspect,time,state.mode,state.elapsed):
    game.s.phase==='lost'?view(aspect,time,'Lampedusa',4.72+.35*Math.sin(time*.49)):
    game.s.phase==='caught'?cell(aspect,Math.max(0,time-jailStart),game.s.active):field(aspect,game.s.time+(farewell??0),game,ui.input().sneak,climb,look.view,budget.lightweight,lens.active?lens.zoom:0)
  if(playing&&!lens.active&&refreshed)orientPrompt(game)
  if(lens.active)lens.frame(shot)
  draw(shot,time,state.crt)
  if(cover){
   // La prima immagine è tratta dalla stessa camera. Rimane al suo posto
   // durante la compilazione degli shader sul primo fotogramma.
   const layer=cover
   cover=null
   if(state.mode==='menu'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    layer.animate([{opacity:1},{opacity:0}],{duration:380,easing:'ease-out'}).finished.then(()=>layer.remove(),()=>layer.remove())
   else layer.remove()
  }
  if(lens.active)lens.capture(renderer.domElement)
  if(!prepared&&state.mode==='Lampedusa'&&game.s.phase==='market'&&game.player.level===3){
   if(state.elapsed>.55&&state.elapsed<5.55){
    arrival??=landing(game)
    prepared=arrival.next().done
    if(prepared)arrival=null
   }
  }else if(arrival)arrival=null
 }
 renderer.setAnimationLoop(update)
}
boot().catch(err=>{
 console.error(err);$('#startLabel').textContent='Ricarica'
 document.documentElement.classList.remove('loading')
 $('#start').style.removeProperty('--done')
 $('#start').disabled=false;$('#start').onclick=()=>location.reload()
 $('#snack').hidden=false;$('#snack').textContent='Avvio non riuscito. Controlla la rete e il supporto WebGL 2.'
})
