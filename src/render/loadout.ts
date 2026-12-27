import {BufferAttribute,BufferGeometry,type TypedArray} from 'three'
import type {Role} from '../engine/model'

export interface Loadout {
  key:string
  index:TypedArray
  attributes:[string,number,TypedArray][]
}

/** The workshop can run on a worker even for the local HTML edition. Move
 * the arrays to the renderer exactly once. A slow or blocked worker is safe:
 * dressing a soldier on demand remains available on the main thread. */
const gear=new Map<string,Loadout>()
const used=new Set<string>()
export const workshop={received:0,hits:0}
export function supply(bundle:Loadout){
  workshop.received++
  if(!used.has(bundle.key))gear.set(bundle.key,bundle)
}
export function unpack(role:Role,lod:number){
  const key=role+lod
  used.add(key)
  const data=gear.get(key)
  if(!data)return
  workshop.hits++
  gear.delete(key)
  const model=new BufferGeometry()
  model.setIndex(new BufferAttribute(data.index,1))
  for(const [name,size,values] of data.attributes)model.setAttribute(name,new BufferAttribute(values,size))
  return model
}
