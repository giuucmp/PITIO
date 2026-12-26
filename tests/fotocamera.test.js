import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {levels} from '../src/world.js'
import {Game} from '../src/game.js'
import {poses} from './fotocamera-posizioni.js'
import {subjects,goal,createFocus,guideTo} from '../src/fotocamera-obiettivi.js'
import {createRoll,capacity} from '../src/fotocamera-rullino.js'
import {printSelection} from '../src/fotocamera-stampe.js'

function cabin(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,16/9,.055,900)
 const [x,y,z]=subjects.find(s=>s.id==='oblo').spots[0]
 function surface(at,width=1,height=1){
  const o=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({side:T.DoubleSide}))
  o.position.set(x,y,at);scene.add(o)
  return o
 }
 camera.position.set(x,y,z+4)
 const target=surface(z)
 const focus=createFocus()
 return {scene,camera,x,y,z,target,surface,read:(deck=0)=>focus({scene,camera},deck)}
}

test('Album facoltativo e completabile anche dopo lo sbarco diretto',()=>{
 assert.equal(new Set(subjects.map(s=>s.id)).size,subjects.length)
 for(const [n] of levels.entries())assert.ok(subjects.some(s=>s.level===n))
 assert.ok(subjects.filter(s=>s.level===3&&!s.moving).length>=goal)
 for(const s of subjects){
  assert.ok(s.title&&s.clue&&s.spots.length)
  assert.ok(s.spots.every(p=>p.every(Number.isFinite)))
 }
})

test('La navigazione trova un cammino dalle scale o dallo sbarco a tutti i punti fotografici',()=>{
 const game=new Game(levels)
 for(const {level,id} of subjects){
  const nav=game.nav[level],[x,z]=poses[id]
  assert.ok(nav.open(x,z),id)
  assert.ok(nav.path({x:0,z:level===1||level===2?6:0},{x,z}).length,id)
 }
})

test('Riconosce un soggetto solo sul ponte corretto e davanti alla lente',()=>{
 const {read,camera,z}=cabin()
 assert.equal(read()?.subject.id,'oblo')
 assert.ok(read()?.locked)
 assert.equal(read(1),null)
 camera.rotation.y=Math.PI
 assert.equal(read(),null)
 camera.position.z=z-4
 assert.equal(read(),null,'non conta il retro del pannello')
})

test('Messa a fuoco in base ad angolo e ingrandimento effettivo',()=>{
 const {read,camera,z}=cabin()
 camera.rotation.y=.35
 assert.ok(!read()?.locked)
 camera.rotation.y=0
 camera.position.z=z+13
 assert.ok(!read()?.locked)
 camera.zoom=3;camera.updateProjectionMatrix()
 assert.ok(read()?.locked)
 camera.position.z=z+.4
 assert.ok(!read()?.locked)
})

test('Una paratia o un passante coprono il soggetto anche senza collisioni nel livello',()=>{
 const {read,surface,target,z,scene}=cabin()
 const obstacle=surface(z+2)
 assert.equal(read(),null)
 obstacle.visible=false
 assert.ok(read()?.locked)
 obstacle.visible=true
 const parent=new T.Group();scene.add(parent);parent.add(obstacle)
 assert.equal(read(),null)
 parent.visible=false
 assert.ok(read()?.locked)
 target.visible=false
 assert.equal(read(),null,'un punto senza geometria non è una foto valida')
})

test('Un filo di luce fra due ostacoli non basta per ottenere un timbro',()=>{
 const {read,surface,z}=cabin()
 const a=surface(z+2,.5),b=surface(z+2,.5)
 a.position.x-=.257;b.position.x+=.257
 assert.ok(!read()?.locked)
 a.visible=false;b.visible=false
 assert.ok(read()?.locked)
})

test('I perni dei corpi riuniti sulla GPU coprono davvero il soggetto',()=>{
 const {read,surface,z}=cabin()
 const body=surface(z+2)
 body.name='giuseppe_busto'
 body.layers.disableAll()
 assert.equal(read(),null)
 body.visible=false
 assert.ok(read()?.locked)
})

test('La guida indica dove guardare e usa punti raggiungibili per gli scorci lontani',()=>{
 const subject=id=>subjects.find(s=>s.id===id)
 const player={x:0,z:0},view={yaw:0,pitch:0},shot={scene:new T.Scene(),camera:new T.PerspectiveCamera()}
 shot.camera.position.y=1.6
 assert.match(guideTo(subject('torre'),player,view,shot).text,/Punto di vista/)
 assert.match(guideTo(subject('autobus'),player,view,shot).text,/08:55/)
 player.x=.52;player.z=10.6
 assert.match(guideTo(subject('rosa'),player,view,shot).text,/Abbassa/)
 player.x=-52;player.z=.9;view.yaw=Math.PI
 assert.match(guideTo(subject('gelo'),player,view,shot).text,/Alza/)
})

function photo(subject=null){
 const jpeg=new Blob(['test'],{type:'image/jpeg'})
 return {subject,level:0,time:1920,zoom:1,image:jpeg,thumb:jpeg}
}

test('Nessuna apertura dello storage finché non viene usata la fotocamera',async()=>{
 let accesses=0
 const roll=createRoll(async()=>{accesses++;throw Error('memoria negata')})
 assert.equal(roll.badge(),'')
 assert.equal(accesses,0)
 await Promise.all([roll.load(),roll.load()])
 assert.equal(accesses,1)
 const shot=await roll.add(photo())
 assert.ok(shot.temporary)
 assert.equal(roll.photos[0],shot)
 assert.equal(roll.found.size,0)
})

