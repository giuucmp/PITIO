// Copertina e QR per aprire il titolo sul telefono, senza credenziali
// o inviti temporanei. Cattura il menu dell'app, prima di iniziare la partita.
import {chromium} from 'playwright-core'
import {encodeQR} from 'qr'
import {decodeQR} from 'qr/decode.js'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const link='https://pitio-production.up.railway.app/'
const browser=await chromium.launch({channel:'msedge',headless:true})
const root=process.env.URL||link
const file='output/PITIO-imbarco.png'
try{
 await mkdir('output',{recursive:true})
 const p=await browser.newPage({viewport:{width:540,height:960},deviceScaleFactor:2,isMobile:true,hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(root)
 await p.locator('#start:enabled').waitFor({timeout:30000})
 await p.addStyleTag({content:`
  #menu .actions,#tools {display:none}
  #menu {--w:335px;--x:calc((100vw - var(--w))/2)}
  #brand {top:18%}
  footer{bottom:32.7%; font-size:17px}
  .vignette{background:linear-gradient(180deg,#0715334f,transparent 36%,transparent 56%,#06142cf2 68%)}
  .pass{position:absolute;bottom:4.7%;right:5.8%;left:5.8%;height:234px;padding:24px;
   background:var(--cream);color:#071632;display:flex;align-items:center;gap:15px;
   box-shadow:0 6px 0 #bd855b,inset 0 7px var(--orange);border-radius:7px}
  .stub{flex:1}
  .stub strong{display:block;font:400 34px/1.17 var(--display);transform:skew(-5deg);text-transform:uppercase;
   margin:10px 0 14px;letter-spacing:.015em}
  .stub small{font:700 15px var(--cond);color:#953719;text-transform:uppercase;letter-spacing:.12em}
  .stub b{display:block;border-top:2px solid #25375545;padding-top:10px;font:700 17px var(--cond);text-transform:uppercase}
  .stub span{font:600 16px var(--cond);color:#314463;}
  .scan{background:white;flex:none;width:180px;height:180px;border-radius:4px;}
  .scan svg{display:block;width:100%;height:100%;fill:#06162a;shape-rendering:crispEdges}
  .serial{position:absolute;height:234px;left:260px;top:3px;border-right:2px dashed #25375555}
  .serial:before,.serial:after{content:'';position:absolute;left:-9px;width:20px;height:20px;
   border-radius:50%;background:#081329}
  .serial:before{top:-13px} .serial:after{bottom:-13px}
  .linkCard{position:absolute;text-align:center;bottom:11px;width:100%;color:#e6dfc9;
   font:600 15px var(--cond);letter-spacing:.065em}
 `})
 await p.evaluate(({qr,address})=>{
  document.querySelector('#menu').insertAdjacentHTML('beforeend',
   '<div class="pass"><div class="stub"><small>Biglietto di imbarco</small>'+
   '<strong>Inquadra<br>e gioca</strong><b>Solo o in cooperativa</b><span>Da 1 a 4 giocatori</span></div>'+
   '<i class="serial"></i><div class="scan">'+qr+'</div></div><div class="linkCard">'+address+'</div>')
 },{qr:encodeQR(link,'svg',{ecc:'high',border:4,optimize:true}),address:new URL(link).host})
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForTimeout(600)
 const image=await p.screenshot({path:file})
 // Decodifica la fotografia completa anche dimezzata, senza conoscere la
 // posizione del simbolo e senza ricostruirlo dai dati HTML.
 for(const scale of [1,.5]){
  const raster=await p.evaluate(async ({base,scale})=>{
   const png=new Blob([Uint8Array.from(atob(base),c=>c.charCodeAt(0))],{type:'image/png'})
   const frame=await createImageBitmap(png)
   const width=frame.width*scale,height=frame.height*scale
   const c=new OffscreenCanvas(width,height).getContext('2d')
   c.drawImage(frame,0,0,width,height)
   frame.close()
   const {data}=c.getImageData(0,0,width,height)
   let s=''
   for(let i=0;i<data.length;i+=16384)s+=String.fromCharCode(...data.subarray(i,i+16384))
   return {width,height,data:btoa(s)}
  },{base:image.toString('base64'),scale})
  const url=decodeQR({...raster,data:Uint8Array.from(Buffer.from(raster.data,'base64'))})
  assert.equal(url,link)
  console.log('QR verificato',raster.width,raster.height,url)
 }
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
}
