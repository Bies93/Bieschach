import {AdditiveBlending,StreamDrawUsage,BufferAttribute,BufferGeometry,Color,DoubleSide,Group,Mesh,ShaderMaterial,Vector3} from 'three'
import {edge} from '../render/duel'
import type {Warrior} from '../render/rig'

// Sample the actual blade joints on both high and low detail models. The strip
// keeps its width in metres while the camera dives toward a capture.
const span=12
export class Wake {
  surface:Mesh<BufferGeometry,ShaderMaterial>
  along=new Float32Array(span*6)
  phases=new Float32Array(span)
  point=new Vector3()
  count=0
  constructor(public index:number,tint:number){
    const geometry=new BufferGeometry()
    const indices:number[]=[]
    for(let i=1;i<span;i++){
      const n=2*i
      indices.push(n-2,n-1,n,n-1,n+1,n)
    }
    geometry.setIndex(indices)
    geometry.setAttribute('position',new BufferAttribute(this.along,3).setUsage(StreamDrawUsage))
    geometry.setAttribute('age',new BufferAttribute(new Float32Array(span*2),1).setUsage(StreamDrawUsage))
    geometry.setAttribute('rim',new BufferAttribute(Float32Array.from({length:span*2},(_,i)=>i%2),1))
    const material=new ShaderMaterial({
      uniforms:{tone:{value:new Color(tint).convertLinearToSRGB()},energy:{value:0}},
      vertexShader:`
        attribute float age, rim;
        varying vec2 rays;
        void main(){
          rays=vec2(age,rim);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform vec3 tone;
        uniform float energy;
        varying vec2 rays;
        void main(){
          float strength=pow(max(0.,1.-rays.x),1.73)*energy;
          float y=rays.y;
          float streak=smoothstep(.03,1.,y)*.38;
          float sharp=exp(-abs(.963-y)*53.);
          float ghost=exp(-abs(.715-y)*68.)*.24;
          vec3 color=mix(tone,vec3(1.),.634*sharp);
          gl_FragColor=vec4(color,strength*(streak+sharp+ghost));
        }`,
      depthWrite:false,transparent:true,side:DoubleSide,blending:AdditiveBlending
    })
    material.forceSinglePass=true
    this.surface=new Mesh(geometry,material)
    this.surface.frustumCulled=false
    this.surface.visible=false
  }
  record(w:Warrior){
    const role=w.unit.role,t=w.phase
    const lead=role==='queen'&&this.index===0&&(w.stroke===0||w.stroke===3)
    const start=lead?.285:.38
    const end=w.finish?.886:lead?.632:.819
    if(t<start||t>end||this.phases[0]===t){this.surface.visible=t>=start&&t<end&&this.count>1;return}
    const {geometry,material}=this.surface
    this.count=Math.min(span,this.count+1)
    this.along.copyWithin(6,0)
    this.phases.copyWithin(1,0)
    this.phases[0]=t
    for(let i=0;i<2;i++){
      edge(w.matrices,w.mesh.matrix,role,this.index,i?1.012:role==='king'?.338:.271,this.point)
      this.point.toArray(this.along,i*3)
    }
    const age=geometry.getAttribute('age')
    for(let i=0;i<this.count;i++){
      const sample=(t-this.phases[i])/.14
      age.setX(2*i,sample);age.setX(2*i+1,sample)
    }
    age.needsUpdate=geometry.getAttribute('position').needsUpdate=true
    geometry.setDrawRange(0,(this.count-1)*6)
    this.surface.visible=this.count>1
    material.uniforms.energy.value=Math.min(1,(t-start)*13,(end-t)*9)*(role==='king'?.625:1.04)
  }
  dispose(){
    this.surface.removeFromParent()
    this.surface.geometry.dispose();this.surface.material.dispose()
  }
}
export function armTrails(scene:Group,w:Warrior){
  const tone=w.unit.side==='onyx'?0xff6027:w.unit.role==='bishop'?0x4feeff:0xffc15e
  const ribbons=[new Wake(0,tone)]
  if(w.unit.role==='queen')ribbons.push(new Wake(1,0xcca5ff))
  for(const trail of ribbons)scene.add(trail.surface)
  w.poseListener=()=>{for(const trail of ribbons)trail.record(w)}
  return ()=>{w.poseListener=undefined;for(const trail of ribbons)trail.dispose()}
}
