import {suggestion,hierarchy,assign,reorder,saveFloor,ungroup} from './hierarchy.mjs'
import {treeOf,treeInput} from './trees.mjs'
import {terrainTiles,finishes,materialTiles,floors,grounds,paintGrounds,roofTiles} from './materials.mjs'
import {floorBases,undergroundAt,updateFloors} from './spaces.mjs'
import {all,pos,remove,transform} from './model.mjs'
import {assetLabel,libraryView,pickAsset,paletteName,replacements} from './catalog.mjs'
import {thumbnail} from './previews.mjs'
const icons={Weather:'cloud-rain',Breach:'burst',Draw:'pen-nib',Reshape:'bezier-curve',Chair:'chair',Bed:'bed',Table:'table',Chest:'box',Shelf:'book',Torch:'fire',Select:'arrow-pointer',Move:'up-down-left-right',Insert:'circle-plus',Curve:'bezier-curve',Material:'paint-roller',Wall:'archway',Door:'door-open',Window:'window-maximize',Floor:'layer-group',Cut:'scissors',Foundation:'cubes',Stairs:'stairs',Rail:'grip-lines-vertical',Gable:'house',Flat:'minus',Shed:'caret-up',Cone:'mountain',Prop:'chair',Groups:'object-group',Light:'lightbulb',Room:'vector-square',Portal:'person-through-window',Zone:'draw-polygon',Hazard:'triangle-exclamation',Teleport:'location-dot',Terrain:'mountain',Sample:'eye-dropper',Path:'draw-polygon',Rect:'vector-square',Circle:'circle'}
const kind=o=>assetLabel(o.asset)||o.kind
export const items=w=>all(w.m).filter(o=>o.points||o.mount)
export const filtered=(w,o)=>(!w.typeFilter||kind(o)===w.typeFilter)&&(!w.search||[o.name,kind(o),o.id].join(' ').toLowerCase().includes(w.search.toLowerCase()))
export function zoom(w,delta){
 const canvas=document.querySelector('#kars3d canvas')
 canvas?.dispatchEvent(new WheelEvent('wheel',{deltaY:delta,clientX:innerWidth/2,clientY:innerHeight/2,bubbles:true,cancelable:true}))
}
export function fit(w){
 const set=items(w).filter(o=>!o.orphan)
 const pts=set.flatMap(o=>o.points?o.points.map(p=>({x:p.x,y:o.y,z:p.y})):[pos(o)])
 if(!pts.length)return w.v.focus({...w.m.origin,y:w.y})
 const bounds=k=>pts.reduce(([a,b],p)=>[Math.min(a,p[k]),Math.max(b,p[k])],[Infinity,-Infinity])
 const mid=k=>bounds(k).reduce((a,b)=>(a+b)/2)
 w.v.focus({x:mid('x'),y:mid('y'),z:mid('z')})
 let last=0,steps=0
 function tick(){
  if(!w.el.isConnected||++steps>24)return
  const margin=Math.max(w.el.querySelector('.kw-card')?.getBoundingClientRect().right??58,w.el.querySelector('.kw-docks')?.offsetWidth??0)
  const ratio=pts.reduce((r,p)=>{
   const [x,y]=w.v.project(p)
   return Math.max(r,Math.abs(x-innerWidth/2)/Math.max(100,innerWidth/2-margin-24),Math.abs(y-innerHeight/2)/Math.max(100,innerHeight/2-96))
  },0)
  if(!Number.isFinite(ratio)||ratio===last||ratio>.78&&ratio<=1)return
  last=ratio;zoom(w,ratio>1?100:-100)
  w.fitTimer=setTimeout(tick,60)
 }
 clearTimeout(w.fitTimer);w.fitTimer=setTimeout(tick,60)
}
export function workspace(w,kit){
 const {icon,btn,clean,select,num,toggle,row,tools,action}=kit
 const {category:cat,tool:t,m,sel:o}=w
 const change=fn=>()=>{fn();w.render()}
 const tip=(html,title,extra='')=>html.replace('<button ','<button aria-label="'+clean(title)+'" data-tooltip-text="'+clean(title)+'" '+extra+' ')
 const ib=(title,glyph,fn,on=false,extra='')=>tip(btn(icon(glyph),fn,on),title,extra)
 const title=(text,glyph,fn)=>'<header>'+icon(glyph)+'<strong>'+text+'</strong>'+ib('Close '+text,'xmark',fn)+'</header>'
 const treeModel=hierarchy(m),nodes=treeModel.items,types=[...new Set(nodes.map(kind))].sort()
 if(!types.includes(w.typeFilter))w.typeFilter=''
 const list=nodes.filter(a=>filtered(w,a))
 const objects=w.objectsOpen??innerWidth>=1050
 const browse=change(()=>{w.floorMenu=null;w.objectsOpen=!objects})
 const choose=(id,second=false,extra=false)=>{
  if(extra||second){
   if(w.category!=='Select')w.choose('Select')
   return w.toggleSelection(id)
  }
  const a=nodes.find(n=>n.id===id)
  w.y=a.y??a.mount?.center.y??w.y
  w.activeGroup=treeModel.of(a).id
  if(a.roof)w.roof=true
  w.choose('Select')
  w.select(id)
 }
 const filter=select([['','All types'],...types],w.typeFilter,changeType).replace('<select ','<select aria-label="Filter by type" ')
 function changeType(value){w.typeFilter=value;w.multi=w.second=null;w.render()}
 const multi=w.selection.length>1?w.selection.length:0
 const allBtn=btn(multi?'Clear '+multi:'Select all',()=>{
  if(multi){w.select(null);return}
  if(!list.length)return w.note('No matching objects')
  w.setSelection(list.map(n=>n.id))
 })
 const cluster=cat==='Weather'?'':cat==='Select'?filter+allBtn+(multi?btn('Delete '+multi,()=>w.deleteSelection()):'')
  :t==='Material'?'<span>'+finishes.find(f=>f.key===w.finishKey).name+'</span>'
  :t==='Prop'||t==='Groups'?(t==='Prop'&&treeOf(w.asset)?treeInput(w,kit.field):num('Scale','scale'))+num('Yaw °','rotation')
  :(['Door','Window','Breach','Stairs'].includes(t)?num('Width','width'):'')+(['Wall','Door','Window','Stairs','Room','Gable','Cone','Shed','Portal'].includes(t)?num('Rise','rise'):'')+num('Base','y')
 const disabled=flag=>flag?'disabled':''
 const top='<div class="kw-top">'+ib('Workshop menu','bars',change(()=>w.menu=!w.menu),w.menu)+'<strong class="kw-brand">Workshop</strong>'+
 ib('Save local draft','floppy-disk',()=>w.save())+ib('Undo','rotate-left',()=>{w.h.undo();w.sync()},false,disabled(!w.h.past.length))+ib('Redo','rotate-right',()=>{w.h.undo(true);w.sync()},false,disabled(!w.h.future.length))+
 '<div class="kw-context">'+icon(icons[t]||'pen')+'<b>'+clean(t)+'</b>'+cluster+'</div>'+
 '<div class="kw-right">'+ib('Scene settings','sliders',change(()=>w.menu=!w.menu),w.menu)+ib('Scene Hierarchy','sitemap',browse,objects)+btn('Publish',()=>w.publish(),true)+tip(btn('Play',w.toggle),'Play').replace('Play</button>','Play <kbd>Tab</kbd></button>')+'</div></div>'
 const rail='<nav class="tools" aria-label="Build tools">'+Object.keys(tools).filter(c=>c!=='Weather'||w.v.weather).map(c=>ib(c,tools[c][0],()=>{if(c===cat&&t===tools[c][1]){w.collapsed=!w.collapsed;w.render()}else w.choose(c)},cat===c)).join('')+'</nav>'
 const mode=k=>btn(icon(icons[k])+k,()=>w.choose(cat,k),t===k)
 const modes=cat==='Weather'?'':row(...tools[cat].slice(1).map(mode),cat==='Terrain'&&w.m.terrain&&w.v.terrainPaint?
  btn(icon('paint-brush')+'Paint',()=>w.choose('Terrain','Paint'),t==='Paint'):'')
 const head=title(cat==='Objects'?'Props':cat,tools[cat][0],change(()=>w.collapsed=true))
 const selected=new Set(w.selection)
 function entry(a,i){
  const label=clean(a.name||kind(a)),id=a.id
  return '<div class="kw-item '+(id===w.id||selected.has(id)?'chosen':id===w.second?'second':'')+'" data-item="'+clean(id)+'">'+
  tip(btn(icon(icons[kind(a)]||'cube')+'<span>'+label+'</span>'+(treeModel.pins.has(id)?icon('thumbtack'):'')+'<small>'+(a.stairs?'→ '+(a.y+a.rise)+' ft':i+1)+'</small>',e=>choose(id,e.shiftKey,e.ctrlKey||e.metaKey)),a.name||kind(a))+
  ib('Center '+(a.name||kind(a)),'crosshairs',()=>w.v.focus(pos(a)))+ib('Delete '+(a.name||kind(a)),'trash-can',()=>w.edit(n=>remove(n,id)))+'</div>'
 }
 const groups=new Map(treeModel.rows.map(f=>[f.id,[]]))
 for(const a of list)groups.get(treeModel.of(a).id).push(a)
 const limits=w.limits??=new Map()
 const looking=w.search||w.typeFilter
 const current=treeModel.byId.get(w.activeGroup)
 const activeId=current?.y===w.y?current.id:'level:'+treeModel.physical(w.y)
 const expanded=w.expanded??=new Map([[activeId,true]])
 const nodeIds=new Set(nodes.map(a=>a.id))
 const picks=w.selection.filter(id=>nodeIds.has(id))
 function organize(fn,after){
  if(w.publishing)return
  const bands=h=>JSON.stringify([h?.pins??[],(h?.floors??[]).map(f=>[f.id,f.y])])
  const before=bands(w.m.buildHierarchy)
  w.h.edit(fn,true)
  w.floorMenu=null;after?.();w.save()
  if(before!==bands(w.m.buildHierarchy))w.v.preview(w.m)
  w.render()
 }
 function floorMenu(id){
  w.floorMenu=w.floorMenu===id?null:id
  w.render()
  w.el.querySelector('[data-floor-name]')?.focus({preventScroll:true})
 }
 function form(f){
  const elevation=f?.y??Math.max(...treeModel.rows.map(a=>a.y))+10
  const apply=()=>{
   const name=w.el.querySelector('[data-floor-name]').value
   const y=w.el.querySelector('[data-floor-height]')?.valueAsNumber??elevation
   let key
   organize(n=>{key=saveFloor(n,f?.id,name,y)},()=>{
    if(!f||f.id===activeId){w.activeGroup=key;w.y=y;w.id=w.multi=w.second=null}
    w.search='';w.typeFilter=''
   })
   w.el.querySelector('[data-floor="'+key+'"]')?.scrollIntoView({block:'nearest'})
  }
  return '<label>Name<input data-floor-name maxlength="64" placeholder="Floor name" value="'+clean(f?.name??'')+'"></label>'+
   (!f||f.custom?'<label>Base (ft)<input type="number" step="any" data-floor-height value="'+elevation+'"></label>':'')+
   row(btn(f?'Save name':'Create floor',apply).replace('<button ','<button data-floor-apply '),btn('Cancel',()=>floorMenu(null)))
 }
 const newer=w.floorMenu==='new'?'<div class="kw-floor-menu">'+form(null)+'<small>Organizes objects and sets a work plane. Draw a Floor for a walkable surface.</small></div>':''
 const physicalBases=new Set(floorBases(m))
 const tree=objects?treeModel.rows.map((f,rank)=>{
  const {id,y}=f,contents=groups.get(id)
  if(looking&&!contents.length)return ''
  const active=activeId===id
  if(w.reveal&&contents.some(a=>selected.has(a.id))){
   const primary=contents.findIndex(a=>a.id===w.id)
   limits.set(id,Math.floor((primary<0?contents.findIndex(a=>selected.has(a.id)):primary)/60)*60)
  }
  const open=expanded.get(id)??false
  const picked=contents.filter(a=>selected.has(a.id)).length
  const label=clean(f.name),start=Math.min(limits.get(id)??0,60*Math.floor(Math.max(0,contents.length-1)/60))
  const collapse=change(()=>{expanded.set(id,!open);w.floorMenu=null})
  const physical=physicalBases.has(y)
  const underground=physical&&undergroundAt(m,y)
  const flag=underground?'<i class="fa-solid fa-dungeon" aria-label="Underground" data-tooltip-text="Underground"></i>':''
  let menu=''
  if(w.floorMenu===id){
   const option=physical?btn(icon(underground?'square-check':'square')+'Underground',()=>{
    w.floorMenu=null;w.edit(n=>updateFloors(n,y))
   }).replace('class=""','role="menuitemcheckbox" aria-checked="'+!!underground+'" class="kw-underground"')+
   '<small>Applies to all slabs at '+y+' ft. Use Rooms → Detect room volumes before enabling.</small>':'<small>Draw a physical floor at this height to enable Underground.</small>'
   menu='<div class="kw-floor-menu" role="menu">'+form(f)+row(
    rank?btn('↑ Earlier',()=>organize(n=>reorder(n,id,-1))):'',
    rank<treeModel.rows.length-1?btn('↓ Later',()=>organize(n=>reorder(n,id,1))):'')+option+
    (f.custom?btn('Remove group',()=>organize(n=>ungroup(n,id)))+'<small>Objects return to automatic grouping. No geometry is deleted.</small>':'')+'</div>'
  }
  return '<div data-floor="'+id+'" class="kw-floor '+(active?'active':'')+'">'+
   (ib((open?'Collapse ':'Expand ')+label,open?'chevron-down':'chevron-right',collapse,false,'aria-expanded="'+!!open+'"'))+
   btn(icon('layer-group')+'<span>'+label+'</span>'+flag+'<small>'+(f.custom||!f.name.endsWith(' ft')?y+' ft · ':'')+contents.length+(!open&&picked?' · '+picked+' selected':'')+'</small>',()=>{w.floorMenu=null;w.openDeck(y,id)}).replace('<button ','<button data-tooltip-text="Right-click for floor settings" ')+
   ib('Settings for '+label,'ellipsis',()=>floorMenu(id),false,'aria-haspopup="menu" aria-expanded="'+(w.floorMenu===id)+'"')+'</div>'+menu+
   (open?(start?btn('Previous 60',change(()=>limits.set(id,start-60))):'')+contents.slice(start,start+60).map((a,i)=>entry(a,i+start)).join('')+(contents.length>start+60?btn('Next 60',change(()=>limits.set(id,start+60))):''):'')
 }).join(''):''
 const target=picks.length?select([['','Assign '+picks.length+' to floor…'],['auto','Automatic by height'],...treeModel.rows.map(f=>[f.id,f.name+' · '+f.y+' ft'])],'',value=>{
  if(value)organize(n=>assign(n,picks,value),()=>{w.reveal=true})
 }).replace('<select ','<select aria-label="Assign to floor" '):''
 const siblings=o?groups.get(treeModel.of(o).id):[],at=siblings.indexOf(o)
 const sorting=!multi&&o&&!looking?row(at>0?ib('Move row up','arrow-up',()=>organize(m=>reorder(m,o.id,-1,true),()=>w.reveal=true)):'',
  at>=0&&at<siblings.length-1?ib('Move row down','arrow-down',()=>organize(m=>reorder(m,o.id,1,true),()=>w.reveal=true)):''):''

 const tall=objects&&!looking&&!w.pts.length&&!w.pending&&suggestion(m,w.y)
 const suggest=tall&&o!==tall?btn(icon('layer-group')+'Tall wall · Add floor…',()=>{w.choose('Select');w.select(tall.id)}):''
 const docks='<div class="kw-docks">'+(!objects?'':'<section class="kw-card kw-objects">'+title('Scene Hierarchy','sitemap',browse)+
 '<div class="kw-section"><input data-search type="search" aria-label="Search objects" placeholder="Search objects…" value="'+clean(w.search)+'">'+filter+row(btn(icon('plus')+'New floor',()=>floorMenu('new')), '<small>'+list.length+' / '+nodes.length+'</small>') +suggest+target+sorting+'<small>Shift or Ctrl-click to toggle objects</small></div><div class="kw-list"></div><div class="kw-section">'+
 row(btn('↓ Floor',()=>w.floorStep(false)),btn('↑ Floor',()=>w.floorStep(true)))+
 row(btn('Roofs',change(()=>w.roof=!w.showRoof),w.showRoof),btn('Auto roofs',change(()=>{w.showEverything=false;w.roof=null}),w.roof==null))+btn('Show all floors',change(()=>{w.showEverything=true;w.roof=true}),w.showEverything&&w.showRoof)+'</div></section>')+'</div>'
 const actions=o&&cat==='Select'&&!multi?'<div class="kw-actions">'+ib('Center','crosshairs',()=>w.v.focus(pos(o)))+ib('Move selection','up-down-left-right',()=>w.choose('Select','Move'),t==='Move')+ib('Rotate 15°','rotate-right',()=>w.edit(n=>transform(n,o.id,0,0,0,Math.PI/12)))+ib('Delete selection','trash-can',()=>w.deleteSelection())+'</div>':''
 const bottom='<footer><span class="kw-state" role="status">'+clean(w.message||'Local draft · revision '+w.revision)+'</span>'+toggle('Grid','grid')+num('Snap · ft','snap')+num('Base','y')+
 '<span class="kw-keys">Alt · Free &nbsp; Esc · Cancel</span>'+ib('Toggle hints','circle-question',change(()=>w.hideHints=!w.hideHints),!w.hideHints)+ib('Zoom out','minus',()=>zoom(w,100))+ib('Fit objects','expand',()=>fit(w))+ib('Zoom in','plus',()=>zoom(w,-100))+'</footer>'
 const rows=newer+(tree||'<small>No matching objects</small>')
 return {top,rail,head,modes,docks,actions,bottom,ib,title,change,rows}
}

