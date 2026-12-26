// Prova facoltativa degli oggetti a bordo. Usa fotocamera e luci del gioco.
// node tests/props-storie-edge.mjs [larghezza altezza] [--spalla]
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {inEdge,out,tavola} from '../art/storie/edge.mjs'

const shoulder=process.argv.includes('--spalla')
const [width=844,height=390]=process.argv.slice(2).filter(a=>a!=='--spalla').map(Number)
const album=join(out,shoulder?'spalla':'gioco')
await mkdir(album,{recursive:true})
await inEdge({width,height},async p=>{
 const posts=await p.evaluate(async shoulder=>{
  const {T,loadModels,Game,levels,playfield,video}=await import('/tests/view.js')
  const {models}=await import('/src/graphics.js')
  const {episodes}=await import('/src/stories.js')
  const {darkRoomAt}=await import('/src/world.js')
  const font=new FontFace('Barlow Condensed','url(/barlow.woff2)',{weight:'700'})
  document.fonts.add(font)
  await Promise.all([loadModels(),document.fonts.load('700 18px "Barlow Condensed"')])
  const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:false})
  const w=innerWidth,h=innerHeight,aspect=w/h
  renderer.setSize(w,h)
  const draw=video(renderer),view=playfield(),g=new Game(levels),posts=[],known=new Set()
  const gl=renderer.getContext(),pixels=new Uint8Array(w*h*4),compare=new Uint8Array(w*h*4)
  for(const [id,e] of episodes.entries())for(const [path,r] of e.routes.entries())for(const [step,a] of r.entries()){
   const t=a.target,k=[t.asset,t.level,t.x,t.z,t.yaw].join()
   if(known.has(k))continue
   if(!models[t.asset])throw Error('Modello assente '+t.asset)
   known.add(k)
   posts.push({id,path,step,...t})
  }
  g.s.phase='ship'
  g.s.enemies.forEach(e=>e.level=3)
  // Un punto calpestabile dal quale vedere tutto il modello di fronte.
  // Sono ammesse solo le tre focali effettive del cellulare.
  function framing({x,z,level,yaw,asset}){
   const nav=g.nav[level],size=new T.Box3().setFromObject(models[asset]).getSize(new T.Vector3())
   const fov=Math.tan((aspect<1?75:57)*Math.PI/360)
   const distances=shoulder?[1.745,1.6,1.47,1.34]:[3.7,3.35,3.05,2.78,2.54,2.29,2.13,1.92,1.65,1.42]
   let best
   for(const angle of [.22,-.26,0,.49,-.53,.81,-.84]){
    const facing=yaw+angle,ca=Math.abs(Math.cos(angle)),sa=Math.abs(Math.sin(angle))
    const across=(size.x*ca+size.z*sa)/2,depth=(size.x*sa+size.z*ca)/2
    for(const d of distances){
     const px=x+d*Math.sin(facing),pz=z+d*Math.cos(facing)
     if(!nav.open(px,pz)||!nav.clear({x,z},{x:px,z:pz},.22))continue
     if(shoulder){
      // Dal lato del protagonista la mano deve puntare alla postazione,
      // anche dove un oggetto ordinario ha un raggio di azione vicino.
      g.regroup(level,px,pz)
      if(!g.storyHint?.ready)continue
      const score=.37*Math.abs(angle-.18)+Math.abs(1.73-d)
      const side=Math.min(.66,Math.max(.27,aspect*.39))
      if(!best||score<best.score)best={score,px,pz,pitch:.345,facing:facing+Math.asin(side/d),zoom:0}
      continue
     }
     const top=Math.atan2(1.6-size.y,d+(size.y<1.6?depth:-depth))
     const bottom=Math.atan2(1.6,d-depth)
     const pitch=(top+bottom)/2
     const nearest=(d-depth)*Math.cos(pitch)+(1.6-size.y)*Math.sin(pitch)
     const fraction=Math.max(Math.tan((bottom-top)/2),across/(nearest*aspect))/fov
     const zoom=Math.min(3,Math.floor(.91/fraction))
     if(zoom<1)continue
     const score=.37*Math.abs(angle-.18)+Math.abs(.84-fraction*zoom)+.083*Math.abs(2.7-d)
     if(!best||score<best.score)best={score,px,pz,pitch,facing,zoom}
    }
   }
   if(!best)throw Error('Frontale non raggiungibile per '+asset+' a '+x+', '+z)
   return best
  }
  window.scatta=(index,setup=false)=>{
   const t=posts[index],{level,id,path,step,asset}=t
   const time=level===2?2344+index*7:101+index*11
   g.s.active=episodes[id].hero
   g.s.time=time
   g.s.light=!!darkRoomAt(t)
   g.s.stories[id]={step,path};g.trackedStory=id
   for(const hero of g.s.heroes)hero.hidden=hero!==g.player
   const {px,pz,pitch,facing,zoom}=framing(t)
   g.regroup(level,px,pz)
   const frame=view(aspect,time,g,false,0,{yaw:-facing,pitch},false,zoom)
   const seen=[]
   frame.scene.traverseVisible(o=>{if(o.isMesh&&o.name.startsWith('st_'))seen.push(o)})
   if(seen.length!==1||seen[0].name!==asset)throw Error('Postazione attiva errata per '+asset)
   const obj=seen[0]
   if(obj.geometry!==models[asset].geometry)throw Error('Geometria duplicata '+asset)
   if(setup){draw(frame,time,.76);return}
   // Differenza fra due fotogrammi identici con e senza modello. L'ombra
   // del gioco resta in entrambi, quindi da sola non può superare la prova.
   obj.visible=false
   draw(frame,time,.76)
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,compare)
   obj.visible=true
   draw(frame,time,.76)
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   if(gl.getError()!==gl.NO_ERROR)throw Error('Errore WebGL per '+asset)
   let count=0,xmin=w,ymin=h,xmax=0,ymax=0
   for(let j=0;j<w*h;j++){
    const i=j*4
    if(Math.abs(pixels[i]-compare[i])+Math.abs(pixels[i+1]-compare[i+1])+Math.abs(pixels[i+2]-compare[i+2])<=21)continue
    ++count
    const px=j%w,py=h-1-Math.floor(j/w)
    xmin=Math.min(xmin,px);xmax=Math.max(xmax,px);ymin=Math.min(ymin,py);ymax=Math.max(ymax,py)
   }
   // A spalla, a ridosso di una paratia, il gioco passa alla prima persona
   // e può inquadrare soltanto il piano di lavoro del banco DJ.
   const covered=count<w*h*(shoulder?.004:.008)
   const cropped=!shoulder&&Math.min(xmin,ymin,w-xmax,h-ymax)<2
   if(covered||cropped)throw Error('Oggetto coperto o tagliato '+asset+' '+index)
   return {ratio:count/(w*h),image:renderer.domElement.toDataURL('image/png').split(',')[1]}
  }
  return posts
 },shoulder)
 const warm=new Set(),ratios=[],frames=[]
 const cover=['st_dress','st_aerial',shoulder?'st_fuses':'st_mixer','st_food']
 for(const [i,t] of posts.entries()){
  if(!warm.has(t.level)){
   warm.add(t.level)
   await p.evaluate(i=>window.scatta(i,true),i)
   await p.waitForLoadState('networkidle')
  }
  const {image,ratio}=await p.evaluate(i=>window.scatta(i),i)
  const name=String(i).padStart(2,'0')+'-'+t.asset.slice(3)+'-'+width+'.png'
  await writeFile(join(album,name),Buffer.from(image,'base64'))
  if(t.asset===cover[t.id]&&(!frames[t.id]||t.id===1))frames[t.id]=image
  ratios.push(ratio)
 }
 assert.equal(new Set(posts.map(t=>t.asset)).size,13)
 if(width>height&&frames.filter(Boolean).length===4)await tavola(p,shoulder?'alla-spalla.png':'a-bordo.png',frames,width,height)
 console.log('Edge',width+'×'+height,shoulder?'a spalla':'foto',posts.length,'postazioni, 13 modelli. Copertura minima', (Math.min(...ratios)*100).toFixed(2)+'%')
})
