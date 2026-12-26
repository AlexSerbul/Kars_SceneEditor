import {check,uid,dist,lerp,nearest,contains,runs,validPath} from './paths.mjs'

const area=points=>points.reduce((a,p,i)=>{const q=points[(i+1)%points.length];return a+p.x*q.y-p.y*q.x},0)

// Bake a true plan offset. Keep winding and point order for linked stair anchors.
export function setOverhang(f,value,fromWallCenter=false){
 check(f?.kind==='Foundation'&&Number.isFinite(value)&&value>=0&&value<=30,'Use an overhang of 0–360 inches')
 // A new outline follows the center of a 1 ft wall. Existing decks already
 // include the wall thickness, so inspector edits apply just the difference.
 const delta=fromWallCenter ? .5+value : value-(f.overhang??0)
 if(!delta)return
 check(!f.knots,'Use a straight foundation outline before offsetting')
 const C=globalThis.ClipperLib,offset=new C.ClipperOffset(5),out=[]
 offset.AddPath(f.points.map(p=>({X:Math.round(p.x*10000),Y:Math.round(p.y*10000)})),C.JoinType.jtMiter,C.EndType.etClosedPolygon)
 offset.Execute(out,Math.round(delta*10000))
 check(out.length===1&&out[0].length===f.points.length,'Reduce overhang to keep all corners intact')
 const points=out[0].map(p=>({x:p.X/10000,y:p.Y/10000}))
 if(area(points)*area(f.points)<0)points.reverse()
 const score=i=>f.points.reduce((v,p,k)=>v+dist(p,points[(i+k)%points.length]),0)
 const start=points.map((_,i)=>i).reduce((a,b)=>score(a)<score(b)?a:b)
 const next=points.slice(start).concat(points.slice(0,start))
 validPath({...f,points:next})
 f.points=next;f.overhang=value
}

export function makeEntry(f,point,width,run,bottom,stairStyle='stone'){
 check(f?.kind==='Foundation','Select a foundation first')
 const r=nearest(f,point)
 check(r.gap<=3,'Click within 3 ft of the intended edge')
 check(r.l>=width,'Pick an edge wide enough for the stairs')
 const fraction=Math.min(1-width/(2*r.l),Math.max(width/(2*r.l),dist(r.a,r.point)/r.l))
 const o={kind:'Stairs',id:uid(),name:'Entry stairs',y:bottom,width,stairStyle,filled:stairStyle==='stone',authored:true,closed:false,
  entry:{foundationId:f.id,index:r.i,count:f.points.length,fraction,run}}
 connect(f,o)
 return o
}

export function connect(f,o){
 check(f?.kind==='Foundation'&&f.closed,'Connect stairs to a closed foundation')
 const {index,count,fraction,run}=o.entry
 check(f.points.length===count&&!f.knots,'Detach entry stairs before changing the outline point count or curvature')
 const edge=runs(f)[index],width=o.width
 check(edge&&fraction>=0&&fraction<=1&&Number.isFinite(run)&&run>=2&&run<=200,'Use a run of 2–200 ft and a valid edge')
 check(Number.isFinite(width)&&width>=2&&width<=40&&Math.min(fraction,1-fraction)*edge.l>=width/2-.0001,'Narrow the stairs or move them away from the corner')
 const end=lerp(edge.a,edge.b,fraction)
 const sign=Math.sign(area(f.points))
 const ux=(edge.b.x-edge.a.x)/edge.l,uy=(edge.b.y-edge.a.y)/edge.l
 const start={x:end.x+uy*sign*run,y:end.y-ux*sign*run}
 const rise=f.y-o.y
 check(Number.isFinite(rise)&&rise>0&&rise<=100&&rise<=run*Math.sqrt(3),'Set the stair base below the deck and extend the run for a slope of 60° or less')
 const rectangle=[-1,1].flatMap(side=>(side===1?[start,end]:[end,start]).map(p=>({X:Math.round((p.x+ux*width*.5*side)*10000),Y:Math.round((p.y+uy*width*.5*side)*10000)})))
 const C=globalThis.ClipperLib,clip=new C.Clipper(),result=[]
 clip.AddPath(rectangle,C.PolyType.ptSubject,true)
 clip.AddPath(f.points.map(p=>({X:Math.round(p.x*10000),Y:Math.round(p.y*10000)})),C.PolyType.ptClip,true)
 clip.Execute(C.ClipType.ctIntersection,result)
 check(!result.some(a=>Math.abs(C.Clipper.Area(a))>1e4*run),'Stairs intersect another part of the foundation')
 Object.assign(o,{points:[start,end],rise,levels:[0,rise]})
}

export function foundationTop(f,terrain,api,above){
 check(Number.isFinite(above)&&above>=.1&&above<=200,'Use a height of 0.1–200 ft')
 let low=f.y,high=f.y
 if(terrain){
  const t=terrain,faces=new Map(t.faces?.map(face=>[face.cell,face]))
  const xs=f.points.map(p=>p.x-t.west),zs=f.points.map(p=>p.y-t.south)
  let min=Infinity,max=-Infinity
  for(let z=Math.max(0,Math.ceil(Math.min(...zs)));z<=Math.min(t.h,Math.floor(Math.max(...zs)));z++){
   for(let x=Math.max(0,Math.ceil(Math.min(...xs)));x<=Math.min(t.w,Math.floor(Math.max(...xs)));x++){
    const p={x:t.west+x,y:t.south+z}
    if(!contains(f.points,p))continue
    const h=api.terrainHeight(t,{x:p.x,y:0,z:p.y},faces)
    if(Number.isFinite(h)){min=Math.min(min,h);max=Math.max(max,h)}
   }
  }
  if(Number.isFinite(max)){low=min;high=max}
 }
 f.y=high+above;f.depth=f.y-low
}
