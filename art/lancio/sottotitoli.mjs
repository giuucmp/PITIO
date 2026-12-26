// I sottotitoli sono già in immagine. SRT per montaggio, trascrizione o traduzione.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {lines,length} from './copione.mjs'
const out=fileURLToPath(new URL('../../output/',import.meta.url))
await mkdir(out,{recursive:true})
const time=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23).replace('.',',')
for(const short of [false,true]){
 const part=lines.filter(([mode])=>Boolean(mode)===short)
 let end=0
 const blocks=part.map(([,a,b,words],i)=>{
  assert(a>=end&&a<b&&b<=length(short)&&words.trim())
  end=b
  return [i+1,time(a)+' --> '+time(b),words].join('\n')
 })
 const name='PITIO-Trailer'+(short?'-verticale':'')+'.it.srt'
 await writeFile(join(out,name),blocks.join('\n\n')+'\n','utf8')
 console.log(name,blocks.length,'sottotitoli')
}
const name='PITIO-Clienti.it.srt'
try{
 const original=await readFile(join(out,'film-clienti',name),'utf8')
 assert.equal(original.trim().split(/\r?\n\r?\n/).length,7)
 await writeFile(join(out,name),original)
 console.log(name,7,'sottotitoli')
}catch(e){
 if(e.code!=='ENOENT')throw e
 console.log('Per le scene in piazza, il file SRT viene prodotto dal montaggio di PITIO-Clienti.')
}
