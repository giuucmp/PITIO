// Inserto per il trailer. Richiede solo Three e actor già caricati.
// const take=mezzoBusto(T,actor,'barbara',{background:'#352144'})
// take.frame(secondiDallAttivazione,larghezza/altezza)
// renderer.render(take.scene,take.camera)
// Passa tempi negativi per la posa in attesa. Lo sfondo può essere null.
// Inquadratura dietro la spalla di Giuseppe con take.frame(t,aspect,'telefono').
export const istanti={barbara:1.75,giuseppe:1.46,miky:1.92,kate:.57}
const forms={
 barbara:{duration:16,y:1.238,span:.592,yaw:-.287,travel:.415,tilt:.098,half:.423,x:-.032,color:'#38223f'},
 giuseppe:{duration:24,y:1.344,span:.551,yaw:.319,travel:-.413,tilt:.076,half:.321,x:0,color:'#12374b'},
 miky:{duration:14,y:1.324,span:.588,yaw:-.268,travel:.391,tilt:.096,half:.464,x:-.01,color:'#44321e'},
 kate:{duration:22,y:1.205,span:.627,yaw:-.409,travel:.528,tilt:.204,half:.458,x:.053,color:'#123f37'}
}
export function mezzoBusto(T,actor,id,options={}){
 const cfg=forms[id]
 if(!cfg)throw Error('Interprete sconosciuto '+id)
 const {sin,cos,PI,max,min}=Math
 const clamp=v=>max(0,min(1,v))
 const ease=v=>v*v*(3-2*v)
 const scene=new T.Scene()
 const background=options.background===undefined?cfg.color:options.background
 scene.background=background==null?null:new T.Color(background)
 const body=actor(scene,id,0,0),camera=new T.OrthographicCamera(-1,1,1,-1,.1,32)
 const light=(color,power,x,y,z)=>{
  const o=new T.DirectionalLight(color,power)
  o.position.set(x,y,z);scene.add(o)
 }
 scene.add(new T.HemisphereLight(0xfffaf0,0xb0bbe0,1.63))
 light(0xffddbe,2.4,-3.3,4.7,4.4)
 light(0xbde5ff,3.06,3.2,3.9,-4.3)
 light(0xe4f0ff,.644,1,1.8,5.2)
 let previous=-Infinity
 const pose=t=>body.pose(20+t,false,t<0?0:max(0,cfg.duration-t))
 function frame(t,aspect=1,angle='volto'){
  if(!Number.isFinite(t)||!Number.isFinite(aspect)||aspect<=0)throw Error('Tempo o formato non valido')
  if(t<previous){pose(-1);previous=-Infinity}
  if(previous<0&&t>0)pose(0)
  // Se un taglio salta il lancio, conserva l'esatta posizione di uscita.
  if(id==='kate'&&previous<.599&&t>.599)pose(.5990001)
  pose(t);previous=t
  const u=ease(clamp((t+.3)/(options.duration??(id==='kate'?2.15:3.55))))
  const back=angle==='telefono'&&id==='giuseppe'
  const center=back?0:options.x??cfg.x
  const yaw=back?-PI-.671-.234*u:(options.yaw??cfg.yaw)+(options.travel??cfg.travel)*u
  const tilt=back?.658:options.tilt??cfg.tilt
  const neutral=(back?.434:options.span??cfg.span)*(1.037-.054*u)
  const span=max(neutral,(back?.236:options.half??cfg.half)/aspect)
  const y=back?1.498:(options.y??cfg.y)-.67*(span-neutral)
  camera.left=-span*aspect;camera.right=span*aspect
  camera.top=span;camera.bottom=-span
  camera.position.set(center+8*sin(yaw),y+8*tilt,8*cos(yaw))
  camera.lookAt(center,y,0)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  return {scene,camera,body}
 }
 return {scene,camera,body,frame}
}
