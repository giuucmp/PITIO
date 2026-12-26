// Dalla radice del progetto, con FFmpeg e Microsoft Edge installati.
// node art/filmato/cooperativa.mjs output/film-coop-v3
// node art/filmato/cooperativa-controllo.mjs output/film-coop-v3 --edge
// Per rimontare il girato esistente senza riprendere la partita, usare MIX=1.
// Il file finale viene scritto nella cartella della ripresa. Usarne una nuova
// a ogni tentativo, così nessun MP4 precedente viene sovrascritto.
// Solo Edge. Quattro WebSocket e quattro superfici, il master stereo è di Giuseppe.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {mkdirSync,writeFileSync,readFileSync,openSync,closeSync,readSync,writeSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {build} from 'vite'
import {chromium} from 'playwright-core'
import {createGameServer} from '../../server.js'
import {TeamGame} from '../../net/team-game.js'
import {levels,objects} from '../../src/world.js'
import {solveSeal} from '../../tests/collect.mjs'
import {preparaAudio,accendi,registra} from './registratore.mjs'

const roll=resolve(process.argv[2]||'output/film-coop-v3')
const sensors=[0,1,2,3],ids=['giuseppe','barbara','miky','kate']
const viewport={width:844,height:390},profile={...viewport,dpr:1,qualita:95}
const locks=['p5','p4','p9','p8'],clients=['b1','b3','b0','b4']
const buyers=levels[3].items.filter(o=>o.type==='buyer')
// Tre secondi in più per ascoltare Sergio fino alla fine delle due offerte.
const fps=30,duration=49,count=duration*fps
const folder=i=>join(roll,ids[i])
const buttons=id=>'[data-do="'+id+'"]:visible'
const tap=(p,id)=>p.locator(buttons(id)).first().tap()
const look=(p,q,match=/.*/)=>p.locator(q+':visible').filter({hasText:match}).first().waitFor()

// Si controllano gli elementi già in scena, senza sovrapporre testi al film.
async function customer(row,id){
 const {name,avatar}=await row.evaluate(async row=>{
  const picture=row.querySelector('.fumPortrait image'),title=row.querySelector('h2')||row
  await picture.decode()
  const face=picture.getBoundingClientRect()
  if(!face.width||face.bottom>innerHeight||face.top<0||title.scrollWidth>title.clientWidth+1)
   throw Error('Ritratto o nome tagliato per '+title.textContent.trim())
  return {name:title.textContent.trim(),avatar:picture.getAttribute('href')}
 })
 assert.equal(avatar,'/art/ospite-'+id.slice(1)+'.webp')
 assert.equal(name,objects[id].label)
 return name
}

async function camera(cdp,index){
 const fd=openSync(join(folder(index),'ripresa.mjpg'),'wx'),video=[]
 let pos=0,ended=false
 function frame({data,sessionId,metadata}){
  cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
  if(ended)return
  const jpeg=Buffer.from(data,'base64')
  const bytes=writeSync(fd,jpeg)
  assert.equal(bytes,jpeg.length)
  video.push({ms:metadata.timestamp*1000,pos,bytes})
  pos+=bytes
 }
 cdp.on('Page.screencastFrame',frame)
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:profile.qualita,maxWidth:viewport.width,maxHeight:viewport.height,everyNthFrame:1})
 return {finish:async()=>{
  await cdp.send('Page.stopScreencast')
  ended=true
  cdp.off('Page.screencastFrame',frame)
  closeSync(fd)
  writeFileSync(join(folder(index),'presa.json'),JSON.stringify({video}))
 }}
}

