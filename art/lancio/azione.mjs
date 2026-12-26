// Quattro carrelli da quattro secondi. Attende loadModels() a cura della
// regia. I personaggi seguono percorsi nel livello esistente e la posa di
// gioco continua a calcolare l'appoggio di scarpe e zampe a ogni fotogramma.
import * as T from 'three'
import {BUS_DEPARTURE} from '../../src/bus.js'
import {Game,LINOSA} from '../../src/game.js'
import {levels} from '../../src/world.js'
import {playfield} from '../../src/playfield.js'
import {actorShadows} from '../../src/performance.js'

const {PI,sin,cos,atan2}=Math
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
const dolly=t=>.51*t/4+.49*ease(t,0,4)
const courses=[
 {level:0,hero:'barbara',clock:580},
 {level:1,hero:'giuseppe',clock:1122},
 {level:2,hero:'giuseppe',clock:2244},
 {level:3,hero:'miky',clock:BUS_DEPARTURE+2}
]

// La guardia solleva l'avambraccio per ripararsi dalla torcia. L'estremo
// resta a distanza costante dal viso mentre testa e spalle si muovono.
function shielding(model){
 const upper=model.getObjectByName('carabiniere_braccioR')
 const fore=model.getObjectByName('carabiniere_avambraccioR')
 const head=model.getObjectByName('carabiniere_testa')
 const elbow=fore.position.clone(),wrist=new T.Vector3(-.024,-.305,.084)
 const a=elbow.length(),b=wrist.length()
 const hand=new T.Vector3(),pole=hand.clone(),axis=hand.clone(),turn=new T.Quaternion()
 elbow.normalize();wrist.normalize()
 return t=>{
  const mix=ease(t,1.77,2.29)*(1-ease(t,3.06,3.67))
  if(mix<=0)return
  head.rotation.x+=.16*mix
  head.rotation.y-=.28*mix
  hand.set(.081,.095,.269)
  head.localToWorld(hand)
  upper.parent.worldToLocal(hand).sub(upper.position)
  const d=T.MathUtils.clamp(hand.length(),Math.abs(a-b)+.002,a+b-.002)
  const height=(d*d+a*a-b*b)/(2*d)
  hand.normalize()
  pole.set(-1,-.28,.21)
  pole.addScaledVector(hand,-hand.dot(pole)).normalize()
  pole.multiplyScalar(Math.sqrt(Math.max(0,a*a-height*height))).addScaledVector(hand,height)
  axis.copy(hand).multiplyScalar(d).sub(pole).normalize()
  turn.setFromUnitVectors(elbow,pole.normalize())
  upper.quaternion.slerp(turn,mix)
  axis.applyQuaternion(turn.invert())
  fore.quaternion.slerp(turn.setFromUnitVectors(wrist,axis),mix)
 }
}

