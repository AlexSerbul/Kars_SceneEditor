// All parts are ordinary walkable slabs. Never paint a second surface over a floor.
import {uid,dist,runs,check,replaceFloors,validCuts} from './paths.mjs'
const scale=10000
const clipPath=points=>points.map(p=>({X:Math.round(p.x*scale),Y:Math.round(p.y*scale)}))
const ring=p=>p.map(({X,Y})=>({x:X/scale,y:Y/scale}))
const footprint=(m,f)=>[f,...m.objects.filter(o=>o.floorOwner===f.id)].map(o=>clipPath(o.points))
function clip(paths,mask,op='ctIntersection'){
 const C=globalThis.ClipperLib,engine=new C.Clipper(),tree=new C.PolyTree()
 engine.AddPaths(paths,C.PolyType.ptSubject,true)
 engine.AddPaths(mask,C.PolyType.ptClip,true)
 engine.Execute(C.ClipType[op],tree)
 return tree
}
function pieces(tree,source,retain=true){
 const shapes=[]
 function visit(node,parent){
  const points=ring(node.Contour())
  const f=node.IsHole()?{kind:'FloorCut',y:source.y,floorOwner:parent}:{...source}
  for(const key of ['knots','bends','in','out'])delete f[key]
  Object.assign(f,{id:retain&&!shapes.length?source.id:uid(),closed:true,points})
  shapes.push(f)
  for(const child of node.Childs())visit(child,f.id)
 }
 const area=n=>Math.abs(globalThis.ClipperLib.Clipper.Area(n.Contour()))
 for(const node of tree.Childs().sort((a,b)=>area(b)-area(a)))visit(node)
 return shapes
}
function frame(p,q){
 const size=dist(p,q)
 check(size>.001,'Pick two distinct points for the dividing line')
 const x=(q.x-p.x)/size,y=(q.y-p.y)/size
 return {size,at:(u,v)=>({x:p.x+u*x-v*y,y:p.y+u*y+v*x}),
  u:b=>(b.x-p.x)*x+(b.y-p.y)*y,v:b=>(b.y-p.y)*x-(b.x-p.x)*y}
}
function install(m,ids,shapes){
 try{validCuts({objects:shapes})}
 catch{throw Error('The boundary touches an opening at a single point. Move it slightly or cross the opening fully.')}
 // A stair opening is cut only on its owning slab in the runtime.
 for(const stair of m.objects.filter(o=>ids.includes(o.stairs?.slab))){
  const hits=new Set()
  for(const c of stair.stairs.cuts??[]){
   const ring=c.points??[{x:c.west,y:c.south},{x:c.east,y:c.south},{x:c.east,y:c.north},{x:c.west,y:c.north}]
   for(const slab of shapes.filter(o=>o.kind==='Floor')){
    if(clip(footprint({objects:shapes},slab),[clipPath(ring)]).Childs().length)hits.add(slab.id)
   }
  }
  check(hits.size<=1,'Keep the separator or split clear of the stair opening')
 }
 return replaceFloors(m,ids,shapes)
}
export function divide(m,f,p,q){
 check(f?.kind==='Floor','Select a floor first')
 const {at}=frame(p,q),paths=footprint(m,f)
 const mask=[clipPath([at(-30000,0),at(30000,0),at(30000,30000),at(-30000,30000)])]
 const left=pieces(clip(paths,mask),f),right=pieces(clip(paths,mask,'ctDifference'),f,false)
 check(left.length&&right.length,'The dividing line must cross the floor interior')
 return install(m,[f.id],[...left,...right])
}
export function seams(a,b){
 const result=[]
 for(const edge of runs(a)){
  const {at,u,v,size}=frame(edge.a,edge.b)
  for(const r of runs(b)){
   if(Math.max(Math.abs(v(r.a)),Math.abs(v(r.b)))>.0001)continue
   const low=Math.max(0,Math.min(u(r.a),u(r.b))),high=Math.min(size,Math.max(u(r.a),u(r.b)))
   if(high-low>.01)result.push({a:at(low,0),b:at(high,0),length:high-low})
  }
 }
 return result.sort((a,b)=>b.length-a.length)
}
export function threshold(m,a,b,index,width,surface){
 check(a?.kind==='Floor'&&b?.kind==='Floor'&&a.id!==b.id&&a.y===b.y,'Choose neighboring floors at the same height')
 check((a.depth??.5)===(b.depth??.5)&&!!a.noWalk===!!b.noWalk,'Match slab depth and walk settings')
 check(Number.isFinite(width)&&width>=.1&&width<=3,'Use a separator width of 0.1–3 ft')
 const seam=seams(a,b)[index]
 check(seam,'Choose two floors with a shared straight edge')
 const {at,size}=frame(seam.a,seam.b),r=width/2
 const mask=[clipPath([at(0,-r),at(size,-r),at(size,r),at(0,r)])]
 const A=footprint(m,a),B=footprint(m,b)
 check(!clip(A,B).Childs().length,'Floors overlap. Split or trim them first.')
 const sides=[pieces(clip(A,mask,'ctDifference'),a),pieces(clip(B,mask,'ctDifference'),b)]
 check(sides.every(list=>list.length),'The separator would replace a floor. Reduce its width.')
 const band={kind:'Floor',id:uid(),y:a.y,depth:a.depth,noWalk:a.noWalk,surface,name:'Separator'}
 const finishes={oak:['plank',0x5d3725],basalt:['flagstone',0x454756],ivory:['flagstone',0xf1d6a2]}
 if(Object.hasOwn(finishes,surface))[band.surface,band.surfaceColor]=finishes[surface]
 const center=pieces(clip([...A,...B],mask),band)
 check(center.length===1,'Choose a shorter shared edge clear of openings')
 const real=Math.abs(globalThis.ClipperLib.Clipper.Area(clipPath(center[0].points)))/scale**2
 check(Math.abs(real-size*width)<.0004*(size+width),'The separator crosses a corner or opening. Shorten the shared edge.')
 return install(m,[a.id,b.id],[...sides.flat(),...center])
}
