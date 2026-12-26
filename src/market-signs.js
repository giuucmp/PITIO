import {CanvasTexture,SRGBColorSpace,Mesh,PlaneGeometry,DoubleSide,MeshLambertMaterial,Quaternion,Vector3,LinearMipmapNearestFilter} from 'three'
import {names} from './world.js'
import {clientLine} from './market-characters.js'

const ink='#0b1c31',milk='#fff2d7',green='#88ffb3',gold='#ffd276',aqua='#8defff'
const buyers=new WeakMap(),team=new WeakMap()
const visible=[],eye=new Vector3()
const coin=0,partner=1,price=2,warning=3,selected=4
const nearer=(a,b)=>b.priority-a.priority||a.distance-b.distance
function touches(a,b,dx,dy,gap){
 return b.mark.visible&&a.right+dx+gap>b.left&&a.left+dx<b.right+gap&&
  a.top+dy<b.bottom+gap&&a.bottom+dy+gap>b.top
}

// Le misure sono in frazioni dell'altezza dello schermo. Il punto di
// ancoraggio può essere decentrato vicino al bordo, soprattutto in verticale.
function project(sign,camera){
 const mark=sign?.mark
 if(!mark?.visible)return
 mark.center.y=.5
 mark.getWorldPosition(eye).applyMatrix4(camera.matrixWorldInverse)
 if(eye.z>=-camera.near)return
 if(sign.party)sign.distance=-eye.z
 else if(mark.renderOrder===6)sign.priority=selected
 const unit=-.5*camera.projectionMatrix.elements[5]/eye.z
 sign.height=mark.scale.y*unit
 sign.width=mark.scale.x*unit
 sign.left=eye.x*unit-mark.center.x*sign.width
 sign.right=sign.left+sign.width
 sign.top=.5-eye.y*unit-sign.height*.5
 sign.bottom=sign.top+sign.height
 if(sign.bottom>0&&sign.top<1&&sign.left<camera.aspect*.5&&sign.right>-camera.aspect*.5)visible.push(sign)
}

function move(sign,index,dx,dy,pad){
 for(let j=0;j<index;j++)if(touches(sign,visible[j],dx,dy,pad))return false
 // Conserva scala, texture e posizione dei bersagli touch nel mondo.
 sign.mark.center.x-=dx/sign.width
 sign.mark.center.y+=dy/sign.height
 sign.left+=dx;sign.right+=dx;sign.top+=dy;sign.bottom+=dy
 return true
}

// Dopo il layout touch il cliente selezionato resta fermo. Seguono le
// richieste di soccorso e pericolo, i nomi con prezzo, la squadra e le monete.
export function arrangeClientSigns(groups,camera,labels=[]){
 const short=Math.min(1,camera.aspect),pad=.013*short,margin=.006*short
 for(const group of groups)if(group.visible&&group.buyer)project(buyers.get(group),camera)
 for(const mark of labels){
  let sign=team.get(mark)
  if(!sign){
   sign={mark,party:true,priority:mark.userData.urgent?warning:partner}
   team.set(mark,sign)
  }
  project(sign,camera)
 }
 visible.sort(nearer)
 for(let i=0;i<visible.length;i++){
  const sign=visible[i]
  // Un piccolo margine al rientro evita che l'oscillazione del cliente
  // faccia lampeggiare una moneta al bordo di un cartello.
  const gap=sign.adjusted?.011*short:margin
  let lift=0,left=0,right=0,down=0
  for(let j=0;j<i;j++){
   const front=visible[j]
   if(!touches(sign,front,0,0,gap))continue
   lift=Math.max(lift,sign.bottom-front.top+pad)
   if(sign.party){
    left=Math.min(left,front.left-sign.right-pad)
    right=Math.max(right,front.right-sign.left+pad)
    down=Math.max(down,front.bottom-sign.top+pad)
   }
  }
  sign.adjusted=lift>0
  if(!lift)continue
  if(sign.party){
   const dx=-left<right?left:right
   if(Math.abs(dx)<sign.width*.34&&sign.left+dx>-camera.aspect*.49&&sign.right+dx<camera.aspect*.49&&
      move(sign,i,dx,0,margin))continue
  }
  const urgent=sign.priority===warning
  if(sign.priority!==coin&&(urgent||lift<1.6*sign.height)&&sign.top-lift>(camera.aspect<1?.22:.12)&&
     move(sign,i,0,-lift,margin))continue
  if(urgent){
   if(sign.bottom+down<.96)move(sign,i,0,down,margin)
  }else sign.mark.visible=false
 }
 visible.length=0
}
function texture(w,h){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const map=new CanvasTexture(canvas)
 map.colorSpace=SRGBColorSpace
 return map
}
function star(ctx,x,y,r){
 ctx.beginPath()
 for(let n=0;n<10;n++){
  const a=n*Math.PI/5,d=n%2?r*.48:r
  ctx.lineTo(x+d*Math.sin(a),y-d*Math.cos(a))
 }
 ctx.fill()
}

