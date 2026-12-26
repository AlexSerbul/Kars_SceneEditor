import {dressWall} from './materials.mjs'
import {check,dist,lerp,runs,wallEdges,sample,split,validPath,length,uid,bend,reverseOpening} from './paths.mjs'

// Work in plan feet. This tolerance is for floating point noise, never snapping.
const eps=1e-7
const same=(a,b)=>dist(a,b)<=eps
const project=(r,p)=>((p.x-r.a.x)*(r.b.x-r.a.x)+(p.y-r.a.y)*(r.b.y-r.a.y))/(r.l*r.l)
const inside=(r,t)=>t*r.l>=-eps&&(t-1)*r.l<=eps
function contacts(a,b){
 const x=a.b.x-a.a.x,y=a.b.y-a.a.y,u=b.b.x-b.a.x,v=b.b.y-b.a.y
 const dx=b.a.x-a.a.x,dy=b.a.y-a.a.y,d=x*v-y*u
 if(Math.abs(d)>1e-12*a.l*b.l){
  const t=(dx*v-dy*u)/d,s=(dx*y-dy*x)/d
  return inside(a,t)&&inside(b,s)?[[t,s]]:[]
 }
 if(Math.abs(dx*y-dy*x)>eps*a.l)return []
 const lo=Math.max(0,Math.min(project(a,b.a),project(a,b.b)))
 const hi=Math.min(1,Math.max(project(a,b.a),project(a,b.b)))
 if((lo-hi)*a.l>eps)return []
 return ((hi-lo)*a.l>eps?[lo,hi]:[lo]).map(t=>[t,project(b,lerp(a.a,a.b,t))])
}
// Project the Bezier control polygon onto the line normal. Its derivative
// partitions the parameter range into monotone intervals, including tangencies.
function curveHits(line,r,curve){
 const w=curve.w,i=r.span.index,j=(i+1)%w.knots.length
 const p=w.knots[i],q=w.knots[j],c=w.bends?.[i]
 const [a,b]=c&&!w.out?.[i]&&!w.in?.[j]?[lerp(p,c,2/3),lerp(q,c,2/3)]:bend(w,i)
 const side=h=>((line.b.x-line.a.x)*(h.y-line.a.y)-(line.b.y-line.a.y)*(h.x-line.a.x))/line.l
 const [u,v,x,y]=[p,a,b,q].map(side)
 if(Math.max(Math.abs(u),Math.abs(v),Math.abs(x),Math.abs(y))<eps){
  const ends=[p,a,b,q].map(h=>project(line,h))
  check(Math.min(...ends)>=1-eps/line.l||Math.max(...ends)<=eps/line.l,'Avoid tracing over a curved wall.')
  return
 }
 const A=y-3*x+3*v-u,B=2*(x-2*v+u),C=v-u,D=B*B-4*A*C
 const roots=Math.abs(A)<1e-12?[-C/B]:D<0?[]:[(-B+Math.sqrt(D))/(2*A),(-B-Math.sqrt(D))/(2*A)]
 const stops=[0,...roots.filter(t=>t>0&&t<1),1].sort((a,b)=>a-b)
 const point=t=>lerp(lerp(lerp(p,a,t),lerp(a,b,t),t),lerp(lerp(a,b,t),lerp(b,q,t),t),t)
 const f=t=>side(point(t))
 const hits=stops.filter(t=>Math.abs(f(t))<=eps)
 for(let i=1;i<stops.length;i++){
  let lo=stops[i-1],hi=stops[i]
  if(f(lo)*f(hi)>=0)continue
  for(let n=0;n<50;n++){
   const mid=(lo+hi)/2
   if(f(lo)*f(mid)<=0)hi=mid
   else lo=mid
  }
  hits.push((lo+hi)/2)
 }
 return hits.map(t=>[project(line,point(t)),t]).filter(([s])=>inside(line,s))
}
function joinCurve(straight,line,curve,r){
 if(r.i!==r.span.first)return
 for(const [s,t] of curveHits(line,r,curve)??[]){
  const idx=Math.min(Math.floor(t*r.span.count),r.span.count-1)
  mark(straight,line,s)
  mark(curve,curve.pieces[r.i+idx],t*r.span.count-idx,true)
 }
}

