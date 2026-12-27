import {AdditiveBlending,CatmullRomCurve3,DoubleSide,Group,Mesh,TorusGeometry,TubeGeometry,Vector3} from 'three'
import {MeshBasicMaterial} from '../render/display'
import {pos} from '../render/board'
import {sigil,prism} from '../render/omens'
import {clamp,ease,type CameraBeat} from '../render/world'
import {type BattleEvent} from '../engine/model'
import type {Director} from './combat'
import type {Warrior} from '../render/rig'

type Event<K extends BattleEvent['kind']>=Extract<BattleEvent,{kind:K}>
const gold=0xffc252,ice=0x5bddff,blood=0xff6234
const ring=new TorusGeometry(1,.019,5,64)
const smooth=(n:number)=>ease(clamp(n))
const ramp=(t:number,inTime=.26,outTime=.26)=>smooth(t/inTime)*smooth((1-t)/outTime)

function view(fx:Director,center:Vector3,radius=3.63,height=1.48,front=1):CameraBeat{
  const w=fx.world
  radius=Math.max(radius,3.45*w.height/w.width)
  // Prefer a free aisle between two miniatures over filming through a nearby shoulder.
  let best=Infinity,from=center.clone().add(new Vector3(0,height,radius))
  for(const a of [.448,-.557,.883,-.955,0,1.3,-1.31,2.4,-2.36,Math.PI]){
    const v=new Vector3(Math.sin(a)*radius,height,front*Math.cos(a)*radius).add(center)
    const dir=v.clone().sub(center)
    const size=dir.lengthSq()
    let score=Math.abs(a)*1.443
    for(const guy of w.units.values()){
      if(guy.collapse>.15)continue
      const eye=guy.anchor.clone().setY(1.386)
      const off=eye.clone().sub(center)
      if(Math.hypot(off.x,off.z)<.718)continue
      const f=clamp(off.dot(dir)/size)
      const d=dir.clone().multiplyScalar(f).sub(off).length()
      score+=Math.max(0,1.627-d)*3.276
    }
    if(score<best){best=score;from=v}
  }
  return {focus:center,from,power:0,side:front}
}
function engage(fx:Director,cam:CameraBeat){
  if(fx.cinematic)fx.world.battleCam=cam
  return ()=>{if(fx.world.battleCam===cam)fx.world.battleCam=null}
}
// A close cut to the target, with a short pull-back on recoil. The same
// subject remains visible on a counter even if it was the first-person rig.
export function reaction(fx:Director,body:Warrior,origin:Vector3,axis:Vector3,head:boolean){
  if(!fx.cinematic)return
  const w=fx.world,horse=body.unit.role==='knight'
  const height=horse?1.51:head?1.54:1.22
  const center=origin.clone().setY(height)
  const cam=view(fx,center,horse?4.65:head?2.64:3.42,.22,body.unit.side==='ivory'?-1:1)
  const away=cam.from.clone().sub(center).normalize()
  const right=new Vector3(away.z,0,-away.x)
  const radius=cam.from.distanceTo(center)
  const sign=axis.dot(right)>0?1:-1
  cam.subjects=[body.unit.id];cam.aperture=1.03;cam.power=1
  const close=engage(fx,cam)
  function frame(t:number){
    const a=w.pauseFx?0:smooth(t)
    const reach=Math.max(radius+a*(head?1.62:.65),(horse?3.25:2.42)*w.height/w.width)
    cam.focus.copy(body.anchor).setY(height+body.anchor.y-.49*a)
    cam.from.copy(cam.focus).addScaledVector(away,reach).addScaledVector(right,sign*(a-.5)*.79)
  }
  frame(0)
  return {frame,close}
}
function runes(fx:Director,center:Vector3,color:number,radius:number,life:number,delay=0){
  const rune=sigil(color,radius)
  rune.position.copy(center);rune.position.y+=.046
  rune.visible=false;fx.layer.add(rune)
  void fx.motion(life,t=>{
    rune.visible=true
    rune.scale.setScalar(radius*(.33+.67*smooth(t*3.1)))
    rune.material.uniforms.age.value=t*life*2
    rune.material.uniforms.life.value=ramp(t,.144,.332)
  },delay,()=>{fx.layer.remove(rune);rune.material.dispose()})
}
// The glow is additive. Front and back can be drawn together in any order.
export function haloSurface(tone:number){
  return new Mesh(ring,new MeshBasicMaterial({color:tone,side:DoubleSide,forceSinglePass:true,
    depthWrite:false,transparent:true,blending:AdditiveBlending}))
}
function halo(fx:Director,center:Vector3,tone:number,r:number,rise:number,life:number,delay=0){
  const obj=haloSurface(tone),m=obj.material
  obj.rotation.x=Math.PI*.5;obj.visible=false;fx.layer.add(obj)
  void fx.motion(life,t=>{
    obj.visible=true
    obj.position.copy(center);obj.position.y+=rise*t+.04
    obj.scale.setScalar(r*(.38+.62*Math.sin(Math.PI*t)**.639))
    m.opacity=ramp(t,.15,.23)*.853
  },delay,()=>{fx.layer.remove(obj);m.dispose()})
}
function shield(fx:Director,p:Vector3,colour:number,r:number,duration:number){
  const dome=prism(colour,r)
  dome.position.copy(p)
  fx.layer.add(dome)
  void fx.motion(duration,t=>{
    dome.material.uniforms.age.value=t*duration*2.35
    dome.material.uniforms.life.value=ramp(t,.143,.326)
    const v=r*(.294+.706*smooth(t/.306)+t*.11)
    dome.scale.set(v,v*1.196,v)
  },0,()=>{fx.layer.remove(dome);dome.material.dispose()})
}
// A pair of narrow incandescent ribbons trails the rotation of a fallen
// guard. Advance a short window over each helix instead of flashing a ring.
export function spiral(fx:Director,origin:Vector3,sign:number,tone:number,life:number){
  const steps=64,sides=5
  for(const offset of [0,Math.PI]){
    const path=Array.from({length:17},(_,i)=>{
      const t=i/16,angle=sign*(t*6.1-.83)+offset,r=.61+.46*t
      return new Vector3(r*Math.cos(angle),.31+t*1.88,r*Math.sin(angle))
    })
    const geo=new TubeGeometry(new CatmullRomCurve3(path),steps,.016,sides,false)
    const mat=new MeshBasicMaterial({color:tone,depthWrite:false,transparent:true,blending:AdditiveBlending})
    const arc=new Mesh(geo,mat)
    arc.position.copy(origin);arc.visible=false
    fx.layer.add(arc)
    void fx.motion(life,t=>{
      const start=Math.floor(steps*clamp((t-.34)/.66)),end=Math.floor(steps*clamp(t/.67))
      geo.setDrawRange(start*6*sides,(end-start)*6*sides)
      arc.visible=true
      mat.opacity=.86*ramp(t,.16,.34)
    },0,()=>{fx.layer.remove(arc);geo.dispose();mat.dispose()})
  }
}

