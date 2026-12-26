// Con Edge, FFmpeg e le dipendenze del gioco, dalla radice del progetto.
// node art/filmato/clienti-piazza.mjs tutto [bobina]
// In alternativa: audio, provini, video. Il controllo è in clienti-piazza-controllo.mjs.
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdir,readFile,writeFile,rename,unlink} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {clientKey,clientLine} from '../../src/market-characters.js'
import {piazza} from '../../src/piazza-map.js'

const [command='tutto',reel='']=process.argv.slice(2)
assert.ok(['audio','provini','video','tutto'].includes(command))
assert.match(reel,/^[\w-]*$/)
const fps=30,seconds=34,total=seconds*fps
const root=resolve('output/film-clienti'),folder=join(root,reel)
const path=name=>join(folder,name)
const sound=command==='audio'||command==='tutto'
const proof=command==='provini',hd=!proof&&command!=='audio'
const width=proof?896:1280,height=width*9/16
const music='piazza.wav',movie='PITIO-Clienti.mp4'
const json=(name,value)=>writeFile(path(name),JSON.stringify(value,null,2)+'\n')
const digest=async name=>createHash('sha256').update(await readFile(name)).digest('hex')
const components=['public/models/clienti.glb','src/clienti.js','src/clienti-gesti.js','src/voice-shape.js','src/market-characters.js']
const stamp=async()=>Object.fromEntries(await Promise.all(components.map(async name=>[name,await digest(name)])))
const round=s=>Math.round(s*fps)
// Sedici battute del mercato a 114 bpm. La chiusa lascia esaurire la mandola.
const first=[0,9,18,28,37,44,54].map(t=>round(t*60/114))
const cues=await Promise.all(first.map(async(start,i)=>{
 const n=i%6,item=piazza.items.find(c=>c.id==='b'+n)
 const key=i===6?'sold':0,voice=clientKey(item.id,key),line=clientLine(item.id,key)
 const at=start+[17,19,14,16,24,17,29][i],end=first[i+1]??total
 const src='public/voices/'+voice+'.mp3'
 const duration=+execFileSync('ffprobe',['-v','error','-show_entries','stream=duration','-of','csv=p=0',src])
 assert.ok(end-at>round(duration+.42),voice)
 return {i,n,start,end,at,duration,voice,name:item.label,text:line,sha:await digest(src)}
}))
await mkdir(folder,{recursive:true})
if(sound)assert.ok(!existsSync(path(music)),'Scegli una bobina nuova per la colonna sonora')
if(hd)assert.ok(!existsSync(path(movie)),'Scegli una bobina nuova per il video')
const format={fps,seconds,width,height,cues}
console.log(cues.map(c=>[c.start,c.at,c.end,c.name,c.text]))
const pagePath='/ciak-'+randomUUID(),pipePath='/pellicola-'+randomUUID()
let origin,edge,pipe,endPipe,count=0,stereo
const temp=path('.'+process.pid+'.mp4')
const errors=[]
const server=await createServer({configFile:false,cacheDir:join(root,'.vite'),logLevel:'error',
 server:{host:'127.0.0.1',port:5293,strictPort:true,open:false,hmr:false,watch:null,
  fs:{deny:['**/.env','**/.env.*','**/*.dat','**/output/**/private-voices/**']}},
 plugins:[{name:'clienti',configureServer(vite){
  vite.middlewares.use(async(req,res,next)=>{
   if(req.url===pagePath&&req.method==='GET'){
    res.setHeader('content-type','text/html;charset=utf-8')
    res.setHeader('permissions-policy','microphone=(), camera=(), display-capture=()')
    res.setHeader('content-security-policy',"default-src 'self'; connect-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:")
    res.end('<!doctype html><link rel="icon" href="data:,"><link rel="stylesheet" href="/src/style.css"><canvas></canvas>')
    return
   }
   if(req.url!==pipePath||req.method!=='POST')return next()
   try{
    assert.equal(req.headers.origin,origin)
    const audio=req.headers['x-frame']==='stereo'
    if(!audio)assert.equal(Number(req.headers['x-frame']),count)
    const body=[]
    let size=0
    for await(const part of req){
     size+=part.length
     if(audio)body.push(part)
     else if(!pipe.stdin.write(part))await once(pipe.stdin,'drain')
    }
    assert.equal(size,audio?seconds*48000*8:width*height*4)
    if(audio)stereo=Buffer.concat(body)
    else count++
    res.statusCode=204;res.end()
   }catch(e){res.statusCode=500;res.end(e.message)}
  })
 }}]})

