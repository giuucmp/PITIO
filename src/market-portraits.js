// Le miniature provengono dai personaggi Blender. Per rigenerarle vedi
// art/filmato/clienti-rubrica.mjs. Le sei icone sono nella copia offline.
const portraits=Array.from({length:6},(_,i)=>
 '<svg class="fumPortrait" width="56" height="56" viewBox="0 0 64 64" aria-hidden="true">'+
 '<image width="64" height="64" href="/art/ospite-'+i+'.webp" preserveAspectRatio="xMidYMid slice"/></svg>')
export const marketPortrait=id=>/^b[0-5]$/.test(id)?portraits[Number(id[1])]:''
