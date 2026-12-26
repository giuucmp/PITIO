import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {models} from '../src/graphics.js'
import './attori-strumenti.js'

const ray=new T.Raycaster(),p=new T.Vector3(),down=new T.Vector3(0,-1,0)
const guests=['carabiniere','security','schiferio','civile','civile2','civile3','civile4','civile5','civile6']

// Dal collo verso il braccio il tessuto scende senza un secondo rilievo
// sulla cucitura. Evitiamo di misurare la tracolla e il bordo del cappuccio.
for(const [id,side,start] of [['barbara',1,.104],['miky',1,.112],['giuseppe',-1,.129],['kate',1,.116],
 ...guests.map(id=>[id,1,.108])]){
 test('Profilo della spalla di '+id+' senza rigonfiamento fra manica e corpetto',()=>{
  const model=models[id]
  const joint=name=>model.getObjectByName(id+'_'+name)
  const jacket=[joint('busto'),joint(side>0?'braccioL':'braccioR')]
  model.updateMatrixWorld(true)
  let rise=0
  for(const z of [-.026,0,.026]){
   let lowest=Infinity
   for(let x=start;x<.201;x+=.004){
    ray.set(p.set(x*side,2,z),down)
    const hit=ray.intersectObjects(jacket,false)[0]
    assert.ok(hit,'vuoto nella spalla di '+id)
    const y=hit.point.y
    lowest=Math.min(lowest,y)
    rise=Math.max(rise,y-lowest)
   }
  }
  assert.ok(rise<.009,'la manica di '+id+' sporge di '+(1000*rise).toFixed(1)+' mm')
 })
}

test('Il bordo inferiore dei pantaloni rientra tra le gambe senza un gradino piatto',()=>{
 const front=new T.Vector3(0,0,-1)
 for(const id of ['barbara','miky','giuseppe','kate',...guests]){
  const model=models[id]
  const body=model.getObjectByName(id+'_busto')
  model.updateMatrixWorld(true)
  ray.set(p.set(.001,body.position.y-.076,1),front)
  const hit=ray.intersectObject(body,false)[0]
  assert.ok(hit&&hit.point.z<.054,id+' ha un bordo rigido sotto la cintura')
 }
})

test('La luce passa dal pantalone alla cintura senza uno stacco netto',()=>{
 const front=new T.Vector3(0,0,-1)
 for(const id of ['barbara','miky','giuseppe','kate',...guests]){
  const model=models[id]
  model.updateMatrixWorld(true)
  const body=model.getObjectByName(id+'_busto'),leg=model.getObjectByName(id+'_gambaL')
  const scale=body.position.y/.908
  for(const x of [.018,.036,.066,.088]){
   let last,change
   for(let y=.8;y<.89;y+=.003){
    ray.set(p.set(x,scale*y,1),front)
    const [hit]=ray.intersectObjects([body,leg],false)
    if(hit?.object===body&&last?.object===leg)change=hit.normal.angleTo(last.normal)
    last=hit
   }
   assert.ok(change<.68,id+' ha una piega netta di '+Math.round(change*180/Math.PI)+'°')
  }
 }
})
