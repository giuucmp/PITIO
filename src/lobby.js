import {LINOSA,LAMPEDUSA} from './game.js'
import {icon} from './icons.js'
import {cast,names,levels,pieceLabel} from './world.js'
import {HEROES,CODE_PATTERN} from './packets.js'
import {inviteCode} from './online.js'
import {invitation} from './invite-qr.js'
import {$,button} from './hud.js'
import './lobby.css'

const errors={
 invalidSave:'Questo checkpoint non è più valido. Crea una nuova stanza o scegli un altro scalo.',
 version:'Versione diversa. Ricarica il gioco su tutti i telefoni. Se usi la copia offline, aggiornala da Come si gioca.',
 full:'Tutti e quattro i posti sono occupati. Un posto scollegato resta riservato per 90 secondi.',
 missing:'Stanza non trovata. Controlla il codice con chi ha creato la partita.',
 busy:'Il traghetto è al completo. Crea una stanza più tardi.',
 expired:'La stanza è scaduta.',
 seat:'Il tuo posto è stato liberato dopo 90 secondi. Rientra con il codice se è ancora disponibile.',
 other:'Partita aperta in un’altra scheda.',
 network:'Connessione alla stanza interrotta. Verifica la rete.',
}
const portrait=id=>'<img alt="" draggable="false" src="/portraits/'+id+'.webp">'
const control=(id,title,ico='arrow',cls='')=>button(id,icon(ico,19)+title,'passButton '+cls)
const cross=(id)=>button(id,icon('close',22),'x','aria-label="Esci"')
const face=(id,small=false)=>'<span class="pf '+id+(small?' small':'')+'">'+portrait(id)+'</span>'
const heading=title=>'<div class="ticketHead"><b>'+icon('ship',20)+' Costanza I di Sicilia</b><h2>'+title+'</h2></div>'

