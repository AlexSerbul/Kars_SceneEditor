import {check,nearest} from './paths.mjs'

// Choose the run under the pointer before snapping. A snapped center near
// an end may overhang even though the requested width fits the segment.
export function fitSpan(guide,raw,snapped,width,ignore){
 const run=nearest(guide,raw),half=width/2
 check(width>.1&&run.l+.0001>=width,'Opening needs a longer wall segment or a smaller width')
 const {a,b,l,offset}=run
 const center=offset+((snapped.x-a.x)*(b.x-a.x)+(snapped.y-a.y)*(b.y-a.y))/l
 let left=offset,right=offset+l
 for(const other of guide.openings??[]){
  if(other.id===ignore)continue
  const lo=other.distance-other.width/2,hi=other.distance+other.width/2
  if(hi<=run.distance)left=Math.max(left,hi)
  else if(lo>=run.distance)right=Math.min(right,lo)
  else throw Error('An opening already occupies this point')
 }
 check(right-left+.0001>=width,'Insufficient clear wall between openings')
 return Math.min(right-half,Math.max(left+half,center))
}
