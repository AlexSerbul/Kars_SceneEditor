import {applySection,splitSection} from './cliffs.mjs'
import {matches,pickAsset,libraryView} from './catalog.mjs'
import {sculpt,grade,brushes,bake,changeSamples,maxGrade} from './landscape.mjs'
import {library,capture,remember,forget} from './prefabs.mjs'
import {tools} from './workbench.mjs'
import {all,find,pos,remove,transform,joinRails} from './model.mjs'
import {detect,usableRoom} from './spaces.mjs'
import {check,uid,smooth,reshape} from './paths.mjs'
const clean=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
export function panel(w){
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
 const num=(label,key)=>field(label,w[key],v=>{w[key]=v;w.render()})
 const select=(items,current,fn)=>'<select data-set="'+action(e=>fn(e.value))+'">'+items.map(a=>{
  const [value,label]=Array.isArray(a)?a:[a,a]
  return '<option value="'+clean(value)+'" '+(value===current?'selected':'')+'>'+clean(label)+'</option>'
 }).join('')+'</select>'
 const toggle=(label,key)=>btn(label,()=>{w[key]=!w[key];w.render()},w[key]).replace('<button ','<button aria-pressed="'+!!w[key]+'" ')
 const edit=fn=>w.edit(next=>fn(find(next,w.id),next))
 const prop=(name,key,type='number')=>field(name,o[key],v=>edit(a=>{a[key]=v;if(a.stairs)a.authored=true}),type)
 const hints={
  Prop:'Choose from Library or search. Click a surface to place. R rotates.',Cut:'Select a base floor, then draw the area to remove.',
  Select:'Click an item. Shift-click to select a second.',Move:'Drag a handle to move, rotate or scale.',Insert:'Click an edge to add a vertex.',Curve:'Click beside an edge to bend it.',
  Door:'Click a wall at the current base height.',Window:'Click a wall to place a window.',Rail:w.railStart?'Click the same rim to finish the span.':w.railRange?'Click the start of the rail. Follow the rim in drawing order.':'Click a slab edge, cut rim or stair.',
  Stairs:'Click the foot and top. Ctrl + wheel adjusts rise.',Prop:'Click to place. R rotates the prop.',Light:'Click to place a light above the work plane.',
  Section:'Click a cliff to inspect and edit the connected section.',Samples:'Shift-click to add or remove samples. Choose 1 ft for fine adjustments.',Sample:'Click a surface to set Base. Shift-click a stair through its upper slab.',Groups:'Select a saved group and click to place it.',Portal:w.polygon?'Set Base for each point. Enter finishes.':'Click the two bottom corners.'
 }
 const hint=w.pending?'Review the preview. Confirm applies one edit. Esc cancels.':hints[t]??(brushes.includes(t)?'Drag to paint. Release to apply. Esc cancels.':t==='Road'?'Set Height before each point. Radius is half the road width.':t==='Breakline'?'Draw a path with separate left and right heights.':cat==='Terrain'?'Click the map to apply the selected tool.':w.mode==='Rect'?'Click opposite corners to draw a rectangle.':w.mode==='Circle'?'Click the center, then set the radius.':'Click corners. Enter to finish.')
 let html='<div class="tools" role="group" aria-label="Build tools">'+Object.entries(tools).map(([c,[glyph]])=>btn(icon(glyph)+c,()=>w.choose(c),cat===c).replace('<button ','<button aria-pressed="'+(cat===c)+'" ')).join('')+'</div>'
 html+='<div class="kw-card"><div class="kw-head"><header><strong>Workshop</strong><span>Build</span>'+btn('Play',w.toggle)+'</header>'
 html+=row(btn('Undo',()=>{w.h.undo();w.sync()}),btn('Redo',()=>{w.h.undo(true);w.sync()}),btn('Publish',()=>w.publish(),true))
 html+='<small role="status">'+clean(w.message||'Local draft · revision '+w.revision)+'</small></div>'
 html+='<div class="kw-scroll"><div class="kw-section"><div class="kw-title">'+cat+'</div>'
 html+=row(...tools[cat].slice(1).map(k=>btn(k,()=>w.choose(cat,k),t===k)))
 html+='<div class="kw-hint">'+hint+'</div></div><div class="kw-section"><div class="kw-title">Work plane · ft</div>'
 html+=row(num('Base','y'),num('Snap','snap'))+row(toggle('Grid','grid'),btn('Roofs',()=>{w.roof=!w.showRoof;w.render()},w.showRoof),btn('Center',()=>w.v.focus(o?.points||o?.mount?pos(o):{...m.origin,y:w.y})))
 if(w.decks.length>1)html+=row(btn('↓ Floor',()=>w.floorStep(false)),btn('↑ Floor',()=>w.floorStep(true)),btn('Auto roofs',()=>{w.roof=null;w.render()},w.roof==null))
 const size=w.bounds
 html+='<details class="kw-map" '+(w.mapOpen?'open':'')+'><summary>Scene · '+Number(size.width.toFixed(2))+' × '+Number(size.height.toFixed(2))+' ft'+(m.underground?' · Underground':'')+'</summary>'
 html+=row(btn(icon('mountain')+'Underground',()=>w.edit(n=>{n.underground=!n.underground}),m.underground===true).replace('<button ','<button aria-pressed="'+(m.underground===true)+'" '))
 html+='<div class="row"><label>Width <input type="number" step="5" data-width value="'+size.width+'"></label><label>Depth <input type="number" step="5" data-height value="'+size.height+'"></label></div>'
 html+=row(btn('Extend grid',()=>w.resize(el.querySelector('[data-width]').valueAsNumber,el.querySelector('[data-height]').valueAsNumber)),btn('+ 20 ft',()=>w.resize(size.width+20,size.height+20)))
 html+='<small>Feet · Grows around the center on Publish. Existing terrain stays in place.</small>'
 if(m.underground)html+='<small>Use Rooms → Detect room volumes. Connect stairs through a floor cut and group the adjoining volumes. Automatic ceilings block sight in Play. No roof model needed.</small>'
 html+='</details></div><div class="kw-section kw-config">'
 if(['Wall','Room','Cut','Floor','Foundation'].includes(t))html+=row(...['Path','Rect','Circle'].map(k=>btn(k,()=>{w.clearGhost();w.mode=k;w.pts=[];w.render()},w.mode===k)))
 if(['Wall','Room','Stairs','Portal','Gable','Shed','Cone','Zone','Teleport','Hazard'].includes(t))html+=num('Rise (ft)','rise')
 if(['Door','Window','Stairs'].includes(t))html+=num('Width (ft)','width')
 if(t==='Foundation')html+=toggle('Terrain + 1 ft','autoBase')
 if(t==='Wall')html+=row(toggle('Closed loop','closed'))
 if(t==='Portal')html+=toggle('Polygon · change Base per point','polygon')
 if(t==='Door')html+=row(toggle('Leaf','leaf'),toggle('Double','double'),toggle('Arch','arch'))
 if(t==='Stairs')html+=row(toggle('Filled','filled'))
 if(t==='Rail')html+=row(num('Side ±1','side'),num('Scale','scale'))+btn('Start and end',()=>{w.railRange=!w.railRange;w.railStart=null;w.render()},w.railRange)
 if(t==='Groups'){
  const presets=library(),current=presets.find(p=>p.id===w.prefab)
  html+=select([['','Saved group prefabs'],...presets.map(p=>[p.id,p.name])],w.prefab,v=>{w.prefab=v;w.rotation=0;w.scale=1;w.render()})
  if(current){
   html+='<small>'+current.parts.map(p=>clean(p.asset)).join(' · ')+'</small>'
   html+=row(num('Yaw','rotation'),num('Scale','scale'))+row(toggle('Surface','onSurface'),btn('Forget',async()=>{
    if(await foundry.applications.api.DialogV2.confirm({window:{title:'Remove saved group?'},content:'Existing instances stay on the map.'})){forget(w.prefab);w.prefab=null;w.render()}
   }))
  }else html+='<small>Group two or more props in Select, then Save group. Select a saved group here and click to place it.</small>'
 }
 if(t==='Prop'){
  const locked=w.lockedTags??=[]
  const {groups,suggestion,results}=libraryView(w.query,locked,!w.byPack,w.alpha)
  const options=[...new Set(results.map(e=>e.name))]
  const lock=()=>{if(suggestion){locked.push(suggestion);w.query='';w.catalogOpen=true;w.render();w.el.querySelector('input[type=search]')?.focus()}}
  html+=row(btn(icon('book-open')+'Library',()=>{w.catalogOpen=!w.catalogOpen;w.render()},w.catalogOpen),w.query||locked.length?btn('Clear',()=>{w.query='';w.lockedTags=[];w.render()}):'')
  html+='<input aria-label="Search" placeholder="Search Core or #tag" type="search" value="'+clean(w.query)+'" data-library>'
  if(locked.length||suggestion)html+='<div class="kw-tags">'+locked.map(tag=>btn('#'+clean(tag)+' ×',()=>{w.lockedTags=locked.filter(k=>k!==tag);w.render()},true)).join('')+(suggestion?btn('Lock #'+clean(suggestion)+' ↵',lock):'')+'</div>'
  w.lockTag=lock
  if(w.catalogOpen){
   html+='<div class="kw-library"><div class="kw-title">Object library · Core</div>'+row(btn('Group · '+(w.byPack?'Pack':'Tag'),()=>{w.byPack=!w.byPack;w.render()}),btn('Sort · '+(w.alpha?'Name':'Tag'),()=>{w.alpha=!w.alpha;w.render()}))
   html+='<small>Core · '+results.length+' results</small>'
   for(const [tag,tiles] of groups)html+='<div class="kw-title">'+tag+'</div><div class="kw-tiles">'+tiles.map(e=>btn(icon(e.icon)+e.label,()=>pickAsset(w,e.name,e.arched),e.name===w.asset).replace('<button ','<button data-asset="'+clean(e.name)+'" data-arch="'+e.arched+'" ')).join('')+'</div>'
   if(!results.length)html+='<small>No matches. Remove a tag or clear filters.</small>'
   html+='</div>'
  }
  html+=select([...(options.includes(w.asset)?[]:[['',options.length?'Choose a match':'No matching items']]),...options],w.asset,v=>{if(v)pickAsset(w,v,results.find(e=>e.name===v)?.arched)})
  if(!options.includes(w.asset))html+='<small>Placing '+clean(w.asset)+' until you choose another item.</small>'
  html+=row(num('Yaw','rotation'),num('Scale','scale'))
  let favorites=[]
  try{const data=JSON.parse(localStorage.getItem('kars.favorites')??'[]');if(Array.isArray(data))favorites=data.filter(f=>f&&matches().includes(f.asset))}catch{}
  html+=row(toggle('Surface','onSurface'),btn('★ Save preset',()=>{
   const {asset,rotation,scale,count}=w
   localStorage.setItem('kars.favorites',JSON.stringify([{asset,rotation,scale,count},...favorites].slice(0,20)));w.render()
  }))
  if(favorites.length)html+=select([['','Favorites'],...favorites.map((f,i)=>[String(i),f.asset+' ×'+f.scale+' · '+f.rotation+'°'])],'',i=>{if(i!==''){const {asset,rotation,scale,count}=favorites[i];Object.assign(w,{asset,rotation,scale,count,query:''});w.render()}})
  if(w.asset==='Dining set')html+=num('Chairs','count')
 }
 if(cat==='Zones')html+=select(['Box','Cylinder','Sphere'],w.zone,v=>{w.zone=v;w.render()})
 if(cat==='Terrain'&&m.terrain){
  html+=select(['Terrain','Sample','Samples','Raise','Lower','Level','Smooth','Shelf','Road','Breakline','Cliff','Slope','Auto','Section'],t,k=>w.choose('Terrain',k))
  if(!['Cliff','Slope','Auto','Section','Terrain','Sample','Samples'].includes(t))html+=row(num(t==='Breakline'?'Left':'Height','height'),t==='Shelf'?'':num('Radius','brush'))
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
  const layers=m.terrain.layers??[]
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
 if(cat==='Terrain'&&t==='Terrain')html+=row(num('Wide','terrainW'),num('Deep','terrainH'))+btn('Remove terrain',()=>w.edit(n=>n.terrain=null))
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
 if(!w.pending&&!['Select','Terrain','Objects'].includes(cat)&&!['Door','Rail','Window'].includes(t)&&(w.mode==='Path'||w.pts.length||t==='Portal'))html+=row(btn('Finish ↵',()=>w.finish()),btn('Back',()=>w.backPoint()))
 const list=all(m).filter(a=>a.points||a.mount).map(a=>[a.id,(a.orphan?'! ':'')+(a.kind==='Room'&&a.openTop===true?'☀ ':'')+(a.name||a.asset||a.kind)+' · '+a.id.slice(0,5)])
 html+='</div><div class="kw-section"><div class="kw-title">Selection <span>'+list.length+(list.length===1?' item':' items')+'</span></div>'+select([['','Select an item'],...list],w.id,v=>w.select(v))
 const kind=t==='Floor'||t==='Cut'?'Floor':t==='Wall'?'Wall':cat==='Select'&&['Floor','Wall'].includes(o?.kind)?o.kind:null
 if(kind&&!w.pending){
  const wall=kind==='Wall',base=o?.kind===kind?o:null,b=find(m,w.second)
  const why=!base?'Choose a base '+kind.toLowerCase()+' above.':wall&&!base.closed?'Open path. Draw a closed loop or rectangle to merge or cut.':
   !b?'Choose a second '+kind.toLowerCase()+' or Shift-click it in Select.':b.kind!==kind?'Match the shape types.':wall&&!b.closed?'The second wall must be closed.':
   b.y!==base.y?'Match the base elevations.':wall&&b.rise!==base.rise?'Match the wall heights.':!wall&&((base.depth??.5)!==(b.depth??.5)||!!base.noWalk!==!!b.noWalk)?'Match slab depth and walk settings.':''
  const op=(label,cut,disabled)=>btn(label,()=>cut&&!b&&!wall?drawCut():w.preview(b,cut)).replace('<button ',disabled?'<button disabled ':'<button ')
  function drawCut(){w.y=base.y;w.mode='Rect';w.choose('Floors','Cut')}
  html+='<div class="kw-pair"><div class="kw-title">'+kind+' boundaries</div>'
  if(base)html+=select([['','Second selection (Shift)'],...list.filter(([id])=>id!==base.id&&find(m,id)?.kind===kind)],w.second,v=>w.select(v,true))
  html+=row(op(wall?'Merge walls':'Merge floors',false,why),op(wall?'Cut walls':'Cut floor',true,why&&(wall||!base||b)))
  if(why)html+='<small>'+why+(!wall&&base&&!b?' Or use Cut floor to draw an opening.':'')+'</small>'
  else html+='<small>Merge joins both shapes. Cut subtracts the second from the first.</small>'
  html+='</div>'
 }
 if(o){
  html+=row(btn('Edit',()=>{w.y=o.y??o.mount.center.y;w.choose('Select')}),btn('Delete',()=>w.edit(n=>remove(n,w.id))))
  if(cat==='Select'||o.kind==='Room'||o.kind==='Portal'||m.zones.includes(o)){
   html+='<div class="kw-title">'+clean(o.asset||o.kind)+' inspector</div>'
   html+=prop('Name','name','text')
   if(!kind&&(o.points||o.mount))html+=select([['','Second selection (Shift)'],...list.filter(([id])=>id!==o.id)],w.second,v=>w.select(v,true))
   if(o.kind==='Wall'&&o.closed&&w.vertices?.length===2)html+=row(btn('Preview arc',()=>w.arc()),btn('Other arc',()=>w.arc(true)))
   if(['Wall','Floor','Room','Foundation','FloorCut'].includes(o.kind)||o.stairs&&o.authored)html+=row(btn('Smooth',()=>edit(a=>reshape(a,()=>smooth(a,w.vertex)))),btn('Sharp',()=>edit(a=>reshape(a,()=>smooth(a,w.vertex,false)))))
   if(o.kind==='Floor'){
    const cuts=m.objects.filter(c=>c.floorOwner===o.id)
    if(cuts.length)html+=btn('Edit cut',()=>w.select(cuts[0].id))
   }
   if(o.kind==='FloorCut')html+=btn('Parent floor',()=>w.select(o.floorOwner))
   if(o.points&&o.kind!=='Patch')html+=row(btn('Remove point',()=>edit(a=>{(a.knots??a.points).splice(w.vertex,1);a.bends?.splice(w.vertex,1);a.in?.splice(w.vertex,1);a.out?.splice(w.vertex,1);if(a.stairs){a.authored=true;a.levels?.splice(w.vertex,1);if(a.levels){const base=a.levels[0];a.levels=a.levels.map(h=>h-base)}}})),btn('Straighten',()=>edit(a=>reshape(a,()=>{a.bends=[];a.in=[];a.out=[]}))))
   if(o.kind==='Wall'||o.stairs||o.roof&&o.kind!=='Patch')html+=prop('Rise','rise')
   if(o.stairs?.slab)html+=btn('Rail stair opening',()=>w.rim())
   if(o.stairs)html+=prop('Width','width')+field('Heights',o.levels?.join(',')??'',v=>edit(a=>{a.levels=v?v.split(',').map(Number):null;a.authored=true}),'text')
   if(o.roof&&!o.roof.cone)html+=btn(find(m,w.second)?.roof?'Join roofs':'Trim by outline',()=>w.roofTrim())
   if(o.kind==='Floor')html+=row(prop('Depth','depth'),btn('Block walk',()=>edit(a=>a.noWalk=!a.noWalk),o.noWalk))
   if(o.kind==='Wall')html+=fold('Wall finishes',['front','back'].map(face=>field(face,'#'+(o[face]??0x897e70).toString(16).padStart(6,'0'),v=>edit(a=>a[face]=parseInt(v.slice(1),16)),'color')).join(''))
   if(o.roof&&o.kind!=='Patch')html+=row(btn('Turn roof',()=>edit(a=>a.roof.direction=(a.roof.direction+1)%4)),field('Eaves',o.roof.overhang,v=>edit(a=>a.roof.overhang=v)))
   if(['Wall','Floor','Foundation'].includes(o.kind))html+=field('Finish','#'+(o.tint??0x98765a).toString(16).padStart(6,'0'),v=>edit(a=>a.tint=parseInt(v.slice(1),16)),'color')
   if(o.rail){
    html+=row(field('Side ±1',o.rail.side,v=>edit(a=>a.rail.side=v)),prop('Scale','scale'))
    if(find(m,w.second)?.rail)html+=btn('Join rails',()=>edit((a,n)=>joinRails(n,a,find(n,w.second))))
    const index=Math.min(w.railIndex??0,o.rail.nodes.length-2)
    html+=select(o.rail.nodes.slice(1).map((end,i)=>[String(i),'Span '+i+' · '+o.rail.nodes[i].toFixed(1)+' – '+end.toFixed(1)+' ft']),String(index),v=>{w.railIndex=+v;w.render()})
    html+=row(btn('Bisect',()=>edit(a=>{
     const r=a.rail
     r.nodes.splice(index+1,0,(r.nodes[index]+r.nodes[index+1])/2)
     r.gaps=r.gaps.flatMap(g=>g===index?[g,g+1]:[g>index?g+1:g])
    })),btn(o.rail.gaps.includes(index)?'Restore':'Cut span',()=>edit(a=>{
     const r=a.rail
     r.gaps=r.gaps.includes(index)?r.gaps.filter(i=>i!==index):[...r.gaps,index]
    })),btn('Split',()=>edit((a,n)=>{
     check(index>0,'Select a span after the first')
     const b=structuredClone(a);b.id=uid()
     delete b.rail.fullLength;delete a.rail.fullLength
     b.rail.nodes=b.rail.nodes.slice(index);b.rail.gaps=b.rail.gaps.filter(i=>i>=index).map(i=>i-index)
     a.rail.nodes=a.rail.nodes.slice(0,index+1);a.rail.gaps=a.rail.gaps.filter(i=>i<index)
     n.fixtures.push(b)
    })))
   }
   if(o.rail)html+=field('Stations',o.rail.nodes.join(','),v=>edit(a=>a.rail.nodes=v.split(',').map(Number)),'text')+field('Gaps',o.rail.gaps.join(','),v=>edit(a=>a.rail.gaps=v?v.split(',').map(Number):[]),'text')
   if(o.mount&&!o.rail){
    html+=row(field('Yaw',Math.round(o.mount.heading*180/Math.PI),v=>edit((a,n)=>transform(n,a.id,0,0,0,v*Math.PI/180-a.mount.heading))),field('Size',o.mount.scale,v=>edit((a,n)=>transform(n,a.id,0,0,0,0,v/a.mount.scale))))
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
    if(['Table','Bed','Shelf','Chest','Chair'].includes(o.asset))html+=row(prop('Roll °','roll'),btn('Tip 90°',()=>edit(a=>a.roll=((a.roll??0)+90)%360)))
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
    html+=field('Wood','#'+(o.tint??0x875034).toString(16).padStart(6,'0'),v=>edit(a=>a.tint=parseInt(v.slice(1),16)),'color')
   }
   if(o.asset==='Light')html+=row(prop('Power','power'),prop('Range','range'))+field('Color','#'+(o.color??0xffbb77).toString(16).padStart(6,'0'),v=>edit(a=>a.color=parseInt(v.slice(1),16)),'color')
   for(const op of o.openings??[]){
    const update=fn=>edit(a=>fn(a.openings.find(p=>p.id===op.id)))
    html+='<hr>'+(op.window?'Window':'Doorway')
    html+=row(field('At',op.distance,v=>update(p=>p.distance=v)),field('Width',op.width,v=>update(p=>p.width=v)))
    html+=row(field('High',op.height,v=>update(p=>p.height=v)),btn('Remove',()=>edit(a=>a.openings.splice(a.openings.findIndex(p=>p.id===op.id),1))))
    html+=btn('Arched',()=>update(p=>p.arch=!p.arch),op.arch)
    if(!op.window)html+=row(btn('Leaf',()=>update(p=>p.leaf=!p.leaf),op.leaf),btn('Secret',()=>update(p=>p.secret=!p.secret),op.secret),btn('Swing',()=>update(p=>p.reverse=!p.reverse)))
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
 html+='</div><div class="kw-section kw-end">'+fold('Draft options',row(btn('Export draft',()=>foundry.utils.saveDataToFile(JSON.stringify(m,null,2),'application/json','workshop-draft.json')),btn('Discard',async()=>{
  if(await foundry.applications.api.DialogV2.confirm({window:{title:'Discard local edits?'},content:'<p>Keep the published version and leave Build?</p>'})){w.store.clear();await w.toggle()}
 })))
 html+='<small>Alt · Free placement &nbsp; Esc · Cancel<br>Right-click · Undo point</small></div></div></div>'
 const view=cat+'/'+t+(w.pending?'/pending':'')
 const same=el.dataset.view===view
 el.dataset.view=view
 if(w.pending){
  html='<div></div><div class="kw-card"><div class="kw-section"><div class="kw-title">Preview</div><small>Review the gold boundary. Esc cancels.</small>'+row(btn('Confirm',()=>w.edit(n=>Object.assign(n,w.result)),true),btn('Cancel',()=>{w.cancelPreview();w.render()}))+'</div></div>'
 }
 el.innerHTML=html
 const mapPanel=el.querySelector('.kw-map')
 if(mapPanel)mapPanel.ontoggle=()=>{if(mapPanel.isConnected)w.mapOpen=mapPanel.open}
 if(w.message&&!w.pending)w.note(w.message)
 if(!w.pending)el.querySelector('.kw-scroll').scrollTop=same?scroll:0
 el.querySelectorAll('button.on:not([aria-pressed])').forEach(b=>{if(!['Publish','Confirm'].includes(b.textContent))b.setAttribute('aria-pressed','true')})
 function run(fn){try{Promise.resolve(fn()).catch(e=>w.note(e.message))}catch(e){w.note(e.message)}}
 el.onclick=e=>{const b=e.target.closest('[data-go]');if(b&&!w.publishing){b.blur();run(actions[b.dataset.go])}}
 el.onpointerdown=e=>{
  const tile=e.target.closest('[data-asset]')
  if(!tile||e.button!==0||w.publishing)return
  const {asset,arch}=tile.dataset
  w.tileDrag={id:e.pointerId,x:e.clientX,y:e.clientY,arm:()=>pickAsset(w,asset,arch==='true')}
 }
 el.oninput=e=>{
  if(!e.target.hasAttribute('data-library'))return
  const i=e.target.selectionStart
  w.query=e.target.value;w.catalogOpen=true;w.render()
  const search=el.querySelector('[data-library]')
  search.focus({preventScroll:true});search.setSelectionRange(i,i)
 }
 el.onkeydown=e=>{
  if(!e.target.hasAttribute('data-library'))return
  if(e.key==='Enter'){e.preventDefault();w.lockTag()}
  if(e.key==='Escape'){w.catalogOpen=false;w.render()}
 }
 el.onchange=e=>{const f=e.target;if(f.dataset.set!=null&&!w.publishing)run(()=>actions[f.dataset.set](f))}
}
