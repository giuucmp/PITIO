import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../net/rooms.js'
import {objects} from '../src/world.js'
import {wayfinder} from '../src/wayfinder.js'
import {guide} from '../src/guidance.js'
import {activeMarketAlert} from '../src/market-requests.js'

function start(){
 const room=new Room('CDKT88'),g=room.game
 const peers=Array.from({length:3},()=>room.add({
  received:[],send(s){const {e}=JSON.parse(s);if(e)this.received.push(e)},close(){},
 }))
 const send=(i,t,data={})=>room.receive(peers[i],{t,...data})
 const at=(i,id)=>{
  const {x,z,level}=objects[id]
  Object.assign(g.focus(peers[i].hero),{x,z,level})
 }
 send(0,'start');room.update(60)
 g.s.pieces=Array.from({length:8},(_,i)=>'p'+(i+1))
 assert.ok(g.sail())
 room.flush();room.update(6.1)
 g.s.grace=180
 at(0,'b1')
 const alerts=i=>peers[i].ws.received.filter(e=>e.type==='marketAlert')
 return {room,g,peers,send,at,alerts}
}

test('Avviso privato sul cliente del giro, senza spostare i ruoli o accettare coordinate dal telefono',()=>{
 const {room,g,peers,send,at,alerts}=start()
 const before=g.s.cash
 const msg={buyer:'b1',slot:0,to:'giuseppe',x:832,z:192,extra:50}
 for(const wrong of [{buyer:'b2'},{slot:1},{to:'miky'},{to:null}]){
  send(1,'marketAlert',{...msg,...wrong})
 }
 assert.equal(alerts(0).length,0)
 send(1,'marketAlert',msg)
 send(1,'marketAlert',msg)
 assert.equal(alerts(0).length,1)
 assert.equal(alerts(1).length+alerts(2).length,0)
 const [note]=alerts(0)
 assert.equal(note.buyer,'b1')
 assert.equal(note.slot,0)
 assert.equal(note.hero,'barbara')
 assert.equal(note.sender,peers[1].id)
 assert.equal(note.to,'giuseppe')
 assert.equal(peers[1].signal,null)
 assert.equal(g.s.cash,before)
 assert.equal(g.stock,8)
 at(0,'b1')
 send(0,'trade',{price:51,quote:g.offer('b1').quote})
 room.update(2)
 send(1,'marketAlert',msg)
 assert.equal(alerts(0).length,1)
 send(0,'marketAlert',{buyer:'b3',slot:0,to:'barbara'})
 assert.equal(alerts(1).length,1)
 assert.deepEqual(peers.map(p=>p.hero),['giuseppe','barbara','miky'])
})

test('Prima di saltare il giro la guida accompagna Barbara da Pepè, senza freccia se è già lì',()=>{
 const {g,send,at}=start()
 send(0,'trade',{price:51,quote:g.offer('b1').quote})
 g.focus('giuseppe')
 assert.match(guide(g,{yaw:0}).detail,/Avvisa Barbara/)
 assert.doesNotMatch(guide(g,{yaw:0}).detail,/prossimo contratto/)
 const far=g.focus('barbara')
 const hint=guide(g,{yaw:0})
 assert.match(hint.title,/Pepè/)
 assert.match(hint.detail,/26 G/)
 assert.doesNotMatch(hint.detail,/prossimo contratto/)
 assert.equal(hint.direction,Math.atan2(objects.b3.x-far.x,far.z-objects.b3.z))
 at(1,'b3')
 g.ping={buyer:'b3',hero:'giuseppe',to:'barbara',slot:0,expires:g.contract.until,...objects.b3}
 const near=wayfinder(g,{yaw:0})
 assert.match(near.title,/Pepè/)
 assert.match(near.detail,/mano/i)
 assert.equal(near.direction,undefined)
 assert.equal(near.reply,undefined)
 g.s.hidden=true
 assert.match(guide(g,{yaw:0}).detail,/Pepè/)
})

test('Nel giro giusto il primo rilancio mantiene l’avviso di Sergio, il secondo lo revoca',()=>{
 const {g,send}=start()
 const note={buyer:'b1',slot:0,to:'giuseppe'}
 assert.ok(activeMarketAlert(g,note))
 assert.equal(activeMarketAlert(g,{}),null)
 for(let i=0;i<2;i++){
  const o=g.offer('b1')
  send(0,'trade',{price:o.max,quote:o.quote})
  assert.equal(!!activeMarketAlert(g,note),i===0)
 }
 assert.equal(g.contract.done,false)
 assert.equal(g.stock,8)
})
