import test from 'node:test'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {messageAt,storyMessages} from '../src/story-messages.js'
import {episodes,freshStories} from '../src/stories.js'
import {script,url} from '../src/dialogue.js'
test('I due rami di ciascuna storia fanno ascoltare le stesse quattro note al momento giusto',()=>{
 const s={stories:freshStories()}
 for(const [id,episode] of episodes.entries()){
  for(const [path,route] of episode.routes.entries()){
   const keys=[]
   for(let step=0;step<=route.length;step++){
    Object.assign(s.stories[id],{path,step})
    const key=messageAt(s,id)
    if(!key)continue
    keys.push(key)
    const words=script[key]?.toLowerCase().match(/[\p{L}]+/gu)
    const text=(route[step]?.line||episode.ending).toLowerCase()
    assert.ok(words?.every(word=>text.includes(word)),key)
    assert.equal(script[key],storyMessages[key])
    assert.ok(statSync(new URL('../public'+url(key),import.meta.url)).size>27000)
   }
   assert.deepEqual(keys,[0,1,2,3].map(n=>episode.hero+'-story'+n))
  }
 }
 assert.equal(messageAt(s,7),undefined)
 assert.equal(Object.keys(storyMessages).length,16)
})
