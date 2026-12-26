// Scheda locale, senza CDN. Il grafico usa i due canali dei file finiti.
// Le misure del mixer provengono invece dalle prove Web Audio prima dell'MP3.
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const num=(n,dec=1)=>n.toLocaleString('it-IT',{minimumFractionDigits:dec,maximumFractionDigits:dec})
const db=n=>(n<0?'−':'+')+num(Math.abs(n),2)+' dB'
const local=path=>readFileSync(new URL('../'+path,import.meta.url))
const font=(name,weight)=>`@font-face{font-family:${name};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${local('node_modules/@fontsource/'+name+'/files/'+name+'-latin-'+weight+'-normal.woff2').toString('base64')}) format('woff2')}`
const license=Buffer.concat([local('licenses/anton.txt'),Buffer.from('\n\n'),local('licenses/barlow.txt')]).toString('base64')

function analyse(file){
 const {status,stdout,stderr}=spawnSync('ffmpeg',['-hide_banner','-nostats','-i',file,
  '-af','ebur128=peak=true:framelog=verbose','-ar','32000','-ac','2','-f','f32le','pipe:1'],{maxBuffer:70*1024**2})
 assert.equal(status,0,'Decodifica stereo')
 const info=stderr.toString(),loud=+info.match(/\bI:\s+(-?[\d.]+)\s+LUFS/)[1],peak=+info.match(/Peak:\s+(-?[\d.]+)\s+dBFS/)[1]
 assert.ok(peak<0&&Number.isFinite(loud))
 const data=new Float32Array(stdout.buffer,stdout.byteOffset,stdout.byteLength/4)
 const length=data.length/2,steps=206
 let max=0
 const bins=Array.from({length:steps},(_,i)=>{
  let left=0,right=0
  for(let n=Math.floor(i*length/steps);n<Math.floor((i+1)*length/steps);n++){
   left=Math.max(left,Math.abs(data[2*n]))
   right=Math.max(right,Math.abs(data[2*n+1]))
  }
  max=Math.max(max,left,right)
  return [left,right]
 })
 const wave=bins.map(([l,r],i)=>'M'+(1+3*i)+' '+(62-Math.round(60*l/max))+'V'+(66+Math.round(60*r/max))).join('')
 return {seconds:length/32000,loud:num(loud),peak:num(peak),wave}
}

const chapters=[
 {file:'pelagie',title:'Pelagie',type:'Suite strumentale',
  text:'Dall’imbarco alla piazza in nove passaggi. I corni lanciano il tema e la mandola lo riprende a Lampedusa.',
  cues:[[0,'Imbarco'],[40,'Navigazione'],[63.13,'Nel buio'],[90.17,'Inseguimento'],[103.7,'Linosa'],[109.7,'Alba in mare'],[132.83,'Lampedusa'],[138.83,'In piazza'],[172.51,'Finale']]},
 {file:'prologo',title:'Prologo',type:'Scena completa',
  text:'Dodici battute in italiano sul molo e a bordo. La gran cassa entra al primo contatto del pacco con il ponte.',
  cues:[[0,'Ultima chiamata'],[5,'Sul molo'],[21.72,'Il collare'],[24,'La ronda'],[36.98,'La valigia'],[43.55,'La rottura'],[48.77,'Il carrello'],[54,'In navigazione']]},
 {file:'viaggio',title:'Viaggio',type:'Scene di prova',
  text:'Un minuto da posizioni predisposte. Nel garage la visuale ruota durante il latrato, poi si passa al ponte sole e al mercato.',
  cues:[[0,'In cabina'],[7.5,'La torcia'],[11,'Il garage'],[12.4,'Il cane e la ronda'],[18.5,'Al riparo'],[23,'Scalo a Linosa'],[34,'La fotocamera'],[38,'Impianto di bordo'],[42,'Lampedusa'],[52,'Primo accordo']]}
]
const stereoBar=(label,values)=>`<div class="direction"><div>${label}</div>${values.map(n=>`<div class="axis"><i style="left:${50+Math.min(n,0)*3}%;width:${Math.abs(n)*3}%"></i><b>${db(n)}</b></div>`).join('')}</div>`
const mixRows=(name,values)=>['mix','full'].map((level,i)=>`<tr><th>${name} <span>${i?'Tutti al massimo':'Livelli iniziali'}</span></th><td>${db(Math.min(...values[level].margins))}</td><td>${num(values[level].peak,3)}</td></tr>`).join('')

