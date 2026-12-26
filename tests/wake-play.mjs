import assert from 'node:assert/strict'
import {join} from 'node:path'

// Avvia la vera applicazione in una pagina isolata. La prova imposta solo
// le condizioni iniziali, poi usa le normali interazioni e il tempo di gioco.
export async function play(browser,url,folder,viewport,low,crt,views,restore){
 const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2})
 const errors=[],photos=[],widths=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{
  if(m.type()==='error')errors.push(m.text())
  if(m.type()==='warning'&&/WebGL: INVALID_|WebGL: OUT_OF_MEMORY/.test(m.text()))errors.push(m.text())
 })
 async function checkGL(stage){
  const err=await page.evaluate(()=>document.querySelector('#screen').getContext('webgl2').getError())
  if(err)errors.push(stage+' WebGL '+err)
 }
 await page.routeWebSocket(u=>u.searchParams.has('token')&&u.pathname==='/',()=>{})
 await page.addInitScript(({low,crt})=>{
  localStorage.setItem('pitio.mute','true')
  localStorage.setItem('pitio.quality',JSON.stringify(low?'performance':'quality'))
  localStorage.setItem('pitio.crt',JSON.stringify(crt))
 },{low,crt})
 await page.route('**/src/main.js*',async request=>{
  const response=await request.fetch()
  await request.fulfill({response,body:await response.text()+`
   globalThis.ponteDiProva=([x,z,tx,tz,pitch,t])=>{
    const g=state.game=new Game(levels)
    g.regroup(2,x,z)
    g.s.time=t
    g.changeShift()
    g.events.length=0
    mode('game')
    look.view.yaw=Math.atan2(tx-x,z-tz)
    look.view.pitch=pitch
   }
   globalThis.posaDiProva=()=>[state.game.s.time,look.view.yaw,state.game.player.level]
  `})
 })
 await page.goto(url)
 await page.locator('#start:enabled').waitFor()
 await checkGL('titolo')
 const tap=act=>page.locator('[data-do="'+act+'"]:visible').first().tap()
 for(const [name,args] of views){
  await page.evaluate(a=>window.ponteDiProva(a),args)
  await page.locator('#hud:visible').waitFor()
  await page.waitForFunction(t=>window.posaDiProva()[0]>t+1.25,args[5])
  await page.screenshot({path:join(folder,name+'-gioco.png')})
  await checkGL(name)
  photos.push(name)
  assert.deepEqual(errors,[])
 }
 const before=await page.evaluate(()=>window.posaDiProva())
 const {width:w,height:h}=viewport
 const session=await page.context().newCDPSession(page)
 const send=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 async function swipe(direction){
  await send('touchStart',{x:w*.55,y:h*.49,id:1})
  for(let i=1;i<=8;i++)await send('touchMove',{x:w*.55+direction*Math.min(w,h)*i*.016,y:h*.49,id:1})
  await send('touchEnd')
 }
 await swipe(1)
 const after=await page.evaluate(()=>window.posaDiProva())
 assert.ok(after[0]>before[0]&&Math.abs(after[1]-before[1])>.35&&after[2]===2)
 await page.screenshot({path:join(folder,'rotazione-gioco.png')})
 await swipe(-1)
 await tap('phone');await tap('camera')
 const lens=act=>page.locator('[data-fc="'+act+'"]:visible')
 await lens('shutter').waitFor()
 await page.screenshot({path:join(folder,'mirino-gioco.png')})
 await lens('zoom:2').tap()
 await lens('shutter').tap()
 await page.waitForFunction(()=>document.querySelector('.fc-gallery img')?.naturalWidth>0)
 await lens('exit').tap()
 await page.locator('#hud:visible').waitFor()
 await checkGL('fotocamera')
 if(restore){
  await page.keyboard.press('q')
  await page.locator('#hud.torchOn').waitFor()
  await checkGL('torcia')
  await page.evaluate(()=>{
   const gl=document.querySelector('#screen').getContext('webgl2')
   const ext=gl.getExtension('WEBGL_lose_context')
   if(!ext)throw Error('Estensione WEBGL_lose_context assente')
   window.restoreWake=()=>ext.restoreContext()
   ext.loseContext()
  })
  await page.locator('#displayLost:visible').waitFor()
  await page.setViewportSize({width:h,height:w})
  await page.waitForTimeout(320)
  await page.evaluate(()=>window.restoreWake())
  await page.locator('#displayLost').waitFor({state:'hidden'})
  await checkGL('primo ripristino')
  await tap('close')
  const stopped=await page.evaluate(()=>window.posaDiProva()[0])
  await page.waitForFunction(t=>window.posaDiProva()[0]>t+.32,stopped)
  await page.locator('#hud.torchOn').waitFor()
  await page.screenshot({path:join(folder,'ripristino-gioco.png')})
  await checkGL('ripresa')
  // Lo stesso contesto deve poter alternare i due intervalli di indici.
  await tap('pause')
  const width=()=>page.locator('#screen').evaluate(c=>c.width)
  widths.push(await width())
  await tap('quality')
  await page.waitForFunction(old=>document.querySelector('#screen').width!==old,widths[0])
  widths.push(await width())
  assert.equal(widths[1]>widths[0],low)
  await tap('close')
  await checkGL('cambio qualità')
  await tap('power')
  await page.locator('.powerOn:visible').waitFor()
  await page.screenshot({path:join(folder,'infrarossi-gioco.png')})
 }
 const screen=await page.evaluate(()=>{
  const canvas=document.querySelector('#screen')
  return {size:[canvas.width,canvas.height],error:canvas.getContext('webgl2').getError()}
 })
 assert.equal(screen.error,0)
 if(restore)assert.equal(screen.size[0]<screen.size[1],w>h)
 assert.deepEqual(errors,[])
 await page.close()
 return {photos,before,after,screen,restore,widths}
}
