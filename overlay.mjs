import {openingGuide} from './roofs.mjs'
import {flat,xyz,outline,at,lerp,dist} from './paths.mjs'
import {pos,find} from './model.mjs'
export function draw(w){
 const {v,y,svg}=w,m=w.live??w.m,o=w.pending||w.tool==='Material'?null:w.live?find(m,w.id):w.sel
 if(!svg)return
 const project=(p,h=y)=>v.project(xyz(p,h))
 const gold='#ffd071'
 let html=''
 function path(pts,h,color,closed=false,weight=1,alpha=.85){
  if(!pts.length)return
  const coords=pts.map(p=>project(p,h).map(x=>x.toFixed(1)).join(','))
  html+='<polyline points="'+coords.join(' ')+(closed?' '+coords[0]:'')+'" fill="none" stroke="'+color+'" stroke-width="'+weight+'" opacity="'+alpha+'"/>'
 }
 const occupied=[]
 const edge=w.el?.querySelector('.kw-panel')?.getBoundingClientRect().right??48
 function tag(x,y,text,color){
  const width=Math.ceil(text.length*7.4)+16
  if(x<0||x>innerWidth||y<0||y>innerHeight)return
  const left=x+width+20<innerWidth?x+10:x-width-10
  for(const dy of [-27,6,-53,32,-79,58]){
   const top=y+dy
   if(top<3||top+22>innerHeight||left<edge+3||occupied.some(b=>Math.abs(b.y-top)<24&&left<b.right&&left+width>b.x))continue
   occupied.push({x:left,y:top,right:left+width})
   html+='<g transform="translate('+left+' '+top+')"><rect width="'+width+'" height="21" rx="4" fill="#17151df2" stroke="'+color+'" stroke-opacity=".65"/><text x="'+width/2+'" y="14.5" text-anchor="middle" font-size="12" font-weight="600" fill="#fff2dd">'+text+'</text></g>'
   break
  }
 }
 function dot([x,y],color,r=5,label=''){
  html+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="#141d27" stroke-width="1.5" fill="'+color+'"/>'
  if(label)tag(x,y,label,color)
 }
 if(!w.gridLayer||w.gridLayer.parentNode!==svg){
  w.gridLayer=document.createElementNS(svg.namespaceURI,'g')
  w.detailLayer=document.createElementNS(svg.namespaceURI,'g')
  svg.replaceChildren(w.gridLayer,w.detailLayer)
  w.gridKey=w.detailMarkup=null
 }
 if(!w.grid){
  if(w.gridKey!=null)w.gridLayer.replaceChildren()
  w.gridKey=null
 }else{
  const {width,height}=w.bounds,a=m.origin.x,b=m.origin.z
  const west=a-width/2,east=a+width/2,south=b-height/2,north=b+height/2
  // Four projected corners identify the plane under perspective, including zoom.
  const corners=[{x:west,y:south},{x:east,y:south},{x:east,y:north},{x:west,y:north}]
  const gridKey=[width,height,a,b,y,innerWidth,innerHeight,...corners.flatMap(p=>project(p))].join(',')
  if(gridKey!==w.gridKey){
   // Bound guide work on oversized scenes and preserve the snap lattice.
   const step=5*Math.max(1,Math.ceil(Math.max(width,height)/2000))
   // Clip against the near viewport edge in world space. Projecting an
   // endpoint behind the camera would flip the segment across the horizon.
   const edge=(x,z)=>v.plane({clientX:x,clientY:z},y)
   const near=edge(0,innerHeight+2),right=edge(innerWidth,innerHeight+2),center=edge(innerWidth/2,innerHeight-2)
   const cross=p=>(p.x-near.x)*(right.z-near.z)-(p.y-near.z)*(right.x-near.x)
   const sign=near&&right&&center?Math.sign(cross(flat(center))):0
   function guide(u,t,alpha,border=false){
    if(sign){
     const du=sign*cross(u),dt=sign*cross(t)
     if(du<0&&dt<0)return
     if(du<0)u=lerp(u,t,du/(du-dt))
     else if(dt<0)t=lerp(u,t,du/(du-dt))
    }
    path([u,t],y,border?gold:'#9bd2df',false,border?1.5:1,alpha)
   }
   for(let i=0,x=Math.ceil(west/step)*step;x<=east&&i<402;i++,x+=step)guide({x,y:south},{x,y:north},x?.13:.4)
   for(let i=0,z=Math.ceil(south/step)*step;z<=north&&i<402;i++,z+=step)guide({x:west,y:z},{x:east,y:z},z?.13:.4)
   corners.forEach((p,i)=>guide(p,corners.at(i-1),.75,true))
   w.gridLayer.innerHTML=html;w.gridKey=gridKey;html=''
  }
 }
 for(const f of [...m.rooms,...m.zones,...m.portals]){
  if(w.category!=='Rooms'&&w.category!=='Zones'&&f!==o)continue
  const color=f.orphan?'#fd5959':f.kind==='Room'?'#6ce6d2':'#eb88e8',top=f.top??f.y+(f.height??f.rise)
  if(f.vertices){
   html+='<polygon points="'+f.vertices.map(p=>v.project(p).join(',')).join(' ')+'" stroke="'+color+'" fill="none" stroke-width="2"/>'
   continue
  }
  const open=f.kind==='Room'&&f.openTop===true&&!f.orphan
  path(f.points,f.y,color,f.closed,2);path(f.points,top,open?'#ffd16a':color,f.closed,open?3:1)
  for(const p of f.points){
   const a=project(p,f.y),b=project(p,top)
   html+='<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="'+color+'"/>'
  }
  dot(v.project(pos(f)),color,4,(open?'Courtyard ':f.kind==='Room'?'Room ':f.kind==='Portal'?'Link ':'Zone ')+String(f.group??f.id).replace(/[^a-z0-9]/gi,'').slice(0,5))
 }
 w.handles=[]
 if(w.multi?.length){
  const marked=new Set(w.multi)
  for(const a of [...m.objects,...m.fixtures,...m.rooms,...m.portals,...m.zones])if(marked.has(a.id)){
   if(a.points)path(a.points,a.y,gold,a.closed,2)
   else dot(v.project(pos(a)),gold,5)
  }
 }else if(o?.points||o?.mount){
  const c=pos(o),base=v.project(c)
  const quick=w.el?.querySelector('.kw-actions')
  if(quick&&o.mount){
   const [a,b]=({Table:[5,3],Chair:[1.8,1.8],Bed:[4,7],Chest:[3,1.84],Shelf:[4,1.4]})[o.asset]??[3,3]
   const h=o.mount.heading??0,s=(o.mount.scale??1)/2,u=Math.cos(h)*s,r=Math.sin(h)*s
   path([[-a,-b],[a,-b],[a,b],[-a,b]].map(([i,j])=>({x:c.x+u*i-r*j,y:c.z+r*i+u*j})),c.y,gold,true,1.6)
  }
  if(o.points){
   path(o.points,o.y,gold,o.closed,2.5)
   for(const op of o.openings??[]){
    const [x,y]=project(at(openingGuide(o),op.distance),o.y)
    dot([x,y],'#f8af6e',6);w.handles.push({x,y,opening:op.id})
   }
   if(w.category==='Select'&&o.kind!=='Patch')for(const [i,p] of (o.knots??o.points).entries()){
    const [x,y]=project(w.drag?.index===i?w.cursor:p,o.y)
    dot([x,y],w.vertices?.includes(i)||i===w.vertex?'white':gold,5)
    w.handles.push({x,y,index:i})
    for(const key of ['in','out']){
     const d=o[key]?.[i]
     if(!d)continue
     const r={x:p.x+d.x,y:p.y+d.y},[u,z]=project(r,o.y)
     path([p,r],o.y,'#a2e8ff');dot([u,z],'#a2e8ff',4);w.handles.push({x:u,y:z,index:i,key})
    }
   }
  }
  dot(base,gold,5)
  if(w.category==='Select')for(const [axis,a,b,d,color] of [['X',5,0,0,'#fe7068'],['Z',0,0,5,'#66dcff'],['Y',0,5,0,'#75e88a'],['R',-4,0,0,gold],['S',-3,3,0,'#fff']]){
   const [x,y]=v.project({x:c.x+a,y:c.y+b,z:c.z+d})
   html+='<line x1="'+base[0]+'" y1="'+base[1]+'" x2="'+x+'" y2="'+y+'" stroke="'+color+'" stroke-width="2.5"/>'
   dot([x,y],color,6,axis);w.handles.push({axis,x,y})
  }
  if(quick){
   // Leave the entire projected transform gizmo and its labels clickable.
   let top=base[1],bottom=base[1]
   for(const h of w.handles){top=Math.min(top,h.y);bottom=Math.max(bottom,h.y)}
   const x=base[0],y=top>140?top-84:bottom+40
   quick.hidden=x<edge+75||x>innerWidth-(w.el.querySelector('.kw-docks')?.offsetWidth??0)-85||y<50||y>innerHeight-132
   quick.style.transform='translate('+Math.round(x-70)+'px,'+Math.round(y)+'px)'
  }
 }
 for(const f of w.pending??[]){
  path(f.points,f.y,gold,f.closed,4)
  for(const h of f.roof?.holes??[])path(h,f.y,gold,true,4)
 }
 if(w.category==='Terrain'){
  const layer=m.terrain?.layers?.find(l=>l.id===w.layer)
  if(layer?.tool==='Road'&&layer.graded){
   html+='<polyline points="'+layer.points.map(p=>project(p,p.grade).join(',')).join(' ')+'" stroke="'+gold+'" fill="none" stroke-width="2"/>'
   for(const p of layer.points)dot(project(p,p.grade),gold,4,p.grade+' ft')
  }else if(layer)path(layer.points,layer.height,gold,layer.closed,2)
  if(w.tool==='Samples')for(const p of w.samples){
   const h=m.terrain.samples?.[p.index]??0
   dot(project(p,h),gold,5,h.toFixed(2)+' ft')
  }
  if(w.tool==='Section'&&w.cliffCells.length){
   const t=m.terrain
   const step=Math.max(1,Math.ceil(w.cliffCells.length/500))
   for(let i=0;i<w.cliffCells.length;i+=step){
    const [a,b]=w.cliffCells[i].split(',').map(Number)
    const p={x:t.west+a+.5,z:t.south+b+.5}
    dot(v.project({...p,y:w.api.terrainHeight(t,p)}),gold,3)
   }
  }
  if(w.paint)path(w.paint.points,y,gold,false,3)
  if(w.cursor&&['Raise','Lower','Smooth','Level'].includes(w.tool)){
   path(Array.from({length:48},(_,i)=>({x:w.cursor.x+w.brush*Math.cos(i*Math.PI/24),y:w.cursor.y+w.brush*Math.sin(i*Math.PI/24)})),y,'#70eed9',true,2)
  }
 }
 if(w.railStart)dot(project(w.railStart.point),gold,6,'Rail start')
 if(w.cursor){
  const pts=w.pts.concat(w.cursor),last=w.pts.at(-1)
  if(last&&w.tool==='Divide')path([last,w.cursor],y,'#70eed9',false,3)
  else if(last&&w.tool==='Portal'&&w.polygon)html+='<polyline points="'+pts.map(p=>project(p,p.elevation??y).join(',')).join(' ')+'" stroke="#70eed9" fill="none" stroke-width="2"/>'
  else if(last)path(outline(w.mode,pts),y,'#70eed9',w.mode!=='Path',2.5)
  for(const p of w.pts)dot(project(p),'#70eed9',5,w.tool==='Road'?p.grade+' ft':'')
  if(w.ghostPoint)tag(...v.project(w.ghostPoint),'Y '+Number(w.ghostPoint.y.toFixed(2))+' ft',gold)
  else dot(project(w.cursor),'white',3,last?dist(last,w.cursor).toFixed(1)+' ft':'X '+w.cursor.x.toFixed(1)+'  Z '+w.cursor.y.toFixed(1))
 }
 if(w.detailMarkup!==html){w.detailLayer.innerHTML=html;w.detailMarkup=html}
}
