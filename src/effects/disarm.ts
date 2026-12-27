import {Matrix4,Mesh,Vector3} from 'three'
import {armory} from '../render/light'
import {Joint as J} from '../render/forge'
import type {Warrior} from '../render/rig'
import {equipmentParts,Tumble} from '../render/tumble'
import {clamp,ease} from '../render/world'
import type {Director} from './combat'

/** Inertia is transferred to each hand separately. Draw the dead warrior
 * without the detached items even if we switch LOD during the shot. */
export function release(fx:Director,actor:Warrior,impulse:Vector3,strength=1){
  const world=fx.world,p=actor.unit
  const forward=impulse.clone().setY(0)
  if(forward.lengthSq()<.0001)forward.set(0,0,p.side==='onyx'?-1:1)
  forward.normalize()
  const yaw=actor.mesh.rotation.y
  actor.impactSide=forward.x*Math.cos(yaw)-forward.z*Math.sin(yaw)
  actor.impactBack=-(forward.x*Math.sin(yaw)+forward.z*Math.cos(yaw))
  if(actor.disarmed)return
  actor.disarmed=true
  // Use the last drawn grip, including all lean, blend and recoil.
  const lod=world.low?2:world.camera.position.distanceTo(actor.anchor)<8.75?0:1
  const kit=equipmentParts(world.shape(p.role,lod,p.side))
  const shadow=world.board.shadows.get(p.id)
  if(shadow)shadow.geometry=equipmentParts(world.shape(p.role,2,p.side)).unarmed
  const side=Number(p.side==='onyx')
  for(const item of kit.items){
    const grip=new Matrix4().multiplyMatrices(actor.mesh.matrix,actor.matrices[item.joint])
    const dir=item.joint===J.RHand?1:-1
    const shield=dir===1&&(p.role==='rook'||p.role==='knight'||p.role==='pawn')
    const scatter=.83+.17*Math.sin(p.id*73.+item.joint)
    const speed=forward.clone().multiplyScalar((shield?1.061:1.602)*strength*scatter)
    speed.x+=dir*Math.cos(yaw)*.831*scatter
    speed.z-=dir*Math.sin(yaw)*.831*scatter
    speed.y=(shield?.376:.957)*strength*scatter
    const spin=new Vector3(-dir*1.346+forward.z*4.141,-dir*1.845,-dir*3.71-forward.x*3.55)
    spin.multiplyScalar(strength*scatter*(shield?.762:1)/Math.max(.69,item.radius))
    const body=new Tumble(item,grip,speed,spin)
    const material=armory(world.light,world.low,false,true,side===1)
    const u=material.uniforms
    u.side.value=side;u.drift.value=p.id*1.14;u.dropped.value=1
    const mesh=new Mesh(item.geometry,material)
    mesh.matrixAutoUpdate=false;mesh.frustumCulled=false
    mesh.matrix.copy(grip);mesh.matrixWorldNeedsUpdate=true
    mesh.name='Fallen-'+actor.mesh.name+'-'+item.joint
    fx.layer.add(mesh)
    const key=-1000-mesh.id
    world.board.add(key,item.geometry,u.bones.value,side)
    world.board.update(key,grip,true,true)
    const duration=1.316+(dir===1?-.039:.024)
    const fade=.79
    let time=0,sounded=false
    void fx.motion(duration,t=>{
      const hit=body.advance((t-time)*duration)
      time=t
      mesh.matrix.copy(body.matrix);mesh.matrixWorldNeedsUpdate=true
      world.board.update(key,mesh.matrix,t<fade+.02,true)
      const vanish=ease(clamp((t-fade)/(1-fade)))
      u.disintegrate.value=vanish
      if(!sounded&&hit>1.91&&t<fade){
        sounded=true
        const power=clamp(hit*.15,.35,1)
        fx.burst(body.point,0xffcb67,Math.ceil(power*17),power*1.776)
        fx.audio.at(world.camera,body.point,shield?'buckler':dir>0?'lock':'metal',
          .379*power,shield?.787+.143*scatter:1.34+.169*scatter)
      }
    },0,()=>{
      world.board.remove(key)
      fx.layer.remove(mesh)
      material.dispose()
    })
  }
}
