import {openingHosts} from './roofs.mjs'
import {wallEdges,check,runs,nearest,contains,uid,at,lerp} from './paths.mjs'
// A construction floor is an elevation, shared by every slab at that height.
// An unedited legacy scene has no overrides and must stay that way.
export function floorBases(m){
 return [...new Set([0,...m.objects.filter(a=>a.kind==='Floor'||a.kind==='Foundation').map(a=>a.y)])].sort((a,b)=>a-b)
}
export function undergroundAt(m,y){
 const rows=m.undergroundFloors
 if(!rows?.length)return m.underground===true
 return (rows.findLast(row=>row.y<=y)??rows[0]).underground
}
export function updateFloors(m,toggleY){
 if(toggleY===undefined&&!m.undergroundFloors?.length)return
 const rows=floorBases(m).map(y=>({y,underground:y===toggleY?!undergroundAt(m,y):undergroundAt(m,y)}))
 m.undergroundFloors=rows
 m.underground=rows.some(row=>row.underground)
}
// Publication is advisory. Never change room ownership or exploration here.
export function usableRoom(r){
 if(r.orphan||!r.group||!Number.isFinite(r.y)||!Number.isFinite(r.top)||r.top<=r.y||!Array.isArray(r.points)||r.points.length<3)return false
 const area=r.points.reduce((sum,p,i)=>{const q=r.points.at(i-1);return sum+q.x*p.y-p.x*q.y},0)
 return Number.isFinite(area)&&Math.abs(area)>.01
}
export function undergroundIssues(m,api,scene){
 const rows=m.undergroundFloors?.length?m.undergroundFloors:[{y:0,underground:m.underground}]
 if(!rows.some(r=>r.underground))return []
 const issues=[]
 const rooms=m.rooms.filter(usableRoom)
 for(const [i,row] of rows.entries()){
  if(!row.underground)continue
  const low=i===0?-Infinity:row.y,high=rows[i+1]?.y??Infinity
  if(rooms.some(room=>room.top>low&&room.y<high))continue
  const fix=m.objects.some(o=>o.kind==='Wall'&&o.y>=low&&o.y<high)?'Close gaps and check that wall heights overlap, then use Rooms → Detect room volumes.':'Floors alone do not create rooms. Draw a closed wall loop, then use Rooms → Detect room volumes.'
  issues.push((rows.length>1?row.y+' ft · ':'')+'Underground has no usable room volumes. Players may see only darkness. '+fix+' Or draw a Room around the playable area.')
 }
 // Use all placed token documents, including storeys not currently on the canvas.
 const tokens=scene.tokens?.contents??scene.tokens
 if(!tokens?.length||!rooms.length)return issues
 const grid=scene.grid??canvas.grid
 const rect=scene.getDimensions?.().sceneRect??canvas.dimensions?.sceneRect
 if(!rect||!grid?.size)return [...issues,'Underground token positions could not be checked. Verify starting positions in Rooms.']
 const basis=api.coordinates(rect,grid,m.origin)
 const groups=new Set(rooms.map(r=>r.group))
 const missed=[]
 for(const t of tokens){
  const p=basis.fromBoard(t.x+t.width*grid.size/2,t.y+t.height*grid.size/2,t.elevation??0)
  if(![p.x,p.y,p.z].every(Number.isFinite))continue
  if(!undergroundAt(m,p.y))continue
  const group=api.roomAt(m,p)
  if(groups.has(group))continue
  const footprints=rooms.filter(r=>contains(r.points,{x:p.x,y:p.z}))
  const span=footprints.length?' (room heights '+footprints.slice(0,3).map(r=>r.y+'–'+r.top+' ft').join(', ')+')':''
  missed.push((t.name||'Token')+' at '+p.y+' ft'+span)
 }
 if(!missed.length)return issues
 const more=missed.length>3?' and '+(missed.length-3)+' more':''
 return [...issues,'Underground · Outside room volumes — '+missed.slice(0,3).join(', ')+more+'. Players starting there may see only darkness. Move the token center inside a room or edit the room boundary and height. Token elevation must be at or above the base and below Top.']
}