export function entry(ctx){
 const code=inviteCode(),err=errors[ctx.detail]
 return cross('close')+heading('Cooperativa')+
 '<div class="playbill">'+HEROES.map(id=>face(id)).join('')+'</div>'+
 '<p>Da 2 a 4 giocatori. Ognuno sceglie un personaggio. I compagni rimasti liberi giocano con voi.</p>'+
 (err?'<p role="alert" class="entryError">'+err+'</p>':'')+
 control('host','Crea stanza','group','strong')+
 [LINOSA,LAMPEDUSA].map(at=>{
  const cp=ctx.readTeam(at)
  return cp?control('restore:'+at,'Da '+(at===LINOSA?'Linosa':'Lampedusa')+' · '+pieceLabel(cp.total)+(ctx.temporary?.(at)?' · Temporaneo':''),'ship','restore'):''
 }).join('')+
 '<div class="ticketGap">Oppure entra con un codice</div>'+
 '<form id="joinForm"><input aria-label="Codice stanza" id="invite" type="text" inputmode="text" autocapitalize="characters" autocorrect="off" autocomplete="off" spellcheck="false" maxlength="6" placeholder="ABC123" value="'+code+'"><button class="passButton" type="submit">Entra '+icon('arrow',18)+'</button></form><small id="inviteHelp" role="status"></small>'
}
export function wireInvitation(start){
 const input=$('#invite')
 input.oninput=()=>{
  input.value=input.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6)
  $('#inviteHelp').textContent=''
 }
 $('#joinForm').onsubmit=e=>{
  e.preventDefault()
  const code=input.value.trim().toUpperCase()
  if(!CODE_PATTERN.test(code)){
   $('#inviteHelp').textContent='Servono 6 caratteri. Niente I, O, 0 e 1.'
   input.focus()
   return
  }
  input.blur()
  start(code)
 }
}
export function ticket(n){
 return invitation(n,control('invite','Invita','group'))
}
export async function invite(n,toast){
 const link=n.link
 if(navigator.share){
  try{await navigator.share({title:'P.I.T.I.O',text:'Entra nella mia stanza · '+n.code,url:link});return}
  catch(err){if(err.name==='AbortError')return}
 }
 try{await navigator.clipboard.writeText(link);toast('Link copiato · '+n.code)}
 catch{
  const field=$('.copyField')
  if(field){field.hidden=false;field.focus();field.select()}
  else toast('Codice stanza · '+n.code)
 }
}
export function waiting(n){
 if(!n?.code||n.mode==='joining'||n.offline){
  return heading(n?.offline?'Riconnessione':'Imbarco…')+'<p>'+(
   n?.offline?'Il tuo posto resta riservato per 90 secondi.':'Collegamento alla nave in corso.')+'</p>'+
   control('home','Torna al titolo','back')
 }
 const selected=n.peers.find(p=>p.id===n.id)?.hero||'giuseppe'
 const cards=HEROES.map(id=>{
  const peer=n.peers.find(p=>p.hero===id)
  const me=id===selected
  return button('choose:'+id,face(id)+'<b>'+names[id]+'</b><small>'+
   (me?'Tu':peer?!peer.online?'Offline':peer.id===n.host?'Caposquadra':'A bordo':'Disponibile')+'</small>',
   'seat'+(me?' me':''),(me||peer?'disabled ':'')+'aria-pressed="'+me+'"')
 }).join('')
 return cross('home')+'<section class="boarding">'+heading('Sala d’imbarco')+ticket(n)+
 '<div class="lobbyHint">'+icon(cast[selected][3],25)+'<div><b>'+cast[selected][1]+'</b><p>'+cast[selected][2]+'</p></div></div></section>'+
 '<section class="manifest"><strong>Scegli il personaggio <span>'+n.count+' / 4</span></strong><div class="berths">'+cards+'</div>'+
 (n.leader?button('departGroup',icon('play',18)+(n.count<2?'Serve un altro giocatore':n.game.save?'Riprendi da '+(n.game.save.time===LINOSA?'Linosa':'Lampedusa'):'Inizia il viaggio'),'passButton strong',n.count<2?'disabled':''):
 '<div class="awaiting">Parte '+names[n.peers.find(m=>m.id===n.host)?.hero||'giuseppe']+' quando siete pronti</div>')+'</section>'
}
const skillName=id=>id==='giuseppe'?'Condividi radar':id==='kate'?'Posa esca':id==='barbara'?'Seduzione':'Bitcoin'
function assistButton(g,id){
 const status=g.supportStatus?.(id)
 if(status==null)return ''
 const label=status||skillName(id)
 return button('support:'+id,icon(cast[id][3],18)+'<span>'+label+'</span>','assistCmd',
  'data-assist="'+id+'" aria-label="Chiedi a '+names[id]+' • '+label+'"'+(status?' disabled':''))
}
export function updateAssist(g){
 for(const el of document.querySelectorAll('[data-assist]')){
  const id=el.dataset.assist,reason=g.supportStatus(id)??'Non disponibile'
  const text=reason||skillName(id),label=el.querySelector('span')
  if(label.textContent===text)continue
  label.textContent=text
  el.disabled=!!reason
  el.setAttribute('aria-label','Chiedi a '+names[id]+' • '+text)
 }
}
export function teamCards(g){
 const s=g.s,n=g.net
 return '<div class="team-grid">'+s.heroes.map(h=>{
  const me=h===g.player,human=g.occupied?.(h.id),parked=g.parked?.has(h.id)
  const status=h.held?'<span data-live="'+h.id+'">Fermo · '+Math.ceil(h.held)+' s</span>':h.mission?'In ricerca':me?'Tu':parked?'Offline':human?'Online':'Compagno'
  return '<article class="crewRow '+(me?'isMe':'')+'">'+button('call:'+h.id,
   face(h.id,true)+'<span><b>'+names[h.id]+' <i>'+status+'</i></b><small>'+cast[h.id][1]+' · '+levels[h.level].name+'</small></span>'+
   '<strong>'+icon('piece',15)+g.contribution(h.id)+'</strong>'+icon(me?'check':human?'radar':'phone',16),'crewMain',me||parked?'disabled':'')+
   '<p>'+cast[h.id][2]+'</p><div class="crewTools">'+assistButton(g,h.id)+
   (!me&&!parked&&human&&!h.held&&!h.busy&&!g.player.held?control('swap:'+h.id,'Proponi cambio','group','scout'):'')+
   (!g.player.held&&!me&&!human&&(h.mission||g.canScout(h.id))?
    control((h.mission?'recall:':'scout:')+h.id,h.mission?'Richiama':'Manda a cercare','eye','scout'):'')+'</div></article>'
 }).join('')+'</div>'+(n?ticket(n):'')
}
const prompts={
 linosa:'Andiamo a Linosa?',lampedusa:'Sbarchiamo a Lampedusa?',fine:'Chiudiamo il mercato?',pausa:'Pausa per tutti?',
 turno:'Al prossimo turno?',contratto:'Al prossimo contratto?',ricarica:'Ricarichiamo i poteri?',
}
export function swapParticipant(n){
 const r=n?.swap
 return !!r&&(r.to===n.id||r.from===n.id)
}
export function teamBanner(n){
 const vote=$('#teamVote')
 const locked=!!(n&&(n.paused||n.offline)&&!['lobby','joining'].includes(n.mode))
 if(document.body.classList.contains('waitingForTeam')!==locked){
  document.body.classList.toggle('waitingForTeam',locked)
  for(const id of ['#screen','#hud','#overlay','#puzzle','#tools'])$(id).inert=locked
 }

 if(!n||n.mode==='lobby'||n.mode==='joining'){vote.hidden=true;return}
 const v=n.vote,r=n.swap
 const involved=swapParticipant(n)
 vote.hidden=!n.offline&&!n.paused&&!v&&!involved
 if(vote.hidden)return
 if(n.offline)vote.innerHTML='<b>Riconnessione in corso…</b>'+button('home','Esci')
 else if(n.paused)vote.innerHTML='<b>Squadra in pausa</b>'+button('resumeGroup','Riprendi')
 else if(involved){
  const sender=r.from===n.id
  const other=names[n.peers.find(p=>p.id===(sender?r.to:r.from))?.hero]
  vote.innerHTML='<div><b>'+(sender?'Chiamata a '+other:other+' ti propone lo scambio')+'</b><small>Ruoli · <time>'+r.remaining+'</time> s</small></div>'+
   (sender?button('swapNo','Annulla'):button('swapNo','No')+button('swapYes','Accetta','agree'))
 }else if(v){
  vote.innerHTML='<div><b>'+prompts[v.kind]+'</b><small>Voti '+v.yes.length+'/'+n.count+' · <time>'+v.remaining+'</time> s</small></div>'+
   (v.yes.includes(n.id)?button('voteNo','Annulla'):button('voteNo','No')+button('voteYes','Sì','agree'))
 }
}
