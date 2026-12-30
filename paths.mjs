export const uid=()=>crypto.randomUUID().replaceAll('-','')
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
export const xyz=(p,y)=>({x:p.x,y,z:p.y})
export const flat=p=>({x:p.x,y:p.z})
export const center=pts=>pts.reduce((c,p,i)=>lerp(c,p,1/(i+1)),pts[0])
export function check(value,message){if(!value)throw Error(message)}
export function runs(o){
 const pts=o.points,out=[]
 let offset=0
 for(let i=0;i<pts.length-(o.closed?0:1);i++){
  const a=pts[i],b=pts[(i+1)%pts.length],l=dist(a,b)
  out.push({a,b,i,l,offset});offset+=l
 }
 return out
}
export const length=o=>runs(o).reduce((n,r)=>n+r.l,0)
export function nearest(o,p){
 let best={gap:Infinity}
 for(const r of runs(o)){
  const {a,b,l,offset}=r
  const t=Math.min(1,Math.max(0,((p.x-a.x)*(b.x-a.x)+(p.y-a.y)*(b.y-a.y))/(l*l||1)))
  const point=lerp(a,b,t),gap=dist(p,point)
  if(gap<best.gap)best={...r,point,gap,distance:offset+l*t}
 }
 return best
}
export function at(o,d){
 const r=runs(o).find(r=>d<=r.offset+r.l+.0001)
 check(r&&d>=0,'Opening outside wall')
 return lerp(r.a,r.b,(d-r.offset)/r.l)
}
export function outline(mode,pts){
 if(mode==='Path'||pts.length<2)return pts
 const [a,b]=pts
 if(mode==='Rect')return [a,{x:b.x,y:a.y},b,{x:a.x,y:b.y}]
 return Array.from({length:32},(_,i)=>({x:a.x+dist(a,b)*Math.cos(i*Math.PI/16),y:a.y+dist(a,b)*Math.sin(i*Math.PI/16)}))
}
// One authored edge can cover multiple sampled runs, including the last
// edge back to the first control. Keep the v1 distance along the whole path.
const curveSteps=16
export function wallEdges(o){
 const controls=o.knots??o.points,n=controls.length
 const pieces=runs(o),edges=[]
 let first=0
 for(let i=0;i<n-(o.closed?0:1);i++){
  const curved=o.knots&&(o.out?.[i]||o.in?.[(i+1)%n]||o.bends?.[i])
  const count=curved?curveSteps:1,last=pieces[first+count-1]
  edges.push({index:i,first,count,start:pieces[first].offset,end:last.offset+last.l})
  first+=count
 }
 return edges
}
export function reshape(o,change){
 if(o.kind!=='Wall'||!o.openings.length)return change()
 const previous=wallEdges(o)
 change()
 sample(o)
 const next=wallEdges(o)
 for(const op of o.openings){
  const edge=previous.find(e=>op.distance>=e.start&&op.distance<e.end)
  if(!edge)continue
  const span=next[edge.index]
  op.distance+=span.start-edge.start
  check(op.distance+op.width/2<=span.end+.0001,'Move the opening before shortening this wall segment')
 }
}
export function sample(o){
 if(!o.knots)return
 o.points=o.knots.flatMap((p,i)=>{
  const q=o.knots[i+1]??(o.closed&&o.knots[0]),c=o.bends?.[i]
  if(!q)return [p]
  if(o.out?.[i]||o.in?.[(i+1)%o.knots.length]){
   const [a,b]=bend(o,i)
   return Array.from({length:curveSteps},(_,j)=>cubic(p,a,b,q,j/curveSteps).point)
  }
  if(!c)return [p]
  return Array.from({length:curveSteps},(_,j)=>lerp(lerp(p,c,j/curveSteps),lerp(c,q,j/curveSteps),j/curveSteps))
 })
}
export function contains(poly,p){
 let inside=false
 poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length]
  if((a.y>p.y)!=(b.y>p.y)&&p.x<a.x+(b.x-a.x)*(p.y-a.y)/(b.y-a.y))inside=!inside
 })
 return inside
}
const side=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
function cross({a,b},{a:c,b:d}){
 return side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0||
 [a,b].some(p=>nearest({points:[c,d]},p).gap<.0001)||[c,d].some(p=>nearest({points:[a,b]},p).gap<.0001)
}
export function validPath(o){
 const edges=runs(o)
 check(o.points.length>=(o.closed?3:2)&&o.points.every(p=>Math.abs(p.x)<5000&&Math.abs(p.y)<5000),'Check path points')
 for(const r of edges){
  check(r.l>.001,'Remove duplicate points')
  for(const s of edges.slice(r.i+2)){
   if(o.closed&&!r.i&&s===edges.at(-1))continue
   check(!cross(r,s),'Outline crosses itself')
  }
 }
 if(o.closed)check(Math.abs(edges.reduce((n,{a,b})=>n+a.x*b.y-b.x*a.y,0))>.01,'Outline has no area')
}
export function validCuts(m){
 const cuts=m.objects.filter(o=>o.kind==='FloorCut')
 for(const c of cuts){
  const f=m.objects.find(o=>o.id===c.floorOwner&&o.kind==='Floor')
  check(f&&f.y===c.y&&contains(f.points,c.points[0]),'Cut must be inside its floor')
  for(const b of [f,...cuts.filter(o=>o!==c&&o.floorOwner===f.id)]){
   check((b===f||!contains(b.points,c.points[0]))&&!runs({...b,closed:true}).some(r=>runs({...c,closed:true}).some(s=>cross(r,s))),'Keep cuts apart and inside the perimeter')
  }
 }
}
export function booleanFloor(m,a,b,cut){
 check(a?.kind==='Floor'&&a!==b&&b?.points.length>=3&&a.y===b.y,'Choose two contours at the same height')
 check(b.kind==='Floor'||cut&&b.closed,'Merge requires two floors')
 if(b.kind==='Floor')check((a.depth??.5)===(b.depth??.5)&&!!a.noWalk===!!b.noWalk,'Match slab settings')
 const C=globalThis.ClipperLib,clip=new C.Clipper(),tree=new C.PolyTree()
 if(a.sections||b.sections)clip.PreserveCollinear=true
 function add(o,type){
  for(const ring of [o,...m.objects.filter(c=>c.floorOwner===o.id)]){
   const path=ring.points.map(p=>({X:Math.round(p.x*10000),Y:Math.round(p.y*10000)}))
   clip.AddPath(path,type,true)
  }
 }
 add(a,C.PolyType.ptSubject);add(b,C.PolyType.ptClip)
 if(cut){
  const shared=[]
  clip.Execute(C.ClipType.ctIntersection,shared)
  check(shared.length,'Cutter misses floor')
 }
 clip.Execute(cut?C.ClipType.ctDifference:C.ClipType.ctUnion,tree)
 const shapes=[]
 function visit(node,owner){
  const points=node.Contour().map(p=>({x:p.X/10000,y:p.Y/10000}))
  const o=node.IsHole()?{kind:'FloorCut',id:uid(),floorOwner:owner,y:a.y}:{...a,id:shapes.length?uid():a.id}
  delete o.knots;delete o.bends;delete o.in;delete o.out
  shapes.push({...o,points,closed:true})
  for(const child of node.Childs())visit(child,o.id)
 }
 for(const node of tree.Childs().sort((u,v)=>Math.abs(C.Clipper.Area(v.Contour()))-Math.abs(C.Clipper.Area(u.Contour()))))visit(node)
 check(shapes.length&&(cut||shapes.filter(o=>o.kind==='Floor').length===1),'Keep solid floor or merge touching floors')
 return replaceFloors(m,[a.id,...b.kind==='Floor'?[b.id]:[]],shapes)
}
export function replaceFloors(m,ids,shapes){
 check(!m.objects.some(o=>o.stairs&&ids.includes(o.stairs.slab)&&!o.authored&&shapes.filter(f=>f.kind==='Floor').length>1),'Move the legacy stair before dividing this floor.')
 for(const f of m.fixtures.filter(f=>f.rail&&ids.includes(f.host))){
  const guide=m.objects.find(o=>o.id===(f.rail.guide||f.host))
  if(guide?.stairs)continue
  check(guide&&remapRail(f,guide,shapes),'A rail crosses a removed edge. Shorten it or split it before changing this floor.')
 }
 m.objects=m.objects.filter(o=>!ids.includes(o.id)&&!ids.includes(o.floorOwner)).concat(shapes)
 for(const o of m.objects)if(o.stairs&&ids.includes(o.stairs.slab))o.stairs.slab=ids[0]
 for(const f of m.fixtures)if(ids.includes(f.host)){
  if(f.rail){if(m.objects.find(o=>o.id===f.rail.guide)?.stairs)f.host=ids[0];continue}
  const p=flat(f.mount.center)
  const owner=shapes.find(o=>o.kind==='Floor'&&(contains(o.points,p)||nearest(o,p).gap<.0001)&&
   !shapes.some(c=>c.floorOwner===o.id&&(contains(c.points,p)||nearest(c,p).gap<.0001)))
  check(owner,'Move the mounted '+f.asset+' away from the removed floor first')
  f.host=owner.id
 }
 return shapes
}

