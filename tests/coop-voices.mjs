// node --test tests/coop-voices.mjs · quattro telefoni Edge, server e build privati.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright-core'
import {build} from 'vite'
import {createGameServer} from '../server.js'

const ids=['giuseppe','barbara','miky','kate']
const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()

function probe(){
 // Isola i dialoghi usando le preferenze del gioco. Il volume di sistema
 // non cambia. Anche se mancasse un file la sintesi non può uscire in sala.
 for(const key of ['effectsVolume','musicVolume'])localStorage.setItem('pitio.'+key,'0')
 localStorage.setItem('pitio.voiceVolume','0.9')
 localStorage.setItem('pitio.quality','"performance"')
 let fallback=0
 Object.defineProperty(window,'speechSynthesis',{value:{
  getVoices:()=>[],cancel(){},speak(line){fallback++;line.onend?.()}
 }})
 const bodies=new WeakMap(),clips=new WeakMap(),edges=new WeakMap()
 const read=Response.prototype.arrayBuffer,decode=BaseAudioContext.prototype.decodeAudioData
 const connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start
 Response.prototype.arrayBuffer=async function(...args){
  const bytes=await read.apply(this,args)
  const match=this.ok&&this.url&&new URL(this.url).pathname.match(/^\/voices\/([^/]+)\.mp3$/)
  if(match)bodies.set(bytes,match[1])
  return bytes
 }
 BaseAudioContext.prototype.decodeAudioData=async function(body,...args){
  const audio=await decode.call(this,body,...args)
  if(bodies.has(body))clips.set(audio,bodies.get(body))
  return audio
 }

 // A monte del silenzio si misurano entrambi i canali del master. La
 // conversione mono-stereo replica quella degli altoparlanti del telefono.
 let master,sink,left,right,peak=0,samples=0,current=null,lastStart=-Infinity,lastEnd=-Infinity
 const lines=[],buf=new Float32Array(4096)
 function meter(node,channel=0){
  const a=node.context.createAnalyser()
  a.fftSize=buf.length
  connect.call(node,a,channel)
  return a
 }
 AudioNode.prototype.connect=function(node,...args){
  if(node!==this.context.destination){
   edges.set(this,node)
   return connect.call(this,node,...args)
  }
  master=this
  const pair=this.context.createGain(),split=this.context.createChannelSplitter(2)
  pair.channelCountMode='explicit';pair.channelCount=2;pair.channelInterpretation='speakers'
  connect.call(master,pair)
  connect.call(pair,split)
  left=meter(split,0);right=meter(split,1)
  sink=this.context.createGain()
  sink.gain.value=0
  connect.call(pair,sink)
  connect.call(sink,node)
  return node
 }
 AudioBufferSourceNode.prototype.start=function(...args){
  const key=clips.get(this.buffer)
  if(key){
   const env=edges.get(this),out=edges.get(env)
   const stereo=out instanceof StereoPannerNode
   const bus=stereo?edges.get(out):out
   const entry={key,pan:stereo?out.pan.value:null,linked:edges.get(bus)===master,
    left:0,right:0,mono:0,duration:this.buffer.duration,ended:false}
   lines.push(entry)
   current={source:meter(this),entry}
   lastStart=performance.now()
   const t=this.context.currentTime
   this.addEventListener('ended',()=>{
    entry.played=this.context.currentTime-t
    entry.ended=true
    lastEnd=performance.now()
    if(current?.entry===entry)current=null
   })
  }
  return start.apply(this,args)
 }
 function energy(m){
  m.getFloatTimeDomainData(buf)
  let sum=0
  for(const x of buf)sum+=x*x
  return sum
 }
 function sample(){
  if(master){
   const l=energy(left),r=energy(right)
   peak=Math.max(peak,l,r)
   samples++
   if(current){
    const e=current.entry
    e.left+=l;e.right+=r;e.mono+=energy(current.source)
   }
  }
  requestAnimationFrame(sample)
 }
 requestAnimationFrame(sample)
 window.voices={
  // Svuota anche la finestra degli analizzatori dopo l'eventuale prologo.
  free:()=>master?.context.state==='running'&&!current&&performance.now()-lastStart>950&&performance.now()-lastEnd>180,
  clear(){lines.length=0;peak=samples=0},
  read:()=>({lines,peak,samples,fallback,sink:sink?.gain.value})
 }
}