// Split T and X junctions before walking the left face of each directed edge.
const nodeKey=p=>Math.round(p.x*10000)+','+Math.round(p.y*10000)
export function faces(walls,visit=null){
 const edges=walls.flatMap(runs),nodes=new Map(),seen=new Set(),result=[]
 const node=p=>{
  const key=nodeKey(p)
  if(!nodes.has(key))nodes.set(key,{...p,key,adj:new Set()})
  return nodes.get(key)
 }
 for(const e of edges){
  const {a,b}=e,x=b.x-a.x,y=b.y-a.y,ts=new Set([0,1])
  for(const {a:c,b:d} of edges){
   if(Math.min(a.x,b.x)>Math.max(c.x,d.x)+.0001||Math.min(c.x,d.x)>Math.max(a.x,b.x)+.0001||
      Math.min(a.y,b.y)>Math.max(c.y,d.y)+.0001||Math.min(c.y,d.y)>Math.max(a.y,b.y)+.0001)continue
   const u=d.x-c.x,v=d.y-c.y,det=x*v-y*u
   if(Math.abs(det)<1e-8){
    for(const p of [c,d]){
     const hit=nearest({points:[a,b]},p)
     if(hit.gap<.0001)ts.add(hit.distance/e.l)
    }
   }else{
    const t=((c.x-a.x)*v-(c.y-a.y)*u)/det,s=((c.x-a.x)*y-(c.y-a.y)*x)/det
    if(t>0&&t<1&&s>=0&&s<=1)ts.add(t)
   }
  }
  let prev
  for(const t of [...ts].sort((a,b)=>a-b)){
   const p=node(lerp(a,b,t))
   if(prev&&prev!==p){p.adj.add(prev);prev.adj.add(p)}
   prev=p
  }
 }
 for(const p of nodes.values())p.list=[...p.adj].sort((a,b)=>Math.atan2(a.y-p.y,a.x-p.x)-Math.atan2(b.y-p.y,b.x-p.x))
 for(const n of nodes.values())for(const next of n.list){
  let a=n,b=next,ring=[]
  while(!seen.has(a.key+'/'+b.key)){
   seen.add(a.key+'/'+b.key);ring.push(a)
   const c=b.list.at(b.list.indexOf(a)-1)
   a=b;b=c
  }
  if(!ring.length)continue
  while(ring.length>2){
   const i=ring.findIndex((p,i)=>ring.at(i-1)===ring[(i+1)%ring.length])
   if(i<0)break
   ring=ring.slice(i).concat(ring.slice(0,i)).slice(2)
  }
  if(visit&&ring.length>2)visit(ring)
  if(ring.reduce((s,p,i)=>s+p.y*ring.at(i-1).x-p.x*ring.at(i-1).y,0)>.05)result.push(ring.map(({x,y})=>({x,y})))
 }
 return result
}
// Rooms need not have been detected. Walk the bounded and exterior faces of
// the same planar graph. A forward path keeps the room on its left, while
// a Three +Z front face points right in plan coordinates.
export function quickPaint(objects,wall,index,side){
 const walls=objects.filter(o=>o.kind==='Wall'&&Math.abs(o.y-wall.y)<.0001)
 const directed=new Map(),ambiguous='Split the wall at the junction before quick painting.'
 for(const o of walls){
  const pieces=runs(o)
  for(const edge of wallEdges(o))for(const face of ['front','back']){
   const owner={id:o.id,index:edge.index,side:face,n:edge.count}
   for(const {a,b} of pieces.slice(edge.first,edge.first+edge.count)){
    const key=face==='back'?nodeKey(a)+'/'+nodeKey(b):nodeKey(b)+'/'+nodeKey(a)
    directed.set(key,directed.has(key)?null:owner)
   }
  }
 }
 let result
 faces(walls,ring=>{
  const keys=ring.map((p,i)=>ring.at(i-1).key+'/'+p.key)
  const seen=new Set(keys),counts=new Map()
  for(let i=0;i<ring.length;i++){
   // A spur or bridge walked in both directions does not bound this area.
   if(seen.has(ring[i].key+'/'+ring.at(i-1).key))continue
   const part=directed.get(keys[i])
   counts.set(part,(counts.get(part)??0)+1)
  }
  const list=[...counts.keys()]
  if(!list.some(a=>a?.id===wall.id&&a.index===index&&a.side===side))return
  check(!result&&list.every(a=>a&&a.n===counts.get(a)),ambiguous)
  result=list
 })
 check(result,'Quick paint needs a closed perimeter. Close gaps or split the wall at the junction.')
 return result
}
export function detect(m){
 const walls=m.objects.filter(o=>o.kind==='Wall')
 const levels=[...new Set(walls.flatMap(o=>[o.y,o.y+o.rise]).concat(m.objects.filter(o=>o.kind==='Floor').map(o=>o.y)))].sort((a,b)=>a-b)
 // Match by shared plan area. A vertex average can be outside a concave
 // room or inside a smaller, enclosed room.
 const C=globalThis.ClipperLib
 const poly=points=>points.map(({x,y})=>({X:Math.round(1000*x),Y:Math.round(1000*y)}))
 const size=points=>Math.abs(C.Clipper.Area(poly(points)))
 const overlap=(p,q)=>{
  const clip=new C.Clipper(),out=[]
  clip.AddPath(poly(p),C.PolyType.ptSubject,true)
  clip.AddPath(poly(q),C.PolyType.ptClip,true)
  clip.Execute(C.ClipType.ctIntersection,out)
  return Math.abs(out.reduce((n,r)=>n+C.Clipper.Area(r),0))
 }
 const old=m.rooms.filter(r=>r.auto)
 const candidates=[],pairs=[]
 for(let i=1;i<levels.length;i++){
  const y=levels[i-1],top=levels[i]
  for(const points of faces(walls.filter(w=>w.y<=y&&w.y+w.rise>=top))){
   const area=size(points)
   if(!area||m.rooms.some(r=>!r.auto&&r.y<=y&&r.top>=top&&overlap(points,r.points)>=area*.99999))continue
   const face={points,y,top}
   candidates.push(face)
   for(const room of old){
    if(Math.abs(room.y-y)>.001)continue
    const shared=overlap(points,room.points)
    if(shared>0)pairs.push({face,room,score:shared/(area+size(room.points)-shared),active:!room.orphan})
   }
  }
 }
 for(const r of old)r.orphan=true
 for(const {face,room} of pairs.sort((a,b)=>b.score-a.score||Number(b.active)-Number(a.active))){
  if(face.room||!room.orphan)continue
  face.room=room;room.orphan=false
 }
 for(const {points,y,top,room} of candidates){
  const r=room??{id:uid(),kind:'Room',name:'Room '+(m.rooms.length+1),auto:true}
  if(!room)m.rooms.push(r)
  Object.assign(r,{points,y,top,closed:true,orphan:false,group:r.override||r.id})
 }
 orderRooms(m)
 const live=m.rooms.filter(r=>!r.orphan)
 m.gaps=[]
 for(const a of live)for(const b of live){
  if(a.top!==b.y)continue
  const floors=m.objects.filter(o=>['Floor','Foundation'].includes(o.kind)&&Math.abs(o.y-b.y)<.0001)
  const C=globalThis.ClipperLib,scale=1000
  const path=points=>points.map(p=>({X:Math.round(p.x*scale),Y:Math.round(p.y*scale)}))
  function combine(subject,clips,op){
   const c=new C.Clipper(),out=[]
   c.AddPaths(subject,C.PolyType.ptSubject,true);c.AddPaths(clips,C.PolyType.ptClip,true)
   c.Execute(op,out,C.PolyFillType.pftEvenOdd,C.PolyFillType.pftEvenOdd)
   return out
  }
  let core=combine([path(a.points)],[path(b.points)],C.ClipType.ctIntersection)
  // Earlier volumes own the overlap in Support. Exclude their area
  // before suggesting any vertical connection to a surrounding room.
  for(const room of [a,b])for(const prior of live){
   if(prior===room)break
   const level=room===a?room.top-.0001:room.y
   if(prior.y<=level&&prior.top>level)core=combine(core,[path(prior.points)],C.ClipType.ctDifference)
  }
  let openings=core
  for(const floor of floors){
   const solid=[path(floor.points),...m.objects.filter(c=>c.floorOwner===floor.id).map(c=>path(c.points))]
   core=combine(core,solid,C.ClipType.ctDifference)
   // The stair void can suggest a connection but cannot justify auto-merge.
   let obstruction=solid
   for(const stair of m.objects.filter(s=>s.stairs?.slab===floor.id))for(const c of stair.stairs.cuts){
    const ring=c.points??[{x:c.west,y:c.south},{x:c.east,y:c.south},{x:c.east,y:c.north},{x:c.west,y:c.north}]
    obstruction=combine(obstruction,[path(ring)],C.ClipType.ctDifference)
   }
   openings=combine(openings,obstruction,C.ClipType.ctDifference)
  }
  const area=Math.abs(openings.reduce((s,r)=>s+C.Clipper.Area(r),0))/(scale*scale)
  if(area<.02)continue
  const inset=new C.ClipperOffset(2,2),seeds=[]
  inset.AddPaths(core,C.JoinType.jtRound,C.EndType.etClosedPolygon)
  inset.Execute(seeds,-(4*scale-1))
  const broad=area>=64&&seeds.length>0
  m.gaps.push({a:a.id,b:b.id,broad,area})

  if(broad&&!a.override&&!b.override)for(const r of live.filter(r=>r.group===b.group&&!r.override))r.group=a.group
 }
}
// Support v1 resolves the first containing volume. Give an enclosed room
// priority over its surrounding volume, including after a manual resize.
function orderRooms(m){
 const area=r=>Math.abs(r.points.reduce((n,p,i)=>n+p.x*r.points.at(i-1).y-p.y*r.points.at(i-1).x,0))
 m.rooms.sort((a,b)=>Number(!!a.orphan)-Number(!!b.orphan)||area(a)-area(b))
}
export function portals(m){
 orderRooms(m)
 for(const p of m.portals)if(p.auto)p.orphan=true
 for(const w of openingHosts(m))for(const op of w.openings){
  op.id??=uid()
  const a=at(w,op.distance-op.width/2),b=at(w,op.distance+op.width/2),c=lerp(a,b,.5)
  const side=sign=>{
   const pos={x:c.x+sign*(b.y-a.y)/op.width,y:c.y-sign*(b.x-a.x)/op.width}
   const sill=w.y+(op.window?3:0)
   return m.rooms.find(r=>!r.orphan&&r.y<=sill&&r.top>sill&&contains(r.points,pos))?.id??'outside'
  }
  let p=m.portals.find(p=>p.opening===op.id)
  if(!p){p={id:uid(),auto:true,opening:op.id};m.portals.push(p)}
  Object.assign(p,{kind:'Portal',points:[a,b],y:w.y+(op.window?3:0),height:op.height,orphan:false,from:side(1),to:side(-1),window:op.window})
 }
}