// La striscia sotto il nome riprende la stessa carta vista in mano e sul
// telefono. Nel campo lungo rimangono solo il contratto e le icone in G.
function paint(ctx,mode,title,subtitle,w,h,tip){
 const coin=!title,big=!!subtitle
 const color=mode==='order'?gold:mode==='pass'?aqua:mode==='no'?'#ffab8b':mode==='wait'?'#c3d6e4':green
 ctx.setTransform(ctx.canvas.width/w,0,0,ctx.canvas.height/h,0,0)
 ctx.clearRect(0,0,w,h)
 ctx.fillStyle=ink
 ctx.textAlign='center'
 if(coin){
  ctx.strokeStyle=color;ctx.lineWidth=7
  ctx.beginPath();ctx.arc(48,48,40,0,Math.PI*2);ctx.fill();ctx.stroke()
  ctx.fillStyle=color
  if(mode==='wait'){
   ctx.beginPath();ctx.moveTo(48,21);ctx.lineTo(48,48);ctx.lineTo(67,58);ctx.stroke()
  }else{
   ctx.font='56px Anton, sans-serif';ctx.fillText('G',48,72,56)
  }
  return
 }
 const y=h-15
 ctx.beginPath()
 ctx.moveTo(12,2);ctx.lineTo(w-2,2);ctx.lineTo(w-12,y)
 ctx.lineTo(w*tip+15,y);ctx.lineTo(w*tip,h-1);ctx.lineTo(w*tip-15,y)
 ctx.lineTo(2,y);ctx.closePath();ctx.fill()
 ctx.fillStyle=color
 ctx.fillRect(11,2,w-13,6)
 const main=big?51:56
 const contract=mode==='order'
 if(contract)star(ctx,40,main-15,21)
 // Con un nome lungo e il prezzo il tutto maiuscolo comprime le lettere
 // fino a unirle sul telefono. Usiamo la grafia del nome a parità di spazio.
 const compact=title.length>18
 ctx.font=compact?'700 47px "Barlow Condensed",sans-serif':'700 51px "Barlow Condensed",sans-serif'
 ctx.fillStyle=milk
 ctx.fillText(compact?title:title.toUpperCase(),w/2+(contract?19:0),main-(compact?1:0),w-(contract?86:compact?32:39))
 if(big){
  ctx.font='700 40px "Barlow Condensed",sans-serif'
  ctx.fillStyle=color
  const long=subtitle.length>18
  ctx.fillText(long?subtitle:subtitle.toUpperCase(),w/2,99,w-(long?35:43))
 }
}

