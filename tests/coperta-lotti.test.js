import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {deckSections} from '../src/coperta-lotti.js'

test('la cernita conserva paratie lunghe, tronconi separati e ombre viste da un’altra direzione',()=>{
 const geom=new T.BufferGeometry(),vertices=[]
 for(const x of [12,36,-36,-12,0])vertices.push(x-1,0,0,x+1,0,0,x,2,0)
 // Un tubo di 25 metri a poppa. Il baricentro è fuori dalla vista della
 // camera, l'estremità a sinistra la interseca.
 vertices.push(-37,1,0,-12,1,0,-12,1.1,0)
 geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geom.setIndex(Array.from({length:vertices.length/3},(_,i)=>i))
 const mesh=new T.Mesh(geom,new T.MeshLambertMaterial())
 mesh.position.set(1,0,4)
 mesh.rotation.y=.27
 mesh.updateMatrixWorld()
 deckSections(mesh)
 const look=x=>{
  const c=new T.OrthographicCamera(-2,2,2,-2,.1,18)
  c.position.copy(mesh.localToWorld(new T.Vector3(x,1,9)))
  c.lookAt(mesh.localToWorld(new T.Vector3(x,1,0)))
  c.updateMatrixWorld()
  return c
 }
 const faces=()=>{
  const {start,count}=geom.drawRange
  return Array.from(geom.index.array.slice(start,start+count)).sort((a,b)=>a-b)
 }
 const player=look(-36),shadow=look(36)
 assert.equal(faces().length,18)
 mesh.onBeforeShadow(null,mesh,player,shadow)
 assert.deepEqual(faces(),[3,4,5])
 mesh.onAfterShadow()
 assert.equal(faces().length,18)
 mesh.onBeforeRender(null,null,player)
 assert.deepEqual(faces(),[6,7,8,15,16,17])
 mesh.onAfterRender()
 assert.deepEqual(faces(),Array.from({length:18},(_,i)=>i))
 mesh.onBeforeRender(null,null,look(62))
 assert.equal(faces().length,0)
 mesh.onAfterRender()
 assert.equal(faces().length,18)
})
