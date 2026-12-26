import {goal,prize,subjects} from './fotocamera-obiettivi.js'
import {END} from './game.js'
import {levels} from './world.js'

// Un rullino da 36 pose. Conserviamo Blob e miniature in un archivio a
// parte, senza consumare localStorage, usato dagli scali e dalle opzioni.
export const capacity=36
const database='pitio.fotocamera'
const validId=id=>subjects.some(s=>s.id===id)
function validPhoto(p){
 return p&&Number.isSafeInteger(p.n)&&p.n>0&&Number.isInteger(p.level)&&p.level>=0&&p.level<levels.length&&
  (p.subject===null||validId(p.subject))&&Number.isFinite(p.time)&&p.time>=0&&p.time<=END&&
  [1,2,3].includes(p.zoom)&&[p.image,p.thumb].every(b=>b instanceof Blob&&b.type==='image/jpeg'&&b.size)
}

function openArchive(stampsOnly=false){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(database,1)
  let expired=false
  const cancel=()=>{expired=true;clearTimeout(timer);reject()}
  const timer=setTimeout(cancel,2500)
  req.onblocked=req.onerror=cancel
  req.onupgradeneeded=()=>{
   // Anche se il database è stato cancellato fra elenco e apertura,
   // leggere il premio non deve creare un archivio vuoto.
   if(expired||stampsOnly){req.transaction.abort();return}
   req.result.createObjectStore('foto',{keyPath:'n',autoIncrement:true})
   req.result.createObjectStore('timbri')
  }
  req.onsuccess=()=>{
   const db=req.result
   if(expired){db.close();return}
   clearTimeout(timer)
   db.onversionchange=()=>db.close()
   function run(mode,action){
    return new Promise((ok,fail)=>{
     const tx=db.transaction(stampsOnly?['timbri']:['foto','timbri'],mode)
     const timer=setTimeout(()=>{try{tx.abort()}catch{}},4000)
     tx.onabort=()=>{clearTimeout(timer);fail(tx.error)}
     const done=action(stampsOnly?null:tx.objectStore('foto'),tx.objectStore('timbri'))
     tx.oncomplete=()=>{clearTimeout(timer);ok(done?.())}
    })
   }
   if(stampsOnly){
    run('readonly',(_,stamps)=>{
     const ids=stamps.getAllKeys()
     return ()=>ids.result
    }).then(resolve,reject).finally(()=>db.close())
    return
   }
   run('readonly',(photos,stamps)=>{
    const list=photos.getAll(null,capacity),ids=stamps.getAllKeys()
    return ()=>({
     photos:list.result.reverse(),stamps:ids.result,
     put:(p,withStamp)=>run('readwrite',(photos,stamps)=>{
      const count=photos.count()
      let key
      count.onsuccess=()=>{
       if(count.result>=capacity){photos.transaction.abort();return}
       try{
        key=photos.add(p)
        if(withStamp)stamps.put(true,p.subject)
       }catch{photos.transaction.abort()}
      }
      return ()=>key.result
     }),
     remove:n=>run('readwrite',photos=>{photos.delete(n)}),
     stamp:id=>run('readwrite',(_,stamps)=>{stamps.put(true,id)})
    })
   }).then(resolve,reject)
  }
 })
}

export function createRoll(connect=openArchive){
 const photos=[],found=new Set(),stored=new Set(),pending=new WeakSet()
 let archive,loading
 // L'esito usa badge() sincrono. Durante il caricamento del gioco leggiamo
 // soltanto le chiavi dei timbri di un archivio preesistente, mai le foto.
 async function restoreBadge(){
  try{
   const db=globalThis.indexedDB
   if(!db||loading)return
   if(db.databases&&!(await db.databases()).some(entry=>entry.name===database))return
   if(loading)return
   for(const id of await connect(true))if(validId(id))found.add(id)
  }catch{/* In modalità privata resta disponibile l'album della scheda. */}
 }
 function load(){
  return loading??=(async()=>{
   try{
    archive=await connect()
    if(!archive)return
    for(const id of archive.stamps)if(validId(id)){found.add(id);stored.add(id)}
    for(const p of archive.photos)if(validPhoto(p)){
     photos.push(p)
     if(p.subject)found.add(p.subject)
    }
   }catch{archive=null}
  })()
 }
 async function save(p){
  if(pending.has(p))return false
  pending.add(p)
  try{
   if(!archive){p.temporary=true;return false}
   const {temporary,...data}=p
   // Dopo il rifiuto di un JPEG per quota il browser può bloccare anche
   // i pochi byte del timbro. Mettiamo al sicuro i nuovi timbri prima.
   if(p.subject&&!stored.has(p.subject)){
    try{await archive.stamp(p.subject);stored.add(p.subject)}catch{}
   }
   p.n=await archive.put(data,p.subject&&!stored.has(p.subject))
   if(p.subject)stored.add(p.subject)
   delete p.temporary
   return true
  }catch{
   p.temporary=true
   return false
  }finally{pending.delete(p)}
 }
 async function retry(p){
  if(!p?.temporary||!photos.includes(p))return false
  return save(p)
 }
 async function add(p){
  await load()
  if(photos.length>=capacity)return null
  photos.unshift(p)
  if(p.subject)found.add(p.subject)
  await save(p)
  return p
 }
 async function remove(p){
  if(!photos.includes(p)||pending.has(p))return false
  pending.add(p)
  try{
   if(!p.temporary)await archive.remove(p.n)
   photos.splice(photos.indexOf(p),1)
   return true
  }catch{return false}
  finally{pending.delete(p)}
 }
 return {load,restoreBadge,photos,found,add,remove,retry,get canRetry(){return !!archive},badge:()=>found.size>=goal?prize:''}
}

function copy(source,longest,preview=false){
 // Il rullino contiene miniature quasi quadrate. Ritagliandole qui, uno
 // scatto verticale mantiene abbastanza pixel anche su un display denso.
 const w=preview?Math.min(source.width,source.height*1.6):source.width
 const h=preview?Math.min(source.height,w):source.height
 const frame=document.createElement('canvas'),ratio=Math.min(1,longest/Math.max(w,h))
 frame.width=Math.max(1,Math.round(w*ratio))
 frame.height=Math.max(1,Math.round(h*ratio))
 const ctx=frame.getContext('2d',{alpha:false})
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(source,(source.width-w)/2,(source.height-h)/2,w,h,0,0,frame.width,frame.height)
 return frame
}
function jpeg(frame,quality){
 return new Promise((resolve,reject)=>frame.toBlob(blob=>{
  frame.width=frame.height=1
  if(blob?.size)resolve(blob)
  else reject()
 },'image/jpeg',quality))
}

// Il buffer WebGL può sparire appena si restituisce il controllo al browser.
// Facciamo un'unica lettura subito dopo draw, prima di qualsiasi await.
export async function expose(canvas,details){
 if(!canvas?.width||!canvas.height)throw Error('Fotogramma non disponibile')
 const portrait=canvas.width<canvas.height,frame=copy(canvas,1670),small=copy(frame,384,true)
 const [image,thumb]=await Promise.all([jpeg(frame,.94),jpeg(small,.82)])
 return {...details,image,thumb,portrait}
}
