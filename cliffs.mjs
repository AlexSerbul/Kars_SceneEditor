import {check,uid} from './paths.mjs'
export const stone={profile:.25,bandScale:2,bandAngle:0,shade:0}
export function rock({profile,bandScale,bandAngle,shade}){
 check(profile>=0&&profile<=.45,'Use a cliff inset from 0 to 0.45')
 check(bandScale>=.1&&bandScale<=200,'Use a band scale from 0.1 to 200 ft')
 check(Number.isFinite(bandAngle)&&[0,1,2].includes(shade),'Check the band angle and rock shade')
 return {profile,bandScale,bandAngle:bandAngle%360,shade}
}
const key=(x,z)=>x+','+z
// Use Support's steepness query for untouched cells. Respect existing
// section boundaries when two manually painted regions touch.
export function section(t,p,api){
 const x=Math.floor(p.x-t.west),z=Math.floor(p.y-t.south)
 const faces=new Map((t.faces??[]).map(f=>[f.cell,f]))
 const seed=faces.get(key(x,z))
 const queue=[[x,z]],visited=new Set(),cells=[]
 for(let i=0;i<queue.length;i++){
  const [a,b]=queue[i],id=key(a,b)
  if(a<0||b<0||a>=t.w||b>=t.h||visited.has(id))continue
  visited.add(id)
  const rule=faces.get(id)
  if(rule?.section!==seed?.section)continue
  if(rule?rule.mode!=='Cliff':t.autoCliff===false||api.slope(t,t.west+a,t.south+b)<(t.cliffLimit??61))continue
  cells.push(id)
  queue.push([a+1,b],[a-1,b],[a,b+1],[a,b-1])
 }
 check(cells.length,'Pick a cliff or paint one with Cliff first')
 return {cells,style:rock({...stone,...seed})}
}
export function applySection(t,cells,style,mode='Cliff'){
 check(cells.length,'Pick a cliff section')
 const selected=new Set(cells),section=uid()
 t.faces=(t.faces??[]).filter(f=>!selected.has(f.cell))
 if(mode==='Auto')return
 const settings=rock(style)
 for(const cell of selected)t.faces.push({cell,section,mode,...settings})
}
export function splitSection(t,cells,style){
 check(cells.length>1,'Choose a section with multiple cells')
 const list=cells.map(c=>c.split(',').map(Number))
 const span=i=>list.reduce(([lo,hi],a)=>[Math.min(lo,a[i]),Math.max(hi,a[i])],[Infinity,-Infinity])
 const [w,e]=span(0),[s,n]=span(1),axis=e-w>=n-s?0:1
 const order=list.sort((a,b)=>a[axis]-b[axis]||a[1-axis]-b[1-axis]).map(a=>a.join(','))
 const mid=Math.floor(order.length/2)
 applySection(t,order.slice(0,mid),style);applySection(t,order.slice(mid),style)
}
