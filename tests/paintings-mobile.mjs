// Prova su Edge con Vite attivo. Il salvataggio appartiene al solo contesto di prova.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {Game,LINOSA} from '../src/game.js'
import {levels,objects,posters} from '../src/world.js'

const out=process.argv[2]||'/tmp/pitio-quadri/edge'
await mkdir(out,{recursive:true})
const url=process.env.URL||'http://127.0.0.1:5194/'
const browser=await chromium.launch({channel:'msedge',headless:true})
const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:320,height:568},deviceScaleFactor:2})
p.setDefaultTimeout(7500)
const errors=[],requests=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('request',req=>{
 const path=new URL(req.url()).pathname
 if(/^\/art\/\w+\.(webp|png)$/.test(path))requests.push(path)
})
await p.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})
const file=id=>'/art/'+posters[id][0]
const high=id=>file(id)+'.webp'
const img=p.locator('.artPanel .painting')
const hit=action=>p.locator('[data-do="'+action+'"]:visible').first().tap()
const action=name=>p.locator('[data-art="'+name+'"]').tap()
const shot=name=>p.screenshot({path:out+'/'+name+'.png',scale:'css'})
const label=(width,height)=>height===284?width+'-'+height:width
const ready=async(id,small=false)=>{
 const src=small?file(id)+'-cornice.webp':high(id)
 await p.waitForFunction(src=>{
  const i=document.querySelector('.painting')
  return i&&!i.hidden&&i.naturalWidth&&new URL(i.src).pathname===src
 },src)
}
const measure=()=>p.locator('.artPanel').evaluate(panel=>{
 const stage=panel.querySelector('.artStage').getBoundingClientRect()
 const image=panel.querySelector('.painting').getBoundingClientRect()
 const occupied=[]
 for(const b of panel.querySelectorAll('button,.artHeading h2,.artHeading small,.artTip,.artStage')){
  const r=b.getBoundingClientRect()
  if(!r.width||!r.height)continue
  if(!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))||r.left<0||r.right>innerWidth||r.bottom>innerHeight)occupied.push(b.className||b.innerText)
 }
 return {occupied,x:image.x,y:image.y,w:image.width,h:image.height,
  overflow:panel.scrollWidth-panel.clientWidth+panel.scrollHeight-panel.clientHeight,
  fits:image.left>=stage.left-1&&image.right<=stage.right+1&&image.top>=stage.top-1&&image.bottom<=stage.bottom+1}
})
const session=await p.context().newCDPSession(p)
const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
async function gesture(pinch=false){
 const r=await p.locator('.artStage').boundingBox()
 const points=t=>pinch?[0,1].map(id=>({id,x:r.x+r.width*(.5+(id?1:-1)*(.08+t*.16)),y:r.y+r.height/2})):
  [{id:0,x:r.x+r.width*(.64-.28*t),y:r.y+r.height*(.65-.30*t)}]
 await touch('touchStart',...points(0))
 for(let i=1;i<=9;i++)await touch('touchMove',...points(i/9))
 await touch('touchEnd')
}

try{
 const g=new Game(levels),target=objects.a2
 g.s.arts=['a1','a3','a4']
 g.regroup(target.level,target.x,target.z+.63)
 g.s.time=LINOSA;g.arrive()
 assert.equal(g.near().id,'a2')
 await p.addInitScript(saved=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
  localStorage.setItem('pitio.mute','true')
 },g.s)
 const large=Promise.withResolvers()
 let offline=true
 await p.route('**'+high('a2'),async route=>{await large.promise;await route.continue()})
 await p.route('**'+high('a4'),route=>offline?route.abort('internetdisconnected'):route.continue())
 await p.goto(url)
 await p.locator('#start:enabled').waitFor({timeout:30000})
 assert.equal(await p.locator('#startLabel').textContent(),'Continua')
 await hit('start');await p.locator('#hud:visible').waitFor()
 assert.deepEqual(requests,[],'Originali richiesti prima di aprire il quadro')
 await hit('interact')
 await ready('a2',true);await shot('prima-dell-originale')
 assert.deepEqual(requests,[high('a2')])
 assert.equal(await p.locator('.artBag').count(),0)
 await img.tap()
 const preview=await measure()
 assert.ok(!preview.fits)
 large.resolve()
 await ready('a2')
 assert.ok(Math.abs((await measure()).w-preview.w)<2,'Zoom perso al caricamento')
 await action('fit')
 await gesture(true)
 assert.ok(!(await measure()).fits,'Pinch')
 await shot('due-dita')
 await p.setViewportSize({width:568,height:320});await p.waitForTimeout(100)
 assert.ok(!(await measure()).fits,'Zoom perso ruotando')
 await p.locator('.artPanel .x').tap()
 await hit('phone');await hit('inventory')
 assert.equal(await p.locator('[data-do^="art:"]').count(),4)
 assert.deepEqual(requests,[high('a2')],'Lo zaino ha caricato altri originali')
 const sizes=[[320,568],[568,320],[390,844],[844,390],[480,320],[568,284],
  [667,375],[360,640],[932,430],[768,1024],[1024,768]]
 for(const id of ['a4','a2','a1','a3']){
  await hit('art:'+id)
  if(id==='a4'){
   await ready(id,true)
   const retry=p.locator('.artRetry:visible')
   await retry.waitFor()
   for(const [width,height] of sizes.slice(0,6)){
    await p.setViewportSize({width,height});await p.waitForTimeout(105)
    const result=await measure()
    await shot('offline-'+label(width,height))
    assert.ok(result.fits&&!result.overflow&&result.occupied.length===0,JSON.stringify(result))
   }
   await img.tap()
   assert.ok(!(await measure()).fits,'Anteprima non ingrandibile')
   offline=false
   await retry.tap()
   await ready(id)
   assert.ok(!(await measure()).fits,'Zoom perso alla riconnessione')
   await action('fit')
  }
  await ready(id)
  for(const [width,height] of sizes){
   await p.setViewportSize({width,height});await p.waitForTimeout(100)
   const initial=await measure()
   await shot(id+'-'+label(width,height))
   assert.ok(initial.fits&&!initial.overflow&&!initial.occupied.length,id+' '+width+' '+JSON.stringify(initial))
   if(id==='a4'&&[320,568,844].includes(width)){
    await p.touchscreen.tap(initial.x+initial.w*.5,initial.y+initial.h*.75)
    if(width===320){await action('out');await action('out')}
    if(width===568&&height===320)await action('out')
    await shot('lettura-'+label(width,height))
    await action('fit')
   }
   await img.tap()
   const detail=await measure()
   assert.ok(detail.w/initial.w>2.9)
   await gesture()
   const moved=await measure()
   assert.ok(Math.hypot(moved.x-detail.x,moved.y-detail.y)>20,'Trascinamento '+id+' '+width)
   if(width===320||width===568)await shot(id+'-'+label(width,height)+'-zoom')
   await action('fit')
   assert.ok((await measure()).fits)
   await action('in');assert.ok(!(await measure()).fits)
   await action('out');assert.ok((await measure()).fits)
   console.log(id,width,height,'OK')
  }
  await p.locator('.artBag').tap()
  await p.locator('[data-do="art:a2"]').waitFor()
 }
 assert.deepEqual(errors,[])
 assert.ok(Object.keys(posters).every(id=>requests.includes(high(id))))
 console.log('Edge • 4 quadri, '+sizes.length+' formati, ingresso diretto e zaino, rete assente e ripristinata, zoom e trascinamento')
}catch(e){
 await shot('errore').catch(()=>{})
 throw e
}finally{await browser.close()}
