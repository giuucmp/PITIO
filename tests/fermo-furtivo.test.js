import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../net/rooms.js'
const socket=()=>({send(){},close(){}})
test('Se manca un aggiornamento dello stick, il personaggio si ferma ma rimane in passo furtivo',()=>{
 const room=new Room('AB2E9F')
 const owner=room.add(socket())
 room.add(socket())
 room.receive(owner,{t:'start'})
 room.update(60)
 const h=room.game.focus(owner.hero)
 room.receive(owner,{t:'move',x:1,z:0,sneak:true})
 room.update(.2)
 const x=h.x
 assert.ok(h.sneak&&x>0)
 room.update(.24)
 assert.equal(h.x,x)
 assert.equal(h.sneak,true)
 room.receive(owner,{t:'move',x:0,z:0,sneak:false})
 room.update(.08)
 assert.equal(h.sneak,false)
})
