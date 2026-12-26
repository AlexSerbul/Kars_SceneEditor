import {upgradeFixture} from './catalog.mjs'
import {uid,check} from './paths.mjs'
import {find} from './model.mjs'

// Keep catalog data in the GM profile. Published instances are ordinary
// fixtures with independent IDs and never refer back to the catalog.
const key=()=>['kars.prefabs.v1',game.world.id,game.user.id].join('/')
export function library(){
 const items=JSON.parse(localStorage.getItem(key())??'[]')
 check(Array.isArray(items),'Invalid prefab catalog')
 for(const p of items)if(Array.isArray(p?.parts))for(const part of p.parts)if(part)upgradeFixture(part)
 return items
}
export function forget(id){
 localStorage.setItem(key(),JSON.stringify(library().filter(p=>p.id!==id)))
}
export function capture(m,id,name){
 const root=find(m,id)
 check(root?.mount&&root.bundle,'Group props before saving a prefab')
 check(name.trim()&&name.length<=64,'Enter a prefab name up to 64 characters')
 const origin=root.mount.center
 const members=[root,...m.fixtures.filter(f=>f!==root&&f.bundle===root.bundle)]
 check(members.length>=2,'Choose a group with at least two parts')
 const parts=members.map(f=>{
  check(f.mount&&!f.rail,'Use free props or lights for a group')
  const {id,bundle,host,local,...config}=structuredClone(f)
  const c=config.mount.center
  config.mount.center={x:c.x-origin.x,y:c.y-origin.y,z:c.z-origin.z}
  return upgradeFixture(config)
 })
 return {id:uid(),version:1,name:name.trim(),parts}
}
export function remember(preset){
 const items=library()
 check(!items.some(p=>p.name.toLowerCase()===preset.name.toLowerCase()),'Choose a new name or remove the previous preset')
 localStorage.setItem(key(),JSON.stringify([preset,...items]))
}
export function instantiate(m,preset,origin,angle=0,scale=1,host){
 check(preset?.version===1&&preset.parts.length>=2,'Missing or incompatible group')
 check(Number.isFinite(angle)&&scale>0&&scale<=25,'Check group rotation and scale')
 const bundle=uid(),c=Math.cos(angle),s=Math.sin(angle)
 const parts=preset.parts.map(source=>{
  const f=upgradeFixture(structuredClone(source)),p=f.mount.center
  f.id=uid();f.bundle=bundle
  if(host)f.host=host
  f.mount.center={x:origin.x+scale*(p.x*c-p.z*s),y:origin.y+scale*p.y,z:origin.z+scale*(p.x*s+p.z*c)}
  f.mount.heading+=angle;f.mount.scale*=scale;f.scale=f.mount.scale
  return f
 })
 m.fixtures.push(...parts)
 return parts[0]
}
