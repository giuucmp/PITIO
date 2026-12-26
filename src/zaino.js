import {icon} from './icons.js'
import {levels,names,objects,pieceLabel,posters} from './world.js'

// Il numero è quello del ritrovamento, non quello del nascondiglio.
// Anche un compagno in ricerca scrive il suo nome in foundBy. Il salvataggio
// non conserva chi lo controllava e gli scali più vecchi non hanno i nomi.
export function diary(s){
 const counts=Object.fromEntries(Object.keys(names).map(id=>[id,0]))
 const sold=new Set(Array.isArray(s.deals)?s.deals.map(d=>d?.piece):[])
 let missing=0
 const entries=s.pieces.map((id,i)=>{
  const hero=s.foundBy?.[id],known=typeof hero==='string'&&Object.hasOwn(names,hero)
  if(known)counts[hero]++
  else missing++
  const item=objects[id]?.type==='piece'?objects[id]:null
  return {number:i+1,who:known?names[hero]:null,place:item?.label,deck:levels[item?.level]?.name,sold:sold.has(id)}
 })
 return {entries,counts,missing}
}

function contents(g,gear){
 const s=g.s,{entries,counts,missing}=diary(s)
 const arts=s.arts.filter(id=>typeof id==='string'&&Object.hasOwn(posters,id))
 const n=entries.length
 const hint=missing?missing+(missing===1?' recupero senza nome':' recuperi senza nome')+' nel salvataggio.':
  s.phase==='market'?'La scorta cala con le vendite. I recuperi restano nel diario.':
  n===15?'Tutti i pezzi sono a bordo.':
  n?'Contano anche i pezzi trovati dai compagni in ricerca.':'I compagni liberi possono cercare sul tuo ponte.'
 const salesKnown=Number.isSafeInteger(s.sold)&&s.sold>=0&&s.sold<=n
 const fields={
  total:n,stock:salesKnown?pieceLabel(g.stock):'–',sold:salesKnown?s.sold:'–',
  cash:Number.isSafeInteger(s.cash)?s.cash:'–',gear,notes:s.notes.length,arts:arts.length,hint,
  last:entries.at(-1)?.who||''
 }
 for(const [id,count] of Object.entries(counts))fields[id]=missing&&!count?'–':count
 return {entries,arts,fields}
}

const field=(key,values)=>'<span data-z="'+key+'">'+values[key]+'</span>'
function portraits(values){
 return Object.entries(names).map(([id,name])=>
  '<li><img src="/portraits/'+id+'.webp" width="300" height="320" alt="" draggable="false">'+
  '<span>'+name+'</span> <b>'+field(id,values)+'</b></li>').join('')
}
function picture(id){
 const [file,name]=posters[id]
 return '<button data-do="art:'+id+'" title="'+name+'" aria-label="'+name+'">'+
  '<img src="/art/'+file+'-cornice.webp" alt="" draggable="false"></button>'
}
function logRow(r){
 return '<li value="'+r.number+'"><span class="zNumber">'+String(r.number).padStart(2,'0')+'</span>'+
  '<b>'+(r.who||'Non registrato')+'</b>'+
  '<span class="zPlace">'+(r.place||'Luogo non registrato')+'<small>'+(r.deck||'Ponte non registrato')+
  (r.sold?'<em>Venduto</em>':'')+'</small></span></li>'
}
const stamp=`<svg class="zStamp" viewBox="0 0 170 88" aria-hidden="true">
 <circle cx="85" cy="45" r="37" fill="none" stroke="currentColor" stroke-width="2"/>
 <circle cx="85" cy="45" r="32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 3"/>
 <path d="M68 58 61 43l24-8 24 8-7 15-17 5zM67 40V29h36v11l-18-6zM78 28v-6h14v6z" fill="currentColor"/>
 <path stroke="currentColor" fill="none" stroke-width="2.5" d="M58 62q7-4 14 0t14 0 14 0 14 0M16 40h39m-47 6h44m-27 6h29m61-12h39m-36 6h44m-46 6h29"/>
 <path fill="none" stroke="#f8ebd1" stroke-width="2" d="M74 33h5m4 0h5m4 0h5M85 40v19"/>
</svg>`

