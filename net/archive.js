import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto'

// Il browser conserva una ricevuta del solo checkpoint di simulazione.
// Posti, codici stanza, chiavi di rientro e connessioni non ne fanno parte.
export function createArchive(secret=process.env.PITIO_CHECKPOINT_KEY||randomBytes(32)){
 const sign=s=>createHmac('sha256',secret).update('pitio/coop/v1.').update(s).digest('base64url')
 return {
  seal(save){
   const data=Buffer.from(JSON.stringify(save)).toString('base64url')
   return sign(data)+'.'+data
  },
  open(record){
   if(typeof record!=='string'||record.length>23000||record[43]!=='.')return null
   const signature=Buffer.from(record.slice(0,43))
   const data=record.slice(44)
   if(signature.length!==43||!timingSafeEqual(signature,Buffer.from(sign(data))))return null
   try{return JSON.parse(Buffer.from(data,'base64url').toString('utf8'))}
   catch{return null}
  },
 }
}
