import {LINOSA,LAMPEDUSA,END} from './game.js'
import {cast,darkRoomAt,names,objects} from './world.js'

// L'indizio sblocca un suggerimento di zona. La freccia non punta mai al bottino.
const leads={
 chiave:[['n1'],'Chiave di ottone','Controlla le cuccette a poppa.','bag'],
 badge:[['n5','n2'],'Badge equipaggio','Prova la chiave fra i furgoni a poppa.','bag'],
 scala:[['n4','n7'],'Scala pieghevole','Cerca fra gli attrezzi verso prua.','bag'],
 p1:[['n3'],'Salone di prua','Controlla la zona dei divanetti.'],
 p2:[['n3'],'Cabine di poppa','Porta la torcia nella zona buia.','light'],
 p3:[['n1'],'Zona bar · prua','Prova la chiave al bar di prua.'],
 p4:[['n2'],'Piano bar · poppa','Porta Barbara nella sala di poppa.','heart'],
 p5:[['n5'],'Garage · poppa','Usa gli infrarossi fra le auto di poppa.','thermal'],
 p6:[['n6'],'Rimorchi di prua','Porta la scala nella zona dei camion.','bag'],
 p7:[['n6'],'Garage · prua','Cerca una porta al buio verso prua.','light'],
 p8:[['n7','n4'],'Scialuppe di poppa','Esplora la zona delle barche con Kate.','food'],
 p9:[['n7','n4'],'Radio di prua','Miky sa come distrarre la ronda a prua.','bitcoin'],
 p10:[['n7'],'Luci di poppa','Controlla le luci in alto con la scala.','bag'],
 p11:[['n3'],'Zona valori · prua','Prova il badge e gli infrarossi a prua.','thermal'],
 p12:[[],'Cabine di poppa','Riprova la chiave nei mobili di poppa.','bag'],
 p13:[['n5'],'Garage · poppa','Usa il badge nella zona refrigerata.','light'],
 p14:[['n6'],'Vano motore','Porta Miky e la chiave verso prua.','bitcoin'],
 p15:[['n8'],'Plancia di prua','Porta Barbara e il badge in plancia.','heart'],
}
const pieces=Object.values(objects).filter(i=>i.type==='piece')
const hint=(title,detail,icon='piece')=>({title,detail,icon})
const distance=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z)
const urgent=h=>({...h,priority:true})

// Come in view.js, lo zero guarda verso -Z e un angolo positivo va a destra.
function point(h,p,target,view){
 if(distance(p,target)<.1)return h
 const a=Math.atan2(target.x-p.x,p.z-target.z)-(view?.yaw??0)
 return {...h,direction:Math.atan2(Math.sin(a),Math.cos(a))}
}
function exit(p,level){
 if(p.level===1)return objects.cab1
 if(p.level===2)return objects.cab2
 return level===1?objects.down:objects.up
}

// L'arco rosso e il testo indicano la stessa minaccia anche in cooperativa.
export function threatFor({s,player:p}){
 let threat
 for(const e of s.enemies){
  if(e.level!==p.level||e.alert>Math.ceil(s.heat)||e.pursuit&&e.pursuit!==p.id)continue
  if(e.alert>(threat?.alert||0))threat=e
 }
 return threat
}

function danger(g,view,near){
 const {s,player:p}=g
 if(p.held>0)return urgent(hint('In fermo · '+Math.min(Math.ceil(p.held),s.phase==='market'?Math.ceil(END-s.time):45)+' s','Serve un compagno vicino per liberarti.','group'))
 if(!s.hidden&&s.heat>=25){
  if(near?.type==='hide')return urgent(hint('Riparo a portata','Tocca la mano per entrare nell’armadietto blu.','hand'))
  const threat=threatFor(g)
  if(threat?.kind==='cane')return urgent(hint('Il cane ti ha fiutato','Cerca un riparo o usa l’arancina di Kate.','food'))
  if(threat?.kind==='camera')return urgent(hint('Telecamera in allerta','Togliti dall’inquadratura. Cerca una copertura.','eye'))
  const title=threat?.kind==='security'?'Vigilanza in allerta':threat?.kind==='carabiniere'?'Carabiniere in allerta':'Ti hanno visto'
  return urgent(hint(title,s.light?'Spegni la torcia e mettiti al riparo.':'Trova un armadietto o usa un diversivo.','sneak'))
 }
 const held=g.closestHeld?.()||s.heroes.filter(h=>h.held>0).sort((a,b)=>a.held-b.held)[0]
 if(held){
  const same=held.level===p.level
  const target=same?held:exit(p,held.level)
  const detail=same?'Avvicinati e tocca la mano per il soccorso.':target.label+' per il soccorso.'
  return urgent(point(hint('Soccorri '+names[held.id]+' '+Math.min(Math.ceil(held.held),s.phase==='market'?Math.ceil(END-s.time):45)+'s',detail,'group'),p,target,view))
 }
 if(s.hidden){
  if(s.heat>0)return hint('Al riparo','Aspetta che scenda l’allerta prima di uscire.','sneak')
  const next=g.nextBreak
  if(next?.kind==='turno')return hint('Al riparo',next.ready?'Da Incarichi puoi passare al prossimo turno.':'Tutti al riparo per anticipare il prossimo turno.','clock')
  const pass=passaparola(g)
  if(pass)return hint('Al riparo',pass.client.label+' cerca '+names[pass.hero]+' · +'+pass.extra+' G su fum.io.','cash')
  if(next?.kind==='contratto')return hint('Al riparo','Da fum.io puoi passare al prossimo contratto.','cash')
  return hint('Al riparo','Muoviti per uscire. Controlla prima il radar.','sneak')
 }
 if(s.noise>0)return hint('Urto nella folla','Le ronde hanno sentito. Allontanati col passo furtivo.','sneak')
}

