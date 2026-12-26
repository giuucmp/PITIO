// Set privato di P.I.T.I.O. Dalla radice del progetto, Node 22 e Microsoft Edge.
// La copia di Vite espone soltanto uno sguardo in lettura sul campo di gioco.
import {chromium} from 'playwright-core'
import {build} from 'vite'
import {once} from 'node:events'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {createGameServer} from '../../server.js'
import {preparaAudio,accendi} from './registratore.mjs'

const project=fileURLToPath(new URL('../..',import.meta.url))
export const out=join(project,'output','film-storie')
export const roll=join(out,'_bobina')
export const profile={width:800,height:450,dpr:1.6,qualita:98}
export const readJSON=async name=>JSON.parse(await readFile(name,'utf8'))
export const writeJSON=(name,data)=>writeFile(name,JSON.stringify(data,null,2)+'\n')

export async function studio(job,{music=false}={}){
 const root=join(roll,music?'app-musica':'app')
 await mkdir(root,{recursive:true})
 await build({root:project,configFile:false,logLevel:'error',cacheDir:join(roll,'vite'),
  build:{outDir:root,emptyOutDir:true},plugins:[{
   name:'storie-in-lettura',enforce:'pre',transform(src,id){
    if(!id.endsWith('/src/main.js'))return
    return src+`
    globalThis.watchShot=()=>{
      const g=state.game,s=g.s,p=g.player,h=g.storyHint
      return {id:p.id,level:p.level,x:p.x,z:p.z,yaw:state.view.yaw,pitch:state.view.pitch,
        phase:s.phase,time:s.time,heat:s.heat,fx:p.fx,mode:state.mode,panel:state.panel,
        at:g.near()?.id,step:s.stories.map(r=>r.step),hint:h?.title,ready:!!h?.ready,
        memo:sound.memo?.url,speaking:sound.speaking,zoom:state.view.zoom??1,
        music:state.musicVolume,voice:state.voiceVolume,effects:state.effectsVolume}
    }`
   }
  }]})
 const server=createGameServer({root,password:''})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const host='http://127.0.0.1:'+server.address().port
 let browser
 try{
  browser=await chromium.launch({channel:'msedge',headless:true,args:[
   '--mute-audio','--disable-speech-api','--disable-background-networking',
   '--force-device-scale-factor='+profile.dpr
  ]})
  const ctx=await browser.newContext({viewport:{width:profile.width,height:profile.height},
   isMobile:true,hasTouch:true,deviceScaleFactor:profile.dpr,permissions:[],locale:'it-IT'})
  const issues=[]
  await ctx.route('**/*',route=>{
   const u=new URL(route.request().url())
   if(u.origin===host||u.protocol==='blob:'||u.protocol==='data:')return route.continue()
   issues.push('Richiesta non locale bloccata')
   return route.abort()
  })
  async function page(settings={}){
   const p=await ctx.newPage()
   p.setDefaultTimeout(7500)
   p.on('pageerror',e=>issues.push(e.message))
   p.on('console',e=>{if(e.type()==='error')issues.push(e.text())})
   await p.addInitScript(preparaAudio)
   await p.addInitScript(prefs=>{
    for(const [key,value] of Object.entries(prefs))localStorage.setItem('pitio.'+key,JSON.stringify(value))
    // Osserva il primo attacco dell'orchestra e gli eventi touch, senza testo libero.
    const r=window.ripresa,base=AudioBufferSourceNode.prototype.start
    r.attacks=[];r.taps=[]
    AudioBufferSourceNode.prototype.start=function(at,offset,...args){
     const n=r.music
     const ret=base.call(this,at,offset,...args)
     if(n<r.music)r.attacks.push(at)
     return ret
    }
    document.addEventListener('pointerdown',e=>{
     const b=e.target.closest('button,input')
     if(!b)return
     const d=b.dataset
     r.taps.push({at:r.ora(),key:d.do||d.act||d.fc||d.dial||b.id})
    },true)
   },{quality:'quality',mute:false,crt:.76,captions:true,musicVolume:.75,voiceVolume:.97,effectsVolume:.83,...settings})
   await p.goto(host)
   await p.locator('#start:enabled').waitFor({timeout:40000})
   await p.evaluate(()=>document.fonts.ready)
   const check=await p.evaluate(()=>({
    browser:navigator.userAgent.match(/Edg(?:A)?\/[0-9.]+/)?.[0],secure:isSecureContext,
    webgl2:!!document.querySelector('#screen').getContext('webgl2'),
    audio:!!window.AudioWorkletNode&&!!window.AudioContext,
    h264:document.createElement('video').canPlayType('video/mp4; codecs="avc1.64001f, mp4a.40.2"'),
    size:[innerWidth*devicePixelRatio,innerHeight*devicePixelRatio].map(Math.round)
   }))
   assert(check.browser&&check.secure&&check.webgl2&&check.audio&&check.h264,JSON.stringify(check))
   assert.deepEqual(check.size,[1280,720])
   return p
  }
  await job({page,host,browser,ctx,issues})
  assert.deepEqual(issues,[])
 }finally{
  await browser?.close()
  server.hub.stop()
  server.close()
  server.closeAllConnections()
 }
}

