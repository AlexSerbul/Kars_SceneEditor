import {planBreach,pointerBreach,installBreach,seed} from './breaches.mjs'
import {railInput} from './rail-placement.mjs'
import {routes,snapRoad,snapEdge,makeRoad} from './roads.mjs'
import {assign,hierarchy} from './hierarchy.mjs'
import {setOverhang,foundationTop,makeEntry} from './foundation.mjs'
import {divide,threshold} from './divisions.mjs'
import {hasColors} from './colors.mjs'
import {treeOf,atHeight,feet} from './trees.mjs'
import {catalog as coreProps} from './core-index.mjs'
import {placeWall} from './joins.mjs'
import {finishes,dressWall} from './materials.mjs'
import {filtered} from './workspace.mjs'
import {quickPaint,undergroundIssues,floorBases} from './spaces.mjs'
import {fitSpan} from './placement.mjs'
import {stone,section} from './cliffs.mjs'
import {paintFace,uid,dist,lerp,flat,xyz,check,nearest,contains,outline,booleanFloor,wallBoolean,smooth,split,reshape,withoutArc,length,at,runs} from './paths.mjs'
import {find,all,pos,fixture,wallPreview,propPreview,transform,remove,prepare,fitPillars} from './model.mjs'
import {instantiate,library} from './prefabs.mjs'
import {grade,sculpt,brushes,radialBrush,maxStrength,stroke,samplePoint} from './landscape.mjs'
import {trim,openingGuide} from './roofs.mjs'
import {draw} from './overlay.mjs'
import {panel} from './panel.mjs'
export const tools={
 Select:['arrow-pointer','Select','Move','Insert','Curve'],
 Terrain:['mountain','Terrain','Sample'],
 Weather:['cloud-rain','Weather'],
 Roads:['road','Draw','Reshape'],
 Walls:['archway','Wall','Door','Window','Breach','Material'],
 Floors:['layer-group','Floor','Foundation','Cut'],
 Stairs:['stairs','Stairs','Rail'],
 Roofs:['house','Gable','Flat','Shed','Cone'],
 Rooms:['vector-square','Room','Portal'],
 Objects:['chair','Prop','Light','Groups'],
 Zones:['location-dot','Zone','Hazard','Teleport']
}
export class Workbench{
 constructor(scene,api,h,store,toggle){
  Object.assign(this,{breachHeight:10,breachAngle:8,breachLean:0,breachSill:0,breachRough:80,breachSeed:seed(),stairStyle:"wood",entryStyle:"stone",roadFlat:25,roadWidth:10,scene,api,h,store,toggle,v:api.authoring,...stone,cliffCells:[],samples:[],category:'Floors',tool:'Floor',mode:'Rect',pts:[],y:0,rise:10,width:6,scale:1,rotation:0,count:4,asset:'Trestle table',finishKey:'stone',wallKey:'house',floorKey:'plank',separatorKey:'oak',separatorWidth:.5,seamIndex:0,roofKey:'pantile',terrainKey:'grass',paintKey:'earth',paintSoftness:55,paintOpacity:100,grid:true,snap:2.5,roof:null,polygon:false,zone:'Box',leaf:true,arch:false,double:false,closed:false,side:1,brush:5,brushStrength:100,height:1,shoulder:3,low:0,onSurface:true,autoBase:true,foundationHeight:1,overhang:.25,entryWidth:6,entryRun:8,entryBase:0,terrainW:100,terrainH:100})
 }
 get m(){return this.h.map}
 get sel(){return find(this.m,this.id)}
 mount(){
  this.el=document.createElement('section');this.el.id='kars-workshop';this.el.className='standard-form themed theme-dark'
  this.svg=document.createElementNS('http://www.w3.org/2000/svg','svg');this.svg.id='kars-guides'
  document.body.append(this.svg,this.el);document.body.classList.add('kars-building')
  this.off=this.v.overlay(()=>{
   draw(this)
   if(this.tool!=='Material'||!this.pointer||this.ghostFrame!=null)return
   // Camera motion can change the pointed face even at a stationary cursor.
   const view=this.v.project({x:0,y:this.y,z:0}).concat(this.v.project({x:5,y:this.y,z:5}))
   if(!this.faceView||view.some((v,i)=>Math.abs(v-this.faceView[i])>.01)){
    this.faceView=view
    this.faceInput({...this.pointer,type:'pointermove'})
   }
  })
  this.wheel=e=>{
   if(!e.target.matches('#kars3d canvas'))return
   const asset=this.asset,step=-Math.sign(e.deltaY)
   if(this.category==='Terrain'&&radialBrush(this.tool)&&(e.shiftKey||e.ctrlKey)){
    e.stopImmediatePropagation();e.preventDefault()
    const paint=this.tool==='Paint',key=e.ctrlKey?(paint?'paintOpacity':'brushStrength'):'brush'
    if(e.ctrlKey&&paint)this.paintOpacity=Math.min(100,Math.max(5,this.paintOpacity+step*5))
    else if(e.ctrlKey)this.brushStrength=Math.min(maxStrength(this.tool),Math.max(5,Math.min(this.brushStrength,maxStrength(this.tool))+step*5))
    else this.brush=Math.min(paint?100:Infinity,Math.max(.5,this.brush+step*.5))
    const field=this.el.querySelector('[data-brush="'+key+'"]')
    if(field)field.value=this[key]
    const point=this.brushPoint(e)
    if(point)this.cursor=flat(point)
    draw(this)
    return
   }
   if(e.ctrlKey&&this.tool==='Stairs'){if(this.pts.length)this.rise=Math.max(1,this.rise+step);else this.y+=step}
   else if(e.ctrlKey&&this.tool==='Prop')this.rotation+=5*step
   else if(e.shiftKey&&this.tool==='Prop'&&treeOf(this.asset))Object.assign(this,atHeight(this.asset,Math.min(60,Math.max(.5,feet(this)+step))))
   else if(e.shiftKey&&this.tool==='Prop')this.scale=Math.max(.1,Number((this.scale+.1*step).toFixed(10)))
   else return
   e.stopImmediatePropagation();e.preventDefault()
   if(this.tool!=='Prop'||asset!==this.asset)return this.render()
   this.updatePlacement(e.ctrlKey?'rotation':treeOf(asset)?'treeFeet':'scale',e)
  }
  this.gesture=new AbortController()
  const opts={signal:this.gesture.signal,capture:true}
  window.addEventListener('pointerdown',e=>{
   if(this.floorMenu!=null&&!e.target.closest?.('.kw-floor-menu,[data-floor]')){
    this.floorMenu=null;this.el.querySelector('.kw-floor-menu')?.remove()
    this.el.querySelector('[data-floor] [aria-expanded=true][aria-haspopup]')?.setAttribute('aria-expanded','false')
   }
  },opts)
  window.addEventListener('pointerout',e=>{if(this.pointer&&e.target.matches?.('#kars3d canvas')){this.leaveHover();this.cursor=null;draw(this)}},opts)
  window.addEventListener('pointermove',e=>{
   if(e.buttons!==1)return
   if(this.faceStart&&dist(this.faceStart,{x:e.clientX,y:e.clientY})>4)this.faceStart=null
   const tile=this.tileDrag
   if(tile?.id===e.pointerId){
    if(!tile.armed&&Math.hypot(tile.x-e.clientX,tile.y-e.clientY)>5){
     tile.armed=true;tile.arm()
    }
    if(tile.armed&&e.target.matches?.('#kars3d canvas'))this.input(e)
   }else if((this.drag||this.roadGrab?.index>=0)&&e.target.matches?.('#kars3d canvas'))this.input(e)
  },opts)
  for(const type of ['pointercancel','blur'])window.addEventListener(type,()=>{this.tileDrag=this.roadGrab=null;this.cancelDrag();this.leaveHover()},{signal:this.gesture.signal})
  window.addEventListener('pointerup',e=>{
   const tile=this.tileDrag
   this.tileDrag=null
   if(!e.target.matches?.('#kars3d canvas')){this.roadGrab=null;if(this.drag)this.cancelDrag();return}
   // Support forwards the actual release. A tile drag began over the panel,
   // so supply its missing board anchor at the drop point.
   if(tile?.armed&&tile.id===e.pointerId&&e.button===0){
    this.start={x:e.clientX,y:e.clientY}
   }
  },opts)
  window.addEventListener('wheel',this.wheel,{capture:true,passive:false})
  window.addEventListener('resize',()=>{clearTimeout(this.reflow);this.reflow=setTimeout(()=>{if(this.el.isConnected)this.render()},130)},opts)
  this.render()
 }
 destroy(){
  try{this.clearGhost();this.endStroke()}
  finally{
   clearTimeout(this.reflow);clearTimeout(this.fitTimer);this.gesture?.abort()
   if(this.wheel)window.removeEventListener('wheel',this.wheel,true)
   this.el?.remove();this.svg?.remove();document.body.classList.remove('kars-building')
   this.off?.()
  }
 }
 note(msg){this.message=msg;const el=this.el?.querySelector('.kw-state');if(el){el.textContent=msg;el.classList.toggle('kw-alert',!/^(Draft saved|Local draft|Published|Saved )/.test(msg))}}
 get decks(){
  return [...new Set([...floorBases(this.m),...(this.m.buildHierarchy?.floors??[]).map(f=>f.y)])].sort((a,b)=>a-b)
 }
 get nextDeck(){return this.showEverything?null:this.decks.find(y=>y>this.y+.001)??null}
 get showRoof(){return this.roof??(this.nextDeck===null)}
 get bounds(){
  const {width,height}=this.m.buildBounds??this.scene
  const scale=canvas.grid.size/canvas.grid.distance
  return {width:width/scale,height:height/scale}
 }
 resize(width,height){
  const px=canvas.grid.size/canvas.grid.distance
  check([width,height].every(v=>Number.isFinite(v)&&v>0&&Number.isSafeInteger(Math.round(v*px))),'Enter positive dimensions in feet')
  const bounds={width:Math.round(width*px),height:Math.round(height*px)}
  check(bounds.width>=this.scene.width&&bounds.height>=this.scene.height,'Keep the existing scene inside the new bounds')
  check(bounds.width%2===this.scene.width%2&&bounds.height%2===this.scene.height%2,'Use a whole-foot extension to keep tokens aligned')
  this.edit(n=>{n.buildBounds=bounds})
 }
 openDeck(y,id=null){
  if(this.pts.length||this.pending||this.drag||this.paint||this.railStart)return this.note('Finish or cancel the current edit before changing floors')
  this.showEverything=false;this.roof=false;this.activeGroup=id;this.y=y
  this.clearGhost();this.cursor=null
  if(['Entry','Divide'].includes(this.tool))this.choose('Select')
  this.select(null)
 }
 floorStep(up){
  const levels=this.decks
  const y=(up?levels:levels.reverse()).find(v=>up?v>this.y+.001:v<this.y-.001)??this.y+(up?10:-10)
  this.openDeck(y,this.m.buildHierarchy?.floors.find(f=>f.y===y)?.id)
 }
 // Preserve the catalog, hierarchy and floor. Coalesce wheel events with
 // pointer motion, but keep every increment for an immediate placement.
 updatePlacement(key,event){
  const value=key==='treeFeet'?feet(this):this[key]
  for(const input of this.el.querySelectorAll('[data-pose="'+key+'"],[data-slider="'+key+'"]')){
   if(input.valueAsNumber!==value)input.value=String(value)
  }
  if(event||this.pointer)this.queuePlacement(event??this.pointer)
 }
 render(){
  panel(this)
  this.renderedPaint=this.tool==='Paint'?this.paintKey:null
  this.v.highlightSelection?.(this.category==='Select'&&!this.pending?this.selection:[])
  this.v.level(this.y,this.showRoof,{next:this.nextDeck})
  this.showGhost()
  draw(this)
 }

