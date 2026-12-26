import {Color,MathUtils} from 'three'
const {smoothstep,clamp}=MathUtils
const fogNight=new Color(0x22284b),fogDawn=new Color(0x9c8995)
const skyNight=new Color(0x8db6de),skyDawn=new Color(0xffdfb8)
export function shipSky(fog,sun,day){
 fog.lerpColors(fogNight,fogDawn,smoothstep(day,.14,.8))
 sun.lerpColors(skyNight,skyDawn,smoothstep(day,.03,.43))
}

// Le plafoniere statiche e la loro luce diffusa sono già nel ponte.
// Per le superfici mobili si interpola la luce diretta fra i quattro
// apparecchi vicini con un solo punto luce. A metà campata cala l'energia,
// così il riflesso si attenua durante il passaggio da una lampada all'altra.
function location(n){
 const lo=Math.floor(n)
 return lo+smoothstep(n-lo,.135,.865)
}
const falloff=n=>1-.51*Math.sin(Math.PI*n)**2
export function ceilingGlow(lamp,{level,x,z},day){
 if(level>=2){
  lamp.position.set(x-.45,3.8,z+.55)
  lamp.intensity=level===3?0:8*(1-smoothstep(day,.07,.87))
  return
 }
 const a=clamp(x/7.5,-7,7),garage=level===1
 const b=garage?clamp((z+5)/9.5,0,1):clamp(z/8,-1,1)
 const desk=garage?0:.91*(1-smoothstep(Math.abs(x),1.85,5))*(1-smoothstep(Math.abs(z),1.5,4.2))
 lamp.position.set(location(a)*7.5,garage?3.52:2.78,garage?-5+location(b)*9.5:location(b)*8-desk)
 lamp.intensity=(garage?16:14.5)*Math.max(.31,falloff(a)*falloff(b))
}