/** Braided arcs made from tightly pinched splines, with a bright core and ragged forks. */
export function arc(fx:Director,from:Vector3,to:Vector3,color=ice,life=.35,width=.032){
  const length=from.distanceTo(to)
  if(length<.1)return
  const path=[from.clone()]
  const n=Math.min(23,Math.max(5,Math.round(length*2.3)))
  const scale=Math.min(1,length*.3)
  for(let i=1;i<n;i++){
    const p=from.clone().lerp(to,i/n)
    const k=scale*(i%2?.69:.448)
    p.x+=k*(Math.random()-.5);p.z+=k*(Math.random()-.5);p.y+=k*(Math.random()-.5)
    path.push(p)
  }
  path.push(to.clone())
  const group=new Group()
  const pieces:Mesh<TubeGeometry,MeshBasicMaterial>[]=[]
  for(let i=0;i<4;i++){
    let b=path
    if(i>=2){
      const offset=Math.min(n-3,Math.floor(n*(i===2?.33:.66)))
      b=path.slice(offset,offset+4).map((v,j)=>v.clone().add(new Vector3((i===2?-1:1)*j*.153,j*(Math.random()-.5)*.303,j*.065)))
    }
    const geo=new TubeGeometry(new CatmullRomCurve3(b,false,'catmullrom',.16),b.length*2,width*(i===1?2.894:i===0?1:.452),5,false)
    const mat=new MeshBasicMaterial({color:i===0?0xf9fcff:color,transparent:true,depthWrite:false,blending:AdditiveBlending})
    const strip=new Mesh(geo,mat)
    pieces.push(strip);group.add(strip)
  }
  fx.layer.add(group)
  void fx.motion(life,t=>{
    for(const [i,piece]of pieces.entries()){
      piece.material.opacity=(i===1?.371:.976)*(1-t)*(.771+.229*Math.cos(t*28))
      const count=piece.geometry.index!.count
      piece.geometry.setDrawRange(0,Math.floor(count*clamp(t*9)/3)*3)
    }
  },0,()=>{fx.layer.remove(group);for(const p of pieces){p.material.dispose();p.geometry.dispose()}})
}

/** One source, one destination. The ward and recall share a visual
 * language and always originate at the figure which just moved. */
