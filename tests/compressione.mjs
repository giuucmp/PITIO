// node tests/compressione.mjs · build temporanea e misure dei corpi HTTP reali.
// Con --edge misura anche tre avvii a cache vuota per codifica su rete simulata.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {cp,mkdtemp,readFile,rm} from 'node:fs/promises'
import {get} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {buffer} from 'node:stream/consumers'
import {fileURLToPath} from 'node:url'
import {brotliDecompressSync,gunzipSync} from 'node:zlib'
import {build} from 'vite'
import {createGameServer} from '../server.js'

const project=fileURLToPath(new URL('../',import.meta.url))
const cwd=await mkdtemp(join(tmpdir(),'pitio-compressione-'))
const root=join(cwd,'dist')
let server,legacy
try{
 const start=performance.now()
 await build({root:project,configFile:false,logLevel:'error',build:{outDir:root,emptyOutDir:true}})
 await cp(join(project,'licenses'),join(cwd,'licenses'),{recursive:true})
 execFileSync(process.execPath,[join(project,'scripts','pack.mjs')],{cwd,stdio:'inherit'})
 const built=performance.now()
 server=createGameServer({root,password:''})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 console.log('Build '+((built-start)/1000).toFixed(2)+' s · avvio server '+Math.round(performance.now()-built)+' ms')
 const {assets}=JSON.parse(await readFile(join(root,'viaggio.json'),'utf8'))
 const groups={GLB:{file:0,identity:0,gzip:0,br:0},'JS e CSS':{file:0,identity:0,gzip:0,br:0}}
 const urls=[]
 for(const {url,bytes} of assets){
  assert.ok(!url.includes('/.br/'),url)
  const model=/\.glb$/i.test(url)
  const bundle=bytes>=16*1024 && /\.(css|js)$/i.test(url)
  if(!model && !bundle)continue
  urls.push(url)
  const group=model?groups.GLB:groups['JS e CSS']
  const original=await readFile(join(root,url))
  assert.equal(original.length,bytes,url)
  group.file++
  for(const encoding of ['identity','gzip','br']){
   const headers={'accept-encoding':encoding}
   const req=get({host:'127.0.0.1',port:server.address().port,path:url,headers,agent:false,signal:AbortSignal.timeout(15000)})
   const [res]=await once(req,'response')
   const body=await buffer(res)
   assert.equal(res.statusCode,200,url)
   assert.equal(res.headers['content-encoding']??'identity',encoding,url)
   assert.equal(Number(res.headers['content-length']),body.length,url)
   const data=encoding==='br'?brotliDecompressSync(body):encoding==='gzip'?gunzipSync(body):body
   assert.ok(data.equals(original),url+' · '+encoding)
   group[encoding]+=body.length
  }
 }
 console.table(groups)
 for(const [name,group] of Object.entries(groups))assert.ok(group.file>0 && group.br<group.gzip,name)
 if(process.argv.includes('--edge')){
  // Il primo server ha già caricato le varianti. Al secondo diamo la stessa
  // build temporanea senza .br per misurare il comportamento di ripiego.
  await rm(join(root,'.br'),{recursive:true})
  legacy=createGameServer({root,password:''})
  legacy.listen(0,'127.0.0.1')
  await once(legacy,'listening')
  await measureEdge({br:server.address().port,gzip:legacy.address().port},urls,groups)
 }
}finally{
 legacy?.close()
 server?.close()
 await rm(cwd,{recursive:true,force:true})
}

async function measureEdge(ports,urls,groups){
 const {chromium}=await import('playwright-core')
 const browser=await chromium.launch({channel:'msedge',headless:true})
 const times={gzip:[],br:[]}
 try{
  for(const encoding of ['gzip','br','br','gzip','gzip','br']){
   const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2})
   const cdp=await page.context().newCDPSession(page)
   await cdp.send('Network.enable')
   await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
   await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:80,downloadThroughput:1e6,uploadThroughput:250000})
   await page.goto('http://127.0.0.1:'+ports[encoding],{waitUntil:'domcontentloaded'})
   const ready=await page.waitForFunction(()=>document.querySelector('#start:enabled') && Math.round(performance.now()))
   const bytes=await page.evaluate(urls=>performance.getEntriesByType('resource')
    .filter(r=>urls.includes(new URL(r.name).pathname)).reduce((n,r)=>n+r.encodedBodySize,0),urls)
   assert.equal(bytes,groups.GLB[encoding]+groups['JS e CSS'][encoding],encoding)
   times[encoding].push(await ready.jsonValue())
   await page.close()
  }
  console.log('Edge '+browser.version()+' · 8 Mbit/s, 80 ms · tempo mediano fino al pulsante attivo')
  for(const [name,values] of Object.entries(times))console.log(name,values.sort((a,b)=>a-b)[1]+' ms',values)
 }finally{await browser.close()}
}
