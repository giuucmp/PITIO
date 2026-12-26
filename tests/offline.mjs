import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {createGameServer} from '../server.js'
import {Game,LINOSA} from '../src/game.js'
import {levels} from '../src/world.js'

const browser=await chromium.launch({channel:'msedge',headless:true})
const server=createGameServer({password:''})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const host=process.env.URL||'http://127.0.0.1:'+server.address().port
const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,115))})
await mkdir('output/playwright',{recursive:true})
const tap=id=>p.locator('[data-do="'+id+'"]:visible').first().tap()
p.setDefaultTimeout(15000)
try{
 await p.goto(host)
 await p.locator('#start:enabled').waitFor({timeout:30000})
 const g=new Game(levels)
 g.s.time=LINOSA;g.s.pieces=Array.from({length:8},(_,i)=>'p'+(i+1));g.arrive()
 await p.evaluate(save=>{
  localStorage.setItem('pitio.checkpoint',JSON.stringify(save))
  localStorage.setItem('pitio.mute','true')
 },g.save)
 await tap('help');await tap('offline')
 await p.locator('#download:visible').tap()
 await p.locator('.pack b').filter({hasText:'Pronto'}).waitFor({timeout:80000})
 await p.waitForFunction(()=>navigator.serviceWorker.controller)
 await p.screenshot({path:'output/playwright/volo-salvato.png'})
 const manifest=await p.evaluate(async()=>{
  const listing=await (await fetch('/viaggio.json')).json()
  const files=(await caches.open('pitio-pack-'+listing.revision))
  return {count:listing.assets.length,stored:(await files.keys()).length,bytes:listing.assets.reduce((n,a)=>n+a.bytes,0)}
 })
 assert.equal(manifest.count,manifest.stored)
 await p.context().setOffline(true)
 await p.reload({waitUntil:'domcontentloaded'})
 await p.locator('#start:enabled').waitFor()
 assert.equal(await p.locator('#startLabel').textContent(),'Continua')
 assert.equal(await p.locator('#multi').isDisabled(),true)
 await tap('start')
 await p.locator('#who').filter({hasText:/8\/15/}).waitFor()
 await tap('phone');await tap('crew');await tap('call:barbara');await tap('power')
 await p.locator('.powerOn').waitFor()
 await p.screenshot({path:'output/playwright/volo-cabina.png'})
 await tap('phone');await tap('depart');await tap('sail:lampedusa')
 await p.locator('#hud:visible').waitFor()
 await p.locator('#deck').filter({hasText:/brignone/i}).waitFor()
 await tap('phone');await tap('market')
 await p.locator('.fumRound').waitFor()
 await tap('phone');await tap('settings');await tap('offline')
 await p.locator('#erase:visible').waitFor()
 await p.context().setOffline(false)
 await p.locator('#erase').tap()
 await p.locator('.pack b').filter({hasText:'Copia rimossa'}).waitFor()
 assert.equal(await p.evaluate(async()=>(await caches.keys()).some(n=>n.startsWith('pitio-'))),false)
 assert.ok(await p.evaluate(()=>!!localStorage.getItem('pitio.checkpoint')))
 console.log('Edge • riavvio a rete spenta, ripresa, abilità, Lampedusa, mercato e rimozione copia OK',manifest)
 assert.deepEqual(errors,[])
}catch(e){
 console.log('errori',errors)
 console.log((await p.locator('body').innerText()).slice(-400))
 await p.screenshot({path:'output/playwright/volo-errore.png'}).catch(()=>{})
 throw e
}finally{
 await browser.close();server.hub.stop();server.close()
}
