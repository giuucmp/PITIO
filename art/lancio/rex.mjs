// Coda da cinque secondi per il trailer. La regia carica i modelli prima
// di creare la scena e si occupa di riprodurre le voci e gli effetti.
import * as T from 'three'
import {actor,droppedBait,V} from '../../src/graphics.js'
import {levels} from '../../src/world.js'
import {architecture} from '../../src/architecture.js'
import {shadows} from '../../src/video.js'
import {voiceShape,voiceLevel} from '../../src/voice-shape.js'

const {sin,cos,atan2,asin,min,max,sqrt,PI}=Math
const step=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
const pulse=(t,a,b,c,d)=>step(t,a,b)-step(t,c,d)
const carpet=.004
// carabiniere-food.mp3, RMS da 110 a 2800 Hz ogni 50 ms, come nel prologo.
const reply='001777999787078209999998855887666400000'

// La pettorina, il collare e il collo scendono insieme. All'arresto il
// bacino fa da perno e le zampe anteriori si distendono sotto il muso.
function paws(model){
 const limbs=[]
 for(const side of ['L','R'])for(const fore of [true,false]){
  const joint=id=>model.getObjectByName('cane_'+id+side)
  const thigh=joint(fore?'braccio':'gamba'),shin=joint(fore?'avambraccio':'tibia')
  const paw=joint(fore?'zampa':'piede')
  const a=shin.position.length(),b=paw.position.length()
  const upper=atan2(shin.position.z,shin.position.y),lower=atan2(paw.position.z,paw.position.y)
  paw.geometry.computeBoundingBox()
  const heel=.001-paw.geometry.boundingBox.min.y
  limbs.push(crouch=>{
   const y=heel-thigh.position.y,z=(fore?.281+.247*crouch:-.304)-thigh.position.z
   const d=Math.hypot(y,z),along=(d*d+a*a-b*b)/(2*d)
   const normal=(fore?1:-1)*sqrt(max(0,a*a-along*along))
   const ky=(y*along-z*normal)/d,kz=(z*along+y*normal)/d
   thigh.rotation.x=atan2(kz,ky)-upper
   shin.rotation.x=atan2(z-kz,y-ky)-lower-thigh.rotation.x
   paw.rotation.x=-thigh.rotation.x-shin.rotation.x
  })
 }
 return crouch=>{for(const move of limbs)move(crouch)}
}

// Le orecchie sono già parte della testa del GLB. Solo questa copia
// ammortizza l'alzata del muso e strizza gli occhi dopo il boccone.
function ears(head){
 head.geometry=head.geometry.clone()
 const points=head.geometry.attributes.position
 const active=[]
 for(let i=0;i<points.count;i++){
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
  const ear=step(y,.131,.255)
  const eye=(1-step(Math.abs(y-.086),.009,.022))*
   (1-step(Math.abs(Math.abs(x)-.064),.011,.023))*step(z,.151,.172)
  if(ear||eye)active.push({i,x,y,z,ear,eye})
 }
 return (t,blink,perk)=>{
  for(const {i,x,y,z,ear,eye} of active){
   const flick=ear*(perk*(x>0?1:-.7)+.14*sin(9*t+x*12))
   points.setXYZ(i,x+.025*flick,y+(.086-y)*blink*eye-.009*Math.abs(flick),z-.036*flick)
  }
  points.needsUpdate=true
 }
}

// Prolungamento della lingua esistente, a partire dalla mandibola. Le
// sezioni del nastro ruotano con la tangente mentre la punta lecca il naso.
function tongue(head,jaw){
 const rows=17,sides=12,geo=new T.BufferGeometry()
 const pos=new T.Float32BufferAttribute(rows*sides*3,3),colors=[],indices=[]
 const pink=new T.Color(0xbc5763)
 for(let i=0;i<rows;i++)for(let j=0;j<sides;j++){
  const u=i/(rows-1),k=i*sides+j,next=i*sides+(j+1)%sides
  const f=(.69+.38*step(u,0,.7))*(j===0?.73:j===1||j===sides-1?1.12:1)
  colors.push(pink.r*f,pink.g*f,pink.b*f)
  if(i)indices.push(k-sides,k,next-sides,next-sides,k,next)
 }
 geo.setAttribute('position',pos)
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices)
 const lip=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.54,side:T.DoubleSide}))
 lip.name='lingua';lip.frustumCulled=false
 head.add(lip)
 const origin=V(),turn=V(),bend=V(),end=V(),p=V(),d=V()
 const path=new T.CubicBezierCurve3(origin,turn,bend,end)
 return (t,lick,out,taste,point)=>{
  lip.visible=lick+out+taste>.002
  if(!lip.visible)return
  lip.material.color.setScalar(taste?.64:1)
  origin.set(0,-.019,.113).applyQuaternion(jaw.quaternion).add(jaw.position)
  const pant=sin(t*16.1),reach=.26+.74*min(1,lick+out+taste)
  turn.set(.002,origin.y+.005,.339)
  bend.set(.011+.031*lick,-.054+.069*lick,.369)
  end.set(.017+.006*sin(t*9),-.101+.158*lick+.008*out*pant,.341-.006*lick)
  if(taste){
   turn.set(.002,origin.y,.302)
   bend.set(.005,-.022,.32)
   end.copy(point)
  }
  for(let i=0;i<rows;i++){
   const u=i/(rows-1),along=u*reach
   path.getPoint(along,p)
   path.getTangent(along,d)
   const round=sqrt(max(.001,1-max(0,(u-.72)/.28)**2))
   const width=(.025-.006*u)*round,depth=.007*round
   for(let j=0;j<sides;j++){
    const a=2*PI*j/sides,x=sin(a)*width,y=cos(a)*depth-(j===0?.002*round:0)
    pos.setXYZ(i*sides+j,p.x+x,p.y+y*d.z,p.z-y*d.y)
   }
  }
  pos.needsUpdate=true
  geo.computeVertexNormals()
 }
}

