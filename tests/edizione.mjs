// node tests/edizione.mjs <cartella con Apri.html> [cartella delle schermate]
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
const input=pathToFileURL(resolve(process.argv[2],'Apri.html')).href
const full=process.argv.includes('--intera')
const out=process.argv.slice(3).find(a=>a!=='--intera')||'output/playwright/edizione'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
try{
 const issues=[]
 const sizes=[[1340,824],[390,844],[844,390],[320,568],[568,320],[768,1024],[1024,768]]
 for(const [width,height] of sizes){
  const p=await browser.newPage({viewport:{width,height},isMobile:width<960,hasTouch:true,deviceScaleFactor:1,offline:true})
  p.setDefaultTimeout(7500)
  p.on('pageerror',err=>issues.push(err.message))
  p.on('request',req=>{if(/^https?:/.test(req.url()))issues.push(req.url())})
  await p.goto(input)
  await p.evaluate(async()=>{
   await Promise.all(Array.from(document.images,img=>img.decode()))
   await document.fonts.ready
  })
  const check=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Bordo destro a '+width)
  await p.screenshot({path:out+'/menu-'+width+'.png',fullPage:true})
  await check()
  assert.equal(await p.locator('.action').getAttribute('href'),'https://pitio-production.up.railway.app/')
  await p.tap('#open')
  await p.locator('dialog[open]').waitFor()
  await p.screenshot({path:out+'/qr-'+width+'.png'})
  await p.tap('dialog button')
  assert.equal(await p.locator('dialog').isVisible(),false)
  const durations=[72,60,73.9,49,94.37,67,30,25.20,13.20,34]
  const files=['Trailer','prologo','in-gioco','cooperativa','Storie','Piazza-Brignone','Trailer-verticale','personaggi','Rex','Clienti']
  assert.equal(await p.locator('.track').count(),files.length)
  for(let i=0;i<files.length;i++){
   const entire=full&&width===844
   if(entire)await p.setViewportSize(i===6?{width:390,height:844}:{width,height})
   if(!i)await p.tap('.cover')
   else await p.locator('.track').nth(i).tap()
   await p.waitForFunction(([expected,duration])=>{
    const v=document.querySelector('video')
    return v.currentSrc.endsWith(expected+'.mp4')&&!v.paused&&v.currentTime>.07&&
      Math.abs(v.duration-duration)<.06&&v.videoWidth>0
   },[files[i],durations[i]])
   if(entire){
    await p.waitForFunction(()=>document.querySelector('video').ended,null,{timeout:(durations[i]+15)*1000})
    const q=await p.locator('video').evaluate(v=>{
     const playback=v.getVideoPlaybackQuality()
     return {frames:playback.totalVideoFrames,lost:playback.droppedVideoFrames,corrupt:playback.corruptedVideoFrames,
      speed:v.playbackRate,error:v.error?.code||0,cover:!document.querySelector('.cover').hidden}
    })
    console.log(JSON.stringify({name:files[i],...q}))
    assert.ok(q.frames>=Math.round(durations[i]*30)-1&&q.lost<q.frames*.01)
    assert.ok(!q.corrupt&&!q.error&&q.speed===1&&q.cover)
   }else await p.locator('video').evaluate(v=>v.pause())
   await check()
   if(i===6){
    await p.screenshot({path:out+'/verticale-'+width+'.png'})
    assert.ok(await p.locator('video').evaluate(v=>v.videoHeight>v.videoWidth))
   }
   assert.equal(await p.locator('.track').nth(i).getAttribute('aria-current'),'true')
  }
  await p.tap('#nextMovie')
  await p.waitForFunction(()=>document.querySelector('video').currentSrc.endsWith('/PITIO-Trailer.mp4'))
  assert.match(await p.locator('#openMovie').getAttribute('href'),/Trailer\.mp4$/)
  await p.tap('.gallery')
  await p.locator('main .still').first().waitFor()
  assert.equal(await p.locator('.still').count(),50)
  await p.tap('[href="Apri.html"]')
  await p.locator('video').waitFor()
  assert.equal(p.url(),input)
  await p.close()
  console.log('Edge • '+width+'×'+height+' • 10 video, QR e album')
 }
 assert.deepEqual(issues,[])
} finally{await browser.close()}
