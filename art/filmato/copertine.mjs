// Esporta il primo fotogramma effettivo del gioco, senza interfaccia.
// Richiede il server di sviluppo sulla porta 5194.
import {chromium} from 'playwright-core'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const path='public/art'
await mkdir(path,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage()
 const origin=process.env.URL||'http://127.0.0.1:5194'
 assert.ok(/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(origin))
 const url=new URL('/tests/titolo.html',origin).href
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="stylesheet" href="/src/style.css"><canvas id="screen"></canvas>'}))
 await page.goto(url)
 await page.evaluate(async()=>{
  const {T,loadModels,cinema,video}=await import('/tests/view.js')
  const canvas=document.getElementById('screen')
  const renderer=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true})
  await Promise.all([loadModels(),document.fonts.load('bold 56px "Barlow Condensed"'),document.fonts.ready])
  const view=cinema(),draw=video(renderer)
  window.cover=()=>{
   renderer.setSize(innerWidth,innerHeight)
   const picture=view(innerWidth/innerHeight,0,'menu',0)
   draw(picture,0,.76)
   return canvas.toDataURL('image/webp',.81)
  }
 })
 for(const [name,width,height] of [['mare',1110,532],['prua',524,1110],['porto',968,744],['molo',738,960]]){
  await page.setViewportSize({width,height})
  const str=await page.evaluate(()=>window.cover())
  assert.ok(str.startsWith('data:image/webp;base64,'))
  const buf=Buffer.from(str.split(',')[1],'base64')
  assert.ok(buf.length<165000&&buf.length>=8000)
  await writeFile(path+'/titolo-'+name+'.webp',buf)
  console.log(name,width,height,buf.length)
 }
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
}
