import {type BufferGeometry,Matrix4,Mesh,OrthographicCamera,PlaneGeometry,Scene,ShaderMaterial,Vector2} from 'three'
import {armory,type Lighting} from './light'
import type {World} from './world'

const ease=(t:number)=>t<0?0:t>1?1:t*t*(3-2*t)
const size=.854
const vertex=/* glsl */`
  varying vec2 uv0;
  void main(){
    gl_Position=vec4(position.xy,.991,1.);
    uv0=position.xy;
  }
`
const glass=/* glsl */`
  uniform vec2 aim;
  uniform float zoom,ratio;
  varying vec2 uv0;
  float sat(float x){return clamp(x,0.,1.);}
  void main(){
    vec2 aspect=vec2(ratio,1.);
    vec2 p=(uv0-aim)*aspect/(.854*min(1.,ratio));
    float d=length(p);
    vec3 col=vec3(0.);
    float alpha=0.;
    if(zoom>.001){
      float frame=smoothstep(.911,.993,d);
      float dark=smoothstep(.384,1.02,d)*.387;
      float gloss=pow(sat(.69+p.y*.63-p.x*.176),3.)*smoothstep(.096,.971,d);
      float blue=smoothstep(.714,.953,d)*(1.-smoothstep(.926,1.011,d));
      vec3 lens=mix(vec3(.045,.152,.227),vec3(.113,.617,.668),gloss);
      lens+=blue*(vec3(.014,.028,.138)+vec3(.389,.264,.141)*gloss);
      lens=mix(lens,vec3(.013,.029,.053),frame);
      float coat=(dark+.11*gloss+.137*blue+frame*.72)*zoom;
      alpha=clamp(coat,0.,.952*zoom);
      col=alpha*lens;
      float flare=pow(sat(1.-6.7*abs(d-.861)),2.)*sat(-p.x*.82+p.y*.886-.399);
      col+=vec3(.027,.111,.152)*flare*zoom;
    }
    gl_FragColor=vec4(col,min(1.,alpha));
  }
`

/** A physical eyepiece centred on the aiming point during magnification. */
export class Scope {
  scene=new Scene()
  camera=new OrthographicCamera(-1,1,1,-1,.1,12)
  glass=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    vertexShader:vertex,fragmentShader:glass,transparent:true,premultipliedAlpha:true,depthWrite:false,
    uniforms:{ratio:{value:1},aim:{value:new Vector2()},zoom:{value:0}}
  }))
  mechanism:Mesh<BufferGeometry,ShaderMaterial>
  constructor(model:BufferGeometry,light:Lighting,low:boolean){
    this.camera.position.z=4
    this.mechanism=new Mesh(model,armory(light,low,true))
    this.mechanism.name='Okular'
    this.mechanism.frustumCulled=false
    this.mechanism.rotation.x=Math.PI*.5
    const bones=this.mechanism.material.uniforms.bones.value as Matrix4[]
    for(let i=1;i<=20;i++)bones[i].makeTranslation(0,-37,0)
    this.scene.add(this.mechanism,this.glass)
  }
  update(w:World){
    const zoom=!w.battleCam&&w.tactical<.1&&w.scope>.011&&!w.hideArm?w.scope:0
    this.mechanism.visible=zoom>.353
    if(zoom<.01)return false
    const u=this.glass.material.uniforms
    u.aim.value.copy(w.pointer)
    const ar=u.ratio.value=w.camera.aspect
    u.zoom.value=ease(zoom)
    if(this.camera.right!==ar){
      this.camera.right=ar;this.camera.left=-ar
      this.camera.updateProjectionMatrix()
    }
    if(this.mechanism.visible){
      this.mechanism.position.set(w.pointer.x*ar,w.pointer.y,0)
      this.mechanism.scale.setScalar(size*Math.min(1,ar)*(1+1.1*(1-ease((zoom-.353)/.556))))
    }
    return true
  }
}
