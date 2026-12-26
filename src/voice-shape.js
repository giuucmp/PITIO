import * as T from 'three'

const at=T.MathUtils.smoothstep
const faces=new WeakMap()
const materials=new WeakMap()

// Il centro del ritratto conserva un livello di dettaglio in più nei
// primi piani. Il filtro normale torna gradualmente quando il viso si
// allontana o si gira. Il margine dell'atlante contiene i capelli.
const portrait=`
 #ifdef USE_MAP
  vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
  vec2 footprint=abs(dx)+abs(dy);
  vec2 face=(vMapUv-vec2(.5,.44))*vec2(2.,2.52);
  float detail=(1.-smoothstep(.017,.036,max(footprint.x,footprint.y)))
              *(1.-smoothstep(.58,.93,length(face)));
  vec4 portrait=texture2D(map,vMapUv,-.94*detail);
  if(detail>0.){
   vec3 c=portrait.rgb,soft=textureGrad(map,vMapUv,dx*2.,dy*2.).rgb;
   portrait.rgb+=detail*clamp((c-soft)*.39,-.31*c,.19*c);
  }
  diffuseColor*=portrait;
 #endif`

// L'ombra fra le labbra dipende solo dall'apertura. Un attributo di
// tre byte evita di riservare due texel RGBA32F in più per ogni vertice
// e per ogni espressione, comprese palpebre e punte dei capelli.
function lips(source){
 if(materials.has(source))return materials.get(source)
 const m=source.clone(),key=source.customProgramCacheKey()
 const photo=/^Pelle_(barbara|giuseppe|miky|kate)$/.test(source.name)
 m.customProgramCacheKey=()=>key+(photo?'-ritratto':'-labbra')
 m.onBeforeCompile=function(shader,renderer){
  source.onBeforeCompile.call(this,shader,renderer)
  shader.vertexShader='attribute vec3 jawShade;\n'+shader.vertexShader.replace(
   '#include <color_vertex>','#include <color_vertex>\n vColor.rgb+=jawShade*morphTargetInfluences[0];')
  if(photo)shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',portrait)
 }
 materials.set(source,m)
 return m
}

// La stessa testa può essere nel prologo, in gioco e nelle cartoline.
// Condividiamo gli attributi del GLB e le deformazioni, ciascun attore
// conserva solo i propri pesi. Le fotografie e la mappa UV non cambiano.
function expressions(source,longHair){
 if(faces.has(source))return faces.get(source)
 const g=new T.BufferGeometry()
 g.setIndex(source.index)
 Object.assign(g.attributes,source.attributes)
 const {position:v,color}=source.attributes
 const delta=new T.Int16BufferAttribute(v.count*3,3,true)
 const blink=new T.Int16BufferAttribute(v.count*3,3,true)
 // Stesso numero di forme per riusare il programma sui quattro volti.
 const tips=new T.Int16BufferAttribute(v.count*3,3,true)
 const shade=color&&new T.Int8BufferAttribute(v.count*3,3,true)
 for(let i=0;i<v.count;i++){
  const x=Math.abs(v.getX(i)),y=v.getY(i),z=v.getZ(i)
  const w=(1-at(y,.037,.052))*(1-at(x,.026,.067))*at(z,.035,.092)*at(y,-.008,.01)
  delta.setXYZ(i,0,-.009*w,-.002*w)
  const eyelid=(1-at(Math.abs(y-.108),.007,.019))*(1-at(Math.abs(x-.032),.009,.022))*at(z,.062,.089)
  blink.setY(i,.941*(.106-y)*eyelid)
  if(color){
   const lip=.81*(1-at(Math.abs(y-.044),.0014,.0051))*(1-at(x,.012,.029))*at(z,.08,.096)
   shade.setXYZ(i,-lip*color.getX(i),-lip*color.getY(i),-lip*color.getZ(i))
  }
  if(longHair&&y<0){
   // Solo le ciocche sotto il mento. Le punte contrastano la rotazione
   // del capo, mentre l'attaccatura e gli occhiali restano solidali.
   const swing=.213*(1-at(y,-.171,0))
   tips.setXYZ(i,-swing*z,swing*.138*v.getX(i),swing*v.getX(i))
  }
 }
 g.morphAttributes.position=[delta,blink,tips]
 if(shade)g.setAttribute('jawShade',shade)
 g.morphTargetsRelative=true
 faces.set(source,g)
 return g
}

export function voiceShape(head){
 if(!head.isMesh||head.morphTargetInfluences?.length)return ()=>{}
 const longHair=head.name==='barbara_testa'||head.name==='kate_testa'||head.name==='cliente2_testa'
 head.geometry=expressions(head.geometry,longHair)
 if(head.geometry.attributes.jawShade&&head.material.vertexColors)head.material=lips(head.material)
 head.updateMorphTargets()
 const weights=head.morphTargetInfluences
 return (amount,closed=weights[1],swing=weights[2])=>{
  weights[0]=amount
  weights[1]=closed
  if(longHair)weights[2]=swing
 }
}

// Inviluppi delle quattro battute *-power.mp3. Come per il prologo si
// campiona la voce filtrata a 110–2800 Hz ogni 50 ms, anche a volume zero.
const powerVoices={
 barbara:'025775677888877777656776665200005789938989747870792005888777664000',
 giuseppe:'0599990265331000000000000000000000000000898777385066435200',
 miky:'004569999777662462007777879945886268776898337663456662067777776000',
 kate:'008978763146764659950688889866500000775178993599985216666440000'
}

export function voiceLevel(curve,elapsed){
 const sample=elapsed*20-.5,k=Math.floor(sample),u=sample-k
 return ((+curve[k]||0)*(1-u)+(+curve[k+1]||0)*u)/9
}
export function powerMouth(id,elapsed){
 return voiceLevel(powerVoices[id]??'',elapsed)
}
