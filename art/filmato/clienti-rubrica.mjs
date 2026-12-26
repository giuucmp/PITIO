// Ricava le icone di fum.io dagli stessi personaggi 3D visibili in piazza.
// Nessuna dipendenza dalle immagini di riferimento esterne.
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {resolve,join} from 'node:path'
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=resolve('output/playwright/rubrica-clienti')
await mkdir(out,{recursive:true})
const dev=await createServer({configFile:false,cacheDir:join(out,'vite'),logLevel:'error',server:{host:'127.0.0.1',port:0,open:false,hmr:false,watch:null,fs:{deny:['**/.env*','**/output/**']}}})
const server=await dev.listen()
const root=new URL(server.resolvedUrls.local[0])
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
try{
 const page=await browser.newPage({viewport:{width:720,height:480},deviceScaleFactor:1})
 await page.route('**/*',r=>{
  const u=new URL(r.request().url())
  if(u.origin!==root.origin)return r.abort()
  if(u.pathname==='/stampa')return r.fulfill({contentType:'text/html',body:'<!doctype html><style>body{display:grid;grid-template-columns:repeat(3,240px);margin:0}canvas{width:240px;height:240px;display:block}</style><body></body>'})
  return r.continue()
 })
 await page.goto(new URL('/stampa',root).href)
 const faces=await page.evaluate(async ()=>{
  const T=await import('/node_modules/three/build/three.module.js')
  const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
  const {scene:all}=await new GLTFLoader().loadAsync('/models/clienti.glb')
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true})
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,12)
  renderer.setSize(480,480,false)
  const key=new T.DirectionalLight(0xfff1de,1.98),rim=new T.DirectionalLight(0x9ecfff,2.4)
  key.position.set(-1.75,2.35,3.8);rim.position.set(1,1.7,-2.25)
  scene.add(key,rim,new T.HemisphereLight(0xfff6ed,0xd1dde8,1.88))
  const names=['#fe9160','#70ccc7','#87c9eb','#ffc358','#e49161','#8ad3bb']
  const result=[]
  for(let i=0;i<6;i++){
   const id='cliente'+i,actor=all.getObjectByName(id)
   scene.add(actor)
   const head=actor.getObjectByName(id+'_testa')
   actor.updateMatrixWorld(true)
   const box=new T.Box3().setFromObject(head)
   const span=new T.Vector3(),center=new T.Vector3()
   box.getSize(span);box.getCenter(center)
   const radius=Math.min(.181,span.y*.64)
   const aim=new T.Vector3(0,box.max.y-radius*.925,center.z)
   camera.left=camera.bottom=-radius;camera.top=camera.right=radius
   const yaw=[-.24,.10,-.18,.28,-.16,.19][i]
   camera.position.set(2.6*Math.sin(yaw),aim.y+.02,2.6*Math.cos(yaw))
   camera.lookAt(aim);camera.updateProjectionMatrix()
   renderer.render(scene,camera)
   const output=document.createElement('canvas'),s=192
   output.width=s;output.height=s
   const p=output.getContext('2d',{alpha:false})
   const g=p.createLinearGradient(0,0,s*.15,s)
   g.addColorStop(0,names[i]);g.addColorStop(.71,names[i]);g.addColorStop(1,'#21324e')
   p.fillStyle=g;p.fillRect(0,0,s,s)
   p.strokeStyle='#10274736';p.lineWidth=3
   for(let j=12;j<s;j+=12){p.beginPath();p.moveTo(0,j);p.lineTo(s,j-46);p.stroke()}
   p.imageSmoothingQuality='high'
   p.drawImage(renderer.domElement,0,0,s,s)
   scene.remove(actor);document.body.appendChild(output)
   result.push({radius,image:output.toDataURL('image/webp',.94).split(',')[1]})
  }
  renderer.dispose()
  return result
 })
 assert.equal(faces.length,6)
 await page.screenshot({path:join(out,'sei-clienti.png')})
 for(const [i,{image,radius}] of faces.entries()){
  const data=Buffer.from(image,'base64')
  assert.ok(radius>.08&&radius<.51&&data.length>=900)
  const name='ospite-'+i+'.webp'
  await writeFile(join(out,name),data)
  if(process.argv.includes('--installa')){
   const file=resolve('public/art',name)
   await writeFile(file+'.tmp',data)
   await rename(file+'.tmp',file)
   assert.ok((await readFile(file)).equals(data))
  }
  console.log(name,radius.toFixed(3),data.length)
 }
}finally{await browser.close();await dev.close()}
