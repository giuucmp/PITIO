import {piazza} from './piazza-map.js'
export const pieceLabel=n=>n===1?'1 pezzo':n+' pezzi'
export const posters = {a1:['d718d8b7','Vota Adriano'],a2:['f2c0e9c0','Presidenziali di Fondacazzo'],a3:['edf917b9','Il ritratto ufficiale'],a4:['41862f48','Festa di Lu Scacciuni']}
export const cast = {
 giuseppe:['Giuseppe Giardina','Infrarossi','L’Ulefone rivela pacchi e pattuglie, anche al buio.','thermal'],
 barbara:['Barbara','Seduzione','Un inchino, un bacio e le guardie restano incantate per 16 secondi.','heart'],
 miky:['Michelangelo · Miky','Bitcoin','Un monologo sul Bitcoin mette in fuga le guardie per 14 secondi.','bitcoin'],
 kate:['Kate','Arancina','Lascia un’arancina di Martorana. Attira guardie e cani per 22 secondi.','food']
}
export const names={giuseppe:'Giuseppe',barbara:'Barbara',miky:'Miky',kate:'Kate'}
const wall=(x,z,w,d,kind='wall')=>({x,z,w,d,kind})
const item=(id,x,z,type,label,props)=>({id,x,z,type,label,...props})
const piece=(n,x,z,label,props)=>item('p'+n,x,z,'piece',label,{after:n>10,...props})
const note=(n,x,z,label,hint)=>item('n'+n,x,z,'note',label,{hint})
const art=(n,x,z)=>item('a'+n,x,z,'art',posters['a'+n][1])
const hide=(n,x,z)=>item('h'+n,x,z,'hide','Nasconditi')
const portal=(id,x,z,to,tx,tz,label)=>item(id,x,z,'portal',label,{to,tx,tz})
const patrol=(kind,...route)=>({kind,route})
const side=[-1,1]
// Le aperture coincidono con i volumi usati da vista, suono e navigazione.
export const darkRooms=[
 {level:0,name:'Cabina 12',minX:-41,maxX:-28,minZ:4.25,maxZ:12,
  doors:[{x:-36.5,z:4.25,angle:0,w:2.6}]},
 {level:1,name:'Deposito prua',minX:46,maxX:56,minZ:-12,maxZ:-.45,
  doors:[{x:46,z:-6.2,angle:Math.PI/2,w:2.8}]},
 {level:1,name:'Cella frigo',minX:-56,maxX:-48,minZ:-.05,maxZ:6,
  doors:[{x:-52,z:-.05,angle:0,w:2.6},{x:-48,z:1.4,angle:-Math.PI/2,w:2.4}]}
]
export function darkRoomAt({level,x,z}){
 return darkRooms.find(r=>r.level===level&&x>=r.minX&&x<=r.maxX&&z>=r.minZ&&z<=r.maxZ)??null
}
const darkCabin=[
 wall(-41,9,.3,6),wall(-28,10.75,.3,2.5),wall(-39.4,4.25,3.2,.22),wall(-31.6,4.25,7.2,.22)
]
const steel=(x,z,w,d)=>wall(x,z,w,d,'bulkhead')
const stores=[
 steel(46,-9.8,.22,4.4),steel(46,-2.625,.22,4.35),steel(51,-.45,10,.22),
 steel(-54.65,-.05,2.7,.22),steel(-49.35,-.05,2.7,.22),steel(-48,4.30,.22,3.40),
 steel(-48,.075,.22,.25),steel(-52,6,8,.22)
]
const lounge=side.flatMap(s=>[
 wall(s*5,0,.26,6.6), wall(s*3.5,-4,3.3,.24),wall(s*3.5,4,3.3,.24),
 wall(s*12,0,.3,13),wall(s*17,-6,9,.28),wall(s*18,5,12,.28),wall(s*22,0,6,1.3,'sofa'),
 wall(s*27,-7,.3,8),wall(s*28,5,.3,9),wall(s*34,-4,7,1.25,'sofa'),wall(s*34,s<0?2:3,7,1.25,'sofa'),
 wall(s*41,-1,.3,14),wall(s*47,4,8,.28),wall(s*50,-3,6,1.6,'bar'),wall(s*18,-9,4,1.4,'bed'),
 wall(s*34,9,6,1.6,'bed'),wall(s*51,9,5,1.7,'bed')
])
const garage=side.flatMap(s=>[
 wall(s*6,-4,6,2.4,'car'),wall(s*7,4,7,2.4,'van'),wall(s*17,0,3.5,3,'cargo'),wall(s*17,-8,4,2,'cargo'),
 wall(s*23,6,10,2.8,'van'),wall(s*28,-4,10,2.8,'truck'),wall(s*35,1,3,2.6,'cargo'),
 wall(s*41,-8,6,2,'car'),wall(s*42,6,11,2.8,'truck'),wall(s*49,-2,4,3,'cargo'),wall(s*53,7,2,2,'cargo')
])
const deck=side.flatMap(s=>[
 wall(s*8,0,6,6,'vent'),wall(s*18,8,7,1.4,'boat'),wall(s*18,-8,7,1.4,'boat'),wall(s*21,-1,1,6,'vent'),
 wall(s*30,-4,9,2,'boat'),wall(s*32,6,9,2,'boat'),wall(s*42,0,4,10,'vent'),
 wall(s*49,8,4,1.2,'sofa'),wall(s*49,-8,4,1.2,'sofa')
])
export const levels=[
 {name:'Ponte cabine',w:112,d:24,walls:[...lounge,...darkCabin,wall(-8.8,-10.4,4,3.2,'wc'),wall(0,-2.4,2.6,1.1,'table'),wall(3.9,.2,1.4,3,'bed'),wall(-3.9,.2,1.4,3,'bed')],
 items:[
 item('wc',-8.8,-8.33,'wc','Apri la porta del bagno'),
 item('hub',0,-1.45,'hub','Briefing · Cabina 07'),
 portal('down',-7.5,6.6,1,0,6,'Scendi al garage'),portal('up',7.5,6.6,2,0,6,'Sali al ponte sole'),
 note(1,0,5.6,'Biglietto di Kate','Verso poppa, tra i letti oltre il corridoio, trovi la chiave. Dall’altro lato, passa al bar. Ho visto un pacchetto sotto il bancone.'),
 note(2,-15,2,'Giornale di bordo','La cameriera ha messo il badge nella cassetta del garage, a sinistra delle scale. Serve la chiave. Porta Barbara al piano bar.'),
 note(3,24,-8,'Conto del bar','Un pacco nel salottino di prua. In cabina 12 a poppa è saltata la luce. Guarda sotto le cuccette con la torcia. Dopo Linosa controlla anche la cassaforte di prua.'),
 note(4,-37,6,'Manifesto di carico','La scala è nel garage, verso prua. In alto, accanto ai gommoni, ho visto due nastri rossi. Fai salire Kate e Miky.'),
 item('chiave',-22,-9,'gear','Chiave di ottone'),
 piece(1,15,2,'Salottino'),piece(2,-36,7,'Cuccetta 12',{dark:true}),piece(3,51,-1,'Bancone del bar',{need:'chiave'}),
 piece(4,-50,-5,'Piano bar',{hero:'barbara'}),piece(11,54,7,'Cassaforte di prua',{need:'badge',hero:'giuseppe'}),piece(12,-17,9,'Cassetto sigillato',{need:'chiave'}),
 art(1,-3,-3.45),art(2,34,-11.65),hide(1,9,-7),hide(2,-25,7),hide(3,39,-7),hide(4,-45,8)
 ],patrols:[
 patrol('carabiniere',[15,-4],[24,-4],[24,3],[15,3]),patrol('security',[-14,-8],[-24,-8],[-24,-3],[-15,-3]),
 patrol('cane',[31,6],[39,6],[39,-1],[30,-1]),patrol('carabiniere',[-52,-1],[-44,-1],[-44,-9],[-52,-9]),
 patrol('camera',[47,-6]),patrol('civile',[-39,1],[-30,1],[-30,-9],[-39,-9]),patrol('civile',[9,-9],[-5.8,-9])
 ]},
 {name:'Garage',w:112,d:24,walls:[...garage,...stores],items:[
 portal('cab1',0,8,0,-7.5,5,'Torna alle cabine'),
 note(5,2,1,'Registro mezzi','Il badge è sotto il furgone verso poppa. Le celle frigo restano chiuse fino a Linosa. Prova gli infrarossi fra le auto.'),
 note(6,27,9,'Bolla di consegna','A prua c’è un pacco sul camion, un altro nel deposito senza luce. Il vano motore aprirà a Linosa.'),
 item('scala',19,-6,'gear','Scala pieghevole'),item('badge',-11,6,'gear','Badge equipaggio',{need:'chiave'}),
 piece(5,-29,-8,'Baule termico',{hero:'giuseppe'}),piece(6,43,3,'Telone del camion',{need:'scala'}),
 piece(7,53,-5,'Container arancione',{dark:true}),piece(13,-52,3,'Cella frigo',{need:'badge',dark:true}),piece(14,16,9,'Vano motore',{hero:'miky',need:'chiave'}),
 art(3,-39,-11.65),hide(5,-19,3),hide(6,33,-8),hide(7,-44,-4),hide(8,12,1)
 ],patrols:[
 patrol('security',[-13,-5],[-13,3],[-3,1]),patrol('cane',[-35,-7],[-35,-2],[-21,-2],[-21,-7]),
 patrol('camera',[25,2]),patrol('carabiniere',[36,3],[49,3],[43,-4],[37,-4]),
 patrol('security',[-52,1],[-39,1],[-39,-4],[-52,-4]),patrol('civile',[14,-4],[29,-1],[29,3],[14,3]),
 patrol('civile',[12,9],[-12,9]),patrol('camera',[-45,9])
 ]},
 {name:'Ponte sole',w:108,d:24,walls:deck,items:[
 portal('cab2',0,8,0,7.5,5,'Torna alle cabine'),
 note(7,1,-5,'Appunto del nostromo','Controlla la scialuppa di poppa con Kate e l’antenna a prua con Miky. Al faro di poppa, usa la scala.'),
 note(8,14,2,'Ordine di servizio','A Linosa cambia il turno. La plancia di prua si apre con il badge, chiama Barbara per distrarre la ronda.'),
 piece(8,-29,-7,'Scialuppa n. 2',{hero:'kate'}),piece(9,33,3,'Antenna radio',{hero:'miky'}),piece(10,-50,0,'Faro di poppa',{need:'scala'}),
 piece(15,51,-4,'Plancia',{hero:'barbara',need:'badge'}),art(4,8,-3.6),hide(9,-15,3),hide(10,38,-8),hide(11,-38,3)
 ],patrols:[
 patrol('carabiniere',[16,-6],[24,-6],[24,4],[16,4]),patrol('cane',[-34,-7],[-25,-7],[-25,3],[-35,3]),
 patrol('camera',[-46,-4]),patrol('security',[27,0],[39,0],[39,8],[26,8]),patrol('carabiniere',[47,4],[51,4],[51,-6],[47,-6]),
 patrol('civile',[-11,6],[-11,10],[10,10],[10,6])
 ]},
 piazza
]
export const objects = Object.fromEntries(levels.flatMap((l,level)=>l.items.map(i=>[i.id,{...i,level}])))
export function clock(t) {
 const m = Math.floor(t<1920?1380+t*450/1920:t<2020?1830+(t-1920)*.15:t<2820?1845+(t-2020)*105/800:1950+(t-2820)/12)
 return [Math.floor(m/60)%24,m%60].map(n=>String(n).padStart(2,'0')).join(':')
}
