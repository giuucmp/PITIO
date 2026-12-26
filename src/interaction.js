import {cast,names} from './world.js'

const clues={
 chiave:'Tra le cuccette di poppa, oltre il corridoio.',
 badge:'Nel garage, sotto il furgone di poppa. Porta la chiave.',
 scala:'Nel garage, vicino al container di prua.'
}

export function needsPuzzle(item){
 return item?.type==='piece'&&/^p(?:[4-9]|1[0-2])$/.test(item.id)
}

// Un solo criterio per il testo dell'azione, l'apertura dei sigilli e la
// verifica sul server. L'interfaccia può risolvere un requisito per tocco.
export function describeAction(game,item,linosa){
 const {s,player:p}=game
 if(s.hidden)return {kind:'exit',label:'Esci dal riparo'}
 if(!item)return {kind:'none',label:''}
 const {hero,need,label,type,id}=item
 if(game.locks?.has(id))return {kind:'busy',label:'Sigillo occupato',hint:'Lo sta aprendo un compagno'}
 if(item.after&&s.time<linosa)return {kind:'later',label:'Si apre a Linosa',hint:'Cerca i dieci pacchi già disponibili'}
 if(need&&!s.gear.includes(need)){
  const gear=game.gear.get(need)||need
  return {kind:'gear',label:'Serve '+gear.toLowerCase(),hint:clues[need]||item.hint||'Cerca indizi a bordo',need}
 }
 if(hero&&p.id!==hero){
  if(game.parked?.has(hero))return {kind:'parked',label:names[hero]+' è offline',hint:'Posto riservato per 90 secondi'}
  const human=game.occupied?.(hero)
  return {kind:human?'request':'call',label:(human?'Avvisa ':'Chiama ')+names[hero],hint:cast[hero][1]+' · '+label,hero}
 }
 if(hero&&p.fx<=0){
  if(p.cd>0)return {kind:'cooldown',label:cast[hero][1]+' fra '+Math.ceil(p.cd)+' s',hint:label}
  return {kind:'power',label:'Usa '+cast[hero][1],hint:label}
 }
 if(item.dark&&!s.light&&!(p.id==='giuseppe'&&p.fx>0))return {kind:'light',label:'Accendi la torcia',hint:'Oppure usa gli infrarossi'}
 if(type==='piece')return {kind:needsPuzzle(item)?'seal':'take',label,
  hint:needsPuzzle(item)?'Apri il sigillo':'Recupera il pezzo'}
 if(type==='buyer'){
  const wait=game.offer(id).wait
  return wait?{kind:'wait',label:label+' · '+wait+' s'}:{kind:'buyer',label:'Tratta con '+label}
 }
 return {kind:type==='gear'?'equip':type,label}
}
// Le coordinate dei giocatori viaggiano in centimetri. Usiamo quella
// precisione per il raggio d'azione; la visibilità segue la geometria reale.
export function reachDistance(p,t){
 return Math.hypot((Math.round(p.x*100)-t.x*100),(Math.round(p.z*100)-t.z*100))/100
}

export function approach(game){
 if(!game.playing)return []
 const {s,player:p}=game,nav=game.nav[p.level]
 const choices=[]
 for(const item of game.levels[p.level].items){
  if(item.type==='wc'&&s.wc)continue
  if(item.type==='piece'&&s.pieces.includes(item.id))continue
  if(item.type==='gear'&&s.gear.includes(item.id))continue
  const d=reachDistance(p,item)
  if(d>1.95||!nav.clear(p,item))continue
  // Un indizio già letto non può rubare l'interazione a un oggetto nuovo.
  const seen=s.notes.includes(item.id)||s.arts.includes(item.id)
  choices.push({item,rank:d+(seen?2:0)})
 }
 return choices.sort((a,b)=>a.rank-b.rank).map(c=>c.item)
}

