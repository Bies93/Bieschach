import {
  DepthTexture,Mesh,PlaneGeometry,Scene,ShaderMaterial,Vector2,WebGLRenderTarget,
  type PerspectiveCamera,type WebGLRenderer
} from 'three'

/** One depth-aware pass, used by close-up cameras only. Depth is reconstructed
 * in metres. Only accept light from samples whose blur disc reaches the pixel.
 * An in-focus silhouette consequently cannot smear into the distant sky. */
export class Lens {
  readonly screen=new Scene()
  private color=new WebGLRenderTarget(1,1,{depthTexture:new DepthTexture(1,1),samples:2})
  private geo=new PlaneGeometry(2,2)
  private shader=new ShaderMaterial({
    uniforms:{
      frame:{value:this.color.texture},depthMap:{value:this.color.depthTexture},
      planes:{value:new Vector2()},px:{value:new Vector2()},
      distance0:{value:1},aperture:{value:1},sunrise:{value:0}
    },
    vertexShader:`
      varying vec2 tex;
      void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 tex;
      uniform sampler2D frame,depthMap;
      uniform vec2 planes,px;
      uniform float distance0,aperture,sunrise;
      float circle(vec2 uv) {
        float z=texture2D(depthMap,uv).r;
        float invDist=(1.-z)/planes.x+z/planes.y;
        return clamp(1.-distance0*invDist,-1.,1.);
      }
      void main() {
        vec3 base=texture2D(frame,tex).rgb;
        float cd=circle(tex);
        float rad=abs(cd);
        vec3 color=base;
        if(rad>.045){
          vec3 sum=base*base; float total=1.;
          // Vogel disc. A small fixed sample rotation avoids rings around the
          // fires. Keep it stationary so a paused view never shimmers.
          float phase=fract(dot(floor(gl_FragCoord.xy),vec2(.75487767,.56984029)))*6.283185;
          vec2 dir=vec2(cos(phase),sin(phase));
          for (int i=0;i<19;++i){
            float r=sqrt((float(i)+.51)/19.)*rad;
            vec2 uv=tex+px*dir*r*aperture;
            vec3 c=texture2D(frame,uv).rgb;
            float b=circle(uv);
            float weight=cd<0. ? 1.:smoothstep(r-.157,r+.011,b);
            float glow=smoothstep(.71,.994,max(c.r,max(c.b,c.g)));
            float w=weight*(1.+glow*1.35);
            sum+=c*c*w;total+=w;
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
          }
          color=mix(base,sqrt(sum/total),smoothstep(.045,.23,rad));
        }
        vec2 d=tex-.5;
        float corners=smoothstep(.051,.471,dot(d,d));
        color=clamp((color-.39)*1.047+.397,.0,1.)*(1.-.317*corners);
        color+=vec3(.034,.009,-.026)*smoothstep(.41,.94,color.r);
        if(sunrise>0.){
          color*=mix(vec3(1.),vec3(1.235,1.108,.907),sunrise);
          color+=sunrise*vec3(.317,.194,.079)*smoothstep(.04,.98,tex.y);
        }
        gl_FragColor=vec4(color,1.);
      }
    `,
    depthTest:false,depthWrite:false
  })
  constructor(){
    const quad=new Mesh(this.geo,this.shader)
    quad.frustumCulled=false
    this.screen.add(quad)
  }
  warmup(renderer:WebGLRenderer,cam:PerspectiveCamera){
    renderer.setRenderTarget(this.color)
    renderer.clear()
    renderer.setRenderTarget(null)
    this.shader.uniforms.planes.value.set(cam.near,cam.far)
    renderer.render(this.screen,cam)
  }
  release(){
    // Return the full-resolution targets while retaining the compiled shader.
    this.color.setSize(1,1)
  }
  draw(renderer:WebGLRenderer,scene:Scene,cam:PerspectiveCamera,distance:number,strength:number,sun=0){
    const u=this.shader.uniforms
    const width=renderer.domElement.width,height=renderer.domElement.height
    this.color.setSize(width,height)
    u.px.value.set(1/width,1/height)
    u.planes.value.set(cam.near,cam.far)
    u.distance0.value=Math.max(cam.near,distance)
    u.aperture.value=Math.min(15,strength*height/90)
    u.sunrise.value=sun
    renderer.setRenderTarget(this.color)
    renderer.clear()
    renderer.render(scene,cam)
    renderer.setRenderTarget(null)
    renderer.clear()
    renderer.render(this.screen,cam)
  }
  dispose(){
    this.color.dispose()
    this.geo.dispose()
    this.shader.dispose()
  }
}
