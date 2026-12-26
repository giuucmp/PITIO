import {icon} from './icons.js'
import {clock,levels} from './world.js'
import {createFocus,subjects,guideTo} from './fotocamera-obiettivi.js'
import {createRoll,capacity,expose} from './fotocamera-rullino.js'
import {createAlbum} from './fotocamera-album.js'
import './fotocamera.css'

function controls(){
 return `<section class="fc-live" aria-label="Mirino">
  <div class="fc-bar">
   <button data-fc="exit" title="Chiudi fotocamera (Esc)" aria-label="Chiudi fotocamera">${icon('close',23)}</button>
   <div class="fc-where"><b class="fc-time"></b><small></small></div>
  </div>
  <button data-fc="album" title="Album (B)" class="fc-album">${icon('book',22)}<span>Album <small></small></span></button>
  <button data-fc="untrack" class="fc-guide" title="Smetti di seguire il soggetto" hidden><span>${icon('arrow',18)}</span><b></b>${icon('close',16)}</button>
  <div class="fc-mark">
   <svg viewBox="0 0 96 72" fill="none" stroke="currentColor" aria-hidden="true">
    <path d="M2 19V2h17m58 0h17v17m0 34v17H77m-58 0H2V53" stroke-width="2.5"/>
    <circle cx="48" cy="36" r="2" fill="currentColor" stroke="none"/>
   </svg>
   <span role="status" hidden></span>
  </div>
  <div class="fc-zoom" role="group" aria-label="Zoom">
   ${[1,2,3].map(z=>`<button data-fc="zoom:${z}" aria-pressed="${z===1}" aria-label="Zoom ${z}×">${z}×</button>`).join('')}
  </div>
  <button class="fc-shutter" data-fc="shutter" aria-label="Scatta" title="Scatta (spazio)"><i></i></button>
  <button class="fc-gallery" data-fc="gallery" aria-label="Rullino" title="Rullino (G)">${icon('camera',23)}<img alt="" hidden><b></b></button>
  <div class="fc-flash"></div>
  <div class="fc-status" role="status" hidden></div>
 </section><div class="fc-browse" hidden></div>`
}

