import {catalog} from './core-index.mjs'
import {treeClass,treeHeight} from './tree-size.mjs'
export const treeOf=asset=>catalog.get(asset)?.tree
export const feet=o=>treeHeight(treeOf(o.asset),o.mount?.scale??o.scale)
export function atHeight(asset,h){
 if(!treeClass(h))throw Error('Tree height must be above zero and at most 60 ft.')
 const next=asset.replace(/ · (Small|Medium|Large)$/,' · '+treeClass(h))
 return {asset:next,scale:h/treeOf(next).baseFeet}
}
export function placeHeight(w,h){
 const prior=w.asset
 Object.assign(w,atHeight(w.asset,h))
 if(prior===w.asset&&w.updatePlacement)w.updatePlacement('treeFeet')
 else w.render()
}
export function treeInput(w,field,range=false){
 const h=feet(w)
 const input=field('Height (ft)',h,value=>placeHeight(w,value)).replace('<input ','<input data-pose="treeFeet" ')
 if(!range)return input
 return '<div class="kw-range">'+input+'<input data-slider="treeFeet" aria-label="Tree height slider" type="range" min=".5" max="60" step=".5" value="'+h+'"></div><small>'+treeClass(h)+' · Small ≤20, Medium ≤40, Large ≤60 ft</small>'
}
