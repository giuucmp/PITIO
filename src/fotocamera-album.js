import {icon} from './icons.js'
import {clock,levels} from './world.js'
import {subjects,goal,prize} from './fotocamera-obiettivi.js'
import {capacity} from './fotocamera-rullino.js'
import {drawing,makePrint} from './fotocamera-stampe.js'

const places=['Cabine','Garage','Ponte sole','Piazza']
const subjectOf=p=>subjects.find(s=>s.id===p.subject)
const title=p=>subjectOf(p)?.title||'Scatto libero'
const left=icon('back',20)

// Il dettaglio lavora sulla copia locale. A foto intera un gesto orizzontale
// sfoglia il rullino, dopo l'ingrandimento sposta soltanto l'immagine.
function inspect(stage,step){
 const img=stage.querySelector('img'),fingers=new Map()
 let x=0,y=0,zoom=1,start
 const clamp=(n,limit)=>Math.max(-limit,Math.min(limit,n))
 function draw(){
  const w=stage.clientWidth,h=stage.clientHeight
  const fit=zoom*Math.min(w/img.naturalWidth,h/img.naturalHeight)
  x=clamp(x,Math.max(0,(img.naturalWidth*fit-w)/2))
  y=clamp(y,Math.max(0,(img.naturalHeight*fit-h)/2))
  img.style.transform='translate('+x+'px,'+y+'px) scale('+zoom+')'
  stage.classList.toggle('is-large',zoom>1)
  stage.setAttribute('aria-label',zoom>1?'Mostra tutta la foto':'Ingrandisci la foto')
 }
 function change(n,from,to){
  const k=Math.max(1,Math.min(4,n))
  x=to.x+(x-from.x)*k/zoom
  y=to.y+(y-from.y)*k/zoom
  zoom=k;draw()
 }
 const center={x:0,y:0}
 const toggle=point=>change(zoom===1?2.75:1,point,center)
 const point=e=>{
  const r=stage.getBoundingClientRect()
  return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2}
 }
 const grip=()=>{
  const [a,b]=fingers.values()
  return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:a
 }
 stage.onpointerdown=e=>{
  if(e.button!==0||fingers.size===2||!img.naturalWidth)return
  stage.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId,point(e))
  start=fingers.size===1?point(e):null
 }
 stage.onpointermove=e=>{
  if(!fingers.has(e.pointerId))return
  const before=grip()
  fingers.set(e.pointerId,point(e))
  const after=grip()
  if(before.d||zoom>1)change(before.d?zoom*after.d/before.d:zoom,before,after)
 }
 stage.onpointerup=e=>{
  if(!fingers.delete(e.pointerId)||!start)return
  const end=point(e),dx=end.x-start.x,dy=end.y-start.y
  start=null
  if(Math.hypot(dx,dy)<7)toggle(end)
  else if(zoom===1&&Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.5)step(dx>0?-1:1)
 }
 stage.onpointercancel=stage.onlostpointercapture=e=>{
  if(fingers.delete(e.pointerId))start=null
 }
 stage.onkeydown=e=>{
  if((e.key==='Enter'||e.key===' ')&&img.naturalWidth){e.preventDefault();toggle(center)}
 }
 const observer=new ResizeObserver(()=>{if(img.naturalWidth)draw()})
 observer.observe(stage)
 return {clear:()=>observer.disconnect(),reset(){
  if(zoom===1)return false
  toggle(center);return true
 }}
}

