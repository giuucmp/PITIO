import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {actor,models} from '../src/graphics.js'

// Usiamo il GLB distribuito e i vertici delle suole, misurati nello
// spazio di gioco. Le immagini si decodificano nella prova in Edge.
const bytes=await readFile(process.env.PITIO_CAST_GLB||new URL('../public/models/cast.glb',import.meta.url))
const loader=new GLTFLoader().register(()=>({name:'test',loadTexture:async()=>new T.Texture()}))
const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
for(const m of scene.children)models[m.name]=m
const point=new T.Vector3(),rotation=new T.Quaternion()
export const heroes=['barbara','giuseppe','miky','kate']

function sole(foot){
 const vertices=foot.geometry.attributes.position
 let height=Infinity
 for(let i=0;i<vertices.count;i++){
  point.fromBufferAttribute(vertices,i).applyMatrix4(foot.matrixWorld)
  height=Math.min(height,point.y)
 }
 const up=point.set(0,1,0).applyQuaternion(foot.getWorldQuaternion(rotation)).y
 const {x,z}=foot.getWorldPosition(point)
 return {x,z,height,planted:height<.0011&&up>.99999999}
}

export function performer(id){
 const person=actor(new T.Scene(),id,0,0)
 const joint=part=>person.getObjectByName(id+'_'+part)
 const feet=['piedeL','piedeR',...(id==='cane'?['zampaL','zampaR']:[])].map(joint)
 const hips=person.children[0]
 let last
 function frame(t,speed=0,yaw=0,sneak=false,fx=0,facing=yaw){
  const dt=t-(last?.t??t)
  person.position.x+=speed*Math.sin(yaw)*dt
  person.position.z+=speed*Math.cos(yaw)*dt
  person.rotation.y=facing
  person.pose(t,speed>0,fx,sneak)
  person.updateMatrixWorld(true)
  const shoes=feet.map(sole)
  const slip=shoes.map(({x,z,planted},i)=>{
   const prior=last?.shoes[i]
   return planted&&prior?.planted?Math.hypot(x-prior.x,z-prior.z):0
  })
  return last={t,shoes,slip:Math.max(...slip),sway:hips.position.x,level:hips.position.y}
 }
 return {frame,person,joint}
}
