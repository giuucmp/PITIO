import {LAMPEDUSA,END} from './game.js'

// Secondi di simulazione, compresi quelli di un salvataggio o di una stanza.
// Le foto di confronto della piazza sono prese a 2900 s.
export const BUS_DEPARTURE=LAMPEDUSA+84, BUS_ARRIVAL=LAMPEDUSA+5*60
export const BUS_DOORS=Object.freeze({
 before:BUS_DEPARTURE-1.6,open:BUS_ARRIVAL+.3,close:BUS_ARRIVAL+14.28
})
export const BUS_STOP=Object.freeze({
 x:-7.982,z:-26.576,level:3,yaw:0,speed:0,turn:0,travel:0,left:0,right:0,reverse:false
})
// In autobus.py il muso punta verso +X. Il percorso segue l'asse posteriore.
export const BUS_REAR=-2.594,BUS_FRONT=2.349,BUS_HALF_TRACK=1.023
const wheelbase=BUS_FRONT-BUS_REAR
const stop=[BUS_STOP.x+BUS_REAR,BUS_STOP.z]
const {sin,cos,hypot,atan2,PI}=Math

// In centro.mp3 lo sfiato inizia dopo 0,2 s. Nel campione di chiusura
// il colpo della serratura cade a +0,204 s, quando le ante sono in battuta.
export function busDoorsAt(t){
 const {before,open,close}=BUS_DOORS
 const first=t<open,start=first?before-2.32:open+.2,end=(first?before:close)+.204
 if(!(t>start&&t<end))return 0
 const p=Math.min(1,(t-start)/(first?.92:2.16),(end-t)/1.16)
 return p*p*(3-2*p)
}

// Raccordo di 90° con curvatura nulla all'attacco dei rettilinei.
// Valore e prime due derivate della quintica. Con i raccordi da 9 m la
// ruota interna sterza progressivamente fino a 38° in circa un secondo.
function corner(u){
 return [u**3*(15-17*u+6*u*u)/4,u*u*(45-68*u+30*u*u)/4,u*(90-204*u+120*u*u)/4]
}

// Precalcolo delle distanze lungo la strada. Le due curve di accesso
// alla banchina usano una quintica per entrare e uscire parallele al bordo.
function route([x,z],...legs){
 const points=[]
 for(const [toX,toZ,kind] of legs){
  const dx=toX-x,dz=toZ-z,n=kind?96:1
  for(let i=points.length?1:0;i<=n;i++){
   const u=i/n,v=1-u
   let a=u,b=u,da=1,db=1,dda=0,ddb=0
   if(kind==='bay'){
    b=u**3*(10-15*u+6*u*u)
    db=30*u*u*v*v
    ddb=60*u*v*(1-2*u)
   }else if(kind){
    const [start,d1,d2]=corner(v),[end,e1,e2]=corner(u)
    if(kind==='x'){
     a=1-start;da=d1;dda=-d2;b=end;db=e1;ddb=e2
    }else{
     b=1-start;db=d1;ddb=-d2;a=end;da=e1;dda=e2
    }
   }
   const vx=dx*da,vz=dz*db,prev=points.at(-1)
   const p={x:x+dx*a,z:z+dz*b,yaw:atan2(-vz,vx),travel:0,left:0,right:0,
    turn:(vz*dx*dda-vx*dz*ddb)/hypot(vx,vz)**3}
   if(prev){
    if(p.yaw-prev.yaw< -PI)p.yaw+=2*PI
    if(p.yaw-prev.yaw>PI)p.yaw-=2*PI
    const ds=hypot(p.x-prev.x,p.z-prev.z),angle=p.yaw-prev.yaw
    p.travel=prev.travel+ds
    // In curva la ruota anteriore esterna percorre un arco più lungo.
    p.left=prev.left+hypot(ds-angle*BUS_HALF_TRACK,angle*wheelbase)
    p.right=prev.right+hypot(ds+angle*BUS_HALF_TRACK,angle*wheelbase)
   }
   points.push(p)
  }
  x=toX;z=toZ
 }
 return points
}

