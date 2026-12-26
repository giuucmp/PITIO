import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Controllo di un rilascio del gioco. Usa solo il manifest costruito localmente.
const host=new URL(process.env.URL||'http://127.0.0.1:3000')
const local=async file=>readFile(new URL('../dist/'+file,import.meta.url))
const list=JSON.parse(await local('viaggio.json'))
const download=async file=>{
 const url=new URL(file,host)
 assert.equal(url.origin,host.origin)
 const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(60000)})
 assert.equal(r.status,200,file+' · HTTP '+r.status)
 return Buffer.from(await r.arrayBuffer())
}
assert.equal((await download('/healthz')).toString(),'ok')
const publicList=JSON.parse(await download('/viaggio.json'))
assert.equal(publicList.revision,list.revision)
assert.deepEqual(publicList.assets,list.assets)
assert((await download('/pitio-worker.js')).equals(await local('pitio-worker.js')))
const queue=[...list.assets]
let bytes=0,checked=0
await Promise.all(Array.from({length:5},async()=>{
 while(queue.length){
  const item=queue.shift(),body=await download(item.url)
  assert.equal(body.length,item.bytes,item.url)
  assert.equal('sha256-'+createHash('sha256').update(body).digest('base64'),item.integrity,item.url)
  bytes+=body.length;checked++
 }
}))
assert.equal(checked,list.assets.length)
console.log(JSON.stringify({sito:host.origin,revisione:list.revision,risorse:checked,bytes,
 voci:list.assets.filter(a=>a.url.startsWith('/voices/')).length,
 modelli:list.assets.filter(a=>a.url.endsWith('.glb')).length}))