function passaparola(g){
 const id=g.s.order?.pass?.id
 if(g.s.phase!=='market'||!id)return
 const r=g.offer(id)?.request
 if(r?.from)return {client:objects[id],hero:r.hero,extra:r.extra}
}

function square(g,view,near){
 const c=g.contract
 const pass=passaparola(g)
 if(pass){
  const {client,hero,extra}=pass,title='Passaparola · '+client.label
  if(g.player.id!==hero){
   if(g.parked?.has(hero))return hint(title,names[hero]+' è offline. Puoi trattare senza extra.','cash')
   const busy=g.occupied?.(hero)
   const call=(busy?'Avvisa ':'Chiama ')+names[hero]+' su fum.io per +'+extra+' G'
   return hint(title,call+(!busy&&g.nextBreak?' prima del prossimo contratto.':'.'),'cash')
  }
  const here=near?.id===client.id
  const h=hint(title,names[hero]+' · +'+extra+' G · '+(here?'Tocca la mano.':'Raggiungi il cliente.'),'cash')
  return here?h:point(h,g.player,client,view)
 }
 if(!c||c.done)return hint('Contratto concluso',g.nextBreak?'Su fum.io puoi passare al prossimo contratto.':'Confronta le ultime offerte su fum.io o chiudi il mercato.','cash')
 const client=g.clients.find(i=>i.id===c.id)
 if(!client)return hint('Piazza Brignone','Apri fum.io per vedere le offerte di questo giro.','cash')
 const {wait}=g.offer(c.id)
 if(wait)return hint('Cliente occupato',wait<c.seconds?client.label+' torna fra '+wait+' s. Controlla fum.io.':'Apri fum.io e confronta le altre offerte.','clock')
 const h=hint('Contratto · '+client.label,'Da '+c.min+' G per un bonus di +'+c.bonus+' G. '+(near?.id===c.id?'Tocca la mano.':'Vedi fum.io.'),'cash')
 return near?.id===c.id?h:point(h,g.player,client,view)
}

function firstStep(s,p,near,view){
 if(p.level!==0||s.time>=LINOSA||s.notes.length||s.gear.length||s.pieces.length)return
 if(!s.briefed&&Math.hypot(p.x,p.z)<=4){
  return point(hint('Recupera almeno 8 pezzi','Prima il briefing. Tocca la mano accanto al tavolo.','hand'),p,objects.hub,view)
 }
 if(near?.id!=='n1'&&distance(p,objects.n1)<11){
  const h=point(hint('Biglietto di Kate','Cerca il foglio col punto esclamativo fra le scale.','book'),p,objects.n1,view)
  if(Math.abs(h.direction)>2)h.detail='Trascina per girarti e cerca il foglio fra le scale.'
  return h
 }
}

