import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game.js'
import {levels,objects} from '../src/world.js'

test('Le traiettorie degli NPC non si bloccano agli spigoli neppure con passi più corti della cella',()=>{
 const g=new Game(levels),blocked=[]
 for(const [index,l] of levels.entries())for(const item of l.items)for(const to of l.items)if(item!==to){
  const a={x:item.x,z:item.z};let ct=0
  while(ct++<1000&&Math.hypot(a.x-to.x,a.z-to.z)>1.1){
   if(g.nav[index].follow(a,to,.164))break
  }
  if(Math.hypot(a.x-to.x,a.z-to.z)>1.1)blocked.push([item.id,to.id])
 }
 assert.deepEqual(blocked,[])
})
test('Il primo angolo del percorso di poppa lascia spazio di manovra per il joystick',()=>{
 const nav=new Game(levels).nav[0],a={x:-42.712110884,z:3.28605252}
 const path=nav.path(a,objects.h4)
 const waypoint=path.find(c=>nav.clear(a,c,.295))
 assert.ok(waypoint)
 assert.ok(Math.hypot(waypoint.x-a.x,waypoint.z-a.z)>.1)
})
test('Rex fiuta l’esca oltre un angolo e gira intorno alle casse, ma non attraversa la paratia chiusa',()=>{
 for(const size of [4,20]){
  const spaces=levels.map(l=>({...l,w:38,d:20,items:[],patrols:[],walls:[]}))
  spaces[0].walls.push({x:8,z:0,w:1,d:size})
  spaces[0].patrols=[{kind:'cane',route:[[6,0]]},{kind:'security',route:[[6,0]]}]
  const g=new Game(spaces)
  g.call('kate');Object.assign(g.player,{x:10,z:0})
  g.power()
  const [dog,guard]=g.s.enemies
  g.tick(.1)
  if(size===4)assert.equal(dog.diverted,'kate')
  else assert.ok(!dog.diverted)
  assert.ok(!guard.diverted)
  for(let i=0;i<60;i++){
   g.tick(.08)
   assert.ok(g.nav[0].open(dog.x,dog.z))
  }
  assert.equal(dog.x>9,size===4)
 }
})

test('Rex annusa l’arancina senza sovrapporsi a chi la copre, poi si avvicina appena i piedi si spostano',()=>{
 const ship=levels.map(l=>({...l,w:38,d:20,items:[],patrols:[],walls:[]}))
 for(const dt of [.01,.033,.08]){
  const g=new Game(ship)
  g.call('kate');Object.assign(g.player,{x:10,z:0})
  g.power()
  const rex={kind:'cane',x:7,z:0,level:0,yaw:0,moving:false}
  const tick=()=>g.divert(rex,g.nav[0],dt)
  for(let t=0;t<3;t+=dt)assert.ok(tick())
  assert.equal(rex.diverted,'kate')
  assert.ok(rex.x>=8.88&&rex.x<9.06,'muso nella gamba a '+dt+' s, x='+rex.x)
  assert.ok(!rex.moving)
  g.player.z=2
  for(let t=0;t<2;t+=dt)tick()
  assert.ok(Math.abs(rex.x-9.45)<.01)
  assert.ok(!rex.moving)
 }
})

test('Con l’esca oltre la paratia degli alloggi, Rex prende la porta prima di fermarsi',()=>{
 const g=new Game(levels),dog=g.s.enemies.find(e=>e.kind==='cane'&&e.level===0)
 g.call('kate')
 Object.assign(g.player,{x:27.5,z:8})
 Object.assign(dog,{x:28.5,z:8})
 g.power()
 const {decoy}=g.s,nav=g.nav[0]
 assert.ok(!nav.clear(dog,decoy)&&nav.smell(dog,decoy))
 for(let i=0;i<150;i++){
  g.tick(1/30)
  assert.ok(nav.open(dog.x,dog.z))
 }
 assert.ok(nav.clear(dog,decoy),'Rex è rimasto al di là della parete')
 assert.equal(dog.diverted,'kate')
 assert.ok(Math.abs(Math.hypot(dog.x-decoy.x,dog.z-decoy.z)-1.03)<.005)
})
