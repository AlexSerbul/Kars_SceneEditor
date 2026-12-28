import {zones} from './zones.mjs'
import {uid} from './paths.mjs'

const defaults={house:0xd0b58a,stone:0x998674,log:0x955331,plank:0x976140,flagstone:0x838179,tile:0xbd6941,pantile:0xb45937,slate:0x4f5d6d,cedar:0x8c6847,thatch:0xb88644,copper:0x528072,grass:0x717d40,earth:0x926f4d,gravel:0x80705f,heath:0x685f43,shale:0x5b575f}
const hex=n=>'#'+n.toString(16).padStart(6,'0')
const clamp=n=>Math.min(1,Math.max(n,0))
function hsv(n){
 const [r,g,b]=[16,8,0].map(i=>((n>>i)&255)/255)
 const v=Math.max(r,g,b),d=v-Math.min(r,g,b)
 return [d?((v===r?(g-b)/d:v===g?(b-r)/d+2:(r-g)/d+4)+6)%6*60:0,v?d/v:0,v]
}
function rgb(h,s,v){
 const value=n=>{const k=(n+h/60)%6;return Math.round(255*v*(1-s*clamp(Math.min(k,4-k))))}
 return value(5)*65536+value(3)*256+value(1)
}
function assign(target,key,value){
 if(value==null)delete target[key]
 else target[key]=value
}
export function channels(o,ground=false){
 const list=[]
 function add(name,target,key,base,write,group=''){
  list.push({name,group,base,value:target?.[key],apply:(a,c)=>write(a,key,c)})
 }
 const direct=(a,k,c)=>assign(a,k,c)
 function parts(source,entries,get,group){
  for(const [key,label,base] of entries)add(label,source.colors,key,base,(a,k,c)=>{
   const node=get(a)
   assign(node.colors??={},k,c)
   if(!Object.keys(node.colors).length)delete node.colors
  },group)
 }
 if(ground)add('Ground',o,'surfaceColor',defaults[o.surface]??defaults.grass,direct)
 else if(o.asset){
  parts(o,zones.get(o.asset)??[],a=>a,'')
  if(o.asset==='Open hearth'&&o.chimney)add('Chimney',o.chimney,'color',0x937f6b,(a,k,c)=>direct(a.chimney,k,c))
 }
 else if(['Floor','Foundation'].includes(o.kind)){
  if(o.surface||o.tint==null)add('Floor',o,'surfaceColor',defaults[o.surface]??defaults.plank,direct)
  else add('Solid finish',o,'tint',0x9b6b4c,direct)
 }else if(o.kind==='Wall'){
  const n=(o.knots??o.points).length-(o.closed?0:1)
  for(let i=0;i<n;i++){
   const section=o.sections?.[i]
   for(const side of ['front','back'])for(const part of ['Color','TrimColor']){
    const style=section?.[side]??'house'
    const base=part==='Color'?defaults[style]:style==='stone'?0xaa987d:0x73442a
    add((side==='front'?'Front':'Back')+(part==='Color'?' face':' trim'),section,side+part,base,(a,k,c)=>{
     a.sections??=Array.from({length:n},()=>({id:uid()}))
     assign(a.sections[i],k,c)
    },'Section '+(i+1))
   }
  }
 }else if(o.roof){
  const roof=(a,k,c)=>direct(a.roof,k,c)
  add('Covering',o.roof,'surfaceColor',defaults[o.roof.surface]??defaults.pantile,roof)
  add('Roof trim',o.roof,'trimColor',0x73442a,roof)
  if(o.openings?.some(op=>op.window))add('Gable glass',o.roof,'glassColor',0x8cbfc1,roof)
  if(!o.roof.cone&&o.kind!=='Flat')add('Gable',o.roof,'gableColor',defaults.house,roof)
 }
 for(const [i,op] of (o.openings??[]).entries()){
  const entries=o.roof?[]:[['frame','Surround',0x73442a]]
  if(op.window&&!o.roof)entries.push(['glass','Glass',0x8cbfc1])
  else if(!op.window&&op.leaf)entries.push(['door','Boards',0x915a31],['hardware','Ironwork',0x3c342d])
  parts(op,entries,a=>a.openings.find(s=>s.id===op.id),(op.window?'Window ':'Doorway ')+(i+1))
 }
 return list
}

export function colorButton(w,btn,o,ground=false){
 if(!w.v.materialColors||!o)return ''
 if(!ground&&!zones.has(o.asset)&&!o.roof&&!['Wall','Floor','Foundation'].includes(o.kind))return ''
 return btn('<i class="fa-solid fa-palette"></i>Material colors',()=>wheel(w,o,ground))
}

