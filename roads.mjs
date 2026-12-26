import {uid,check,dist,lerp,nearest} from './paths.mjs'
export const routes=t=>(t?.layers??[]).filter(l=>l.tool==='Road'&&l.surface&&l.knots)
export function curve(knots,terrain){
 const points=[]
 for(let i=0;i<knots.length-1;i++){
  const a=knots[i],b=knots[i+1],p=knots[i-1]??a,q=knots[i+2]??b
  const L=dist(a,b)
  if(L<.001)continue
  const handle=(x,y,z)=>{
   const len=dist(x,z)
   if(len<.001)return y
   const h={x:y.x+(z.x-x.x)*L/len/3,y:y.y+(z.y-x.y)*L/len/3}
   // Tangents can leave the map when an exit becomes a bend along its edge.
   if(terrain){
    h.x=Math.max(terrain.west,Math.min(terrain.west+terrain.w,h.x))
    h.y=Math.max(terrain.south,Math.min(terrain.south+terrain.h,h.y))
   }
   return h
  }
  const u=handle(p,a,b),v=handle(q,b,a)
  const n=knots.length===2?1:Math.min(40,Math.max(3,Math.ceil(L/2)))
  for(let j=0;j<n;j++){
   const f=j/n,r=lerp(a,u,f),s=lerp(u,v,f),t=lerp(v,b,f)
   points.push(lerp(lerp(r,s,f),lerp(s,t,f),f))
  }
 }
 if(knots.length)points.push({...knots.at(-1)})
 return points
}
// Use exact terrain limits so Support can distinguish exits from dead ends.
export function snapEdge(t,p){
 const axis=(v,lo,span)=>{
  const hi=lo+span
  if(Math.min(Math.abs(v-lo),Math.abs(v-hi))>2)return v
  return v-lo<=hi-v?lo:hi
 }
 const x=axis(p.x,t.west,t.w),y=axis(p.y,t.south,t.h)
 return x===t.west||x===t.west+t.w||y===t.south||y===t.south+t.h?{x,y}:null
}
export function snapRoad(t,p,exclude){
 let best=2.5,target=null
 for(const l of routes(t)){
  if(l.id===exclude)continue
  const hit=nearest(l,p)
  for(const end of [l.points[0],l.points.at(-1),hit.point]){
   const gap=dist(end,p)+(end===hit.point?0.6:0)
   if(gap<best){best=gap;target={x:end.x,y:end.y}}
  }
 }
 return target
}
export function makeRoad(t,knots,{roadWidth,roadFlat,roadId}){
 check(t&&knots.length>=2,'Place at least two road points')
 check(roadWidth>=1&&roadWidth<=50&&roadFlat>=0&&roadFlat<=100,'Width 1–50 ft and flattening 0–100%')
 const surface=roadId?routes(t).find(l=>l.id===roadId)?.surface??'dirt':'dirt'
 check(knots.every((p,i)=>!i||dist(p,knots[i-1])>=.25),'Space road points at least 3 inches apart')
 const points=curve(knots,t)
 check(points.every(p=>p.x>=t.west&&p.x<=t.west+t.w&&p.y>=t.south&&p.y<=t.south+t.h),'Keep the road on the terrain')
 return {id:roadId||uid(),tool:'Road',surface,knots:structuredClone(knots),points,radius:roadWidth/2,flatten:roadFlat/100,graded:true,closed:false,shoulder:Math.min(3,roadWidth/3)}
}
// Sample the untouched height field along each centerline. At junctions use
// one nearest sample per road, blend their targets, then grade the base once.
export function gradeRoads(t,roads){
 if(!roads.length)return
 const W=t.w+1,s=t.samples,weights=new Map()
 function height(p){
  const x=Math.max(0,Math.min(t.w,p.x-t.west)),z=Math.max(0,Math.min(t.h,p.y-t.south))
  const i=Math.min(t.w-1,Math.floor(x)),j=Math.min(t.h-1,Math.floor(z)),u=x-i,v=z-j,k=j*W+i
  return (s[k]*(1-u)+s[k+1]*u)*(1-v)+(s[k+W]*(1-u)+s[k+W+1]*u)*v
 }
 for(const road of roads){
  const {radius,flatten=.25,shoulder=2}=road,R=radius+shoulder,local=new Map()
  const points=road.points.slice()
  for(const p of points)p.grade=height(p)
  if(!flatten)continue
  // Continue the same tangent as Support's mask. Extra samples are temporary.
  if(!road.closed&&points.length>=2){
   function extension(a,b){
    const d=dist(a,b),x=a.x-t.west,z=a.y-t.south
    if(d>1e-5&&Math.min(Math.abs(x),Math.abs(z),Math.abs(t.w-x),Math.abs(t.h-z))<=.0001)return lerp(a,b,-(4*radius+4)/d)
   }
   const first=extension(points[0],points[1]),last=extension(points.at(-1),points.at(-2))
   if(first)points.unshift(first)
   if(last)points.push(last)
  }
  for(let n=1;n<points.length;n++){
   const a=points[n-1],b=points[n],dx=b.x-a.x,dz=b.y-a.y
   const length=dx*dx+dz*dz
   if(!length)continue
   const steps=Math.ceil(Math.sqrt(length)/Math.max(6,R))
   for(let k=0;k<steps;k++){
    const p=lerp(a,b,k/steps),q=lerp(a,b,(k+1)/steps)
    const xmax=Math.min(t.w,Math.floor(Math.max(p.x,q.x)+R-t.west)),zmax=Math.min(t.h,Math.floor(Math.max(p.y,q.y)+R-t.south))
    for(let z=Math.max(0,Math.ceil(Math.min(p.y,q.y)-R-t.south));z<=zmax;z++)
     for(let x=Math.max(0,Math.ceil(Math.min(p.x,q.x)-R-t.west));x<=xmax;x++){
      const u=x+t.west-a.x,v=z+t.south-a.y,r=Math.max(0,Math.min(1,(u*dx+v*dz)/length))
      const gap=Math.hypot(u-r*dx,v-r*dz)
      if(gap>=R)continue
      const i=z*W+x,w=Math.min(1,(R-gap)/shoulder),weight=flatten*w*w*(3-2*w)
      const old=local.get(i)
      if(weight>0&&(!old||gap<old.gap))
       local.set(i,{weight,gap,y:height({x:a.x+r*dx,y:a.y+r*dz})})
     }
   }
  }
  for(const [i,{weight,y}] of local){
   const a=weights.get(i)??{sum:0,total:0,strength:0}
   a.sum+=weight*y
   a.total+=weight
   a.strength=Math.max(a.strength,weight)
   weights.set(i,a)
  }
 }
 for(const [i,a] of weights)s[i]+=(a.sum/a.total-s[i])*a.strength
}
