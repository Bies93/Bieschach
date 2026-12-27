import {World} from '../src/render/world'
import {createBattle} from '../src/engine/battle'
const params=new URLSearchParams(location.search)
const state=createBattle({mode:'company',stage:Number(params.get("stage")||0),difficulty:'knight',seed:1007})
if(params.get('turn'))state.turn=Number(params.get('turn'))
const world=new World(document.querySelector('#v'),params.get('q')||'auto')
await world.begin(state)
if(params.has('beacon')){
  const {Vector3}=await import('three')
  world.battleCam={from:new Vector3(8.192,2.362,4.137),focus:new Vector3(11.62,1.386,2.44),power:1,side:1}
}
if(params.has('guardian')){
  const g=world.citadel.keepers[(params.has('dark')?0:1)]
  const n=Number(params.get('guardian')||0)
  g.pose(n,n,Number(params.get('turnHead')||0),0)
  const center=+(params.get('camY')||1.46)
  world.battleCam={from:g.point(Number(params.get('camX')||1.13),+(params.get('eye')||1.61),Number(params.get('camZ')||4.086)),focus:g.point(0,center,.46),power:1,side:1}
}
if(params.has('bell'))world.citadel.ring()
world.toggleView(params.get('pov')||'first')
world.setZoom(params.has('ads'))
if (params.has('ads')) {
  world.zoomPoint.set(0,.068)
  world.zoomAmount=.284
}
if(params.has('yaw'))world.pan(+params.get('yaw'),-.024)
world.pointer.set(Number(params.get('x')||0),Number(params.get('y')||0))
let last=performance.now(),frame=0
world.render(1.63)
window.arena=world
document.body.dataset.ready='true'
function loop(now){
  const dt=(now-last)/1000;last=now
  if(params.has('chamber'))world.rechamber=Number(params.get('chamber'))
  world.render(Math.min(.062,dt),dt)
  if(++frame%28===0) console.log(world.stats.fps.toFixed(2),world.stats.calls,world.stats.tris,world.ratio,world.pose)
  requestAnimationFrame(loop)
}
if(params.has('test')) requestAnimationFrame(loop)
