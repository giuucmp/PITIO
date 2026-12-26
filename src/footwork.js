import {Quaternion} from 'three'

const {sin,cos,PI,atan2,hypot,sqrt,min,max}=Math
const tau=2*PI
const maxFootSpeed=8.46
const limit=v=>max(-1,min(1,v))
const ease=v=>v<0?0:v>1?1:v*v*(3-2*v)
const mix=(a,b,t)=>a+(b-a)*t
const angle=v=>atan2(sin(v),cos(v))

// Profilo inferiore della suola. Lo stesso modello di scarpa compare su
// più attori della piazza e in più scene, quindi conserviamo un solo inviluppo.
const shoes=new WeakMap()
function sole(geometry){
 if(shoes.has(geometry))return shoes.get(geometry)
 const pos=geometry.attributes.position,points=[],profile=[]
 for(let i=0;i<pos.count;i++)points.push({z:pos.getZ(i),y:pos.getY(i)})
 points.sort((a,b)=>a.z-b.z||a.y-b.y)
 for(const p of points){
  if(profile.length&&profile[profile.length-1].z===p.z)continue
  while(profile.length>1){
   const a=profile[profile.length-2],b=profile[profile.length-1]
   if((b.z-a.z)*(p.y-a.y)>(b.y-a.y)*(p.z-a.z))break
   profile.pop()
  }
  profile.push(p)
 }
 shoes.set(geometry,profile)
 return profile
}

