import * as T from 'three'

// Il colore e la profondità del mondo restano a risoluzione di gioco.
// Il tubo catodico viene campionato alla risoluzione del pannello.
export function video(renderer) {
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.BasicShadowMap
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),type:T.UnsignedByteType})
 const screen=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const u={
  frame:{value:target.texture},zbuffer:{value:target.depthTexture},shadowDepth:{value:null},
  toShadow:{value:new T.Matrix4()},
  torchDepth:{value:null},toTorch:{value:new T.Matrix4()},beam:{value:false},
  inverseProjection:{value:new T.Matrix4()},
  pixel:{value:new T.Vector2()},panel:{value:new T.Vector2()},
  crt:{value:.75},timer:{value:0},mist:{value:0},nightVision:{value:false},farNear:{value:new T.Vector2()},
 }
 const material=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 uniform sampler2D frame,zbuffer,shadowDepth,torchDepth;
 uniform mat4 toTorch;
 uniform bool beam;
 uniform vec2 pixel,panel,farNear;
 uniform mat4 inverseProjection,toShadow;
 uniform float crt,timer,mist;
 uniform bool nightVision;
 varying vec2 v;
 float rnd(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 float eyeZ(vec2 uv){
  float z=texture2D(zbuffer,uv).r;
  return farNear.x*farNear.y/(farNear.x*(1.-z)+farNear.y*z);
 }
 float occ(vec2 p,float d,float radius){
  float offset=(d-eyeZ(p))/radius;
  return clamp(offset,-.33,1.)*(1.-smoothstep(.85,2.,abs(offset)));
 }
 void main(){
  vec2 q=v*2.-1.;
  float r2=dot(q,q);
  vec2 p=.5+.5*q*(1.+crt*.021*(r2-1.1));
  float d=eyeZ(p);
  float jitter=rnd(gl_FragCoord.xy);
  vec2 offset=vec2(pixel.x*(.52+.7*r2)*crt,0.);
  // Il mare usa lo stesso buffer di profondità per coprire lo scafo
  // sommerso, ma calcola la sua nebbia fino all’orizzonte nel proprio shader.
  vec4 surface=texture2D(frame,p);
  vec3 c=surface.rgb;
  vec3 c0=texture2D(frame,p-offset).rgb;
  vec3 c1=texture2D(frame,p+offset).rgb;
  c=mix(c,vec3(c1.r,.5*c.g+.25*(c0.g+c1.g),c0.b),crt*.45);
  vec3 halo=vec3(0.);
  float ao=0.;
  float rad=min(1.5,max(.16,d*.052));
  vec2 dp=pixel*clamp(8.*10./d,2.,13.);
  for(int i=0;i<5;i++){
   float phi=float(i)*2.39996+jitter*.46;
   vec2 axis=vec2(cos(phi),sin(phi))*(.36+.17*float(i));
   vec2 vec=dp*axis;
   ao+=max(.0,occ(p+vec,d,rad)+occ(p-vec,d,rad)-.13);
   halo+=max(texture2D(frame,p+axis*pixel*5.).rgb-.38,vec3(0.));
  }
  c*=1.-min(.53,ao*.12);
  c+=halo*.096;
  if(mist>0. && d<70. && surface.a>0.){
   vec4 onFilm=inverseProjection*vec4(p*2.-1.,1.,1.);
   vec3 ray=onFilm.xyz*(-d/onFilm.z);
   vec4 tip=toShadow*vec4(ray,1.);
   vec4 start=toShadow*vec4(0.,0.,0.,1.);
   float light=0.;
   for(int i=0;i<10;i++){
    vec4 projected=mix(start,tip,(float(i)+jitter)*.1);
    vec3 s=projected.xyz/projected.w;
    // Oltre il bordo della mappa i texel estremi vengono replicati.
    // Sfuma prima del bordo per non proiettare nel cielo la sagoma
    // di un oggetto già scomparso dietro a un edificio.
    vec3 border=abs(s*2.-1.);
    float coverage=1.-smoothstep(.93,.998,max(max(border.x,border.y),border.z));
    float depth=texture2D(shadowDepth,s.xy).r;
    light+=mix(1.,step(s.z-.0005,depth),coverage)*.10;
   }
   // Fumo e polvere nel fascio. La mappa della torcia blocca i raggi
   // alla prima superficie, anche dietro una paratia.
   if(beam){
    float lengthAlongRay=min(15.,d);
    vec4 origin=toTorch*vec4(0.,0.,0.,1.);
    vec4 march=toTorch*vec4(ray*(lengthAlongRay/d),0.);
    float lit=0.;
    for(int k=0;k<8;k++){
     vec4 h=origin+march*((float(k)+jitter)*.125);
     vec3 s=h.xyz/max(.001,h.w);
     float attenuation=(1.-smoothstep(.17,.48,length(s.xy-.5)))/(1.+.055*h.w*h.w);
     float sampleDepth=texture2D(torchDepth,clamp(s.xy,.001,.999)).r;
     lit+=step(.1,h.w)*step(s.z-.00008,sampleDepth)*attenuation;
    }
    c+=vec3(.0078,.007,.0059)*lengthAlongRay*.125*lit*surface.a;
   }
   float amount=surface.a*(1.-exp(-mist*d));
   c=c*(1.-amount)+amount*(vec3(.023,.055,.092)+vec3(.21,.25,.25)*light*light);
  }
  c=pow(max(c,vec3(0.)),vec3(.4545));
  float l=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(l),c,1.08);
  c=(c-.34)*1.13+.34;
  c+=vec3(.012,.023,.032);
  if(nightVision)c=mix(vec3(.002,.015,.08),vec3(.31,.43,.99),l*.97)+max(vec3(0.),c.r-c.b-.05)*vec3(1.4,.42,.09);
  float grain=rnd(gl_FragCoord.xy+floor(timer*24.)*15.3)-.5;
  float mask=cos(gl_FragCoord.x*2.0944);
  float lines=sin(v.y*min(270.,panel.y*.445)*6.28318);
  c*=1.-crt*(.062*lines+.019*mask+.132*r2-.055);
  c+=grain*(.018+crt*.051);
  c*=1.-smoothstep(.994,1.002,max(abs(p.x-.5),abs(p.y-.5))*2.)*crt;
  gl_FragColor=vec4(c,1.);
 }`})
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
 // Un blocco del contesto su mobile invalida anche le mappe di profondità
 // create da Three per una scena già visitata (incluse quelle fuori campo).
 const shadowMaps=new Set()
 renderer.domElement.addEventListener('webglcontextlost',()=>{
  for(const shadow of shadowMaps){
   shadow.map=null
   shadow.mapPass=null
   shadow.needsUpdate=true
  }
  shadowMaps.clear()
  u.shadowDepth.value=u.torchDepth.value=null
  target.dispose()
 })
 function draw({scene,camera,light,torch,mist=0,thermal=false},time,crt=0.76,offscreen=false){
  if(light?.shadow)shadowMaps.add(light.shadow)
  if(torch?.shadow)shadowMaps.add(torch.shadow)
  const w=renderer.domElement.width,h=renderer.domElement.height
  const factor=Math.min(1,(crt>0?560:820)/Math.min(w,h),1280/Math.max(w,h))
  target.setSize(Math.round(w*factor),Math.round(h*factor))
  u.pixel.value.set(1/target.width,1/target.height);u.panel.value.set(w,h)
  u.crt.value=crt;u.timer.value=time;u.farNear.value.set(camera.far,camera.near)
  u.inverseProjection.value.copy(camera.projectionMatrixInverse)
  u.nightVision.value=thermal
  renderer.setRenderTarget(target);renderer.render(scene,camera)
  if(offscreen){renderer.setRenderTarget(null);return}
  u.beam.value=!!torch?.shadow.map
  if(u.beam.value){
   u.toTorch.value.multiplyMatrices(torch.shadow.matrix,camera.matrixWorld)
   u.torchDepth.value=torch.shadow.map.depthTexture
  }
  u.mist.value=0
  if(light?.shadow.map){
   u.toShadow.value.multiplyMatrices(light.shadow.matrix,camera.matrixWorld)
   u.shadowDepth.value=light.shadow.map.depthTexture;u.mist.value=mist
  }
  renderer.setRenderTarget(null);renderer.render(screen,eye)
 }
 draw.compile=({scene,camera},group=scene)=>{
  // Il mondo viene disegnato nel buffer lineare. La compilazione sul canvas
  // finale preparerebbe programmi sRGB diversi, inutilizzati durante il gioco.
  const prev=renderer.getRenderTarget()
  renderer.setRenderTarget(target)
  try{return renderer.compileAsync(group,camera,scene)}
  finally{renderer.setRenderTarget(prev)}
 }
 return draw
}
export function shadows(light,width=16,res=1024){
 light.castShadow=true
 light.shadow.mapSize.set(res,res)
 Object.assign(light.shadow.camera,{top:width,bottom:-width,left:-width,right:width,near:.25,far:width*5})
 light.shadow.camera.updateProjectionMatrix()
 light.shadow.bias=-.00021
 light.shadow.normalBias=.027
 light.shadow.intensity=.84
 return light
}
