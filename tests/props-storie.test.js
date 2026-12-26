import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Box3, Matrix4, Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OBB} from 'three/addons/math/OBB.js'
import {episodes} from '../src/stories.js'
import {levels} from '../src/world.js'

const heights={
 st_bagRed:.85, st_bagBlue:.85, st_bagGreen:.85, st_dress:1.65,
 st_radio:1, st_aerial:1.55, st_meter:1.05,
 st_mixer:1, st_fuses:1.24, st_amp:1.47,
 st_food:1, st_bell:1, st_ice:.65,
}

const file=await readFile(new URL('../public/models/storie.glb',import.meta.url))
const {scene,parser}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')

test('Storie • tredici modelli indipendenti, centrati e appoggiati sul ponte',()=>{
 assert(file.length<=1024*1024,'Il pacchetto delle storie supera 1 MiB')
 const {json}=parser
 assert.equal(json.materials.length,1)
 assert.equal(json.images?.length??0,0)
 assert.equal(json.nodes.length,Object.keys(heights).length)
 assert.deepEqual(scene.children.map(o=>o.name).sort(),Object.keys(heights).sort())
 const counts=[]
 for(const root of scene.children){
  const key=root.name, o=root.clone()
  assert(o.isMesh&&!o.children.length&&o.geometry===root.geometry,key)
  assert(o.matrix.equals(new Matrix4()),key+' ha una trasformazione locale')
  const box=new Box3().setFromObject(o,true), size=box.getSize(new Vector3())
  const {x,z}=box.getCenter(new Vector3())
  assert(Math.max(Math.abs(x),Math.abs(z),Math.abs(box.min.y))<1e-4,key+' fuori centro o sollevato')
  assert(Math.abs(size.y-heights[key])<.001,key+' altezza '+size.y)
  assert(size.x<=1.2401&&size.z<=.8001&&size.x>.2&&size.z>.15,key+' ingombro '+size.toArray())
  assert(!Array.isArray(o.material)&&o.material.vertexColors&&!o.material.transparent&&!o.material.map,key)
  const {index,attributes:{position:p,normal:n,color:c},groups}=o.geometry
  assert(!groups.length&&index&&index.count%3===0,key+' suddiviso in più parti')
  assert(c.count===p.count&&n.count===p.count,key+' attributi incompleti')
  const normal=new Vector3()
  for(let i=0;i<p.count;i++){
   assert(Math.abs(normal.fromBufferAttribute(n,i).length()-1)<.01,key+' normale '+i)
   assert(c.getW(i)===1,key+' opacità '+i)
  }
  const a=new Vector3(),b=new Vector3(),d=new Vector3(),tmp=new Vector3()
  for(let i=0;i<index.count;i+=3){
   const u=index.getX(i),v=index.getX(i+1),w=index.getX(i+2)
   a.fromBufferAttribute(p,u)
   b.fromBufferAttribute(p,v)
   d.fromBufferAttribute(p,w)
   const cross=b.sub(a).cross(d.sub(a))
   assert(cross.lengthSq()>1e-20,key+' triangolo degenere '+i/3)
   normal.fromBufferAttribute(n,u).add(tmp.fromBufferAttribute(n,v)).add(tmp.fromBufferAttribute(n,w))
   assert(cross.dot(normal)>0,key+' normale media invertita sul triangolo '+i/3)
  }
  counts.push(index.count/3)
 }
 counts.sort((a,b)=>b-a)
 assert(counts.slice(0,3).reduce((a,b)=>a+b)<=8500,'Le tre mesh più complesse superano 8500 triangoli')
})

test('Storie • la sagoma ruotata di ogni postazione resta libera dalle pareti e dagli arredi',()=>{
 const checked=new Set()
 for(const {routes} of episodes)for(const route of routes)for(const {target:t} of route){
  if(checked.has(t))continue
  checked.add(t)
  const object=scene.getObjectByName(t.asset).clone()
  const shape=new OBB().fromBox3(new Box3().setFromObject(object,true))
  object.position.set(t.x,0,t.z)
  object.rotation.y=t.yaw
  object.updateMatrixWorld()
  shape.applyMatrix4(object.matrixWorld)
  for(const {x,z,w,d,kind} of levels[t.level].walls){
   const wall=new Box3(new Vector3(x-w/2,0,z-d/2),new Vector3(x+w/2,4,z+d/2))
   assert(!shape.intersectsBox3(wall),t.asset+' a '+t.place+' interseca '+kind)
  }
 }
})
