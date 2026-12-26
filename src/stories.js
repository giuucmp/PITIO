import {reachDistance} from './interaction.js'
import {checkAct} from './activities.js'
import {names,cast} from './world.js'

// I bersagli sono postazioni della nave, non modificano le hitbox di scale,
// casse o quadri esistenti. L’orientamento è quello del fronte del modello.
const spot=(asset,level,x,z,yaw,place)=>({asset:'st_'+asset,level,x,z,yaw,place})
const cabin=(a,x,z,yaw,l)=>spot(a,0,x,z,yaw,l)
const hold=(a,x,z,yaw,l)=>spot(a,1,x,z,yaw,l)
const deck=(a,x,z,yaw,l)=>spot(a,2,x,z,yaw,l)
const action=(title,target,line,options={})=>({kind:'stop',title,target,line,...options})
const task=(kind,difficulty)=>({kind,difficulty})
const offer=(title,target,line,easy,hard)=>action(title,target,line,{kind:'choice',choices:[easy,hard]})

// Barbara. Una sfilata improvvisata nella sala di poppa.
const costume=cabin('dress',-43.9,-4.8,-1.7,'Piano bar')
const tagDesk=cabin('bell',-18.7,3.98,2.95,'Guardaroba')
const wrongBag=hold('bagRed',-17.35,-5.85,0,'Baia di poppa')
const blueBag=hold('bagBlue',-40.8,3.8,3.14,'Camion di poppa')
const greenBag=hold('bagGreen',33.1,2.7,-1.35,'Stiva di prua')
const model=deck('dress',-3.85,-1.85,.59,'Riparo centrale')
const fan=deck('amp',36.15,-1.65,-1.25,'Palco esterno')
const bFirst=[
 action('Ritira i cartellini',tagDesk,'O bischeri, c’è la serata di gala e la cantante è in tuta. La valigia dei vestiti? Partita per conto suo. Abbiniamo i cartellini.',task('pairs',0)),
 offer('Esamina il trolley',wrongBag,'La rossa è piena di costumi da bagno. Abito e accessori viaggiano separati. Quanto facciamo le cose in grande?',
  ['Il trolley blu','Prendi il trolley con l’ancora e fila al piano bar.'],
  ['Serata di gala','Cerca il cuore verde e prepara un secondo palco al vento.'])
]
const bLast=[
 action('Sistema l’abito',costume,'Mizzica, il vestito le va lungo un palmo. Due spille al punto giusto e ci siamo. Mi date il microfono?',task('pairs',1)),
 action('Lancia il bis',deck('amp',-39,-8,.6,'Palco di poppa'),'Il comandante ha cambiato l’annuncio. Dice che il concerto si fa quassù. E ora tutti a battere le mani!',task('beat',0)),
 action('Prendi la scena',cabin('amp',-51.2,1.96,2.45,'Piano bar'),'La cantante ha il mal di mare. O ragazzi, mi tocca fare anche la diva. Una piroetta e un bacio al brigadiere.',{skill:'barbara'})
]
const bShort=[
 action('Prendi il trolley blu',blueBag,'L’ancora sulla targhetta, proprio lui. Ora portiamolo alla sarta di poppa prima che ricominci il ritornello.',{start:75})
]
const bLong=[
 action('Prendi il cuore verde',greenBag,'Nel trolley verde ci sono tre strascichi. Se me ne cresce uno lo attacco al traghetto.'),
 action('Apri il camerino',model,'Vedete la sciarpa gialla? Al primo colpo di vento finisce a Malta. Fermatela con le mollette numerate.',task('pairs',2)),
 action('Accendi la passerella',fan,'Manca la corrente ai fari. Le luci della passerella sono spente e in prima fila ci sono pure le divise.',{...task('grid',0),start:84})
]

