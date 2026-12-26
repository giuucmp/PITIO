const record='/.pitio-index'
const prefix='pitio-pack-'
const workerPath='/pitio-worker.js'
const workerURL=revision=>new URL(workerPath+'?v='+revision,location.origin).href
const activated=(worker,url)=>worker?.scriptURL===url&&worker.state==='activated'
const controls=revision=>activated(navigator.serviceWorker.controller,workerURL(revision))
let active=false
export function offlineAvailable(){
 return import.meta.env.PROD&&'serviceWorker' in navigator&&'caches' in globalThis&&window.isSecureContext
}
const mb=n=>(n/1e6).toFixed(1).replace('.',',')+' MB'
export function offlinePanel(){
 return '<p>Scarica sul dispositivo il gioco in singolo, compresi musica, dialoghi e foto. La cooperativa richiede una connessione.</p>'+
  '<div class="pack"><b aria-live="polite">Controllo della copia…</b><progress value="0" max="1"></progress><button class="yes" id="download" hidden>Scarica il gioco</button><button class="link" id="erase" hidden>Rimuovi la copia offline</button></div>'+
  '<h3>Schermata Home</h3><p>Apri il menu del browser o Condividi e scegli Aggiungi alla schermata Home, se disponibile. Per giocare offline riapri il gioco da questo browser. Se cancelli i dati del sito perderai anche i salvataggi.</p>'
}
async function current(){
 const meta=await caches.match(record,{cacheName:'pitio-index'})
 if(!meta)return null
 const data=await meta.json()
 if(!/^pitio-pack-[a-f0-9]{20}$/.test(data.name)||!await caches.has(data.name))return null
 return data
}
async function getList(){
 const res=await fetch('/viaggio.json',{cache:'no-store',credentials:'omit',signal:globalThis.AbortSignal?.timeout?.(15000)})
 if(!res.ok||res.headers.get('cache-control')?.includes('private'))throw Error()
 const list=await res.json()
 if(!/^[a-f0-9]{20}$/.test(list.revision)||!list.assets?.length)throw Error()
 return list
}
async function removeOld(keep){
 const keys=await caches.keys()
 await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==keep).map(k=>caches.delete(k)))
}
// ready può risolversi con il worker della versione precedente. L'indice
// cambia solo quando questo documento è sotto il controllo di quello nuovo.
function activateWorker(revision){
 const sw=navigator.serviceWorker,url=workerURL(revision)
 return new Promise((resolve,reject)=>{
  let registration,watch,finished=false
  const timer=setTimeout(()=>finish(false),15000)
  function finish(ok){
   if(finished)return
   finished=true
   clearTimeout(timer)
   sw.removeEventListener('controllerchange',check)
   registration?.removeEventListener('updatefound',check)
   watch?.removeEventListener('statechange',check)
   if(ok)resolve()
   else reject(Error('Attivazione offline non riuscita'))
  }
  function check(){
   if(activated(registration.active,url)&&activated(sw.controller,url))return finish(true)
   const next=[registration.installing,registration.waiting,registration.active].find(w=>w?.scriptURL===url)
   if(next&&next!==watch){
    watch?.removeEventListener('statechange',check)
    watch=next
    watch.addEventListener('statechange',check)
   }
   if(watch?.state==='redundant')finish(false)
  }
  sw.register(url,{scope:'/',updateViaCache:'none'}).then(reg=>{
   if(finished)return
   registration=reg
   sw.addEventListener('controllerchange',check)
   reg.addEventListener('updatefound',check)
   check()
  }).catch(()=>finish(false))
 })
}

