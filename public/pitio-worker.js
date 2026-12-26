// Registrato solo dopo «Scarica il gioco». Il browser online chiede sempre
// la versione del server. I dati della partita non entrano nella copia.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
async function local(path){
 const manifest=await caches.match('/.pitio-index',{cacheName:'pitio-index'})
 if(!manifest)return
 const {name}=await manifest.json()
 if(!/^pitio-pack-[a-f0-9]{20}$/.test(name))return
 return caches.match(path,{cacheName:name})
}
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url)
 if(req.method!=='GET'||u.origin!==self.location.origin)return
 const path=u.pathname==='/index.html'?'/':u.pathname
 if(path!=='/'&&!/^\/(assets|models|art|portraits|music|sound|voices)\//.test(path)&&!/^\/(?:icon(?:-\d+\.png|\.svg)|app\.webmanifest|licenze\.html)$/.test(path))return
 event.respondWith((async()=>{
  if(self.navigator.onLine!==false){
   try{return await fetch(req)}catch{}
  }
  const offline=await local(path)
  if(offline)return offline
  if(self.navigator.onLine===false)return fetch(req)
  return Response.error()
 })())
})