async function take(){
 mkdirSync(roll,{recursive:true})
 sensors.forEach(n=>mkdirSync(folder(n)))
 const root=join(roll,'app')
 await build({configFile:false,logLevel:'error',cacheDir:join(roll,'vite'),build:{outDir:root,emptyOutDir:false}})
 const server=createGameServer({root,password:''})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const host='http://127.0.0.1:'+server.address().port
 // Un blocco di uscita per ogni quantum dell'AudioWorklet.
 const b=await chromium.launch({channel:'msedge',headless:true,args:[
  '--mute-audio','--audio-buffer-size=128','--disable-speech-api','--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--force-device-scale-factor=1'
 ]})
 const errors=[],pages=[],cdps=[],joy=[],connections=[]
 const piazza={models:[],offers:[],board:[]}
 const each=f=>Promise.all(pages.map(f))
 const visible=(q,re)=>each(p=>look(p,q,re))
 let game,room,cameras
 async function enter(i,code){
  const p=await b.newPage({viewport,deviceScaleFactor:1,hasTouch:true,isMobile:true,
   permissions:[],locale:'it-IT',serviceWorkers:'block'})
  pages.push(p)
  cdps.push(await p.context().newCDPSession(p))
  p.setDefaultTimeout(10500)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  let model
  p.on('response',r=>{if(r.url()===host+'/models/clienti.glb'&&r.ok())model=r})
  p.on('websocket',s=>{
   if(s.url()!==host.replace('http:','ws:')+'/coop')errors.push('WebSocket inatteso')
   else connections.push(i)
  })
  await p.route('**/*',r=>{
   const url=new URL(r.request().url())
   if(url.origin===host||url.protocol==='data:')return r.continue()
   errors.push('Richiesta esterna bloccata')
   return r.abort()
  })
  if(i===0)await p.addInitScript(preparaAudio)
  await p.addInitScript(i=>{
   localStorage.setItem('pitio.quality','"quality"')
   localStorage.setItem('pitio.mute',JSON.stringify(i!==0))
   localStorage.setItem('pitio.captions','true')
   window.watchShot=()=>{
    const text=selector=>{
     const el=document.querySelector(selector)
     return el&&!el.closest('[hidden]')?el.textContent.trim():''
    }
    return {hud:!document.querySelector('#hud').hidden,signal:text('#prompt'),subtitle:text('#voiceText'),
     film:text('#lines'),notice:text('#snack'),score:text('.results .total')}
   }
  },i)
  await p.goto(host)
  await p.locator('#start:enabled').waitFor({timeout:30000})
  assert.ok(model,'Modelli dei clienti assenti su '+ids[i])
  piazza.models[i]=createHash('sha256').update(await model.body()).digest('hex')
  await tap(p,'online')
  if(code){
   await p.fill('#invite',code)
   await p.tap('#joinForm button')
  }else await tap(p,'host')
  await look(p,'.seat.me')
  return p.locator('.ticketCode b').innerText()
 }
 const send=(i,type,point)=>cdps[i].send('Input.dispatchTouchEvent',{type,touchPoints:point?[{...point,id:1}]:[]})
 const yaw=[.5,-.5,.5,-.5].map(x=>x*Math.PI)
 async function aim(p,i,angle=yaw[i],steps=5){
  const x=viewport.width*.5,y=viewport.height*.48
  assert.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y).id,[x,y]),'screen')
  await send(i,'touchStart',{x,y})
  for(let n=1;n<=steps;n++){
   const u=n/steps
   await send(i,'touchMove',{x:x+viewport.height*.6*(angle/Math.PI)*u*u*(3-2*u),y})
  }
  await send(i,'touchEnd')
  const rect=await p.locator('#joy').boundingBox()
  joy[i]={x:rect.x+rect.width/2,y:rect.y+rect.height/2,r:rect.width*.375}
 }
 function stage(ids,angles,depths){
  ids.forEach((id,i)=>{
   const a=angles[i],target=objects[id],depth=depths[i]
   const x=target.x-Math.cos(a)*.78-Math.sin(a)*depth
   const z=target.z-Math.sin(a)*.78+Math.cos(a)*depth
   const nav=game.nav[target.level]
   assert.ok(nav.open(x,z),id+' · passaggio chiuso')
   Object.assign(game.focus(room.members[i].hero),{x,z,level:target.level,yaw:Math.PI-a})
   game.s.grace=60
  })
  game.stash()
  room.refresh(true)
 }
 // Di tre quarti i cartelli «Il Nano» e «Sergio» restano separati.
 const turn=.26*Math.PI
 const square=()=>stage(clients,[0,0,0,turn],[5.25,5.05,4.28,4.17])
 async function warmSquare(){
  // Sulle quattro superfici la prima compilazione dei materiali della piazza
  // può fermare il passaggio dalla nave per 300 ms. Prima della presa mostriamo
  // quel ponte con una partita temporanea, senza inviare eventi o salvataggi.
  const original=room.game
  try{
   room.game=game=new TeamGame(levels)
   room.syncRoster()
   game.s.pieces=['p1','p2','p3','p10',...locks]
   assert.ok(game.sail())
   square()
   await visible('#who',/0 G/)
   await wait(1250)
  }finally{room.game=game=original}
 }
 async function approach(i,id){
  const target=objects[id],h=game.s.heroes.find(h=>h.id===ids[i])
  const distance=()=>Math.hypot(target.x-h.x,target.z-h.z)
  const {x,y,r}=joy[i]
  await send(i,'touchStart',{x,y})
  try{
   const begin=performance.now()
   await send(i,'touchMove',{x,y:y-r})
   while(distance()>1.62){
    if(performance.now()-begin>3700)throw Error('Avvicinamento interrotto per '+id+' a '+distance())
    await wait(9)
   }
  }finally{await send(i,'touchEnd')}
  await look(pages[i],'#prompt')
 }
 let start
 async function mark(label){
  const m=await cameras[0].mark(label)
  start??=m.ms
  const elapsed=m.ms-start
  console.log(label,(elapsed/1000).toFixed(2),game.s.phase,game.s.pieces.length,game.s.sold,game.s.cash)
  return elapsed
 }
 async function vote(proposer){
  await visible('#teamVote')
  for(const p of pages.filter(p=>p!==proposer)){
   await wait(360)
   await tap(p,'voteYes')
  }
 }
 async function solve(p,i){
  if(i===3){
   // La quarta prova dura almeno tre secondi. Attivandola solo dopo il
   // settimo pezzo lasciamo finire la voce anche con una rotta più lunga.
   await wait(3450)
   await look(pages[0],'#who',/7\/15/)
  }
  // Il risolutore legge le celle illuminate. Tra i tocchi del percorso
  // e del sonar si lascia tempo per vedere la rotazione dei singoli pezzi.
  return solveSeal({
   waitForFunction:p.waitForFunction.bind(p),
   locator:q=>{
    const loc=p.locator(q)
    if(q.startsWith('.pzl-tile')||q.startsWith('.pzl-pad')){
     const touch=loc.tap.bind(loc)
     loc.tap=async()=>{await wait(q.startsWith('.pzl-pad')?300:265);return touch()}
    }
    return loc
   }
  })
 }
 try{
  const code=await enter(0)
  for(const n of [1,2,3])assert.equal(await enter(n,code),code)
  const [a,barbara]=pages
  // Una conferma anticipata chiuderebbe il pannello e fermerebbe la voce.
  // Il registratore osserva la fine reale del campione sul telefono di Giuseppe.
  async function listenToSergio(round){
   await a.waitForFunction(path=>ripresa.voci.some(v=>v.path===path&&v.end!=null),
    '/voices/cliente1-'+round+'.mp3',{timeout:5000})
   await wait(110)
  }
  room=server.hub.rooms.get(code)
  game=room.game
  assert.deepEqual(room.members.map(m=>m.hero),ids)
  assert.deepEqual(connections,sensors)
  server.hub.rooms.delete(code)
  await accendi(a)
  await tap(a,'departGroup')
  await visible('#film')
  room.update(60)
  await visible('#hud')
  await warmSquare()
  // Checkpoint di prova, con un recupero precedente per ciascun telefono.
  game.s.pieces=['p1','p2','p3','p10']
  game.s.foundBy=Object.fromEntries(game.s.pieces.map((id,i)=>[id,ids[i]]))
  game.s.gear=['chiave','scala']
  game.s.briefed=true
  game.s.time=92
  stage(locks,yaw,[6.7,6.65,7,6.45])
  await visible('#who',/4\/15/)
  await wait(740)
  await each((p,i)=>aim(p,i))
  server.hub.rooms.set(code,room)
  await wait(1800)
  await each(p=>p.evaluate(()=>{
   const secret=()=>document.querySelector('.ticketCode,#invite,[data-do="invite"],[data-do="qr"]')
   window.ticketVisible=!!secret()
   new MutationObserver(()=>{if(secret())window.ticketVisible=true}).observe(document.body,{subtree:true,childList:true})
   // Il film usa il testo originale disegnato dall'app su ogni telefono.
   // Salviamo solo i tempi dei pannelli e i sottotitoli effettivamente visibili.
   const log=window.pannelli=[]
   const scan=()=>{
    const {film,subtitle,hud}=watchShot()
    const mode=film?'film':hud?'gioco':'pannello'
    const previous=log.at(-1)
    if(previous?.mode!==mode||previous.subtitle!==subtitle){
     log.push({ms:performance.timeOrigin+performance.now(),mode,subtitle})
    }
   }
   const observe=new MutationObserver(scan)
   for(const selector of ['#hud','#film','#voiceText','#lines']){
    const captions=selector==='#voiceText'||selector==='#lines'
    observe.observe(document.querySelector(selector),{attributeFilter:['hidden'],subtree:captions,childList:captions})
   }
   scan()
  }))
  cameras=await each((p,i)=>i?camera(cdps[i],i):registra(p,cdps[i],folder(i),profile))
  await wait(390)
  await mark('inizio')
  await wait(380)
  await each((p,i)=>approach(i,locks[i]))
  await wait(380)
  await each(p=>tap(p,'power'))
  await visible('.powerOn')
  await mark('poteri')
  await wait(3160)
  await each(p=>tap(p,'interact'))
  await visible('.pzl-shell')
  assert.equal(game.locks.size,4)
  assert.deepEqual(new Set(game.locks.keys()),new Set(locks))
  await mark('sigilli')
  await wait(880)
  console.log(await each(solve))
  await visible('#who',/8\/15/)
  assert.equal(game.locks.size,0)
  await mark('raccolta')
  // L'apertura del telefono ferma anche il parlato. Lasciamo terminare
  // la conferma dell'ottavo pezzo prima di proporre lo sbarco.
  await wait(3140)
  for(const key of ['phone','depart','sail:lampedusa']){
   await tap(a,key);await wait(550)
  }
  await mark('proposta')
  await vote(a)
  await visible('#film')
  await mark('sbarco')
  await wait(850)
  // Mentre la nave è inquadrata prepariamo solo la posizione di sbarco.
  // Da qui ai clienti si arriva con il joystick, come a bordo.
  square()
  await visible('#hud')
  await mark('piazza')
  await Promise.all([wait(410),aim(pages[3],3,turn,20)])
  await each((p,i)=>approach(i,clients[i]))
  await each((p,i)=>look(p,'#prompt',new RegExp(objects[clients[i]].label,'i')))
  await wait(1030)
  await each(p=>tap(p,'interact'))
  await visible('#price')
  piazza.offers=await each((p,i)=>customer(p.locator('[data-buyer="'+clients[i]+'"] .fumName:visible'),clients[i]))
  await mark('offerte')
  // Giuseppe e Kate ricevono controfferte. Il contratto con Sergio apre
  // il Passaparola per Barbara da Pepè. Le altre proposte restano aperte.
  await wait(1460)
  const kate=pages[3]
  await Promise.all([a.locator('.fumRequest[data-push]').tap(),kate.locator('.fumPicks [data-bid]').last().tap()])
  await wait(380)
  await listenToSergio(0)
  await Promise.all([a,kate].map(p=>tap(p,'trade')))
  await Promise.all([a,kate].map(p=>look(p,'.fumDeal',/Controfferta/i)))
  await mark('controfferta')
  await wait(700)
  for(let n=0;n<2;n++){
   await each(p=>p.locator('[data-delta="1"]').tap())
   await wait(515)
  }
  const prices=await each(async p=>Number(await p.locator('#price').inputValue()))
  assert.deepEqual(prices,[56,37,43,39])
  await look(a,'.fumOutcome',/87 G/)
  await wait(440)
  await listenToSergio(1)
  await tap(a,'trade')
  await look(a,'#who',/87 G/)
  await look(pages[1],'.fumOutcome',/63 G/)
  await look(pages[1],'.fumIntro',/Da Sergio/)
  assert.equal(game.contract.pass.id,'b3')
  await mark('passaparola')
  await wait(1220)
  await Promise.all(pages.slice(1).map(p=>tap(p,'trade')))
  await visible('#who',/232 G/i)
  assert.equal(game.s.cash,232)
  assert.equal(game.s.contracts,1)
  assert.equal(game.s.deals.reduce((sum,d)=>sum+(d.extra||0),0),37)
  assert.equal(game.stock,4)
  assert.equal(new Set(game.s.deals.map(d=>d.piece)).size,4)
  await mark('vendite')
  await wait(1270)
  await mark('incasso')
  // Barbara mostra tutti i ritratti e propone la chiusura. Giuseppe
  // rimane in piazza e sul suo telefono continua la musica del gioco.
  await tap(barbara,'phone')
  await wait(470)
  await tap(barbara,'market')
  await look(barbara,'.fumList')
  const boardTime=await mark('clienti')
  const rows=await barbara.locator('.fumList .fumLine > b:first-child:visible').all()
  assert.equal(rows.length,buyers.length)
  piazza.board=await Promise.all(rows.map((row,i)=>customer(row,buyers[i].id)))
  // La durata dei sigilli cambia a ogni partita. Il tempo in più va al
  // listino, lasciando intatta la battuta finale prima della dissolvenza.
  await wait(Math.max(1440,Math.min(2400,duration*1000-8050-boardTime)))
  await mark('chiusura')
  for(const key of ['confirmFinish','finish']){await tap(barbara,key);await wait(470)}
  await vote(barbara)
  await visible('.results .total')
  const elapsed=await mark('risultati')
  assert.equal(game.score,542)
  await visible('.results .total',/542\s*PT/i)
  assert.ok(ids.every(id=>game.contribution(id)===2))
  assert.equal(room.active.length,4)
  assert.ok(await a.evaluate(()=>ripresa.silent.gain.value===0),'Uscita audio attiva')
  await wait(Math.max(4900,duration*1000-elapsed+115))
  await mark('fine')
  await wait(490)
  assert.ok((await each(p=>p.evaluate(()=>!window.ticketVisible))).every(Boolean),'Invito visibile in ripresa')
  assert.deepEqual(connections,sensors)
  assert.deepEqual(errors,[])
  writeFileSync(join(roll,'piazza.json'),JSON.stringify(piazza,null,2))
  await each(async(p,i)=>{
   const panels=await p.evaluate(()=>window.pannelli)
   writeFileSync(join(folder(i),'pannelli.json'),JSON.stringify(panels))
  })
 }catch(err){
  if(cameras)await mark('errore').catch(()=>{})
  console.log(room?.members.map(m=>{const h=game.focus(m.hero);return [m.hero,h.level,h.x,h.z]}))
  if(cameras)await each(async(p,i)=>{
   if(await p.evaluate(()=>!window.ticketVisible))await p.screenshot({path:join(roll,'errore-'+i+'.png')})
  }).catch(()=>{})
  throw err
 }finally{
  try{
   if(cameras)await Promise.all(cameras.map(async(c,i)=>{
    try{await c.finish()}
    catch(e){
     if(i!==0||e.code!=='ERR_ASSERTION'||e.message!=='Discontinuità nella registrazione audio')throw e
     checkBlocks()
    }
   }))
  }
  finally{await b.close();server.hub.stop();server.close()}
 }
}
// Su Edge il timestamp di un singolo pacchetto può arretrare di un
// quantum di Web Audio e quello successivo torna esattamente in fase.
// Verifichiamo il PCM originale di tutti i quantum attorno a quel punto.
// Se manca un campione, un blocco si ripete o un raccordo salta, ci si ferma.
function checkBlocks(){
 const folder0=folder(0)
 const {gaps,n}=JSON.parse(readFileSync(join(folder0,'presa.json'),'utf8'))
 if(gaps.length===0)return
 assert.equal(gaps.length,2)
 const [[block,at,delta],[next,after,back]]=gaps
 assert.ok(next===block+1&&delta===-128&&back===128&&after-at===4096+128)
 const raw=readFileSync(join(folder0,'master.f32'))
 assert.equal(raw.length,n*4096*8)
 const pcm=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4)
 for(let j=(block-1)*4096;j<=(block+2)*4096;j+=128){
  let difference=0,energy=0,inside=0,seam=0
  for(let i=2*(j-127);i<2*(j+128);i++){
   const step=Math.abs(pcm[i]-pcm[i-2])
   if(Math.floor(i/2)===j)seam=Math.max(seam,step)
   else inside=Math.max(inside,step)
   if(i>=2*j){
    energy+=pcm[i]*pcm[i]
    difference+=Math.abs(pcm[i]-pcm[i-256])
   }
  }
  assert.ok(difference>.001&&energy>.0001&&seam<=inside,'Verificare il tratto audio '+j)
 }
 console.log('Timestamp compensato al blocco',block,'· PCM continuo')
}
if(!process.env.MIX)await take()

