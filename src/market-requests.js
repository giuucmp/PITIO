// Una sola richiesta in evidenza. La cifra sicura resta sempre disponibile,
// ma per l’extra serve una proposta superiore fatta dalla persona giusta.
const crew=['giuseppe','barbara','miky','kate']
const exact=n=>f=>[f+n]
const atLeast=n=>(f,m)=>[f+n,m]
const even=(f,m)=>[f+2-f%2,m,2]
const odd=(f,m)=>[f+1+f%2,m,2]
// La coppia indica quante controfferte deve fare il cliente e quali
// prezzi lo accontentano. Al ritorno ricorda una richiesta riuscita.
const wishes={
 b0:{extra:9,first:[0,f=>[f+1,f+3]],again:[1,exact(1)]},
 b1:{extra:11,first:[1,even],again:[1,odd]},
 b2:{extra:14,first:[2,exact(1)],again:[1,exact(3)]},
 b3:{extra:8,first:[0,exact(2)],again:[0,odd]},
 b4:{extra:10,first:[0,(f,m)=>[f+3-f%3,m,3]],again:[1,even]},
 b5:{extra:12,first:[1,atLeast(2)],again:[0,atLeast(4)]},
}

export function marketRequest(id,slot,round,floor,max,state){
 const wish=wishes[id]
 if(!wish)return null
 const {order,deals}=state
 const again=!!deals?.some(d=>d.buyer===id&&d.slot<slot&&d.extra>0)
 const [turn,range]=again?wish.again:wish.first
 if(round>turn)return null
 const [first,last=first,step=1]=range(floor,max)
 const from=order.done?order.id:null
 const hero=from?order.pass.hero:crew[slot%crew.length]
 if(!crew.includes(hero))return null
 return {hero,from,again,extra:wish.extra+(from?18:0),need:turn-round,first,last,step}
}

export function requestPrize(request,price,hero){
 if(!request||request.hero!==hero||request.need)return 0
 const {first,last,step}=request
 return price>=first&&price<=last&&(price-first)%step===0?request.extra:0
}

// L’avviso è solo un rimando alla richiesta condivisa. Nessuna coordinata,
// prezzo o durata proviene dal telefono che lo invia.
export function activeMarketAlert(g,{buyer,slot,to}){
 if(!g.contract||typeof buyer!=='string'||!Number.isInteger(slot)||!crew.includes(to))return null
 const offer=g.offer(buyer)
 return offer?.slot===slot&&offer.request?.hero===to?offer.request:null
}

// Scegliamo il destinatario una volta sola. L’ordine già viaggia con
// l’inventario e scade al cambio di giro, anche quando si salta l’attesa.
export function referralFor(g,slot){
 if(!g.stock)return
 const {clients,s}=g
 const i=clients.findIndex(c=>c.id===s.order.id)
 const first=i+(slot<6?2:3)
 for(let j=0;j<clients.length;j++){
  const {id}=clients[(first+j)%clients.length]
  const buyer=s.buyers[id]
  if(id===s.order.id||!wishes[id]||buyer?.ready>s.time||buyer?.slot===slot&&buyer.round)continue
  const next=crew[(slot+1)%crew.length]
  return {id,hero:next===g.player.id?crew[(slot+2)%crew.length]:next}
 }
}
