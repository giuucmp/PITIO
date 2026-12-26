// URL=http://127.0.0.1:5277 node --test tests/audio-recovery.mjs
// Edge touch. I guasti sono iniettati solo sulle richieste della pagina locale.
import assert from 'node:assert/strict'
import {after,before,test} from 'node:test'
import {setTimeout as delay} from 'node:timers/promises'
import {chromium} from 'playwright-core'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels} from '../src/world.js'

const url=new URL(process.env.URL||'http://127.0.0.1:5277')
assert.ok(url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname))
const music='/music/pelagie.mp3',noise='/sound/rumori.mp3',sea='/sound/ambienti.mp3'
const city='/sound/centro.mp3',barbara='/voices/barbara-call.mp3',giuseppe='/voices/giuseppe-call.mp3'
let browser
before(async()=>{browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})})
after(()=>browser?.close())

function probe(saved){
 if(saved)localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
 localStorage.setItem('pitio.musicVolume','0.39')
 localStorage.setItem('pitio.voiceVolume','0.62')
 const bodies=new WeakMap(),clips=new WeakMap(),links=new WeakMap()
 const stats={},fallback=[],active=new Set(),buf=new Float32Array(2048)
 const read=Response.prototype.arrayBuffer,decode=BaseAudioContext.prototype.decodeAudioData
 const connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start
 let main,master,sink,online=0
 addEventListener('online',()=>online++)
 // Segue ogni file dalla risposta HTTP al buffer assegnato alla sorgente.
 Response.prototype.arrayBuffer=async function(...args){
  const bytes=await read.apply(this,args)
  if(this.ok&&this.url)bodies.set(bytes,new URL(this.url).pathname)
  return bytes
 }
 BaseAudioContext.prototype.decodeAudioData=async function(bytes,...args){
  const buffer=await decode.call(this,bytes,...args),path=bodies.get(bytes)
  if(path){
   clips.set(buffer,path)
   const s=stats[path]??={decoded:0,starts:0,source:0,bus:0}
   s.decoded++
  }
  return buffer
 }
 function meter(node){
  const a=node.context.createAnalyser()
  connect.call(node,a)
  return a
 }
 function peak(node){
  if(!node)return 0
  node.getFloatTimeDomainData(buf)
  let result=0
  for(const x of buf)result=Math.max(result,Math.abs(x))
  return result
 }
 // Le misure precedono il silenzio. La sintesi di emergenza usa uno stub.
 AudioNode.prototype.connect=function(node,...args){
  if(node===this.context.destination){
   main=this
   master=meter(main)
   sink=this.context.createGain()
   sink.gain.value=0
   connect.call(master,sink)
   connect.call(sink,node)
   return node
  }
  if(!links.has(this))links.set(this,node)
  return connect.call(this,node,...args)
 }
 AudioBufferSourceNode.prototype.start=function(...args){
  const path=clips.get(this.buffer)
  if(path){
   const s=stats[path]
   s.starts++
   let node=this
   while(links.has(node)&&links.get(node)!==main)node=links.get(node)
   if(links.get(node)===main&&s.source<.003){
    const sample={s,src:meter(this),bus:meter(node),node}
    active.add(sample)
    this.addEventListener('ended',()=>active.delete(sample))
   }
  }
  return start.apply(this,args)
 }
 function poll(){
  for(const a of active){
   a.s.source=Math.max(a.s.source,peak(a.src))
   a.s.bus=Math.max(a.s.bus,peak(a.bus))
   a.s.volume=a.node.gain?.value
   if(a.s.source>.003&&a.s.bus>.0001)active.delete(a)
  }
  requestAnimationFrame(poll)
 }
 requestAnimationFrame(poll)
 Object.defineProperty(window,'speechSynthesis',{value:{
  getVoices:()=>[],cancel(){},
  speak(line){
   fallback.push({text:line.text,volume:line.volume,lang:line.lang})
   line.onstart?.();line.onend?.()
  }
 }})
 window.recovery=()=>({stats,fallback,online,state:main?.context.state,sink:sink?.gain.value,output:peak(master)})
}

const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()
async function call(p,id){
 await tap(p,'phone')
 await p.locator('.apps [data-do="crew"]').tap()
 await tap(p,'call:'+id)
}

