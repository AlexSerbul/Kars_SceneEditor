import {stone,section} from './cliffs.mjs'
import {uid,dist,lerp,flat,xyz,check,nearest,contains,outline,booleanFloor,wallBoolean,smooth,split,withoutArc,length,at,runs} from './paths.mjs'
import {find,all,pos,fixture,transform,remove,prepare,fitPillars} from './model.mjs'
import {instantiate,library} from './prefabs.mjs'
import {sculpt,brushes,stroke,samplePoint} from './landscape.mjs'
import {trim,openingGuide} from './roofs.mjs'
import {draw} from './overlay.mjs'
import {panel} from './panel.mjs'
export const tools={
 Select:['arrow-pointer','Select','Move','Insert','Curve'],
 Terrain:['mountain','Terrain','Sample'],
 Walls:['archway','Wall','Door','Window'],
 Floors:['layer-group','Floor','Foundation','Cut'],
 Stairs:['stairs','Stairs','Rail'],
 Roofs:['house','Gable','Flat','Shed','Cone'],
 Rooms:['vector-square','Room','Portal'],
 Objects:['chair','Prop','Light','Groups'],
 Zones:['location-dot','Zone','Hazard','Teleport']
}
export class Workbench{
 constructor(scene,api,h,store,toggle){
  Object.assign(this,{scene,api,h,store,toggle,v:api.authoring,...stone,cliffCells:[],samples:[],category:'Floors',tool:'Floor',mode:'Rect',pts:[],y:canvas.level?.elevation.bottom??0,rise:10,width:6,scale:1,rotation:0,count:4,asset:'Table',grid:true,snap:2.5,roof:false,polygon:false,zone:'Box',leaf:true,arch:false,double:false,closed:false,side:1,brush:5,height:1,shoulder:3,low:0,onSurface:true,autoBase:true,terrainW:100,terrainH:100})
 }
 get m(){return this.h.map}
 get sel(){return find(this.m,this.id)}
 mount(){
  this.el=document.createElement('section');this.el.id='kars-workshop';this.el.className='standard-form'
  this.svg=document.createElementNS('http://www.w3.org/2000/svg','svg');this.svg.id='kars-guides'
  document.body.append(this.svg,this.el);document.body.classList.add('kars-building')
  this.off=this.v.overlay(()=>draw(this))
  this.wheel=e=>{
   if(!e.target.matches('#kars3d canvas'))return
   const step=-Math.sign(e.deltaY)
   if(e.ctrlKey&&this.tool==='Stairs'){if(this.pts.length)this.rise=Math.max(1,this.rise+step);else this.y+=step}
   else if(e.ctrlKey&&this.tool==='Prop')this.rotation+=5*step
   else if(e.shiftKey&&this.tool==='Prop')this.scale=Math.max(.1,this.scale+.1*step)
   else return
   e.stopImmediatePropagation();e.preventDefault();this.render()
  }
  window.addEventListener('wheel',this.wheel,{capture:true,passive:false})
  this.render()
 }
 destroy(){
  this.endStroke();this.off?.();this.el?.remove();this.svg?.remove();document.body.classList.remove('kars-building')
  if(this.wheel)window.removeEventListener('wheel',this.wheel,true)
 }
 note(msg){this.message=msg;const el=this.el?.querySelector('small');if(el){el.textContent=msg;el.classList.toggle('kw-alert',!/^(Draft saved|Local draft|Published|Saved )/.test(msg))}}
 render(){panel(this);this.v.level(this.y,this.roof);draw(this)}
 save(){try{this.store.save(this.base,this.revision,this.m);this.note('Draft saved locally · revision '+this.revision)}catch(e){this.note('Local save failed. Export your draft.');ui.notifications.error(e.message)}}
 edit(fn){
  if(this.publishing)return
  this.h.edit(fn);this.sync()
 }
 sync(){
  this.endStroke();this.railStart=null;this.cliffCells=[];this.samples=[];this.pts=[];this.pending=null;this.drag=null;this.second=null;this.vertices=[]
  this.save();this.v.preview(this.m);this.render()
  const map=this.m
  this.fitting=fitPillars(map,this.v).then(updates=>{
   if(!updates.length||this.m!==map||!this.el?.isConnected)return
   for(const [f,height] of updates)f.height=height
   this.save();this.v.preview(map)
  }).catch(e=>this.note(e.message))
  const issues=this.inspect()
  if(issues.length)this.note('Draft · '+issues.join(' · '))
 }
 inspect(){
  const m=this.m,geo=this.api.geometry(m),issues=[]
  for(const o of m.objects.filter(o=>o.stairs&&o.authored)){
   const [low,high]=geo.landings(o.stairs.stops)
   if(!geo.walk(low,low,2.5,5))issues.push('Allow 5 ft clearance at stair foot')
   if(!geo.walk(high,high,2.5,5))issues.push('Allow 5 ft clearance at upper landing')
  }
  if(m.rooms.some(r=>r.orphan))issues.push('Review unmatched rooms')
  if(m.rooms.length&&this.api.portalGraph(m).some(p=>p.ambiguous))issues.push('Review portal sides')
  if(m.zones.some(z=>z.kind!=='Zone'&&!z.target))issues.push('Set trigger targets')
  return issues
 }
 async publish(){
  if(this.publishing)return
  check(!this.pts.length&&!this.pending&&!this.railStart&&!this.paint,'Finish or cancel the current outline first')
  check(!this.m.objects.some(o=>o.kind==='Stairs'&&o.authored&&!o.stairs.slab),'Connect stairs to an upper floor before publishing')
  const issues=this.inspect()
  if(issues.length&&!await foundry.applications.api.DialogV2.confirm({window:{title:'Review before publishing'},content:'<p>'+issues.join('<br>')+'</p><p>Publish anyway?</p>'}))return
  const data=prepare(structuredClone(this.m),this.api)
  if(this.scene.getFlag('kars-scene-editor','newScene')&&data.objects.some(o=>o.kind==='Floor'&&o.y>5))data.nativeLevels=true
  this.publishing=true
  try{
   for(const [f,height] of await fitPillars(data,this.v))f.height=height
   const rev=await this.api.publish(this.scene,data,this.revision)
   this.revision=rev;this.h.map={...data,revision:rev};this.base=structuredClone(this.m);this.store.clear()
   this.note('Published revision '+rev+' · Play to resume')
   this.render()
  }finally{this.publishing=false}
 }
 choose(category,tool=tools[category][1]){
  this.endStroke();Object.assign(this,{category,tool,railStart:null,cliffCells:[],samples:[],pts:[],pending:null,drag:null,message:''})
  if(tool==='Cone')this.mode='Circle'
  if(['Wall','Stairs','Portal','Shelf','Road','Breakline'].includes(tool))this.mode='Path'
  if(['Gable','Flat','Shed','Zone','Hazard','Teleport','Foundation','Floor'].includes(tool))this.mode='Rect'
  this.render()
 }
 select(id,second=false){
  if(second)this.second=id
  else{this.id=id;this.second=null;this.vertex=0;this.vertices=[]}
  this.render()
 }
 hit(p){
  const list=all(this.m).filter(o=>o.points||o.mount).filter(o=>Math.abs((o.y??o.mount.center.y)-this.y)<.05)
  return list.map(o=>({o,g:o.mount?dist(flat(o.mount.center),p)*.5:nearest(o,p).gap}))
   .sort((a,b)=>a.g-b.g).find(x=>x.g<1.2)?.o??list.reverse().find(o=>o.closed&&contains(o.points,p))
 }
 endStroke(){
  this.paint?.abort.abort()
  this.paint=null
 }
 beginStroke(e,p){
  this.endStroke()
  const abort=new AbortController(),opts={capture:true,signal:abort.signal}
  const {tool,height,brush}=this,points=[p]
  this.paint={abort,points}
  const cancel=()=>{this.endStroke();draw(this)}
  const move=ev=>{
   if(ev.pointerId!==e.pointerId)return
   if(ev.target!==e.target||!(ev.buttons&1)&&ev.type!=='pointerup')return cancel()
   const q=this.v.plane(ev,this.y)
   if(!q)return cancel()
   const next=flat(q)
   if(dist(next,points.at(-1))>.05)points.push(next)
   this.cursor=next
   if(ev.type==='pointerup'){
    this.endStroke()
    try{this.edit(m=>stroke(m.terrain,tool,points,height,brush,this))}
    catch(err){draw(this);this.note(err.message)}
   }else draw(this)
  }
  window.addEventListener('pointermove',move,opts)
  window.addEventListener('pointerup',move,opts)
  window.addEventListener('pointercancel',cancel,opts)
  window.addEventListener('blur',cancel,opts)
  draw(this)
 }
 input(e){
  try{
   if(this.publishing||!this.svg)return
   const q=this.v.plane(e,this.y)
   if(!q)return
   const raw=flat(q),step=e.altKey||brushes.includes(this.tool)?0:this.snap
   this.cursor=step?{x:Math.round(q.x/step)*step,y:Math.round(q.z/step)*step}:raw
   if(this.tool==='Samples'&&e.type!=='pointermove')this.cursor=samplePoint(this.m.terrain,raw,this.fine)
   const p=this.cursor
   if(e.type==='pointermove'){draw(this);return}
   if(e.type==='pointerdown'){
    if(e.button===2){this.railStart=null;this.pts.pop();this.pending=null;this.render();return}
    if(e.button!==0)return
    if(brushes.includes(this.tool))return this.beginStroke(e,p)
    this.anchor=p;this.start={x:e.clientX,y:e.clientY}
    const handle=this.handles?.find(h=>dist(this.start,h)<10)
    if(this.category==='Select'&&handle&&['Select','Move'].includes(this.tool)){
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
    const d=this.drag;this.drag=null
    if(!moved)return this.render()
    return this.edit(m=>{
     const o=find(m,this.id)
     if(d.opening)o.openings.find(op=>op.id===d.opening).distance=nearest(openingGuide(o),p).distance
     else if(d.key){const q=o.knots[d.index];o[d.key][d.index]={x:p.x-q.x,y:p.y-q.y}}
     else if(d.index!=null){
      const pts=o.knots??o.points,from=pts[d.index]
      for(const i of this.vertices??[d.index])pts[i]={x:pts[i].x+p.x-from.x,y:pts[i].y+p.y-from.y}
      if(o.stairs)o.authored=true
     }else{
      const dy=(d.screen.y-e.clientY)/15
      transform(m,o.id,d.axis.includes('X')?p.x-d.p.x:0,d.axis==='Y'?Math.round(dy*2)/2:0,d.axis.includes('Z')?p.y-d.p.y:0,d.axis==='R'?dy*.25:0,d.axis==='S'?Math.max(.1,1+dy*.1):1)
     }
    })
   }
   if(moved&&this.mode==='Path'&&['Floor','Wall','Foundation','Room'].includes(this.tool)){
    this.pts.push({...this.anchor,tangent:{x:p.x-this.anchor.x,y:p.y-this.anchor.y}});draw(this);return
   }
   if(moved&&this.mode!=='Rect')return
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
   if(this.tool==='Select')return this.select(this.hit(raw)?.id,e.shiftKey)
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
    }else{o.knots=knots;o.in??=[];o.out??=[]
     o.out[hit.i]={x:(p.x-hit.a.x)*2/3,y:(p.y-hit.a.y)*2/3}
     o.in[(hit.i+1)%knots.length]={x:(p.x-hit.b.x)*2/3,y:(p.y-hit.b.y)*2/3}}
   })
   if(['Prop','Light','Groups'].includes(this.tool)){
    return this.edit(m=>{
     const asset=this.tool==='Light'?'Light':this.asset
     const support=this.onSurface&&this.api.geometry(m).surface(xyz(p,this.y))
     const base=Number.isFinite(support)&&Math.abs(support-this.y)<2?support:this.y
     const f=this.tool==='Groups'?instantiate(m,library().find(g=>g.id===this.prefab),xyz(p,base),this.rotation*Math.PI/180,this.scale):fixture(m,asset,xyz(p,base+(asset==='Light'?6:asset==='Torch'?4:0)),this.rotation*Math.PI/180,this.scale,this.count)
     const host=m.objects.find(o=>['Floor','Foundation'].includes(o.kind)&&o.y===base&&contains(o.points,p)&&!m.objects.some(c=>c.floorOwner===o.id&&contains(c.points,p)))
     if(host&&this.onSurface)for(const part of m.fixtures.filter(a=>a===f||f.bundle&&a.bundle===f.bundle))part.host=host.id
     if(asset==='Torch'&&this.tool!=='Groups'){
      const walls=m.objects.filter(o=>o.kind==='Wall'&&Math.abs(o.y-base)<.1).map(o=>({o,...nearest(o,p)})).sort((a,b)=>a.gap-b.gap)
      if(walls[0]?.gap<3){
       const {a,b,l,point,o}=walls[0]
       const sign=(b.x-a.x)*(raw.y-point.y)-(b.y-a.y)*(raw.x-point.x)>=0?1:-1
       f.host=o.id;f.mount.heading=Math.atan2((b.y-a.y)*sign,(b.x-a.x)*sign)
       f.mount.center=xyz({x:point.x-(b.y-a.y)*sign*.5/l,y:point.y+(b.x-a.x)*sign*.5/l},o.y+4)
      }
     }
     this.id=f.id
    })
   }
   if(['Door','Window'].includes(this.tool)){
    const w=this.m.objects.filter(o=>(o.kind==='Wall'||o.roof&&!o.roof.cone&&(['Gable','Shed'].includes(o.kind)||o.kind==='Patch'&&o.roof.openingPath))&&o.y===this.y).map(openingGuide).sort((a,b)=>nearest(a,raw).gap-nearest(b,raw).gap)[0]
    check(w&&nearest(w,raw).gap<3,'Click near a wall at this elevation')
    const chosen=this.sel
    if(chosen?.roof&&chosen.y===this.y&&nearest(openingGuide(chosen),raw).gap<3&&(!chosen.roof.cone&&['Gable','Shed','Patch'].includes(chosen.kind))){
     this.id=chosen.id
    }else this.id=w.id
    const target=openingGuide(find(this.m,this.id))
    return this.edit(m=>(find(m,target.id).openings??=[]).push({id:uid(),distance:nearest(target,p).distance,width:this.width,height:this.tool==='Window'?4:Math.min(8,target.rise),arch:this.arch,window:this.tool==='Window',leaf:this.tool==='Door'&&this.leaf,double:this.double}))
   }
   if(this.tool==='Rail')return this.rail(raw)
   if(this.tool==='Terrain')check([this.terrainW,this.terrainH].every(n=>Number.isInteger(n)&&n>0&&n<=600),'Use dimensions of 1 to 600 whole feet')
   if(this.tool==='Terrain')return this.edit(m=>m.terrain={west:p.x-this.terrainW/2,south:p.y-this.terrainH/2,w:this.terrainW,h:this.terrainH})
   if(this.tool==='Road'){
    if(!this.pts.length||dist(p,this.pts.at(-1))>.001)this.pts.push({...p,grade:this.height})
    return this.render()
   }
   if(this.tool==='Portal'&&this.polygon){this.pts.push({...p,elevation:this.y});draw(this);return}
   if(this.pts.length>=3&&dist(p,this.pts[0])<.1)return this.finish(true)
   if(!this.pts.length||dist(p,this.pts.at(-1))>.001)this.pts.push(this.tool==='Stairs'?{...p,grade:this.pts.length?this.pts.at(-1).grade+this.rise:0}:p)
   if((this.mode!=='Path'||this.tool==='Portal')&&this.pts.length===2)this.finish()
   else draw(this)
  }catch(err){this.note(err.message)}
 }
 rim(){
  const stair=this.sel,host=find(this.m,stair.stairs.slab)
  check(host,'Link a stair to the upper floor first')
  const points=this.v.stairRim(stair,host.y).map(flat)
  const f={id:uid(),asset:'Railing',host:host.id,authored:true,scale:1,rail:{fullLength:length({points}),nodes:[0,length({points})],gaps:[],side:1,guide:stair.id}}
  this.id=f.id;this.edit(m=>m.fixtures.push(f))
 }
 rail(raw){
  const host=this.railStart?find(this.m,this.railStart.id):this.m.objects.filter(o=>['Floor','Foundation','FloorCut','Stairs'].includes(o.kind)&&o.y===this.y).sort((a,b)=>nearest(a,raw).gap-nearest(b,raw).gap)[0]
  check(host,'Choose a floor rim or stair')
  const hit=nearest(host,raw),cut=host.kind==='FloorCut'
  if(this.railRange){
   check(hit.gap<2,'Click the same rim or stair to end the rail')
   if(!this.railStart){this.railStart={id:host.id,...hit};this.render();return}
  }
  const f={asset:'Railing',authored:true,id:uid(),host:cut?host.floorOwner:host.id,scale:this.scale,rail:{...(host.stairs?{fullLength:length(host)}:{}),nodes:host.stairs?[0,length(host)]:[hit.offset,hit.offset+hit.l],gaps:[],side:this.side,guide:cut?host.id:''}}
  if(this.railRange){
   const a=this.railStart.distance,b=hit.distance
   check(Math.abs(a-b)>.01,'Choose a different end point')
   f.rail.nodes=host.stairs?[Math.min(a,b),Math.max(a,b)]:[a,b<a?b+length(host):b]
   delete f.rail.fullLength
  }
  this.id=f.id;this.edit(m=>m.fixtures.push(f))
 }
 finish(loop=false){
  if(['Shelf','Road','Breakline'].includes(this.tool))return this.edit(m=>sculpt(m.terrain,this.tool,this.pts,this.height,this.brush,this))
  const kind=this.tool,closed=kind==='Wall'?loop||this.closed||this.mode!=='Path':!['Stairs','Portal'].includes(kind)
  check(this.pts.length>=(this.mode==='Path'&&closed?3:2),'Add more points')
  const o={id:uid(),kind,points:outline(this.mode,this.pts),closed,y:this.y,rise:this.rise}
  if(kind==='Cut')return this.preview({...o,kind:'Floor',depth:this.sel.depth},true)
  if(this.mode==='Path')for(const [i,p] of this.pts.entries())if(p.tangent)smooth(o,i,p.tangent)
  let key='objects'
  if(kind==='Wall')o.openings=[]
  if(kind==='Foundation'){
   o.depth=1
   if(this.autoBase!==false&&this.m.terrain){
    const t=this.m.terrain,faces=new Map(t.faces?.map(f=>[f.cell,f]));let top=-Infinity
    for(let z=0;z<=t.h;z++)for(let x=0;x<=t.w;x++){
     const p={x:t.west+x,y:t.south+z}
     if(contains(o.points,p))top=Math.max(top,this.api.terrainHeight(t,xyz(p,0),faces))
    }
    if(Number.isFinite(top)){o.y=top+1;o.depth=Math.max(1,o.y);this.y=o.y}
   }
  }
  if(kind==='Stairs')Object.assign(o,{authored:true,width:this.width,filled:!!this.filled,levels:this.pts.map(p=>p.grade),rise:this.pts.at(-1).grade})
  if(this.category==='Roofs'){
   o.roof={direction:0,overhang:1,cone:kind==='Cone'}
   if(kind==='Cone')o.kind='Gable'
   this.roof=true
  }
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
  this.edit(m=>m[key].push(o));this.select(o.id)
 }
 arc(reverse=false){
  const next=structuredClone(this.m),o=find(next,this.id)
  const [first,last]=this.vertices
  const result=withoutArc(o,reverse?last:first,reverse?first:last)
  Object.assign(o,result);prepare(next,this.api)
  this.pending=[result];this.result=next;this.render()
 }
 async roofTrim(){
  const next=structuredClone(this.m)
  const a=this.sel,b=find(this.m,this.second)
  const source=this.m
  const pending=await trim(this.v,next,a,b)
  check(source===this.m,'The draft changed during trim. Preview again.')
  prepare(next,this.api);this.pending=pending;this.result=next;this.render()
 }
 preview(other,cut){
  const next=structuredClone(this.m)
  check(this.sel,'Select a floor or wall first')
  this.pending=(this.sel.kind==='Wall'?wallBoolean:booleanFloor)(next,this.sel,other,cut)
  prepare(next,this.api);this.result=next;this.pts=[];this.render()
 }
 key(e){
  const k=e.key.toLowerCase()
  try{
   if(this.paint){if(k==='escape'){this.endStroke();draw(this)}return true}
   if(e.ctrlKey&&k==='s')this.publish().catch(err=>this.note(err.message))
   else if(e.ctrlKey&&['z','y'].includes(k)){this.h.undo(k==='y');this.sync()}
   else if(e.ctrlKey||e.altKey)return false
   else if(k==='escape'){this.railStart=null;this.cliffCells=[];this.samples=[];this.pts=[];this.drag=null;this.pending=null;this.render()}
   else if(k==='enter'&&this.pts.length)this.finish()
   else if(k==='delete'&&this.sel)this.edit(m=>remove(m,this.id))
   else if(k==='g'){this.grid=!this.grid;this.render()}
   else if(k==='c')this.choose('Objects')
   else if(k==='r'){this.rotation+=15;this.render()}
   else if(k==='f'&&this.sel)this.v.focus(pos(this.sel))
   else if(['arrowup','arrowdown'].includes(k)){this.y+=k==='arrowup'?10:-10;this.render()}
   else return false
  }catch(err){this.note(err.message)}
  return true
 }
}
