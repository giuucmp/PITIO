import {Vector3} from 'three'

// Il dito ha bisogno di un bersaglio più grande di uno sprite lontano.
// Se due aree si intersecano prevale comunque il centro più vicino al tocco.
export function hitObject(points,x,y){
 let chosen=null,best=Infinity
 for(const item of points){
  if(item.z<=0)continue
  const gap=Math.hypot(item.x-x,item.y-y)
  if(gap<=item.r&&gap<best){chosen=item;best=gap}
 }
 return chosen
}
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi))
export function fitPoint(hit,others,hero,w,h){
 const wide=w>=h,space=hit.r+3
 const l=wide?Math.min(.38*w,205):space+14
 const r=wide?w-l:w-space-14
 const b=wide?h-104:Math.min(.70*h,.97*h-(h<540?171:201)-space)
 let x=clamp(hit.x,l,r)
 let y=clamp(hit.y,wide?Math.max(h*.275,76):Math.max(207,h*.33),b)
 // Su touch un pulsante può catturare anche il contatto appena fuori dal
 // bordo. Mantieni una fascia libera a destra dell’indizio e sopra la mano.
 if(wide&&y<Math.min(.46*h,183))x=Math.max(x,Math.min(.385*w,254))
 if(hero&&y>=hero.top-space&&Math.abs(x-hero.x)<hero.r+space){
  const edge=hero.x+hero.r+space
  x=edge<=r?edge:Math.max(l,hero.x-hero.r-space)
 }
 for(const other of others){
  const gap=hit.r+other.r+5
  if(Math.hypot(x-other.x,y-other.y)>=gap)continue
  if(other.x+gap<=r)x=other.x+gap
  else if(other.x-gap>=l)x=other.x-gap
  else y=other.y+gap<=b?other.y+gap:other.y-gap
 }
 return {x,y,r:hit.r}
}

export function touchTargets(camera){
 const items=[],projected=new Vector3()
 function reset(){
  for(const i of items)i.mark.position.copy(i.original)
  items.length=0
 }
 function add(mark,id){
  if(mark?.visible)items.push({mark,id,original:mark.position.clone()})
 }
 function targets(width,height,placing=false){
  const hits=[]
  for(const {id,mark} of items){
   const buyer=mark.parent?.buyer
   if(!mark.visible||mark.parent?.visible===false||buyer?.visible===false)continue
   mark.getWorldPosition(projected)
   const depth=projected.applyMatrix4(camera.matrixWorldInverse).z
   if(depth>=0)continue
   projected.applyMatrix4(camera.projectionMatrix)
   if(Math.abs(projected.z)>1)continue
   const span=-2*depth*Math.tan(camera.fov*Math.PI/360)
   const r=Math.max(23,mark.scale.y*height/span*.54)
   // Conta anche il bordo del simbolo visibile sulla scala, non solo il centro.
   // Il collaudo del tocco invece usa la posizione finale dentro il quadro.
   const border=placing?r:0
   if((Math.abs(projected.x)-1)*width>2*border||(Math.abs(projected.y)-1)*height>2*border)continue
   const hit={id,x:(projected.x+1)*width*.5,y:(1-projected.y)*height*.5,r,z:-depth}
   // Il layout sposta la punta. Per il tocco conta il centro del cartello
   // disegnato, che vicino ai bordi può distare anche mezza scritta.
   if(buyer&&!placing){
    hit.w=mark.scale.x*height/span
    hit.h=mark.scale.y*height/span
    hit.x+=(.5-mark.center.x)*hit.w
    hit.y+=(mark.center.y-.5)*hit.h
   }
   hits.push(hit)
  }
  return hits
 }
 function layout(p,pose,sneak){
  if(!items.length)return
  const w=globalThis.innerWidth||800,h=globalThis.innerHeight||450
  const head=projected.set(p.x,sneak?1.67:1.88,p.z).project(camera)
  const divisor=2*Math.tan(camera.fov*Math.PI/360)*Math.max(1,pose.distance)
  const hero=pose.firstPerson?null:{x:(head.x+1)*w*.5,top:(1-head.y)*h*.5,r:.26*h/divisor}
  const placed=[]
  for(const hit of targets(w,h,true)){
   const mark=items.find(v=>v.id===hit.id).mark
   const spot=fitPoint(hit,placed,hero,w,h)
   placed.push(spot)
   if(spot.x===hit.x&&spot.y===hit.y)continue
   mark.getWorldPosition(projected).project(camera)
   projected.set(2*spot.x/w-1,1-2*spot.y/h,projected.z).unproject(camera)
   mark.position.copy(mark.parent.worldToLocal(projected))
  }
 }
 function at(x,y,w,h){
  const hits=targets(w,h)
  const direct=hitObject(hits,x,y)
  if(direct)return direct.id
  // Solo per i clienti raggiungibili. Le due zone restano separate per
  // lasciare libero lo spazio fra cartello e piedi e gli altri oggetti.
  for(const hit of hits){
   if(!hit.w)continue
   if(Math.abs(x-hit.x)<=hit.w*.5+.5&&Math.abs(y-hit.y)<=hit.h*.5+.5)return hit.id
   const {mark}=items.find(i=>i.id===hit.id)
   mark.parent.buyer.getWorldPosition(projected).project(camera)
   if(Math.abs(projected.x)>1||Math.abs(projected.y)>1||Math.abs(projected.z)>1)continue
   if(Math.hypot((projected.x+1)*w*.5-x,(1-projected.y)*h*.5-y)<=23)return hit.id
  }
 }
 return {add,reset,layout,targets,at}
}

// L'oggetto può essere raggiungibile anche quando si guarda altrove.
// In questo caso il pulsante d'azione indica da che parte voltarsi.
export function offscreenHeading(g,view,visible){
 const p=g.player
 if(g.s.hidden||p.held||g.closestHeld?.())return null
 const h=g.storyHint,a=h?.ready?{id:'story',...h.target}:g.near()
 if(!a||visible.some(i=>i.id===a.id))return null
 const dx=a.x-p.x,dz=a.z-p.z
 if(dx*dx+dz*dz<.2)return null
 const angle=Math.atan2(dx,-dz)-view.yaw
 const turn=Math.atan2(Math.sin(angle),Math.cos(angle))
 return Math.abs(turn)<.42?null:turn
}