async function setup(t,stop,hold){
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'})
 const counts={},held={},errors=[]
 t.after(async()=>{
  await p.close()
  assert.deepEqual(errors,[])
 })
 p.setDefaultTimeout(9000)
 p.on('pageerror',err=>errors.push(err.message))
 await p.routeWebSocket(u=>u.host!==url.host,ws=>ws.close())
 await p.route('**/*',r=>{
  const u=new URL(r.request().url()),path=u.pathname
  if(u.origin!==url.origin){errors.push('Richiesta esterna');return r.abort()}
  if(path.endsWith('.mp3')){
   counts[path]=(counts[path]||0)+1
   if(hold[path]===counts[path]){
    held[path]=r
    return
   }
  }
  return r.continue()
 })
 let saved=null
 if(stop){
  const g=new Game(levels)
  if(stop===LAMPEDUSA)g.s.pieces=Array.from({length:8},(_,i)=>'p'+(i+1))
  g.s.time=stop
  g.arrive()
  saved=g.save
 }
 await p.addInitScript(probe,saved)
 async function play(reload=false){
  if(reload)await p.reload()
  else await p.goto(url.href)
  await p.locator('#start:enabled').waitFor({timeout:30000})
  await tap(p,'start')
  await p.locator(stop?'#hud:visible':'#film:visible').waitFor()
 }
 async function waitFor(path,check,label){
  const end=performance.now()+8500
  while(!check()){
   if(performance.now()>end){
    const a=await p.evaluate(()=>recovery())
    assert.fail(label+' · '+path+' · richieste '+(counts[path]||0)+' · AudioContext '+a.state+
     ' · online '+a.online+' · '+JSON.stringify(a.stats[path]||{}))
   }
   await delay(35)
  }
 }
 async function request(path){
  await waitFor(path,()=>held[path],'Download non iniziato')
  return held[path]
 }
 async function audible(path,decodes=1){
  let a
  await waitFor(path,()=>counts[path]>0,'Nessuna richiesta')
  try{
   await p.waitForFunction(key=>{
    const a=recovery(),s=a.stats[key]
    return a.state==='running'&&a.output>.0001&&s?.starts>0&&s.source>.003&&s.bus>.0001
   },path)
  }catch(error){
   a=await p.evaluate(()=>recovery())
   t.diagnostic(path+' · richieste '+counts[path]+' · '+a.state+' · online '+a.online+' · '+JSON.stringify(a.stats[path]||{}))
   throw error
  }
  a=await p.evaluate(()=>recovery())
  assert.equal(a.sink,0)
  assert.equal(a.stats[path].decoded,decodes)
  if(path===music)assert.ok(Math.abs(a.stats[path].volume-.39)<.003)
  return a
 }
 // In Edge headless il cambio di scheda non genera visibilitychange.
 // Simuliamo l'evento, lasciando al gioco la sospensione dell'AudioContext.
 async function hide(value){
  await p.evaluate(value=>{
   Object.defineProperties(document,{
    hidden:{value,configurable:true},
    visibilityState:{value:value?'hidden':'visible',configurable:true}
   })
   document.dispatchEvent(new Event('visibilitychange'))
  },value)
  await p.waitForFunction(value=>recovery().state===(value?'suspended':'running'),value,{polling:40})
 }
 async function interrupt(path,background){
  const route=await request(path)
  await p.context().setOffline(true)
  await p.waitForFunction(()=>!navigator.onLine)
  const failed=p.waitForEvent('requestfailed',r=>new URL(r.url()).pathname===path)
  await route.abort('internetdisconnected')
  await failed
  if(background)await hide(true)
  await p.context().setOffline(false)
  await p.waitForFunction(()=>navigator.onLine&&recovery().online>0,undefined,{polling:40})
  if(background){
   // Anche dopo lo scadere del primo ritentativo la pagina deve attendere
   // il primo piano, pur avendo già ricevuto l'evento online.
   await delay(1050)
   assert.equal(counts[path],1,'Download ripetuto a pagina nascosta')
   await hide(false)
  }
 }
 return {p,counts,play,request,audible,hide,interrupt,waitFor}
}

