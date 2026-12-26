import {needsPuzzle} from './interaction.js'
import {names} from './world.js'
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const R=.29

// Attraversare la stanza con il joystick richiede tempo. Se un giocatore
// vede già il pacco da vicino lo teniamo fuori dalle ricerche spontanee,
// anche se l'aiutante segue un altro membro della squadra.
function approached(g,level,item){
 const nav=g.nav[level]
 return g.s.heroes.some(p=>p.level===level&&(p===g.player||g.occupied?.(p.id))&&
  !g.parked?.has(p.id)&&distance(p,item)<6&&nav.clear(p,item))
}

function eligible(s,it){
 if(it.after&&s.time<1920||it.dark||it.hero||needsPuzzle(it))return false
 if(it.need&&!s.gear.includes(it.need))return false
 if(it.type==='gear')return !s.gear.includes(it.id)
 return it.type==='piece'&&!s.pieces.includes(it.id)
}
export function searchTarget(g,h,automatic=false){
 const {s,player:p}=g
 if(s.phase!=='ship'||!h||p===h||h.level!==p.level||h.fx>0||h.mission||g.occupied?.(h.id))return
 if(s.heroes.some(a=>a.mission&&a.level===h.level))return
 const nav=g.nav[h.level],items=g.levels[h.level].items
 return items.filter(it=>eligible(s,it)&&distance(it,p)>3&&nav.open(it.x,it.z)
  &&(!automatic||(it.type==='piece'&&distance(it,h)<=26&&!approached(g,h.level,it)))&&!g.locks?.has(it.id))
  .sort((a,b)=>distance(a,h)-distance(b,h))[0]
}
export function dispatch(g,id,automatic=false){
 const {s}=g,h=s.heroes.find(h=>h.id===id)
 const target=searchTarget(g,h,automatic)
 if(!target){
  if(!automatic)g.toast('Nessuna ricerca disponibile qui')
  return false
 }
 h.mission={id:target.id,until:s.time+72,waiting:0,automatic}
 h.goal=null
 g.toast(names[h.id]+' • Faccio un giro verso '+(target.x<0?'poppa':'prua')+'.')
 s.nextScout=s.time+300
 return true
}
export function recall(g,id,silent=false){
 const h=g.s.heroes.find(h=>h.id===id)
 if(!h?.mission)return false
 h.mission=null
 h.goal=null
 if(!silent)g.toast(names[id]+' • Rientro in squadra')
 return true
}
export function initiative(g){
 const s=g.s
 if(s.phase!=='ship'||s.time<(s.nextScout??180)||s.heat>30||s.hidden)return
 s.nextScout=s.time+45
 const candidate=s.heroes.find(a=>!a.mission&&a!==g.player&&a.level===g.player.level&&!g.occupied?.(a.id)&&!a.fx)
 if(candidate)dispatch(g,candidate.id,true)
}
export function advanceSearch(g,h,nav,dt){
 const {s}=g,mission=h.mission
 const it=g.levels[h.level].items.find(i=>i.id===mission.id)
 if(!it||s.time>=mission.until||!eligible(s,it)||g.occupied?.(h.id)){
  recall(g,h.id,true)
  return false
 }
 if(mission.automatic&&approached(g,h.level,it)){
  recall(g,h.id,true)
  s.nextScout=Math.min(s.nextScout??Infinity,s.time+45)
  return false
 }
 const caught=s.enemies.some(e=>e.level===h.level&&['carabiniere','security','cane'].includes(e.kind)
  &&distance(h,e)<(e.kind==='cane'?3.8:2.4)&&nav.clear(h,e))
 if(caught){
  mission.waiting+=dt
  if(mission.waiting>8){
   recall(g,h.id,true)
   g.toast(names[h.id]+' • Mi hanno tagliato la strada. Torno da te.')
  }
  return true
 }
 mission.waiting=0
 if(distance(h,it)>1.12||!nav.clear(h,it,R)){
  nav.follow(h,it,dt*1.72)
  return true
 }
 // Lascia al giocatore il tempo di agire se è appena arrivato.
 if(s.heroes.some(a=>a.level===h.level&&(a===g.player||g.occupied?.(a.id))&&distance(a,it)<2.4))return true
 if(it.type==='piece')g.collectPiece(it,h,true)
 else{
  g.events.push({type:'supply',hero:h.id,id:it.id})
  g.discover('gear',it.id)
 }
 recall(g,h.id,true)
 return true
}

// In prossimità di un oggetto il gruppo si apre a ventaglio. È una scelta
// di percorso dei compagni, senza spostare l'eroe o attraversare un mobile.
export function leaveSpace(g,p,nav,channel,tracked){
 // In corsa, al riparo e durante un inseguimento conta restare vicini.
 // Lasciano spazio a chi si è fermato a ispezionare un oggetto.
 if(p.moving||g.s.hidden||g.s.heat>30||p.held){
  channel.spacing=null
  return {target:null,changed:false}
 }
 const time=g.s.time
 if(channel.spacing&&channel.spacing.until>time&&channel.spacing.level===p.level&&
     distance(p,channel.spacing)<.4&&channel.spacing.station===tracked){
  return {target:channel.spacing.target,changed:false}
 }
 const valid=t=>t&&distance(p,t)<2.65&&nav.clear(p,t)
 const target=tracked?.level===p.level&&valid(tracked)?tracked:g.near()
 const changed=target&&target!==channel.spacing?.target
 channel.spacing={x:p.x,z:p.z,level:p.level,target,until:time+.18,station:tracked}
 return {target,changed}
}
export function flank(g,p,h,target,nav,angle,reach){
 const dx=target.x-p.x,dz=target.z-p.z,span=Math.max(.08,Math.hypot(dx,dz))
 const x=dx/span,z=dz/span
 let best=Infinity,position
 // Anche nei locali stretti i compagni cercano posizioni diverse.
 for(const offset of [0,.83,-.83,1.56,-1.56,2.38,-2.38,Math.PI]){
  const dir=angle+offset
  const mx=Math.cos(dir),mz=Math.sin(dir)
  for(const d of [reach,1.15]){
   const f={x:p.x+mx*d,z:p.z+mz*d}
   if(!nav.open(f.x,f.z)||!nav.clear(p,f,R))continue
   const lateral=Math.abs(x*mz-z*mx)*d
   const along=(x*mx+z*mz)*d
   // Protegge sia l’oggetto sia il tratto immediatamente davanti all’eroe.
   if((along>-.18&&along<span+.65&&lateral<.81)||distance(f,target)<.84)continue
   let penalty=Math.abs(offset)+Math.abs(reach-d)*.75
   for(const ally of g.s.heroes){
    if(ally===h||ally===p||ally.level!==p.level)continue
    const to=distance(ally.goal||ally,f)
    if(to<1.08)penalty+=8*(1.08-to)
   }
   if(penalty<best){best=penalty;position=f}
   if(penalty===0)return position
  }
 }
 return position
}

