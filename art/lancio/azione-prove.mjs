// node art/lancio/azione-prove.mjs nome [1,2,3,4] [0,30,60,90,120]
// FULL=1 verifica il rendering di tutti i 121 fotogrammi per piano.
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {levels} from '../../src/world.js'
import assert from 'node:assert/strict'
const [name='verifica',which='1,2,3,4',frames='0,30,60,90,120']=process.argv.slice(2)
assert.match(name,/^[a-zA-Z0-9_-]+$/)
const output=join('output/lancio/azione',name)
const shots=which.split(',').map(Number),keep=frames.split(',').map(Number)
assert.ok(shots.every(n=>Number.isInteger(n)&&n>=1&&n<=4)&&keep.every(n=>Number.isInteger(n)&&n>=0&&n<=120))
const width=+(process.env.WIDTH||640),height=width*9/16
await mkdir(output,{recursive:true})
const url='http://127.0.0.1:5293/'
const server=await createServer({configFile:false,cacheDir:'output/lancio/azione/.vite',
 server:{host:'127.0.0.1',port:5293,strictPort:true,hmr:false,watch:null},logLevel:'error'})
function clearance(level,[x,y,z]){
 let min=Math.min(level.w/2-Math.abs(x),level.d/2-Math.abs(z))
 for(const w of level.walls){
  const u=Math.abs(x-w.x)-.5*w.w,v=Math.abs(z-w.z)-.5*w.d
  min=Math.min(min,Math.hypot(Math.max(0,u),Math.max(0,v)))
 }
 return min
}
function validate(n,frames){
 const level=levels[n-1]
 const actors=[['barbara','cane'],['carabiniere','giuseppe'],['barbara','giuseppe','kate','miky'],['carabiniere','kate','miky']][n-1]
 let camera=Infinity,wall=Infinity,gap=Infinity,screen=0
 for(const f of frames){
  const seen=f.actors.map(o=>o.id).sort()
  assert.deepEqual(seen,actors,'Cast incompleto al fotogramma '+f.j)
  camera=Math.min(camera,clearance(level,f.eye))
  for(const a of f.actors){
   wall=Math.min(wall,clearance(level,a.world))
   if(n!==2||a.id!=='carabiniere'||f.j>=54)screen=Math.max(screen,Math.abs(a.face[0]),Math.abs(a.face[1]))
   for(const b of f.actors)if(a!==b)gap=Math.min(gap,Math.hypot(a.world[0]-b.world[0],a.world[2]-b.world[2]))
  }
 }
 assert.ok(camera>.2&&wall>.315&&gap>.65,'Intersezione con la scena '+[n,camera,wall,gap].join(' '))
 assert.ok(screen<.97,'Volto troppo vicino al bordo '+n+' '+screen)
 return {camera,wall,gap,screen}
}