// Giuseppe. Una dedica radio di una bambina ha perso il destinatario.
const receiver=cabin('radio',13.37,-3.85,.89,'Salottino di prua')
const mast=deck('aerial',-37.65,7,1.4,'Scialuppe di poppa')
const rFirst=[
 action('Recupera il segnale',receiver,'Sull’Ulefone sento una voce nella radio del bar. «Papà, buon…» e poi fruscio. Vediamo se si prende meglio da fuori.',task('wave',0)),
 offer('Orienta la parabola',mast,'Il segnale arriva da una radio di Linosa. Il ricevitore ci dà due strade per ritrovare il resto della dedica.',
  ['Ascolto diretto','Segui la portante dalle antenne del ponte sole.'],
  ['Stereo pulito','Ripara il ripetitore in garage. Servono due canali.'])
]
const rShort=[
 action('Misura la portante',deck('meter',24.2,-4,-.22,'Antenne di prua'),'Il vento sposta la frequenza. Sul monitor devo vedere la stessa traccia due volte. Così la puliamo.',{...task('wave',1),start:79})
]
const rLong=[
 action('Riavvia il banco',hold('fuses',-4.2,-8.7,.1,'Retro dei veicoli'),'Un fusibile ossidato. I pulsanti muovono intere file. Riaccendiamo il banco per prendere il canale sinistro.',task('grid',1)),
 action('Isola la voce',hold('meter',39,-4.8,-.4,'Officina di prua'),'Non è la frequenza del porto. Qualcuno sta cantando piano. Allinea le due onde per recuperare la prima parte.',task('wave',2)),
 action('Cattura il ritornello',deck('radio',-24.2,-10.7,.34,'Balaustra di poppa'),'La sento! «Papà, tanti auguri». Con il radar acceso, registriamo il pezzo buono e portiamolo al banco centrale.',{radar:true,start:88})
]
const rLast=[
 action('Leggi il tracciato',hold('meter',11.35,-4.6,-.52,'Banco di misura'),'La scheda scalda solo quando la bimba parla. Accendo la termica. Se vedete un puntino rosso in più, è il mio caffè.',{skill:'giuseppe'}),
 action('Trova il canale',cabin('radio',-32.8,-9.6,.41,'Poltrone di poppa'),'«…auguri per i tuoi sessanta.» È il compleanno del nostromo, lo sapevate? Passatemi il cavo della filodiffusione.',task('wave',2)),
 action('Trasmetti gli auguri',deck('aerial',46.1,-3.75,.45,'Trasmettitore di prua'),'Nostromo, salga in plancia. C’è mezza Linosa che le vuole fare gli auguri. E spegnete quella suoneria, per favore.',{radar:true,...task('pairs',1)})
]

// Miky. Ricostruire il brano da suonare col trio di bordo.
const consoleA=cabin('mixer',-7.15,2.1,1.43,'Postazione DJ')
const backstage=hold('fuses',20.95,-.22,.72,'Quadro di prua')
const mFirst=[
 action('Ridai corrente',consoleA,'Mbare, sale il ritmo e salta il quadro. Meno male che ho portato il giradischi. Accendete tutte le spie.',task('grid',0)),
 offer('Scegli il vinile',backstage,'Ho trovato due dischi nelle casse del gruppo. Uno ha la copertina gialla come l’oro e l’altro come un tramonto a Catania.',
  ['Valzer del molo','Ritmo lento. Passa a prendere il basso in coperta.'],
  ['La cassa di Catania','Doppio tempo e due amplificatori supplementari.'])
]
const mShort=[
 action('Cerca il basso',deck('amp',15.8,5.45,-2.62,'Cassa di prua'),'Il disco ha un solco solo ma basta. Fatemi sentire il battere. Poi corriamo a prendere il tecnico.',{...task('beat',0),start:90})
]
const mLong=[
 action('Alza il volume',hold('amp',-48.5,9.55,.18,'Cassa di poppa'),'Si sente solo il basso. Ci serve pure la mandola. Per gli ottoni passate dal salottino.',task('beat',1)),
 action('Controlla i cavi',cabin('fuses',33.3,1.4,3.14,'Pannello di prua'),'Ho staccato un cavo dal computer per farci stare la spina. Tre strumenti in mono. Rimetteteli in stereo, va’.',task('grid',2)),
 action('Prova il ritornello',deck('mixer',-24.65,5.6,-1.7,'Scialuppe di poppa'),'Adesso sì! Mbare, la prima che balla è la scialuppa. Prima del cambio, torniamo dal tecnico.',{...task('beat',2),start:100})
]
const mLast=[
 action('Libera il palco',cabin('amp',42.75,-1.2,1.4,'Ingresso del bar'),'Quelli della security chiedono un biglietto. Gli racconto come funziona il Bitcoin. Due minuti e ci lasciano il palco.',{skill:'miky'}),
 action('Apri il microfono',deck('fuses',-13.2,-4.2,-1.35,'Palco superiore'),'Uno, due, prova. Gli ottoni fanno un rumore da tromba della nave. Appena torna la corrente attacchiamo il finale.',task('grid',1)),
 action('Suona il finale',consoleA,'Basso, mandola e fiati. Il capitano vuole sentirla pure in plancia. Vai, che a sto giro non vendo niente!',task('beat',1))
]