export function bend(o,i){
 const j=(i+1)%o.knots.length,p=o.knots[i],q=o.knots[j]
 const a=o.out?.[i],b=o.in?.[j]
 return [a?{x:p.x+a.x,y:p.y+a.y}:p,b?{x:q.x+b.x,y:q.y+b.y}:q]
}
function cubic(p,a,b,q,t){
 const d=lerp(p,a,t),e=lerp(a,b,t),f=lerp(b,q,t)
 const l=lerp(d,e,t),r=lerp(e,f,t)
 return {d,l,point:lerp(l,r,t),r,f}
}
export function split(o,i,t){
 const k=o.knots??=o.points,j=(i+1)%k.length,p=k[i],q=k[j]
 const [a,b]=bend(o,i),{d,l,point,r,f}=cubic(p,a,b,q,t)
 const offset=(a,b)=>({x:a.x-b.x,y:a.y-b.y})
 o.in??=[];o.out??=[]
 while(o.in.length<k.length)o.in.push(null)
 while(o.out.length<k.length)o.out.push(null)
 const curved=o.out[i]||o.in[j]
 const control=!curved&&o.bends?.[i]
 if(control){
  const left=lerp(p,control,t),right=lerp(control,q,t)
  o.bends[i]=left;o.bends.splice(i+1,0,right)
  k.splice(i+1,0,lerp(left,right,t))
 }else{
  if(o.bends)o.bends.splice(i+1,0,null)
  k.splice(i+1,0,curved?point:lerp(p,q,t))
 }
 if(curved){o.out[i]=offset(d,p);o.in[j]=offset(f,q)}
 o.in.splice(i+1,0,curved?offset(l,point):null);o.out.splice(i+1,0,curved?offset(r,point):null)
 if(o.sections)o.sections.splice(i+1,0,{...o.sections[i],id:uid()})
}
export function smooth(o,i,tangent){
 const knots=o.knots??=o.points
 o.in??=[];o.out??=[]
 if(tangent===false){o.in[i]=o.out[i]=null;return}
 const p=knots.at(i-1),q=knots[(i+1)%knots.length]
 const t=tangent??{x:(q.x-p.x)/6,y:(q.y-p.y)/6}
 o.out[i]=t;o.in[i]={x:-t.x,y:-t.y}
}
export function reverseFace(s){
 for(const suffix of ['', 'Color','TrimColor']){
  const a='front'+suffix,b='back'+suffix
  if(s[a]==null&&s[b]==null)continue
  const v=s[a]
  if(s[b]==null)delete s[a]
  else s[a]=s[b]
  if(v==null)delete s[b]
  else s[b]=v
 }
 return s
}
export function paintFace(wall,index,side,key){
 check(wall?.kind==='Wall'&&['front','back'].includes(side)&&['house','stone','log'].includes(key),'Choose a wall face and material')
 const count=(wall.knots??wall.points).length-(wall.closed?0:1)
 check(Number.isInteger(index)&&index>=0&&index<count,'Pick a wall section again')
 if((wall.sections?.[index]?.[side]??'house')===key)return false
 wall.sections??=Array.from({length:count},()=>({id:uid()}))
 if(key==='house')delete wall.sections[index][side]
 else wall.sections[index][side]=key
 return true
}
// Preserve the physical side when clipping changes the winding or start point.
// The first surviving piece keeps its ID. Further fragments inherit both finishes.
function remapSections(shapes,sources){
 const used=new Set(),edges=sources.map(wallEdges)
 for(const shape of shapes)shape.sections=runs(shape).map(({a,b})=>{
  for(const [i,host] of sources.entries()){
   const hit=nearest(host,lerp(a,b,.5))
   if(hit.gap>.0002)continue
   const edge=edges[i].find(e=>hit.i>=e.first&&hit.i<e.first+e.count)
   const from=host.sections?.[edge.index]
   if(!from)continue
   const next={...from,id:used.has(from.id)?uid():from.id}
   used.add(next.id)
   const same=(hit.b.x-hit.a.x)*(b.x-a.x)+(hit.b.y-hit.a.y)*(b.y-a.y)>0
   return same?next:reverseFace(next)
  }
  return {id:uid()}
 })
}
export function wallBoolean(m,a,b,cut){
 check(a.closed&&b?.closed&&b.kind==='Wall'&&a!==b&&a.y===b.y&&a.rise===b.rise,'Choose two closed walls with matching base and height')
 const rings=booleanFloor({objects:[],fixtures:[]},{...a,kind:'Floor'},{...b,kind:'Floor'},cut)
 const shapes=rings.map(r=>({...a,id:r.id,points:r.points,knots:null,in:null,out:null,bends:null,openings:[]}))
 if(a.sections||b.sections)remapSections(shapes,[a,b])
 for(const f of m.fixtures.filter(f=>[a.id,b.id].includes(f.host))){
  const source=f.host===a.id?a:b
  const p=nearest(source,flat(f.mount.center)).point
  const wall=shapes.find(o=>nearest(o,p).gap<.001)
  check(wall,'Move the mounted '+f.asset+' away from the removed wall first')
  f.host=wall.id
 }
 for(const host of [a,b])for(const op of host.openings){
  const p=at(host,op.distance),wall=shapes.find(o=>nearest(o,p).gap<.001)
  check(wall,'Move openings away from the removed wall')
  const hit=nearest(wall,p),next={...op,distance:hit.distance}
  const from=at(host,op.distance-op.width/2),to=at(host,op.distance+op.width/2)
  const along=at(wall,next.distance-op.width/2),end=at(wall,next.distance+op.width/2)
  const reversed=dist(from,end)<.001&&dist(to,along)<.001
  check(reversed||dist(from,along)<.001&&dist(to,end)<.001,'Keep the full opening on a surviving straight edge')
  if(reversed){
   reverseOpening(m,next)
  }
  wall.openings.push(next)
 }
 m.objects=m.objects.filter(o=>o.id!==a.id&&o.id!==b.id).concat(shapes)
 return shapes
}

