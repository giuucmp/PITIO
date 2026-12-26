// Prova del GLB col caricatore del gioco in Edge, anche prima della pubblicazione.
// node art/cast/prova-runtime.mjs [cast.glb] [cartella dei provini]
import {chromium} from 'playwright-core'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const source=resolve(process.argv[2]||resolve(root,'public/models/cast.glb'))
const market=resolve(process.env.PITIO_CLIENTI_GLB||resolve(root,'public/models/clienti.glb'))
const out=process.argv[3]&&resolve(process.argv[3])
if(out)await mkdir(out,{recursive:true})
const clients=Array.from({length:6},(_,i)=>'cliente'+i)
const cast=['barbara','giuseppe','miky','kate','carabiniere','security','schiferio',
  'civile','civile2','civile3','civile4','civile5','civile6','cane',...clients]
const edge=await chromium.launch({channel:'msedge',headless:true})
const origin='https://pitio-test.invalid'
try{
  const page=await edge.newPage({viewport:{width:1080,height:650},hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/*',async request=>{
    const url=new URL(request.request().url()),path=url.pathname
    if(url.origin!==origin)return request.abort()
    if(path==='/')return request.fulfill({contentType:'text/html',body:`<!doctype html>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
      <body style="margin:0"></body>`})
    let src
    if(path.startsWith('/three/')&&path.endsWith('.js'))src=root+'/node_modules'+path
    else if(path.startsWith('/src/')&&path.endsWith('.js'))src=root+path
    else if(path==='/models/cast.glb')src=source
    else if(path==='/models/clienti.glb')src=market
    else if(path.startsWith('/models/')&&path.endsWith('.glb'))src=root+'/public'+path
    else if(path==='/favicon.ico')return request.fulfill({status:204})
    else return request.abort()
    await request.fulfill({body:await readFile(src),contentType:path.endsWith('.js')?'text/javascript':'model/gltf-binary'})
  })
  await page.goto(origin)
  const report=await page.evaluate(async keys=>{
    const T=await import('three')
    const {loadModels,actor,models}=await import('/src/graphics.js')
    const progress=[]
    await loadModels((done,total)=>progress.push([done,total]))
    if(progress.length!==6||progress.some(([done,total],i)=>done!==i+1||total!==progress.length)){
      throw Error('Avanzamento modelli incompleto '+JSON.stringify(progress))
    }
    if(!models.st_radio||!models.st_mixer)throw Error('Oggetti delle storie non caricati')
    const scene=new T.Scene()
    const gl=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
    // Misura gli array RGBA32F effettivamente richiesti al driver. Ogni
    // forma facciale deve stare in un texel per vertice, incluse le righe
    // parziali che Three completa fino a MAX_TEXTURE_SIZE.
    const gpu=gl.getContext(),allocate=gpu.texStorage3D.bind(gpu)
    let faceBytes=0
    gpu.texStorage3D=(target,mips,format,w,h,layers)=>{
      if(target===gpu.TEXTURE_2D_ARRAY&&format===gpu.RGBA32F)faceBytes+=16*w*h*layers
      return allocate(target,mips,format,w,h,layers)
    }
    gl.setSize(1080,650)
    scene.background=new T.Color('#14202b')
    scene.add(new T.HemisphereLight(0xfffaf3,0xaaa8c2,1.496))
    for(const [color,power,x,y,z] of [[0xffdec4,2.18,-4,4,3],[0xc1ebff,2.9,2,2,-3]]){
      const o=new T.DirectionalLight(color,power)
      o.position.set(x,y,z)
      scene.add(o)
    }
    const actors={},counts={},maps=new Set()
    let triangles=0
    for(const key of keys){
      if(!models[key])throw Error('Modello assente '+key)
      const model=actors[key]=actor(scene,key,0,0)
      if(key==='cliente4')model.scale.setScalar(.87)
      let pieces=0
      model.traverse(o=>{
        if(!o.isMesh||!o.name.startsWith(key+'_'))return
        const {normal,position,uv,color}=o.geometry.attributes
        if(!normal||!position||!uv||!color||!o.material.map?.image?.width)throw Error('Dati incompleti '+o.name)
        for(let i=0;i<position.count;i++){
          const length=Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))
          if(!(Math.abs(length-1)<.01))throw Error('Normale non valida '+o.name+' '+length)
        }
        triangles+=o.geometry.index.count/3
        maps.add(o.material.map.image)
        pieces++
      })
      for(let i=0;i<24;i++){
        model.pose(i*.033,i>0,i<8?23:0,i>14,i%3===0)
        model.updateMatrixWorld(true)
        model.traverse(o=>{
          if(!o.matrixWorld.elements.every(Number.isFinite))throw Error('Posa non valida '+o.name)
        })
      }
      counts[key]=pieces
    }
    // Controllo cinematico su nodi del GLB reimportato. Durante l'appoggio
    // la suola rimane ferma nello spazio, anche se cambia la frequenza video.
    const measurements=[]
    const v=new T.Vector3(),axis=new T.Vector3(),q=new T.Quaternion()
    function floor(mesh){
      const a=mesh.geometry.attributes.position
      let level=Infinity
      for(let j=0;j<a.count;j++){
        v.fromBufferAttribute(a,j).applyMatrix4(mesh.matrixWorld)
        level=Math.min(level,v.y)
      }
      return level
    }
    for(const [key,speed,rate,sneak,direction=0] of [
      ['barbara',3.72,60,false],['miky',3.72,24,false],['kate',1.48,30,true],
      ['giuseppe',3.72,60,false],['carabiniere',1.55,30,false],
      ['security',2.75,30,false],['civile3',1.12,24,false],['cane',3.98,60,false],
      ['barbara',3.72,30,false,Math.PI/2],['miky',1.48,30,true,Math.PI],
      ['kate',3.72,30,false,-Math.PI/3],['cane',1.5,30,false],
      ['giuseppe',4.6,20,false],['civile4',.5,24,false],
      ...keys.filter(k=>k.startsWith('cliente')).map(k=>[k,1.53,30,false]),
    ]){
      const o=actors[key],limb=name=>o.getObjectByName(key+'_'+name)
      const feet=['piedeL','piedeR',...(key==='cane'?['zampaL','zampaR']:[])].map(limb)
      const last=[]
      let slip=0,min=Infinity,max=0,contacts=0,held=0,highest=0,maxY=-Infinity,minY=Infinity,jerk=0,previous,gap=Infinity
      for(let i=0;i<5*rate;i++){
        const t=i/rate
        o.position.x=t*speed*Math.sin(direction)
        o.position.z=t*speed*Math.cos(direction)
        o.pose(t+10,true,key==='giuseppe'?24-t:0,sneak)
        o.updateMatrixWorld(true)
        if(i<rate)continue
        const modelY=o.children[0].position.y
        maxY=Math.max(maxY,modelY)
        minY=Math.min(minY,modelY)
        if(previous!=null)jerk=Math.max(jerk,Math.abs(modelY-previous))
        previous=modelY
        let support=Infinity
        let left
        for(const [j,foot] of feet.entries()){
          const height=floor(foot)
          support=Math.min(support,height)
          highest=Math.max(highest,height)
          const flat=axis.set(0,1,0).applyQuaternion(foot.getWorldQuaternion(q)).y>.99999999
          const planted=flat&&height<.00101
          const {x,z}=foot.getWorldPosition(v)
          if(j===0)left={x,z}
          if(j===1)gap=Math.min(gap,Math.hypot(left.x-x,left.z-z))
          if(planted&&last[j]!=null){
            contacts++
            slip=Math.max(slip,Math.hypot(z-last[j].z,x-last[j].x))
          }
          last[j]=planted?{z,x}:null
        }
        min=Math.min(min,support);max=Math.max(max,support)
        const item=key==='kate'?limb('vassoio'):key==='giuseppe'?limb('ulefone'):null
        if(item)held=Math.max(held,Math.acos(Math.min(1,axis.set(0,1,0).applyQuaternion(item.getWorldQuaternion(q)).y)))
      }
      const stats={key,speed,direction,contacts,slip,min,max,held,highest,maxY,minY,jerk,gap}
      if(!Object.values(stats).slice(1).every(Number.isFinite))throw Error(JSON.stringify(stats))
      measurements.push(stats)
      o.position.set(0,0,0)
    }
    // L'esca segue il polso, viene rilasciata una volta sola e atterra
    // nello stesso posto anche se Kate si allontana durante il gesto.
    const kate=actors.kate,snack=kate.getObjectByName('kate_arancina')
    const home=snack.position.clone(),tosses=[]
    for(const duration of [22,30]){
      kate.position.set(0,0,0)
      kate.pose(10,false,0)
      let throwing=false,starts=0,lastPoint
      for(let f=0;f<duration*30;f++){
        const t=f/30
        kate.position.z=t*1.48
        kate.pose(11+t,true,duration-t)
        if(!throwing&&kate.userData.throwing)starts++
        throwing=kate.userData.throwing
        if(throwing)lastPoint=snack.getWorldPosition(v).toArray()
      }
      tosses.push({duration,starts,lastPoint,visible:snack.visible})
      kate.position.z=0
      kate.pose(11+duration,false,0)
      if(!snack.visible||snack.position.distanceTo(home)>.001)throw Error('Esca fuori posto')
    }
    // Lo stesso punto di appoggio della scena del bagno.
    const cameo=actors.schiferio,body=cameo.children[0]
    body.position.y=-.411
    for(const suffix of ['L','R']){
      const part=k=>cameo.getObjectByName('schiferio_'+k+suffix)
      part('gamba').rotation.set(-1.51,0,0)
      part('tibia').rotation.set(1.51,0,0)
      part('piede').rotation.set(0,0,0)
    }
    cameo.updateMatrixWorld(true)
    const floorWC=floor(cameo.getObjectByName('schiferio_piedeL'))
    const seatWC=floor(cameo.getObjectByName('schiferio_gambaL'))
    // La regia usa le sue curve. La scarpa è figlia della tibia e deve
    // entrare nel calcolo dell'altezza del bacino anche in questa posa.
    const {company,luggage}=await import('/src/director.js')
    const {lines}=await import('/src/intro.js')
    const stage=new T.Group(),place=company(stage,lines)
    const players=['barbara','miky','giuseppe','kate','Brigadiere','Conduttore','Addetto'].map(key=>{
      const base=stage.children.find(node=>node.name===key),id=base.children[0].name
      return {base,left:base.getObjectByName(id+'_piedeL'),right:base.getObjectByName(id+'_piedeR')}
    })
    const rex=stage.getObjectByName('Rex')
    const paws=['piedeL','piedeR','zampaL','zampaR'].map(name=>rex.getObjectByName('cane_'+name))
    // Durante l'ispezione il carrello è fermo. Misura il tartufo lungo
    // la direzione di arrivo contro il fianco e il coperchio effettivi.
    const cart=new T.Group()
    luggage(cart)(27)
    cart.updateMatrixWorld(true)
    const caseMesh=cart.getObjectByName('Carrello')
    const head=rex.getObjectByName('cane_testa'),snout=head.geometry.attributes.position
    const nose=new T.Vector3(),west=new T.Vector3(-1,0,0),ray=new T.Raycaster()
    const jaw=rex.getObjectByName('cane_mandibola'),strap=stage.getObjectByName('Guinzaglio di Rex')?.children.at(-1)
    const chest=rex.getObjectByName('cane_busto'),collar=chest.geometry.attributes
    const clip=new T.Vector3(),red=[]
    for(let i=0;i<collar.position.count;i++){
      const {x,y,z}=v.fromBufferAttribute(collar.position,i).add(chest.position)
      if(Math.abs(x)<.04&&y>.72&&z>.18&&collar.color.getX(i)>5*collar.color.getY(i))red.push(i)
    }
    const dogCheck={min:Infinity,max:-Infinity,samples:0,clearance:Infinity,leash:0,barks:[]}
    const director={min:Infinity,max:-Infinity,samples:0,dog:dogCheck}
    for(let i=0;i<54*8;i++){
      place(i/8)
      stage.updateMatrixWorld(true)
      for(const {base,left,right} of players)if(base.visible){
        const height=Math.min(floor(left),floor(right))
        director.min=Math.min(director.min,height)
        director.max=Math.max(director.max,height)
        director.samples++
      }
      if(rex.visible){
        const height=Math.min(...paws.map(floor))
        dogCheck.min=Math.min(dogCheck.min,height)
        dogCheck.max=Math.max(dogCheck.max,height)
        dogCheck.samples++
        if(strap){
          clip.set(0,.5,0).applyMatrix4(strap.matrixWorld)
          let gap=Infinity
          for(const j of red)gap=Math.min(gap,v.fromBufferAttribute(collar.position,j).applyMatrix4(chest.matrixWorld).distanceTo(clip))
          dogCheck.leash=Math.max(dogCheck.leash,gap)
        }else dogCheck.leash=Infinity
        const beat=i/8-(i/8<29?lines[5][0]:lines[6][0])
        if(beat===.125||beat===.25||beat===.5)dogCheck.barks.push(jaw.rotation.x)
        if(i/8>=24&&i/8<=33){
          nose.x=Infinity
          for(let j=0;j<snout.count;j++){
            v.fromBufferAttribute(snout,j).applyMatrix4(head.matrixWorld)
            if(v.x<nose.x)nose.copy(v)
          }
          ray.set(v.copy(nose).setX(1),west)
          const hit=ray.intersectObject(caseMesh,true)[0]
          if(hit)dogCheck.clearance=Math.min(dogCheck.clearance,nose.x-hit.point.x)
        }
      }
    }
    // In gioco la torcia imposta i due angoli del braccio dopo pose().
    // Il polso deve conservare l'asse di mira in piedi e accovacciato.
    let torchError=0
    const hero=actors.giuseppe,phone=hero.getObjectByName('giuseppe_ulefone')
    for(const pitch of [-.26,0,.175,.427])for(const yaw of [-2.31,-.88,0,.143,2.77]){
      hero.rotation.y=yaw+.134
      hero.pose(23+pitch,true,0,pitch<0)
      hero.getObjectByName('giuseppe_braccioR').rotation.x=-.89+pitch*.7
      hero.getObjectByName('giuseppe_avambraccioR').rotation.x=.24
      hero.aimPhone(pitch,yaw)
      hero.updateMatrixWorld(true)
      axis.set(0,0,1).applyQuaternion(phone.getWorldQuaternion(q))
      v.set(0,0,1).applyEuler(new T.Euler(pitch,yaw,0,'YXZ'))
      torchError=Math.max(torchError,axis.angleTo(v))
    }
    hero.rotation.y=0
    window.proof=({keys,spacing=.85,width=3.54,height=.914,angle=0,mode='idle',w=1080,h=650,time=.153})=>{
      gl.setSize(w,h)
      for(const actor of Object.values(actors))actor.visible=false
      for(const [i,key] of keys.entries()){
        const o=actors[key]
        o.visible=true
        o.position.y=0
        const x=spacing*(i-.5*(keys.length-1))
        o.rotation.y=angle
        const fx=({giuseppe:17,barbara:14.746,miky:10.283,kate:21.541})[key]
        const speed=mode==='run'?3.72:mode==='sneak'?1.48:0
        for(let j=40;j>=0;j--){
          const d=-speed*j/60
          o.position.x=x+Math.sin(angle)*d
          o.position.z=Math.cos(angle)*d
          o.pose(time+i*.028+3-j/60,speed>0,mode==='power'?fx:0,mode==='sneak',false)
        }
        if(mode==='busto'){
          const head=o.getObjectByName(key+'_testa')
          o.position.y=height-head.localToWorld(v.set(0,.071,0)).y
        }
      }
      const d=width/2
      const camera=new T.OrthographicCamera(-d,d,d*h/w,-d*h/w,.01,100)
      camera.position.set(0,height+.63,8)
      camera.lookAt(0,height,0)
      gl.render(scene,camera)
      const error=gl.getContext().getError()
      if(error)throw Error('WebGL '+error)
      return gl.domElement.toDataURL('image/png').split(',')[1]
    }
    // Per ogni acquirente le undici parti del corpo formano un unico
    // disegno. Restano separati il ritratto e l'ombra di contatto.
    const buyers=keys.filter(k=>k.startsWith('cliente'))
    window.proof({keys:buyers,spacing:.732,width:4.5})
    const buyerDraws=gl.info.render.calls
    window.proof({keys,width:keys.length*.85})
    const size=gpu.getParameter(gpu.MAX_TEXTURE_SIZE)
    let capacity=0
    for(const key of keys){
      const {geometry}=actors[key].getObjectByName(key+'_testa')
      const n=geometry.attributes.position.count
      capacity+=16*Math.min(n,size)*Math.ceil(n/size)*(geometry.morphAttributes.position?.length??0)
    }
    return {counts,maps:maps.size,triangles,draws:gl.info.render.calls,buyerDraws,faceBytes,capacity,measurements,floorWC,seatWC,tosses,director,torchError}
  },cast)
  assert.equal(report.maps,14)
  assert.equal(report.buyerDraws,3*clients.length)
  for(const key of cast)assert.equal(report.counts[key],key==='kate'?14:key==='giuseppe'?13:key==='cane'?16:12,key)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify(report))
  assert(report.faceBytes>0&&report.faceBytes<=report.capacity,
    'Texture facciali '+report.faceBytes+' byte su '+report.capacity)
  if(out){
    const heroes=cast.slice(0,4)
    for(const [name,settings] of [
      ['front',{keys:heroes,angle:.28}],
      ['back',{keys:heroes,angle:Math.PI+.22}],
      ['sneak',{keys:heroes,angle:-.66,mode:'sneak'}],
      ['run',{keys:heroes,angle:2.592,mode:'run',width:4.54,spacing:1.101}],
      ['run-side',{keys:heroes,angle:1.561,mode:'run',width:5.268,spacing:1.28,time:1.294}],
      ['power',{keys:heroes,mode:'power',width:4.76,spacing:1.16}],
      ['power-side',{keys:heroes,mode:'power',width:4.76,spacing:1.16,angle:1.13,time:1.62}],
      ['dog',{keys:['cane'],angle:.87,mode:'run',width:2.07,height:.512}],
      ['npc',{keys:cast.slice(4,7),angle:.15}],
      ['crowd',{keys:cast.slice(7,13),angle:.2,width:5.25,w:1600}],
      ['clienti',{keys:clients,spacing:.732,width:4.5,w:1620,h:722,angle:.177}],
      ['clienti-volti',{keys:clients,spacing:.397,width:2.39,height:1.55,mode:'busto',w:1800,h:398,angle:.024}],
      ['clienti-profilo',{keys:clients,spacing:.418,width:2.57,height:1.55,mode:'busto',w:1800,h:398,angle:.714}],
    ]){
      const base64=await page.evaluate(settings=>window.proof(settings),settings)
      await writeFile(resolve(out,'runtime-'+name+'.png'),Buffer.from(base64,'base64'))
    }
    assert.deepEqual(errors,[])
  }
  assert(Math.abs(report.floorWC)<.002)
  assert(Math.abs(report.seatWC-.391)<.002)
  assert(report.director.samples>1900)
  assert(report.director.min>-.005&&report.director.max<.025,'Appoggio nella regia')
  const {dog}=report.director
  assert(dog.samples>110&&dog.min>-.001&&dog.max<.03,'Appoggio di Rex nella regia '+JSON.stringify(dog))
  assert(dog.clearance>.002&&dog.clearance<.024,'Distanza del muso dalla valigia '+dog.clearance)
  assert.equal(dog.barks.length,6)
  assert(dog.barks.every((v,i)=>i%3===1?v<.095:v>.2),'Latrati '+dog.barks)
  assert(dog.leash<.004,'Attacco del guinzaglio sul collare '+dog.leash)
  assert(report.torchError<.0001,'Ulefone fuori asse')
  for(const toss of report.tosses){
    assert.equal(toss.starts,1)
    assert.equal(toss.visible,false)
    assert(Math.hypot(toss.lastPoint[0],toss.lastPoint[2])<.12)
  }
  for(const entry of report.measurements){
    assert(entry.contacts>10,entry.key+' senza appoggi')
    assert(entry.min>-.001,entry.key+' sotto il pavimento')
    assert(entry.held<.14,entry.key+' oggetto inclinato')
    assert(entry.slip<.005,entry.key+' scivolamento')
    assert(entry.highest>.035,entry.key+' gamba non sollevata')
    assert(entry.max<.04,entry.key+' sospeso durante il passo')
    assert(entry.jerk<.04,entry.key+' movimento verticale brusco')
    assert(entry.gap>.12,entry.key+' sovrapposizione delle scarpe')
  }
}finally{await edge.close()}
