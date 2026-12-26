import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels} from '../src/world.js'
import {episodes,routeFor,storyAt,storyDone,storyPrize,storyTotal,storyAccess,completeStory} from '../src/stories.js'
import {solveAct} from './strumenti-gioco.mjs'
import {inventory,applyInventory} from '../src/packets.js'

function moveTo(g,i){
 const {target:a}=storyAt(g.s,i)
 g.trackedStory=i
 g.regroup(a.level,a.x,a.z)
 assert.equal(g.storyHint?.ready,true,g.storyHint?.title)
}

export function win(g,i,path=0,swift=true){
 const stage=storyAt(g.s,i),idx=g.s.stories[i].step
 const moves=solveAct(stage,555,path)
 if(!swift&&g.s.stories[i].at)g.s.time=g.s.stories[i].at+1
 moveTo(g,i)
 if(stage.skill){
  g.call(stage.skill)
  assert.equal(g.s.active,stage.skill)
  assert.equal(storyAccess(g,i).kind,'power')
  g.power()
 }
 if(stage.radar&&!g.s.radar)g.toggleRadar()
 if(stage.light&&!g.s.light)g.toggleLight()
 const access=storyAccess(g,i)
 assert.equal(access.kind,'play',access.label)
 assert.equal(completeStory(g,i,idx,555,moves),true)
 assert.equal(completeStory(g,i,idx,555,moves),false)
 assert.equal(g.s.stories[i].step,idx+1)
}

test('I due percorsi di ogni protagonista assegnano il premio una volta sola. Bonus veloce facoltativo',()=>{
 for(const path of [0,1])for(const swift of [false,true]){
  const g=new Game(levels)
  assert.equal(g.antenna,false)
  for(const [i,e] of episodes.entries()){
   assert.ok(!storyDone(g.s,i))
   assert.equal(g.storyHint,null)
   const stages=routeFor(i,path)
   for(const stage of stages)win(g,i,path,swift)
   assert.ok(storyDone(g.s,i))
   assert.equal(g.s.stories[i].by,g.player.id)
   assert.equal(storyAt(g.s,i),undefined)
   assert.equal(storyPrize(g.s,i),(path?110:70)+(swift?25:0))
   assert.equal(g.score,storyTotal(g.s))
   assert.equal(g.antenna,i>=1)
  }
  assert.equal(g.s.pieces.length,0)
 }
})

test('Un pannello non sblocca un oggetto a distanza, contro una paratia, da nascosto o in caso di prova non valida',()=>{
 const g=new Game(levels),s=g.s
 g.trackedStory=0
 const a=storyAt(s,0),proof=solveAct(a,211,0)
 assert.equal(completeStory(g,0,0,211,proof),false)
 moveTo(g,0)
 for(const i of [undefined,null,-1,4,0.5,'1',{}])assert.equal(completeStory(g,i,0,211,proof),false)
 assert.equal(completeStory(g,0,0,211,[]),false)
 s.hidden=true
 assert.equal(completeStory(g,0,0,211,proof),false)
 s.hidden=false;g.player.held=6
 assert.equal(completeStory(g,0,0,211,proof),false)
 g.player.held=0;g.player.z=5.56
 assert.equal(completeStory(g,0,0,211,proof),false)
 g.player.z=a.target.z
 assert.equal(g.s.stories[0].step,0)
 assert.equal(completeStory(g,0,0,211,proof),true)
 assert.equal(g.storyHint.ready,false)
})
test('Il salvataggio contiene storia e bivio, il puntatore rimane locale. Si può saltare con otto pezzi',()=>{
 const g=new Game(levels)
 win(g,1,1);win(g,1,1)
 g.s.pieces=Array.from({length:8},(_,i)=>'p'+(i+1))
 assert.equal(g.sail(LINOSA),true)
 const h=new Game(levels,g.save)
 assert.deepEqual(h.s.stories,g.s.stories)
 assert.equal(h.storyHint,null)
 assert.equal(storyAt(h.s,1).kind,'grid')
 const client=new Game(levels)
 client.trackedStory=2
 applyInventory(client,inventory(g))
 assert.deepEqual(client.s.stories,h.s.stories)
 assert.equal(client.trackedStory,2)
 const old=structuredClone(g.save)
 delete old.stories
 const previous=new Game(levels,old)
 assert.equal(previous.s.time,LINOSA)
 assert.equal(storyTotal(previous.s),0)
 assert.equal(previous.s.stories.length,4)
 assert.equal(h.sail(),true)
 assert.equal(h.s.time,LAMPEDUSA)
 assert.equal(h.stock,8)
 assert.equal(h.storyHint,null)
 assert.equal(storyAccess(h,1).kind,'away')
 assert.deepEqual(new Game(levels,h.save).s.stories,g.s.stories)
})
test('Effetti delle quattro storie sulle ronde e sul radar',()=>{
 const g=new Game(levels),p=g.player
 p.level=0
 const nav=g.nav[0]
 const b=g.s.heroes.find(h=>h.id==='barbara')
 Object.assign(b,{x:20,z:10.85,fx:4})
 const guard={x:31.5,z:10.85,level:0,kind:'security'}
 assert.equal(g.divert(guard,nav,.1),false)
 g.s.stories[0]={path:0,step:6}
 assert.equal(g.divert(guard,nav,.1),true)
 const mic=g.s.heroes.find(h=>h.id==='miky')
 Object.assign(mic,{x:14,z:3,fx:7})
 const cam={level:0,kind:'camera',x:19,z:3,yaw:3,patrol:0,scan:3,alert:15,range:9,memory:2}
 g.s.stories[2]={path:1,step:8}
 g.watch(cam,p,nav,.2,false,false)
 assert.equal(cam.diverted,'miky')
 assert.equal(cam.alert,7)
 mic.fx=0;b.fx=0
 g.s.decoy={level:0,x:13,z:10.85,ttl:3}
 const dog={level:0,kind:'cane',x:29,z:10.85}
 assert.equal(g.divert(dog,nav,.1),false)
 g.s.stories[3]={path:1,step:8}
 assert.equal(g.divert(dog,nav,.1),true)
})
