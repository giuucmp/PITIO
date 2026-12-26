import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {levels} from '../src/world.js'

const url=process.env.URL||'http://127.0.0.1:5194'
const call='/voices/barbara-call.mp3'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
  await page.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})
  const errors=[]
  let fault=false,failures=0
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{
    if(msg.type()!=='error')return
    if(fault && msg.location().url===new URL(call,url).href && msg.text().includes('ERR_FAILED'))return
    errors.push(msg.text())
  })
  page.on('requestfailed',r=>{if(fault&&new URL(r.url()).pathname===call)failures++})
  const g=new Game(levels)
  g.s.time=LINOSA
  g.arrive()
  await page.addInitScript(({saved,call})=>{
    localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
    const connect=AudioNode.prototype.connect, start=AudioBufferSourceNode.prototype.start
    const outputs=new WeakMap(),data=new Float32Array(2048)
    let main,masterMeter,musicMeter,musicGain,notes=0
    let sourceMeter,dialogueMeter,dialogueGain,playbacks=0
    const voices=[]
    // Riconosci il file esatto lungo tutta la catena, dalla risposta HTTP
    // al buffer decodificato. Un semplice preload non vale come ascolto.
    const bytes=new WeakSet(),decoded=new WeakSet()
    const read=Response.prototype.arrayBuffer, decode=BaseAudioContext.prototype.decodeAudioData
    Response.prototype.arrayBuffer=async function(...args) {
      const body=await read.apply(this,args)
      if(this.ok && this.url && new URL(this.url).pathname===call)bytes.add(body)
      return body
    }
    BaseAudioContext.prototype.decodeAudioData=async function(body,...args) {
      const data=await decode.call(this,body,...args)
      if(bytes.has(body))decoded.add(data)
      return data
    }
    // I misuratori precedono l'uscita a guadagno nullo. La sintesi di
    // riserva è una sonda locale, scollegata dagli altoparlanti.
    AudioNode.prototype.connect=function(node,...args){
      if(node===this.context.destination){
        main=this
        masterMeter=this.context.createAnalyser()
        const sink=this.context.createGain()
        sink.gain.value=0
        connect.call(this,masterMeter)
        connect.call(masterMeter,sink)
        connect.call(sink,node)
        return node
      }
      if(!outputs.has(this))outputs.set(this,node)
      return connect.call(this,node,...args)
    }
    AudioBufferSourceNode.prototype.start=function(...args){
      if(decoded.has(this.buffer)){
        playbacks++
        let node=this
        while(outputs.has(node)&&outputs.get(node)!==main)node=outputs.get(node)
        if(outputs.get(node)===main){
          dialogueGain=node.gain
          sourceMeter=this.context.createAnalyser()
          dialogueMeter=this.context.createAnalyser()
          connect.call(this,sourceMeter)
          connect.call(node,dialogueMeter)
        }
      }
      // Si isola il ramo del banco orchestrale escludendo onde, passi e clic.
      if(this.buffer?.duration>100){
        notes++
        if(!musicMeter){
          let node=this
          while(outputs.has(node)&&outputs.get(node)!==main)node=outputs.get(node)
          if(outputs.get(node)===main){
            musicGain=node.gain
            musicMeter=this.context.createAnalyser()
            connect.call(node,musicMeter)
          }
        }
      }
      return start.apply(this,args)
    }
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices:()=>[], cancel(){},
      speak(line){voices.push({volume:line.volume,lang:line.lang,text:line.text});line.onstart?.();line.onend?.()}
    }})
    function peak(meter){
      if(!meter)return 0
      meter.getFloatTimeDomainData(data)
      return data.reduce((p,v)=>Math.max(p,Math.abs(v)),0)
    }
    window.audioProbe=()=>({notes,voices,level:musicGain?.value,music:peak(musicMeter),output:peak(masterMeter),
      playbacks,source:peak(sourceMeter),speech:peak(dialogueMeter),voiceGain:dialogueGain?.value})
  },{saved:g.save,call})

  const tap=act=>page.locator('[data-do="'+act+'"]:visible').first().tap({timeout:10000})
  const range=key=>page.locator('input[data-volume="'+key+'"]')
  const verifyVolume=async(key,value)=>{
    assert.equal(await range(key).inputValue(),String(value))
    assert.equal(await page.locator('#'+key+'Label').textContent(),value+'%')
  }
  async function play(first,volume){
    const bank=page.waitForResponse(r=>new URL(r.url()).pathname==='/music/pelagie.mp3')
    if(first)await page.goto(url)
    else await page.reload()
    const response=await bank
    assert(response.ok(),'Banco audio assente, HTTP '+response.status())
    assert.match(response.headers()['content-type'],/^audio\/mpeg/)
    assert.equal(await response.finished(),null)
    await page.locator('#start:enabled').waitFor({timeout:30000})
    assert.equal(await page.locator('#startLabel').textContent(),'Continua')
    assert.equal(await page.evaluate(()=>window.audioProbe().notes),0)
    await tap('start')
    await page.waitForFunction(v=>{
      const a=window.audioProbe()
      return a.notes>=2&&a.music>.002&&a.output>.002&&Math.abs(a.level-v)<.002
    },volume,{timeout:10000})
  }
  await play(true,.75)
  await tap('pause')
  await page.waitForFunction(()=>window.audioProbe().output<.0001)
  await verifyVolume('musicVolume',75)
  await verifyVolume('voiceVolume',90)
  for(const [key,value] of [['musicVolume',39],['voiceVolume',62]]){
    await range(key).fill(String(value))
    await verifyVolume(key,value)
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem('pitio.'+k)),key),value/100)
  }
  await tap('close')
  await page.waitForFunction(()=>{
    const a=window.audioProbe()
    return Math.abs(a.level-.39)<.002&&a.music>.002&&a.output>.002
  })
  const file=page.waitForResponse(r=>new URL(r.url()).pathname===call)
  await play(false,.39)
  await tap('pause')
  await verifyVolume('musicVolume',39)
  await verifyVolume('voiceVolume',62)
  await tap('close')
  const callBarbara=async()=>{
    await tap('phone')
    await tap('crew')
    await tap('call:barbara')
  }
  assert.equal(await page.evaluate(()=>audioProbe().playbacks),0)
  await callBarbara()
  const response=await file
  assert(response.ok(),'Chiamata di Barbara assente, HTTP '+response.status())
  assert.match(response.headers()['content-type'],/^audio\/mpeg/)
  assert.equal(await response.finished(),null)
  await page.waitForFunction(()=>{
    const a=audioProbe()
    return a.playbacks===1 && a.source>.015 && a.speech>.009 && a.output>.002 &&
      Math.abs(a.voiceGain-.62)<.002 && Math.abs(a.speech/a.source-.62)<.003
  },undefined,{timeout:8000})
  assert.deepEqual(await page.evaluate(()=>audioProbe().voices),[])

  // Nuovo documento e nessuna copia decodificata. Il guasto riguarda
  // soltanto la risposta di Barbara, il banco di Pelagie continua a suonare.
  fault=true
  await page.route('**'+call,route=>route.abort('failed'))
  await play(false,.39)
  await callBarbara()
  await page.waitForFunction(()=>audioProbe().voices.length>0,undefined,{timeout:8000})
  const a=await page.evaluate(()=>audioProbe())
  assert(failures>=1)
  assert.equal(a.playbacks,0)
  assert.equal(a.voices.length,1)
  assert.equal(a.voices[0].text,'O grullo, ora ci penso io.')
  assert.equal(a.voices[0].lang,'it-IT')
  assert(Math.abs(a.voices[0].volume-.62)<.002)
  assert.deepEqual(errors,[])
  console.log('Edge • primo tocco, pausa, Pelagie 39%, Barbara su MP3 al 62% e sintesi al 62% con rete interrotta OK')
}finally{
  await browser.close()
}
