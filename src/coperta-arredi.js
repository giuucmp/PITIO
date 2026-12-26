import * as T from 'three'
import {add,box,tube,PI} from './graphics.js'
import {decal} from './setdressing.js'

const sides=[-1,1]
const walnut=0x3f231b,brass=0xaf7334,light=0xeabf74,linen=0xe7dcb6
const iron=0x172b32,teal=0x15404a,steel=0x6a8789

// Telo a pieghe con passamaneria cucita. Il drappo si raccoglie nella
// fascia a ottone e ricade oltre il fermo, entro 13 cm dalla paratia.
export function drapes(g,x,y,z,width,height,aperture,colour=0x87343b){
 const rail=add(g,new T.Group(),x,y,z),edge=(aperture+width)*.5
 const end=edge+width*.5+.053
 tube(rail,0,0,0,.026,2*end,brass,.026,8).rotation.z=PI/2
 for(const side of sides){
  tube(rail,side*end,0,0,.054,.072,light,.041,8).rotation.z=side*PI/2
  const p=[],col=[],idx=[],folds=16,tint=new T.Color(colour)
  let base=0
  for(const [v,flare,tone] of [[0,1,.6],[.05,1,1.3],[.22,.93,1.12],[.45,.78,1.07],
   [.71,.51,.78],[.755,.48,.61],[.82,.49,.8],[.97,.78,1.13],[1,.81,.65]]){
   for(let j=0;j<=folds;j++){
    const u=j/folds
    const high=.5+.5*Math.sin(j*PI*.5+v*.45)
    const depth=.046*high+.02*Math.sin(v*PI*2)
    const dy=(v>.9?(high-.5)*.043:0)
    p.push(side*(edge+width*((u-.5)*flare-.12*(1-flare))),-v*height+dy,depth)
    const k=(.38+.96*high)*tone
    col.push(tint.r*k,tint.g*k,tint.b*k)
    if(j&&base){
     const a=base+j,b=a-folds-1
     idx.push(b-1,a-1,a,b-1,a,b)
    }
   }
   base+=folds+1
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  add(rail,new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true})))
  const hold=side*(edge-.066*width)
  box(rail,hold,-.77*height,.028,width*.57,.074,.026,brass)
  box(rail,hold,-.767*height,.044,width*.57,.016,.012,light)
  tube(rail,hold+.09*side,-.819*height,.055,.042,.112,light,.014,7)
 }
}

// Camere interne. Custodie dei giubbotti di salvataggio, comando radio
// e bagagli sono fissati al rivestimento, fuori dal passaggio fra i letti.
export function berthWall(g,side){
 const face=add(g,new T.Group(),0,0,.135*side)
 if(side<0)face.rotation.y=PI
 box(face,0,2.44,.027,2.78,.642,.065,walnut)
 box(face,0,2.44,.06,2.69,.55,.033,iron)
 if(side<0){
  for(const x of [-.88,-.293,.293,.88]){
   box(face,x,2.434,.097,.53,.44,.066,0xb64c26)
   box(face,x,2.623,.129,.505,.042,.036,0xe38734)
   for(const t of sides){
    box(face,x+t*.131,2.434,.132,.054,.416,.017,iron)
    box(face,x+t*.131,2.512,.148,.072,.077,.022,linen)
   }
  }
 }else{
  for(const x of [-.89,0,.89]){
   box(face,x,2.422,.1,.79,.388,.092,x===0?0x73402b:0x326366)
   box(face,x,2.362,.149,.246,.093,.017,linen)
   box(face,x,2.627,.118,.334,.049,.043,brass)
   for(const s of sides)box(face,x+s*.251,2.427,.148,.057,.379,.014,walnut)
  }
 }
 box(face,0,2.267,.154,2.69,.041,.028,light)
 for(const s of sides){
  box(face,s*1.384,2.442,.074,.061,.639,.153,brass)
  const x=s*2.35
  box(face,x,1.346,.041,.286,.244,.079,walnut)
  box(face,x,1.35,.082,.246,.199,.027,linen)
  for(const t of sides)box(face,x+t*.051,1.35,.101,.063,.113,.014,t>0?steel:iron)
 }
}

export function bunkDetails(g,side){
 // Coordinate del modello lit_bord prima della scala sull'ingombro.
 const rail=-.528
 for(const y of [.31,1.46]){
  for(const [z,d,c] of [[.68,.048,linen],[.742,.028,brass],[.81,.052,linen]]){
   box(g,0,y+.208,z,1.009,.013,d,c)
   box(g,rail,y+.14,z,.017,.127,d,c)
  }
  box(g,0,y+.328,-.954,.413,.094,.078,iron)
  box(g,0,y+.323,-.91,.331,.059,.022,0xffd18a,false)
 }
 // Una coperta lasciata sulla ringhiera della cuccetta superiore.
 if(side<0){
  box(g,rail,1.787,-.43,.101,.429,.612,0x684347)
  for(const z of [-.661,-.546,-.394,-.251]){
   box(g,rail-.048,1.793,z,.022,.423,.034,0xb98d5d)
  }
  box(g,rail-.052,1.599,-.43,.021,.049,.614,linen)
 }
}

