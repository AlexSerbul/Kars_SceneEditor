import {check,uid,lerp} from './paths.mjs'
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
 for(const pts of clips.filter(r=>r.length>=3)){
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
  check(!o.openings?.length,'Remove infill openings before cutting this roof')
  check(!o.roof.cone,'Cone roofs stay separate')
  check(!o.roof.holes?.length,'Open a new cut from the original roof')
  return (await v.roofFaces(o)).map(f=>({...o,...f,kind:'Patch',closed:true}))
 }
 const left=await get(a),right=b.roof?await get(b):[]
 const shapes=left.flatMap(f=>subtract(f,b.roof?right.map(g=>higher(f,g,false)):[b.points]))
 if(b.roof)shapes.push(...right.flatMap(g=>subtract(g,left.map(f=>higher(g,f,true)))))
 check(shapes.length,'Cut removes the whole roof')
 shapes[0].id=a.id
 m.objects=m.objects.filter(o=>o.id!==a.id&&(!b.roof||o.id!==b.id)).concat(shapes)
 return shapes
}
