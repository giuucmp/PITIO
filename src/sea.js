import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'

const noise = `
float hash(vec2 p) {
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise2(vec2 p){
 vec2 id=floor(p),d=fract(p); d=d*d*(3.-2.*d);
 return mix(mix(hash(id),hash(id+vec2(1,0)),d.x),mix(hash(id+vec2(0,1)),hash(id+1.),d.x),d.y);
}`
export function seascape(reflection=true) {
 const group=new T.Group()
 const time={value:0}, midnight={value:0}, isola={value:0}, day={value:0}, moon={value:new T.Vector3(-.25,.25,-.85).normalize()}
 const sky=new T.Mesh(new T.SphereGeometry(720,40,22),new T.ShaderMaterial({
  uniforms:{time,day,moon,midnight,isola},side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 dir;
  void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
  fragmentShader:`uniform float time;uniform float day;uniform float midnight;uniform float isola;uniform vec3 moon;
  varying vec3 dir;
  ${noise}
  float cloudsAt(vec2 p){
   return noise2(p)*.54+noise2(p*2.7)*.28+noise2(p*5.7)*.15+noise2(p*14.)*.03;
  }
  void main(){
   vec3 d=normalize(dir);float y=max(.0,d.y);
   float a=atan(d.x,-d.z);vec2 p=vec2(a*3.1+time*.008,y*21.);
   float n=cloudsAt(p);
   if(a>2.6)n=mix(n,cloudsAt(p-vec2(19.477874,0.)),smoothstep(2.6,3.14159265,a));
   float clouds=smoothstep(.48,.62,n)*smoothstep(.0,.13,y)*(1.-smoothstep(.25,.65,y));
   float r=distance(d,moon);
   vec3 horizon=mix(vec3(.94,.24,.125),vec3(1.,.51,.22),day);
   vec3 dusk=mix(vec3(.108,.076,.24),vec3(.39,.55,.72),day);
   vec3 night=mix(vec3(.006,.013,.064),vec3(.044,.30,.68),day);
   vec3 sky=mix(horizon,dusk,smoothstep(-.05,.17,y));
   sky=mix(sky,night,smoothstep(.03,.38,y));
   sky=mix(sky,sky*.48+vec3(.19,.035,.025)*(1.-smoothstep(.02,.24,y)),clouds*.85);
   sky=mix(sky, mix(vec3(.032,.068,.142),vec3(.002,.006,.03),smoothstep(.0,.32,y))*(1.-clouds*.65),midnight);
   vec2 st=vec2(a,y)*220.;float star=hash(floor(st));
   sky+=step(.993,star)*(1.-smoothstep(.0,.29,length(fract(st)-.5)))*smoothstep(.045,.23,y)*(1.-day)*(.56+.37*cos(time*1.6+65.*star));
   if(isola>.0){
    // L'aria umida sulla costa schiarisce l'orizzonte. La cupola arriva
    // dal ponte, ma in piazza il sole è già sorto sul lato di via Roma.
    vec3 clear=mix(vec3(.485,.698,.884),vec3(.019,.122,.355),smoothstep(-.085,.325,y));
    float streak=noise2(p*vec2(1.7,.62))*.051;
    sky=mix(clear,vec3(.69,.791,.852),.29*smoothstep(.22,.91,clouds)+streak);
   }
   vec3 pearl=mix(vec3(1.,.89,.63),vec3(1.,.71,.25),day);
   sky+=pearl*(.19*exp(-r*10.)+.18*exp(-r*26.)+.16*exp(-abs(r-.041)*115.));
   sky=mix(sky,pearl*(1.13-.13*noise2(p*6.)),1.-smoothstep(.04,.0415,r));
   gl_FragColor=vec4(sky,1.);
   #include <colorspace_fragment>
  }`
 }))
 sky.frustumCulled=false;sky.renderOrder=-5
 if(!reflection)return {sky,time,day,moon,midnight,isola}
 const surface=new Reflector(new T.PlaneGeometry(1700,1700),{textureWidth:640,textureHeight:360,multisample:0,
 shader:{...Reflector.ReflectorShader,
 vertexShader:`uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 wp;
 void main(){vUv=textureMatrix*vec4(position,1.);wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec4 vUv;varying vec3 wp;uniform float time;uniform float day;uniform sampler2D tDiffuse;
 ${noise}
 void main(){
 vec2 uv=vUv.xy/vUv.w;
 vec2 p=vec2(wp.x*.78-wp.z*.62,wp.z*.78+wp.x*.62);
 float t=time*.43;vec2 q=p*vec2(.31,1.55);
 float f=noise2(q*.44+vec2(t*.3,t))*.5+noise2(q-vec2(t,t*.6))*.3+noise2(q*2.5+t)*.2;
 float v=f-.5;
 float d=distance(wp,cameraPosition);
 vec3 reflected=texture2D(tDiffuse,clamp(uv+vec2(.024*v,(.12+max(.0,.28-d*.002))*v),.001,.999)).rgb;
 vec3 sea=mix(vec3(.002,.021,.063),vec3(.008,.165,.235),day);
 vec3 c=sea*(.5+f)+reflected*vec3(.58,.65,.79)*(.63+v);
 c+=vec3(.04,.12,.17)*smoothstep(.57,.84,f);
 c+=smoothstep(.76,.87,f)*vec3(.24,.45,.55);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}})
 Object.assign(surface.material.uniforms,{time,day})
 surface.rotation.x=-Math.PI/2
 group.add(sky,surface)
 return {group,sky,surface,time,day,moon}
}
