import {Frustum,Matrix4,Sphere} from 'three'
import {voiceLevel} from './voice-shape.js'

// La regia dei film ha un tempo proprio. Durante la partita il riferimento
// è la voce effettivamente partita, compreso un eventuale punto di ripresa.
let current
export function cueActor(persona,buffer,clock,when,offset=0){
 current=persona&&buffer?.copyFromChannel?{persona,buffer,clock,when,offset}:null
}

// Leggiamo solo una finestra di 50 ms alla volta dal primo canale, senza
// conservare una seconda copia PCM. La curva rimane in memoria finché
// lo stesso AudioBuffer è nella cache del parlato. Un byte per finestra.
const curves=new WeakMap()
let windowPCM
function envelope(buffer){
 const {sampleRate:rate,length}=buffer
 const hop=Math.round(rate/20),count=Math.ceil(length/hop)
 if(windowPCM?.length!==hop)windowPCM=new Float32Array(hop)
 const energy=new Float32Array(count),curve=new Uint8Array(count)
 const stride=Math.max(1,Math.floor(rate/12000))
 const filter=f=>1-Math.exp(-2*Math.PI*f*stride/rate)
 const low=filter(110),high=filter(2800)
 let bass=0,voice=0
 for(let i=0;i<count;i++){
  const start=i*hop,end=Math.min(hop,length-start)
  buffer.copyFromChannel(windowPCM,0,start)
  let sum=0
  for(let k=0;k<end;k+=stride){
   bass+=low*(windowPCM[k]-bass)
   voice+=high*(windowPCM[k]-bass-voice)
   sum+=voice*voice
  }
  energy[i]=sum
 }
 const ref=energy.slice().sort()[Math.floor(count*.94)]
 if(ref>1e-7)for(let i=0;i<count;i++){
  const level=9+10*Math.log10(energy[i]/ref)/3.45
  curve[i]=Math.round(Math.min(9,Math.max(0,level)))
 }
 curves.set(buffer,curve)
 return curve
}

const clip=new Matrix4(),frustum=new Frustum(),face=new Sphere()
export function recordedMouth(id,head,camera){
 if(!current||current.persona!==id)return
 const {buffer,clock,when,offset}=current
 const elapsed=clock.currentTime-when
 if(elapsed<0||elapsed+offset>=buffer.duration)return 0
 let curve=curves.get(buffer)
 if(!curve){
  // Il gioco scarta già i compagni nascosti o su altri ponti. Verifica
  // anche il campo della camera prima della prima lettura del buffer.
  head.localToWorld(face.center.set(0,.086,.073))
  face.radius=.14
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  if(!frustum.intersectsSphere(face))return
  curve=envelope(buffer)
 }
 return voiceLevel(curve,elapsed+offset)
}
