import './trade.css'
import {icon} from './icons.js'
import {PRICE_MIN, PRICE_MAX} from './game.js'
import {marketOffer, marketStats, marketTime, potential, lastRescue} from './market.js'
import {clientLine,requestLine} from './market-characters.js'
import {marketPortrait} from './market-portraits.js'
import {sound} from './audio.js'
import {hearCustomer} from './dialogue.js'
import {names} from './world.js'

const pad=n=>String(n).padStart(2,'0')
const timer=n=>pad(Math.floor(n/60))+':'+pad(n%60)
const signed=n=>n>0?'+'+n:String(n)
const logo='<span class="fumLogo">fum<span>.io</span></span>'
const clientName=(g,id)=>g.clients.find(b=>b.id===id)?.label||'Cliente'
const earned=(g,slot)=>!!g.s.deals?.some(d=>d.slot===slot&&d.extra)

function header(g,t,changed=false,board=false){
 return `<header class="fumHead">${logo}
  <div class="fumRound"><b>Giro ${pad(t.slot+1)} / 12</b>
   <span role="status">${changed?'Nuove offerte':t.title}</span></div>
  <span class="fumTime${t.seconds<=10?' urgent':''}" data-seconds="${t.seconds}" aria-label="Tempo al cambio di giro">${icon('clock',15)}<time>${timer(t.seconds)}</time></span>
  <div class="fumTrack" aria-hidden="true">${Array.from({length:12},(_,i)=>{
   const state=i===t.slot?'now':i<t.slot?'past':''
   return '<i class="'+state+(earned(g,i)?' won':'')+'"></i>'
  }).join('')}</div>
  ${board?`<div class="fumBalances">
   <span>Pezzi<b>${g.stock}<small> × 30 pt</small></b></span><span>Incasso<b>${g.s.cash} G</b></span>
   <span>Chiusura<b data-left>${timer(t.remaining)}</b></span>
  </div>`:''}
 </header>`
}

function receipts(g){
 const {deals=[],cash}=g.s
 if(!deals?.length)return ''
 const sales=[...deals].reverse(),hasExtra=sales.some(d=>d.extra)
 const byHero=Object.entries(names).map(([id,name])=>{
  const personal=sales.filter(d=>d.hero===id)
  const count=personal.length
  const sum=personal.reduce((n,d)=>n+Number(d.price)+Number(d.bonus||0)+Number(d.extra||0),0)
  return `<li><span>${name}</span> <b>${sum} G</b><small>${count} pz</small></li>`
 }).join('')
 const label=d=>Object.hasOwn(names,d.hero)?names[d.hero]:'—'
 return `<section class="fumReceipts" aria-label="Registro delle vendite">
  <h3>Vendite <span>${cash} G</span></h3>
  <ul>${byHero}</ul>
  <table><thead><tr><th>Giro</th><th>Chi</th><th>Cliente</th><th>Prezzo</th><th>Bonus</th>${hasExtra?'<th>Extra</th>':''}</tr></thead>
  <tbody>${sales.map(d=>`<tr><td>${pad(Number(d.slot)+1)}</td><td>${label(d)}</td>
   <td>${clientName(g,d.buyer)}</td><td>${Number(d.price)} G</td><td>${d.bonus?'+'+Number(d.bonus):'—'}</td>
   ${hasExtra?`<td class="${d.from?'fumReferred':''}">${d.extra?'+'+Number(d.extra):'—'}</td>`:''}</tr>`).join('')}</tbody></table>
 </section>`
}

function medals(g){
 const {badges,best,gain,negotiated,extra,referrals}=marketStats(g)
 return `<details class="fumMedals">
  <summary>Traguardi${g.s.deals?.length?' e vendite':' '+badges.filter(b=>b.done).length+'/4'} <b>${signed(gain)} pt<span> netti</span></b></summary>
  ${receipts(g)}
  ${extra?`<div class="won">${icon('star',15)} Extra +${extra} G inclusi · Passaparola × ${referrals}</div>`:''}
  <div>Prezzo migliore · ${best} G　Dopo rilancio · ${negotiated}</div>
  ${g.contract?'<div>Ogni pezzo tenuto vale 30 pt. Il cliente torna dopo 80 s. Le stime escludono i premi.</div><div>Per l’extra fai l’ultima proposta con il compagno indicato. Dopo il contratto puoi usare un secondo pezzo per il Passaparola, fino a fine giro.</div>':''}
  ${badges.map(b=>`<div class="${b.done?'won':''}">${icon(b.done?'check':'star',15)}<span><b>${b.label}</b> · ${b.goal}</span></div>`).join('')}
 </details>`
}

