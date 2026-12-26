import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {Game} from '../src/game.js'
import {streetSound,streetCues} from '../src/street.js'
import {BUS_STOP,BUS_ARRIVAL,BUS_DEPARTURE} from '../src/bus.js'
import {levels} from '../src/world.js'
import {spatial, surface, locationMix, prologue} from '../src/ambience.js'
import {sound} from '../src/audio.js'
import {fragment, release, impact} from '../src/director.js'
import {script,opening} from '../src/dialogue.js'
import {lines} from '../src/intro.js'

const listener = {level:0,x:0,z:0}
const voice = (x,z,yaw=0,blocked=false) => spatial(listener,{x,z,level:0},{yaw,pitch:.16},blocked)

test('il suono segue la destra della camera anche dopo rotazioni di 90° e 180°', () => {
  assert(voice(4,0).pan>.8)
  assert(voice(4,0,Math.PI).pan<-.8)
  assert(voice(0,4,Math.PI/2).pan>.8)
  assert(voice(0,4,-Math.PI/2).pan<-.8)
  assert(Math.abs(voice(4,0,Math.PI/2).pan)<.001)
  assert.equal(voice(0,0).pan,0)
  assert(Number.isFinite(voice(0,0).gain))
})

test('distanza, pareti, spalle e cambio ponte attenuano la sorgente giusta', () => {
  const front=voice(0,-2), behind=voice(0,2), far=voice(0,-9), wall=voice(0,-2,0,true)
  assert(front.gain>far.gain*2 && far.gain>0)
  assert(front.gain>wall.gain*2 && front.cutoff>wall.cutoff*3)
  assert(front.cutoff>behind.cutoff)
  assert.equal(voice(1,-29).gain,0)
  assert.equal(spatial(listener,{...listener,level:1},{}).gain,0)
})

test('ogni ponte ha un pavimento e un paesaggio coerenti con la mappa', () => {
  const game=new Game(levels)
  const mix=(level,x=0,z=0,mode='game')=>{
    Object.assign(game.player,{level,x,z})
    return locationMix({game,view:{yaw:0},mode,elapsed:0})
  }
  assert.deepEqual(levels.map((_,i)=>surface(i)),['carpet','steel','steel','stone'])
  const cabin=mix(0), garage=mix(1), diesel=mix(1,16,9), deck=mix(2), rail=mix(2,0,11)
  const anchor=levels[3].walls.find(b=>b.kind==='fontana')
  const square=mix(3), fountain=mix(3,anchor.x+2,anchor.z), alley=mix(3,11,12)
  assert(fountain.water>mix(3,0,-5).water*2)
  assert(fountain.waterPan<0 && mix(3,anchor.x-2,anchor.z).waterPan>0)
  assert(cabin.hull>cabin.wind && cabin.hull>cabin.water)
  assert(garage.engine>cabin.engine && diesel.engine>garage.engine)
  assert(deck.wind>garage.wind && deck.water>cabin.water && rail.water>deck.water)
  assert(square.birds>deck.birds && square.engine===0 && fountain.water>alley.water)
  assert(mix(0,0,0,'Linosa').water>cabin.water)
  assert(mix(0,0,0,'Lampedusa').birds>deck.birds)
  game.s.hidden=true
  assert(mix(2).wind<deck.wind)
  game.s.phase='caught'
  assert(Object.values(mix(2)).every(v=>v===0))
})

test('il prologo segue gli istanti di atterraggio dei 15 pacchetti della regia', () => {
  assert(prologue.every(([t],i)=>t>=0 && t<57 && (!i||t>=prologue[i-1][0])))
  const impacts=prologue.filter(([,clip])=>clip.startsWith('parcel'))
  assert.equal(impacts.length,15)
  for (const [i,[at]] of impacts.entries()) {
    assert(at>release(i) && at<release(i)+.51)
    assert(fragment(at,i).y<.001)
    assert(fragment(at-.015,i).y>.015 && fragment(at+.03,i).y>.01)
  }
  assert(prologue.some(([at,c])=>c==='cart'&&Math.abs(at-44.3)<.1))
  for (const [t,key] of [[10.55,'keys'],[36.98,'clasps'],[37.2,'zip'],[41.97,'lid'],[43.43,'rustle'],[impact,'break']]) {
    assert(prologue.some(([at,c])=>c===key && Math.abs(t-at)<.02),key)
  }
})

