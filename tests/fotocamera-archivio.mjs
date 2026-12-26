// Vite su 127.0.0.1:5278. Database e quota appartengono esclusivamente al
// contesto Edge temporaneo. Nessun accesso al profilo del giocatore.
import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const origin='http://127.0.0.1:5278/',dir='output/fotocamera'
const edge=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await edge.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route(origin,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8">'}))
 await page.goto(origin)
 const cdp=await page.context().newCDPSession(page)
 const quota=quotaSize=>cdp.send('Storage.overrideQuotaForOrigin',{origin,quotaSize})
 await quota(750000)
 const restore=await page.evaluate(async()=>{
  const {createRoll}=await import('/src/fotocamera-rullino.js')
  const name='pitio.fotocamera',list=indexedDB.databases.bind(indexedDB)
  let photosRead=0
  const all=IDBObjectStore.prototype.getAll
  IDBObjectStore.prototype.getAll=function(...args){
   if(this.name==='foto')photosRead++
   return all.apply(this,args)
  }
  async function check(databases){
   indexedDB.databases=databases
   const roll=createRoll()
   await roll.restoreBadge()
   return {badge:roll.badge(),photos:roll.photos.length,db:(await list()).some(d=>d.name===name)}
  }
  const result={
   clean:await check(list),unsupported:await check(undefined),
   deletedWhileStarting:await check(async()=>[{name}]),
   denied:await check(async()=>{throw new DOMException('Negato','SecurityError')})
  }
  indexedDB.databases=list
  const roll=createRoll()
  await roll.load()
  const db=await new Promise(resolve=>{
   const req=indexedDB.open(name)
   req.onsuccess=()=>resolve(req.result)
  })
  const tx=db.transaction('timbri','readwrite')
  for(const id of ['oblo','linosa','arancine','piano'])tx.objectStore('timbri').put(true,id)
  await new Promise(resolve=>tx.oncomplete=resolve)
  db.close()
  photosRead=0
  result.stamps=await check(list)
  result.legacy=await check(undefined)
  result.photosRead=photosRead
  indexedDB.databases=list
  // Blocchi fittizi, di dimensioni note, per provocare un errore
  // asincrono della transazione indipendente dal formato dello schermo.
  const bytes=n=>new Blob([new Uint8Array(n)],{type:'image/jpeg'})
  window.save=async()=>{
   const shot=await roll.add({image:bytes(2100000),thumb:bytes(4096),subject:'faro',level:2,time:2100,zoom:1})
   return {temporary:!!shot.temporary,count:roll.photos.length}
  }
  window.read=async()=>{
   const restored=createRoll()
   await restored.load()
   return {count:restored.photos.length,stamps:restored.found.size}
  }
  window.retry=()=>roll.retry(roll.photos[0])
  return result
 })
 for(const key of ['clean','unsupported','deletedWhileStarting','denied'])assert.deepEqual(restore[key],{badge:'',photos:0,db:false})
 for(const key of ['stamps','legacy'])assert.deepEqual(restore[key],{badge:'Occhio di mare',photos:0,db:true})
 assert.equal(restore.photosRead,0)
 const attempt=await page.evaluate(()=>save()),reopen=await page.evaluate(()=>read())
 await quota(8*1024*1024)
 const retried=await page.evaluate(()=>retry()),final=await page.evaluate(()=>read())
 console.log({attempt,reopen,retried,final})
 assert.deepEqual(attempt,{temporary:true,count:1})
 assert.deepEqual(reopen,{count:0,stamps:5})
 assert.equal(retried,true)
 assert.deepEqual(final,{count:1,stamps:5})
 assert.deepEqual(errors,[])
 await mkdir(dir,{recursive:true})
 await writeFile(dir+'/ripresa-distintivo.json',JSON.stringify(restore,null,2))
 await writeFile(dir+'/quota-edge.json',JSON.stringify({attempt,reopen,retried,final},null,2))
 console.log('Edge • Primo avvio, archivio rimosso, badge senza letture delle immagini e limite di quota del browser verificati')
}finally{await edge.close()}