// Un appoggio è un punto del ponte o della piazza, indipendente dal
// bacino. Lo esprimiamo nello spazio del genitore dell'attore, così vale
// anche per i clienti dentro gruppi traslati e scalati.
export function footwork(root,model,parts,seed){
 const id=model.name,dog=id==='cane'
 const pace={barbara:.975,kate:.947,miky:1.034,giuseppe:1.012}[id]||1
 const q=new Quaternion()
 let lastTime,px,pz,cycle,speed,walking,duck,heading,turn,backward
 let facing,lead,driveX,driveZ,drive,lean
 let stride,contact,run,forward,sideways
 let worldYaw,c,s,scale,twist,bodyX,bodyZ,accent
 const state={}

 function leg(side,sign,front){
  const upper=parts[(front?'braccio':'gamba')+side]
  const lower=parts[(front?'avambraccio':'tibia')+side]
  const foot=parts[(front?'zampa':'piede')+side]
  const profile=sole(foot.geometry),hip=upper.position,k=lower.position,a=foot.position
  const l1=hypot(k.y,k.z),l2=hypot(a.y,a.z),reach=l1+l2-.001
  const thigh0=atan2(k.z,-k.y),calf0=atan2(a.z,-a.y)
  const restX=k.x+a.x,restZ=k.z+a.z,reverse=dog&&front?-1:1
  const phaseShift=((sign<0)!==(dog&&!front))?.5:0
  const toeOut=sign*(dog?.014:.063)
  let X,Y,Z,pitch,lift,yaw,shoeAngle
  const ankle={x:0,z:0,prevX:0,prevZ:0,clearance:0,fixed:false}
  let recovery=0
  let pinX,pinZ,pinYaw,planted,driftX,driftZ,twistError
  let homeX,homeZ,homeYaw,stepping=false,age,duration,fromX,fromZ,fromYaw,fromLift,fromPitch,stepHeight

  function rest(){
   const x=hip.x+restX+sign*(dog?0:.012+.025*duck)
   const z=hip.z+restZ+(dog?0:sign*.045)
   homeX=root.position.x+scale*(c*x+s*z)
   homeZ=root.position.z+scale*(c*z-s*x)
   homeYaw=worldYaw+toeOut
   if(stepping)return Infinity
   const gap=hypot(homeX-pinX,homeZ-pinZ)/scale
   return max(gap/.046,Math.abs(angle(homeYaw-pinYaw))/.35,lift/.006,Math.abs(pitch)/.17)
  }

  // Al rilascio del comando si completa il passo già iniziato. Per la
  // rotazione sul posto si svincola una scarpa alla volta, prima quella
  // più lontana dalla nuova posizione di riposo.
  function settle(dt,move){
   if(move&&!stepping){
    stepping=true
    age=0
    fromX=pinX;fromZ=pinZ;fromYaw=pinYaw
    fromLift=lift;fromPitch=pitch
    const distance=hypot(homeX-fromX,homeZ-fromZ)/scale
    // Le due zampe sulla stessa diagonale terminano nello stesso istante,
    // anche se il raggio di sterzata anteriore e posteriore è diverso.
    duration=dog?.124:.182+min(.094,distance*.36)
    stepHeight=max(0,(dog?min(.039,.015+distance*.124):min(.062,.029+distance*.124))-lift*.51)
   }
   if(stepping){
    age+=dt
    const t=min(1,age/duration),u=ease(t)
    pinX=mix(fromX,homeX,u);pinZ=mix(fromZ,homeZ,u)
    pinYaw=fromYaw+angle(homeYaw-fromYaw)*u
    pitch=fromPitch*(1-u)
    lift=fromLift*(1-u)+stepHeight*sin(PI*t)**2
    stepping=t<1
   }else{
    const easeDown=max(0,1-18*dt)
    lift*=easeDown;pitch*=easeDown
   }
   planted=!stepping
   driftX=driftZ=twistError=0
  }

  function swing(cut){
   stepping=false
   // Al passo di Rex i quattro appoggi si susseguono a un quarto di
   // ciclo. Nel trotto si riuniscono le due coppie di zampe opposte.
   const f=(cycle+phaseShift+(front?.25*(1-run):0))%1
   const heel=dog?.07:.14-.056*duck,toe=dog?.218:.368+.249*run-.15*duck
   const support=f<contact
   let advance,tilt,release=0
   lift=0
   if(support){
    const u=f/contact
    advance=contact*.5-f
    tilt=toe*ease((u-.779)/.221)-heel*(1-ease(u/.152))
   }else{
    const u=(f-contact)/(1-contact),arc=sin(PI*u)
    advance=(ease(u)-.5)*contact-(1-contact)*u*(1-u)*(1-2*u)/(1+25*u*(1-u))
    const height=dog?.049+.032*run:.068+.138*run+.026*duck
    lift=height*arc*arc*(1+.48*cos(PI*u))*walking*walking
    tilt=toe*(1-ease(u/.678))+(dog?.136:.255+.26*run)*arc*arc*(1-u)-heel*ease((u-.643)/.357)
    release=1-ease(u/.69)
   }
   const travel=advance*stride*walking*drive
   pitch=tilt*walking*forward*(forward<0?.42:1)
   const x=hip.x+restX+sign*(dog?0:.012+.025*duck+(.135+.053*run)*Math.abs(sideways)*walking)+travel*sideways
   const z=hip.z+mix(restZ+(dog?0:sign*.045),dog?restZ*.41:0,walking)+travel*forward
   const aimX=root.position.x+scale*(c*x+s*z)
   const aimZ=root.position.z+scale*(c*z-s*x)
   const aimYaw=worldYaw+toeOut
   if(cut){planted=false;driftX=driftZ=twistError=0}
   if(support&&planted&&hypot(pinX-aimX,pinZ-aimZ)<(dog?.136:.383)*scale&&Math.abs(angle(pinYaw-aimYaw))<1.38){
    driftX=pinX-aimX;driftZ=pinZ-aimZ
    twistError=angle(pinYaw-aimYaw)
   }else{
    pinX=aimX+driftX*release;pinZ=aimZ+driftZ*release
    pinYaw=aimYaw+twistError*release
    if(support)driftX=driftZ=twistError=0
   }
   planted=support
  }

  function aim(dt,cut){
   // Il tallone e la punta sono perni diversi. Quando il piede rotola,
   // oltre alla quota cambia anche l'avanzamento della caviglia.
   shoeAngle=pitch+.269*max(0,-sign*accent)
   const cs=cos(shoeAngle),sn=sin(shoeAngle)
   let height=-Infinity,roll=0
   for(const p of profile){
    const h=p.z*sn-p.y*cs
    if(h>height){
     height=h
     roll=p.z*(1-cs)-p.y*sn
    }
   }
   yaw=angle(pinYaw-worldYaw)-twist
   const x=pinX+sin(pinYaw)*roll*scale,z=pinZ+cos(pinYaw)*roll*scale
   // Nelle inversioni il nuovo appoggio può essere fuori portata. In
   // quel caso sciogliamo il vincolo con un passo corto, senza saltare
   // con la caviglia da un lato all'altro del corpo in un fotogramma.
   const fixed=planted&&lift<.0001&&Math.abs(shoeAngle)<.00015
   ankle.prevX=ankle.x;ankle.prevZ=ankle.z
   if(cut){
    ankle.x=x;ankle.z=z;recovery=0
   }else if(dt>0){
    const gap=hypot(x-ankle.x,z-ankle.z)
    const range=dt*maxFootSpeed*scale
    if((fixed&&ankle.fixed&&gap>.003*scale)||gap>range)recovery=.122
    else recovery=max(0,recovery-dt)
    const u=gap>range?range/gap:1
    ankle.x=mix(ankle.x,x,u);ankle.z=mix(ankle.z,z,u)
   }
   ankle.fixed=fixed&&!recovery
   ankle.clearance=max(lift,.024*ease(recovery/.122))
   Y=height+ankle.clearance+.001
  }
  function level(){
   const wx=(ankle.x-root.position.x)/scale,wz=(ankle.z-root.position.z)/scale
   const flatX=c*wx-s*wz-bodyX,flatZ=s*wx+c*wz-bodyZ
   const ca=cos(twist),sa=sin(twist)
   X=ca*flatX-sa*flatZ-hip.x
   Z=sa*flatX+ca*flatZ-hip.z
   // La gamba non si allunga. Il bacino scende se la caviglia è al limite.
   return Y+sqrt(max(.001,reach*reach-X*X+restX*restX-Z*Z))-hip.y
  }
  function plant(bodyY){
   const level=hip.y+bodyY-Y
   const h=sqrt(max(.001,level*level+X*X-restX*restX))
   const bank=atan2(X,level)-atan2(restX,h)
   const d=hypot(h,Z),theta=atan2(Z,h)
   const bend=reverse*Math.acos(limit((d*d-l1*l1-l2*l2)/(2*l1*l2)))
   const thigh=theta+atan2(l2*sin(bend),l1+l2*cos(bend))
   upper.rotation.set(thigh0-thigh,0,bank,'ZXY')
   lower.rotation.x=calf0-thigh0+bend
   foot.rotation.set(shoeAngle,yaw,0,'YXZ')
   q.copy(upper.quaternion).multiply(lower.quaternion).invert()
   foot.quaternion.premultiply(q)
  }
  return {swing,rest,settle,aim,ankle,level,plant}
 }
 const legs=[leg('L',1,false),leg('R',-1,false)]
 if(dog)legs.push(leg('L',1,true),leg('R',-1,true))

 function separate(dt,offset){
  const l=legs[offset].ankle,r=legs[offset+1].ankle
  const gap=hypot(l.x-r.x,l.z-r.z),clear=(dog?.098:.135)*scale
  if(gap>=clear)return
  // Nel mezzo giro il piede libero aggira la scarpa di sostegno. Se
  // l'altro lato della scarpa non è raggiungibile in un fotogramma,
  // troviamo sul cerchio di rispetto il punto più vicino raggiungibile.
  const left=!l.fixed&&(r.fixed||l.clearance>r.clearance)
  const a=left?l:r,b=left?r:l,range=dt*maxFootSpeed*scale
  const u=a.prevX-b.x,v=a.prevZ-b.z,d=hypot(u,v)
  let x=gap?(a.x-b.x)*clear/gap:clear*c
  let z=gap?(a.z-b.z)*clear/gap:-clear*s
  if(d>.00001&&hypot(x-u,z-v)>range){
   const along=min(clear,(d*d+clear*clear-range*range)/(2*d))
   const across=(u*z>v*x?1:-1)*sqrt(max(0,clear*clear-along*along))
   x=(u*along-v*across)/d;z=(v*along+u*across)/d
  }
  a.x=b.x+x;a.z=b.z+z
 }

 return (t,moving,sneak,bow,toss,shift)=>{
  const elapsed=t-lastTime,dx=root.position.x-px,dz=root.position.z-pz
  scale=root.scale.x
  const distance=hypot(dx,dz)/scale
  const travel=!!moving&&distance>.00001
  // La predizione del pilota può ancora avanzare per qualche fotogramma
  // a orologio fermo. Solo la falcata segue la distanza residua. A posizione
  // invariata anche le gambe restano nella stessa posa.
  const dt=elapsed===0&&travel?min(.064,distance/max(.5,speed)):elapsed
  const cut=lastTime===undefined||dt<0||dt>.24||distance>1.3||(!moving&&distance>.32)
  const start=!cut&&travel&&walking<.04
  if(cut){
   speed=moving?(dog?2.45:sneak?1.48:3.72):0
   walking=+!!moving;duck=+!!sneak;heading=turn=0;backward=false
   facing=root.rotation.y;lead=lean=0;drive=1
   driveX=sin(facing);driveZ=cos(facing)
   cycle=((t*(dog?1.893:1.55)+seed/tau)%1+1)%1
  }else if(dt>0){
   // Un cambio di direzione del joystick può valere 180 gradi in un
   // fotogramma. Guardiamo prima nella nuova direzione e completiamo la
   // rotazione su più appoggi, senza spostare il centro di collisione.
   const delta=angle(root.rotation.y-facing)
   const arc=dt*(dog?(travel?10.9:2.08):travel?8.2:4.1)
   facing+=min(arc,max(-arc,delta))
   lead=mix(lead,.5*limit(delta/.72),1-Math.exp(-dt*12))
   if(travel){
    speed=mix(speed,min(5.1,distance/dt),start?1:1-Math.exp(-dt*12))
    const k=start?1:1-Math.exp(-dt*22)
    driveX=mix(driveX,dx/(distance*scale),k)
    driveZ=mix(driveZ,dz/(distance*scale),k)
    drive=min(1,hypot(driveX,driveZ))
    if(drive>.1)heading=atan2(driveX,driveZ)-facing
   }
   walking=mix(walking,+travel,1-Math.exp(-dt*(travel?24:12)))
   duck=mix(duck,+!!sneak,1-Math.exp(-dt*13))
   lean=mix(lean,+travel-walking,1-Math.exp(-dt*18))
   // Con la torcia si può correre di lato, orientando il bacino verso
   // lo spostamento e conservando le spalle nella direzione di mira.
   if(!dog){
    if(Math.abs(cos(heading))>.193)backward=cos(heading)<0
    const aim=atan2(sin(heading)*(backward?-1:1),Math.abs(cos(heading)))
    const advance=(walking*drive*limit(aim)*1.031-turn)*(1-Math.exp(-dt*15))
    turn+=min(6*dt,max(-6*dt,advance))
   }
  }
  lastTime=t;px=root.position.x;pz=root.position.z
  run=ease((speed-1.6)/1.59)*(1-duck)
  forward=cos(heading-turn);sideways=sin(heading-turn)
  const length=dog?.536+.208*min(speed,4.2):(.615+.405*min(speed,4.16))*pace
  stride=length*(1-.094*duck)*(1-.32*Math.abs(sideways))*(dog?.831+.169*run:1)
  contact=dog?.545-.325*run:.533-.202*run+.024*duck
  if(start)cycle=contact*.5+(cycle>.5?.5:0)
  if(!cut&&dt>0&&travel)cycle=(cycle+distance/stride)%1
  const beat=tau*(cycle-contact*.5),march=-sin(beat)*walking
  const bounce=cos(2*beat),breath=sin(t*2.35+seed)
  const jogging=run*walking,weight=1-.58*walking
  let y=dog?mix(0,-.026-.012*cos(2*beat+1.17),walking)
    :mix(-.007+.0017*breath,mix(-.051+.024*bounce,-.082-.021*cos(2*beat+1.24),run),walking)
      -.129*duck-weight*(.061*bow+.084*toss)
  const lag=angle(facing-root.rotation.y)
  worldYaw=facing+turn
  c=cos(worldYaw);s=sin(worldYaw)
  accent=shift*(1-walking)*(1-duck)
  bodyX=dog?.009*cos(beat+.74)*walking*(1-run):
   (.031-.012*run+.007*duck)*cos(beat)*walking+.011*sin(t*.83+seed)*(1-walking)+.052*accent
  bodyZ=dog?0:-.021*duck-.039*bow-.019*toss
  twist=dog?0:-.069*march*forward+.116*accent
  model.position.x=cos(turn+lag)*bodyX+sin(turn+lag)*bodyZ
  model.position.z=cos(turn+lag)*bodyZ-sin(turn+lag)*bodyX
  model.rotation.y=turn+lag+twist
  if(cut||dt>0&&travel){
   for(const leg of legs)leg.swing(cut)
  }else if(dt>0){
   let left=legs[0].rest(),right=legs[1].rest()
   if(dog){
    left=max(left,legs[3].rest())
    right=max(right,legs[2].rest())
   }
   // A parità di distanza la zampa anteriore dal lato della svolta
   // allarga la base prima che l'altra passi verso l'interno.
   const first=dog&&Math.abs(left-right)<.00001?lead<0:left>=right
   const l=first&&left>1,r=!first&&right>1
   legs[0].settle(dt,l)
   legs[1].settle(dt,r)
   if(dog){
    legs[2].settle(dt,r)
    legs[3].settle(dt,l)
   }
  }
  for(const leg of legs)leg.aim(dt,cut)
  if(!cut&&dt>0){
   separate(dt,0)
   if(dog)separate(dt,2)
  }
  for(const leg of legs)y=min(y,leg.level())
  model.position.y=y
  for(const leg of legs)leg.plant(y)
  state.march=march;state.breath=breath;state.walking=walking
  state.jogging=jogging;state.duck=duck;state.weight=weight
  state.lag=lag;state.lead=lead;state.lean=lean
  state.swing=-sin(beat-.141)*walking
  state.balance=cos(beat)*walking
  return state
 }
}