// Le URL durano solo quanto la pagina dell'album che le visualizza.
export function createAlbum({node,roll,game,resume,track,tracked}){
 const {photos,found}=roll
 const urls=[]
 let page='',level=0,current=null,busy=false,position=0,viewer,chosen,draft,printJob
 const url=blob=>{
  const src=URL.createObjectURL(blob)
  urls.push(src)
  return src
 }
 function clear(){
  viewer?.clear();viewer=null
  for(const src of urls)URL.revokeObjectURL(src)
  urls.length=0
  node.replaceChildren()
 }
 function close(){
  page='';current=draft=printJob=null
  clear()
 }
 function clues(){
  const here=game().player.level,active=level===here
  const elsewhere=here===3?'Al prossimo viaggio':level===3?'Dopo lo sbarco':'Su un altro ponte'
  const cards=subjects.filter(s=>s.level===level).map(s=>{
   const hit=photos.find(p=>p.subject===s.id),done=found.has(s.id)
   const follow=tracked()===s
   return `<button class="fc-clue${done?' is-done':''}" data-fc="clue:${s.id}" ${!hit&&!active?'disabled':''}>
    <span class="fc-negative">${hit?`<img alt="" src="${url(hit.thumb)}">`:drawing(s.id)}
     <b>${String(subjects.indexOf(s)+1).padStart(2,'0')}</b></span>
    <span class="fc-copy"><strong>${s.title}</strong><span>${s.clue}</span>
    <em>${done?icon('check',15):''}${hit?'Vedi scatto':active?follow?'Non seguire più':'Segui nel mirino':done?'Timbro ottenuto':elsewhere}</em></span>
   </button>`
  }).join('')
  const earned=roll.badge(),tag=earned?'button':'div'
  const tabs=places.map((name,i)=>{
   const set=subjects.filter(s=>s.level===i),n=set.filter(s=>found.has(s.id)).length
   return `<button data-fc="place:${i}" aria-pressed="${level===i}" aria-label="${levels[i].name} · ${n} di ${set.length}">
    ${name}<i aria-hidden="true" style="width:${100*n/set.length}%"></i></button>`
  }).join('')
  return `<nav class="fc-places" aria-label="Luoghi">${tabs}</nav>
   <div class="fc-scroll"><${tag} class="fc-reward${earned?' is-won':''}" ${earned?'data-fc="reward"':''}>
    ${drawing('premio')}<span><strong>${prize}</strong> · ${earned?'Apri il ricordo':'Fotografa '+goal+' soggetti diversi, anche solo in piazza'}</span>
    <b>${found.size}/${subjects.length}</b>
   </${tag}>
   <div class="fc-cards">${cards}</div>
   <p class="fc-note">Centra il soggetto finché il mirino diventa verde. Il tempo e le ronde continuano.</p></div>`
 }
 function souvenir(){
  const print=node.querySelector('.fc-souvenir')
  const status=print.querySelector('.fc-note')
  // Tornando indietro dalla scelta si può riusare lo stesso PNG. Il file
  // viene liberato al rientro nel mirino e a ogni modifica del rullino.
  const job=printJob??=makePrint(roll,chosen)
  job.then(blob=>{
   if(!node.contains(print))return
   const image=print.querySelector('img'),save=print.querySelector('a')
   image.onload=()=>{
    status.hidden=true;image.hidden=save.hidden=false
   }
   image.onerror=()=>status.textContent='Immagine non disponibile. Riapri il ricordo per riprovare.'
   image.src=save.href=url(blob)
  }).catch(()=>{
   if(printJob===job)printJob=null
   status.textContent='Stampa non riuscita. Riapri il ricordo per riprovare.'
  })
 }
 function grid(choose=false){
  return `<div class="fc-grid">${photos.map((p,i)=>
   `<button class="fc-print" data-fc="${choose?'pick':'view'}:${i}"><img alt="" src="${url(p.thumb)}">
     ${choose?'<b></b>':''}<span>${title(p)}</span><small>${p.temporary?'Temporanea':places[p.level]+' · '+clock(p.time)}</small></button>`).join('')}</div>`
 }
 function selection(){
  const ready=draft.length===goal
  for(const [i,el] of node.querySelectorAll('.fc-print').entries()){
   const pos=draft.indexOf(photos[i])
   el.setAttribute('aria-pressed',String(pos!==-1))
   el.querySelector('b').textContent=pos===-1?'':String(pos+1)
   el.disabled=ready&&pos===-1
  }
  node.querySelector('.fc-choice-count').textContent=draft.length+' di '+goal
  node.querySelector('[data-fc="compose"]').disabled=!ready
 }
 function gallery(){
  const warning=photos.some(p=>p.temporary)
  return `<div class="fc-scroll"><p class="fc-note">${warning?'Foto temporanee · Scaricale prima di chiudere la scheda.':
   photos.length>=capacity?'Rullino pieno · Scarica una foto e poi eliminala per fare spazio.':
   'Le foto restano in questo browser, anche in cooperativa.'}</p>
   ${photos.length?grid():
    `<div class="fc-blank">${icon('camera',46)}<b>Nessuno scatto</b>Fotografa un soggetto dell’album o scegli tu il panorama.
    <button data-fc="resume">Torna al mirino</button></div>`}</div>`
 }
 function detail(){
  const p=current,n=photos.indexOf(p),src=url(p.image)
  const name='PITIO-'+(p.subject||'libera')+'-'+clock(p.time).replace(':','')+'.jpg'
  return `<div class="fc-full">
   <figure tabindex="0" role="button" aria-label="Ingrandisci la foto"><img draggable="false" alt="${title(p)}" src="${src}"></figure>
   <div class="fc-tools">
    <button data-fc="prev" aria-label="Scatto precedente" ${photos.length<2?'disabled':''}>${left}</button>
    <b>${n+1}/${photos.length}</b>
    <button data-fc="next" aria-label="Scatto successivo" ${photos.length<2?'disabled':''}>${icon('arrow',20)}</button>
    <a class="fc-save" download="${name}" href="${src}">${icon('download',20)} Salva</a>
    <button data-fc="delete" class="fc-trash" aria-label="Elimina foto"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7m4-7v7"/></svg></button>
   </div>
   ${p.temporary?`<div class="fc-temp"><span role="status">Solo in questa scheda · Salva una copia</span>${roll.canRetry?'<button data-fc="retry">Riprova</button>':''}</div>`:''}
   </div>`
 }
 function render(scroll=0){
  if(!page)return
  clear()
  const printing=page==='reward',choosing=page==='choose'
  node.innerHTML=`<section class="fc-book">
   <header class="fc-nav">
    <button data-fc="back">${left} ${current||printing||choosing?'Indietro':'Mirino'}</button>
    ${choosing?`<div class="fc-caption"><b>Scegli ${goal} foto</b>Nell’ordine che preferisci</div>`:
     printing?`<div class="fc-caption"><b>${prize}</b>Il tuo distintivo personale</div>`:
     current?`<div class="fc-caption"><b>${title(current)}</b> ${levels[current.level].name} · ${clock(current.time)} · ${current.zoom}×</div>`:''}
    <span class="fc-time"></span>
    <button data-fc="exit" aria-label="Chiudi fotocamera">${icon('close',21)}</button>
   </header>
   ${choosing?`<div class="fc-full fc-choice">
    <div class="fc-scroll">${grid(true)}</div>
    <div class="fc-tools"><span class="fc-choice-count" role="status"></span>
     <button class="fc-save" data-fc="compose">${icon('check',20)} Componi</button></div>
   </div>`:printing?`<div class="fc-full fc-souvenir">
    <figure tabindex="0" role="button" aria-label="Ingrandisci il ricordo"><p class="fc-note" role="status">Stampa in corso…</p><img alt="Ricordo delle Pelagie" hidden></figure>
    <div class="fc-tools">${photos.length>=goal?'<button data-fc="choose">Scegli foto</button>':''}
     <a class="fc-save" download="PITIO-Occhio-di-mare.png" hidden>${icon('download',20)} Salva PNG</a></div>
   </div>`:current?detail():`<nav class="fc-sections" aria-label="Fotocamera">
    <button data-fc="album" aria-pressed="${page==='album'}">${icon('book',19)} Album</button>
    <button data-fc="gallery" aria-pressed="${page==='gallery'}">${icon('camera',19)} Rullino <small>${photos.length}/${capacity}</small></button>
   </nav>${page==='album'?clues():gallery()}`}
  </section>`
  if(printing)souvenir()
  if(choosing)selection()
  if(current||printing)viewer=inspect(node.querySelector('.fc-full figure'),step)
  const scroller=node.querySelector('.fc-scroll')
  if(scroller)scroller.scrollTop=scroll
 }
 function show(id){
  page=id;level=game().player.level;position=0;current=null;render()
 }
 function showPhoto(p){
  if(!p)return
  if(!current)position=node.querySelector('.fc-scroll')?.scrollTop||0
  current=p;render()
 }
 function step(delta){
  if(current&&photos.length>1)showPhoto(photos[(photos.indexOf(current)+delta+photos.length)%photos.length])
 }
 function back(){
  if(busy)return
  if(page==='choose'){draft=null;page='reward';render()}
  else if(page==='reward'){if(!viewer.reset()){page='album';render(position)}}
  else if(node.querySelector('.fc-confirm'))render()
  else if(current){if(!viewer.reset()){current=null;render(position)}}
  else resume()
 }
 async function action(id,arg){
  if(busy)return
  if(id==='back'||id==='cancel')return back()
  if(node.querySelector('.fc-confirm')&&id!=='erase')return
  if(id==='album'||id==='gallery')return show(id)
  if(id==='reward'&&roll.badge()){
   position=node.querySelector('.fc-scroll')?.scrollTop||0
   page='reward';render()
  }
  if(page==='reward'&&id==='choose'){
   draft=[];page='choose';render()
  }
  if(page==='choose'&&id==='pick'){
   const photo=photos[Number(arg)],pos=draft.indexOf(photo)
   if(pos!==-1)draft.splice(pos,1)
   else if(photo&&draft.length<goal)draft.push(photo)
   selection()
  }
  if(page==='choose'&&id==='compose'&&draft.length===goal){
   chosen=draft;draft=printJob=null;page='reward';render()
  }
  if(id==='place'){level=Number(arg);render()}
  if(id==='clue'){
   const p=photos.find(p=>p.subject===arg)
   if(p)return showPhoto(p)
   const subject=subjects.find(s=>s.id===arg)
   track(tracked()===subject?null:subject)
   resume()
  }
  if(id==='view')showPhoto(photos[Number(arg)])
  if(!current)return
  if(id==='retry'){
   const p=current
   busy=true
   const ok=await roll.retry(p)
   busy=false
   if(current!==p)return
   if(ok)render()
   else node.querySelector('.fc-temp span').textContent='Memoria non disponibile · Salva una copia'
  }
  if(id==='prev'||id==='next')step(id==='prev'?-1:1)
  if(id==='delete'){
   const full=node.querySelector('.fc-full')
   for(const el of full.children)el.inert=true
   full.insertAdjacentHTML('beforeend',`<div class="fc-confirm" role="alertdialog" aria-modal="true" aria-label="Eliminare la foto?">
    <div><strong>Eliminare la foto?</strong>${current.subject?'Il timbro resta nell’album.':''}
     <div><button data-fc="cancel">Annulla</button><button data-fc="erase">Elimina</button></div></div></div>`)
   node.querySelector('[data-fc="cancel"]').focus()
  }
  if(id==='erase'){
   const p=current
   busy=true
   const ok=await roll.remove(p)
   busy=false
   if(current!==p)return
   if(ok){
    if(chosen?.includes(p))chosen=null
    printJob=current=null;render(position)
   }
   else node.querySelector('.fc-confirm strong').textContent='Eliminazione non riuscita'
  }
 }
 return {show,close,action,refresh(){
  printJob=null
  if(page&&!current)render(node.querySelector('.fc-scroll')?.scrollTop)
 }}
}