function wheel(w,o,ground){
 const items=channels(o,ground),draft=items.map(e=>e.value)
 const dialog=document.createElement('dialog')
 dialog.className='kw-colors';dialog.setAttribute('aria-label','Material colors')
 dialog.innerHTML=`<header>Material colors<button aria-label="Close" type="button">×</button></header>
 <div class="kw-color-body"><aside aria-label="Material channels"></aside>
 <section>
 <div class="kw-disc"><b></b></div>
 <div class="kw-swatch"><i></i><input aria-label="Hex color" maxlength="7" pattern="#[a-fA-F0-9]{6}"></div>
 ${['Hue','Saturation','Value'].map((l,i)=>'<label>'+l+'<input type="range" max="'+(i?100:359)+'" aria-label="'+l+'"><output></output></label>').join('')}
 <div class="kw-paints"></div></section></div>
 <div class="kw-wheel-actions"><button>Reset channel</button><button>Reset all</button><button>Cancel</button><button class="on">Apply</button></div>`
 const get=q=>dialog.querySelector(q)
 const inputs=[...dialog.querySelectorAll('input[type=range]')]
 const [reset,all,cancel,apply]=dialog.querySelectorAll('.kw-wheel-actions button')
 const disc=get('.kw-disc'),code=get('.kw-swatch input')
 const buttons=[]
 let selected=0,values,group=''
 function update(){
  const [h,s,v]=values
  const c=hex(draft[selected]??items[selected].base)
  code.value=c;code.setCustomValidity('')
  get('.kw-swatch i').style.background=c
  disc.style.setProperty('--shade',1-v)
  const angle=h*Math.PI/180
  get('.kw-disc b').style.cssText='left:'+(50+50*s*Math.cos(angle))+'%;top:'+(50+50*s*Math.sin(angle))+'%'
  inputs.forEach((input,i)=>{input.value=Math.round(values[i]*(i?100:1));input.nextElementSibling.value=input.value+(i?'%':'°')})
  buttons.forEach((b,i)=>{
   b.setAttribute('aria-pressed',i===selected)
   b.style.setProperty('--chip',hex(draft[i]??items[i].base))
   b.classList.toggle('changed',draft[i]!=null)
  })
  reset.disabled=draft[selected]==null
  all.disabled=draft.every(c=>c==null)
  apply.disabled=!items.some((e,i)=>e.value!==draft[i])
 }
 function choose(i){
  selected=i;values=hsv(draft[i]??items[i].base);update()
 }
 function pick(){
  draft[selected]=rgb(...values);update()
 }
 items.forEach((item,i)=>{
  if(item.group!==group){
   group=item.group
   const title=document.createElement('strong');title.textContent=group;get('aside').append(title)
  }
  const b=document.createElement('button');buttons.push(b)
  b.textContent=item.name;b.setAttribute('aria-label',item.name);b.onclick=()=>choose(i);get('aside').append(b)
 })
 for(const value of [0x632738,0xbf4c32,0xde9946,0xf6dcaa,0x698354,0x237573,0x39568a,0x735087,0x473732,0x92908c]){
  const b=document.createElement('button');b.title=hex(value);b.setAttribute('aria-label',b.title)
  b.style.background=b.title;b.onclick=()=>{draft[selected]=value;choose(selected)};get('.kw-paints').append(b)
 }
 code.oninput=()=>{
  if(/^#[0-9a-f]{6}$/i.test(code.value)){draft[selected]=parseInt(code.value.slice(1),16);choose(selected)}
  else{code.setCustomValidity('Use #RRGGBB');apply.disabled=true}
 }
 inputs.forEach((input,i)=>input.oninput=()=>{values[i]=Number(input.value)/(i?100:1);pick()})
 function drag(e){
  const r=disc.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
  values[0]=(Math.atan2(y,x)*180/Math.PI+360)%360;values[1]=clamp(Math.hypot(x,y)*2/r.width)
  pick()
 }
 disc.onpointerdown=e=>{if(e.button===0){disc.setPointerCapture(e.pointerId);drag(e)}}
 disc.onpointermove=e=>{if(disc.hasPointerCapture(e.pointerId))drag(e)}
 reset.onclick=()=>{draft[selected]=undefined;choose(selected)}
 all.onclick=()=>{draft.fill(undefined);choose(selected)}
 get('header button').onclick=cancel.onclick=()=>dialog.close()
 dialog.onclose=()=>dialog.remove()
 dialog.onkeydown=e=>e.stopPropagation()
 apply.onclick=()=>{
  if(!code.reportValidity()||w.publishing)return
  try{
   if((ground?w.m.terrain:w.sel)!==o)throw Error('Selection changed. Reopen material colors.')
   w.edit(m=>{
    const a=ground?m.terrain:[...m.objects,...m.fixtures].find(f=>f.id===o.id)
    items.forEach((item,i)=>{if(draft[i]!==item.value)item.apply(a,draft[i])})
   })
   dialog.close()
  }catch(e){dialog.close();w.note(e.message)}
 }
 w.el.append(dialog)
 const section=o.kind==='Wall'?Math.min(Math.max(0,w.vertex??0),(o.knots??o.points).length-(o.closed?1:2)):0
 choose(section*4);dialog.showModal();buttons[selected].scrollIntoView({block:'nearest'})
}

export function hasColors(m){
 const painted=o=>Object.keys(o??{}).some(k=>k.endsWith('Color')&&Number.isInteger(o[k]))
 return m.terrain?.surfaceColor!=null||m.fixtures.some(f=>zones.has(f.asset)&&Object.keys(f.colors??{}).length)||
  m.objects.some(o=>o.surfaceColor!=null||painted(o.roof)||o.sections?.some(painted)||o.openings?.some(a=>Object.keys(a.colors??{}).length))
}
