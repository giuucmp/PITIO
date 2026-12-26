// FROM=5270,5275,5276,5277 node tests/offline-update.mjs
// TO=porta prova una build locale già avviata. Altrimenti la genera in /tmp.
// FROM= (vuoto) esegue soltanto primo download, rimozione e reinstallazione.
// STALL=1 blocca la prima registrazione finché il gioco non sblocca il pulsante.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdtemp,rm,symlink,writeFile} from 'node:fs/promises'
import {createServer,request} from 'node:http'
import {join} from 'node:path'
import {chromium} from 'playwright-core'
import {build} from 'vite'
import {createGameServer} from '../server.js'
import {Game,LINOSA,LAMPEDUSA} from '../src/game.js'
import {levels} from '../src/world.js'

const host='127.0.0.1'
const sourcePorts=(process.env.FROM??'5270,5275,5276,5277').split(',').filter(Boolean).map(Number)
const output=await mkdtemp('/tmp/pitio-offline-update-')
console.log('Riscontri',output)
async function localBuild(){
 const cwd=await mkdtemp('/tmp/pitio-offline-build-'),root=join(cwd,'dist')
 try{
  await build({configFile:false,logLevel:'error',build:{outDir:root,emptyOutDir:true}})
  await symlink(join(process.cwd(),'licenses'),join(cwd,'licenses'),'dir')
  execFileSync(process.execPath,[join(process.cwd(),'scripts/pack.mjs')],{cwd})
  const server=createGameServer({root,password:''})
  server.listen(0,host)
  await once(server,'listening')
  return server
 }finally{await rm(cwd,{recursive:true,force:true})}
}
async function release(port){
 assert.ok(Number.isInteger(port)&&port>0&&port<65536)
 const response=await fetch('http://'+host+':'+port+'/viaggio.json',{redirect:'error'})
 assert.ok(response.ok)
 const {revision,assets}=await response.json()
 assert.match(revision,/^[0-9a-f]{20}$/)
 const entry=assets.find(a=>/^\/assets\/index-[^/]+\.js$/.test(a.url))?.url
 assert.ok(entry)
 return {port,revision,assets,entry,bytes:assets.reduce((n,a)=>n+a.bytes,0)}
}

// Un'origine per ciascuna migrazione. L'indirizzo visto da Edge resta lo
// stesso anche quando cambia il server a monte. Conserva ETag, Vary e gzip.
async function localProxy(port){
 const state={port,online:true,failPath:null,failures:0,forwarded:0,workerRequests:[]}
 const server=createServer((req,res)=>{
  if(!state.online){req.socket.destroy();return}
  if(!['GET','HEAD'].includes(req.method)||!req.url.startsWith('/')){res.writeHead(405);res.end();return}
  if(req.url===state.failPath){
   state.failures++
   const fail=()=>{
    res.writeHead(503,{'Cache-Control':'no-store'})
    res.end('Aggiornamento interrotto dalla prova locale')
   }
   if(state.stall)state.release=fail
   else fail()
   return
  }
  state.forwarded++
  if(req.url.startsWith('/pitio-worker.js'))state.workerRequests.push([state.port,req.url])
  const headers={...req.headers,host:host+':'+state.port,connection:'close'}
  const upstream=request({host,port:state.port,path:req.url,method:req.method,headers},r=>{
   res.writeHead(r.statusCode,r.headers)
   r.on('error',()=>res.destroy())
   r.pipe(res)
  })
  upstream.on('error',()=>res.destroy())
  res.on('close',()=>upstream.destroy())
  upstream.end()
 })
 server.listen(0,host)
 await once(server,'listening')
 return {state,origin:'http://'+host+':'+server.address().port+'/',stop(){server.close();server.closeAllConnections()}}
}

