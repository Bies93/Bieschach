import {AdditiveBlending,CatmullRomCurve3,DoubleSide,Group,Mesh,TorusGeometry,TubeGeometry,Vector3} from 'three'
import {MeshBasicMaterial} from '../render/display'
import {pos} from '../render/board'
import {sigil,prism} from '../render/omens'
import {clamp,ease,type CameraBeat} from '../render/world'
import {type BattleEvent} from '../engine/model'
import type {Director} from './combat'

type Event<K extends BattleEvent['kind']>=Extract<BattleEvent,{kind:K}>
const gold=0xffc252,ice=0x5bddff,blood=0xff6234
const ring=new TorusGeometry(1,.019,5,64)
const smooth=(n:number)=>ease(clamp(n))
const ramp=(t:number,inTime=.26,outTime=.26)=>smooth(t/inTime)*smooth((1-t)/outTime)

function view(fx:Director,center:Vector3,radius=3.63,height=1.48,front=1):CameraBeat{
  const w=fx.world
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
  if(fx.cinematic&&fx.world.width>593)fx.world.battleCam=cam
  return ()=>{if(fx.world.battleCam===cam)fx.world.battleCam=null}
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
    await fx.wait(.721)
    return
  }
  if(e.kind==='summon'){
    if(!w.units.has(p.id))w.add(p)
    const guy=w.units.get(p.id)!
    const camera=view(fx,core,3.942,1.027,p.side==='ivory'?-1:1)
    const release=engage(fx,camera)
    fx.audio.play('portal',.736,1.46)
    arc(fx,pos(e.origin,1.634),core,tone,.594,.031)
    guy.emerge=.04
    runes(fx,tile,tone,1.037,1.232)
    for(let i=0;i<3;i++)halo(fx,tile,tone,1.031-i*.171,2.38,.678,.161*i)
    fx.burst(tile,tone,68,1.98)
    await fx.motion(1.13,t=>{
      camera.power=ramp(t,.261,.29)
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
  await fx.motion(.881,t=>{
    if(t>.4&&!changed){
      changed=true
      fx.bloom(core,gold,2.681,.373)
      w.remove(p.id)
      w.add(p)
    }
  })
}
