/** Terrain attached to actual parts of the bridge. The level is selected
 * in Citadel.update so the depth, scope and cinematic passes see the same
 * geometry. All lengths in the Blender source use the belfry's scale. */
import {Group,InstancedMesh,Matrix4,Mesh,ShaderMaterial,DoubleSide,type BufferGeometry,type Texture} from 'three'
import {common,type Lighting} from './light'
import {sides} from './forge'

export const landforms=['cornice-0','snowcap-0','serac-0','fumarole-0'] as const
export type Landforms=Record<typeof landforms[number],BufferGeometry>
const terrainVertex=/* glsl */`
  attribute vec2 tag;
  attribute vec3 detail;
  varying vec2 vUV;
  varying vec2 vTag;
  varying vec3 vNorm;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying float isolation;
  uniform float t;
  void main(){
    #ifdef USE_INSTANCING
    mat4 frame=modelMatrix*instanceMatrix;
    #else
    mat4 frame=modelMatrix;
    #endif
    vLocal=position;vUV=uv;vTag=tag;
    isolation=.327+.673*detail.z;
    vec3 loc=position;
    if(tag.x>75.5){
      float a=1.-uv.y*2.;
      loc.z+=a*.009*cos(16.13*uv.y+3.517*t+loc.x);
      loc.x+=.006*a*sin(5.83*uv.y+1.93*t+42.*uv.x);
    }
    vWorld=(frame*vec4(loc,1.)).xyz;
    mat3 grid=mat3(frame);
    vNorm=grid*(normal/vec3(dot(grid[0],grid[0]),dot(grid[1],grid[1]),dot(grid[2],grid[2])));
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  }`
const terrainFragment=/* glsl */`
  ${common}
  varying float isolation;
  uniform sampler2D climate;
  uniform float overhead;
  uniform float wrath;
  void main(){
    int m=int(vTag.x+.5);
    vec3 n=normalize(vNorm);
    vec3 v=normalize(cameraPosition-vWorld);
    if(dot(n,v)<0.)n=-n;
    vec3 L=normalize(vec3(-.69,.874,.42));
    float brightness=sat(dot(n,L));
    float fresnel=p4(1.-sat(dot(v,n)));
    vec3 sampleA=texture2D(climate,vUV,-.326).rgb;
    float rough=steelGrain(vWorld*.72)-.5;
    float warm=step(1.5,stage);
    vec3 c=vec3(0.);
    if(m==70||m==72){
      // A dense blue core and subsurface fractures. A second UV sample
      // follows the angle of incidence while the reflection faces the sky.
      float tip=step(70.5,vTag.x);
      vec2 offset=vec2(dot(v.xz,vec2(.826,.514)),v.y)*.013;
      vec2 inside=clamp(vUV+offset*(.467+fresnel),vec2(.005,.505),vec2(.495,.995));
      vec3 deep=texture2D(climate,inside,1.722).rgb;
      // Sample at rock scale instead of stretching one UV island from the
      // valley floor to the summit. Mirrored coordinates retain continuity.
      vec2 ridge=vec2(dot(vWorld.xz,vec2(.191,.153)),vWorld.y*.169+vWorld.x*.023);
      ridge=abs(fract(ridge*.5)*2.-1.);
      vec3 strata=texture2D(climate,vec2(.012,.512)+ridge*.476).rgb;
      float fissure=smoothstep(.315,.841,mix(sampleA.r,strata.r,tip*.857));
      vec3 ref=environment(reflect(-v,normalize(n+vec3(rough*.115,.04,-rough*.093))),2.437);
      c=(sampleA*.419+deep*.371)*(.735+brightness*.543);
      c=mix(c,c*.34+strata*vec3(.491,.433,.426),tip);
      c+=vec3(.572,.798,.964)*(.119+fissure*.352);
      c+=ref*(.188+.335*fresnel)+vec3(.216,.396,.465)*fresnel;
      c+=vec3(.248,.738,.934)*wrath*(.046+.332*fissure+.114*fresnel);
      c*=.976-.137*tip;
      c*=isolation;
    }else if(m==71||m==73){
      float a=.723+.277*sampleA.b+.217*rough;
      c=vec3(.706,.826,.949)*a*(.74+.443*brightness);
      c+=vec3(.291,.45,.513)*fresnel;
      c+=vec3(.317,.398,.533)*smoothstep(.764,.94,rough+.492)*pow(sat(dot(reflect(-v,n),L)),8.);
      c*=isolation;
    }else if(m==76){
      // Laminar flowing lava separates into streaks on the way down.
      float u=(vUV.x-.51)*2.1,h=1.-vUV.y*2.;
      float phase=t*.364+vWorld.x*.041;
      float streak=.5+.5*sin(37.8*u+sin(47.*u)*.67+2.32*h);
      float drift=fract(h*1.638-phase*.729+.08*streak);
      vec2 lava=vec2(.516+.469*(.076+.827*u),.022+.448*abs(drift*2.-1.));
      vec3 sheet=texture2D(climate,lava).rgb;
      float temp=.291+.216*streak+.127*cos(phase*7.+u*12.2)-.561*p4(abs(u*2.-1.));
      float molten=smoothstep(.071,.625,sheet.r-sheet.b);
      temp+=.341*molten+.154*rough+.079*wrath;
      c=mix(vec3(.185,.055,.046),vec3(.924,.219,.021),smoothstep(.073,.631,temp));
      c+=vec3(.202,.561,.228)*smoothstep(.601,1.,temp);
      c*=.663+.287*sheet.r+.265*molten;
    }else{
      float rim=sat(1.-abs(n.y));
      float seams=max(.0,sampleA.r-.941*sampleA.b);
      float pulse=.679+.173*sin(vWorld.y+vWorld.x*.41+t*1.351)+.33*wrath;
      vec3 coal=sampleA*vec3(.719,.618,.675)*isolation;
      c=coal*(.47+.486*brightness+.137*rough);
      c+=vec3(.982,.173,.027)*pulse*(seams*1.43+.164*rim/(.781+abs(vWorld.y+3.1)));
      c+=vec3(.391,.117,.047)*p4(sat(dot(n,normalize(vec3(.263,-.79,.34)))))*pulse;
    }
    float d=distance(vWorld,cameraPosition);
    float mist=smoothstep(12.,57.,d);
    c=mix(c,mistColor(),mist*.521);
    if(vWorld.y<-2.12){
      vec3 bed=undercloud(-v)+vec3(.149,.027,.008)*warm;
      c=mix(c,bed,smoothstep(2.12,8.27,-vWorld.y)*.917);
    }
    c*=1.-overhead*.58;
    gl_FragColor=vec4(c,1.);
  }`

