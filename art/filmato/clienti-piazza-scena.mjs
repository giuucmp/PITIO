import * as T from 'three'
import {loadModels,models} from '../../src/graphics.js'
import {playfield} from '../../src/playfield.js'
import {video} from '../../src/video.js'
import {Game,LAMPEDUSA} from '../../src/game.js'
import {levels} from '../../src/world.js'
import {cueActor} from '../../src/actor-voice.js'
import {leggi} from './clienti-piazza-audio.mjs'

const {sin,cos,PI}=Math
const ease=T.MathUtils.smoothstep
const cream='#fff2d6',ink='#08152d',orange='#ff723c'
const accent=['#ff8650','#80e3ea','#ff94ad','#ffaa50','#e6a1ff','#92e9b9','#ff8650']

function stampa(ctx){
 const low=ctx.createLinearGradient(0,480,0,720)
 low.addColorStop(0,'rgba(4,9,24,0)');low.addColorStop(.79,'rgba(4,9,24,.66)');low.addColorStop(1,'rgba(4,9,24,.91)')
 const corner=ctx.createRadialGradient(0,0,15,0,0,545)
 corner.addColorStop(0,'rgba(5,14,32,.58)');corner.addColorStop(1,'rgba(5,14,32,0)')
 ctx.lineJoin='round'
 function poly(color,...pairs){
  ctx.fillStyle=color;ctx.beginPath()
  for(let i=0;i<pairs.length;i+=2)ctx.lineTo(pairs[i],pairs[i+1])
  ctx.closePath();ctx.fill()
 }
 function outline(s,x,y,font,color,border=6){
  ctx.font=font;ctx.strokeStyle=ink
  ctx.lineWidth=border;ctx.strokeText(s,x,y)
  ctx.fillStyle=color;ctx.fillText(s,x,y)
 }
 return function letter({i,name,text},t,duration,voice,seconds){
  const final=i===6
  const exit=final?ease(t,3.54,3.92):ease(t,duration-.24,duration)
  const intro=ease(t,0,.26)
  const chip=accent[i],alpha=1-exit
  ctx.fillStyle=corner;ctx.fillRect(0,0,565,550)
  ctx.fillStyle=low;ctx.fillRect(0,480,1280,240)
  ctx.save()
  ctx.translate(54-428*(1-intro)-390*exit,84)
  ctx.rotate(-.048)
  ctx.globalAlpha=alpha
  ctx.textAlign='left'
  const k=final?'BIS':'0'+(i+1)
  poly(ink,-11,-31,306,-31,295,8,-17,8)
  poly(chip,-8,-32,45,-32,36,7,-16,7)
  ctx.fillStyle=ink;ctx.font='700 27px "Barlow Condensed"'
  ctx.textAlign='center';ctx.fillText(k,15,-3)
  ctx.fillStyle=cream;ctx.textAlign='left';ctx.letterSpacing='2.1px'
  ctx.font='700 24px "Barlow Condensed"';ctx.fillText('PIAZZA BRIGNONE',54,-4)
  ctx.letterSpacing='1px'
  const label=name.toUpperCase()
  const font='400 '+(label.length>12?55:65)+'px Anton'
  ctx.font=font
  const w=ctx.measureText(label).width
  poly(chip,-7,89,w*.69,84,w+37,87,w*.53,93,-10,97)
  poly(chip,w+43,87,w+66,89,w+41,92)
  outline(label,2,82,font,ink,9)
  outline(label,0,78,font,cream,6)
  ctx.restore()
  if(voice>-.125&&voice<seconds+.51){
   ctx.save()
   ctx.globalAlpha=ease(voice,-.125,-.025)*(1-ease(voice,seconds+.33,seconds+.51))
   ctx.textAlign='center'
   ctx.shadowColor='#030913';ctx.shadowBlur=8;ctx.shadowOffsetY=3
   outline(text,640,655,'700 46px Barlow','#fffdf4',7)
   ctx.restore()
  }
  if(final&&t>3.74){
   const u=ease(t,3.74,4.24)
   ctx.save()
   ctx.translate(53,651+130*(1-u));ctx.rotate(-.043);ctx.globalAlpha=u
   ctx.textAlign='left';ctx.letterSpacing='3px'
   outline('P.I.T.I.O',2,5,'400 78px Anton',orange,10)
   outline('P.I.T.I.O',0,0,'400 78px Anton',cream,8)
   ctx.restore()
  }
 }
}

