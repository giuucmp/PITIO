import * as T from 'three'
import {add,box,tube,PI} from './graphics.js'
import {decal} from './setdressing.js'

const sides=[-1,1]
const iron=0x172a36,zinc=0x718992,white=0xb6c4be,red=0xb83f29,yellow=0xe6a13d

// Coordinate delle cabine dei mezzi in art/ambienti/garage.py, prima della
// scala sulle aree di sosta. Il vetro segue l'inclinazione del parabrezza.
const windscreens={
 car:[.933,.874,.347,1.39,1.296],
 van:[2.966,1.118,2.373,1.916,1.717],
 truck:[5.148,1.452,4.946,2.352,2.04]
}
export function vehicleCab(g,kind){
 const [x0,y0,x1,y1,w]=windscreens[kind]
 decal(g,'windshield',(x0+x1)/2+.014,(y0+y1)/2,0,w,Math.hypot(y1-y0,x1-x0)*.974,PI/2,Math.atan2(x1-x0,y1-y0))
 if(kind==='car')return
 // Luci di ingombro, specchi e pannello riflettente posteriore.
 const truck=kind==='truck',rear=truck?-5.41:-3.62
 for(const s of sides){
  box(g,x1+.014,y1+.068,s*w*.415,.054,.04,.161,0xffac43,false)
  box(g,rear-.056,truck?2.54:1.955,s*w*.456,.028,.113,.276,red)
  box(g,rear-.073,truck?2.54:1.955,s*w*.456,.017,.065,.187,yellow)
 }
}

function indicator(g,x,y,z,lit=true){
 box(g,x,y,z,.431,.223,.059,iron)
 box(g,x,y,z+.035,.314,.133,.043,lit?0xff5421:0x752119,!lit)
 box(g,x,y+.119,z+.029,.46,.046,.138,zinc)
}

// Serranda del corridoio centrale e tabelle leggibili già dalle scale.
export function garageBay(g){
 box(g,0,1.689,.126,10.24,2.824,.08,0x354956)
 for(let j=0;j<12;j++)box(g,0,.341+j*.224,.174,10.14,.043,.033,zinc)
 for(const s of sides){
  const x=s*5.182
  box(g,x,1.51,.124,.247,3.019,.15,yellow)
  for(let n=0;n<6;n++)box(g,x,.24+n*.472,.204,.259,.194,.026,iron).rotation.z=s*.275
  box(g,s*3.47,1.855,.17,2.087,2.073,.063,iron)
  decal(g,s<0?'truckStencil':'garageStencil',s*3.47,1.855,.206,1.946,1.95)
  indicator(g,s*1.351,2.518,.195)
  box(g,s*1.603,.658,.181,2.335,.103,.071,yellow)
 }
}

// Rampa poppiera chiusa. Nervature inclinate e battute appoggiate alla
// paratia, nessuna sporgenza oltre il margine del braccio della camera.
export function ramp(g,sign){
 const hinge=add(g,new T.Group(),6.021,0,.007)
 box(hinge,0,1.775,.091,9.531,3.54,.114,iron)
 box(hinge,0,1.774,.148,9.026,3.223,.044,0x52636c)
 for(let j=-4;j<=4;j++)box(hinge,j*1.056,1.715,.178,.113,3.091,.056,zinc)
 for(const s of sides){
  for(const t of sides){
   box(hinge,s*2.15,1.747,.19,4.827,.114,.05,white).rotation.z=t*.591
  }
  box(hinge,s*4.596,1.726,.159,.248,3.277,.082,yellow)
  for(let j=0;j<7;j++)box(hinge,s*4.596,.302+j*.477,.204,.256,.205,.028,iron)
  indicator(hinge,s*3.806,3.318,.153)
  box(hinge,s*2.744,.569,.193,2.828,.21,.067,yellow)
  box(hinge,s*2.73,.591,.235,2.067,.048,.014,white)
  tube(hinge,s*2.399,.169,.193,.085,2.718,iron,.085,7).rotation.z=PI/2
 }
 box(hinge,0,2.791,.192,3.831,.63,.057,iron)
 sign(hinge,'RAMPA  •  POPPA',0,2.791,.226,3.539,.503,'#542625','#ffd78c')
 box(hinge,0,1.707,.198,2.596,.463,.069,iron)
 sign(hinge,'NON SOSTARE',0,1.707,.241,2.425,.398,'#d39035','#1a2934')
 box(hinge,0,3.57,.108,3.137,.172,.18,iron)
 box(hinge,0,3.487,.182,2.924,.074,.109,0xf1dfb7,false)
}

export function fireReels(g){
 for(const x of [-27,-9,9,27]){
  box(g,x,1.719,.126,1.161,1.376,.098,iron)
  box(g,x,1.72,.17,1.068,1.255,.047,red)
  decal(g,'hydrant',x,1.72,.201,1.017,1.211)
  box(g,x-.516,1.682,.197,.052,.377,.036,white)
  indicator(g,x,2.561,.143,false)
 }
}
