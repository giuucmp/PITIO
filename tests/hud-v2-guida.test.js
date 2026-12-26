import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,LAMPEDUSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {wayfinder,threatDirection} from '../src/wayfinder.js'
import {episodes,routeFor} from '../src/stories.js'
import {icon} from '../src/icons.js'

const view={yaw:0}
const mission=()=>({title:'Apri la valigia',detail:'Cerca la targhetta di ottone.',icon:'bag',
 target:{level:0,x:12,z:0},ready:false})
function aboard(){
 const g=new Game(levels)
 Object.defineProperty(g,'storyHint',{value:null,writable:true})
 g.s.briefed=true
 g.trackedTurn=g.s.turn
 g.hints=false
 return g
}

test('Le quattro storie, compresa la prima con indice zero, usano i dati di gioco sui due percorsi',()=>{
 const g=new Game(levels)
 g.hints=false
 g.trackedTurn=g.s.turn
 for(const [id] of episodes.entries())for(const path of [0,1]){
  g.trackedStory=id
  const stages=routeFor(id,path)
  for(const [step,a] of stages.entries()){
   g.s.stories[id]={step,path}
   g.regroup((a.target.level+1)%3)
   const away=wayfinder(g,view)
   assert.equal(away.title,a.title)
   assert.ok(away.story&&away.pinned)
   assert.ok(Number.isFinite(away.direction))
   assert.ok(!icon(away.icon).includes('undefined'))
   assert.match(away.route,/Torna|Scendi|Sali/)
   g.regroup(a.target.level,a.target.x,a.target.z)
   const here=wayfinder(g,view)
   assert.ok(g.storyHint.ready)
   assert.equal(here.route,levels[a.target.level].name)
   assert.equal(here.detail,g.storyHint.detail)
   assert.equal(here.title,g.storyHint.title)
  }
  g.s.stories[id].step=stages.length
  assert.equal(wayfinder(g,view).story,undefined)
 }
})

test('Arco e indicazione descrivono chi ti sta seguendo, anche se una seconda ronda è in allarme',()=>{
 const g=aboard(),[guard,security,dog]=g.s.enemies
 Object.assign(guard,{alert:76,x:5,z:0})
 Object.assign(security,{alert:88,x:-5,z:0,pursuit:'kate'})
 Object.assign(dog,{alert:90,x:-2,z:5})
 g.s.heat=76
 assert.match(wayfinder(g,view).title,/Carabiniere/)
 assert.equal(threatDirection(g,view),Math.PI/2)
 guard.alert=0;security.alert=67;security.pursuit=g.player.id
 assert.match(wayfinder(g,view).title,/Vigilanza/)
 assert.equal(threatDirection(g,view),-Math.PI/2)
})

test('La storia fissata sostituisce la staffetta, anche senza indizi, e segue lo sguardo',()=>{
 const g=aboard(),story=mission()
 g.storyHint=Object.freeze(story)
 const h=wayfinder(g,view)
 assert.equal(h.title,story.title)
 assert.equal(h.detail,story.detail)
 assert.equal(h.icon,story.icon)
 assert.equal(h.story,true)
 assert.equal(h.pinned,true)
 assert.match(h.route,/Ponte cabine/)
 assert.equal(h.direction,Math.PI/2)
 assert.equal(wayfinder(g,{yaw:Math.PI/2}).direction,0)
 assert.equal(wayfinder(g,{yaw:Math.PI}).direction,-Math.PI/2)
 g.storyHint={...story,direction:0}
 assert.equal(wayfinder(g,view).direction,0)
 g.storyHint=null
 const job=wayfinder(g,view)
 assert.equal(job.story,undefined)
 assert.equal(job.pinned,true)
 assert.match(job.title,/Giuseppe/)
})

test('Da un altro ponte si indica la prima scala giusta e resta leggibile la destinazione',()=>{
 const g=aboard(),story=mission()
 g.storyHint=story
 for(const [from,to,portal] of [[0,1,'down'],[0,2,'up'],[2,0,'cab2'],[1,0,'cab1'],[2,1,'cab2'],[1,2,'cab1']]){
  g.regroup(from,1,1)
  story.target.level=to
  const h=wayfinder(g,view),door=objects[portal]
  assert.equal(h.title,story.title)
  assert.equal(h.detail,story.detail)
  assert.ok(h.route.includes(door.label),h.route)
  assert.ok(h.route.toLowerCase().includes(levels[to].name.replace('Ponte cabine','cabine').toLowerCase()),h.route)
  assert.equal(h.direction,Math.atan2(door.x-1,1-door.z))
 }
})

test('SOS, allarme, riparo, segnalazioni e il primo biglietto non si perdono durante una storia',()=>{
 const g=aboard()
 g.storyHint=mission()
 g.s.heat=75
 assert.equal(wayfinder(g,view).priority,true)
 g.s.heat=0
 g.player.held=12
 assert.match(wayfinder(g,view).title,/fermo/)
 g.player.held=0
 g.s.heroes[2].held=30
 assert.match(wayfinder(g,view).title,/Soccorri Miky/)
 g.s.heroes[2].held=0
 g.s.hidden=true
 assert.match(wayfinder(g,view).title,/riparo/i)
 g.s.hidden=false
 g.ping={hero:'kate',id:2,x:12,z:1,level:0,label:'Aiuto',expires:25,kind:'help'}
 assert.equal(wayfinder(g,view).reply,2)
 g.s.time=25
 assert.equal(wayfinder(g,view).story,true)
 g.hints=true
 Object.assign(g.player,{x:objects.n1.x,z:objects.n1.z})
 assert.match(wayfinder(g,view).title,/Biglietto di Kate/)
 g.interact()
 assert.equal(wayfinder(g,view).story,true)
 g.regroup(0,0,0)
 g.s.time=LAMPEDUSA-20
 assert.equal(wayfinder(g,view).priority,true)
})

test('Dati incompleti o non validi non rubano il comando degli incarichi',()=>{
 const g=aboard(),s=mission(),job=wayfinder(g,view)
 for(const bad of [false,null,{},'testo',{...s,title:'  '},{...s,icon:null},{...s,detail:{}},
  {...s,ready:1},{...s,target:null},{...s,direction:NaN},{...s,target:{...s.target,x:Infinity}},
  {...s,target:{...s.target,level:11}},{...s,target:{...s.target,z:'2'}}]){
  g.storyHint=bad
  assert.deepEqual(wayfinder(g,view),job)
 }
})
