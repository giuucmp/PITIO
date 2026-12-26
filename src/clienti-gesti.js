import {
 BoxGeometry,BufferGeometry,CanvasTexture,Color,DoubleSide,Float32BufferAttribute,
 Mesh,MeshBasicMaterial,MeshLambertMaterial,Quaternion,SRGBColorSpace
} from 'three'

const {sin,cos,hypot,atan2,PI,min,max}=Math
const clip=u=>max(0,min(1,u))
const smooth=u=>(u=clip(u),u*u*(3-2*u))
const angle=a=>atan2(sin(a),cos(a))

// Un solo oggetto per scena. L’icona ha facce inclinate come una spilla
// smaltata e ruota con il busto anche quando si inquadra la Chiwawa di lato.
let heart,packet
function enamel(){
 const outline=[[0,.43],[.37,.78],[.72,.74],[.97,.45],[.98,.11],[.82,-.21],[0,-.96],
  [-.82,-.21],[-.98,.11],[-.97,.45],[-.72,.74],[-.37,.78]]
 const pts=[],rgb=[]
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length]
  for(const [x,y,z] of [[0,.09,.43],[...a,0],[...b,0]]){
   pts.push(x*.106,y*.106,z*.106)
   const color=new Color(z?0xff7689:y>.6?0xffc7ba:i>4&&i<8?0xb11452:0xff214b)
   rgb.push(color.r,color.g,color.b)
  }
 }
 const geo=new BufferGeometry()
 geo.setAttribute('position',new Float32BufferAttribute(pts,3))
 geo.setAttribute('color',new Float32BufferAttribute(rgb,3))
 return new Mesh(geo,new MeshBasicMaterial({side:DoubleSide,vertexColors:true}))
}

function scatola(){
 const box=new BoxGeometry(.221,.17,.054).translate(-.047,.062,.067)
 if(typeof document==='undefined')return new Mesh(box,new MeshLambertMaterial({color:0xe32d24}))
 const canvas=document.createElement('canvas')
 canvas.width=256;canvas.height=192
 const c=canvas.getContext('2d')
 c.fillStyle='#87272b';c.fillRect(0,0,256,192)
 c.fillStyle='#e9361c';c.fillRect(7,7,242,178)
 c.fillStyle='#ffbc43';c.fillRect(7,12,242,6);c.fillRect(7,175,242,6)
 c.fillStyle='#361a2a'
 c.fillRect(7,110,242,54)
 // Sulla scatola di scena ci sono solo una fiammella e un nome.
 c.beginPath()
 c.moveTo(98,109)
 c.quadraticCurveTo(78,92,99,54)
 c.lineTo(111,71)
 c.quadraticCurveTo(132,48,127,23)
 c.quadraticCurveTo(158,43,157,72)
 c.lineTo(172,55)
 c.quadraticCurveTo(184,92,159,109)
 c.closePath();c.fillStyle='#ffba30';c.fill()
 c.beginPath()
 c.moveTo(113,109);c.lineTo(130,61);c.lineTo(148,109);c.closePath()
 c.fillStyle='#fff8c4';c.fill()
 c.font='900 italic 46px sans-serif';c.textAlign='center';c.fillText('DIAVOLINA',128,153,220)
 const map=new CanvasTexture(canvas)
 map.colorSpace=SRGBColorSpace
 const uv=box.attributes.uv
 // Un materiale anche sui quattro bordi di cartone.
 for(let i=0;i<16;i++)uv.setXY(i,.01,.5)
 return new Mesh(box,new MeshLambertMaterial({map,emissive:0x160804}))
}

export function accessorio(n,joint){
 if(n!==2&&n!==3)return
 const sweet=n===2
 const object=(sweet?heart??=enamel():packet??=scatola()).clone()
 const upper=joint('braccioR'),forearm=joint('avambraccioR'),q=new Quaternion()
 object.name=sweet?'cuoricino':'diavolina'
 object.visible=false
 if(sweet)joint('busto').add(object)
 else{
  // L'angolo inferiore destro è preso tra le dita. L'insegna resta
  // leggibile mentre il gomito sale, senza orientarsi verso la camera.
  forearm.add(object)
  object.position.set(-.024,-.301,.089)
 }
 return (amount,phase)=>{
  object.visible=amount>.015
  if(!object.visible)return
  if(sweet){
   object.position.set(.007+.022*sin(phase*3),.345+.053*amount+.013*sin(phase*4),.396)
   object.scale.setScalar(amount*(1+.11*max(0,cos(phase*7))**5))
   object.rotation.set(-.08,.246*sin(phase*3),.092*sin(phase*3.2))
  }else{
   object.scale.setScalar(min(1,amount*2.7))
   object.rotation.set(-.13-.72*(1-amount),-.225,.089+.074*sin(phase*7),'YXZ')
   object.quaternion.premultiply(q.copy(upper.quaternion).multiply(forearm.quaternion).invert())
  }
 }
}

