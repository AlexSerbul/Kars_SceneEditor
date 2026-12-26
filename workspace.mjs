import {treeOf,treeInput} from './trees.mjs'
import {finishes,materialTiles,floors,grounds,roofTiles} from './materials.mjs'
import {floorBases,undergroundAt,updateFloors} from './spaces.mjs'
import {all,pos,remove,transform} from './model.mjs'
import {libraryView,pickAsset,paletteName,replacements} from './catalog.mjs'
import {thumbnail} from './previews.mjs'
export const shortcuts={v:'Select',t:'Terrain',w:'Walls',b:'Floors',s:'Stairs',h:'Roofs',u:'Rooms',p:'Objects',z:'Zones'}
const icons={Chair:'chair',Bed:'bed',Table:'table',Chest:'box',Shelf:'book',Torch:'fire',Select:'arrow-pointer',Move:'up-down-left-right',Insert:'circle-plus',Curve:'bezier-curve',Material:'paint-roller',Wall:'archway',Door:'door-open',Window:'window-maximize',Floor:'layer-group',Cut:'scissors',Foundation:'cubes',Stairs:'stairs',Rail:'grip-lines-vertical',Gable:'house',Flat:'minus',Shed:'caret-up',Cone:'mountain',Prop:'chair',Groups:'object-group',Light:'lightbulb',Room:'vector-square',Portal:'person-through-window',Zone:'draw-polygon',Hazard:'triangle-exclamation',Teleport:'location-dot',Terrain:'mountain',Sample:'eye-dropper',Path:'draw-polygon',Rect:'vector-square',Circle:'circle'}
const kind=o=>o.asset||o.kind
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
 const nodes=items(w),types=[...new Set(nodes.map(kind))].sort()
 if(!types.includes(w.typeFilter))w.typeFilter=''
 const list=nodes.filter(a=>filtered(w,a))
 const objects=w.objectsOpen??innerWidth>=1050
 const browse=change(()=>{w.floorMenu=null;w.objectsOpen=!objects})
 const decks=floorBases(m).reverse()
 const floorAt=y=>decks.find(d=>d<=y)??decks.at(-1)
 const levelOf=a=>floorAt(a.mount?.center.y??a.y)
 const choose=(id,second=false)=>{
  if(!second){w.y=levelOf(nodes.find(n=>n.id===id));w.choose('Select')}
  w.select(id,second)
 }
 const filter=select([['','All types'],...types],w.typeFilter,changeType).replace('<select ','<select aria-label="Filter by type" ')
 function changeType(value){w.typeFilter=value;w.multi=null;w.render()}
 const multi=w.multi?.length
 const allBtn=btn(multi?'Clear '+multi:'Select all',()=>{
  if(multi){w.select(null);return}
  if(!list.length)return w.note('No matching objects')
  w.select(list[0].id);w.multi=list.map(n=>n.id);w.render()
 })
 const cluster=cat==='Select'?filter+allBtn+(multi?btn('Delete '+multi,()=>w.deleteSelection()):'')
  :t==='Material'?'<span>'+finishes.find(f=>f.key===w.finishKey).name+'</span>'
  :t==='Prop'||t==='Groups'?(t==='Prop'&&treeOf(w.asset)?treeInput(w,kit.field):num('Scale','scale'))+num('Yaw °','rotation')
  :(['Door','Window','Stairs'].includes(t)?num('Width','width'):'')+(['Wall','Door','Window','Stairs','Room','Gable','Cone','Shed','Portal'].includes(t)?num('Rise','rise'):'')+num('Base','y')
 const disabled=flag=>flag?'disabled':''
 const top='<div class="kw-top">'+ib('Workshop menu','bars',change(()=>w.menu=!w.menu),w.menu)+'<strong class="kw-brand">Workshop</strong>'+
 ib('Save local draft','floppy-disk',()=>w.save())+ib('Undo','rotate-left',()=>{w.h.undo();w.sync()},false,disabled(!w.h.past.length))+ib('Redo','rotate-right',()=>{w.h.undo(true);w.sync()},false,disabled(!w.h.future.length))+
 '<div class="kw-context">'+icon(icons[t]||'pen')+'<b>'+clean(t)+'</b>'+cluster+'</div>'+
 '<div class="kw-right">'+ib('Scene settings','sliders',change(()=>w.menu=!w.menu),w.menu)+ib('Scene Hierarchy','sitemap',browse,objects)+btn('Publish',()=>w.publish(),true)+tip(btn('Play',w.toggle),'Play').replace('Play</button>','Play <kbd>Tab</kbd></button>')+'</div></div>'
 const rail='<nav class="tools" aria-label="Build tools">'+Object.entries(shortcuts).map(([key,c])=>ib(c,tools[c][0],()=>{if(c===cat&&t===tools[c][1]){w.collapsed=!w.collapsed;w.render()}else w.choose(c)},cat===c,'data-key="'+key.toUpperCase()+'"').replace('data-tooltip-text="'+c+'"','data-tooltip-text="'+c+' · '+key.toUpperCase()+'"')).join('')+'</nav>'
 const mode=k=>btn(icon(icons[k])+k,()=>w.choose(cat,k),t===k)
 const modes=row(...tools[cat].slice(1).map(mode))
 const head=title(cat==='Objects'?'Props':cat,tools[cat][0],change(()=>w.collapsed=true))
 const selected=new Set(w.multi)
 function entry(a,i){
  const label=clean(a.name||kind(a)),id=a.id
  return '<div class="kw-item '+(id===w.id||selected.has(id)?'chosen':id===w.second?'second':'')+'" data-item="'+clean(id)+'">'+
  tip(btn(icon(icons[kind(a)]||'cube')+'<span>'+label+'</span><small>'+(a.stairs?'→ '+(a.y+a.rise)+' ft':i+1)+'</small>',e=>choose(id,e.shiftKey)),a.name||kind(a))+
  ib('Center '+(a.name||kind(a)),'crosshairs',()=>w.v.focus(pos(a)))+ib('Delete '+(a.name||kind(a)),'trash-can',()=>w.edit(n=>remove(n,id)))+'</div>'
 }
 const floors=new Map(decks.map(y=>[y,[]]))
 for(const a of list)floors.get(levelOf(a)).push(a)
 const expanded=w.expanded??=new Map(),limits=w.limits??=new Map()
 const looking=w.search||w.typeFilter
 function floorMenu(y){
  w.floorMenu=w.floorMenu===y?null:y
  w.render()
  w.el.querySelector('.kw-underground')?.focus({preventScroll:true})
 }
 const tree=objects?[...floors].map(([y,contents])=>{
  if(looking&&!contents.length)return ''
  const active=floorAt(w.y)===y
  if(w.reveal&&contents.includes(o)){
   expanded.set(y,true)
   limits.set(y,Math.max(limits.get(y)??60,contents.indexOf(o)+1))
  }
  const open=!!looking||expanded.get(y)===true||(!expanded.has(y)&&active)
  const label=y===0?'Ground floor':(y>0?'+':'')+y+' ft'
  const limit=limits.get(y)??60
  const collapse=change(()=>{expanded.set(y,!open);w.floorMenu=null})
  const underground=undergroundAt(m,y)
  const flag=underground?'<i class="fa-solid fa-dungeon" aria-label="Underground" data-tooltip-text="Underground"></i>':''
  const checked=underground?'true':'false'
  const option=btn(icon(underground?'square-check':'square')+'Underground',()=>{
   w.floorMenu=null;w.edit(n=>updateFloors(n,y))
   w.el.querySelector('[data-floor="'+y+'"] [aria-haspopup]')?.focus({preventScroll:true})
  }).replace('class=""','role="menuitemcheckbox" aria-checked="'+checked+'" class="kw-underground"')
  const shared=m.objects.filter(a=>(a.kind==='Floor'||a.kind==='Foundation')&&a.y===y).length
  const scope=shared>1?'All '+shared+' slabs at '+y+' ft share this setting.':'Applies across the '+y+' ft band.'
  const menu=w.floorMenu===y?'<div class="kw-floor-menu" role="menu">'+option+'<small>'+scope+' Native level links stay unchanged.</small><small>Enclose the playable area and use Rooms → Detect room volumes. Without rooms, players may see darkness.</small></div>':''
  return '<div data-floor="'+y+'" class="kw-floor '+(active?'active':'')+'">'+
   (looking?icon('magnifying-glass'):ib((open?'Collapse ':'Expand ')+label,open?'chevron-down':'chevron-right',collapse,false,'aria-expanded="'+!!open+'"'))+
   btn(icon('layer-group')+label+flag+'<small>'+contents.length+'</small>',change(()=>{w.y=y;expanded.set(y,true)})).replace('<button ','<button data-tooltip-text="Right-click for floor settings" ')+
   ib('Settings for '+label,'ellipsis',()=>floorMenu(y),false,'aria-haspopup="menu" aria-expanded="'+(w.floorMenu===y)+'"')+'</div>'+menu+
   (open?contents.slice(0,limit).map(entry).join('')+(contents.length>limit?btn('Show more',change(()=>limits.set(y,limit+60))):''):'')
 }).join(''):''
 const docks='<div class="kw-docks">'+(!objects?'':'<section class="kw-card kw-objects">'+title('Scene Hierarchy','sitemap',browse)+
 '<div class="kw-section"><input data-search type="search" aria-label="Search objects" placeholder="Search objects…" value="'+clean(w.search)+'">'+filter+'<div class="kw-title">Floors<span>'+list.length+' of '+nodes.length+' objects</span></div></div><div class="kw-list">'+(tree||'<small>No matching objects</small>')+'</div><div class="kw-section">'+
 row(btn('↓ Floor',()=>w.floorStep(false)),btn('↑ Floor',()=>w.floorStep(true)))+
 row(btn('Roofs',change(()=>w.roof=!w.showRoof),w.showRoof),btn('Auto roofs',change(()=>w.roof=null),w.roof==null))+'</div></section>')+'</div>'
 const actions=o&&cat==='Select'&&!multi?'<div class="kw-actions">'+ib('Center','crosshairs',()=>w.v.focus(pos(o)))+ib('Move selection','up-down-left-right',()=>w.choose('Select','Move'),t==='Move')+ib('Rotate 15°','rotate-right',()=>w.edit(n=>transform(n,o.id,0,0,0,Math.PI/12)))+ib('Delete selection','trash-can',()=>w.deleteSelection())+'</div>':''
 const bottom='<footer><span class="kw-state" role="status">'+clean(w.message||'Local draft · revision '+w.revision)+'</span>'+toggle('Grid','grid')+num('Snap · ft','snap')+num('Base','y')+
 '<span class="kw-keys">Alt · Free &nbsp; Esc · Cancel</span>'+ib('Toggle hints','circle-question',change(()=>w.hideHints=!w.hideHints),!w.hideHints)+ib('Zoom out','minus',()=>zoom(w,100))+ib('Fit objects','expand',()=>fit(w))+ib('Zoom in','plus',()=>zoom(w,-100))+'</footer>'
 return {top,rail,head,modes,docks,actions,bottom,ib,title,change}
}