function shepherd(scene,food){
 const dog=actor(scene,'cane',0,0),model=dog.children[0]
 dog.name='Rex';dog.position.y=carpet
 const joint=id=>model.getObjectByName('cane_'+id)
 const head=joint('testa'),tail=joint('coda'),jaw=joint('mandibola')
 const body=joint('busto'),feet=paws(model),listen=ears(head),licking=tongue(head,jaw)
 const pelvis=V(0,.506,-.287),side=V(1,0,0)
 const roots=model.children.filter(o=>o.name.startsWith('cane_'))
 const rest=roots.map(o=>o.position.clone().sub(pelvis))
 const crumb=food.clone()
 crumb.name='Briciola sul tartufo'
 crumb.scale.set(.113,.079,.122)
 head.add(crumb)
 const snackTop=food.position.y+food.geometry.boundingBox.max.y,tip=V()
 return (t,barkAt,snap)=>{
  const low=1-step(t,2.38,3.54),lift=step(t,3.45,3.73)
  const sniff=pulse(t,.008,.279,.381,.531)+pulse(t,.508,.693,.762,.888)+pulse(t,.877,1.076,1.911,2.27)
  const sniffle=sin(26*t)*.005
  const satisfied=step(t,3.434,3.627)
  // Il colpo di voce nel campione bark1 è a circa 80 ms dall'attacco.
  // Rex finisce la leccata prima di alzare il muso e aprire la mandibola.
  const beat=t-barkAt,phase=(t-3.45)/(barkAt-3.45)
  const tilt=step(snap,0,.176)-.23*step(snap,.174,.287)
  const lick=pulse(phase,.046,.428,.592,.937)
  const bark=pulse(beat,.004,.084,.137,.231)
  const pant=step(beat,.198,.324)
  const taste=pulse(t,.982,1.091,1.142,1.227)
  const pitch=.558*low+.012*(1-lift)-.022*pulse(t,3.422,3.553,3.61,3.88)
  const hip=.499-.028*low-.005*pulse(t,3.422,3.553,3.61,3.88)
  for(let i=0;i<roots.length;i++){
   roots[i].position.copy(rest[i]).applyAxisAngle(side,pitch).add(pelvis)
   roots[i].position.y+=hip-pelvis.y
  }
  body.rotation.x=pitch
  feet(low)
  const wag=sin(t*13.7+.3*sin(t*5))
  tail.rotation.set(pitch-.15-.14*satisfied,.61*wag,.127*wag)
  const contact=snackTop+.014+.102*(1-sniff)+sniffle
  const down=.142+asin(min(.95,(head.position.y-contact)/.33))
  head.rotation.set(down*low+(1-low)*(.1-.186*satisfied+.028*sin(16.1*t)+.055*tilt-.138*bark),
   low*(.081*cos(t*6.79)-.002)+(.23-.205*satisfied+.043*tilt)*(1-low),
   .048*cos(5.2*t)+.316*tilt,'YXZ')
  jaw.rotation.x=.021+.012*sniff+.095*taste+.136*lick+.397*bark+pant*(.295+.045*sin(t*16.1))
  const blink=pulse(phase,.092,.331,.546,.876)+pulse(snap,-.035,.011,.045,.097)
  listen(t,blink,sin(16*t)*.21+.92*tilt-.5*lick-.29*bark)
  if(taste)head.worldToLocal(food.localToWorld(tip.set(.005,.021,-.026)))
  licking(t,lick,pant,taste,tip)
  crumb.visible=t>3.32&&phase<.523
  crumb.position.set(.022,.035,.329)
 }
}