export function createCameraApp({root,game,view,exit,play}){
 const roll=createRoll(),focus=createFocus(),find=q=>root.querySelector(q)
 roll.restoreBadge()
 let active=false,browsing=false,zoom=1,album,live,browser,tracked=null,noticeTimer,saveTimer
 let pending=false,writing=false,details=null,thumbnail,previousHit,lastBeep=-Infinity,nextScan=0
 let session=0,secondary,lastYaw=0,lastPitch=0
 root.hidden=true
 root.classList.add('fc-app')
 root.setAttribute('role','region')
 root.setAttribute('aria-label','Fotocamera')
 function notice(text,ms=2350){
  clearTimeout(noticeTimer)
  const el=find('.fc-status')
  el.hidden=!text;el.textContent=text
  if(text)noticeTimer=setTimeout(()=>el.hidden=true,ms)
 }
 function counts(){
  const p=roll.photos[0],image=find('.fc-gallery img')
  find('.fc-album small').textContent=roll.found.size+'/'+subjects.length
  find('.fc-album').classList.toggle('is-won',!!roll.badge())
  find('.fc-gallery b').textContent=roll.photos.length
  if(thumbnail)URL.revokeObjectURL(thumbnail)
  thumbnail=null
  image.hidden=!p
  if(p)image.src=thumbnail=URL.createObjectURL(p.thumb)
  else image.removeAttribute('src')
 }
 function resume(){
  browsing=false
  album.close()
  browser.hidden=true;live.hidden=false
  counts()
  nextScan=0
  notice('')
 }
 function show(page){
  if(pending)return
  browsing=true
  live.hidden=true;browser.hidden=false
  album.show(page)
 }
 function changeZoom(z){
  zoom=Math.max(1,Math.min(3,z))
  for(const b of root.querySelectorAll('.fc-zoom button'))b.setAttribute('aria-pressed',String(b.dataset.fc==='zoom:'+zoom))
  nextScan=0
 }
 function shutter(){
  if(!active||writing||browsing||pending)return
  if(roll.photos.length>=capacity)return notice('Rullino pieno · Libera spazio')
  pending=true
 }
 function action(raw){
  const [id,arg]=raw.split(':')
  if(id==='exit'){exit();if(active)close();return}
  if(id==='resume')return resume()
  if(browsing)return album.action(id,arg)
  if(id==='untrack'){tracked=null;find('.fc-guide').hidden=true}
  if(id==='shutter')shutter()
  if(id==='album'||id==='gallery')show(id)
  if(id==='zoom')changeZoom(Number(arg))
 }
 function keydown(e){
  if(e.ctrlKey||e.altKey||e.metaKey||!active||root.inert)return
  const key=e.key==='+'?'Equal':e.key==='-'?'Minus':e.code
  const act={Escape:browsing?'back':'exit',KeyF:'exit',KeyG:'gallery',KeyB:'album',
   Space:'shutter',KeyE:'shutter',Digit1:'zoom:1',Digit2:'zoom:2',Digit3:'zoom:3',
   Minus:'zoom:'+(zoom-1),Equal:'zoom:'+(zoom+1),NumpadAdd:'zoom:'+(zoom+1),NumpadSubtract:'zoom:'+(zoom-1)}
  if(browsing){
   if(key==='ArrowLeft'||key==='ArrowRight')act[key]=key==='ArrowLeft'?'prev':'next'
   if(key==='Space'&&root.contains(e.target))return
  }
  if(!act[key]&&!['KeyM','KeyQ','KeyR','Digit4'].includes(key)&&
    !(browsing&&/^(Key[WASDIJKL]|Shift|Arrow)/.test(key)))return
  e.stopImmediatePropagation()
  if(act[key])e.preventDefault()
  if(!e.repeat&&act[key])action(act[key])
 }
 // Il dito sullo zoom o sullo scatto, mentre il primo muove il joystick,
 // non produce sempre click. Nessun gesto sulle pagine a scorrimento.
 root.addEventListener('pointerdown',e=>{
  if(secondary===e.pointerId)secondary=null
  if(!active||browsing||e.pointerType!=='touch'||e.isPrimary)return
  const command=e.target.closest('button[data-fc]')?.dataset.fc
  if(command!=='shutter'&&!command?.startsWith('zoom:'))return
  e.preventDefault();secondary=e.pointerId
  action(command)
 })
 root.addEventListener('click',e=>{
  if(!active)return
  const button=e.target.closest('button[data-fc]')
  if(!button||button.disabled)return
  if(secondary!=null&&e.pointerId===secondary){secondary=null;return}
  action(button.dataset.fc)
 })
 function open(){
  if(active)return
  session++;active=true;zoom=1
  root.innerHTML=controls()
  live=find('.fc-live');browser=find('.fc-browse')
  find('.fc-shutter').setAttribute('aria-busy',String(writing))
  album=createAlbum({node:browser,roll,game,resume,track:s=>tracked=s,tracked:()=>tracked})
  root.hidden=false
  window.addEventListener('keydown',keydown,true)
  counts()
  const generation=session
  roll.load().then(()=>{
   if(!active||session!==generation)return
   counts();album.refresh()
   if(!browsing&&!roll.photos.length&&!tracked)notice('Scatta liberamente o segui gli indizi dell’album',3800)
  })
 }
 function close(){
  if(!active)return
  active=browsing=pending=false
  details=previousHit=secondary=null
  zoom=1;nextScan=0
  clearTimeout(noticeTimer);clearTimeout(saveTimer)
  window.removeEventListener('keydown',keydown,true)
  album.close()
  if(thumbnail)URL.revokeObjectURL(thumbnail)
  thumbnail=null
  root.hidden=true;root.replaceChildren()
  live=browser=album=null
 }
 function frame(shot){
  if(!active)return
  const {s,player}=game(),now=performance.now()
  const time=(browsing?browser:live).querySelector('.fc-time')
  const danger=s.heat>=15,reading=clock(s.time)+(danger?' Allerta '+Math.round(s.heat)+'%':'')
  if(time&&time.textContent!==reading){
   time.textContent=clock(s.time)
   if(danger){
    const alert=document.createElement('span')
    alert.textContent=' Allerta '+Math.round(s.heat)+'%'
    time.append(alert)
   }
   time.classList.toggle('danger',danger)
  }
  // A inquadratura ferma controlliamo i passanti dieci volte al secondo.
  // Durante la rotazione anticipiamo il controllo. Lo scatto valuta sempre
  // l'immagine del fotogramma corrente, anche nel mezzo di un trascinamento.
  const moving=player.moving||zoom*(Math.abs(view.yaw-lastYaw)+Math.abs(view.pitch-lastPitch))>.045
  if(browsing||!pending&&now<nextScan-(moving?60:0))return
  lastYaw=view.yaw;lastPitch=view.pitch
  nextScan=now+100
  const match=focus(shot,player.level,zoom),subject=match?.locked?match.subject:null
  if(subject&&previousHit!==subject&&now-lastBeep>1100&&!pending){play('focus');lastBeep=now}
  previousHit=subject
  const mark=find('.fc-mark'),caption=mark.querySelector('span')
  mark.classList.toggle('is-ready',!!subject)
  const message=subject?(roll.found.has(subject.id)?'✓ ':'')+subject.title:match?.help||''
  if(caption.textContent!==message)caption.textContent=message
  caption.hidden=!match
  const place=find('.fc-where small')
  if(place.textContent!==levels[player.level].name)place.textContent=levels[player.level].name
  const guide=find('.fc-guide')
  guide.hidden=!tracked||tracked.level!==player.level||tracked===subject
  if(!guide.hidden){
   const {angle,text}=guideTo(tracked,player,view,shot)
   const arrow=guide.querySelector('span'),label=guide.querySelector('b')
   arrow.hidden=angle===null
   if(!arrow.hidden)arrow.style.transform='rotate('+angle+'rad)'
   if(label.textContent!==text){
    label.textContent=text
    guide.setAttribute('aria-label',text+'. Smetti di seguire il soggetto')
   }
  }
  if(pending)details={time:s.time,level:player.level,subject:subject?.id??null,zoom}
 }
 function capture(canvas){
  if(!pending||!details||!active||browsing)return
  const generation=session,shot=details
  details=null;pending=false;writing=true
  find('.fc-shutter').setAttribute('aria-busy','true')
  saveTimer=setTimeout(()=>{
   if(active&&!browsing&&session===generation)notice('Sviluppo in corso…',5000)
  },600)
  const saved=expose(canvas,shot)
  play('shutter')
  try{navigator.vibrate?.(16)}catch{}
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)find('.fc-flash').animate([{opacity:.55},{opacity:0}],{duration:186})
  saved.then(async photo=>{
   // Lo scatto può precedere il primo caricamento dell'archivio. Aspettiamo
   // i timbri già ottenuti prima di annunciare un nuovo soggetto o premio.
   await roll.load()
   const won=!!roll.badge(),fresh=shot.subject&&!roll.found.has(shot.subject)
   const p=await roll.add(photo)
   if(p&&tracked?.id===shot.subject)tracked=null
   if(!active)return
   counts();album.refresh()
   if(!p)return notice('Rullino pieno · Libera spazio')
   if(session!==generation||browsing)return
   if(p.temporary)return notice('Foto temporanea · Scaricala dal rullino',4200)
   if(!won&&roll.badge())return notice('★ '+roll.badge()+' · Apri il ricordo nell’album',3600)
   if(fresh&&roll.found.size===subjects.length)return notice('Album completo · '+subjects.length+' soggetti',3400)
   notice(fresh?'Nuovo soggetto · '+roll.found.size+'/'+subjects.length:'Foto nel rullino',1800)
  }).catch(()=>{
   if(active&&session===generation)notice('Scatto non riuscito · Riprova')
  }).finally(()=>{
   clearTimeout(saveTimer)
   writing=false
   if(active)find('.fc-shutter').setAttribute('aria-busy','false')
  })
 }
 return {open,close,frame,capture,badge:roll.badge,get active(){return active},get browsing(){return browsing},get zoom(){return zoom}}
}
