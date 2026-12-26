import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {waterfrontAnchors,weatherSheet,seaBirds,pierLights,launch,exhaust,mooring,waterline} from '../src/quayside.js'

const glb=await readFile(new URL('../public/models/porto.glb',import.meta.url))
const {scene}=await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'')
const dimensions={porto:[834,40,10,11],linosa:[103,24,5,7],lampedusa:[535,49,11,13]}
for(const [id,counts] of Object.entries(dimensions))test('Regia · dettagli allineati al GLB di '+id,()=>{
 const port=scene.getObjectByName(id)
 assert.ok(port)
 const {windows,roofs,boats,palms}=waterfrontAnchors(port)
 assert.deepEqual([windows.length,roofs.length,boats.length,palms.length],counts)
 assert.ok(windows.every(o=>o.width>1&&o.width<2&&o.height>1.8&&o.height<3&&o.z<-10))
 assert.ok(roofs.every(o=>o.width>10&&o.width<20&&o.z<-10))
 assert.ok(boats.every(o=>o.z>2&&o.y<5&&o.width/o.height>3.32))
 assert.ok(palms.every(o=>o.y>6&&o.y<17&&o.z<-4))
 assert.equal(new Set(windows.map(({x,y,z})=>[x,y,z].join(','))).size,windows.length)
})
test('Regia · la grana dello scafo e i crateri lunari non cambiano alla riapertura',()=>{
 const first=weatherSheet(),second=weatherSheet()
 assert.ok(first.generateMipmaps)
 assert.equal(first.wrapS,T.RepeatWrapping)
 assert.equal(first.wrapT,T.RepeatWrapping)
 assert.equal(first.image.width,256)
 assert.equal(first.image.height,256)
 assert.deepEqual(first.image.data,second.image.data)
 for(let channel=0;channel<4;channel++){
  const spectrum=new Set()
  for(let i=channel;i<first.image.data.length;i+=4)spectrum.add(first.image.data[i])
  assert.ok(spectrum.size>70)
 }
 first.dispose();second.dispose()
})
test('Regia · le luci del porto seguono il molo e i due bracci delle gru in un solo lotto',()=>{
 const g=new T.Group()
 const power=pierLights(g)
 assert.equal(g.children.length,1)
 const mesh=g.children[0]
 assert.equal(mesh.geometry.instanceCount,17)
 const attributes=mesh.geometry.attributes
 assert.ok(power.value>0)
 for(let i=0;i<15;i++){
  assert.ok(Math.abs(attributes.lamp.getX(i)-(492*((i+.35)/15-.5)+4))<.0001)
  assert.ok(Math.abs(attributes.lamp.getY(i)-10.22)<.0001)
  assert.ok(attributes.lamp.getZ(i)< -4.4)
 }
 assert.ok(attributes.lamp.getY(15)>51&&attributes.lamp.getY(16)>68)
})
test('Regia · gli uccelli mantengono ali combacianti e non appaiono nelle scene notturne',()=>{
 const s=new T.Group(),fly=seaBirds(s)
 assert.equal(s.children.length,1)
 const birds=s.children[0]
 fly(0,0)
 assert.equal(birds.visible,false)
 for(const island of [1,2])for(const time of [0,.5,2.4,2.7,3,5.9]){
  fly(island,time)
  assert.ok(birds.visible)
  const left=new T.Matrix4(),right=new T.Matrix4()
  for(let index=0;index<6;index++){
   birds.getMatrixAt(2*index,left);birds.getMatrixAt(2*index+1,right)
   assert.ok(left.elements.every(Number.isFinite)&&right.elements.every(Number.isFinite))
   const a=new T.Vector3().setFromMatrixPosition(left),b=new T.Vector3().setFromMatrixPosition(right)
   assert.equal(a.distanceTo(b),0)
   assert.ok(a.y>6)
  }
 }
})
test('Regia · il motopesca ha uno scafo intero, rollio continuo e riflessi solidali',()=>{
 const port=scene.getObjectByName('porto').clone()
 const keys=waterfrontAnchors(port).boats
 const {boat,sail}=launch(port,keys)
 assert.ok(boat.isMesh)
 const bounds=new T.Box3().setFromBufferAttribute(boat.geometry.attributes.position)
 // Dal modello Blender, misure riscalate in funzione della taglia originale.
 assert.ok(Math.abs((bounds.max.x-bounds.min.x)-12.3)<.03)
 assert.ok(Math.abs(bounds.min.y+.54)<.01)
 assert.ok(Math.abs(bounds.max.y-9.11)<.01)
 assert.ok(Math.abs((bounds.max.z-bounds.min.z)-3.62)<.03)
 assert.equal(boat.position.z,0)
 const wake=new T.Vector2()
 let x=-Infinity
 for(let frame=0;frame<54*30;frame++){
  const t=frame/30
  sail(t>=5&&t<54,t,wake)
  assert.equal(boat.visible,t>=5&&t<54)
  if(boat.visible){
   assert.ok(boat.position.x>x)
   assert.ok(boat.position.z< -30&&boat.position.z> -70)
   assert.equal(wake.x,boat.position.x)
   assert.equal(wake.y,boat.position.z)
   assert.ok(Math.abs(boat.position.y)<.2)
   assert.ok(Math.abs(boat.rotation.x)<.045)
   x=boat.position.x
  }
 }
 sail(false,55,wake)
 assert.ok(!boat.visible)
})
test('Regia · il pennacchio è ancorato ai sei scarichi del traghetto',()=>{
 const ship=new T.Group(),time={value:0},day={value:0}
 exhaust(ship,{qTime:time,qDay:day,qPaper:{value:weatherSheet()}})
 const trail=ship.children[0]
 assert.ok(trail.material.transparent)
 assert.equal(trail.material.depthWrite,false)
 assert.equal(trail.material.uniforms.qTime,time)
 assert.equal(trail.material.uniforms.qDay,day)
 assert.ok(trail.geometry.instanceCount<=72)
 const stacks=trail.geometry.attributes.stack
 const vents=new Map()
 for(let n=0;n<stacks.count;n++){
  const x=stacks.getX(n),z=stacks.getY(n),phase=stacks.getZ(n)
  assert.ok([-43.82,-40.22,-36.62].some(p=>Math.abs(p-x)<.001))
  assert.ok(Math.abs(Math.abs(z)-8.46)<.001)
  assert.ok(phase>=0&&phase<1)
  const key=x+','+z
  const samples=vents.get(key)||new Set()
  samples.add(phase);vents.set(key,samples)
 }
 assert.equal(vents.size,6)
 assert.ok([...vents.values()].every(o=>o.size===stacks.count/6))
})
test('Regia · la risacca segue il profilo dei pescherecci nei due scali',()=>{
 for(const id of ['linosa','lampedusa']){
  const {boats}=waterfrontAnchors(scene.getObjectByName(id))
  const wash=mooring(boats,{qTime:{value:0},qDay:{value:1}})
  const hull=wash.geometry.attributes.hull
  assert.equal(wash.geometry.instanceCount,boats.length)
  assert.equal(wash.material.depthWrite,false)
  for(const [index,b] of boats.entries()){
   const scale=hull.getZ(index)
   assert.ok(Math.abs(hull.getX(index)+1.16*scale-b.x)<.001)
   assert.ok(Math.abs(hull.getY(index)+1.64*scale-b.z)<.001)
   assert.ok(Math.abs(scale*1.02-b.height)<.001)
  }
 }
})
test('Regia · il filo della schiuma segue la linea di galleggiamento dal GLB a meno di 8 cm',()=>{
 const ship=scene.getObjectByName('nave')
 const {map,profile}=waterline(ship)
 const {data,width}=map.image
 const values=new Set()
 ship.traverse(node=>{
  if(!node.isMesh)return
  const p=node.geometry.attributes.position
  for(let i=0;i<p.count;i++){
   // In hull() il secondo anello è la murata verticale fino a 84 cm sulla superficie.
   if(Math.abs(p.getY(i)+.2)>.001)continue
   const x=p.getX(i),z=Math.abs(p.getZ(i))
   const pos=Math.max(0,Math.min(width-1,(x-profile.x)*profile.y*(width-1)))
   const value=T.MathUtils.lerp(data[Math.floor(pos)],data[Math.ceil(pos)],pos%1)*profile.z/255
   assert.ok(Math.abs(value-z)<.08,'Semilarghezza a '+x+' m, '+value+' anziché '+z)
   values.add(x)
  }
 })
 assert.equal(values.size,15)
 assert.ok(width<=512)
 assert.equal(map.magFilter,T.LinearFilter)
 map.dispose()
})
