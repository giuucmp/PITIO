// node tests/ascolto-verifica.mjs
// Rigenera l'edizione di ascolto solo dopo tutte le verifiche. La build
// delle quattro postazioni e le immagini di collaudo rimangono temporanee.
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {mkdir,mkdtemp,readFile,rename,rm,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url))
const path='output/playwright/ascolto-v2'
const out=join(root,path)
const run=promisify(execFile)
const filename=name=>join(root,'tests',name)

async function check(){
 await mkdir(out,{recursive:true})
 const scratch=await mkdtemp(join(out,'.prova-'))
 const staged=join(scratch,path)
 const env={...process.env,TMPDIR:scratch,ASCOLTO_ESTRATTO:'1',ASCOLTO_ORA:'1',ASCOLTO_MISURE:'1'}
 let server
 async function tests(label,files){
  console.log(label)
  const {stdout}=await run(process.execPath,['--test','--test-reporter=tap','--test-concurrency=1',...files.map(filename)],
   {cwd:scratch,env,maxBuffer:2**21})
  const count=Number(stdout.match(/^# pass (\d+)/m)?.[1])
  assert.ok(count>0&&/^# fail 0$/m.test(stdout)&&/^# skipped 0$/m.test(stdout),label)
  console.log('Superati',count)
  return {count,stdout}
 }
 try{
  const core=await tests('Moduli audio e mercato',
   ['ambience','banks','ascolto-dialoghi','ascolto-partitura','market'].map(n=>n+'.test.js'))
  const native=await tests('Edge in silenzio, partitura completa ed estratti',['ascolto-edge.mjs'])
  const data=JSON.parse(await readFile(join(staged,'misure.json'),'utf8'))
  data.patterns=Object.fromEntries([...core.stdout.matchAll(/^# (game|dark|market) · (\d+) frasi diverse .*picco (\d+) per battuta/gm)]
   .map(m=>[m[1],{phrases:+m[2],notes:+m[3]}]))
  assert.equal(Object.keys(data.patterns).length,3)
  server=await createServer({root,configFile:false,cacheDir:join(scratch,'.vite'),logLevel:'error',
   server:{host:'127.0.0.1',port:15487,hmr:false,watch:null}})
  await server.listen()
  env.URL=server.resolvedUrls.local[0].replace(/\/$/,'')
  const sessions=['audio.mjs','ambience.mjs','audio-recovery.mjs','coop-voices.mjs','ambience-wc.mjs']
  await tests('Gioco locale e cooperativa in Edge',sessions)
  console.log('Sottotitoli a volume zero')
  await run(process.execPath,[filename('ascolto-verifica.mjs'),'--sottotitoli'],{cwd:scratch,env})
  data.checks={node:core.count,edge:native.count,integrated:sessions.length+1}
  const {report,inspectReport}=await import('./ascolto-rapporto.mjs')
  await writeFile(join(staged,'index.html'),report(staged,data))
  console.log('Pagina offline e ascolto degli MP3')
  await inspectReport(chromium,staged)
  for(const name of ['pelagie.mp3','prologo.mp3','viaggio.mp3','index.html'])
   await rename(join(staged,name),join(out,name))
  console.log('Collaudo riuscito · '+path+'/index.html')
 }finally{
  await server?.close()
  await rm(scratch,{recursive:true,force:true})
 }
}

if(process.argv.includes('--sottotitoli')){
 // Anche questa prova passa soltanto da Edge headless silenziato. Le sue
 // asserzioni e le opzioni del gioco restano quelle del test originale.
 const launch=chromium.launch.bind(chromium)
 chromium.launch=options=>launch({...options,headless:true,channel:'msedge',args:[...(options.args||[]),'--mute-audio']})
 await import('./voice-caption.mjs')
}else{
 try{await check()}catch(err){
  if(err.stdout)console.error(err.stdout)
  throw err
 }
}
