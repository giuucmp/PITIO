// Le frasi seguono il cliente anche quando si riapre la stessa trattativa.
const lines={
 b0:['Il bilancino ce l’ho io. Comando io.','Chi è che fischia?','La sirena! Scappo!','Mamma mia, via!'],
 b1:['Eh… parli con me?','Un attimo. Stavo pensando.','A cosa, però?','Ah… fatto?','Eh? Chi sei?'],
 b2:['Tesoro, tre più tre fa sette?','Ti voglio bene. Faccio sei?','La metà di sei è due?','Un bacione!','Pazienza, cuore.'],
 b3:['T-ti tiro la Diavolina!','N-non mi f-fare innervosire.','O-oh, ci siamo!','T-ti avverto!'],
 b4:['Ti meno.','Ultimo avviso.','Te le cerchi.','Ci siamo.','Basta.'],
 b5:['Resto io o mi dai il resto?','Ah, devo restare seduto?','Sei un mito!','Mi sono perso.'],
}
const againLines={
 b0:['Era il traghetto. Lo sapevo.','Un gettone in più e basta.'],
 b1:['Eh… ci conosciamo?','Pari? No. Il contrario.'],
 b2:['Gioia mia, me ne tieni tre?','Tre in più, baci compresi!'],
 b3:['D-dispari. Ho d-detto dispari!'],
 b4:['Pari.','Du’ alla volta.'],
 b5:['Quattro in più. Ho usato le dita!'],
}
export function clientLine(id,state,again=false){
 const words=lines[id]
 if(!words)return ''
 if(state==='sold')return words.at(-2)
 if(state==='rejected')return words.at(-1)
 if(again&&againLines[id]?.[state])return againLines[id][state]
 return words[state]||words[0]
}

// Le frasi al secondo incontro dipendono dal bonus del contratto, non
// dal semplice numero di aperture della scheda.
export function clientKey(id,state,again=false){
 if(!Object.hasOwn(lines,id))return null
 const part=again&&againLines[id][state]?'again'+state:state
 return 'cliente'+id[1]+'-'+part
}
export const marketLines=Object.fromEntries(Object.keys(lines).flatMap(id=>[
 ...lines[id].slice(0,-2).map((text,i)=>[clientKey(id,i),text]),
 ...againLines[id].map((text,i)=>[clientKey(id,i,true),text]),
 ...['sold','rejected'].map(kind=>[clientKey(id,kind),clientLine(id,kind)])
]))

export function requestLine(o){
 const {first,last,step,need}=o.request
 if(need===2)return 'Ottieni due controfferte.'
 if(need)return o.round?'Ancora una controfferta.':'Ottieni una controfferta.'
 if(step===2)return 'Un prezzo '+(first%2?'dispari':'pari')+' sopra '+o.floor+' G.'
 if(step===3)return 'Un multiplo di 3 sopra '+o.floor+' G.'
 if(first===last)return o.round?'Aggiungi solo '+(first-o.floor)+' G.':first+' G esatti al primo colpo.'
 if(last===o.max)return 'Chiedi almeno '+first+' G.'
 return 'Subito, da '+first+' a '+last+' G.'
}