export function marketResult(g){
 return `<div class="fumResult">${medals(g)}</div>`
}

function listing(g,client,lost){
 const o=marketOffer(g,client.id), next=o.forecast
 const direction=next==null?'':next>o.floor?'up':next<o.floor?'down':''
 const pass=o.request?.from,target=o.bonus&&!lost
 return `<div class="fumLine${target?' target':pass?' referred':''}">
  <b>${marketPortrait(client.id)}<span>${client.label}</span>${target?icon('star',15):pass?icon('arrow',15):''}</b>
  <span data-wait="${client.id}" ${o.wait?'':'hidden'}>${icon('clock',14)}<time>${timer(o.wait)}</time></span>
  <b ${o.wait?'hidden':''}>${o.floor} G</b>
  <span class="${direction}">${next==null?'—':(direction==='up'?'↗ ':direction==='down'?'↘ ':'')+next+' G'}</span>
 </div>`
}

// I secondi residui cambiano spesso. Ricostruisci l'elenco solo quando cambiano le offerte.
function boardKey(g,t){
 const {s}=g
 return [t.slot,s.sold,s.order?.id,s.active,roleKey(g),...g.clients.map(c=>{
  const b=s.buyers[c.id]
  return (b?.attempts||0)+(b?.ready>s.time?'w':'')
 })].join('.')
}

function roleKey(g){
 return Object.keys(names).map(id=>g.s.heroes?.some(h=>h.id===id&&h.held)?'h':g.parked?.has(id)?'x':g.occupied?.(id)?'o':'-').join('')
}

function requestCard(g,o,board=false){
 const {hero,extra,need,from}=o.request
 const playing=g.player.id===hero,held=g.s.heroes?.some(h=>h.id===hero&&h.held)
 const away=held||g.parked?.has(hero)
 const notify=g.occupied?.(hero)
 const action=playing||away?'':notify?'Avvisa ':'Chiama '
 const who=action+names[hero]+(held?' in fermo':away?' offline':'')
 const command=notify?'marketAlert:'+o.id+'.'+o.slot+'.'+hero:'call:'+hero
 const attr=!playing&&!away?'data-do="'+command+'"':!board&&playing&&need?'data-push="'+o.max+'"':''
 const tag=attr?'button':'div'
 const pass=board&&from
 const title=pass?clientName(g,o.id):who
 const hint=pass?who:requestLine(o)
 return `<${tag} ${attr} class="fumRequest${from?' fumPass':''}" data-hero="${hero}">
  <img src="/portraits/${hero}.webp" width="48" height="51" alt="" draggable="false">
  <span><b>${title}</b><small>${hint}</small></span>
  <span class="fumPrize">${pass?'<small>Passaparola</small>':''}+${extra} G${!playing&&!away?icon('phone',16):!board&&playing&&need?'<small>Prova '+o.max+' G</small>':''}</span>
 </${tag}>`
}

export function marketView(g,changed=false){
 if(!g.contract)return `<div class="fumClosed">${logo}<h2>Fuori zona</h2>
  <p>Recupera almeno 8 pezzi e sbarca a Lampedusa. In piazza Brignone avrai 12 minuti per contrattare.</p>
  <b>${icon('piece',20)} ${g.stock} / 15 pezzi</b></div>`
 const c=g.contract, t=marketTime(g),next=g.nextBreak?.kind==='contratto'
 const pick=marketOffer(g,c.pass?.id||c.id)
 // Un prezzo sotto la soglia oppure un rifiuto negli ultimi 25 secondi
 // possono tenere il cliente occupato fino al prossimo contratto.
 const lost=!c.done&&g.s.buyers[c.id]?.ready>=c.until
 const status=c.done?'Contratto chiuso':lost?'Contratto sfumato':'Contratto del giro'
 const hint=lost?'Puoi ancora trattare con gli altri clienti.':'Raggiungi un cliente in verde. Ogni pezzo tenuto vale 30 pt.'
 return `<div data-board="${boardKey(g,t)}" data-slot="${t.slot}">
  ${header(g,t,changed,true)}
  <div class="fumSplit">
   <div class="fumSummary">
    <div class="fumDeal${c.done?' won':lost?' lost':''}">
     <div><small>${status}</small>
      <b>${clientName(g,c.id)}${c.done||lost?'':' <span>· da '+c.min+' G</span>'}</b></div>
     <strong>${c.done?icon('check',19):''}+${c.bonus} G</strong>
    </div>
    ${pick?.request?requestCard(g,pick,true):next?'':'<p>'+hint+'</p>'}
    ${next?`<button class="fumNext" data-do="waitUntil:${c.until}">${icon('play',17)} Prossimo contratto</button>`:''}
    ${medals(g)}
   </div>
   <div class="fumList">
    <div class="fumLine labels"><span>Cliente</span><span>Offre</span><span>Prossimo <span>giro</span></span></div>
    ${g.clients.map(c=>listing(g,c,lost)).join('')}
   </div>
   <div class="fumActions">
    <button data-do="map">${icon('map',18)} Mappa</button>
    <button data-do="confirmFinish">${icon('check',18)} Termina</button>
   </div>
  </div>
 </div>`
}

