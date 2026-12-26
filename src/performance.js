// The renderer owns the animation loop, canvas and resize hooks. The caller
// supplies elapsed seconds and decides which frames are active gameplay.
const scales=[1,.89,.78,.7]
const eps=1e-7
const modeFor=value=>value==='quality'||value==='performance'?value:'auto'
const initialStep=mode=>mode==='performance'?scales.length-1:0

export function displayBudget(initial='auto'){
 let mode=modeFor(initial),step=initialStep(mode)
 let settling=1.6,elapsed=0,frames=0,slowFrames=0,slowWindows=0,fastSpan=0,fastTime=0
 let running=0,boostedAt=-Infinity
 const retryAt=scales.map(()=>0),failures=scales.map(()=>0)

 function resetWindow(delay){
  settling=delay
  elapsed=frames=slowFrames=slowWindows=fastSpan=fastTime=0
 }

 function setMode(value){
  const next=modeFor(value)
  if(next===mode)return false
  const previous=step
  mode=next
  step=initialStep(mode)
  boostedAt=-Infinity
  retryAt.fill(0);failures.fill(0)
  resetWindow(1.6)
  return previous!==step
 }

 function sample(dt,active=true){
  if(mode!=='auto')return false
  // A paused menu, a resumed tab or a discontinuity invalidates the
  // observation, never the level already earned by a slow device.
  if(!active||!Number.isFinite(dt)||dt<=0||dt>.25){
   resetWindow(1.6)
   return false
  }
  running+=dt
  if(settling>eps){settling-=dt;return false}
  elapsed+=dt
  frames++
  if(dt>1/28)slowFrames++
  if(dt*50<1-eps)fastSpan+=dt
  if(elapsed+eps<1)return false

  const slow=frames+eps<elapsed*28&&slowFrames>=2
  const fast=frames>elapsed*50+eps
  slowWindows=slow?slowWindows+1:0
  // Credit actual fast frames only. A window that mixes two frame
  // rates must not grant an early upgrade just as the device slows down.
  fastTime=fast?fastTime+fastSpan:0
  elapsed=frames=slowFrames=fastSpan=0

  if(slowWindows>=2&&step<scales.length-1){
   // A level that immediately failed its recovery must not be retried
   // every few seconds. Block only this level, never the lower ones.
   if(running-boostedAt<10){
    retryAt[step]=running+30*2**Math.min(2,failures[step]++)
   }else{
    retryAt[step]=failures[step]=0
   }
   boostedAt=-Infinity
   step++
  }else if(step>0&&dt*50<1-eps&&fastTime+eps>=5&&running>=retryAt[step-1]){
   boostedAt=running
   step--
  }else return false

  // Exclude the render-target reallocations following a ratio change.
  resetWindow(.8)
  return true
 }

 function ratio(dpr,width,height){
  const density=Number.isFinite(dpr)&&dpr>0?dpr:1
  const edge=Math.max(width,height,1)
  return Math.min(density,1.7,1670/edge)*scales[step]
 }
 return {sample,setMode,ratio,get lightweight(){return step>=2}}
}

// Actors have many separate rigid parts. Cache the original casters, not
// every mesh: the contact disc and transparent decorations never cast.
const shadowCache=new WeakMap()
export function actorShadows(actor,distance,low){
 let entry=shadowCache.get(actor)
 const beyondLimit=entry?.far?distance>10:distance>=12
 const far=!!low&&Number.isFinite(distance)&&beyondLimit
 if(far===(entry?.far??false))return
 if(!entry){
  const casters=[]
  actor.traverse(o=>{if(o.isMesh&&o.castShadow)casters.push(o)})
  entry={casters,far:false}
  shadowCache.set(actor,entry)
 }
 entry.far=far
 for(const mesh of entry.casters)mesh.castShadow=!entry.far
}
