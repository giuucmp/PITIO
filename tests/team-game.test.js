import {test} from 'node:test'
import assert from 'node:assert/strict'
import {levels,objects} from '../src/world.js'
import {TeamGame} from '../net/team-game.js'
import {LINOSA,LAMPEDUSA} from '../src/game.js'

function team(n=2){
 const g=new TeamGame(levels)
 g.setRoster(['giuseppe','barbara','miky','kate'].slice(0,n))
 return g
}
const at=(g,id,target)=>{
 const {x,z,level}=objects[target]
 Object.assign(g.focus(id),{x,z,level})
}
test('Quattro joystick indipendenti, un solo orologio, poteri e luci personali',()=>{
 const g=team(4)
 g.focus('kate')
 g.power()
 g.focus('giuseppe')
 g.toggleLight()
 g.tick(.5,{giuseppe:{z:1},barbara:{x:1},miky:{x:-1,sneak:true},kate:{z:-1}})
 assert.equal(g.s.time,.5)
 assert.ok(g.focus('giuseppe').z>1.8)
 assert.equal(g.s.light,true)
 assert.ok(g.focus('barbara').x>.4)
 assert.equal(g.s.light,false)
 assert.ok(g.focus('miky').x>.55)
 assert.equal(g.focus('miky').sneak,true)
 assert.ok(g.focus('kate').z<0)
 assert.equal(Math.round(g.player.fx*10),215)
 assert.equal(g.s.decoy.level,0)
})
test('Il portale cambia solo il ponte del partecipante che lo attraversa',()=>{
 const g=team(4)
 at(g,'barbara','down')
 g.interact('down')
 g.tick(.3,{giuseppe:{x:1}})
 assert.equal(g.focus('barbara').level,1)
 assert.equal(g.s.grace>0,true)
 assert.equal(g.focus('giuseppe').level,0)
 assert.ok(g.player.x>1)
 assert.equal(g.s.grace,0)
 assert.equal(g.focus('miky').level,0)
})
test('Un telefono non ruba il personaggio a un secondo giocatore',()=>{
 const g=team()
 at(g,'giuseppe','p4')
 assert.equal(g.interaction().kind,'request')
 assert.equal(g.switchTo('barbara'),false)
 assert.equal(g.s.active,'giuseppe')
 assert.equal(g.switchTo('miky'),true)
 assert.ok(g.occupied('miky'))
 assert.ok(!g.occupied('giuseppe'))
 assert.ok(g.occupied('barbara'))
})
test('Un agente reagisce al giocatore visibile anche se il più vicino è nascosto',()=>{
 const g=team()
 g.s.assist=90
 const guard=g.s.enemies[0]
 g.s.enemies=[guard]
 Object.assign(guard,{x:16,z:-4,yaw:0})
 Object.assign(g.focus('barbara'),{x:16,z:-3.8})
 g.s.hidden=true
 Object.assign(g.focus('giuseppe'),{x:16,z:-2.8})
 g.tick(1)
 assert.equal(guard.pursuit,'giuseppe')
 assert.ok(g.s.heat>30)
 g.focus('barbara');assert.equal(g.s.heat,0)
})
function captured(){
 const g=team(4)
 const guard=g.s.enemies[0]
 g.s.enemies=[guard]
 Object.assign(guard,{x:16,z:-4,yaw:0})
 g.s.assist=90
 Object.assign(g.focus('giuseppe'),{x:16,z:-2.8})
 g.tick(3)
 return g
}
test('Una cattura concede un recupero reale in prossimità, altrimenti Petrusa',()=>{
 const g=captured()
 assert.equal(g.s.phase,'ship')
 assert.ok(g.focus('giuseppe').held>0)
 g.focus('barbara')
 assert.equal(g.rescue('giuseppe'),false)
 Object.assign(g.player,{x:16,z:-2})
 assert.equal(g.rescue('giuseppe'),true)
 assert.equal(g.rescue('giuseppe'),false)
 assert.ok(g.focus('giuseppe').held===0&&g.s.grace>4)
 const h=captured()
 h.tick(51)
 assert.equal(h.s.phase,'caught')
})
test('Il checkpoint condiviso salva l’inventario, rimuove fermi e dà tregua su ogni schermo',()=>{
 const g=team(4)
 g.s.pieces=Array.from({length:8},(_,n)=>'p'+(n+1))
 at(g,'kate','p10')
 assert.equal(g.sail(LINOSA),true)
 assert.equal(g.s.time,LINOSA)
 assert.ok(g.s.heroes.every(a=>{g.focus(a.id);return g.s.grace>0}))
 assert.equal(g.focus('kate').level,2)
 g.s.pieces.push('p12');g.retry()
 assert.equal(g.s.pieces.length,8)
 assert.equal(g.s.time,LINOSA)
 assert.equal(g.sail(),true)
 assert.equal(g.s.time,LAMPEDUSA)
 assert.ok(g.s.heroes.every(a=>a.level===3))
 assert.equal(g.save.phase,'market')
})
test('Se uno si scollega durante il fermo, gli altri non rimangono bloccati',()=>{
 const g=captured()
 g.setRoster(['kate','miky','barbara'])
 g.tick(1)
 assert.equal(g.focus('giuseppe').held,0)
 assert.equal(g.s.phase,'ship')
})
test('L’ultimo membro che lascia il ponte richiama i compagni in ricerca',()=>{
 for(const exit of ['scale','disconnessione']){
  const g=team()
  g.focus('giuseppe');assert.ok(g.scout('miky'))
  const scout=g.s.heroes.find(h=>h.id==='miky')
  g.regroup(1,0,6)
  assert.ok(scout.mission)
  assert.equal(scout.level,0)
  if(exit==='scale'){
   g.focus('barbara');g.regroup(1,0,6)
  }else g.setRoster(['giuseppe'])
  assert.equal(scout.mission,null)
  assert.equal(scout.level,1)
  assert.equal(g.nav[1].open(scout.x,scout.z),true)
 }
})
