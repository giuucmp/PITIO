import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels,objects} from '../src/world.js'
import {icon} from '../src/icons.js'
import {guide} from '../src/guidance.js'

const pieces=Array.from({length:15},(_,i)=>'p'+(i+1))
const allNotes=Array.from({length:8},(_,i)=>'n'+(i+1))
const allGear=['chiave','scala','badge']
const at=(g,id)=>{
 const {x,z,level}=objects[id]
 Object.assign(g.player,{x,z,level})
}
const game=(count=0)=>{
 const g=new Game(levels)
 g.s.pieces=pieces.slice(0,count)
 return g
}
function check(g,yaw=0){
 const hint=guide(g,{yaw})
 assert(hint.title.length>0&&hint.title.length<=31,hint.title)
 assert(hint.detail.length>0&&hint.detail.length<=72,hint.detail)
 assert(!/[<>]/.test(hint.title+hint.detail))
 assert(!icon(hint.icon).includes('undefined'),hint.icon)
 if('direction'in hint)assert(Math.abs(hint.direction)<=Math.PI)
 if('priority'in hint)assert.equal(hint.priority,true)
 return hint
}
const text=h=>h.title+' '+h.detail
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' diverso da '+b)

test('La mano al tavolo, una rotazione e il foglio di Kate introducono la chiave',()=>{
 const g=game()
 let hint=check(g)
 assert.match(text(hint),/tavolo/i)
 assert.match(text(hint),/8/)
 close(hint.direction,0)
 g.interact()
 hint=check(g)
 assert.match(text(hint),/gira/i)
 close(Math.abs(hint.direction),Math.PI)
 close(check(g,Math.PI/2).direction,Math.PI/2)
 close(check(g,-Math.PI/2).direction,-Math.PI/2)
 hint=check(g,Math.PI)
 close(hint.direction,0)
 assert.match(text(hint),/Kate/i)
 assert.doesNotMatch(text(hint),/gira/i)
 at(g,'n1')
 assert.match(text(check(g)),/mano/i)
 g.interact()
 const next=check(g)
 assert.match(text(next),/chiave/i)
 assert.match(text(next),/poppa/i)
 assert.equal(next.direction,undefined,'La guida non punta alla chiave nascosta')
 at(g,'chiave')
 g.interact()
 assert.match(text(check(g)),/giornale di bordo/i)
})

test('Una tappa conclusa, un indizio noto o un incarico affidato cambiano zona senza svelare il pezzo',()=>{
 const g=game()
 g.s.briefed=true
 g.s.gear=[...allGear]
 g.s.notes=['n1','n2','n3']
 const hint=check(g)
 assert.match(text(hint),/prua/i)
 assert.equal(hint.direction,undefined)
 g.s.pieces=['p1','p3']
 const next=check(g)
 assert.match(text(next),/poppa/i)
 assert.equal(next.direction,undefined)
 g.s.pieces=['p2','p3','p4']
 g.s.heroes[2].mission={id:'p1'}
 assert.match(text(check(g)),/garage|ponte sole/i)
})

test('Se manca un solo pezzo la guida risale ai prerequisiti e indica la scala giusta',()=>{
 const g=game()
 g.s.time=LINOSA
 g.s.notes=[...allNotes]
 g.s.pieces=pieces.filter(id=>id!=='p15')
 g.regroup(2)
 assert.match(text(check(g)),/cabine/i)
 close(Math.abs(check(g).direction),Math.PI)
 g.regroup(0)
 assert.match(text(check(g)),/chiave/i)
 assert.equal(check(g).direction,undefined)
 g.s.gear.push('chiave')
 const down=check(g)
 assert.match(text(down),/garage/i)
 close(down.direction,Math.atan2(objects.down.x,-objects.down.z))
 g.regroup(1)
 assert.match(text(check(g)),/badge/i)
 g.s.gear.push('badge')
 assert.match(text(check(g)),/cabine/i)
 g.regroup(0)
 assert.match(text(check(g)),/ponte sole/i)
 g.regroup(2)
 assert.match(text(check(g)),/Barbara/i)
 assert.equal(check(g).direction,undefined)
})

