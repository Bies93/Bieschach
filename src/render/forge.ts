import { BufferGeometry, Float32BufferAttribute, Vector3, Matrix4, Quaternion } from 'three'

/** Geometry workshop. All characters face +Z in the bind pose, Y is up. */
export type Point=[number,number,number]
export type Ring=[number,number,number?,number?,number?] // Y, width, depth, offset Z, offset X
export const TAU=Math.PI*2
export const V=(p:Point)=>new Vector3(...p)
export const P=(v:Vector3)=>[v.x,v.y,v.z] as Point
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export const lerp=(a:Point,b:Point,t:number)=>a.map((v,i)=>mix(v,b[i],t)) as Point
export const offset=(v:Point,x:number,y:number,z:number):Point=>[v[0]+x,v[1]+y,v[2]+z]
export const polar=(r:number,a:number,y:number,depth=r,z=0):Point=>[Math.sin(a)*r,y,Math.cos(a)*depth+z]
export const sides=[-1,1]
export const enum Steel {
  Armor, Trim, Leather, Fabric, Light, Blade, Void, Velvet, Mail, Brass, Fur,
  Rune, Gun, Glass, Wood, Horse, Snow, Tile, Wall, Shale, Oak, Warm, Garnet, Cobalt, FurEdge, Escutcheon, Hide, Pavise, Chasing, Fuller, Pennant=50, Inlay=51, Gilt=52, Frieze=55
}
export const enum Joint {
  Root, Chest, Head, LArm, RArm, LThigh, RThigh, LShin, RShin, Cloak,
  Steed, HL, HR, BL, BR, Tail, LElbow, RElbow, LHand, RHand, LFoot, RFoot, HLFoot, HRFoot, BLFoot, BRFoot, Brow, Neck, Musket, Order, LSkirt, RSkirt, LHem, RHem
}
export const JOINTS=34
export class Forge {
  points:number[]=[]
  tags:number[]=[]
  uv:number[]=[]
  faces:number[]=[]
  bone=0
  transform=new Matrix4()
  low=false
  constructor(low=false,public far=false) { this.low=low }

