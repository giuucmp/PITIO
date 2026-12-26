// node tests/attori-volti-edge.mjs
// Inquadratura a luci ferme. A parità di fotografia e di UV confrontiamo
// il materiale originale del GLB e quello che il gioco usa per parlare.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright-core'

const edge=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await edge.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
 const errors=[],origin='https://volti-pitio.invalid'
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route('**/*',route=>{
  const {origin:host,pathname}=new URL(route.request().url())
  if(host!==origin)return route.abort()
  if(pathname==='/')return route.fulfill({contentType:'text/html',body:
   '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})
  if(pathname==='/cast.glb')return route.fulfill({path:process.env.PITIO_CAST_GLB||fileURLToPath(new URL('../public/models/cast.glb',import.meta.url))})
  if(!/^\/(src|node_modules\/three)\/.*\.js$/.test(pathname))return route.abort()
  return route.fulfill({path:fileURLToPath(new URL('..'+pathname,import.meta.url))})
 })
 await page.goto(origin)
 const report=await page.evaluate(async()=>{
  const T=await import('three')
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  const {voiceShape}=await import('/src/voice-shape.js')
  const {scene:cast}=await new GLTFLoader().loadAsync('/cast.glb')
  const renderer=new T.WebGLRenderer(),gl=renderer.getContext(),size=256
  const scene=new T.Scene(),reports=[]
  scene.add(new T.AmbientLight(0xffffff,Math.PI))
  renderer.setSize(size,size)
  function measure(head,material,ppm){
   head.material=material
   const half=size/2/ppm
   const camera=new T.OrthographicCamera(-half,half,half,-half,.1,10)
   camera.position.set(0,.085,1)
   renderer.render(scene,camera)
   if(renderer.info.render.calls!==1)throw Error('Il viso richiede più di un disegno')
   const pixels=new Uint8Array(size*size*4)
   gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   if(gl.getError()!==gl.NO_ERROR)throw Error('Errore WebGL')
   const light=i=>.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2]
   // Differenza fra pixel adiacenti nelle sole aree di occhi e bocca.
   function detail(x,y,w,h){
    let edges=0
    const cx=size/2+x*ppm,cy=size/2+(y-.085)*ppm
    for(let j=Math.round(cy-h*ppm);j<cy+h*ppm;j++){
     for(let k=Math.round(cx-w*ppm);k<cx+w*ppm;k++){
      const i=4*(j*size+k)
      edges+=Math.abs(light(i)-light(i+4))+Math.abs(light(i)-light(i+size*4))
     }
    }
    return edges
   }
   return {pixels,eyes:detail(-.032,.107,.019,.011)+detail(.032,.107,.019,.011),lips:detail(0,.044,.032,.011)}
  }
  for(const id of ['giuseppe','miky','barbara','kate']){
   const original=cast.getObjectByName(id+'_testa'),head=original.clone()
   head.position.set(0,0,0)
   scene.add(head)
   voiceShape(head)
   const material=head.material
   if(material.map!==original.material.map)throw Error(id+' ha una seconda texture')
   for(const ppm of [800,450,125]){
    const base=measure(head,original.material,ppm),game=measure(head,material,ppm)
    let changed=0
    for(let p=0;p<base.pixels.length;p++)if(base.pixels[p]!==game.pixels[p])changed++
    reports.push({id,ppm,eyes:game.eyes/base.eyes,lips:game.lips/base.lips,changed})
   }
   scene.remove(head)
  }
  renderer.dispose()
  return reports
 })
 console.table(report)
 assert.deepEqual(errors,[])
 for(const {id,ppm,eyes,lips,changed} of report){
  if(ppm===125)assert.equal(changed,0,id+' cambia da lontano')
  else{
   assert.ok(eyes>1.04&&eyes<2,id+' dettaglio degli occhi fuori scala a '+ppm+' px/m')
   assert.ok(lips>1.04&&lips<2,id+' dettaglio della bocca fuori scala a '+ppm+' px/m')
  }
 }
}finally{await edge.close()}