async function sheet(browser,axis){
 const span=axis==='h'?3:4
 const chosen=[keep[0],keep[Math.floor(keep.length/2)],keep.at(-1)]
 const names=['Il fiuto di Rex','Deposito di prua','Ponte sole','Piazza Brignone']
 const list=axis==='h'?shots.flatMap(n=>chosen.map(j=>[n,j])):chosen.flatMap(j=>shots.map(n=>[n,j]))
 const page=await browser.newPage({viewport:{width:axis==='h'?1512:1256,height:640}})
 const cells=await Promise.all(list.map(async([n,j])=>{
  const data=await readFile(join(output,axis+n+'-'+j+'.png'),'base64')
  return '<figure><img src="data:image/png;base64,'+data+'"><figcaption><b>0'+n+'</b> '+names[n-1]+' <time>'+String((j/30).toFixed(2)).replace('.',',')+' s</time></figcaption></figure>'
 }))
 await page.setContent('<style>*{box-sizing:border-box}body{margin:0;background:#0b1524;color:#f8efd9;font:15px Arial;padding:16px}header{font-weight:bold;font-size:21px;margin:0 0 15px;letter-spacing:1.5px}main{display:grid;grid-template-columns:repeat('+span+',minmax(0,1fr));gap:14px 10px}figure{margin:0}img{display:block;width:100%}figcaption{padding:7px 0 0}time{float:right;color:#c5d3dc}b{color:#ff9856;margin-right:6px}</style><header>P.I.T.I.O · '+(axis==='h'?'16∶9':'9∶16')+'</header><main>'+cells.join('')+'</main>')
 await page.evaluate(()=>Promise.all([...document.images].map(o=>o.decode())))
 await page.screenshot({path:join(output,axis==='h'?'orizzontale.png':'verticale.png'),fullPage:true})
 await page.close()
}
let browser
try{
 await server.listen()
 browser=await chromium.launch({channel:'msedge',headless:true})
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))})
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="stylesheet" href="/src/style.css"><canvas id="screen"></canvas>'}))
 await p.goto(url)
 await p.evaluate(async()=>{
  const {T,loadModels,video}=await import('/tests/view.js')
  const {azione}=await import('/art/lancio/azione.mjs')
  await Promise.all([loadModels(),document.fonts.ready])
  const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
  const gl=renderer.getContext(),draw=video(renderer),frame=azione()
  let wait
  T.DefaultLoadingManager.onStart=()=>{wait=new Promise(done=>{T.DefaultLoadingManager.onLoad=done})}
  window.prova=async(n,w,h,keep,full)=>{
   renderer.setSize(w,h,false)
   const log=[],pics={},rows=[],pixels=new Uint8Array(4*w*h)
   let previous,rotation,first
   for(let j=0;j<=120;j++){
    const t=j/30,shot=frame(n,t,w/h)
    if(wait)await wait
    const {scene,camera}=shot
    const d=previous?camera.position.distanceTo(previous):0
    const a=rotation?camera.quaternion.angleTo(rotation):0
    previous=camera.position.clone();rotation=camera.quaternion.clone()
    const actors=scene.children.filter(o=>o.pose&&o.visible).map(o=>{
     const root=o.children[0]
     const q=o.position.clone();q.y=root.name==='cane'?.5:1.04
     q.project(camera)
     const head=root.getObjectByName(root.name+'_testa')
     const face=head.localToWorld(new T.Vector3(0,.104,.094)).project(camera).toArray()
     return {id:root.name,x:q.x,y:q.y,z:q.z,face,world:o.position.toArray()}
    })
    log.push({j,d,a,actors,eye:camera.position.toArray()})
    if(full||keep.includes(j)||j%15===0){
     draw(shot,t,.76)
     if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL al fotogramma '+j)
     if(keep.includes(j))pics[j]=canvas.toDataURL('image/png').split(',')[1]
     if(full){
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      if(!j)first=pixels.slice()
      let sum=0
      for(let k=0;k<pixels.length;k+=68)sum+=pixels[k]*.212+pixels[k+1]*.715+pixels[k+2]*.073
      rows.push(sum/Math.ceil(w*h/17))
     }
    }
   }
   let repeat=0
   if(full){
    draw(frame(n,0,w/h),0,.76)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    for(let i=0;i<first.length;i++)repeat+=Math.abs(first[i]-pixels[i])
    repeat/=w*h*3
   }
   return {log,pics,rows,repeat}
  }
 })
 for(const [tag,w,h] of [['h',width,height],['v',height,width]])for(const n of shots){
  const {log,pics,rows,repeat}=await p.evaluate(([n,w,h,keep,full])=>window.prova(n,w,h,keep,full),[n,w,h,keep,!!process.env.FULL])
  for(const [j,png] of Object.entries(pics))await writeFile(join(output,tag+n+'-'+j+'.png'),Buffer.from(png,'base64'))
  const score=validate(n,log)
  if(rows.length){
   score.repeat=repeat
   assert.ok(repeat<.15,'Il ritorno al primo frame modifica la scena '+n+' '+repeat)
   assert.equal(rows.length,121)
   assert.ok(Math.min(...rows)>5&&Math.max(...rows)<221)
   score.peak=Math.max(...rows.slice(1).map((v,i)=>Math.abs(v-rows[i])))
   assert.ok(score.peak<13,'Salto di luminosità '+n+' '+score.peak)
  }
  await writeFile(join(output,tag+n+'.json'),JSON.stringify({frames:log,luma:rows,score}))
  const maxAngle=Math.max(...log.map(o=>o.a))*180/Math.PI
  const maxDelta=Math.max(...log.map(o=>o.d))
  console.log(tag+n,log[60].actors.map(o=>o.id).join('/'),maxAngle.toFixed(2)+'°',maxDelta.toFixed(3)+'m',rows.length)
  assert.ok(maxAngle<3&&maxDelta<.41)
  assert.deepEqual(errors,[])
 }
 if(process.env.SHEET)for(const axis of ['h','v'])await sheet(browser,axis)
}finally{await browser?.close();await server.close()}
