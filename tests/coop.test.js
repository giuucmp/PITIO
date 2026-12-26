import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {WebSocket} from 'ws'
import {createGameServer} from '../server.js'
import {PROTOCOL,CODE_PATTERN} from '../src/packets.js'

async function connectTo(t,password=''){
 const root=await mkdtemp(join(tmpdir(),'pitio-net-'))
 await writeFile(join(root,'index.html'),'PITIO')
 const server=createGameServer({root,password})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const host='127.0.0.1:'+server.address().port
 const clients=[]
 t.after(async()=>{
  for(const c of clients)c.terminate()
  server.hub?.stop()
  await new Promise(resolve=>server.close(resolve))
  await rm(root,{recursive:true})
 })
 async function open(opts={}){
  const ws=new WebSocket('ws://'+host+'/coop',{origin:'http://'+host,...opts})
  clients.push(ws)
  ws.messages=[]
  ws.on('message',x=>ws.messages.push(JSON.parse(x.toString())))
  ws.cmd=(t,y={})=>ws.send(JSON.stringify({t,v:PROTOCOL,...y}))
  ws.expect=async fn=>{
   for(let tries=0;tries<100;tries++){
    const found=ws.messages.find(fn)
    if(found)return found
    await new Promise(r=>setTimeout(r,15))
   }
   assert.fail('Messaggio atteso mancante')
  }
  await once(ws,'open')
  return ws
 }
 return {server,open}
}
test('WebSocket reale • quattro dispositivi, quinto respinto, scambio input e rientro', {timeout:8000}, async t=>{
 const {open,server}=await connectTo(t)
 const leader=await open()
 leader.cmd('create')
 const {code}=await leader.expect(x=>x.t==='joined')
 assert.ok(CODE_PATTERN.test(code))
 const peers=await Promise.all([1,2,3].map(async()=>{const p=await open();p.cmd('join',{code});await p.expect(x=>x.t==='joined');return p}))
 await leader.expect(x=>x.t==='room'&&x.peers.length===4)
 const extra=await open()
 extra.cmd('join',{code})
 assert.equal((await extra.expect(x=>x.t==='error')).reason,'full')
 leader.cmd('start')
 await peers[0].expect(x=>x.t==='state'&&x.mode==='intro')
 server.hub.rooms.get(code).update(60)
 await Promise.all([leader,...peers].map(p=>p.expect(x=>x.mode==='game')))
 leader.cmd('move',{seq:2,x:1,z:0})
 await peers[1].expect(x=>x.t==='state'&&x.body?.h[0][0]>20)
 const id=peers[0].messages.find(x=>x.t==='joined')
 peers[0].close();await once(peers[0],'close')
 const restore=await open()
 restore.cmd('join',{code,key:id.key})
 await restore.expect(x=>x.t==='joined'&&x.id===id.id)
 await restore.expect(x=>x.mode==='game'&&x.body.h[0][0]>0)
 assert.ok(!JSON.stringify(leader.messages).includes(id.key))
})
test('Il canale di gioco rispetta origine, accesso facoltativo e versione del protocollo',async t=>{
 const {open}=await connectTo(t,'privata')
 await assert.rejects(open(),/401/)
 await assert.rejects(open({auth:'pitio:privata',origin:'https://altro.invalid'}),/403/)
 const c=await open({auth:'pitio:privata'})
 c.cmd('create',{v:-1})
 assert.equal((await c.expect(x=>x.t==='error')).reason,'version')
})
test('Un invito inesistente non apre una seconda partita',async t=>{
 const {open,server}=await connectTo(t)
 const c=await open()
 c.cmd('join',{code:'ABCDEF'})
 assert.equal((await c.expect(x=>x.t==='error')).reason,'missing')
 assert.equal(server.hub.rooms.size,0)
})

