// Edge headless legge solo i file locali del progetto, senza server o build.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright-core'

export const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
export const out=join(root,'output/playwright/storie-blender')

// Titoli e colori delle quattro storie arrivano dallo stesso catalogo del telefono.
export async function tavola(page,file,frames,width,height){
 const png=await page.evaluate(async({frames,width,height})=>{
  const {episodes}=await import('/src/stories.js')
  const {names}=await import('/src/world.js')
  const font=new FontFace('Storie','url(/barlow.woff2)',{weight:'700'})
  document.fonts.add(await font.load())
  const canvas=document.createElement('canvas'),margin=12,top=62
  canvas.width=width*2+margin*3
  canvas.height=(height+top)*2+margin*3
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#06121b'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  for(const [i,frame] of frames.entries()){
   const {hero,title,color}=episodes[i],x=margin+i%2*(width+margin),y=margin+(i>>1)*(height+top+margin)
   const image=new Image()
   image.src='data:image/png;base64,'+frame
   await image.decode()
   ctx.drawImage(image,x,y+top,width,height)
   ctx.fillStyle='#142634'
   ctx.fillRect(x,y,width,top)
   ctx.fillStyle=color
   ctx.fillRect(x,y,7,top)
   ctx.font='700 27px Storie'
   ctx.textAlign='left'
   ctx.fillText('0'+(i+1),x+27,y+41)
   ctx.textAlign='right'
   ctx.fillText(names[hero].toUpperCase(),x+width-22,y+41)
   ctx.textAlign='left'
   ctx.font='700 33px Storie'
   ctx.fillStyle='#fff0ce'
   ctx.fillText(title.toUpperCase(),x+79,y+43)
  }
  return canvas.toDataURL('image/png').split(',')[1]
 },{frames,width,height})
 await writeFile(join(out,file),Buffer.from(png,'base64'))
}

export async function inEdge({width=844,height=390,source},run){
 const origin='https://pitio-storie.invalid'
 const browser=await chromium.launch({channel:'msedge',headless:true})
 const errors=[]
 try{
  await mkdir(out,{recursive:true})
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.route('**/*',async r=>{
   const {origin:host,pathname:path}=new URL(r.request().url())
   if(host!==origin){errors.push(host);return r.abort()}
   if(path==='/')return r.fulfill({contentType:'text/html',body:`<!doctype html>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
    <body style="margin:0"></body>`})
   if(path==='/favicon.ico')return r.fulfill({status:204})
   if(source&&path==='/models/storie.glb')return r.fulfill({contentType:'model/gltf-binary',body:await readFile(source)})
   if(path.endsWith('.js')&&(path.startsWith('/three/')||path.startsWith('/src/')||path==='/tests/view.js')){
    return r.fulfill({contentType:'text/javascript',body:await readFile(root+(path.startsWith('/three/')?'/node_modules':'')+path)})
   }
   if(path==='/barlow.woff2')return r.fulfill({body:await readFile(root+'/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2'),contentType:'font/woff2'})
   if(/^\/(models|portraits|art|fonts)\//.test(path))return r.fulfill({path:join(root,'public',path)})
   errors.push(path)
   return r.abort()
  })
  await p.goto(origin)
  await run(p)
  assert.deepEqual(errors,[])
 }finally{
  await browser.close()
 }
}
