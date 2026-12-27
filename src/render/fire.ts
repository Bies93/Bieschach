import {DoubleSide,ShaderMaterial} from 'three'
import type {Lighting} from './light'

/** One instanced sheet for all twelve flames, with the rising small sparks
 * simulated independently in the citadel's point layer. */
export function flameMaterial(light:Lighting){
  return new ShaderMaterial({
    uniforms:{...light},transparent:true,depthWrite:false,side:DoubleSide,
    vertexShader:/* glsl */`
      varying vec2 vUV;
      varying float seed;
      void main(){
        vec3 base=instanceMatrix[3].xyz;
        vec3 eye=cameraPosition-base;
        vec3 tangent=normalize(vec3(eye.z,0.,-eye.x));
        seed=base.x*.63+base.z*3.771;
        vec3 p=base+tangent*position.x*1.711;
        p.y+=uv.y*(1.696+.16*sin(seed*22.3))-.047;
        vUV=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:/* glsl */`
      uniform float t;
      uniform float stage;
      uniform float overhead;
      varying vec2 vUV;
      varying float seed;
      float hash(vec2 p){
        vec3 n=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        n+=dot(n,n.yzx+33.33);
        return fract((n.x+n.y)*n.z);
      }
      float noise(vec2 p){
        vec2 g=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(hash(g),hash(g+vec2(1,0)),u.x),mix(hash(g+vec2(0,1)),hash(g+1.),u.x),u.y);
      }
      float gust(vec2 p){
        return noise(p)*.558+noise(2.139*p)*.273+noise(4.137*p)*.169;
      }
      void main(){
        float x=vUV.x*2.-1.,y=vUV.y;
        float age=t*1.761+seed;
        vec2 p=vec2(x*2.186+seed,y*2.539-age);
        float billow=gust(p);
        float flow=gust(p*1.728+vec2(billow,t*.947));
        float thin=gust(p*vec2(4.086,2.1)+vec2(billow*2.7,age*.169));
        float dx=(billow-.48)*1.132*(.381+y*.83)+.18*sin(t*3.371+seed+y*7.31)*y;
        float origin=abs(x+dx+.14*y*y);
        float body=.921-y*1.119-origin*1.473+.731*(flow-.521)+.383*(billow-.429)+.542*(thin-.477);
        body+=.148*cos(21.86*x+7.13*billow)+.052*cos(40.61*x+flow*6.);
        float heat=clamp(body*1.37,0.,1.);
        float smoke=smoothstep(-.083,.114,body);
        float ember=smoothstep(.017,.201,body);
        vec3 warm=mix(vec3(.837,.169,.028),vec3(1.036,.607,.178),heat);
        warm+=vec3(.047,.336,.51)*pow(heat,3.54);
        vec3 ice=mix(vec3(.03,.152,.713),vec3(.414,.881,1.027),heat);
        ice+=vec3(.352,.292,.061)*pow(heat,4.);
        vec3 col=mix(warm,ice,step(.5,stage)*step(stage,1.5));
        float alpha=(.257*smoke+.589*ember)*(1.-smoothstep(.793,.974,abs(x)))*(1.-smoothstep(.72,.993,y));
        gl_FragColor=vec4(col,alpha*(1.-.91*overhead)*(.833+.167*heat));
      }`
  })
}