function changedOffer(g,id,changed=false,back=false){
 const o=marketOffer(g,id)
 const sold=o.wait>25||g.s.deals?.some(d=>d.buyer===id&&d.slot===g.s.buyers[id]?.slot)
 const title=changed?'Giro cambiato':o.wait?sold?'Cliente occupato':'Offerta respinta':back?'Cliente disponibile':'Offerta cambiata'
 const text=o.wait?sold?'Ha appena comprato un pezzo. Puoi cambiare cliente o aspettare qui.':
  '«'+clientLine(id,'rejected')+'» Puoi tornare fra poco.':'Ora offre '+o.floor+' G. Controlla la proposta prima di confermare.'
 return `<div data-renew="${id}" data-slot="${o.slot}" data-current="${o.quote}" ${o.wait?'data-busy':''}>
  ${header(g,marketTime(g),changed)}
  <div class="fumClosed fumRenew" role="status">${marketPortrait(id)}
   <div><h2>${title}</h2><p>${clientName(g,id)} · ${text}</p></div>
   <button class="fumSubmit" data-refresh ${o.wait?'disabled':''}>${o.wait?'Attendi '+timer(o.wait):'Rivedi la proposta'}</button>
  </div>
 </div>`
}

function priceTicket(g,o){
 const from=o.request?.from
 const right=o.bonus?`<small>Da ${o.goal} G</small><strong>+${o.bonus} G</strong>`:
  from?`<small>Passaparola</small><b>Da ${clientName(g,from)}</b>`:
  o.forecast==null?'<small>Se lo tieni</small><b>30 pt</b>':
  `<small>Stima giro ${pad(o.slot+2)}</small><b>${o.forecast} G</b>`
 return `<div class="fumDeal${from?' fumIntro':''}" role="status" ${o.counter?'data-counter':''}>
  <div><small>${o.counter?'Controfferta':'Offerta sicura'}</small><b>${o.floor} G</b></div>
  <div>${right}</div>
 </div>`
}

function stockLabel(g,o){
 const remaining=11-o.slot
 const message=g.stock===1?'Ultimo pezzo, poi si chiude':g.stock===3&&g.s.cash>=300?'Doppio bottino a rischio':
  !o.request?.from&&potential(o,o.floor).points<0?'Se lo tieni vale 30 pt':
  remaining&&(o.request?.from||g.stock<=remaining)?'Dopo · '+(g.stock-1)+' pz per '+remaining+(remaining===1?' giro':' giri'):''
 return `<label for="price">1 pezzo · Scorta <span data-stock>${g.stock}</span>${message?`<small>${message}</small>`:''}</label>`
}

function advice(g,o){
 const hint=o.missed?'Extra sfumato. '+(o.bonus?'Il contratto resta valido.':'Puoi ancora vendere il pezzo.'):
  o.round===o.rounds?'Se rifiuta, dovrai aspettare 25 s.':'Oltre il limite, il cliente si ferma per 25 s.'
 return `<div class="fumAdvice" data-roles="${roleKey(g)}" data-seller="${g.player.id}" data-request="${encodeURIComponent(JSON.stringify(o.request))}">
  ${o.request?requestCard(g,o):`<p>${hint}</p>`}
 </div>`
}

