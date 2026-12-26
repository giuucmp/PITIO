// node tests/attori-voci-edge.mjs
// Le registrazioni, il bus di dialogo e i volti sono quelli della partita.
// Un contesto offline permette di osservare gli stessi istanti a ogni prova.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright-core'

const edge=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
try{
 const page=await edge.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[],origin='http://127.0.0.1:5485'
 page.on('pageerror',err=>errors.push(err.message))
 await page.route('**/*',route=>{
  const {origin:host,pathname}=new URL(route.request().url())
  if(host!==origin)return route.abort()
  if(pathname==='/')return route.fulfill({contentType:'text/html',body:
   '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})
  if(!/^\/(src|node_modules\/three|models|music|sound|voices)\//.test(pathname))return route.abort()
  const path=/^\/(models|music|sound|voices)\//.test(pathname)?'/public'+pathname:pathname
  return route.fulfill({path:fileURLToPath(new URL('..'+path,import.meta.url))})
 })
 async function check(rate){
  await page.goto(origin+'/?rate='+rate)
  const report=await page.evaluate(async rate=>{
   const T=await import('three')
   const {actor,loadModels}=await import('/src/graphics.js')
   const {Game}=await import('/src/game.js'),{levels}=await import('/src/world.js')
   const {reactions}=await import('/src/reactions.js')
   const {sound}=await import('/src/audio.js')
   await loadModels()
   const game=new Game(levels),scene=new T.Scene(),camera=new T.PerspectiveCamera()
   camera.position.set(0,1.52,3)
   camera.updateMatrixWorld()
   const fx=reactions(scene),actors=game.s.heroes.map(({id})=>actor(scene,id,0,0))
   const heads=actors.map((a,i)=>a.getObjectByName(game.s.heroes[i].id+'_testa'))
   const timeline=[[0,'giuseppe','power',.72],[3,'barbara','call',0],[6,'miky','power',.39],[10,'kate','ping',0]]
   const seconds=14
   const ctx=new OfflineAudioContext(2,rate*seconds,rate)
   Object.defineProperty(ctx,'state',{value:'running'})
   const interval=window.setInterval,Context=window.AudioContext
   window.AudioContext=class {constructor(){return ctx}}
   window.setInterval=()=>{}
   sound.setMusicVolume(0)
   sound.setEffectsVolume(0)
   sound.setMode('game')
   sound.start()
   window.setInterval=interval
   window.AudioContext=Context
   const copy=AudioBuffer.prototype.copyFromChannel
   let windows=0,bytes=0,start=-1,session,firstRead,peakRead=0
   AudioBuffer.prototype.copyFromChannel=function(dst,...args){
    windows++
    bytes=Math.max(bytes,dst.byteLength)
    return copy.call(this,dst,...args)
   }
   const points=[],lines=[]
   async function frame(t){
    const [at,id,key,offset]=timeline.findLast(([s])=>s<=t)
    game.s.time=t
    sound.update({game,mode:'game',view:{yaw:0,pitch:.17},elapsed:t})
    if(start!==at){
     start=at
     session={id,offset,hiddenReads:0,opened:0,others:0}
     lines.push(session)
     await sound.playVoice('/voices/'+id+'-'+key+'.mp3',{persona:id,offset})
    }
    fx.frame(t,1/40,game,camera)
    for(const [i,h] of game.s.heroes.entries()){
     const body=actors[i],count=windows
     body.visible=h.id!==id||t-at>.125
     body.pose(t,false)
     firstRead=performance.now()
     fx.hero(body,h,i)
     if(windows>count)peakRead=Math.max(peakRead,performance.now()-firstRead)
     if(!body.visible){session.hiddenReads+=windows-count;continue}
     const jaw=heads[i].morphTargetInfluences[0]
     if(h.id===id){
      points.push([t,jaw])
      session.opened=Math.max(jaw,session.opened)
     }else session.others=Math.max(jaw,session.others)
    }
   }
   await frame(0)
   const steps=[]
   for(let n=1;n<40*seconds;n++)steps.push(ctx.suspend(n/40).then(async()=>{
    await frame(ctx.currentTime)
    return ctx.resume()
   }))
   const audio=await ctx.startRendering()
   await Promise.all(steps)
   const channel=audio.getChannelData(0)
   const radius=Math.round(rate*.02)
   let quiet=0,loud=0,closed=0,opened=0
   // Confronto indipendente con l'energia che ha attraversato il master.
   for(const [time,jaw] of points){
    let power=0
    const mid=Math.round(time*rate)
    for(let j=mid-radius;j<mid+radius;j++)power+=channel[j]**2
    const rms=Math.sqrt(power/(2*radius))
    if(rms<.0004){quiet++;if(jaw<.12)closed++}
    if(rms>.052){loud++;if(jaw>.21)opened++}
   }
   return {lines,windows,bytes,peakRead,quiet,loud,closed,opened}
  },rate)
  console.log(edge.version(),rate,report)
  assert.deepEqual(errors,[])
  assert.equal(report.lines.length,4)
  for(const line of report.lines){
   assert.equal(line.hiddenReads,0)
   assert.equal(line.others,0)
   assert.ok(line.opened>.41,line.id)
  }
  assert.ok(report.windows>80&&report.windows<300)
  assert.equal(report.bytes,Math.round(rate/20)*4)
  assert.ok(report.quiet>60&&report.closed/report.quiet>.91)
  assert.ok(report.loud>48&&report.opened/report.loud>.84)
 }
 for(const rate of [32000,44100,48000])await check(rate)
}finally{await edge.close()}