test('i tre banchi mobili escludono dati privati e includono ogni suono del prologo', () => {
  const dir=new URL('../public/sound/',import.meta.url)
  assert.deepEqual(readdirSync(dir).filter(x=>!x.startsWith('.')).sort(),['ambienti.mp3','centro.mp3','indice.json','rumori.mp3'])
  const index=JSON.parse(readFileSync(new URL('indice.json',dir)))
  let bytes=0, pcm=0
  for (const [name,channels] of [['rumori',1],['ambienti',2],['centro',1]]) {
    const data=readFileSync(new URL(name+'.mp3',dir))
    bytes+=data.length
    assert(!data.includes(Buffer.from('/Users/')))
    const {clips,duration}=index[name]
    let end=0
    for (const [at,length] of Object.values(clips)) {
      assert(at>=end && length>0 && at+length<=duration)
      end=at+length
    }
    pcm+=duration*24000*channels*4
  }
  assert(bytes<1_400_000+530_000 && pcm<23.2*1024**2)
  assert(index.centro.duration<44)
  for(const name of ['motore','terrazza','porte','chiusura','partenza','freno'])assert(index.centro.clips[name])
  for (const [,name] of prologue) assert(index.rumori.clips[name],name)
  for (const prefix of ['steel','carpet','stone','paw','bark']) {
    assert(Object.keys(index.rumori.clips).filter(n=>n.startsWith(prefix)).length>=3)
  }
})

test('ogni battuta ha un file locale e le dodici chiavi iniziali corrispondono ai sottotitoli', () => {
  const dir=new URL('../public/voices/',import.meta.url)
  const names=new Set(readdirSync(dir))
  for (const key of Object.keys(script)) assert(names.has(key+'.mp3'),key)
  assert.equal(opening.length,12)
  assert.equal(opening.length,lines.length)
  for (const [i,key] of opening.entries()) {
    assert.equal(key.split('-')[0],lines[i][1])
    assert.equal(script[key],lines[i][2])
  }
})

test('prima dello sblocco o senza Web Audio le API restano utilizzabili', async () => {
  const game=new Game(levels)
  sound.start()
  sound.update({game,mode:'game',view:{yaw:1,pitch:0},sneak:false,paused:false,elapsed:0})
  sound.setEffectsVolume(.85)
  sound.setMode('game')
  sound.footsteps(true)
  sound.play('pickup')
  sound.say('barbara','Test')
  await sound.playVoice('/voices/example.mp3')
  sound.mute(true)
})

test('Il bus resta udibile alla fermata, segue la camera e scompare quando lascia la piazza',()=>{
 const waiting={x:BUS_STOP.x+2,z:BUS_STOP.z+4,level:3}
 const hear=(t,yaw=0)=>streetSound(waiting,t,{yaw},spatial)
 assert(hear(BUS_DEPARTURE-1).engine>.04)
 assert(hear(BUS_DEPARTURE-1).vehiclePan<0 && hear(BUS_DEPARTURE-1,Math.PI).vehiclePan>0)
 assert(hear(BUS_DEPARTURE+2).rate>hear(BUS_DEPARTURE).rate)
 assert.equal(hear(BUS_DEPARTURE+45).engine,0)
 assert(hear(BUS_ARRIVAL-4).reverse)
 assert(hear(BUS_ARRIVAL).engine>.04)
 assert.equal(hear(BUS_ARRIVAL).reverse,false)
 assert.deepEqual(streetCues(BUS_DEPARTURE,BUS_ARRIVAL+1),[])
 const timed=[]
 for(let q=BUS_DEPARTURE-4;q<BUS_ARRIVAL+16;q+=.135)timed.push(...streetCues(q,q+.135))
 assert.equal(timed.filter(c=>c[1]==='retro').length,9)
 assert.deepEqual(timed.filter(c=>c[1]!=='retro').map(c=>c[1]),['chiusura','partenza','freno','freno','porte','chiusura'])
})
