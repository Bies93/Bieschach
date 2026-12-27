import {AdditiveBlending,Group,IcosahedronGeometry,Mesh,ShaderMaterial,Sprite,Texture,TorusGeometry} from 'three'
import {SpriteMaterial,MeshBasicMaterial} from '../render/display'

const globe=new IcosahedronGeometry(.173,4)
const ring=new TorusGeometry(.223,.008,6,40)
const arc=new TorusGeometry(.249,.014,7,30,Math.PI*1.63)
const plasma=/*glsl*/`
  uniform float t;
  varying vec3 v;
  varying vec3 n;
  varying vec3 eye;
  float noise(vec3 p){
    vec3 u=fract(p);
    u=u*u*(3.-2.*u);
    vec3 tile=floor(p);
    vec3 a=vec3(19.73,44.38,91.37);
    float i=dot(tile,a);
    vec4 r=fract(sin(i+vec4(0.,a.x,a.y,a.y+a.x))*43471.23);
    vec4 s=fract(sin(i+a.z+vec4(0.,a.x,a.y,a.y+a.x))*43471.23);
    vec4 k=mix(r,s,u.z);
    return mix(mix(k.x,k.y,u.x),mix(k.z,k.w,u.x),u.y);
  }
  void main(){
    vec3 p=v*2.7;
    vec3 drift=vec3(.129,-.721,.224)*t;
    float field=noise(p+drift)*.65+noise(p*2.71+drift)*.25+noise(p*6.28-drift)*.1;
    float crest=1.-smoothstep(.0,.158,abs(field-.535));
    float glow=pow(1.-clamp(dot(normalize(n),normalize(eye)),0.,1.),2.);
    vec3 c=mix(vec3(.393,.012,.016),vec3(1.,.276,.033),field);
    c+=vec3(.77,.42,.094)*crest+vec3(.86,.87,.566)*pow(crest,5.)+vec3(1.,.498,.159)*glow;
    gl_FragColor=vec4(c,1.);
  }`

/** A small, readable core and two metal arcs keep the projectile visible against the sky. */
export class Cinder extends Group{
  skin=new ShaderMaterial({
    uniforms:{t:{value:0}},fragmentShader:plasma,
    vertexShader:`
      varying vec3 v;
      varying vec3 n;
      varying vec3 eye;
      void main(){
        v=normalize(position);
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        n=normalMatrix*normal;
        eye=-mv.xyz;
      }`
  })
  bronze=new MeshBasicMaterial({color:0x91200d})
  light=new MeshBasicMaterial({color:0xffb03e})
  corona:SpriteMaterial
  curl=new Mesh(arc,this.bronze)
  constructor(halo:Texture){
    super()
    this.corona=new SpriteMaterial({map:halo,color:0xff4716,blending:AdditiveBlending,depthWrite:false,opacity:1.55})
    const aura=new Sprite(this.corona)
    aura.scale.setScalar(1.7)
    this.curl.rotation.y=.773
    this.add(new Mesh(globe,this.skin),new Mesh(ring,this.light),this.curl,aura)
  }
  update(time:number,scale=1){
    this.skin.uniforms.t.value=time
    this.rotation.set(time*1.74,time*1.653,time*2.062)
    this.curl.rotation.z=-time*4.881
    this.scale.setScalar(scale*(1+.0491*Math.sin(time*18.221)))
  }
  dispose(){
    this.removeFromParent()
    this.corona.dispose();this.skin.dispose();this.light.dispose();this.bronze.dispose()
  }
}