export class Climate {
  root=new Group()
  private banks=new Group()
  private ice=new Group()
  private basalt=new Group()
  private snowMaterial:ShaderMaterial
  constructor(light:Lighting,map:Texture,models:Landforms,low:boolean){
    const material=this.snowMaterial=new ShaderMaterial({
      vertexShader:terrainVertex,fragmentShader:terrainFragment,side:DoubleSide,
      uniforms:{...light,climate:{value:map},overhead:{value:0},wrath:{value:0}}
    })
    this.root.add(this.banks,this.ice,this.basalt)
    const mould=(group:Group,id:keyof Landforms,x:number,y:number,z:number,yaw:number,s:number,h=s)=>{
      const mesh=new Mesh(models[id],material)
      mesh.scale.set(s*8,h*8,s*8);mesh.position.set(x,y,z);mesh.rotation.y=yaw
      mesh.updateMatrix();mesh.matrixAutoUpdate=false
      group.add(mesh)
    }
    const arch=(x:number,y:number,z:number,yaw:number,s:number,h:number)=>mould(this.ice,'cornice-0',x,y,z,yaw,s,h)
    const caps:Matrix4[]=[]
    const cap=(x:number,y:number,z:number,a:number,w=1,h=1)=>{
      const m=new Matrix4().makeRotationY(a)
      m.multiply(new Matrix4().makeScale(w*8,h*8,w*8))
      caps.push(m.setPosition(x,y,z))
    }
    arch(0,-1.92,27.171,0,1.015,1.617)
    for(const d of sides)for(const q of sides){
      const theta=Math.atan2(-q*20.327,d*6.446)
      arch(d*23.51,-3.068,q*17.006,theta,2.089,1.493)
      if(!low)arch(d*20.243,-1.318,q*27.171,0,1.297,1.047)
      for(const x of [3.84,5.64,7.27,10.48])cap(d*x,.702,q*11.712,q===1?Math.PI:0)
      for(const z of q<0?[4.92,9.78]:[0,4.92,9.78])cap(11.698*d,.745,z*q,-d*Math.PI/2,1.121,1.3)
      if(!low)for(let j=0;j<=16;j+=4)cap(d*3.302,-j*.125+.995,q*(12.022+j*.709),-d*Math.PI/2,.83,.94)
      // None of the foreground meshes enters the playable footprint.
      for(const [x,y,z,a,s,h] of [
        [20.77,-9.41,7.727,.421,.929,1.096],[27.823,-8.179,26.043,1.382,1.358,1.085],
        [18.12,-6.882,17.92,1.149,.799,.769],
      ]){
        if(low&&x>27)continue
        const heading=Math.atan2(-x*d,-z*q)
        mould(this.ice,'serac-0',x*d,y,z*q,a*d*q,s,h*(1+.043*d*q))
        mould(this.basalt,'fumarole-0',x*d,y-.343,z*q,heading,s,h*(1.-.033*d*q))
      }
    }
    const blocks=new InstancedMesh(models['snowcap-0'],material,caps.length)
    caps.forEach((value,i)=>blocks.setMatrixAt(i,value))
    this.banks.add(blocks)
  }
  update(stage:number,overhead:number,alarm:boolean,low:boolean){
    const far=overhead>(low?.454:.879)
    this.banks.visible=stage===1&&!far
    this.ice.visible=stage===1&&!far
    this.basalt.visible=stage===2&&!far
    this.snowMaterial.uniforms.overhead.value=overhead
    this.snowMaterial.uniforms.wrath.value=alarm?1:0
  }
}