export function buyerView(g,id){
 const o=marketOffer(g,id)
 if(!o)return '<div class="fumClosed">Cliente assente</div>'
 if(o.wait)return changedOffer(g,id)
 const left=o.rounds-o.round
 return `<div data-buyer="${o.id}" data-slot="${o.slot}">
  ${header(g,marketTime(g))}
  <div class="fumSplit">
   <div class="fumClient">
    <div class="fumName">
     ${marketPortrait(id)}
     <div><h2>${clientName(g,id)}</h2><span>${o.profile}</span></div>
     <q>${clientLine(id,o.round,o.request?.again)}</q>
    </div>
    ${priceTicket(g,o)}
    <div class="fumTerms"><b>${left?left===1?'1 rilancio':'2 rilanci':'Ultima<i> proposta</i>'} · limite ${o.max} G</b>
     ${o.margin?`<span aria-label="Ulefone, margine ${o.margin}">${icon('thermal',16)}<i>Margine</i> ${o.margin}</span>`:''}
    </div>
    ${advice(g,o)}
   </div>
   <div class="fumBid">
    <div class="fumAsk">${stockLabel(g,o)}<output id="offer" for="price">${o.floor} G</output></div>
    <div class="fumDial">
     <button data-delta="-1" aria-label="Togli un gettone">−</button>
     <span class="fumRail"><input id="price" type="range" min="${PRICE_MIN}" max="${PRICE_MAX}" step="1" value="${o.floor}"
      data-quote="${o.quote}" data-floor="${o.floor}" data-max="${o.max}" data-goal="${o.goal}" data-bonus="${o.bonus}" data-rounds="${left}"></span>
     <button data-delta="1" aria-label="Aggiungi un gettone">+</button>
    </div>
    <div class="fumPicks">
     <button data-bid="${o.floor}">Sicuro · ${o.floor} G</button>
     <button data-bid="${o.raise}">${left?'Rilancia':'Rischia'} · ${o.raise} G</button>
    </div>
    <div class="fumOutcome" aria-live="polite"><b></b><span></span></div>
    <button data-do="trade" class="fumSubmit">Accetta</button>
   </div>
  </div>
 </div>`
}

export function bindTrade(host,g){
 const price=host.querySelector('#price')
 if(!price)return
 const bid=price.closest('.fumBid')
 const {floor,max,goal,bonus,rounds}=price.dataset
 const info=host.querySelector('.fumAdvice')
 const request=JSON.parse(decodeURIComponent(info.dataset.request))
 const offer={bonus:+bonus,goal:+goal,request}
 const rail=price.parentElement
 const pos=n=>(n-PRICE_MIN)/(PRICE_MAX-PRICE_MIN)*100+'%'
 rail.style.setProperty('--floor',pos(floor))
 rail.style.setProperty('--limit',pos(max))
 const result=bid.querySelector('.fumOutcome')
 const submit=bid.querySelector('[data-do="trade"]')
 function update(){
  const n=Number(price.value)
  const {income,points,extra}=potential(offer,n,info.dataset.seller)
  const refused=n>+max, safe=n<=+floor
  const push=n===+max&&+rounds
  bid.querySelector('#offer').textContent=n+' G'
  rail.style.setProperty('--pos',pos(n))
  rail.dataset.level=refused?'stop':safe?'safe':'risk'
  info.classList.toggle('matched',extra>0&&!push)
  result.dataset.risk=refused?'stop':points<0?'loss':safe?'ok':'risk'
  result.querySelector('b').textContent=refused?'Rifiuto certo':n<+goal?'Niente bonus':
   points<0?'In perdita':points===0?'In pari':n<+floor?'Sotto offerta':safe?'Incasso':
   push?'Controfferta':extra?'Se accetta':+rounds?'Trattativa':'Ultima chance'
  result.querySelector('span').textContent=refused?'Attesa 25 s':push?
   request?.need===0?'Perdi l’extra':'Tieni il pezzo':income+' G · '+signed(points)+' pt netti'
  price.setAttribute('aria-valuetext',n+' gettoni'+(extra&&!push?', extra '+extra+' se accetta':''))
  const rescue=g&&lastRescue(g)
  submit.disabled=!!rescue
  submit.textContent=rescue||(n===+floor?'Accetta':n<+floor?'Vendi a':'Proponi')+' '+n+' G'
  for(const button of host.querySelectorAll('[data-bid],[data-push]'))button.setAttribute('aria-pressed',String(n===Number(button.dataset.bid??button.dataset.push)))
 }
 // Il dito può attraversare decine di valori. Un solo riscontro al rilascio
 // o al tocco di un tasto, mai durante gli aggiornamenti di squadra.
 function feedback(){
  sound.play(+price.value>+max?'miss':info.classList.contains('matched')?'paired':'tick')
 }
 price.oninput=update
 price.onchange=feedback
 for(const button of host.querySelectorAll('[data-bid],[data-delta],[data-push]'))button.onclick=()=>{
  price.value=button.dataset.bid??button.dataset.push??(Number(price.value)+Number(button.dataset.delta))
  update()
  feedback()
 }
 update()
}

