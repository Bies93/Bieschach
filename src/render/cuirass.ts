import {BufferGeometry,Float32BufferAttribute,BufferAttribute} from 'three'
import {Joint as J} from './forge'
import {unpack} from './loadout'
export function readHarness(buffer:ArrayBuffer) {
  const view=new DataView(buffer)
  if (view.getUint32(0)!==0x4b464d31) throw Error('Rüstungsdatei beschädigt')
  const count=view.getUint32(4,true),tri=view.getUint32(8,true)
  const p=new Int16Array(buffer,12,count*3)
  const n=new Int8Array(buffer,12+count*6,count*3)
  // A 3-byte normal per vertex can leave the UV array at an odd byte offset.
  const uvStart=12+count*9
  const uv=count%2===0 ? new Uint16Array(buffer,uvStart,count*2) : new Uint16Array(buffer.slice(uvStart,uvStart+count*4))
  const extra=new Uint8Array(buffer,12+count*13,count*5)
  const index=new Uint16Array(buffer,12+count*18,tri)
  const geo=new BufferGeometry()
  const tag=new Float32Array(count*2),detail=new Float32Array(count*3)
  for(let i=0;i<count;i++){
    tag[i*2]=extra[i*5]
    tag[i*2+1]=extra[i*5+1]
    detail[i*3]=extra[i*5+2]
    detail[i*3+1]=extra[i*5+3]/255
    detail[i*3+2]=extra[i*5+4]/255
  }
  geo.setIndex(new BufferAttribute(index,1))
  geo.setAttribute('position',new Float32BufferAttribute(Float32Array.from(p,x=>x/12288),3))
  geo.setAttribute('normal',new Float32BufferAttribute(Float32Array.from(n,x=>x/127),3))
  geo.setAttribute('uv',new Float32BufferAttribute(Float32Array.from(uv,x=>x/65535),2))
  geo.setAttribute('tag',new Float32BufferAttribute(tag,2))
  geo.setAttribute('detail',new Float32BufferAttribute(detail,3))
  geo.computeBoundingSphere()
  return geo
}

import {Forge} from './forge'
import type {Role} from '../engine/model'
import {headdress} from './insignia'
import {cloak,equipment} from './regalia'
import {order} from './goldsmith'

export const scales:Record<Role,number>={pawn:.921,rook:1.074,knight:.925,bishop:1.006,queen:1.06,king:1.133}
export const seat=.556
export const eyeHeight=(role:Role)=>((role==='knight'?seat:0)+1.824)*scales[role]
export const totalHeight:Record<Role,number>={pawn:1.811,knight:2.46,rook:2.16,bishop:2.152,king:2.365,queen:2.19}

export function outfit(role:Role,lod:number) {
  const builder=new Forge(lod>0,lod===2)
  headdress(builder,role)
  cloak(builder,role)
  equipment(builder,role)
  builder.bone=J.Order
  order(builder)
  const offset=role==='knight'?seat:0
  if (offset>0) {
    for(let i=1;i<builder.points.length;i+=3)builder.points[i]+=offset
  }
  return builder.geometry()
}

export function fittings(role:Role,lod:number){return unpack(role,lod)??outfit(role,lod)}

export function dress(base:BufferGeometry,role:Role,lod:number,steed:BufferGeometry,tailoring?:BufferGeometry,dark=false){
  const offset=role==='knight'?seat:0
  const garniture=tailoring??fittings(role,lod)
  const geo=new BufferGeometry()
  const count=base.getAttribute('position').count
  const n=garniture.getAttribute('position').count
  const horse=role==='knight'?steed.getAttribute('position').count:0
  const details=new Float32Array(n*3)
  for(let i=0;i<n;i++){
    details[3*i+2]=.964
    const joint=garniture.getAttribute('tag').getY(i)
    if(joint===J.LSkirt||joint===J.RSkirt){
      const blend=Math.max(0,Math.min(1,(.918-garniture.getAttribute('position').getY(i))/.358))
      details[3*i]=joint+2
      details[3*i+1]=blend*blend*(3-2*blend)
    }
  }
  garniture.setAttribute('detail',new Float32BufferAttribute(details,3))
  for(const key of ['position','normal','tag','detail','uv']) {
    const attr=base.getAttribute(key)
    const result=new Float32Array((count+n+horse)*attr.itemSize)
    result.set(attr.array)
    result.set(garniture.getAttribute(key).array,count*attr.itemSize)
    if(horse)result.set(steed.getAttribute(key).array,(count+n)*attr.itemSize)
    if(key==='position') for(let i=0;i<count;i++){
      const bone=base.getAttribute('tag').getY(i)
      const y=result[3*i+1]
      if (role==='queen' && bone===J.Chest) result[3*i]*=.81
      if (role==='rook' && bone===J.Chest) result[3*i]*=1.145
      if (offset>0) {
        result[i*3+1]+=offset
        if(bone>=J.LThigh&&bone<=J.RShin||bone===J.LFoot||bone===J.RFoot){
          result[i*3]+=Math.sign(result[i*3])*Math.min(.213,Math.max(0,1.163-y)*.582)
          result[i*3+2]+=.178*Math.sin(Math.max(.225,y)*3.1)
        }
      }
    }
    if(key==='position'&&dark&&(role==='king'||role==='queen')){
      // Tuck the fur inside the roots of the black pinions.
      const tags=garniture.getAttribute('tag')
      for(let i=0;i<n;i++){
        const type=tags.getX(i)
        if(type!==10&&type!==24)continue
        const a=(count+i)*3
        result[a]*=.795
        result[a+1]-=.033*Math.min(1,Math.abs(result[a])/.213)
        result[a+2]*=.926
      }
    }
    geo.setAttribute(key,new Float32BufferAttribute(result,attr.itemSize))
  }
  const index:number[]=[]
  const list=base.index!.array,tags=base.getAttribute('tag')
  for(let i=0;i<list.length;i+=3) {
    if(role!=='pawn' && tags.getY(list[i])===J.Head) continue
    index.push(list[i],list[i+1],list[i+2])
  }
  geo.userData.outfit=[index.length,index.length+garniture.index!.count]
  for(const i of garniture.index!.array)index.push(i+count)
  if(horse)for(const i of steed.index!.array)index.push(i+count+n)
  geo.setIndex(index)
  geo.computeBoundingSphere()
  if(!tailoring)garniture.dispose()
  return geo
}

