import {check,contains,flat,xyz,runs,nearest,uid} from './paths.mjs'

// Stations follow the original centre line, even when the visible rail is inset.
// Cache by immutable draft, since sampling a stair rim on each pointer event is costly.
const cache=new WeakMap()
function guides(m,v){
 if(cache.has(m))return cache.get(m)
 const out=[],byId=new Map(m.objects.map(o=>[o.id,o]))
 function add(host,source,path,closed,flight=false){
  const segments=runs({points:path.map(flat),closed})
  if(!segments.length)return
  const total=segments.at(-1).offset+segments.at(-1).l
  if(total>0)out.push({host,source,path,closed,flight,segments,total})
 }
 for(const o of m.objects){
  if(o.stairs){
   add(o,o,o.stairs.path,false,true)
   const deck=byId.get(o.stairs.slab)
   if(deck&&!o.entry){
    const rim=v.stairRim(o,deck.y)
    // A flight ending at a slab edge without cutting into the slab has
    // a landing, not a U-shaped hole suspended in thin air.
    if(rim.some((p,i)=>i>0&&i<rim.length-1&&contains(deck.points,flat(p))))add(deck,o,rim,false)
   }
  }else if(['Floor','FloorCut','Foundation'].includes(o.kind)){
   const host=o.floorOwner?byId.get(o.floorOwner):o
   if(host)add(host,o,o.points.map(p=>xyz(p,host.y)),true)
  }
 }
 cache.set(m,out)
 return out
}

export function railGuide(w,f){
 return guides(w.m,w.v).find(g=>g.host.id===f.host&&g.source.id===(f.rail.guide||f.host))
}
export function railPoint(g,d,side){
 const {segments,total,path,flight}=g
 if(g.closed)d=((d%total)+total)%total
 const r=segments.find(r=>d<=r.offset+r.l)??segments.at(-1)
 const t=Math.max(0,Math.min(1,(d-r.offset)/r.l))
 const a=path[r.i],b=path[(r.i+1)%path.length]
 const shift=flight?side*(g.host.width/2-Math.min(.25,g.host.width*.1))/r.l:0
 return {x:a.x+(b.x-a.x)*t-(b.z-a.z)*shift,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t+(b.x-a.x)*shift}
}

// Intersect the pointer ray with each flight's sloping plane. A horizontal
// projection at the floor height can miss the top by several feet.
export function pickRail(w,e){
 const planes=new Map(),start=w.railStart,limit=w.nextDeck??Infinity
 function plane(y){
  if(!planes.has(y))planes.set(y,w.v.plane(e,y))
  return planes.get(y)
 }
 let best
 for(const g of guides(w.m,w.v)){
  if(start?start.g!==g:g.host.y>=limit)continue
  for(const r of g.segments){
   if(!r.l)continue
   const a=g.path[r.i],b=g.path[(r.i+1)%g.path.length],p=plane(a.y),q=plane(b.y)
   if(!p||!q)continue
   const u=(b.x-a.x)/r.l,v=(b.z-a.z)/r.l
   const span=r.l-(q.x-p.x)*u-(q.z-p.z)*v
   if(Math.abs(span)<.0001)continue
   const t=Math.max(0,Math.min(1,((p.x-a.x)*u+(p.z-a.z)*v)/span))
   const x=p.x+(q.x-p.x)*t,z=p.z+(q.z-p.z)*t
   const cross=(z-a.z)*u-(x-a.x)*v
   const side=g.flight?(cross>=0?1:-1):1
   if(start&&side!==start.side)continue
   const gap=Math.hypot(x-a.x-u*t*r.l,z-a.z-v*t*r.l)
   if(gap>(g.flight?g.host.width/2+.55:2.51))continue
   const y=a.y+t*(b.y-a.y)
   // Prefer a slab immediately at a lip. Further in, prefer the flight below.
   const score=g.flight?Math.max(.25,gap-g.host.width/2)+gap*.001:gap
   if(best&&(best.y>y+.15&&best.score<=.85||y<=best.y+.15&&score>=best.score))continue
   best={g,r,side,score,y,x,z,distance:r.offset+t*r.l}
  }
 }
 if(!best)return null
 const {g,r,side,x,z,distance:raw}=best
 let d=raw
 if(w.snap&&!e.altKey){
  const snap=a=>Math.round(a/w.snap)*w.snap
  const p={x:snap(x),y:snap(z)}
  const rim=!g.flight&&!g.closed
  const hit=nearest({points:rim?g.path.map(flat):[r.a,r.b]},p)
  const station=(rim?0:r.offset)+hit.distance
  if(Math.abs(station-raw)<=2)d=station
 }
 if(raw<.6)d=0
 else if(raw>g.total-.6)d=g.total
 else if(g.closed&&Math.abs(raw-r.offset)<.6)d=r.offset
 else if(g.closed&&Math.abs(raw-r.offset-r.l)<.6)d=r.offset+r.l
 const point=railPoint(g,d,side)
 if(start&&g.closed){
  d+=g.total*Math.round((start.last-d)/g.total)
  start.last=d
 }
 return {g,side,point,distance:d,last:d,r}
}

export function traceRail(w,hit){
 const {g,r,side,distance}=hit,start=w.railStart
 let a=start?.distance??0,b=distance
 if(w.singleEdge){
  a=g.closed?r.offset:0
  b=g.closed?a+r.l:g.total
 }else if(!start)return null
 if(a>b)[a,b]=[b,a]
 if(a<0){a+=g.total;b+=g.total}
 if(g.closed&&a>=g.total){a-=g.total;b-=g.total}
 check(b-a<=g.total+.001,'Finish within one loop')
 if(b-a<.25)return null
 const rail={side,nodes:[a,b],gaps:[],guide:g.source===g.host?'':g.source.id}
 if(!g.closed&&a===0&&b===g.total)rail.fullLength=g.total
 return {asset:'Railing',authored:true,id:'rail-preview',host:g.host.id,scale:w.scale,rail}
}

export function railInput(w,e){
 const commit=e.type==='pointerup',hit=pickRail(w,e)
 w.railHover=hit
 if(!hit){
  if(w.ghostActive)w.clearGhost()
  if(commit)throw Error(w.railStart?'Finish on the same edge or stair side':'Aim near a floor edge, opening or stair side')
  return
 }
 const f=traceRail(w,hit)
 if(commit){
  if(!w.singleEdge&&!w.railStart){
   w.railStart=hit
   const tip=w.el.querySelector('[data-rail-tip]')
   if(tip)tip.textContent='Follow the edge around corners. Click to finish. Esc cancels.'
   return
  }
  check(f,'Extend the span by at least ¼ ft')
  check(!w.m.fixtures.some(o=>o.rail&&o.host===f.host&&(o.rail.guide||'')===f.rail.guide&&
   (!hit.g.flight||o.rail.side===f.rail.side)&&!o.rail.gaps?.length&&
   Math.abs(o.rail.nodes[0]-f.rail.nodes[0])<.001&&Math.abs(o.rail.nodes.at(-1)-f.rail.nodes[1])<.001),
   'This edge already has a rail')
  f.id=uid()
  w.edit(m=>m.fixtures.push(f),f.id)
  return
 }
 const key=f&&JSON.stringify(f)
 if(w.poseKey===key)return
 if(!f){if(w.ghostActive)w.v.ghost(null)}
 else if(w.v.railRuns)w.v.ghost({objects:[],fixtures:[f],doors:[]})
 w.poseKey=key;w.ghostActive=!!f
 w.lastGhostDraw=w.api.frames?.();w.ghostTime=performance.now()
}
