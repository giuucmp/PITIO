import {Vector3,Quaternion} from 'three'
import {clientSign,ticketHand} from './market-signs.js'
import {accessorio,fuga} from './clienti-gesti.js'

const {sin,cos,hypot,atan2,exp}=Math
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const angle=a=>atan2(sin(a),cos(a))
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
const beat=(t,a,b,c,d)=>ease((t-a)/(b-a))*ease((d-t)/(d-c))

// Le due lunghezze vengono dai perni del modello. Il gomito resta esterno
// al corpo anche passando dal fianco al saluto, senza allungare la manica.
function braccio(joint,side){
 const sign=side==='L'?1:-1
 const top=joint('braccio'+side),lower=joint('avambraccio'+side)
 const arm=lower.position.clone(),wrist=new Vector3(sign*.024,-.301,.089)
 const a=arm.length(),b=wrist.length()
 arm.normalize();wrist.normalize()
 const dir=new Vector3(),elbow=new Vector3(),goal=new Vector3(),q=new Quaternion()
 return (x,y,z,weight,pole=-.28)=>{
  if(weight<.001)return
  dir.set(x,y,z).sub(top.position)
  const d=clamp(dir.length(),Math.abs(a-b)+.004,a+b-.002)
  const along=(a*a-b*b+d*d)/(2*d)
  dir.normalize()
  elbow.set(sign*.76,-1,pole)
  elbow.addScaledVector(dir,-elbow.dot(dir)).normalize()
   .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(dir,along)
  goal.copy(dir).multiplyScalar(d).sub(elbow).normalize()
  q.setFromUnitVectors(arm,elbow.normalize())
  top.quaternion.slerp(q,weight)
  goal.applyQuaternion(q.invert())
  lower.quaternion.slerp(q.setFromUnitVectors(wrist,goal),weight)
 }
}

function visibile(game,h){
 if(h.level!==3||h.hidden||game.parked?.has(h.id))return false
 return h===game.player?!game.s.hidden:game.occupied?.(h.id)
}

// Per una vendita seguiamo il nome sullo scontrino anche sul telefono
// di un osservatore. La piccola tolleranza evita salti fra due persone.
function vicino(game,item,focus,seller,radius){
 let target=null,best=radius
 for(const h of game.s.heroes){
  if(!visibile(game,h))continue
  const gap=hypot(h.x-item.x,h.z-item.z)
  const score=gap-(h.id===focus?.id ? .4 : 0)
  if(gap>radius||!game.nav[3].clear(h,item))continue
  if(h.id===seller)return h
  if(score<best){best=score;target=h}
 }
 return target
}

// Rilanci e rifiuti non riportano il nome di chi ha trattato. Chi è al
// centro di un gruppo risponde ai presenti nel loro insieme.
function gruppo(game,item,pos,heading){
 let x=0,z=0,n=0
 for(const h of game.s.heroes){
  if(!visibile(game,h))continue
  const dx=h.x-item.x-pos.x,dz=h.z-item.z-pos.z,d=hypot(dx,dz)
  if(d<.1||d>2.2||!game.nav[3].clear(h,item))continue
  x+=dx/d;z+=dz/d;n++
 }
 return n>1&&hypot(x,z)>.4?atan2(x,z):heading
}