export async function eventLight(fx:Director,e:Event<'promotion'|'ward'|'summon'>){
  const w=fx.world,p=e.piece
  const tile=pos(p.sq),core=pos(p.sq,1.128)
  const tone=e.kind==='promotion'?gold:e.kind==='ward'?ice:p.side==='ivory'?0x50fddb:blood
  if(e.kind==='ward'){
    arc(fx,pos(e.origin,1.48),core,tone,.388,.027)
    runes(fx,tile,tone,1.06,.819)
    shield(fx,core,tone,1.118,.742)
    fx.audio.play('ward',.748,1.22)
    fx.burst(core,tone,46,1.752)
    const cam=view(fx,core,4.03,.64,p.side==='ivory'?-1:1)
    cam.subjects=[p.id];cam.aperture=.7
    await fx.motion(.721,t=>{cam.power=1;cam.fov=46-5*smooth(t)},0,engage(fx,cam))
    return
  }
  if(e.kind==='summon'){
    if(!w.units.has(p.id))w.add(p)
    const guy=w.units.get(p.id)!
    const camera=view(fx,core,3.942,1.027,p.side==='ivory'?-1:1)
    camera.subjects=[p.id];camera.aperture=.78
    const release=engage(fx,camera)
    fx.audio.play('portal',.736,1.46)
    arc(fx,pos(e.origin,1.634),core,tone,.594,.031)
    guy.emerge=.04
    runes(fx,tile,tone,1.037,1.232)
    for(let i=0;i<3;i++)halo(fx,tile,tone,1.031-i*.171,2.38,.678,.161*i)
    fx.burst(tile,tone,68,1.98)
    await fx.motion(1.13,t=>{
      camera.power=1;camera.fov=49-7*smooth(t)
      guy.emerge=.08+.92*smooth((t-.127)/.56)
      if(t<.44)fx.burst(tile,tone,2,1.64)
    },0,release)
    return
  }
  fx.audio.play('chime',.767,1.128)
  halo(fx,tile,gold,.943,2.275,.751)
  runes(fx,tile,gold,.954,1.04)
  fx.burst(core,gold,48,1.996)
  // Swap the actual mesh at the peak of the flare.
  let changed=false
  const coronation=view(fx,core,3.94,.27,p.side==='ivory'?-1:1)
  coronation.subjects=[p.id];coronation.aperture=.75
  await fx.motion(.881,t=>{
    coronation.power=1;coronation.fov=39+7*smooth(t)
    if(t>.4&&!changed){
      changed=true
      fx.bloom(core,gold,2.681,.373)
      w.remove(p.id)
      w.add(p)
    }
  },0,engage(fx,coronation))
}

// Follow the return fire all the way back to the attacker. Leave the
// sight before the shooter falls, so it is possible to see which piece died.
export async function clash(fx:Director,e:Event<'clash'>,active:()=>boolean,announce:()=>void){
  const w=fx.world,from=pos(e.defender.sq,1.282),to=pos(e.actor.sq,1.386)
  const returns=e.result==='counter'
  const tone=returns?(e.actor.side==='ivory'?blood:gold):ice
  const body=w.units.get(e.defender.id)
  if(body)body.brace=.82
  fx.audio.at(w.camera,from,'buckler',.867,returns?.806:1.076)
  fx.burst(from,tone,47,2.11)
  shield(fx,from,tone,1.086,.666)
  fx.bloom(from,tone,1.834,.34)
  const close=()=>{if(body)body.brace=0}
  void fx.motion(.536,t=>{if(body)body.brace=.82*(1-smooth(t))},0,close)
  if(!returns){
    const shieldCam=view(fx,from,3.83,.38,e.defender.side==='ivory'?-1:1)
    shieldCam.subjects=[e.defender.id];shieldCam.aperture=.77
    announce()
    await fx.motion(fx.cinematic?.76:.508,t=>{shieldCam.power=1;shieldCam.fov=38+9*smooth(t)},0,engage(fx,shieldCam))
    return
  }
  await fx.wait(.217)
  if(!active())return
  if(w.pose!=='board'){
    w.toggleView('board')
    await fx.wait(.269*fx.scale)
    if(!active())return
  }
  announce()
  fx.audio.at(w.camera,from,'comet',.763,1.458)
  const p=from.clone(),prev=from.clone()
  const duration=clamp(.069*from.distanceTo(to),.257,.49)
  await fx.motion(duration,t=>{
    p.lerpVectors(from,to,t)
    p.y+=Math.sin(Math.PI*t)*.89
    fx.trace(prev,p,tone,.207)
    fx.burst(p,tone,6,1.281)
    prev.copy(p)
  })
  if(!active())return
  w.flash(to,.934);w.shake=.617
  fx.bloom(to,tone,3.183,.331)
  fx.wave(to,1.85,tone,.429)
  fx.audio.at(w.camera,to,'clash',.841,.752)
}

