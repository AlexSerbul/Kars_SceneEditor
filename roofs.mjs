import {check,uid,lerp,dist} from './paths.mjs'
// Obtain the actual render planes from Support. Clip away the portion below
// the other roof on overlaps, breaking coplanar ties in favour of the first.
function higher(face,other,tie){
 const value=(o,p)=>o.y+o.roof.intercept+p.x*o.roof.gradient.x+p.y*o.roof.gradient.y
 const diff=p=>value(other,p)-value(face,p)
 if(other.points.every(p=>Math.abs(diff(p))<1e-6))return tie?other.points:[]
 const out=[]
 for(const [i,p] of other.points.entries()){
  const q=other.points.at(i-1),a=diff(p),b=diff(q)
  if((a>0)!==(b>0))out.push(lerp(q,p,b/(b-a)))
  if(a>0)out.push(p)
 }
 return out
}
function subtract(face,clips){
 const C=globalThis.ClipperLib,tree=new C.PolyTree(),clip=new C.Clipper()
 const path=pts=>pts.map(p=>({X:Math.round(p.x*10000),Y:Math.round(p.y*10000)}))
 clip.AddPath(path(face.points),C.PolyType.ptSubject,true)
 for(const pts of [...(face.roof.holes??[]),...clips].filter(r=>r.length>=3)){
  const ring=path(pts)
  if(!C.Clipper.Orientation(ring))ring.reverse()
  clip.AddPath(ring,C.PolyType.ptClip,true)
 }
 clip.Execute(C.ClipType.ctDifference,tree,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero)
 const points=n=>n.Contour().map(p=>({x:p.X/10000,y:p.Y/10000}))
 return tree.Childs().map(n=>({...face,id:uid(),points:points(n),roof:{...face.roof,holes:n.Childs().map(points)}}))
}
export async function trim(v,m,a,b){
 check(a?.roof&&b&&a!==b&&(b.roof||b.closed),'Choose a roof and a closed cutter or another roof')
 const get=async o=>{
  check(!o.roof.cone,'Cone roofs stay separate')
  const source=m.objects.find(item=>item.id===o.id)
  const openingPath=source.roof.openingPath??source.points
  const openingGroup=source.roof.openingGroup??source.id
  const openings=source.openings??[]
  return (await v.roofFaces(source)).map(f=>({...source,...f,kind:'Patch',closed:true,openings,
   roof:{...Object.fromEntries(Object.entries(source.roof).filter(([k])=>k.endsWith("Color"))),...f.roof,...(source.roof.surface?{surface:source.roof.surface}:{}),openingGroup,openingPath,holes:source.roof.holes??[]}}))
 }
 check(!b.roof||!a.roof.openingGroup||a.roof.openingGroup!==b.roof.openingGroup,'Choose patches from different roofs')
 const left=await get(a),right=b.roof?await get(b):[]
 const shapes=left.flatMap(f=>subtract(f,b.roof?right.map(g=>higher(f,g,false)):[b.points]))
 if(b.roof)shapes.push(...right.flatMap(g=>subtract(g,left.map(f=>higher(g,f,true)))))
 check(shapes.length,'Cut removes the whole roof')
 shapes[0].id=a.id
 m.objects=m.objects.filter(o=>o.id!==a.id&&(!b.roof||o.id!==b.id)).concat(shapes)
 return shapes
}

// Keep infill distances in the source footprint, independent of cut contours.
export const openingGuide=o=>o.roof?.openingPath?{...o,points:o.roof.openingPath,closed:true}:o
export function roofGroups(m){
 const groups=new Map()
 for(const o of m.objects.filter(o=>o.kind==='Patch'&&o.roof.openingGroup)){
  const key=o.roof.openingGroup
  if(!groups.has(key))groups.set(key,[])
  const group=groups.get(key)
  if(group.length)o.openings=group[0].openings
  else o.openings??=[]
  group.push(o)
 }
 return groups
}
export function openingHosts(m){
 const seen=new Set()
 return m.objects.filter(o=>{
  if(o.kind==='Wall')return true
  if(!o.roof||!o.openings?.length)return false
  const key=o.roof.openingGroup??o.id
  if(seen.has(key))return false
  seen.add(key);return true
 }).map(openingGuide)
}

// Earlier editor versions saved clipped panels with the original eave
// segments. Recover the rectangular guide without changing the panels.
export function legacyGuides(m){
 const remaining=m.objects.filter(o=>o.kind==='Patch'&&!o.roof.openingPath&&!o.openings?.length&&o.roof.eaves?.length>=6)
 const same=(a,b)=>dist(a,b)<.0001
 const sameEdges=(a,b)=>a.length===b.length&&a.every((p,i)=>same(p,b[i]))
 for(const o of remaining){
  if(o.roof.openingPath)continue
  const e=o.roof.eaves
  const half=e.length===6
  if(!half&&e.length!==8)continue
  const left=!half||same(e[4],e[0])
  const partner=half&&remaining.find(b=>{
   if(b===o||b.roof.openingPath||b.y!==o.y||b.rise!==o.rise||b.roof.eaves.length!==6)return false
   const q=b.roof.eaves
   return same(e[left?1:0],q[left?0:1])&&same(e[left?3:2],q[left?2:3])&&
    Math.hypot(o.roof.gradient.x+b.roof.gradient.x,o.roof.gradient.y+b.roof.gradient.y)<.0001
  })
  const first=partner&&!left?partner.roof.eaves:e,last=partner&&left?partner.roof.eaves:e
  const path=[first[0],last[1],last[3],first[2]]
  if(dist(path[0],path[1])<.01||dist(path[0],path[3])<.01)continue
  for(const b of remaining){
   if(b.roof.openingPath||b.y!==o.y||b.rise!==o.rise)continue
   if(!sameEdges(first,b.roof.eaves)&&!sameEdges(last,b.roof.eaves))continue
   b.roof.openingPath=path;b.roof.openingGroup=o.id
  }
 }
}
