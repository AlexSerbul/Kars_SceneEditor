import {checkBreachLinks} from './breaches.mjs'
import {prune} from './hierarchy.mjs'
import {upgradeFixture,legacyName,fitted} from './catalog.mjs'
import {catalog as props} from './core-index.mjs'
import {connect} from './foundation.mjs'
import {treeOf,atHeight,feet} from './trees.mjs'
import {roofGroups,openingHosts,legacyGuides} from './roofs.mjs'
import {uid,dist,lerp,xyz,flat,center,check,runs,nearest,at,length,sample,contains,validPath,validCuts} from './paths.mjs'
import {portals,updateFloors} from './spaces.mjs'
export const all=m=>[...m.objects,...m.fixtures,...m.rooms,...m.portals,...m.zones]
export const find=(m,id)=>all(m).find(o=>o.id===id)
export const pos=o=>o.mount?.center??xyz(center(o.points),o.y)
export function init(data){
 const m=structuredClone(data??{version:1,revision:1,origin:{x:0,z:0},camera:{x:0,y:0,z:0},objects:[],fixtures:[],doors:[]})
 for(const key of ['rooms','portals','zones'])m[key]??=[]
 for(const f of m.fixtures){f.id??=uid();upgradeFixture(f)}
 for(const o of m.objects)if(o.kind!=='Wall'&&o.kind!=='Stairs')o.closed=true
 // Older Support exports left doors separate. Bind by the actual span
 // and retain every leaf ID and its independent open state.
 legacyGuides(m);roofGroups(m)
 for(const wall of openingHosts(m))for(const op of wall.openings){
  if(op.breach||op.window||op.leaf)continue
  const a=at(wall,op.distance-op.width/2),b=at(wall,op.distance+op.width/2)
  const ids=[]
  for(const [i,p] of [a,b].entries()){
   const d=m.doors.find(d=>!d.opening&&Math.abs(d.hinge.y-wall.y)<.001&&dist(flat(d.hinge),p)<.001&&dist(flat(d.closed),d.double?lerp(a,b,.5):i?a:b)<.001)
   if(!d)continue
   op.id??=uid();d.opening=op.id;op.leaf=true;op.double=d.double;op.flip=i===1
   ids[i]=d.id
   op.reverse=(d.swung.x-p.x)*(b.y-a.y)-(d.swung.z-p.y)*(b.x-a.x)<0
  }
  if(ids.length)op.leafIds=ids
 }
 portals(m);return m
}
export function stairs(m,o){
 const {width:w,rise,points}=o
 check(w>=2&&w<=40&&rise>0&&rise<=100,'Check stair width and rise')
 const steps=[],cuts=[],path=[],total=length(o),top=o.y+rise
 const slab=!o.entry&&m.objects.find(f=>f.kind==='Floor'&&Math.abs(f.y-top)<.001&&
  (contains(f.points,points.at(-1))||nearest(f,points.at(-1)).gap<.01))
 const keys=o.knots??points
 // Sample along the authored flight, preserving one rise per control point.
 let cursor=0,offset=0
 const segments=runs({points:keys}).map(({a,b,i})=>{
  const curved=o.knots&&(o.out?.[i]||o.in?.[i+1]||o.bends?.[i])
  const flight={points:points.slice(cursor,cursor+(curved?17:2))}
  cursor+=flight.points.length-1
  const l=length(flight),segment={a,b,i,l,offset,flight,curved}
  offset+=l
  return segment
 })
 const heights=o.levels??keys.map((p,i)=>i===0?0:i===keys.length-1?rise:segments[i].offset*rise/total)
 check(heights.length===keys.length&&heights[0]===0&&heights.at(-1)>0,'Match cumulative stair heights to the path')
 const levels=heights.map(h=>h*rise/heights.at(-1))
 const unit=segments.map(({a,b,l})=>({x:(b.x-a.x)/l,y:(b.y-a.y)/l}))
 const half=keys.map((p,i)=>{
  if(i===0||i===keys.length-1||segments[i].curved||segments[i-1].curved)return 0
  const a=unit[i-1],b=unit[i],dot=a.x*b.x+a.y*b.y
  check(dot>-.96,'Split tight switchbacks into separate flights')
  return dot<.5?w*.5*Math.sqrt((1-dot)/(1+dot)):0
 })
 function cut(p,q,u){
  const side=(a,d)=>({x:a.x-u.y*d,y:a.y+u.x*d})
  const ring=[side(p,-w/2),side(q,-w/2),side(q,w/2),side(p,w/2)]
  if(Math.abs(u.x*u.y)<1e-7){
   const xs=ring.map(p=>p.x),zs=ring.map(p=>p.y)
   cuts.push({west:Math.min(...xs),east:Math.max(...xs),south:Math.min(...zs),north:Math.max(...zs)})
  }else cuts.push({points:ring})
 }
 for(const {a,b,l,i} of segments){
  const dy=levels[i+1]-levels[i],u=unit[i],run=l-half[i]-half[i+1]
  check(run>.1&&dy>=0&&dy<=run*Math.sqrt(3)+.0001,'Extend the flight to allow for landing width and 60° maximum grade')
  const start=lerp(a,b,half[i]/l),end=lerp(b,a,half[i+1]/l)
  const n=Math.ceil(Math.max(run,dy*1.5)),angle=Math.atan2(u.y,u.x)
  if(segments[i].curved){
   const {flight}=segments[i],riseAt=d=>o.y+levels[i]+dy*d/l
   const edges=runs(flight)
   for(const edge of edges)path.push(xyz(edge.a,riseAt(edge.offset)))
   path.push(xyz(end,riseAt(l)))
   const first=steps.length
   for(let j=0;j<n;j++){
    const p=at(flight,l*j/n),q=at(flight,l*(j+1)/n)
    steps.push({...xyz(lerp(p,q,.5),riseAt(l*(j+1)/n)),width:dist(p,q),depth:w,angle:Math.atan2(q.y-p.y,q.x-p.x)})
   }
   // The runtime draws rectangular treads. Extend each to the outside
   // intersection of the adjoining edges without moving its walk stop.
   const extra=Array(n).fill(0)
   for(let j=1;j<n;j++){
    const a=steps[first+j-1],b=steps[first+j]
    const overlap=w*Math.abs(Math.tan((b.angle-a.angle)/2))
    check(overlap<Math.min(a.width,b.width)*.98,'Widen the stair bend or reduce stair width')
    extra[j-1]=Math.max(extra[j-1],overlap)
    extra[j]=Math.max(extra[j],overlap)
   }
   for(let j=0;j<n;j++)steps[first+j].width+=extra[j]
   // Join the headroom strip at shared cross sections, avoiding slivers between cuts.
   const side=(j,d)=>{
    const a=edges[Math.max(0,j-1)],b=edges[Math.min(j,edges.length-1)]
    const ux=(a.b.x-a.a.x)/a.l,uy=(a.b.y-a.a.y)/a.l,vx=(b.b.x-b.a.x)/b.l,vy=(b.b.y-b.a.y)/b.l
    const scale=d/(1+ux*vx+uy*vy),p=flight.points[j]
    check(Number.isFinite(scale)&&Math.abs(scale)<w,'Widen the stair bend')
    return {x:p.x-(uy+vy)*scale,y:p.y+(ux+vx)*scale}
   }
   if(slab)for(const e of edges){
    if(riseAt(e.offset+e.l)<=top-6.5)continue
    const t=Math.max(0,(top-6.5-riseAt(e.offset))*l/(dy||1)/e.l)
    const start=d=>lerp(side(e.i,d),side(e.i+1,d),t)
    const ring=[start(-w/2),side(e.i+1,-w/2),side(e.i+1,w/2),start(w/2)]
    check(dist(ring[0],ring[1])>.00001&&dist(ring[2],ring[3])>.00001,'Widen the stair bend')
    cuts.push({points:ring})
   }
   continue
  }
  path.push(xyz(start,o.y+levels[i]),xyz(end,o.y+levels[i+1]))
  for(let j=0;j<n;j++){
   const p=lerp(start,end,(j+.5)/n),y=o.y+levels[i]+dy*(j+1)/n
   steps.push({...xyz(p,y),width:run/n,depth:w,angle})
  }
  if(slab&&levels[i+1]>rise-6.5)cut(lerp(start,end,Math.max(0,(rise-6.5-levels[i])/(dy||1))),end,u)
  const h=half[i+1]
  if(h){
   steps.push({...xyz(b,o.y+levels[i+1]),width:2*h,depth:w,angle})
   path.push(xyz(b,o.y+levels[i+1]))
   if(slab&&levels[i+1]>rise-6.5)cut(end,lerp(a,b,1+h/l),u)
  }
 }
 check(steps.length>=2,'Extend stair path')
 o.stairs={path:path.filter((p,i)=>!i||dist(flat(p),flat(path[i-1]))>.0001),steps,stops:steps.map(({x,y,z})=>({x,y,z})),cuts,slab:o.entry?.foundationId??slab?.id??'',filled:!!o.filled}
}
function doors(m){
 const prior=m.doors
 m.doors=prior.filter(d=>!d.opening)
 for(const w of openingHosts(m)){
  let last=0
  for(const op of [...w.openings].sort((a,b)=>a.distance-b.distance)){
   if(op.breach){
    const b=op.breach,rows=b.profile
    check(Math.abs(rows.at(-1).y-w.rise)<.0001,'Adjust the breach before changing wall height.')
    const lo=Math.min(...rows.map(p=>p.left)),hi=Math.max(...rows.map(p=>p.right)),shift=op.distance-(lo+hi)/2
    if(Math.abs(shift)>.000001){
     b.center+=shift
     for(const p of rows){p.left+=shift;p.right+=shift}
    }
   }
   const left=op.distance-op.width/2,right=left+op.width
   check(left>=last-.0001&&op.width>.1&&op.height>0&&op.height+(op.window?3:0)<=w.rise+.001&&runs(w).some(r=>r.offset<=left+.0001&&r.offset+r.l>=right-.0001),'Fit openings within one wall segment without overlap')
   last=right
   if(!op.leaf)continue
   for(const side of op.double?[1,-1]:[op.flip?-1:1]){
    const a=at(w,side>0?left:right),b=at(w,op.double?op.distance:side>0?right:left)
    const id=op.leafIds?.[side>0?0:1]??op.id+'-'+(side>0?0:1),sign=side*(op.reverse?-1:1)
    m.doors.push({...prior.find(d=>d.id===id),id,opening:op.id,open:prior.find(d=>d.id===id)?.open??false,arch:op.arch,...(op.bars?{bars:true}:{bars:undefined}),double:op.double,height:op.height,secret:op.secret??false,secretSide:op.secretSide??"both",revealed:op.revealed??[],
     hinge:xyz(a,w.y),closed:xyz(b,w.y),swung:xyz({x:a.x+(b.y-a.y)*sign,y:a.y-(b.x-a.x)*sign},w.y)})
   }
  }
 }
}
// Prepare only the affected wall for interactive rendering. Full validation,
// portal membership and persisted leaf state are recomputed by History.edit.
export function wallPreview(map,wall,change){
 const copy=structuredClone(wall)
 const ids=new Set(copy.openings.map(op=>op.id))
 const local={version:1,revision:1,origin:map.origin,objects:[copy],fixtures:[],
  rooms:[],zones:[],portals:[],doors:map.doors.filter(d=>ids.has(d.opening))}
 change(local,copy)
 sample(copy);validPath(copy);doors(local)
 const leaves=new Map(local.doors.map(d=>[d.id,d]))
 const objects=map.objects.map(o=>o===wall?copy:o)
 const updated=map.doors.map(d=>leaves.get(d.id)??d)
 return {map:{...map,objects,doors:updated},temporary:local.doors.filter(d=>!ids.has(d.opening))}
}
function covers(points,p){
 return contains(points,p)||nearest({points,closed:true},p).gap<.001
}
function pillarHeight(m,f,faces=[]){
 const {center:p,heading:r,scale:s}=f.mount
 const size=props.get(f.asset)?.tags.includes('auto-fit')?props.get(f.asset).physicalSizeFeetXYZ:null
 const w=size?size[0]/2:1,d=size?size[2]/2:1
 let h=size?Infinity:10*s
 const floors=m.objects.filter(o=>o.kind==='Floor'&&o.y>p.y)
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const q={x:p.x+s*(i*w*Math.cos(r)-j*d*Math.sin(r)),y:p.z+s*(i*w*Math.sin(r)+j*d*Math.cos(r))}
  for(const o of floors){
   if(!covers(o.points,q)||m.objects.some(c=>c.floorOwner===o.id&&covers(c.points,q)))continue
   if(m.objects.some(a=>a.stairs?.slab===o.id&&a.stairs.cuts?.some(c=>c.points?covers(c.points,q):q.x>=c.west&&q.x<=c.east&&q.y>=c.south&&q.y<=c.north)))continue
   h=Math.min(h,o.y-p.y-(o.depth||.5)-(size?0:.025))
  }
  for(const {points,y,roof,holes} of faces){
   if(!covers(points,q)||holes?.some(ring=>covers(ring,q)))continue
   const limit=y+roof.intercept+q.x*roof.gradient.x+q.y*roof.gradient.y-p.y-(size?0:.025)
   if(limit>s)h=Math.min(h,limit)
  }
 }
 if(h===Infinity)h=size[1]*s
 check(h>0,'Pillar does not fit')
 return h
}
// Obtain slopes through the public authoring API only. No mesh data enters the draft.
export async function fitPillars(m,v){
 const pillars=m.fixtures.filter(f=>f.mount&&fitted.has(legacyName(f)??f.asset))
 if(!pillars.length)return []
 const roofs=m.objects.filter(o=>o.roof)
 if(!roofs.length)return []
 const faces=(await Promise.all(roofs.map(async o=>(await v.roofFaces(o)).map(face=>({...face,y:o.y,holes:o.roof.holes}))))).flat()
 return pillars.map(f=>[f,pillarHeight(m,f,faces)]).filter(([f,h])=>f.height!==h)
}
export function prepare(m,api){
 for(const key of ['mist','rain','mud'])if(m.weather?.[key]!==undefined)check(Number.isFinite(m.weather[key])&&m.weather[key]>=0&&m.weather[key]<=1,'Outdoor '+key+' must be between 0 and 100%')
 for(const o of m.objects)if(o.kind==='Stairs'&&o.entry)connect(m.objects.find(f=>f.id===o.entry.foundationId),o)
 updateFloors(m)
 if(m.terrain){
  const {w,h,faces=[]}=m.terrain
  check(w>0&&h>0&&w<=600&&h<=600,'Terrain must fit within 600 ft per side')
  // Reject before autosave or preview. This is the Support 0.2.5 mesh budget.
  const detailed=faces.filter(f=>f.mode==='Cliff'&&f.profile>0).length
  check(w*h+detailed*63<=1250000,'Reduce the profiled area or set Inset to 0 before painting more cliffs.')
 }
 for(const o of m.objects){
  if(o.kind==='Wall'||o.stairs)check(o.rise>0&&o.rise<=200,'Rise must be between 0 and 200 ft')
  if(o.depth!=null)check(o.depth>=0&&o.depth<=500,'Check slab depth')
  sample(o);validPath(o)
  if(o.kind==='Wall'&&o.sections!=null){
   const a=o.sections
   check(Array.isArray(a)&&a.length===(o.knots??o.points).length-(o.closed?0:1)&&
    a.every(s=>typeof s?.id==='string'&&s.id&&[s.front,s.back].every(v=>v==null||v==='stone'||v==='log'))&&
    new Set(a.map(s=>s.id)).size===a.length,'Wall finishes must match the control points. Check the wall before saving.')
  }
  if(o.kind==='Stairs'&&o.authored)stairs(m,o)
  if(o.roof&&!o.roof.cone&&o.kind!=='Patch')check(o.points.length===4,'Roof needs four corners')
 }
 const groups=roofGroups(m)
 for(const w of openingHosts(m))if(w.roof){
  const group=groups.get(w.roof.openingGroup)
  check(api.authoring.roofClear(group??w),'Opening does not fit under this roof. Move it away from the cut or narrow it.')
 }
 for(const o of [...m.rooms,...m.zones,...m.portals]){
  if(o.vertices){
   check(o.vertices.length>=3&&o.height>.05,'Define an aperture with height and width')
   const [a,b]=o.points
   check(dist(a,b)>.05&&o.vertices.every(p=>nearest(o,flat(p)).gap<.01),'Keep portal points in a vertical plane')
  }
  validPath(o);if(o.kind==='Room')check(o.top>o.y,'Room needs positive height')}
 validCuts(m);doors(m);checkBreachLinks(m);portals(m)
 for(const f of m.fixtures.filter(f=>f.mount)){
  upgradeFixture(f)
  check(f.mount.scale>0&&f.mount.scale<=25,'Prop scale must be positive and at most 25')
  if(fitted.has(legacyName(f)??f.asset))f.height=pillarHeight(m,f)
 }
 for(const f of m.fixtures)if(f.rail){
  check(f.rail.nodes.length>=2&&f.rail.nodes.every((x,i)=>Number.isFinite(x)&&x>=0&&(!i||x>f.rail.nodes[i-1])),'Use increasing rail stations')
  const host=find(m,f.host)
  if(f.authored){
   const r=f.rail
   check(f.scale>0&&f.scale<=25&&Math.abs(r.side)===1,'Use rail side 1 or -1 and a positive scale up to 25')
   check(r.gaps.every(i=>Number.isInteger(i)&&i>=0&&i<r.nodes.length-1),'Choose existing rail spans for gaps')
   const guide=r.guide&&find(m,r.guide)
   if(host?.stairs||guide?.stairs){
    if(guide?.stairs)check(guide.stairs.slab===host.id,'Reconnect the stair or remove its opening rail')
    const total=host.stairs?length(host):length({points:api.authoring.stairRim(guide,host.y).map(flat)})
    if(r.fullLength!=null&&Math.abs(r.nodes.at(-1)-r.fullLength)<.001){
     r.nodes=r.nodes.map(d=>d*total/r.fullLength)
     r.fullLength=total
    }
    check(r.nodes.at(-1)<=total+.001,'Shorten rail stations to fit the stair')
   }else if(host){
    if(guide)check(guide.floorOwner===host.id,'Choose an opening on this floor')
    const total=length(guide||host)
    check(r.nodes[0]<=total+.001&&r.nodes.at(-1)-r.nodes[0]<=total+.001,'Keep rail points within one loop')
   }
  }
  if(!host&&!f.mount)continue // Original Copper Stair includes a detached rail record. Preserve it inert.
  check(host&&(!f.rail.guide||find(m,f.rail.guide)),'Remove dependent rail first')
  if(f.authored)f.mount={center:xyz(host.points[0],host.y),heading:0,scale:1}
 }
 prune(m)
 const errors=api.validate(m)
 check(!errors.length,errors.join(', '))
 return m
}
export function joinRails(m,a,b){
 check(a?.rail&&b?.rail&&a!==b&&a.host===b.host&&(a.rail.guide||'')===(b.rail.guide||''),'Select two rails on the same guide')
 check(a.scale===b.scale&&a.rail.side===b.rail.side,'Match rail sides and scales first')
 const [left,right]=[a.rail,b.rail].sort((u,v)=>u.nodes[0]-v.nodes[0])
 const gap=right.nodes[0]-left.nodes.at(-1)
 check(gap>=-.0001,'Rail spans overlap')
 const bridge=gap>.0001,shift=left.nodes.length-(bridge?0:1)
 a.rail.nodes=[...left.nodes,...right.nodes.slice(bridge?0:1)]
 a.rail.gaps=[...left.gaps,...right.gaps.map(i=>i+shift)]
 m.fixtures=m.fixtures.filter(f=>f!==b)
}
function attachments(m,ids){
 const children=new Map()
 for(const f of m.fixtures)if(f.host){
  if(!children.has(f.host))children.set(f.host,[])
  children.get(f.host).push(f.id)
 }
 for(const id of ids)for(const child of children.get(id)??[])ids.add(child)
 return ids
}
export function remove(m,id){
 const obj=find(m,id)
 if(!obj)return
 const ids=new Set([id,...m.objects.filter(o=>o.floorOwner===id||o.entry?.foundationId===id).map(o=>o.id)])
 if(obj.bundle)for(const f of m.fixtures)if(f.bundle===obj.bundle)ids.add(f.id)
 attachments(m,ids)
 for(const key of ['objects','fixtures','rooms','portals','zones'])m[key]=m[key].filter(o=>!ids.has(o.id)&&!ids.has(o.host)&&!ids.has(o.rail?.guide))
}
// Transform only a temporary copy of the mounted group during pointer motion.
export function propPreview(m,o,move){
 const ids=attachments(m,new Set(m.fixtures.filter(f=>f.id===o.id||o.bundle&&o.bundle===f.bundle).map(f=>f.id)))
 const fixtures=structuredClone(m.fixtures.filter(f=>ids.has(f.id)))
 if(!fixtures.length||fixtures.some(f=>!f.mount||f.rail||fitted.has(legacyName(f)??f.asset)))return null
 move({fixtures,objects:[],portals:[],rooms:[],zones:[]})
 const changed=new Map(fixtures.map(f=>[f.id,f]))
 return {fixtures,map:{...m,fixtures:m.fixtures.map(f=>changed.get(f.id)??f)}}
}
export function transform(m,id,dx,dy,dz,angle=0,scale=1){
 const o=find(m,id),p=pos(o),c=Math.cos(angle),s=Math.sin(angle)
 const move=q=>({x:p.x+dx+scale*((q.x-p.x)*c-(q.y-p.z)*s),y:p.z+dz+scale*((q.x-p.x)*s+(q.y-p.z)*c)})
 const family=o.roof?.openingGroup
 const movedOpenings=new Set()
 const ids=attachments(m,new Set(all(m).filter(f=>f===o||family&&f.roof?.openingGroup===family||f.floorOwner===id||o.bundle&&f.bundle===o.bundle).map(f=>f.id)))
 const group=all(m).filter(f=>ids.has(f.id))
 for(const f of group){
  if(f.mount){
   f.mount.center=xyz(move(flat(f.mount.center)),p.y+(f.mount.center.y-p.y)*scale+dy)
   f.mount.heading+=angle;f.mount.scale*=scale;f.scale=f.mount.scale
   if(scale!==1&&treeOf(f.asset)){
    Object.assign(f,atHeight(f.asset,feet(f)));f.mount.scale=f.scale
   }
  }else if(f.points){
   if(f.kind==='Patch'){
    const roof=f.roof,g=roof.gradient
    check(scale>0,'Use a positive roof scale')
    const next={x:(g.x*c-g.y*s)/scale,y:(g.x*s+g.y*c)/scale}
    roof.intercept+=g.x*p.x+g.y*p.z-next.x*(p.x+dx)-next.y*(p.z+dz)
    roof.gradient=next
    roof.eaves=roof.eaves.map(move)
    roof.holes=roof.holes?.map(h=>h.map(move))??[]
    if(roof.openingPath)roof.openingPath=roof.openingPath.map(move)
   }
   f.points=f.points.map(move);f.y+=dy
   if(f.top!=null)f.top+=dy
   if(f.vertices)f.vertices=f.vertices.map(p=>xyz(move(flat(p)),p.y+dy))
   if(f.knots)f.knots=f.knots.map(move)
   for(const k of ['in','out'])if(f[k])f[k]=f[k].map(q=>q&&({x:scale*(q.x*c-q.y*s),y:scale*(q.x*s+q.y*c)}))
   if(f.bends)f.bends=f.bends.map(q=>q&&move(q))
   if(f.stairs)f.authored=true
   for(const op of f.openings??[])if(!movedOpenings.has(op)){op.distance*=scale;movedOpenings.add(op)}
  }
 }
}
export function fixture(m,asset,p,heading=0,scale=1,count=4){
 check(count>=1&&count<=6&&Number.isInteger(count)&&scale>0&&scale<=25,'Use 1–6 chairs and scale above 0 up to 25')
 const bundle=asset==='Dining set'?uid():null
 function add(asset,x,z,r){
  const f={id:uid(),asset,bundle,scale,mount:{center:{x:p.x+scale*(x*Math.cos(heading)-z*Math.sin(heading)),y:p.y,z:p.z+scale*(z*Math.cos(heading)+x*Math.sin(heading))},heading:heading+r,scale}}
  m.fixtures.push(upgradeFixture(f))
  if(props.get(asset)?.tags.includes('auto-fit'))f.height=pillarHeight(m,f)
  return f
 }
 const f=add(bundle?'Trestle table':asset,0,0,0)
 if(bundle)for(let i=0;i<count;i++){
  const side=i%2?1:-1
  add('Spindle chair',(Math.floor(i/2)-(Math.ceil(count/2)-1)/2)*2.3,side*2.65,side>0?0:Math.PI)
 }
 return f
}
export class History{
 constructor(data,api){this.map=init(data);this.api=api;this.past=[];this.future=[]}
 edit(fn,organization=false){
  const next=structuredClone(this.map)
  fn(next);if(!organization)prepare(next,this.api)
  this.commit(next)
 }
 // A paint stroke only appends a new record. All other edits still clone before
 // writing. Fitted pillars may change asynchronously, so isolate those records.
 paint(layer){
  const {terrain,fixtures}=this.map
  const next={...this.map,terrain:{...terrain,layers:[...(terrain.layers??[]),layer]}}
  if(fixtures.some(f=>f.mount&&fitted.has(legacyName(f)??f.asset)))next.fixtures=structuredClone(fixtures)
  this.commit(next)
 }
 commit(next){
  this.past.push(this.map);if(this.past.length>50)this.past.shift()
  this.future=[];this.map=next
 }
 undo(redo=false){
  const [src,dst]=redo?[this.future,this.past]:[this.past,this.future]
  if(src.length){dst.push(this.map);this.map=src.pop()}
 }
}
