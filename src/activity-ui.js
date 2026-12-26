import {icon} from './icons.js'
import {names} from './world.js'
import {storyAt,episodes} from './stories.js'
import {createAct,toggleLights,isTuned} from './activities.js'
import {bandGame} from './band-game.js'
import {kitchen} from './kitchen.js'
import './activities.css'

const pad=i=>String(i).padStart(2,'0')
const tileNames=['Stella','Cuore','Traghetto','Sole','Ancora','Fotocamera']
const tileIcons=['star','heart','ship','light','anchor','camera']
const shades=['#ffd35b','#ffa088','#8de5fa','#afa9ff','#71e1c2','#f8c1df']
const copy={
 choice:['Scegli una rotta','La scelta vale per la squadra. Puoi proseguire le altre storie come vuoi.'],
 pairs:['Segni particolari','Cerca due simboli uguali alla volta. Un errore lascia al loro posto le coppie già fatte.'],
 grid:['Fai luce','Accendi tutte le spie. Un interruttore cambia anche le lampadine adiacenti, in croce.'],
 wave:['Tieni la frequenza','Sovrapponi l’onda chiara al segnale tratteggiato. Regola frequenza e ampiezza.'],
 menu:['Pronti al banco','Tocca le arancine nell’ordine dello scontrino e servi. Se hai un dubbio, rileggi la comanda.'],
 beat:['Segui il tempo','Tocca lo strumento quando la nota entra nella fascia. Con la guida la musica aspetta il tuo tocco.']
}
const creators={choice:fork,pairs:memory,grid:breaker,wave:oscillator,beat:bandGame,menu:kitchen}
export function activityPanel(host,g,id,seed,done,play){
 const stage=storyAt(g.s,id),a=createAct(stage,seed),e=episodes[id]
 const root=document.createElement('section')
 root.className='acShell'
 root.dataset.play=a.kind
 root.style.setProperty('--ink',e.color)
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true')
 root.setAttribute('aria-label',stage.title)
 const [title,tip]=copy[a.kind]
 root.innerHTML=`
 <div class="acFrame">
  <header class="acTop">
   <div class="acId"><img src="/portraits/${e.hero}.webp" alt=""></div>
   <div><small>${names[e.hero]} · ${e.title}</small><b>${stage.title}</b></div>
   <button class="acQuit" aria-label="Esci dalla prova" data-act="quit">${icon('close',22)}</button>
  </header>
  <div class="acLead">
   <p>${stage.line}</p>
   <h2>${title}</h2><span>${tip}</span>
  </div>
  <div class="acTray"></div>
  <div class="acFooter">
   <div class="acMeter" role="progressbar" aria-label="Avanzamento" aria-valuenow="0" aria-valuemax="100"><span></span></div>
   <div class="acText" role="status"></div>
   <div class="acControls"></div>
  </div>
 </div>`
 host.replaceChildren(root)
 const find=q=>root.querySelector(q),tray=find('.acTray'),controls=find('.acControls'),text=find('.acText')
 const meter=find('.acMeter')
 const listeners=new AbortController(),channel=listeners.signal
 let frozen=false,closed=false,timer,tools
 function report(message,count,total,mode=''){
  text.textContent=message
  text.dataset.state=mode
  const p=Math.round(100*count/total)
  meter.firstElementChild.style.width=p+'%'
  meter.setAttribute('aria-valuenow',p)
 }
 function cleanup(){
  if(closed)return
  closed=true
  clearTimeout(timer)
  listeners.abort();tools?.close?.()
  root.remove()
 }
 const finish=moves=>{
  if(closed)return
  cleanup();done(moves)
 }
 const schedule=(fn,delay)=>{
  clearTimeout(timer)
  timer=setTimeout(()=>{if(!closed)fn()},delay)
 }
 function win(moves){
  if(closed||frozen)return
  frozen=true
  if(g.net)return finish(moves)
  root.classList.add('success')
  report(a.kind==='choice'?'Rotta scelta':'Tappa completata',1,1,'good')
  schedule(()=>finish(moves),a.kind==='choice'?250:460)
 }
 const controlsRow=(...buttons)=>{controls.innerHTML=buttons.join('')}
 const btn=(act,txt,style='')=>'<button type="button" class="'+style+'" data-act="'+act+'">'+txt+'</button>'
 tools=creators[a.kind]({stage,a,e,root,tray,controls,find,report,win,schedule,play,button:btn,controlsRow,channel,
  paused:()=>document.hidden||host.inert||!!(g.net?.paused||g.net?.offline)})
 const act=(raw,ev)=>{
  if(closed||frozen||host.inert)return
  if(raw==='quit'){finish(null);return}
  tools.press(raw,ev)
 }
 root.addEventListener('click',ev=>{
  const button=ev.target.closest('button[data-act]')
  if(button&&!button.disabled)act(button.dataset.act,ev)
 },{signal:channel})
 window.addEventListener('keydown',ev=>{
  if(ev.ctrlKey||ev.altKey||ev.metaKey||ev.repeat||closed||host.inert)return
  if(ev.code==='Escape'){
   ev.stopImmediatePropagation();ev.preventDefault()
   act('quit',ev)
  }else if(!frozen)tools.key?.(ev)
 },{capture:true,signal:channel})
 return cleanup
}