  vertex(pos:Point,mat:number,u=0,v=0) {
    const p=V(pos).applyMatrix4(this.transform)
    this.points.push(p.x,p.y,p.z)
    this.tags.push(mat,this.bone)
    this.uv.push(u,v)
  }
  grid(mat:number,w:number,h:number,point:(u:number,v:number,i:number,j:number)=>Point,wrap=false) {
    const first=this.points.length/3, cols=w+(wrap?0:1)
    for (let j=0;j<=h;j++) for(let i=0;i<cols;i++) {
      this.vertex(point(i/w,j/h,i,j),mat,i/w,j/h)
      if (!j || (!wrap&&i===w)) continue
      const a=first+(j-1)*cols+i,b=first+(j-1)*cols+(i+1)%cols
      this.faces.push(a,b,a+cols,b,b+cols,a+cols)
    }
  }
  patch(mat:number,a:Point,b:Point,c:Point,d?:Point) {
    const i=this.points.length/3
    this.vertex(a,mat,0,0);this.vertex(b,mat,1,0);this.vertex(c,mat,1,1)
    this.faces.push(i,i+1,i+2)
    if(d){this.vertex(d,mat,0,1);this.faces.push(i,i+2,i+3)}
  }
  /** Non-circular surfaces of revolution. Each ring can shift independently. */
  loft(mat:number,levels:Ring[],n=12,detail?:(p:Point,a:number,i:number)=>Point) {
    this.grid(mat,this.far?Math.min(n,6):this.low&&n>6?Math.max(6,Math.round(n*0.68)):n,levels.length-1,(u,_v,_i,j)=>{
      const [y,rx,rz=rx,z=0,x=0]=levels[j], a=u*TAU
      const p=polar(rx,a,y,rz,z); p[0]+=x
      return detail?detail(p,a,j):p
    },true)
  }
  ball(mat:number,p:Point,x:number,y=x,z=x,n=8,m=5) {
    if(this.far&&Math.max(x,y,z)<.018)return
    this.grid(mat,this.low?Math.max(4,n-3):n,this.low?Math.max(3,m-2):m,(u,v)=>{
      const a=TAU*u,t=(v-0.5)*Math.PI*0.999
      return offset(p,Math.sin(a)*Math.cos(t)*x,Math.sin(t)*y,Math.cos(a)*Math.cos(t)*z)
    },true)
  }
  local(p:Point,q:Quaternion,fn:()=>void) {
    const base=this.transform
    this.transform=base.clone().multiply(new Matrix4().makeRotationFromQuaternion(q).setPosition(V(p)))
    fn()
    this.transform=base
  }
  axial(a:Point,b:Point,fn:(len:number)=>void) {
    const dir=V(b).sub(V(a)),length=dir.length()
    this.local(a,new Quaternion().setFromUnitVectors(new Vector3(0,1,0),dir.normalize()),()=>fn(length))
  }
  rod(mat:number,a:Point,b:Point,r:number,r2=r,n=8,cap=false) {
    if(this.far&&Math.max(r,r2)<.011)return
    this.axial(a,b,len=>{
      this.loft(mat,cap?[[0,0.001],[0,r],[len,r2],[len,0.001]]:[[0,r],[len,r2]],n)
    })
  }
  line(mat:number,pts:Point[],r:number,n=5) {
    for(let i=1;i<pts.length;i++) this.rod(mat,pts[i-1],pts[i],r,r,n)
  }
  band(mat:number,a:Point,b:Point,t:number,ratio:number,r:number,n=10) {
    this.rod(mat,lerp(a,b,t-ratio/2),lerp(a,b,t+ratio/2),r,r,n)
  }
  gem(mat:number,p:Point,w:number,h:number,depth:number,n=4) {
    if(this.far){
      if(Math.max(w,h,depth)<.019)return
      n=4
    }
    const [x,y,z]=p
    for (let i=0;i<n;i++) {
      const t=TAU*i/n,a=polar(w,t,y,depth,z),b=polar(w,t+TAU/n,y,depth,z)
      a[0]+=x;b[0]+=x
      this.patch(mat,a,b,[x,y+h,z])
      this.patch(mat,b,a,[x,y-h,z])
    }
  }
  brick(mat:number,p:Point,w:number,h:number,d:number,bevel=0) {
    const [x,y,z]=p
    if(this.far)bevel=0
    const a=w/2,b=h/2,c=d/2,e=Math.min(bevel,a/2,b/2,c/2)
    const ring=(r:number,dy:number)=>{
      const t=a-r,u=c-r
      return [[-t+e,u],[t-e,u],[t,u-e],[t,-u+e],[t-e,-u],[-t+e,-u],[-t,-u+e],[-t,u-e]].map(([i,k])=>[x+i,y+dy,z+k] as Point)
    }
    const rings=e?[ring(e,-b),ring(0,-b+e),ring(0,b-e),ring(e,b)]:[ring(0,-b),ring(0,b)]
    for(let i=0;i<8;i++){
      if (!e && i%2) continue
      const k=(i+1)%8
      for (let j=0;j<rings.length-1;j++) {
        const f=rings[j],g=rings[j+1]
        this.patch(mat,f[i],f[k],g[k],g[i])
      }
      const top=rings[rings.length-1]
      this.patch(mat,top[i],top[k],[x,y+b,z])
      this.patch(mat,rings[0][k],rings[0][i],[x,y-b,z])
    }
  }
  /** Beveled plate defined by its front edge, useful for shields and plate lames. */
  plate(mat:number,pts:Point[],mid:Point,lip=0.1) {
    const edge=pts.map(p=>lerp(p,mid,lip))
    for (let i=0;i<pts.length;i++) {
      const j=(i+1)%pts.length
      this.patch(mat,pts[i],pts[j],edge[j],edge[i])
      this.patch(mat,edge[i],edge[j],mid)
    }
  }
  geometry() {
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.points,3))
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    g.setAttribute('tag',new Float32BufferAttribute(this.tags,2))
    g.setIndex(this.faces)
    g.computeVertexNormals();g.computeBoundingSphere()
    return g
  }
}
