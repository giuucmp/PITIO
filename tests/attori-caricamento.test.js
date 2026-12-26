import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {loadModels,models} from '../src/graphics.js'
import {piazza} from '../src/piazza-map.js'

// Scena e ambienti hanno entrambi una radice di nome sedile. Ritardiamo
// a turno i due file reali per verificare la panca mostrata in piazza.
for(const last of ['scena','ambienti']){
 test('La panca di Piazza Brignone combacia con la mappa anche se arriva per ultimo '+last,async t=>{
  const ready=Promise.withResolvers(),progress=[]
  const loader=new GLTFLoader().register(()=>({name:'test',loadTexture:async()=>new T.Texture()}))
  t.mock.method(GLTFLoader.prototype,'loadAsync',async url=>{
   if(url==='/models/'+last+'.glb')await ready.promise
   if(!['/models/scena.glb','/models/ambienti.glb'].includes(url))return {scene:new T.Scene()}
   const bytes=await readFile(new URL('../public'+url,import.meta.url))
   return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  })
  await loadModels((done,total)=>{
   progress.push(done)
   if(done===total-1)ready.resolve()
  })
  const seat=piazza.walls.find(w=>w.kind==='sedile')
  const bounds=new T.Box3().setFromObject(models.sedile)
  assert.ok(Math.abs(bounds.max.x-bounds.min.x-seat.w)<.001,'sedile del traghetto al posto della panca')
  assert.ok(Math.abs(bounds.max.y-.838)<.001)
  assert.deepEqual(progress,[1,2,3,4,5,6])
 })
}