// Tutti i telefoni usano i timestamp del compositore di Edge. Per ogni
// istante del filmato si tiene l'immagine a video in quel momento. Anche
// i pannelli a 6 Hz restano al loro posto fino al fotogramma successivo.
function mix(){
 const read=i=>JSON.parse(readFileSync(join(folder(i),'presa.json'),'utf8'))
 const {marks,report,sr,sync,first,voci,music,foley}=read(0)
 const mark=name=>marks.find(m=>m.name===name)
 const begin=mark('inizio').ms,end=begin+duration*1000
 assert.ok(mark('fine')?.ms>=end&&!mark('errore'),'Ripresa incompleta')
 assert.ok(mark('risultati').ms<end-4450,'Tempo insufficiente per i risultati')
 assert.match(mark('sbarco').film,/Piazza Brignone/)
 assert.match(mark('risultati').score,/542\s*PT/i)
 checkBlocks()
 assert.ok(sr>0&&music>0&&foley>0)
 assert.ok(report.fit.p95<10&&report.fit.max<18)
 const filename=join(roll,'PITIO-cooperativa.mp4')
 const args=['-nostdin','-v','error','-n']
 const scratch=Buffer.allocUnsafe(2*1024*1024),screens=[]
 for(const i of sensors){
  const {video}=read(i)
  assert.ok(video[0].ms<begin&&video.at(-1).ms>end)
  const raw=join(folder(i),'30fps.mjpg')
  const fd=openSync(join(folder(i),'ripresa.mjpg'),'r'),dst=openSync(raw,'w')
  let pos=0,repeat=0,total=0,max=0
  for(let f=0;f<count;f++){
   const prev=pos,t=begin+1000*f/fps
   while(pos+1<video.length&&video[pos+1].ms<=t+1000/120)pos++
   if(pos===prev){total++;max=Math.max(max,++repeat)}else repeat=0
   const frame=video[pos]
   assert.ok(frame.bytes>0&&frame.bytes<=scratch.length)
   assert.equal(readSync(fd,scratch,0,frame.bytes,frame.pos),frame.bytes)
   assert.equal(writeSync(dst,scratch,0,frame.bytes),frame.bytes)
  }
  closeSync(fd);closeSync(dst)
  args.push('-threads','2','-f','mjpeg','-framerate','30','-i',raw)
  screens.push({hero:ids[i],received:video.length,repeat:total,maxFreeze:max})
  console.log(ids[i],count,'fotogrammi, ripetizioni',total,'massimo consecutivo',max)
 }
 const offsets=sync.filter(([ts])=>ts>=begin&&ts<=end).map(([ts,seconds])=>seconds*1000-(ts-begin)).sort((a,b)=>a-b)
 const origin=offsets[Math.floor(offsets.length/2)],lines=[]
 const maxSync=Math.max(origin-offsets[0],offsets.at(-1)-origin)
 assert.ok(maxSync<16,'Controllare la sincronizzazione')
 for(const clip of voci){
  const at=clip.at-origin/1000,to=clip.end-origin/1000
  if(at>=duration||to<=0)continue
  assert.ok(at>=0&&clip.end&&to-at>clip.duration-(clip.offset||0)-.055,'Battuta interrotta '+clip.path)
  assert.ok(to<duration-.467,'Battuta durante la dissolvenza finale')
  lines.push({name:clip.path.slice(8,-4),from:at,to,duration:clip.duration,offset:clip.offset||0})
 }
 assert.equal(lines[0]?.name,'giuseppe-power')
 assert.equal(lines.at(-1)?.name,'barbara-finish')
 const offset=Math.round(origin*sr/1000)-first
 const frames=Math.round(count*sr/fps)
 const source=readFileSync(join(folder(0),'master.f32'))
 assert.ok(offset>=0&&(offset+frames)*8<=source.length,'Uscita audio incompleta')
 const pcm=new Float32Array(source.buffer,source.byteOffset+offset*8,frames*2)
 let peak=0,sum=0
 for(const x of pcm){peak=Math.max(peak,Math.abs(x));sum+=x*x}
 assert.ok(Number.isFinite(peak)&&peak>.01)
 const gain=.875/peak
 for(let j=0;j<frames;j++){
  const scale=gain*Math.sin(Math.PI/2*Math.min(1,j/(sr*.095),(frames-1-j)/(sr*.467)))
  pcm[2*j]*=scale;pcm[2*j+1]*=scale
 }
 const audio=join(roll,'master-mix.f32')
 writeFileSync(audio,Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength))
 const times=Object.fromEntries(marks.map(m=>[m.name,(m.ms-begin)/1000]))
 const rms=10*Math.log10(gain*gain*sum/pcm.length)
 writeFileSync(join(roll,'rapporto.json'),JSON.stringify({
  frames:count,duration,fps,screens,times,lines,sr,rms,gain,maxSync,p95:report.fit.p95
 },null,2))
 console.log('Durata',duration,'s. RMS',rms.toFixed(2),'dB. Voci',lines.map(v=>v.name).join(' '))
 if(process.env.SOLO_DATI)return
 const filters='[0:v][1:v][2:v][3:v]xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0,'+
  'scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=pc:out_range=tv,format=yuv420p,'+
  'fade=t=in:start_frame=0:nb_frames=5,fade=t=out:start_frame='+(count-15)+':nb_frames=14[quattro]'
 execFileSync('ffmpeg',[...args,
  '-f','f32le','-ar',String(sr),'-ac','2','-i',audio,
  '-filter_complex_threads','3','-filter_complex',filters,'-map','[quattro]','-map','4:a:0',
  '-fps_mode','cfr','-r','30','-c:v','libx264','-preset','medium','-crf','18','-g','60',
  '-threads','6','-pix_fmt','yuv420p','-profile:v','high','-level:v','4.1',
  '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-color_range','tv',
  '-c:a','aac','-ar','48000','-b:a','192k','-movflags','+faststart',
  '-metadata','title=P.I.T.I.O 1.1 • Cooperativa a quattro',
  '-metadata','comment=Quattro telefoni emulati in Microsoft Edge, stessa stanza locale. Posizioni preparate, tocchi automatici. Audio di Giuseppe.',
  '-metadata:s:a:0','language=ita',
  filename],{stdio:'inherit'})
 const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',filename]))
 const [v,a]=streams
 assert.equal(streams.length,2)
 assert.equal(v.width,2*viewport.width)
 assert.equal(v.height,2*viewport.height)
 assert.equal(v.codec_name,'h264')
 assert.equal(v.pix_fmt,'yuv420p')
 assert.equal(v.avg_frame_rate,'30/1')
 assert.equal(Number(v.nb_frames),count)
 assert.equal(a.codec_name,'aac')
 assert.equal(a.channels,2)
 assert.ok(Math.abs(Number(v.duration)-Number(a.duration))<1/fps)
 console.log(filename)
}
mix()
