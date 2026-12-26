// node art/lancio/registra.mjs [h|v] [HD|provino|mini] [secondi separati da virgola]
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {resolve,join} from 'node:path'
import {mkdir,readFile,writeFile,stat,rename} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {encodeQR} from 'qr'
import {site,spot,fps,length} from './copione.mjs'

const [axis='h',size='provino',list='']=process.argv.slice(2)
const short=axis==='v',useHD=size==='HD'
const samples=!!list
const available=samples?list.split(',').map(t=>Math.round(Number(t)*fps)):Array.from({length:fps*length(short)},(_,i)=>i)
assert(available.every(x=>Number.isInteger(x)&&x>=0&&x<fps*length(short)))
const port=0,base=resolve('output/lancio'),root=join(base,'provini',axis+'-'+size)
const side=useHD?1080:size==='mini'?360:540
const height=short?side*16/9:side,width=short?side:side*16/9
const destination=join(base,(short?'verticale':'lancio')+'-'+size)
await mkdir(root,{recursive:true})
const logs=[],inputs=new Map(),errors=[]
const temp=await createServer({configFile:false,cacheDir:join(base,'vite-'+axis),logLevel:'error',server:{port,host:'127.0.0.1',hmr:false,watch:null,open:false,fs:{deny:['**/.env','**/.env.*','**/*.dat','**/output/private-voices/**','**/output/**/private-voices/**']}}})
const server=await temp.listen()
const url=server.resolvedUrls.local[0],origin=new URL(url).origin
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
page.on('pageerror',err=>errors.push(err.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const target=new URL('/art/lancio/take.html',origin).href
async function get(name,frame){
 assert(/^(arancina|termica|seduzione|bitcoin|coop|fumio)$/.test(name))
 if(!inputs.has(name)){
  const file=name==='coop'?join(base,'fonti/coop.mjpg'):name==='fumio'?resolve('output/film-gioco-v3/mercato03/estratti/fumio/fotogrammi.mjpg'):
    resolve('output/film-gioco-v2',name==='arancina'?'alternativa':'estratti',name,'fotogrammi.mjpg')
  const src=await readFile(file)
  const chunks=[]
  let index=0
  for(;;){
   const start=src.indexOf(Buffer.from([255,216,255]),index)
   if(start<0)break
   const close=src.indexOf(Buffer.from([255,217]),start+3)
   assert.ok(close>start)
   chunks.push(src.subarray(start,close+2));index=close+2
  }
  inputs.clear()
  inputs.set(name,chunks)
 }
 const out=inputs.get(name)[frame]
 assert.ok(out,name+' '+frame)
 return out
}
let pipe,closed
try{
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url())
  if(u.origin!==origin)return r.abort()
  if(u.href===target)return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/src/style.css"><canvas id="screen"></canvas>'})
  if(u.pathname.startsWith('/lancio-fotogramma/')){
   const [, ,name,frame]=u.pathname.split('/')
   const data=await get(name,+frame)
   return r.fulfill({contentType:'image/jpeg',body:data})
  }
  return r.continue()
 })
 await page.goto(target)
 const qr=encodeQR(site,'raw',{ecc:'high',border:4,optimize:true})
 await page.evaluate(async opts=>{
  const {make}=await import('/art/lancio/studio.mjs')
  const record=await make(opts)
  const canvas=document.querySelector('canvas')
  window.grab=async({i,png})=>{
   const info=await record(i)
   const img=png?canvas.toDataURL('image/png'):canvas.toDataURL('image/jpeg',.965)
   return {info,buf:img.split(',')[1]}
  }
 },{width,height,qr,short})
 console.log('Pronti',axis,size,width,height,available.length)
 if(!samples){
  pipe=spawn('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',String(fps),'-i','pipe:0',
   '-vf','scale=iw:ih:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
   '-an','-vcodec','libx264','-threads','5','-preset',useHD?'medium':'veryfast','-crf',useHD?'15':'18','-g','60','-movflags','+faststart',destination+'.tmp.mp4'],
   {stdio:['pipe','ignore','inherit']})
  closed=once(pipe,'close')
 }
 let now=Date.now(),last=0
 for(const i of available){
  const shot=spot(short,i/fps)
  if(i===0||i-last>=120){console.log('Fotogramma',i,shot.type,((Date.now()-now)/1000).toFixed(2));last=i}
  const {buf,info}=await page.evaluate(opts=>window.grab(opts),{i,png:samples})
  assert.equal(info[0],shot.type)
  assert.deepEqual(errors,[])
  const bytes=Buffer.from(buf,'base64')
  assert(bytes.length>4000,'immagine incompleta '+i)
  if(samples)await writeFile(join(root,String(i).padStart(4,'0')+'.png'),bytes)
  else if(!pipe.stdin.write(bytes))await once(pipe.stdin,'drain')
  logs.push([i,info[0],bytes.length])
 }
 if(pipe){
  pipe.stdin.end()
  assert.equal((await closed)[0],0)
  assert.ok((await stat(destination+'.tmp.mp4')).size>1e6)
  await rename(destination+'.tmp.mp4',destination+'.mp4')
  await writeFile(destination+'.json',JSON.stringify({frames:logs,w:width,h:height,fps}))
 }
 console.log('Finito',available.length,'in',((Date.now()-now)/1000).toFixed(2),'s')
} finally{
 pipe?.stdin.end()
 await browser.close()
 await temp.close()
}