test('Gli oggetti sotto mano seguono la stessa sequenza di requisiti dell’azione',()=>{
 const g=game()
 at(g,'p11')
 assert.match(text(check(g)),/Linosa/i)
 g.s.time=LINOSA
 assert.match(text(check(g)),/chiave/i)
 g.s.gear.push('chiave')
 assert.match(text(check(g)),/badge/i)
 g.s.gear.push('badge')
 assert.match(text(check(g)),/infraross/i)
 g.power()
 assert.match(text(check(g)),/sigillo/i)
 at(g,'p8')
 assert.match(text(check(g)),/Kate/i)
 g.occupied=id=>id==='kate'
 assert.match(text(check(g)),/avvisa/i)
 delete g.occupied
 g.call('kate')
 g.player.cd=3.1
 assert.match(text(check(g)),/4 s/)
 g.player.cd=0
 assert.match(text(check(g)),/arancin/i)
})

test('La stanza buia e la lettura del manifesto precedono la raccolta',()=>{
 const g=game()
 Object.assign(g.player,{x:-36.5,z:5.8})
 assert.match(text(check(g)),/manifesto/i)
 g.interact()
 assert.match(text(check(g)),/torcia/i)
 g.toggleLight()
 assert.match(text(check(g)),/pezzo/i)
 g.interact()
 assert.doesNotMatch(text(check(g)),/manifesto/i)
 g.toggleLight()
 assert.notEqual(check(g).title,'Stanza al buio','Una stanza già ripulita non richiede la torcia')
})

test('Allerta, cane, riparo e soccorso hanno precedenza sulla rotta ordinaria',()=>{
 const g=game()
 at(g,'p1')
 const dog=g.s.enemies.find(e=>e.level===0&&e.kind==='cane')
 dog.alert=g.s.heat=76
 assert.equal(check(g).priority,true)
 assert.match(text(check(g)),/cane|fiut/i)
 g.s.hidden=true
 assert.match(text(check(g)),/riparo/i)
 g.s.hidden=false
 dog.alert=g.s.heat=0
 const camera=g.s.enemies.find(e=>e.level===0&&e.kind==='camera')
 dog.alert=89
 dog.pursuit='kate'
 camera.alert=g.s.heat=60
 assert.match(text(check(g)),/telecamera/i)
 camera.alert=g.s.heat=dog.alert=0
 g.s.noise=1.5
 assert.match(text(check(g)),/folla/i)
 g.s.noise=0
 const h=g.s.heroes.find(h=>h.id==='kate')
 Object.assign(h,{x:g.player.x+8,z:g.player.z,held:30})
 let hint=check(g)
 assert.equal(hint.priority,true)
 assert.match(text(hint),/Kate/i)
 close(hint.direction,Math.PI/2)
 h.level=1
 assert.match(text(check(g)),/garage/i)
 g.player.held=12.1
 assert.match(text(check(g)),/13 s/)
})

test('Soglia di otto, scalo, tratto finale e ultimo minuto restano distinti',()=>{
 const g=game(7)
 g.s.notes=['n1']
 assert.doesNotMatch(text(check(g)),/sbarco dal telefono/i)
 g.s.pieces=pieces.slice(0,8)
 assert.match(text(check(g)),/telefono/i)
 g.s.pieces=pieces.slice(0,10)
 assert.match(text(check(g)),/Linosa/i)
 g.s.time=LINOSA
 g.arrive()
 g.s.gear=[...allGear]
 assert.doesNotMatch(text(check(g)),/5 dopo Linosa/i)
 g.s.pieces=pieces.slice(0,7)
 g.s.time=LAMPEDUSA-22
 assert.equal(check(g).priority,true)
 assert.match(text(check(g)),/1 pezzo/i)
 g.s.pieces=[...pieces]
 assert.match(text(check(g)),/15/)
 assert.match(text(check(g)),/telefono/i)
})

