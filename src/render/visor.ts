import {BufferGeometry,Vector3} from 'three'
import {Joint as J} from './forge'
import {eyeHeight} from './cuirass'
import type {Warrior} from './rig'
import type {CameraBeat} from './world'

const cache=new WeakMap<BufferGeometry,BufferGeometry>()
const arm=new Set([J.LArm,J.RArm,J.LElbow,J.RElbow,J.LHand,J.RHand,J.Musket])
/** Keep the same fitted gauntlets, sword, shield and grip matrices as the full
 * rig. A separate triangle list removes the wearer's own visor and cuirass.
 * Only the index buffer is new. The skin and the textures are shared. */
export function viewArms(source:BufferGeometry){
  const found=cache.get(source)
  if(found)return found
  const indices=source.index!.array,tags=source.getAttribute('tag')
  const mount=source.userData.outfit?.[1]??Infinity
  const visible:number[]=[]
  for(let i=0;i<indices.length;i+=3){
    const j=tags.getY(indices[i])
    if(arm.has(j)||i>=mount&&(j===J.Brow||j===J.Neck||j===J.Steed))visible.push(indices[i],indices[i+1],indices[i+2])
  }
  const geo=new BufferGeometry()
  geo.setIndex(visible)
  for(const [key,attr] of Object.entries(source.attributes))geo.setAttribute(key,attr)
  geo.boundingSphere=source.boundingSphere
  cache.set(source,geo)
  return geo
}
export function clearViewArms(source:BufferGeometry){
  cache.get(source)?.dispose()
  cache.delete(source)
}
const span=(t:number)=>{
  t=Math.min(1,Math.max(0,t))
  return t*t*(3-2*t)
}
const up=new Vector3(0,1,0),right=new Vector3()
/** Local camera for a direct charge. The camera follows a smoothed eye line
 * instead of following the twist of the skull through a wide weapon swing. */
export function inHelm(cam:CameraBeat,warrior:Warrior,axis:Vector3,phase:number,impact:number,recover=false){
  const horse=warrior.unit.role==='knight',heavy=warrior.unit.role==='rook'
  const strike=span(impact)
  const part=recover?1-span(phase/.751):strike
  const forward=(horse?.154:.113)+part*.037
  const height=eyeHeight(warrior.unit.role)-.033-(horse?.021:.033)*part
  const beat=Math.abs(Math.sin(warrior.stride))*warrior.raised
  const impactKick=recover?Math.sin(phase*Math.PI)*Math.exp(-phase*7.):0
  cam.from.copy(warrior.anchor).addScaledVector(axis,forward).addScaledVector(up,height+.033*beat-.157*impactKick)
  right.set(-axis.z,0,axis.x)
  if(heavy||horse)cam.from.addScaledVector(right,horse?.247:.132)
  cam.focus.copy(cam.from).addScaledVector(axis,2.52)
  if(heavy||horse)cam.focus.addScaledVector(right,horse?-.248:-.151)
  cam.focus.y-=.36+(horse?.591:heavy?.22:.128)*part+.741*impactKick
  cam.power=recover?1-span((phase-.431)/.569):span(phase/.314)
  cam.fov=(horse?83.1:78.5)-5.9*part+5.33*impactKick
}