function plan(w){
 const spans=wallEdges(w),pieces=runs(w)
 for(const span of spans)for(let j=0;j<span.count;j++)pieces[span.first+j].span=span
 return {w,spans,pieces,cuts:new Map()}
}
function mark({w,cuts},r,t,exact=false){
 const e=r.span,k=(r.i-e.first+t)/e.count,d=r.offset+t*r.l
 if(d-e.start<=eps||e.end-d<=eps)return
 for(const op of w.openings){
  check(Math.abs(d-op.distance)>op.width/2+eps,'Wall junction touches a '+(op.window?'window':'door')+'. Move the junction past the frame.')
  check(e.count===1||op.distance<e.start||op.distance>e.end,'Move openings off the curved section before joining.')
 }
 // A chord hit between curve samples is not generally on the authored curve.
 check(exact||e.count===1||Math.abs(t-Math.round(t))*r.l<=eps,'Join a curve at a control point or sampled vertex. Insert a point on the curve first.')
 if(!cuts.has(e.index))cuts.set(e.index,[])
 const list=cuts.get(e.index)
 if(!list.some(p=>Math.abs(p-k)*(e.end-e.start)<=eps))list.push(k)
}
function apply({w,cuts,spans}){
 if(!cuts.size)return
 const straight=!w.knots
 const anchors=w.openings.map(op=>spans.find(e=>op.distance>=e.start&&op.distance<e.end))
 for(const [i,list] of [...cuts].sort(([a],[b])=>b-a)){
  let end=1
  for(const k of list.sort((a,b)=>b-a)){split(w,i,k/end);end=k}
 }
 sample(w)
 if(straight){delete w.knots;delete w.in;delete w.out}
 if(anchors.length){
  const after=wallEdges(w)
  anchors.forEach((span,i)=>{
   let index=span.index
   for(const [j,list] of cuts)if(j<span.index)index+=list.length
   w.openings[i].distance+=after[index].start-span.start
  })
 }
}
// Extend one compatible open path without reversing any existing finishes or hinges.
// Branching nodes and different wall profiles remain independent editable paths.
function free(m,w,rise){
 return !w.closed&&w.rise===rise&&!w.knots&&!m.fixtures?.some(f=>f.host===w.id||f.rail?.guide===w.id)
}
function bridge(m,hosts,w,prepend){
 const p=prepend?w.points[0]:w.points.at(-1)
 const hits=hosts.filter(h=>h!==w&&h.points.some(q=>same(p,q)))
 if(hits.length!==1)return
 const other=hits[0]
 if(!free(m,other,w.rise))return
 const reverse=same(other.points[prepend?0:other.points.length-1],p)
 if(!reverse&&!same(other.points[prepend?other.points.length-1:0],p))return
 const pts=reverse?[...other.points].reverse():other.points
 const points=prepend?pts.slice(0,-1).concat(w.points):w.points.concat(pts.slice(1))
 const closed=same(points[0],points.at(-1))
 if(closed)points.pop()
 try{validPath({points,closed})}catch{return}
 const offset=length(w),span=length(other)
 if(w.sections||other.sections){
  const list=h=>h.sections??h.points.slice(1).map(()=>({id:uid()}))
  const a=list(w),b=list(other),used=new Set(a.map(s=>s.id))
  if(reverse)b.reverse()
  for(const s of b){
   if(reverse)[s.front,s.back]=[s.back,s.front]
   if(used.has(s.id))s.id=uid()
  }
  w.sections=prepend?b.concat(a):a.concat(b)
 }
 if(prepend)for(const op of w.openings)op.distance+=span
 for(const op of other.openings){
  if(reverse){op.distance=span-op.distance;reverseOpening(m,op)}
  if(!prepend)op.distance+=offset
  w.openings.push(op)
 }
 Object.assign(w,{points,closed})
 hosts.splice(hosts.indexOf(other),1)
 m.objects.splice(m.objects.indexOf(other),1)
}

