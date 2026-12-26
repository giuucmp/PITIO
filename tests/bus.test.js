import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {models} from '../src/graphics.js'
import {piazzaSetting} from '../src/piazza.js'
import {LAMPEDUSA,END} from '../src/game.js'
import {marketTime} from '../src/market.js'
import {piazza} from '../src/piazza-map.js'
import {BUS_DEPARTURE,BUS_ARRIVAL,BUS_DOORS,busAt,busDoorsAt} from '../src/bus.js'

test('La sosta fotografata e il rientro coincidono con l’orologio del mercato',()=>{
 const stop=busAt(LAMPEDUSA)
 assert.deepEqual([stop.x,stop.z,stop.yaw,stop.speed,stop.level],[-7.982,-26.576,0,0,3])
 assert(BUS_DEPARTURE>LAMPEDUSA+60&&BUS_DEPARTURE<LAMPEDUSA+120)
 for(const t of [2900,BUS_DEPARTURE,BUS_ARRIVAL,END])assert.deepEqual(busAt(t),stop)
 assert.equal(BUS_ARRIVAL,LAMPEDUSA+300)
 assert.equal(marketTime({s:{time:BUS_ARRIVAL}}).title,'Arriva il bus')
 assert.equal(busAt(BUS_ARRIVAL-1).reverse,true)
 assert.equal(busAt(BUS_ARRIVAL).reverse,false)
 for(const t of [NaN,LAMPEDUSA-1,LAMPEDUSA+180,END+1])assert.equal(busAt(t),null)
 const first=busAt(BUS_DEPARTURE+4)
 assert(first.speed>0&&first.x>stop.x)
 busAt(BUS_ARRIVAL-.01)
 assert.deepEqual(busAt(BUS_DEPARTURE+4),first,'il salto di tempo non cambia la posa')
})

test('Accelerazione, frenata e retromarcia sono continue e indipendenti dai fotogrammi',()=>{
 const dt=1/60
 let prev=busAt(BUS_DEPARTURE),peak=0,reverse=0,hidden=0
 for(let i=1;i<=(BUS_ARRIVAL-BUS_DEPARTURE)*60;i++){
  const t=BUS_DEPARTURE+i*dt,b=busAt(t)
  if(!!prev!==!!b){
   // Il bus scompare e riprende la corsa solo dietro l’intero isolato.
   const end=b||prev
   assert(end.z< -51&&Math.abs(end.x)<4)
   if(!b)hidden++
  }
  if(b&&prev){
   const distance=Math.hypot(b.x-prev.x,b.z-prev.z)
   assert(Math.abs(distance/dt-(b.speed+prev.speed)*.5)<.05,'velocità incoerente a '+t)
   assert(Math.abs(b.speed-prev.speed)/dt<1.6,'accelerazione eccessiva a '+t)
   assert(Math.abs(b.turn-prev.turn)/dt<.25,'salto dello sterzo a '+t)
   assert(Math.abs(b.turn)<.16,'raggio di sterzata insufficiente a '+t)
   assert(b.speed>=0)
   peak=Math.max(peak,b.speed)
   if(b.reverse)reverse=Math.max(reverse,b.speed)
  }
  prev=b
 }
 assert.equal(hidden,1)
 assert(peak>3&&peak<5&&reverse>1&&reverse<1.6)
})

test('Le porte si aprono solo da fermo e arrivano in battuta con il campione di chiusura',()=>{
 for(const t of [LAMPEDUSA,2900,BUS_DEPARTURE,BUS_ARRIVAL,END])assert.equal(busDoorsAt(t),0)
 assert.equal(busDoorsAt(BUS_DOORS.before-1.1),1)
 assert.equal(busDoorsAt(BUS_DOORS.open+2.5),1)
 for(const close of [BUS_DOORS.before,BUS_DOORS.close]){
  assert(busDoorsAt(close)>.01)
  assert.equal(busDoorsAt(close+.21),0)
 }
 for(let i=0;i<=(END-LAMPEDUSA)*30;i++){
  const t=LAMPEDUSA+i/30,open=busDoorsAt(t)
  assert(open>=0&&open<=1)
  if(open)assert.equal(busAt(t)?.speed,0)
 }
})

// Ricaviamo i triangoli da case, arredi, auto, palme e cordoli della scena.
async function street(){
 const file=await readFile(new URL('../public/models/ambienti.glb',import.meta.url))
 const glb=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')
 for(const obj of glb.scene.children)models[obj.name]=obj
 const square=new T.Group()
 piazzaSetting(square,piazza,()=>{})
 square.updateMatrixWorld()
 const hull=new T.Box3().setFromObject(models.bus)
 const top=hull.max.y-.169
 const solids=[]
 square.traverse(o=>{
  if(!o.isMesh)return
  const bounds=new T.Box3().setFromObject(o)
  if(bounds.max.y<-.13||bounds.min.y>top)return // asfalto e segnaletica a terra
  const {attributes,index}=o.geometry,p=attributes.position
  const point=i=>new T.Vector3().fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(o.matrixWorld)
  const faces=[]
  for(let i=0;i<(index?.count??p.count);i+=3){
   const face=new T.Triangle(point(i),point(i+1),point(i+2))
   const box=new T.Box3().setFromPoints([face.a,face.b,face.c])
   if(box.max.y<-.13||box.min.y>top)continue
   faces.push({face,box})
  }
  if(faces.length)solids.push({bounds,faces,name:o.name||o.geometry.type})
 })
 return {hull,solids}
}

test('Sagoma del GLB e ruote sterzate restano fuori da piazza, cordoli, arredi, auto e case',async()=>{
 const {hull,solids}=await street()
 const front=new T.Box3(new T.Vector3(2.349-.46,0,0),new T.Vector3(2.349+.46,.87,0))
 const matrix=new T.Matrix4(),inverse=new T.Matrix4(),world=new T.Box3(),local=new T.Triangle()
 const clear=(volume,t)=>{
  world.copy(volume).applyMatrix4(matrix)
  for(const {bounds,faces,name} of solids){
   if(!world.intersectsBox(bounds))continue
   for(const {face,box} of faces){
    if(!world.intersectsBox(box))continue
    local.copy(face)
    local.a.applyMatrix4(inverse);local.b.applyMatrix4(inverse);local.c.applyMatrix4(inverse)
    assert(!volume.intersectsTriangle(local),name+' a '+t)
   }
  }
 }
 for(let i=0;i<=(BUS_ARRIVAL-BUS_DEPARTURE)*60;i++){
  const t=BUS_DEPARTURE+i/60,b=busAt(t)
  if(!b)continue
  matrix.makeRotationY(b.yaw).setPosition(b.x,-.169,b.z)
  inverse.copy(matrix).invert()
  clear(hull,t)
  const angle=Math.atan2(4.943*Math.abs(b.turn),1-1.023*Math.abs(b.turn))
  front.max.z=1.023+.434*Math.sin(angle)+.143*Math.cos(angle)
  front.min.z=-front.max.z
  clear(front,t)
 }
 // Le porte scorrono lungo il fianco solo alla fermata. Verifica tutto
 // il volume percorso sui binari, oltre lo specchio e sopra la banchina.
 for(const [x,w] of [[3.629,1.176],[-.71,1.266]]){
  clear(new T.Box3(new T.Vector3(x-w,.35,1.14),new T.Vector3(x+w/2,2.54,1.227)),BUS_ARRIVAL)
 }
})
