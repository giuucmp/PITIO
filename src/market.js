import {clientKey} from './market-characters.js'
import {pieceLabel,names as crewNames} from './world.js'
import {LAMPEDUSA, END, PRICE_MIN, PRICE_MAX} from './game.js'
import {marketRequest,requestPrize,referralFor} from './market-requests.js'

// Valori di gioco per le dodici finestre da un minuto in piazza.
// Una fascia larga offre più margine, un secondo rilancio dà tempo per sondarlo.
const clients=[
 {profile:'Spavaldo',rounds:1,span:16,min:[41,50,45,33,24,29,44,55,49,32,28,21]},
 {profile:'Distratto',rounds:2,span:21,min:[46,32,26,43,50,63,49,40,44,54,61,52]},
 {profile:'Affettuosa',rounds:2,span:26,min:[25,38,43,53,34,26,32,39,47,51,32,28]},
 {profile:'Nervoso',rounds:1,span:14,min:[35,44,58,51,39,33,29,34,57,65,58,47]},
 {profile:'Scontroso',rounds:2,span:18,min:[33,42,38,31,43,49,54,44,33,35,48,53]},
 {profile:'Burlone',rounds:1,span:22,min:[23,29,33,27,34,44,38,41,48,57,62,66]},
]
const names=['Primo sbarco','Lungomare','Piazza piena','Chioschi aperti','Pausa al bar','Arriva il bus',
 'Seconda ondata','Cambio di passo','Via Roma','Giro dei negozi','Ultime occasioni','Ultima chiamata']
const valueKept=30
const willingness=(slot,min,attempt)=>30+(slot*17+min*13+attempt*7)%60

export function marketTime(g){
 const elapsed=Math.max(0,Math.min(END-LAMPEDUSA,g.s.time-LAMPEDUSA))
 const slot=Math.min(11,Math.floor(elapsed/60))
 return {slot,title:names[slot],seconds:Math.ceil((slot+1)*60-elapsed),remaining:Math.ceil(END-LAMPEDUSA-elapsed)}
}

// Tutta la squadra vede lo stesso prezzo finché lo stesso cliente non risponde.
// Le trattative di clienti diversi possono procedere nello stesso istante.
export function marketOffer(g,id){
 const {s}=g
 const i=g.clients.findIndex(c=>c.id===id)
 if(i<0)return null
 const {slot,seconds}=marketTime(g)
 const client=clients[i%clients.length]
 const buyer=s.buyers[id]
 const attempts=buyer?.attempts||0
 const wait=Math.max(0,Math.ceil((buyer?.ready||0)-s.time))
 const current=s.order&&s.time<s.order.until?s.order:null
 const order=current?.id===id&&!current.done?current:null
 const referred=current?.done&&current.pass?.id===id
 const round=slot===buyer?.slot?buyer.round||0:0
 const counter=round?buyer.counter:0
 const min=client.min[slot]
 const floor=Math.max(min,counter,order?.min||0)
 const max=Math.min(PRICE_MAX-1,Math.max(min+client.span,floor+1))
 // Il telefono indica solo una fascia. La cifra massima resta da negoziare.
 const interest=willingness(slot,min,attempts+1)
 const margin=g.s.gear.length<3?null:interest<51?'stretto':interest<71?'medio':'ampio'
 const forecast=slot<11?client.min[slot+1]:null
 const invited=(order||referred)&&!wait&&s.phase==='market'&&g.stock>0
 const request=invited?marketRequest(id,slot,round,floor,max,s):null
 return {
  id,slot,seconds,min,max,wait,floor,counter,round,forecast,margin,
  raise:floor+Math.ceil((max-floor)*(round<client.rounds ? .65 : .45)),
  rounds:client.rounds,profile:client.profile,
  trend:min>=50?'Alta domanda':min<33?'Poco interesse':'Stabile',
  goal:order?.min||0,bonus:order?.bonus||0,
  request,missed:!!(invited&&round&&!request),
  quote:[id,slot,attempts,round,floor,order?.bonus||0].join('.'),
 }
}

export function potential(offer,price,hero){
 const bonus=price>=offer.goal?offer.bonus:0
 const extra=requestPrize(offer.request,price,hero)
 const income=price+bonus+extra
 return {bonus,extra,income,points:income-valueKept}
}

// La vendita che termina la partita ha lo stesso requisito del voto finale.
export function lastRescue(g){
 if(g.stock!==1)return ''
 const h=g.s.heroes?.find(a=>a.held>0)
 return h?'Prima libera '+crewNames[h.id]:''
}

