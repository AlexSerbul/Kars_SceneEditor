const catalog={
 Table:'Furniture tables dining desk',Chair:'Furniture chairs seats seating',Bed:'Furniture beds sleeping',
 Chest:'Furniture chests boxes storage',Shelf:'Furniture shelves bookshelf bookcase storage',
 Torch:'Fittings torches lights lighting wall','Dining set':'Furniture tables dining chairs group',
 'Round pillar':'Pillar pillars columns supports round circular','Square pillar':'Pillar pillars columns supports square',
 Doorway:'Openings doorways doors portals frames wall square arched',Window:'Openings windows frames wall square arched',
 'Single door':'Fittings doors leaves hinge doorway wall square arched','Big doorway':'Openings large wide double doorways doors portals wall square arched',
 Railing:'Fittings railings rails banisters stairs balcony',Light:'Fittings lights lamps lighting'
}
export function matches(query=''){
 const terms=query.trim().toLowerCase().split(/[\s#]+/).filter(Boolean)
 return Object.keys(catalog).filter(name=>{
  const tags=(name+' '+catalog[name]).toLowerCase().split(' ')
  return terms.every(term=>tags.some(tag=>tag.startsWith(term)))
 })
}
export function pickAsset(w,name){
 if(name==='Railing')return w.choose('Stairs','Rail')
 if(name==='Light')return w.choose('Objects','Light')
 if(['Doorway','Window','Single door','Big doorway'].includes(name)){
  Object.assign(w,{width:name==='Big doorway'?10:5,leaf:name==='Single door',double:false,arch:/arch/i.test(w.query??'')})
  return w.choose('Walls',name==='Window'?'Window':'Door')
 }
 w.asset=name;w.render()
}
