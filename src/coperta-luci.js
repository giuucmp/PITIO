import * as T from 'three'
import {shipPosition} from './lighting.js'
import {darkRooms} from './world.js'

// Stesse misure per i corpi illuminanti, il loro riflesso e il tappeto.
const sides=[-1,1]
export const railLamps=[-51,-24,0,24,51]
export const cabinRugs=[[0,0,10,8],...sides.flatMap(s=>[
 [s*20,-.5,15.8,11],[s*34,-.5,13,13.4],[s*48,-2.9,13.7,13.7]
])]
export const ceilingRows=i=>i===0?[-8,0,8]:[-5,4.5]
export const ceilingColumns=Array.from({length:15},(_,j)=>(j-7)*7.5)

// Un texel ogni 16,7 cm. R e G raccolgono le lampade ambrate e fredde,
// B è l'impronta del diffusore, A distingue moquette e superfici lucide.
// La carta resta solidale alla nave e si costruisce una volta per ponte.
export function lampField(i,{w,d}){
 const rate=6,W=w*rate,H=d*rate
 const bytes=new Uint8ClampedArray(W*H*4)
 for(let row=0;row<H;row++)for(let col=0;col<W;col++){
  const x=col/rate,z=row/rate-d/2
  const timber=i===0||(i===2&&Math.abs(z)>7.36)
  bytes[(col+W*row)*4+3]=timber?74:255*(.53+.19*Math.sin(1.7*x-.86*z)+.14*Math.sin(4.5*z+x*.82)+.17*Math.cos(3.2*x+2.7*z))
 }
 function paint(x,z,rx,rz,r,g,b){
  const u=(x+w*.5)*rate-.5,v=(z+d*.5)*rate-.5
  const dx=rx*rate,dz=rz*rate
  for(let y=Math.max(0,Math.ceil(v-dz));y<=v+dz&&y<H;y++){
   for(let p=Math.max(0,Math.ceil(u-dx));p<=u+dx&&p<W;p++){
    const n=(p+W*y)*4
    if(r===-1){bytes[n+3]=0;continue}
    const f=1-((u-p)/dx)**2-((v-y)/dz)**2
    if(f<=0)continue
    const a=255*f*f
    bytes[n]+=r*a;bytes[n+1]+=g*a;bytes[n+2]+=b*a
   }
  }
 }
 function lamp(x,z,radius,amber,cyan,rx,rz){
  paint(x,z,radius*(rx>rz?1.12:1),radius,amber,cyan,0)
  paint(x,z,rx,rz,.17*amber,.17*cyan,1)
 }
 if(i===0){
  for(const [x,z,a,b] of cabinRugs)paint(x,z,a/2,b/2,-1)
  for(const s of sides){
   paint(s*7.58,0,2.42,12,-1)
   lamp(0,s*.85,3.8,.74,0,2.25,.78)
   for(const t of sides){
    lamp(s*4.82,t*2.35,1.53,1.02,0,.39,.45)
    lamp(s*50+t*2.36,-3,3.13,.91,0,.53,.53)
   }
  }
  lamp(-.996,-2.598,1.53,.99,0,.4,.4)
  lamp(3.55,-3.76,1.61,0,.8,.65,.36)
  for(const s of sides)for(const t of sides){
   lamp(s*55.83,t*3.598,1.82,.76,0,.36,.78)
   lamp(s*18+t*2.39,4.76,1.64,.81,0,.83,.31)
  }
 }else if(i===1){
  for(const s of sides){
   lamp(-55.72,-6.021+s*3.806,1.644,1,0,.32,.49)
   lamp(s*1.351,-11.73,1.49,.87,0,.38,.32)
  }
  lamp(-55.69,-6.021,3.98,.83,.1,.521,1.945)
 }else if(i===2){
  for(const s of sides){
   for(const x of railLamps)lamp(x,s*(d/2-.14),4.63,.93,.025,.59,.65)
   for(const t of sides){
    lamp(s*5,t*2.24,3.81,s<0?1:.08,s>0?.96:.045,.48,.61)
    lamp(s*42,t*4.94,3.88,.97,0,.78,.42)
   }
   lamp(w*.5-.48,-4.6+s*2.08,4.45,.7,.41,.42,1.05)
  }
  lamp(-w*.5+.1,-1.82,4.21,.83,0,.74,.74)
 }
 if(i<2){
  for(const z of ceilingRows(i))for(const x of ceilingColumns){
   if(i===0&&x===0&&z===0)continue
   lamp(x,z,i?4.8:4.5,i?0:.75,i?.87:0,1.83,.57)
  }
  for(let x=-51;x<56;x+=6)for(const s of sides){
   lamp(x,s*(d/2-.15),3.49,i?0:1,i?1:0,1.48,.37)
  }
  for(const room of darkRooms){
   if(room.level!==i)continue
   for(const gate of room.doors){
    const side=gate.angle!==0
    lamp(gate.x,gate.z,2.51,.91,0,side?.38:1.689,side?1.689:.38)
   }
  }
 }
 const texture=new T.DataTexture(new Uint8Array(bytes.buffer),W,H)
 texture.magFilter=texture.minFilter=T.LinearFilter
 texture.needsUpdate=true
 return texture
}

