// Build privata in una cartella temporanea. Le sonde vivono solo nel test.
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'vite'
import {chromium} from 'playwright-core'
import {createGameServer} from '../server.js'
export const tap=(p,id)=>p.locator('[data-do="'+id+'"]:visible').first().tap()
export const visible=(p,sel)=>p.locator(sel+':visible').first().waitFor()
export const read=p=>p.evaluate(()=>({mode:qa.state.mode,panel:qa.state.panel,
 t:qa.g.s.time,phase:qa.g.s.phase,area:qa.g.player.level,hero:qa.g.player.id}))
export const check=async(p,selector,inside=false)=>p.evaluate(({selector,inside})=>{
 const results=[]
 const box=document.querySelector('#overlay:not([hidden]) .panel')
 if(box?.scrollWidth>box?.clientWidth+1)results.push('troppo largo')
 if(!inside&&box?.scrollHeight>box?.clientHeight+3)results.push('troppo alto +'+(box.scrollHeight-box.clientHeight))
 const list=[]
 for(const el of document.querySelectorAll(selector)){
  const r=el.getBoundingClientRect()
  if(!r.width||!r.height)continue
  const id=el.id||el.dataset.do||el.className
  if(r.x<-.75||r.right>innerWidth+.75||r.y<-.75||r.bottom>innerHeight+.75&&!inside)results.push('fuori '+id)
  if(!inside&&!el.disabled&&!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))results.push('coperto '+id)
  for(const [prev,b] of list)if(Math.min(r.right,b.right)-Math.max(r.left,b.left)>2&&Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>2)results.push(prev+' × '+id)
  list.push([id,r])
 }
 return results
},{selector,inside})
export async function tour(name,run,probe='',editMain=src=>src){
 const errors=[],out='output/playwright/'+name
 await mkdir(out,{recursive:true})
 const bundle=await mkdtemp(join(tmpdir(),'pitio-viaggio-'))
 let server,browser
 try{
  await build({
   root:fileURLToPath(new URL('../',import.meta.url)),configFile:false,logLevel:'error',
   build:{outDir:bundle},plugins:[{
    name:'qa-viaggio',enforce:'pre',transform(src,id){
     if(!id.endsWith('/src/main.js'))return
     return editMain(src)+'\nglobalThis.qa={get g(){return state.game}, state,look,ui,mode,Game,levels,events,action,open,close};\n'+probe
    }
   }]
  })
  server=createGameServer({root:bundle,password:''})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']})
  async function phone(w=844,h=390,checkpoint){
   const p=await browser.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'})
   p.on('pageerror',err=>errors.push(err.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
   p.setDefaultTimeout(7500)
   await p.route('**/*',r=>{
    if(new URL(r.request().url()).origin===origin)return r.continue()
    errors.push('Risorsa esterna')
    return r.abort()
   })
   await p.routeWebSocket(u=>u.host!==new URL(origin).host,ws=>{
    errors.push('Socket esterno')
    return ws.close()
   })
   await p.addInitScript(saved=>{
    localStorage.setItem('pitio.mute','true')
    if(saved)localStorage.setItem('pitio.checkpoint',JSON.stringify(saved))
   },checkpoint)
   await p.goto(origin)
   await p.locator('#start:enabled').waitFor({timeout:40000})
   if(checkpoint===false)return p
   if(checkpoint)await tap(p,'start')
   else await p.evaluate(()=>qa.mode('game'))
   await visible(p,'#hud')
   return p
  }
  async function shot(p,label){
   const file=join(out,label+'-'+p.viewportSize().width+'.png')
   await p.screenshot({path:file})
   return file
  }
  await run({phone,shot,server,origin,browser,errors})
  assert.deepEqual(errors,[])
 }finally{
  await browser?.close()
  server?.hub.stop()
  server?.close()
  await rm(bundle,{recursive:true,force:true})
 }
}