async function verifyPack(page,release){
 const result=await page.evaluate(async({assets,revision})=>{
  const meta=await caches.match('/.pitio-index',{cacheName:'pitio-index'})
  if(!meta)throw Error('Indice offline assente')
  const {name,bytes}=await meta.json()
  const packs=(await caches.keys()).filter(k=>k.startsWith('pitio-pack-'))
  if(!packs.includes(name)||name!=='pitio-pack-'+revision)throw Error('Indice inatteso '+name)
  const cache=await caches.open(name),entries=await cache.keys()
  for(const a of assets){
   // Online leggiamo la copia, offline richiediamo realmente ogni URL al
   // worker. La 5270, in particolare, non gestiva ancora /licenze.html.
   const file=navigator.onLine?await cache.match(a.url):await fetch(a.url,{cache:'no-store'}).catch(error=>{
    throw Error('URL non servito offline '+a.url+' · '+error.message)
   })
   if(!file?.ok)throw Error('File assente '+a.url)
   const data=await file.arrayBuffer()
   const hash=await crypto.subtle.digest('SHA-256',data)
   const integrity='sha256-'+btoa(String.fromCharCode(...new Uint8Array(hash)))
   if(a.bytes!==data.byteLength||integrity!==a.integrity)throw Error('Contenuto diverso '+a.url)
  }
  return {packs,bytes,count:entries.length}
 },release)
 assert.deepEqual(result.packs,['pitio-pack-'+release.revision])
 assert.equal(result.count,release.assets.length)
 assert.equal(result.bytes,release.bytes)
}

