import {busAt,BUS_DEPARTURE,BUS_ARRIVAL,BUS_DOORS} from './bus.js'

// La fermata e il mormorio dei tavolini vengono da punti diversi.
// Se si gira la camera di 180 gradi si invertono anche i due canali.
const tavolini={x:11.86,z:2.26,level:3}
const plan=[
 [BUS_DOORS.before,'chiusura',.31],
 [BUS_DEPARTURE+.53,'partenza',.28],
 [BUS_ARRIVAL-10.13,'freno',.25],
 [BUS_ARRIVAL-.55,'freno',.3],
 [BUS_DOORS.open,'porte',.36],
 [BUS_DOORS.close,'chiusura',.28]
]
export function streetSound(p,t,view,spatial){
 const bus=busAt(t)
 const bar=spatial(p,tavolini,view)
 const thrum=bus&&spatial(p,bus,view)
 const mix=.26+.74*bar.gain
 const roll=bus?.speed||0
 const engine=thrum?thrum.gain*(.25+.064*roll):0
 return {
  bar:.218*mix,pan:bar.pan*.72,lowpass:Math.max(1720,bar.cutoff),
  engine,rate:.86+.116*roll,vehiclePan:thrum?.pan||0,
  gain:thrum?.gain||0,reverse:!!(bus?.reverse&&bus.speed>.07)
 }
}
export function streetCues(from,to){
 if(!Number.isFinite(from)||from>to||to-from>.56)return []
 const cues=plan.filter(([at])=>at>from&&at<=to)
 const step=BUS_ARRIVAL-.68-.852*Math.ceil((BUS_ARRIVAL-.68-to)/.852)
 if(step>from&&step<=to&&step>BUS_ARRIVAL-7.9&&step<BUS_ARRIVAL)cues.push([step,'retro',.19])
 return cues
}