function extend(m,hosts,o){
 if(o.closed||o.knots)return
 for(const head of [false,true]){
  const p=o.points[head?0:o.points.length-1]
  const touching=hosts.filter(w=>w.points.some(q=>same(p,q)))
  if(touching.length!==1)continue
  const w=touching[0]
  if(!free(m,w,o.rise))continue
  const prepend=same(w.points[0],p)
  if(!prepend&&!same(w.points.at(-1),p))continue
  const pts=head===prepend?[...o.points].reverse():o.points
  const points=prepend?[...pts.slice(0,-1),...w.points]:[...w.points,...pts.slice(1)]
  const closed=same(points[0],points.at(-1))
  if(closed)points.pop()
  try{validPath({points,closed})}catch{continue}
  if(prepend)for(const op of w.openings)op.distance+=length(o)
  if(w.sections||o.sections){
   w.sections??=w.points.slice(1).map(()=>({id:uid()}))
   const extra=o.sections??pts.slice(1).map(()=>({id:uid()}))
   if(head===prepend&&o.sections){
    extra.reverse()
    for(const s of extra)[s.front,s.back]=[s.back,s.front]
   }
   w.sections=prepend?extra.concat(w.sections):w.sections.concat(extra)
  }
  Object.assign(w,{points,closed})
  if(!closed)bridge(m,hosts,w,prepend)
  return w.id
 }
}
export function placeWall(m,o,finish='house'){
 sample(o);validPath(o)
 const hosts=m.objects.filter(w=>w.kind==='Wall'&&Math.abs(w.y-o.y)<=eps)
 const next=plan(o),covered=[],updates=[]
 for(const r of next.pieces){
  const prev=r.i?next.pieces[r.i-1]:o.closed&&next.pieces.at(-1)
  check(!prev||contacts(prev,r).length<2,'Wall doubles back. Remove the last point before drawing over it.')
 }
 for(const w of hosts){
  const host=plan(w)
  for(const a of next.pieces)for(const b of host.pieces){
   if(a.span.count===1&&b.span.count>1){joinCurve(next,a,host,b);continue}
   if(b.span.count===1&&a.span.count>1){joinCurve(host,b,next,a);continue}
   const hits=contacts(a,b)
   if(hits.length===2){
    check(w.rise===o.rise,'Overlapping walls have different heights. Match the rise or move the wall.')
    check(!o.knots&&b.span.count===1,'Avoid tracing over a curved wall. Join at a control point.')
    covered.push({w,a,b})
   }
   for(const [t,s] of hits){mark(next,a,t);mark(host,b,s)}
  }
  if(host.cuts.size)updates.push(host)
 }
 for(const update of updates)apply(update)
 apply(next)
 let parts=[o]
 if(covered.length){
  const pieces=runs(o),groups=[]
  let group
  for(const r of pieces){
   const mid=lerp(r.a,r.b,.5)
   if(covered.some(({b})=>{
    const t=project(b,mid)
    return inside(b,t)&&same(mid,lerp(b.a,b.b,t))&&
     same(r.a,lerp(b.a,b.b,project(b,r.a)))&&same(r.b,lerp(b.a,b.b,project(b,r.b)))
   })){group=null;continue}
   if(!group){group=[r.a];groups.push(group)}
   group.push(r.b)
  }
  if(o.closed&&groups.length>1&&same(groups.at(-1).at(-1),groups[0][0]))groups[0]=groups.pop().slice(0,-1).concat(groups[0])
  parts=groups.map((points,i)=>({kind:'Wall',id:i?uid():o.id,y:o.y,rise:o.rise,points,closed:false,openings:[]}))
 }
 let selected
 for(const part of parts){
  if(!part.sections)dressWall(part,finish)
  const id=extend(m,hosts,part)
  if(!id)m.objects.push(part)
  selected??=id??part.id
 }
 return selected??covered[0].w.id
}
