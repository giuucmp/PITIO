import * as T from 'three'
import {add,prop,shadow,glow} from './graphics.js'

const cases={p11:'valori',p12:'comodino',p13:'frigo',p14:'motore',p15:'plancia'}
const trays={p1:'bagaglio',p2:'bagaglio',p3:'bagaglio',p4:'strumenti',
 p5:'termica',p7:'nautica',p8:'nautica',p9:'strumenti'}

export function deposit(g,item){
 const lockedUntilStop=cases[item.id],shelf=item.need==='scala'
 const top=shelf?2.267:lockedUntilStop?.128:.145
 const anchor=add(g,new T.Group())
 anchor.name='Ripiano '+item.id
 let lid
 if(shelf){
  prop(anchor,'scaffale')
  shadow(g,0,-.074,.68,.362)
 }else if(lockedUntilStop){
  prop(anchor,'custodia_'+lockedUntilStop)
  lid=prop(anchor,'coperchio_'+lockedUntilStop,0,.276,-.26)
  // Ruota il contenitore verso il lato da cui si entra nella stanza.
  anchor.rotation.y={p11:-2.76,p12:3.34,p13:2.55,p14:3.28,p15:-.63}[item.id]
  shadow(g,0,0,.56,.365)
 }else{
  prop(anchor,'vassoio_'+trays[item.id])
  anchor.rotation.y=.345*Math.cos(Number(item.id.slice(1))*2.4)
  shadow(g,0,0,.49,.332)
 }
 const parcel=prop(anchor,'pacchetto',0,top,0)
 parcel.scale.setScalar(lockedUntilStop?.71:shelf?1:.92)
 parcel.rotation.y=lockedUntilStop?-.053:shelf?.19:-.083
 const shine=glow(anchor,0,top+.138,0,0xff9437,1.235)
 g.parcel=parcel;g.shine=shine
 g.userData.deposit=(closed,blind,taken,raised)=>{
  if(lid)lid.rotation.x=closed?0:-1.748
  parcel.visible=shine.visible=!closed&&!blind&&!taken&&!raised
 }
 return shelf?3:lockedUntilStop?1.09:.94
}

// Diametro massimo costante in frazioni dell'area visibile.
// La misura è la profondità lungo lo sguardo, non la distanza dal giocatore.
export function markerSize(camera,front,x,y,z,desired,selected){
 const q=camera.position
 const depth=(x-q.x)*front.x+(y-q.y)*front.y+(z-q.z)*front.z
 if(depth<.56)return 0
 const span=2*depth*Math.tan(camera.fov*Math.PI/360)
 const short=span*Math.min(1,camera.aspect)
 return Math.min(desired,short*(selected?.093:.077))
}