export function props(w,kit,layout){
 const {btn,icon,clean,row,select,num,toggle}=kit,{ib,title,change}=layout
 const locked=w.lockedTags??=[]
 const {groups,suggestion,results:found}=libraryView(w.query,locked,!w.byPack,w.alpha)
 const assets=new Set(w.m.fixtures.map(f=>paletteName(f.asset)))
 const results=w.usedOnly?found.filter(e=>assets.has(e.name)):found
 const pool=libraryView().results
 const read=key=>{try{const arr=JSON.parse(localStorage.getItem(key));if(Array.isArray(arr))return arr}catch{}return []}
 const known=a=>pool.some(p=>p.name===paletteName(a?.asset))
 const choices=key=>read(key).filter(known).map(a=>({...a,asset:paletteName(a.asset)}))
 const store=(key,list)=>localStorage.setItem(key,JSON.stringify([...list,...read(key).filter(a=>!known(a))]))
 const favorites=choices('kars.favorites'),recent=choices('kars.recent')
 const pick=(entry,preset)=>{
  const {name,arched}=entry
  const record={asset:name,arched}
  try{store('kars.recent',[record,...recent.filter(a=>a.asset!==name||a.arched!==arched)].slice(0,12))}catch{}
  if(!preset&&(treeOf(name)||treeOf(w.asset)))w.scale=1
  if(preset)Object.assign(w,{rotation:preset.rotation,scale:preset.scale,count:preset.count})
  if(w.tool!=='Prop')w.choose('Objects')
  pickAsset(w,name,arched)
 }
 const tile=(entry,preset)=>btn(thumbnail(entry.name,entry.arched)+'<span>'+clean(entry.label)+'</span>',()=>pick(entry,preset),w.asset===entry.name)
  .replace('<button ','<button data-asset="'+clean(entry.name)+'" data-arch="'+entry.arched+'" ')
 const library=()=>{w.textures=false;w.catalogOpen=true;w.render();w.el.querySelector('[data-library]')?.focus()}
 const save=()=>{
  const {asset,rotation,scale,count}=w
  store('kars.favorites',[{asset,rotation,scale,count},...favorites.filter(f=>f.asset!==asset||f.rotation!==rotation||f.scale!==scale)].slice(0,20));w.render()
 }
 const slider=(name,key,min,max,step)=>'<div class="kw-range">'+num(name,key)+'<input aria-label="'+name+' slider" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+w[key]+'" data-slider="'+key+'"></div>'
 const presetTiles=(arr,isFavorite)=>arr.map(f=>{
  const e=pool.find(p=>p.name===f.asset&&p.arched===!!f.arched)
  return e?tile({...e,label:e.label+(isFavorite?' ×'+f.scale+' · '+f.rotation+'°':'')},isFavorite?f:null):''
 }).join('')
 const config='<div class="kw-thumb">'+thumbnail(w.asset)+'<strong>'+clean(assetLabel(w.asset))+'</strong></div>'+
 row(btn(icon('book-open')+'Library',library).replace('<button ','<button aria-label="Library" '),ib('Save favorite preset','star',save))+
 (treeOf(w.asset)?treeInput(w,kit.field,true):slider('Scale','scale',.1,5,.1))+slider('Yaw °','rotation',0,360,5)+toggle('Surface','onSurface')+(w.asset==='Dining set'?num('Chairs','count'):'')+
 '<div class="kw-title">'+(recent.length?'Recent':'Quick picks')+'</div><div class="kw-tiles">'+(recent.length?presetTiles(recent.slice(0,6)):[...replacements.values()].map(name=>pool.find(p=>p.name===name)).map(e=>tile(e)).join(''))+'</div>'+
 (favorites.length?'<div class="kw-title">Favorites</div><div class="kw-tiles">'+presetTiles(favorites,true)+'</div>':'')
 if(!w.catalogOpen)return {config,dialog:''}
 const lock=()=>{if(suggestion){locked.push(suggestion);w.query='';library()}}
 w.lockTag=lock
 const scope=w.scope??'All props'
 const categories=['All props','Recent','Favorites',...(pool.some(e=>e.pack)?['Curse of Strahd']:[]),...new Set(pool.map(e=>e.type))]
 const match=(e,group)=>group==='All props'||e.pack===group||e.type===group||(['Recent','Favorites'].includes(group)&&(group==='Recent'?recent:favorites).some(f=>f.asset===e.name&&!!f.arched===e.arched))
 const tree=categories.map(c=>btn(icon(c==='Recent'?'clock':c==='Favorites'?'star':'folder')+clean(c)+'<small>'+results.filter(e=>match(e,c)).length+'</small>',change(()=>w.scope=c),scope===c)).join('')
 const visible=results.filter(e=>match(e,scope))
 const grid=scope==='Recent'||scope==='Favorites'?'<div class="kw-tiles">'+presetTiles((scope==='Recent'?recent:favorites).filter(f=>visible.some(e=>e.name===f.asset&&!!f.arched===e.arched)),scope==='Favorites')+'</div>':
 [...groups].map(([tag,arr])=>{const tiles=arr.filter(e=>visible.includes(e));return tiles.length?'<div class="kw-title">'+clean(tag)+'</div><div class="kw-tiles">'+tiles.map(e=>tile(e)).join('')+'</div>':''}).join('')
 const textures=w.textures
 const query=w.finishQuery??''
 const collections=w.hasSurfaces?[['Walls',finishes,w.tool==='Wall'?'wall':'face'],['Floors',floors,'floor'],['Roofs',roofTiles(w),'roof'],['Terrain',terrainTiles(w),'ground']]:[['Walls',finishes,w.tool==='Wall'?'wall':'face']]
 const matches=collections.flatMap(([,list])=>list).filter(f=>query.toLowerCase().split(/[#\s]+/).every(q=>(f.name+' '+f.tags).toLowerCase().includes(q)))
 const tabs=row(btn('Props',change(()=>w.textures=false),!textures),btn('Textures',change(()=>w.textures=true),textures))
 const sizes=row(...['Small','Medium','Large'].map((size,i)=>btn(size,change(()=>w.thumbSize=i),(w.thumbSize??1)===i)))
 const dialog='<div class="kw-shade"><section role="dialog" aria-modal="true" aria-label="Asset catalog" class="kw-card kw-library" data-size="'+(w.thumbSize??1)+'">'+title('Asset catalog','book-open',change(()=>w.catalogOpen=false))+
 '<nav>'+tabs+(textures?'<small>Surface finishes</small>':tree)+'</nav><div class="kw-results">'+
 (textures?'<div class="kw-title">Textures<span>'+matches.length+' results</span></div>'+
 '<div class="row"><input aria-label="Search finishes" type="search" data-library placeholder="Search finishes" value="'+clean(query)+'">'+btn('Clear',change(()=>w.finishQuery=''))+'</div>'+
 '<div class="kw-results-scroll">'+(!w.canFinish?'Update Kars 3D Support to paint wall faces.':matches.length?'<div class="kw-collections">'+collections.map(([label,list,key])=>{const visible=list.filter(f=>matches.includes(f));return visible.length?'<section><div class="kw-title">'+label+'</div>'+materialTiles(w,{btn},visible,key)+'</section>':''}).join('')+'</div>':'No matching finishes.')+'</div>'+sizes:
 '<div class="kw-title">Props &nbsp; / &nbsp; '+clean(scope)+'<span>'+visible.length+' results</span></div>'+
 '<div class="row"><input aria-label="Search" type="search" placeholder="Search names or #tags" value="'+clean(w.query)+'" data-library>'+btn('Clear',change(()=>{w.query='';w.lockedTags=[];w.scope=null;w.usedOnly=false}))+
 toggle('Used in scene','usedOnly')+btn('Group · '+(w.byPack?'Pack':'Tag'),change(()=>w.byPack=!w.byPack))+btn('Sort · '+(w.alpha?'Name':'Tag'),change(()=>w.alpha=!w.alpha))+'</div>'+
 '<div class="kw-tags">'+locked.map(tag=>btn('#'+clean(tag)+' ×',change(()=>w.lockedTags=locked.filter(k=>k!==tag)),true)).join('')+(suggestion?btn('Lock #'+clean(suggestion)+' ↵',lock):'')+'</div>'+
 '<div class="kw-results-scroll">'+(visible.length?grid:'<p>No matching props. Choose another category or clear filters.</p>')+'</div>'+sizes)+'</div></section></div>'
 return {config,dialog}
}