// La mano si appoggia alla spalla vera del collega. Il gomito resta
// all'esterno mentre il busto si volta verso l'arancina.
function arm(body,side){
 const joint=name=>body.getObjectByName('carabiniere_'+name+side)
 const upper=joint('braccio'),forearm=joint('avambraccio'),sign=side==='L'?1:-1
 const shoulder=forearm.position.clone(),wrist=V(sign*.031,-.304,.083)
 const a=shoulder.length(),b=wrist.length()
 shoulder.normalize();wrist.normalize()
 const u=V(),elbow=V(),target=V(),q=new T.Quaternion()
 return (world,weight,roll=0)=>{
  if(weight<=0)return
  upper.parent.worldToLocal(u.copy(world)).sub(upper.position)
  const d=T.MathUtils.clamp(u.length(),Math.abs(a-b)+.004,a+b-.001)
  u.normalize()
  const along=(a*a-b*b+d*d)/(2*d)
  elbow.set(.67*sign,-1,-.32)
  elbow.addScaledVector(u,-u.dot(elbow)).normalize().multiplyScalar(sqrt(max(0,a*a-along*along))).addScaledVector(u,along)
  target.copy(u).multiplyScalar(d).sub(elbow).normalize()
  q.setFromUnitVectors(shoulder,elbow.normalize())
  upper.quaternion.slerp(q,weight)
  target.applyQuaternion(q.invert())
  forearm.quaternion.slerp(q.setFromUnitVectors(wrist,target),weight)
  forearm.rotateOnAxis(wrist,roll*weight)
 }
}

function officers(scene){
 const chief=actor(scene,'carabiniere',-.211,-.074,.159)
 const other=actor(scene,'carabiniere',.366,.249,-2.61)
 chief.name='Brigadiere';other.name='Gennaro'
 chief.position.y=other.position.y=carpet
 const joint=(a,part)=>a.getObjectByName('carabiniere_'+part)
 const head=joint(chief,'testa'),torso=joint(chief,'busto')
 const colleague=joint(other,'testa'),shoulder=joint(other,'braccioL')
 const speak=voiceShape(head),listen=voiceShape(colleague)
 const left=arm(chief,'L'),right=arm(chief,'R'),target=V()
 return t=>{
  chief.pose(20+t,false)
  other.pose(15+t,false)
  const mouth=voiceLevel(reply,t-1.35)
  const call=pulse(t,1.207,1.463,1.892,2.174)
  const back=step(t,2.821,3.187)
  const nod=pulse(t,2.163,2.354,2.408,2.64)+.59*pulse(t,2.682,2.796,2.844,3.02)
  const turn=step(t,1.667,2.13)
  const look=step(t,2.393,2.843)
  joint(other,'busto').rotation.y+=.339*turn
  colleague.rotation.set(.039+.096*turn+.423*look,.026+.394*turn+.456*look,-.109*turn+.067*look,'YXZ')
  listen(0,pulse(t,1.646,1.71,1.754,1.819))
  torso.rotation.set(.049-.025*call+.046*nod,.06+.286*call+.148*back,-.042*call-.076*back,'YXZ')
  head.rotation.set(.172-.211*call+.076*nod-.169*back+.031*mouth*sin(t*16),
   -.221+.961*call+.822*back-.254*pulse(t,1.98,2.214,2.669,3.012),.093*call-.125*back-.029*nod,'YXZ')
  speak(mouth*.916,pulse(t,1.925,1.986,2.009,2.09)+pulse(t,2.849,2.906,2.925,2.996))
  const tap=pulse(t,1.323,1.45,1.497,1.585)+pulse(t,1.586,1.661,1.704,1.802)
  shoulder.localToWorld(target.set(.064,-.018,-.029))
  target.x-=.136*(1-tap)
  target.y+=.038*(1-tap)
  left(target,pulse(t,1.125,1.418,1.791,2.268))
  const gesture=step(t,2.011,2.332)
  target.set(-.307+.186*gesture-.022*back-.034*nod,1.245-.053*gesture+.172*back+.025*mouth+.048*nod,
   .282+.096*gesture-.131*back)
  right(target,.32+.68*step(t,1.87,2.324),1.25*gesture+.47*back)
 }
}

function contact(parent,x,z,w,d){
 const geo=new T.CircleGeometry(1,18),colors=[]
 for(let i=0;i<geo.attributes.position.count;i++)colors.push(1,1,1,i===0?1:0)
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,4))
 const mat=new T.MeshBasicMaterial({color:0x181018,transparent:true,opacity:.65,depthWrite:false,vertexColors:true})
 const patch=new T.Mesh(geo,mat)
 patch.rotation.x=-PI/2;patch.scale.set(w,d,1)
 patch.position.set(x,carpet+.0007,z)
 parent.add(patch)
 return patch
}

