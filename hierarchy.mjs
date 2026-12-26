import {check,uid,contains} from './paths.mjs'
import {floorBases} from './spaces.mjs'

// Manual groups affect Workshop cutaways only. Play uses physical elevations.
const level=y=>'level:'+y
const title=y=>y===0?'Ground floor':(y>0?'+':'')+y+' ft'
const records=m=>[...m.objects,...m.fixtures,...m.rooms,...m.zones,...m.portals].filter(o=>o.points||o.mount)
const data=m=>m.buildHierarchy??={version:1,floors:[],pins:[],order:[],items:[]}
function ordered(list,order){
 const rank=new Map(order?.map((id,i)=>[id,i]))
 return list.sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity))
}
export function hierarchy(m){
 const rows=floorBases(m).reverse(),h=m.buildHierarchy
 const byId=new Map(rows.map(y=>[level(y),{id:level(y),y,name:title(y)}]))
 for(const f of h?.floors??[])byId.set(f.id,f)
 const pins=new Map(h?.pins??[])
 const physical=y=>rows.find(d=>d<=y)??rows.at(-1)
 const of=o=>byId.get(pins.get(o.id))??byId.get(level(physical(o.mount?.center.y??o.y)))
 return {rows:ordered([...byId.values()].sort((a,b)=>b.y-a.y),h?.order),byId,pins,physical,of,
  items:ordered(records(m),h?.items)}
}
export function saveFloor(m,id,name,y){
 const tree=hierarchy(m),prior=tree.byId.get(id)
 name=name.trim()
 check(name&&name.length<=64,'Enter a floor name up to 64 characters')
 check(Number.isFinite(y),'Enter an elevation in feet')
 check(!tree.rows.some(f=>f.id!==id&&f.name.toLowerCase()===name.toLowerCase()),'Choose a different floor name')
 const h=data(m)
 const row={id:id??uid(),name,y:prior&&!prior.custom?prior.y:y,custom:prior?.custom??!prior}
 h.floors=h.floors.filter(f=>f.id!==id).concat(row)
 if(!prior&&h.order.length)h.order.unshift(row.id)
 return row.id
}
export function ungroup(m,id){
 const h=data(m)
 check(h.floors.some(f=>f.id===id&&f.custom),'Only manual floors can be removed')
 h.floors=h.floors.filter(f=>f.id!==id)
 h.order=h.order.filter(i=>i!==id)
 h.pins=h.pins.filter(([,target])=>target!==id)
}
export function assign(m,ids,target){
 const tree=hierarchy(m),row=tree.byId.get(target),h=data(m)
 check(row||target==='auto','Choose a floor')
 if(row&&!h.floors.some(f=>f.id===target))h.floors.push({...row,custom:false})
 const keys=new Set(ids)
 h.pins=h.pins.filter(([id])=>!keys.has(id))
 if(row)for(const o of tree.items)if(keys.has(o.id))h.pins.push([o.id,target])
}
export function reorder(m,id,step,item=false){
 const tree=hierarchy(m),h=data(m)
 const owner=item&&tree.of(tree.items.find(a=>a.id===id)).id
 const rows=item?tree.items.filter(o=>tree.of(o).id===owner):tree.rows
 const i=rows.findIndex(a=>a.id===id)
 check(i>=0&&rows[i+step],'Already at the end')
 ;[rows[i],rows[i+step]]=[rows[i+step],rows[i]]
 if(!item)h.order=rows.map(f=>f.id)
 else{
  const set=new Set(rows.map(o=>o.id))
  let cursor=0
  h.items=tree.items.map(o=>set.has(o.id)?rows[cursor++].id:o.id)
 }
}
export function prune(m){
 const h=m.buildHierarchy
 if(!h)return
 const keys=new Set(records(m).map(a=>a.id))
 h.pins=h.pins.filter(([id])=>keys.has(id))
 h.items=h.items.filter(id=>keys.has(id))
}

// Cut only on explicit request. A tall wall on its own may be an atrium.
function validateStory(m,id,y){
 const w=m.objects.find(o=>o.id===id)
 check(w?.kind==='Wall'&&w.closed,'Select a closed wall loop')
 const top=w.y+w.rise
 check(Number.isFinite(y)&&y-w.y>=1&&top-y>=1,'Leave at least 1 ft of wall above and below the new floor')
 const h=y-w.y
 check(!(w.openings??[]).some(op=>(op.window?3:0)+op.height>h-.5+.0001),'The slab would cut an opening. Raise the floor or lower the opening.')
 const C=globalThis.ClipperLib
 const path=o=>o.points.map(p=>({X:Math.round(p.x*10000),Y:Math.round(p.y*10000)}))
 for(const a of m.objects){
  if(!['Floor','Foundation'].includes(a.kind)||a.y<=y-.5||a.y-(a.depth??.5)>=y)continue
  const clip=new C.Clipper(),out=[]
  clip.AddPath(path(w),C.PolyType.ptSubject,true)
  clip.AddPath(path(a),C.PolyType.ptClip,true)
  clip.Execute(C.ClipType.ctIntersection,out)
  check(!out.length,'There is already a slab here. Select the existing floor instead.')
 }
 const hosts=m.fixtures.filter(f=>f.host===id)
 check(hosts.every(f=>f.mount&&!f.rail),'Detach railing or unsupported mounts before splitting')
 for(const a of m.objects)if(a.stairs?.stops?.some(p=>p.y>=y-.5&&p.y<=y&&contains(w.points,{x:p.x,y:p.z})))check(false,'This stair needs an opening. Draw the upper floor and stair cut manually.')
 return {w,top,h,hosts}
}
export function suggestion(m,y){
 for(const a of m.objects){
  if(a.kind!=='Wall'||!a.closed||a.rise<16||a.y!==y)continue
  try{validateStory(m,a.id,y+10);return a}catch{}
 }
}
export function upperStory(m,id,y,surface='plank'){
 const {w,top,h,hosts}=validateStory(m,id,y)
 const upper=structuredClone(w)
 Object.assign(upper,{id:uid(),y,rise:top-y,openings:[],name:(w.name||'Wall')+' · upper'})
 for(const section of upper.sections??[])section.id=uid()
 const deck={id:uid(),kind:'Floor',name:'Upper floor',closed:true,y,depth:.5,surface,points:structuredClone(w.points)}
 for(const k of ['knots','bends','in','out'])if(w[k])deck[k]=structuredClone(w[k])
 for(const f of hosts){
  if(f.mount.center.y>=y)f.host=upper.id
 }
 w.rise=h
 m.objects.push(deck,upper)
 return deck.id
}
