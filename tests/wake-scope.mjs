// Verifica l'uso del canale alfa nel target condiviso da video.js.
import {cinema} from '../src/intro.js'
import {postcardPrinter,postcardCount} from '../src/postcards.js'

export async function scope({T,game,view,gl,draw,aspect,low,renderer}){
 const result={},setTarget=renderer.setRenderTarget
 let film,waiting
 renderer.setRenderTarget=function(next,...rest){
  const current=this.getRenderTarget()
  if(!next&&current?.depthTexture)film=current
  return setTarget.call(this,next,...rest)
 }
 T.DefaultLoadingManager.onStart=()=>{waiting=new Promise(done=>{T.DefaultLoadingManager.onLoad=done})}
 function check(name,shot,t,crt=.76){
  if(shot.scene.getObjectByName('Mare dalla coperta')?.visible)throw Error('Mare fuori coperta '+name)
  draw(shot,t,crt)
  const {width:w,height:h}=film,data=new Uint8Array(w*h*4)
  renderer.readRenderTargetPixels(film,0,0,w,h,data)
  let min=255
  for(let i=3;i<data.length;i+=4)min=Math.min(min,data[i])
  result[name]=min
  if(min<255)throw Error(name+' usa il canale alfa riservato al mare: '+min)
 }
 try{
  const movie=cinema()
  for(const [scene,t] of [['menu',1],['intro',1],['intro',13],['intro',58],['Linosa',4],['Lampedusa',4]]){
   const shot=movie(aspect,t,scene,t)
   if(waiting)await waiting
   check(scene+t,shot,t)
  }
  for(const [idx,x,z,t] of [[0,0,0,42],[1,0,6,440],[3,.5,4,2891]]){
   game.regroup(idx,x,z);game.s.time=t
   game.s.phase=idx===3?'market':'ship'
   const shot=view(aspect,t,game,false,0,{yaw:0,pitch:.16},low)
   if(waiting)await waiting
   check(['cabina','garage','','piazza'][idx],shot,t)
  }
  const image=document.createElement('img'),save=document.createElement('a')
  image.id='photo';save.id='takePhoto'
  image.hidden=save.hidden=true
  document.body.append(image,save)
  let n=0
  const printer=postcardPrinter(renderer,(...args)=>check('cartolina'+n,...args),view.square)
  for(;n<postcardCount;n++){
   await new Promise((resolve,reject)=>{
    image.onload=()=>resolve()
    image.onerror=()=>reject(Error('Errore nella cartolina '+n))
    printer.expose(n,game,.76)
   })
  }
  printer.clear();image.remove();save.remove()
  if(gl.getError()!==gl.NO_ERROR)throw Error('Errore WebGL negli ambienti')
  game.s.phase='ship';game.s.time=720
  game.regroup(2,8,-11)
  const frame=view(aspect,720,game,false,0,{yaw:0,pitch:0},low,1)
  // Una sovrapposizione con opacità continua sul mare consente di
  // misurare eventuali scalini della foschia da un pixel al successivo.
  const panel=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   transparent:true,depthTest:false,depthWrite:false,
   vertexShader:'varying float a;void main(){a=uv.x;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:'varying float a;void main(){gl_FragColor=vec4(.01,.02,.03,a);}'
  }))
  panel.frustumCulled=false;panel.renderOrder=999
  frame.scene.add(panel)
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
  const y=Math.round(h*.5*(1.-4.3/(50*Math.tan(frame.camera.fov*Math.PI/360))))
  function line(mist){
   draw({...frame,mist},720,0)
   const row=new Uint8Array(4*w)
   gl.readPixels(0,y,w,1,gl.RGBA,gl.UNSIGNED_BYTE,row)
   return Array.from({length:26},(_,i)=>row[4*(i+Math.floor(w/2)-13)+1])
  }
  const a=line(0),b=line(frame.mist)
  const delta=a.map((v,i)=>b[i]-v)
  result.overlay=delta
  result.maxStep=Math.max(...delta.slice(1).map((v,i)=>Math.abs(v-delta[i])))
  panel.removeFromParent()
  panel.geometry.dispose();panel.material.dispose()
  // Il cielo deve iniziare alla metà esatta del fotogramma, anche fra
  // due settori della griglia e a entrambi gli estremi del ponte.
  const w2=240,h2=120,pixels=new Uint8Array(w2*h2*4)
  const ocean=new T.Scene(),eye=frame.camera.clone(),probe=new T.WebGLRenderTarget(w2,h2)
  ocean.background=new T.Color(0)
  const sea=frame.scene.getObjectByName('Mare dalla coperta'),copy=sea.clone()
  ocean.add(copy)
  renderer.setRenderTarget(probe)
  result.turns=0
  try{
   for(const lite of [false,true])for(const x of [-53,53])for(let i=0;i<24;i++){
    eye.position.set(x,1.8,Math.sign(x)*11)
    eye.rotation.set(0,i*Math.PI/12+.014,0)
    sea.update(720,0,sea.material.uniforms.moon.value,lite,eye)
    copy.position.copy(sea.position)
    renderer.render(ocean,eye)
    renderer.readRenderTargetPixels(probe,0,0,w2,h2,pixels)
    for(let k=0;k<w2*h2;k++){
     if(pixels[k*4+3]!== (k<w2*h2/2?0:255))throw Error('Orizzonte discontinuo alla rotazione '+i)
    }
    result.turns++
   }
  }finally{
   renderer.setRenderTarget(null)
   probe.dispose()
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('Errore WebGL alla rotazione')
  return result
 }finally{
  renderer.setRenderTarget=setTarget
  T.DefaultLoadingManager.onStart=undefined
  T.DefaultLoadingManager.onLoad=undefined
 }
}