export function azione(){
 const view=playfield()
 const front=new T.Vector3(),eye=new T.Vector3(),aim=new T.Vector3()
 const game=new Game(levels),s=game.s
 const actors=Object.fromEntries(s.heroes.map(h=>[h.id,h]))
 const dog=s.enemies.find(e=>e.kind==='cane')
 const officer=s.enemies.find(e=>e.kind==='carabiniere')
 let last=0,before=-1,ratio=0,route,shield
 function place(who,x,z,yaw,moving=true){
  who.level=route.level
  who.x=x;who.z=z;who.yaw=yaw
  who.moving=moving
 }
 function reset(n){
  route=courses[n-1]
  s.active=route.hero;s.phase=n===4?'market':'ship'
  s.light=n===2
  s.pieces=n===3?['p9']:[]
  for(const person of [...s.heroes,...s.enemies])person.level=-1
 }
 function take(n,t,aspect){
  const vertical=aspect<1,u=dolly(t)
  const {giuseppe,barbara,miky,kate}=actors
  const clock=s.time=route.clock+t
  const step=sin(t*12.88),skip=sin(t*6.44)
  let fov,roll=0,pitch=0
  if(n===1){
   // L’operatore resta poco sopra il cane e prende velocità con lui.
   const x=45.35-3.83*t,z=-10.26+.23*sin(t*1.41)
   const gap=3.12-1.62*u
   place(barbara,x,z,atan2(-3.83,.324*cos(t*1.41)))
   place(dog,x+gap,-9.96+.38*sin(t*1.41-.74),-PI/2+.123*cos(t*1.41-.74))
   const follow=vertical?2.66:2.78
   eye.set(dog.x+follow-.19*u,.92+.31*u+.022*step,-10.87+(vertical?.21+.16*sin(t*1.52):0)+.015*skip)
   aim.set(x+.38,.659+.068*u+.011*step,-10.03+(vertical?.125:0)+.076*skip)
   fov=vertical?66:48
   roll=.009*skip-.008
  }else if(n===2){
   // Dal pacco alla ronda. Il fascio parte dalla posizione reale del telefono.
   const pan=ease(t,.27,2.21)
   const x=47.28+.49*t,z=-6.38-.12*t
   const stride=ease(t,1.46,3.91)
   place(officer,54.64-1.69*stride,-8.56+.59*stride,-.22-1.03*ease(t,1.07,2.12),t>1.46&&t<3.91)
   place(giuseppe,x,z,PI/2,true)
   const tx=52.92+pan*1.47,tz=-5.29-2.94*pan
   eye.set(x-(vertical?1.44:1.55),1.213+.121*u+.009*sin(t*6),z+(vertical?.16+.667*pan:.546+.512*pan))
   aim.set(tx,.66+.635*pan,tz)
   fov=vertical?58-7*pan:42-7*pan
   pitch=.135-.122*pan
   roll=-.013+.018*u
  }else if(n===3){
   // Arretramento tra le scialuppe. La squadra si stringe nel quadro verticale.
   const x=23.96+3.04*t,z=.16+.18*sin(t*1.5)
   const spread=vertical?.799:1.18
   place(giuseppe,x,z,PI/2-.069*cos(t*1.5))
   place(barbara,x-.78+.36*u,z+.94*spread,PI/2-.057*cos(t*1.5))
   place(miky,x-1.56+.61*u,z-1.08*spread,PI/2-.061*cos(t*1.5))
   place(kate,x-1.98+.57*u,z+1.81*spread,PI/2-.066*cos(t*1.5))
   eye.set(x+(vertical?4.23:3.86)-.77*u,1.49-.506*u+.014*step,z+.65+.47*u+.013*skip)
   aim.set(x-.72,1.046+.022*u,z+(vertical?.384:.34))
   fov=vertical?68-2*u:47-u
   roll=.004*skip+.012*(1-2*u)
  }else{
   const z=-16.46+3.73*t,a=ease(t,.37,4.52)
   const x=-2.77+4.4*a
   const phase=T.MathUtils.clamp((t-.37)/4.15,0,1)
   const yaw=atan2(4.4*6/4.15*phase*(1-phase),3.73)
   place(miky,x,z,yaw)
   place(kate,x-1.23,z-.6-.24*u,yaw)
   // Nel tratto centrale la pattuglia rimane visibile tra le due spalle.
   const flank=(vertical?.111:-.33)*sin(PI*u)**2
   place(officer,x-1.53+.99*u+flank,z-2.84+.51*u,yaw+.058)
   eye.set(x+(vertical?.79:1.56)*(1-u)-.36*u,1.048+.686*u+.018*step,z+(vertical?4.14:3.67)-.61*u)
   aim.set(x-.48,1.065+.09*u,z-.57)
   fov=vertical?65-6*u:50-3*u
   roll=.005*skip+.017*sin(t*.9)
  }
  front.subVectors(aim,eye).normalize()
  const yaw=atan2(front.x,-front.z)
  // Una ripresa in modalità foto elimina mirini, coni e simboli. Riportiamo
  // davanti alla camera l'attore che normalmente regge il telefono.
  const shot=view(aspect,clock,game,n===2,0,{yaw,pitch},false,1)
  const {scene,camera,light,torch}=shot
  const bounce=scene.children.find(o=>o.isPointLight)
  bounce.distance=10
  camera.position.copy(eye)
  camera.lookAt(aim)
  camera.rotateZ(roll)
  camera.fov=fov
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  for(const body of scene.children){
   if(!body.pose)continue
   const who=actors[body.children[0]?.name]
   if(!who||who.level!==route.level)continue
   body.visible=true
   actorShadows(body,body.position.distanceTo(eye),false)
  }
  if(n===1){
   const head=scene.getObjectByName('barbara_testa')
   if(head)head.rotation.y-=.91*ease(t,.72,1.3)*(1-ease(t,1.67,2.06))
   const jaw=scene.getObjectByName('cane_mandibola')
   if(jaw)jaw.rotation.x+=.105+.052*sin(t*15.22)
  }
  if(n===2&&torch){
   bounce.position.set(giuseppe.x-.31,2.27,giuseppe.z+1.64)
   bounce.color.setHex(0x75b5ed);bounce.intensity=74;bounce.distance=3.63
   const phone=scene.getObjectByName('giuseppe_ulefone')
   phone.getWorldPosition(torch.position)
   torch.position.addScaledVector(front,.146)
   torch.target.position.copy(aim)
   torch.intensity=66-17*ease(t,2,4)
   torch.angle=.304
   shot.mist=.00165
   shield??=shielding(scene.getObjectByName('carabiniere'))
   shield(t)
  }
  if(n===3){
   const sky=scene.children.find(o=>o.material?.uniforms?.moon)
   const solar=sky?.material.uniforms.moon.value
   if(solar){
    solar.set(-1,.236,vertical?.081:.163).normalize()
    scene.getObjectByName('Mare dalla coperta')?.update(clock,(clock-LINOSA+195)/935,solar,false,camera)
   }
   light.color.setHex(0xffc686)
   bounce.position.set(giuseppe.x+2.84,2.15,giuseppe.z+.56)
   bounce.color.setHex(0xffd49f);bounce.intensity=12.4;bounce.distance=9.35
  }
  if(n===4){
   const head=scene.getObjectByName('miky_testa')
   const companion=scene.getObjectByName('kate_testa')
   companion.rotation.y+=.61*ease(t,.48,.96)*(1-ease(t,1.1,1.46))
   if(head)head.rotation.y-=.824*ease(t,1.06,1.53)*(1-ease(t,1.92,2.53))
  }
  return shot
 }
 return function frame(numero,secondi,aspect){
  if(numero!==last||secondi===0||secondi<before||ratio!==aspect){
   reset(numero)
   // Mezzo secondo fuori campo serve a stabilizzare la falcata e la mira.
   for(let j=15;j>0;j--)take(numero,secondi-j/30,aspect)
  }
  last=numero;before=secondi;ratio=aspect
  return take(numero,secondi,aspect)
 }
}