export function report(folder,m){
 const tracks=chapters.map(track=>({...track,...analyse(join(folder,track.file+'.mp3'))}))
 const date=new Intl.DateTimeFormat('it-IT',{dateStyle:'long',timeZone:'Europe/Rome'}).format(new Date())
 const live=mode=>Math.max(...m.movements.filter(s=>s.mode===mode).map(s=>s.maxLive))
 return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>P.I.T.I.O · Collaudo audio</title>
<style>
${font('barlow',500)}${font('barlow',700)}${font('anton',400)}
:root{--ink:#fff2cf;--soft:#bfced9;--sea:#63e4d7;--flare:#ff884b;--night:#081329;--steel:#2a4259;--deck:#10223a}
*{box-sizing:border-box}
body{margin:0;color:var(--ink);background:var(--night);font:500 17px/1.45 barlow,system-ui,sans-serif}
h1,h2,h3,p,ul{margin:0}
button,a{color:inherit;touch-action:manipulation}
button,select{cursor:pointer;border:0;background:none;color:inherit;font:inherit}
button,select,a{min-height:44px}
button{padding:0}
button:hover,a:hover{color:white}
:focus-visible,.trace:focus-within{outline:3px solid white;outline-offset:4px}
[hidden]{display:none!important}
small{font-size:.875rem}
a{text-underline-offset:.2em}
button svg,a svg{height:1.2em;width:1.2em;flex:none}
.ts-switchboard{width:min(1120px,93%);margin:0 auto;padding:clamp(20px,4vw,47px) 0 34px;display:grid;grid-template-columns:1fr auto;grid-template-areas:"title scope" "tools tools" "work work";align-items:center;gap:22px}
.ts-switchboard>*{min-width:0}
.title{display:flex;align-items:center;gap:20px;grid-area:title;font-weight:700;font-size:clamp(20px,2.4vw,31px);line-height:1.18}
.wordmark{font:400 1.14em/1 anton,Impact,sans-serif;transform:skew(-7deg);color:var(--ink);letter-spacing:.015em}
.wordmark i{color:var(--flare);font-style:normal}
.scope{grid-area:scope;font-size:16px;color:var(--soft)}
.tools{display:flex;gap:clamp(1rem,3vw,2.35rem);grid-area:tools;border-bottom:1px solid var(--steel)}
.tools button{min-height:50px;border-bottom:3px solid transparent;color:var(--soft);font-weight:700}
.tools button[aria-selected=true]{border-bottom-color:var(--flare);color:var(--ink)}
.work{grid-area:work}
.listen{display:grid;grid-template-columns:minmax(0,1.88fr) minmax(255px,1fr);gap:clamp(30px,5vw,74px);align-items:start}
.player{min-width:0}
.top{display:flex;align-items:center;gap:12px;justify-content:space-between;font-size:16px}
#kind{color:var(--sea);font-weight:700}
#download{display:inline-flex;align-items:center;gap:8px;color:var(--soft)}
h2{font:400 clamp(36px,4vw,56px)/1.14 anton,Impact,sans-serif;text-wrap:balance}
#current{font-size:clamp(60px,8vw,104px);padding-top:6px;line-height:1.1}
#desc{max-width:60ch;margin:15px 0 22px;min-height:3em}
p,li{color:var(--soft)}
.trace{height:clamp(116px,14vw,166px);position:relative;cursor:pointer;background:var(--deck);padding:0 12px;border-radius:4px;display:grid;align-items:center;--seek:0%}
.trace .graphic{height:86%;position:relative}
.trace svg{height:100%;width:100%;position:absolute;inset:0;stroke-width:1.95;stroke:var(--sea);fill:none}
.trace svg.past{clip-path:inset(0 calc(100% - var(--seek)) 0 0);stroke:var(--flare)}
.cursor{position:absolute;height:100%;left:var(--seek);border-left:2px solid white}
.trace input{position:absolute;inset:0 9px;width:calc(100% - 18px);height:100%;margin:0;opacity:0;cursor:pointer}
.time{display:flex;justify-content:space-between;margin-top:8px;font-variant-numeric:tabular-nums;font-size:15px;color:var(--soft)}
.transport{display:flex;align-items:center;justify-content:center;gap:16px;margin:6px 0 24px}
#play{background:var(--flare);color:var(--night);padding:0 30px;min-height:54px;font-weight:700;border-radius:5px;display:inline-flex;align-items:center;justify-content:center;gap:12px;min-width:152px;font-size:19px}
#play:hover{background:#ffad7b}
.skip{width:53px;color:var(--ink);font-weight:700;font-variant-numeric:tabular-nums}
.measure{display:flex;flex-wrap:wrap;gap:15px 30px;font-size:15px;color:var(--soft);padding:18px 0;border-top:1px solid var(--steel)}
.measure b{display:block;color:var(--ink);font-size:18px;font-variant-numeric:tabular-nums}
.side{padding-top:12px}
h3{font-size:1.15rem;font-weight:700}
#list{margin:12px 0 30px}
#list button,#chapters button{display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%;text-align:left}
#list button{border-bottom:1px solid var(--steel);padding:14px 5px}
#list time,#chapters time{color:var(--soft);font-variant-numeric:tabular-nums;font-size:16px}
#list button[aria-pressed=true]{color:var(--sea)}
#list button[aria-pressed=true] time{color:inherit}
#chapters{margin-top:8px}
#chapters button{font-size:16px;border-radius:3px;padding:0 5px;color:var(--soft)}
#chapters button:hover,#list button:hover{background:var(--deck)}
#chapters button[aria-current=true],#chapters button[aria-current=true] time{color:var(--flare)}
#chapters button[aria-current=true]{font-weight:700}
.phone{display:none}
.report,.repeat{display:grid;grid-template-columns:1fr 1fr;gap:clamp(30px,5vw,62px)}
.report>header,.repeat>header{grid-column:1/-1}
.work header{padding:16px 0 0}
.work header p{max-width:70ch;margin:12px 0 0}
.work section p,.repeat li{margin-top:11px}
.report>section{min-width:0}
.work strong{color:var(--ink)}
table{font:inherit;width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;margin:15px 0;font-size:16px}
td,th{padding:12px 8px;text-align:right;border-bottom:1px solid var(--steel)}
th:first-child{text-align:left;padding-left:0}
td:last-child,th:last-child{padding-right:0}
th span{display:block;color:var(--soft);font-weight:500;font-size:.93em}
thead th{font-weight:500;color:var(--soft)}
.direction{display:grid;grid-template-columns:minmax(85px,1.2fr) 1fr 1fr;gap:8px;align-items:center;padding:11px 0;text-align:center;font-size:15px}
.direction>:first-child{text-align:left}
.direction.head{font-weight:500;color:var(--soft);margin-top:14px}
.axis{position:relative;font-variant-numeric:tabular-nums;padding-top:10px}
.axis:before,.axis i{background:var(--steel);position:absolute;height:7px;top:0;left:0;right:0;border-radius:1px;content:""}
.axis i{background:var(--sea)}
.axis:after{content:"";height:12px;position:absolute;top:-3px;left:50%;border-left:1px solid var(--ink)}
ul{padding:0 0 0 18px;margin-top:12px}
li{margin:7px 0}
li::marker{color:var(--sea)}
.command{display:flex;gap:10px;justify-content:space-between;align-items:center;background:var(--deck);padding:10px 12px;border-radius:4px;margin-top:18px;flex-wrap:wrap}
code{font:500 .91rem/1.5 ui-monospace,Menlo,Consolas,monospace;overflow-wrap:anywhere;color:var(--sea)}
#copy{font-weight:700;color:var(--ink);padding:0 10px}
#error{color:var(--flare)}
footer{width:min(1120px,93%);border-top:1px solid var(--steel);margin:0 auto 34px;padding-top:17px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;color:var(--soft);font-size:15px}
footer a{display:inline-flex;align-items:start}
@media(max-width:820px){
 .ts-switchboard{grid-template-columns:1fr;grid-template-areas:"title" "scope" "tools" "work";gap:12px;width:min(93%,660px)}
 footer{width:min(93%,660px)}
 .listen,.report,.repeat{grid-template-columns:1fr;gap:18px}
 .scope{font-size:15px}
 .phone{display:flex;justify-content:space-between;gap:10px;align-items:center}
 .phone select{min-width:0;flex:1;background:var(--deck);border-radius:4px;padding:0 10px}
 .side{padding-top:4px}
 .side>h3:first-child,#list{display:none}
 .measure{gap:12px 24px}
 .transport{margin-bottom:20px}
 .report>section,.repeat section{padding-top:12px}
 #desc{min-height:0}
 .tools{gap:clamp(15px,5vw,26px)}
 .tools button{font-size:16px}
 #chapters button{font-size:17px}
}
@media(max-width:480px){
 .ts-switchboard,footer{width:calc(100% - 32px)}
 .title{gap:15px}.tools button{font-size:15px}
 .measure{display:grid;grid-template-columns:1fr 1fr;gap:12px 8px}
 .measure div:last-child{grid-column:1/-1;display:flex;gap:7px;align-items:baseline}
 #play{min-width:130px;padding:0 18px}
 .top{font-size:15px}
 p,li{font-size:16px}
 table{font-size:15px}
 .transport{gap:6px}
}
@media(max-height:700px) and (max-width:820px){
 .ts-switchboard{padding-top:12px;gap:6px}
 .listen{gap:8px}
 .tools button{min-height:44px}
 .trace{height:82px}
 #current{font-size:46px}
 #desc{margin:8px 0 12px;line-height:1.28}
 .time{margin-top:4px}
 .transport{margin-top:0}
}
@media(max-height:510px) and (min-width:560px) and (orientation:landscape){
 .ts-switchboard{width:94%;padding:8px 0 16px;gap:8px;grid-template-columns:1fr auto;grid-template-areas:"title tools" "work work" "scope scope"}
 .title{font-size:clamp(16px,2.4vw,20px);gap:10px}
 .tools{gap:14px}
 .tools button{min-height:44px;font-size:15px}
 .listen{grid-template-columns:minmax(0,1fr) 33%;gap:16px}
 .phone{display:none}
 .side{padding-top:10px}
 .side>h3:first-child,#list{display:block}
 #list{margin:4px 0 14px}
 #list button,#chapters button{font-size:15px;padding:4px 1px}
 .player{display:flex;flex-direction:column}
 #current{font-size:40px;padding-top:0}
 .trace{height:72px;margin-top:8px}
 .time{margin-top:3px}
 .transport{margin:4px 0 0}
 #play{min-height:44px}
 #desc{order:1;font-size:16px;margin:12px 0}
 .measure{order:2}
}
@media print{
 body{background:white;color:black}
 .tools,#listen,footer,.command button{display:none!important}
 .report,.repeat{display:block!important}
 section{break-inside:avoid}
 .scope,p,li,th *,thead th,.work strong,code{color:#222}
 h2{font-family:barlow,sans-serif;font-size:24pt}
 .wordmark{color:#222}
}
</style>
</head>
<body>
<main class="ts-switchboard">
 <h1 class="title"><span class="wordmark">P<i>.</i>I<i>.</i>T<i>.</i>I<i>.</i>O</span>Collaudo audio</h1>
 <div class="scope">Prove locali superate · ${date}</div>
 <nav class="tools" role="tablist" aria-label="Sezione">
  <button role="tab" id="a" aria-controls="listen" aria-selected="true">Ascolta</button>
  <button role="tab" id="b" aria-controls="results" aria-selected="false" tabindex="-1">Risultati</button>
  <button role="tab" id="c" aria-controls="repeat" aria-selected="false" tabindex="-1">Ripeti le prove</button>
 </nav>
 <div class="work">
  <section class="listen" id="listen" role="tabpanel" aria-labelledby="a">
   <label class="phone">Traccia<select id="choose">${tracks.map((s,i)=>`<option value="${i}">${s.title}</option>`).join('')}</select></label>
   <div class="player">
    <div class="top"><span id="kind"></span><a id="download" download>Scarica MP3 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg></a></div>
    <h2 id="current" aria-live="polite"></h2>
    <p id="desc"></p>
    <audio id="audio" preload="metadata"></audio>
    <div class="trace">
     <div class="graphic" aria-hidden="true">
      <svg viewBox="0 0 618 128" preserveAspectRatio="none"><path></path></svg>
      <svg class="past" viewBox="0 0 618 128" preserveAspectRatio="none"><path></path></svg>
      <i class="cursor"></i>
     </div>
     <input id="seek" type="range" min="0" max="195" step=".1" value="0" aria-label="Posizione nella traccia">
    </div>
    <div class="time"><span id="now">0:00</span><span id="length"></span></div>
    <div class="transport">
     <button class="skip" data-seconds="-10" aria-label="Indietro di dieci secondi">−10 s</button>
     <button id="play"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor"></path></svg><span></span></button>
     <button class="skip" data-seconds="10" aria-label="Avanti di dieci secondi">+10 s</button>
    </div>
    <p id="error" role="alert" hidden>Tieni i tre MP3 accanto a questa pagina e prova a riaprire la traccia.</p>
    <div class="measure">
     <div>Volume integrato<b id="loud"></b></div><div>Picco reale<b id="peak"></b></div><div>Formato<b>MP3 stereo · 32 kHz</b></div>
    </div>
   </div>
   <div class="side">
    <h3>Registrazioni</h3>
    <div id="list"></div>
    <h3>Salta a un passaggio</h3>
    <div id="chapters"></div>
   </div>
  </section>
  <article class="report" id="results" role="tabpanel" aria-labelledby="b" tabindex="0" hidden>
   <header><h2>Voci e musica restano distinte</h2>
    <p>Nei due estratti con parlato il margine minimo è di <strong>${db(Math.min(...m.prologo.full.margins,...m.viaggio.full.margins))}</strong> con i tre cursori al massimo. Le misure riguardano il mix del gioco prima della conversione in MP3.</p></header>
   <section>
    <h3>Parlato e margine sul fondo</h3>
    <table><thead><tr><th>Estratto</th><th>Voce sul fondo</th><th>Picco su 1</th></tr></thead><tbody>
     ${mixRows('Prologo',m.prologo)}${mixRows('Viaggio',m.viaggio)}
    </tbody></table>
    <p>Per ciascuna battuta il test confronta la voce con il resto del mix su blocchi di 20 ms con parlato sopra −46 dBFS. La tabella mostra il margine più basso per estratto. A 1 si raggiunge il fondo scala.</p>
   </section>
   <section>
    <h3>Direzione dopo mezzo giro</h3>
    <div class="direction head"><span>Segnale</span><span>Prima</span><span>Dopo</span></div>
    ${stereoBar('Voce vicina',m.speech)}${stereoBar('Allarme',m.alert)}
    <p>Un valore negativo indica un suono più forte a sinistra, uno positivo a destra. Nel test, la ronda che insegue un altro giocatore si trova sul lato opposto.</p>
    <p>La voce vicina scompare quando cambia ponte. Il soccorso via radio resta centrale.</p>
   </section>
   <section>
    <h3>Un’ora e dodici secondi di partitura</h3>
    <p>Il rendering separato usa finestre di un minuto e due scali di sei secondi. Ogni finestra conserva la posizione musicale e ricrea il riverbero.</p>
    <table><thead><tr><th>Ambiente</th><th>Frasi distinte</th><th>Note per battuta<br>al massimo</th></tr></thead><tbody>
     <tr><th>Nave</th><td>${m.patterns.game.phrases}</td><td>${m.patterns.game.notes}</td></tr>
     <tr><th>Stanze buie</th><td>${m.patterns.dark.phrases}</td><td>${m.patterns.dark.notes}</td></tr>
     <tr><th>Piazza</th><td>${m.patterns.market.phrases}</td><td>${m.patterns.market.notes}</td></tr>
    </tbody></table>
    <p>Le frasi si distinguono per note, strumenti e ritmo su otto battute. Le sorgenti musicali simultanee arrivano a ${live('intro')} nel prologo, ${live('game')} in navigazione e ${live('market')} in piazza.</p>
   </section>
   <section>
    <h3>Interazioni e cooperativa</h3>
    <ul>
     <li>${m.lines.count} battute italiane decodificate, ${num(m.lines.total)} secondi in totale. Tra le frasi del prologo restano almeno ${Math.round(m.lines.gap*1000)} ms.</li>
     <li>Tre strumenti a 180 e 120 ms tra i colpi. La differenza fra i loro livelli in mono è di ${num(m.pads.range,2)} dB.</li>
     <li>Sulla soglia del buio il test rapido di sei secondi registra ${m.threshold.notes} attacchi, con ${m.threshold.live} sorgenti contemporanee al massimo.</li>
     <li>Quattro telefoni emulati verificano portata, pareti, direzione e priorità della voce locale. Sottotitoli verificati in sei formati.</li>
     <li>Controllati il rientro online, i file incompleti, le risposte tardive e il recupero dei campioni mancanti.</li>
    </ul>
   </section>
  </article>
  <article class="repeat" id="repeat" role="tabpanel" aria-labelledby="c" tabindex="0" hidden>
   <header><h2>Ripeti il collaudo</h2>
    <p>Verifica locale superata. Le prove in Microsoft Edge usano l’uscita silenziata e schermi mobili emulati. Batteria, temperatura e resa degli altoparlanti richiedono un telefono fisico.</p></header>
   <section>
    <h3>Un solo comando</h3>
    <p>Servono i sorgenti del gioco, Node.js 22.12 o successivo, Microsoft Edge e FFmpeg con libmp3lame. Installa le dipendenze con <code>npm ci</code> se mancano. Esegui dalla radice del progetto.</p>
    <div class="command"><code id="cmd">node tests/ascolto-verifica.mjs</code><button id="copy">Copia</button></div>
    <p id="copied" role="status"></p>
    <p>Se tutte le prove riescono, il comando sostituisce questa pagina e i tre estratti in <code>output/playwright/ascolto-v2/</code>. Non è necessario avviare il sito.</p>
   </section>
   <section>
    <h3>Risultati della sessione</h3>
    <ul>
     <li><strong>${m.checks.node} test Node.js</strong> su partitura, ambienti, caricamento, dialoghi e mercato.</li>
     <li><strong>${m.checks.edge} test isolati in Edge</strong> sul motore audio, inclusi il rendering dell’intera partitura e l’esportazione.</li>
     <li><strong>${m.checks.integrated} procedure integrate</strong> per comandi, ambienti, cooperativa, rete, sottotitoli e sequenze del bagno.</li>
    </ul>
    <p>Gli estratti provengono dai campioni distribuiti con il gioco. La suite combina i movimenti in una sequenza dedicata all’ascolto.</p>
   </section>
  </article>
 </div>
</main>
<footer><span>MP3 a 160 kbit/s · Grafico dei picchi stereo per traccia</span><a download="Licenze-caratteri.txt" href="data:text/plain;base64,${license}">Licenze dei caratteri</a></footer>
<script>
const tracks=${JSON.stringify(tracks)}
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)]
const tabs=all('[role=tab]'),audio=$('#audio'),seek=$('#seek'),play=$('#play'),selector=$('#choose')
const clock=v=>Math.floor(v/60)+':'+String(Math.floor(v%60)).padStart(2,'0')
let current,active=-1
function tab(i){
 tabs.forEach((button,j)=>{
  button.setAttribute('aria-selected',i===j)
  button.tabIndex=i===j?0:-1
  $('#'+button.getAttribute('aria-controls')).hidden=i!==j
 })
 if(i)audio.pause()
 tabs[i].focus()
}
tabs.forEach((button,i)=>{
 button.onclick=()=>tab(i)
 button.onkeydown=e=>{
  const j={ArrowRight:(i+1)%3,ArrowLeft:(i+2)%3,Home:0,End:2}[e.key]
  if(j!==undefined){e.preventDefault();tab(j)}
 }
})
function redraw(){
 const pos=audio.currentTime||0
 $('#now').textContent=clock(audio.ended?Math.round(pos):pos)
 seek.value=pos
 seek.setAttribute('aria-valuetext',clock(pos)+' di '+clock(Math.round(current.seconds)))
 $('.trace').style.setProperty('--seek',Math.min(100,100*pos/current.seconds)+'%')
 const i=current.cues.findLastIndex(([t])=>t<=pos+.02)
 if(i!==active){
  all('#chapters button').forEach((b,j)=>b.setAttribute('aria-current',i===j))
  active=i
 }
}
function indicate(){
 $('#play span').textContent=audio.paused?'Ascolta':'Pausa'
 $('#play path').setAttribute('d',audio.paused?'M5 3 21 12 5 21Z':'M5 4h5v16H5zM14 4h5v16h-5z')
}
async function start(){
 try{await audio.play();$('#error').hidden=true}catch(err){if(err.name!=='AbortError')$('#error').hidden=false}
}
function move(t){audio.currentTime=Math.max(0,Math.min(t,current.seconds));redraw()}
function item(name,at,click){
 const node=document.createElement('button'),text=document.createElement('span'),time=document.createElement('time')
 text.textContent=name;time.textContent=clock(at);time.dateTime='PT'+Math.round(at)+'S'
 node.append(text,time);node.onclick=click;return node
}
function choose(index){
 if(current===tracks[index])return
 audio.pause();current=tracks[index];active=-1
 selector.value=index
 all('#list button').forEach((b,j)=>b.setAttribute('aria-pressed',j===index))
 $('#kind').textContent=current.type
 $('#current').textContent=current.title
 $('#desc').textContent=current.text
 $('#length').textContent=clock(Math.round(current.seconds))
 $('#loud').textContent=current.loud+' LUFS'
 $('#peak').textContent=current.peak+' dBTP'
 all('.trace path').forEach(p=>p.setAttribute('d',current.wave))
 const file=current.file+'.mp3'
 $('#download').href=file;$('#download').download=file
 $('#error').hidden=true
 seek.max=current.seconds
 audio.src=file
 $('#chapters').replaceChildren(...current.cues.map(([t,label])=>item(label,t,()=>{move(t);start()})))
 indicate();redraw()
}
$('#list').replaceChildren(...tracks.map((track,i)=>item(track.title,Math.round(track.seconds),()=>choose(i))))
selector.onchange=()=>choose(Number(selector.value))
play.onclick=()=>audio.paused?start():audio.pause()
all('[data-seconds]').forEach(b=>b.onclick=()=>move(audio.currentTime+Number(b.dataset.seconds)))
seek.oninput=()=>move(Number(seek.value))
audio.ontimeupdate=audio.onseeked=redraw
audio.onpause=audio.onplay=audio.onended=indicate
audio.onerror=()=>$('#error').hidden=false
document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause()})
$('#copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('#cmd').textContent);$('#copied').textContent='Comando copiato.'}
 catch{
  const range=new Range();range.selectNodeContents($('#cmd'))
  const sel=getSelection();sel.removeAllRanges();sel.addRange(range)
  $('#copied').textContent='Comando selezionato. Usa Copia per conservarlo.'
 }
}
choose(0)
</script>
</body></html>`
}

// Verifica sia i comandi da tastiera sia i tocchi senza usare gli
// altoparlanti, la rete o gli appunti reali della postazione.
export async function inspectReport(chromium,folder){
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 try{
  const p=await browser.newPage({hasTouch:true,locale:'it-IT'})
  const errors=[]
  p.setDefaultTimeout(7500)
  p.on('pageerror',e=>errors.push(e.message))
  await p.route(/^https?:/,r=>{errors.push('Richiesta esterna');return r.abort()})
  await p.addInitScript(()=>{
   Object.defineProperty(navigator,'clipboard',{value:{writeText(v){window.copiedText=v}}})
   document.addEventListener('play',e=>e.target.muted=true,true)
  })
  await p.goto(pathToFileURL(join(folder,'index.html')).href)
  await p.evaluate(()=>document.fonts.ready)
  for(const [width,height] of [[1440,900],[844,390],[568,320],[320,568],[390,844]]){
   await p.setViewportSize({width,height})
   for(const id of ['b','c','a']){
    await p.locator('#'+id).tap()
    const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
    assert.ok(!overflow,'Sezione '+id+' a '+width+' px')
   }
   const play=await p.locator('#play').boundingBox()
   assert.ok(play.y>=0&&play.y+play.height<=height,'Pulsante di ascolto fuori schermo '+width+' × '+height)
  }
  for(const value of ['0','1','2']){
   await p.locator('#choose').selectOption(value)
   await p.waitForFunction(()=>document.querySelector('#audio').readyState>=1)
   await p.locator('#play').tap()
   await p.waitForFunction(()=>document.querySelector('#audio').currentTime>.05)
   await p.locator('#play').tap()
   assert.ok(await p.locator('#audio').evaluate(a=>a.paused&&a.duration>=59.9))
   await p.locator('#chapters button').last().tap()
   await p.waitForFunction(()=>document.querySelector('#audio').currentTime>48)
   await p.locator('#play').tap()
  }
  await p.locator('#a').press('ArrowRight')
  assert.ok(await p.locator('#results').isVisible())
  await p.locator('#b').press('ArrowRight')
  await p.locator('#copy').tap()
  assert.equal(await p.evaluate(()=>window.copiedText),'node tests/ascolto-verifica.mjs')
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