try{
 await server.listen()
 origin='http://127.0.0.1:5293'
 edge=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio',...(command==='audio'?['--disable-gpu']:[])]})
 const page=await edge.newPage({viewport:{width,height},deviceScaleFactor:1,permissions:[],serviceWorkers:'block'})
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(origin+pagePath)
 if(sound){
  const report=await page.evaluate(async opts=>{
   const {mix}=await import('/art/filmato/clienti-piazza-audio.mjs')
   return mix(opts)
  },{...format,pipePath})
  execFileSync('ffmpeg',['-hide_banner','-v','error','-n','-f','f32le','-ar','48000','-ac','2','-i','pipe:0',
   '-codec:a','pcm_s24le',path(music)],{input:stereo})
  await json('suono.json',{...report,cues,sha:await digest(path(music))})
  console.log('Piazza',report)
 }
 if(hd||proof){
  const assets=await stamp()
  const setup=await page.evaluate(async opts=>{
   const {presa}=await import('/art/filmato/clienti-piazza-scena.mjs')
   const record=await presa(opts)
   window.sviluppa=record.frame
   return record.cast
  },{...format,pipePath,proof})
  assert.deepEqual(setup,Array.from({length:6},(_,i)=>'cliente'+i))
  if(hd){
   const log=JSON.parse(await readFile(path('suono.json'),'utf8'))
   assert.deepEqual(log.cues,cues)
   assert.equal(log.sha,await digest(path(music)))
   pipe=spawn('ffmpeg',['-hide_banner','-v','error','-n','-f','rawvideo','-pixel_format','rgba','-framerate','30',
    '-video_size','1280x720','-i','pipe:0','-i',path(music),'-map','0:v:0','-map','1:a:0',
    '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,'+
     'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
    '-c:v','libx264','-preset','medium','-threads','5','-crf','16','-profile:v','high','-level','4.0',
    '-maxrate','16M','-bufsize','24M','-g','60','-force_key_frames',first.map(f=>f/fps).join(','),
    '-c:a','aac','-b:a','224k','-ac','2','-ar','48000','-metadata:s:a:0','language=ita',
    '-metadata','title=P.I.T.I.O · I clienti di Piazza Brignone','-movflags','+faststart',temp],
    {stdio:['pipe','ignore','inherit']})
   pipe.stdin.on('error',e=>errors.push(e.message))
   endPipe=once(pipe,'close')
   await once(pipe,'spawn')
  }
  const clock=performance.now(),frames=[]
  const list=hd?Array.from({length:total},(_,i)=>i):cues.flatMap(c=>
   (c.i===6?[0,.56,1.21,1.63,2.1,2.53,3.01,3.64,4.2,4.6,5.04,5.4]:
    [.07,.74,1.3,1.98,2.71,3.34,(c.end-c.start)/fps-.08]).map(t=>c.start+round(t)))
  console.log('Pronti',list.length,width,height)
  for(let i=0;i<list.length;i+=15){
   const batch=await page.evaluate(async ns=>{
    const data=[]
    for(const n of ns)data.push(await window.sviluppa(n))
    return data
   },list.slice(i,i+15))
   for(const {png,...info} of batch){
    frames.push(info)
    if(proof)await writeFile(path(info.i+'-'+String(info.local).padStart(3,'0')+'.png'),Buffer.from(png,'base64'))
   }
   assert.deepEqual(errors,[])
   if(i%120===0||count===total)console.log(frames.length+'/'+list.length,((performance.now()-clock)/1000).toFixed(2)+'s')
  }
  assert.deepEqual(frames.map(f=>f.frame),list)
  if(hd){
   assert.equal(count,total)
   pipe.stdin.end()
   assert.equal((await endPipe)[0],0)
  }
  assert.deepEqual(assets,await stamp())
  const info={...format,assets,frames,edge:edge.version()}
  await json(proof?'provini.json':'film.json',info)
  if(hd)await rename(temp,path(movie))
 }
 assert.deepEqual(errors,[])
}finally{
 if(pipe&&pipe.exitCode===null){pipe.stdin.destroy();pipe.kill()}
 await edge?.close()
 await server.close()
 if(existsSync(temp))await unlink(temp)
}

