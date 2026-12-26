// Legge il target della partita prima della grana. Solo i pixel con alfa
// zero appartengono interamente al mare. Nessun render aggiuntivo per i dati.
export function motion({game,view,gl,draw,aspect,low,renderer},[x,z,tx,tz,pitch,t,zoom=0]){
 const yaw=Math.atan2(tx-x,z-tz),setTarget=renderer.setRenderTarget
 let film
 renderer.setRenderTarget=function(target,...rest){
  if(target?.depthTexture&&target.isWebGLRenderTarget)film=target
  return setTarget.call(this,target,...rest)
 }
 const frame=j=>{
  const now=game.s.time=t+j/30
  const shot=view(aspect,now,game,false,0,{yaw,pitch},low,zoom)
  draw(shot,t,.76)
  return shot
 }
 try{
  const {scene,camera}=frame(0)
  const {width:w,height:h}=film
  const pixels=new Uint8Array(4*w*h),gamma=Uint8Array.from({length:256},(_,i)=>255*(i/255)**.4545)
  let previous=new Int16Array(w*h),current=new Int16Array(w*h)
  const moon=scene.getObjectByName('Mare dalla coperta').material.uniforms.moon.value.clone()
  moon.y*=-1
  const forward=moon.dot(camera.getWorldDirection(moon.clone()))>0
  const center=.5+.5*moon.multiplyScalar(40).add(camera.position).project(camera).x
  const hist=new Uint32Array(256),levels=[],cost=Array(25).fill(0),samples=Array(25).fill(0)
  let eligible=0,sum=0,large=0,energy=0,offset=0,edges=0,total=0
  for(let j=0;j<=30;j++){
   if(j)frame(j)
   renderer.readRenderTargetPixels(film,0,0,w,h,pixels)
   let count=0,mean=0
   current.fill(-1)
   for(let y=1;y<h;y+=2)for(let x=0;x<w;x++){
    const i=y*w+x,p=4*i
    if(pixels[p+3]){
     if(pixels[p+3]<255)edges++
     continue
    }
    const lum=current[i]=(.21*gamma[pixels[p]]+.72*gamma[pixels[p+1]]+.07*gamma[pixels[p+2]])|0
    count++;mean+=lum
    const light=pixels[p]<96?0:Math.max(0,pixels[p]-pixels[p+2]-18)
    energy+=light;offset+=x*light
    if(j&&previous[i]>=0){
     const delta=Math.abs(lum-previous[i])
     hist[delta]++;eligible++;sum+=delta
     if(delta>=80)large++
     if(y>.28*h&&y<.49*h&&x>12&&x<w-12&&x%8===0){
      for(let k=-12;k<=12;k++)if(previous[i-k]>=0){
       cost[k+12]+=Math.abs(lum-previous[i-k])
       samples[k+12]++
      }
     }
    }
   }
   total+=count
   if(count)levels.push(mean/count)
   const tmp=previous;previous=current;current=tmp
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('Errore WebGL nel confronto temporale')
  const round=v=>Math.round(v*10000)/10000
  const score=cost.map((c,i)=>samples[i]?c/samples[i]:Infinity)
  const best=Math.min(...score)
  let n=0,p99=0
  for(;p99<255;p99++){n+=hist[p99];if(n>.99*eligible)break}
  return {waterPercent:round(total*200/(w*h*31)),partialAlpha:Math.round(edges*2/31),samples:eligible,
   meanLuma:levels.length?round(levels.reduce((a,b)=>a+b)/levels.length):null,
   meanChange:eligible?round(sum/eligible):null,p99Change:eligible?p99:null,
   over80Percent:eligible?round(large*100/eligible):null,
   bestShiftPx:Number.isFinite(best)?score.indexOf(best)-12:null,
   goldenCenter:energy?round(offset/(w*energy)):null,moonReflectionX:forward?round(center):null}
 }finally{
  renderer.setRenderTarget=setTarget
 }
}