// Kate. Un turno di rosticceria fra stiva, bar e coperta.
const pass=cabin('food',8.85,-1.6,-1.33,'Retro del salone')
const fridge=hold('ice',-49.36,4.3,-2.6,'Cella frigo')
const kFirst=[
 action('Leggi la comanda',pass,'Un vassoio per quattro è diventato un ordine per tutto il ponte. Martorana mi ammazza. Mi date una mano coi gusti?',task('menu',0)),
 offer('Scegli il servizio',cabin('bell',46.1,-.95,-1.63,'Bar di prua'),'Il barista ha finito i piatti. Possiamo fare le classiche al ragù, oppure ordinare anche i vassoi piccoli per la degustazione.',
  ['Servizio al banco','Un viaggio alla cella e un vassoio da consegnare.'],
  ['Assaggio per tutti','Tre fermate per i gusti speciali, dal garage alle scialuppe.'])
]
const kShort=[
 action('Apri il frigo',fridge,'La lampadina del frigo non va. Prendete i piselli e la provola. Io ho le mani piene di riso.',{light:true,start:88})
]
const kLong=[
 action('Prepara i vassoi',cabin('food',-23.7,3.09,-2.85,'Tavolini di poppa'),'La signora della dodici ha cambiato idea tre volte. Dividiamo i gusti, il cuoco ha scritto tutto sul foglietto.',task('menu',1)),
 action('Cerca le bibite',fridge,'Le bibite stanno in fondo alla cella, dietro le casse azzurre. Fate luce che ho appena messo un piede in un secchio.',{light:true}),
 action('Servi la coperta',deck('food',42.75,-8.7,-1.4,'Balaustra di prua'),'Per chi è la prima? Guardate i numeri, il cuoco ha segnato tutto. E adesso via dal vento prima che si freddi il resto.',{...task('menu',2),start:80})
]
const kLast=[
 action('Consegna al marinaio',cabin('bell',-49.8,5.1,.65,'Corridoio di poppa'),'Siamo arrivati! Il marinaio voleva solo chiedere l’ora. Ha cambiato idea appena ha visto il vassoio.',task('pairs',0)),
 action('Lascia un assaggio',deck('food',-12.65,8.4,.46,'Panca di poppa'),'Quello che segue il profumo da tre ponti ha quattro zampe. Meno male che sull’ultimo vassoio ne avevo messa una in più.',{skill:'kate'}),
 action('Chiudi la comanda',pass,'Ragù, burro e pistacchio. Questa è per noi. Se la finite prima che torni, vi faccio sbarcare a nuoto.',task('menu',1))
]

function episode(hero,title,icon,color,teaser,perk,ending,first,a,b,end){
 return {hero,title,icon,color,teaser,perk,ending,choices:first[1].choices,
  routes:[[...first,...a,...end],[...first,...b,...end]]}
}
export const episodes=[
 episode('barbara','Una diva in stiva','heart','#ffac8a',
  'La cantante ha perso il vestito. Il primo spettacolo comincia fra poco.',
  'La seduzione arriva a 13 m.',
  'Mi hanno chiesto il bis. Ho lasciato il numero del brigadiere.',bFirst,bShort,bLong,bLast),
 episode('giuseppe','Onda corta','radar','#78e7df',
  'Una dedica interrotta, un compleanno e una voce che arriva da Linosa.',
  'Il radar mostra i pezzi entro 10 m per tutti.',
  'Il nostromo ha pianto. Io no, è che tira vento.',rFirst,rShort,rLong,rLast),
 episode('miky','Lato B','song','#ffda7c',
  'Il giradischi è muto. Scegli il vinile e porta il trio sul palco.',
  'Bitcoin manda in pausa anche le telecamere entro 10 m.',
  'Tre applausi e un gettone del bar. La mia prima tournée.',mFirst,mShort,mLong,mLast),
 episode('kate','Ancora calde','food','#c7b1ff',
  'La rosticceria ha un solo vassoio. A bordo sono tutti a digiuno.',
  'Il profumo dell’esca viaggia fino a 18 m.',
  'Li ho serviti tutti. Io e Giuseppe ci dividiamo l’ultima.',kFirst,kShort,kLong,kLast)
]
export const routeFor=(id,path)=>episodes[id]?.routes[path===1?1:0]
export const storyKey=id=>'st'+id
export const isStory=id=>Number.isInteger(id)&&id>=0&&id<episodes.length
export function freshStories(data){
 return episodes.map((_,id)=>{
  const d=data?.[id],path=d?.path===1?1:0
  if(!Number.isInteger(d?.step)||d.step<1||d.step>routeFor(id,path).length)return {step:0}
  const record={step:d.step}
  if(d.step>=2)record.path=path
  if(d.at>0&&Number.isFinite(d.at)&&d.at<3400)record.at=d.at
  if(d.swift)record.swift=true
  if(Object.hasOwn(names,d.by))record.by=d.by
  return record
 })
}
export function storyAt(s,id){
 if(!isStory(id))return
 const rec=s.stories?.[id]
 return routeFor(id,rec?.path)[rec?.step||0]
}
export const storyDone=(s,id)=>isStory(id)&&!!s.stories?.[id]?.step&&!storyAt(s,id)
export const completedCount=s=>episodes.reduce((n,_,i)=>n+Number(storyDone(s,i)),0)
export const storyPrize=(s,id)=>storyDone(s,id)?(s.stories[id].path?110:70)+(s.stories[id].swift?25:0):0
export const storyTotal=s=>episodes.reduce((n,_,id)=>n+storyPrize(s,id),0)