async function migrate(browser,old,next,index){
 const fresh=old===next
 const fromOpenTab=index===1||index===3
 if(!fresh)assert.notEqual(old.revision,next.revision)
 const {state,origin,stop}=await localProxy(old.port)
 const worker='/pitio-worker.js?v='+next.revision
 const ctx=await browser.newContext({viewport:index===1?{width:844,height:390}:{width:390,height:844},
  isMobile:true,hasTouch:true,deviceScaleFactor:2})
 let page
 const errors=[]
 const log=(...text)=>console.log(old.port,...text)
 const photo=stage=>page.screenshot({path:join(output,old.port+'-'+stage+'.png')})
 const tap=act=>page.locator('[data-do="'+act+'"]:visible').first().tap()
 const label=text=>page.locator('.pack b').filter({hasText:text}).waitFor({timeout:45000})
 const saved=()=>page.evaluate(()=>['pitio.checkpoint','pitio.linosa'].map(k=>localStorage.getItem(k)))
 const connection=async online=>{
  state.online=online
  await ctx.setOffline(!online)
  if(page)await page.waitForFunction(value=>navigator.onLine===value,online)
 }
 async function startPage(version){
  await page?.close()
  page=await ctx.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror',err=>errors.push(err.message))
  const fromWorker=new Set()
  page.on('response',res=>{if(res.fromServiceWorker())fromWorker.add(new URL(res.url()).pathname)})
  const sent=state.forwarded
  const main=await page.goto(origin,{waitUntil:'domcontentloaded'})
  assert.ok(main.ok())
  await page.locator('#start:enabled').waitFor({timeout:45000})
  const entry=await page.locator('script[src*="/assets/index-"]').getAttribute('src')
  assert.equal(entry,version.entry)
  assert.equal(await page.evaluate(()=>navigator.onLine),state.online)
  assert.equal(await page.locator('#multi').isDisabled(),!state.online)
  if(!state.online){
   assert.equal(state.forwarded,sent)
   assert.ok(main.fromServiceWorker()&&fromWorker.has(entry),'HTML e modulo devono provenire dal worker')
   assert.equal(await page.locator('#startLabel').textContent(),'Continua')
  }
 }
 async function packMenu(inGame=false){
  if(inGame){await tap('phone');await tap('settings')}else await tap('help')
  await tap('offline')
 }
 async function download(update=false){
  const button=page.locator('#download:visible')
  assert.equal(await button.textContent(),update?'Aggiorna il gioco':'Scarica il gioco')
  await button.tap()
  await label('Pronto per giocare senza rete')
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
 }
 async function controller(){
  const expected=new URL(worker,origin).href
  const actual=await page.evaluate(async()=>{
   const reg=await navigator.serviceWorker.getRegistration('/')
   const {controller}=navigator.serviceWorker
   return [reg?.active?.scriptURL,reg?.active?.state,controller?.scriptURL,controller?.state]
  })
  assert.deepEqual(actual,[expected,'activated',expected,'activated'])
 }
 async function clearCopy(){
  const before=await saved()
  await page.locator('#erase:visible').tap()
  await label('Copia rimossa')
  assert.deepEqual(await saved(),before)
  assert.deepEqual(await page.evaluate(async()=>(await caches.keys()).filter(k=>k.startsWith('pitio-'))),[])
  assert.equal(await page.evaluate(async()=>!!await navigator.serviceWorker.getRegistration('/')),false)
 }
 async function breakWorker(){
  state.failPath=worker
  state.stall=fresh&&process.env.STALL==='1'
  const started=Date.now()
  await page.locator('#download:visible').tap()
  await label('Download interrotto')
  await page.locator('#download:enabled').waitFor()
  state.failPath=null
  if(state.stall){
   assert.ok(Date.now()-started>=15000,'Interruzione prima del timeout di attivazione')
   state.release()
   log('Pulsante di nuovo attivo dopo una richiesta sospesa')
  }
  assert.ok(state.failures>0)
 }
 try{
  await startPage(old)
  // Una sola semina, prima dell'installazione. Il checkpoint da preservare
  // viene prodotto successivamente dalla vecchia UI, già senza collegamento.
  const g=new Game(levels)
  g.s.time=LINOSA
  g.s.pieces=Array.from({length:fresh?8:8+index%3},(_,i)=>'p'+(i+1))
  g.s.gear=['chiave','badge','scala']
  g.arrive()
  await page.evaluate(checkpoint=>localStorage.setItem('pitio.checkpoint',JSON.stringify(checkpoint)),g.save)
  await tap('sound')
  await packMenu()
  if(fresh){
   assert.equal(await page.evaluate(async()=>!!await navigator.serviceWorker.getRegistration('/')),false)
   await breakWorker()
   assert.deepEqual(await page.evaluate(async()=>(await caches.keys()).filter(k=>k.startsWith('pitio-'))),[])
  }
  await download()
  await verifyPack(page,old)
  await photo('prima')
  log('Installato',old.revision,old.assets.length,'risorse')
  if(fresh){
   await controller()
   await clearCopy()
   await download()
   await controller()
   await connection(false)
   await startPage(next)
   await verifyPack(page,next)
   await packMenu()
   await label('Disponibile senza rete')
   await clearCopy()
   assert.deepEqual(errors,[])
   log('Installazione, rimozione, reinstallazione e rimozione offline OK')
   return {fresh:true,revision:next.revision,registrationFailure:true,timeout:state.stall,uninstalled:true}
  }

  await connection(false)
  await startPage(old)
  await tap('start')
  await page.locator('#hud:visible').waitFor()
  await tap('phone');await tap('depart');await tap('sail:lampedusa')
  await page.locator('#deck').filter({hasText:/brignone/i}).waitFor()
  const initial=await saved(),checkpoint=JSON.parse(initial[0])
  assert.equal(checkpoint.time,LAMPEDUSA)
  assert.equal(checkpoint.phase,'market')
  assert.deepEqual(checkpoint.pieces,g.save.pieces)
  if(initial[1])assert.equal(JSON.parse(initial[1]).time,LINOSA)
  await photo('lampedusa-prima')
  log('Checkpoint generato senza rete',checkpoint.pieces.length,'pezzi')
  state.port=next.port
  await connection(true)
  if(index===0){
   // La nuova entry non è stata ancora richiesta. Negarla una volta
   // permette di controllare che il pacchetto vecchio resti avviabile.
   await packMenu(true)
   await label('Aggiornamento disponibile')
   state.failPath=next.entry
   await page.locator('#download').tap()
   await label('Download interrotto')
   await page.locator('#download:enabled').waitFor()
   state.failPath=null
   assert.ok(state.failures>0)
   await verifyPack(page,old)
   await photo('interruzione')
   await connection(false)
   await startPage(old)
   assert.deepEqual(await saved(),initial)
   log('Copia precedente avviabile dopo interruzione')
   await connection(true)
  }
  // Anche una scheda rimasta aperta con il vecchio codice deve aggiornarsi.
  if(fromOpenTab)await packMenu(true)
  else{
   await startPage(next)
   await packMenu()
  }
  await label('Aggiornamento disponibile')
  await photo('disponibile')
  if(index===2){
   await breakWorker()
   await verifyPack(page,old)
   assert.deepEqual(await saved(),initial)
  }
  await download(true)
  await verifyPack(page,next)
  assert.deepEqual(await saved(),initial)
  await photo('aggiornato')
  if(index===1){
   // La scheda non ricaricata ha eseguito il downloader della versione
   // vecchia. Il nuovo modulo ripara il controller alla prima riconnessione.
   await connection(false)
   await startPage(next)
   await packMenu()
   await label('Ricollegati per completare')
   await photo('ripristino-in-attesa')
   await connection(true)
   await page.waitForFunction(url=>navigator.serviceWorker.controller?.scriptURL===url&&
    navigator.serviceWorker.controller.state==='activated',new URL(worker,origin).href)
   await label('Disponibile senza rete')
  }else if(index===3){
   // Recupero anche se la riparazione automatica non può scaricare il worker.
   state.failPath=worker
   await startPage(next)
   await packMenu()
   await label('La copia richiede un aggiornamento')
   assert.ok(state.failures>0)
   state.failPath=null
   const restore=page.locator('#download:visible')
   assert.equal(await restore.textContent(),'Ripristina la copia')
   await photo('ripristino')
   await restore.tap()
   await label('Pronto per giocare senza rete')
  }
  await controller()
  log('Aggiornato',next.revision,next.assets.length,'risorse verificate')

  await connection(false)
  const before=state.forwarded
  await startPage(next)
  await controller()
  await verifyPack(page,next)
  assert.deepEqual(await saved(),initial)
  await packMenu()
  await label('Disponibile senza rete')
  assert.ok(await page.locator('#erase').isVisible())
  assert.ok(await page.locator('#download').isHidden())
  await photo('nuova-copia-offline')
  await page.locator('#overlay [data-do="help"]').tap()
  await tap('close')
  await tap('start')
  await page.locator('#deck').filter({hasText:/brignone/i}).waitFor()
  assert.match(await page.locator('#who').textContent(),new RegExp(checkpoint.pieces.length+'/15'))
  await photo('lampedusa-dopo')
  await tap('phone');await tap('market')
  await page.locator('.fumRound').waitFor()
  await photo('mercato')
  assert.equal(state.forwarded,before,'Il proxy non deve inoltrare richieste a rete spenta')
  assert.deepEqual(await saved(),initial)
  await tap('phone');await tap('settings');await tap('offline')
  await label('Disponibile senza rete')
  await clearCopy()
  assert.deepEqual(errors,[])
  log('Riapertura offline e fum.io OK')
  return {source:old.port,from:old.revision,revision:next.revision,assets:next.assets.length,
   bytes:next.bytes,entry:next.entry,pieces:checkpoint.pieces.length,checkpoint:checkpoint.time,
   linosa:!!initial[1],rollback:index===0||index===2,fromOpenTab,restore:index===3,uninstalled:true}
 }catch(error){
  if(page&&!page.isClosed()){
   await photo('errore').catch(()=>{})
   log('UI',(await page.locator('body').innerText().catch(()=>'')).slice(-600))
  }
  log('Errore',error.message,errors,'Richieste del worker',state.workerRequests)
  throw error
 }finally{await ctx.close();stop()}
}

const server=process.env.TO?null:await localBuild()
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const targetPort=Number(process.env.TO||server.address().port)
 const [next,...previous]=await Promise.all([targetPort,...sourcePorts].map(release))
 const trials=await Promise.allSettled([migrate(browser,next,next,-1),...previous.map((old,index)=>migrate(browser,old,next,index))])
 const results=trials.map(r=>r.status==='fulfilled'?r.value:{error:r.reason.message})
 await writeFile(join(output,'risultati.json'),JSON.stringify(results,null,2))
 const failures=trials.filter(r=>r.status==='rejected')
 if(failures.length)throw new AggregateError(failures.map(r=>r.reason),'Migrazione non riuscita')
 console.log('Edge',browser.version(),results)
}finally{await browser.close();server?.hub.stop();server?.close()}
