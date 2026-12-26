import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {performer} from './attori-strumenti.js'
import {reactions} from '../src/reactions.js'
import {cueActor} from '../src/actor-voice.js'

function speech(){
 const clock={currentTime:7}
 const buffer={
  sampleRate:48000,duration:1,length:48000,reads:0,
  copyFromChannel(dst,channel,start=0){
   this.reads++
   assert.equal(channel,0)
   for(let i=0;i<dst.length;i++){
    const time=(start+i)/this.sampleRate
    dst[i]=time>.4&&time<.6?.18*Math.sin(time*2*Math.PI*181):0
   }
  }
 }
 return {clock,buffer}
}

function cast(){
 const camera=new T.PerspectiveCamera()
 camera.position.set(0,1.52,3)
 camera.updateMatrixWorld()
 const players=['barbara','kate'].map(id=>({id,...performer(id)}))
 const fx=reactions(new T.Scene())
 function pose(t){
  fx.frame(t,1/60,{s:{heroes:players,enemies:[]}},camera)
  return players.map(({person,joint},i)=>{
   person.pose(t,false)
   fx.hero(person,players[i],i)
   return joint('testa').morphTargetInfluences[0]
  })
 }
 return {players,pose}
}

test('La voce in partita segue il tempo Web Audio e il punto di ripresa solo sul viso di chi parla',t=>{
 t.after(()=>cueActor())
 const {clock,buffer}=speech(),{pose}=cast()
 cueActor('barbara',buffer,clock,7.012,.35)
 assert.deepEqual(pose(57),[0,0])
 clock.currentTime=7.162
 assert.ok(pose(57.15)[0]>.4)
 assert.equal(pose(98.77)[1],0)
 const count=buffer.reads
 clock.currentTime=7.38
 assert.deepEqual(pose(99),[0,0])
 cueActor('kate',buffer,clock,7.39,.5)
 clock.currentTime=7.39
 const [b,k]=pose(102)
 assert.ok(b===0&&k>.4)
 assert.equal(buffer.reads,count,'lo stesso buffer viene rianalizzato')
 cueActor()
 assert.deepEqual(pose(103),[0,0])
})

test('Il campionamento è rinviato finché compare il volto, una voce già terminata non costa letture',t=>{
 t.after(()=>cueActor())
 const {clock,buffer}=speech(),{players,pose}=cast()
 players[0].person.visible=false
 cueActor('barbara',buffer,clock,7,0)
 clock.currentTime=7.5
 pose(.5)
 assert.equal(buffer.reads,0)
 clock.currentTime=9
 players[0].person.visible=true
 assert.deepEqual(pose(2),[0,0])
 assert.equal(buffer.reads,0)
})

test('Un attore dietro la camera può rientrare nella stessa battuta senza anticipare il campionamento',t=>{
 t.after(()=>cueActor())
 const {clock,buffer}=speech(),{players,pose}=cast()
 players[0].person.position.z=6
 cueActor('barbara',buffer,clock,7,0)
 clock.currentTime=7.15
 pose(.15)
 assert.equal(buffer.reads,0)
 players[0].person.position.z=0
 clock.currentTime=7.49
 assert.ok(pose(.49)[0]>.4)
 assert.ok(buffer.reads>0)
})
