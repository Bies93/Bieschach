import {DoubleSide,Matrix4,ShaderMaterial} from 'three'
import type {Lighting} from './light'
import {JOINTS} from './forge'
import {stillCloth} from './mantle'

export const fabricWind=/* glsl */`
  #ifdef HARNESS
  uniform vec3 cloth[30];
  #endif
  vec3 bendCloth(vec3 loc,vec2 tag,vec2 coord,float t,float drift,inout vec3 basis) {
    #ifdef HARNESS
    if(tag.x>52.5&&tag.x<53.5){
      float a=coord.y*coord.y;
      float breeze=drift+t*3.7-loc.y*5.68+coord.x*1.1;
      loc.x+=a*(.012*sin(breeze)+.005*cos(breeze*2.39));
      loc.z-=a*(.014+.011*sin(breeze*1.2));
    }
    if(tag.y>8.5&&tag.y<9.5&&coord.y>.0){
      vec2 grid=clamp(coord,0.,1.)*vec2(4.,5.);
      vec2 origin=min(floor(grid),vec2(3.,4.));
      vec2 w=grid-origin;
      int i=int(.25+origin.x+5.*origin.y);
      vec3 a=cloth[i],b=cloth[i+1],c=cloth[i+5],d=cloth[i+6];
      vec3 top=mix(a,b,w.x),hem=mix(c,d,w.x);
      loc+=mix(top,hem,w.y);
      // The differential of the displacement changes the normals too.
      vec3 du=mix(b-a,d-c,w.y),dv=hem-top;
      basis.xy+=vec2(-dot(basis,du)*4.85,dot(basis,dv)*3.49);
    }
    #endif
    if(tag.y>29.5&&tag.y<31.5) {
      float amt=clamp(1.177-loc.y,0.,1.);
      loc.z+=amt*.032*sin(4.41*t+drift+loc.x*19.26-loc.y*8.6);
      loc.x+=amt*.014*cos(3.9*t+drift+loc.y*6.71);
    }
    if(tag.x>49.5&&tag.x<50.5){
      float a=coord.x;
      float flutter=7.253*a+drift-5.06*t;
      loc.x+=a*(.063*sin(flutter)+.044*cos(t*3.4+drift));
      loc.y+=a*(.012*cos(2.42*flutter+coord.y*1.41)+.017*sin(t*4.9+drift));
    }
    return loc;
  }
`

// A single, skinned caster per soldier serves two passes. The sun pass records
// the height nearest to the light and a silhouette mask. The other pass folds
// the view at the marble surface and paints a deliberately soft reflected image.
export function projectionMaterial(l:Lighting){
  return new ShaderMaterial({
    uniforms:{
      bones:{value:[]},cloth:{value:stillCloth},mode:{value:0},flip:{value:new Matrix4()},side:{value:0},
      warden:l.warden,helms:l.helms,destrier:l.destrier,damask:l.damask,aegis:l.aegis,t:l.t,drift:{value:0},
    },
    vertexShader:`
      attribute vec2 tag;
      attribute vec3 detail;
      uniform mat4 bones[${JOINTS}];
      uniform mat4 flip;
      uniform float mode, t, drift;
      varying vec3 vNormalMap;
      varying float vHeight;
      varying vec2 vUV;
      varying float type;
      #define HARNESS
      ${fabricWind}
      void main(){
        mat4 b=bones[int(tag.y+.5)];
        if(detail.y>.0)b=b*(1.-detail.y)+bones[int(detail.x+.5)]*detail.y;
        vec3 basis=normal;
        vec3 local=bendCloth(position,tag,uv,t,drift,basis);
        vec3 q=(modelMatrix*b*vec4(local,1.)).xyz;
        vHeight=q.y;
        vUV=uv;
        vNormalMap=mat3(modelMatrix)*mat3(b)*basis;
        type=tag.x;
        gl_Position=mode>.5 ? flip*vec4(q,1.) : vec4((q.xz+q.y*vec2(.713,-.57))/11.5,.963-q.y*.344,1.);
      }
    `,
    fragmentShader:`
      uniform float side,mode;
      uniform sampler2D warden,helms,destrier,damask,aegis;
      varying vec3 vNormalMap;
      varying float vHeight;
      varying vec2 vUV;
      varying float type;
      void main(){
        if(mode<.5){
          gl_FragColor=vec4(0.,1.-vHeight*.18,0.,1.);
          return;
        }
        if(vHeight<0.)discard;
        int m=int(type+.5);
        vec3 c=mix(vec3(.23,.29,.357),vec3(.17,.117,.127),side);
        if(m>=30 && m<50) {
          c=m==31||m==34?texture2D(aegis,vUV,1.8).rgb:m>=48?texture2D(damask,vUV,1.8).rgb:m>=44?texture2D(destrier,vUV,1.8).rgb:m>=40?texture2D(helms,vUV,1.8).rgb:texture2D(warden,vUV,1.8).rgb;
          c*=mix(vec3(.96,1.09,1.27),vec3(.79,.62,.65),side);
        }
        if(m==53)c=vec3(.035,.045,.055);
        if(m==1||m==9)c=vec3(.782,.477,.14);
        if(m==3)c=mix(vec3(.767,.746,.698),vec3(.457,.032,.066),side);
        if(m==7||m==25||m==50)c=mix(vec3(.055,.185,.193),vec3(.342,.03,.046),side);
        float diffuse=abs(dot(normalize(vNormalMap),normalize(vec3(-.69,.874,.42))));
        gl_FragColor=vec4(c*(.587+diffuse*.714),1.);
      }
    `,
    side:DoubleSide,depthTest:true,depthWrite:true,
  })
}

export const sunShadow=/* glsl */`
  uniform sampler2D solar;
  uniform float sunTexel;
  float contactPCF(vec2 p,float h){
    float above=h-texture2D(solar,p).g;
    return smoothstep(.0012,.0118,above);
  }
  float shelter(vec3 positionInWorld,vec3 vertexNormal){
    vec2 p=(positionInWorld.xz+positionInWorld.y*vec2(.713,-.57))/23.+.5;
    float slope=1.-abs(dot(vertexNormal,normalize(vec3(-.713,1.,.57))));
    float h=1.-positionInWorld.y*.18-.004-.0062*slope;
    vec2 a=sunTexel*vec2(.47,.96);
    float k=contactPCF(p,h)*2.;
    k+=contactPCF(p+a,h);
    k+=contactPCF(p-a,h);
    k+=contactPCF(p+vec2(a.y,-a.x),h);
    k+=contactPCF(p+vec2(-a.y,a.x),h);
    return k/6.;
  }
`