export async function presa({width,height,cues,proof,pipePath,fps}){
 const audio=new OfflineAudioContext(1,1,48000)
 const manager=T.DefaultLoadingManager
 let waiting
 manager.onStart=()=>{waiting=new Promise(done=>{manager.onLoad=done})}
 const [sounds]=await Promise.all([
  Promise.all(cues.map(c=>leggi(audio,'/voices/'+c.voice+'.mp3'))),
  loadModels(),document.fonts.load('400 64px Anton'),document.fonts.load('700 46px Barlow'),
  document.fonts.load('700 28px "Barlow Condensed"')
 ])
 await document.fonts.ready
 const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})
 renderer.setSize(width,height,false)
 const gl=renderer.getContext(),draw=video(renderer),view=playfield()
 const canvas=document.querySelector('canvas')
 canvas.width=width;canvas.height=height
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
 ctx.scale(width/1280,height/720)
 const letters=stampa(ctx),clock={currentTime:0},probe=new T.Vector3()
 const role=['giuseppe','miky','kate','barbara','giuseppe','miky','giuseppe']
 const cast=Object.keys(models).filter(n=>/^cliente[0-5]$/.test(n)).sort()
 let prev=-1,game,cue,item,shot,buyer,hero,head,prop
 function start(c){
  cue=c
  game=new Game(levels)
  const s=game.s
  s.time=LAMPEDUSA
  s.pieces=Array.from({length:15},(_,j)=>'p'+(j+1))
  game.arrive()
  s.order=null
  s.active=role[c.i]
  item=game.clients[c.n]
  for(const p of s.heroes)p.level=-1
  Object.assign(game.player,{x:item.x+[-.78,-.77,-.77,.76,-.75,.78,-.78][c.i],z:item.z+1.42,level:3})
  for(const e of s.enemies)if(e.level===3&&e.kind!=='civile')e.level=-1
  cueActor('cliente'+c.n,sounds[c.i],clock,c.at/fps,0)
 }
 function expose(frame){
  const c=cues.findLast(v=>frame>=v.start)
  if(c!==cue)start(c)
  const {i,n,start:begin,end}=c
  const local=frame-begin,t=local/fps,duration=(end-begin)/fps
  const s=game.s
  clock.currentTime=frame/fps
  // Lo stacco cambia interlocutore. Il salto di tempo fra due prese
  // svincola anche i piedi e il bacino dalla posizione della presa prima.
  s.time=LAMPEDUSA+clock.currentTime+i*.43
  // Le due comparse percorrono gli stessi assi liberi delle rispettive
  // ronde. Il resto è la piazza caricata dal gioco, con bus e fontana.
  for(const e of s.enemies)if(e.level===3){
   e.moving=true
   if(e.patrol===1){
    e.x=-4.22+.834*t;e.z=9;e.yaw=PI/2
   }else{
    e.x=4.31-.82*t;e.z=-5.66+.275*t;e.yaw=-1.247
   }
  }
  if(i===6&&local===28){
   const offer=game.offer(item.id)
   const result=game.trade(offer.floor,offer.quote)
   if(result.kind!=='sold')throw Error('Trattativa finale '+result.kind)
  }
  shot=view(16/9,s.time,game,false,0,{yaw:0,pitch:.115},false,1)
  const {scene,camera}=shot
  if(local===0){
   buyer=scene.getObjectByName('cliente'+n).parent
   head=buyer.getObjectByName('cliente'+n+'_testa')
   prop=buyer.getObjectByName(n===2?'cuoricino':'diavolina')
   hero=scene.getObjectByName(role[i]).parent
  }
  const u=.49*t/duration+.51*ease(t,0,duration)
  const x=item.x+buyer.position.x,z=item.z+buyer.position.z
  const orbit=sin(u*PI),breath=.005*sin(2.4*t)
  let distance=1.56,side=0,alt=1.4,target=1.283,shift=.294,fov=46,tilt=0,toward=0
  if(i===0){
   const focus=ease(t,.06,2.25)
   distance=3.12-1.42*focus-.17*u;side=.24-.43*u
   alt=1.47-.213*u;target=1.123+.195*focus
   shift=.51-.21*focus;fov=47-4*u
  }else if(i===1){
   const reply=ease(t,2.52,4.48)
   distance=1.735-.271*u+1.57*reply;side=-.364+.691*u
   alt=1.48-.087*orbit;target=1.358-.155*reply
   shift=.287+.25*reply;fov=43;tilt=.023*orbit
  }else if(i===2){
   const hug=ease(t,1.44,3.35)
   distance=1.395+1.696*hug;side=-.512+.8*u
   alt=1.392+.104*orbit;target=1.307-.193*hug
   shift=.26+.315*hug;fov=47
  }else if(i===3){
   const show=ease(t,.06,1.34)
   distance=3.23-1.684*show+.079*u
   side=-.873+1.156*show+.136*u;alt=1.278+.141*u
   target=1.138+.185*show;shift=.033+.197*show;tilt=-.02+.027*u;fov=46
  }else if(i===4){
   const jump=ease(t,.04,.86),reveal=ease(t,1.95,3.36)
   distance=2.313-1.037*jump+1.194*reveal
   side=.246-.562*jump+3.263*reveal;fov=45-3*reveal
   alt=.856+.17*u+.133*reveal;target=.961+.122*jump-.187*reveal
   shift=.395-.167*jump+.084*reveal;toward=.644*reveal
  }else if(i===5){
   const comic=ease(t,.51,2.44)
   distance=3.32-1.868*comic+.196*u;side=.313+.286*comic-.265*u;alt=1.51-.237*u
   target=1.161+.169*comic-.06*orbit;shift=-.325+.624*comic;tilt=.018*sin(3.43*t)*orbit
  }else{
   const fright=ease(t,.34,1.17),pull=ease(t,1.32,2.72)
   const step=buyer.position.length(),run=ease(step,.01,2.1)
   distance=2.644-1.048*fright+.984*pull+.367*step
   side=.24-.26*fright+.227*pull
   alt=1.411-.249*pull+.021*run*sin(12.42*t)
   target=1.062+.271*fright-.386*pull
   shift=.45-.183*fright-.254*pull
   fov=46-3*fright+4*pull-.614*step
   tilt=.016*run*sin(t*6.37)
  }
  camera.position.set(x+side,alt+breath,z+distance)
  camera.lookAt(x-shift,target+breath*.72,z+toward)
  camera.rotateZ(tilt)
  camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
  buyer.speakLine?.(camera)
  hero.visible=camera.position.z>hero.position.z+.12
  if(hero.visible){
   hero.rotation.y=Math.atan2(item.x-hero.position.x,item.z-hero.position.z)
   hero.pose(s.time,false)
   const reaction=hero.getObjectByName(role[i]+'_testa')
   const answer=ease(t,1.83,2.4)-ease(t,3.28,3.79)
   reaction.rotation.x+=(i===4?.246:.043)+answer*.097
   reaction.rotation.z+=.087*answer
  }
  if(!buyer.visible||!buyer.parent.visible)throw Error('Cliente assente al fotogramma '+frame)
 }
 async function frame(index){
  if(index<=prev)throw Error('Il tempo deve avanzare')
  for(let f=prev+1;f<=index;f++)expose(f)
  prev=index
  if(waiting)await waiting
  draw(shot,clock.currentTime+3,.76)
  if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL al fotogramma '+index)
  ctx.drawImage(renderer.domElement,0,0,1280,720)
  const local=index-cue.start,age=local/fps,voice=(index-cue.at)/fps
  letters(cue,age,(cue.end-cue.start)/fps,voice,cue.duration)
  head.localToWorld(probe.set(0,.09,.08)).project(shot.camera)
  const eye=[probe.x,probe.y]
  const point=prop?.visible?prop.getWorldPosition(probe).project(shot.camera).toArray():null
  const result={frame:index,i:cue.i,local,eye,point,jaw:head.morphTargetInfluences?.[0]??0,
   displacement:buyer.position.length(),pieces:game.s.sold}
  if(proof)result.png=canvas.toDataURL('image/png').split(',')[1]
  else{
   const raw=ctx.getImageData(0,0,width,height).data
   const response=await fetch(pipePath,{method:'POST',headers:{'X-Frame':String(index)},body:raw})
   if(!response.ok)throw Error('Invio '+index+' '+await response.text())
  }
  return result
 }
 return {cast,frame}
}

