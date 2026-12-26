import {test} from 'node:test'
import assert from 'node:assert/strict'
import {audioBank} from '../src/banks.js'

function pageForTest(t){
  t.mock.timers.enable({apis:['setTimeout']})
  const page=new EventTarget()
  page.document=new EventTarget()
  page.navigator={onLine:true}
  return page
}

test('il banco riusa lo stesso caricamento anche durante la decodifica', async t=>{
  const page=pageForTest(t)
  let calls=0,resolve
  const get=audioBank(()=>{calls++;return new Promise(done=>{resolve=done})},page)
  const pending=get()
  await Promise.resolve()
  for(let n=0;n<200;n++)assert.equal(get(),pending)
  page.dispatchEvent(new Event('online'))
  page.document.dispatchEvent(new Event('visibilitychange'))
  t.mock.timers.tick(100000)
  resolve('pronto')
  assert.equal(await get(),'pronto')
  assert.equal(calls,1)
})

test('recupera senza interazione dopo un errore temporaneo, poi tace',async t=>{
  const page=pageForTest(t)
  let calls=0
  const get=audioBank(async()=>{if(++calls===1)throw Error('interruzione');return 24},page)
  await get()
  t.mock.timers.tick(2000)
  assert.equal(await get(),24)
  for(const name of ['online','pageshow'])page.dispatchEvent(new Event(name))
  page.document.dispatchEvent(new Event('visibilitychange'))
  t.mock.timers.tick(80000)
  assert.equal(await get(),24)
  assert.equal(calls,2)
})

test('la prima richiesta può usare la copia offline, poi attende rete e primo piano',async t=>{
  const page=pageForTest(t)
  page.navigator.onLine=false
  let calls=0
  const get=audioBank(async()=>{if(++calls===1)throw Error('offline');return 'musica'},page)
  await get()
  t.mock.timers.tick(30000)
  assert.equal(calls,1)
  page.document.hidden=true
  page.navigator.onLine=true
  page.dispatchEvent(new Event('online'))
  await get()
  assert.equal(calls,1)
  page.document.hidden=false
  page.document.dispatchEvent(new Event('visibilitychange'))
  page.dispatchEvent(new Event('online'))
  assert.equal(await get(),'musica')
  assert.equal(calls,2)
})

test('un MP3 assente non viene richiesto ad ogni fotogramma, si può riattivare dopo i tentativi',async t=>{
  const page=pageForTest(t)
  let calls=0,broken=true
  const get=audioBank(async()=>{calls++;if(broken)throw Error('503');return 'suoni'},page)
  await get()
  for(let n=0;n<80;n++){
    t.mock.timers.tick(30000)
    await get()
  }
  assert.ok(calls>1&&calls<=5)
  const before=calls
  broken=false
  page.dispatchEvent(new Event('online'))
  assert.equal(await get(),'suoni')
  assert.equal(calls,before+1)
})
