import * as T from 'three'
import {actor} from './graphics.js'
import {actorShadows} from './performance.js'
import {BUS_ARRIVAL,BUS_STOP} from './bus.js'

// Coordinate delle porte di autobus.py. Lo spazio fra la fiancata e
// il marciapiede è di 28 cm, con un primo gradino a 18 cm da terra.
const front=BUS_STOP.x+3.629,rear=BUS_STOP.x-.71,door=BUS_STOP.z+1.15
const start=BUS_ARRIVAL-34,end=BUS_ARRIVAL+36

// Percorso a passo costante. Entrambi girano dietro le case degli artigiani,
// attraversano dopo il passaggio del bus e salgono sul marciapiede laterale.
// Il secondo percorre la curva al contrario a partire dall'uscita centrale.
function walk(id,speed,boarding){
 const route=[
  [-4.3,-.17,-48.3],[-10.42,-.17,-47.48],[-12.12,-.17,-45.87],
  [-12.29,-.17,-37.4],[-12.74,-.17,-33.5],[-13.58,-.17,-27.47],[-13.65,-.17,-27],
  [-13.66,-.04,-26.59],[-13.38,-.04,-25.83],[-12.98,-.02,-25.16],
  [-12.43,0,-24.65],[-11.46,0,-24.45],[-10.24,0,-24.45]
 ]
 if(boarding)route.push(
  [-8.59,0,-24.46],[-7.18,0,-24.56],[-5.7,0,-24.42],[-5.09,0,-24.11],
  [-4.7,0,-24.06],[front-.075,0,-24.21],[front,0,-24.49],[front,.012,-24.755],[front,.187,-25.22]
 )
 else route.push(
  [-9.66,0,-24.51],[-9.22,.013,-24.84],[rear-.15,.188,-25.22]
 )
 const x=boarding?front:rear,sign=boarding?-1:1,step=route.length
 route.push([x,.28,door],[x,.32,door-.49],[x+.25*sign,.32,door-.89],
  [x+.88*sign,.32,door-1.02],[x+1.67*sign,.32,door-1.02])
 const curve=new T.CatmullRomCurve3(route.map(p=>new T.Vector3(...p)))
 curve.arcLengthDivisions=(route.length-1)*64
 const lengths=curve.getLengths()
 return {id,speed,boarding,curve,x,length:lengths.at(-1),step:lengths[step*64],wait:lengths[(step-4)*64]}
}

// Il GLB ha l'interno del bus dipinto su un pannello piano. Nel solo vano
// aperto conserviamo la prospettiva del passeggero dietro la soglia e ne
// riportiamo la profondità davanti al fondale. Restano visibili corrimano,
// montanti e tutti gli oggetti fra la porta e l'osservatore.
function passenger(parent,w,pos){
 const body=actor(parent,w.id,pos.x,pos.z)
 w.head=body.getObjectByName(w.id+'_testa')
 w.chest=body.getObjectByName(w.id+'_busto')
 w.feet=['L','R'].map(side=>body.getObjectByName(w.id+'_piede'+side))
 body.traverse(o=>{
  if(o.geometry?.type==='CircleGeometry')w.shadow=o
  if(!o.layers.mask||!o.material?.isMeshStandardMaterial)return
  const m=o.material=o.material.clone()
  m.customProgramCacheKey=()=>'piazza-porta'
  m.onBeforeCompile=shader=>{
   shader.uniforms.gate={value:new T.Vector2(w.x,door+.061)}
   const header='uniform vec2 gate; varying vec3 vGate;\n'
   shader.vertexShader=header+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vGate=(modelMatrix*vec4(transformed,1.)).xyz;
    float depth=gate.y-vGate.z;
    if(depth>0. && depth<2. && abs(vGate.x-gate.x)<2.4 && cameraPosition.z>gate.y){
     float ratio=(cameraPosition.z-gate.y+.029*depth)/(cameraPosition.z-vGate.z);
     vec4 portal=projectionMatrix*viewMatrix*vec4(mix(cameraPosition,vGate,ratio),1.);
     gl_Position.z=gl_Position.w*portal.z/portal.w;
    }`)
   shader.fragmentShader=header+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float depth=gate.y-vGate.z;
    if(depth>0. && depth<2. && abs(vGate.x-gate.x)<2.4 && cameraPosition.z>gate.y){
     vec3 hit=mix(cameraPosition,vGate,(cameraPosition.z-gate.y)/(cameraPosition.z-vGate.z));
     if(abs(hit.x-gate.x)>.39 || hit.y<.2 || hit.y>2.219 || abs(vGate.x-gate.x)>1.12)discard;
     outgoingLight=mix(outgoingLight,vec3(.006,.011,.017),smoothstep(.0,1.25,depth)*.97);
    }
    #include <opaque_fragment>`)
  }
 })
 return body
}