export function chartDesk(g,x,z){
 const top=add(g,new T.Group(),x,.84,z)
 // Bussola tascabile, biglietti a strappo e regolo del radiotelefono.
 tube(top,-.536,.014,.194,.091,.028,walnut,.089,12)
 tube(top,-.536,.034,.194,.086,.02,light,.086,12)
 tube(top,-.536,.049,.194,.071,.011,teal,.071,12)
 box(top,-.536,.057,.194,.019,.005,.117,linen).rotation.y=.52
 for(const s of sides){
  const ticket=add(top,new T.Group(),.313+s*.027,.006+(s+1)*.006,.212)
  ticket.rotation.y=s*.167
  box(ticket,0,0,0,.36,.008,.153,linen)
  box(ticket,-.149,.005,0,.052,.003,.15,0xc04b31)
  for(let n=0;n<3;n++)box(ticket,-.019,.005,.034*n-.038,.166,.003,.008,teal)
 }
 box(top,.934,.123,-.156,.159,.036,.007,0x74c999,false)
 box(top,.959,.123,-.151,.008,.036,.006,0xffcf84,false)
 for(const s of sides)for(const y of [.238,.412,.586]){
  box(top,s*.989,y-.84,.498,.263,.077,.014,walnut)
  box(top,s*.989,y-.84,.524,.116,.017,.013,light)
 }
}

export function shipRelief(side){
 // Pannello a bassorilievo, visibile in asse con la porta della 07.
 box(side,0,1.883,.121,5.51,1.647,.11,walnut)
 box(side,0,1.883,.185,5.41,1.548,.046,brass)
 decal(side,'crossing',0,1.883,.212,5.333,1.465)
}

export function cabinNumber(g,side){
 const face=add(g,new T.Group(),0,1.879,.132*side)
 if(side<0)face.rotation.y=PI
 box(face,0,0,.051,.907,1.161,.112,walnut)
 box(face,0,0,.107,.846,1.09,.029,brass)
 decal(face,'room',0,0,.124,.81,1.041)
}

export function alcove(g,x){
 const frame=add(g,new T.Group(),x,0,.008)
 if(x<0){
  drapes(frame,0,2.617,.12,.756,1.78,4.032,0x762532)
  box(frame,0,2.457,.093,4.114,.119,.047,walnut)
  for(let n=-13;n<=13;n++){
   const h=.087+.161*(1+Math.sin(n*1.63))*Math.cos(n*.094)
   box(frame,n*.146,2.419-h*.5,.087,.097,h,.061,brass)
  }
 }else{
  for(let n=-1;n<=1;n++)decal(frame,'majolica',n*1.833,1.703,.121,1.836,.918)
  for(const s of sides)box(frame,0,1.703+s*.487,.113,5.55,.058,.044,brass)
 }
}

export function saloonEnd(g,jazz){
 const s=jazz?1:-1
 for(const sign of sides){
  const x=sign*3.598
  box(g,x,1.842,.078,1.307,1.811,.11,walnut)
  box(g,x,1.842,.136,1.22,1.742,.028,brass)
  decal(g,sign===s?jazz?'pianoPoster':'coffeeMenu':jazz?'volcano':'island',x,1.842,.153,1.175,1.68)
  box(g,x,2.779,.12,1.426,.078,.203,iron)
  box(g,x,2.727,.124,1.262,.043,.125,0xffcb7d,false)
  for(const q of sides){
   box(g,x+.817*q,1.905,.06,.105,1.842,.105,walnut)
   box(g,x+.817*q,1.905,.119,.034,1.831,.027,brass)
  }
 }
}

// La parete dei saloni chiude il lato delle cuccette. Il fregio segue
// il colore dei sedili e precede il bar corrispondente.
export function saloonFeature(g,stern,depth){
 const face=add(g,new T.Group(),0,0,-depth*.5)
 face.rotation.y=PI
 for(const s of sides){
  const x=s*2.39
  box(face,x,1.885,.057,1.137,1.638,.092,walnut)
  box(face,x,1.885,.108,1.075,1.593,.026,brass)
  decal(face,s<0?stern?'pianoPoster':'coffeeMenu':stern?'volcano':'island',x,1.885,.124,1.028,1.538)
  box(face,x,2.713,.093,1.148,.074,.163,iron)
  box(face,x,2.668,.126,.871,.031,.067,0xffdf8f,false)
 }
 box(face,0,1.92,.057,2.176,.896,.093,walnut)
 box(face,0,1.92,.111,2.114,.83,.03,brass)
 decal(face,'crossing',0,1.92,.13,2.056,.77)
}
