// Prepara nella cartella locale solo il filmato verificato, le sei immagini
// di Edge e la scheda di riproduzione. Non allegare la cartella _bobina.
import assert from 'node:assert/strict'
import {readFile,writeFile,rename} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {out,roll,readJSON} from './storie-studio.mjs'

const [edition='montaggio',album='scatti']=process.argv.slice(2).filter(s=>!s.startsWith('--'))
assert([edition,album].every(s=>/^[a-z0-9_-]+$/i.test(s)))
const dir=join(roll,edition),report=await readJSON(join(dir,'controllo.json'))
const video='PITIO-Storie.mp4',hash=data=>createHash('sha256').update(data).digest('hex')
const files=new Map([[video,await readFile(join(dir,video))]])
assert.equal(hash(files.get(video)),report.sha256,'Il file è cambiato dopo il controllo')
for(const [file,source] of [
 ['01-Storie-di-bordo','partenza/storie'],['02-Sintonia','radio/frequenza'],
 ['03-Una-diva-in-stiva','abito/abito'],['04-Ancora-calde','cucina/comanda'],
 ['05-Lato-B','basso/basso'],['06-Occhio-di-mare','faro/ricordo']
]){
 const png=await readFile(join(roll,album,source+'.png'))
 assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a')
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1280,720])
 const chunks=new Set()
 let pos=8
 while(pos<png.length){
  const key=png.toString('ascii',pos+4,pos+8)
  assert(!['tEXt','iTXt','zTXt','eXIf'].includes(key),'Metadati inattesi in '+file)
  chunks.add(key)
  pos+=png.readUInt32BE(pos)+12
 }
 assert.equal(pos,png.length)
 assert(chunks.has('IDAT')&&chunks.has('IEND'))
 files.set(file+'.png',png)
}
assert.equal(new Set([...files.values()].map(hash)).size,7)
const n=(x,d=2)=>x.toFixed(d).replace('.',',')
const edge=report.edge
const playback=edge?.ended?'Riproduzione integrale offline in Microsoft Edge '+edge.version.split('/')[1].split('.')[0]+
 ' con '+edge.dropped+' fotogrammi scartati dal lettore.':'Riproduzione completa in Edge ancora da verificare.'
const note=[
 '# P.I.T.I.O 1.1 · Storie di bordo','',
 n(report.duration)+' secondi, H.264 High 1280×720, 30 fps costanti, AAC LC stereo 48 kHz. '+
 report.frames+' fotogrammi, '+n(report.loudness,1)+' LUFS e picco a '+n(report.peak,1)+' dBTP.',
 '',
 'Tredici riprese in Edge headless con comandi touch emulati, da posizioni e progressi distinti allo scalo di Linosa. '+
 'L’ora nel gioco può ripartire fra le scene. I sei PNG vengono da riprese separate.',
 '',
 'I quattro vocali e il dialogo al piano bar sono integrali. Per Giuseppe e Kate il gioco mostra un testo più lungo della nota. '+
 'Il tema «Pelagie», registrato dal menu del gioco, accompagna anche le schermate in pausa. '+
 'Tutto l’audio viene da Web Audio, con uscita silenziosa e senza microfono.',
 '',
 playback+' Verificati '+report.edits.checked+' fotogrammi sui '+report.edits.cuts+
 ' stacchi e '+report.probes+' punti audio dopo la codifica. In ogni ripresa il 95% degli scarti fra gli orologi resta entro '+n(report.highestSync)+' ms.',
 '',
 '## Per ripetere la prova','',
 'Usare una copia pulita dei sorgenti con Node.js 22, Microsoft Edge, FFmpeg con libx264 e ffprobe. Dalla radice del progetto eseguire in ordine i comandi seguenti.',
 '',
 '```sh',
 'npm ci',
 'node art/filmato/storie-studio.mjs musica',
 'node art/filmato/storie-ripresa.mjs',
 'node art/filmato/storie-montaggio.mjs',
 'node art/filmato/storie-controllo.mjs --edge',
 'node art/filmato/storie-ripresa.mjs --foto partenza radio abito cucina basso agrumi arancine piano faro',
 'node art/filmato/storie-consegna.mjs',
 '```',
 '',
 'Il server usa una porta libera su 127.0.0.1. I puzzle e le comande possono cambiare. Le prese locali restano in `output/film-storie/_bobina`. Video e immagini si trovano in `output/film-storie`.',
 '',
 'SHA-256 del video `'+report.sha256+'`',''
].join('\n')
if(process.argv.includes('--verifica')){
 console.log(note)
}else{
 assert(edge?.ended&&edge.muted,'Eseguire prima la verifica --edge')
 files.set('Riproduzione.md',Buffer.from(note))
 for(const [name,data] of files){
  const staged=join(dir,'consegna-'+name),dest=join(out,name)
  await writeFile(staged,data)
  await rename(staged,dest)
  assert.equal(hash(await readFile(dest)),hash(data))
  console.log(name,data.length,'byte')
 }
}
