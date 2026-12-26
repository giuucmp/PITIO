import {test} from 'node:test'
import assert from 'node:assert/strict'
import {arrange} from '../src/score.js'
import {impact} from '../src/director.js'
import {Game,LINOSA,LAMPEDUSA,END} from '../src/game.js'
import {levels} from '../src/world.js'
import {locationMix} from '../src/ambience.js'

// Contiamo differenze scritte nell'organico e nel ritmo. Il piccolo
// scarto casuale di volume a ogni esecuzione non vale come variazione.
for(const [mode,bpm,duration,minimum] of [
 ['game',83,LAMPEDUSA,25],['dark',71,LAMPEDUSA,8],['market',114,END-LAMPEDUSA,9]
]){
 test('Partitura di '+mode+' per l’intera tratta entro il limite di note per secondo',t=>{
  const count=Math.floor(duration*bpm/1920),beats=duration*bpm/15,patterns=new Set()
  let notes=0,densest=0
  for(let phrase=0;phrase<Math.ceil(beats/128);phrase++){
   const pattern=[]
   for(let i=0;i<8;i++){
    const index=phrase*8+i
    if(index*16>=beats)break
    const bar=arrange(mode,index).filter(e=>index*16+e.beat<beats)
    pattern.push(bar.map(({beat,voice,note})=>[beat,voice,note]))
    notes+=bar.length
    densest=Math.max(densest,bar.length)
    for(const [j,event] of bar.entries()){
     assert.ok(event.beat>=0&&event.beat<16&&(!j||bar[j-1].beat<=event.beat))
     assert.ok(event.velocity>0&&event.velocity<.65&&event.duration>0)
    }
   }
   if(phrase<count)patterns.add(JSON.stringify(pattern))
  }
  t.diagnostic(mode+' · '+patterns.size+' frasi diverse su '+count+', '+notes+' note, picco '+densest+' per battuta')
  assert.ok(patterns.size>=minimum)
  assert.ok(densest<=26)
  assert.ok(notes/duration<(mode==='market'?8.8:3.35))
 })
}

test('Lo stacco orchestrale coincide con la rottura e distingue i due scali di sei secondi',()=>{
 const tick=15/96,bar=Math.floor(impact/(tick*16))
 assert.ok(arrange('intro',bar).some(e=>e.voice==='boom'&&Math.abs((bar*16+e.beat)*tick-impact)<.025))
 assert.notDeepEqual(arrange('Linosa',0),arrange('Lampedusa',0))
 for(const stage of ['Linosa','Lampedusa']){
  assert.ok(arrange(stage,1).length>3)
  assert.deepEqual(arrange(stage,2),[])
 }
})

test('Al ponte sole vento e mare cambiano di notte, gli uccelli arrivano con l’alba',()=>{
 const game=new Game(levels)
 function mix(time,level=2){
  Object.assign(game.player,{level,x:16,z:9})
  game.s.time=time
  return locationMix({mode:'game',game})
 }
 const night=mix(230),night2=mix(247),arrival=mix(LINOSA+18),off=mix(LINOSA+220)
 assert.notEqual(night.water,night2.water)
 assert.notEqual(night.wind,night2.wind)
 assert.equal(night.birds,0)
 assert.ok(arrival.birds>night.birds&&arrival.birds>off.birds)
 assert.ok(mix(LINOSA+20,1).engine<mix(LINOSA+210,1).engine*.72)
})

test('Un arrivo sotto quota si sente dal porto anche se la partita finisce nel garage',()=>{
 const game=new Game(levels)
 game.s.phase='lost'
 game.s.time=LAMPEDUSA
 Object.assign(game.player,{x:16,z:9,level:1})
 const mix=locationMix({game,mode:'game'})
 assert.ok(mix.birds>.04&&mix.water>.1)
 assert.equal(mix.engine,0)
})