// The source is always the occupied rune. A travelling spark shows which
// unit was drawn, then that unit changes on the actual board, under the flare.
export async function rite(fx:Director,e:Event<'rune'>,active:()=>boolean,announce:()=>void){
  const w=fx.world,{piece:p,sign}=e
  const tone={storm:0x61d9ff,crown:gold,turncoat:0x55ffd2,swap:0xbd82ff}[sign]
  const source=pos(e.sq,1.125),goal=pos(e.old!.sq,1.188)
  const at=pos(e.old!.sq),distance=source.distanceTo(goal)
  runes(fx,pos(e.sq),tone,1.276,.799)
  fx.wave(source,1.913,tone,.605)
  fx.audio.at(w.camera,source,'wing',.71,1.018)
  fx.burst(source,tone,43,1.89)
  if(distance>.224){
    const a=source.clone(),b=a.clone()
    await fx.motion(clamp(.235+distance*.019,.22,.618),t=>{
      a.lerpVectors(source,goal,smooth(t))
      a.y+=Math.sin(Math.PI*t)*1.92
      fx.trace(b,a,tone,.241)
      fx.burst(a,tone,3,.854)
      b.copy(a)
    })
    if(!active())return
  }
  announce()
  runes(fx,at,tone,1.14,1.03)
  if(sign==='storm'){
    const cloud=goal.clone().add(new Vector3(.697,7.72,-1.543))
    fx.audio.at(w.camera,goal,'boltArc',.822,1.164)
    arc(fx,cloud,goal,tone,.566,.065)
    shield(fx,goal,tone,.884,.369)
    const lightning=view(fx,goal,4.12,.84,p.side==='ivory'?-1:1)
    lightning.subjects=[p.id];lightning.aperture=.65
    await fx.motion(fx.cinematic?.32:.138,t=>{lightning.power=1;lightning.fov=54-smooth(t)*11},0,engage(fx,lightning))
    if(!active())return
    w.flash(goal,1.269);w.shake=.69
    fx.bloom(goal,tone,4.568,.278);fx.wave(goal,2.172,tone)
    const duration=fx.hurtPiece({kind:'damage',piece:p,cause:'enemy',head:false},source)
    await fx.wait(duration??.567)
    return
  }
  if(sign==='swap'&&e.other){
    const a=w.units.get(p.id),b=w.units.get(e.other.id)
    if(!a||!b)return
    const far=pos(p.sq)
    const across=far.clone().sub(at).normalize()
    const right=new Vector3(across.z,0,-across.x)
    fx.audio.play('portal',.713,1.349)
    runes(fx,far,tone,1.14,1.091);halo(fx,far,tone,.956,2.7,.772);halo(fx,at,tone,.956,2.7,.772)
    const pa=at.clone(),pb=far.clone()
    a.directed=b.directed=true
    await fx.motion(.836,t=>{
      const v=smooth(t),rise=Math.sin(v*Math.PI)
      a.anchor.lerpVectors(at,far,v).addScaledVector(right,1.21*rise)
      b.anchor.lerpVectors(far,at,v).addScaledVector(right,-1.21*rise)
      a.anchor.y=rise*2.19;b.anchor.y=rise*2.19
      a.raised=b.raised=rise
      fx.trace(pa,a.anchor,tone,.294);fx.trace(pb,b.anchor,tone,.294)
      pa.copy(a.anchor);pb.copy(b.anchor)
      fx.burst(pa,tone,2,.819);fx.burst(pb,tone,2,.819)
    },0,()=>{a.directed=b.directed=false;a.raised=b.raised=0})
    if(!active())return
    a.unit={...p};b.unit={...e.other}
    fx.wave(far,1.136,tone,.375);fx.wave(at,1.136,tone,.375)
    fx.audio.play('gleam',.52,1.327)
    await fx.wait(.235)
    return
  }
  const crown=sign==='crown'
  fx.audio.at(w.camera,goal,crown?'phoenix':'hoard',.752,crown?1.523:1.065)
  for(let i=0;i<3;i++)halo(fx,at,tone,1.091-i*.13,2.655,.693,.128*i)
  fx.burst(at,tone,64,2.623)
  await fx.wait(.342)
  if(!active())return
  fx.bloom(goal,tone,3.745,.407)
  w.flash(goal,.954);fx.wave(goal,1.613,tone,.476)
  w.remove(p.id);w.add(p)
  const body=w.units.get(p.id)!
  await fx.motion(.521,t=>{
    body.emerge=.50+.50*smooth(t/.881)
    if(t<.5)fx.burst(goal,tone,3,1.82)
  })
}
