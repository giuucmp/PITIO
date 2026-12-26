import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Game,LAMPEDUSA,PRICE_MAX} from '../src/game.js'
import {levels} from '../src/world.js'
import {callouts} from '../src/callouts.js'
import {showLinesWith,script,url} from '../src/dialogue.js'

test('Un nuovo imbarco non eredita una voce in attesa o la pausa fra due annunci',t=>{
 let clock=7
 t.mock.method(performance,'now',()=>clock*1000)
 const spoken=[],chatter=callouts(),game=new Game(levels)
 showLinesWith((speaker,line)=>spoken.push([speaker,line]))
 t.after(()=>showLinesWith(null))
 const announcement={voice:'capitano-shift1'}
 chatter.update(game,clock,{},true)
 chatter.observe(game,announcement)
 game.resume()
 clock+=1
 chatter.update(game,clock,{},true)
 assert.deepEqual(spoken,[])
 for(let i=0;i<2;i++){
  if(i)game.resume()
  chatter.observe(game,announcement)
  clock+=1.2
  chatter.update(game,clock,{},true)
 }
 assert.equal(spoken.length,2)
})

test('Otto esiti in piazza, ogni sottotitolo corrisponde alla persona e al suo file italiano',t=>{
 let clock=60
 t.mock.method(performance,'now',()=>clock*1000)
 const spoken=[]
 showLinesWith((speaker,line)=>spoken.push([speaker,line]))
 t.after(()=>showLinesWith(null))
 const expected={
  giuseppe:['giuseppe-deal','barbara-reject'],
  barbara:['barbara-deal','barbara-reject'],
  miky:['miky-finish','miky-reject'],
  kate:['kate-thanks','kate-reject']
 }
 for(const [hero,replies] of Object.entries(expected)){
  for(const [reject,key] of replies.entries()){
   const game=new Game(levels),chatter=callouts()
   game.s.time=LAMPEDUSA
   game.s.pieces=Array.from({length:10},(_,i)=>'p'+(i+1))
   game.arrive()
   game.s.active=hero
   const client=game.clients[0]
   Object.assign(game.player,{x:client.x,z:client.z,level:3})
   const offer=game.offer(client.id)
   assert.equal(game.trade(reject?PRICE_MAX:offer.floor,offer.quote).kind,reject?'rejected':'sold')
   const event=game.events.at(-1)
   assert.equal(event.only,hero)
   spoken.length=0
   chatter.update(game,clock,{},true)
   chatter.observe(game,event)
   clock+=1.2
   chatter.update(game,clock,{},true)
   assert.deepEqual(spoken,[[key.split('-')[0],script[key]]],event.voice)
   assert.ok(readFileSync(new URL('../public'+url(key),import.meta.url)).length>1000)
  }
 }
})