function snack(scene){
 const food=droppedBait(scene),height=food.position.y
 food.position.y+=carpet
 const shade=contact(scene,0,0,.063,.056)
 const toes=[-1,1].map(s=>contact(scene,s*.098,.566,.083,.118))
 const crumbs=[]
 for(let i=0;i<7;i++){
  const crumb=food.clone(),size=.048+.041*sin(i*3.79)**2
  crumb.name='Panatura'
  crumb.scale.set(size,.76*size,size)
  crumb.position.set(.085*sin(i*1.78),carpet+height*size*.76,.69+.061*cos(i*2.39))
  crumb.rotation.y=i*1.3
  scene.add(crumb);crumbs.push(crumb)
 }
 const pos=food.geometry.attributes.position,p=V()
 return {food,frame(t){
  for(const toe of toes)toe.visible=t<1.25
  food.visible=shade.visible=t<2.278
  for(let i=0;i<crumbs.length;i++)crumbs[i].visible=i<2||t>2.26
  const shove=step(t,.68,.827)
  food.position.x=.009-.014*shove
  food.position.z=.651+.014*shove+.009*step(t,1.106,1.229)
  shade.position.x=food.position.x;shade.position.z=food.position.z
  food.rotation.z=.203*pulse(t,.671,.772,.794,.924)-.056*pulse(t,.914,.973,.993,1.056)-.166*pulse(t,1.102,1.192,1.216,1.34)
  let low=Infinity
  for(let i=0;i<pos.count;i++)low=min(low,p.fromBufferAttribute(pos,i).applyQuaternion(food.quaternion).y)
  food.position.y=carpet+.001-low
 }}
}

export function cameo(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,16/9,.018,90)
 scene.background=new T.Color(0x25445d)
 scene.fog=new T.FogExp2(0x314757,.073)
 const cabin=architecture(0,levels[0])
 scene.add(cabin,new T.HemisphereLight(0xffeed9,0xa0bddc,1.569))
 const light=shadows(new T.DirectionalLight(0xffdfb9,2.557),2.126,768)
 light.position.set(-1.59,2.714,1.983);light.target.position.set(0,.61,.29)
 light.shadow.normalBias=.003;light.shadow.bias=-.0002
 scene.add(light,light.target)
 const rim=new T.DirectionalLight(0x9fdaff,2.461)
 rim.position.set(2.708,2.105,-3.96);scene.add(rim)
 const lamp=new T.PointLight(0xffc478,.288,.876)
 const fill=new T.PointLight(0xffe6d6,.74,2.4)
 fill.position.set(-.562,1.479,.872);scene.add(fill)
 const floor=new T.Group()
 floor.position.x=-1.291
 scene.add(floor)
 lamp.position.set(.237,.234,.877);floor.add(lamp)
 const bait=snack(floor),rex=shepherd(floor,bait.food),report=officers(scene)
 const aim=V()
 return function frame(seconds,aspect){
  const t=T.MathUtils.clamp(seconds,0,5),vertical=aspect<1
  // Il taglio verticale inizia a 0,57 s e si chiude a 4,37 s.
  const snap=t-(vertical?3.995:4.292)
  cabin.userData.animate?.(120+t,0)
  bait.frame(t);rex(t,vertical?3.71:3.81,snap);report(t)
  camera.aspect=aspect
  let roll=0
  if(t<1.25){
   camera.name='Il profumo'
   const u=step(t,0,1.3)
   camera.position.set(.359-.109*u,.122+.039*u,1.091-.048*u)
   aim.set(.011,.119+.012*u,.642)
   camera.fov=(vertical?43:33)+3.6*u
  }else if(t<3.45){
   camera.name='Gennà!'
   const u=step(t,1.25,3.45),point=pulse(t,1.863,2.273,2.592,3.07)
   camera.position.set((vertical?.69:.321)-.074*u,1.375+.033*u,1.318-.119*u)
   aim.set((vertical?-.063:-.037)-.049*u-(vertical?.066:0)*point,(vertical?1.39:1.47)-.018*point,.058)
   camera.fov=(vertical?44:34.6)-1.5*u
  }else{
   camera.name='Buon appetito'
   const pan=step(t,3.418,vertical?4.012:4.23),cut=step(snap,.018,.164)-.077*step(snap,.164,.278)
   camera.position.set(.195-.158*pan,.719+.066*pan,1.406-.034*pan)
   aim.set(-.004-(vertical?.022:0)*cut,.771+.003*pan,.569)
   camera.fov=(vertical?49:39)-(vertical?8:9.1)*cut
   roll=-.025*cut
  }
  if(t<1.25||t>=3.45){camera.position.x+=floor.position.x;aim.x+=floor.position.x}
  camera.lookAt(aim)
  camera.rotateZ(roll)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  return {scene,camera,light}
 }
}