test('Tre avvii, Pelagie in attesa, guasto della chiamata e successiva voce MP3',async t=>{
 const {p,counts,play,request,audible}=await setup(t,LINOSA,{[music]:3,[barbara]:2})
 await play()
 await audible(music)
 await play(true)
 await audible(music)
 await call(p,'barbara')
 await audible(barbara)
 await play(true)
 const bank=await request(music)
 await call(p,'barbara')
 await (await request(barbara)).abort('failed')
 await p.waitForFunction(()=>recovery().fallback.length===1)
 const a=await p.evaluate(()=>recovery())
 assert.equal(a.stats[music],undefined)
 assert.equal(a.fallback[0].text,'O grullo, ora ci penso io.')
 assert.equal(a.fallback[0].lang,'it-IT')
 assert.ok(Math.abs(a.fallback[0].volume-.62)<.003)
 assert.equal(counts[music],3,'Un solo download del banco per documento')
 await bank.continue()
 await audible(music)
 await call(p,'giuseppe')
 await audible(giuseppe)
 await call(p,'barbara')
 const final=await audible(barbara)
 assert.equal(counts[barbara],3)
 assert.equal(final.fallback.length,1)
 assert.equal(final.stats[barbara].starts,1)
 assert.ok(Math.abs(final.stats[barbara].volume-.62)<.003)
})

test('Pelagie riparte dopo il guasto in avvio, ritorno della rete e primo piano senza altri tocchi',async t=>{
 const {counts,play,audible,interrupt}=await setup(t,null,{[music]:1})
 await play()
 await interrupt(music,true)
 await audible(music)
 assert.equal(counts[music],2)
})

test('Un MP3 valido ma troncato viene scartato e riscaricato anche senza cambiare scheda',async t=>{
 const {p,counts,play,request,audible}=await setup(t,LINOSA,{[music]:1})
 await play()
 const route=await request(music)
 const body=await (await route.fetch()).body()
 await route.fulfill({status:200,contentType:'audio/mpeg',body:body.subarray(0,Math.floor(body.length/8))})
 await p.waitForFunction(path=>recovery().stats[path]?.decoded>=1,music)
 const first=await p.evaluate(path=>recovery().stats[path],music)
 assert.equal(first.starts,0,'Il banco incompleto non deve essere riprodotto')
 await audible(music,2)
 assert.equal(counts[music],2)
})

test('Dopo un guasto di rumori riparte il solo banco mancante con ambienti ancora in volo',async t=>{
 const {p,counts,play,request,audible,interrupt,waitFor}=await setup(t,LINOSA,{[noise]:1,[sea]:1})
 await play()
 const pending=await request(sea)
 await interrupt(noise,false)
 await waitFor(noise,()=>counts[noise]>=2,'Rumori non ripartiti al ritorno della rete')
 await p.waitForFunction(key=>recovery().stats[key]?.decoded===1,noise)
 await tap(p,'pause')
 await tap(p,'close')
 assert.equal(counts[sea],1,'Il download di ambienti era pendente')
 await pending.continue()
 await audible(sea)
 await tap(p,'power')
 await audible(noise)
 assert.equal(counts[noise],2)
 assert.equal(counts[sea],1)
})

test('Piazza Brignone riprova dopo un 503 su centro e il rientro dalla pausa',async t=>{
 const {p,counts,play,request,audible,hide}=await setup(t,LAMPEDUSA,{[city]:1})
 await play()
 await (await request(city)).fulfill({status:503,body:'Riprova'})
 await hide(true)
 await hide(false)
 await tap(p,'close')
 await audible(city)
 assert.equal(counts[city],2)
})

test('Una risposta vocale tardiva non parla al rientro e resta disponibile alla prossima chiamata',async t=>{
 const {p,counts,play,request,audible,hide}=await setup(t,LINOSA,{[barbara]:1})
 await play()
 await audible(music)
 await call(p,'barbara')
 const late=await request(barbara)
 await hide(true)
 await late.continue()
 await hide(false)
 await tap(p,'close')
 await p.waitForFunction(path=>recovery().stats[path]?.decoded===1,barbara)
 const resumed=await audible(music)
 assert.equal(resumed.stats[barbara].starts,0)
 assert.deepEqual(resumed.fallback,[])
 await call(p,'giuseppe')
 await audible(giuseppe)
 await call(p,'barbara')
 const next=await audible(barbara)
 assert.equal(counts[barbara],1)
 assert.equal(next.stats[barbara].starts,1)
})