export const tap=(p,id,key='do')=>p.locator('[data-'+key+'="'+id+'"]:visible').first().tap()
export async function soundOn(p){
 await tap(p,'sound')
 await accendi(p)
 await p.waitForFunction(()=>ripresa.blocks.length>=2)
 await tap(p,'sound')
 await p.waitForFunction(()=>ripresa.master.gain.value>.75&&ripresa.music>0)
 assert(await p.evaluate(()=>ripresa.silent.gain.value===0&&ripresa.master.context.state==='running'))
}

// La partitura del titolo è registrata da una sessione di gioco separata.
// Resta continua anche dove il telefono in singolo mette in pausa la traversata.
async function recordMusic(p,folder){
 await soundOn(p)
 await p.waitForFunction(()=>ripresa.master.context.currentTime-ripresa.attacks[0]>102.4,null,{timeout:125000})
 const info=await p.evaluate(()=>{
  const {blocks,master,sink,attacks,music,foley,voci,id}=ripresa
  cancelAnimationFrame(id);sink.port.onmessage=null
  const gaps=blocks.filter(({at},i)=>at!==blocks[0].at+i*4096).length
  return {sr:master.context.sampleRate,first:blocks[0].at,n:blocks.length,gaps,
   attack:attacks[0],bpm:96,music,foley,voices:voci.length}
 })
 assert(info.music>100&&!info.gaps&&!info.foley&&!info.voices)
 const files=[]
 for(let i=0;i<info.n;i+=16){
  const part=await p.evaluate(i=>ripresa.blocks.slice(i,i+16).map(({pcm})=>{
   const data=new Uint8Array(pcm.buffer)
   let text=''
   for(let j=0;j<data.length;j+=8192)text+=String.fromCharCode(...data.subarray(j,j+8192))
   return btoa(text)
  }),i)
  files.push(...part.map(chunk=>Buffer.from(chunk,'base64')))
 }
 const pcm=Buffer.concat(files)
 assert.equal(pcm.length,info.n*4096*8)
 await writeFile(join(folder,'orchestra.f32'),pcm)
 await writeJSON(join(folder,'orchestra.json'),info)
 console.log('Orchestra registrata',info)
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 assert.equal(process.argv[2],'musica','Usare: node art/filmato/storie-studio.mjs musica')
 await studio(async({page})=>{
  const p=await page({effectsVolume:0,voiceVolume:0,musicVolume:1})
  console.log('Edge • Registrazione del tema di P.I.T.I.O in corso.')
  await recordMusic(p,roll)
 },{music:true})
}
