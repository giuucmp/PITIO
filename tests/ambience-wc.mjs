// La seconda battuta non deve interrompere il finale della prima.
// Ogni scena parte da un salvataggio locale davanti alla cabina WC.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Game,LINOSA} from '../src/game.js'
import {levels} from '../src/world.js'
import {bathroomReply} from '../src/dialogue.js'

const url=process.env.URL||'http://127.0.0.1:5194'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
const page=await browser.newPage({viewport:{width:720,height:338},hasTouch:true,isMobile:true})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
await page.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})
try{
  const {rumori:{clips}}=JSON.parse(readFileSync(new URL('../public/sound/indice.json',import.meta.url)))
  const saves={}
  for(const hero of Object.keys(bathroomReply)){
    const game=new Game(levels)
    game.s.active=hero
    const wc=levels[0].items.find(i=>i.type==='wc')
    game.regroup(0,wc.x,wc.z+.79)
    game.s.time=LINOSA
    game.arrive()
    assert.equal(game.near().id,wc.id)
    saves[hero]=game.save
  }
  await page.addInitScript(({saves,clips})=>{
    const hero=new URL(location.href).searchParams.get('hero')
    localStorage.setItem('pitio.checkpoint',JSON.stringify(saves[hero]))
    const connect=AudioNode.prototype.connect, start=AudioBufferSourceNode.prototype.start
    const stop=AudioBufferSourceNode.prototype.stop
    const read=Response.prototype.arrayBuffer, decode=BaseAudioContext.prototype.decodeAudioData
    const bytes=new WeakMap(),files=new WeakMap(),recordings=new WeakMap()
    const trace=window.audioScene={voices:[],effects:[],synthetic:0}
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices(){return []},cancel(){},speak(line){trace.synthetic++;line.onstart?.();line.onend?.()}
    }})
    AudioNode.prototype.connect=function(node,...args){
      if(node===this.context.destination && this.context instanceof AudioContext){
        const silent=this.context.createGain()
        silent.gain.value=0
        connect.call(this,silent)
        connect.call(silent,node)
        return node
      }
      return connect.call(this,node,...args)
    }
    Response.prototype.arrayBuffer=async function(...args){
      const body=await read.apply(this,args)
      if(this.ok&&this.url)bytes.set(body,new URL(this.url).pathname)
      return body
    }
    BaseAudioContext.prototype.decodeAudioData=async function(body,...args){
      const clip=await decode.call(this,body,...args)
      files.set(clip,bytes.get(body))
      return clip
    }
    AudioBufferSourceNode.prototype.start=function(at,offset,...args){
      const url=files.get(this.buffer)
      if(url?.startsWith('/voices/')){
        const record={name:url.slice(8,-4),at,duration:this.buffer.duration,cut:false}
        recordings.set(this,record)
        trace.voices.push(record)
        this.addEventListener('ended',()=>{record.end=this.context.currentTime})
      }
      if(url==='/sound/rumori.mp3'){
        const name=Object.entries(clips).find(([, [a,d]])=>offset>=a && offset<a+d)?.[0]
        if(['creak','plop','flush','heels'].includes(name)) trace.effects.push({name,at})
      }
      return start.call(this,at,offset,...args)
    }
    AudioBufferSourceNode.prototype.stop=function(at){
      const entry=recordings.get(this)
      if(entry && at<entry.at+entry.duration-.005) entry.cut=true
      return stop.call(this,at)
    }
  },{saves,clips})
  const tap=act=>page.locator('[data-do="'+act+'"]:visible').first().tap({timeout:15000})
  const issues=[]
  for(const [hero,reply] of Object.entries(bathroomReply)){
    await page.goto(url+'/?hero='+hero)
    await page.locator('#start:enabled').waitFor({timeout:30000})
    await tap('start')
    await page.locator('#prompt').filter({hasText:/bagno/i}).waitFor({timeout:5000})
    await tap('interact')
    await page.locator('#film:visible').waitFor({timeout:4000})
    await page.locator('#film').waitFor({state:'hidden',timeout:20000})
    const {voices,effects,synthetic}=await page.evaluate(()=>audioScene)
    console.log(hero,'→',reply,voices.map(v=>[v.name,+(v.at-effects[0].at).toFixed(3),v.duration,v.cut]))
    if (voices.length!==2 || voices.some(v=>v.cut||!v.end) || voices[0]?.name!==hero+'-wc' ||
        voices[1]?.name!==reply+'-joke' || voices[0].at+voices[0].duration>voices[1].at || synthetic) {
      issues.push({hero,voices,synthetic})
    }
    assert.deepEqual(effects.map(e=>e.name),['creak','plop','flush','heels'])
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(issues,[])
  console.log('Edge • tutte le risposte WC complete, scricchiolio, plop, sciacquone e tacchi OK')
}finally{
  await browser.close()
}
