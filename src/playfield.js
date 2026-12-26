import {reachDistance} from './interaction.js'
import {touchTargets} from './touch-pick.js'
import {storyProps} from './story-props.js'
import {createWake} from './wake.js'
import {ceilingGlow,shipSky} from './ceiling.js'
import * as T from 'three'
import {actorShadows} from './performance.js'
import {partyMarkers} from './markers.js'
import {reactions} from './reactions.js'
import {cliente} from './clienti.js'
import {arrangeClientSigns} from './market-signs.js'
import {deposit,markerSize} from './deposits.js'
import {interactionProp,paintingFrame} from './props.js'
import {stairway} from './stairways.js'
import {createWC} from './wc.js'
import {passeggeri} from './passeggeri.js'
import {models,add,prop,actor,droppedBait,box,tube,paint,PI,sin,cos,glow,shadow,V,canvasTexture} from './graphics.js'
import {darkLighting,emergencyDoors} from './lighting.js'
import {startView,shoulderPose,climbPose,focusAmount} from './view.js'
import {seascape} from './sea.js'
import {prepareArchitecture,obstacleHeight} from './architecture.js'
import {levels,posters,darkRoomAt} from './world.js'
import {shadows} from './video.js'
import {LINOSA,detectionRange,bathroomElapsed,WC_DURATION} from './game.js'

