// Verifica offline dei file da consegnare. Esempio: node art/lancio/verifica.mjs h --edge
import {execFileSync} from 'node:child_process'
import {resolve,join} from 'node:path'
import {writeFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {fps,length} from './copione.mjs'
const axis=process.argv[2]||'v',short=axis==='v',secs=length(short),n=secs*fps
const play=process.argv.includes('--edge')
assert(['v','h'].includes(axis))
const out=resolve('output'),stem='PITIO-Trailer'+(short?'-verticale':'')
const cmd=(app,...args)=>execFileSync(app,args,{maxBuffer:24*1024*1024,encoding:'utf8'})
const results=[]
for(const light of [false,true]){
 const name=stem+(light?'-chat':'')+'.mp4',file=join(out,name)
 const data=JSON.parse(cmd('ffprobe','-v','error','-select_streams','v','-of','json',
  '-show_entries','frame=best_effort_timestamp_time:stream=width,height,color_primaries,color_transfer,color_space','-i',file))
 const {width,height,color_primaries,color_transfer,color_space}=data.streams[0]
 assert.equal(Math.min(width,height),light?720:1080)
 assert.equal(Math.max(width,height),light?1280:1920)
 assert.ok([color_primaries,color_transfer,color_space].every(k=>k==='bt709'))
 const stamps=data.frames.map(f=>+f.best_effort_timestamp_time)
 assert.equal(stamps.length,n)
 assert.ok(stamps.every((t,i)=>Math.abs(t-i/fps)<.00001))
 const report=JSON.parse(cmd('ffprobe','-v','error','-f','lavfi',
  '-i','amovie='+file+',ebur128=peak=true:metadata=1','-show_entries','frame_tags=lavfi.r128.I,lavfi.r128.true_peak','-of','json'))
 const last=report.frames.findLast(f=>f.tags?.['lavfi.r128.I'])?.tags
 const LUFS=+last['lavfi.r128.I']
 const dBTP=+(20*Math.log10(+last['lavfi.r128.true_peak'])).toFixed(2)
 assert.ok(dBTP>=-4&&dBTP<=-1&&LUFS>=-17&&LUFS<=-14,'Livello fuori intervallo '+dBTP+' '+LUFS)
 const moments=JSON.parse(cmd('ffprobe','-v','error','-f','lavfi','-i',
  'movie='+file+',scale=480:-2,freezedetect=n=-58dB:d=0.36,blackdetect=d=0.12:pix_th=0.01',
  '-show_entries','frame_tags=lavfi.freezedetect.freeze_start,lavfi.black_start','-of','json'))
 const freezes=moments.frames.filter(f=>f.tags&&Object.keys(f.tags).length)
 assert.equal(freezes.length,0,'Nero o fermo immagine in '+name+' '+JSON.stringify(freezes.slice(0,3)))
 const result={name,width,height,seconds:secs,frames:stamps.length,freezes:freezes.length,LUFS,dBTP}
 console.log(result)
 results.push(result)
}
if(play){
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--disable-background-networking']})
 try{
  for(const sample of results){
   const file=join(out,sample.name),ctx=await browser.newContext({offline:true,hasTouch:true,isMobile:true,viewport:short?{width:390,height:844}:{width:844,height:390}})
   const p=await ctx.newPage()
   p.setDefaultTimeout(110000)
   await p.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><input type="file" hidden><video playsinline style="background:black;position:fixed;inset:0;width:100%;height:100%;object-fit:contain"></video>')
   await p.locator('input').setInputFiles(file)
   sample.edge=await p.evaluate(async duration=>{
    const v=document.querySelector('video')
    const audio=new AudioContext(),silence=audio.createGain(),meter=audio.createAnalyser()
    silence.gain.value=0
    audio.createMediaElementSource(v).connect(meter).connect(silence).connect(audio.destination)
    v.src=URL.createObjectURL(document.querySelector('input').files[0])
    try{
     await audio.resume()
     let audible=0
     const buf=new Float32Array(512)
     const timer=setInterval(()=>{
      meter.getFloatTimeDomainData(buf)
      if(buf.some(a=>Math.abs(a)>.002))audible++
     },100)
     const t0=performance.now()
     await new Promise((ok,fail)=>{
      const timeout=AbortSignal.timeout(duration*1000+12000)
      timeout.onabort=()=>fail(Error('Fine del film non raggiunta'))
      v.onended=ok;v.onerror=()=>fail(Error('Decodifica non riuscita'));v.play().catch(fail)
     })
     clearInterval(timer)
     const q=v.getVideoPlaybackQuality()
     return {s:(performance.now()-t0)/1000,seen:q.totalVideoFrames,dropped:q.droppedVideoFrames,
      corrupt:q.corruptedVideoFrames,signal:audible,ended:v.ended}
    }finally{URL.revokeObjectURL(v.src);await audio.close()}
   },secs)
   console.log(sample.name,sample.edge)
   assert(sample.edge.ended&&sample.edge.signal>secs*6)
   assert(sample.edge.seen>=n-1&&sample.edge.dropped<n*.01&&!sample.edge.corrupt)
   await ctx.close()
  }
 }finally{await browser.close()}
}
await writeFile(join(out,'lancio',stem+'-collaudo'+(play?'-edge':'')+'.json'),JSON.stringify(results,null,2))

