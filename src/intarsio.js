import * as T from 'three'
import {add} from './graphics.js'

// Modello dell'intarsio fotografato fra via Roma e la fontana. Il disco e le
// punte sono triangoli nello stesso lotto del pavimento. Non sfocano quando
// la fotografia è scattata a mezzo metro dalle lastre.
export const windRose={x:.522,z:6.519}
// Un'unica mappa per le venature, ripetibile sui quattro bordi. Le scale
// più corte rompono le altre in schegge e piccole inclusioni di calcite.
// La calcoliamo all'ingresso del livello, mai nel ciclo di animazione.
export function limestone(ctx,n,random){
 const buffer=ctx.createImageData(n,n),a=buffer.data
 const lut=Float32Array.from({length:256*256},()=>random()-.5)
 const mix=(l,r,t)=>l+(r-l)*t
 const noise=(x,y,k)=>{
  const u=x*k,v=y*k,j=Math.floor(u),i=Math.floor(v)
  let dx=u-j,dy=v-i
  dx*=dx*(3-2*dx);dy*=dy*(3-2*dy)
  const l=j&(k-1),r=(j+1)&(k-1),h=(i&(k-1))*256,b=((i+1)&(k-1))*256
  return mix(mix(lut[h+l],lut[h+r],dx),mix(lut[b+l],lut[b+r],dx),dy)
 }
 for(let row=0;row<n;row++)for(let col=0;col<n;col++){
  const u=col/n,v=row/n,i=(row*n+col)*4
  const d=noise(u,v,8)+.46*noise(v,u,16)+.34*noise(u,v,32)
  const x=u+d*.072,y=v+.05*noise(v,u,16)
  const dust=noise(x,y,128)*.72+noise(x,y,64)*.67+(random()-.5)*.49
  const bed=noise(x,y,4)+noise(x,y,16)*.57+d*.32
  const vein=Math.max(0,1-Math.abs(bed*9+d+dust*.57))
  const f=226+bed*36+dust*33+vein*19+(random()<.009?-68:0)
  a[i]=f+1
  a[i+1]=f-1-bed*6
  a[i+2]=f-3-bed*12+vein*5
  a[i+3]=255
 }
 ctx.putImageData(buffer,0,0)
}

// La mappa dei giunti e delle ombre copre tutta la piazza. Un secondo
// campione locale mantiene nitida la pietra anche all'altezza del mosaico.
export function polish(floor,detail){
 floor.onBeforeCompile=shader=>{
  shader.uniforms.pietra={value:detail}
  shader.fragmentShader='uniform sampler2D pietra;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`#include <map_fragment>
     vec2 ground=(vMapUv-.5)*vec2(25.9,-50.3);
     float path=1.-smoothstep(3.96,4.22,abs(ground.x-.61));
     vec3 stone=texture2D(pietra,ground*.58).rgb;
     diffuseColor.rgb*=mix(vec3(1.),.24+stone*1.04,.43+.57*path);
   `)
   .replace('#include <opaque_fragment>',`
     float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
     float sheen=grazing*grazing*grazing*path;
     outgoingLight+=vec3(.09,.117,.148)*sheen*max(0.,stone.g-.39);
     #include <opaque_fragment>
   `)
 }
}
export function inlay(group){
 const rgb=[],xyz=[],c=new T.Color(),origin=[0,0]
 const point=(angle,r)=>[r*Math.sin(angle),-r*Math.cos(angle)]
 const triangle=(a,b,d,color,y)=>{
  c.setHex(color)
  for(const [x,z] of [a,b,d]){
   xyz.push(windRose.x+x,y,windRose.z+z)
   rgb.push(c.r,c.g,c.b)
  }
 }
 for(let i=0;i<80;i++){
  const a=i*Math.PI/40,b=(i+1)*Math.PI/40
  const p=point(a,.782),q=point(b,.782),r=point(a,.789),s=point(b,.789)
  triangle(p,s,q,0xbaa890,.003)
  triangle(p,r,s,0xb6a08b,.003)
 }
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4-.074,b=point(a,i%2?.715:i%4?.621:.56)
  const left=point(a-Math.PI/8,.25),right=point(a+Math.PI/8,.25)
  triangle(origin,b,left,0xa4746b,.006)
  triangle(origin,right,b,0x4b5871,.006)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.computeVertexNormals()
 add(group,new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true})))
}