// Il passo comune appoggia i piedi sul piano. Vicino alla soglia flettiamo
// il ginocchio della sola scarpa sul gradino, conservando il suo assetto.
function stepUp(foot,box){
 foot.updateWorldMatrix(true,false)
 const {min}=box.copy(foot.geometry.boundingBox).applyMatrix4(foot.matrixWorld)
 const lift=Math.max(0,.222-min.y)*(1-T.MathUtils.smoothstep(min.z-door,.09,.28))
 if(!lift)return
 const shin=foot.parent,thigh=shin.parent
 const half=shin.rotation.x*.5
 const extra=Math.acos(Math.cos(half)-lift/.79)-half
 thigh.rotation.x-=extra
 shin.rotation.x+=extra*2
 foot.rotation.x-=extra
}

export function passeggeri(parent){
 parent.name='passeggeri'
 parent.visible=false
 let walkers
 const pos=new T.Vector3(),next=new T.Vector3(),prev=new T.Vector3(),sphere=new T.Sphere(new T.Vector3(),1.14)
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),sole=new T.Box3()
 return (time,camera,lightweight=false)=>{
  if(!(time>start&&time<end)){
   if(parent.children.length)parent.clear()
   parent.visible=false
   return
  }
  walkers??=[walk('civile5',1.32,true),walk('civile2',1.26,false)]
  if(camera){
   camera.updateWorldMatrix(true,false)
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  }
  const t=time-BUS_ARRIVAL
  for(const w of walkers){
   const {speed,curve,boarding,length}=w
   // Chi sale aspetta di fronte all'entrata durante la manovra. Le soglie
   // vengono attraversate circa 4,7 e 7,7 secondi dopo l'arrivo.
   const along=boarding?w.wait+speed*(Math.min(0,t+.55)+Math.max(0,t-6.75)):w.step-speed*(t-4.72)
   const u=along/length
   if(!(u>0&&u<1)){
    w.body?.removeFromParent()
    continue
   }
   curve.getPointAt(u,pos)
   pos.y=Math.max(pos.y,pos.z> -25.15&&pos.x> -11.9?0:-.17)
   sphere.center.copy(pos).y+=.91
   const distance=camera?camera.position.distanceTo(sphere.center):0
   if(camera&&(!frustum.intersectsSphere(sphere)||distance>70||
      Math.hypot(pos.x-camera.position.x,pos.z-camera.position.z)<.58)){
    w.body?.removeFromParent()
    continue
   }
   const body=w.body??=passenger(parent,w,pos)
   if(!body.parent)parent.add(body)
   const moving=!boarding||t<-.55||t>6.75
   curve.getPointAt(Math.max(0,u-.22/length),prev)
   curve.getPointAt(Math.min(1,u+.22/length),next).sub(prev).normalize()
   if(!boarding)next.negate()
   body.rotation.y=Math.atan2(next.x,next.z)
   const smooth=T.MathUtils.smoothstep
   if(!moving)body.rotation.y+=(Math.PI-body.rotation.y)*smooth(t,-.55,.18)*(1-smooth(t,6.2,6.75))
   body.position.copy(pos)
   w.shadow.visible=pos.y<.05
   actorShadows(body,distance,lightweight)
   // Le pose dei passanti lontani bastano a 15 fps. La posizione continua
   // ad avanzare a ogni fotogramma, anche sui telefoni meno potenti.
   const dt=time-w.last
   if(lightweight&&distance>14&&dt>=0&&dt<1/15)continue
   if(moving&&!(dt>=0&&dt<=.24)){
    // Dopo un caricamento o un taglio di camera inizializza la falcata
    // con un passo, evitando lo scatto da corsa del personaggio giocabile.
    body.position.addScaledVector(next,-.08*speed)
    body.pose(time-.08,false)
    body.position.copy(pos)
   }
   body.pose(time,moving)
   // Un'occhiata a chi scende e poi al gradino, prima di salire.
   if(boarding){
    const glance=smooth(t,3.8,4.52)*(1-smooth(t,5.51,6.14))
    w.chest.rotation.y+=.266*glance
    w.head.rotation.y+=.85*glance
   }
   const step=1-smooth(Math.abs(along-w.step),0,.87)
   w.head.rotation.x+=.22*step
   w.chest.rotation.x+=.076*step
   if(step)for(const foot of w.feet)stepUp(foot,sole)
   w.last=time
  }
  parent.visible=parent.children.length>0
 }
}
