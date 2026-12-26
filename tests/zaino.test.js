import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {inventory,applyInventory} from '../src/packets.js'
import {levels,objects,posters} from '../src/world.js'
import {diary,zainoMarkup} from '../src/zaino.js'

test('Zaino • il diario segue la raccolta, anche dei compagni, senza riordinare i pezzi del mercato',()=>{
 const g=new Game(levels),s=g.s
 g.collectPiece(objects.p8,s.heroes[3])
 g.collectPiece(objects.p1,s.heroes[2],true)
 g.collectPiece(objects.p4,s.heroes[1])
 assert.equal(g.collectPiece(objects.p1,g.player),false)
 const original=structuredClone(s)
 const {entries,counts,missing}=diary(s)
 assert.deepEqual(entries.map(r=>[r.number,r.who,r.place,r.deck]),[
  [1,'Kate','Scialuppa n. 2','Ponte sole'],
  [2,'Miky','Salottino','Ponte cabine'],
  [3,'Barbara','Piano bar','Ponte cabine']
 ])
 assert.deepEqual(counts,{giuseppe:0,barbara:1,miky:1,kate:1})
 assert.equal(missing,0)
 const html=zainoMarkup(g,'Nessun attrezzo')
 assert.ok(html.indexOf('Piano bar')<html.indexOf('Salottino'))
 assert.ok(html.indexOf('Salottino')<html.indexOf('Scialuppa n. 2'))
 assert.deepEqual(s,original)
})

test('Zaino • se Barbara parte di sua iniziativa il ritrovamento resta suo anche dopo un cambio di controllo',()=>{
 const g=new Game(levels)
 g.s.enemies=[]
 g.tick(228)
 assert.ok(g.events.some(e=>e.type==='piece'&&e.automatic&&e.hero==='barbara'))
 assert.equal(g.player.id,'giuseppe')
 const result=diary(g.s)
 assert.deepEqual(result.entries.map(r=>[r.who,r.place]),[['Barbara','Salottino']])
 assert.equal(result.counts.barbara,1)
 g.call('barbara')
 assert.equal(g.player.id,'barbara')
 assert.deepEqual(diary(g.s),result)
})

test('Zaino • nessun luogo, quadro o nome di oggetto da scoprire compare in anteprima',()=>{
 const g=new Game(levels)
 g.s.foundBy.p8='kate'
 const empty=zainoMarkup(g,'Nessun attrezzo')
 assert.match(empty,/Nessun attrezzo/)
 assert.match(empty,/data-do="notes"/)
 assert.match(empty,/data-do="crew"/)
 for(const it of Object.values(objects).filter(i=>['art','gear','piece','note'].includes(i.type)))
  assert.ok(!empty.includes(it.label),it.label)
 assert.equal(diary(g.s).counts.kate,0)
 g.s.arts=['a3','a2']
 g.s.notes=['n1']
 const html=zainoMarkup(g,'Nessun attrezzo')
 assert.deepEqual([...html.matchAll(/data-do="art:(a\d)"/g)].map(m=>m[1]),['a3','a2'])
 assert.ok(html.includes(posters.a2[1])&&html.includes(posters.a3[1]))
 for(const [key,[file,title]] of Object.entries(posters)){
  assert.ok(!html.includes('/art/'+file+'.webp'))
  if(!g.s.arts.includes(key))assert.ok(!html.includes(file)&&!html.includes(title))
 }
})

test('Zaino • uno scalo precedente a foundBy non viene attribuito al giocatore attuale o al personaggio richiesto',()=>{
 const original=new Game(levels)
 original.s.pieces=['p4','p8']
 original.s.time=LINOSA
 original.arrive()
 delete original.save.foundBy
 const g=new Game(levels,original.save)
 assert.equal(g.s.pieces.length,2)
 const first=diary(g.s)
 assert.equal(first.missing,2)
 assert.deepEqual(first.entries.map(r=>r.who),[null,null])
 assert.deepEqual(first.counts,{giuseppe:0,barbara:0,miky:0,kate:0})
 g.collectPiece(objects.p11)
 const {entries,missing,counts}=diary(g.s)
 assert.equal(missing,2)
 assert.equal(entries[0].place,'Piano bar')
 assert.equal(entries[2].who,'Giuseppe')
 assert.equal(counts.giuseppe,1)
 const html=zainoMarkup(g,'Nessun attrezzo')
 assert.match(html,/2 recuperi senza nome/)
 assert.match(html,/Non registrato/)
})

test('Zaino • eventuali riferimenti sconosciuti nel salvataggio non danno luogo a nomi o link inventati',()=>{
 const g=new Game(levels)
 g.s.pieces=['p6','precedente','n1']
 g.s.foundBy={p6:'constructor',precedente:'<x-prova>',n1:'__proto__'}
 g.s.arts=['a1','constructor','<x-prova>']
 const {entries,missing}=diary(g.s)
 assert.equal(missing,3)
 assert.equal(entries[0].place,'Telone del camion')
 assert.ok(entries.slice(1).every(r=>!r.place&&!r.deck))
 const html=zainoMarkup(g,'Nessun attrezzo')
 assert.doesNotMatch(html,/<x-prova>|constructor|__proto__|Biglietto di Kate|undefined/)
 assert.equal(html.match(/data-do="art:/g).length,1)
})

test('Zaino • i totali senza ricevute non permettono di dire quale pezzo è stato venduto',()=>{
 const g=new Game(levels)
 g.s.pieces=['p8','p1']
 g.s.sold=1
 g.s.cash=48
 assert.ok(diary(g.s).entries.every(row=>!row.sold))
 assert.match(zainoMarkup(g,''),/data-z="stock">1 pezzo/)
 delete g.s.sold
 delete g.s.cash
 const html=zainoMarkup(g,'')
 assert.doesNotMatch(html,/NaN|undefined/)
 for(const field of ['stock','sold','cash'])assert.ok(html.includes('data-z="'+field+'">–</span>'))
})

test('Zaino • il pacchetto della squadra distingue recuperi, scorta e vendite senza assegnare al venditore il ritrovamento',()=>{
 const server=new Game(levels),client=new Game(levels)
 for(let i=1;i<=15;i++)server.collectPiece(objects['p'+i],server.s.heroes[i%4])
 server.s.time=LAMPEDUSA
 server.arrive()
 Object.assign(server.s,{sold:2,cash:147,deals:[{hero:'giuseppe',piece:'p1'},{hero:'kate',piece:'p2'}]})
 applyInventory(client,structuredClone(inventory(server)))
 const {entries,counts}=diary(client.s)
 assert.equal(entries.length,15)
 assert.equal(entries[0].who,'Barbara')
 assert.equal(counts.giuseppe,3)
 assert.equal(counts.barbara,4)
 const html=zainoMarkup(client,'Nessun attrezzo')
 assert.match(html,/data-z="total">15/)
 assert.match(html,/data-z="stock">13 pezzi/)
 assert.match(html,/data-z="sold">2</)
 assert.match(html,/data-z="cash">147</)
 assert.doesNotMatch(html,/data-do="crew"/)
})
