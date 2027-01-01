// A single atomic localStorage write per edit. Store only changed records against
// the current published snapshot. A full fallback keeps a stale draft recoverable.
const keys=['objects','doors','fixtures','rooms','zones','portals']
export function delta(before,after){
 const patch={}
 // Clearing the final slider removes the whole group from the editor.
 // A missing patch would inherit the published weather on next open.
 if(before.weather&&!after.weather)patch.weather=null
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
 // Cache only the static portion of consecutive paint edits. Keep the same
 // on-disk JSON and one synchronous atomic patch write per completed stroke.
 let prior
 return {
  read(){
   const rec=JSON.parse(localStorage.getItem(key))
   if(!rec)return
   const base=JSON.parse(localStorage.getItem(key+'/'+rec.revision))
   if(!base)throw Error('Missing local draft base')
   return {revision:rec.revision,map:restore(base,rec.patch),base}
  },
  save(base,revision,map,painted=false){
   const k=key+'/'+revision
   if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(base))
   let json
   if(painted){
    const {terrain,...after}=map,{terrain:old,...before}=base
    const {layers,...fixed}=terrain
    const fields=Object.keys(terrain)
    if(!prior||prior.fields.length!==fields.length||fields.some((k,i)=>prior.fields[i]!==k||prior.fixed[k]!==fixed[k])){
     // Preserve property order for consumers comparing serialized snapshots.
     const index=fields.indexOf('layers')
     const part=ks=>JSON.stringify(Object.fromEntries(ks.map(k=>[k,fixed[k]]))).slice(1,-1)
     const left=part(fields.slice(0,index)),right=part(fields.slice(index+1))
     prior={fixed,fields,left:left?left+',':'',right:right?','+right:''}
    }
    const patch=JSON.stringify(delta(before,after))
    const soil='{'+prior.left+'"layers":'+JSON.stringify(layers)+prior.right+'}'
    json='{"revision":'+JSON.stringify(revision)+',"patch":'+patch.slice(0,-1)+(patch==='{}'?'':',')+'"terrain":'+soil+'}}'
   }else{
    prior=null
    json=JSON.stringify({revision,patch:delta(base,map)})
   }
   localStorage.setItem(key,json)
   return new Blob([json]).size
  },
  clear(){
   prior=null
   const rec=JSON.parse(localStorage.getItem(key))
   localStorage.removeItem(key)
   if(rec)localStorage.removeItem(key+'/'+rec.revision)
  }
 }
}
