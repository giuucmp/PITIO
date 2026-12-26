// Interruzioni tipiche del telefono. Gli eventi di visibilità sono simulati,
// il gioco, il tocco, gli MP3 e la stanza girano realmente in Edge.
import {tour,tap,visible} from './viaggio-edge.mjs'
import {objects} from '../src/world.js'
import assert from 'node:assert/strict'
const hide=(page,value)=>page.evaluate(value=>{
 Object.defineProperties(document,{hidden:{value,configurable:true},visibilityState:{value:value?'hidden':'visible',configurable:true}})
 document.dispatchEvent(new Event('visibilitychange'))
},value)
await tour('interruzioni',async({phone,shot,errors})=>{
 const checks=[]
 const check=(name,ok)=>{console.log(ok?'OK':'KO',name);if(!ok)checks.push(name)}
 const page=await phone(844,390,false)
 await tap(page,'online')
 await tap(page,'host')
 await visible(page,'.panel.room')
 for(let i=0;i<18;i++){
  await page.keyboard.press('Tab')
  if(await page.evaluate(()=>document.activeElement?.closest('#menu')!=null)){
   check('Tab non raggiunge il menu dietro la stanza',false)
   break
  }
 }
 await page.evaluate(()=>qa.action('start'))
 check('Avvio locale escluso in rete',await page.evaluate(()=>qa.state.net&&qa.state.mode==='menu'&&qa.state.panel==='lobby'))
 await page.keyboard.press('Escape')
 check('Escape esce dalla stanza',await page.evaluate(()=>!qa.state.net&&!qa.state.panel&&qa.state.mode==='menu'))
 await page.close()
 const p=await phone(844,390,false)
 await tap(p,'sound')
 await p.evaluate(async()=>{
  const keys=['capitano-start','barbara-intro','capitano-linosa']
  const names=new WeakMap()
  await Promise.all(keys.map(async key=>{const b=await qa.sound.preloadVoice('/voices/'+key+'.mp3');if(!b)throw Error('voice unavailable');names.set(b,key)}))
  globalThis.starts=[]
  const proto=AudioBufferSourceNode.prototype,fn=proto.start
  proto.start=function(...args){
   if(names.has(this.buffer))starts.push([names.get(this.buffer),qa.state.elapsed,args[1]??0])
   return fn.apply(this,args)
  }
 })
 await tap(p,'start')
 await p.waitForFunction(()=>qa.state.elapsed>.54)
 const resume=async(name,offset=0)=>{
  await p.waitForTimeout(430)
  const {speaking,plays}=await p.evaluate(()=>({speaking:qa.sound.speaking,plays:starts}))
  const matches=plays.filter(r=>r[0]===name)
  const [,now,start]=matches.at(-1)||[]
  check(name+' · una sola ripresa',speaking&&matches.length===2)
  check(name+' · offset sincronizzato',start>.35&&Math.abs(now-offset-start)<.15)
 }
 await hide(p,true)
 await p.waitForTimeout(550)
 check('Film silenzioso in background',!await p.evaluate(()=>qa.sound.speaking))
 await hide(p,false);await resume('capitano-start')
 await p.waitForFunction(()=>qa.state.elapsed>5.4)
 await tap(p,'sound');await p.waitForTimeout(490);await tap(p,'sound')
 await resume('barbara-intro',5)
 await p.evaluate(()=>qa.mode('Linosa'))
 await p.waitForFunction(()=>qa.state.elapsed>.74)
 await hide(p,true);await p.waitForTimeout(400);await hide(p,false)
 await resume('capitano-linosa')
 await p.evaluate(({x,z,level})=>{
  qa.mode('game')
  qa.g.regroup(level,x,z)
  Object.assign(qa.g.s,{grace:20,light:true,briefed:true})
 },objects.p7)
 await p.waitForTimeout(300)
 await tap(p,'interact')
 await p.tap('.pzl-action')
 await p.waitForTimeout(125)
 const first=await p.locator('.pzl-on').getAttribute('data-pad')
 await hide(p,true);await p.waitForTimeout(3450)
 check('Sonar aspetta fuori schermo',await p.evaluate(()=>document.querySelector('.pzl-shell')?.dataset.phase==='show'))
 await hide(p,false);await p.waitForTimeout(150)
 const step=await p.evaluate(()=>[document.querySelector('.pzl-on')?.dataset.pad,document.querySelector('.pzl-state')?.textContent])
 check('Sonar ripete la sequenza iniziale',first===step[0]&&step[1].includes('1 / '))
 await shot(p,'sonar-rientro')
 await p.waitForFunction(()=>document.querySelector('.pzl-shell')?.dataset.phase==='active')
 await p.tap('.pzl-quit')
 await p.close()
 const f=await phone(390,844,false)
 let fail=0
 await f.route('**/models/*.glb',async r=>{
  if(r.request().url().endsWith('storie.glb')){fail++;return r.fulfill({status:503,body:'Riprova'})}
  await new Promise(resolve=>setTimeout(resolve,1300))
  return r.continue()
 })
 const base=errors.length
 await f.reload({waitUntil:'domcontentloaded'})
 await f.locator('#start:enabled').waitFor()
 await f.waitForTimeout(1650)
 check('Pulsante di ricarica stabile',await f.locator('#startLabel').textContent()==='Ricarica')
 check('Un solo nuovo tentativo automatico',fail===2)
 await shot(f,'caricamento')
 for(const e of errors.splice(base))assert.match(e,/503|Failed to load|storie.glb/)
 await f.unroute('**/models/*.glb')
 await Promise.all([f.waitForEvent('domcontentloaded'),f.locator('#start').tap()])
 await f.locator('#start:enabled').waitFor()
 check('Riavvio riuscito',await f.locator('#startLabel').textContent()==='Nuova partita')
 assert.deepEqual(checks,[])
},'qa.sound=sound')