function fork({stage,tray,report,win}){
 tray.innerHTML='<div class="acChoices">'+stage.choices.map(([name,description],i)=>
  '<button data-act="route'+i+'"><span>'+icon(i?'star':'ship',17)+(i?'8 tappe · 110 pt':'6 tappe · 70 pt')+'</span>'+
  '<b>'+name+'</b><small>'+description+'</small><i>'+icon('arrow',21)+'</i></button>').join('')+'</div>'
 report('Stesso potenziamento finale',1,2)
 return {press(raw){if(raw==='route0'||raw==='route1')win([Number(raw.at(-1))])}}
}
function memory({a,e,tray,report,win,schedule,play,controlsRow,button,find}){
 const count=a.cards.length
 const fields=a.cards.map((value,i)=>'<button data-act="tag'+i+'" class="acTag" style="--symbol:'+shades[value]+'" aria-label="Cartellino '+(i+1)+'">'+
  '<span class="acBack">'+icon(e.icon,29)+'<b>'+pad(i+1)+'</b></span>'+
  '<span class="acFront">'+icon(tileIcons[value],32)+'<b>'+tileNames[value]+'</b></span></button>')
 tray.innerHTML='<div class="acTags tags'+count+'">'+fields.join('')+'</div>'
 const tags=Array.from(tray.querySelectorAll('.acTag'))
 const moves=[]
 let first=-1,delay=false,peeks=2
 const update=text=>report(text+' · '+moves.length/2+' / '+count/2,moves.length,count)
 const flip=(i,state)=>{
  tags[i].classList.toggle('face',state)
  tags[i].setAttribute('aria-label',state?tileNames[a.cards[i]]:'Cartellino '+(i+1))
 }
 const refresh=()=>{
  controlsRow(peeks?button('peek',icon('eye',17)+' Sbircia ×'+peeks):'')
 }
 refresh()
 update('Trova le coppie')
 return {press(raw){
  if(delay)return
  if(raw==='peek'&&peeks){
   play('radar');peeks--
   for(const [i,t] of tags.entries())if(!t.disabled)flip(i,true)
   delay=true
   find('[data-act=peek]').disabled=true
   update('Memorizza')
   schedule(()=>{
    for(const [i,t] of tags.entries())if(!t.disabled&&i!==first)flip(i,false)
    refresh();delay=false;update('Trova le coppie')
   },1650)
   return
  }
  if(!raw.startsWith('tag'))return
  const i=Number(raw.slice(3)),el=tags[i]
  if(el.disabled||i===first)return
  flip(i,true)
  if(first===-1){first=i;play('click');update('E l’altro?');return}
  if(a.cards[i]===a.cards[first]){
   moves.push(first,i)
   el.disabled=tags[first].disabled=true
   first=-1;play('safe')
   if(moves.length===count)return win(moves)
   update('Trovata')
  }else{
   update('Sono diversi');delay=true
   play('locked')
   schedule(()=>{flip(first,false);flip(i,false);first=-1;delay=false;update('Riprova')},720)
  }
 }}
}
function breaker({a,tray,report,win,play,controlsRow,button}){
 tray.innerHTML='<div class="acGrid grid'+a.count+'">'+Array.from({length:a.count},(_,i)=>
  '<button data-act="switch'+i+'" aria-label="Interruttore '+(i+1)+'"><b>'+pad(i+1)+'</b><i></i><span></span></button>').join('')+'</div>'
 const keys=[...tray.querySelectorAll('button')]
 let on=a.on,moves=[]
 controlsRow(button('restart','Ricomincia'),button('hint',icon('light',18)+' Aiuto'))
 function show(hint=-1){
  let lit=0
  keys.forEach((key,i)=>{
   const up=!!(on&(1<<i))
   if(up)lit++
   key.setAttribute('aria-pressed',String(up))
   key.classList.toggle('next',i===hint)
  })
  report(hint>=0?'Prova il n. '+pad(hint+1):lit+' / '+a.count+' spie accese',lit,a.count)
 }
 function help(){
  // Al massimo nove leve: fra le combinazioni rimanenti suggerisce
  // solo il primo interruttore della sequenza più breve.
  let best=a.count+1,guide=-1
  for(let subset=1;subset<=a.goal;subset++){
   let p=on,c=0,j
   for(let i=0;i<a.count;i++)if(subset&(1<<i)){
    p=toggleLights(p,i,a.count)
    if(!c)j=i
    c++
   }
   if(c<best&&p===a.goal){best=c;guide=j}
  }
  show(guide)
 }
 show()
 return {press(raw){
  if(raw==='restart'){moves=[];on=a.on;play('click');show();return}
  if(raw==='hint'){play('light');help();return}
  if(!raw.startsWith('switch'))return
  const i=Number(raw.slice(6))
  on=toggleLights(on,i,a.count)
  const previous=moves.indexOf(i)
  if(previous<0)moves.push(i);else moves.splice(previous,1)
  show();play('light')
  if(on===a.goal)win(moves)
 }}
}