// Via Vittorio Emanuele, poi dietro l'isolato del capolinea. L'ultima
// posizione in uscita e la prima al rientro coincidono dietro le case.
const hidden=[3.6,-53.5],pullUp=[-2.8,-27.65,'bay']
const out=route(stop,[7.8,-27.5,'bay'],[16.8,-36.5,'x'],[16.8,-44.5],[7.8,-53.5,'z'],hidden)
const back=route(hidden,[-22.5,-53.5],[-31.5,-44.5,'x'],[-31.5,-39.9],[-22.5,-30.9,'z'],pullUp)
// Il cordolo a sinistra termina mezzo metro prima del paraurti. Si supera
// la piazzola, ci si ferma e si percorre quest'ultimo raccordo in retro.
const park=route(stop,pullUp)
const cruise=3.8,ramp=5,slow=1.35,shortRamp=2
const reverseTime=park.at(-1).travel/slow+shortRamp
const brakeTime=BUS_ARRIVAL-reverseTime-1.25
const leave=BUS_DEPARTURE+out.at(-1).travel/cruise+ramp/2
const approach=brakeTime-back.at(-1).travel/cruise-ramp/2
// Contiamo i giri rispetto alla sosta, anche tornando indietro nel tempo.
const shift=park.at(-1).travel-back.at(-1).travel
for(const side of ['left','right']){
 const delta=park.at(-1)[side]-back.at(-1)[side]
 for(const p of back)p[side]+=delta
}

// Integrale della velocità smoothstep. Accelerazione nulla agli estremi.
function distance(t,limit,rise){
 if(t>=rise)return limit*(t-rise/2)
 const u=t/rise
 return limit*rise*u**3*(1-.5*u)
}
function speed(t,limit,rise){
 const u=Math.min(1,t/rise)
 return limit*u*u*(3-2*u)
}

function pose(path,s,velocity){
 let lo=0,hi=path.length-1
 while(hi-lo>1){
  const mid=(hi+lo)>>1
  if(path[mid].travel<s)lo=mid
  else hi=mid
 }
 const a=path[lo],b=path[hi],f=(s-a.travel)/(b.travel-a.travel)
 const yaw=a.yaw+(b.yaw-a.yaw)*f,turn=a.turn+(b.turn-a.turn)*f
 const x=a.x+(b.x-a.x)*f-BUS_REAR*cos(yaw),z=a.z+(b.z-a.z)*f+BUS_REAR*sin(yaw)
 const travel=path===back?s+shift:s
 const left=a.left+(b.left-a.left)*f,right=a.right+(b.right-a.right)*f
 return {x,z,level:3,yaw,turn,travel,left,right,speed:velocity*hypot(1,BUS_REAR*turn),reverse:path===park}
}
const stopped=Object.freeze(pose(back,back.at(-1).travel,0))

// Sorgente comune al renderer e all'audio. Metri, radianti e m/s.
// In sosta e fuori scena non si alloca nulla e non si aggiorna alcun timer.
export function busAt(t){
 if(!Number.isFinite(t)||t<LAMPEDUSA||t>END)return null
 if(t<=BUS_DEPARTURE||t>=BUS_ARRIVAL)return BUS_STOP
 if(t<=leave){
  const elapsed=t-BUS_DEPARTURE
  return pose(out,distance(elapsed,cruise,ramp),speed(elapsed,cruise,ramp))
 }
 if(t<approach)return null
 if(t<brakeTime){
  const dt=brakeTime-t
  return pose(back,back.at(-1).travel-distance(dt,cruise,ramp),speed(dt,cruise,ramp))
 }
 const remaining=BUS_ARRIVAL-t
 if(remaining>reverseTime)return stopped
 const elapsed=reverseTime-remaining
 const d=elapsed<shortRamp?park.at(-1).travel-distance(elapsed,slow,shortRamp):distance(remaining,slow,shortRamp)
 return pose(park,d,speed(Math.min(remaining,elapsed),slow,shortRamp))
}