test('In piazza la freccia segue il contratto del minuto, non un cliente già servito',()=>{
 const g=game(8)
 g.sail()
 const customer=g.contract
 const hint=check(g)
 assert(text(hint).includes(customer.label))
 assert(text(hint).includes('+'+customer.bonus))
 close(hint.direction,Math.atan2(objects[customer.id].x-g.player.x,g.player.z-objects[customer.id].z))
 at(g,customer.id)
 g.trade(customer.min)
 assert.match(text(check(g)),/fum\.io/i)
 assert.match(text(check(g)),/prossimo contratto/i)
 assert.equal(check(g).direction,undefined)
 g.s.time+=60
 g.newContract()
 assert(text(check(g)).includes(g.contract.label))
})

test('Il suggerimento di attesa resta discreto, scompare all’ultimo turno e cede il posto all’allarme',()=>{
 const g=game(4)
 g.s.hidden=true
 assert.doesNotMatch(text(check(g)),/prossimo turno/)
 g.s.jobStep=g.job.total
 assert.match(text(check(g)),/Incarichi.*prossimo turno/)
 g.s.heat=19
 assert.match(text(check(g)),/allerta/)
 g.s.heat=0;g.s.time=LINOSA-45;g.changeShift()
 g.s.jobStep=g.job.total
 assert.doesNotMatch(text(check(g)),/prossimo turno/)
})

test('Un rifiuto non genera una freccia verso un cliente in attesa',()=>{
 const g=game(8)
 g.sail()
 const id=g.contract.id
 at(g,id)
 assert.equal(g.trade(90).kind,'rejected')
 const h=check(g)
 assert.equal(h.direction,undefined)
 assert.match(text(h),/25 s/)
 g.s.time+=25
 assert.match(text(check(g)),/mano/i)
})

test('Se gli altri due pezzi sono già assegnati la guida non offre bersagli duplicati',()=>{
 const g=game(8)
 g.locks=new Map([['p9','miky'],['p10','kate']])
 g.s.gear=[...allGear]
 const h=check(g)
 assert.equal(h.direction,undefined)
 assert.match(text(h),/compagni/i)
 assert.match(text(h),/telefono/i)
})

test('La guida è pura e resta compatta per ogni punto e ogni combinazione di attrezzi',()=>{
 const g=game()
 for(const time of [0,LINOSA,LAMPEDUSA-12]){
  for(let mask=0;mask<8;mask++){
   g.s.time=time
   g.s.gear=allGear.filter((_,i)=>mask&(1<<i))
   for(const item of Object.values(objects)){
    if(item.level===3)continue
    at(g,item.id)
    check(g)
   }
  }
 }
 g.s.time=LINOSA
 for(const id of pieces){
  g.s.pieces=pieces.filter(i=>i!==id)
  g.s.notes=[...allNotes]
  for(const level of [0,1,2]){
   g.regroup(level)
   const copy=structuredClone(g.s)
   check(g,Math.PI*7)
   assert.deepEqual(g.s,copy)
  }
 }
})

test('All’ultimo minuto la guida non suggerisce la torcia per un sigillo già riservato',()=>{
 const g=game(6)
 g.s.pieces.push('p8')
 g.s.briefed=true;g.s.notes=[...allNotes];g.s.gear=[...allGear]
 g.s.time=LAMPEDUSA-38
 g.call('barbara')
 at(g,'p7');g.player.x-=5
 assert.match(text(check(g)),/torcia/i)
 g.locks=new Map([['p7','giuseppe']])
 assert.match(check(g).title,/Manca 1 pezzo/i)
 assert.equal(check(g).priority,true)
 g.locks.clear()
 assert.match(text(check(g)),/torcia/i)
})