export function clientSign(item,scale){
 const position=new Vector3(),inverse=new Quaternion()
 const sign={adjusted:false}
 let map,lastMode,lastTitle,lastSub,lastTip
 return (mark,camera,dist,active,o,reply,next)=>{
  if(!mark.visible)return
  const req=o.request
  const near=active||dist<4.2
  const close=near||dist<6.9
  let mode='ready',title='',sub=''
  if(reply&&close){
   mode=reply
   title=clientLine(item.id,reply==='sold'?'sold':'rejected')
   sub=reply==='sold'?(next?'Vai da '+next:'Affare fatto'):'Riprova fra '+o.wait+' s'
  }else if(o.wait){
   mode='wait'
   if(close)title=item.label+' · '+o.wait+' s'
  }else if(o.bonus||req?.from){
   mode=o.bonus?'order':'pass'
   title=item.label+(o.bonus?' +'+o.bonus+' G':'')
   if(req)sub=names[req.hero]+' +'+req.extra+' G'
  }else if(close)title=item.label+' · '+o.floor+' G'
  const w=!title?96:sub?348:300,h=!title?96:sub?130:88
  const p=mark.position
  const drift=(p.y-2.3)*.35
  p.y=1.74*scale+.12+drift
  position.set(item.x+p.x,p.y,item.z+p.z).sub(camera.position).applyQuaternion(inverse.copy(camera.quaternion).invert())
  const fov=2*Math.tan(camera.fov*Math.PI/360)
  const short=-position.z*fov*Math.min(camera.aspect,1)
  if(short<=0){mark.visible=false;return}
  const size=title?Math.min(sub?2.45:1.55,short*(sub?(near?.127:.107):.081)):Math.min(.64,short*.064)
  mark.scale.set(size*w/h,size,1)
  p.y+=size*.5
  // Dal centro della piazza Sergio è sul bordo destro in verticale.
  // Facciamo scorrere solo il cartello, con la punta ancora sul cliente.
  position.set(item.x+p.x,p.y,item.z+p.z).sub(camera.position).applyQuaternion(inverse)
  const span=-position.z*fov*camera.aspect
  if(Math.abs(position.x)>span*.49){mark.visible=false;return}
  const over=Math.abs(position.x)+mark.scale.x/2-span*.47
  mark.center.x=.5+Math.sign(position.x)*Math.max(0,Math.min(.5,over/mark.scale.x))
  const tip=title?Math.max(.1,Math.min(.9,Math.round(mark.center.x*8)/8)):.5
  // Una texture per cliente anche durante il conto alla rovescia. Lo stesso
  // sprite del mondo conserva le regole di occlusione e della fotocamera.
  if(!map){
   map=texture(384,144)
   map.minFilter=LinearMipmapNearestFilter
   sign.mark=mark
   buyers.set(mark.parent,sign)
  }
  sign.priority=active?selected:title?price:coin
  sign.distance=dist
  if(mode!==lastMode||title!==lastTitle||sub!==lastSub||tip!==lastTip){
   paint(map.image.getContext('2d'),mode,title,sub,w,h,tip)
   map.needsUpdate=true
   lastMode=mode;lastTitle=title;lastSub=sub;lastTip=tip
  }
  mark.material.map=map
  mark.material.opacity=mode==='wait'?(close?.78:.4):1
 }
}

// Biglietto di cartoncino, con il lembo inferiore tra le dita. Il perno è
// quello del polso, non la camera. Due sole stampe per tutta la piazza.
let paper
const prints=[]
function ticket(pass){
 const map=texture(256,144),ctx=map.image.getContext('2d')
 ctx.fillStyle=pass?aqua:gold
 ctx.fillRect(0,0,256,144)
 ctx.fillStyle=ink
 ctx.fillRect(0,8,256,12);ctx.fillRect(0,123,256,12)
 ctx.setLineDash([6,4]);ctx.strokeStyle=ink;ctx.lineWidth=3
 ctx.beginPath();ctx.moveTo(190,0);ctx.lineTo(190,144);ctx.stroke()
 ctx.font='69px Anton, sans-serif'
 ctx.fillText('fum.io',14,100,159)
 star(ctx,222,72,26)
 return new MeshLambertMaterial({map,side:DoubleSide,emissive:0x211c14})
}
export function ticketHand(arm,wrist){
 let slip,blue
 const q=new Quaternion()
 return (weight,pass,t)=>{
  if(weight<.02){
   if(slip)slip.visible=false
   return
  }
  if(pass!=null)blue=+pass
  const material=prints[blue]??=ticket(blue)
  if(!slip){
   paper??=new PlaneGeometry(.232,.131).translate(.063,.043,0)
   slip=new Mesh(paper,material)
   slip.position.set(.024,-.305,.098)
   wrist.add(slip)
  }
  slip.material=material
  slip.visible=true
  slip.rotation.set(-.39-.89*(1-weight),.19,.15+.084*Math.sin(t*2.7),'YXZ')
  slip.quaternion.premultiply(q.copy(arm.quaternion).multiply(wrist.quaternion).invert())
  slip.scale.setScalar(Math.min(1,weight*3))
 }
}