test('Alla ripresa legge i soli timbri di un archivio già esistente anche se Foto resta chiusa',async t=>{
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'indexedDB')
 t.after(()=>{
  if(descriptor)Object.defineProperty(globalThis,'indexedDB',descriptor)
  else delete globalThis.indexedDB
 })
 const databases=[]
 Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:{databases:async()=>databases}})
 const calls=[]
 const roll=createRoll(async stampsOnly=>{
  calls.push(stampsOnly)
  return ['oblo','linosa','arancine','piano']
 })
 await roll.restoreBadge()
 assert.deepEqual(calls,[])
 assert.equal(roll.badge(),'')
 databases.push({name:'pitio.fotocamera',version:1})
 await roll.restoreBadge()
 assert.deepEqual(calls,[true])
 assert.equal(roll.photos.length,0)
 assert.equal(roll.badge(),'Occhio di mare')
})

test('A quota esaurita si può vedere e scaricare lo scatto temporaneo senza perdere i precedenti',async()=>{
 const previous={...photo('oblo'),n:1}
 const roll=createRoll(async()=>({
  photos:[previous],stamps:['oblo'],
  put(){throw new DOMException('pieno','QuotaExceededError')},
  remove(){throw Error('archivio bloccato')}
 }))
 await roll.load()
 const temp=await roll.add(photo('piano'))
 assert.ok(temp.temporary)
 assert.equal(roll.photos.length,2)
 assert.equal(await roll.remove(roll.photos[1]),false)
 assert.equal(await roll.remove(temp),true)
 assert.deepEqual(roll.photos,[previous])
 assert.equal(roll.found.size,2)
})

test('Se resta spazio per il solo timbro il risultato si ritrova anche dopo una ricarica',async()=>{
 const stamps=['oblo','linosa','arancine']
 const connect=async()=>({
  photos:[],stamps,
  put(){throw new DOMException('pieno','QuotaExceededError')},
  stamp(id){stamps.push(id)}
 })
 const roll=createRoll(connect)
 const shot=await roll.add(photo('piano'))
 assert.ok(shot.temporary)
 const after=createRoll(connect)
 await after.load()
 assert.equal(after.photos.length,0)
 assert.equal(after.badge(),'Occhio di mare')
})

test('Dopo aver liberato spazio una foto temporanea si salva senza crearne una seconda copia',async()=>{
 let writes=0
 const roll=createRoll(async()=>({
  photos:[],stamps:[],
  put(){if(!writes++)throw Error('pieno');return 5}
 }))
 const shot=await roll.add(photo('oblo'))
 assert.equal(shot.temporary,true)
 assert.equal(await roll.retry(shot),true)
 assert.equal(await roll.retry(shot),false)
 assert.equal(writes,2)
 assert.equal(roll.photos.length,1)
 assert.equal(shot.n,5)
 assert.ok(!shot.temporary)
})

test('Due tocchi ravvicinati non cancellano foto diverse e non duplicano un salvataggio',async()=>{
 let writes=0
 const roll=createRoll(async()=>({
  photos:[],stamps:[],
  async put(){if(!writes++)throw Error('pieno');return writes},
  async remove(){}
 }))
 const first=await roll.add(photo('oblo'))
 await Promise.all([roll.retry(first),roll.retry(first)])
 assert.equal(writes,2)
 const last=await roll.add(photo())
 await Promise.all([roll.remove(last),roll.remove(last)])
 assert.deepEqual(roll.photos,[first])
})

test('Scarta i metadati non validi senza esporre allegati esterni o perdere le foto sane',async()=>{
 const good={n:5,...photo('linosa')}
 const roll=createRoll(async()=>({
  stamps:['oblo',null,'__proto__','sconosciuto'],
  photos:[null,{...good,level:12},{...good,zoom:-2},{...good,image:'immagine esterna'},
   {...good,thumb:new Blob(['test'],{type:'text/html'})},good]
 }))
 await roll.load()
 assert.deepEqual(roll.photos,[good])
 assert.deepEqual([...roll.found],['oblo','linosa'])
})

test('Solo soggetti diversi sbloccano un unico distintivo e cancellare una foto non lo revoca',async()=>{
 const roll=createRoll(async()=>null)
 await roll.load()
 for(let i=0;i<goal;i++)await roll.add(photo('oblo'))
 assert.equal(roll.badge(),'')
 const first=roll.photos[0]
 for(const s of subjects.slice(1,goal))await roll.add(photo(s.id))
 assert.equal(roll.badge(),'Occhio di mare')
 assert.ok(await roll.remove(roll.photos[0]))
 assert.equal(roll.badge(),'Occhio di mare')
 while(roll.photos.length<capacity)await roll.add(photo())
 assert.equal(await roll.add(photo()),null)
 assert.ok(roll.photos.includes(first),'nessuna sovrascrittura automatica')
})

test('Il ricordo propone i ponti visitati, accetta anche scatti liberi e dimentica le foto eliminate',()=>{
 const roll={photos:[],found:new Set()}
 for(const [id,level] of [['oblo',0],['gelo',1],['faro',2],['rosa',3],['torre',3],['torre',3],[null,3]]){
  if(id)roll.found.add(id)
  roll.photos.unshift({...photo(id),level})
 }
 const [free,clock,other,wind,beacon,cold,window]=roll.photos
 assert.deepEqual(printSelection(roll),[window,cold,beacon,clock])
 const pick=[wind,window,free,other]
 assert.deepEqual(printSelection(roll,pick),pick)
 assert.deepEqual(printSelection(roll,[free,free,free,free]),[window,cold,beacon,clock])
 roll.photos.shift()
 assert.deepEqual(printSelection(roll,pick),[window,cold,beacon,clock])
 roll.photos=[]
 assert.deepEqual(printSelection(roll,pick),[{subject:'oblo'},{subject:'gelo'},{subject:'faro'},{subject:'rosa'}])
})
