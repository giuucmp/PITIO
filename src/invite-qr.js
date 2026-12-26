import {encodeQR} from 'qr'
import {icon} from './icons.js'

const qrIcon=`<svg width="25" height="25" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
 <path fill-rule="evenodd" d="M1 1h9v9H1zM3 3v5h5V3zM14 1h9v9h-9zM16 3v5h5V3zM1 14h9v9H1zM3 16v5h5v-5z"/>
 <path d="M4.5 4.5h2v2h-2zM17.5 4.5h2v2h-2zM4.5 17.5h2v2h-2zM13 13h4v4h-4zM20 13h3v3h-3zM17 17h3v3h-3zM13 20h3v3h-3zM20 20h3v3h-3z"/>
</svg>`
const asText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')

// Si codifica soltanto il link pubblico della stanza. I quattro moduli
// bianchi di margine restano parte del simbolo anche sullo schermo minimo.
// Il livello M mantiene i moduli leggibili sugli schermi più piccoli.
function symbol(card){
 const box=card.querySelector('.qrImage')
 if(box.firstChild)return
 try{box.innerHTML=encodeQR(card.querySelector('.copyField').value,'svg',{ecc:'medium',border:4,optimize:true})}
 catch{box.innerHTML='<span>QR non disponibile. Usa il codice stanza.</span>'}
}

function show(card,open){
 const panel=card.closest('.panel')
 const trigger=card.querySelector('.qrTrigger')
 const field=card.querySelector('.copyField')
 if(open){
  card.dataset.returnTop=panel.scrollTop
  symbol(card)
 }
 card.classList.toggle('qrShown',open)
 trigger.setAttribute('aria-expanded',String(open))
 field.hidden=!open
 panel.scrollTop=open?0:Number(card.dataset.returnTop)
 const focus=open?card.querySelector('.qrBack'):trigger
 focus.focus({preventScroll:true})
}

const wired=new WeakSet()
function bind(overlay){
 if(wired.has(overlay))return
 wired.add(overlay)
 overlay.addEventListener('click',event=>{
  const control=event.target.closest('.qrTrigger,.qrBack,.copyField')
  const card=control?.closest('.roomInvite')
  if(!card||overlay.inert)return
  if(control.matches('.copyField'))control.select()
  else show(card,control.matches('.qrTrigger'))
 })
 overlay.addEventListener('keydown',event=>{
  const card=event.target.closest('.roomInvite.qrShown')
  if(!card||event.key!=='Escape'||overlay.inert)return
  event.preventDefault()
  event.stopPropagation()
  show(card,false)
 })
}

export function invitation(n,share){
 const overlay=document.querySelector('#overlay')
 bind(overlay)
 const link=n.link
 // La lobby viene ricostruita a ogni ingresso e cambio posto. Mantieni
 // aperto lo stesso biglietto mentre gli altri stanno ancora inquadrando.
 const previous=overlay.querySelector('.roomInvite.qrShown')
 const open=previous?.querySelector('.copyField').value===link
 if(open)queueMicrotask(()=>{
  const card=overlay.querySelector('.roomInvite.qrShown')
  if(!card)return
  symbol(card)
  card.querySelector('.qrBack').focus({preventScroll:true})
 })
 return `<div class="roomInvite${open?' qrShown':''}" data-return-top="${open?Number(previous.dataset.returnTop):0}">
  <div class="qrIntro">
   <small>${icon('ship',19)} P.I.T.I.O · Cooperativa</small>
   <h2>Entra in sala</h2>
   <p>Inquadra il QR con la fotocamera dell’altro telefono.</p>
  </div>
  <div class="qrImage" id="roomQR" role="img" aria-label="Codice QR per entrare nella stanza ${n.code}"></div>
  <div class="ticketCode">
   <span><small>Codice stanza</small><b>${n.code}</b></span>
   ${share}
   <button type="button" class="qrTrigger" aria-label="Mostra il codice QR dell’invito" aria-controls="roomQR" aria-expanded="${open}" title="Mostra QR">${qrIcon}</button>
  </div>
  <textarea class="copyField" aria-label="Link di invito" readonly rows="2" spellcheck="false"${open?'':' hidden'}>${asText(link)}</textarea>
  <button type="button" class="qrBack passButton">${icon('back',20)} Torna all’invito</button>
 </div>`
}
