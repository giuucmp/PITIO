import * as T from 'three'
import {objects} from './world.js'
import {actorClock} from './actor-clock.js'

const {sin,cos,PI}=Math
const mix=(from,to,u)=>from+(to-from)*u
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u)}
const pulse=(t,a,b,c,d)=>ease((t-a)/(b-a))*ease((d-t)/(d-c))

// Piccole sfaccettature a colori, in un solo disegno per tutta la scena.
// Il centro sporge dal bordo e i solidi della nave restano occludenti.
const heart=[[0,.207],[-.13,.37],[-.314,.403],[-.465,.31],[-.53,.145],[-.49,-.032],
 [-.363,-.187],[0,-.53],[.363,-.187],[.49,-.032],[.53,.145],[.465,.31],[.314,.403],[.13,.37]]
const drop=[[0,.59],[-.29,.032],[-.272,-.232],[-.154,-.355],[0,-.406],[.196,-.36],[.318,-.21],[.295,.038]]
const glint=[[0,.6],[-.102,.128],[-.441,0],[-.102,-.108],[0,-.583],[.102,-.108],[.441,0],[.102,.128]]
const pink=new T.Color(0xff3a70),ice=new T.Color(0x71d6f1),amber=new T.Color(0xffbb4e)
const pearl=new T.Color(0xffedd7)

function particles(scene){
 const capacity=14*3*14
 const geo=new T.BufferGeometry(),point=new T.Vector3(),right=new T.Vector3()
 const xyz=new T.BufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage)
 const rgba=new T.BufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',xyz)
 geo.setAttribute('color',rgba)
 const layer=new T.Mesh(geo,new T.MeshBasicMaterial({
  transparent:true,depthWrite:false,vertexColors:true,toneMapped:false
 }))
 layer.name='Reazioni'
 layer.frustumCulled=false
 layer.visible=false
 scene.add(layer)
 let used=0,camera
 function frame(view){
  camera=view
  used=0
  layer.visible=false
  geo.setDrawRange(0,0)
  right.set(1,0,0).applyQuaternion(view.quaternion)
 }
 function emit(shape,col,origin,side,height,radius,roll,fade){
  if(fade<.018||used+3*shape.length>capacity)return
  const d=origin.distanceTo(camera.position)
  if(d<.6||d>15)return
  const size=Math.min(radius,d*.034)
  const opacity=fade*ease((15-d)/5)*ease((d-.6)/.77)
  const c=cos(roll)*size,s=sin(roll)*size
  function vertex(x,y,z,light,flash){
   point.set(c*x-s*y,s*x+c*y,z*size).applyQuaternion(camera.quaternion)
   xyz.setXYZ(used,origin.x+right.x*side+point.x,origin.y+height+point.y,origin.z+right.z*side+point.z)
   rgba.setXYZW(used++,mix(col.r*light,pearl.r,flash),mix(col.g*light,pearl.g,flash),
    mix(col.b*light,pearl.b,flash),opacity)
  }
  for(let i=0;i<shape.length;i++){
   const a=shape[i],b=shape[(i+1)%shape.length]
   const k=.723+.36*(a[1]+b[1])-.125*(a[0]+b[0])
   vertex(0,0,.184,k+.24,.22)
   vertex(a[0],a[1],0,k,i===2?.714:0)
   vertex(b[0],b[1],0,k*.93,0)
  }
  if(!layer.visible){
   layer.visible=true
   xyz.needsUpdate=rgba.needsUpdate=true
  }
  geo.setDrawRange(0,used)
 }
 return {frame,emit,right}
}

