import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../net/rooms.js'
import {createArchive} from '../net/archive.js'
import {LINOSA} from '../src/game.js'
import {storyAt,storyKey,storyTotal} from '../src/stories.js'
import {solveAct} from './strumenti-gioco.mjs'

const socket=()=>({log:[],send(s){this.log.push(JSON.parse(s))},close(){},last(type){return this.log.findLast(m=>m.e?.type===type)?.e}})
function start(n=4){
 const room=new Room('AB2E9F',{archive:createArchive()})
 const m=Array.from({length:n},()=>room.add(socket()))
 const send=(i,t,data={})=>room.receive(m[i],{t,...data})
 const g=room.game
 const place=(i,episode)=>{
  const {x,z,level}=storyAt(g.s,episode).target
  Object.assign(g.focus(m[i].hero),{x,z,level})
 }
 const open=(i,episode)=>send(i,'story',{id:episode,step:g.s.stories[episode].step})
 const solve=(i,episode,path=0)=>{
  const {id,seed}=m[i].lock
  const moves=solveAct(storyAt(g.s,episode),seed,path)
  send(i,'solve',{id,seed,moves})
 }
 send(0,'start');room.update(60)
 return {room,g,m,send,place,open,solve}
}
test('Quattro storie indipendenti in contemporanea. Una sola prenotazione per postazione, una sola consegna contabilizzata',()=>{
 const {room,m,g,send,place,open,solve}=start()
 for(let i=0;i<4;i++){place(i,i);open(i,i)}
 for(let i=0;i<4;i++){
  const mine=m[i]
  assert.equal(mine.lock.id,storyKey(i))
  assert.equal(mine.ws.last('challenge').id,i)
  assert.equal(mine.ws.log.filter(x=>x.e?.type==='challenge').length,1)
  assert.equal(g.focus(mine.hero).busy,true)
 }
 assert.equal(g.locks.size,4)
 room.update(.6)
 const lock=m[0].lock
 send(0,'solve',{...lock,moves:[0]})
 assert.equal(m[0].lock,lock)
 send(0,'solve',{id:lock.id,seed:lock.seed+1,moves:solveAct(storyAt(g.s,0),lock.seed)})
 assert.equal(g.s.stories[0].step,0)
 for(let i=3;i>=0;i--)solve(i,i)
 assert.equal(g.locks.size,0)
 for(let i=0;i<4;i++){
  assert.equal(g.s.stories[i].step,1)
  assert.equal(g.focus(m[i].hero).busy,false)
  assert.equal(m[i].ws.log.filter(x=>x.e?.type==='story').length,4)
 }
 place(0,0);place(1,0);open(0,0);open(1,0)
 assert.equal(!!m[1].lock,false)
 assert.equal(g.locks.size,1)
 solve(0,0,1)
 assert.equal(g.s.stories[0].path,1)
 send(1,'story',{id:0,step:1})
 assert.equal(!!m[1].lock,false)
 assert.equal(g.s.stories[0].step,2)
})
test('Il server rifiuta prove fuori portata e libera le storie quando il telefono viene chiuso o cade la rete',()=>{
 const {room,m,g,send,place,open}=start(2)
 open(1,0)
 assert.equal(!!m[1].lock,false)
 place(1,0)
 for(const id of ['0',0.5,-1,4,{},null,'__proto__'])send(1,'story',{id,step:0})
 assert.equal(g.locks.size,0)
 open(1,0)
 send(1,'cancel',{seed:m[1].lock.seed})
 assert.equal(g.locks.size,0)
 open(1,0)
 room.disconnect(m[1])
 assert.equal(g.locks.size,0)
 place(0,0);open(0,0)
 const key=m[0].key
 const retry=room.add(socket(),key)
 assert.equal(retry.ws.last('challenge').id,0)
 assert.equal(retry.ws.last('seal'),undefined)
 assert.equal(retry.lock.id,storyKey(0))
 send(0,'away',{value:true})
 assert.equal(g.locks.size,0)
 assert.equal(storyTotal(g.s),0)
})
test('Un attore può attivare il potere e il compagno consegnare. Lo scalo salva le storie e cancella le prenotazioni',()=>{
 const {room,m,g,send,place,open}=start()
 g.s.stories[0]={path:0,step:5}
 place(2,0);place(1,0)
 open(2,0)
 assert.equal(g.s.stories[0].step,5)
 send(1,'power')
 open(2,0)
 assert.equal(g.s.stories[0].step,6)
 assert.equal(g.s.stories[0].by,m[2].hero)
 assert.equal(g.s.bonus,70)
 place(0,1);open(0,1)
 g.s.time=LINOSA-.02
 room.update(.04)
 assert.equal(room.mode,'Linosa')
 assert.equal(g.locks.size,0)
 assert.ok(g.save.heroes.every(h=>!h.busy))
 assert.equal(g.save.stories[1].step,0)
 const record=room.archive.seal(g.save)
 assert.ok(record.length<23000)
 assert.equal(storyTotal(room.archive.open(record)),70)
})
test('Una chiamata al personaggio libero davanti alla postazione avviene sul posto',()=>{
 const {g,m,place,open}=start(2)
 g.s.stories[3]={path:1,step:6}
 place(0,3)
 const {x,z}=g.player
 open(0,3)
 assert.equal(m[0].hero,'kate')
 assert.equal(g.player.x,x)
 assert.equal(g.player.z,z)
 open(0,3);assert.ok(g.player.fx>0)
 open(0,3);assert.equal(g.s.stories[3].step,7)
})