export function submitTrade(g,price,quote){
 const s=g.s
 const answer=(kind,text,id)=>{
  const key=kind==='sold'?'deal':kind==='rejected'?'reject':null
  // La squadra condivide scorta, registro e cassa. La conferma del prezzo
  // e la battuta riguardano il telefono che ha inviato la proposta.
  // In singolo e in rete la controfferta riapre già il pannello aggiornato.
  if(text&&kind!=='counter')g.toast(text,null,s.active,key?s.active+'-'+key:null,key?clientKey(id,kind):null)
  return {kind,id,text}
 }
 if(s.phase!=='market'||s.time<LAMPEDUSA||s.time>=END||g.stock<=0||
   !Number.isInteger(price)||price<PRICE_MIN||price>PRICE_MAX)return answer('invalid','')
 const rescue=lastRescue(g)
 if(rescue)return answer('held',rescue)
 const client=g.near()
 if(s.hidden||client?.type!=='buyer'||g.player.level!==3)return answer('invalid','Raggiungi un cliente in piazza')
 const {id,label}=client
 const offer=marketOffer(g,id)
 if(!offer)return answer('invalid','Cliente assente')
 if(quote!==undefined&&quote!==offer.quote)return answer('stale','Offerta cambiata · Controlla il prezzo',id)
 if(offer.wait)return answer('wait','Torna tra '+offer.wait+' s',id)

 const {slot,min,max,floor,round,rounds}=offer
 const attempts=(s.buyers[id]?.attempts||0)+1
 // Risposta deterministica per acquirente e giro. Riaprire l'app non la cambia.
 // Restare in fascia lascia aperto il dialogo finché c'è un rilancio.
 const room=max-floor
 const interest=willingness(slot,min,attempts)
 const ceiling=interest>=80&&round===rounds?max:floor+Math.floor(room*interest/100)
 if(price>ceiling){
  if(price<=max&&round<rounds){
   const counter=Math.min(price-1,floor+Math.max(1,Math.floor((ceiling-floor)*.60)))
   s.buyers[id]={attempts,slot,round:round+1,counter,ready:0}
   return answer('counter',label+' offre '+counter+' G',id)
  }
  s.buyers[id]={attempts,slot,ready:s.time+25}
  return answer('rejected','Offerta respinta · Riprova tra 25 s',id)
 }

 // Il server assegna il prossimo pezzo libero solo quando accetta il prezzo.
 // Controllo, assegnazione e contabilizzazione avvengono nella stessa chiamata.
 const {income,bonus,extra}=potential(offer,price,g.player.id)
 const piece=s.pieces[s.sold]
 const deal={piece,buyer:id,hero:g.player.id,price,bonus,round,slot}
 if(extra)deal.extra=extra
 if(extra&&offer.request.from)deal.from=offer.request.from
 ;(s.deals??=[]).push(deal)
 s.buyers[id]={attempts,slot,ready:s.time+80}
 s.sold++
 s.cash+=income
 let next
 if(bonus){
  s.contracts++;s.order.done=true
  next=referralFor(g,slot)
  if(next)s.order.pass=next
 }else if(s.order?.pass?.id===id)delete s.order.pass
 if(!g.stock)g.finish()
 let receipt=(g.occupied?label+' · ':'')+(bonus?'Contratto concluso':'Affare fatto')+' · +'+price+' G'
 if(bonus)receipt+=' · Bonus +'+bonus+' G'
 if(extra)receipt+=' · Extra +'+extra+' G'
 if(next)receipt+=' → '+g.clients.find(c=>c.id===next.id).label
 else if(!bonus&&!g.occupied)receipt+=' · '+(g.stock===1?'Resta ':'Restano ')+pieceLabel(g.stock)
 return answer('sold',receipt,id)
}

export function marketStats(g){
 const {s}=g,deals=s.deals||[]
 const clients=new Set(deals.map(d=>d.buyer)).size
 let streak=0,run=0,prev=-2,best=0,negotiated=0,extra=0,referrals=0
 for(const d of deals){
  best=Math.max(best,d.price)
  if(d.round)negotiated++
  extra+=d.extra||0
  if(d.from)referrals++
  if(!d.bonus)continue
  run=d.slot===prev+1?run+1:1
  prev=d.slot
  streak=Math.max(streak,run)
 }
 const badges=[
  {label:'Giro di piazza',goal:'4 clienti diversi',done:clients>=4},
  {label:'Tre di fila',goal:'3 contratti consecutivi',done:streak>=3},
  {label:'Mano d’oro',goal:'70 G per un pezzo',done:best>=70},
  {label:'Doppio bottino',goal:'Chiudi con 300 G e 3 pezzi',done:s.cash>=300&&g.stock>=3},
 ]
 return {clients,streak,best,negotiated,extra,referrals,badges,gain:s.cash-s.sold*valueKept}
}
