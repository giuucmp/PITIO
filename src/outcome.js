import {completedCount,storyTotal} from './stories.js'
import {icon} from './icons.js'
import {button} from './hud.js'
import {names} from './world.js'
import {marketStats} from './market.js'
import {marketResult} from './trade-ui.js'
import './outcome.css'

// Il profilo del porto e la scia del sole restano dietro ai quattro
// busti. La scena usa i ritratti di gioco anche senza rete.
const skyline=`<svg class="ocHorizon" aria-hidden="true" viewBox="0 0 440 165" preserveAspectRatio="xMidYMax slice">
 <circle cx="326" cy="83" r="63" fill="#ffb965" opacity=".23"/>
 <circle cx="326" cy="83" r="51" fill="#fee099"/>
 <path fill="#f4985a" d="M259 65h128v2H259zm0 12h128v3H259zm0 12h128v5H259zm0 12h128v7H259z"/>
 <path fill="#344458" d="M0 104V77l31-5 41 13 61 2 44 14 55-17 37 10 54-7 32-19 34-1 51-18v55Z"/>
 <path fill="#25394e" d="M0 94V73h9V61h10v13h14V55h13v15h5v-6h13v18h27v4h78v-4h39v-7h14v8h22v4h12v18H0zm309 2V85h26V73h20V58h15v5h14V44h13v20h19V48h28v48Z"/>
 <path d="M14 78V33l32-9M14 39l30 8M9 33h11M412 62V21m-5 0h10m-9 12h8" stroke="#25394e" stroke-width="2.2" fill="none"/>
 <path fill="#fbc176" d="M9 80h4v3H9zm9 0h4v3h-4zm10-2h3v3h-3zm9-16h4v3h-4zm1 8h4v3h-4zm13 3h4v3h-4zm304-6h5v4h-5zm33-17h4v4h-4zm0 8h4v4h-4zm31 2h5v4h-5zm9 0h5v4h-5z"/>
 <path fill="#18384c" d="M0 96h440v70H0Z"/>
 <path fill="#f7be7e" d="M304 98h52l-7 3h-54zm-10 5h66l-42 3h-17zm15 5h32v3h-39zm-37 14h74l-12 3h-48z"/>
 <path stroke="#74a3a9" stroke-width="1.5" d="M0 104h33m-31 6h12m9 1h54m282-3h40m13 7h30M68 118h31M0 122h49"/>
 <path d="M24 13h67l-44 3H20zm84 20h40l-61 2zm229-18h65l-12 2h-69z" fill="#ffedbc" opacity=".58"/>
 <path d="m51 24 6 2 7-5m3 13 4 1 4-4M367 28l7 3 8-7" stroke="#132c46" stroke-width="1.7" fill="none"/>
</svg>`

function portrait(id,count,unassigned){
 const unknown=!count&&unassigned>0
 const label=unknown?'recuperi non registrati':count+(count===1?' pezzo recuperato':' pezzi recuperati')
 return `<figure class="ocMember" data-hero="${id}" aria-label="${names[id]}, ${label}">
  <img src="/portraits/${id}.webp" width="300" height="320" alt="" draggable="false">
  <figcaption>${names[id]}<b>${icon('piece',13)}${unknown?'–':count}</b></figcaption>
 </figure>`
}

const stat=(title,value)=>`<div><dt>${title}</dt><dd>${value}</dd></div>`

export function stats(g,best=0,photoBadge=''){
 const s=g.s,score=g.score,record=Math.max(best,score)
 const crew=Object.keys(names).map(id=>[id,g.contribution(id)])
 const missing=s.pieces.length-crew.reduce((n,[,count])=>n+count,0)
 const links=s.links??0,bonus=s.bonus
 const leader=g.net?.leader
 return `<div class="ocBoard">
  <div class="ocPoster">
   <div class="ocHeadline">
    <div class="ocPlace">${icon('anchor',17)} Piazza Brignone · Partita conclusa</div>
    <h2>Resa dei <em>conti</em></h2>
   </div>
   <div class="ocCrew">${skyline}${crew.map(([id,n])=>portrait(id,n,missing)).join('')}</div>
   <dl class="ocCargo">${stat('Fumo recuperato',s.pieces.length+' / 15')}${stat('Venduto',s.sold+' pz')}</dl>
   ${missing>0?`<small class="ocMissing">Salvataggio · ${missing} ${missing===1?'recupero non attribuito':'recuperi non attribuiti'}</small>`:''}
  </div>
  <div class="ocLedger${marketStats(g).gain<0?' ocNetLoss':''}">
   <dl class="ocBounty">
    ${stat(icon('cash',21)+' Incasso',s.cash+' <small>'+(s.cash===1?'gettone':'gettoni')+'</small>')}
    ${stat(icon('piece',21)+' Rimasto in tasca',g.stock+' <small>pz</small>')}
   </dl>
   <details class="ocScore">
    <summary aria-label="Punteggio ${score} punti. Record sul dispositivo ${record} punti. Come si calcola"><span class="total">${score} <small>PT</small></span>
     <span class="ocRecord">${icon('star',18)}<span>Record sul dispositivo<b>${record} pt</b></span></span>
    </summary>
    <div class="ocRules">1 punto per gettone, 20 per pezzo recuperato e altri 30 per pezzo conservato. Ogni quadro vale 25 punti. Il bonus include i premi degli incarichi, delle staffette, delle storie e dell’Intesa.</div>
   </details>
   <dl class="ocDetails">
    ${stat('Quadri trovati',s.arts.length+' / 4')}${stat('Staffette',s.jobs+' / 12')}
    ${stat('Contratti fum.io',s.contracts)}${stat('Bonus',bonus+' pt')}
   </dl>
   <div class="ocLinks">${icon('group',16)} Intesa × ${links} <span>${links*10} pt inclusi nel bonus</span></div>
   ${completedCount(s)?'<div class="ocLinks">'+icon('chat',16)+' Storie '+completedCount(s)+' / 4 <span>'+storyTotal(s)+' pt inclusi nel bonus</span></div>':''}
   ${photoBadge?'<div class="ocLinks ocPhoto">'+icon('camera',16)+photoBadge+'</div>':''}
   ${marketResult(g)}
  </div>
  <div class="ocActions">
   ${leader?button('retry',icon('group',19)+'Torna in sala','yes'):''}
   ${button('home','Torna al titolo'+icon('arrow',18),'yes')}
   ${button('album',icon('camera',23),'ocCamera','title="Cartoline di Lampedusa" aria-label="Cartoline di Lampedusa"')}
  </div>
 </div>`
}
