import {Mesh,type BufferGeometry,type Group,type ShaderMaterial} from 'three'
import {sides} from './forge'
import {causeway,gateMotion} from './drawbridge'

export type Architecture={campanile:BufferGeometry,ogive:BufferGeometry,'regulus-0':BufferGeometry,'regulus-1':BufferGeometry}

/** One shared mesh per design, a separate bounding sphere for each site.
 * This keeps all towers behind the player out of the narrow scope pass. */
export function fortify(scene:Group,models:Architecture,fixed:ShaderMaterial,low:boolean){
  const put=(model:BufferGeometry,x:number,y:number,z:number,yaw:number,s:number,h=s)=>{
    const part=new Mesh(model,fixed)
    part.scale.set(s*8,h*8,s*8)
    part.rotation.y=yaw
    part.position.set(x,y,z)
    scene.add(part)
    part.updateMatrix();part.matrixAutoUpdate=false
    return part
  }
  // Gate over the drawbridge. Keep the line of sight to the eclipse clear.
  scene.add(new Mesh(causeway(low),fixed))
  put(models.ogive,0,-1.92,27.171,0,1.015,1.617)
  put(models.ogive,0,-4.862,60.021,0,.865,1.263)
  for(const d of sides)for(const q of sides){
    // Leave a clear sightline along the main axis of the bridge.
    put(models.campanile,d*26.733,-1.117,q*27.171,d*q*.438,1.014,1.087)
    put(models.campanile,d*20.287,-.488,q*6.844,-d*q*.194,.691,.639)
    put(models.ogive,d*20.243,-1.318,q*27.171,0,1.297,1.047)
    put(models.ogive,d*23.51,-3.068,q*17.006,Math.atan2(-q*20.327,d*6.446),2.089,1.493)
  }
}

export const fortVertex=/* glsl */`
  ${gateMotion}
  attribute vec2 tag;
  attribute vec3 detail;
  varying vec3 vNorm;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec2 vUV;
  varying vec2 vTag;
  varying float ambient;
  uniform float t;
  uniform float toll;
  void main(){
    vec3 local=position,nn=normal;
    #ifdef USE_INSTANCING
      mat4 frame=modelMatrix*instanceMatrix;
    #else
      mat4 frame=modelMatrix;
    #endif
    pivotBridge(local,nn,tag.y);
    if(tag.y>.5&&detail.x>.5){
      float hammer=step(1.5,tag.y);
      float y=mix(10.48,10.214,hammer)/8.;
      float decay=exp(-max(.0,toll)*.653)*step(.0,toll);
      float tilt=.021*sin(t*1.52+frame[3].x*.046)+
        sin(toll*6.74-.523*hammer)*(.596+.321*hammer)*decay;
      mat2 swing=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt));
      local.xy=swing*(local.xy-vec2(0.,y))+vec2(0.,y);
      nn.xy=swing*nn.xy;
    }
    vWorld=(frame*vec4(local,1.)).xyz;
    mat3 grid=mat3(frame);
    vNorm=grid*(nn/vec3(dot(grid[0],grid[0]),dot(grid[1],grid[1]),dot(grid[2],grid[2])));
    vLocal=position;vUV=uv;vTag=tag;
    ambient=mix(1.,detail.z,step(.5,detail.x));
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  }`

export const masonry=/* glsl */`
  uniform sampler2D masonry;
  uniform float toll;
  varying float ambient;
  float tollLight(){
    return step(.0,toll)*exp(-max(0.,toll)*.61)*(.726+.274*cos(8.67*toll));
  }
  vec3 walls(vec2 plane,vec3 n,vec3 view,int m){
    float size=m==18?.318:m==19?.263:.343;
    vec2 p=plane*size;
    vec2 uv=vec2(.004,.504)+fract(p)*.491;
    vec2 dx=dFdx(p)*.491,dy=dFdy(p)*.491;
    vec3 face=textureGrad(masonry,uv,dx,dy).rgb;
    float grit=steelGrain(vWorld*.629);
    float diffuse=dot(face,vec3(.247,.49,.263));
    vec3 color=mix(face,vec3(diffuse),.74)*vec3(.627,.717,.865);
    float slope=max(.0,n.y);
    color*=(m==19?.679:m==56?1.138:m==58?1.411:1.);
    color*=.834+grit*.247+smoothstep(.2,.8,slope)*.21;
    float occlusion=1.-.302*(1.-smoothstep(.0,.646,vWorld.y));
    if(length(dx)+length(dy)<.023){
      vec2 t0=vec2(.0011,.0);
      float hx=textureGrad(masonry,uv+t0.xy,dx,dy).g-textureGrad(masonry,uv-t0.xy,dx,dy).g;
      float hy=textureGrad(masonry,uv+t0.yx,dx,dy).g-textureGrad(masonry,uv-t0.yx,dx,dy).g;
      color+=clamp((hx*.38+hy)*.303,-.086,.096);
      color+=.147*max(.0,hy-hx)*p4(1.-sat(dot(view,n)));
    }
    return color*occlusion;
  }`
