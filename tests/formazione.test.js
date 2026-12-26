import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {storyAt} from '../src/stories.js'

test('Davanti a un oggetto interattivo i compagni automatici lasciano libero il centro',()=>{
 const g=new Game(levels),s=g.s
 const check=(title,t,p)=>{
  const nav=g.nav[t.level]
  const line=Math.hypot(p.x-t.x,p.z-t.z)
  const dx=(t.x-p.x)/line,dz=(t.z-p.z)/line
  const inside=h=>{
   const along=(h.x-p.x)*dx+(h.z-p.z)*dz
   const side=Math.abs((h.x-p.x)*dz-(h.z-p.z)*dx)
   return side<.56&&along>-.05&&along<line+.46
  }
  g.regroup(t.level,p.x,p.z)
  s.grace=20
  for(const [j,h] of s.heroes.slice(1).entries()){
   h.x=p.x+dx*(.4+j*.4);h.z=p.z+dz*(.4+j*.4)
   h.goal={x:h.x,z:h.z};h.change=s.time+6+j
  }
  for(let k=0;k<100;k++)g.tick(1/30)
  const free=s.heroes.slice(1).every(h=>!inside(h)&&Math.hypot(h.x-p.x,h.z-p.z)>.68&&nav.open(h.x,h.z))
  assert.ok(free,title+' '+s.heroes.slice(1).map(h=>h.id+' '+h.x.toFixed(2)+' '+h.z.toFixed(2)))
 }
 check('Tavolo',objects.hub,{x:0,z:0})
 check('Pacchetto',objects.p1,{x:15,z:3.6})
 g.trackedStory=0;s.stories[0].step=1
 const t=storyAt(s,0).target
 check('Trolley',t,{x:t.x,z:t.z+1.6})
 g.trackedStory=3
 const food=storyAt(s,3).target
 check('Vassoio',food,{x:food.x-1.6,z:food.z})
})