export function zainoMarkup(g,gear){
 const {entries,arts,fields}=contents(g,gear),value=k=>field(k,fields)
 return `<header class="zTitle">
  <h2>Zaino</h2><div class="zTotal">Recuperi squadra <b>${value('total')} / 15</b></div>
 </header>
 <div class="zKit" role="region" tabindex="0" aria-label="Inventario di squadra">
  <ul class="zCrew" aria-label="Pezzi per personaggio">${portraits(fields)}</ul>
  <div class="zCargo">
   <div class="row"><span><span class="zStock">Scorta di </span>Fumo</span><strong>${value('stock')}</strong></div>
   <div>Venduti<strong>${value('sold')}</strong></div>
   <div>Gettoni<strong>${value('cash')}</strong></div>
  </div>
  <section class="zGear"><h3>Attrezzatura</h3><p>${value('gear')}</p></section>
  <div class="zShelf">
   <h3>Quadri <b>${value('arts')} / 4</b></h3>
   <button data-do="notes">${icon('book',18)} Indizi <b>${value('notes')} / 8</b></button>
   <div class="zFrames">${arts.map(picture).join('')}</div>
  </div>
 </div>
 <section class="zDiary">
  <h3>${icon('anchor',21)} Diario dei recuperi <span class="zLatest">Ultimo pezzo <b>${value('last')}</b></span></h3>
  <div class="zPaper" role="region" tabindex="0" aria-label="Ritrovamenti dal più recente">
   <ol reversed aria-live="polite" aria-relevant="additions">${entries.map(logRow).reverse().join('')}</ol>
   <div class="zEmpty">${stamp}<b>Nessun pezzo recuperato</b><p>Qui vedrai chi ha trovato ogni pezzo e su quale ponte.</p></div>
  </div>
  <div class="zHint">${value('hint')}${g.s.phase==='ship'?'<button data-do="crew">'+icon('group',17)+' Chiama</button>':''}</div>
 </section>`
}

// I pacchetti online possono contenere anche solo il cambio di una missione.
// Si aggiornano i dati e si conservano i pulsanti, il focus e la riga letta.
export function updateZaino(panel,g,gear){
 const {entries,arts,fields}=contents(g,gear)
 const paper=panel.querySelector('.zPaper'),list=paper.querySelector('ol')
 const top=paper.scrollTop>0?paper.getBoundingClientRect().top:null
 const anchor=top!=null&&[...list.children].find(row=>row.getBoundingClientRect().top>=top-.5)
 const before=anchor&&anchor.getBoundingClientRect().top-top
 for(const node of panel.querySelectorAll('[data-z]')){
  const text=String(fields[node.dataset.z])
  if(node.textContent!==text)node.textContent=text
 }
 const frames=panel.querySelector('.zFrames')
 for(const button of [...frames.children]){
  if(!arts.includes(button.dataset.do.slice(4)))button.remove()
 }
 for(const id of arts){
  if(!frames.querySelector('[data-do="art:'+id+'"]'))frames.insertAdjacentHTML('beforeend',picture(id))
 }
 for(const row of [...list.children]){
  if(row.value>entries.length)row.remove()
 }
 for(const entry of entries){
  const row=list.children[list.children.length-entry.number]
  const markup=logRow(entry)
  if(!row)list.insertAdjacentHTML('afterbegin',markup)
  else if(row.outerHTML!==markup)row.outerHTML=markup
 }
 if(!anchor)return
 const row=list.children[list.children.length-anchor.value]
 const delta=row?row.getBoundingClientRect().top-paper.getBoundingClientRect().top-before:0
 if(Math.abs(delta)>.5)paper.scrollTop+=delta
}