// Una scheda ancora aperta con il vecchio codice può aver aggiornato tutti
// i file senza sostituire il worker. Riparala al primo avvio online della
// nuova copia, senza installare nulla per chi non ha richiesto il download.
async function repairController(){
 if(active||!navigator.onLine)return
 const copy=await current()
 if(!copy)return
 const revision=copy.name.slice(prefix.length)
 if(controls(revision))return
 if(!await caches.match(import.meta.url,{cacheName:copy.name})||active)return
 active=true
 try{await activateWorker(revision)}finally{active=false}
}
if(typeof window!=='undefined'&&offlineAvailable()){
 const repair=()=>repairController().catch(()=>{}).finally(()=>{
  if(!active&&document.querySelector('.pack'))connectOffline()
 })
 repair()
 window.addEventListener('online',repair)
}
export async function connectOffline(){
 const root=document.querySelector('.pack')
 if(!root)return
 const label=root.querySelector('b'),bar=root.querySelector('progress'),go=root.querySelector('#download'),erase=root.querySelector('#erase')
 const show=txt=>label.textContent=txt
 if(active){show('Il download continua anche con il pannello chiuso.');return}
 go.hidden=erase.hidden=true
 let copy
 try{copy=await current()}catch{show('Spazio del browser non disponibile.');return}
 if(copy){
  show('Disponibile senza rete · '+mb(copy.bytes))
  bar.value=1;erase.hidden=false
 }
 erase.onclick=async()=>{
  if(active)return
  active=true;go.disabled=erase.disabled=true
  try{
   const reg=await navigator.serviceWorker.getRegistration('/')
   const worker=reg?.active||reg?.waiting||reg?.installing
   if(worker&&new URL(worker.scriptURL).pathname===workerPath)await reg.unregister()
   await caches.delete('pitio-index')
   await removeOld()
   copy=null
   erase.hidden=true;show('Copia rimossa. Salvataggi conservati.');bar.value=0
   go.hidden=!navigator.onLine||!go.onclick;go.textContent='Scarica il gioco'
  }catch{show('La copia non è stata rimossa del tutto.')}
  finally{
   active=false;go.disabled=erase.disabled=false
   if(!root.isConnected&&document.querySelector('.pack'))connectOffline()
  }
 }
 if(!navigator.onLine){
  if(!copy)show('Ricollegati a Internet per scaricare il gioco.')
  else if(!controls(copy.name.slice(prefix.length)))show('Copia presente. Ricollegati per completare l’aggiornamento.')
  return
 }
 let list
 try{list=await getList()}catch{if(!copy)show('Download non disponibile su questa versione.');return}
 const name=prefix+list.revision,bytes=list.assets.reduce((n,x)=>n+x.bytes,0)
 if(name!==copy?.name){
  show((copy?'Aggiornamento disponibile · ':'Gioco completo · ')+mb(bytes))
  go.hidden=false
  go.textContent=copy?'Aggiorna il gioco':'Scarica il gioco'
 }else if(!controls(list.revision)){
  show('La copia richiede un aggiornamento della modalità aereo.')
  go.hidden=false;go.textContent='Ripristina la copia'
 }
 go.onclick=async()=>{
  if(active)return
  active=true;go.disabled=true;erase.disabled=true
  let done=0,failed=false
  try{
   const output=await caches.open(name),queue=copy?.name===name?[]:[...list.assets]
   async function fetchNext(){
    while(queue.length&&!failed){
     const x=queue.shift(),u=new URL(x.url,location.origin)
     if(u.origin!==location.origin||!x.integrity)throw Error()
     const res=await fetch(u,{integrity:x.integrity,credentials:'omit',signal:globalThis.AbortSignal?.timeout?.(90000)})
     if(!res.ok||res.headers.get('cache-control')?.includes('private'))throw Error()
     await output.put(u.href,res)
     done+=x.bytes
     bar.value=done/bytes
     show('Scaricati '+mb(done)+' di '+mb(bytes))
    }
   }
   await Promise.all(Array.from({length:4},()=>fetchNext().catch(()=>{failed=true})))
   if(failed)throw Error()
   show('Attivazione della copia…')
   await activateWorker(list.revision)
   await (await caches.open('pitio-index')).put(record,Response.json({name,bytes}))
   copy={name,bytes}
   const cleaned=await removeOld(name).then(()=>true,()=>false)
   go.hidden=true;erase.hidden=false
   show('Pronto per giocare senza rete · '+mb(bytes)+(cleaned?'':' · Copia precedente non rimossa'))
  }catch{
   show('Download interrotto. Verifica spazio e rete, poi riprova.')
   if(copy?.name!==name)await caches.delete(name).catch(()=>{})
  }finally{
   active=false;go.disabled=erase.disabled=false
   if(!root.isConnected&&document.querySelector('.pack'))connectOffline()
  }
 }
}