function updateClock(root,t){
 const clock=root.querySelector('.fumTime')
 if(+clock.dataset.seconds===t.seconds)return false
 clock.dataset.seconds=t.seconds
 clock.classList.toggle('urgent',t.seconds<=10)
 clock.querySelector('time').textContent=timer(t.seconds)
 const remaining=root.querySelector('[data-left]')
 if(remaining)remaining.textContent=timer(t.remaining)
 return true
}

// In cooperativa il tempo scorre anche con fum.io aperta. Mantieni il prezzo
// scelto durante il trascinamento se un compagno vende a un altro cliente.
export function syncTrade(host,g){
 const root=host.querySelector('[data-board],[data-buyer],[data-renew]')
 if(!root||!g.contract)return
 const t=marketTime(g),changed=t.slot!==+root.dataset.slot
 if(root.dataset.board){
  if(root.dataset.board!==boardKey(g,t)){
   const expanded=root.querySelector('details').open,panel=root.closest('.panel')
   const top=panel?.scrollTop
   root.outerHTML=marketView(g,changed)
   host.querySelector('details').open=expanded
   if(top)panel.scrollTop=top
   return
  }
  if(!updateClock(root,t))return
  for(const node of root.querySelectorAll('[data-wait]')){
   const wait=Math.max(0,Math.ceil((g.s.buyers[node.dataset.wait]?.ready||0)-g.s.time))
   node.hidden=!wait
   node.nextElementSibling.hidden=!!wait
   if(wait&&node.querySelector('time').textContent!==timer(wait))node.querySelector('time').textContent=timer(wait)
  }
  return
 }
 const id=root.dataset.buyer||root.dataset.renew
 const o=marketOffer(g,id)
 if(!o)return
 const back=root.hasAttribute('data-busy')&&!o.wait
 const stale=root.dataset.buyer?o.quote!==root.querySelector('#price').dataset.quote:
  o.quote!==root.dataset.current||root.hasAttribute('data-busy')!==!!o.wait
 if(changed||stale){
  root.outerHTML=changedOffer(g,id,changed,back)
  return syncTrade(host,g)
 }
 updateClock(root,t)
 const stock=root.querySelector('[data-stock]'),info=root.querySelector('.fumAdvice')
 if(stock&&(+stock.textContent!==g.stock||info.dataset.roles!==roleKey(g)||info.dataset.seller!==g.player.id)){
  // Un compagno può aprire il Passaparola mentre stiamo trascinando.
  // Cambiano il premio e l’anteprima, non il prezzo né il suo elemento DOM.
  stock.closest('label').outerHTML=stockLabel(g,o)
  root.querySelector('.fumTrack .now').classList.toggle('won',earned(g,t.slot))
  root.querySelector('.fumName q').textContent=clientLine(id,o.round,o.request?.again)
  if(o.request?.from)root.querySelector('.fumDeal').outerHTML=priceTicket(g,o)
  info.outerHTML=advice(g,o)
  bindTrade(host,g)
 }
 const send=root.querySelector('[data-do="trade"]')
 const rescue=lastRescue(g)
 if(send&&(send.disabled!==!!rescue||rescue&&send.textContent!==rescue))bindTrade(host,g)
 const refresh=root.querySelector('[data-refresh]')
 if(!refresh)return
 const text=o.wait?'Attendi '+timer(o.wait):'Rivedi la proposta'
 if(refresh.textContent!==text)refresh.textContent=text
 refresh.disabled=!!o.wait
 refresh.onclick=event=>{
  root.outerHTML=buyerView(g,id)
  bindTrade(host,g)
  // La nuova battuta parte su “Rivedi la proposta”, mai dal tick di rete.
  if(event.isTrusted)hearCustomer(g,id)
 }
}