const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function inReach(g,stage) {
 const {player:p,s}=g
 if(s.phase!=='ship'||!stage||s.hidden||p.held||p.level!==stage.target.level)return false
 const t=stage.target,nav=g.nav[p.level]
 return reachDistance(p,t)<=1.9&&nav.clear(p,t)
}
export function storyAccess(g,id,owner){
 const {s,player:p}=g,a=storyAt(s,id)
 if(!inReach(g,a))return {kind:'away',label:'Avvicinati alla postazione'}
 if(g.locks?.has(storyKey(id))&&g.locks.get(storyKey(id))!==owner)return {kind:'busy',label:'Compagno al lavoro'}
 const hero=a.skill
 if(hero){
  const person=s.heroes.find(h=>h.id===hero)
  // Una presenza sul posto conta anche se un altro giocatore ha premuto la mano.
  const helped=person?.fx>0&&person.level===p.level&&distance(person,a.target)<5&&
   !person.held&&!g.parked?.has(hero)&&g.nav[p.level].clear(person,a.target)
  if(!helped){
   if(p.id!==hero){
    if(g.parked?.has(hero))return {kind:'parked',hero,label:names[hero]+' offline'}
    const occupied=g.occupied?.(hero)
    return {kind:occupied?'request':'call',hero,label:(occupied?'Avvisa ':'Chiama ')+names[hero]}
   }
   if(person.cd>0)return {kind:'cooldown',label:cast[hero][1]+' fra '+Math.ceil(person.cd)+' s'}
   return {kind:'power',hero,label:'Usa '+cast[hero][1]}
  }
 }
 if(a.radar&&!s.radar)return {kind:'radar',label:'Attiva il radar'}
 if(a.light&&!s.light&&!(p.id==='giuseppe'&&p.fx>0))return {kind:'light',label:'Accendi la torcia'}
 return {kind:'play',label:a.title}
}
export function trackingHint(g){
 const {s,trackedStory:id}=g
 if(!isStory(id)||s.phase!=='ship')return null
 const a=storyAt(s,id)
 if(!a)return null
 const access=storyAccess(g,id),target=a.target,rec=s.stories[id]
 let ready=access.kind!=='away'
 // Al confine di due raggi di azione diamo la precedenza all’oggetto più
 // vicino. La storia non deve impedire un recupero o un cambio di ponte.
 if(ready){
  const it=g.near()
  if(it&&(g.focusedItem===it.id||distance(g.player,it)<distance(g.player,target)))ready=false
 }
 const left=rec.at?Math.ceil(rec.at-s.time):0
 const part=rec.step===0?'Inizio':rec.step===1?'Bivio':(rec.step+1)+'/'+routeFor(id,rec.path).length
 return {target,ready,icon:episodes[id].icon,title:ready?access.label:a.title,
  detail:part+' · '+target.place+(left>0?' · +25 entro '+left+' s':'')}
}

// I risultati restano piccoli e serializzabili. Il pilota del telefono
// registra soltanto l’avanzamento confermato, mai mosse parziali allo scalo.
export function completeStory(g,id,index,seed,moves,owner){
 if(!isStory(id))return false
 const {s,player}=g,a=storyAt(s,id),rec=s.stories?.[id]
 if(!a||rec?.step!==index||storyAccess(g,id,owner).kind!=='play'||!checkAct(a,seed,moves))return false
 if(a.kind==='choice')rec.path=moves[0]
 if(rec.at){
  if(s.time<=rec.at)rec.swift=true
  delete rec.at
 }
 if(a.start)rec.at=s.time+a.start
 rec.step++
 rec.by=player.id
 const done=storyDone(s,id),points=storyPrize(s,id)
 if(done)s.bonus+=points
 g.events.push({type:'story',id,step:index,done,points,hero:player.id,swift:!!rec.swift&&index>0&&!!routeFor(id,rec.path)[index-1].start})
 return true
}

