import {catalog as dimensions} from './core-index.mjs'
import {railGuide,railPoint} from './rail-placement.mjs'
import {curve} from './roads.mjs'
import {openingGuide} from './roofs.mjs'
import {flat,xyz,outline,at,lerp,dist} from './paths.mjs'
import {pos,find} from './model.mjs'
// Local footprints for the lightweight projected overlay on earlier Support versions.
const footprints=new Map([["Spindle chair",[1.72,1.732]],["Wool blanket bed",[3.8,6.692]],["Scholars bookcase",[3.65,1.25]],["Paneled cupboard",[3.65,1.477]],["Dowry chest",[3.07,1.875]],["Hearth rug",[4.5,6.48]],["Terracotta jar",[1.6,1.6]],["Beeswax candles",[0.634,0.503]],["Open hearth",[5.36,2.6]],["Potted aloe",[1.672,1.65]],["Writing desk",[3.7,1.9989999999999999]],["Ledger stack",[1.0,1.26]],["Trestle table",[6.6,3.085]],["Long bench",[5.65,1.385]],["Bar stool",[1.675,1.579]],["Taproom counter",[8.3,2.897]],["Ale barrel",[2.28,2.28]],["Brewers keg rack",[4.48,2.466]],["Pewter tankard",[0.898,0.64]],["Stew bowl",[1.368,1.12]],["Bread platter",[1.78,1.78]],["Wine flight",[1.202,0.652]],["Gilded mug sign",[2.56,0.394]],["Candle chandelier",[3.224,3.22]],["Royal standard",[3.94,0.335]],["High throne",[3.41,2.78]],["Pike stand",[4.37,1.109]],["Garrison shield",[2.866,0.671]],["Straw pell",[4.4,1.598]],["Archery target",[3.46,2.168]],["Court column",[2.47,2.47]],["Beacon brazier",[2.12,2.06]],["Sword rack",[3.6,1.0]],["War council map",[5.6000000000000005,3.445]],["Cavalry barrier",[6.46,2.178]],["Crested helm",[1.22,1.481]],["Prison shackles",[2.65,0.571]],["Public stocks",[5.31,2.21]],["Cell grille",[5.64,0.92]],["Gate lever",[1.8840000000000001,1.35]],["Rope winch",[5.22,1.38]],["Spike plate",[3.5500000000000003,3.5500000000000003]],["Sealed sarcophagus",[3.29,6.950000000000001]],["Gibbet cage",[2.16,2.146]],["Drain grate",[3.5,3.5]],["Torch bracket",[0.88,1.263]],["Votive altar",[5.11,2.7]],["Scattered bones",[3.22,3.058]],["Dripstone teeth",[2.885,2.903]],["Ceiling fangs",[2.488,2.849]],["Flowstone pillar",[4.8,4.8]],["Glacier quartz",[3.34,3.346]],["Gold vein",[3.622,3.4159999999999995]],["Mooncap colony",[3.165,3.589]],["Shelf fungus",[2.646,1.535]],["Shale stack",[4.479,2.846]],["Scree fan",[4.356,2.036]],["Limestone arch",[10.06,3.651]],["Spider egg clutch",[2.789,2.83]],["Lichen roots",[2.147,2.1]],["Old oak",[16.008,14.708]],["Mountain fir",[9.103,8.469]],["Birch pair",[9.326,6.112]],["Lightning snag",[7.623,5.552]],["Cut stump",[3.6040000000000005,3.672]],["Mossy deadfall",[6.08,1.654]],["Berry thicket",[5.12,4.209]],["Sword fern",[3.8119999999999994,3.8139999999999996]],["Meadow tuft",[2.905,2.17]],["Scarlet caps",[2.346,1.984]],["Mossback boulder",[6.0920000000000005,4.655]],["Autumn litter",[3.7020000000000004,2.628]],["Scout tent",[9.216,9.682]],["Open bedroll",[2.56,6.19]],["Cold firepit",[4.095,3.969]],["Burning firepit",[4.049,3.9689999999999994]],["Tripod cauldron",[3.648,4.184]],["Log seat",[5.1,1.62]],["Trail pack",[2.44,1.3799999999999997]],["Guy line stakes",[4.713,0.203]],["Caravan trunk",[2.936,1.655]],["Storm lantern",[0.94,0.894]],["Provision sacks",[3.374,3.055]],["Kindling bundle",[2.85,1.474]],["Broadleaf oak · Small",[11.000000000000002,10.34]],["Broadleaf oak · Medium",[19.0,17.86]],["Broadleaf oak · Large",[29.999999999999996,28.2]],["Silver fir · Small",[7.3999999999999995,6.956]],["Silver fir · Medium",[13.0,12.219999999999999]],["Silver fir · Large",[18.0,16.919999999999998]],["River birch · Small",[7.2,6.768]],["River birch · Medium",[12.0,11.28]],["River birch · Large",[16.0,15.04]],["Copper maple · Small",[10.0,9.399999999999999]],["Copper maple · Medium",[18.0,16.919999999999998]],["Copper maple · Large",[25.0,23.5]],["Square column",[2.5,2.5]],["Inn armchair",[2.200000047683716,2.0999999046325684]],["Apothecary drawers",[4.0,2.35]],["Round pedestal table",[3.4,3.4]],["Scarlet hall runner",[3.0,8.0]],["Ring toss rack",[3.3153613792007666,0.523]],["Bar corner block",[2.26,2.26]],["Serving island",[6.0,2.26]],["Cobalt pitcher",[1.2455,1.033423586912733]],["Goblet service",[1.48,1.48]],["Seasoning cruet",[1.0,0.51]],["Dice tray",[1.6,1.25]],["Supper plates",[1.02,1.02]],["Cheese board",[2.1,1.24]],["Draughts board",[2.6,1.9]],["Orchard platter",[1.72,1.72]],["Velvet settee",[5.01,2.25]],["Footstool",[2.01,1.59]],["Washstand",[3.6,1.991]],["Hat tree",[1.7452649667303883,1.5485095719678417]],["Privacy screen",[4.680000000000001,1.0]],["Vanity mirror",[2.3,0.22]],["Key cabinet",[3.08,0.5149999982118607]],["Oak cradle",[3.08,2.1]],["Bath tub",[3.8404000000000003,3.8404000000000003]],["Spinning wheel",[3.700000047683716,1.340000033378601]],["Weaving loom",[3.85,2.0]],["Laundry hamper",[1.22,1.22]],["Thread spools",[2.1,1.36]],["Bedside cubby",[2.0,2.11]],["China hutch",[3.88,1.27]],["Shipping crate",[3.0,2.24]],["Carry crate",[2.6,1.67]],["Carrot bin",[3.0,2.0]],["Cabbage bin",[3.0,2.0]],["Striped market stall",[7.2,3.879636288262362]],["Merchants handcart",[7.5028559773898875,3.74]],["Spare wagon wheel",[2.2560000000000002,0.28]],["Balance scales",[2.84,1.08]],["Coin piles",[1.7973354503650407,1.1836192562651275]],["Rose vase",[1.0665908599241005,1.2255460366331654]],["Silk bolts",[1.3599999999999999,1.33]],["Stacked leather hides",[1.6983371750047307,1.76]],["Apricot tray",[2.4000000953674316,1.409999966621399]],["Ground spice dishes",[1.88,1.0]],["Price board",[3.0,1.74]],["Blacksmith anvil",[3.402691292278093,2.216]],["Grinding stone",[2.48,2.48]],["Joiners workbench",[6.1,3.677318673559185]],["Hammer rail",[3.6,0.41500000000000004]],["Sawhorse",[3.4,1.8439299183426552]],["Workshop ladder",[1.99,0.22]],["Hemp coil",[1.5799999999999998,1.5799999999999998]],["Sawn timber",[6.099999904632568,1.7]],["Iron ingots",[1.5,1.56]],["Brick stack",[3.62,0.68]],["Coal scuttle",[2.28,2.28]],["Forge bellows",[3.56,1.98]],["Potters wheel",[2.08,2.08]],["Hand pump",[3.1790137947355044,2.0999999046325684]],["Pigment tray",[2.4000000953674316,1.7999999523162842]],["Temple font",[2.7600000000000002,2.7600000000000002]],["Chapel pew",[5.619999994635582,1.7899999618530273]],["Scripture lectern",[2.4100000858306885,1.7999999523162842]],["Crystal obelisk",[3.2,2.7712812921102037]],["Sun headstone",[2.9000000953674316,1.1399999856948853]],["Funerary urn",[2.24,2.24]],["Compass inlay",[2.53,2.53]],["Eye tapestry",[2.76,0.21635382907247958]],["Suspended censer",[1.24,1.2089106111054613]],["Chapel bell",[2.36,2.36]],["Dungeon capstan",[3.0,2.0]],["Spiked barricade",[4.280000001192093,1.2100000381469727]],["Spring jaw trap",[2.28,2.04]],["Cellar hatch",[2.7100000381469727,2.7100000381469727]],["Pressure button",[2.119999885559082,0.46000000029802324]],["Hanging chain",[0.6145200378796178,0.6145200378796178]],["Mine sled",[6.21,2.4]],["Ore skip",[3.54973225435298,2.13]],["Execution block",[1.64,1.64]],["Bullion case",[1.79,1.57]],["Covered well",[4.699999999999999,4.0]],["Crossroads sign",[4.510000104904175,0.6095000071525574]],["Milestone",[1.6699999570846558,1.0800000429153442]],["Notice board",[4.690000002384186,0.32500000119209294]],["Paddock fence",[5.0,0.3]],["Picket fence",[5.0,0.345]],["Garden parapet",[5.0,1.41]],["Horse trough",[5.0,1.6399999856948853]],["Hay bale",[3.4467347148740806,2.05]],["Bee skep",[3.12,3.12]],["Celestial globe",[3.61,2.271]],["Armillary sphere",[1.868,1.8396208826268048]],["Hourglass",[1.02,1.02]],["Sealed scrolls",[1.4656349593281242,1.7496598549333278]],["Quill and inkwell",[0.9369613429844714,0.54]],["Reagent vials",[2.72,0.91]],["Mortar and pestle",[1.3257236940134272,1.150414936374552]],["Tripod telescope",[3.680393436481347,1.8575347382760203]],["Survey parchment",[2.5160500157831738,1.64]],["Scrying orb",[1.4283838822439605,1.4283838822439605]],["Hazel bush",[5.4,4.3]],["Low juniper",[4.7,3.3000000000000003]],["Wild rose bush",[3.9,3.3]],["Amber sumac",[4.1,3.5999999999999996]],["Boxwood hedge",[5.0,2.55]]])
const size=a=>({Table:[5,3],Chair:[1.8,1.8],Bed:[4,7],Chest:[3,1.84],Shelf:[4,1.4]})[a.legacyAsset]??footprints.get(a.asset)??dimensions.get(a.asset)?.physicalSizeFeetXYZ?.filter((_,i)=>i!==1)??[3,3]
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
 if(w.selection.length>1&&!w.pending){
  const marked=new Set(w.selection)
  for(const a of [...m.objects,...m.fixtures,...m.rooms,...m.portals,...m.zones])if(marked.has(a.id)){
   if(a.points){
    path(a.points,a.y,gold,a.closed,2.5)
    if(a.kind==='Wall'||a.roof)path(a.points,a.y+(a.rise??0),gold,a.closed,1.6)
   }else if(a.mount){
    const c=pos(a),s=a.mount.scale??1,r=a.mount.heading??0
    const [x,z]=size(a)
    path([[-x,-z],[x,-z],[x,z],[-x,z]].map(([u,v])=>({x:c.x+s*(u*Math.cos(r)-v*Math.sin(r))/2,y:c.z+s*(v*Math.cos(r)+u*Math.sin(r))/2})),c.y,gold,true,2.5)
   }
  }
 }else if(o?.rail&&w.category==='Select'){
  const guide=railGuide(w,o)
  if(guide){
   const index=Math.min(w.railIndex??0,o.rail.nodes.length-1)
   o.rail.nodes.forEach((d,i)=>dot(v.project(railPoint(guide,d,o.rail.side)),i===index?'#fff':gold,i===index?7:4,i===index?'Point '+(i+1):''))
  }
  const quick=w.el?.querySelector('.kw-actions')
  if(quick)quick.hidden=true
 }else if((o?.points||o?.mount)&&w.tool!=='Rail'){
  const c=pos(o),base=v.project(c)
  const quick=w.el?.querySelector('.kw-actions')
  if(quick&&o.mount){
   const [a,b]=size(o)
   const h=o.mount.heading??0,s=(o.mount.scale??1)/2,u=Math.cos(h)*s,r=Math.sin(h)*s
   path([[-a,-b],[a,-b],[a,b],[-a,b]].map(([i,j])=>({x:c.x+u*i-r*j,y:c.z+r*i+u*j})),c.y,gold,true,1.6)
  }
  if(o.points){
   path(o.points,o.y,gold,o.closed,2.5)
   for(const op of o.openings??[]){
    if(op.breach)continue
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
  if(w.tool==='Paint'&&m.terrain&&w.cursor){
   const projectSoil=p=>project(p,w.api.terrainHeight(m.terrain,xyz(p,0))??0)
   const ring=(radius,color)=>{
    const pts=Array.from({length:64},(_,i)=>projectSoil({x:w.cursor.x+radius*Math.cos(i*Math.PI/32),y:w.cursor.y+radius*Math.sin(i*Math.PI/32)}))
    html+='<polygon points="'+pts.map(p=>p.join(',')).join(' ')+'" stroke="'+color+'" stroke-width="1.6" fill="'+color+'" fill-opacity=".09"/>'
   }
   ring(w.brush,w.paintKey==='erase'?'#ffab95':'#abe0ad')
   if(w.paintSoftness>0&&w.paintSoftness<100)ring(w.brush*(1-w.paintSoftness/100),gold)
   if(w.paint)html+='<polyline points="'+w.paint.points.map(p=>projectSoil(p).join(',')).join(' ')+'" fill="none" stroke="'+gold+'" stroke-width="3"/>'
  }else if(w.paint)path(w.paint.points,y,gold,false,3)
  if(w.cursor&&['Raise','Lower','Smooth','Level'].includes(w.tool)){
   path(Array.from({length:48},(_,i)=>({x:w.cursor.x+w.brush*Math.cos(i*Math.PI/24),y:w.cursor.y+w.brush*Math.sin(i*Math.PI/24)})),y,'#70eed9',true,2)
  }
 }
 if(w.railStart)dot(v.project(w.railStart.point),gold,6,'Rail start')
 if(w.railHover){
  const h=w.railHover
  const name=h.g.flight?(h.side===1?'Left stair rail':'Right stair rail'):h.g.host===h.g.source?'Floor edge':'Opening'
  dot(v.project(h.point),'#70eed9',6,name+(w.railStart?' · '+Math.abs(w.railStart.distance-h.distance).toFixed(2)+' ft':''))
 }
 if(w.category==='Roads'&&m.terrain&&!w.pending){
  const pts=w.pts.slice()
  if(w.cursor&&w.tool==='Draw'&&!w.roadGrab&&(!pts.length||dist(pts.at(-1),w.cursor)>.1))pts.push(w.cursor)
  const line=curve(pts,m.terrain),width=Math.min(50,Math.max(1,w.roadWidth))/2
  const screen=p=>project(p,w.api.terrainHeight(m.terrain,xyz(p,0))??0)
  const side=sign=>line.map((p,i)=>{
   const a=line[i-1]??p,b=line[i+1]??p,k=width*sign/(dist(a,b)||1)
   return screen({x:p.x+(b.y-a.y)*k,y:p.y-(b.x-a.x)*k}).join(',')
  })
  if(line.length>1)html+='<polygon points="'+side(1).concat(side(-1).reverse()).join(' ')+'" stroke="#ffda93" fill="#ffcc77" fill-opacity=".22" stroke-width="2"/>'
  for(const [i,p] of w.pts.entries())dot(screen(p),w.roadNode===i?'white':gold,6)
  if(w.cursor)dot(screen(w.cursor),'#70eed9',5,w.roadSnap||'')
 }else if(w.cursor&&w.category!=='Roads'&&w.tool!=='Rail'&&w.tool!=='Paint'){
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
