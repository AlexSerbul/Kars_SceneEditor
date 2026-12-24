// Only the palette lives here. All scene rendering and hit testing belong to Support.
export const finishes=[
 {key:'stone',name:'Stone Wall',tags:'masonry block stone brick grey sandstone lintel quoin'},
 {key:'log',name:'Log Wall',tags:'wood logs timber horizontal brown'},
 {key:'house',name:'House Wall',tags:'timber plaster original default restore'}
]
export function swatch(key){
 let art=''
 if(key==='stone'){
  const colors=['#c0a77f','#d1c09f','#a99780','#b8a792','#95887b']
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
   const x=j*32-(i%2?21:6),y=i*16-4
   art+='<g transform="translate('+x+' '+y+')"><path fill="'+colors[(j*2+i)%5]+'" d="M1 3L4 1H28L31 4V12L28 15H4L1 12Z"/><path fill="#fff" opacity=".22" d="M1 3L4 1H28L30 3H5L1 10Z"/><path fill="#000" opacity=".26" d="M1 12H27L31 7V12L28 15H4Z"/></g>'
  }
  // Alternating long and short dressed stones at the outside corner.
  for(let i=0;i<3;i++){
   const w=i===1?34:23
   art+='<g transform="translate(0 '+i*24+')"><rect width="'+(w+1)+'" height="24" fill="#635749"/><rect width="'+(w-1)+'" y="1" height="22" rx="2" fill="'+(i===1?'#d5c5a9':'#b9ab92')+'"/><path d="M0 2H'+(w-3)+'" stroke="#eedebf" stroke-width="2"/><path d="M0 22H'+(w-2)+'" stroke="#85735c" stroke-width="2"/></g>'
  }
 }else if(key==='log'){
  for(let i=0;i<5;i++){
   art+='<g transform="translate(0 '+(i*16-4)+')"><rect width="120" height="15" fill="'+(i%2?'#995e37':'#b47140')+'"/><path d="M0 3 Q43 1 69 3T120 2" stroke="#fbc181" stroke-width="3" opacity=".65"/><path d="M0 11 Q40 9 67 11T120 10V15H0Z" fill="#63351e"/><path d="M0 7Q33 4 73 7T120 6" stroke="#723f22" fill="none"/><ellipse cx="'+(15+i*23%93)+'" cy="8" rx="6" ry="2" fill="#6e412a"/></g>'
  }
 }else art='<rect width="120" height="72" fill="#d3b991"/><path d="M0 6H120M0 65H120M9 0V72M60 0V72M111 0V72" stroke="#593324" stroke-width="10"/><path d="M14 13H55M65 13H106" stroke="#977453" stroke-width="4"/>'
 return '<svg viewBox="0 0 120 72" aria-hidden="true"><rect width="120" height="72" fill="#383433"/>'+art+'</svg>'
}
export function materialTiles(w,{btn},entries=finishes){
 return '<div class="kw-tiles kw-finishes">'+entries.map(f=>btn(swatch(f.key)+'<span>'+f.name+'</span>',()=>{
  w.finishKey=f.key
  w.catalogOpen=false
  if(w.tool!=='Material')w.choose('Walls','Material')
  else w.render()
 },w.finishKey===f.key).replace('<button ','<button aria-pressed="'+(w.finishKey===f.key)+'" data-material="'+f.key+'" ')).join('')+'</div>'
}
