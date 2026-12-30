import {hasWinter} from './catalog.mjs'
// Palette state is separate from the selected scene object and the single-face brush.
import {uid} from './paths.mjs'
export const finishes=[
 {key:'house',name:'House Wall',tags:'timber plaster original default restore'},
 {key:'stone',name:'Stone Wall',tags:'masonry block stone brick grey sandstone lintel quoin'},
 {key:'log',name:'Log Wall',tags:'wood logs timber horizontal brown'}
]
export const floors=[
 {key:'plank',name:'Oak planks',tags:'floor timber tavern wood boards'},
 {key:'flagstone',name:'Flagstone',tags:'floor dungeon stone paving rock slate'},
 {key:'tile',name:'Clay tile',tags:'floor terracotta inlay patterned tile'}
]
const covers=[
 {key:'pantile',name:'Pantile',tags:'roof terracotta clay red curved'},
 {key:'slate',name:'Slate',tags:'roof grey blue stone shingle'},
 {key:'cedar',name:'Cedar',tags:'roof shake wood brown timber'},
 {key:'thatch',name:'Thatch',tags:'straw thatched reed farmhouse yellow'},
 {key:'copper',name:'Copper',tags:'roof metal verdigris green seam patina'}
]
export const grounds=[
 {key:'grass',name:'Meadow',tags:'grass green nature ground forest'},
 {key:'earth',name:'Earth',tags:'soil dirt track brown path'},
 {key:'gravel',name:'Cobbles',tags:'stone pebbles gravel cobblestone'}
]
export const paintGrounds=[...grounds,
 {key:'heath',name:'Dry heath',tags:'dry grass moor scrub heathland'},
 {key:'shale',name:'Shale',tags:'scree loose rock stone slate'}
]
export function dressWall(o,key){
 if(key==='house')return o
 o.sections=Array.from({length:(o.knots??o.points).length-(o.closed?0:1)},()=>({id:uid(),front:key,back:key}))
 return o
}
const snowNames={grass:'Snow',earth:'Frozen earth',gravel:'Packed snow',heath:'Frozen clay',shale:'Dark shale'}
export function terrainTiles(w){
 const list=w.v.terrainPaint?paintGrounds:grounds
 return w.m.terrain?.biome==='krezk'?list.map(f=>({...f,name:snowNames[f.key],tags:'winter krezk '+f.tags,winter:true})):list
}
export function swatch(key,winter=false){
 const src=foundry.utils.getRoute((winter?'modules/kars-strahd-environments/surfaces/krezk/':'modules/kars-scene-editor/Core/surfaces/')+key+'.png')
 return '<img class="kw-surface" alt="" src="'+src+'">'
}
export function materialTiles(w,{btn},entries=finishes,group='face'){
 if(group.startsWith('roof')&&!(w.v.roofSurfaces>=5))entries=entries.filter(f=>!['thatch','copper'].includes(f.key))
 const slab=group==='slab'
 const selected=group==='paint'?w.paintKey:group==='roofSelection'?w.sel?.roof?.surface??'pantile':
  group==='roof'?w.roofKey:slab?w.sel?.surface??(w.sel?.tint!=null?null:'plank'):
  group==='ground'?w.m.terrain?.surface??(w.m.terrain?'grass':w.terrainKey):
  group==='floor'?w.floorKey:group==='wall'?w.wallKey:w.finishKey
 return '<div class="kw-tiles kw-finishes">'+entries.map(f=>btn(swatch(f.key,f.winter)+'<span>'+f.name+'</span>',()=>{
  const key=f.key
  w.catalogOpen=false
  if(group==='paint')w.paintKey=key
  else if(group==='face'){
   w.finishKey=key
   if(w.tool!=='Material')return w.choose('Walls','Material')
  }else if(group==='roofSelection'){
   if(selected!==key)return w.edit(m=>{m.objects.find(o=>o.id===w.id).roof.surface=key})
  }else if(slab){
   if(selected!==key)return w.edit(m=>{m.objects.find(o=>o.id===w.id).surface=key})
  }else if(group==='ground'){
   w.terrainKey=key;w.replaceTerrain=false
   if(w.tool!=='Terrain')w.choose('Terrain','Terrain')
   if(w.m.terrain&&selected!==key)return w.edit(m=>{m.terrain.surface=key})
  }else{
   if(group==='roof'){
    w.roofKey=key
    if(w.category!=='Roofs')return w.choose('Roofs','Gable')
   }else if(group==='floor'){
    w.floorKey=key
    if(!['Floor','Foundation'].includes(w.tool))return w.choose('Floors','Floor')
   }else{
    w.wallKey=key
    if(w.tool!=='Wall')return w.choose('Walls','Wall')
   }
   if(w.drawing)w.showGhost()
  }
  w.render()
 },selected===f.key).replace('<button ','<button aria-pressed="'+(selected===f.key)+'" data-material="'+f.key+'" ')).join('')+'</div>'
}

export function roofTiles(w){
 if(!(w.v.roofSurfaces>=5))return covers.slice(0,3)
 return w.v.roofSurfaces>=6&&hasWinter()?[...covers,{key:'frost',winter:true,name:'Frost slate',tags:'snow slate winter cabin'}]:covers
}
