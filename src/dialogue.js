import {marketLines,clientKey} from './market-characters.js'
import {storyMessages} from './story-messages.js'
import {sound} from './audio.js'

// Le chiavi corrispondono ai singoli stacchi montati. Nessun identificativo
// della libreria di voci o file di lavoro è necessario durante la partita.
export const script={
 ...marketLines,
 ...storyMessages,
 "capitano-start": "Porto Empedocle. Ultima chiamata per Linosa e Lampedusa.",
 "capitano-linosa": "Siamo a Linosa. Prossimo e ultimo scalo, Lampedusa.",
 "capitano-lampedusa": "Benvenuti a Lampedusa. Grazie per aver viaggiato con noi.",
 "barbara-intro": "O ragazzi, s’è presa la nave! Ma la cabina chi ce l’ha?",
 "barbara-reply": "O bischero… il cane! Minchia, proprio ora!",
 "barbara-power": "O grullo, ma ’un mi offri manco un caffè?",
 "barbara-call": "O grullo, ora ci penso io.",
 "barbara-help": "Lo distraggo io, muoviti!",
 "barbara-clue": "Qui vicino!",
 "barbara-piece": "Ne ho trovato un altro!",
 "barbara-ping": "Mi serve una mano, qui!",
 "barbara-wc": "Che schifo! Ha lasciato il cesso sgommato!",
 "barbara-joke": "O ragazzi, aprite l’oblò!",
 "barbara-onmyway": "O grullo, scappa che ci penso io.",
 "barbara-thanks": "Per un pelo, grazie!",
 "barbara-watch": "Attento, arriva la guardia!",
 "barbara-eight": "Sono otto! Possiamo sbarcare!",
 "giuseppe-intro": "Kate, tranquilla. Chi vuoi che se ne accorga?",
 "giuseppe-reply": "Tutti in cabina sette. Prima di Lampedusa ne rivoglio almeno otto.",
 "giuseppe-power": "Ulefone. Termica attiva.",
 "giuseppe-call": "Dimmi tutto.",
 "giuseppe-help": "Lo distraggo io, muoviti!",
 "giuseppe-clue": "Qui vicino!",
 "giuseppe-piece": "Preso! Questo è al sicuro.",
 "giuseppe-ping": "Mi serve aiuto, vieni qui!",
 "giuseppe-wc": "Che schifo! Ha lasciato il cesso sgommato!",
 "giuseppe-joke": "La termica la spengo, va.",
 "giuseppe-onmyway": "Un secondo, sto arrivando!",
 "giuseppe-thanks": "Sei arrivato giusto in tempo!",
 "giuseppe-watch": "Attento, arriva la guardia!",
 "miky-intro": "Mbare, la sette! Ho pagato io. Poi facciamo i conti in Bitcoin.",
 "miky-reply": "Minchia, si è rotto! Uno, due… quindici pezzi, mbare!",
 "miky-power": "Mbare, ti spiego la blockchain dal principio…",
 "miky-call": "Mbare, eccomi.",
 "miky-help": "Lo distraggo io, muoviti!",
 "miky-clue": "Qui vicino!",
 "miky-piece": "Un altro pezzo, mbare!",
 "miky-ping": "Mbare, dammi una mano!",
 "miky-wc": "Che schifo! Ha lasciato il cesso sgommato!",
 "miky-joke": "Mbare, ma questo ha mangiato cemento?",
 "miky-onmyway": "Tieni duro, arrivo io!",
 "miky-thanks": "Mbare, mi hai salvato!",
 "miky-watch": "Attento, arriva la guardia!",
 "kate-intro": "Amore, perché hai messo il panetto di fumo nella MIA valigia?",
 "kate-reply": "Il carrello! Sta perdendo i pezzi per tutti i ponti!",
 "kate-power": "Arancine di Martorana! Ancora calde!",
 "kate-call": "Ci sono, amore.",
 "kate-help": "Lo distraggo io, muoviti!",
 "kate-clue": "Qui vicino!",
 "kate-piece": "Un altro nello zaino!",
 "kate-ping": "Mi dai una mano qui?",
 "kate-wc": "Che schifo! Ha lasciato il cesso sgommato!",
 "kate-joke": "E io che gli ho pure offerto l’arancina!",
 "kate-thanks": "Grazie, andiamo via!",
 "kate-watch": "Attento, arriva la guardia!",
 "carabiniere-spot": "Uè, brigadiè! Guardate a Rex, s’è impuntato vicino ’a valigia!",
 "carabiniere-open": "Guagliù, aprite. Mo’ vediamo che profumo è questo.",
 "carabiniere-take": "E che è, nu mattone? Questo ce lo teniamo noi.",
 "carabiniere-warn0": "Uè, guagliò! Addó vai a quest’ora?",
 "carabiniere-warn1": "Brigadiè, venite a vedé chi c’è!",
 "carabiniere-warn2": "Fermate nu poco! Chest’è zona riservata!",
 "carabiniere-dog": "Brigadiè! Rex ha fiutato quacche cosa!",
 "kate-onmyway": "Tieni duro, arrivo io!",
 "kate-reject": "Mi sa che ho chiesto un po’ troppo.",
 "kate-gear": "Ho preso io la chiave.",
 "barbara-deal": "O icché tu pensavi? Son brava a trattare!",
 "barbara-reject": "O bischero, e dimmelo subito!",
 "barbara-finish": "O ragazzi, s’è fatta una signora traversata!",
 "barbara-gear": "Ho la chiave, si va al bar?",
 "barbara-hide": "Maremma, ci mancava poco!",
 "barbara-ready": "Guarda, laggiù. Quella è Linosa!",
 "miky-hide": "Minchia, per un pelo!",
 "miky-ready": "Appena si ferma la nave, controlliamo il garage.",
 "miky-reject": "E va bene, mi tengo il resto.",
 "miky-finish": "Ve l’avevo detto! Meglio dei Bitcoin!",
 "miky-gear": "Ho trovato la chiave!",
 "giuseppe-deal": "Questa me la segno. Affare fatto.",
 "giuseppe-ready": "Gli altri cinque si aprono a Linosa.",
 "carabiniere-caught2": "E mo’ vedimmo chi ve vene a piglià!",
 "carabiniere-bit": "Mamma mia, n’ata vota cu sti Bitcoin!",
 "carabiniere-caught": "Uè, guagliù, è finita ’a gita. Benvenuto a Petrusa!",
 "carabiniere-hold": "Fermo là! E nun te movere!",
 "carabiniere-scent": "Rex, chiano! Addó vai?",
 "carabiniere-food": "Gennà, ma chist’è n’arancina!",
 "carabiniere-heart": "Signorì, aggio da lavorà!",
 "capitano-shift7": "Tra pochi minuti attraccheremo al porto di Linosa.",
 "capitano-shift11": "I passeggeri diretti a Lampedusa si preparino allo sbarco.",
 "capitano-lost": "La traversata è terminata. Vi auguriamo un buon soggiorno.",
 "capitano-shift1": "Si avvisano i passeggeri. È in corso il cambio della guardia."
}
export const opening=['capitano-start','barbara-intro','miky-intro','kate-intro','giuseppe-intro','carabiniere-spot','barbara-reply','carabiniere-open','carabiniere-take','miky-reply','kate-reply','giuseppe-reply']
export const url=key=>'/voices/'+key+'.mp3'
let lastLine=-Infinity
let onText
export function showLinesWith(handler){onText=handler}
export const voiceFree=()=>!sound.speaking&&performance.now()-lastLine>840
export function playLine(key,offset=0,position=null){
 if(!Object.hasOwn(script,key))return
 const persona=key.split('-')[0]
 onText?.(persona,script[key])
 lastLine=performance.now()
 sound.playVoice(url(key),{persona,text:script[key],offset,position,
  pa:key.startsWith('capitano-shift')||key==='capitano-lost'})
}
// Il gioco si ferma nella trattativa in singolo. Come le note della cabina,
// la voce resta attiva fino alla chiusura del pannello, anche col timer fermo.
export function hearCustomer(game,id){
 if(game.s.phase!=='market')return
 const offer=game.offer(id)
 if(!offer||offer.wait)return
 const key=clientKey(id,offer.round,offer.request?.again)
 if(!Object.hasOwn(marketLines,key))return
 lastLine=performance.now()
 sound.playVoice(url(key),{persona:key.split('-')[0],text:marketLines[key],memo:true})
}
export function readyLine(key){
 if(Object.hasOwn(script,key))sound.preloadVoice(url(key))
}
export function sayAction(speaker,text){
 const spoken=text.replace(/^[^•]* • /,'')
 const key=speaker==='carabiniere'?Object.keys(script).find(k=>script[k]===spoken):
  speaker+(spoken.startsWith('Qui vicino')?'-clue':spoken.startsWith('Lo distraggo')?'-help':'-power')
 if(!key)return
 playLine(key)
}
export const bathroomReply={giuseppe:'kate',kate:'giuseppe',miky:'barbara',barbara:'miky'}

