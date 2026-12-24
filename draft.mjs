// A single atomic localStorage write per edit. Store only changed records against
// the current published snapshot. A full fallback keeps a stale draft recoverable.
const keys=['objects','doors','fixtures','rooms','zones','portals']
export function delta(before,after){
 const patch={}
 for(const k of Object.keys(after)){
  if(JSON.stringify(before[k])===JSON.stringify(after[k]))continue
  if(!keys.includes(k)){patch[k]=after[k];continue}
  const prior=new Map((before[k]??[]).map(o=>[o.id,JSON.stringify(o)]))
  patch[k]=after[k].map(o=>prior.get(o.id)===JSON.stringify(o)?o.id:o)
 }
 return patch
}
export function restore(before,patch){
 const result={...before,...patch}
 for(const k of keys)if(patch[k]){
  const prior=new Map((before[k]??[]).map(o=>[o.id,o]))
  result[k]=patch[k].map(o=>typeof o==='string'?prior.get(o):o)
 }
 return result
}
export function storage(scene){
 const key=['kars-m2',game.world.id,game.user.id,scene.id].join('/')
 return {
  read(){
   const rec=JSON.parse(localStorage.getItem(key))
   if(!rec)return
   const base=JSON.parse(localStorage.getItem(key+'/'+rec.revision))
   if(!base)throw Error('Missing local draft base')
   return {revision:rec.revision,map:restore(base,rec.patch),base}
  },
  save(base,revision,map){
   const k=key+'/'+revision
   if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(base))
   const json=JSON.stringify({revision,patch:delta(base,map)})
   localStorage.setItem(key,json)
   return new Blob([json]).size
  },
  clear(){
   const rec=JSON.parse(localStorage.getItem(key))
   localStorage.removeItem(key)
   if(rec)localStorage.removeItem(key+'/'+rec.revision)
  }
 }
}
