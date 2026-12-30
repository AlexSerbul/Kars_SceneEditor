import {at,check,nearest,runs,uid,wallEdges} from './paths.mjs'
const eps=.0001
const project=(r,p)=>r.offset+((p.x-r.a.x)*(r.b.x-r.a.x)+(p.y-r.a.y)*(r.b.y-r.a.y))/r.l
const noise=(seed,i)=>{let n=Math.imul(seed^i,0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296}
const slope=a=>Math.tan(Math.PI*a/180)
export function seed(){return crypto.getRandomValues(new Uint32Array(1))[0]&0x7fffffff}

// Sample one continuous silhouette before dividing it at actual story boundaries.
// Distances are relative to the bottom center until mapped into each host's winding.
function edges({width,height,sill,angle,lean,rough,seed},closed,pitch,originY){
 check([width,height,sill,angle,lean,rough,seed].every(Number.isFinite),'Enter finite breach dimensions.')
 check(width>=1&&width<=300&&height>=1&&height<=600&&sill>=0,'Use 1–300 ft width, 1–600 ft height and a nonnegative sill.')
 check(Math.abs(angle)<=60&&Math.abs(lean)<=60&&rough>=0&&rough<=100,'Use angles from −60° to 60° and fracture from 0 to 100%.')
 const half=width/2,spread=slope(angle),drift=slope(lean)
 check(half+height*spread>=.25,'This slope closes the breach. Use a gentler slope or wider base.')
 // Keep whole broken courses and occasional thin snapped lips. Each side
 // retreats independently. Generate cap samples before slicing at level seams.
 const out=[],f=rough/100
 const shoulder=Math.min(height*.32,Math.max(.5,(half+height*spread)*.54))
 const toe=sill>eps?Math.min(height*.26,half*.41):0
 const stations=[0,height]
 // Keep each surviving course intact between joints. The short transition
 // at a bed joint is shared by rendering, movement and line of sight.
 const offset=originY+sill
 for(let n=Math.ceil(offset/pitch);n*pitch-offset<height+.06;n++){
  const y=n*pitch-offset
  for(const h of [y-.056,y+.056])if(h>.05&&h<height-.05)stations.push(h)
 }
 if(closed)for(const t of [.17,.38,.44,.7,.85])stations.push(height-t*shoulder)
 if(toe)for(const t of [.19,.42,.65,.9])stations.push(t*toe)
 const tip=(noise(seed,487)-.5)*.8*f
 for(const y of stations.sort((a,b)=>a-b)){
  if(out.length&&y<height&&y+sill-out.at(-1).y<.045)continue
  const h=half+y*spread,c=y*drift
  const crown=closed?Math.max(0,1-(height-y)/shoulder):0
  const foot=toe?Math.max(0,1-y/toe):0
  const k=Math.max(crown,foot)
  function edge(sign){
   const u=sign===1?3100:5900
   const course=Math.floor((offset+y)/pitch)
   const dent=noise(seed,course+u)-.5
   const chip=noise(seed,out.length+u+1300)-.5
   // A broken course can stay with its neighbour or lose an entire end.
   // Varying both sides independently avoids a regular sawtooth.
   const tooth=noise(seed,course*31+u+317)>.65?-.56:.18
   const reach=h+f*Math.min(h*.56,1.35)*(dent*.91+tooth+chip*.23)
   const remain=1-Math.pow(k,1.55+sign*tip)
   return c+h*tip*(crown-foot)+sign*reach*remain
  }
  out.push({y:y+sill,left:edge(-1),right:edge(1)})
 }
 return out
}
function cut(rows,y){
 const hi=rows.findIndex(r=>r.y>=y-eps)
 if(hi<0||hi===0&&y<rows[0].y-eps){const r=rows[hi<0?rows.length-1:0];return {y,left:(r.left+r.right)/2,right:(r.left+r.right)/2}}
 const b=rows[hi]
 if(!hi||Math.abs(b.y-y)<=eps)return {...b,y}
 const a=rows[hi-1],t=(y-a.y)/(b.y-a.y)
 return {y,left:a.left+(b.left-a.left)*t,right:a.right+(b.right-a.right)*t}
}
export function planBreach(map,wall,run,center,params,id=uid()){
 check(wall.kind==='Wall'&&run?.l>eps,'Choose a straight wall section.')
 const end=params.height+params.sill,origin=at(wall,center)
 const topAtCenter=map.objects.some(o=>o.kind==='Wall'&&Math.abs(o.y+o.rise-wall.y-end)<eps&&runs(o).some(e=>{
  const dx=e.b.x-e.a.x,dy=e.b.y-e.a.y
  return e.l>eps&&Math.abs(dx*(run.b.y-run.a.y)-dy*(run.b.x-run.a.x))<eps*e.l*run.l&&
   Math.abs(dx*(origin.y-e.a.y)-dy*(origin.x-e.a.x))<eps*e.l&&project(e,origin)>=e.offset&&project(e,origin)<=e.offset+e.l
 }))
 const ref=wallEdges(wall).find(e=>center>=e.start&&center<=e.end)
 const section=wall.sections?.[ref?.index],sides=[section?.front,section?.back]
 const pitch=sides.includes('stone')?1.25:sides.includes('log')?1:.625
 const rows=edges(params,!topAtCenter,pitch,wall.y)
 check(params.sill<wall.rise-eps,'Choose the floor containing the base of this breach.')
 const parts=[]
 let base=0,host=wall,r=run
 while(base<end-eps){
  check(host.rise>eps&&parts.length<64,'Check the heights of the stacked walls.')
  const top=base+host.rise,dir=((r.b.x-r.a.x)*(run.b.x-run.a.x)+(r.b.y-r.a.y)*(run.b.y-run.a.y))<0?-1:1
  const atCenter=project(r,origin)

  const profile=[cut(rows,base),...rows.filter(p=>p.y>base+eps&&p.y<top-eps),cut(rows,top)].map(p=>{
   const a=atCenter+dir*p.left,b=atCenter+dir*p.right
   return {y:p.y-base,left:Math.min(a,b),right:Math.max(a,b)}
  })
  const left=Math.min(...profile.map(p=>p.left)),right=Math.max(...profile.map(p=>p.right))
  check(left>=r.offset+.6-eps&&right<=r.offset+r.l-.6+eps,'Leave 0.6 ft at each end of the wall on every floor. Reduce width or slope.')
  for(const op of host.openings??[])if(op.breach?.id!==id)
   check(right<=op.distance-op.width/2+eps||left>=op.distance+op.width/2-eps,'The breach would overlap an existing opening.')
  parts.push({wall:host.id,op:{id:uid(),type:'breach',distance:(left+right)/2,width:right-left,height:host.rise,leaf:false,arch:false,window:false,
   breach:{...params,id,profile,base,dir,center:atCenter}}})
  base=top
  if(base>=end-eps)break
  const candidates=map.objects.filter(o=>o.kind==='Wall'&&Math.abs(o.y-wall.y-base)<eps).flatMap(o=>runs(o).filter(e=>{
   if(e.l<eps)return false
   const x=e.b.x-e.a.x,y=e.b.y-e.a.y
   return Math.abs(x*(run.b.y-run.a.y)-y*(run.b.x-run.a.x))<eps*e.l*run.l&&Math.abs(x*(origin.y-e.a.y)-y*(origin.x-e.a.x))<eps*e.l&&project(e,origin)>=e.offset-eps&&project(e,origin)<=e.offset+e.l+eps
  }).map(e=>[o,e]))
  check(candidates.length===1,'At '+(wall.y+base)+' ft the breach needs one aligned wall. Reduce height or align the next level.')
  ;[host,r]=candidates[0]
 }
 return parts
}
export function installBreach(map,parts){
 for(const {wall,op} of parts)(map.objects.find(o=>o.id===wall).openings??=[]).push(structuredClone(op))
}
export function changeBreach(map,id,changes){
 const hosts=map.objects.filter(o=>o.openings?.some(p=>p.breach?.id===id))
 const host=hosts.sort((a,b)=>a.y-b.y)[0],b=host.openings.find(p=>p.breach?.id===id).breach
 let parts=[]
 if(changes){
  const {width,height,sill,angle,lean,rough,seed,center,dir}=b
  const anchor=changes.center??center
  const run=runs(host).find(r=>anchor>=r.offset&&anchor<=r.offset+r.l)
  parts=planBreach(map,host,run,anchor,{width,height,sill,angle,lean:lean*dir,rough,seed,...changes},id)
 }
 for(const o of hosts)o.openings=o.openings.filter(p=>p.breach?.id!==id)
 installBreach(map,parts)
}
export function pointerBreach(w,raw,p){
 const {wall,run}=w.m.objects.filter(o=>o.kind==='Wall'&&Math.abs(o.y-w.y)<eps).map(wall=>({wall,run:nearest(wall,raw)})).sort((a,b)=>a.run.gap-b.run.gap)[0]??{}
 check(run?.gap<3,'Click a wall at the current elevation.')
 const center=Math.round(project(run,p)*10000)/10000
 check(center>=run.offset&&center<=run.offset+run.l,'Point inside a wall span.')
 const params={width:w.width,height:w.breachHeight,sill:w.breachSill,angle:w.breachAngle,lean:w.breachLean,rough:w.breachRough,seed:w.breachSeed}
 return {target:wall,center,params,run}
}

// Check complete drafts only. One-wall hover previews omit the other hosts.
export function checkBreachLinks(map){
 const groups=new Map()
 for(const wall of map.objects)for(const op of wall.openings??[]){
  const b=op.breach
  if(!b)continue
  if(!groups.has(b.id))groups.set(b.id,[])
  groups.get(b.id).push({wall,b})
 }
 const hint='Keep breached walls aligned. Move the whole stack or remove the linked breach first.'
 for(const group of groups.values()){
  group.sort((a,b)=>a.wall.y-b.wall.y)
  const first=group[0],end=first.b.height+first.b.sill
  let prior,base=0
  for(const {wall,b} of group){
   check(Math.abs(b.base-base)<eps&&Math.abs(wall.y-first.wall.y-base)<eps&&base<end-eps,hint)
   const points=row=>(b.dir<0?[row.right,row.left]:[row.left,row.right]).map(d=>at(wall,d))
   if(prior)check(points(b.profile[0]).every((p,i)=>Math.hypot(p.x-prior[i].x,p.y-prior[i].y)<eps),hint)
   prior=points(b.profile.at(-1))
   base+=wall.rise
  }
  check(base>=end-eps,hint)
 }
}