// Remove the clockwise or counterclockwise run and preserve the controls on
// every surviving knot. Aperture distances are measured along the new path.
export function withoutArc(wall,first,last){
 const knots=wall.knots??wall.points,n=knots.length
 check(wall.kind==='Wall'&&wall.closed&&first!==last&&knots[first]&&knots[last],'Select two different wall vertices')
 const indices=[last]
 while(indices.at(-1)!==first)indices.push((indices.at(-1)+1)%n)
 const next={...wall,closed:false,knots:indices.map(i=>knots[i])}
 if(wall.sections)next.sections=indices.slice(0,-1).map(i=>wall.sections[i])
 for(const key of ['in','out','bends'])if(wall[key])next[key]=indices.map(i=>wall[key][i]??null)
 sample(next);validPath(next)
 next.openings=wall.openings.map(op=>{
  const hit=nearest(next,at(wall,op.distance))
  check(hit.gap<.03&&hit.distance>=op.width/2&&hit.distance<=length(next)-op.width/2,'Move openings off the removed arc first')
  return {...op,distance:hit.distance}
 })
 return next
}

// A boolean can rotate the start or reverse the winding of the boundary.
// Preserve stations only if the new boundary follows the same physical run.
function remapRail(f,guide,shapes){
 const r=f.rail,start=r.nodes[0],end=r.nodes.at(-1),total=length(guide)
 const wrap=(d,n)=>(d%n+n)%n
 const knots=[start,end]
 for(const {offset} of runs(guide))for(const d of [offset,offset+total])if(d>start&&d<end)knots.push(d)
 const source=d=>at(guide,wrap(d,total))
 for(const ring of shapes){
  const size=length(ring)
  if(end-start>size+.001)continue
  for(const sign of [1,-1]){
   const first=sign===1?start:end,hit=nearest(ring,source(first))
   if(hit.gap>.001)continue
   const station=d=>hit.distance+sign*(d-first)
   // Exact comparison at all breakpoints of both piecewise linear runs.
   const checks=knots.slice()
   for(const {offset} of runs(ring)){
    const d=first+sign*wrap(offset-hit.distance,size)
    if(d>start&&d<end)checks.push(d)
   }
   if(!checks.every(d=>dist(source(d),at(ring,wrap(station(d),size)))<.002))continue
   const nodes=r.nodes.map(station)
   if(sign===-1){nodes.reverse();r.gaps=r.gaps.map(i=>nodes.length-2-i).reverse()}
   r.nodes=nodes;f.host=ring.floorOwner??ring.id;r.guide=ring.floorOwner?ring.id:''
   return true
  }
 }
 return false
}

export function reverseOpening(m,next){
 if(next.breach){
  const b=next.breach=structuredClone(next.breach)
  const middle=(Math.min(...b.profile.map(p=>p.left))+Math.max(...b.profile.map(p=>p.right)))/2
  b.center=middle*2-b.center
  b.dir*=-1
  for(const p of b.profile)[p.left,p.right]=[middle*2-p.right,middle*2-p.left]
 }
 // Joining or clipping may reverse the contour. Preserve the real hinge, swing and
 // independent open state of each leaf, including older imported IDs.
 if(next.leaf){
  next.leafIds=[1,0].map(i=>next.leafIds?.[i]??next.id+'-'+i)
  if(!next.double)next.flip=!next.flip
  next.reverse=!next.reverse
 }
 if(['from','to'].includes(next.secretSide))next.secretSide=next.secretSide==='from'?'to':'from'
 const portal=m.portals?.find(v=>v.opening===next.id)
 if(portal)[portal.fromOverride,portal.toOverride]=[portal.toOverride,portal.fromOverride]
}
