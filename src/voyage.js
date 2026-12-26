import {LINOSA,LAMPEDUSA} from './game.js'
import {clock,levels} from './world.js'
import {icon} from './icons.js'

// Orari del biglietto da un lato, minuti effettivi della sfida dall’altro.
// Il tratto orizzontale tiene ferma la nave durante la sosta a Linosa.
export function voyageAt(t){
 const pause=LINOSA+100
 if(t<LINOSA)return {leg:0,ratio:.54*Math.max(t,0)/LINOSA}
 if(t<pause)return {leg:1,ratio:.54}
 if(t<LAMPEDUSA)return {leg:2,ratio:.54+.46*(t-pause)/(LAMPEDUSA-pause)}
 return {leg:3,ratio:1}
}
const deckNames=['Cabine','Garage','Ponte sole']
export function recoveries(game){
 const {s}=game
 return levels.slice(0,3).map((level,i)=>{
  const pieces=level.items.filter(item=>item.type==='piece')
  const count=pieces.filter(item=>s.pieces.includes(item.id)).length
  const available=pieces.filter(item=>!item.after||s.time>=LINOSA).length
  return {name:deckNames[i],count,available,total:pieces.length,here:game.player.level===i}
 })
}
export function updateRoute(g,scope=document){
 const {ratio,leg}=voyageAt(g.s.time)
 const coast=scope.querySelector('.crossing')
 if(!coast)return
 coast.style.setProperty('--route',ratio*100+'%')
 coast.dataset.leg=leg
 const status=['In navigazione','Sosta a Linosa','Verso Lampedusa','In piazza'][leg]
 const label=coast.querySelector('b')
 if(label.textContent!==status)label.textContent=status
}

export function boardingPass(g,remaining,buttons=''){
 const {s}=g,atSea=s.phase==='ship',n=s.pieces.length
 const decks=recoveries(g).map(({name,count,available,total,here})=>
  '<li'+(here?' class="current"':'')+'><span>'+name+'</span><span class="recoveryPips" aria-hidden="true">'+
   Array.from({length:total},(_,k)=>'<i class="'+(k<count?'picked':k>=available?'sealed':'')+'"></i>').join('')+
   '</span><strong>'+count+' / '+available+'</strong></li>').join('')
 const desk=n>=8?'Sbarco disponibile':(8-n===1?'Manca un pezzo per sbarcare':'Mancano '+(8-n)+' pezzi per sbarcare')
 return '<div class="crossing"><div class="passLine">'+icon('anchor',17)+' Costanza I di Sicilia <time data-live="clock">'+clock(s.time)+'</time></div>'+
  '<div class="ports"><span>Porto Empedocle<small>23:00</small></span><span>Linosa<small>06:30 – 06:45</small></span><span>Lampedusa<small>08:30</small></span></div>'+
  '<div class="seaLine"><i></i><i></i><i></i><span>'+icon('ship',21)+'</span></div>'+
  '<div class="legLabel"><b></b><span>'+(atSea?'Al prossimo scalo':'Alla chiusura')+' <time data-live="left">'+remaining+'</time></span></div></div>'+
  (atSea?'<p>'+desk+'. '+(s.time<LINOSA?'I 5 pezzi tratteggiati si sbloccano a Linosa.':'L’ultimo scalo chiude la ricerca.')+'</p>':'')+
  '<div class="pantry"><h3>'+icon('piece',18)+' Squadra · '+n+' / 15</h3><ul>'+decks+'</ul>'+
  '<div class="routeButtons">'+buttons+'</div></div>'
}
