import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {actor,models} from '../src/graphics.js'

const ids=Array.from({length:6},(_,i)=>'cliente'+i)
const parts=['testa','busto','braccioL','braccioR','avambraccioL','avambraccioR','gambaL','gambaR','tibiaL','tibiaR','piedeL','piedeR']
const file=await readFile(process.env.PITIO_CLIENTI_GLB||new URL('../public/models/clienti.glb',import.meta.url))
const jsonSize=file.readUInt32LE(12)
const json=JSON.parse(file.subarray(20,20+jsonSize))
const loader=new GLTFLoader().register(()=>({name:'prova',loadTexture:async()=>new T.Texture()}))
const {scene}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
for(const m of scene.children)models[m.name]=m

test('Sei clienti dedicati, mappe incorporate e un solo materiale per parte',()=>{
 assert.deepEqual(scene.children.map(c=>c.name).sort(),ids)
 assert.equal(json.meshes.length,72)
 assert.ok(json.meshes.every(m=>m.primitives.length===1))
 assert.equal(json.images.length,7)
 assert.ok(json.images.every(im=>!im.uri&&im.bufferView!==undefined&&im.mimeType==='image/png'))
 assert.ok(json.buffers.every(data=>!data.uri))
 assert.ok(!file.includes('/Users/'))
 for(const root of scene.children){
  assert.deepEqual(root.scale.toArray(),[1,1,1],'la scala di '+root.name+' è applicata nel gioco')
  assert.deepEqual(root.position.toArray(),[0,0,0])
 }
})

test('Ogni testa usa la propria mappa UV, senza scambiare o sostituire i ritagli fotografici',()=>{
 // Impronte dei soli PNG incorporati. Il ritaglio di cliente4 esclude
 // il volto laterale. Non dipendono da alcuna foto esterna al progetto.
 const prints=[
  '32e337e2b1f9f450d081de81abf27a82dad997978674dabcc8378b2dda58c001',
  '9777c22846267f648bfd726446b07db88619e1230c6e2515d6672e75ccaeb38e',
  '6d4a500a55b08bb3faf6d71900bd4e84c7b4d28b4abf73c372ea727fe3bac454',
  '20ea8d76f39439ee6103a17d4f03a723bc85cb624f7f8c383c71bb89edf71ac8',
  '26bf9784430accbdf1506aee14027ca786370d0e603771ed68898530f34875b1',
  'd79284657ae07c59729332c9c2ffd382a3b8f41f0f4e692a7ef5f3478b9c77b6'
 ]
 for(const [index,id] of ids.entries()){
  const head=json.nodes.find(node=>node.name===id+'_testa')
  const [surface]=json.meshes[head.mesh].primitives
  const {baseColorTexture}=json.materials[surface.material].pbrMetallicRoughness
  const image=json.images[json.textures[baseColorTexture.index].source]
  assert.equal(image.name,'Ritratto_'+id)
  const view=json.bufferViews[image.bufferView],offset=jsonSize+28+(view.byteOffset??0)
  const png=file.subarray(offset,offset+view.byteLength)
  assert.equal(createHash('sha256').update(png).digest('hex'),prints[index],id)
 }
})

test('Il Nano chiude solo il pugno destro, gli altri clienti hanno le due mani aperte',()=>{
 for(const id of ids){
  const reach=side=>-models[id].getObjectByName(id+'_avambraccio'+side).geometry.boundingBox.min.y
  const difference=reach('L')-reach('R')
  if(id==='cliente4')assert.ok(difference>.024&&difference<.04)
  else assert.ok(Math.abs(difference)<.002,id)
 }
})

test('Le punte ramate seguono il movimento senza trascinare il volto',()=>{
 const person=actor(new T.Scene(),'cliente2',0,0)
 const head=person.getObjectByName('cliente2_testa'),v=head.geometry.attributes.position
 const p=new T.Vector3(),nose=new T.Vector3()
 let tip=-1,front=-1
 for(let i=0;i<v.count;i++){
  if(v.getY(i)<-.15&&(tip<0||v.getZ(i)>v.getZ(tip)))tip=i
  if(v.getY(i)>.05&&v.getY(i)<.09&&Math.abs(v.getX(i))<.007&&(front<0||v.getZ(i)>v.getZ(front)))front=i
 }
 assert.ok(tip>=0&&front>=0)
 head.getVertexPosition(front,nose)
 let min=Infinity,max=-Infinity
 for(let f=0;f<60;f++){
  person.position.z=f*3.72/60
  person.pose(f/60,true)
  const {x}=head.getVertexPosition(tip,p)
  min=Math.min(min,x);max=Math.max(max,x)
  assert.ok(head.getVertexPosition(front,p).distanceTo(nose)<1e-5)
 }
 assert.ok(max-min>.01&&max-min<.08,'oscillazione di '+(max-min)+' m')
})

for(const id of ids)test('Perni, polsi e appoggio di '+id,()=>{
 const person=actor(new T.Scene(),id,0,0)
 if(id==='cliente4')person.scale.setScalar(.87)
 const bone=key=>person.getObjectByName(id+'_'+key)
 for(const key of parts)assert.ok(bone(key)?.isMesh,key)
 assert.equal(bone('testa').parent,bone('busto'))
 assert.equal(bone('testa').material.name,'Pelle_'+id)
 const merged=person.children[0].children.find(o=>o.geometry?.attributes.joint)
 assert.ok(merged,id+' ha perso il disegno unico del corpo')
 for(const name of parts.slice(1)){
  assert.equal(bone(name).layers.mask,0)
  assert.equal(bone(name).material.map,merged.material.map)
 }
 for(const side of ['L','R']){
  assert.equal(bone('avambraccio'+side).parent,bone('braccio'+side))
  assert.equal(bone('tibia'+side).parent,bone('gamba'+side))
  assert.equal(bone('piede'+side).parent,bone('tibia'+side))
 }
 const p=new T.Vector3()
 for(let n=0;n<36;n++){
  person.position.z=n/30
  person.pose(n/30,true)
  person.updateMatrixWorld(true)
  let support=Infinity
  for(const s of ['L','R']){
   const foot=bone('piede'+s),v=foot.geometry.attributes.position
   for(let j=0;j<v.count;j++)support=Math.min(support,p.fromBufferAttribute(v,j).applyMatrix4(foot.matrixWorld).y)
  }
  assert.ok(support>-.008&&support<.038,id+' '+support)
 }
})
