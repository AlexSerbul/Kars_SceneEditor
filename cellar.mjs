import {uid,check,dist,runs,contains,nearest} from './paths.mjs'
import {undergroundAt,updateFloors} from './spaces.mjs'

// The first two edges define local dimensions, even on a rotated plan.
export function cellarFrame(o){
 if(o?.kind!=='Floor'||o.y!==0||o.points.length!==4||!o.closed||o.cuts?.length)return
 const [a,b,c,d]=o.points,w=dist(a,b),h=dist(a,d)
 if(Math.min(w,h)<.01||Math.hypot(c.x-b.x-d.x+a.x,c.y-b.y-d.y+a.y)>.001)return
 const u={x:(b.x-a.x)/w,y:(b.y-a.y)/w},v={x:(d.x-a.x)/h,y:(d.y-a.y)/h}
 if(Math.abs(u.x*v.x+u.y*v.y)>.00001)return
 const at=(x,y)=>({x:a.x+x*u.x+y*v.x,y:a.y+x*u.y+y*v.y})
 return {w,h,at}
}
export function cellarOptions(o){
 const f=cellarFrame(o)
 if(!f)return
 return {width:+f.w.toFixed(4),length:+f.h.toFixed(4),x:0,z:0,depth:10,side:f.w>f.h?'south':'east'}
}
function overlaps(a,b){
 const ring=poly=>({closed:true,points:poly})
 const inside=(poly,p)=>contains(poly,p)||nearest(ring(poly),p).gap<.001
 if(a.some(p=>inside(b,p))||b.some(p=>inside(a,p)))return true
 const orient=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
 return runs(ring(a)).some(e=>runs(ring(b)).some(f=>orient(e.a,e.b,f.a)*orient(e.a,e.b,f.b)<0&&orient(f.a,f.b,e.a)*orient(f.a,f.b,e.b)<0))
}
export function createCellar(m,id,{width,length,x,z,depth,side}){
 const floor=m.objects.find(o=>o.id===id),frame=cellarFrame(floor)
 check(frame,'Choose a rectangular ground floor without cuts.')
 check([width,length,x,z,depth].every(Number.isFinite)&&depth>=8&&depth<=30,'Use a cellar depth of 8–30 ft.')
 check(x>=0&&z>=0&&x+width<=frame.w+.0001&&z+length<=frame.h+.0001,'Keep the cellar inside the floor outline.')
 const along=['north','south'].includes(side)
 check(along||['east','west'].includes(side),'Choose a stair side.')
 const run=depth*1.5
 check((along?width:length)>=run+13&&(along?length:width)>=12,'Allow '+(run+13)+' ft along the stairs and 12 ft across. Change stair side or depth.')
 const y=-depth,pt=(i,j)=>frame.at(x+i,z+j)
 const points=[pt(0,0),pt(width,0),pt(width,length),pt(0,length)]
 const point=d=>along?pt(d,side==='south'?5:length-5):pt(side==='east'?width-5:5,d)
 const flight=[point(7+run),point(7)]
 // Keep the opening and upper approach clear of partitions. The stair
 // below the headroom cut may continue underneath a ground-floor wall.
 const rect=(a,b)=>along?[pt(a,pointSide-2.55),pt(b,pointSide-2.55),pt(b,pointSide+2.55),pt(a,pointSide+2.55)]:
  [pt(pointSide-2.55,a),pt(pointSide-2.55,b),pt(pointSide+2.55,b),pt(pointSide+2.55,a)]
 const pointSide=along?(side==='south'?5:length-5):(side==='east'?width-5:5)
 const headroom=rect(1,7+run*6.5/depth)
 check(depth-(floor.depth??.5)>=6.5,'Allow 6.5 ft of headroom beneath the floor.')

 for(const o of [...m.objects,...m.rooms]){
  if(o===floor||!o.points?.length)continue
  check(o.floorOwner!==id,'Use an uncut floor for the cellar.')
  if(o.kind==='Foundation'&&o.y>=0&&o.y-(o.depth??.5)<=0&&overlaps(points,o.points))check(false,'A foundation would cover this stair opening.')
  if(o.kind==='Stairs'&&o.stairs?.slab===id)check(false,'The floor already has a stair opening. Place the cellar manually.')
  if(o.y<0&&(o.top??(o.y+(o.rise??0)))>=y&&overlaps(points,o.points))check(false,'Clear existing underground construction first.')
  if(o.kind==='Wall'&&o.y===0)check(!runs(o).some(e=>overlaps(headroom,[e.a,e.b])),'Keep walls clear of the stairs and upper landing.')
 }
 check(!m.objects.some(o=>o.y>y&&o.y<0&&['Floor','Foundation'].includes(o.kind)),'Avoid crossing another level. Match its depth.')
 check(!(m.objects.some(o=>o.y===y&&['Floor','Foundation'].includes(o.kind))&&!undergroundAt(m,y)),'This elevation is already an open-air level.')
 for(const f of m.fixtures){
  const p=f.mount?.center
  if(!p||p.y<y||p.y>.5)continue
  const q={x:p.x,y:p.z}
  if(p.y<-.5?contains(points,q):contains(headroom,q)||nearest({points:headroom,closed:true},q).gap<.2)check(false,'Move props away from the cellar or stairs first.')
 }
 const base={id:uid(),kind:'Floor',name:'Cellar floor',points,closed:true,y,surface:'flagstone',depth:.4}
 const wall={id:uid(),kind:'Wall',name:'Cellar walls',points:structuredClone(points),closed:true,y,rise:depth-Math.max(.04,floor.depth??.5),openings:[],sections:points.map(()=>({id:uid(),front:'stone',back:'stone'}))}
 const stair={kind:'Stairs',id:uid(),name:'Cellar stairs',authored:true,stairStyle:'stone',filled:true,width:5,points:flight,y,rise:depth,closed:false}
 const rid=uid()
 m.rooms.push({id:rid,kind:'Room',group:rid,name:'Cellar',points:structuredClone(points),closed:true,y,top:0})
 m.objects.push(base,wall,stair)
 updateFloors(m,undergroundAt(m,y)?null:y)
 return base.id
}
