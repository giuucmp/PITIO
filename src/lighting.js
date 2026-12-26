import * as T from 'three'
import {add,bake,box,sign,PI,glow} from './graphics.js'
import {darkRooms} from './world.js'

// La luce ordinaria si interrompe alle paratie anche se la camera è fuori
// dalla stanza. Il contributo del faretto del telefono resta indipendente.
const zones=`
 uniform vec4 rooms[2];
 uniform vec2 safetyLamps[3];
 uniform float infrared;
 float insideRoom(vec4 r){
  vec2 borders=min(vShip.xz-r.xy,r.zw-vShip.xz);
  return smoothstep(-.18,.06,min(borders.x,borders.y));
 }
`
// La posizione della nave è comune a luce radente, vetri e paratie.
// Material.clone non copia gli hook di compilazione di Three.
export function shipPosition(shader){
 const decl='varying vec3 vShip;\n'
 if(shader.vertexShader.includes(decl))return
 shader.vertexShader=decl+shader.vertexShader.replace('#include <project_vertex>',
  '#include <project_vertex>\n vShip=(modelMatrix*vec4(transformed,1.)).xyz;')
 shader.fragmentShader=decl+shader.fragmentShader
}
const attenuation=`
 float unlit=max(insideRoom(rooms[0]),insideRoom(rooms[1]));
 if(unlit>0.){
  float spill=0.;
  for(int j=0;j<3;j++){
   vec2 d=vShip.xz-safetyLamps[j];
   float r=dot(d,d)+pow(abs(vShip.y-2.27),2.);
   spill+=.36/(.48+r*r);
  }
  vec3 emergency=vec3(.014,.032,.075)+vec3(1.,.18,.048)*spill;
  vec3 level=mix(emergency,vec3(.8,.87,1.),infrared);
  outgoingLight=mix(outgoingLight,outgoingLight*level+flashLight*(1.-level),unlit);
 }
`
function insertSpotSample(shader){
 const chunk=T.ShaderChunk.lights_fragment_begin
 const begin=chunk.indexOf('#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )')
 const end=chunk.indexOf('#pragma unroll_loop_end',begin)
 if(begin<0||end<0)throw Error('Manca il blocco shader della torcia')
 return shader.replace('#include <lights_fragment_begin>',
  chunk.slice(0,begin)+'\n vec3 beforeSpot=reflectedLight.directDiffuse;\n'+
  chunk.slice(begin,end)+'#pragma unroll_loop_end\n flashLight=reflectedLight.directDiffuse-beforeSpot;\n'+
  chunk.slice(end+'#pragma unroll_loop_end'.length))
}
export function darkLighting(){
 const uniforms={rooms:{value:[new T.Vector4(),new T.Vector4()]},
  safetyLamps:{value:[new T.Vector2(),new T.Vector2(),new T.Vector2()]},infrared:{value:0}}
 let last=-1
 const materials=new WeakMap()
 const setup=shader=>{
  Object.assign(shader.uniforms,uniforms)
  shipPosition(shader)
  const lit=shader.fragmentShader.includes('#include <lights_fragment_begin>')
  shader.fragmentShader=shader.fragmentShader.replace('void main() {',zones+'\nvoid main() {\n vec3 flashLight=vec3(0.);')
   .replace('#include <opaque_fragment>',attenuation+'\n #include <opaque_fragment>')
  if(lit)shader.fragmentShader=insertSpotSample(shader.fragmentShader)
 }
 function shade(group){
  group.traverse(o=>{
   if(!o.isMesh||o.material.transparent||o.material.isShaderMaterial||o.userData.safety)return
   const source=o.material
   if(!materials.has(source)){
    const copy=source.clone(),key=source.customProgramCacheKey()
    copy.onBeforeCompile=function(shader,renderer){
     source.onBeforeCompile.call(this,shader,renderer)
     setup(shader)
    }
    copy.customProgramCacheKey=()=>key+'-ship-grid-2'
    materials.set(source,copy)
   }
   o.material=materials.get(source)
  })
  return group
 }
 function update(index,thermal){
  uniforms.infrared.value=thermal?1:0
  if(index===last)return
  last=index
  const rooms=darkRooms.filter(r=>r.level===index),lamps=rooms.flatMap(r=>r.doors)
  uniforms.rooms.value.forEach((v,j)=>{
   const r=rooms[j]
   if(r)v.set(r.minX,r.minZ,r.maxX,r.maxZ)
   else v.set(1000,1000,1000,1000)
  })
  uniforms.safetyLamps.value.forEach((v,j)=>v.set(lamps[j]?.x??1000,lamps[j]?.z??1000))
 }
 return {shade,update}
}
export function emergencyDoors(g,index){
 for(const r of darkRooms.filter(r=>r.level===index))for(const d of r.doors){
  const frame=new T.Group()
  for(const s of [-1,1]){
   const x=d.w*.5*s
   box(frame,x,1.15,0,.19,2.3,.32,0x243546)
   // Lo smalto circonda il montante. I due fianchi non devono essere
   // complanari altrimenti le bande lampeggiano avvicinandosi al varco.
   for(let j=0;j<4;j++)box(frame,x,.3+j*.46,0,.201,.085,.336,0xea7835)
   box(frame,x,2.139,0,.216,.204,.355,0x697880)
   for(const z of [-.18,.18]){
    box(frame,x,1.29,z,.051,.23,.035,0xff783b,false)
    box(frame,x,.13,z,.098,.066,.035,0x62cbbb,false)
   }
  }
  const ceiling=index===0?3.2:4
  box(frame,0,(ceiling+2.28)/2,0,d.w+.22,ceiling-2.28,.32,0x243444)
  box(frame,0,ceiling-.133,0,d.w+.232,.076,.371,0x596971)
  if(index===1){
   box(frame,0,3.349,0,d.w-.315,.578,.356,0x0d1820)
   for(let j=-2;j<=2;j++)box(frame,0,3.349+j*.098,0,d.w-.384,.041,.403,0x718a93)
  }
  box(frame,0,2.29,0,d.w,.068,.36,0xf17a3b,false)
  for(const s of [-1,1]){
   for(const t of [-1,1])box(frame,t*(d.w*.5-.093),2.617,s*.173,.084,.307,.041,0xe27532)
   const text=sign(frame,(s>0?'USCITA':r.name.toUpperCase()),0,2.61,s*.18,1.88,.4,'#481c19','#ffb17a')
   if(s<0)text.rotation.y=PI
   glow(frame,0,2.28,s*.19,0xff481b,.74)
  }
  // Mantieni una cernita per porta. Spie e paratia si uniscono prima di
  // posare il telaio perché bake incorpora nelle facce la matrice corrente.
  bake(frame)
  add(g,frame,d.x,0,d.z)
  frame.rotation.y=d.angle
  frame.traverse(o=>{
   if(!o.isMesh)return
   o.userData.safety=true
   o.receiveShadow=true
   o.castShadow=!o.material.isMeshBasicMaterial
   if(!o.material.map)o.material.side=T.FrontSide
  })
 }
}
