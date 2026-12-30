import {runs,uid,check} from './paths.mjs'

// A balcony remains an ordinary deck with one editable rail. The host
// supplies the baseline only. Picking a reversed wall reverses the offsets.
export function balconyOptions(host){
 const edges=runs(host)
 const edge=edges.reduce((i,e,j)=>e.l>edges[i].l?j:i,0)
 return {edge,start:0,span:Math.floor(edges[edge].l*100)/100,width:5,y:host.kind==='Wall'?host.y+host.rise:host.y,
  side:host.kind==='Wall'?'inside':'outside',railing:'front',access:'none',gap:5}
}
export function createBalcony(map,id,config,surface='plank'){
 const host=map.objects.find(o=>o.id===id)
 check(host?.closed&&['Wall','Floor','Foundation'].includes(host.kind),'Select a closed wall or floor.')
 const {edge,start,span,width,y,side,railing,access,gap}=config
 const r=runs(host)[edge]
 check(r&&[start,span,width,y].every(Number.isFinite)&&start>=0&&span>=2&&start+span<=r.l+.0001,'Fit the start and span along one edge.')
 check(width>=2&&width<=40&&Math.abs(y)<=500,'Use a depth of 2–40 ft and a valid elevation.')
 check(['front','returns','none'].includes(railing)&&['none','start','end'].includes(access)&&['inside','outside'].includes(side),'Choose an attachment and rail style.')
 const sign=(runs(host).reduce((sum,e)=>sum+e.a.x*e.b.y-e.a.y*e.b.x,0)>0?1:-1)*(side==='outside'?-1:1)
 const u=(r.b.x-r.a.x)/r.l,v=(r.b.y-r.a.y)/r.l
 const pt=(d,n)=>({x:r.a.x+u*(start+d)-sign*v*n,y:r.a.y+v*(start+d)+sign*u*n})
 const points=[pt(0,0),pt(span,0),pt(span,width),pt(0,width)]
 const poly={points,closed:true}
 // Admit shared edges but reject positive area intersections, including
 // duplicate slabs and inward offsets crossing concave boundaries.
 const path=o=>o.points.map(p=>({X:Math.round(10000*p.x),Y:Math.round(10000*p.y)}))
 const C=globalThis.ClipperLib
 function intersects(o,mode){
  const c=new C.Clipper(),out=[]
  c.AddPath(path(poly),C.PolyType.ptSubject,true)
  c.AddPath(path(o),C.PolyType.ptClip,true)
  c.Execute(mode,out)
  return out.some(a=>Math.abs(C.Clipper.Area(a))>1e5)
 }
 check(!intersects(host,side==='inside'?C.ClipType.ctDifference:C.ClipType.ctIntersection),'The balcony crosses a corner. Reduce depth or span.')
 for(const o of map.objects)if(['Floor','Foundation'].includes(o.kind)&&o.y>y-.4+.0001&&o.y-(o.depth??.5)<y-.0001){
  check(!intersects(o,C.ClipType.ctIntersection),'An existing floor overlaps the balcony.')
 }
 const deck={id:uid(),kind:'Floor',name:'Balcony',closed:true,points,y,depth:.4,surface}
 if(railing!=='none'){
  const returns=railing==='returns'
  const from=returns?span:span+width,to=2*span+width+(returns?width:0)
  const nodes=returns?[from,from+width,to-width,to]:[from,to]
  const gaps=[]
  if(access!=='none'){
   check(Number.isFinite(gap)&&gap>=2&&gap<=span-1,'Leave at least 1 ft of rail beyond the landing gap.')
   const i=returns?1:0
   nodes.splice(i+1,0,span+width+(access==='start'?span-gap:gap))
   gaps.push(access==='start'?i+1:i)
  }
  map.fixtures.push({id:uid(),asset:'Railing',host:deck.id,authored:true,scale:1,rail:{side:1,guide:'',nodes,gaps}})
 }
 map.objects.push(deck)
 return deck.id
}
