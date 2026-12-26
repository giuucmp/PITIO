// Visita a Piazza Brignone nel renderer del gioco, con il suo paesaggio sonoro.
// Avvia prima Vite sulla porta 5194. Per il provino usa FOTOGRAMMI=1.
// node art/piazza/ripresa.mjs /tmp/visita-piazza
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdir,writeFile,appendFile} from 'node:fs/promises'
import {join} from 'node:path'
const url='http://127.0.0.1:5194/',dir=process.argv[2]||'output/visita-piazza'
const frames=process.env.FOTOGRAMMI==='1'
await mkdir(dir,{recursive:true})
const errors=[],file=join(dir,'mix.f32'),out=join(dir,'Piazza-Brignone.mp4'),duration=67,fps=30,fs=48000
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:810},isMobile:true,hasTouch:true})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('websocket',ws=>errors.push('WebSocket inatteso '+ws.url()))
 await page.route('**/*',route=>{
  const u=route.request().url()
  if(u===url)return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0;overflow:hidden"><canvas></canvas>'})
  if(u.startsWith(url)&&!u.includes('/@vite/client'))return route.continue()
  errors.push('Risorsa inattesa '+u)
  return route.abort()
 })
 await page.goto(url)
 await writeFile(file,Buffer.alloc(0))
 await page.exposeFunction('pcm',s=>appendFile(file,Buffer.from(s,'base64')))
 const measurements=await page.evaluate(async({fs,duration})=>{
  const {T,loadModels,Game,levels,playfield,video}=await import('/tests/view.js')
  const {createAmbience,prepareAmbience}=await import('/src/ambience.js')
  const {busAt}=await import('/src/bus.js')
  const {passeggeri}=await import('/src/passeggeri.js')
  const index=(await (await fetch('/sound/indice.json')).json()).centro
  const font=new FontFace('Barlow Condensed','url(/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2)',{weight:'700'})
  document.fonts.add(font)
  await Promise.all([loadModels(),font.load(),prepareAmbience()])
  const native=OfflineAudioContext.prototype.decodeAudioData
  const ready=new Promise(resolve=>{
   OfflineAudioContext.prototype.decodeAudioData=async function(data){
    const sample=await native.call(this,data)
    if(Math.abs(sample.duration-index.duration)<.1)resolve()
    return sample
   }
  })
  const prime=new OfflineAudioContext(2,512,fs)
  createAmbience(prime,prime.destination,prime.destination).update({mode:'Lampedusa'})
  await Promise.race([ready,new Promise((_,fail)=>setTimeout(()=>fail(Error('Decodifica del centro mancante')),4500))])
  OfflineAudioContext.prototype.decodeAudioData=native
  // Carrelli e panoramiche all'altezza di un passante. Le ellissi fra
  // le sequenze tagliano l'attesa dell'autobus, senza accelerare le manovre.
  function story(s){
   let x,y,z,tx,ty,tz,angle,t
   const u=(start,end)=>{
    const a=Math.max(0,Math.min(1,(s-start)/(end-start)))
    return a*a*(3-2*a)
   }
   const pan=(a,b,p)=>a.map((v,i)=>v+(b[i]-v)*p)
   if(s<7.5){
    // Rosa dei venti e asse del monumento.
    [x,y,z,tx,ty,tz,angle]=pan(
     [.52,.75,8.57,.52,.06,6.52,49],
     [.52,1.66,6.14,.63,1.98,-15.6,45],u(0,7.5))
    t=2840+s
   }else if(s<13.5){
    // Dal porfido al fronte della scultura.
    [x,y,z,tx,ty,tz,angle]=pan(
     [-7.22,1.40,-4.11,-.44,2.01,-16.3,46.31],
     [-5.4,1.42,-8.47,.53,1.92,-15.68,42],u(7.5,13.5))
    t=2840+s
   }else if(s<20){
    // Il retro e i prospetti sul lato di via Roma.
    [x,y,z,tx,ty,tz,angle]=pan(
     [4.83,1.27,-21.52,-.65,2.07,-15.03,46.67],
     [5.43,1.74,-17,-.12,1.47,-13.21,49],u(13.5,20))
    t=2840+s
   }else if(s<25){
    [x,y,z,tx,ty,tz,angle]=pan(
     [9.24,1.28,-26.91,-2,1.04,-21.86,60],
     [8.52,1.54,-26.19,-6.7,1.21,-25.34,48],u(20,25))
    t=2860+s
   }else if(s<32.5){
    // Partenza al capolinea, prima delle due curve.
    t=2899.65+s-25
    const bus=busAt(t)
    x=-1.85;y=1.58;z=-19.12
    tx=Math.max(bus.x,-6.9);ty=1.23;tz=bus.z;angle=51
   }else if(s<36.5){
    t=2899.65+s-25
    const bus=busAt(t)
    x=5.8;y=1.61;z=-18.46
    tx=bus.x;ty=1.25;tz=bus.z;angle=48
   }else if(s<41){
    // Tra la via laterale e la torre dell'orologio.
    [x,y,z,tx,ty,tz,angle]=pan(
     [-5.44,1.39,-19.77,1.051,2.035,-13.328,45],
     [-4.742,1.681,-20.202,1.016,2.167,-12.886,42.71],u(36.5,41))
    t=2990+s
   }else if(s<47.5){
    t=3110.5+s-41
    const bus=busAt(t)
    x=-2.41;y=1.6;z=-22.78
    tx=bus.x;ty=1.1;tz=bus.z;angle=46
   }else if(s<52.6){
    t=3110.5+s-41
    const bus=busAt(t)
    x=-2.7;y=1.38;z=-18.43
    tx=bus.x*.84;ty=1.37;tz=bus.z;angle=44
   }else if(s<54.12){
    t=3110.5+s-41
    x=-1.98;y=1.59;z=-21.21;tx=-4.82;ty=1.2;tz=-25.93;angle=39
   }else if(s<57.1){
    t=3110.5+s-41
    x=-5.34;y=1.41;z=-18.72;tx=-7.13;ty=1.27;tz=-25.27;angle=41
   }else if(s<60.2){
    t=3110.5+s-41
    x=-2.64;y=1.49;z=-21.89;tx=-4.67;ty=1.03;tz=-25.29;angle=41
   }else{
    [x,y,z,tx,ty,tz,angle]=pan(
     [-4.19,1.581,-12.673,-1.047,1.56,-18.799,49],
     [-6.666,1.405,-8.468,-.73,1.862,-18.11,51],u(60.2,67))
    t=3110.5+s-41
   }
   return {t,x,y,z,tx,ty,tz,angle,yaw:Math.atan2(tx-x,z-tz)}
  }
  const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
  renderer.setSize(innerWidth,innerHeight)
  const draw=video(renderer),game=new Game(levels),view=playfield()
  game.s.phase='market'
  game.regroup(3,0,-12)
  game.s.enemies=[]
  const crowd=new T.Group(),people=passeggeri(crowd)
  window.renderClip=s=>{
   crowd.removeFromParent()
   const {t,x,y,z,tx,ty,tz,angle,yaw}=story(s)
   game.player.x=x;game.player.z=z;game.s.time=t
   const shot=view(innerWidth/innerHeight,t,game,false,0,{yaw,pitch:.055})
   const {scene,camera}=shot
   camera.position.set(x,y,z)
   camera.lookAt(tx,ty,tz)
   camera.fov=angle
   camera.updateProjectionMatrix()
   scene.traverse(o=>{if(o.pose||o.tick||o.isSprite||o.geometry?.type==='RingGeometry')o.visible=false})
   // I passanti sono selezionati rispetto alla camera della ripresa.
   // Le icone dei clienti e gli altri personaggi rimangono fuori campo.
   scene.add(crowd)
   people(t,camera)
   draw(shot,t)
   return canvas.toDataURL('image/jpeg',.965).split(',')[1]
  }
  const ctx=new OfflineAudioContext(2,fs*duration,fs)
  const sound=createAmbience(ctx,ctx.destination,ctx.destination)
  const events=[],nativeStart=AudioBufferSourceNode.prototype.start,nativeTone=OscillatorNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(at,ofs,...other){
   if(this.context===ctx&&Math.abs(this.buffer.duration-index.duration)<.1){
    const name=Object.entries(index.clips).find(([, [a,d]])=>ofs>=a&&ofs<a+d)?.[0]
    events.push({time:at,scene:story(at).t,name,loop:this.loop})
   }
   return nativeStart.call(this,at,ofs,...other)
  }
  OscillatorNode.prototype.start=function(at){
   if(this.context===ctx)events.push({time:at,scene:story(at).t,name:'retro'})
   return nativeTone.call(this,at)
  }
  const frame={game,mode:'game',view:{yaw:0,pitch:.05},sneak:false}
  const tick=s=>{
   const {t,x,z,yaw}=story(s)
   game.player.x=x;game.player.z=z;game.s.time=t
   frame.view.yaw=yaw
   sound.update(frame)
  }
  tick(0)
  const jobs=[]
  for(let n=1;n<duration*30;n++){
   const t=n/30
   jobs.push(ctx.suspend(t).then(()=>{tick(t);return ctx.resume()}))
  }
  const buf=await ctx.startRendering()
  await Promise.all(jobs)
  const data=new Float32Array(buf.length*2),ch=[buf.getChannelData(0),buf.getChannelData(1)]
  let peak=0,energy=0
  for(let i=0;i<buf.length;i++)for(let c=0;c<2;c++){
   const x=ch[c][i]
   peak=Math.max(peak,Math.abs(x));energy+=x*x
   data[2*i+c]=x
  }
  const bytes=new Uint8Array(data.buffer)
  for(let off=0;off<bytes.length;off+=49152){
   await window.pcm(btoa(String.fromCharCode(...bytes.subarray(off,off+49152))))
  }
  return {peak,rms:Math.sqrt(energy/data.length),events}
 },{duration,fs})
 const gain=Math.min(8,.72/measurements.peak)
 console.log(JSON.stringify({version:browser.version(),duration,fs,gain,...measurements},null,2))
 if(!measurements.events.find(x=>x.name==='porte')||!measurements.peak)throw Error('Mix non pronto')
 if(frames){
  for(const s of [0,3.5,7,8,13,14,19.5,20.3,24.5,27.5,32,35.6,37,40,41.4,46.5,49.5,51.9,53,54.1,55.8,56.9,58,58.4,60,61,64.9,66.9]){
   const jpeg=await page.evaluate(s=>window.renderClip(s),s)
   await writeFile(join(dir,'t'+s+'.jpg'),Buffer.from(jpeg,'base64'))
  }
  if(errors.length)throw Error(errors.join('\n'))
  console.log('Provino pronto',dir)
 }else{
 const video=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-f','f32le','-ar',String(fs),'-ac','2','-i',file,'-c:v','libx264','-preset','fast','-threads','3','-crf','22','-pix_fmt','yuv420p','-af','volume='+gain+',afade=t=in:st=0:d=0.18,afade=t=out:st='+(duration-.25)+':d=0.25','-c:a','aac','-b:a','160k','-movflags','+faststart',out],{stdio:['pipe','ignore','inherit']})
 const done=once(video,'exit')
 video.stdin.on('error',e=>errors.push(e.message))
 for(let i=0;i<duration*fps;i++){
  const image=await page.evaluate(s=>window.renderClip(s),i/fps)
  if(errors.length)throw Error(errors.join('\n'))
  if(!video.stdin.write(Buffer.from(image,'base64')))await once(video.stdin,'drain')
  if(i%(fps*4)===0)console.log('Fotogrammi',i)
 }
 video.stdin.end()
 const [code]=await done
 if(code!==0||errors.length)throw Error('ffmpeg '+code+' '+errors.join('\n'))
 await writeFile(join(dir,'clip.json'),JSON.stringify({version:browser.version(),duration,fps,fs,gain,...measurements,errors},null,2))
 console.log('Clip pronta',out)
 }
}finally{await browser.close()}
