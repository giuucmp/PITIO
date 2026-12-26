import {randomInt} from 'node:crypto'
import {WebSocketServer} from 'ws'
import {createArchive} from './archive.js'
import {Room} from './rooms.js'
import {PROTOCOL,CODE_PATTERN} from '../src/packets.js'

const letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code=()=>Array.from({length:6},()=>letters[randomInt(letters.length)]).join('')
const reject=(socket,status)=>socket.end('HTTP/1.1 '+status+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
const sameHost=req=>{
 try{
  const origin=new URL(req.headers.origin)
  return ['https:','http:'].includes(origin.protocol)&&origin.host===req.headers.host
 }catch{return false}
}

export function attachHub(server,{authorized=()=>true,vite=false}={}){
 const archive=createArchive()
 const wss=new WebSocketServer({noServer:true,maxPayload:24576,perMessageDeflate:false})
 const rooms=new Map()
 function accept(req,socket,head){
  if(req.url!=='/coop')return vite?undefined:reject(socket,'404 Not Found')
  if(!sameHost(req))return reject(socket,'403 Forbidden')
  if(!authorized(req))return reject(socket,'401 Unauthorized')
  if(wss.clients.size>=384)return reject(socket,'503 Service Unavailable')
  wss.handleUpgrade(req,socket,head,attach)
 }
 function attach(ws){
  let room,member,rate=80,commands=20,at=performance.now()
  ws.alive=true
  ws.on('pong',()=>ws.alive=true)
  const deadline=setTimeout(()=>ws.close(1008),12000)
  const error=reason=>{
   ws.send(JSON.stringify({t:'error',reason}))
   ws.close(1008)
  }
  ws.on('error',()=>ws.terminate())
  ws.on('close',()=>{
   clearTimeout(deadline)
   if(member?.ws===ws)room.disconnect(member)
   if(room&&!room.members.length)rooms.delete(room.code)
  })
  ws.on('message',(bytes,binary)=>{
   if(binary||ws.readyState!==1||member&&bytes.length>2048)return ws.close(1003)
   const t=performance.now()
   rate=Math.min(80,rate+(t-at)*.04)-1
   commands=Math.min(20,commands+(t-at)*.009)
   at=t
   if(rate<0)return ws.close(1008)
   let msg
   try{msg=JSON.parse(bytes.toString())}catch{return ws.close(1007)}
   if(!msg||typeof msg.t!=='string')return
   if(member){
    if(member.ws!==ws)return
    if(msg.t!=='move'&&--commands<0)return
    room.receive(member,msg)
    return
   }
   if(msg.v!==PROTOCOL)return error('version')
   if(msg.t==='create'){
    if(rooms.size>=128)return error('busy')
    let id=code()
    while(rooms.has(id))id=code()
    const save=msg.checkpoint==null?null:archive.open(msg.checkpoint)
    if(msg.checkpoint!=null&&!save)return error('invalidSave')
    room=new Room(id,{archive,save})
    if(save&&!room.game.save)return error('invalidSave')
    rooms.set(id,room)
   }else if(msg.t==='join'&&typeof msg.code==='string'&&CODE_PATTERN.test(msg.code)){
    room=rooms.get(msg.code)
   }
   if(!room)return error('missing')
   member=room.add(ws,typeof msg.key==='string'?msg.key:null)
   if(!member)return error('full')
   clearTimeout(deadline)
  })
 }
 server.on('upgrade',accept)
 let last=performance.now(),frames=0
 const tick=setInterval(()=>{
  const now=performance.now(),dt=Math.max(0,Math.min(.25,(now-last)/1000))
  last=now;frames++
  for(const [id,r] of rooms){
   r.update(dt)
   if(r.absent>600||!r.members.length||r.lobbyExpired){
    for(const m of r.members)m.ws?.close(4002,'Stanza scaduta')
    rooms.delete(id)
    continue
   }
   if(!r.paused&&r.mode!=='lobby'&&frames%(r.mode==='game'&&r.game.playing?2:12)===0)r.refresh()
  }
 },1000/24)
 const heartbeat=setInterval(()=>{
  for(const ws of wss.clients){
   if(!ws.alive)ws.terminate()
   else{ws.alive=false;ws.ping()}
  }
 },22000)
 tick.unref();heartbeat.unref()
 let stopped=false
 function stop(){
  if(stopped)return
  stopped=true
  clearInterval(tick);clearInterval(heartbeat)
  server.off('upgrade',accept)
  for(const ws of wss.clients)ws.terminate()
  wss.close();rooms.clear()
 }
 server.once('close',stop)
 return {rooms,stop}
}