// Quattro finiture ripetibili in un solo campione. Una trama fine diversa
// dalle macchie e dai giunti già dipinti sulla pianta intera del ponte.
let details
function closeUp(){
 if(details)return details
 let seed=552815
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const n=256,a=new Uint8ClampedArray(n*n*4),pi=Math.PI
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  const j=(x+z*n)*4,u=x*2*pi/n,v=z*2*pi/n
  const wave=Math.sin(6*v+Math.sin(u)*.86)+.5*Math.cos(v*17+2*u)
  const tooth=((x>>4)+(z>>4))%2?1:-1
  const dx=(x%16)-7.5,dy=(z%16)-7.5
  const relief=dx*dx+dy*dy<49&&Math.abs(dx-tooth*dy)<3
  const thread=(x%4===0?1:-.33)+(z%4===0?-1:.33)
  const dust=(random()-.5)*68
  a[j]=128+15*wave+29*Math.cos(45*v+wave)+dust*.8
  a[j+1]=128+33*thread+22*Math.cos((x+z)*pi/8)+dust
  a[j+2]=128+15*wave+dust+(relief?(dy*tooth<dx?-73:84):0)
  a[j+3]=128+18*Math.sin(v*9+2*u+wave)+6*wave+dust
 }
 details=new T.DataTexture(new Uint8Array(a.buffer),n,n)
 details.wrapS=details.wrapT=T.RepeatWrapping
 details.generateMipmaps=true
 details.anisotropy=2
 details.magFilter=T.LinearFilter
 details.minFilter=T.LinearMipmapLinearFilter
 details.needsUpdate=true
 return details
}

const irradiance=`
 vec2 deckUv=.5+vShip.xz*deckScale.xy;
 vec4 lamps=texture2D(deckLight,deckUv);
 float night=1.-deckScale.w;
 vec3 pool=vec3(.53,.302,.111)*lamps.r+vec3(.146,.395,.5)*lamps.g;
 outgoingLight*=mix(vec3(1.),vec3(.73,.79,.88),night);
 outgoingLight+=pool*night*(diffuseColor.rgb+.016);
`
const reflection=`
 vec2 offset=(vShip.xz-cameraPosition.xz)*deckScale.z/max(.31,cameraPosition.y);
 float reach=1.-smoothstep(5.,15.,length(offset));
 vec4 relief=texture2D(deckDetails,vShip.xz*.61);
 vec2 mirror=deckUv+(offset+(relief.aa-.5)*vec2(.45,.22))*deckScale.xy;
 vec4 spot=texture2D(deckLight,mirror);
 vec2 inner=.5-abs(mirror-.5);
 float feather=smoothstep(0.,.022,min(inner.x,inner.y));
 vec3 tint=mix(vec3(1.,.51,.19),vec3(.41,.84,1.),smoothstep(.0,.4,spot.g-spot.r));
 float gloss=(.036*(spot.r+spot.g)+.24*spot.b)*feather*reach;
 float grazing=1.-max(0.,dot(normal,normalize(vViewPosition)));
 vec3 sky=vec3(.021,.044,.072)*grazing*grazing;
 float wear=.25+relief.a*1.35;
 outgoingLight*=.52+.96*deckPattern;
 outgoingLight+=lamps.a*wear*(night*gloss*tint+sky);
`
// Le piastre rimandano la luce all'angolo di specchio. Il punto d'incontro
// con il soffitto virtuale costa una lettura, senza ridisegnare la scena.
export function illuminate(group,i,level,floor){
 const uniforms={deckLight:{value:lampField(i,level)},deckScale:{value:new T.Vector4(1/level.w,1/level.d,[2.93,3.73,2.42][i],0)}}
 const pattern=['mix(relief.g,relief.r,smoothstep(.02,.25,lamps.a))','relief.b','mix(relief.b,relief.r,step(7.36,abs(vShip.z)))'][i]
 group.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.material.isMeshLambertMaterial)return
  const ground=mesh===floor
  const key=ground?'deck-floor-'+i:'deck-surface'
  mesh.material.customProgramCacheKey=()=>key
  mesh.material.onBeforeCompile=shader=>{
   shipPosition(shader)
   Object.assign(shader.uniforms,uniforms)
   if(ground)shader.uniforms.deckDetails={value:closeUp()}
   const decl='uniform sampler2D deckLight,deckDetails;\nuniform vec4 deckScale;\n'
   const finish=ground?reflection.replace('deckPattern',pattern):''
   shader.fragmentShader=decl+shader.fragmentShader.replace('#include <opaque_fragment>',
    irradiance+finish+'\n #include <opaque_fragment>')
  }
 })
 return day=>{uniforms.deckScale.value.w=day}
}
