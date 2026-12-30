import {zones} from './zones.mjs'
import {catalog as props} from './core-index.mjs'
// Palette aliases offer full-size new pieces. Fitted columns remain placement modes.
export const replacements=new Map([['Table','Trestle table'],['Chair','Spindle chair'],['Bed','Wool blanket bed'],['Chest','Dowry chest'],['Shelf','Scholars bookcase'],['Torch','Torch bracket']])
export const paletteName=name=>replacements.get(name)??name
export const fitted=new Map([['Round pillar','Court column'],['Square pillar','Square column']])
const aliases=new Map([...replacements,...fitted])
export const legacyName=f=>aliases.get(f.legacyAsset)===f.asset&&aliases.has(f.legacyAsset)?f.legacyAsset:null
// Native fitted props already use their final Core name. Keep them out of the legacy aliases.
for(const o of props.values())if(o.tags.includes('auto-fit'))fitted.set(o.label,o.label)
// Only normalize a private copy of a fixture. No writes to scene or prefab storage on read.
export function upgradeFixture(f){
 const name=aliases.get(f.asset)
 if(name&&f.mount&&!f.rail){
  f.legacyAsset=f.asset
  f.asset=name
 }
 return f
}
const catalog={
 Table:'Furniture tables dining desk',Chair:'Furniture chairs seats seating',Bed:'Furniture beds sleeping',
 Chest:'Furniture chests boxes storage',Shelf:'Furniture shelves bookshelf bookcase storage',
 Torch:'Fittings torches lights lighting wall','Dining set':'Furniture tables dining chairs group',
 'Round pillar':'Pillar pillars columns supports round circular','Square pillar':'Pillar pillars columns supports square',
 Railing:'Fittings railings rails banisters stairs balcony',Light:'Fittings lights lamps lighting'
}
for(const o of props.values())catalog[o.label]=[o.category[0].toUpperCase()+o.category.slice(1),o.mount,...o.tags].join(' ')
for(const o of props.values())if(o.tags.includes('bush'))catalog[o.label]='Bushes forest shrub shrubs foliage '+catalog[o.label]
for(const [old,name] of replacements){
 if(!Object.hasOwn(catalog,name))throw Error('Missing Core prop '+name)
 catalog[name]+=' '+old+' '+catalog[old]
 delete catalog[old]
}
export function matches(query=''){
 const terms=query.trim().toLowerCase().split(/[\s#]+/).filter(Boolean)
 return Object.keys(catalog).filter(name=>{
  const tags=('Core '+name+' '+catalog[name]).toLowerCase().split(' ')
  return terms.every(term=>tags.some(tag=>tag.startsWith(term)))
 }).concat(extras.filter(e=>terms.every(term=>e.tags.some(tag=>tag.startsWith(term)))).map(e=>e.name))
}
const glyphs=['utensils','circle','square','grip-lines-vertical','lightbulb']
const entries=Object.entries(catalog).flatMap(([name,words],i)=>{
 const type=words.split(' ')[0],arch=type==='Openings'
 return (arch?[false,true]:[false]).map(arched=>{
  const tags=['Core',name,...words.split(' ').filter(t=>!arch||!['arched','square'].includes(t)),...(arch?[arched?'Arched':'Square']:[])]
  return {name,type,arched,label:fitted.has(name)?fitted.get(name)+' · Auto-fit':(arched?'Arched ':'')+name,icon:glyphs[i]??'cube',tags:tags.join(' ').toLowerCase().split(' ')}
 })
})
const extras=[]
export const assetLabel=id=>props.get(id)?.label??id
export const hasWinter=()=>extras.some(e=>e.type==='Krezk')
export async function refreshEnvironments(api){
 const rows=await api.environmentProps?.()??[]
 for(const e of extras){props.delete(e.name);zones.delete(e.name)}
 extras.length=0
 for(const o of rows){
  if(!/^kars-strahd-environments:object-[a-z0-9-]+$/.test(o.id)||props.has(o.id))continue
  const type=o.location??(o.tags.includes('winery')?'Winery':o.tags.includes('krezk')?'Krezk':'Yester Hill')
  props.set(o.id,o)
  zones.set(o.id,o.channels.map(c=>[c.id,c.label??c.id,parseInt(c.defaultColor.slice(1),16)]))
  const tags=['Curse of Strahd',type,o.label,o.category,o.mount,...o.tags].join(' ').toLowerCase().split(/\s+/)
  extras.push({name:o.id,label:o.label,type,pack:'Curse of Strahd',tags,icon:'cube',arched:false})
 }
}
export function libraryView(query='',locked=[],byTag=true,alpha=false){
 const terms=query.toLowerCase().split(/[\s,#]+/).filter(Boolean)
 const pool=entries.concat(extras).filter(e=>locked.every(t=>e.tags.includes(t)))
 const results=pool.filter(e=>terms.every(t=>e.tags.some(k=>k.includes(t))))
 const suggestion=terms.length===1?[...new Set(pool.flatMap(e=>e.tags))].filter(t=>t.startsWith(terms[0])&&!locked.includes(t)).sort((a,b)=>a.length-b.length)[0]:null
 const groups=new Map()
 for(const e of results.sort((a,b)=>(alpha?0:a.type.localeCompare(b.type))||a.label.localeCompare(b.label))){
  const k=byTag?e.type:e.pack??'Core'
  if(!groups.has(k))groups.set(k,[])
  groups.get(k).push(e)
 }
 return {groups,suggestion,results}
}
export function pickAsset(w,name,arched=/arch/i.test(w.query??'')){
 name=paletteName(name)
 w.catalogOpen=false
 if(name==='Railing')return w.choose('Stairs','Rail')
 if(name==='Light')return w.choose('Objects','Light')
 if(['Doorway','Window','Single door','Big doorway'].includes(name)){
  w.choose('Walls',name==='Window'?'Window':'Door')
  Object.assign(w,{width:name==='Big doorway'?10:name==='Window'?3.5:5,leaf:name==='Single door',double:false,arch:arched})
  return w.render?.()
 }
 w.asset=name;w.render()
}
