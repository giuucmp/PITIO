import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA} from '../src/game.js'
import {levels} from '../src/world.js'
const simple=(props={})=>{
 const all=levels.map(l=>({...l,items:[],patrols:[],walls:[]}))
 all[0].items=[{id:'p1',x:11,z:1,type:'piece',label:'Salone',...props}]
 return new Game(all)
}
test('Un incarico usa lo stesso percorso dei compagni e accredita un solo pezzo',()=>{
 const g=simple(),h=g.s.heroes[1]
 g.levels[0].walls=[]
 assert.ok(g.scout(h.id));g.tick(.25)
 assert.ok(h.x> -1.3&&h.x<0)
 assert.equal(g.s.pieces.length,0)
 assert.equal(g.scout('miky'),false)
 g.tick(15)
 assert.deepEqual(g.s.pieces,['p1'])
 assert.equal(g.contribution(h.id),1)
 assert.equal(g.contribution('giuseppe'),0)
 assert.equal(g.events.filter(e=>e.type==='piece'&&e.automatic).length,1)
 assert.ok(Math.hypot(h.x,h.z)<4)
})
test('Il compagno non prende sigilli, oggetti chiusi, al buio o già sotto mano',()=>{
 for(const item of [{id:'p8'},{id:'p11',after:true},{need:'chiave'},{dark:true},{x:1}]){
  const g=simple(item)
  assert.equal(g.scout('barbara'),false)
  g.tick(250)
  assert.equal(g.s.pieces.length,0)
 }
})
test('Se la squadra è bloccata gli NPC prendono iniziativa, una sola volta per incarico',()=>{
 const g=simple()
 g.tick(140);assert.equal(g.s.pieces.length,0)
 g.tick(75);assert.equal(g.s.pieces.length,1)
 g.tick(50);assert.equal(g.s.pieces.length,1)
})
test('Una chiamata, il richiamo o il cambio ponte interrompono la ricerca, senza doppioni',()=>{
 for(const key of ['call','recall','regroup']){
  const g=simple()
  g.scout('miky');g.tick(1)
  if(key==='regroup')g.regroup(1)
  else g[key]('miky')
  assert.equal(g.s.heroes.find(h=>h.id==='miky').mission,null)
  g.tick(12);assert.equal(g.s.pieces.length,0)
 }
})
test('La ricognizione su una nave vera raggiunge oggetti solo attraverso le aperture',()=>{
 const g=new Game(levels)
 g.s.enemies=[];g.s.time=LINOSA+1;g.s.turn=8
 const h=g.s.heroes[2]
 assert.ok(g.scout(h.id))
 for(let i=0;i<550&&h.mission;i++){
  const prev={x:h.x,z:h.z}
  g.tick(.1)
  assert.ok(Math.hypot(prev.x-h.x,prev.z-h.z)<.5)
  assert.ok(g.nav[0].open(h.x,h.z))
 }
 assert.ok(g.s.gear.length+g.contribution(h.id)===1)
})

test('Dopo Linosa il Salottino resta a chi si avvicina anche se il primo tocco tarda',()=>{
 const g=new Game(levels)
 g.regroup(0,18.35,2)
 g.s.time=LINOSA;g.arrive()
 const resumed=new Game(levels,g.save)
 resumed.tick(4)
 assert.equal(resumed.stock,0)
 resumed.tick(.55,{x:-1,z:0})
 assert.equal(resumed.near()?.id,'p1')
 resumed.interact()
 assert.equal(resumed.stock,1)
 assert.equal(resumed.s.foundBy.p1,'giuseppe')
})

test('Un cercatore autonomo cede il passo a chi entra nella zona del pacco',()=>{
 const g=simple()
 g.s.time=185
 g.tick(.25)
 assert.equal(g.s.heroes[1].mission?.id,'p1')
 Object.assign(g.player,{x:6.4,z:1})
 g.tick(12)
 assert.equal(g.s.heroes[1].mission,null)
 assert.equal(g.stock,0)
 g.tick(.95,{x:1,z:0})
 g.interact()
 assert.equal(g.s.foundBy.p1,'giuseppe')
})
test('Il compagno non anticipa nemmeno il secondo giocatore umano, su un ponte in comune',()=>{
 const g=simple()
 Object.assign(g.s.heroes[3],{x:7.7,z:1})
 g.occupied=id=>id==='kate'||id==='giuseppe'
 g.s.time=185
 g.tick(1)
 assert.ok(g.s.heroes.every(h=>!h.mission))
})
