import {AdditiveBlending,Color,Float32BufferAttribute,InstancedBufferGeometry,InstancedInterleavedBuffer,InterleavedBufferAttribute,Mesh,ShaderMaterial,StreamDrawUsage,type Vector3} from 'three'
import {TAU} from '../render/forge'

const cap=890
const vertex=/* glsl */`
  attribute vec4 ember;
  attribute vec3 velocity;
  attribute vec3 pigment;
  uniform float height;
  varying vec2 offset;
  varying vec3 tint;
  varying float age,tail;
  void main(){
    vec4 eye=modelViewMatrix*vec4(ember.xyz,1.);
    vec3 speed=mat3(modelViewMatrix)*velocity;
    float depth=max(.11,-eye.z);
    float pixel=depth*2./(height*projectionMatrix[1][1]);
    // Velocity projected onto the plane through the particle. Motion toward
    // the camera has a different apparent speed near the edge of the frame.
    vec2 slip=speed.xy+eye.xy*(speed.z/depth);
    float len=length(slip);
    vec2 tangent=len>.0001?slip/len:vec2(0.,1.);
    vec2 across=vec2(-tangent.y,tangent.x);
    float radius=clamp(ember.w*.022,.84*pixel,9.3*pixel);
    float shutter=clamp(len*.018*min(1.,ember.w*3.1),0.,min(pixel*31.,radius*7.7));
    vec2 sheet=position.xy*(radius*2.8);
    sheet.x-=.5*(1.-position.x)*shutter;
    offset=sheet/radius;
    tail=shutter/radius;
    tint=pigment;
    age=ember.w;
    eye.xy+=tangent*sheet.x+across*sheet.y;
    gl_Position=projectionMatrix*eye;
  }
`
const fragment=/* glsl */`
  varying vec2 offset;
  varying vec3 tint;
  varying float age,tail;
  void main(){
    float along=clamp(-offset.x/(tail+.00012),0.,1.);
    float d=length(offset+vec2(along*tail,0.));
    float glow=exp(-d*d*.947);
    float core=1.-smoothstep(.064,.645,d/(1.-along*.584));
    float energy=(1.-.922*along)*smoothstep(.0,.283,age);
    vec3 bright=mix(tint,vec3(1.,.959,.86),.687*min(1.,age));
    gl_FragColor=vec4((bright*core*1.36+tint*glow*.679)*energy,1.);
  }
`

const random=(a:number,b:number)=>a+(b-a)*Math.random()
/** One screen-aligned strip per living spark, all in one draw. Keep the
 * trail length in world space with a cap for the near plane. The stream
 * is packed here, so no saturated or expired slot reaches the vertex shader. */
export class Sparks {
  readonly mesh:Mesh<InstancedBufferGeometry,ShaderMaterial>
  private slots=new Float32Array(cap*12)
  private packed=new InstancedInterleavedBuffer(new Float32Array(cap*10),10)
  private cursor=0
  private remaining=0
  private tint=new Color()
  constructor(){
    const geo=new InstancedBufferGeometry()
    geo.setIndex([0,1,2,0,2,3])
    geo.setAttribute('position',new Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    const b=this.packed.setUsage(StreamDrawUsage)
    geo.setAttribute('ember',new InterleavedBufferAttribute(b,4,0))
    geo.setAttribute('velocity',new InterleavedBufferAttribute(b,3,4))
    geo.setAttribute('pigment',new InterleavedBufferAttribute(b,3,7))
    geo.instanceCount=1
    this.mesh=new Mesh(geo,new ShaderMaterial({uniforms:{height:{value:900}},
      vertexShader:vertex,fragmentShader:fragment,depthWrite:false,transparent:true,blending:AdditiveBlending}))
    this.mesh.frustumCulled=false;this.mesh.visible=false
    this.mesh.name='Glutfunken'
  }
  clear(){
    this.slots.fill(0);this.remaining=0;this.cursor=0
    this.mesh.visible=false;this.mesh.geometry.instanceCount=0
  }
  emit(p:Vector3,color:number,count:number,force:number){
    const c=this.tint.setHex(color).convertLinearToSRGB()
    const a=this.slots
    for(let i=0;i<Math.min(cap,count);i++){
      const n=this.cursor*12
      this.cursor=(this.cursor+1)%cap
      a[n]=p.x+random(-.104,.104)
      a[n+1]=Math.max(.021,p.y+random(-.064,.164))
      a[n+2]=p.z+random(-.104,.104)
      const theta=random(0,TAU),speed=random(.13,1.126)*force
      a[n+3]=Math.cos(theta)*speed
      a[n+4]=random(-.4,1.511)*force
      a[n+5]=Math.sin(theta)*speed
      a[n+6]=c.r
      a[n+7]=c.g*random(.554,1.2)
      a[n+8]=c.b
      a[n+9]=a[n+10]=random(.27,1.04)
      a[n+11]=random(.42,1.342)
      this.remaining=Math.max(this.remaining,a[n+10])
    }
  }
  advance(dt:number,height:number){
    if(this.remaining<=0)return
    this.remaining=0
    const a=this.slots,out=this.packed.array
    let j=0
    for(let i=0;i<cap*12;i+=12){
      if(a[i+9]<=0)continue
      const time=a[i+9]-dt
      a[i+9]=time
      if(time<=0)continue
      this.remaining=Math.max(this.remaining,time)
      const g=6.79
      a[i]+=a[i+3]*dt;a[i+2]+=a[i+5]*dt
      a[i+1]+=dt*(a[i+4]-g*dt*.5);a[i+4]-=g*dt
      if(a[i+1]<.021){
        a[i+1]=.021
        a[i+4]=Math.abs(a[i+4])*.359
        a[i+3]*=.79;a[i+5]*=.79
      }
      out[j++]=a[i];out[j++]=a[i+1];out[j++]=a[i+2]
      out[j++]=time/a[i+10]*a[i+11]
      for(let d=3;d<9;d++)out[j++]=a[i+d]
    }
    const mesh=this.mesh
    mesh.geometry.instanceCount=j/10
    mesh.visible=j>0
    if(!mesh.visible)return
    this.packed.needsUpdate=true
    mesh.material.uniforms.height.value=height
  }
}