function required(s,item){
 while(item.need&&!s.gear.includes(item.need))item=objects[item.need]
 return item
}
const torch=()=>hint('Stanza al buio','Accendi la torcia o usa gli infrarossi di Giuseppe.','light')
function nearby(g,item){
 if(!item)return
 const {s}=g
 if(item.type==='note'&&!s.notes.includes(item.id))return hint(item.label,'Tocca la mano per leggere. Il foglio resterà in Indizi.','book')
 if(item.type!=='piece'&&item.type!=='gear')return
 const a=g.interaction(item)
 switch(a.kind){
  case 'later':return hint('Si apre a Linosa','Per ora cerca nelle zone già accessibili.','clock')
  case 'gear':{
   const tool=required(s,item)
   const title=tool.id!==item.need?'Chiave prima del badge':
    {chiave:'Serve la chiave',badge:'Serve il badge',scala:'Serve la scala'}[tool.id]
   const where=tool.level===1?'Nel garage. ':'Sul ponte cabine. '
   return hint(title,where+leads[tool.id][2],'bag')
  }
  case 'busy':case 'parked':return hint(a.label,a.hint,'group')
  case 'call':return hint(a.label+' · '+cast[item.hero][1],'Tocca la mano per cambiare ruolo. Poi attiva il potere.',cast[item.hero][3])
  case 'request':return hint(a.label+' · '+cast[item.hero][1],'Tocca la mano per chiedere aiuto al compagno.','group')
  case 'power':return hint(a.label,'Attiva il potere, poi tocca di nuovo la mano.',cast[item.hero][3])
  case 'cooldown':return hint(a.label,'Resta al sicuro finché il potere si ricarica.','clock')
  case 'light':return torch()
  case 'seal':return hint('Apri il sigillo','Tocca la mano e completa la prova per recuperare il pezzo.','hand')
  case 'take':return hint('Pezzo a portata','Tocca la mano per aggiungerlo al bottino della squadra.','hand')
  case 'equip':return hint(item.label,'Tocca la mano per aggiungere l’oggetto allo zaino.','bag')
 }
}

function available(g,item){
 const {s}=g
 return (!item.after||s.time>=LINOSA)&&!s.pieces.includes(item.id)&&!g.locks?.has(item.id)
}

// Risali dal pezzo all'attrezzo che serve adesso, anche per chiave → badge.
// Preferisci il ponte attuale, gli attrezzi e gli indizi letti di recente.
function explore(g,view){
 const {s,player:p}=g
 let best,weight=-1,known=false
 for(const item of pieces){
  if(!available(g,item))continue
  const target=required(s,item)
  if(s.heroes.some(h=>h.mission?.id===target.id))continue
  const [notes]=leads[target.id]
  const read=Math.max(-1,...notes.map(id=>s.notes.indexOf(id)))
  // Se manca il foglio conta il lato in cui si legge, non quello del pacco.
  const clue=read<0&&notes.map(id=>objects[id]).find(i=>i.level===p.level)
  const sameSide=Math.abs(p.x)>8&&p.x*(clue||target).x>0
  const score=(target.level===p.level?100:0)+(target.type==='gear'?50:0)+
   (sameSide?10:0)+2*(read+1)
  if(score<=weight)continue
  best=target;weight=score;known=read>=0
 }
 if(!best)return hint('Ricerca di squadra','I compagni sono già al lavoro.','group')
 if(best.level!==p.level){
  const door=exit(p,best.level)
  return point(hint(door.label,'Usa la mano vicino alle scale per cambiare ponte.','map'),p,door,view)
 }
 const [notes,title,detail,icon]=leads[best.id]
 const note=notes.map(id=>objects[id]).find(i=>i.level===p.level)
 if(!known&&note)return hint('Indizio · '+note.label,'Cerca un foglio '+(note.x<-6?'a poppa.':note.x>6?'a prua.':'vicino alle scale.'),'book')
 return hint(title,detail,icon)
}

export function guide(g,view,item=g.playing?g.near():null){
 const {s,player:p}=g
 if(!g.playing)return hint('Fine della corsa','Controlla il riepilogo della squadra.','star')
 const alert=danger(g,view,item)
 if(alert)return alert
 if(s.phase==='market')return square(g,view,item)
 const n=s.pieces.length
 if(n===15)return hint('Tutti i 15 pezzi','Sbarca a Lampedusa dal telefono o dalla cabina 07.','ship')
 if(n===10&&s.time<LINOSA)return hint('Altri 5 pezzi dopo Linosa','Dal telefono scegli lo scalo a Linosa o sbarca a Lampedusa.','ship')
 const action=nearby(g,item)
 if(action)return action
 const start=firstStep(s,p,item,view)
 if(start)return start
 const room=darkRoomAt(p)
 if(room&&!s.light&&!(p.id==='giuseppe'&&p.fx>0)&&pieces.some(i=>
  i.dark&&available(g,i)&&darkRoomAt(i)===room))return torch()
 const next=explore(g,view)
 if(n<8&&s.time>=LAMPEDUSA-60){
  if(next.icon==='map')next.detail=next.title+' per continuare la ricerca.'
  return urgent({...next,title:n===7?'Manca 1 pezzo':'Mancano '+(8-n)+' pezzi'})
 }
 if(n===8||(n>8&&item?.type==='hub'))next.detail+=' Sbarco dal telefono.'
 return next
}