const mats={}
function glyph(g,char,color='#ffa73f',size=.58) {
 const key=char+color
 if(!mats[key])mats[key]=new T.SpriteMaterial({depthWrite:false,transparent:true,map:canvasTexture(96,96,c=>{
  c.beginPath();c.arc(48,48,41,0,PI*2);c.fillStyle='#061423ed';c.fill()
  c.strokeStyle=color;c.lineWidth=5;c.stroke()
  c.font='bold 56px Arial';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle'
  if(char==='lock'){
   c.lineWidth=7;c.beginPath();c.arc(48,40,13,Math.PI,0);c.lineTo(61,46);c.lineTo(35,46);c.closePath();c.stroke()
   c.fillRect(27,42,42,30);c.fillStyle='#061423';c.fillRect(45,53,6,12)
   c.beginPath();c.arc(48,54,5,0,PI*2);c.fill()
  }else c.fillText(char,48,51,72)
 })})
 const m=add(g,new T.Sprite(mats[key]));m.scale.setScalar(size)
 return m
}
const marks={wc:'?',piece:'?',art:'▧',gear:'+',note:'!',hide:'◐',hub:'★',buyer:'$',portal:'↕'}
const colors={wc:'#97d5ff',piece:'#ff9c51',gear:'#ffcb47',note:'#ffe493',art:'#f599cb',hub:'#5aedd0',buyer:'#6aff99',portal:'#66e6fe',hide:'#b7c8fa'}
function pickup(root,i) {
 const g=add(root,new T.Group(),i.x,0,i.z)
 let h=1
 if(i.type==='piece'){
  h=deposit(g,i)
 } else if(i.type==='buyer'){
  const n=+i.id.slice(1),key='cliente'+n
  const buyer=actor(g,key,0,0,Math.atan2(-i.x,-i.z))
  buyer.scale.setScalar(n===4?.87:1)
  h=n===4?2.02:2.3;g.buyer=buyer
 } else if(i.type==='note'||i.type==='hide'||i.id==='badge'||i.id==='chiave'){
  h=interactionProp(g,i)
 } else if(i.type==='gear'){
  if(i.id==='scala'){prop(g,'scala');h=2.1}
  shadow(g)
 } else if(i.type==='art'){
  h=paintingFrame(g,i,posters[i.id][0])
 } else if(i.type==='portal'){
  h=stairway(g,i)
 }else if(i.type==='hub'){h=1.45}
 const mark=glyph(g,marks[i.type],colors[i.type],.38)
 if(g.buyer)mark.material=mark.material.clone()
 const idleMark=mark.material,selected=idleMark.clone()
 const locked=i.after?glyph(g,'lock','#a9cadc',.38):null
 if(locked){locked.visible=false;locked.material.depthTest=false}
 selected.depthTest=false
 g.tick=(t,active,game,camera,front,blind,taken,climb,photo)=>{
  const {s,player:hero}=game,hidden=s.hidden,hasKey=s.gear.includes('chiave')
  const closed=i.after&&s.time<LINOSA
  const raised=i.need==='scala'&&active&&climb>1.3
  g.userData.deposit?.(closed,blind,taken,raised)
  g.userData.updateProp?.(t,active,hero,hidden,hasKey)
  mark.material=closed?locked.material:active?selected:idleMark
  mark.renderOrder=active?6:0
  mark.position.y=h+.055*sin(t*3+i.x)
  const dist=Math.hypot(i.x-hero.x,i.z-hero.z)
  if(g.buyer){
   const offer=game.offer(i.id)
   mark.material.opacity=offer.wait?.27:1
   g.animateBuyer??=cliente(g.buyer,i)
   g.animateBuyer(t,game,offer)
   g.buyer.speakLine?.(camera)
   mark.position.x=g.buyer.position.x;mark.position.z=g.buyer.position.z
  }
  const pos=mark.position,scale=markerSize(camera,front,i.x+pos.x,pos.y,i.z+pos.z,Math.min(.64,(active?.27:.22)+dist*.028),active)
  mark.scale.setScalar(scale)
  mark.visible=scale>0&&!blind&&!taken&&!raised&&(!closed||active)
  if(g.buyer)g.animateBuyer?.marker?.(mark,camera,dist,active)
  if(photo)mark.visible=false
  if(mark.visible&&reachDistance(hero,i)<=1.95&&!closed&&game.nav[hero.level].clear(hero,i)){
   if(mark.material===idleMark)mark.material=selected
   mark.renderOrder=6
  }
  return mark
 }
 return g
}
function cone(g) {
 const geo=new T.BufferGeometry(),count=32
 const points=new Float32Array((count+2)*3)
 geo.setAttribute('position',new T.BufferAttribute(points,3))
 geo.setIndex(Array.from({length:count},(_,i)=>[0,i+1,i+2]).flat())
 const mesh=add(g,new T.Mesh(geo,new T.MeshBasicMaterial({color:0xff9a53,opacity:.2,transparent:true,side:T.DoubleSide,depthWrite:false})),0,.048,0)
 mesh.frustumCulled=false
 mesh.update=(e,level,sneak,light,radar,hero)=>{
  const dog=e.kind==='cane'
  const r=detectionRange(e,sneak,light,hero)
  mesh.position.x=e.x;mesh.position.z=e.z
  for(let j=0;j<=count;j++){
   const a=e.yaw+e.fov*(j/count-.5),dx=sin(a)||1e-8,dz=cos(a)||1e-8
   let length=Math.min(r,(Math.sign(dx)*level.w/2-e.x)/dx,(Math.sign(dz)*level.d/2-e.z)/dz)
   for(const b of level.walls){
    const l=(b.x-b.w*.5-e.x)/dx,h=(b.x+b.w*.5-e.x)/dx
    const f=(b.z-b.d*.5-e.z)/dz,k=(b.z+b.d*.5-e.z)/dz
    const cut=Math.max(Math.min(l,h),Math.min(f,k))
    if(cut>0&&cut<Math.min(length,Math.max(l,h),Math.max(f,k)))length=cut
   }
   points[j*3+3]=dx*length;points[j*3+5]=dz*length
  }
  geo.attributes.position.needsUpdate=true
  mesh.material.color.set(e.alert>20?0xff393c:dog?0xfe6448:0xffbc66)
  mesh.material.opacity=(radar?.23:.12)+e.alert*.0025
 }
 return mesh
}
function guard(root,e){
 const camera=e.kind==='camera'
 const civic='civile'+(2+(e.patrol+e.level*3)%5)
 const a=camera?add(root,new T.Group()):actor(root,e.kind==='civile'&&models[civic]?civic:e.kind,0,0)
 if(camera){
  tube(a,0,1.15,0,.06,2.30,0x273b4d)
  box(a,0,2.26,.24,.43,.34,.64,0xb9c1c1)
  box(a,0,2.26,.59,.22,.21,.08,0x162231)
  glow(a,0,2.32,.68,0xff3200,.49)
 }
 const warning=glyph(a,'!','#ff4e3e',.67)
 warning.position.y=camera?2.9:e.kind==='cane'?1.44:2.26
 const vision=e.kind!=='civile'&&cone(root)
 const ir=glow(a,0,e.kind==='cane'?.53:1.04,0,0xff5726,2.52)
 ir.material=ir.material.clone();ir.material.depthTest=false
 return {a,warning,vision,ir}
}
export function playfield() {
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.055,900)
 const lighting=darkLighting(),sea=seascape(false)
 // Il ponte aperto ha l'orizzonte della traversata e onde leggere senza
 // raddoppiare il costo di rendering con una seconda passata a specchio.
 scene.add(sea.sky)
 scene.background=new T.Color(0x0c2437);scene.fog=new T.FogExp2(0x355466,.018)
 const sun=shadows(add(scene,new T.DirectionalLight(0xffe6c6,2.1),-6,9,6),17)
 scene.add(sun.target)
 const hemi=add(scene,new T.HemisphereLight(0xc0eafa,0x6a6774,1.5))
 const torch=add(scene,new T.SpotLight(0xfff0cc,0,13,.46,.64,1.45))
 scene.add(torch.target)
 torch.castShadow=true;torch.shadow.mapSize.set(512,512)
 torch.shadow.bias=-.00032;torch.shadow.normalBias=.018
 torch.shadow.camera.near=.045
 torch.shadow.autoUpdate=false
 const aim=V(),front=V()
 const warm=add(scene,new T.PointLight(0xffb76b,26,10),0,3,-1)
 const area=[],heroes=[],npcs=[],reaction=reactions(scene),markers=partyMarkers(scene)
 const stations=storyProps(scene,lighting),tappable=touchTargets(camera)
 let focus=0
 const bait=droppedBait(scene),ladder=prop(scene,'scala')
 const waves=createWake(scene)
 const halo=add(scene,new T.Mesh(new T.RingGeometry(.9,.985,32),paint(0xffde41,false)))
 halo.rotation.x=-PI/2
 const reticle=new T.Group();scene.add(reticle)
 const tag=add(reticle,new T.Mesh(new T.RingGeometry(.64,.68,24),paint(0xffb34f,false)))
 tag.rotation.x=-PI/2
 const symbols=['♥','₿','●','◉'].map((ch,i)=>glyph(scene,ch,['#fa70b5','#ffd04d','#ffac46','#68cdfb'][i],.6))
 let last=-1,previousHero=null,lastDistance=4,lastTime=0
 const pending=[]
 function* buildArea(idx){
  const level=levels[idx]
  const g=new T.Group()
  const staticPart=yield* prepareArchitecture(idx,level)
  if(idx===3)yield
  emergencyDoors(g,idx)
  g.add(staticPart)
  const pickups=level.items.map(i=>pickup(g,i))
  const bathroom=idx===0?createWC(g):null
  if(idx===3)yield
  const atStop=idx===3?passeggeri(add(g,new T.Group())):null
  const group=idx<2?lighting.shade(g):g
  group.visible=false
  scene.add(group)
  area[idx]={bathroom,atStop,group,pickups,staticPart}
  pending[idx]=null
 }
 function prepare(idx){
  if(area[idx])return true
  const it=pending[idx]??=buildArea(idx)
  return it.next().done
 }
 const field=function frame(aspect,t,game,sneak,climb=0,view=startView(),lightweight=false,zoom=0){
  const {s,player:p}=game,idx=p.level
  const level=levels[idx]
  // La ripresa diretta di un salvataggio può non avere la scena di scalo.
  while(!prepare(idx))continue
  const jump=last!==idx
  if(jump){area.forEach((v,i)=>v.group.visible=i===idx);last=idx}
  const wc=bathroomElapsed(s,t)
  const gag=idx===0&&s.wc?.hero===p.id&&wc>=0&&wc<WC_DURATION
  area[idx].bathroom?.(wc)
  const active=climb&&game.climbItem?game.climbItem:game.near(),thermal=p.id==='giuseppe'&&p.fx>0
  const room=darkRoomAt(p)
  lighting.update(idx,thermal)
  const dt=Math.max(.001,Math.min(.2,t-lastTime));lastTime=t
  const stance=jump||previousHero!==p||climb?1:dt
  previousHero=p
  const photo=!!zoom&&!gag&&!climb
  const story=game.storyHint
  const subject=story?.target?.level===idx&&(story.ready||!active)?story.target:
    active&&active.type!=='portal'&&active.type!=='hide'?active:null
  const approach=climb||photo||gag||s.hidden?0:focusAmount(p,subject,view)
  focus+=(approach-focus)*(1-Math.exp(-stance*8))
  const pose=photo?{x:p.x,y:sneak?1.38:1.6,z:p.z,distance:0,firstPerson:true,
   yaw:view.yaw,pitch:view.pitch,fov:2*Math.atan(Math.tan((aspect<1?75:57)*PI/360)/zoom)*180/PI}
   :climb?climbPose(active,level,aspect,obstacleHeight)
   :shoulderPose(p,level,view,aspect,sneak,obstacleHeight,lastDistance,stance,focus)
  if(!photo)lastDistance=pose.distance
  camera.position.set(pose.x,pose.y,pose.z)
  camera.rotation.set(-pose.pitch,-pose.yaw,0,'YXZ')
  camera.aspect=aspect;camera.fov=pose.fov;camera.updateProjectionMatrix()
  if(gag){
   const u=T.MathUtils.smoothstep(wc,.32,1.66)
   if(wc<2.86){
    camera.position.set(-8.34-.18*u,1.53-.15*u,-6.2)
    camera.lookAt(-8.8,1.12+.25*T.MathUtils.smoothstep(wc,2,2.77),-10.65)
    camera.fov=43-12*u-9*T.MathUtils.smoothstep(wc,.72,1.3)*(1-T.MathUtils.smoothstep(wc,2,2.7))
   }else if(wc<5.13){
    const z=-10.47+Math.max(0,wc-2.95)*5.08
    camera.position.set(-6.22,1.35,-5.7)
    camera.lookAt(-8.8,.99,z)
    camera.fov=46
   }else if(wc<6.56){
    camera.position.set(-8.22,1.36,-1.2)
    camera.lookAt(-8.8,1.05,5)
    camera.fov=51
   }else{
    camera.position.set(-8.5,1.6,-7.42-.13*(wc-6.56))
    camera.lookAt(-8.82,.74,-10.65)
    camera.fov=29
   }
   if(aspect<1)camera.fov+=16
   camera.updateProjectionMatrix()
  }
  camera.getWorldDirection(front)
  const obscures=(x,z,r=.46)=>{
   const vx=x-camera.position.x,vz=z-camera.position.z
   const gap=vx*front.x+vz*front.z
   return gap>=-.35&&gap<pose.distance-.16&&Math.abs(vx*front.z-vz*front.x)<r
  }
  tappable.reset()
  const pin=stations(game,camera,front,t,photo,gag)
  if(story?.ready&&!climb&&!p.held)tappable.add(pin,'story')
  const near=active&&!s.hidden&&!photo&&!gag&&!climb&&!p.held?game.nearby():null
  const job=game.job
  halo.visible=!photo&&!!job&&!job.done&&job.target.level===idx&&game.trackedTurn===s.turn
  if(halo.visible){halo.position.set(job.target.x,.044,job.target.z);halo.scale.setScalar(1+sin(t*3)*.07)}
  reticle.visible=!photo&&!gag&&!!active&&!story?.ready&&(!active.dark||thermal||s.light)
  if(active){
   reticle.position.set(active.x,.057,active.z)
   tag.material=paint(active.after&&s.time<LINOSA?0x9eb7c9:0xffb34f,false)
  }
  const day=Math.min(1,Math.max(0,(s.time-LINOSA+195)/935)),open=idx>=2
  area[idx].staticPart.userData.animate?.(t,day)
  area[idx].atStop?.(t,camera,lightweight)
  sea.sky.visible=open;waves.visible=idx===2
  sea.isola.value=idx===3?1:0
  sea.time.value=t;sea.day.value=day
  sea.midnight.value=idx===2?1-Math.min(1,day*5):0
  sea.moon.value.set(-.31,.23,-.93).normalize()
  scene.fog.density=idx===2?.013-.0035*T.MathUtils.smoothstep(day,.14,.8):idx===1?.029:.024
  scene.fog.color.set(room?0x081323:0x173749)
  sun.position.set(p.x-8,10,p.z+5);sun.target.position.set(p.x,0,p.z)
  sun.intensity=open?.85+1.6*day:idx===1?1.1:1.44
  sun.color.set(idx===1?0xacedee:0xffdfb8)
  hemi.intensity=open?.98+day*.84:idx?1.08:1.38
  ceilingGlow(warm,p,day)
  if(idx===2)shipSky(scene.fog.color,sun.color,day)
  hemi.color.set(idx===3?0xfffbf4:0xc0eafa)
  hemi.groundColor.set(idx===3?0xcfbfa9:0x6a6774)
  if(idx===3){
   // Mantieni fisso il sole rispetto alle facciate per l'intero mercato.
   scene.fog.color.set(0xd4e1e9)
   scene.fog.density=.0048
   sun.position.set(p.x+11.8,9.21,p.z+8.43)
   sun.color.set(0xfff2e4)
   sun.intensity=2.49
   hemi.color.set(0xdce9ff)
   hemi.groundColor.set(0xb7a692)
   hemi.intensity=1.48
   sea.moon.value.set(11.8,9.21,8.43).normalize()
  }
  warm.color.set(idx===1?0x76dae2:0xffb35d)
  if(waves.visible)waves.update(t,day,sea.moon.value,lightweight,camera)
  torch.intensity=s.light?39:0
  torch.shadow.needsUpdate=s.light
  if(s.light){
   torch.position.set(p.x+front.x*.28+.18*cos(pose.yaw),sneak?1.19:1.38,p.z+front.z*.28+.18*sin(pose.yaw))
   aim.copy(camera.position).addScaledVector(front,pose.distance+4.4)
   torch.target.position.copy(aim)
  }
  const maxView=36
  ladder.visible=!!climb
  if(climb){
   ladder.position.set(active.x,0,active.z+.32)
   ladder.scale.set(1.13,1.26,1);ladder.rotation.x=-.14
   reticle.visible=false
  }
  level.items.forEach((i,j)=>{
   const m=area[idx].pickups[j]
   const taken=s.pieces.includes(i.id)
   const low=i.type==='piece'&&i.need!=='scala'
   m.visible=!gag&&!(i.type==='wc'&&s.wc)&&Math.abs(i.x-p.x)<maxView&&!s.gear.includes(i.id)
    &&(low||i.type==='portal'||!obscures(i.x,i.z,.58))
   if(m.visible){
    const dim=i.dark&&!thermal&&!s.light
    const mark=m.tick(t,i.id===active?.id&&!story?.ready,game,camera,front,dim,taken,climb,photo)
    if(m.buyer){
     if(active===i&&m.buyer.position.lengthSq()>1.3)reticle.visible=false
     m.visible=!obscures(i.x,i.z)
     if(m.visible)actorShadows(m.buyer,camera.position.distanceTo(m.position),lightweight)
    }
    if(m.visible&&near?.includes(i))tappable.add(mark,i.id)
   }
  })
  const actors=reaction.frame(t,dt,game,camera)
  markers.frame(game,camera,t,photo)
  for(const mark of symbols)mark.visible=false
  s.heroes.forEach((h,i)=>{
   const a=heroes[i]??=lighting.shade(actor(scene,h.id,0,0))
   a.visible=!gag&&h.level===idx&&!h.hidden&&(h===p?!s.hidden&&!pose.firstPerson:!obscures(h.x,h.z,.64)&&Math.hypot(h.x-camera.position.x,h.z-camera.position.z)>.65)
   if(h!==p&&Math.hypot(p.x-h.x,p.z-h.z)<.55)a.visible=false
   a.position.set(h.x,0,h.z)
   if(climb&&h!==p&&Math.hypot(active.x-h.x,active.z-h.z)<2.5)a.visible=false
   if(a.visible)actorShadows(a,camera.position.distanceTo(a.position),lightweight)
   const turn=h===p&&(!h.moving||s.light)?PI-pose.yaw:h.yaw
   const delta=turn-a.rotation.y
   a.rotation.y+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-stance*19))
   a.pose(actors.time+.71*i,h.moving,actors.effect(h),h===p?sneak:h.sneak,false,s.notes.length>=4)
   if((h===p?s.light:h.light)&&h.fx<=0){
    const pitch=h===p?pose.pitch:h.pitch
    const arm=a.getObjectByName(h.id+'_braccioR')
    const forearm=a.getObjectByName(h.id+'_avambraccioR')
    if(arm)arm.rotation.x=-.89+pitch*.7
    if(forearm)forearm.rotation.x=h.id==='giuseppe'?.24:-.69
    a.aimPhone?.(pitch,h===p?PI-pose.yaw:h.yaw)
   }
   if(climb&&h===p){
    const u=Math.min(1,climb/.45),height=Math.min(1,Math.max(0,1.38-Math.abs(climb-1.42)*1.22))
    a.position.lerp(V(active.x,height*1.22,active.z+.58-height*.24),u)
    a.rotation.y=PI
    a.pose(t+climb,true)
    for(const [suffix,phase] of [['L',0],['R',PI]]){
     const reach=sin(climb*10+phase)
     a.getObjectByName(h.id+'_braccio'+suffix).rotation.x=-1.98+.49*reach
     const knee=a.getObjectByName(h.id+'_tibia'+suffix)
     if(knee)knee.rotation.x=.18+.69*Math.max(0,reach)
    }
   }else if(!photo&&h.fx>0&&a.visible&&h!==p){
    const m=symbols[['barbara','miky','kate','giuseppe'].indexOf(h.id)]
    m.visible=true;m.position.set(h.x+.18*sin(t*3),2.13+.06*cos(t*5),h.z)
    m.scale.setScalar(Math.min(.52,m.position.distanceTo(camera.position)*.071))
   }
   reaction.hero(a,h,i)
   if(!photo)markers.hero(a,h)
  })
  bait.visible=!!s.decoy&&s.decoy.level===idx&&!heroes[s.heroes.findIndex(h=>h.id==='kate')]?.userData.throwing
  if(bait.visible){
   bait.position.set(s.decoy.x,bait.position.y,s.decoy.z)
   if(!photo)reaction.bait(bait)
  }
  s.enemies.forEach((e,i)=>{
   const show=!gag&&e.level===idx&&Math.abs(e.x-p.x)<maxView+8
   if(!show&&!npcs[i])return
   if(!npcs[i]){npcs[i]=guard(scene,e);lighting.shade(npcs[i].a)}
   const {a,warning,vision,ir}=npcs[i]
   a.visible=show;if(vision)vision.visible=show
   if(!show)return
   a.position.set(e.x,0,e.z);a.rotation.y=e.yaw
   if(e.kind!=='camera')actorShadows(a,camera.position.distanceTo(a.position),lightweight)
   a.pose?.(actors.time+i,e.moving);warning.visible=!photo&&e.alert>10
   reaction.guard(a,e,i)
   if(warning.visible)warning.scale.setScalar(Math.min(.64,camera.position.distanceTo(a.position)*.081))
   ir.visible=thermal&&e.kind!=='civile'
   if(Math.hypot(e.x-camera.position.x,e.z-camera.position.z)<.43)a.visible=false
   if(vision){
    vision.visible=!photo&&(s.radar||thermal||e.alert>0)
    if(vision.visible)vision.update(e,level,sneak,s.light,s.radar,p)
   }
  })
  tappable.layout(p,pose,sneak)
  if(idx===3&&!photo)arrangeClientSigns(area[idx].pickups,camera,markers.labels)
  return {scene,camera,light:sun,torch:s.light?torch:null,mist:room?.001:idx===1?.006:idx===2?.004:.003,thermal}
 }
 field.prepareSquare=()=>prepare(3)
 field.square=()=>area[3]?.staticPart
 field.tappable=tappable
 return field
}
export {jail} from './detention.js'