 save(painted=false){try{this.store.save(this.base,this.revision,this.m,painted);this.note('Draft saved locally · revision '+this.revision)}catch(e){this.note('Local save failed. Export your draft.');ui.notifications.error(e.message)}}
 edit(fn,placed){
  if(this.publishing)return
  const group=this.m.buildHierarchy?.floors.find(f=>f.custom&&f.id===this.activeGroup&&f.y===this.y)
  if(group){
   const previous=new Set(all(this.m).map(o=>o.id))
   this.h.edit(next=>{
    fn(next)
    const ids=all(next).filter(o=>!previous.has(o.id)&&(o.y??o.mount?.center?.y)===this.y).map(o=>o.id)
    if(ids.length)assign(next,ids,group.id)
   })
  }else this.h.edit(fn)
  this.sync(placed)
 }
 sync(placed,painted=false){
  if(this.category==='Roads'){this.roadId=this.roadGrab=this.roadNode=this.cursor=null;this.tool='Draw'}
  this.multi=null;this.apertureKey=null;this.dragKey=null;this.clearGhost();this.result=null;this.live=null;this.endStroke();this.railStart=null;this.cliffCells=[];this.samples=[];this.pts=[];this.pending=null;this.drag=null;this.second=null;this.vertices=[]
  this.save(painted);this.v.preview(this.m)
  let refreshed=false
  if(painted&&this.tool==='Paint'&&!this.pending&&!this.catalogOpen){
   // A dab changes no panel values except history availability.
   const undo=this.el.querySelector('.kw-top [aria-label="Undo"]')
   const redo=this.el.querySelector('.kw-top [aria-label="Redo"]')
   if(undo&&redo&&this.renderedPaint===this.paintKey){
    undo.disabled=!this.h.past.length;redo.disabled=!this.h.future.length
    this.v.level(this.y,this.showRoof,{next:this.nextDeck})
    draw(this)
    refreshed=true
   }
  }
  if(!refreshed){if(placed)this.select(placed);else this.render()}
  const map=this.m
  this.fitting=fitPillars(map,this.v).then(updates=>{
   if(!updates.length||this.m!==map||!this.el?.isConnected)return
   for(const [f,height] of updates)f.height=height
   this.save();this.v.preview(map);this.v.level(this.y,this.showRoof,{next:this.nextDeck})
  }).catch(e=>this.note(e.message))
  const issues=this.inspect()
  if(issues.length)this.note('Draft · '+issues.join(' · '))
 }
 inspect(){
  const m=this.m,issues=[]
  let geo
  for(const o of m.objects.filter(o=>o.stairs&&o.authored)){
   geo??=this.api.geometry(m)
   const [low,high]=geo.landings(o.stairs.stops,1.5,5)
   if(!geo.walk(low,low,1.5,5))issues.push('Allow 3 ft clearance at stair foot')
   if(!geo.walk(high,high,1.5,5))issues.push('Allow 3 ft clearance at upper landing')
  }
  issues.push(...undergroundIssues(m,this.api,this.scene))
  if(m.rooms.some(r=>r.orphan))issues.push('Review unmatched rooms')
  if(m.rooms.length&&this.api.portalGraph(m).some(p=>p.ambiguous))issues.push('Review portal sides')
  if(m.zones.some(z=>z.kind!=='Zone'&&!z.target))issues.push('Set trigger targets')
  return issues
 }
 async publish(){
  if(this.publishing)return
  check(this.v.terrainPaint||!this.m.terrain?.layers?.some(l=>l.tool==='Paint')&&!['heath','shale'].includes(this.m.terrain?.surface),'Update 3D Support to publish ground paint.')
  check(this.v.blocksMovement||!this.m.fixtures.some(f=>f.blocksMovement!==undefined),'Update 3D Support to publish movement overrides. Your draft is safe.')
  check(this.v.chimney||!this.m.fixtures.some(f=>f.asset==='Open hearth'&&f.chimney),'Update Support to publish chimneys.')
  check(this.v.roofSurfaces>=5||!this.m.objects.some(o=>['thatch','copper'].includes(o.roof?.surface)),'Update Support to publish thatch or copper roofs.')
  check(this.v.materialColors||!hasColors(this.m),'Update 3D Support to publish material colors. Your draft is safe.')
  check(this.hasSurfaces||!(this.m.terrain?.surface||this.m.objects.some(o=>o.roof?.surface||(['Floor','Foundation'].includes(o.kind)&&o.surface))),'Update 3D Support to publish surface materials. Your draft is safe.')
  check(this.canFinish||!this.m.objects.some(o=>o.kind==='Wall'&&o.sections?.some(s=>s.front||s.back)),'Update Kars 3D Support to publish wall materials. Your draft is safe.')
  check(!this.m.undergroundFloors?.length||typeof this.api.undergroundAt==='function','Install Kars 3D Support 0.4.18 or later to publish floor-specific Underground settings. Your local draft is safe.')
  check(!this.drag,'Finish or cancel the current drag first')
  check(!this.pts.length&&!this.pending&&!this.railStart&&!this.paint,'Finish or cancel the current outline first')
  check(!this.m.objects.some(o=>o.kind==='Stairs'&&o.authored&&!o.stairs.slab),'Connect stairs to an upper floor before publishing')
  const issues=this.inspect()
  if(issues.length&&!await foundry.applications.api.DialogV2.confirm({window:{title:'Review before publishing'},content:'<p>'+issues.map(msg=>msg.replace(/[&<>]/g,c=>'&#'+c.charCodeAt(0)+';')).join('<br>')+'</p><p>Publish anyway?</p>'}))return
  this.clearGhost()
  const data=prepare(structuredClone(this.m),this.api)
  const bounds=data.buildBounds
  delete data.buildBounds
  delete data.nativeLevels
  this.publishing=true
  try{
   for(const [f,height] of await fitPillars(data,this.v))f.height=height
   if(data.fixtures.some(f=>coreProps.has(f.asset)||['Light','Torch'].includes(f.asset))&&!this.api.propLights)throw Error('Use matching Support with prop light support before publishing.')
   if(data.linkedLights||data.fixtures.some(f=>['Light','Torch'].includes(f.asset)||coreProps.has(f.asset)))data.linkedLights=true
   const rev=await this.api.publish(this.scene,data,this.revision,bounds)
   if(bounds){for(const version of [...this.h.past,...this.h.future])delete version.buildBounds}
   this.revision=rev;this.h.map={...data,revision:rev};this.base=structuredClone(this.m);this.store.clear()
   this.note('Published revision '+rev+' · Play to resume')
   this.render()
  }finally{this.publishing=false}
 }
 choose(category,tool=tools[category][1]){
  // Face painting picks the visible surface. Discard the previous floor-plane marker.
  if(tool==='Paint'){this.brush=Math.min(100,Math.max(.5,this.brush));this.cursor=null}
  if(tool==='Material')this.cursor=null
  this.roadId=this.roadGrab=this.roadNode=null
  if(category==='Weather'){this.id=this.second=this.cursor=null}
  if(category==='Roads'){this.id=this.second=null;this.cursor=null;this.mode='Path'}
  this.collapsed=this.menu=false;this.multi=null;if(tool!=='Prop'){this.catalogOpen=false;this.textures=false}
  this.widths??={Door:5,Window:3.5,Breach:7,Stairs:6}
  if(Object.hasOwn(this.widths,this.tool))this.widths[this.tool]=this.width
  if(Object.hasOwn(this.widths,tool))this.width=this.widths[tool]
  this.clearGhost();this.cancelPreview();this.cancelDrag();this.endStroke();Object.assign(this,{category,tool,replaceTerrain:false,railStart:null,cliffCells:[],samples:[],pts:[],pending:null,drag:null,message:''})
  if(tool==='Rail')this.v.warmRails?.()
  if(tool==='Cone')this.mode='Circle'
  if(['Wall','Stairs','Portal','Shelf','Road','Breakline'].includes(tool))this.mode='Path'
  if(['Gable','Flat','Shed','Zone','Hazard','Teleport','Foundation','Floor'].includes(tool))this.mode='Rect'
  this.render()
 }
 get selection(){return this.multi??[this.sel?.id,this.second].filter(Boolean)}
 setSelection(ids){
  this.cancelPreview()
  this.id=ids[0]??null;this.second=ids.length===2?ids[1]:null;this.multi=ids.length>2?ids:null
  this.vertex=0;this.vertices=[];this.collapsed=false;this.railIndex=0;this.seamIndex=0;this.reveal=true
  this.render()
 }
 toggleSelection(id){
  if(!id)return
  const ids=this.selection
  this.setSelection(ids.includes(id)?ids.filter(k=>k!==id):[...ids,id])
 }
 select(id,second=false){
  this.cancelPreview()
  this.railIndex=0;this.seamIndex=0
  if(second){this.multi=null;this.second=id&&id!==this.id?id:null}
  else{
   this.id=id;this.multi=null;this.second=null;this.vertex=0;this.vertices=[];this.collapsed=false
   if(this.sel){
    if(!filtered(this,this.sel)){this.search='';this.typeFilter=''}
    this.reveal=true
   }
  }
  this.render()
 }
 async deleteSelection(){
  const ids=this.selection
  if(ids.length>1&&!await foundry.applications.api.DialogV2.confirm({window:{title:'Delete selection?'},content:'Remove '+ids.length+' selected items and their attachments?'}))return
  if(this.el.isConnected)this.edit(n=>ids.forEach(id=>remove(n,id)))
 }
 hit(p){
  const tree=hierarchy(this.m)
  const list=tree.items.filter(o=>Math.abs((tree.byId.get(tree.pins.get(o.id))?.y??o.y??o.mount.center.y)-this.y)<.05)
  return list.map(o=>({o,g:o.mount?dist(flat(o.mount.center),p)*.5:nearest(o,p).gap}))
   .sort((a,b)=>a.g-b.g).find(x=>x.g<1.2)?.o??list.reverse().find(o=>o.closed&&contains(o.points,p))
 }
 endStroke(){
  if(this.paint?.frame)cancelAnimationFrame(this.paint.frame)
  this.paint?.abort.abort()
  this.paint=null
 }
 brushPoint(e){
  return this.tool==='Paint'&&this.v.terrainHit?this.v.terrainHit(e):this.v.plane(e,this.y)
 }
 beginStroke(e,p){
  this.endStroke()
  const abort=new AbortController(),opts={capture:true,signal:abort.signal}
  const {tool,height}=this,points=[p]
  this.paint={abort,points}
  const cancel=()=>{this.endStroke();draw(this)}
  const move=ev=>{
   if(ev.pointerId!==e.pointerId)return
   if(ev.target!==e.target||!(ev.buttons&1)&&ev.type!=='pointerup')return cancel()
   const q=this.brushPoint(ev)
   if(!q)return cancel()
   const next=flat(q)
   if(dist(next,points.at(-1))>.05)points.push(next)
   this.cursor=next
   if(ev.type==='pointerup'){
    this.endStroke()
    try{
     if(tool==='Paint'){
      // Preserve the same validation, coordinates and single undo step as sculpting.
      const terrain={...this.m.terrain,layers:[...(this.m.terrain.layers??[])]}
      const count=terrain.layers.length
      stroke(terrain,tool,points,height,this.brush,this)
      if(count===terrain.layers.length)return draw(this)
      this.h.paint(terrain.layers.at(-1))
      this.sync(null,true)
     }else this.edit(m=>stroke(m.terrain,tool,points,height,this.brush,this))
    }
    catch(err){draw(this);this.note(err.message)}
   }else if(tool!=='Paint')draw(this)
   else if(!this.paint.frame){
    // Keep every hit for the saved stroke, redraw the path once per screen frame.
    this.paint.frame=requestAnimationFrame(()=>{if(this.paint?.abort===abort){this.paint.frame=0;draw(this)}})
   }
  }
  window.addEventListener('pointermove',move,opts)
  window.addEventListener('pointerup',move,opts)
  window.addEventListener('pointercancel',cancel,opts)
  window.addEventListener('blur',cancel,opts)
  draw(this)
 }
 get aperture(){return this.tool==='Door'||this.tool==='Window'||this.tool==='Breach'}
 opening(raw,p){
  const w=this.m.objects.filter(o=>(o.kind==='Wall'||o.roof&&!o.roof.cone&&(['Gable','Shed'].includes(o.kind)||o.kind==='Patch'&&o.roof.openingPath))&&o.y===this.y).map(openingGuide).sort((a,b)=>nearest(a,raw).gap-nearest(b,raw).gap)[0]
  check(w&&nearest(w,raw).gap<3,'Click near a wall at this elevation')
  const chosen=this.sel
  const target=chosen?.roof&&chosen.y===this.y&&nearest(openingGuide(chosen),raw).gap<3&&!chosen.roof.cone&&['Gable','Shed','Patch'].includes(chosen.kind)?openingGuide(chosen):w
  // Keep the full five-foot span for equipped figures. Wide and paired gates retain their taller heads.
  const gate=this.width>5||this.leaf&&(this.double||this.bars&&this.v.bars)
  const height=this.tool==='Window'?3.5:Math.min(gate?8:6.5,target.rise)
  const op={id:uid(),distance:fitSpan(target,raw,p,this.width),width:this.width,height,arch:this.arch,window:this.tool==='Window',leaf:this.tool==='Door'&&this.leaf,double:this.double}
  if(op.leaf&&this.bars&&this.v.bars){op.bars=true;op.arch=false}
  return {target,op}
 }
 restoreOpening(){
  if(this.apertureKey){
   this.apertureKey=null
   this.v.preview(this.m)
   this.v.level(this.y,this.showRoof,{next:this.nextDeck})
  }
 }
 breachAt(raw,p,preview){
  check(this.v.breach,'Update Kars 3D Support to use Breach.')
  const {target,center,run,params}=pointerBreach(this,raw,p)
  const key=['breach',target.id,run.i,center,...Object.values(params)].join('/')
  if(preview&&key===this.apertureKey)return
  const parts=planBreach(this.m,target,run,center,params)
  if(!preview){
   this.clearGhost()
   this.edit(m=>installBreach(m,parts),target.id)
   this.breachSeed=seed()
   return
  }
  const ids=new Set(parts.map(x=>x.wall))
  const draft={...this.m,objects:this.m.objects.map(o=>ids.has(o.id)?{...o,openings:[...o.openings??[]]}:o)}
  installBreach(draft,parts)
  this.v.preview(draft,true)
  this.apertureKey=key
  this.v.level(this.y,this.showRoof,{next:this.nextDeck})
  this.ghostActive=true
  this.ghostPoint=xyz(at(target,center),target.y+params.sill+params.height)
  this.lastGhostDraw=this.api.frames?.();this.ghostTime=performance.now()
 }
 previewOpening(raw,p){
  if(this.tool==='Breach')return this.breachAt(raw,p,true)
  const {target,op}=this.opening(raw,p)
  const key=[target.id,op.distance,op.width,op.height,op.window,op.leaf,op.arch,op.double,op.bars].join('/')
  if(this.apertureKey===key)return
  let draft,doors
  if(target.kind==='Wall'){
   const result=wallPreview(this.m,target,(_,wall)=>wall.openings.push(op))
   draft=result.map;doors=result.temporary
  }else{
   // Roof infill can share one opening across multiple clipped panels.
   draft=structuredClone(this.m)
   ;(find(draft,target.id).openings??=[]).push(op)
   prepare(draft,this.api)
   doors=draft.doors.filter(d=>d.opening===op.id)
   draft.doors=draft.doors.filter(d=>d.opening!==op.id)
  }
  this.v.preview(draft,true)
  this.apertureKey=key
  this.v.level(this.y,this.showRoof,{next:this.nextDeck})
  this.v.ghost({objects:[],fixtures:[],doors})
  this.ghostActive=true
  this.ghostPoint=xyz(at(target,op.distance),target.y+op.height)
  this.lastGhostDraw=this.api.frames?.();this.ghostTime=performance.now()
 }
 get placing(){return ['Prop','Light','Groups'].includes(this.tool)}
 placement(e,raw,snap){
  const asset=this.tool==='Light'?'Light':this.asset
  const hit=this.onSurface?this.v.surface?.(e):null
  const stack=!!hit?.host
  const p=stack?flat(hit):hit?this.snapped(hit,e.altKey):snap
  const prop=coreProps.get(asset)
  const wall=asset==='Torch'||prop?.mount==='wall'
  const base=hit?.y??this.y
  const m={objects:this.m.objects,fixtures:[]}
  const f=this.tool==='Groups'?instantiate(m,library().find(g=>g.id===this.prefab),xyz(p,base),this.rotation*Math.PI/180,this.scale):fixture(m,asset,xyz(p,base+(asset==='Light'?6:wall?4:prop?.mount==='ceiling'?10:0)),this.rotation*Math.PI/180,this.scale,this.count)
  const host=m.objects.find(o=>['Floor','Foundation'].includes(o.kind)&&Math.abs(o.y-base)<.001&&contains(o.points,p)&&!m.objects.some(c=>c.floorOwner===o.id&&contains(c.points,p)))
  if((hit?.host||host)&&this.onSurface)for(const part of m.fixtures.filter(a=>a===f||f.bundle&&a.bundle===f.bundle))part.host=hit?.host??host.id
  if(wall&&this.tool!=='Groups'&&this.onSurface&&!hit?.host){
   const walls=m.objects.filter(o=>o.kind==='Wall'&&Math.abs(o.y-base)<.1).map(o=>({o,...nearest(o,p)})).sort((a,b)=>a.gap-b.gap)
   if(walls[0]?.gap<3){
    const {a,b,l,point,o}=walls[0]
    const sign=(b.x-a.x)*(raw.y-point.y)-(b.y-a.y)*(raw.x-point.x)>=0?1:-1
    f.host=o.id;f.mount.heading=Math.atan2((b.y-a.y)*sign,(b.x-a.x)*sign)
    if(prop)f.mount.heading+=Math.PI
    f.mount.center=xyz({x:point.x-(b.y-a.y)*sign*.5/l,y:point.y+(b.x-a.x)*sign*.5/l},o.y+4)
   }
  }
  return m.fixtures
 }
 snapped(q,free){
  const step=free?0:this.snap
  return step?{x:Math.round(q.x/step)*step,y:Math.round(q.z/step)*step}:flat(q)
 }
 queuePlacement(e){
  // Keep only the newest hover. Clicks still pick their own surface at release.
  this.pointer={clientX:e.clientX,clientY:e.clientY,altKey:e.altKey}
  if(this.ghostFrame!=null)return
  if(!this.ghostActive)return this.showGhost()
  const flush=()=>{
   // Support can draw at a lower rate than the browser. Wait for a pending
   // ghost to paint before replacing it, with a bound for a stalled canvas.
   if(this.lastGhostDraw!=null&&this.lastGhostDraw===this.api.frames?.()&&performance.now()-this.ghostTime<50){
    this.ghostFrame=requestAnimationFrame(flush)
    return
   }
   this.ghostFrame=null
   this.showGhost()
  }
  this.ghostFrame=requestAnimationFrame(flush)
 }
 stopHover(){
  if(this.ghostFrame!=null)cancelAnimationFrame(this.ghostFrame)
  this.ghostFrame=null;this.pointer=null;this.lastGhostDraw=null
 }
 leaveHover(){
  if(!this.wallPath)return this.clearGhost()
  this.stopHover()
  this.previewPath()
 }
 get hasSurfaces(){return this.v.surfaceMaterials>=1}
 get canFinish(){return typeof this.v.wallFace==='function'&&typeof this.v.highlightFace==='function'}
 faceInput(e){
  if(!this.canFinish||this.catalogOpen)return
  const p={x:e.clientX,y:e.clientY}
  if(e.type==='pointerdown'){
   if(e.button!==0)return this.clearGhost()
   this.faceStart=p
  }else if(e.type==='pointermove'){
   if(this.faceStart&&dist(p,this.faceStart)>4)this.faceStart=null
   this.pointer={clientX:p.x,clientY:p.y}
   if(this.ghostFrame!=null)return
   this.ghostFrame=requestAnimationFrame(()=>{
    this.ghostFrame=null
    try{this.showFace(this.v.wallFace(this.pointer))}
    catch(error){this.clearGhost();this.note(error.message)}
   })
  }else if(e.type==='pointerup'&&e.button===0){
   const start=this.faceStart
   this.faceStart=null
   if(!start||dist(start,p)>4)return
   const hit=this.v.wallFace(e)
   this.clearGhost()
   if(!hit)return
   const {wallId,index,side}=hit,key=this.finishKey
   const wall=find(this.m,wallId)
   if(!wall)return
   if(e.shiftKey){
    const targets=new Map(this.m.objects.map(o=>[o.id,o]))
    let changed
    try{
     changed=quickPaint(this.m.objects,wall,index,side).filter(a=>
      (targets.get(a.id).sections?.[a.index]?.[a.side]??'house')!==key)
    }catch(err){this.note(err.message);return}
    if(changed.length)this.edit(m=>{
     const draft=new Map(m.objects.map(o=>[o.id,o]))
     for(const a of changed)paintFace(draft.get(a.id),a.index,a.side,key)
    })
    return
   }
   if((wall.sections?.[index]?.[side]??'house')===key)return
   this.edit(m=>paintFace(find(m,wallId),index,side,key))
  }
 }
 showFace(hit){
  const last=this.faceHit
  if(last?.wallId===hit?.wallId&&last?.index===hit?.index&&last?.side===hit?.side)return
  this.faceHit=hit
  this.v.highlightFace(hit)
  const label=this.el.querySelector('[data-face]')
  if(!label)return
  if(!hit){label.textContent='Hover over a wall face';return}
  const wall=find(this.m,hit.wallId),key=wall?.sections?.[hit.index]?.[hit.side]??'house'
  label.textContent=(wall?.name||'Wall')+' · '+(hit.index+1)+' · '+hit.side+' · '+finishes.find(f=>f.key===key)?.name
 }
 clearGhost(){
  this.railHover=null;this.faceStart=null;this.faceView=null
  if(this.faceHit)this.showFace(null)
  this.stopHover();this.poseKey=null
  this.restoreOpening()
  this.outlineKey=null
  if(this.ghostActive)this.v.ghost?.(null)
  this.ghostActive=false;this.ghostPoint=null
 }
 showGhost(){
  if(this.tool==='Rail'&&this.pointer&&!this.pending){
   try{railInput(this,this.pointer)}
   catch(err){this.clearGhost();this.note(err.message)}
   draw(this);return
  }
  if(this.wallPath&&!this.pointer&&!this.pending)return this.previewPath()
  if(!this.pointer||!(this.placing||this.aperture||this.drawing||this.tool==='Entry')||!this.v.ghost||this.pending)return
  const e=this.pointer,q=this.v.plane(e,this.y)
  if(!q)return this.leaveHover()
  try{
   this.cursor=this.snapped(q,e.altKey)
   if(this.tool==='Entry'){
    const stair=makeEntry(this.sel,this.cursor,this.entryWidth,this.entryRun,this.entryBase,this.entryStyle)
    const key=JSON.stringify([stair.points,stair.y,stair.width,stair.rise,stair.stairStyle])
    if(this.outlineKey!==key){delete stair.entry;this.submitOutline(stair,key)}
    return
   }
   if(this.wallPath)return this.previewPath(this.cursor)
   if(this.drawing)return this.outlineGhost(this.cursor)
   if(this.aperture)return this.previewOpening(flat(q),this.cursor)
   const fixtures=this.placement(e,flat(q),this.cursor)
   // Placement creates fresh IDs, but only the model and pose affect the ghost.
   const key=JSON.stringify([this.prefab,...fixtures.map(f=>{
    const {center,heading,scale}=f.mount
    // Ignore sub-millimetre ray jitter on a flat surface. Commit uses the exact hit.
    return [f.asset,f.host,Math.round(center.x*1e5),Math.round(center.y*1e5),Math.round(center.z*1e5),heading,scale,f.height,f.roll]
   })])
   if(this.poseKey===key&&this.ghostActive)return
   this.v.ghost({fixtures,objects:[],doors:[]})
   this.poseKey=key;this.lastGhostDraw=this.api.frames?.();this.ghostTime=performance.now()
   this.ghostActive=true;this.ghostPoint=fixtures[0].mount.center
  }catch(error){this.clearGhost();if(!this.aperture&&!this.drawing)this.note(error.message)}
 }
 moveSelection(m,d,p,e){
  const o=find(m,this.id)
  check(!o.entry,'Edit entry dimensions in the inspector or detach before moving')
  if(d.opening){const op=o.openings.find(op=>op.id===d.opening);op.distance=fitSpan(openingGuide(o),p,p,op.width,op.id)}
  else if(d.key)reshape(o,()=>{const q=o.knots[d.index];o[d.key][d.index]={x:p.x-q.x,y:p.y-q.y}})
  else if(d.index!=null)reshape(o,()=>{
   const pts=o.knots??o.points,from=pts[d.index]
   for(const i of this.vertices??[d.index])pts[i]={x:pts[i].x+p.x-from.x,y:pts[i].y+p.y-from.y}
   if(o.stairs)o.authored=true
  })
  else{
   const dy=(d.screen.y-e.clientY)/15
   transform(m,o.id,d.axis.includes('X')?p.x-d.p.x:0,d.axis==='Y'?Math.round(dy*2)/2:0,d.axis.includes('Z')?p.y-d.p.y:0,d.axis==='R'?dy*.25:0,d.axis==='S'?Math.max(.1,1+dy*.1):1)
  }
 }
 dragPreview(p,e){
  if(!this.drag||!this.start||dist(this.start,{x:e.clientX,y:e.clientY})<=4)return
  const wall=this.sel
  const key=[p.x,p.y,['Y','R','S'].includes(this.drag.axis)?e.clientY:''].join('/')
  if(this.dragKey===key&&this.live)return
  try{
   let draft
   const move=m=>this.moveSelection(m,this.drag,p,e)
   if(wall?.mount&&this.v.moveDraftProps&&['X','XZ','Z','R'].includes(this.drag.axis)){
    const preview=propPreview(this.m,wall,move)
    if(preview&&this.v.moveDraftProps(preview.fixtures)){
     this.live=preview.map;this.dragKey=key;draw(this);return
    }
   }
   if(wall?.kind==='Wall'&&!this.m.fixtures.some(f=>f.host===wall.id||f.rail?.guide===wall.id)){
    draft=wallPreview(this.m,wall,move).map
   }else{
    draft=structuredClone(this.m)
    move(draft)
    prepare(draft,this.api)
   }
   this.v.preview(draft,true)
   this.dragKey=key
   this.v.level(this.y,this.showRoof,{next:this.nextDeck})
   this.live=draft
   draw(this)
  }catch(err){this.note(err.message)}
 }
 cancelDrag(){
  this.drag=this.start=this.dragKey=null
  if(this.live){this.live=null;this.v.preview(this.m);this.v.level(this.y,this.showRoof,{next:this.nextDeck});draw(this)}
 }
 roadInput(e){
  const t=this.m.terrain
  if(!t)return
  if(e.type==='pointerdown'&&e.button===2){this.pts.pop();this.render();return}
  if(e.type==='pointerdown'&&e.button!==0)return
  const hit=this.v.pick(e)
  const raw=hit?flat(hit):null
  if(!raw)return
  const index=this.roadGrab?.index
  const terminal=index>=0?index===0||index===this.pts.length-1:this.tool==='Draw'
  const edge=terminal&&!e.altKey?snapEdge(t,raw):null
  const anchor=edge||e.altKey?null:snapRoad(t,raw,this.roadId)
  this.roadSnap=edge?'Edge':anchor?'Join':''
  const p=this.cursor=edge??anchor??raw
  if(e.type==='pointerdown'){
   const index=this.pts.findIndex(k=>{
    const [x,y]=this.v.project(xyz(k,this.api.terrainHeight(t,xyz(k,0))??0))
    return Math.hypot(x-e.clientX,y-e.clientY)<10
   })
   this.roadGrab={index,origin:raw};this.roadNode=index
  }
  if(e.type==='pointermove'&&!(e.buttons&1))this.roadGrab=null
  if(this.roadGrab?.index>=0&&e.type==='pointermove')this.pts[this.roadGrab.index]=p
  if(e.type==='pointerup'&&e.button===0){
   const g=this.roadGrab;this.roadGrab=null
   if(!g)return
   if(g.index>=0){this.render();return}
   if(dist(g.origin,raw)>1)return
   if(this.tool==='Reshape'&&!this.roadId){
    const hit=routes(t).map(l=>({l,gap:nearest(l,raw).gap})).filter(a=>a.gap<=a.l.radius+1).sort((a,b)=>a.gap-b.gap)[0]
    if(hit)this.loadRoad(hit.l)
    else this.note('Click an existing road or choose one from the list')
    return
   }
   if(this.tool==='Reshape'&&this.pts.length>1){
    const span=nearest({points:this.pts},p)
    if(span.gap<=this.roadWidth/2+1)this.pts.splice(span.i+1,0,p)
    else this.pts.push(p)
   }else this.pts.push(p)
   this.render();return
  }
  draw(this)
 }
 loadRoad(l){
  this.choose('Roads','Reshape')
  if(l){
   this.roadId=l.id;this.pts=structuredClone(l.knots)
   this.roadWidth=l.radius*2;this.roadFlat=l.flatten*100
  }
  this.render()
 }
 previewRoad(){
  const next=structuredClone(this.m),t=next.terrain
  const layer=makeRoad(t,this.pts,this)
  t.layers??=[]
  if(this.roadId){
   const i=t.layers.findIndex(l=>l.id===this.roadId)
   check(i>=0,'Reload the road first')
   t.layers[i]={...t.layers[i],...layer}
  }else t.layers.push(layer)
  grade(t);prepare(next,this.api)
  this.result=next;this.pending=[]
  this.v.preview(next);this.render()
 }

