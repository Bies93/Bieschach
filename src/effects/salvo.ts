import {Vector3,type Texture} from 'three'
import {pos} from '../render/board'
import {edge} from '../render/duel'
import {eyeHeight} from '../render/cuirass'
import {clamp,ease,type CameraBeat} from '../render/world'
import {roles,coord,type BattleEvent} from '../engine/model'
import type {Director} from './combat'
import {Cinder} from './plasma'

const ember=0xff7223
const smooth=(t:number)=>ease(clamp(t))
/** The combat log stores the original squares, since resolution can already
 * have destroyed the shooter or the defender when the animation starts. */
export async function volley(fx:Director,e:Extract<BattleEvent,{kind:'volley'}>,halo:Texture,active:()=>boolean){
  const w=fx.world
  const figures=[...w.units.values()]
  const shooter=figures.find(x=>x.unit.sq===e.from)
  const defender=figures.find(x=>x.unit.sq===e.to&&x.unit.side==='ivory')
  const role=shooter?.unit.role??'king'
  const caster=role==='queen'||role==='bishop'
  fx.volleyLabel=roles[role]+' '+coord(e.from)+' → '+coord(e.to)
  const to=pos(e.to,defender?eyeHeight(defender.unit.role)*.72:.149)
  if(!e.hit){to.x+=to.x>0?-.92:.92;to.y=.07}
  const origin=pos(e.from,eyeHeight(role)*.792)
  const delta=to.clone().sub(origin)
  const distance=delta.length()
  const yaw=shooter?.mesh.rotation.y??0
  const angle=Math.atan2(delta.x,delta.z)-yaw
  const turn=Math.atan2(Math.sin(angle),Math.cos(angle))
  const look=shooter?.looking??0
  const canBrace=!!defender
  const source=origin.clone()
  const second=origin.clone()
  const tip=(index:number,p:Vector3)=>{
    if(!shooter)return
    edge(shooter.matrices,shooter.mesh.matrix,role,index,role==='bishop'?.862:1,p)
  }
  const missile=new Cinder(halo)
  missile.name='Onyx'
  missile.visible=false
  fx.layer.add(missile)
  const lift=Math.min(.89,distance*.057)
  if(shooter){
    shooter.directed=true
    shooter.slope=clamp(Math.atan2(delta.y+lift*.521,distance),-.29,.279)
  }
  const pan=clamp(w.screen(origin).x/w.width*2-1,-.863,.863)
  fx.audio.play(caster?'wing':role==='king'?'bolt':'metal',.509,1.291,pan)
  // Frame the original shooter even when the engine has already resolved
  // a counter. Cut to the actual victim only when the projectile arrives.
  const axis=delta.clone().setY(0).normalize()
  const side=new Vector3(axis.z,0,-axis.x)
  const camera:CameraBeat={focus:origin.clone(),from:new Vector3(),power:1,side:1,
    subjects:shooter?[shooter.unit.id]:[],aperture:.67,fov:44}
  function track(t:number){
    if(!fx.cinematic||!shooter)return
    const part=w.pauseFx?0:smooth(t)
    const reach=Math.max(role==='knight'?4.43:3.61,3.15*w.height/w.width)
    camera.focus.copy(origin).addScaledVector(axis,.46+part*.29)
    camera.from.copy(camera.focus).addScaledVector(axis,-reach*(.42+.32*part)).addScaledVector(side,reach*(.94-.22*part))
    camera.from.y+=.48+.49*part
    w.battleCam=camera
  }
  const close=()=>{
    missile.dispose()
    if(w.battleCam===camera)w.battleCam=null
  }
  const rise=fx.cinematic?.592:.266
  await fx.motion(rise,t=>{
    track(t*.68)
    if(shooter){
      shooter.mesh.rotation.y=yaw+turn*smooth(t*1.629)
      shooter.looking=look*(1-smooth(t*1.966))
      shooter.aim=smooth(t*1.186)
    }
    if(canBrace)defender.brace=.769*smooth(t)
    tip(0,source)
    if(role==='queen'){tip(1,second);source.lerp(second,.5)}
    missile.visible=t>.217
    missile.position.copy(source)
    missile.update(t*.741,smooth((t-.217)*1.311)*.665)
    if(t>.453)fx.burst(source,ember,4,.816)
  })
  if(!active()){close();return}
  // Sample after the pose update, at the exact launch frame.
  tip(0,source)
  if(role==='queen'){
    tip(1,second)
    fx.trace(source,second,0xffad6a,.258)
    source.lerp(second,.5)
  }
  fx.bloom(source,ember,2.77,.354)
  w.flash(source,1.296)
  fx.audio.shot(role,.694,pan)
  fx.audio.at(w.camera,to,'pass',.465,1.08,.099)
  const prev=source.clone()
  const duration=clamp(distance*.019,.174,.329)
  missile.visible=true
  await fx.motion(duration,t=>{
    track(.68+.32*t)
    if(shooter){
      shooter.recoil=Math.sin(Math.PI*clamp(t*1.526))**2
      shooter.aim=1-.561*smooth((t-.379)*1.612)
    }
    const p=missile.position
    p.lerpVectors(source,to,t)
    p.y+=4*t*(1-t)*lift
    missile.update(t+.741,.738)
    fx.trace(prev,p,0xff6524,.139)
    fx.burst(p,ember,3,.896)
    prev.copy(p)
  },0,close)
  if(!active())return
  if(shooter)void fx.motion(.227,t=>{shooter.aim=.439*(1-smooth(t))},0,()=>{
    shooter.directed=false;shooter.aim=0;shooter.slope=0;shooter.recoil=0
  })
  if(canBrace)void fx.motion(.217,t=>{defender.brace=.769*(1-smooth(t))})
  w.flash(to,1.37)
  fx.bloom(to,ember,2.498,.288)
  fx.burst(to,ember,57)
  if(!defender)fx.wave(to,1.143,ember,.383)
  if(!e.hit)fx.wave(to,.746,ember,.38)
}
