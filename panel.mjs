import {balconyOptions,createBalcony} from './balcony.mjs'
import {cellarOptions,createCellar} from './cellar.mjs'
import {changeBreach,seed} from './breaches.mjs'
import {assetLabel,hasWinter} from './catalog.mjs'
import {routes} from './roads.mjs'
import {upperStory} from './hierarchy.mjs'
import {legacyName} from './catalog.mjs'
import {setOverhang} from './foundation.mjs'
import {seams} from './divisions.mjs'
import {zones} from './zones.mjs'
import {colorButton} from './colors.mjs'
import {feet,treeOf,placeHeight} from './trees.mjs'
import {terrainTiles,finishes,materialTiles,floors,grounds,paintGrounds,roofTiles} from './materials.mjs'
import {applySection,splitSection} from './cliffs.mjs'
import {workspace,props} from './workspace.mjs'
import {sculpt,grade,brushes,radialBrush,maxStrength,bake,changeSamples,maxGrade} from './landscape.mjs'
import {library,capture,remember,forget} from './prefabs.mjs'
import {tools} from './workbench.mjs'
import {all,find,pos,remove,transform,joinRails} from './model.mjs'
import {detect,usableRoom} from './spaces.mjs'
import {check,uid,smooth,reshape,runs} from './paths.mjs'
const clean=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
// Keep the hierarchy mounted across edits. Its buttons use delegated
// handlers, so exact markup equality also checks the action indices.
function updatePanel(el,html,rows){
 const old=el.querySelector('.kw-list')
 if(!old){
  el.innerHTML=html
  const list=el.querySelector('.kw-list')
  if(list){list.innerHTML=rows;list.rowMarkup=rows}
  return
 }
 const template=document.createElement('template')
 template.innerHTML=html
 const list=template.content.querySelector('.kw-list')
 if(!list){el.replaceChildren(template.content);return}
 // Only replace siblings around the persistent scroll region. Rebuild
 // editable floor forms even if the user only changed an input value.
 if(old.rowMarkup!==rows||old.querySelector('input')){
  old.innerHTML=rows;old.rowMarkup=rows
 }
 let current=old,next=list
 while(current!==el){
  while(current.previousSibling)current.previousSibling.remove()
  while(current.nextSibling)current.nextSibling.remove()
  const parent=next.parentNode
  while(next.previousSibling)current.parentNode.prepend(next.previousSibling)
  while(next.nextSibling)current.parentNode.append(next.nextSibling)
  current=current.parentNode;next=parent
 }
}
export function panel(w){
 const priorCatalog=w.el.querySelector('.kw-results-scroll')
 if(priorCatalog)w.libraryScroll=priorCatalog.scrollTop
 const {el,m,sel:o,tool:t,category:cat}=w,scroll=el.querySelector('.kw-scroll')?.scrollTop??0
 const expanded=new Set([...el.querySelectorAll('details[data-fold][open]')].map(d=>d.dataset.fold))
 const actions=[]
 const action=fn=>actions.push(fn)-1
 const icons={Play:'play',Undo:'rotate-left',Redo:'rotate-right',Publish:'check',Edit:'pen',Delete:'trash-can',Grid:'border-all',Center:'crosshairs',Confirm:'check'}
 const icon=name=>'<i aria-hidden="true" class="fa-solid fa-'+name+'"></i>'
 const btn=(label,fn,on=false)=>'<button type="button" class="'+(on?(['Publish','Confirm'].includes(label)?'on kw-primary':'on'):'')+'" data-go="'+action(fn)+'">'+(icons[label]?icon(icons[label]):'')+label+'</button>'
 const fold=(name,content)=>'<details data-fold="'+clean(name)+'" '+(expanded.has(name)?'open':'')+'><summary>'+clean(name)+'</summary><div class="kw-fold">'+content+'</div></details>'
 const row=(...items)=>'<div class="row">'+items.join('')+'</div>'
 const field=(name,value,fn,type='number')=>'<label>'+name+'<input type="'+type+'" step="any" value="'+clean(value)+'" data-set="'+action(e=>fn(type==='number'?Number(e.value):e.value))+'"></label>'
 const overhang=(ft,set)=>field('Overhang (in)',Number(((ft??0)*12).toFixed(6)),inches=>{
  if(!Number.isFinite(inches)||inches<0||inches>360){w.render();w.note('Use an overhang of 0–360 inches');return}
  set(inches/12)
 }).replace('step="any"','min="0" max="360" step="1"')
 const num=(label,key)=>{
  const pose=w.tool==='Prop'&&(key==='scale'||key==='rotation')
  const input=field(label,w[key],v=>{w[key]=v;pose?w.updatePlacement(key):w.render()})
  return pose?input.replace('<input ','<input data-pose="'+key+'" '):input
 }
 const select=(items,current,fn)=>'<select data-set="'+action(e=>fn(e.value))+'">'+items.map(a=>{
  const [value,label]=Array.isArray(a)?a:[a,a]
  return '<option value="'+clean(value)+'" '+(value===current?'selected':'')+'>'+clean(label)+'</option>'
 }).join('')+'</select>'
 const toggle=(label,key)=>btn(label,()=>{w[key]=!w[key];w.render()},w[key]).replace('<button ','<button aria-pressed="'+!!w[key]+'" ')
 const edit=fn=>w.edit(next=>fn(find(next,w.id),next))
 const prop=(name,key,type='number')=>field(name,o[key],v=>edit(a=>{a[key]=v;if(a.stairs)a.authored=true}),type)
 const stylePicker=(style,apply)=>'<div class="kw-title">Stair construction</div>'+
  row(btn('Solid stone',()=>apply('stone'),style==='stone'),btn('Wood beams',()=>apply('wood'),style==='wood'))+
  '<small>'+(style==='stone'?'Solid masonry to the base.':style==='wood'?'Open timber treads on paired supports.':'Existing stairs · choose a model to change them.')+'</small>'
 const hints={Weather:'Weather affects outdoor areas only.',
  Entry:'Click a foundation edge to attach entry stairs. Esc returns to Select.',
  Divide:'Click twice to split across the floor. Confirm or cancel the preview.',
  Material:'Click one face · Shift-click to quick paint a room or exterior.',
  Prop:'Choose from Library or search. Click a surface to place.',Cut:'Select a base floor, then draw the area to remove.',
  Draw:'Click points · Drag to adjust · Enter to preview · Alt skips snapping',Reshape:'Select a road and drag a control point.',
  Select:'Click an item. Shift or Ctrl-click to add or remove.',Move:'Drag a handle to move, rotate or scale.',Insert:'Click an edge to add a vertex.',Curve:'Click beside an edge to bend it.',
  Breach:'Click near a wall at the current base. Height continues through aligned walls above.',Door:'Click a wall at the current base height.',Window:'Click a wall to place a window.',Rail:w.singleEdge?'Click a slab edge, cut rim or stair.':'Trace a floor edge, stair side or opening. Esc cancels.',
  Stairs:'Click the foot and top. Ctrl + wheel adjusts rise.',Prop:'Click to place.',Light:'Click to place a light above the work plane.',
  Section:'Click a cliff to inspect and edit the connected section.',Samples:'Shift-click to add or remove samples. Choose 1 ft for fine adjustments.',Sample:'Click a surface to set Base. Shift-click a stair through its upper slab.',Groups:'Select a saved group and click to place it.',Portal:w.polygon?'Set Base for each point. Enter finishes.':'Click the two bottom corners.'
 }
 const hint=w.pending?'Review the preview. Confirm applies one edit. Esc cancels.':hints[t]??(brushes.includes(t)?'Drag to paint. Release to apply. Esc cancels.':t==='Road'?'Set Height before each point. Radius is half the road width.':t==='Breakline'?'Draw a path with separate left and right heights.':cat==='Terrain'?'Click the map to apply the selected tool.':w.mode==='Rect'?'Click opposite corners to draw a rectangle.':w.mode==='Circle'?'Click the center, then set the radius.':'Click corners. Enter to finish.')
 const kit={field,btn,icon,clean,row,select,num,toggle,tools,action}
 const layout=workspace(w,kit)
 const {top,rail,head,modes,docks,actions:quick,bottom}=layout
 const oldList=el.querySelector('.kw-list')?.scrollTop??0
 let dialog='',html=''
 const size=w.bounds
 html+='<details class="kw-map" '+(w.mapOpen!==false?'open':'')+'><summary>Scene · '+Number(size.width.toFixed(2))+' × '+Number(size.height.toFixed(2))+' ft'+'</summary>'
 html+='<div class="row"><label>Width <input type="number" step="5" data-width value="'+size.width+'"></label><label>Depth <input type="number" step="5" data-height value="'+size.height+'"></label></div>'
 html+=row(btn('Extend grid',()=>w.resize(el.querySelector('[data-width]').valueAsNumber,el.querySelector('[data-height]').valueAsNumber)),btn('+ 20 ft',()=>w.resize(size.width+20,size.height+20)))
 html+='<small>Feet · Grows around the center on Publish. Existing terrain stays in place.</small>'
 const sceneSettings=html+'</details>'
 html=''
 if(cat==='Weather'){
  for(const key of w.v.weather>=3?['mist','rain','mud']:w.v.weather>=2?['mist','rain']:['mist']){
   const name=key==='mud'?'Mud & puddles':key==='rain'?'Outdoor rain':'Outdoor mist'
   const percent=Math.round(100*(m.weather?.[key]??0))
   const commit=action(input=>{
    const amount=input.valueAsNumber/100
    if(amount===(m.weather?.[key]??0))return
    w.edit(n=>{
     const weather={...n.weather,[key]:amount}
     if(!amount)delete weather[key]
     if(Object.keys(weather).length)n.weather=weather
     else delete n.weather
    })
   })
   html+='<label class="kw-weather">'+name+'<output data-'+key+'-label>'+percent+'%</output><input type="range" aria-label="'+name+'" data-'+key+' data-weather="'+key+'" data-set="'+commit+'" min="0" max="100" step="1" value="'+percent+'"></label>'
  }
  html+='<small>Drag to preview. Set a slider to 0% to turn that effect off.</small>'
 }
 if(['Wall','Room','Cut','Floor','Foundation'].includes(t))html+=row(...['Path','Rect','Circle'].map(k=>btn(icon(({Path:'draw-polygon',Rect:'vector-square',Circle:'circle'})[k])+k,()=>{w.clearGhost();w.mode=k;w.pts=[];w.render()},w.mode===k)))
 if(['Wall','Room','Stairs','Portal','Gable','Shed','Cone','Zone','Teleport','Hazard'].includes(t))html+=num('Rise (ft)','rise')
 if(['Door','Window','Breach','Stairs'].includes(t))html+=num('Width (ft)','width')
 if(t==='Breach'){
  html+=row(num('Height (ft)','breachHeight'),num('Sill (ft)','breachSill'))
  html+=row(num('Slope °','breachAngle'),num('Lean °','breachLean'))
  html+=row(num('Fracture %','breachRough'),btn('New fracture',()=>{w.breachSeed=seed();w.clearGhost();w.render()}))
  html+='<small>Positive slope widens the top. Lean shifts it sideways. Height spans aligned walls above. Hold Alt for free placement.</small>'
 }
 if(cat==='Roads'){
  const roads=routes(m.terrain)
  if(!m.terrain)html+='<small>Roads need terrain. Existing floor slabs are unaffected.</small>'+btn('Create terrain',()=>w.choose('Terrain'))
  else{
   if(roads.length)html+=select([['','Choose existing road…'],...roads.map((l,i)=>[l.id,'Road '+(i+1)+' · '+l.radius*2+' ft'])],w.roadId,v=>w.loadRoad(roads.find(l=>l.id===v))).replace('<select ','<select aria-label="Existing roads" ')
   html+=row(num('Width (ft)','roadWidth'),num('Flatten (%)','roadFlat'))
   html+='<small>0% follows the terrain. 100% levels across the road. Snap to roads or within 2 ft of a terrain edge. Hold Alt to bypass.</small>'
   if(w.pts.length){
    html+='<div class="kw-title">'+w.pts.length+' points · drag to shape</div>'
    if(w.roadNode>=0&&w.pts[w.roadNode])html+=btn('Remove point '+(w.roadNode+1),()=>{w.pts.splice(w.roadNode,1);w.roadNode=-1;w.render()})
    html+=row(btn('Back',()=>{w.pts.pop();w.render()}),btn('Cancel',()=>w.choose('Roads')))
    if(w.pts.length>=2)html+=btn('Preview road',()=>w.previewRoad(),true)
   }
   if(w.roadId)html+=btn('Delete road',()=>w.edit(n=>{const t=n.terrain;t.layers=t.layers.filter(l=>l.id!==w.roadId);grade(t)}))
   if(t==='Reshape')html+='<small>Pick a road, then drag points or click between them to insert a control.</small>'
  }
 }

 if(t==='Divide')html+='<div class="kw-title">Split floor</div><small>Click two points to define a line across the selected floor. Confirm the preview, then edit either part independently.</small>'+btn('Cancel split',()=>w.choose('Floors','Floor'))
 if(t==='Foundation'){
  html+=row(num('Height (ft)','foundationHeight'),overhang(w.overhang,v=>{w.overhang=v;w.render()}))
  if(m.terrain)html+=toggle('Above terrain','autoBase')
  html+='<small>Trace the wall centerline. Height rises from '+(m.terrain&&w.autoBase?'the highest ground sample':'Base')+'. Overhang extends beyond the outside wall face.</small>'
 }
 if(t==='Entry')html+='<div class="kw-title">Entry stairs</div>'+row(num('Width','entryWidth'),num('Run','entryRun'))+num('Bottom (ft)','entryBase')+'<small>Click a straight foundation edge. Allow clearance for the landing.</small>'+btn('Cancel attachment',()=>w.choose('Select'))
 if(t==='Wall')html+=row(toggle('Closed loop','closed'))
 if(t==='Wall'&&w.canFinish)html+='<div class="kw-title">New walls · both faces</div>'+materialTiles(w,kit,finishes,'wall')
 if(w.hasSurfaces&&['Floor','Foundation'].includes(t))html+='<div class="kw-title">New '+t.toLowerCase()+'</div>'+materialTiles(w,kit,floors,'floor')
 if(w.hasSurfaces&&w.category==='Roofs')html+='<div class="kw-title">New roof</div>'+materialTiles(w,kit,roofTiles(w),'roof')
 if(t==='Terrain'&&m.terrain&&w.v.terrainPaint&&(hasWinter()||m.terrain.biome==='krezk')){
  const winter=m.terrain.biome==='krezk'
  const switchTo=snow=>{if(snow!==winter)w.edit(n=>{if(snow)n.terrain.biome='krezk';else delete n.terrain.biome})}
  html+='<div class="kw-title">Terrain palette</div>'+row(btn('Core',()=>switchTo(false),!winter),btn('Krezk winter',()=>switchTo(true),winter))
  html+='<small>'+(hasWinter()?'Applies to the base and all existing paint.':'Install the Strahd pack to see the winter palette.')+'</small>'
 }
 if(w.hasSurfaces&&t==='Terrain')html+='<div class="kw-title">'+(w.m.terrain?'Base material':'New terrain')+'</div>'+materialTiles(w,kit,terrainTiles(w),'ground')
 if(w.hasSurfaces&&(['Wall','Floor','Foundation','Terrain'].includes(t)||w.category==='Roofs'))html+=btn(icon('swatchbook')+'Textures',()=>{w.textures=true;w.catalogOpen=true;w.render()})
 if(t==='Terrain'&&m.terrain){
  html+=colorButton(w,btn,m.terrain,true)
  const grass=(m.terrain.surface??'grass')==='grass'||m.terrain.layers?.some(l=>l.tool==='Paint'&&l.surface==='grass')
  const seeded=Number.isInteger(m.terrain.meadowSeed)
  if(m.terrain.biome==='krezk'){
   const hint=!hasWinter()?'Switch to Core to edit ground cover.':seeded?'Snow hides generated grass. Switch to Core to restore the same pattern and density.':'Switch to Core to generate grass and small plants.'
   html+='<small>'+hint+'</small>'
  }else if(w.v.meadow&&grass){
   const levels=[['1','Light · 1×'],['1.5','Medium · 1.5×'],['2','Dense · 2×'],['3','Lush · 3×']]
   // Opening a legacy scene must not change the amount of grass it saved.
   const density=levels.some(([v])=>+v===m.terrain.meadowDensity)?m.terrain.meadowDensity:(seeded?1:2)
   const generate=()=>w.edit(n=>{
    if(w.v.meadowDensity)n.terrain.meadowDensity=density
    n.terrain.meadowSeed=crypto.getRandomValues(new Uint32Array(1))[0]
   })
   html+='<div class="kw-title">Ground cover</div>'
   if(w.v.meadowDensity)html+='<label>Grass density'+select(levels,String(density),v=>{
    if(levels.some(([key])=>key===v))w.edit(n=>{n.terrain.meadowDensity=Number(v)})
   })+'</label>'
   html+=row(btn(seeded?'Regenerate foliage':'Generate foliage',generate),seeded?btn('Clear foliage',()=>w.edit(n=>{delete n.terrain.meadowSeed})):'')
   html+=w.v.meadowDensity&&seeded?'<small>Density keeps the current seed. Regenerate changes the pattern.</small>':'<small>Low and tall grass with small plants. Paths and buildings stay clear.</small>'
  }else html+='<small>'+(grass?'Update 3D Support for grass fields.':'Choose Meadow to generate grass and small plants.')+'</small>'
 }
 if(t==='Portal')html+=toggle('Polygon · change Base per point','polygon')
 if(t==='Door'){
  html+=row(toggle('Leaf','leaf'),toggle('Double','double'),w.bars&&w.leaf?'':toggle('Arch','arch'))
  if(w.v.bars&&w.leaf)html+=toggle('Iron bars','bars')
 }
 if(t==='Stairs'||t==='Entry'){
  const key=t==='Entry'?'entryStyle':'stairStyle'
  html+=stylePicker(w[key],style=>{w[key]=style;w.clearGhost();w.render()})
 }
 if(t==='Rail'){
  html+=num('Scale','scale')+row(...[false,true].map(single=>btn(single?'Whole edge':'Trace',()=>{w.clearGhost();w.railStart=null;w.singleEdge=single;w.render()},!!w.singleEdge===single)))
  html+='<small data-rail-tip>'+(w.singleEdge?'Click an edge or a stair side.':w.railStart?'Follow the edge around corners. Click to finish. Esc cancels.':'Click a floor edge, stair side or opening. Follow the rim and click again. Alt for free placement.')+'</small>'
 }
 if(t==='Groups'){
  const presets=library(),current=presets.find(p=>p.id===w.prefab)
  html+=select([['','Saved group prefabs'],...presets.map(p=>[p.id,p.name])],w.prefab,v=>{w.prefab=v;w.rotation=0;w.scale=1;w.render()})
  if(current){
   html+='<small>'+current.parts.map(p=>clean(assetLabel(p.asset))).join(' · ')+'</small>'
   html+=row(num('Yaw','rotation'),num('Scale','scale'))+row(toggle('Surface','onSurface'),btn('Forget',async()=>{
    if(await foundry.applications.api.DialogV2.confirm({window:{title:'Remove saved group?'},content:'Existing instances stay on the map.'})){forget(w.prefab);w.prefab=null;w.render()}
   }))
  }else html+='<small>Group two or more props in Select, then Save group. Select a saved group here and click to place it.</small>'
 }
 if(t==='Material'){
  html+=w.canFinish?'<div class="kw-title">Wall finish</div>'+materialTiles(w,kit)+
   btn(icon('swatchbook')+'Browse textures',()=>{w.clearGhost();w.textures=true;w.catalogOpen=true;w.render()})+
   '<small data-face aria-live="polite">Hover over a wall face</small><small>Quick paint · Shift-click an inside face for the room or an outside face for the exterior. The other side stays unchanged.</small>':'<small>Update Kars 3D Support to paint wall faces.</small>'
 }
 if(t==='Prop'||w.catalogOpen){
  const catalog=props(w,kit,layout)
  if(t==='Prop')html+=catalog.config
  dialog=catalog.dialog
 }
 if(cat==='Zones')html+=select(['Box','Cylinder','Sphere'],w.zone,v=>{w.zone=v;w.render()})
 if(cat==='Terrain'&&m.terrain){
  html+=select(['Terrain',...(w.v.terrainPaint?[['Paint','Paint ground']]:[]),'Sample','Samples','Raise','Lower','Level','Smooth','Shelf',['Road','Road grade only'],'Breakline','Cliff','Slope','Auto','Section'],t,k=>w.choose('Terrain',k))
  if(radialBrush(t)){
   const setting=(label,key,min,max,step)=>field(label,Math.min(max,w[key]),value=>{
    w[key]=Math.min(max,Math.max(min,value));w.render()
   }).replace('step="any"','data-brush="'+key+'" min="'+min+'" step="'+step+'"'+(Number.isFinite(max)?' max="'+max+'"':''))
   if(t==='Paint'){
    html+='<div class="kw-title">Material brush</div>'+materialTiles(w,kit,terrainTiles(w),'paint')
    html+=btn('Erase to base',()=>{w.paintKey='erase';w.render()},w.paintKey==='erase')
    html+=row(setting('Radius (ft)','brush',.5,100,.5),setting('Opacity (%)','paintOpacity',5,100,5))
    html+=setting('Edge softness (%)','paintSoftness',0,100,5)
    html+='<small>Drag to paint under roads. Shift + wheel changes radius. Ctrl + wheel changes opacity.</small>'
   }else{
    if(t!=='Smooth')html+=num(t==='Level'?'Target height (ft)':'Height (ft)','height')
    html+=row(setting('Radius (ft)','brush',.5,Infinity,.5),setting('Strength (%)','brushStrength',5,maxStrength(t),5))
    html+='<small>Shift + wheel adjusts radius. Ctrl + wheel adjusts strength.</small>'
   }
  }else if(!['Cliff','Slope','Auto','Section','Terrain','Sample','Samples'].includes(t))html+=row(num(t==='Breakline'?'Left':'Height','height'),t==='Shelf'?'':num('Radius','brush'))
  if(t==='Samples'){
   html+=row(toggle('1 ft','fine'),num('Height','height'))
   html+='<div class="kw-hint">'+w.samples.length+' selected · '+(w.fine?1:5)+' ft spacing</div>'
   html+=row(...['Set height','Offset'].map((name,i)=>btn(name,()=>w.edit(n=>changeSamples(n.terrain,w.samples,w.height,i===1)))))
  }
  const slopeHint=points=>{
   const slope=maxGrade(points)
   return '<div class="kw-hint">'+slope.toFixed(1)+'° · '+(slope>(m.terrain.walkLimit??60)?'Too steep':'Within walk limit')+'</div>'
  }
  if(t==='Breakline')html+=num('Right','low')
  if(t==='Road'){
   html+=num('Shoulder','shoulder')
   if(w.pts.length>1)html+=slopeHint(w.pts)
   for(const [i,p] of w.pts.entries())html+=field('Point '+(i+1),p.grade,v=>{p.grade=v;w.render()})
  }
  if(['Shelf','Road','Breakline'].includes(t))html+=row(btn('Finish layer',()=>w.finish()),btn('Back',()=>{w.pts.pop();w.render()}))
  if(t==='Cliff'||t==='Section'&&w.cliffCells.length){
   html+='<div class="kw-title">Rock bands</div>'
   html+=row(num('Inset','profile'),num('Scale','bandScale'))+num('Angle °','bandAngle')
   html+=select([['0','Slate'],['1','Dark rock'],['2','Light rock']],String(w.shade),v=>{w.shade=+v;w.render()})
   if(t==='Section'){
    html+='<div class="kw-hint">'+w.cliffCells.length+' cells selected</div>'
    html+=row(btn('Apply bands',()=>w.edit(n=>applySection(n.terrain,w.cliffCells,w))),btn('Split section',()=>w.edit(n=>splitSection(n.terrain,w.cliffCells,w))))
    html+=row(btn('Keep slope',()=>w.edit(n=>applySection(n.terrain,w.cliffCells,w,'Slope'))),btn('Reset auto',()=>w.edit(n=>applySection(n.terrain,w.cliffCells,w,'Auto'))))
   }
  }
  if(['Cliff','Slope','Auto','Section'].includes(t)){
   html+=row(...['walkLimit','cliffLimit'].map((k,i)=>field(i?'Cliff °':'Walk °',m.terrain[k]??60+i,v=>w.edit(n=>n.terrain[k]=Math.min(90,Math.max(1,v))))))
   html+=btn('Auto cliffs',()=>w.edit(n=>n.terrain.autoCliff=m.terrain.autoCliff===false),m.terrain.autoCliff!==false)
   html+=field('Rock','#'+(m.terrain.rock??0x858581).toString(16).padStart(6,'0'),v=>w.edit(n=>n.terrain.rock=parseInt(v.slice(1),16)),'color')
  }
  const layers=(m.terrain.layers??[]).filter(l=>!l.surface)
  if(layers.length&&!w.pts.length){
   html+='<div class="kw-title">Terrain layers</div>'
   html+=select([['','Inspect layer'],...layers.map((l,i)=>[l.id,(i+1)+' · '+l.tool])],w.layer,v=>{w.layer=v;w.render()})
   const l=layers.find(l=>l.id===w.layer)
   if(l){
    const update=fn=>w.edit(n=>{const t=n.terrain;fn(t.layers.find(a=>a.id===l.id),t);grade(t)})
    const setting=(label,k)=>field(label,l[k],v=>update(a=>a[k]=v))
    if(l.tool!=='Road'||!l.graded)html+=setting(l.tool==='Breakline'?'Left':'Height','height')
    if(l.tool!=='Shelf')html+=setting('Radius','radius')
    if(l.graded&&l.tool==='Breakline')html+=setting('Right','low')
    if(l.graded&&l.tool==='Road'){
     html+=setting('Shoulder','shoulder')+slopeHint(l.points)
     for(const [i,p] of l.points.entries())html+=field('Point '+(i+1),p.grade,v=>update(a=>a.points[i].grade=v))
    }
    html+=row(btn('Bake layer',()=>w.edit(n=>bake(n.terrain,l.id))),btn('Remove layer',()=>update((a,t)=>t.layers.splice(t.layers.indexOf(a),1))))
   }
   html+=btn('Bake layers',()=>w.edit(n=>sculpt(n.terrain,'Release')))
  }
 }
 if(cat==='Terrain'&&t==='Terrain'){
  if(m.terrain)html+=row(toggle('Replace terrain','replaceTerrain'),btn('Remove terrain',()=>w.edit(n=>n.terrain=null)))
  if(!m.terrain||w.replaceTerrain)html+=row(num('Wide','terrainW'),num('Deep','terrainH'))
  if(m.terrain&&w.replaceTerrain)html+='<small>Click to replace terrain and discard sculpting. Undo restores it.</small>'
 }
 if(cat==='Rooms'&&m.gaps?.length)html+=select([['','Show gap pair'],...m.gaps.map((g,i)=>[String(i),g.area.toFixed(1)+' ft² · '+(g.broad?'wide':'review')])],'',v=>{
  if(v==='')return
  const g=m.gaps[Number(v)];w.id=g.a;w.second=g.b;w.y=find(m,g.a).y;w.render()
 })
 if(cat==='Rooms'){
  const count=m.rooms.filter(usableRoom).length
  html+=btn('Detect room volumes',()=>w.edit(detect))
  html+='<small>'+count+' active room volume'+(count===1?'':'s')+(count?'':' · Enclose walls or draw a Room manually.')+'</small>'
 }
 if(['Wall','Floor','Cut','Foundation','Room','Stairs','Gable','Flat','Shed','Portal','Zone','Hazard','Teleport'].includes(t))html+='<details><summary>Coordinates</summary>'+field('X,Z pairs','',v=>{
  const pts=v.trim().split(/\s+/).map(pair=>pair.split(',').map(Number))
  check(pts.every(p=>p.length===2&&p.every(Number.isFinite)),'Enter pairs such as 0,0 20,15')
  w.pts=pts.map(([x,y],i)=>({x,y,...t==='Stairs'?{grade:i*w.rise}:{}}));w.finish()
 },'text')+'</details>'
 if(!w.pending&&!['Select','Terrain','Objects','Roads','Weather'].includes(cat)&&!['Door','Rail','Window','Breach','Material','Divide'].includes(t)&&(w.mode==='Path'||w.pts.length||t==='Portal'))html+=row(btn('Finish ↵',()=>w.finish()),btn('Back',()=>w.backPoint()))
 const selectable=all(m).filter(a=>a.points||a.mount),byId=new Map(selectable.map(a=>[a.id,a]))
 const list=selectable.map(a=>[a.id,(a.orphan?'! ':'')+(a.kind==='Room'&&a.openTop===true?'☀ ':'')+(a.name||assetLabel(a.asset)||a.kind)+' · '+a.id.slice(0,5)])
 const config=html
 html=''
 const kind=t==='Floor'||t==='Cut'?'Floor':t==='Wall'?'Wall':cat==='Select'&&['Floor','Wall'].includes(o?.kind)?o.kind:null
 if(w.multi?.length)html+='<div class="kw-title">'+w.multi.length+' selected</div><small>Keep exactly two objects selected for pair tools. Shift-click to add or remove.</small>'+btn('Clear selection',()=>w.select(null))
 if(kind&&!w.pending&&!w.multi?.length){
  const wall=kind==='Wall',base=o?.kind===kind?o:null,b=find(m,w.second)
  const why=!base?'Choose a base '+kind.toLowerCase()+' above.':wall&&!base.closed?'Open path. Draw a closed loop or rectangle to merge or cut.':
   !b?'Choose a second '+kind.toLowerCase()+' or Shift-click it in Select.':b.kind!==kind?'Match the shape types.':wall&&!b.closed?'The second wall must be closed.':
   b.y!==base.y?'Match the base elevations.':wall&&b.rise!==base.rise?'Match the wall heights.':!wall&&((base.depth??.5)!==(b.depth??.5)||!!base.noWalk!==!!b.noWalk)?'Match slab depth and walk settings.':''
  const op=(label,cut,disabled)=>btn(label,()=>cut&&!b&&!wall?drawCut():w.preview(b,cut)).replace('<button ',disabled?'<button disabled ':'<button ')
  function drawCut(){w.y=base.y;w.mode='Rect';w.choose('Floors','Cut')}
  html+='<div class="kw-pair"><div class="kw-title">'+kind+' boundaries</div>'
  html+=select([['','Choose base '+kind.toLowerCase()],...list.filter(([id])=>byId.get(id)?.kind===kind)],base?.id,v=>w.select(v))
  if(base)html+=select([['','Second selection (Shift)'],...list.filter(([id])=>id!==base.id&&byId.get(id)?.kind===kind)],w.second,v=>w.select(v,true))
  if(cat!=='Select'&&!wall)html+=row(btn('Add',()=>w.choose('Floors'),t!=='Cut'),btn('Subtract',drawCut,t==='Cut').replace('<button ',base?'<button ':'<button disabled '))
  html+='<small>Preview before applying</small>'
  html+=row(op(wall?'Merge walls':'Merge floors',false,why),op(wall?'Cut walls':'Cut floor',true,why&&(wall||!base||b)))
  if(!wall&&base){
   html+=btn(icon('scissors')+'Split floor',()=>{w.y=base.y;w.choose('Floors','Divide');w.mode='Path';w.render()})
   if(!why){
    html+='<small>Merge uses the first floor’s finish.</small>'
    const spans=seams(base,b)
    if(spans.length){
     html+='<div class="kw-title">Separator</div>'
     if(spans.length>1)html+=select(spans.map((s,i)=>[String(i),'Edge '+(i+1)+' · '+s.length.toFixed(2)+' ft']),String(w.seamIndex),v=>{w.seamIndex=+v;w.render()})
     html+=num('Width (ft)','separatorWidth')
     if(w.hasSurfaces)html+=select([['oak','Dark oak'],['basalt','Black basalt'],['ivory','Pale stone'],...floors.map(f=>[f.key,f.name])],w.separatorKey,v=>{w.separatorKey=v;w.render()})
     html+=btn('Add separator',()=>w.previewDivision())
    }else html+='<small>Separators need a shared straight edge.</small>'
   }else if(!b)html+='<small>Pick a neighboring floor for a separator.</small>'
  }
  if(why)html+='<small>'+why+(!wall&&base&&!b?' Or use Cut floor to draw an opening.':'')+'</small>'
  else html+='<small>Merge joins both shapes. Cut subtracts the second from the first.</small>'
  html+='</div>'
 }
 if(o&&!w.multi?.length&&cat!=='Objects'){
  if(cat!=='Select')html+=row(btn('Edit',()=>{w.y=o.y??o.mount.center.y;w.choose('Select')}),btn('Delete',()=>w.edit(n=>remove(n,w.id))))
  if(cat==='Select'||o.kind==='Room'||o.kind==='Portal'||m.zones.includes(o)){
   html+='<div class="kw-title">'+clean(assetLabel(o.asset)||o.kind)+' inspector</div>'
   if(o.closed&&['Wall','Floor','Foundation'].includes(o.kind)){
    html+=btn('Balcony…',()=>{w.balcony=w.balcony?.id===o.id?null:{id:o.id,...balconyOptions(o)};w.render()},w.balcony?.id===o.id)
    if(w.balcony?.id===o.id){
     const c=w.balcony,edges=runs(o),set=k=>v=>{c[k]=v;w.render()},number=(label,k)=>field(label,c[k],set(k))
     html+='<div class="kw-title">Balcony · feet</div>'+select(edges.map((r,i)=>[String(i),'Edge '+(i+1)+' · '+r.l.toFixed(2)+' ft']),String(c.edge),v=>{
      c.edge=+v;c.span=Math.floor(edges[c.edge].l*100)/100;c.start=0;w.render()
     })
     html+=row(select([['inside','Inside'],['outside','Outside']],c.side,set('side')),number('Elevation','y'))
     html+=row(number('Start','start'),number('Span','span'))+number('Depth','width')
     html+=select([['front','Front rail'],['returns','Front and sides'],['none','No rail']],c.railing,set('railing'))
     if(c.railing!=='none'){
      html+=select([['none','Continuous'],['start','Gap near start'],['end','Gap near end']],c.access,set('access'))
      if(c.access!=='none')html+=number('Gap width','gap')
     }
     html+=btn('Create balcony',()=>{
      let id
      w.edit(n=>{id=createBalcony(n,o.id,c,w.floorKey)})
      w.balcony=null;w.openDeck(c.y);w.select(id)
     })+'<small>Uses the current floor material. Add stairs separately at a gap. Select the new floor or railing to edit it.</small>'
    }
   }
   if(w.v.cellar&&cellarOptions(o)){
    html+=btn('Cellar below…',()=>{w.cellar=w.cellar?.id===o.id?null:{id:o.id,...cellarOptions(o)};w.render()},w.cellar?.id===o.id)
    if(w.cellar?.id===o.id){
     const c=w.cellar,set=k=>v=>{c[k]=v;w.render()},input=(label,k)=>field(label,c[k],set(k))
     html+='<div class="kw-title">Cellar · feet</div><small>Measured from the first corner along the first and second edges.</small>'
     html+=row(input('Width','width'),input('Length','length'))+row(input('Offset across','x'),input('Offset along','z'))
     html+=input('Depth below floor','depth')+'<small>Stairs along edge</small>'+select([['south','First'],['east','Second'],['north','Third'],['west','Fourth']],c.side,set('side'))
     html+=btn('Create cellar',()=>{
      let id
      w.edit(n=>{id=createCellar(n,o.id,c)})
      w.cellar=null;w.openDeck(-c.depth);w.select(id)
     })+'<small>Adds stone walls, floor, a room and a 5 ft stair with an opening. Sets the new level underground.</small>'
    }
   }
   if(o.kind==='Wall'&&o.closed&&o.rise>=10){
    const top=o.y+o.rise
    const upper=w.storyWall===o.id?w.storyY:o.y+(o.rise>10?Math.min(10,o.rise-1):o.rise/2)
    html+='<div class="kw-title">Upper floor</div>'+field('Elevation (ft)',upper,v=>{w.storyWall=o.id;w.storyY=v})+
     btn(icon('layer-group')+'Create upper floor',()=>{
      const y=w.storyWall===o.id?w.storyY:upper
      let id
      w.edit(m=>{id=upperStory(m,o.id,y,w.floorKey)})
      w.activeGroup=null;w.y=y;w.roof=false;w.showEverything=false;w.select(id)
     })+'<small>Split this wall ('+o.y+' to '+top+' ft) and add a walkable slab. Use Rooms → Detect to review room volumes.</small>'
   }
   html+=prop('Name','name','text')+colorButton(w,btn,o)
   if(w.hasSurfaces&&o.roof)html+='<div class="kw-title">Roof covering</div>'+materialTiles(w,kit,roofTiles(w),'roofSelection')
   if(w.hasSurfaces&&['Floor','Foundation'].includes(o.kind))html+='<div class="kw-title">Surface</div>'+materialTiles(w,kit,floors,'slab')
   if(o.asset||o.kind==='Wall')html+=btn(icon('swatchbook')+'Textures',()=>{w.textures=true;w.catalogOpen=true;w.render()})
   if(!kind&&(o.points||o.mount))html+=select([['','Second selection (Shift)'],...list.filter(([id])=>id!==o.id)],w.second,v=>w.select(v,true))
   if(o.kind==='Foundation'){
    const depth=o.depth??.5
    html+='<div class="kw-title">Foundation</div>'+row(field('Height (ft)',depth,v=>{
     check(Number.isFinite(v)&&v>=.1&&v<=200,'Use 0.1–200 ft')
     edit((a,n)=>{transform(n,a.id,0,v-depth,0);a.depth=v})
     w.y=w.sel.y;w.render()
    }),overhang(o.overhang,v=>edit(a=>setOverhang(a,v))))
    html+='<small>Deck at '+o.y.toFixed(2)+' ft. Height keeps the base fixed. Independent walls stay in place.</small>'
    html+=btn('Attach entry stairs',()=>{
     w.y=o.y;w.entryBase=o.y-depth;w.entryRun=Math.max(3,Math.ceil(depth*2));w.choose('Floors','Entry')
    })
   }
   if(o.stairs)html+=stylePicker(o.stairStyle,style=>{
    if(style===o.stairStyle)return
    edit(a=>{a.stairStyle=style;a.stairs.filled=a.filled=style==='stone'})
   })
   if(o.entry){
    html+='<div class="kw-title">Attached entry</div>'+row(prop('Width','width'),field('Run',o.entry.run,v=>edit(a=>a.entry.run=v)))
    html+=row(field('Bottom (ft)',o.y,v=>edit(a=>a.y=v)),field('Edge (%)',Math.round(o.entry.fraction*1000)/10,v=>edit(a=>a.entry.fraction=v/100)))
    html+=btn('Select foundation',()=>w.select(o.entry.foundationId))
   }
   if(o.kind==='Wall'&&o.closed&&w.vertices?.length===2)html+=row(btn('Preview arc',()=>w.arc()),btn('Other arc',()=>w.arc(true)))
   if(['Wall','Floor','Room','Foundation','FloorCut'].includes(o.kind)||o.stairs&&o.authored&&!o.entry)html+=row(btn('Smooth',()=>edit(a=>reshape(a,()=>smooth(a,w.vertex)))),btn('Sharp',()=>edit(a=>reshape(a,()=>smooth(a,w.vertex,false)))))
   if(o.kind==='Floor'){
    const cuts=m.objects.filter(c=>c.floorOwner===o.id)
    if(cuts.length)html+=btn('Edit cut',()=>w.select(cuts[0].id))
   }
   if(o.kind==='FloorCut')html+=btn('Parent floor',()=>w.select(o.floorOwner))
   if(o.points&&!o.entry&&o.kind!=='Patch')html+=row(btn('Remove point',()=>edit(a=>{if(a.sections)a.sections.splice(Math.min(w.vertex,a.sections.length-1),1);(a.knots??a.points).splice(w.vertex,1);a.bends?.splice(w.vertex,1);a.in?.splice(w.vertex,1);a.out?.splice(w.vertex,1);if(a.stairs){a.authored=true;a.levels?.splice(w.vertex,1);if(a.levels){const base=a.levels[0];a.levels=a.levels.map(h=>h-base)}}})),btn('Straighten',()=>edit(a=>reshape(a,()=>{a.bends=[];a.in=[];a.out=[]}))))
   if(o.kind==='Wall'||o.stairs&&!o.entry||o.roof&&o.kind!=='Patch')html+=prop('Rise','rise')
   if(o.stairs?.slab&&!o.entry)html+=btn('Rail stair opening',()=>w.rim())
   if(o.stairs&&!o.entry)html+=prop('Width','width')+field('Heights',o.levels?.join(',')??'',v=>edit(a=>{a.levels=v?v.split(',').map(Number):null;a.authored=true}),'text')
   if(o.roof&&!o.roof.cone)html+=btn(find(m,w.second)?.roof?'Join roofs':'Trim by outline',()=>w.roofTrim())
   if(o.kind==='Floor')html+=row(prop('Depth','depth'),btn('Block walk',()=>edit(a=>a.noWalk=!a.noWalk),o.noWalk))
   if(o.kind==='Wall')html+=fold('Wall finishes',['front','back'].map(face=>field(face,'#'+(o[face]??0x897e70).toString(16).padStart(6,'0'),v=>edit(a=>a[face]=parseInt(v.slice(1),16)),'color')).join(''))
   if(o.roof&&o.kind!=='Patch')html+=row(btn('Turn roof',()=>edit(a=>a.roof.direction=(a.roof.direction+1)%4)),field('Eaves',o.roof.overhang,v=>edit(a=>a.roof.overhang=v)))
   if(['Wall','Floor','Foundation'].includes(o.kind)){
    const plain=w.hasSurfaces&&o.kind!=='Wall'
    html+=field(plain?'Solid color':'Finish','#'+(o.tint??(plain?0x9b6b4c:0x98765a)).toString(16).padStart(6,'0'),v=>edit(a=>{
     if(plain)delete a.surface
     a.tint=parseInt(v.slice(1),16)
    }),'color')
    if(plain&&o.surface&&o.tint!=null)html+=btn('Restore solid finish',()=>edit(a=>delete a.surface))
   }
   if((o.mount||o.rail)&&w.v.blocksMovement){
    const blocks=w.v.blocksMovement(o)
    if(blocks!=null){
     const set=action(input=>edit(a=>{a.blocksMovement=input.checked}))
     html+='<label class="kw-blocks"><input type="checkbox" data-set="'+set+'"'+(blocks?' checked':'')+'>Blocks movement</label>'
    }
   }
   if(o.rail){
    html+=row(field('Side ±1',o.rail.side,v=>edit(a=>a.rail.side=v)),prop('Scale','scale'))
    if(find(m,w.second)?.rail)html+=btn('Join rails',()=>edit((a,n)=>joinRails(n,a,find(n,w.second))))
    const index=Math.min(w.railIndex??0,o.rail.nodes.length-1)
    const point=i=>{w.railIndex=i;w.render()}
    html+=select(o.rail.nodes.map((d,i)=>[String(i),'Point '+(i+1)+' · '+d.toFixed(2)+' ft']),String(index),v=>point(+v))
    html+=row(btn('Previous',()=>point(Math.max(0,index-1))),btn('Next',()=>point(Math.min(o.rail.nodes.length-1,index+1))))
    html+=field('Along (ft)',o.rail.nodes[index],v=>edit(a=>{
     const r=a.rail
     check(v>=0&&(!index||r.nodes[index-1]+.1<=v)&&(index===r.nodes.length-1||v+.1<=r.nodes[index+1]),'Keep the rail points in order')
     r.nodes[index]=v;delete r.fullLength
    }))
    if(index<o.rail.nodes.length-1)html+=row(btn('Insert point',()=>edit(a=>{
     const r=a.rail
     check(r.nodes[index+1]-r.nodes[index]>=.21,'Span too short')
     w.railIndex=index+1
     r.nodes.splice(index+1,0,(r.nodes[index]+r.nodes[index+1])/2)
     r.gaps=r.gaps.flatMap(g=>g===index?[g,g+1]:[g>index?g+1:g])
    })),btn(o.rail.gaps.includes(index)?'Restore':'Cut span',()=>edit(a=>{
     const r=a.rail
     r.gaps=r.gaps.includes(index)?r.gaps.filter(i=>i!==index):[...r.gaps,index]
    })),btn('Split here',()=>edit((a,n)=>{
     check(index>0,'Choose an interior point')
     const b=structuredClone(a);b.id=uid()
     delete b.rail.fullLength;delete a.rail.fullLength
     b.rail.nodes=b.rail.nodes.slice(index);b.rail.gaps=b.rail.gaps.filter(i=>i>=index).map(i=>i-index)
     a.rail.nodes=a.rail.nodes.slice(0,index+1);a.rail.gaps=a.rail.gaps.filter(i=>i<index)
     n.fixtures.push(b)
    })))
   }
   if(o.rail)html+=field('Stations',o.rail.nodes.join(','),v=>edit(a=>a.rail.nodes=v.split(',').map(Number)),'text')+field('Gaps',o.rail.gaps.join(','),v=>edit(a=>a.rail.gaps=v?v.split(',').map(Number):[]),'text')
   if(w.v.chimney&&o.asset==='Open hearth'){
    html+='<div class="kw-title">Chimney</div>'+btn(o.chimney?'Remove chimney':'Connect chimney',()=>edit(a=>{
     if(a.chimney)delete a.chimney
     else a.chimney={height:12}
    }),!!o.chimney)
    if(o.chimney)html+=field('Height (ft)',o.chimney.height,v=>edit(a=>{
     check(Number.isFinite(v)&&v>=1&&v<=100,'Use 1–100 ft above the mantel')
     a.chimney.height=v
    }))+'<small>Above mantel, before scaling. Smoke follows the fireplace light.</small>'
   }
   if(o.mount&&!o.rail){
    html+=row(field('Yaw',Math.round(o.mount.heading*180/Math.PI),v=>edit((a,n)=>transform(n,a.id,0,0,0,v*Math.PI/180-a.mount.heading))),treeOf(o.asset)?field('Height (ft)',feet(o),v=>edit((a,n)=>transform(n,a.id,0,0,0,0,v/feet(a)))):field('Size',o.mount.scale,v=>edit((a,n)=>transform(n,a.id,0,0,0,0,v/a.mount.scale))))
    html+=row(btn('Duplicate',()=>edit((a,n)=>{
     const bundle=a.bundle?uid():null
     for(const f of n.fixtures.filter(f=>f===a||a.bundle&&a.bundle===f.bundle)){
      const copy=structuredClone(f);copy.id=uid();copy.bundle=bundle;copy.mount.center.x+=5;n.fixtures.push(copy)
      if(a===f)w.id=copy.id
     }
    })),btn(o.bundle?'Ungroup':'Group pair',()=>edit((a,n)=>{
     if(a.bundle){const old=a.bundle;for(const f of n.fixtures)if(f.bundle===old)f.bundle=null}
     else{const b=find(n,w.second);check(b?.mount&&!b.rail,'Shift-click a second prop');a.bundle=b.bundle??uid();b.bundle=a.bundle}
    })))
    if(['Table','Bed','Shelf','Chest','Chair'].includes(legacyName(o)))html+=row(prop('Roll °','roll'),btn('Tip 90°',()=>edit(a=>a.roll=((a.roll??0)+90)%360)))
    if(o.bundle){
     html+=row(btn('Save group',async()=>{
      const name=await foundry.applications.api.DialogV2.prompt({window:{title:'Save group prefab'},content:'<label>Prefab name <input name="groupName" maxlength="64" required></label>',ok:{label:'Save group',callback:(_,b)=>b.form.elements.groupName.value},rejectClose:false})
      if(!name)return
      const preset=capture(m,o.id,name)
      remember(preset);w.prefab=preset.id;w.rotation=0;w.scale=1;w.choose('Objects','Groups');w.note('Saved '+preset.name+' · click to place another instance')
     }),btn('Add part',()=>edit((a,n)=>{
      const b=find(n,w.second);check(b?.mount&&!b.rail&&!b.bundle,'Choose another free prop or light')
      b.bundle=a.bundle
     })))
     html+='<small>Group of '+m.fixtures.filter(f=>f.bundle===o.bundle).length+' · selected part is the placement pivot</small>'
    }
    if(!w.v.materialColors||!zones.has(o.asset))html+=field('Wood','#'+(o.tint??0x875034).toString(16).padStart(6,'0'),v=>edit(a=>a.tint=parseInt(v.slice(1),16)),'color')
   }
   if(o.asset==='Light')html+=row(prop('Power','power'),prop('Range','range'))+field('Color','#'+(o.color??0xffbb77).toString(16).padStart(6,'0'),v=>edit(a=>a.color=parseInt(v.slice(1),16)),'color')
   for(const op of o.openings??[]){
    if(op.breach){
     const b=op.breach
     const base=m.objects.flatMap(a=>a.openings??[]).find(p=>p.breach?.id===b.id&&p.breach.base===0)?.breach??b
     const apply=patch=>w.edit(n=>changeBreach(n,b.id,patch))
     const control=(label,key)=>field(label,base[key],v=>apply({[key]:v}))
     html+='<hr><div class="kw-title">Breach · linked levels</div>'
     html+=row(control('Base center','center'),control('Width','width'))+row(control('Height','height'),control('Sill','sill'))
     html+=row(control('Slope °','angle'),control('Lean °','lean'))+control('Fracture %','rough')
     html+=row(btn('New fracture',()=>apply({seed:seed()})),btn('Remove breach',()=>apply(null)))
     continue
    }
    const update=fn=>edit(a=>fn(a.openings.find(p=>p.id===op.id)))
    html+='<hr>'+(op.window?'Window':'Doorway')
    html+=row(field('At',op.distance,v=>update(p=>p.distance=v)),field('Width',op.width,v=>update(p=>p.width=v)))
    html+=row(field('High',op.height,v=>update(p=>p.height=v)),btn('Remove',()=>edit(a=>a.openings.splice(a.openings.findIndex(p=>p.id===op.id),1))))
    if(!op.bars)html+=btn('Arched',()=>update(p=>p.arch=!p.arch),op.arch)
    if(!op.window&&op.leaf&&!op.secret&&w.v.bars)html+=btn('Iron bars',()=>update(p=>{p.bars=!p.bars;if(p.bars)p.arch=false}),op.bars)
    if(!op.window)html+=row(btn('Leaf',()=>update(p=>{p.leaf=!p.leaf;if(!p.leaf)delete p.bars}),op.leaf),op.bars?'':btn('Secret',()=>update(p=>p.secret=!p.secret),op.secret),btn('Swing',()=>update(p=>p.reverse=!p.reverse)))
    if(op.secret&&op.leaf){
     html+=select([['both','Conceal both sides'],['from','Conceal from side A'],['to','Conceal from side B']],op.secretSide??'both',v=>update(p=>p.secretSide=v))
     html+=select([['','Toggle discovery for…'],...game.users.filter(u=>!u.isGM).map(u=>[u.id,(op.revealed?.includes(u.id)?'✓ ':'')+u.name])],'',v=>update(p=>{if(v)p.revealed=p.revealed?.includes(v)?p.revealed.filter(id=>id!==v):[...p.revealed??[],v]}))
    }
    for(const d of m.doors.filter(d=>d.opening===op.id))html+=btn(d.open?'Close leaf':'Open leaf',()=>w.edit(n=>n.doors.find(f=>f.id===d.id).open=!d.open))
   }
   if(o.kind==='Room'){
    html+=prop('Top','top')+'<small>Group '+clean(o.group?.slice(0,7)??'unassigned')+'</small>'
    const open=o.openTop===true
    html+=row(btn(icon('sun')+'Open top',()=>edit(a=>{if(open)delete a.openTop;else a.openTop=true}),open).replace('<button ','<button aria-pressed="'+open+'" '))
    html+='<small>'+(open?'Courtyard · Sight must pass through the highlighted top into this volume. Roofs and bridges still block sight.':'Closed above · For a courtyard, select the highest exposed volume and enable Open top.')+'</small>'
    html+=row(...['Merge','Assign','Split','Auto'].map(k=>btn(k,()=>edit((a,n)=>{
     const b=find(n,w.second)
     if(['Merge','Assign'].includes(k))check(b?.kind==='Room','Select a second room')
     const targets=k==='Merge'?n.rooms.filter(r=>r.group===a.group):[a]
     for(const r of targets){r.override=k==='Auto'?null:k==='Split'?uid():b.group;r.group=r.override??r.id}
     if(k==='Auto')detect(n)
    }))))
   }
   if(o.kind==='Portal'){
    const sides=[['outside','Exterior'],...m.rooms.map(r=>[r.id,r.name||r.id.slice(0,5)])]
    for(const key of ['from','to'])html+=key+select(sides,o[key+'Override']??o[key],v=>edit(a=>a[key+'Override']=v))
    html+=row(btn('Reset sides',()=>edit(a=>a.fromOverride=a.toOverride=null)),btn('Disabled',()=>edit(a=>a.disabled=!a.disabled),o.disabled))
   }
   if(o.kind==='Teleport'){
    const destinations=game.scenes.flatMap(s=>(s===w.scene?m.zones:s.getFlag('kars-3d-support','scene')?.zones??[]).filter(z=>z.id!==o.id).map(z=>[s.id+'/'+z.id,s.name+' / '+(z.name||z.id.slice(0,5))]))
    html+=select([['','Destination zone'],...destinations],o.target,v=>edit(a=>a.target=v))
   }
   if(o.kind==='Hazard'){
    const actors=game.actors.map(a=>[a.uuid,a.name]).sort((a,b)=>String(a[1]).localeCompare(String(b[1])))
    if(o.target&&!actors.some(([id])=>id===o.target))actors.unshift([o.target,'Current UUID · '+o.target])
    html+=select([['','Link world actor'],...actors],o.target,v=>edit(a=>a.target=v))
   }
   if(m.zones.includes(o))html+=prop('Height','rise')+prop(o.kind==='Teleport'?'Scene ID / zone ID':'Trigger or actor UUID','target','text')
   if(o.points||o.mount)html+=fold('Position · ft',row(...['x','y','z'].map((key,i)=>field(key,pos(o)[key].toFixed(2),v=>edit((a,n)=>{const d=[0,0,0];d[i]=v-pos(a)[key];transform(n,a.id,...d)})))))
  }
 }
 const draft=fold('Draft options',row(btn('Export draft',()=>foundry.utils.saveDataToFile(JSON.stringify(m,null,2),'application/json','workshop-draft.json')),btn('Discard',async()=>{
  if(await foundry.applications.api.DialogV2.confirm({window:{title:'Discard local edits?'},content:'<p>Keep the published version and leave Build?</p>'})){w.store.clear();await w.toggle()}
 })))
 const menu=w.menu?'<div class="kw-card kw-menu">'+layout.title('Scene settings','sliders',layout.change(()=>w.menu=false))+'<div class="kw-section">'+sceneSettings+draft+'</div></div>':''
 const idle=cat==='Select'&&!o
 const pane=w.collapsed?'':'<aside class="kw-card kw-panel">'+head+'<div class="kw-scroll">'+(modes?'<div class="kw-section kw-modes">'+modes+'</div>':'')+
  (config?'<div class="kw-section kw-config">'+config+'</div>':'')+
  (html&&!idle?'<div class="kw-section kw-inspect">'+html+'</div>':'')+'</div></aside>'
 const help=w.hideHints?'':'<div class="kw-help">'+icon('computer-mouse')+' '+clean(hint)+(t==='Wall'&&w.mode==='Path'?' · Right-click to step back · First point to close':'')+'</div>'
 html=top+rail+pane+docks+quick+help+bottom+menu+dialog
 const view=cat+'/'+t+(w.pending?'/pending':'')
 const same=el.dataset.view===view
 el.dataset.view=view
 if(w.pending){
  html='<div class="kw-card kw-panel"><div class="kw-section"><div class="kw-title">Preview</div><small>Review changes. Esc returns to editing.</small>'+row(btn('Confirm',()=>w.edit(n=>Object.assign(n,w.result)),true),btn('Cancel',()=>{w.cancelPreview();w.render()}))+'</div></div>'
 }
 updatePanel(el,html,layout.rows)
 const mapPanel=el.querySelector('.kw-map')
 if(mapPanel)mapPanel.ontoggle=()=>{if(mapPanel.isConnected)w.mapOpen=mapPanel.open}
 if(w.message&&!w.pending)w.note(w.message)
 const scroller=el.querySelector('.kw-scroll')
 if(scroller&&same&&scroll)scroller.scrollTop=scroll
 const items=el.querySelector('.kw-list')
 if(items){
  if(oldList)items.scrollTop=oldList
  items.querySelector('.kw-floor-menu')?.scrollIntoView({block:'nearest'})
  if(w.reveal)items.querySelector('.chosen')?.scrollIntoView({block:'nearest'})
 }
 w.reveal=false
 if(w.catalogOpen&&dialog){
  const content=el.querySelector('.kw-results-scroll')
  if(content)content.scrollTop=w.libraryScroll??0
  ;(el.querySelector('[data-library]')??el.querySelector('.kw-library button'))?.focus({preventScroll:true})
 }

 el.querySelectorAll('button.on:not([aria-pressed])').forEach(b=>{if(!['Publish','Confirm'].includes(b.textContent))b.setAttribute('aria-pressed','true')})
 function run(fn){try{Promise.resolve(fn()).catch(e=>w.note(e.message))}catch(e){w.note(e.message)}}
 el.oncontextmenu=e=>{
  const target=e.target.closest('[data-floor] [aria-haspopup]')??e.target.closest('[data-floor]')?.querySelector('[aria-haspopup]')
  if(target){e.preventDefault();e.stopPropagation();target.click()}
 }
 el.onclick=e=>{const b=e.target.closest('[data-go]');if(b&&!w.publishing){b.blur();run(()=>actions[b.dataset.go](e))}}
 el.onpointerdown=e=>{
  const tile=e.target.closest('[data-asset]')
  if(!tile||e.button!==0||w.publishing)return
  w.tileDrag={id:e.pointerId,x:e.clientX,y:e.clientY,arm:()=>run(()=>actions[tile.dataset.go](e))}
 }
 el.oninput=e=>{
  const key=e.target.dataset.weather
  if(key&&!w.publishing){
   el.querySelector('[data-'+key+'-label]').textContent=e.target.value+'%'
   w.v.previewWeather?.({...m.weather,[key]:e.target.valueAsNumber/100})
   return
  }
  if(e.target.dataset.slider){
   e.target.closest('.kw-range').querySelector('input[type=number]').value=e.target.value;return
  }
  if(e.target.hasAttribute('data-search')){
   w.search=e.target.value;w.multi=w.second=null;w.render();el.querySelector('[data-search]').focus({preventScroll:true});return
  }
  if(!e.target.hasAttribute('data-library'))return
  const i=e.target.selectionStart
  w[w.textures?'finishQuery':'query']=e.target.value;w.catalogOpen=true;w.render();el.querySelector('.kw-results-scroll').scrollTop=0
  const search=el.querySelector('[data-library]')
  search.focus({preventScroll:true});search.setSelectionRange(i,i)
 }
 el.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing&&e.target.matches('[data-floor-name],[data-floor-height]')){
   e.preventDefault();e.stopPropagation();el.querySelector('[data-floor-apply]')?.click();return
  }
  const row=e.target.closest('[data-floor]')
  if(row&&(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')){
   e.preventDefault();e.stopPropagation();row.querySelector('[aria-haspopup]').click();return
  }
  if(e.key==='Escape'&&w.floorMenu!=null){
   e.preventDefault();e.stopPropagation();const y=w.floorMenu;w.floorMenu=null;w.render()
   el.querySelector('[data-floor="'+y+'"] [aria-haspopup]')?.focus({preventScroll:true});return
  }
  if(w.catalogOpen&&e.key==='Escape'){e.preventDefault();e.stopPropagation();w.catalogOpen=false;w.render();return}
  if(!e.target.hasAttribute('data-library'))return
  if(e.key==='Enter'&&!w.textures){e.preventDefault();w.lockTag()}
  if(e.key==='Escape'){w.catalogOpen=false;w.render()}
 }
 el.onchange=e=>{const f=e.target;if(f.dataset.slider==="treeFeet"){placeHeight(w,Number(f.value));return}if(f.dataset.slider){w[f.dataset.slider]=Number(f.value);if(w.tool==="Prop")w.updatePlacement(f.dataset.slider);else w.render();return}if(f.dataset.set!=null&&!w.publishing)run(()=>actions[f.dataset.set](f))}
}
