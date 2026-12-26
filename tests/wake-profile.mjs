// Usato da wake-edge.mjs con "profilo". Il timer isolato può includere
// la sincronizzazione del driver. Confronta anche i fotogrammi interi
// con/senza ombreggiatura del mare, a parità di geometria e profondità.
export async function profile({T,game,view,gl,timer,info,draw,aspect,low,renderer},[x,z,tx,tz,pitch,t,zoom=0]){
 const yaw=Math.atan2(tx-x,z-tz),raf=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 const prepare=j=>{
  const now=game.s.time=t+j/60
  return view(aspect,now,game,false,0,{yaw:yaw+.027*Math.sin(j/20),pitch},low,zoom)
 }
 const {camera,scene}=prepare(0),sea=scene.getObjectByName('Mare dalla coperta')
 const moon=new T.Vector3(-.31,.23,-.93).normalize(),u=sea.material.uniforms
 const round=v=>Math.round(v*10000)/10000
 function distribution(values){
  if(!values.length)return null
  const sorted=values.sort((a,b)=>a-b),n=values.length
  return {n,median:round(sorted[Math.floor(n/2)]),p95:round(sorted[Math.ceil(.95*n)-1])}
 }
 const updateTimes=[]
 for(let i=0;i<10;i++){
  const start=performance.now()
  for(let k=0;k<20000;k++)sea.update(t+k/60,u.day.value,moon,low,camera)
  if(i)updateTimes.push((performance.now()-start)/20)
 }
 const material=sea.material,flat=new T.ShaderMaterial({
  uniforms:u,vertexShader:material.vertexShader,
  fragmentShader:'void main(){gl_FragColor=vec4(.006,.026,.057,0.);}'
 })
 const queries=[],full=[],water=[],plain=[],frameMs=[],cpu=[]
 let seaCalls=0,measureWater=false,world
 const startQuery=results=>{
  if(!timer)return
  const q=gl.createQuery()
  gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
  queries.push([q,results])
 }
 const stopQuery=()=>{if(timer)gl.endQuery(timer.TIME_ELAPSED_EXT)}
 const previousStart=sea.onBeforeRender,previousStop=sea.onAfterRender
 sea.onBeforeRender=()=>{
  seaCalls++
  const target=renderer.getRenderTarget()
  world=target.width+'x'+target.height
  if(measureWater)startQuery(water)
 }
 sea.onAfterRender=()=>{if(measureWater)stopQuery()}
 const count=120
 try{
  for(let i=0;i<15;i++){
   sea.material=i%2?flat:material
   await raf();draw(prepare(i),t+i/60,.76)
  }
  if(timer)gl.getParameter(timer.GPU_DISJOINT_EXT)
  seaCalls=0
  let before=await raf()
  for(let j=0;j<count;j++){
   // Coppie AB/BA per non confondere un cambiamento di carico con l'acqua.
   const k=j%4,base=k===1||k===2
   measureWater=false
   info.reset()
   const start=performance.now()
   const tick=j-j%2,shot=prepare(tick)
   sea.material=base?flat:material
   startQuery(base?plain:full)
   draw(shot,t+tick/60,.76)
   stopQuery()
   if(!base)cpu.push(performance.now()-start)
   const end=await raf()
   frameMs.push(end-before)
   before=end
  }
  sea.material=material
  measureWater=true
  for(let i=0;i<30;i++){
   draw(prepare(i),t+i/60,.76)
   await raf()
  }
  const disjoint=timer&&gl.getParameter(timer.GPU_DISJOINT_EXT)
  for(const [q,results] of queries){
   if(!disjoint&&gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))results.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('Errore WebGL durante il profilo')
  const {geometry:g}=sea
  const geoBytes=g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)
  const {width,height}=u.tile.value.image
  let tileBytes=0
  for(let n=width,m=height;n||m;n>>=1,m>>=1)tileBytes+=Math.max(n,1)*Math.max(m,1)*4
  const difference=full.map((n,i)=>n-plain[i]).filter(Number.isFinite)
  return {world,callsPerFrame:seaCalls/(count+30),triangles:g.drawRange.count/3,geoBytes,tileBytes,
   pairedFrameMs:distribution(frameMs),updateMicroseconds:distribution(updateTimes),submitMs:distribution(cpu),
   waterGpuMs:distribution(water),fullGpuMs:distribution(full),flatGpuMs:distribution(plain),
   pairedDeltaGpuMs:distribution(difference),disjoint}
 }finally{
  sea.material=material
  flat.dispose()
  sea.onBeforeRender=previousStart
  sea.onAfterRender=previousStop
  for(const [q] of queries)gl.deleteQuery(q)
 }
}