// Se qualcuno ci corre incontro, scegliamo il lato libero della sua
// traiettoria e lo manteniamo anche mentre oltrepassa il centro. Il punto
// del mercato resta fisso. Quando il giocatore si ferma basta un passo.
function spazio(actor,item,side){
 let id,x,z,path,away
 return (person,gap,nav,dt,reset,landing)=>{
  const pos=actor.position
  if(reset||person?.id!==id||gap>1.44)path=away=undefined
  if(landing!==undefined&&gap<1.44)path=landing
  if(person&&!reset&&id===person.id&&path===undefined&&gap<1.44&&dt>0){
   const vx=person.x-x,vz=person.z-z,speed=hypot(vx,vz)
   const dx=person.x-item.x,dz=person.z-item.z
   if(speed>dt*.65&&speed<dt*6.5&&vx*dx+vz*dz<0){
    const across=(vx*dz-vz*dx)/speed
    if(Math.abs(across)<.7){
     const sign=Math.abs(across)<.09?side:-Math.sign(across)
     const lateral=atan2(-vz*sign,vx*sign)
     if(nav.open(item.x+.88*sin(lateral),item.z+.88*cos(lateral)))path=lateral
    }
   }
  }
  id=person?.id;x=person?.x;z=person?.z
  const shift=path===undefined?Math.max(0,.94-gap):.88*ease((1.44-gap)/.93)
  if(shift>0&&path===undefined){
   const a=gap>.1?atan2(item.x-x,item.z-z):person.yaw
   if(away===undefined)away=a
   else if(gap>.43)away+=clamp(angle(a-away),-dt*4,dt*4)
  }
  const direction=path??away??0
  const dx=shift*sin(direction)-pos.x,dz=shift*cos(direction)-pos.z
  const step=hypot(dx,dz)
  const k=reset?1:Math.min(1-exp(-dt*15),dt*2.7/Math.max(.001,step))
  pos.x+=dx*k;pos.z+=dz*k
  return !reset&&step*k>dt*.23
 }
}

