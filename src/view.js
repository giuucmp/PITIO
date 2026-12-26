// Convenzione di gioco: con yaw 0 si guarda verso -Z. Il joystick è sempre
// relativo alla camera, anche durante una rotazione con il secondo dito.
const {sin,cos,min,max,PI}=Math
export const startView=()=>({yaw:0,pitch:.175})
export function updateView(view,dx,dy){
 const next=view.yaw+dx/(view.zoom||1)
 view.yaw=Math.atan2(sin(next),cos(next))
 view.pitch=view.zoom?min(1.05,max(-1.06,view.pitch+dy/view.zoom)):min(.52,max(-.36,view.pitch+dy))
}
export function moveWithView(input,yaw){
 const c=cos(yaw),s=sin(yaw)
 return {x:c*input.x-s*input.z,z:s*input.x+c*input.z,sneak:input.sneak}
}

// Sposta l'obiettivo fino al primo solido lungo il segmento spalla-camera.
// Il margine include il piano di ritaglio anche con schermi molto larghi.
export function castCamera(level,from,to,height){
 const inset=.21
 const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
 let t=1
 if(dx)t=min(t,(Math.sign(dx)*(level.w/2-inset-.05)-from.x)/dx)
 if(dz)t=min(t,(Math.sign(dz)*(level.d/2-inset-.05)-from.z)/dz)
 for(const b of level.walls){
  const high=height(b.kind)+inset
  if(min(from.y,to.y)>high)continue
  const mx=b.w/2+inset,mz=b.d/2+inset
  const x=b.x-from.x,z=b.z-from.z
  if((dx===0&&Math.abs(x)>mx)||(dz===0&&Math.abs(z)>mz))continue
  const lo=max(0,dx?(x-Math.sign(dx)*mx)/dx:0,dz?(z-Math.sign(dz)*mz)/dz:0,dy<0?(high-from.y)/dy:0)
  const hi=min(t,dx?(x+Math.sign(dx)*mx)/dx:1,dz?(z+Math.sign(dz)*mz)/dz:1,dy>0?(high-from.y)/dy:1)
  if(lo<=hi)t=lo
 }
 return max(0,t)
}
// Se si guarda la postazione da vicino, allarga la spalla quanto basta a
// separare la silhouette dell’eroe da ciò che ha davanti. Non forza lo sguardo.
export function focusAmount(p,target,view){
 if(!target)return 0
 const x=target.x-p.x,z=target.z-p.z,d=Math.hypot(x,z)
 if(d<.05||d>=3.7)return 0
 const facing=(sin(view.yaw)*x-cos(view.yaw)*z)/d
 const blend=x=>{x=min(1,max(0,x));return x*x*(3-2*x)}
 return blend((3.7-d)/1.8)*blend((facing-.64)/.28)
}
export function shoulderPose(p,level,view,aspect,sneak,height,lastDistance=4,dt=1,attention=0){
 const {yaw,pitch}=view
 const side=min(.66,max(.27,aspect*.39))+attention*min(.43,aspect*.23)
 const len=(aspect<1?2.48:2.69)-attention*.57
 const s=sin(yaw),c=cos(yaw)
 const from={x:p.x,y:1.55-(sneak?.16:0),z:p.z}
 // Margine sotto la traversa più bassa (2,28 m).
 const offsetY=min(2.12-from.y,.33+(pitch-.175)*len)
 const back=len*cos(pitch)
 const dx=side*c-s*back,dz=side*s+c*back
 const to={x:p.x+dx,y:from.y+offsetY,z:p.z+dz}
 const free=castCamera(level,from,to,height)*len
 // Il braccio si accorcia subito, poi si distende gradualmente all'uscita.
 const distance=min(free,lastDistance+(free-lastDistance)*(1-Math.exp(-7*dt)))
 const k=distance/len
 return {x:p.x+dx*k,y:from.y+offsetY*k,z:p.z+dz*k,distance,
   yaw,pitch:pitch*(.73+.27*k),fov:aspect<1?72:Math.max(51,62-4*aspect),
   firstPerson:distance<.83}
}

// Sui camion il corridoio dietro alla scala è stretto. Cerca un angolo
// a tre quarti che includa l'intera salita, senza attraversare i veicoli.
export function climbPose(item,level,aspect,height){
 const pivot={x:item.x,z:item.z+.33}
 const views=[-1.42,1.42,-.9,.9,0]
 let best
 for(const yaw of views){
  const pose=shoulderPose(pivot,level,{yaw,pitch:.055},aspect,false,height)
  if(!best||pose.distance>best.distance)best=pose
  if(pose.distance>2.42)break
 }
 return {...best,pitch:-.017,fov:aspect<1?79:71}
}

export function lookControls(canvas,enabled,face,onTap){
 const view=startView(),keys=new Set()
 let drag=null,lastTap=0,consumed=null
 // Dopo pointerup, certi schermi touch inviano il click alla finestra
 // appena comparsa sotto il dito. Il successivo gesto volontario è libero.
 document.addEventListener('pointerdown',e=>{
  if(e.isPrimary||e.pointerId===consumed?.id)consumed=null
 },true)
 document.addEventListener('click',e=>{
  const tap=consumed
  if(!tap||!e.detail||e.timeStamp-tap.time>530)return
  if(e.pointerId>0?e.pointerId!==tap.id:Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>14)return
  consumed=null
  e.preventDefault()
  e.stopImmediatePropagation()
 },true)
 const cancel=()=>{drag=null;keys.clear()}
 canvas.addEventListener('pointerdown',e=>{
  if(!enabled()||drag||e.button!==0)return
  canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0}
 })
 canvas.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||!enabled())return
  const x=e.clientX,y=e.clientY
  const d=min(canvas.clientWidth,canvas.clientHeight)
  drag.moved+=Math.abs(x-drag.x)+Math.abs(y-drag.y)
  updateView(view,(x-drag.x)*PI/(d*.6),(y-drag.y)*1.45/d)
  drag.x=x;drag.y=y
 })
 const lift=e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(e.type==='pointerup'&&drag.moved<6&&enabled()){
   if(onTap?.(e.clientX,e.clientY)){
    if(e.pointerType!=='mouse')consumed={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp}
    lastTap=0;drag=null;return
   }
   if(lastTap&&e.timeStamp-lastTap<340){Object.assign(view,startView(),{yaw:PI-face()});lastTap=0}
   else lastTap=e.timeStamp
  }else lastTap=0
  drag=null
 }
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(evt,lift)
 addEventListener('keydown',e=>{if(enabled())keys.add(e.code)})
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',cancel)
 function update(dt){
  const h=Number(keys.has('KeyL'))-Number(keys.has('KeyJ'))
  const v=Number(keys.has('KeyK'))-Number(keys.has('KeyI'))
  if(h||v)updateView(view,h*dt*2.35,v*dt*1.25)
 }
 return {view,update,cancel,reset(){cancel();lastTap=0;Object.assign(view,startView())}}
}
