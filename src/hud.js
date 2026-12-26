import './instruments.css'
import {wayfinder,threatDirection,storyHint} from './wayfinder.js'
import {icon} from './icons.js'
import {cast,names,levels,clock,darkRoomAt,darkRooms} from './world.js'
import {LINOSA,LAMPEDUSA,END,detectionRange} from './game.js'

export const $=q=>document.querySelector(q)
export const button=(act,content,cl='',attrs='')=>'<button data-do="'+act+'" class="'+cl+'" '+attrs+'>'+content+'</button>'
export const dur=seconds=>[Math.floor(Math.ceil(seconds)/60),Math.ceil(seconds)%60].map(n=>String(n).padStart(2,'0')).join(':')
const round=(act,i,title)=>button(act,icon(i),'round','title="'+title+'" aria-label="'+title+'"')
export const dest=s=>s.time<LINOSA?'Linosa':s.time<LAMPEDUSA?'Lampedusa':'Fine mercato'
export const left=s=>dur((s.time<LINOSA?LINOSA:s.time<LAMPEDUSA?LAMPEDUSA:END)-s.time)
export const markerColor={wc:'#99d9ff',hub:'#31ffd2',gear:'#ffbf52',art:'#f597ea',hide:'#a6c4ff',note:'#ffe7a3',portal:'#74deff',piece:'#ff7d43',buyer:'#69f48a',story:'#88fff0'}
export const chartScale=(width,height,level)=>Math.min((width-24)/level.w,(height-24)/level.d)
function storyMarker(ctx,x,y,mini){
 const {width:w,height:h}=ctx.canvas,r=mini?13:17
 // Nel radar, proietta una meta lontana sul bordo lungo la sua direzione.
 // Il centro è trasparente per lasciare visibili giocatore e oggetti vicini.
 if(mini){
  const dx=x-w/2,dy=y-h/2
  const k=Math.min(1,(w/2-r-4)/Math.abs(dx),(h/2-r-4)/Math.abs(dy))
  x=w/2+dx*k;y=h/2+dy*k
 }
 ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath()
 ctx.lineWidth=mini?6:7;ctx.strokeStyle='#032336';ctx.stroke()
 ctx.lineWidth=mini?3:4;ctx.strokeStyle=markerColor.story;ctx.stroke()
}
export function radar(canvas,g,mini=true,index=g.player.level,sneak=false,view=null,story=storyHint(g)){
 const {s,player:p}=g,l=levels[index],ctx=canvas.getContext('2d')
 const W=canvas.width,H=canvas.height,k=mini?W/31:chartScale(W,H,l)
 const X=x=>W/2+(x-(mini?p.x:0))*k,Z=z=>H/2+(z-(mini?p.z:0))*k
 ctx.clearRect(0,0,W,H)
 ctx.fillStyle='#061728cc';ctx.fillRect(0,0,W,H)
 ctx.fillStyle='#214450';ctx.fillRect(X(-l.w/2),Z(-l.d/2),l.w*k,l.d*k)
 ctx.lineWidth=1;ctx.strokeStyle='#6ad8c750'
 for(let i=0;i<20;i++){ctx.beginPath();ctx.moveTo(i*W/20,0);ctx.lineTo(i*W/20,H);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i*W/20);ctx.lineTo(W,i*W/20);ctx.stroke()}
 for(const r of darkRooms)if(index===r.level){
  ctx.fillStyle='#060c20';ctx.fillRect(X(r.minX),Z(r.minZ),(r.maxX-r.minX)*k,(r.maxZ-r.minZ)*k)
  for(const d of r.doors){
   ctx.fillStyle='#ff9f61';ctx.fillRect(X(d.x)-3,Z(d.z)-3,6,6)
  }
 }
 ctx.fillStyle='#5e8791'
 for(const b of l.walls)ctx.fillRect(X(b.x-b.w*.5),Z(b.z-b.d*.5),Math.max(2,b.w*k),Math.max(2,b.d*k))
 const dot=(e,r,c)=>{ctx.beginPath();ctx.arc(X(e.x),Z(e.z),r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='#06212c';ctx.lineWidth=1;ctx.stroke()}
 const thermal=p.id==='giuseppe'&&p.fx>0
 const antenna=s.radar&&index===p.level&&(g.antenna||g.sharedRadar)
 for(const it of l.items){
  if((it.type==='wc'&&s.wc)||s.gear.includes(it.id)||s.pieces.includes(it.id)||(it.after&&s.time<LINOSA))continue
  if(it.type==='piece'&&!thermal&&(!antenna||Math.hypot(it.x-p.x,it.z-p.z)>10))continue
  const known=s.arts.includes(it.id)||s.notes.includes(it.id)||(it.type==='buyer'&&g.offer(it.id).wait)
  const r=mini?5:10
  dot(it,r,known?'#6288a4':markerColor[it.type])
  if(!mini){
   ctx.font='bold 16px Barlow';ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.fillStyle='#09162b'
   ctx.fillText(({wc:'?',gear:'+',note:'!',hide:'H',art:'Q',hub:'★',portal:it.to===1?'G':it.to===2?'S':'C',piece:'?',buyer:'$'})[it.type],X(it.x),Z(it.z))
   if(it.type==='buyer'){ctx.fillStyle='#fff';ctx.fillText(it.label,X(it.x),Z(it.z)-18)}
  }
 }
 const job=g.job
 if(job&&!job.done&&job.target.level===index&&(!mini||!story&&g.trackedTurn===s.turn)){
  const t=job.target
  ctx.beginPath();ctx.arc(X(t.x),Z(t.z),mini?10:17,0,Math.PI*2);ctx.lineWidth=mini?2:4;ctx.strokeStyle='#ffda47';ctx.stroke()
 }
 if(s.radar||thermal)for(const e of s.enemies){
  if(e.level!==index||e.kind==='civile'||!e.range)continue
  ctx.beginPath();ctx.moveTo(X(e.x),Z(e.z))
  ctx.arc(X(e.x),Z(e.z),detectionRange(e,sneak,s.light,p)*k,Math.PI/2-e.yaw-e.fov/2,Math.PI/2-e.yaw+e.fov/2)
  ctx.closePath();ctx.fillStyle='#ff594352';ctx.fill();dot(e,mini?5:8,e.kind==='cane'?'#ff8b37':'#ff4141')
 }
 for(const h of s.heroes)if(h!==p&&h.level===index){
  const human=g.occupied?.(h.id),marked=human||h.mission
  dot(h,marked?(mini?7:11):mini?4:7,h.held?'#ff8b67':human?'#70fadb':'#89ccff')
  if(marked||!mini){
   ctx.font='bold '+(mini?11:15)+'px Barlow';ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.fillStyle='#061423';ctx.fillText(h.held?'!':names[h.id][0],X(h.x),Z(h.z))
  }
 }
 if(g.ping?.level===index&&g.ping?.expires>s.time){
  const ping=g.ping
  const x=Math.max(9,Math.min(W-9,X(ping.x))),y=Math.max(9,Math.min(H-9,Z(ping.z)))
  ctx.strokeStyle=ping.kind==='danger'?'#ff8971':'#fff79d';ctx.lineWidth=3
  ctx.beginPath();ctx.arc(x,y,9+4*Math.sin(s.time*5),0,Math.PI*2);ctx.stroke()
 }
 // La freccia bianca resta in primo piano quando si è sulla postazione.
 if(story?.target.level===index)storyMarker(ctx,X(story.target.x),Z(story.target.z),mini)
 if(p.level===index){
  ctx.save();ctx.translate(X(p.x),Z(p.z));ctx.rotate(view?view.yaw-Math.PI:-p.yaw)
  const a=mini?9:13
  ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,a*3.6,.95,2.19)
  ctx.closePath();ctx.fillStyle='#93fff74a';ctx.fill()
  ctx.beginPath();ctx.moveTo(0,a*1.6);ctx.lineTo(-a,-a);ctx.lineTo(0,-a*.5);ctx.lineTo(a,-a);ctx.closePath()
  ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#011423';ctx.lineWidth=1.5;ctx.stroke();ctx.restore()
 }
}

