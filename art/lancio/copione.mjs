export const site='https://pitio-production.up.railway.app/'
export const cast=[
 ['barbara','BARBARA','Seduzione','seduzione','#ff875b','#a93631'],
 ['giuseppe','GIUSEPPE','Infrarossi','termica','#5ce8ee','#0c7379'],
 ['miky','MIKY','Bitcoin','bitcoin','#ffcd46','#b76017'],
 ['kate','KATE','Arancine esca','arancina','#d4adff','#713c92'],
]
export const fps=30
export const length=short=>short?30:72
// Inizio, camera, istante del gioco in secondi, velocità, cartello.
// I tempi delle riprese con interfaccia sono indici di fotogramma, da zero.
export function cuts(short=false){
 if(short)return [
  [0,'intro',20],[3.32,'intro',25.98],[4.5,'intro',36.93],
  [6,'intro',43.06],[7.5,'pieces',52.17],
  ...cast.map(([name],i)=>[9+i*2,'portrait',name]),
  [17,'action',2,1.45],[18.5,'action',1,1.08],[19.9,'action',3,1.07,'squad'],
  [21.5,'action',4,1.21,'town'],[23,'cameo',.57],[26.8,'end',0]
 ]
 return [
  [0,'intro',.12,1,'port'],
  [4.5,'intro',15],[8.97,'intro',20],
  [12.26,'intro',25.58],[13.62,'intro',28.14],
  [14.5,'intro',36.89],[16.27,'intro',40.06],
  [17.96,'intro',43.01],[19.71,'intro',45.60],
  [20.03,'pieces',52.05],
  ...cast.flatMap(([id,,,file],i)=>[[21.5+i*4,'portrait',id],[23.5+i*4,'rec',file]]),
  [37.5,'action',2,.06],[40.40,'intro',55.28],
  [42.1,'intro',57.01,.86],[45.5,'action',1,.32],
  [48.5,'split',0],[50.5,'action',3,.43,'squad'],
  [53.5,'Linosa',2.76,1,'linosa'],[55,'Lampedusa',3.08,1,'lampedusa'],
  [56.50,'action',4,.94,'town'],[58.5,'rec','fumio'],
  [61,'cameo',0],[66,'end',0]
 ]
}
export const spot=(short,t)=>{
 const sequence=cuts(short)
 const k=sequence.findLastIndex(([from])=>from<=t+1e-5)
 const [from,type,data,rate=1,tag]=sequence[k],duration=(sequence[k+1]?.[0]??length(short))-from
 return {from,type,data,rate,tag,duration,age:t-from}
}

export const lines=[
 [0,.03,1.53,'Porto Empedocle.'],
 [0,1.58,4.36,'Ultima chiamata per Linosa e Lampedusa.'],
 [0,4.52,5.36,'Amore…'],
 [0,5.37,7.50,'Perché hai messo il panetto di fumo'],
 [0,7.5,8.94,'nella MIA valigia?'],
 [0,9.0,10.68,'Kate, tranquilla.'],
 [0,10.74,12.31,'Chi vuoi che se ne accorga?'],
 [0,14.31,16.33,'E che è, nu mattone?'],
 [0,16.38,18.42,'Questo ce lo teniamo noi.'],
 [0,18.83,20.03,'Uno, due…'],
 [0,21.85,23.36,'O grullo…'],
 [0,23.42,25.12,'’Un mi offri manco un caffè?'],
 [0,25.85,27.23,'Ulefone.'],
 [0,27.41,28.76,'Termica attiva.'],
 [0,29.88,31.42,'Mbare, ti spiego la blockchain'],
 [0,31.44,33.13,'dal principio…'],
 [0,33.85,35.58,'Arancine di Martorana!'],
 [0,35.64,36.98,'Ancora calde!'],
 [0,39.12,40.86,'Tutti in cabina sette.'],
 [0,41.28,42.82,'Prima di Lampedusa,'],
 [0,42.87,44.30,'ne rivoglio almeno otto.'],
 [0,62.28,64.45,'Gennà, ma chist’è n’arancina!'],
 [1,0,1.70,'Kate, tranquilla.'],
 [1,1.75,3.38,'Chi vuoi che se ne accorga?'],
 [1,4.57,6.53,'E che è, nu mattone?'],
 [1,6.54,7.63,'Uno, due…'],
 [1,17.35,18.87,'Prima di Lampedusa,'],
 [1,18.91,20.43,'ne rivoglio almeno otto.'],
 [1,23.77,25.89,'Gennà, ma chist’è n’arancina!']
]
export const caption=(short,t)=>lines.find(([q,a,b])=>!!q===short&&t>=a&&t<b)?.[3]

