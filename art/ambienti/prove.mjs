// Avvia il dev server sulla porta 5194. Esempio: node art/ambienti/prove.mjs /tmp/scene 0
// Il parametro facoltativo filtra per indice di ponte oppure nome di scena.
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {views} from '../../src/piazza-views.js'

function match(name,view){
 const {pose:[x,eye,z,yaw,pitch,fov],time}=views[view]
 return [name,3,x,z,x+Math.sin(yaw),z-Math.cos(yaw),0,false,time,null,[eye,yaw,pitch,fov]]
}

const shots = [
 // nome, livello, x, z, bersaglio x/z, inclinazione, torcia, tempo in secondi
 ['cabina',0,0,0,0,-12,.175],
 ['briefing',0,1.3,-1.23,-1,-3,.18],
 ['lettini',0,1,1.2,-4,-1,.19],
 ['passaggio',0,0,2,0,8,.12],
 ['bivio',0,0,6.6,-8,6.6,.105],
 ['salone',0,16,2,25,0,.18],
 ['poppa',0,-16,3,-17,-10,.06],
 ['pianobar',0,-48,1,-50,-5,.1],
 ['bar',0,46,-1,50,-2.5,.1],
 ['corridoio',0,-7.5,-4,-8,8,.07],
 ['cabina12',0,-36,6.4,-36,9,.12,true],
 ...[null,.65,1.52,2.38,3.38,4.35,5.34,6.37,7.48,7.99,8.95].map((wc,i)=>['gag'+i,0,-8.8,-7.772,-8.8,-10.65,.133,false,400,wc]),
 ['garage',1,0,6,0,-4,.11],
 ['furgone',1,-11,6,-5,4,.09],
 ['auto',1,0,-2,-6,-5,.11],
 ['camion',1,45,.8,41,6,.1],
 ['container',1,11,2,17,.4,.06],
 ['frigo',1,-51.5,2,-52,5,.06,true,2200],
 ['deposito',1,49,-6,57,-6,.05,true],
 ['sole',2,0,4,.4,-5,.05],
 ['poppa-esterna',2,-26,-7,-37,-3.4,.09],
 ['rialzo',2,14,4,0,1,.01],
 ['ventola',2,-16,2,-28,-1,.12],
 ['radio',2,33,1,30,7,.1,false,2140],
 ['volante',2,-30,-7,-28,-2,.12,false,1853],
 ['linosa',2,-4,8,-3,14,.042,false,1965],
 ['lampedusa',2,-6,-10,-6,-14,.042,false,2780],
 ['notte',2,-4,9,-28,8,.11],
 ['scialuppa',2,28,8,36,6,.07,false,2570],
 ['lampo',2,-47,0,-54,0,.02],
 ['piazza',3,0,0,.62,-16,.034],
 ['piazzale',3,2,9,-1,-18,.216],
 ['fontana',3,2.1,-11,-1,-16,.093],
 ['capolinea',3,4,-21.02,.531,-29,.009],
 ['roma',3,2.43,-18.54,-1,22,.087],
 ['caffe',3,-3,10,-4,15,.0],
 ['viaRoma',3,-9.376,15,-9,24,.015],
 ['oleandri',3,8.429,-19.795,-4,-14,.015],
 ['cipressi',3,0,6.34,-13,1.746,.054],
 ['viale',3,3.913,3,14,0,.062],
 ['cortile',3,-7.877,-4.641,-10.318,-15,.019],
 ['asse',3,.498,5.63,.65,-15.268,.038],
 ['retro',3,4.87,-21.38,.672,-16.13,.027],
 // Inquadrature di confronto con le foto. Misure e orientamento nel dossier.
 match('cartolina-bus','bus'),
 match('cartolina-rosa','rosa'),
 match('riscontro','fontana'),
 ['riscontro-asse',3,.542,8.07,.62,-16,0,false,2900,null,[1.14,0,.042,48.33]],
 match('riscontro-retro','retro'),
 match('riscontro-orologio','orologio'),
 ['riscontro-bus',3,10.761,-27.654,-7,-13,0,false,2900,null,[1.536,-2.115,.009,47.43]],

]
const [out='/tmp/pitio-ambienti', filter='all', width='900', height='438']=process.argv.slice(2)
const url='http://127.0.0.1:5194/'
const browser=await chromium.launch({channel:'msedge',headless:true})
const errors=[]
try {
 await mkdir(out,{recursive:true})
 const p=await browser.newPage({viewport:{width:Number(width),height:Number(height)},isMobile:true,hasTouch:true})
 p.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,2000));if(m.type()==='error')errors.push(m.text())})
 p.on('pageerror',e=>errors.push(e.message))
 await p.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name=viewport content="width=device-width, initial-scale=1"><body style="margin:0"></body>'}))
 await p.goto(url)
 await p.evaluate(async()=>{
  document.body.innerHTML='<canvas id="sample"></canvas>'
  const {T,loadModels,Game,levels,playfield,video}=await import('/tests/view.js')
  const {architecture}=await import('/src/architecture.js')
  const font=new FontFace('Barlow Condensed','url(/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2)',{weight:'700'})
  document.fonts.add(font)
  await Promise.all([loadModels(),document.fonts.load('700 18px "Barlow Condensed"')])
  const r=new T.WebGLRenderer({canvas:document.querySelector('#sample'),preserveDrawingBuffer:true})
  r.setSize(innerWidth,innerHeight)
  const draw=video(r),game=new Game(levels),view=playfield()
  let idx=-1
  window.renderSample=(i,x,z,tx,tz,pitch=0,light=false,t=i===3?2900:101,wc=null,reference=null)=>{
    game.regroup(i,x,z);game.s.time=t;game.s.light=light
    game.s.wc=wc===null?null:{hero:game.player.id,start:t-wc}
    const yaw=Math.atan2(tx-x,z-tz)
    game.s.heroes.forEach((hero,k)=>{
     if(!k)return
     hero.x=x+Math.sin(yaw)*1.5+(k-2)*1.35
     hero.z=z+Math.cos(yaw)*1.5-(k-2)*.34
     hero.yaw=Math.PI-yaw
    })
    const a=innerWidth/innerHeight
    if(!reference&&wc===null)for(const dt of [-1.6,-.8,-.4])view(a,t+dt,game,false,0,{yaw,pitch})
    const frame=view(a,t,game,false,0,{yaw,pitch})
    if(reference){
     const [eye,angle,inclination,fov]=reference
     const {camera,scene}=frame
     camera.position.set(x,eye,z)
     camera.rotation.set(inclination,-angle,0,'YXZ')
     camera.fov=fov;camera.updateProjectionMatrix()
     scene.traverse(o=>{
      if(o.pose||o.tick||o.isSprite||o.geometry?.type==='RingGeometry')o.visible=false
     })
    }
    if(i!==idx){
     idx=i
     let n=0,v=0,triangles=0,bytes=0,start=performance.now(),g=architecture(i,levels[i])
     const textures=new Set()
     g.traverse(o=>{
      if(!o.isMesh)return
      n++
      v+=o.geometry.attributes.position.count
      triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
      bytes+=o.geometry.index?.array.byteLength??0
      const {map}=o.material
      if(map&&!textures.has(map)){
       textures.add(map)
       bytes+=map.image.width*map.image.height*4*4/3
      }
      for(const attr of Object.values(o.geometry.attributes))bytes+=attr.array.byteLength
     })
     console.log('Ponte',i,n,'mesh',v,'vertici',triangles,'triangoli',Math.round(performance.now()-start),'ms',Math.round(bytes/104857.6)/10,'MiB')
    }
    draw(frame,t,.76)
  }
 })
 for(const [name,...args] of shots){
  if(!(filter==='all'||filter.split(',').includes(String(args[0]))||filter.split(',').includes(name)))continue
  await p.evaluate(a=>window.renderSample(...a),args)
  await p.waitForTimeout(100)
  await p.evaluate(a=>window.renderSample(...a),args)
  await p.screenshot({path:join(out,name+'.png')})
 }
 if(errors.length)throw Error(errors.join('\n'))
}finally{await browser.close()}