export function reactions(scene){
 const fx=particles(scene),cache=new WeakMap(),helpers=new Map(),heroes=new Map()
 const listeners=new Map(),sample=actorClock()
 const goal=new T.Vector3(),axis=new T.Vector3(),pole=new T.Vector3(),palm=new T.Vector3()
 const rotation=new T.Quaternion(),origin=new T.Vector3()
 let clock=0,delta=0,serial=0,decoy,throwing
 let lift,item,age,lamp,viewCamera

 // I gesti sono espressi in coordinate del torace. Ogni posa parte
 // dall'andatura del fotogramma, senza accumulare rotazioni sui perni.
 function arm(model,body,side){
  const sign=side==='L'?1:-1
  const joint=name=>model.getObjectByName(model.name+'_'+name)
  const upper=joint('braccio'+side),lower=joint('avambraccio'+side)
  const prop=joint(sign===1?'vassoio':'ulefone')
  const elbow=lower.position.clone(),wrist=prop?prop.position.clone():new T.Vector3(sign*.024,-.301,.089)
  const a=elbow.length(),b=wrist.length()
  elbow.normalize();wrist.normalize()
  function reach(x,y,z,weight){
   if(weight<=0)return
   goal.set(x,y,z).sub(upper.position)
   const d=clamp(goal.length(),Math.abs(a-b)+.002,a+b-.001)
   goal.normalize()
   const along=(d*d+a*a-b*b)/(2*d)
   pole.set(sign*.751,-1,-.28)
   pole.addScaledVector(goal,-goal.dot(pole)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(goal,along)
   axis.copy(goal).multiplyScalar(d).sub(pole).normalize()
   rotation.setFromUnitVectors(elbow,pole.normalize())
   upper.quaternion.slerp(rotation,weight)
   axis.applyQuaternion(rotation.invert())
   lower.quaternion.slerp(rotation.setFromUnitVectors(wrist,axis),weight)
   if(prop){
    // Kate mantiene in piano il vassoio e Giuseppe mostra lo schermo.
    prop.quaternion.copy(body.quaternion).multiply(upper.quaternion).multiply(lower.quaternion).invert()
   }
  }
  function position(){
   palm.copy(wrist).multiplyScalar(b)
   return lower.localToWorld(palm)
  }
  return {reach,position}
 }
 function rig(a,mode,index,delay=0){
  let r=cache.get(a)
  if(!r){
   const model=a.children[0]
   if(!model)return
   const joint=s=>model.getObjectByName(model.name+'_'+s)
   const body=joint('busto'),head=joint('testa'),tail=joint('coda')
   if(!body||!head)return
   r={model,head,body,tail,jaw:joint('mandibola'),
    left:tail?null:arm(model,body,'L'),right:tail?null:arm(model,body,'R')}
   cache.set(a,r)
  }
  if(r.mode!==mode||r.frame!==serial-1||clock<r.start){
   r.start=clock-Math.max(delta,delay)
   r.mode=mode
   r.side=index%2?1:-1
   r.gaze=0
  }
  r.frame=serial
  r.age=clock-r.start
  r.blend=ease(r.age/.237)
  return r
 }
 function look(a,r,target,max=1.04){
  if(!target)return 0
  const yaw=Math.atan2(target.x-a.position.x,target.z-a.position.z)
  const d=yaw-a.rotation.y-r.model.rotation.y-r.body.rotation.y
  let turn=Math.atan2(sin(d),cos(d))
  // Quando il bersaglio è dietro, si guarda sopra la stessa spalla
  // anche se la direzione oscilla di pochi gradi attorno a 180°.
  if(Math.abs(turn)>2.57)turn=r.side*max
  else if(Math.abs(turn)>.29)r.side=Math.sign(turn)
  const step=(clamp(turn,-max,max)-r.gaze)*(1-Math.exp(-delta*12))
  r.gaze+=clamp(step,-delta*6.4,delta*6.4)
  return r.gaze
 }
 function head(r,pitch,yaw,roll,amount=r.blend){
  const h=r.head.rotation
  h.set(mix(h.x,pitch,amount),mix(h.y,yaw,amount),mix(h.z,roll,amount))
 }
 function frame(t,dt,game,camera){
  const view=sample(game,t,dt)
  viewCamera=camera
  clock=view.time;delta=clamp(view.delta,0,.15);serial++
  fx.frame(camera)
  heroes.clear();helpers.clear();listeners.clear()
  const s=game.s
  for(const h of s.heroes)heroes.set(h.id,h)
  for(const e of s.enemies){
   if(e.diverted==='assist'&&e.helper)helpers.set(e.helper,e)
   if(e.diverted!=='barbara'&&e.diverted!=='miky')continue
   const h=heroes.get(e.diverted)
   if(!h?.fx||h.level!==e.level||!Number.isFinite(e.x+e.z))continue
   const last=listeners.get(h.id)
   if(!last||Math.hypot(e.x-h.x,e.z-h.z)<Math.hypot(last.x-h.x,last.z-h.z))listeners.set(h.id,e)
  }
  decoy=s.decoy
  throwing=false
  lift=game.lift
  item=lift&&objects[lift.id]
  age=lift?clock-lift.start:Infinity
  // Le prese sopraelevate hanno già la loro animazione di salita.
  if(!item||!(age>=0&&age<.664)||item.need==='scala'||game.climbItem||
   !(item.type==='piece'||['chiave','badge','scala'].includes(item.id)))lift=null
  lamp=lift&&lift.hero===s.active&&s.light
  return view
 }
 function collect(a,h,index){
  if(h.level!==item.level||h.busy||Math.hypot(h.x-item.x,h.z-item.z)>2.17)return
  const y=item.id==='scala'?.791:item.id==='chiave'?.136:item.id==='badge'?.184:.31
  const progress=pulse(age,.006,.186,.399,.664)
  const grasp=ease((age-.219)/.239)
  origin.set(item.x,y,item.z)
  const light=lamp||h.light
  let sleeve=0
  // Quando il personaggio è in movimento o sta usando un potere, il
  // lampo rimane sull'oggetto. Nessuna correzione di posizione o di passo.
  if(!h.moving&&!h.fx&&!a.userData.throwing&&!(light&&h.id==='kate')&&progress>0){
   const r=rig(a,'presa',index)
   if(!r||r.tail)return
   r.body.worldToLocal(goal.copy(origin))
   const left=light||h.id==='giuseppe'||(h.id!=='kate'&&goal.x>0)
   const hand=left?r.left:r.right,sign=left?1:-1
   const turn=clamp(Math.atan2(goal.x,Math.max(.112,goal.z)),-1,1)
   const dip=pulse(age,.002,.201,.266,.559)
   const occupied=h.id==='giuseppe'||h.id==='kate'||light
   const other=occupied&&r.model.getObjectByName(h.id+(left?'_braccioR':'_braccioL'))
   // Compensazione sulla spalla impegnata. Vassoio e Ulefone conservano
   // l'inclinazione ricevuta dalla posa di base, anche vicino a un alleato.
   if(other)rotation.copy(r.body.quaternion).multiply(other.quaternion)
   r.body.rotation.x+=dip*(item.id==='scala'?.093:.247)
   r.body.rotation.y+=dip*.321*turn
   if(other)other.quaternion.copy(r.body.quaternion).invert().multiply(rotation)
   head(r,.295,.418*turn,.042*sign,dip)
   r.body.worldToLocal(goal.copy(origin))
   const x=sign*clamp(sign*goal.x,.038,.391)
   hand.reach(mix(x,sign*.134,grasp),mix(clamp(goal.y,-.224,.134),.166,grasp),
    mix(clamp(goal.z,.158,.463),.17,grasp),progress)
   const grip=hand.position()
   sleeve=Math.sign(grip.dot(fx.right)-a.position.dot(fx.right))
   origin.lerp(grip,ease((age-.116)/.245))
  }
  const flash=pulse(age,.045,.178,.277,.552)
  // La scintilla si apre a lato della manica. Rimane leggibile anche
  // quando la camera è esattamente alle spalle del protagonista.
  const across=origin.dot(fx.right)-a.position.dot(fx.right)
  const side=sleeve||Math.sign(across||1)
  const drift=side*pulse(age,.077,.198,.32,.497)*clamp(.43-Math.abs(across),.146,.279)
  fx.emit(glint,amber,origin,drift,.052+.062*grasp,.149,age*4.18,flash)
  fx.emit(glint,pearl,origin,drift+side*.073,.11+.048*grasp,.07,-age*3.1,pulse(age,.132,.234,.299,.439))
 }
 function hero(a,h,index){
  if(h.id==='kate'){
   if(a.userData.throwing&&decoy)a.aimBait?.(decoy.level===h.level?decoy:null)
   throwing=!!a.userData.throwing
  }
  if(!a.visible)return
  a.speakLine?.(viewCamera)
  const rescue=h.held>0,enemy=helpers.get(h.id)
  // La regia segue la guardia più vicina fra quelle già distratte dal
  // gioco. Il busto accompagna la mano e il collo completa lo sguardo.
  const audience=listeners.get(h.id)
  if(!rescue&&!h.busy&&h.fx>0&&(audience||cache.get(a)?.mode==='pubblico')){
   const r=rig(a,'pubblico',index)
   if(r&&!r.tail){
    if(!audience)r.gaze*=Math.exp(-delta*8)
    const yaw=audience?look(a,r,audience,1.128):r.gaze
    const amount=r.blend*ease(h.fx/.362)
    r.body.rotation.y+=.561*amount*yaw
    r.head.rotation.y+=.371*amount*yaw
   }
  }
  if(!rescue&&(!enemy||enemy.level!==h.level||h.fx>0||h.busy)){
   if(lift?.hero===h.id)collect(a,h,index)
   return
  }
  const r=rig(a,rescue?'fermo':'aiuto',index,rescue?clamp(45-h.held,0,1):0)
  if(!r||r.tail)return
  const t=r.age,u=r.blend,breath=sin(clock*3.1+index),chin=r.head.position.y
  if(rescue){
   // La posizione e i piedi restano quelli ricevuti dalla partita.
   const protest=h.id==='miky'?sin(t*6.28):0
   const worry=h.id==='barbara'?.126:.043
   const tremor=(h.held<8?.026:.01)*sin(13*t+index)
   const up=chin+.237+.026*breath+tremor
   const tray=h.id==='kate'
   r.body.rotation.z+=u*(worry*.42*breath+.061*protest)
   head(r,.096+.08*protest,.31*sin(1.7*t+index),worry*breath)
   r.left.reach(tray?.394:.299+.052*protest,tray?up-.089:up+.033*protest,tray?.226:.144,u)
   r.right.reach(-.298+.047*protest,up-.052*protest,.144+.038*breath,u)
   const blink=pulse(t,.111,.276,.488,.983)
   if(blink>0){
    fx.emit(glint,amber,r.left.position(),.055,.047,.097,t*2,blink)
    fx.emit(glint,amber,r.right.position(),-.041,.073,.082,-t*2,blink)
   }
   return
  }
  const wave=u*ease((enemy.aid??1)/.42)
  const left=h.id==='giuseppe'||(h.id!=='kate'&&h.light)
  const side=left?1:-1,hand=left?r.left:r.right
  hand.reach(side*(.284+.136*sin(t*12)),chin+.228+.038*breath,.167,wave)
  head(r,-.074+.046*breath,look(a,r,enemy),-.07*side,wave)
  fx.emit(glint,ice,hand.position(),.04*side,.089,.092,clock*2,pulse(t,.2,.39,.62,1.08))
 }
 function charmed(a,r,target){
  const t=r.age,u=r.blend
  const pulse1=Math.max(0,sin(t*8))**5
  const gaze=look(a,r,target,1.25)
  r.body.rotation.y+=.239*gaze*u
  r.body.rotation.x-=.079*u
  r.body.rotation.z+=.047*sin(t*2.6)*u
  head(r,.013+.048*sin(t*3.1),.756*gaze,.164+.047*sin(t*2.5))
  r.right.reach(.068,.342+.009*pulse1,.173+.013*pulse1,u)
  r.left.reach(.244+.041*sin(t*2.81),.217+.066*cos(t*2.7),.334+.048*sin(t*3),u)
  r.head.getWorldPosition(origin)
  for(let i=0;i<3;i++){
   const phase=(t%4.3-.127-i*.23)/1.045
   if(phase<=0||phase>=1)continue
   const side=i===1?-1:1
   const x=side*(.11+.081*phase+.046*sin(5*phase+i))
   fx.emit(heart,pink,origin,x,.162+.326*phase,.138-.013*i,
    -.231*side+sin(phase*6)*.16,u*pulse(phase,0,.126,.52,1))
  }
 }
 function bored(a,r,target,moving){
  const t=r.age,u=r.blend,cycle=t%5.434
  const yawn=pulse(cycle,.01,.278,1.019,1.51),ears=pulse(cycle,1.104,1.521,3.951,4.421)
  const no=sin(t*12)*ears,chin=r.head.position.y
  const turn=look(a,r,target,.91)
  r.body.rotation.x+=u*(.103*ears+(moving?.086:0)-.151*yawn)
  r.body.rotation.z+=u*(.048*no-.075*yawn)
  head(r,.078-.195*yawn+.139*ears+.031*no,
   turn*(.29+.48*pulse(cycle,3.87,4.44,4.91,5.39))+.148*no,-.116*yawn+.056*no)
  r.right.reach(-.021,chin+.023,.181,u*yawn)
  r.left.reach(.107,chin+.091,.061+.016*no,u*ears)
  r.right.reach(-.107,chin+.092,.063-.016*no,u*ears)
  const d=(cycle-1.189)/.69
  if(d>0&&d<1){
   r.head.getWorldPosition(origin)
   fx.emit(drop,ice,origin,-.133-.026*d,.195-.185*d,.118,-.201,u*pulse(d,0,.21,.56,1))
  }
 }
 function hungry(a,r,target){
  const t=r.age,u=r.blend
  const distance=target?Math.hypot(a.position.x-target.x,a.position.z-target.z):9
  const near=ease((3.015-distance)/2.404),stop=ease((1.24-distance)/.636)
  const gaze=look(a,r,target,.771)
  const sniff=sin(15.7*t)*(.684+.316*cos(3.2*t))
  if(r.tail){
   head(r,.336+.526*near+.079*sniff,gaze+.111*near*sin(t*4.74),.069*cos(t*3.53))
   r.tail.rotation.y=mix(r.tail.rotation.y,(.306+.244*near)*sin(t*10.24),u)
   if(r.jaw)r.jaw.rotation.x=mix(r.jaw.rotation.x,.024+.011*sniff,u)
  }else{
   const consider=stop*(.53+.47*sin(2.856*t))
   r.body.rotation.x+=u*(.06+.236*near+.119*consider)
   head(r,.182+.466*near+.069*sin(t*4),gaze,.11*sin(t*2.35))
   r.right.reach(-.051,r.head.position.y+.018,.181,u*(.48+.515*consider))
   r.left.reach(.231,-.059+.036*sniff,.254,u*stop)
  }
  if(!target||throwing||near<.2)return
  const f=(t*1.118)%1
  if(f>.833)return
  const tip=r.tail ? .306 : .133
  r.head.localToWorld(origin.set(0,.043,tip))
  origin.lerp(goal.set(target.x,.234,target.z),1-f)
  fx.emit(glint,amber,origin,.054*sin(7*f),0,.057,t*3,u*near*pulse(f,0,.187,.417,.83))
 }
 function startled(a,r,e){
  const t=r.age,u=r.blend*ease((e.aid??1)/.46),chin=r.head.position.y
  const signal=heroes.get(e.helper)
  const gaze=signal?look(a,r,signal):.68*sin(t*5.26)
  if(r.tail){
   r.tail.rotation.y*=1-.774*u
   head(r,-.106+.039*cos(t*7),gaze,.283*r.side,u)
  }else{
   head(r,-.095+.059*sin(t*4.86),gaze,-.117*r.side,u)
   r.body.rotation.y+=.224*gaze*u
   r.right.reach(-.117,chin+.091,.043,u)
   r.left.reach(.322,.29,.402,u*pulse(t,.08,.284,1.27,1.884))
  }
  r.head.getWorldPosition(origin)
  fx.emit(glint,ice,origin,.138*r.side,.217,.132,2*t,pulse(t,.016,.143,.27,.603))
 }
 function guard(a,e,index){
  if(!a.visible||!e.diverted||e.kind==='camera'||e.kind==='civile')return
  const mode=e.diverted
  if(e.kind==='cane'&&(mode==='barbara'||mode==='miky'))return
  const r=rig(a,mode,index)
  if(!r)return
  // Il rientro avviene negli ultimi decimi del potere ancora in corso.
  // Quando il server toglie il segnale lasciamo intatta la posa normale.
  const remaining=mode==='kate'?decoy?.ttl:heroes.get(mode)?.fx
  if(remaining>0)r.blend*=ease(remaining/.371)
  if(mode==='barbara')charmed(a,r,heroes.get('barbara'))
  if(mode==='miky')bored(a,r,heroes.get('miky'),e.moving)
  if(mode==='kate')hungry(a,r,decoy?.level===e.level?decoy:null)
  if(mode==='assist')startled(a,r,e)
 }
 function bait(piece){
  // La dimensione dell'arancina è quella del vassoio. Un riflesso
  // intermittente la rende riconoscibile anche da qualche metro.
  const t=clock%1.69
  if(t>.864)return
  fx.emit(glint,amber,piece.position,.034*sin(5*t),.057+.122*t,.106,2.77*t,pulse(t,0,.24,.373,.864))
 }
 return {frame,hero,guard,bait}
}
