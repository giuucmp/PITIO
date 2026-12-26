import {icon} from './icons.js'
const instruments=['Basso','Mandola','Ottoni']
const buttonKeys=['A','S','D']
const colors=['#73e9cd','#ffb96a','#d2afff']
const label=i=>'<span>'+buttonKeys[i]+'</span><b>'+instruments[i]+'</b>'

// La posizione delle note e il tempo assegnato al tocco dipendono dallo
// stesso orologio. I cambi di frequenza del display non consumano tentativi.
export function bandGame({a,tray,report,win,play,button,controlsRow,find,channel,paused}){
 const {notes,beat,window:tolerance}=a
 const strips=colors.map((c,i)=>'<div class="acTrack" style="--pad:'+c+'"><i></i>'+
  '<button data-act="lane'+i+'" data-key="'+buttonKeys[i]+'" aria-label="'+instruments[i]+'">'+label(i)+'</button></div>')
 tray.innerHTML='<div class="acBand"><div class="acTracks">'+strips.join('')+
  '<p class="acCount"></p></div><div class="acRiff">'+notes.map(({lane})=>'<i style="--pad:'+colors[lane]+'"></i>').join('')+'</div></div>'
 const band=find('.acBand'),counter=find('.acCount')
 const lanes=[...band.querySelectorAll('.acTrack')],bar=[...band.querySelectorAll('.acRiff i')]
 const pads=lanes.map(l=>l.querySelector('button'))
 const gems=notes.map(({lane})=>{
  const note=document.createElement('span')
  note.className='acGem';note.textContent=buttonKeys[lane]
  lanes[lane].querySelector('i').append(note)
  return note
 })
 controlsRow(button('guide','Guida'),button('start',icon('play',15)+' Inizia','primary'))
 const guide=find('[data-act=guide]'),start=find('[data-act=start]')
 let n=0,running=false,assisted=false,last=0,frameId,elapsed=0,metronome=-1,misses=0
 const hits=[]
 function message(line,mood=''){
  report(line+' · '+n+'/'+notes.length,n,notes.length,mood)
 }
 function showGuide(value){
  assisted=value
  band.classList.toggle('guided',value)
  guide.setAttribute('aria-pressed',String(value))
  guide.textContent=value?'Guida attiva':'Guida'
 }
 function intro(){
  counter.textContent=running?'':'Prova i tre suoni'
  counter.hidden=false
  message('Tre colpi, poi tocca a te')
  showGuide(matchMedia('(prefers-reduced-motion: reduce)').matches)
  for(const gem of gems)gem.hidden=true
 }
 function paint(){
  const target=notes[n]
  const valid=Math.abs(target.at-elapsed)<=tolerance
  for(let i=0;i<notes.length;i++){
   const where=(elapsed-notes[i].at)/beat
   const hidden=i<n||where>1||where< -3
   gems[i].hidden=hidden
   if(!hidden){
    gems[i].style.top=(80+where*28)+'%'
    gems[i].classList.toggle('ready',valid&&i===n)
   }
  }
  pads.forEach((pad,i)=>{
   const hot=valid&&target.lane===i
   if(pad.classList.contains('ready')!==hot)pad.classList.toggle('ready',hot)
  })
 }
 function miss(){
  misses++
  if(misses>=2)showGuide(true)
  elapsed=notes[n].at-2*beat
  metronome=Math.floor(elapsed/beat)-1
  message(assisted?'Ti aspetto sulla nota':'Riparti da qui',assisted?'good':'bad')
  play('locked')
 }
 function tick(now){
  const step=Math.min(80,Math.max(0,now-last))
  last=now
  if(!running)return
  if(!paused()){
   elapsed+=step
   if(assisted)elapsed=Math.min(notes[n].at,elapsed)
   const hit=Math.floor(elapsed/beat)
   if(hit>metronome){
    metronome=hit
    if(elapsed+20<notes[n].at)play('metro')
    if(!n&&hit<3){
     counter.hidden=false;counter.textContent=3-hit
    }else counter.hidden=true
   }
   if(elapsed-notes[n].at>tolerance)miss()
   paint()
  }
  frameId=requestAnimationFrame(tick)
 }
 function toggle(){
  running=!running
  if(running){
   last=performance.now()
   counter.hidden=true
   start.innerHTML=icon('pause',15)+' Pausa'
   message('Suona nel riquadro')
   tick(last)
  }else{
   cancelAnimationFrame(frameId)
   counter.textContent='Pausa';counter.hidden=false
   start.innerHTML=icon('play',15)+' Riprendi'
  }
 }
 function hit(i){
  if(paused()||n>=notes.length)return
  play('band'+i)
  const pad=pads[i]
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   pad.getAnimations().forEach(x=>x.cancel())
   pad.animate([{boxShadow:'inset 0 0 0 5px #fff3cc'},{boxShadow:'inset 0 0 0 0 #fff3cc00'}],{duration:155})
  }
  if(!running)return
  const {at,lane}=notes[n],delta=elapsed-at
  if(Math.abs(delta)>tolerance){message('Aspetta la nota', 'bad');return}
  if(lane!==i){message('Tocca '+instruments[lane],'bad');return}
  bar[n].classList.add('played')
  hits.push(Math.max(0,Math.round(elapsed))*4+i)
  gems[n++].hidden=true
  pad.classList.remove('ready')
  if(n===notes.length){
   running=false;cancelAnimationFrame(frameId)
   start.disabled=guide.disabled=true
   win(hits)
   return
  }
  message(assisted?'Giusto':Math.abs(delta)<80?'Perfetto!':'A tempo','good')
 }
 // Trigger sul contatto. Il click di sintesi del browser non deve raddoppiare
 // il colpo. Tastiera e ausili che generano solo click rimangono utilizzabili.
 pads.forEach((pad,i)=>pad.addEventListener('pointerdown',ev=>{
  if(ev.button!==0)return
  ev.preventDefault();hit(i)
 },{signal:channel}))
 intro()
 return {
  close(){running=false;cancelAnimationFrame(frameId)},
  press(raw,ev){
   if(raw==='guide')showGuide(!assisted)
   if(raw==='start')toggle()
   if(raw.startsWith('lane')&&ev.detail===0)hit(Number(raw.slice(4)))
  },
  key(ev){
   const lane=buttonKeys.indexOf(ev.key?.toUpperCase())
   if(lane<0)return
   ev.preventDefault();ev.stopImmediatePropagation();hit(lane)
  }
 }
}
