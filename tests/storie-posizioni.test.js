import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game.js'
import {levels} from '../src/world.js'
import {episodes,routeFor,storyAt} from '../src/stories.js'

test('4 storie, due percorsi distinti. Tutte le postazioni raggiungibili senza rubare la mano a un altro oggetto',()=>{
 const g=new Game(levels),issues=[]
 assert.deepEqual(episodes.map(e=>e.hero),['barbara','giuseppe','miky','kate'])
 const poses=new Map()
 for(const [id,episode] of episodes.entries()){
  const routes=[0,1].map(path=>routeFor(id,path))
  assert.notDeepEqual(routes[0],routes[1])
  for(const [path,route] of routes.entries()){
   assert.ok(route.length>=6)
   assert.ok(route.some(s=>s.skill===episode.hero))
   assert.ok(route.some(s=>s.kind==='choice'))
   assert.equal(new Set(route.map(s=>s.target.level)).size,3)
   const tasks=new Set()
   for(const [step,s] of route.entries()){
    if(s.kind!=='stop')tasks.add(s.kind)
    const a=s.target,l=levels[a.level],nav=g.nav[a.level]
    const b={x:0,z:a.level===0?0:6}
    const same=(o)=>o.x===a.x&&o.z===a.z
    if(!nav.open(a.x,a.z)||(!nav.clear(b,a,.3)&&!nav.path(b,a).length))issues.push([s.title,'inaccessibile'])
    const near=l.items.filter(o=>Math.hypot(o.x-a.x,o.z-a.z)<2.5&&nav.clear(a,o))
    if(near.length)issues.push([s.title,'oggetto vicino',near.map(o=>o.id)])
    if(Math.abs(a.x)>l.w/2-.65||Math.abs(a.z)>l.d/2-.65)issues.push([s.title,'fuori dalla nave'])
    if(!a.asset.startsWith('st_'))issues.push([s.title,'modello'])
    if(s.title.length>24||!s.line||s.line.length>155)issues.push([s.title,'dialogo o azione troppo lunga'])
    if(step&&same(route[step-1].target)&&a.level===route[step-1].target.level)issues.push([s.title,'stessa tappa'])
    poses.set(a.level+':'+a.x+','+a.z,a)
    g.s.stories[id]={step,path}
    assert.deepEqual(storyAt(g.s,id).target,a)
   }
   assert.ok(tasks.size>=3)
  }
 }
 assert.equal(new Set([...poses.values()].map(q=>q.asset)).size,13)
 assert.deepEqual(issues,[])
})