export function cliente(actor,item){
 const model=actor.children[0]
 const joint=key=>model.getObjectByName(model.name+'_'+key)
 const body=joint('busto').rotation,head=joint('testa').rotation
 const left=braccio(joint,'L'),right=braccio(joint,'R')
 const n=Number(item.id.slice(1)),side=n%2?1:-1,phase=(n+1)*1.967
 const home=atan2(-item.x,-item.z)+[.33,.24,-.26,-.37,.31,-.42][n]
 let last,previous,attempts,deals,gesture,start,focus,seller,prize
 const move=spazio(actor,item,side)
 const prop=accessorio(n,joint),run=n===0?fuga(actor,item):null
 let arrived,engaged,running
 const sign=clientSign(item,actor.scale.x)
 const ticket=ticketHand(joint('braccioL'),joint('avambraccioL'))
 let wave,counter,contact,gaze,escape,show,latest,reply,next
 function animate(t,game,offer){
  const s=game.s,entry=s.buyers[item.id],count=entry?.attempts||0
  const history=s.deals||[],waiting=offer.wait>0
  const reset=previous!==s||t<last-.01
  const dt=reset?0:clamp(t-last,0,.12)
  if(reset){
   focus=seller=gesture=null
   arrived=t;engaged=false
   start=wave=counter=-Infinity
   contact=gaze=show=prize=0
   escape=home+side*1.1
  }
  // Cerchiamo lo scontrino del cliente tra le vendite arrivate insieme.
  // Un rilancio cambia il numero di tentativi senza far partire l’attesa.
  if(!reset&&count>attempts&&t-last<1.6){
   start=t
   seller=null;prize=0
   for(let j=deals;j<history.length;j++){
    if(history[j].buyer!==item.id)continue
    seller=history[j].hero
    prize=history[j].extra||0
   }
   gesture=seller?'sold':waiting?'no':null
   if(gesture&&waiting)run?.begin(game)
   if(offer.counter&&t-counter>1.5)counter=t
   escape=actor.rotation.y+side*(gesture==='sold'?1.04:1.28)
  }
  attempts=count;deals=history.length;previous=s;last=t
  const age=t-start
  const answer=gesture?beat(age,0,.26,.88,1.52):0
  // Un’offerta può venire accettata mentre la mano è ancora protesa.
  const bargain=beat(t-counter,0,.26,.88,1.5)*(1-answer)
  const response=answer+bargain
  const contract=(offer.bonus>0||!!offer.request?.from)&&game.stock>0&&!waiting
  latest=offer
  reply=age<2.38?gesture:null
  next=reply==='sold'&&s.order?.id===item.id&&s.order.pass?
   game.clients.find(c=>c.id===s.order.pass.id)?.label:null
  const radius=contract?7.4:4.7
  const nearby=vicino(game,item,focus,age<1.73?seller:null,radius)
  const gap=nearby?hypot(nearby.x-item.x,nearby.z-item.z):Infinity
  const attention=ease((radius-gap)/1.94)*(waiting?1-ease((age-1.08)/.95):1)
  focus=nearby
  contact=reset?attention:contact+(attention-contact)*(1-exp(-dt*8))
  // La posa del saluto riparte soltanto dove il suo peso è nullo.
  // Un passante può già avere il braccio alzato quando entriamo in campo.
  if(contact>.55&&!engaged)arrived=t
  engaged=contact>.55
  const encounter=ease((contact-.55)/.44)

  const returning=running
  running=run?.update(age,reset||!waiting,nearby,game.nav[3])
  const moving=running?(age>1.42&&age<3.34||age>4.62)
   :move(nearby,gap,game.nav[3],dt,reset,returning?run.lane:undefined)
  const pos=actor.position

  const clock=t+phase
  const idle=home+.111*sin(clock*.46)+side*(waiting?.52:0)
  const departure=waiting?beat(age,.97,1.84,3.8,5.87):0
  const rest=idle+angle(escape-idle)*departure
  let heading=nearby?atan2(nearby.x-item.x-pos.x,nearby.z-item.z-pos.z):rest
  if(response&&!seller&&game.occupied){
   heading+=angle(gruppo(game,item,pos,heading)-heading)*response
  }
  const yaw=actor.rotation.y
  const turn=angle(rest-yaw)*(1-contact)+angle(heading-yaw)*contact
  if(!running)actor.rotation.y=reset?rest+angle(heading-rest)*contact:yaw+clamp(turn*(1-exp(-dt*5.4)),-dt*3.1,dt*3.1)
  const error=angle(heading-actor.rotation.y)
  const eyes=clamp(error,-.94,.94)*contact
  gaze+=clamp((eyes-gaze)*(1-exp(-dt*12)),-dt*4.4,dt*4.4)
  actor.pose(clock,moving)

  // Un incontro prende il tempo dall’avvicinamento, non dall’ora della
  // piazza. Le pause congelano anche le piccole sequenze di reazione.
  const seen=t-arrived
  const sway=sin(clock*1.41),look=sin(clock*.79+.45*sin(clock*1.9))
  const neutral=(1-response)*(running?1-beat(age,.01,.46,7.25,7.8):1)
  const idleWeight=neutral*(1-contact),listening=neutral*contact
  const greeting=listening*encounter
  body.z+=side*(.041+.015*sway)*idleWeight
  body.x+=contact*.055
  body.y+=.31*gaze
  head.y+=.69*gaze+.33*look*(1-contact)
  head.z+=side*.062*idleWeight
  if(contract&&contact>.62&&Math.abs(error)<.7&&age>1.6&&t-wave>8.5)wave=t
  const invite=beat(t-wave,0,.37,1.01,1.58)*contact*(1-response)
  switch(n){
   case 0:{
    // Salvo si allarga la giacca, poi "pesa" le due mani come piatti.
    const tip=sin(4.32*seen+.54*sin(2.31*seen))
    const weigh=beat(seen%4.77,.12,.65,2.61,3.12)*greeting
    const lapel=beat(clock%6.84,.13,.69,1.96,2.36)*idleWeight
    left(.22,.067,.064,neutral)
    right(-.215,.066,.059,neutral)
    right(-.067,.36,.175,lapel+listening)
    left(.351,.264-.081*tip,.358,weigh)
    right(-.346,.27+.081*tip,.353,weigh)
    head.x-=.166*neutral
    head.z+=.127*tip*weigh
    body.x-=.098*neutral
    body.y+=.19*lapel
    break
   }
   case 1:{
    // Sergio si accorge tardi di chi gli è davanti. Ogni tanto fissa
    // un punto oltre la spalla del cliente e si gratta l’orecchio.
    const lost=beat(seen%6.41,.7,1.67,3.32,4.7)*encounter
    const scratch=beat(seen%6.41,2.66,3.2,3.85,4.39)*greeting
    const drift=.42*sin(1.05*seen+.31)*encounter+.17*lost+.29*look*(1-encounter)
    left(.183,.016,.122,neutral*.82)
    right(-.205,.018,.104,neutral*.72)
    right(-.14,.582+.016*sin(seen*19),.075,scratch)
    head.y+=drift*neutral
    head.x+=(.123-.23*lost)*neutral
    head.z-=.167*neutral
    body.x+=.089*neutral
    break
   }
   case 2:{
    // La Chiwawa stringe al petto un cuore, apre le braccia per un
    // abbraccio e saluta. Il cuore resta leggibile tra mani e mento.
    const cycle=seen%5.66
    const squeeze=beat(cycle,.08,.56,1.82,2.34)
    const open=beat(cycle,1.94,2.55,3.57,4.27)*greeting
    const hands=beat(cycle,.05,.43,1.96,2.48)*greeting
    const gift=gesture==='sold'?beat(age,.19,.49,1.05,1.41):0
    left(.047,.048,.224,neutral)
    right(-.035,.069,.243,neutral)
    left(.106,.298+.027*sway,.319,hands)
    right(-.097,.307+.027*sway,.325,hands)
    left(.542,.308+.035*sway,.298,open)
    right(-.542,.316-.035*sway,.298,open)
    head.z+=.179*squeeze*greeting-.109*open
    body.x+=.077*hands-.067*open
    body.z+=.057*sin(seen*3.47)*greeting
    prop(Math.max(gift,squeeze*greeting*(1-invite)),seen)
    break
   }
   case 3:{
    // Pepè ripete il primo gesto due volte, poi mostra la scatola. La
    // presa non cambia quando l’altra mano presenta il biglietto.
    const loop=seen%2.19
    const tic=(beat(loop,.26,.35,.401,.52)+.76*beat(loop,.584,.656,.693,.84))*encounter
    const present=beat(seen%4.52,.07,.45,2.9,3.61)*encounter
    const tremble=.011*sin(23.42*seen)*encounter+.016*tic
    left(.139,.063,.078,neutral)
    left(.075,.234+.104*tic,.235,listening)
    right(-.276,.097,.194,neutral)
    right(-.293+.032*tic,.19+.225*present+tremble,.348+.027*tic,listening)
    body.z+=(.082*tic+.029*sway)*neutral
    head.y-=.162*tic*neutral
    head.x+=.084*tic*neutral
    head.z+=(.033-.146*tic)*neutral
    prop(contact*(1-invite),clock)
    break
   }
   case 4:{
    // Il Nano punta il mento in alto e scuote il pugno sul posto.
    // Nessun colpo viene portato verso il giocatore.
    const fist=beat(seen%4.23,.081,.423,2.56,3.1)*encounter
    const shake=sin(15.6*seen+.52*sin(5.15*seen))
    left(-.159,.232,.142,idleWeight,.53)
    right(.157,.308,.162,idleWeight,.94)
    left(.182,.06,.12,listening)
    right(-.149,.27,.189,listening)
    right(-.254+.065*shake,.549+.073*shake,.236+.02*shake,listening*fist)
    head.x-=.214*neutral
    head.z+=.113*listening*fist
    body.x+=.071*listening*fist
    body.y+=.086*listening*fist*shake
    break
   }
   case 5:{
    // Il Custanchiolo cerca la risposta da una parte, la cerca dall’altra,
    // poi si piega dal ridere tenendosi la pancia.
    const cycle=seen%6.18
    const shrug=beat(cycle,.08,.41,1.77,2.28)*encounter
    const laugh=beat(cycle,1.94,2.38,4.36,5.28)*encounter
    const chuckle=sin(12.49*seen+.49*sin(seen*5.2))
    left(.169,.047,.093,neutral)
    right(-.171,.077,.124,neutral)
    left(.384,.26+.068*look,.288,shrug*neutral)
    right(-.179,.59,.056,shrug*neutral)
    left(.049,.164+.023*chuckle,.213,laugh*neutral)
    right(-.079,.407+.061*chuckle,.256,laugh*neutral)
    head.x+=neutral*(.119*shrug-.228*laugh+.105*chuckle*laugh)
    head.y+=.313*sin(3.43*seen)*shrug*neutral
    head.z+=.163*shrug*neutral
    body.x+=neutral*(.151+.076*chuckle)*laugh
    body.z+=.096*laugh*neutral
    break
   }
  }
  // Il biglietto giallo del contratto diventa azzurro per il Passaparola.
  // Lo porgiamo con la sinistra, lasciando la destra libera per il saluto.
  const handout=contract?contact:0
  show=reset?handout:show+(handout-show)*(1-exp(-dt*9))
  if(show>.001)left(.212,.245+.024*sway,.319+.042*look,show*(1-response))
  if(invite){
   right(-.333+.088*sin((t-wave)*10.4),.601,.308,invite)
   head.z-=.118*invite
   body.y+=.087*invite
  }
  if(bargain){
   head.z+=.124*bargain
   left(.21,.195,.468,bargain)
  }
  if(running){
   // La spavalderia dura mezzo secondo. Salvo alza le mani, si gira,
   // scappa e sbircia alle spalle prima di tornare come se nulla fosse.
   const panic=beat(age,0,.19,.49,1.12)
   const check=beat(age,1.83,2.17,2.63,3.12)+beat(age,3.32,3.67,4.01,4.34)
   const walk=beat(age,.41,1.18,7.3,7.8)
   left(.425,.673,.245,panic)
   right(-.412,.708,.206,panic)
   body.x-=.212*panic
   head.x-=.157*panic
   head.z+=.126*panic
   head.y+=.68*check
   body.y+=.229*check
   head.y-=.69*gaze*walk
   body.y-=.31*gaze*walk
  }else if(gesture==='sold'){
   const nod=beat(age,0,.19,.232,.419)+.66*beat(age,.42,.55,.603,.84)
   const bye=beat(age,.25,.66,1.049,1.482)
   head.x+=.267*nod
   body.x+=.128*nod
   if(!prize||n===1){
    right(-.377+.102*sin(age*12),.579,.293,bye)
    head.z-=.099*bye
   }
   if(prize){
    const thanks=beat(age,.08,.42,.78,1.31)
    // Una risposta personale quando la squadra ha centrato la richiesta.
    switch(n){
     case 1:
      left(.045,.32,.161,thanks)
      body.x+=.105*thanks;head.z+=.119*thanks
      break
     case 2:{
      const release=ease((age-.55)/.34)
      left(.039+.258*release,.553+.078*release,.157+.224*release,thanks)
      right(-.171,.053,.138,thanks)
      head.x-=.216*thanks;head.z+=.109*thanks
      break
     }
     case 3:
      left(.105,.631,.126,thanks)
      right(-.166,.074,.071,thanks)
      head.z-=.093*thanks
      break
     case 4:
      right(-.219,.52+.061*sin(age*14),.226,thanks)
      body.x+=.133*thanks;body.y-=.151*thanks
      break
     case 5:
      left(.049,.146,.204,thanks)
      head.x-=.213*thanks;body.x+=(.136+.083*sin(age*16))*thanks
      break
    }
   }
  }else if(gesture==='no'){
   head.y+=.326*sin(age*13.8)*answer
   body.x-=.169*answer
   left(.501,.251+.054*sway,.319,answer)
   right(-.51,.207,.34,answer)
  }
 }
 animate.marker=(mark,camera,dist,active)=>{
  ticket(show,latest.request?.from?true:latest.bonus?false:null,last)
  // Le ultime parole seguono il cliente. La moneta, invece, non deve
  // attirare chi gioca verso un punto dove non può ancora trattare.
  if(running&&!reply&&actor.position.length()>1.14)mark.visible=false
  sign(mark,camera,dist,active,latest,reply,next)
 }
 return animate
}
