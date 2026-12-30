import {refreshEnvironments} from './catalog.mjs'
import {Workbench} from './workbench.mjs'
import {storage} from './draft.mjs'
import {History,prepare} from './model.mjs'
const id='kars-scene-editor',support='kars-3d-support'
let api,active,busy=false
const gm=()=>game.user.isGM&&game.users.activeGM?.id===game.user.id
const report=e=>{console.error('Kars editor',e);ui.notifications.error(e.message)}
const board=()=>canvas.ready&&canvas.grid.isGridless&&canvas.grid.distance===5
const focused=()=>document.activeElement!==document.body&&!document.activeElement?.matches('#board,#kars3d canvas,html')
export function compatible(a){
 return a?.version===1&&['snapshot','publish','validate','geometry','portalGraph','zonesAt','terrainHeight','cliff','slope','roomAt','coordinates'].every(k=>typeof a[k]==='function')&&
 ['open','close','preview','plane','pick','project','overlay','level','focus','ghost','surface','roofFaces','stairRim','roofClear'].every(k=>typeof a.authoring?.[k]==='function')
}
Hooks.once('init',()=>{
 if(game.release.generation!==14)return
 game.keybindings.register(id,'toggle',{name:'Toggle Build and Play',restricted:true,editable:[{key:'Tab'}],precedence:CONST.KEYBINDING_PRECEDENCE.PRIORITY,repeat:true,
  onDown:ctx=>{
   if(!api||!gm()||!board()||active?.catalogOpen||focused()||document.querySelector('dialog[open]')||(!active&&!api.visible&&!storage(canvas.scene).read()))return false
   if(!ctx.repeat)toggle()
   return true
  }})
})
function button(text,click){
 const el=document.createElement('button');el.type='button';el.textContent=text
 el.onclick=()=>{el.blur();Promise.resolve(click()).catch(report)}
 return el
}
function status(){
 document.querySelector('#kars-wip')?.remove()
 document.querySelector('#kars-switch')?.remove()
 if(!canvas.ready||!api)return
 const lock=canvas.scene.getFlag(id,'build')
 if(lock&&lock.user!==game.user.id&&game.users.get(lock.user)?.active&&Date.now()-lock.time<90000){
  const veil=document.createElement('div');veil.id='kars-wip'
  veil.innerHTML='<strong>Work in progress<br><small>The GM is editing this scene.</small></strong>'
  document.body.append(veil)
 }
 if(gm()&&board()&&!active&&(api.visible||canvas.scene.getFlag(support,'scene')||storage(canvas.scene).read())){
  const el=button('Build',toggle);el.id='kars-switch';document.body.append(el)
 }
}
function directory(app,html){
 const root=html instanceof HTMLElement?html:html?.[0]
 if(!api||!gm()||!root||root.querySelector('.kars-directory'))return
 const bar=document.createElement('div');bar.className='kars-directory'
 bar.append(button('New 3D scene',async()=>{
  const name=await foundry.applications.api.DialogV2.prompt({window:{title:'New 3D scene'},content:'<label>Scene name <input required name="sceneName" value="New workshop"></label>',ok:{label:'Create in Build',callback:(_,b)=>b.form.elements.sceneName.value.trim()},rejectClose:false})
  if(name)await create(name)
 }),button('Build viewed',()=>active?undefined:toggle()))
 const head=root.querySelector('.directory-header,header')
 if(head)head.after(bar);else root.prepend(bar)
}
async function create(name){
 if(!gm())throw Error('Active GM required')
 if(active)await leave()
 const scene=await Scene.create({name,width:5000,height:4200,padding:.1,active:false,navigation:false,flags:{[id]:{newScene:true}},grid:{type:0,size:100,distance:5,units:'ft'}})
 await scene.view()
 if(!canvas.ready||canvas.scene?.id!==scene.id)throw Error('View the new scene and select Build viewed')
 await toggle()
 return scene
}
function restoreFocus(w){
 const prior=w.focusBefore?.id==='kars-switch'?document.getElementById('kars-switch'):w.focusBefore
 if(!prior?.isConnected||prior===document.body)return
 const restore=()=>{
  if(!active&&canvas.scene===w.scene&&!document.querySelector('dialog[open]')&&document.activeElement===document.body)
   prior.focus({preventScroll:true})
 }
 // Support protects Play with an inert canvas until its first safe frame.
 const shield=prior.closest('[inert]')
 if(!shield)return restore()
 const observer=new MutationObserver(()=>{
  if(shield.inert)return
  observer.disconnect();restore()
 })
 observer.observe(shield,{attributes:true,attributeFilter:['inert']})
 setTimeout(()=>observer.disconnect(),8000)
}
async function leave(teardown=false){
 const w=active
 if(!w)return
 active=null;clearInterval(w.timer)
 try{try{w.destroy()}finally{if(!teardown)await api.authoring.close()}}
 finally{
  try{if(w.scene.getFlag(id,'build')?.session===w.session)await w.scene.unsetFlag(id,'build')}
  finally{
   status()
   if(!teardown)restoreFocus(w)
  }
 }
}
async function toggle(){
 if(busy||!gm()||!api)return
 busy=true
 try{
  if(active)return await leave()
  if(!board())throw Error('View a gridless scene with 5 ft grid distance first.')
  const initial=canvas.scene
  await refreshEnvironments(api)
  if(canvas.scene!==initial||!board()||!gm())return
  const scene=canvas.scene,live=api.snapshot(scene),store=storage(scene),draft=store.read()
  const h=new History(draft?.map??live,api)
  const w=new Workbench(scene,api,h,store,toggle)
  w.focusBefore=document.activeElement
  w.revision=draft?.revision??live?.revision??0
  w.base=draft?.base??structuredClone(h.map)
  w.session=crypto.randomUUID()
  const lock=()=>scene.setFlag(id,'build',{user:game.user.id,time:Date.now(),session:w.session})
  active=w
  // Older Support resolves with no value. A canceled load explicitly returns false.
  const opened=await api.authoring.open(scene,h.map)
  if(active!==w)return
  const canceled=()=>canvas.scene!==scene||!canvas.ready||api.visible===false
  if(opened===false||canceled())return await leave(true)
  await lock()
  if(active!==w){if(scene.getFlag(id,'build')?.session===w.session)await scene.unsetFlag(id,'build');return}
  if(canceled())return await leave(true)
  w.timer=setInterval(()=>{if(active===w&&gm())lock().catch(report)},30000)
  w.mount()
  if(draft)w.note(w.revision===(live?.revision??0)?'Local draft resumed.':'Conflict. Export your draft before discarding.')
  else if(!live)w.save()
  status()
 }catch(e){await leave();report(e)}
 finally{busy=false}
}
Hooks.once('ready',()=>{
 if(game.release.generation!==14)return
 const runtime=game.modules.get(support)
 if(!runtime?.active||!compatible(runtime.api)||foundry.utils.isNewerVersion('0.4.48',runtime.version)){
  if(game.user.isGM)ui.notifications.warn('Kars Scene Editor requires Kars 3D Support 0.4.48 or later with the expanded prop catalog. Check module versions and reload.')
  return
 }
 api=runtime.api
 game.modules.get(id).api={get active(){return !!active},toggle,create}
 Hooks.on('renderSceneDirectory',directory)
 Hooks.on('kars3dInput',e=>active?.el&&active.input(e))
 Hooks.on('canvasReady',status)
 Hooks.on('updateScene',s=>{if(s===canvas.scene)status()})
 Hooks.on('canvasTearDown',()=>{leave(true).catch(report);document.querySelector('#kars-wip')?.remove();document.querySelector('#kars-switch')?.remove()})
 setInterval(()=>{if(document.querySelector('#kars-wip'))status()},10000)
 if(gm())for(const s of game.scenes)if(s.getFlag(id,'build')?.user===game.user.id)s.unsetFlag(id,'build').catch(report)
 if(game.user.isGM)ui.scenes?.render({force:true})
 status()
 window.addEventListener('keydown',e=>{
  if(document.querySelector('#kars-wip')&&!focused()){e.stopImmediatePropagation();e.preventDefault();return}
  if(!active?.el||document.querySelector('dialog[open]'))return
  if(active.catalogOpen){
   if(e.key==='Escape'){active.catalogOpen=false;active.render();e.preventDefault();e.stopImmediatePropagation()}
   else if(e.key==='Tab'){
    const choices=[...active.el.querySelectorAll('.kw-library :is(button,input,select):not(:disabled)')]
    const i=choices.indexOf(document.activeElement)
    choices[(i+choices.length+(e.shiftKey?-1:1))%choices.length]?.focus();e.preventDefault();e.stopImmediatePropagation()
   }
   return
  }
  // Support handles floor bindings in Play. In Build the work plane belongs
  // to this draft, even when a hierarchy button still has keyboard focus.
  if(e.key==='ArrowUp'||e.key==='ArrowDown'||e.key==='Delete'){
   if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
   if(focused()&&!document.activeElement?.matches('button'))return
   if(focused()&&!active.el.contains(document.activeElement))return
   if(e.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=slider],[role=listbox]'))return
   if(e.key==='Delete'){
    if(!active.selection.length||active.pending||active.paint||active.drag||active.tileDrag||active.roadGrab)return
    e.preventDefault();e.stopImmediatePropagation()
    if(!e.repeat)active.deleteSelection().catch(err=>active.note(err.message))
    return
   }
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat)active.floorStep(e.key==='ArrowUp')
   return
  }
  if(focused()||e.key==='Tab'||e.metaKey)return
  if(active.key(e)){e.preventDefault();e.stopImmediatePropagation()}
 },true)
})