 input(e){
  try{
   if(this.publishing||!this.svg||this.category==='Weather')return
   // The captured stroke already owns the hit test and point list.
   if(this.paint&&this.tool==='Paint'&&e.type==='pointermove')return
   if(this.pending){if(e.type==='pointerdown'&&e.button===2){this.cancelPreview();this.render()}return}
   if(this.category==='Roads')return this.roadInput(e)
   if(this.tool==='Material')return this.faceInput(e)
   if((this.tool==='Rail'||this.placing||this.aperture||this.drawing||this.tool==='Entry')&&!this.drag&&e.type==='pointermove')return this.queuePlacement(e)
   const q=this.brushPoint(e)
   if(!q){if(this.tool==='Paint'){this.cursor=null;draw(this)}this.leaveHover();if(e.type==='pointerup')this.cancelDrag();return}
   const raw=flat(q),step=e.altKey||brushes.includes(this.tool)?0:this.snap
   this.cursor=step?{x:Math.round(q.x/step)*step,y:Math.round(q.z/step)*step}:raw
   if(this.tool==='Samples'&&e.type!=='pointermove')this.cursor=samplePoint(this.m.terrain,raw,this.fine)
   const p=this.cursor
   if(e.type==='pointermove'){if(this.drag)this.dragPreview(p,e)
    else draw(this);return}
   if(e.type==='pointerdown'){
    if(e.button===2&&this.wallPath)return this.backPoint()
    if(e.button===2){this.clearGhost();this.cancelPreview();this.cancelDrag();this.railStart=null;this.pts.pop();this.pending=null;this.render();return}
    if(e.button!==0)return
    if(brushes.includes(this.tool))return this.beginStroke(e,p)
    this.anchor=p;this.start={x:e.clientX,y:e.clientY}
    const handle=this.handles?.find(h=>dist(this.start,h)<10)
    if(this.category==='Select'&&handle&&!(e.ctrlKey||e.metaKey||e.shiftKey&&handle.index==null)&&['Select','Move'].includes(this.tool)){
     this.drag={...handle,p,screen:this.start}
     if(handle.index!=null){
      this.vertex=handle.index
      const list=this.vertices??[]
      this.vertices=e.shiftKey?[...new Set([...list,handle.index])]:list.includes(handle.index)?list:[handle.index]
     }
    }else if(this.tool==='Move'&&this.sel)this.drag={axis:'XZ',p,screen:this.start}
    return
   }
   if(e.type!=='pointerup'||e.button!==0||!this.start)return
   const moved=dist(this.start,{x:e.clientX,y:e.clientY})>4
   this.start=null
   if(this.drag){
    const d=this.drag
    if(!moved){this.cancelDrag();return this.render()}
    try{return this.edit(m=>this.moveSelection(m,d,p,e))}
    catch(error){this.cancelDrag();throw error}
   }
   if(moved&&this.mode==='Path'&&['Floor','Wall','Foundation','Room'].includes(this.tool)){
    this.pts.push({...this.anchor,tangent:{x:p.x-this.anchor.x,y:p.y-this.anchor.y}})
    if(this.wallPath)this.leaveHover()
    draw(this);return
   }
   if(moved&&this.mode!=='Rect')return
   if(this.tool==='Entry'){
    const stair=makeEntry(this.sel,p,this.entryWidth,this.entryRun,this.entryBase,this.entryStyle)
    this.edit(m=>m.objects.push(stair));this.choose('Select');this.select(stair.id);return
   }
   if(this.tool==='Divide'){
    if(!this.pts.length){this.pts=[p];return this.render()}
    return this.previewDivision(this.pts[0],p)
   }
   if(this.tool==='Section'){
    const hit=this.v.pick(e)
    const {cells,style}=section(this.m.terrain,hit?flat(hit):raw,this.api)
    Object.assign(this,style,{cliffCells:cells})
    return this.render()
   }
   if(this.tool==='Samples'){
    if(!e.shiftKey)this.samples=[]
    this.samples=this.samples.some(q=>q.index===p.index)?this.samples.filter(q=>q.index!==p.index):[...this.samples,p]
    return this.render()
   }
   if(this.tool==='Sample'){const hit=this.v.pick(e,{preferStairs:e.shiftKey});if(hit)this.y=hit.y;return this.render()}
   if(this.tool==='Select'){
    const picked=this.v.pickObject?.(e)
    const id=picked&&find(this.m,picked)?picked:this.v.surface(e)?.host??this.hit(raw)?.id
    return e.shiftKey||e.ctrlKey||e.metaKey?this.toggleSelection(id):this.select(id)
   }
   if(this.tool==='Insert'||this.tool==='Curve')return this.edit(m=>{
    const o=find(m,this.id);check(o?.points&&o.kind!=='Patch'&&(!o.stairs||o.authored),'Select an editable path first')
    const knots=o.knots??o.points,hit=nearest({...o,points:knots},raw)
    if(this.tool==='Insert'){
     const t=(hit.distance-hit.offset)/hit.l
     if(o.stairs&&o.levels){
      const a=o.levels[hit.i],b=o.levels[hit.i+1]
      o.levels.splice(hit.i+1,0,a+(b-a)*t)
     }
     split(o,hit.i,t)
    }else reshape(o,()=>{o.knots=knots;o.in??=[];o.out??=[]
     o.out[hit.i]={x:(p.x-hit.a.x)*2/3,y:(p.y-hit.a.y)*2/3}
     o.in[(hit.i+1)%knots.length]={x:(p.x-hit.b.x)*2/3,y:(p.y-hit.b.y)*2/3}})
   })
   if(this.placing){
    const parts=this.placement(e,raw,p)
    this.clearGhost()
    this.edit(m=>m.fixtures.push(...parts),parts[0].id)
    return
   }
   if(this.aperture){
    try{
     if(this.tool==='Breach')return this.breachAt(raw,p,false)
     const {target,op}=this.opening(raw,p)
     this.id=target.id
     return this.edit(m=>(find(m,target.id).openings??=[]).push(op))
    }catch(error){this.clearGhost();throw error}
   }
   if(this.tool==='Rail'){railInput(this,e);draw(this);return}
   if(this.tool==='Terrain')check(!this.m.terrain||this.replaceTerrain,'Choose a surface or sculpting tool, or enable Replace terrain.')
   if(this.tool==='Terrain')check([this.terrainW,this.terrainH].every(n=>Number.isInteger(n)&&n>0&&n<=600),'Use dimensions of 1 to 600 whole feet')
   if(this.tool==='Terrain'){this.replaceTerrain=false;return this.edit(m=>m.terrain={west:p.x-this.terrainW/2,south:p.y-this.terrainH/2,w:this.terrainW,h:this.terrainH,...(this.hasSurfaces?{surface:this.terrainKey}:{})})}
   if(this.tool==='Road'){
    if(!this.pts.length||dist(p,this.pts.at(-1))>.001)this.pts.push({...p,grade:this.height})
    return this.render()
   }
   if(this.tool==='Portal'&&this.polygon){this.pts.push({...p,elevation:this.y});draw(this);return}
   if(this.drawing&&!this.wallPath)this.clearGhost()
   if(this.closesPath(p))return this.finish(true)
   if(!this.pts.length||dist(p,this.pts.at(-1))>.001)this.pts.push(this.tool==='Stairs'?{...p,grade:this.pts.length?this.pts.at(-1).grade+this.rise:0}:p)
   if(this.wallPath)this.leaveHover()
   if((this.mode!=='Path'||this.tool==='Portal')&&this.pts.length===2)this.finish()
   else draw(this)
  }catch(err){this.note(err.message)}
 }
 rim(){
  const stair=this.sel,host=find(this.m,stair.stairs.slab)
  check(host,'Link a stair to the upper floor first')
  const points=this.v.stairRim(stair,host.y).map(flat)
  check(points.slice(1,-1).some(p=>contains(host.points,p)),'This stair ends at the edge. Trace the landing with Rail.')
  const f={id:uid(),asset:'Railing',host:host.id,authored:true,scale:1,rail:{fullLength:length({points}),nodes:[0,length({points})],gaps:[],side:1,guide:stair.id}}
  this.id=f.id;this.edit(m=>m.fixtures.push(f))
 }
 shape(points,loop=this.closed){
  const kind=this.tool,closed=kind==='Wall'?loop||this.mode!=='Path':!['Stairs','Portal'].includes(kind)
  check(points.length>=(this.mode==='Path'&&closed?3:2),'Add more points')
  const o={id:uid(),kind,points:outline(this.mode,points),closed,y:this.y,rise:this.rise}
  if(this.mode==='Path')for(const [i,p] of points.entries())if(p.tangent)smooth(o,i,p.tangent)
  if(kind==='Wall'){o.openings=[];dressWall(o,this.wallKey)}
  if(this.hasSurfaces&&['Floor','Foundation'].includes(kind))o.surface=this.floorKey
  if(kind==='Stairs')Object.assign(o,{authored:true,width:this.width,filled:this.stairStyle==="stone",stairStyle:this.stairStyle,levels:points.map(p=>p.grade),rise:points.at(-1).grade})
  if(kind==='Foundation'){
   setOverhang(o,this.overhang,true)
   foundationTop(o,this.autoBase?this.m.terrain:null,this.api,this.foundationHeight)
  }
  if(this.category==='Roofs'){
   o.roof={direction:0,overhang:1,cone:kind==='Cone',...(this.hasSurfaces?{surface:this.roofKey}:{})}
   if(kind==='Cone')o.kind='Gable'
  }
  return o
 }
 get drawing(){
  return this.pts.length>0&&(['Floor','Foundation','Wall','Stairs'].includes(this.tool)||this.category==='Roofs')
 }
 closesPath(p){return this.pts.length>=3&&dist(p,this.pts[0])<.1}
 get wallPath(){return this.tool==='Wall'&&this.mode==='Path'}
 backPoint(){
  this.pts.pop()
  if(this.wallPath){this.stopHover();this.cursor=null}
  this.render()
 }
 previewPath(p,loop=this.closed){
  // A click promotes the hover endpoint into the fixed path. Submit the
  // same shape at rest, without clearing or duplicating its final edge.
  const fixed=this.pts,last=fixed.at(-1)
  const closing=p&&this.closesPath(p)
  const extend=p&&last&&!closing&&dist(p,last)>.001
  const points=extend?fixed.concat(p):fixed
  if(points.length<2)return this.clearGhost()
  const closed=points.length>=3&&!!(closing||loop)
  const key=JSON.stringify(['wall',this.wallKey,this.y,this.rise,closed,points])
  if(this.outlineKey===key)return
  try{
   this.submitOutline(this.shape(points,closed),key)
  }catch(err){
   // A crossing cursor or a bad closing edge must not erase the last
   // usable span. Full validation still runs when the GM finishes.
   if(extend||closing)return this.previewPath()
   if(closed)return this.previewPath(undefined,false)
   this.note(err.message)
  }
 }
 outlineGhost(p){
  const last=this.pts.at(-1)
  if(dist(p,last)<.001)return this.clearGhost()
  const key=[this.tool,this.mode,this.wallKey,this.floorKey,this.roofKey,this.foundationHeight,this.overhang,this.autoBase,this.y,this.rise,this.width,this.stairStyle,this.closed,this.pts.length,p.x,p.y].join('/')
  if(this.outlineKey===key)return
  const points=this.pts.concat(this.tool==='Stairs'?{...p,grade:last.grade+this.rise}:p)
  this.submitOutline(this.shape(points),key)
 }
 submitOutline(object,key){
  const draft={version:1,revision:1,origin:this.m.origin,objects:[object],fixtures:[],doors:[],portals:[],rooms:[],zones:[]}
  prepare(draft,this.api)
  this.v.ghost(draft)
  this.ghostActive=true;this.outlineKey=key
  this.lastGhostDraw=this.api.frames?.();this.ghostTime=performance.now()
 }
 finish(loop=this.closed){
  if(this.category==='Roads')return this.previewRoad()
  if(['Shelf','Road','Breakline'].includes(this.tool))return this.edit(m=>sculpt(m.terrain,this.tool,this.pts,this.height,this.brush,this))
  const kind=this.tool,o=this.shape(this.pts,loop)
  if(kind==='Cut'){check(this.sel?.kind==='Floor','Choose a base floor before drawing a cut');return this.preview({...o,kind:'Floor',depth:this.sel.depth,noWalk:this.sel.noWalk},true)}
  let key='objects'
  if(this.category==='Roofs')this.roof=null
  if(kind==='Room'){key='rooms';o.group=o.id;o.top=o.y+o.rise}
  if(kind==='Portal'){
   key='portals';o.height=o.rise;o.from=o.to='outside'
   if(this.polygon){
    const pts=this.pts
    o.vertices=pts.map(p=>xyz(p,p.elevation))
    o.y=Math.min(...pts.map(p=>p.elevation));o.height=Math.max(...pts.map(p=>p.elevation))-o.y
    let best=-1
    for(const a of pts)for(const b of pts)if(dist(a,b)>best){best=dist(a,b);o.points=[a,b]}
   }
  }
  if(this.category==='Zones'){key='zones';o.shape=this.zone}
  let id=o.id
  this.edit(m=>{if(kind==='Wall')id=placeWall(m,o,this.wallKey);else m[key].push(o)})
  if(kind==='Foundation'){this.y=o.y;this.choose('Select')}
  this.select(id)
 }
 arc(reverse=false){
  const next=structuredClone(this.m),o=find(next,this.id)
  const [first,last]=this.vertices
  const result=withoutArc(o,reverse?last:first,reverse?first:last)
  Object.assign(o,result);prepare(next,this.api)
  this.v.preview(next);this.pending=[result];this.result=next;this.render()
 }
 async roofTrim(){
  const next=structuredClone(this.m)
  const a=this.sel,b=find(this.m,this.second)
  const source=this.m
  const pending=await trim(this.v,next,a,b)
  check(source===this.m,'The draft changed during trim. Preview again.')
  prepare(next,this.api);this.v.preview(next);this.pending=pending;this.result=next;this.render()
 }
 cancelPreview(){
  if(!this.pending)return
  this.pending=this.result=null;this.v.preview(this.m)
 }
 previewDivision(p,q){
  const next=structuredClone(this.m),a=find(next,this.id)
  const pending=p?divide(next,a,p,q):threshold(next,a,find(next,this.second),this.seamIndex,this.separatorWidth,this.separatorKey)
  prepare(next,this.api)
  for(const stair of this.m.objects.filter(o=>o.stairs?.slab)){
   check(find(next,stair.id)?.stairs?.slab,'Keep the stair opening on one floor')
  }
  this.pts=[];this.v.preview(next);this.pending=pending;this.result=next
  if(p){this.tool='Floor';this.mode='Rect'}
  this.render()
 }
 preview(other,cut){
  const next=structuredClone(this.m)
  check(this.sel,'Select a floor or wall first')
  const pending=(this.sel.kind==='Wall'?wallBoolean:booleanFloor)(next,this.sel,other,cut)
  prepare(next,this.api)
  this.v.preview(next)
  this.pending=pending;this.result=next;this.pts=[];this.render()
 }
 key(e){
  const k=e.key.toLowerCase()
  if(e.altKey||e.ctrlKey||e.metaKey||!['enter','escape'].includes(k))return false
  if(k==='escape')this.tileDrag=null
  try{
   if(k==='escape'&&this.menu){this.menu=false;this.render();return true}
   if(this.pending){if(k==='escape'){this.cancelPreview();this.render()}else if(k==='enter')this.edit(n=>Object.assign(n,this.result));return true}
   if(this.paint){if(k==='escape'){this.endStroke();draw(this)}return true}
   if(k==='escape'&&this.catalogOpen){this.catalogOpen=false;this.render()}
   else if(k==='escape'&&this.category==='Roads')this.choose('Roads')
   else if(k==='escape'&&this.tool==='Entry')this.choose('Select')
   else if(k==='escape'&&this.tool==='Divide')this.choose('Floors','Floor')
   else if(k==='escape'){this.clearGhost();this.cancelPreview();this.cancelDrag();this.railStart=null;this.cliffCells=[];this.samples=[];this.pts=[];this.drag=null;this.pending=null;this.render()}
   else if(k==='enter'&&this.pts.length&&this.tool!=='Divide')this.finish()
   else return false
  }catch(err){this.note(err.message)}
  return true
 }
}
