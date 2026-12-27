import {BackSide,BoxGeometry,Data3DTexture,LinearFilter,Mesh,RedFormat,RepeatWrapping,ShaderMaterial,Vector3} from 'three'

/** Tileable turbulence. Bake five frequencies only once instead of paying
 * for octaves per sample of a volume in the middle of a firefight. */
function turbulence(){
  const n=64,plane=n*n,total=plane*n
  const grid=new Float32Array(total),curve=new Float32Array(n)
  const data=new Float32Array(total)
  let seed=68487
  for(let i=0;i<total;i++){
    seed=Math.imul(seed,1664525)+1013904223|0
    grid[i]=seed/2147483648
  }
  for(let band=4;band<=64;band*=2){
    const mask=band-1,stride=n/band,gain=.46*(4/band)**.888
    for(let i=0;i<n;i++){
      const v=i/stride-Math.floor(i/stride)
      curve[i]=v*v*(3-2*v)
    }
    let i=0
    for(let z=0;z<n;z++){
      const back=(z/stride|0)*plane,front=((z/stride+1)&mask)*plane,c=curve[z]
      for(let y=0;y<n;y++){
        const up=(y/stride|0)*n,down=((y/stride+1)&mask)*n,b=curve[y]
        for(let x=0;x<n;x++,i++){
          const l=x/stride|0,r=(l+1)&mask,a=curve[x]
          const top=grid[back+up+l]*(1-a)+grid[back+up+r]*a
          const bottom=grid[back+down+l]*(1-a)+grid[back+down+r]*a
          const high=grid[front+up+l]*(1-a)+grid[front+up+r]*a
          const low=grid[front+down+l]*(1-a)+grid[front+down+r]*a
          data[i]+=gain*((top*(1-b)+bottom*b)*(1-c)+(high*(1-b)+low*b)*c)
        }
      }
    }
  }
  const bytes=new Uint8Array(total)
  for(let i=0;i<total;i++)bytes[i]=Math.max(0,Math.min(255,128+data[i]*164))
  const tex=new Data3DTexture(bytes,n,n,n)
  tex.format=RedFormat
  tex.minFilter=tex.magFilter=LinearFilter
  tex.wrapR=tex.wrapS=tex.wrapT=RepeatWrapping
  tex.needsUpdate=true
  return tex
}

let field:Data3DTexture|undefined
const bounds=new BoxGeometry(2,2,2)
const vertex=/* glsl */`
  varying vec3 at;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    at=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`
const fragment=/* glsl */`
  uniform highp sampler3D field;
  uniform vec3 center;
  uniform float age,frost,radius,steps;
  uniform mat4 projectionMatrix;
  varying vec3 at;
  void main(){
    vec3 ray=normalize(at-cameraPosition);
    vec3 eye=(cameraPosition-center)/radius;
    float along=dot(eye,ray);
    float h=along*along-dot(eye,eye)+1.;
    if(h<=0.)discard;
    h=sqrt(h);
    float nearD=max(.0,-along-h),farD=-along+h;
    if(farD<=nearD)discard;
    float ds=(farD-nearD)/steps;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float dist=nearD+ds*(.288+jitter*.424);
    float first=farD;
    vec4 sum=vec4(0.);
    float lift=age*age*(3.-2.*age);
    float fadeout=1.-smoothstep(.497,.972,age);
    float air=1.-smoothstep(.286,.86,age);
    for(int i=0;i<24;i++){
      if(dist>=farD||sum.a>.989)break;
      vec3 p=eye+ray*dist;
      float elevation=center.y+p.y*radius;
      if(elevation>.018){
        float spread=length(p.xz);
        float dome=length(p*vec3(1.33-lift*.235,1.08,1.33-lift*.235));
        float shelf=length(vec2(spread*1.04,(elevation/radius-.096)*3.56))+.082+lift;
        float d=min(dome,shelf);
        if(d<1.046){
          vec3 q=p*.817+vec3(.11,-age*.446,.186);
          q.y+=spread*.356;
          float cloud=texture(field,q).r;
          vec3 uvw=q.zxy*2.36+vec3(.0,.198,.136-age*.595)+cloud*.226;
          float curl=texture(field,uvw).r;
          float f=cloud*.69+curl*.31-.5;
          float mass=.716-d+f*1.194;
          float density=smoothstep(.0,.429,mass)*smoothstep(.0,.147,elevation);
          float alpha=min(.906,density*ds*11.15)*fadeout;
          float hot=.44+f*.91+mass*.896+air*.421-age*1.532-elevation*.089;
          hot=clamp(hot,0.,1.15);
          vec3 smoke=vec3(.096,.081,.082)+vec3(.236,.232,.228)*clamp(p.y*.51+.413+f*.836,0.,1.);
          vec3 fire=mix(smoke,vec3(.791,.113,.017),smoothstep(.13,.497,hot));
          fire=mix(fire,vec3(1.,.51,.063),smoothstep(.465,.76,hot));
          fire=mix(fire,vec3(1.,.993,.89),smoothstep(.642,1.1,hot));
          vec3 cold=mix(vec3(.064,.222,.523),vec3(.836,.973,1.),smoothstep(.014,.864,hot));
          vec3 c=mix(fire,cold,frost);
          if(sum.a<.073)first=dist;
          sum+=vec4(c,1.)*((1.-sum.a)*alpha*(1.-frost*.563));
        }
      }
      dist+=ds;
    }
    if(sum.a<.012)discard;
    vec3 point=cameraPosition+ray*max(.099,first*radius);
    vec4 clip=projectionMatrix*viewMatrix*vec4(point,1.);
    gl_FragDepth=.5+.5*clip.z/clip.w;
    gl_FragColor=vec4(sum.rgb/sum.a,sum.a*(1.-.249*frost));
  }
`

export function plume(ice:boolean,low:boolean){
  field??=turbulence()
  const mat=new ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
    depthWrite:false,transparent:true,side:BackSide,
    uniforms:{age:{value:.0},frost:{value:+ice},radius:{value:1},center:{value:new Vector3()},field:{value:field},steps:{value:low?11:21}}})
  const m=new Mesh(bounds,mat)
  m.renderOrder=2
  m.name='Glutwolke'
  return m
}
export function drift(m:ReturnType<typeof plume>,origin:Vector3,t:number){
  const u=m.material.uniforms
  const k=1-(1-t)**5
  const r=.461+k*(u.frost.value?2.31:2.763)+t*.408
  m.position.copy(origin)
  m.position.y+=k*.744+t*1.843
  u.center.value.copy(m.position)
  m.scale.setScalar(r*1.005)
  u.radius.value=r
  u.age.value=t
  m.visible=t<.97
}
