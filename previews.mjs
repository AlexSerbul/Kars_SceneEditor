import {fitted} from './catalog.mjs'
import {catalog} from './core-index.mjs'
// Original small isometric catalog illustrations. Placement uses the live Support ghost.
export function thumbnail(name,arch=false){
 const item=catalog.get(fitted.get(name)??name)
 if(item){
  const env=name.startsWith('kars-strahd-environments:')
  const path=foundry.utils.getRoute((env?'modules/kars-strahd-environments/thumbs/':'modules/kars-scene-editor/Core/thumbs/')+item.file.split('/').pop().replace('.glb','.png'))
  return '<img loading="lazy" style="width:100%;max-height:110px;object-fit:contain" alt="" src="'+path+'">'
 }
 const wood=['#e4aa6e','#995934','#6d3e2c'],stone=['#d3c6b2','#958a7c','#665e59'],iron=['#99989c','#545261','#373441']
 const point=(x,y,h)=>[50+(x-y)*.83,57+(x+y)*.38-h]
 let art='<ellipse cx="50" cy="61" rx="34" ry="11" fill="#06050a" opacity=".4"/>'
 const face=(points,c)=>{art+='<polygon points="'+points.map(p=>p.join(',')).join(' ')+'" fill="'+c+'" stroke="#291d1f" stroke-width=".7" stroke-linejoin="round"/>'}
 function block(x,y,z,w,d,h,[a,b,c]=wood){
  const top=[point(x,y,z+h),point(x+w,y,z+h),point(x+w,y+d,z+h),point(x,y+d,z+h)]
  const u=point(x,y+d,z),v=point(x+w,y+d,z),r=point(x+w,y,z)
  face([top[2],top[1],r,v],c);face([top[3],top[2],v,u],b);face(top,a)
 }
 const legs=(w,d,h)=>{for(const i of [-w,w-4])for(const j of [-d,d-4])block(i,j,0,4,4,h)}
 if(name==='Dining set'){
  for(const x of [-12,9])block(x,-25,0,10,10,28)
  legs(20,12,20);for(let i=-2;i<=2;i++)block(-23,i*6-3,20,46,6,4)
  for(const x of [-12,9]){block(x,16,0,10,10,13);block(x,24,13,10,2,13)}
 }else if(name==='Light'){
  art+='<circle cx="50" cy="28" r="25" fill="#fc931f" opacity=".14"/><path d="M50 39Q33 34 49 8 Q50 19 56 15 Q70 33 50 39" fill="#ff9831"/><path d="M50 37Q40 32 53 20Q61 35 50 37" fill="#ffef9a"/>'
 }else if(name==='Railing'){
  for(let x=-24;x<=24;x+=8)block(x,-1,0,3,3,25)
  block(-26,-2,25,55,5,4)
 }else{
  const size=name==='Big doorway'?23:16
  if(name==='Single door')for(let x=-16;x<16;x+=5)block(x,0,0,5,3,36)
  for(const x of [-size-4,size])block(x,-3,0,5,6,36,stone)
  if(arch)art+='<path d="M'+point(-size-2,0,36)+' q0 -21 '+(2*size+5)*.83+' '+(2*size+5)*.38+'" stroke="#c6b6a2" stroke-width="6" fill="none"/>'
  else block(-size-5,-4,36,2*size+10,8,5,stone)
  if(name==='Window'){block(-size-3,-4,5,size*2+6,8,4,stone);block(-1,0,9,2,2,27,iron)}
 }
 return '<svg viewBox="0 0 100 80" aria-hidden="true">'+art+'</svg>'
}