function oscillator({a,tray,report,win,play,button,controlsRow,find,channel}){
 const row=(field,label,value)=>'<label class="acDial"><span>'+label+' <b></b></span><i><u></u>'+
  '<input type="range" min="0" max="100" step="1" data-dial="'+field+'" value="'+value+'" aria-label="'+label+'"></i></label>'
 tray.innerHTML='<div class="acRadio"><div class="acScope">'+
  '<svg viewBox="0 0 360 112" preserveAspectRatio="none" aria-hidden="true"><path class="acZero" d="M0 56H360M180 0V112"/><path class="acTuned"/><path class="acNow"/></svg>'+
  '<small></small><i></i></div>'+row('freq','Frequenza',79)+row('gain','Ampiezza',36)+'</div>'
 const f=find('[data-dial=freq]'),g=find('[data-dial=gain]'),scope=find('.acRadio')
 const dial=(node,target)=>{
  const right=Math.abs(Number(node.value)-target)<=a.tolerance
  const label=node.closest('label')
  label.classList.toggle('locked',right)
  label.querySelector('b').textContent=right?'OK':node.value
  label.querySelector('u').style.left=target+'%'
 }
 function path(freq,gain){
  let d=''
  for(let i=0;i<=180;i++){
   const height=55.5-(9+gain*.402)*Math.sin(i*(.054+.00285*freq))
   d+=(i?'L':'M')+i*2+' '+height.toFixed(2)
  }
  return d
 }
 let k=0,locked=false
 const proof=[]
 controlsRow(button('tune',icon('radar',18)+' Aggancia','primary'))
 function update(){
  const target=a.channels[k],n=Number(f.value),h=Number(g.value)
  dial(f,target.freq);dial(g,target.gain)
  find('.acNow').setAttribute('d',path(n,h))
  const ready=isTuned(a,k,n,h)
  if(ready&&!locked)play('focus')
  locked=ready
  scope.classList.toggle('signal',locked)
  find('[data-act=tune]').disabled=!ready
  const fraction=Math.min(.91,Math.max(0,1-Math.hypot(n-target.freq,h-target.gain)/105))
  report(locked?'Segnale stabile':Math.abs(n-target.freq)>a.tolerance?
   (n<target.freq?'Frequenza più alta':'Frequenza più bassa'):(h<target.gain?'Alza l’ampiezza':'Riduci l’ampiezza'),k+(locked?1:fraction),a.channels.length,locked?'good':'')
 }
 function prepare(){
  const t=a.channels[k]
  find('.acTuned').setAttribute('d',path(t.freq,t.gain))
  find('.acScope small').textContent='CH '+pad(k+1)+' / '+pad(a.channels.length)
  update()
 }
 f.addEventListener('input',update,{signal:channel})
 g.addEventListener('input',update,{signal:channel})
 prepare()
 return {press(raw){
  if(raw!=='tune'||!locked)return
  proof.push(Number(f.value),Number(g.value))
  k++;play('wave')
  if(k===a.channels.length)return win(proof)
  locked=false
  prepare()
 }}
}
