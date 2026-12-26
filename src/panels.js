import {storiesPanel,storyDetails} from './story-ui.js'
import {boardingPass,updateRoute} from './voyage.js'
import './telefono.css'
import {offlineAvailable,offlinePanel,connectOffline} from './offline.js'
import {entry,waiting,teamCards,ticket,updateAssist} from './lobby.js'
import {icon} from './icons.js'
import {cast,names,objects,levels,posters,clock,pieceLabel} from './world.js'
import {postcardUI} from './postcards.js'
import {stats} from './outcome.js'
import {marketView,buyerView,bindTrade} from './trade-ui.js'
import {LINOSA,LAMPEDUSA} from './game.js'
import {$,button as b,dur,radar,dest,left} from './hud.js'
import {chartMarkup,bindChart} from './chart.js'
import {paintingMarkup,bindPainting} from './paintings.js'
import {zainoMarkup,updateZaino} from './zaino.js'
import './zaino.css'
const row=(a,t)=>'<div class="row"><span>'+a+'</span><strong>'+t+'</strong></div>'
const head=(tag,title)=>'<small class="tag">'+tag+'</small><h2>'+title+'</h2>'
const primary=(act,title)=>b(act,title,'yes')
const dynamic=(mode,text)=>'<span data-live="'+mode+'">'+text+'</span>'
export function panelClocks(g){
 const s=g.s
 if(document.querySelector('.crossing'))updateRoute(g)
 if(document.querySelector('.contactsBody'))updateAssist(g)
 const clockPanel=document.querySelector('[data-charge]')
 if(clockPanel){
  const next=g.recharge
  const secs=clockPanel.querySelector('[data-seconds]')
  const available=next?.ready&&Math.abs(next.until-Number(clockPanel.dataset.charge))<=.12
  const confirm=clockPanel.querySelector('[data-do=restPower]')
  confirm.disabled=!available
  for(const h of g.s.heroes){
   const el=clockPanel.querySelector('[data-person='+h.id+']')
   if(!el)continue
   const text=h.cd>0?Math.ceil(h.cd)+' s':'Pronto'
   if(el.textContent!==text)el.textContent=text
  }
  const msg=!next?'Poteri disponibili':available?'Riposo · '+next.seconds+' s':'Attesa non disponibile'
  if(msg!==secs.textContent)secs.textContent=msg
 }
 const timer=document.querySelector('[data-story-clock]')
 if(timer){
  const at=s.stories[+timer.dataset.storyClock]?.at||0
  const remain=Math.ceil(at-s.time)
  if(remain>0)timer.textContent=remain+' s'
  else timer.parentElement.textContent='Prosegui senza il bonus di velocità'
 }
 for(const x of document.querySelectorAll('#overlay [data-live]')){
  const type=x.dataset.live
  const txt=type==='clock'?clock(s.time):type==='duty'?dur(g.duty.seconds):
   type==='left'?left(s):type==='relay'?dur(Math.max(0,(s.relay?.by||0)-s.time)):'Fermo · '+Math.ceil(s.heroes.find(h=>h.id===type)?.held||0)+' s'
  if(txt!==x.textContent)x.textContent=txt
 }
 // Il compagno può raggiungere il riparo mentre l'altro ha il telefono aperto.
 const advance=document.querySelector('#overlay [data-rest]')
 if(advance){
  const next=g.nextBreak
  const available=next?.until===Number(advance.dataset.rest)
  advance.disabled=!available||!next.ready
  const notice=document.querySelector('#overlay [data-shelter]')
  if(notice){
   const label=available?shelterLabel(next):'Il turno è cambiato.'
   if(notice.textContent!==label)notice.textContent=label
  }
 }
}
function shelterLabel(next){
 if(next.count>1)return 'Al riparo '+next.safe+' / '+next.count+(next.ready?' · Squadra pronta':' · Cabina 07 o armadietti blu')
 return next.ready?'Sei al riparo. Puoi aspettare il cambio di guardia.':'Entra in un armadietto blu o torna nella cabina 07 per aspettare il prossimo turno.'
}
function waitButton(next,confirm=false,online=false){
 const message=confirm?(online?'Proponi alla squadra':'Avanti fino alle '+clock(next.until)):'Prossimo turno · '+clock(next.until)
 return b((confirm?'advance:':'waitUntil:')+next.until,message,confirm?'yes':'link',
  'data-rest="'+next.until+'"'+(next.ready?'':' disabled'))
}
const details=(title,text)=>'<h3>'+title+'</h3><p>'+text+'</p>'
const go=(act,ico,title)=>b(act,icon(ico,20)+title,'link')
const gear=s=>s.gear.length?s.gear.map(id=>objects[id].label).join(' · '):'Nessun attrezzo'
const notes=s=>s.notes.length?s.notes.slice().reverse().map(id=>details(objects[id].label,objects[id].hint)).join(''):'<p>Leggi i fogli segnati con ! a bordo. Il primo è appena fuori dalla cabina 07, tra le scale.</p>'
function volumeKnob(key,label,ctx){
 const n=Math.round(100*ctx[key])
 return '<label class="volume"><span>'+label+'</span><input type="range" min="0" max="100" step="1" data-volume="'+key+'" value="'+n+'" aria-label="'+label+'"><output id="'+key+'Label">'+n+'%</output></label>'
}
const guide=`
 ${head('Manuale di bordo','Come si gioca')}
 ${details('01  •  Cabina 07','Dopo il filmato di un minuto, tocca la mano vicino al tavolo per il briefing. Girati verso la porta alle tue spalle e leggi il foglio giallo fra le scale. Segui i cartelli per il garage e il ponte sole.')}
 ${details('Muovi la visuale','Trascina su un punto libero dello schermo per guardarti intorno. Il joystick si muove nella direzione della visuale. Tocca due volte per centrare la camera dietro al personaggio.')}
 ${details('02  •  Resta nell’ombra','Muoviti col pollice sinistro. Tocca l’omino per il passo furtivo, la mano per interagire. Nasconditi negli armadietti blu. Se l’allerta rossa raggiunge il 100%, finisci al carcere di Petrusa.')}
 ${details('03  •  Cellulare','Attiva il radar per localizzare le ronde. La torcia illumina i nascondigli, ma ti rende più visibile. Chiama un amico per prenderne il controllo e tocca la sua abilità per attivarla.')}
 ${details('Foto e Rotta','La fotocamera del gioco permette di scattare e conservare foto sul dispositivo. Apri l’album per trovare i soggetti. Il tempo scorre anche nel mirino. In Rotta vedi quanti pezzi restano sui ponti.')}
 ${details('Storie di bordo','Leggi i messaggi in Storie. Scegli un racconto e segui il rombo verde. Dopo le prime due tappe puoi scegliere il percorso breve o quello lungo. Il bonus di velocità è facoltativo. La progressione si salva agli scali.')}
 ${details('Oggetti vicini','Tocca il simbolo dell’oggetto che vuoi usare. Anche la mano e il nome in basso interagiscono con l’oggetto selezionato. Se è fuori campo, la freccia accanto al nome indica da che parte girarti.')}
 ${details('Intesa','Alterna i personaggi al recupero dei pacchi. Due ritrovamenti di due compagni diversi in due minuti valgono 10 punti e 8 secondi di ricarica per tutta la squadra.')}
 ${details('Stanze senza luce','In cabina 12, nel deposito di prua e nella cella frigo cerca le luci rosse delle porte. Usa il tasto rapido per accendere la torcia e trascina per orientarla. Al buio le guardie vedono meno. I cani continuano a fiutarti.')}
 ${Object.values(cast).map(([name,skill,info])=>details(name+' · '+skill,info)).join('')}
 ${details('04  •  Ostacoli','I cani fiutano in tutte le direzioni. Evita telecamere, carabinieri e sicurezza. Alcuni passeggeri escono di corsa dall’area di accoglienza. Urti e rumori richiamano le ronde.')}
 ${details('05  •  La traversata','Hai 32 minuti fino a Linosa e altri 15 fino a Lampedusa. Da 8 pezzi puoi anticipare lo sbarco dal telefono o dalla cabina 07. In singolo i checkpoint si salvano sul dispositivo e il tempo si ferma nei menu e durante le prove.')}
 ${details('Squadra online','Invita altri giocatori con il codice stanza. Ogni telefono salva i due scali, anche per ricreare la stanza. Usate il telefono per scambiarvi segnali. Tocca un invito al raduno o una richiesta di aiuto per rispondere «Arrivo». Se fermano un compagno, raggiungilo entro 45 secondi e tocca la mano. Per saltare una tratta o concludere il mercato, votate tutti. L’ultima vendita aspetta il soccorso. Chi è ancora in fermo alla chiusura della piazza fa perdere la partita alla squadra.')}
 ${details('Sosta breve','Se la squadra è al riparo o in cabina 07, tocca il tasto del potere mentre si ricarica, oppure apri Rotta. Passa solo il tempo necessario al gruppo per tornare pronto, senza superare il cambio turno.')}
 ${details('Fra un turno e l’altro','Completa una staffetta, poi entra in un armadietto blu o rientra nella cabina 07. Apri Incarichi per passare al turno successivo. Il salto si ferma prima di ogni scalo. In cooperativa servono tutti al riparo e il voto unanime.')}
 ${details('06  •  Piazza Brignone','In 12 minuti, contratta con i clienti segnati in verde e segui le offerte di fum.io. Ogni pezzo conservato vale 30 punti. Dopo il bonus puoi saltare al prossimo contratto. Con tutti e tre gli attrezzi, Giuseppe stima quanto puoi rilanciare in ogni trattativa. Puoi terminare la partita dal telefono.')}
 ${details('Cartoline','Chiusa la partita in piazza, tocca la fotocamera nei risultati. Puoi salvare in PNG una foto del gruppo o cinque vedute della piazza con il tuo punteggio.')}
 ${details('Tastiera','WASD o frecce per camminare, IJKL o trascinamento col mouse per la visuale, Q per la torcia, Maiusc per il passo furtivo, E per la mano, Spazio per il potere, F per il telefono, M per la mappa, Esc per la pausa.')}
 ${details('Poteri in squadra','Apri Chiama. Il comando sotto il nome di un compagno libero usa il suo potere dal punto in cui si trova, senza cambiare personaggio. Deve essere entro 10 m sul tuo ponte. Quando Giuseppe attiva gli infrarossi, i radar vicini mostrano anche i pacchi nel raggio di 10 m.')}
 ${details('Staffette','Nel telefono scegli Incarichi e poi Segui la staffetta. Ti mostreremo dove andare, chi serve e il tempo rimasto. Tocca il suggerimento per rivedere la missione.')}
 ${details('Una storia di fantasia','Il viaggio della Costanza I di Sicilia segue gli orari notturni della Sansovino. Gli eventi e i ruoli dei personaggi sono immaginari.')}
`
function app(id,i,label,c,active=false){
 return b(id,'<i style="background:'+c+'">'+icon(i,28)+'</i><span>'+label+'</span>','app'+(active?' live':''))
}
const sos=()=>b('ping:rescue',icon('radar',18)+' Chiedi soccorso','sendSOS')
function phone(g) {
 const s=g.s,held=g.net&&g.player.held>0
 return `<div class="mobilebar">P.I.T.I.O <span>▂▄▆  4G</span></div>
 <div class="phoneclock">${clock(s.time)}</div><div class="phonedate">${dest(s)} fra ${left(s)}</div>
 ${!held&&s.phase==='ship'&&s.pieces.length>=8?go('depart','ship','Vai a Lampedusa · '+s.pieces.length+'/15'):''}
 ${held?'<div class="signals">'+sos()+'</div>':g.net?'<div class="signals">'+b('ping:here','Raduno')+b('ping:help','Aiuto')+b('ping:danger','Pericolo')+'</div>':''}
 <div class="apps">${app('crew','group','Chiama','#48dfbc')}${app('radar','radar',s.radar?'Radar ON':'Radar','#88c5fa',s.radar)}
 ${app('light','light',s.light?'Torcia ON':'Torcia','#ffdb82',s.light)}${app('map','map','Mappa','#f6a982')}
 ${app('notes','book','Indizi','#d6c6fb')}${app('inventory','bag','Zaino','#ffc77c')}
 ${app('quests','star','Incarichi','#ff9b94')}${app('market','cash','fum.io','#b6fa84')}
 ${app('stories','chat','Storie','#6ef5db',g.trackedStory!=null)}${app('camera','camera','Foto','#f6bd58')}
 ${app('route','ship','Rotta','#a7cafc')}${app('settings','full','Opzioni','#eee9db')}</div>`
}
function briefing(g){
 const s=g.s,n=s.pieces.length,before=s.time<LINOSA
 const canLand=n>=8
 const group=before&&n<10?'Prima di Linosa ne puoi trovare 10. Gli altri 5 si sbloccano allo scalo.':
  before?'Trovati tutti i pezzi di questa tratta. Puoi aspettare o saltare a Linosa.':
  n===15?'Tutti i pezzi sono al sicuro. Si va in piazza!':'Le zone sigillate alla partenza si sono riaperte.'
 const goal=canLand?(n===15?'Recupero completo':'Puoi sbarcare con '+pieceLabel(n)):'Recupera almeno 8 pezzi'
 const [speaker,advice]=n===15?['miky','Da fum.io controlla i prezzi e tieni da parte qualche pezzo.']:
  !s.notes.includes('n1')&&!s.gear.includes('chiave')?['kate','Trascina per girarti. Ho lasciato un biglietto giallo tra le scale.']:
  !s.gear.includes('chiave')?['kate','Ho perso la chiave fra i letti di poppa. Segui i cartelli oltre le scale.']:
  !s.gear.includes('badge')?['barbara','La chiave è nello zaino. Nel garage c’è ancora un badge da trovare.']:
  !s.gear.includes('scala')?['miky','Avete guardato fra gli attrezzi? Con la scala arriviamo più in alto.']:
  before&&n===10?['giuseppe','Se vuoi proseguire la ricerca, scegli Fermati a Linosa nella schermata di sbarco.']:
  ['giuseppe','Siamo attrezzati. Rileggi gli indizi sul telefono e scegli il prossimo ponte.']
 const actions=(canLand?primary('depart','Vai a Lampedusa'):'')+primary('close','Esplora')
 return head('Cabina 07 · '+dynamic('clock',clock(s.time)),'Briefing')+
  '<div class="hubCols"><div class="hubRoute">'+
   '<div class="hubMeter"><div>Squadra<strong>'+n+' / 15</strong></div><div>'+dest(s)+'<strong>'+dynamic('left',left(s))+'</strong></div></div>'+
   details(goal,group)+
   '<div class="hubActions">'+actions+'</div>'+go('map','map','Apri mappa')+'</div>'+
   '<div class="hubMore"><div class="dispatch"><img src="/portraits/'+speaker+'.webp" alt=""><div>'+details(names[speaker],advice)+'</div></div>'+
   details(g.duty.name,g.duty.text)+task(g,true)+
   go('stories','chat','Storie di bordo')+go('quests','star','Incarichi della squadra')+
   (canLand?'':details('Sbarco anticipato','Da 8 pezzi puoi saltare a Lampedusa anche dal telefono.'))+'</div></div>'
}
function task(g,optional=false){
 const job=g.job
 if(!job)return ''
 const next=g.nextBreak
 return row((optional?'Staffetta facoltativa':'Staffetta')+' · '+dynamic('duty',dur(g.duty.seconds)),job.step+' / '+job.total)+details(job.title,job.done?job.text:
  names[job.hero]+' → '+job.target.label+' ('+levels[job.target.level].name+'). '+job.text+'. Segui il cerchio giallo sulla mappa. Completa il percorso entro il cambio di turno per 25 punti.')+
  (next?'<p data-shelter>'+shelterLabel(next)+'</p>'+waitButton(next):job.done?'':go('track','star',g.trackedTurn===g.s.turn?'Torna alla ricerca':'Segui la staffetta'))
}
function map(g,index){
 const l=levels[index]
 const pieces=l.items.filter(i=>i.type==='piece'&&(!i.after||g.s.time>=LINOSA))
 return '<div class="chartHead"><div>'+head('Planimetria',l.name)+'</div>'+
 (index===3?'':'<div class="tabs">'+levels.slice(0,3).map((lvl,j)=>b('level:'+j,['Cabine','Garage','Sole'][j],j===index?'chosen':'','aria-pressed="'+(j===index)+'"')).join('')+'</div>')+
 '</div>'+chartMarkup(index,g.player.level===index)+
 (index===3?'':
 row('Pezzi recuperati sul ponte',pieces.filter(i=>g.s.pieces.includes(i.id)).length+' / '+pieces.length)+
 '<p>'+(g.antenna?'Il radar acceso mostra i pezzi entro 10 m. Con gli infrarossi di Giuseppe vedi tutto il ponte.':'Attiva gli infrarossi di Giuseppe per vedere i pezzi.')+' I locali scuri hanno porte arancioni. Il radar mostra le pattuglie e il raggio visivo, senza tener conto dei muri.</p>')+
 task(g)+go('radar','radar',g.s.radar?'Spegni radar':'Attiva radar')
}
export function panel(id,ctx){
 const {game:g,mode,muted,crt,best,saveName,detail}=ctx,s=g.s,p=g.player
 const overlay=$('#overlay')
 let content='',back='close',cls='',noClose=false
 if(['route','stories','crew','map','inventory','light','quests','notes','market','settings'].includes(id))back='phone'
 if(id==='online'){
  cls='bookingPanel';content=entry(ctx);noClose=true
 }else if(id==='lobby'){
  cls='bookingPanel'+(ctx.net?.mode==='lobby'?' room':'');content=waiting(ctx.net);noClose=true
 }else if(id==='help'){
  content=(offlineAvailable()?go('offline','ship','Gioca senza rete'):'')+guide+go('credits','anchor','Crediti e luoghi')+primary(mode==='menu'?'close':'pause','Ho capito')
  if(mode==='game')back='pause'
 }else if(id==='offline'){
  content=head('P.I.T.I.O · Singolo','Modalità aereo')+offlinePanel()
  back=mode==='menu'?'help':'settings'
 }else if(id==='credits'){
  content=head('P.I.T.I.O','Crediti e luoghi')+
   details('Costanza I di Sicilia','La nave del racconto segue gli orari della corsa notturna della Sansovino. Personaggi ed eventi sono di fantasia.')+
   details('Piazza Brignone','Pianta e arredi ricostruiti da cartografia, ortofoto e foto della piazza. Le parti non documentate sono stime.')+
   '<p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">Dati cartografici © OpenStreetMap contributors</a><br><a href="https://map.sitr.regione.sicilia.it/gis/rest/services/ortofoto/ortofoto_2019_20cm_sicilia/ImageServer" target="_blank" rel="noopener noreferrer">Ortofoto AGEA 2019 · SITR Regione Siciliana</a><br><a href="https://www.sitr.regione.sicilia.it/geoportale/it/Metadata/Details/132" target="_blank" rel="noopener noreferrer">Carta Tecnica Numerica · SITR Regione Siciliana</a></p>'+
   details('Arte e sonoro','Modelli in Blender, motore Three.js. Musica originale Pelagie, effetti ambientali e sei voci sintetiche per i dialoghi italiani.')+
   details('Caratteri','Anton, Barlow e Barlow Condensed.')+
   (import.meta.env.PROD?'<p><a href="/licenze.html" target="_blank" rel="noopener noreferrer">Licenze di font e librerie</a></p>':'')+go('help','back','Manuale di bordo')
  back='help'
 }else if(id==='phone'){
  content=phone(g);cls='phone'
 }else if(id==='route'){
  cls='routePanel'
  content=head('Biglietto di bordo','Le Pelagie')+boardingPass(g,left(s),
   (s.phase==='market'?primary('market','Apri fum.io'):
    (s.pieces.length>=8?primary('depart','Vai a Lampedusa · '+s.pieces.length+'/15'):'')+
    go('map','map','Mappa')+
    (g.recharge?.ready?go('charge','clock','Riposa'):'')+
    (g.nextBreak?.ready?waitButton(g.nextBreak):'')))
 }else if(id==='stories'){
  cls='stThreads';content=storiesPanel(g)
 }else if(id==='episode'){
  back='stories';cls='stOpen';content=storyDetails(g,+detail)
 }else if(id==='crew'){
  cls='contactsPanel'
  content=head('Squadra · '+s.pieces.length+' / 15 pezzi','Rubrica')+'<div class="contactsBody">'+
   (ctx.net&&p.held?sos()+'<p>Sei in fermo. Un compagno deve raggiungerti e liberarti con la mano.</p>':
   '<p>'+(ctx.net?'Tocca chi è online per chiedere aiuto. Con un compagno libero puoi cambiare ruolo o chiedere un potere entro 10 m.':'Tocca il ritratto per cambiare ruolo. Entro 10 m puoi chiedere un potere e continuare a muoverti con il tuo personaggio.')+'</p>')+
   teamCards(g)+(s.phase==='ship'?details('Intesa · '+(s.links||0)+' '+(s.links===1?'riuscita':'riuscite'),'Due personaggi diversi che trovano un pezzo a testa entro 2 minuti fanno guadagnare 10 punti e riducono le ricariche di 8 secondi. Contano anche i compagni in ricerca.')+
   (s.relay&&s.relay.by>s.time?row('Ultimo recupero · '+names[s.relay.hero],dynamic('relay',dur(s.relay.by-s.time))):''):'')+'</div>'
 }else if(id==='quests'){
  content=head('Squadra','Incarichi')+task(g)+go('map','map','Mappa')+g.quests.map(q=>row(names[q.id],q.done?'Completato':q.count+' / '+q.total)+details(q.label,q.reward+' · 50 punti')).join('')
 }else if(id==='inventory'){
  const kit=gear({gear:s.gear.filter(id=>objects[id]?.type==='gear')})
  const bag=overlay.querySelector('.zainoPanel')
  if(bag)return updateZaino(bag,g,kit)
  cls='zainoPanel';content=zainoMarkup(g,kit)
 }else if(id==='notes'){
  content=head('Archivio','Indizi')+notes(s)
 }else if(id==='art'){
  cls='artPanel'
  content=paintingMarkup(posters[detail],s.arts.length,!!overlay.querySelector('[data-do^="art:"]'),!!ctx.award)
 }else if(id==='note'){
  content=head('Indizio · '+s.notes.length+'/8'+(ctx.award?' · +50 pt':''),objects[detail].label)+'<p class="paper">'+objects[detail].hint+'</p>'+primary('close','Conserva nel telefono')
 }else if(id==='map'){
  content=map(g,Number(detail));cls='mapPanel'
 }else if(id==='hub'){
  cls='hubPanel';content=briefing(g)
 }else if(id==='market'){
  cls='fumPanel';content=marketView(g)
 }else if(id==='buyer'){
  cls='fumPanel fumBuyer';content=buyerView(g,detail)
 }else if(id==='charge'){
  cls='chargePanel'
  const next=g.recharge
  if(!next||!next.ready){
   content=head('Orologio di bordo','Sosta breve')+'<p>Per ricaricare i poteri, restate tutti al riparo o nella cabina 07 prima del cambio di turno.</p>'+primary('close','Continua')
  }else{
   content='<div data-charge="'+next.until+'">'+head('Al riparo','<span data-seconds>Riposo · '+next.seconds+' s</span>')+
    '<div class="chargeRoster">'+s.heroes.map(h=>'<div><img src="/portraits/'+h.id+'.webp" alt=""><b>'+names[h.id]+'</b><span data-person="'+h.id+'">'+(h.cd?Math.ceil(h.cd)+' s':'Pronto')+'</span></div>').join('')+'</div>'+
    '<p>La nave e le ronde proseguono. I compagni interrompono le ricerche. Il tempo della sosta conta per le consegne rapide.</p>'+
    primary('restPower',ctx.net?'Proponi la sosta':'Ricarica tutti')+go('close','back','Resta in gioco')+'</div>'
  }
 }else if(id==='waitUntil'){
  const next=g.nextBreak
  if(next?.until!==Number(detail)){
   content=head('Orologio di bordo','Attesa conclusa')+primary('close','Continua')
  }else{
   const shift=next.kind==='turno'
   content=head((shift?'Staffetta completata':'Contratto concluso')+' · '+clock(next.until),shift?'Prossimo turno?':'Prossimo contratto?')+
    '<p>'+(shift?'Le ronde continuano a muoversi, i poteri si ricaricano e i compagni fermano le ricerche. Il tempo fino allo scalo si accorcia.':'Le offerte attuali scadono. Incasso e pezzi restano tuoi. Avrai meno tempo prima della chiusura.')+'</p>'+
    (shift?'<p data-shelter>'+shelterLabel(next)+'</p>':'')+
    (ctx.net?'<p>Tutti i giocatori devono confermare.</p>':'')+
    waitButton(next,true,ctx.net)+go('close','back',shift?'Continua la ricerca':'Resta in piazza')
  }
 }else if(id==='depart'){
  content=head('Sbarco disponibile · '+s.pieces.length+'/15','Vai a Lampedusa?')+
   '<p>La squadra sbarcherà con '+s.pieces.length+' pezzi. Quelli rimasti a bordo andranno persi in questa partita. Avrai 12 minuti per trattare in piazza.</p>'+
   primary('sail:lampedusa',ctx.net?'Proponi lo sbarco':'Sbarca con '+s.pieces.length+' pezzi')+
   (s.time<LINOSA?go('sail:linosa','ship','Fermati a Linosa'):'')+go('close','back','Continua a cercare')
 }else if(id==='confirmFinish'){
  content=head('fum.io','Chiudi il mercato?')+'<p>Hai ancora '+pieceLabel(g.stock)+' e '+dynamic('left',left(s))+' di tempo. Ogni pezzo tenuto vale 30 punti aggiuntivi.</p>'+primary('finish','Sì, conta i punti')+go('close','back','Resta in piazza')
 }else if(id==='pause'||id==='settings'){
  if(id==='pause')content=head('P.I.T.I.O · '+dynamic('clock',clock(s.time)),ctx.net?'Partita online':'In pausa')+
   (ctx.net?ticket(ctx.net)+'<p>Il tempo continua per tutti. La pausa di squadra richiede il voto dei presenti.</p>'+go('pauseGroup','pause','Chiedi una pausa'):'')+
   row('Checkpoint',(saveName||'Nessuno')+(ctx.net&&ctx.temporary?.(g.save?.time)?' · In questa scheda':''))+primary('close','Riprendi')
  else content=head('Telefono','Opzioni')
  content+=volumeKnob('musicVolume','Musica',ctx)+volumeKnob('effectsVolume','Effetti',ctx)+volumeKnob('voiceVolume','Dialoghi',ctx)+go('sound',muted?'mute':'sound',muted?'Attiva audio':'Disattiva audio')+go('crt','eye','Filtro CRT · '+(crt===0?'Spento':crt===1?'Forte':'Classico'))+
   go('captions','book','Sottotitoli · '+(ctx.captions?'In gioco':'Solo filmati'))+
   go('quality','eye','Grafica · '+({auto:'Automatica',performance:'Prestazioni',quality:'Fedele'}[ctx.quality]||'Automatica'))+
   (offlineAvailable()?go('offline','ship','Gioca senza rete'):'')+
   go('hints','book',ctx.hints?'Indizi · Essenziali':'Indizi · Solo emergenze')+
   go('full','full','Schermo intero')+go('help','help','Come si gioca')+go('confirmHome','back','Torna al titolo')
 }else if(id==='confirmHome'){
  content=head('P.I.T.I.O','Lascia la partita?')+'<p>'+(ctx.net?'Il personaggio tornerà ai compagni. Conserva il codice per rientrare.':saveName?'Ricomincerai dal checkpoint di '+saveName+'.':'Non hai ancora raggiunto Linosa. Perderai i progressi di questa partita.')+'</p>'+primary('home','Torna al titolo')+go('close','play','Continua a giocare')
 }else if(id==='new'){
  content=ctx.earlier?
   head('P.I.T.I.O','Salvataggi')+
   row('Pezzi a Lampedusa',g.save.pieces.length+' / 15')+go('start','ship','Riprendi a Lampedusa')+
   row('Pezzi a Linosa',ctx.earlier.pieces.length+' / 15')+go('fromLinosa','ship','Riprendi a Linosa')+
   '<p>Se riparti da Linosa, il prossimo sbarco aggiornerà il risultato di Lampedusa.</p>'+go('confirmNew','back','Nuova partita'):
   head('P.I.T.I.O','Nuova partita?')+'<p>Il salvataggio di '+saveName+' verrà sostituito.</p>'+primary('startOver','Ricomincia dal porto')+go('close','back','Annulla')
 }else if(id==='confirmNew'){
  content=head('P.I.T.I.O','Torna al porto?')+'<p>La nuova partita cancellerà entrambi i salvataggi in singolo.</p>'+primary('startOver','Ricomincia dal porto')+go('close','back','Annulla')
 }else if(id==='caught'||id==='lost'){
  noClose=true;cls='outcome'
  content=head(id==='caught'?'Carcere di Petrusa · Agrigento':'Molo di Lampedusa',id==='caught'?'Beccati!':'Sotto quota')+
   '<p>'+(id==='caught'?'La pattuglia vi ha riconosciuti.':'Servivano 8 pezzi allo sbarco. Hai recuperato '+pieceLabel(s.pieces.length)+'.')+'</p>'+
   (ctx.net&&!ctx.net.leader?'<p>Il caposquadra può riavviare dal checkpoint.</p>':primary('retry','Riprova da '+(saveName||'Cabina 07')))+go('home','back','Titolo')
 }else if(id==='album'){noClose=true;cls='albumView';content=postcardUI(detail||0)
 }else if(id==='end'){noClose=true;cls='results';content=stats(g,best,ctx.photoBadge?.())}
 overlay.className=id==='album'?'album':id==='caught'?'bars':id==='lobby'||id==='online'?'booking':''
 const previousChart=id==='map'&&overlay.querySelector('.chartWindow')?.view
 overlay.innerHTML='<section role="dialog" aria-modal="true" class="panel '+cls+'">'+(noClose?'':b(back,icon(back==='phone'||back==='pause'||back==='stories'?'back':'close',20),'x','aria-label="Indietro"'))+content+'</section>'
 if(ctx.net&&p.held){
  for(const button of overlay.querySelectorAll('button[data-do]')){
   const act=button.dataset.do.split(':')[0]
   if(['light','radar','camera','support','swap','call','recall','scout','sail','advance','restPower'].includes(act))button.disabled=true
  }
 }
 overlay.hidden=false
 if(id==='route')updateRoute(g)
 if(id==='art')bindPainting(overlay.querySelector('.artPanel'))
 if(id==='map'){
  const chart=$('#chart')
  radar(chart,g,false,Number(detail),ctx.sneak,ctx.view)
  bindChart(chart,g,Number(detail),previousChart)
 }
 if(id==='buyer')bindTrade(overlay,g)
 if(id==='offline')connectOffline()
}
