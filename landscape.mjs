import {gradeRoads,routes} from './roads.mjs'
import {rock,stone} from './cliffs.mjs'
import {nearest,contains,check,uid,dist,runs} from './paths.mjs'
export const brushes=['Paint','Raise','Lower','Level','Smooth','Cliff','Slope','Auto']
export const radialBrush=tool=>['Paint','Raise','Lower','Level','Smooth'].includes(tool)
export const maxStrength=tool=>tool==='Raise'||tool==='Lower'?200:100
const face=tool=>['Cliff','Slope','Auto'].includes(tool)
const round=v=>Math.round(v*100)/100
function init(t){
 check(t&&[t.w,t.h].every(v=>Number.isInteger(v)&&v>0&&v<=600),'Place terrain with whole-foot dimensions first')
 t.base??=t.samples?.slice()??Array((t.w+1)*(t.h+1)).fill(0)
 t.layers??=[]
}
function bounds(t,pts,r,fn){
 const xs=pts.map(p=>p.x-t.west),zs=pts.map(p=>p.y-t.south)
 const x0=Math.max(0,Math.ceil(Math.min(...xs)-r)),x1=Math.min(t.w,Math.floor(Math.max(...xs)+r))
 const z0=Math.max(0,Math.ceil(Math.min(...zs)-r)),z1=Math.min(t.h,Math.floor(Math.max(...zs)+r))
 for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)fn(x+z*(t.w+1),{x:t.west+x,y:t.south+z},x,z)
}
// Accumulate one influence per vertex so the stroke is independent of pointer event rate.
export function stroke(t,tool,pts,height,radius,style=stone){
 if(tool==='Paint'){
  const {paintKey:surface,paintOpacity=100,paintSoftness=55}=style
  check(t&&pts.length&&['grass','earth','gravel','heath','shale','erase'].includes(surface),'Pick a ground material or Erase')
  check(Number.isFinite(radius)&&radius>=.5&&radius<=100,'Use a radius from 0.5 to 100 ft')
  check(paintOpacity>=5&&paintOpacity<=100&&paintSoftness>=0&&paintSoftness<=100,'Check opacity and softness')
  const points=[]
  for(const {x,y} of pts){
   check(Number.isFinite(x)&&Number.isFinite(y),'Check brush position')
   const p={x:round(x),y:round(y)}
   if(!points.length||dist(points.at(-1),p)>.01)points.push(p)
  }
  check(points.some(p=>p.x>=t.west-radius&&p.x<=t.west+t.w+radius&&p.y>=t.south-radius&&p.y<=t.south+t.h+radius),'Paint within the terrain')
  t.layers??=[]
  if(surface==='erase'&&!t.layers.some(l=>l.tool==='Paint'))return
  t.layers.push({id:uid(),tool,surface,radius,opacity:paintOpacity/100,hardness:round(1-paintSoftness/100),points})
  return
 }
 init(t)
 check(brushes.includes(tool)&&pts.length,'Choose a terrain brush')
 if(face(tool)){
  const cells=new Map((t.faces??[]).map(f=>[f.cell,f]))
  const settings=tool==='Cliff'?rock(style):{}
  let hit=false
  for(const {a,b,l} of runs({points:[pts[0],...pts]})){
   const n=Math.max(1,Math.ceil(l*2))
   for(let j=0;j<=n;j++){
    const x=Math.floor(a.x+(b.x-a.x)*j/n-t.west),z=Math.floor(a.y+(b.y-a.y)*j/n-t.south)
    if(x<0||z<0||x>=t.w||z>=t.h)continue
    hit=true
    const cell=x+','+z
    if(tool==='Auto')cells.delete(cell)
    else cells.set(cell,{cell,mode:tool,...settings})
   }
  }
  check(hit,'Pick a terrain cell')
  t.faces=[...cells.values()]
  t.samples??=t.base.slice()
  return
 }
 check(radius>0&&Number.isFinite(radius)&&Number.isFinite(height),'Use a positive brush radius and finite height')
 const strength=Math.min(maxStrength(tool),Math.max(5,style.brushStrength??100))/100
 const changes=new Map()
 for(const {a,b} of runs({points:[pts[0],...pts]})){
  const segment={points:[a,b]}
  bounds(t,segment.points,radius,(i,p,x)=>{
   const d=nearest(segment,p).gap
   if(d>radius)return
   const weight=1-d/radius
   if((changes.get(i)?.weight??-1)>=weight)return
   const base=t.base
   let value=height
   if(tool==='Smooth'){
    const values=[base[i],base[i-t.w-1],base[i+t.w+1],x>0?base[i-1]:null,x<t.w?base[i+1]:null].filter(Number.isFinite)
    value=round(values.reduce((a,b)=>a+b,0)/values.length)
   }else if(tool!=='Level')value=round(base[i]+(tool==='Lower'?-1:1)*height*weight)
   changes.set(i,{weight,value:strength===1?value:round(base[i]+(value-base[i])*strength)})
  })
 }
 check(changes.size,'Paint over terrain samples')
 for(const [i,c] of changes)t.base[i]=c.value
 grade(t)
}
export function grade(t){
 init(t)
 t.samples=t.base.slice()
 const protectedCells=new Set()
 const paths=routes(t)
 // Old drafts retain their original composition order and falloff.
 const priority=l=>!l.graded?0:({Breakline:1,Shelf:2,Road:3})[l.tool]
 for(const l of [...t.layers].sort((a,b)=>priority(a)-priority(b))){
  if(l.tool==='Paint'||paths.includes(l))continue
  const shelf=l.tool==='Shelf',road=l.tool==='Road',shoulder=road&&l.graded?l.shoulder:0
  if(l.graded&&!shelf)check(l.radius>=.25&&l.radius<=100&&shoulder<=100,'Use a radius of 0.25 to 100 ft and a shoulder up to 100 ft')
  check(shelf||l.radius>0&&Number.isFinite(l.radius)&&shoulder>=0&&Number.isFinite(shoulder),'Check radius and shoulder')
  const core=[]
  const reach=shelf?0:l.radius+shoulder
  bounds(t,l.points,reach,(i,p)=>{
   if(shelf){
    if(contains(l.points,p)||l.graded&&nearest(l,p).gap<.0001){t.samples[i]=l.height;core.push(i)}
    return
   }
   const {a,b,gap,point,l:run}=nearest(l,p)
   if(gap>reach)return
   const side=(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)
   if(!l.graded){
    const w=Math.min(1,(l.radius-gap)/Math.max(1,l.radius*.3))
    t.samples[i]=round(t.samples[i]*(1-w)+(road||side>=0?l.height:0)*w)
    return
   }
   const value=road?a.grade+(b.grade-a.grade)*dist(point,a)/(run||1):side>=0?l.height:l.low
   if(gap<=l.radius){t.samples[i]=value;core.push(i);return}
   for(let u=l.radius;u<gap;u+=.5){
    const x=Math.round(point.x-t.west+(p.x-point.x)*u/gap),z=Math.round(point.y-t.south+(p.y-point.y)*u/gap)
    if(protectedCells.has(x+z*(t.w+1)))return
   }
   if(protectedCells.has(i))return
   const u=(gap-l.radius)/shoulder
   t.samples[i]=value+(t.samples[i]-value)*u*u*(3-2*u)
  })
  for(const i of core)protectedCells.add(i)
 }
 gradeRoads(t,paths)
 return protectedCells
}
export function sculpt(t,tool,p,height,radius,{shoulder=3,low=0}={}){
 init(t)
 if(brushes.includes(tool))return stroke(t,tool,[p],height,radius)
 if(tool==='Release'){const paths=(t.layers??[]).filter(l=>l.tool==='Paint'||l.tool==='Road'&&l.surface&&l.knots);t.layers=t.layers.filter(l=>!paths.includes(l));grade(t);t.base=t.samples.slice();t.layers=paths;grade(t);return}
 check(['Shelf','Road','Breakline'].includes(tool)&&p.length>=(tool==='Shelf'?3:2),'Add path points')
 const points=p.map(q=>({...q,grade:q.grade??height}))
 t.layers.push({id:uid(),tool,points,height,radius,closed:tool==='Shelf',graded:true,shoulder,low})
 grade(t)
}

