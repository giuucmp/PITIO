// Piazza Brignone, Lampedusa. Metri locali rispetto al centro del perimetro
// pedonale (35.502935 N, 12.608760 E). +X punta a NE e +Z a SE verso Via Roma.
// Misure, riscontri e margini di errore in art/piazza/riferimenti.md.
const block=(kind,x,z,w,d)=>({kind,x,z,w,d})
const bench=(x,z)=>block('panca',x,z,.612,2.127)
const seat=(x,z)=>block('sedile',x,z,2.094,.852)
const palm=(x,z)=>block('tree',x,z,.854,.854)
const shrub=(x,z)=>block('oleandro',x,z,.857,2.19)
const planter=(x,z)=>block('aiuola',x,z,1.321,1.497)
const post=(x,z)=>block('paracarro',x,z,.273,.273)
const client=(id,label,x,z)=>({type:'buyer',id,label,x,z})
const hide=(id,x,z)=>({type:'hide',id,label:'Nasconditi',x,z})
const patrol=(kind,...route)=>({kind,route})

export const piazza={
 name:'Piazza Brignone',w:25.9,d:50.3,
 walls:[
  block('fontana',.635,-15.598,3.407,4.983),
  // Le due sedute del capolinea hanno lo schienale, quelle sul porfido no.
  seat(-2.358,-22.635),seat(3.548,-22.638),
  bench(-6.388,-6.76),bench(-6.388,2.015),
  bench(7.561,-17.832),bench(7.561,-7.996),bench(7.561,2.31),
  palm(-7.176,-23.766),palm(8.456,-23.766),
  block('oleandro',.521,-24.339,3.146,.959),
  shrub(-8.454,-16.775),shrub(-8.454,-11.276),
  shrub(9.495,-21.164),shrub(9.495,-16.569),shrub(9.495,-11.567),
  planter(-11.326,-20.4),planter(-11.326,-12.543),
  // Il lato dei cipressi segue il cortile murato di via Lincoln.
  block('cipressi',-12.172,5.124,1.183,9.201),
  block('aiuola',-7.686,13.445,1.617,5.286),
  block('vaso',10.386,7.506,1.741,1.811),
  block('palina',6.667,-21.219,.247,.247),
  ...[-5.852,-3.602,-1.352,.898,3.148,5.398,7.648].map(z=>post(-8.763,z)),
  ...[-9.423,-7.046,-4.669,-2.292,.085,2.462,4.839].map(z=>post(9.842,z))
 ],
 items:[
  client('b0','Salvo Loco',-7.158,5.527),client('b1','Sergio',5.09,-14.186),
  client('b2','La chiwawa',8.24,-3.477),client('b3','Pepè',-4.836,-11.644),
  client('b4','Il Nano',1.737,13.288),client('b5','Il custanchiolo',8.473,10.817),
  hide('h12',-10.145,9.472),hide('h13',10.94,-14.066)
 ],
 patrols:[
  patrol('carabiniere',[-4.83,-8.554],[5.881,-8.554],[5.881,7.363],[-4.83,7.363]),
  patrol('civile',[-6.109,8.976],[6.774,9.008]),
  patrol('civile',[4.62,-5.735],[-4.169,-2.773])
 ]
}