export function props(w,kit,layout){
 const {btn,icon,clean,row,select,num,toggle}=kit,{ib,title,change}=layout
 const locked=w.lockedTags??=[]
 const {groups,suggestion,results:found}=libraryView(w.query,locked,!w.byPack,w.alpha)
 const assets=new Set(w.m.fixtures.map(f=>paletteName(f.asset)))
 const openings=w.m.objects.flatMap(a=>a.openings??[])
 const results=w.usedOnly?found.filter(e=>assets.has(e.name)||openings.some(op=>!!op.arch===e.arched&&(op.window?'Window':op.leaf?'Single door':op.width>=10?'Big doorway':'Doorway')===e.name)):found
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
 const config='<div class="kw-thumb">'+thumbnail(w.asset)+'<strong>'+clean(w.asset)+'</strong></div>'+
 row(btn(icon('book-open')+'Library <kbd>F</kbd>',library).replace('<button ','<button aria-label="Library" '),ib('Save favorite preset','star',save))+
 (treeOf(w.asset)?treeInput(w,kit.field,true):slider('Scale','scale',.1,5,.1))+slider('Yaw °','rotation',0,360,5)+toggle('Surface','onSurface')+(w.asset==='Dining set'?num('Chairs','count'):'')+
 '<div class="kw-title">'+(recent.length?'Recent':'Quick picks')+'</div><div class="kw-tiles">'+(recent.length?presetTiles(recent.slice(0,6)):[...replacements.values()].map(name=>pool.find(p=>p.name===name)).map(e=>tile(e)).join(''))+'</div>'+
 (favorites.length?'<div class="kw-title">Favorites</div><div class="kw-tiles">'+presetTiles(favorites,true)+'</div>':'')
 if(!w.catalogOpen)return {config,dialog:''}
 const lock=()=>{if(suggestion){locked.push(suggestion);w.query='';library()}}
 w.lockTag=lock
 const scope=w.scope??'All props'
 const categories=['All props','Recent','Favorites',...new Set(pool.map(e=>e.type))]
 const match=(e,group)=>group==='All props'||e.type===group||(['Recent','Favorites'].includes(group)&&(group==='Recent'?recent:favorites).some(f=>f.asset===e.name&&!!f.arched===e.arched))
 const tree=categories.map(c=>btn(icon(c==='Recent'?'clock':c==='Favorites'?'star':'folder')+c+'<small>'+results.filter(e=>match(e,c)).length+'</small>',change(()=>w.scope=c),scope===c)).join('')
 const visible=results.filter(e=>match(e,scope))
 const grid=scope==='Recent'||scope==='Favorites'?'<div class="kw-tiles">'+presetTiles((scope==='Recent'?recent:favorites).filter(f=>visible.some(e=>e.name===f.asset&&!!f.arched===e.arched)),scope==='Favorites')+'</div>':
 [...groups].map(([tag,arr])=>{const tiles=arr.filter(e=>visible.includes(e));return tiles.length?'<div class="kw-title">'+tag+'</div><div class="kw-tiles">'+tiles.map(e=>tile(e)).join('')+'</div>':''}).join('')
 const textures=w.textures
 const query=w.finishQuery??''
 const collections=w.hasSurfaces?[['Walls',finishes,w.tool==='Wall'?'wall':'face'],['Floors',floors,'floor'],['Roofs',w.v.roofSurfaces>=5?roofTiles:roofTiles.slice(0,3),'roof'],['Terrain',grounds,'ground']]:[['Walls',finishes,w.tool==='Wall'?'wall':'face']]
 const matches=collections.flatMap(([,list])=>list).filter(f=>query.toLowerCase().split(/[#\s]+/).every(q=>(f.name+' '+f.tags).toLowerCase().includes(q)))
 const tabs=row(btn('Props',change(()=>w.textures=false),!textures),btn('Textures',change(()=>w.textures=true),textures))
 const sizes=row(...['Small','Medium','Large'].map((size,i)=>btn(size,change(()=>w.thumbSize=i),(w.thumbSize??1)===i)))
 const dialog='<div class="kw-shade"><section role="dialog" aria-modal="true" aria-label="Asset catalog" class="kw-card kw-library" data-size="'+(w.thumbSize??1)+'">'+title('Asset catalog','book-open',change(()=>w.catalogOpen=false))+
 '<nav>'+tabs+(textures?'<small>Surface finishes</small>':tree)+'</nav><div class="kw-results">'+
 (textures?'<div class="kw-title">Textures<span>'+matches.length+' results</span></div>'+
 '<div class="row"><input aria-label="Search finishes" type="search" data-library placeholder="Search finishes" value="'+clean(query)+'">'+btn('Clear',change(()=>w.finishQuery=''))+'</div>'+
 '<div class="kw-results-scroll">'+(!w.canFinish?'Update Kars 3D Support to paint wall faces.':matches.length?'<div class="kw-collections">'+collections.map(([label,list,key])=>{const visible=list.filter(f=>matches.includes(f));return visible.length?'<section><div class="kw-title">'+label+'</div>'+materialTiles(w,{btn},visible,key)+'</section>':''}).join('')+'</div>':'No matching finishes.')+'</div>'+sizes:
 '<div class="kw-title">Core &nbsp; / &nbsp; '+scope+'<span>'+visible.length+' results</span></div>'+
 '<div class="row"><input aria-label="Search" type="search" placeholder="Search names or #tags" value="'+clean(w.query)+'" data-library>'+btn('Clear',change(()=>{w.query='';w.lockedTags=[];w.scope=null;w.usedOnly=false}))+
 toggle('Used in scene','usedOnly')+btn('Group · '+(w.byPack?'Pack':'Tag'),change(()=>w.byPack=!w.byPack))+btn('Sort · '+(w.alpha?'Name':'Tag'),change(()=>w.alpha=!w.alpha))+'</div>'+
 '<div class="kw-tags">'+locked.map(tag=>btn('#'+clean(tag)+' ×',change(()=>w.lockedTags=locked.filter(k=>k!==tag)),true)).join('')+(suggestion?btn('Lock #'+clean(suggestion)+' ↵',lock):'')+'</div>'+
 '<div class="kw-results-scroll">'+(visible.length?grid:'<p>No matching props. Choose another category or clear filters.</p>')+'</div>'+sizes)+'</div></section></div>'
 return {config,dialog}
}