export function bake(t,id){
 const layer=t.layers.find(l=>l.id===id)
 check(layer,'Select a terrain layer')
 const single={...t,layers:[layer]}
 grade(single)
 t.base=single.samples
 t.layers=t.layers.filter(l=>l!==layer)
 grade(t)
}
export function samplePoint(t,p,fine){
 const step=fine?1:5,x=Math.round((p.x-t.west)/step)*step,z=Math.round((p.y-t.south)/step)*step
 check(x>=0&&x<=t.w&&z>=0&&z<=t.h,'Choose a point inside the terrain')
 return {x:t.west+x,y:t.south+z,index:x+z*(t.w+1)}
}
export function changeSamples(t,points,height,relative){
 check(points.length&&Number.isFinite(height),'Select one or more terrain samples')
 const protectedCells=grade(t)
 for(const {index:i} of points){
  check(!protectedCells.has(i),'Edit or bake the protected layer first')
  check(i>=0&&i<t.base.length,'Reselect terrain points')
 }
 for(const {index:i} of points)t.base[i]=height+(relative?t.base[i]:0)
 grade(t)
}
export function maxGrade(points){
 return Math.max(0,...runs({points}).map(({a,b,l})=>Math.atan2(Math.abs(a.grade-b.grade),l)*180/Math.PI))
}