async function setup(t){
 const out=await mkdtemp(join(tmpdir(),'pitio-coop-voices-'))
 let server,browser
 t.after(async()=>{
  await browser?.close()
  server?.hub.stop()
  server?.close()
  await rm(out,{recursive:true,force:true})
 })
 await build({root:fileURLToPath(new URL('../',import.meta.url)),configFile:false,logLevel:'error',build:{outDir:out}})
 server=createGameServer({root:out,password:''})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const origin='http://127.0.0.1:'+server.address().port
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
 const errors=[]
 const phones=await Promise.all(ids.map(async(id,i)=>{
  const p=await browser.newPage({viewport:i%2?{width:390,height:844}:{width:844,height:390},
   hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'})
  const packets=[]
  p.setDefaultTimeout(9000)
  p.on('pageerror',e=>errors.push(id+' '+e.message))
  p.on('websocket',ws=>ws.on('framereceived',({payload})=>{
   const event=JSON.parse(payload).e
   if(event?.type==='heard'||event?.speaker)packets.push(event)
  }))
  await p.route('**/*',r=>{
   if(new URL(r.request().url()).origin===origin)return r.continue()
   errors.push('Risorsa esterna')
   return r.abort()
  })
  await p.routeWebSocket(u=>u.host!==new URL(origin).host,ws=>{
   errors.push('Socket esterno')
   return ws.close()
  })
  await p.addInitScript(probe)
  await p.goto(origin)
  await p.locator('#start:enabled').waitFor({timeout:30000})
  await tap(p,'online')
  return {id,p,packets}
 }))
 const leader=phones[0].p
 await tap(leader,'host')
 const room=server.hub.rooms.get(await leader.locator('.ticketCode b').innerText())
 for(const {p} of phones.slice(1)){
  await p.fill('#invite',room.code)
  await p.tap('#joinForm button')
  await p.locator('.seat.me').waitFor()
 }
 assert.deepEqual(room.members.map(m=>m.hero),ids)
 // La Room mantiene le sue connessioni e riceve i veri tocchi. Fissiamo
 // solo la simulazione della nave, lasciando scorrere i clock audio.
 server.hub.rooms.delete(room.code)
 await tap(leader,'departGroup')
 await Promise.all(phones.map(({p})=>p.locator('#film:visible').waitFor()))
 room.update(60)
 await Promise.all(phones.map(({p})=>p.locator('#hud:visible').waitFor()))
 return {room,phones,errors}
}

function verify(t,id,reading,expected){
 const {lines,peak,samples,sink,fallback}=reading
 assert.equal(sink,0)
 assert.equal(fallback,0)
 assert.ok(samples>5,id+' deve avere prodotto frame audio')
 assert.deepEqual(lines.map(l=>l.key),expected?[expected.speaker+'-power']:[],id+' · file riprodotti')
 if(!expected){
  assert.ok(peak<1e-8,id+' · il master deve rimanere silenzioso, energia '+peak)
  return
 }
 const l=lines[0],local=id===expected.speaker
 assert.ok(l.ended&&l.played>=l.duration-.08,id+' · battuta troncata')
 assert.ok(l.linked&&l.mono>1&&peak>.01,id+' · audio decodificato e inviato al master')
 const L=Math.sqrt(l.left/l.mono),R=Math.sqrt(l.right/l.mono)
 const gain=Math.hypot(L,R)/(local?Math.SQRT2:1)
 t.diagnostic(id+' ascolta '+expected.speaker+' · L '+L.toFixed(3)+' · R '+R.toFixed(3)+' · pan '+(l.pan?.toFixed(3)??'centrale'))
 if(local){
  assert.equal(l.pan,null)
  assert.ok(Math.abs(L-R)<.015&&Math.abs(gain-.9*.76)<.04,id+' · voce propria al centro')
 }else{
  const side=Math.sign(expected.dx)
  assert.ok(side*l.pan>.55,id+' · direzione del panner')
  assert.ok(side>0?R>2*L:L>2*R,id+' · direzione stereo effettiva')
  assert.ok(gain>.3&&gain<.66,id+' · voce lontana attenuata')
 }
 return gain
}

// Trascinando sullo schermo per il 60% del lato corto si ruota la
// telecamera di mezzo giro con i comandi touch.
async function halfTurn(p){
 const {width,height}=p.viewportSize()
 const dx=Math.min(width,height)*.3
 const session=await p.context().newCDPSession(p)
 const move=(type,x)=>session.send('Input.dispatchTouchEvent',{
  type,touchPoints:x==null?[]:[{x,y:height/2,id:0}]
 })
 try{
  await move('touchStart',width/2-dx)
  await move('touchMove',width/2+dx)
  await move('touchEnd')
 }finally{
  await session.detach()
 }
}

test('I quattro telefoni sentono le voci solo a portata e danno precedenza alla propria',async t=>{
 const {room,phones,errors}=await setup(t)
 const g=room.game
 async function take(positions,speakers,expected){
  await Promise.all(phones.map(({p})=>p.waitForFunction(()=>voices.free())))
  const actors=ids.map((id,i)=>{
   const [x,level=0]=positions[i],z=2.7
   assert.ok(g.nav[level].open(x,z))
   return Object.assign(g.s.heroes.find(h=>h.id===id),{x,z,level,cd:0,fx:0})
  })
  g.s.decoy=null
  room.refresh(true)
  await Promise.all(phones.map(async({p,packets},i)=>{
   await p.locator(expected[i]?.busy?'.apps:visible':'#hud .power:not(.waiting):visible').waitFor()
   packets.length=0
   await p.evaluate(()=>voices.clear())
  }))
  await Promise.all(speakers.map(i=>tap(phones[i].p,'power')))
  await Promise.all(phones.map(async({p},i)=>{
   if(expected[i]&&!expected[i].busy)await p.waitForFunction(()=>voices.read().lines.some(line=>line.ended))
  }))
  await Promise.all(phones.map(({p})=>p.waitForFunction(()=>voices.free())))
  assert.ok(speakers.every(i=>actors[i].fx>0))
  const readings=await Promise.all(phones.map(({p})=>p.evaluate(()=>voices.read())))
  return phones.map(({id,packets},i)=>{
   const mine=speakers.includes(i)
   const heard=packets.filter(e=>e.type==='heard').map(e=>e.hero).sort()
   const privateLines=packets.filter(e=>e.speaker).map(e=>e.speaker)
   assert.deepEqual(privateLines,mine?[id]:[],id+' · messaggi personali')
   const nearby=mine?speakers.filter(j=>i!==j).map(j=>ids[j]).sort():expected[i]?[expected[i].speaker]:[]
   assert.deepEqual(heard,nearby,id+' · voci ricevute dalla stanza')
   return verify(t,id,readings[i],expected[i]?.busy?null:expected[i])
  })
 }
 const kate=dx=>({speaker:'kate',dx})
 // Kate tra due ascoltatori a 2 e 4 metri. Miky è esattamente sotto di lei.
 const [near,far]=await take([[-2],[4],[0,1],[0]],[3],[kate(2),kate(-4),null,kate(0)])
 assert.ok(near>far+.025,'La voce si attenua con la distanza')
 // Ora Kate passa alla sinistra di Giuseppe. La paratia in x=-5 separa
 // Barbara (a soli 3 m). Miky è in vista ma oltre il raggio di 8 m.
 assert.ok(!g.nav[0].clear({x:-7,z:2.7},{x:-4,z:2.7}))
 assert.ok(g.nav[0].clear({x:4.4,z:2.7},{x:-4,z:2.7}))
 const [middle]=await take([[-1],[-7],[4.4],[-4]],[3],[kate(-3),null,null,kate(0)])
 assert.ok(middle>far&&middle<near,'Il livello a 3 m deve cadere tra quelli a 2 e 4 m')
 // Giuseppe guarda nella direzione opposta, Barbara sta usando il telefono.
 // Il pacchetto arriva anche a lei, ma il gioco non deve riprodurlo.
 await halfTurn(phones[0].p)
 await tap(phones[1].p,'phone')
 await phones[1].p.locator('.apps:visible').waitFor()
 const miky=dx=>({speaker:'miky',dx})
 await take([[-2],[2],[0],[-4]],[2],[miky(-2),{speaker:'miky',busy:true},miky(0),miky(4)])
 await tap(phones[1].p,'close')
 // Quattro poteri nella stessa cabina, tutti a portata degli altri tre.
 await take([[-3],[-1],[1],[3]],[0,1,2,3],ids.map(speaker=>({speaker})))
 assert.deepEqual(errors,[])
})
