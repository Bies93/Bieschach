import {BufferAttribute,BufferGeometry,Matrix4,Quaternion,Vector3} from 'three'
import {Joint as J} from './forge'

export type Prop={joint:number,geometry:BufferGeometry,offset:Vector3,vertices:Float32Array,radius:number}
type Split={unarmed:BufferGeometry,items:Prop[]}
const kit=new WeakMap<BufferGeometry,Split>()

// A detached weapon reuses the fitted mesh, UVs and vertex buffers from the
// standing figure. Only the triangle lists change. Restrict the split to
// the tailored equipment range so the metal gloves stay on the wearer.
function subset(source:BufferGeometry,faces:number[]|BufferAttribute){
  const mesh=new BufferGeometry()
  for(const [name,buff]of Object.entries(source.attributes))mesh.setAttribute(name,buff)
  mesh.setIndex(faces)
  mesh.boundingSphere=source.boundingSphere
  return mesh
}
export function releaseEquipment(g:BufferGeometry){
  const known=kit.get(g)
  if(known){
    known.unarmed.dispose()
    for(const part of known.items)part.geometry.dispose()
  }
}
export function equipmentParts(g:BufferGeometry):Split{
  const hit=kit.get(g)
  if(hit)return hit
  const indices=g.index!.array,tags=g.getAttribute('tag')
  const [begin,end]=g.userData.outfit as [number,number]
  // Everything outside the tailored range stays on the wearer. Copy
  // those contiguous indices directly instead of boxing every triangle.
  const loose=new Map<number,number[]>(),body=indices.slice()
  let cursor=begin
  for(let i=begin;i<end;i+=3){
    const j=tags.getY(indices[i])
    if(j===J.LHand||j===J.RHand||j===J.Musket){
      if(!loose.has(j))loose.set(j,[])
      loose.get(j)!.push(indices[i],indices[i+1],indices[i+2])
    }else{
      body[cursor++]=indices[i];body[cursor++]=indices[i+1];body[cursor++]=indices[i+2]
    }
  }
  body.copyWithin(cursor,end)
  const worn=new BufferAttribute(body.subarray(0,cursor+indices.length-end),1)
  const items:Prop[]=[],pos=g.getAttribute('position')
  for(const [joint,index]of loose){
    const geometry=subset(g,index)
    const points=[...new Set(index)]
    const v=new Vector3(),min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity)
    for(const i of points){
      v.fromBufferAttribute(pos,i)
      min.min(v);max.max(v)
    }
    const offset=min.add(max).multiplyScalar(.5)
    let radius=0
    const vertices=new Float32Array(points.length*3)
    for(let i=0;i<points.length;i++){
      v.fromBufferAttribute(pos,points[i]).sub(offset)
      radius=Math.max(radius,v.lengthSq())
      v.toArray(vertices,i*3)
    }
    items.push({joint,geometry,offset,vertices,radius:Math.sqrt(radius)})
  }
  const record={unarmed:subset(g,worn),items}
  kit.set(g,record)
  return record
}

const step=1/120
const floor=.011
const axis=new Vector3(),q=new Quaternion(),tmp=new Vector3(),r=new Vector3(),tangent=new Vector3()
const zero=new Vector3()

/** A short-lived rigid prop. Launch from the last animated grip in world
 * space. Search the real metal silhouette for the lowest point on the
 * marble and apply restitution and friction there, including its torque.
 * Velocities use metres and radians per second. */
export class Tumble {
  private center=new Vector3()
  private rotation=new Quaternion()
  scale=new Vector3()
  private remainder=0
  private invMoment:number
  private radius:number
  private orient=new Matrix4()
  matrix=new Matrix4()
  point=new Vector3()
  constructor(public prop:Prop,grip:Matrix4,public speed:Vector3,public spin:Vector3){
    grip.decompose(this.center,this.rotation,this.scale)
    this.center.copy(prop.offset).applyMatrix4(grip)
    this.radius=prop.radius*this.scale.x
    this.invMoment=1/Math.max(.009,this.radius*this.radius*.365)
    this.matrix.copy(grip)
  }
  advance(elapsed:number){
    this.remainder+=elapsed
    let force=0
    while(this.remainder+1e-8>=step){
      this.remainder-=step
      this.speed.y-=9.81*step
      this.center.addScaledVector(this.speed,step)
      const rate=this.spin.length()
      if(rate>.001){
        q.setFromAxisAngle(axis.copy(this.spin).multiplyScalar(1/rate),rate*step)
        this.rotation.premultiply(q).normalize()
      }
      if(this.center.y-this.radius>floor)continue
      // Translation is applied separately, so the support vector is also
      // the moment arm of both impulses.
      const m=this.orient.compose(zero,this.rotation,this.scale).elements
      const a=this.prop.vertices
      let min=Infinity,at=0
      for(let i=0;i<a.length;i+=3){
        const y=m[1]*a[i]+m[5]*a[i+1]+m[9]*a[i+2]
        if(y<min){at=i;min=y}
      }
      const penetration=floor-min-this.center.y
      if(penetration<=0)continue
      this.center.y+=penetration
      r.fromArray(a,at).applyMatrix4(this.orient)
      const normalV=tmp.crossVectors(this.spin,r).y+this.speed.y
      if(normalV>=0)continue
      if(-normalV>force){
        force=-normalV;this.point.copy(this.center).add(r)
      }
      const coefficient=normalV<-1.35?.295:0
      const normal=-(1+coefficient)*normalV/(1+this.invMoment*(r.x*r.x+r.z*r.z))
      this.speed.y+=normal
      this.spin.x-=r.z*normal*this.invMoment
      this.spin.z+=r.x*normal*this.invMoment
      tangent.crossVectors(this.spin,r).add(this.speed).setY(0)
      const slip=tangent.length()
      if(slip>.0001){
        tangent.multiplyScalar(1/slip)
        const torque=tmp.crossVectors(r,tangent)
        const drag=Math.min(.57*normal,slip/(1+this.invMoment*torque.lengthSq()))
        this.speed.addScaledVector(tangent,-drag)
        this.spin.addScaledVector(torque,-drag*this.invMoment)
      }
      this.spin.multiplyScalar(.967)
      this.speed.multiplyScalar(.989)
    }
    this.matrix.compose(this.center,this.rotation,this.scale)
    const pivot=tmp.copy(this.prop.offset).multiply(this.scale).applyQuaternion(this.rotation)
    this.matrix.setPosition(tmp.subVectors(this.center,pivot))
    return force
  }
}
