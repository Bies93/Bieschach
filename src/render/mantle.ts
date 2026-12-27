import {Matrix4} from 'three'
import type {Role} from '../engine/model'

const width=5,rows=6,channels=3*width*rows,step=1/60
export const stillCloth=new Float32Array(channels)
const clamp=(x:number,l:number,h:number)=>Math.max(l,Math.min(h,x))
export function drape(role:Role) {
  const half=role==='rook'?.353:role==='pawn'?.218:.277
  const length=role==='pawn'?.785:role==='knight'?.974:role==='rook'?1.233:1.602
  return {half,length}
}

/** Coarse material space shared by the close-up, distance and shadow meshes.
 * The fine fabric and the two rows of gilt trim use the same deformation.
 * A local frame keeps jumps, camera cuts and teleports well conditioned. */
export class Mantle {
  readonly delta=new Float32Array(channels)
  private readonly rest=new Float32Array(channels)
  private readonly q=new Float32Array(channels)
  private readonly last=new Float32Array(channels)
  private readonly links:Float32Array
  private readonly pose=new Matrix4()
  private readonly seed:number
  private yaw=0
  private x=NaN
  private y=0
  private z=0
  private clock=0
  private residual=0
  private wind=0
  private sway=0
  private lift=0
  private twist=0

  constructor(role:Role,id:number,offset:number){
    const {half,length}=drape(role)
    this.seed=id*3.897
    const p=this.rest
    const constraints:number[]=[]
    const join=(a:number,b:number,k:number)=>{
      const r=Math.hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2])
      constraints.push(a,b,r,k/(b<3*width?1:2))
    }
    for(let j=0;j<rows;j++)for(let i=0;i<width;i++){
      const n=(j*width+i)*3
      const u=i/(width-1),v=j/(rows-1),f=u*2-1
      p[n]=f*(half+v*.211)+.027*v*v
      p[n+1]=1.625+offset-v*length+(v**4)*.085*f*f
      p[n+2]=-.157-.113*Math.sin(v*2.7)-.133*v*v+(.086*f*f-.044)*Math.max(0,1-2.85*v)**2
      if(!j)continue
      const above=n-width*3
      join(n,above,.936)
      if(i){
        join(n,n-3,.807)
        join(n,above-3,.26)
      }
      if(i+1<width)join(n,above+3,.26)
      if(j>=2)join(n,above-width*3,.122)
    }
    this.links=new Float32Array(constraints)
    this.q.set(p)
    this.last.set(p)
  }

  update(dt:number,model:Matrix4,cloth:Matrix4,still:boolean,run:number,hit:number){
    const m=model.elements
    const heading=Math.atan2(m[8],m[10])
    const x=m[12],y=m[13],z=m[14]
    const dx=x-this.x,dy=y-this.y,dz=z-this.z
    let da=heading-this.yaw
    if(da>Math.PI)da-=Math.PI*2
    if(da< -Math.PI)da+=Math.PI*2
    this.x=x;this.y=y;this.z=z;this.yaw=heading
    if(dt<=0||still||!Number.isFinite(dx))return
    const speed=Math.min(120,1/dt)
    const s=Math.sin(heading),c=Math.cos(heading)
    const adjust=1-Math.exp(-dt*10.4)
    // Position changes larger than half a tile are a teleport, not a gust.
    const warp=dx*dx+dy*dy+dz*dz>1.61||dt>.23
    this.wind+=((warp?0:clamp((c*dz+s*dx)*speed,0,6))+run*1.387-this.wind)*adjust
    this.sway+=((warp?0:clamp((s*dz-c*dx)*speed,-4,4))-this.sway)*adjust
    this.lift+=((warp?0:clamp(-dy*speed,-2,2))-this.lift)*adjust
    this.twist+=((warp?0:clamp(da*speed,-7,7))-this.twist)*adjust
    this.residual+=Math.min(.1,dt)
    this.pose.multiplyMatrices(model,cloth)
    while(this.residual>=step-1e-10){
      this.clock+=step
      this.residual-=step
      this.integrate(s,c,hit)
    }
    for(let i=width*3;i<channels;i++)this.delta[i]=this.q[i]-this.rest[i]
  }

  private integrate(s:number,c:number,hit:number){
    const p=this.q,x0=this.last,r=this.rest,t=this.clock
    const basis=this.pose.elements
    // Up vector expressed in the cloak frame, including inverse uniform scale.
    const norm=1/(basis[1]**2+basis[5]**2+basis[9]**2)
    const ux=basis[1]*norm,uy=basis[5]*norm,uz=basis[9]*norm
    const gust=2.691+1.178*Math.sin(t*1.697)+.93*Math.sin(t*3.13+this.seed)
    const lateral=gust*c+this.sway*2.186+this.twist*.846-ux*6.8
    const trail=-.731+.871*gust*s-this.wind*2.414-uz*4.86-hit*10.2
    const k=step*step
    for(let i=width*3,j=1;j<rows;j++){
      const v=j/(rows-1)
      const wave=t*5.137+this.seed-v*3.537
      const curl=t*8.373+this.seed-v*5.21
      const spring=64-29*v
      for(let h=0;h<width;h++,i+=3){
        const edge=h*.5-1
        const flutter=Math.cos(wave+edge*1.392)*1.726+1.279*Math.sin(curl+edge*3.212)
        const x=p[i],y=p[i+1],z=p[i+2]
        p[i]=x+(x-x0[i])*.89+k*(spring*(r[i]-x)+lateral+flutter)
        p[i+1]=y+(y-x0[i+1])*.89+k*(22.18*(r[i+1]-y)+this.lift*2.25-uy*7.7)
        p[i+2]=z+(z-x0[i+2])*.89+k*(spring*(r[i+2]-z)+trail+flutter*(1.55+edge*edge)+edge*this.twist*1.237)
        x0[i]=x;x0[i+1]=y;x0[i+2]=z
      }
    }
    const a=this.links
    // Position based cloth. The shoulder row has zero inverse mass.
    for(let iter=0;iter<3;iter++){
      for(let e=0;e<a.length;e+=4){
        const i=a[e]|0,j=a[e+1]|0
        const x=p[i]-p[j],y=p[i+1]-p[j+1],z=p[i+2]-p[j+2]
        const correction=(1-a[e+2]/Math.sqrt(x*x+y*y+z*z+1e-10))*a[e+3]
        p[i]-=x*correction;p[i+1]-=y*correction;p[i+2]-=z*correction
        if(j>=width*3){
          p[j]+=x*correction;p[j+1]+=y*correction;p[j+2]+=z*correction
        }
      }
      for(let i=width*3;i<channels;i+=3){
        // Keep the rear plate clear. The hem has a small margin for folds
        // below the simulated surface and may slide freely on the marble.
        p[i+2]=Math.min(p[i+2],r[i+2]+.057)
        const ground=basis[1]*p[i]+basis[5]*p[i+1]+basis[9]*p[i+2]+basis[13]
        if(ground<.091){
          const d=.091-ground
          p[i]+=d*ux;p[i+1]+=d*uy;p[i+2]+=d*uz
        }
      }
    }
  }
}
