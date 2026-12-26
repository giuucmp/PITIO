import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {touchTargets} from '../src/touch-pick.js'

function fixture(){
 const width=390,height=844
 const camera=new T.PerspectiveCamera(54,width/height,.055,100)
 camera.position.y=1.5
 camera.updateMatrixWorld()
 const card=new T.Sprite(),buyer=new T.Group(),group=new T.Group()
 group.buyer=buyer
 group.add(card,buyer)
 const meter=8/(height*camera.projectionMatrix.elements[5])
 group.position.set((40-width/2)*meter,0,-4)
 card.position.y=camera.position.y+(height/2-293)*meter
 card.scale.set(108*meter,32*meter,1)
 card.center.x=0
 buyer.position.x=12*meter
 const field=touchTargets(camera)
 field.add(card,'b4')
 const tap=(x,y)=>field.at(x,y,width,height)
 const point=()=>field.targets(width,height)[0]
 const foot=buyer.getWorldPosition(new T.Vector3()).project(camera)
 return {tap,point,card,buyer,field,base:[(foot.x+1)*width/2,(1-foot.y)*height/2]}
}

test('Un listino decentrato risponde sia sul nome sia sul prezzo e ai piedi del cliente',()=>{
 const {tap,point,base}=fixture()
 assert.equal(tap(94,293),'b4')
 assert.ok(Math.abs(point().x-94)<.01)
 for(const x of [40,51,127,144])assert.equal(tap(x,293),'b4')
 assert.equal(tap(...base),'b4')
 assert.equal(tap(32,293),undefined,'il vecchio punto lascia un bersaglio invisibile a sinistra')
 assert.equal(tap(94,350),undefined,'il vuoto fra cartello e cliente intercetta il tocco')
 assert.equal(tap(base[0]+30,base[1]),undefined)
})

test('Dopo il cambio di lato o la scomparsa non resta un bersaglio precedente',()=>{
 const {tap,card,base,field}=fixture()
 card.position.x+=1.2
 card.center.x=1
 assert.equal(tap(94,293),undefined)
 card.visible=false
 assert.equal(tap(...base),undefined)
 card.visible=true
 field.reset()
 assert.equal(tap(...base),undefined)
})

test('Il punto centrale di un altro oggetto ha la precedenza sulla zona ai piedi',()=>{
 const {tap,card,buyer,field,base}=fixture()
 const other=new T.Sprite()
 card.parent.add(other)
 other.position.copy(buyer.position)
 other.scale.setScalar(.06)
 field.add(other,'n4')
 assert.equal(tap(...base),'n4')
 assert.equal(tap(94,293),'b4')
})
