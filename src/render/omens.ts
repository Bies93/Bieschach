/** Field magic lives in the same 3D space as the army, including occlusion. */
import {AdditiveBlending,BufferGeometry,Color,DoubleSide,Mesh,PlaneGeometry,ShaderMaterial,SphereGeometry} from 'three'
import {landforms} from './climate'
import {asset} from '../assets'
import {readHarness} from './cuirass'

const disk=new PlaneGeometry(2,2)
const shell=new SphereGeometry(1,36,26)
const geoNames=['beacon','oculus','campanile','ogive','regulus-0','regulus-1',...landforms] as const
export type Treasure=typeof geoNames[number]
export async function artifacts(){
  const data=await Promise.all(geoNames.map(async key=>{
    const r=await fetch(asset('models/'+key+'.kfm'))
    if(!r.ok)throw Error('Modell fehlt · '+key)
    return [key,readHarness(await r.arrayBuffer())] as const
  }))
  return Object.fromEntries(data) as Record<Treasure,BufferGeometry>
}
export function sigil(color:number,radius=1){
  const mat=new ShaderMaterial({transparent:true,side:DoubleSide,depthWrite:false,blending:AdditiveBlending,
    uniforms:{tone:{value:new Color(color).convertLinearToSRGB()},life:{value:1},age:{value:0}},
    vertexShader:`
      varying vec2 uv0;
      void main(){
        uv0=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 uv0;
      uniform vec3 tone;
      uniform float life;
      uniform float age;
      float line(float d,float w,float aa){return 1.-smoothstep(w,w+aa,abs(d));}
      const float tau=6.28318530718;
      void main(){
        vec2 st=uv0;
        float r=length(st),a=atan(st.y,st.x);
        float px=max(fwidth(r),.0014);
        float b=a+age*.25;
        float l=line(r-.99,.003,px)+.55*line(r-.94,.002,px)+.63*line(r-.685,.005,px)+.47*line(r-.642,.002,px);
        vec2 tile=vec2(fract(24.*b/tau)-.5,(r-.814)*5.5);
        float signet=line(abs(tile.x)+.62*abs(tile.y)-.251,.029,px*3.);
        signet+=line(tile.x,.021,px*2.)*step(abs(tile.y),.46);
        signet+=line(abs(tile.x+tile.y*.264)-.349,.02,px*3.)*step(abs(tile.y),.265);
        l+=signet*smoothstep(.665,.72,r)*(1.-smoothstep(.885,.937,r));
        float spoke=cos(mod(a-.33*age,tau/8.)-tau/16.);
        float star=.241+.644*abs(sin(a*4.-age*1.32));
        l+=line(r*spoke-.557,.002,px)*.65+line(r-star*.718,.003,px*1.3)*.51;
        l+=.117*exp(-abs(r-.82)*4.)+.36*exp(-r*3.1);
        l*=life;
        gl_FragColor=vec4(tone*(1.+.31*l),l);
      }
    `})
  const m=new Mesh(disk,mat)
  m.scale.setScalar(radius);m.rotation.x=-Math.PI*.5;m.position.y=.044
  m.renderOrder=3
  return m
}

export function prism(color:number,radius:number) {
  const mat=new ShaderMaterial({transparent:true,depthWrite:false,side:DoubleSide,blending:AdditiveBlending,
    uniforms:{tone:{value:new Color(color).convertLinearToSRGB()},life:{value:1},age:{value:0}},
    vertexShader:`
      varying vec3 local;
      varying vec3 n;
      varying vec3 v;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        local=position;
        n=normalMatrix*normal;
        v=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader:`
      varying vec3 local,n,v;
      uniform vec3 tone;
      uniform float life;
      uniform float age;
      float hex(vec2 p){
        vec2 h=vec2(1.,1.73205);
        vec2 x=mod(p,h)-h*.5,y=mod(p-h*.5,h)-h*.5;
        vec2 q=abs(dot(x,x)<dot(y,y)?x:y);
        return max(.866025*q.x+.5*q.y,q.y);
      }
      void main(){
        float rim=pow(1.-abs(dot(normalize(n),normalize(v))),2.1);
        vec2 p=vec2(atan(local.z,local.x)*2.86479,asin(clamp(local.y,-1.,1.))*3.34);
        float edge=smoothstep(.455,.491,hex(p))*(1.-smoothstep(.56,.92,abs(local.y)));
        float sheen=pow(max(0.,cos(local.y*3.67-age*4.11)),8.);
        float lit=.041+rim*.412+edge*(.133+sheen*.36)+sheen*.078;
        gl_FragColor=vec4(tone,lit*life);
      }
    `})
  const mesh=new Mesh(shell,mat)
  mesh.scale.setScalar(radius)
  return mesh
}
