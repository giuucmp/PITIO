// Una richiesta alla volta per banco, compresa la decodifica Web Audio.
// Anche offline il primo tentativo può riuscire grazie al service worker.
// Dopo un errore il gioco prosegue. Una scheda in background aspetta di
// tornare visibile e una connessione assente aspetta il ritorno della rete.
export function audioBank(decode,page=globalThis){
  const waits=[850,3200,12000]
  let pending,timer,attempt=0,waiting=false
  function retry(){
    if(!waiting||page.document?.hidden||page.navigator?.onLine===false)return
    waiting=false
    clearTimeout(timer)
    page.removeEventListener('online',retry)
    page.removeEventListener('pageshow',retry)
    page.document?.removeEventListener('visibilitychange',retry)
    pending=null
    load()
  }
  function load(){
    if(pending)return pending
    pending=Promise.resolve().then(decode).catch(()=>{
      if(!page.addEventListener){pending=null;return}
      waiting=true
      page.addEventListener('online',retry)
      page.addEventListener('pageshow',retry)
      page.document?.addEventListener('visibilitychange',retry)
      if(attempt<waits.length)timer=setTimeout(retry,waits[attempt++])
    })
    return pending
  }
  return load
}

export async function bankFile(path){
  const response=await fetch(path)
  if(!response.ok)throw Error('Banco audio HTTP '+response.status)
  return response
}