function hide(el,hidden){
 if(el.hidden!==hidden)el.hidden=hidden
}
function aria(el,attribute,value){
 const str=String(value)
 if(el.getAttribute('aria-'+attribute)!==str)el.setAttribute('aria-'+attribute,str)
}
function crewActivity(g){
 const {s,player:p}=g
 if(s.phase!=='ship'||p.held)return ''
 const help=s.assist>0&&s.enemies.find(e=>e.aid>0&&e.helper&&e.helper!==p.id&&e.level===p.level&&(!e.pursuit||e.pursuit===p.id))
 if(help)return names[help.helper]+' aiuta'
 const scout=s.heroes.find(h=>h.mission&&h!==p&&h.level===p.level&&!g.occupied?.(h.id))
 if(scout)return names[scout.id]+' cerca'
 if(g.sharedRadar)return 'Radar Ulefone'
 const other=s.heroes.find(h=>h!==p&&h.id!=='giuseppe'&&h.level===p.level&&h.fx>0)
 return other?names[other.id]+' · '+Math.ceil(other.fx)+'s':''
}

export function hud(){
 const ui=$('#hud')
 ui.innerHTML=`
 <div id="warningArc" hidden><span></span></div>
 <button id="status" data-do="crew" aria-label="Personaggio e pezzi della squadra" aria-describedby="deck crewTask"><span id="who"></span><span class="heat"><span></span></span><span id="deck"></span><small id="crewTask" hidden></small></button>
 <button id="clue" aria-expanded="false" aria-label="Leggi il suggerimento" aria-describedby="clueRoute clueDetail"><span id="clueRoute" hidden></span><span id="clueText"><i></i><b></b></span><span id="clueArrow">${icon('arrow',18)}</span><small id="clueDetail"></small></button>
 <div id="voyage"><div id="clock"></div><div id="dest"></div></div>
 <div id="quick">${round('ping','radar','Segnala la posizione')}${round('light','light','Torcia')}${round('phone','phone','Cellulare')}${round('pause','pause','Pausa')}</div>
 <button id="sonar" data-do="map" aria-label="Mappa"><canvas width="236" height="162"></canvas></button>
 <div id="joy"><i></i><b></b></div>
 <div id="buttons">
 ${button('power','','power','aria-label="Potere"')}
 ${button('sneak',icon('sneak'),'sneak','aria-label="Passo furtivo"')}
 ${button('interact',icon('hand',31),'interact','aria-label="Interagisci"')}
 </div><button id="prompt" data-do="interact"></button>
 <div id="voiceText" hidden aria-live="polite"><b></b> <span></span></div>
 `
 const pad=$('#joy'),knob=$('#joy b'),keys=new Set()
 let finger=null,rect,x=0,z=0,crouch=false
 function release(){
  if(finger===null)return
  x=z=0
  finger=null
  knob.style.transform='none'
  pad.classList.remove('engaged')
 }
 const stop=()=>{release();keys.clear()}
 function move(e){
  if(e.pointerId!==finger)return
  const rx=e.clientX-rect.x-rect.width*.5,rz=e.clientY-rect.y-rect.height*.5
  const d=Math.hypot(rx,rz),tilt=Math.min(1,d/(rect.width*.31))
  // Centro neutro anche a due dita. Superata la soglia del motore (.06)
  // si procede a piccoli passi, raggiungendo la corsa al raggio originale.
  const t=Math.max(0,(tilt-.15)/.85)
  const speed=t ? .065+.935*t*(.72+.28*t) : 0
  x=d?rx/d*speed:0;z=d?rz/d*speed:0
  const travel=tilt*rect.width*.28/(d||1)
  knob.style.transform='translate('+rx*travel+'px,'+rz*travel+'px)'
 }
 pad.onpointerdown=e=>{
  if(finger!==null||e.button!==0)return
  finger=e.pointerId
  rect=pad.getBoundingClientRect()
  pad.setPointerCapture(finger)
  pad.classList.add('engaged')
  move(e)
 }
 pad.onpointermove=move
 pad.onlostpointercapture=pad.onpointerup=pad.onpointercancel=e=>{if(e.pointerId===finger)release()}
 addEventListener('resize',()=>{if(finger!==null)release()})
 addEventListener('keydown',e=>keys.add(e.code));addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',stop)
 const key=(a,b)=>+(keys.has(a)||keys.has(b))
 function input(){return {x:x+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),z:z+key('KeyS','ArrowDown')-key('KeyW','ArrowUp'),sneak:crouch||!!key('ShiftLeft','ShiftRight')}}
 const clue=$('#clue')
 const route=$('#clueRoute'),title=$('#clueText b'),text=$('#clue small'),arrow=$('#clueArrow')
 const hand=$('#buttons .interact'),prompt=$('#prompt'),sonar=$('#sonar')
 const portrait=$('#status'),heat=$('#status .heat span'),deck=$('#deck'),arc=$('#warningArc')
 const crewTask=$('#crewTask')
 const pingButton=$('#quick [data-do="ping"]'),quick=$('#quick [data-do="light"]')
 const skill=$('#buttons .power'),sneak=$('#buttons .sneak')
 let openedUntil=0,lastClue='',reply=null,activeGame,lastTotal=0
 clue.onclick=()=>{
  if(clue.dataset.do||clue.classList.contains('pinned'))return
  if(reply!=null&&openedUntil>performance.now()){
   const ping=activeGame?.ping
   if(ping?.id===reply&&ping.expires>activeGame.s.time&&!ping.replied)activeGame.net?.send('respond',{id:reply})
   return
  }
  openedUntil=openedUntil>performance.now()?0:performance.now()+7000
  clue.setAttribute('aria-expanded',String(openedUntil>0))
 }
 const cache={}
 function html(id,str){if(cache[id]!==str){$(id).innerHTML=str;cache[id]=str}}
 function update(game,view){
  const {s,player:p}=game,hero=cast[p.id],i=game.near(),market=s.phase==='market'
  const connected=game.net?.count
  const total=s.pieces.length
  const meta=market?'Scorta '+game.stock+' pz':(connected?connected+' online':'Tu · '+game.contribution(p.id)+' pz')
  const cash=market?s.cash+' G':''
  const status=names[p.id]+', '+meta+(market?', '+cash:'')+', squadra '+total+' su 15. Apri rubrica'
  aria(portrait,'label',status)
  html('#who','<img alt="" src="/portraits/'+p.id+'.webp"><span class="heroName">'+names[p.id]+' <small>'+meta+'</small></span> <span class="loot"><small>Squadra</small><b>'+icon('piece',15)+' '+total+'/15</b></span>'+
   (market?' <small class="cash">'+cash+'</small>':''))
  if(game===activeGame&&total>lastTotal&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   $('#who .loot').animate([{backgroundColor:'#53debf66'}, {backgroundColor:'transparent'}],{duration:480,easing:'ease-out'})
  }
  lastTotal=total
  const activity=crewActivity(game)
  if(crewTask.textContent!==activity)crewTask.textContent=activity
  hide(crewTask,!activity)
  ui.classList.toggle('teamPlay',!!connected)
  hide(pingButton,!connected)
  const rescue=game.closestHeld?.()
  if(p.held>0&&!ui.classList.contains('detained'))stop()
  ui.classList.toggle('detained',p.held>0)
  portrait.classList.toggle('enough',total>=8)
  const story=storyHint(game),hint=wayfinder(game,view,story,i)
  const angle=threatDirection(game,view)
  hide(arc,angle==null||p.held>0)
  if(!arc.hidden){
   arc.style.transform='translate(-50%,-50%) rotate('+angle+'rad)'
   deck.style.setProperty('--bearing',angle+'rad')
  }
  ui.classList.toggle('sheltered',!!s.hidden)
  ui.style.setProperty('--warning',s.hidden?0:Math.min(.83,(s.heat||0)/120))
  // Le staffette hanno il loro listener in main. Per la storia usiamo
  // l'azione delegata come per la mano, anche toccando con il secondo dito.
  const relay=hint.pinned&&!hint.story
  clue.classList.toggle('pinned',!!relay)
  if(hint.story){
   if(clue.dataset.do!=='storyGuide')clue.dataset.do='storyGuide'
   if(route.textContent!==hint.route)route.textContent=hint.route
  }else if(clue.dataset.do){
   delete clue.dataset.do
   route.textContent=''
  }
  hide(route,!hint.story)
  hide(clue,game.hints===false&&!hint.priority&&!hint.pinned&&!(game.ping?.expires>s.time))
  if(lastClue!==hint.title){
   lastClue=hint.title
   openedUntil=performance.now()+((hint.priority||s.time<8||(!s.notes.length&&s.briefed&&s.time<90))?5200:0)
  }
  if(reply!==hint.reply){
   reply=hint.reply
   // Il pulsante dice sempre cosa invia prima del tocco.
   if(reply!=null)openedUntil=performance.now()+7000
  }
  activeGame=game
  const expanded=hint.pinned||openedUntil>performance.now()
  const a11y=reply!=null&&expanded?'Conferma al compagno che stai arrivando':hint.story?'Apri storia':relay?'Apri incarichi':'Leggi il suggerimento'
  aria(clue,'label',a11y+' · '+hint.title)
  clue.classList.toggle('urgent',!!hint.priority)
  aria(clue,'expanded',expanded)
  if(title.textContent!==hint.title)title.textContent=hint.title
  html('#clueText i',icon(hint.icon,15))
  const detail=relay?hint.detail+' · '+dur(game.duty.seconds):hint.detail
  if(text.textContent!==detail)text.textContent=detail
  hide(arrow,hint.direction===undefined)
  if(!arrow.hidden)arrow.style.transform='rotate('+(hint.direction-Math.PI/2)+'rad)'
  const room=darkRoomAt(p)
  hide(quick,p.held>0||!room&&!s.light)
  quick.classList.toggle('on',s.light)
  aria(quick,'pressed',!!s.light)
  html('#deck',p.held?'Fermo · '+Math.ceil(p.held)+' s':s.hidden?'Al riparo':s.heat>0?'Allerta '+Math.round(s.heat)+'%':room?.name||levels[p.level].name)
  ui.classList.toggle('inDark',!!room&&!s.light)
  ui.classList.toggle('torchOn',s.light)
  ui.classList.toggle('infrared',p.id==='giuseppe'&&p.fx>0)
  heat.style.width=(s.heat||100)+'%'
  portrait.classList.toggle('danger',s.heat>0)
  html('#clock',icon('clock',17)+clock(s.time))
  html('#dest',dest(s)+' · '+left(s))
  const ready=p.cd<=0,stealth=input().sneak
  const remaining=p.fx>0?Math.ceil(p.fx)+' s':ready?'':dur(p.cd)
  const recharge=p.cd>0&&p.fx<=0&&game.recharge
  const rest=recharge?.ready?'Riposa · '+Math.ceil(recharge.seconds??p.cd)+' s':''
  html('#buttons .power',(rest?icon('clock',18):icon(hero[3],24))+'<small>'+(rest||remaining||hero[1])+'</small>')
  skill.classList.toggle('powerOn',p.fx>0)
  skill.classList.toggle('waiting',!ready&&p.fx<=0)
  skill.classList.toggle('canRest',!!rest)
  aria(skill,'label',rest||hero[1]+(remaining?(p.fx>0?' · Durata residua ':' · Ricarica ')+remaining:''))
  sneak.classList.toggle('selected',stealth)
  aria(sneak,'pressed',stealth)
  const act=p.held?{kind:'sos',label:'Chiedi soccorso'}:rescue?{kind:'rescue',label:'Libera '+names[rescue.id]}:
   story?.ready&&!s.hidden?{kind:'story',label:'Storia · '+story.title}:game.interaction(i)
  hand.classList.toggle('available',!!act.label&&!['wait','gear','cooldown','later','busy','parked'].includes(act.kind))
  hand.classList.toggle('story',act.kind==='story')
  aria(hand,'label',act.label||'Interagisci')
  hide(prompt,!act.label)
  if(prompt.dataset.kind!==act.kind)prompt.dataset.kind=act.kind
  if(prompt.textContent!==act.label)prompt.textContent=act.label
  prompt.classList.toggle('rescue',!!rescue||!!p.held)
  skill.style.setProperty('--ready',(!p.cd?1:p.fx>0?p.fx/({giuseppe:24,barbara:16,miky:14,kate:s.notes.length>=4?30:22}[p.id]):1-p.cd/p.maxCd)*360+'deg')
  hide(sonar,!s.radar&&!(p.id==='giuseppe'&&p.fx>0))
  if(!sonar.hidden)radar(sonar.firstElementChild,game,true,p.level,stealth,view,story)
 }
 return {update,stop,input,toggle:()=>crouch=!crouch,reset(){stop();crouch=false}}
}
