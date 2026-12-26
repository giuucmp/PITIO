// Esporta nel formato intermedio GLB le stesse geometrie di P.I.T.I.O,
// raggruppate per fabbricato prima dell'unione eseguita sul telefono.
// npm run dev -- --port 5194 --strictPort
// node art/piazza/esporta.mjs /tmp/pitio-piazza
import {chromium} from 'playwright-core'
import {appendFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {views} from '../../src/piazza-views.js'

const url='http://127.0.0.1:5194/'
const dir=process.argv[2]||'output/edifici'
const file=join(dir,'Brignone.glb')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>P.I.T.I.O · Esportazione</title>'}))
 // Solo nella scheda locale di esportazione rendiamo accessibili le fasi
 // intermedie. Né la pagina di gioco né la build di produzione cambiano.
 for(const [module,names] of [['architecture','pavement,weather,lettering,sign,finishDecals,bake,prop'],['piazza','streets,north,west,east,south,outskirts,furniture']]){
  await page.route(new RegExp('/src/'+module+'[.]js(?:[?].*)?$'),async route=>{
   const response=await route.fetch()
   const body=(await response.text())+'\nexport {'+names+'}\n'
   await route.fulfill({response,body})
  })
 }
 await page.goto(url)
 await writeFile(file,Buffer.alloc(0))
 await page.exposeFunction('savePart',s=>appendFile(file,Buffer.from(s,'base64')))
 const result=await page.evaluate(async()=>{
  const {T,loadModels,levels}=await import('/tests/view.js')
  const {pavement,weather,lettering,sign,finishDecals,bake,prop}=await import('/src/architecture.js')
  const {streets,north,west,east,south,outskirts,furniture}=await import('/src/piazza.js')
  const {BUS_STOP}=await import('/src/bus.js')
  const {GLTFExporter}=await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js')
  const font=new FontFace('Barlow Condensed','url(/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2)',{weight:'700'})
  document.fonts.add(font)
  await Promise.all([loadModels(),font.load()])
  const square=levels[3],out=new T.Scene(),mats=new Map(),index=[]
  const titles={brignone:'Fontana Cascella',dattilifera:'Palma',sedile:'Seduta',yucca:'Yucca',
   panca:'Panca',oleandro:'Oleandro',familiare:'Familiare',berlina:'Berlina',motorino:'Motorino',
   alberoViale:'Albero del viale',cipresso:'Cipresso',bus:'Autobus'}
  let triangles=0,n=0
  function save(m,layer,name,ref){
   const mat=m.material,key=[mat.map?.uuid,mat.vertexColors,mat.color.getHex(),mat.isMeshBasicMaterial].join(':')
   if(!mats.has(key)){
    const standard=new T.MeshStandardMaterial({color:mat.color.clone(),vertexColors:mat.vertexColors,map:mat.map||null,
     roughness:.84,metalness:0,side:T.DoubleSide})
    if(mat.isMeshBasicMaterial){
     standard.emissive.copy(mat.color)
     standard.emissiveIntensity=.32
    }
    standard.name='Superficie '+(mats.size+1)
    if(standard.map)standard.map.name=standard.name
    mats.set(key,standard)
   }
   m.material=mats.get(key)
   const geo=m.geometry
   // I buffer mobili compatti hanno normali a 8 bit. Per l'editor
   // scriviamo i valori normalizzati evitando una seconda quantizzazione.
   for(const [k,a] of Object.entries(geo.attributes)){
    if(!a.normalized)continue
    const values=new Float32Array(a.count*a.itemSize)
    for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)values[i*a.itemSize+j]=a.getComponent(i,j)
    geo.setAttribute(k,new T.BufferAttribute(values,a.itemSize))
   }
   m.name='M'+String(++n).padStart(3,'0')+' '+name
   const tris=(geo.index?.count||geo.attributes.position.count)/3
   triangles+=tris
   index.push({object:m.name,layer,name,ref,tris})
   out.add(m)
  }
  function meshGroup(root,layer,name,ref){
   weather(bake(root),3)
   for(const o of [...root.children]){
    if(o.isMesh)save(o,layer,name,ref)
   }
  }
  function stage(layer,build,buildings=false){
   const group=new T.Group()
   build(group)
   lettering(group)
   finishDecals(group)
   let number=0
   for(const piece of [...group.children]){
    if(!piece.name&&!piece.isGroup)continue
    if(!piece.children.length&&!piece.isMesh)continue
    const name=titles[piece.name]||(buildings?'Edificio '+String(++number).padStart(2,'0'):'Arredo')
    const root=new T.Group()
    root.add(piece)
    meshGroup(root,layer,name,layer+'_'+name+'_'+n)
   }
   for(const o of [...group.children]){
    if(!o.isMesh||!o.material.map)continue
    save(o,layer,'Dettagli e insegne',layer+'_insegne')
   }
   meshGroup(group,layer,buildings?'Alzati e terrazze':'Arredi e finiture',layer+'_base')
  }
  save(pavement(3,square),'01 Piazza','Lastricato','base')
  stage('02 Fontana e arredi',g=>furniture(g,square,sign))
  stage('03 Capolinea',g=>north(g,sign),true)
  stage('04 Via Lincoln',west,true)
  stage('05 Via Vittorio Emanuele',east,true)
  stage('06 Via Roma e Municipio',south,true)
  stage('07 Isolati esterni',outskirts,true)
  stage('08 Strade e veicoli',g=>streets(g,square))
  stage('09 Autobus',g=>prop(g,'bus',BUS_STOP.x,-.169,BUS_STOP.z))
  const buffer=await new GLTFExporter().parseAsync(out,{binary:true,onlyVisible:true})
  const bytes=new Uint8Array(buffer)
  for(let off=0;off<bytes.length;off+=49152){
   await window.savePart(btoa(String.fromCharCode(...bytes.subarray(off,off+49152))))
  }
  return {index,triangles,materials:mats.size,bytes:bytes.length}
 })
 if(errors.length)throw Error(errors.join('\n'))
 const {index,...stats}=result
 await writeFile(join(dir,'scena.json'),JSON.stringify({views,index,...stats},null,2))
 console.log('Piazza Brignone',index.length,'mesh',stats)
}finally{
 await browser.close()
}