// Accelerazione e frenata a velocità continua. Tra le due rampe la
// falcata è regolare, con una corsa all’andata e un ritorno al passo.
function tratto(time,duration){
 const t=clip(time/duration),r=.178
 if(t<r)return .5*t*t/(r*(1-r))
 if(t>1-r)return 1-.5*(1-t)*(1-t)/(r*(1-r))
 return (t-r/2)/(1-r)
}

export function fuga(actor,item){
 let course,startYaw,x,z,dx,dz,lane,checked
 const pos=actor.position
 // La partenza è dal piede effettivo, anche dopo un passo di cortesia.
 // Fra i raggi sulla piazza scegliamo quello libero da panchine, passanti
 // della squadra e ostacoli. Nessuna modifica alle posizioni di gioco.
 function begin(game){
  const nav=game.nav[3]
  lane=undefined;checked=false
  startYaw=actor.rotation.y
  x=pos.x;z=pos.z
  const origin={x:item.x+x,z:item.z+z}
  const blockers=[...game.s.heroes,...game.s.enemies].filter(h=>h.level===3&&!h.hidden&&!game.parked?.has(h.id))
  let best=-Infinity
  course=undefined
  for(let i=0;i<24;i++){
   const yaw=i*PI/12,u=sin(yaw),v=cos(yaw)
   const end={x:origin.x+6.84*u,z:origin.z+6.84*v}
   if(!nav.open(end.x,end.z)||!nav.clear(origin,end,.41))continue
   // Lo slargo fra i paracarri e la panca resta in campo anche sul
   // telefono verticale. Quando è libero Salvo scappa lungo quel lato.
   let score=.03*u-.61*v-cos(yaw-startYaw)
   for(const h of blockers){
    const a=h.x-origin.x,b=h.z-origin.z
    const p=max(0,min(6.84,a*u+b*v))
    const gap=hypot(a-p*u,b-p*v)
    score-=22*max(0,.92-gap)
   }
   if(score>best){
    best=score;course=yaw;dx=u*6.84;dz=v*6.84
   }
  }
 }
 function position(out,t,dir){
  const u=tratto(t-1.42,1.92)-tratto(t-4.62,3.18)
  out.x=x+u*dx;out.z=z+u*dz
  if(dir===undefined)return
  // Allarghiamo il giro per lasciar passare anche chi si avvicina al
  // centro dal lato della panca. L'ultimo appoggio è a 88 cm dal centro.
  const f=clip((t-6.52)/1.28),shift=smooth(2*f)
  const step=.88*shift+.183*sin(PI*f)**2
  out.x+=step*sin(dir)-shift*x;out.z+=step*cos(dir)-shift*z
 }
 // Può esserci qualcuno sul segno di partenza quando Salvo rientra.
 // Controlliamo una sola volta gli ultimi passi, senza cambiare la
 // posizione del contratto. Al termine conserviamo il lato di cortesia.
 function ultimoPasso(person,nav){
  if(!person||hypot(person.x-item.x,person.z-item.z)>1.3)return
  let best=-Infinity
  const a={},b={}
  for(let i=-1;i<16;i++){
   const dir=i<0?undefined:i*PI/8
   let closest=Infinity
   for(let j=0;j<=16;j++){
    position(b,6.52+j*.08,dir)
    b.x+=item.x;b.z+=item.z
    if(j&&!nav.clear(a,b,.38)){closest=0;break}
    closest=min(closest,hypot(b.x-person.x,b.z-person.z))
    a.x=b.x;a.z=b.z
   }
   if(i<0&&closest>.75)return
   const score=closest-.008*hypot(b.x-item.x-x,b.z-item.z-z)
   if(score>best){best=score;lane=dir}
  }
 }
 function update(age,reset,person,nav){
  if(course===undefined)return false
  if(reset){
   pos.x=pos.z=0;course=lane=undefined
   return false
  }
  if(age>=6.52&&!checked){checked=true;ultimoPasso(person,nav)}
  position(pos,age,lane)
  if(age>=7.8){course=undefined;return false}
  const turn=angle(course-startYaw)
  actor.rotation.y=startYaw+turn*smooth((age-.37)/1.07)-
   Math.sign(turn||1)*PI*smooth((age-3.38)/1.24)
  return true
 }
 return {begin,update,get lane(){return lane}}
}

