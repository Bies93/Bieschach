import {Frustum,Sphere,BufferGeometry,CanvasTexture,Color,DoubleSide,Group,LinearFilter,Matrix4,Mesh,LinearMipmapLinearFilter,PerspectiveCamera,OrthographicCamera,RGBAFormat,Scene,ShaderMaterial,Vector3,WebGLRenderTarget,WebGLRenderer} from 'three'
import {projectionMaterial} from './projection'
import {stillCloth} from './mantle'
import {Forge,Steel as M,sides} from './forge'
import {common,type Lighting} from './light'
import {file,rank,square} from '../engine/model'

export const T=2.5
export const pos=(sq:number,y=0)=>new Vector3((file(sq)-3.5)*T,y,(3.5-rank(sq))*T)
export const getSquare=(v:Vector3)=>{
  const x=Math.floor(v.x/T+4),z=Math.floor(v.z/T+4)
  return x>=0&&x<8&&z>=0&&z<8?square(x,7-z):null
}
export const sceneVertex=/* glsl */`
  attribute vec2 tag;
  varying vec3 vNorm;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec2 vUV;
  varying vec2 vTag;
  void main(){
    #ifdef USE_INSTANCING
      vWorld=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      vNorm=mat3(instanceMatrix)*normal;
    #else
      vWorld=(modelMatrix*vec4(position,1.)).xyz;
      vNorm=normal;
    #endif
    vLocal=position;vUV=uv;vTag=tag;
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  }`

const groundFragment=/* glsl */`
  ${common}
  uniform sampler2D silhouettes;
  uniform sampler2D likeness;
  uniform mat4 mirrorVP;
  uniform float polished;
  uniform sampler2D symbols;
  uniform float overhead;
  uniform vec3 flashPoint;
  uniform float flash;
  uniform float shadowTexel;
  uniform sampler2D climate;
  float shadow(vec2 p){
    vec2 uv=p/23.+.5;
    vec2 caster=texture2D(silhouettes,uv).rg;
    // Narrow the filter at a boot's point of contact. The green channel
    // is the inverse height of the nearest caster, in units of .18/metre.
    float s=shadowTexel*mix(.49,1.31,sat((1.-caster.g)*2.77));
    float k=caster.r*2.;
    k+=texture2D(silhouettes,uv+vec2(s,s)).r;
    k+=texture2D(silhouettes,uv+vec2(s,-s)).r;
    k+=texture2D(silhouettes,uv+vec2(-s,s)).r;
    k+=texture2D(silhouettes,uv+vec2(-s,-s)).r;
    return k/6.;
  }
  float glow(vec2 center) {
    vec2 q=abs(vWorld.xz)-center;
    return 3./(3.+dot(q,q));
  }
  // Intersect a reflected ray with the height of the fires. Fold the
  // perimeter into one quadrant, then find the distance from that ray to
  // the closest cresset. This widens a glint at grazing angles without
  // rendering the architecture into the soldier reflection pass.
  float firelight(vec2 p,vec3 r,float grain) {
    float reach=(1.926+grain*.603)/max(.092,r.y);
    vec2 point=p+r.xz*reach;
    vec2 q=abs(point),axis=r.xz*sign(point);
    vec2 a=q-vec2(11.65,q.y>4.92?7.4:2.44),b=q-vec2(8.98,11.76);
    float k=min(dot(a,a)-sq(dot(a,axis)),dot(b,b)-sq(dot(b,axis)));
    float spread=.157+.0064*sq(reach);
    float lobe=spread/(spread+max(0.,k));
    return sq(lobe)*smoothstep(.069,.183,r.y)*(.873+.925*grain)/(1.+spread*.693);
  }
  void main(){
    vec2 p=vWorld.xz;
    vec2 block=p*.4+4.;
    vec2 cell=floor(block);
    vec2 f=fract(block);
    vec2 a=abs(f-.5);
    float h=max(a.x,a.y);
    int m=int(vTag.x+.5);
    vec3 n=normalize(vNorm);
    if(n.y<-.01)n=-n;
    vec3 view=normalize(cameraPosition-vWorld);
    vec3 c;
    float s=shadow(p);
    float g=steelGrain(.43*vWorld)-.5;
    float glowStrength=glow(vec2(11.636,7.4))+glow(vec2(11.64,2.44))+glow(vec2(8.9,11.74));
    if (m==17) {
      float black=mod(cell.x+cell.y,2.);
      // Cut every slab from a different part of a quarry image. Keep the
      // rotated corners within the quadrant even under grazing mip filters.
      float seed=fract(sin(dot(cell+1.,vec2(21.782,76.327)))*7193.714);
      float phi=seed*6.2831853;
      vec2 along=vec2(cos(phi),sin(phi));
      mat2 spin=mat2(along,vec2(-along.y,along.x));
      vec2 key=fract(seed*vec2(761.34,97.61));
      vec2 uv=spin*(f-.5)*(.246+.038*key.x)+.25+(key-.5)*.064;
      vec3 stone=texture2D(atlas,uv+vec2(black*.5,.5),-.28).rgb;
      float v=.836+.1*seed;
      vec3 pale=vec3(.895,.936,1.02)*stone*v;
      vec3 dark=vec3(.046,.072,.118)+vec3(.79,.921,1.)*stone*.758;
      c=mix(pale,dark,black);
      c*=.976+g*.34;
      float vein=0.;
      float cold=step(.5,stage)-step(1.5,stage);
      float hot=step(1.5,stage);
      vec3 ore=vec3(0.);
      if(cold>.5){
        vec2 st=uv+vec2(0.,.5);
        ore=texture2D(climate,st,-.35).rgb;
        vein=smoothstep(.327,.861,ore.r);
        vec3 depths=texture2D(climate,st+.014*view.xz,1.18).rgb;
        float snow=smoothstep(.38,.57,h+.08*ore.r+.075*g);
        float visibility=.94-.57*overhead;
        vec3 floe=mix(c,ore*(.683+.116*black),.26)+depths*vec3(.027,.051,.056);
        c=mix(c,floe,visibility);
        c+=vec3(.37,.591,.712)*vein*(.182+.24*black)*visibility;
        c=mix(c,vec3(.778,.853,.887),snow*(.173-.108*overhead));
        g+=.112*(ore.r-.347)*visibility;
      }else if(hot>.5){
        ore=texture2D(climate,uv+vec2(.5,0.),-.241).rgb;
        vein=smoothstep(.097,.487,ore.r-ore.b);
        float base=1.-overhead*.57;
        c=mix(c,c*vec3(.814,.737,.682)+ore*vec3(.189,.16,.152),base*(.55+.394*black));
        c+=vec3(.378,.059,.009)*vein*(.274+.519*black)*base;
        g+=.116*(ore.g-.21);
      }
      float bevel=smoothstep(.479,.497,h);
      if (bevel>.01 && n.y>.2) {
        vec2 shift=vec2(0.);
        if(a.x>a.y)shift.x=sign(f.x-.5);else shift.y=sign(f.y-.5);
        n=normalize(vec3(shift.x*bevel*.72,1.,shift.y*bevel*.72));
        c*=1.-bevel*.26;
      }
      vec3 L=normalize(vec3(-.69,.874,.42));
      float fresnel=p4(1.-sat(dot(n,view)));
      vec3 r=reflect(-view,normalize(n+vec3(g*.14,0.,g*.092)));
      vec3 e=environment(r,3.);
      c*=.693+.427*max(dot(L,n),0.);
      // Premultiplied blurred samples fade into the sky as the ray leaves the slab.
      if(polished>.0){
        vec4 clip=mirrorVP*vec4(vWorld,1.);
        vec2 screen=clip.xy/max(.001,clip.w)*.5+.5;
        float falloff=smoothstep(.0,.062,min(screen.x,1.-screen.x))*smoothstep(.0,.051,min(screen.y,1.-screen.y));
        vec4 mirror=texture2D(likeness,screen+vec2(.004,.006)*g,1.51+.71*black);
        float mask=falloff*polished*(1.-bevel);
        c=mix(c,c*(1.-mirror.a)+mirror.rgb,mask*(.159+.081*black+.251*fresnel));
        e=e*(1.-mirror.a*mask)+mirror.rgb*mask;
      }
      c+=e*(.123+fresnel*.495);
      c+=amber()*pow(sat(dot(L,r)),28.)*.416;
      c+=pow(sat(dot(normalize(vec3(.05,.21,-.98)),r)),45.)*vec3(.368,.319,.246);
      float corner=.5-h;
      float inner=.5-min(a.x,a.y);
      float aa=clamp(.541*fwidth(h),.0009,.03);
      float lines=sat((.0016+aa-abs(corner-.036))/(2.*aa))*min(1.,.0032/aa);
      float mark=step(.02,corner)*sat((.0025+aa-abs(inner+corner-.128))/(2.*aa))*min(1.,.005/aa)*step(inner,.107);
      float stud=step(inner+corner,.083)*step(.021,corner);
      float metal=max(max(lines*.47,mark*.7),stud*.79);
      c=mix(c,vec3(.776,.617,.319)*(.974+g*.81),metal*(.366+.346*black));
      vec3 sun=radianceTint(skylight(vWorld));
      c*=mix(sun,vec3(.858,.921,.988),overhead*.691);
      c*=mix(vec3(.352,.437,.571),vec3(1.),s);
      float flicker=.946+.071*sin(t*8.731+abs(p.y))+.057*sin(t*13.1+abs(p.x));
      float glowLevel=glowStrength*(.211+.477*fresnel);
      if(overhead<.99)glowLevel+=firelight(p,r,g)*(1.-bevel)*(1.-overhead)*(.748+.379*black);
      c+=flame()*glowLevel*flicker;
      c+=vec3(.062,.108,.13)*overhead*black;
    } else {
      float q=max(abs(p.x),abs(p.y));
      float u=(abs(p.x)>abs(p.y)?p.y:p.x)*.05+.5;
      float v=clamp((q-10.)/.798,0.,1.);
      if (m==1 || m==9){
        float band=texture2D(inlay,vec2(fract(u*10.)*.478+.01,v*.113+.01)).r;
        c=vec3(.592,.381,.139)*(.8+band+g)+vec3(.252,.264,.272)*abs(dot(n,view));
      } else {
        c=vec3(.048,.075,.123)+g*.15;
        if(q>10. && q<10.8 && abs(p.x)+abs(p.y)-q<10.) {
          float isFile=step(abs(p.x),abs(p.y));
          float sideSign=mix(-p.x,p.y,isFile);
          float uvShift=sideSign>0.?1.-v:v;
          vec2 letter=vec2(u,(uvShift+isFile)*.5);
          float code=texture2D(symbols,letter).r;
          c+=mix(vec3(.947,.762,.456),vec3(1.),overhead*.56)*code;
        }
      }
      c*=.7+.3*s;
    }
    c+=flash*vec3(1.,.51,.18)*3.9/(2.+sq(distance(vWorld,flashPoint)));
    vec3 tint=mix(vec3(.998,1.,1.),vec3(.8,1.,1.16),step(.5,stage));
    tint=mix(tint,vec3(1.11,.829,.722),step(1.5,stage));
    c*=tint;
    c*=.974-.106*overhead;
    c/=1.+max(vec3(0.),c-.708)*.472;
    gl_FragColor=vec4(c+volts*vec3(.043,.112,.187),1.);
  }
`
function labels() {
  const c=document.createElement('canvas'),ctx=c.getContext('2d')!
  c.width=2048;c.height=160
  ctx.fillStyle='#000';ctx.fillRect(0,0,c.width,c.height)
  ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold 54px Georgia, serif'
  for(let i=0;i<8;i++){
    ctx.fillText('ABCDEFGH'[i],(i+.5)*256,40)
    ctx.save();ctx.translate((i+.5)*256,120);ctx.rotate(-Math.PI/2)
    ctx.fillText(String(8-i),0,0);ctx.restore()
  }
  const texture=new CanvasTexture(c)
  texture.anisotropy=4
  return texture
}

export class Board {
  scene=new Group()
  material:ShaderMaterial
  target:WebGLRenderTarget
  projection:ShaderMaterial
  shadowScene=new Scene()
  camera=new OrthographicCamera(-1,1,1,-1,.1,10)
  shadows=new Map<number,Mesh>()
  dirty=true

  mirror=new WebGLRenderTarget(496,284,{magFilter:LinearFilter,minFilter:LinearMipmapLinearFilter,generateMipmaps:true})
  glass=new Matrix4().makeScale(1,-1,1)
  private glassView=new Frustum()
  private figure=new Sphere(new Vector3(),2.73)
  private skipped:Mesh[]=[]
  lastReflection=-10
  lastShadow=-10
  constructor(private light:Lighting,low:boolean) {
    const size=low?640:1536
    this.target=new WebGLRenderTarget(size,size,{format:RGBAFormat,magFilter:LinearFilter,minFilter:LinearFilter,depthBuffer:true})
    this.projection=projectionMaterial(light)
    light.solar={value:this.target.texture}
    light.sunTexel={value:1/size}
    this.material=new ShaderMaterial({
      uniforms:{...light,symbols:{value:labels()},silhouettes:{value:this.target.texture},
        likeness:{value:this.mirror.texture},mirrorVP:this.projection.uniforms.flip,polished:{value:0},
        shadowTexel:{value:1.55/size},overhead:{value:0}},
      vertexShader:sceneVertex,fragmentShader:groundFragment,side:DoubleSide
    })
    const g=new Forge()
    g.brick(M.Gun,[0,-.361,0],21.66,.57,21.66,.06)
    for (let i=0;i<64;i++){
      const c=pos(i)
      g.brick(M.Tile,[c.x,-.093,c.z],T-.017,.186,T-.017,.021)
    }
    for (const d of sides) {
      for(const [x,w,y,mat] of [[10.413,.809,-.054,M.Gun],[10.025,.069,-.028,M.Trim],
        [10.736,.116,-.026,M.Trim],[10.826,.056,-.041,M.Brass],[10.132,.019,-.016,M.Brass],[10.609,.019,-.019,M.Brass]]) {
        const dY=mat===M.Gun?.094:.061
        const l=2*x+w
        g.brick(mat,[x*d,y,0],w,dY,l,.006)
        g.brick(mat,[0,y,d*x],l-2*w,dY,w,.006)
      }
    }
    this.scene.add(new Mesh(g.geometry(),this.material))
  }
  resize(low:boolean,ultra:boolean,aspect:number){
    const size=low?640:ultra?2560:1536
    this.target.setSize(size,size)
    const w=ultra?768:496
    this.mirror.setSize(w,Math.max(1,Math.min(832,Math.round(w/aspect))))
    this.material.uniforms.sunTexel.value=1/size
    this.lastReflection=-10
    this.material.uniforms.shadowTexel.value=1.55/size
    this.dirty=true
  }
  add(id:number,geometry:BufferGeometry,bones:Matrix4[],side:number,cloth=stillCloth) {
    this.remove(id)
    const m=new Mesh(geometry,this.projection)
    m.onBeforeRender=()=>{
      this.projection.uniforms.side.value=side
      const light=this.light
      this.projection.uniforms.aegis=side&&light.corvus?light.corvus:light.aegis
      this.projection.uniforms.damask=side&&light.pinion?light.pinion:light.damask
      this.projection.uniforms.drift.value=id*1.14
      this.projection.uniforms.bones.value=bones
      this.projection.uniforms.cloth.value=cloth
      this.projection.uniformsNeedUpdate=true
    }
    m.frustumCulled=false
    m.matrixAutoUpdate=false
    this.shadows.set(id,m)
    this.shadowScene.add(m)
    this.dirty=true
  }
  remove(id:number) {
    const m=this.shadows.get(id)
    if(m){this.shadowScene.remove(m);this.shadows.delete(id);this.dirty=true}
  }
  update(id:number,model:Matrix4,visible:boolean,idle=false) {
    const m=this.shadows.get(id)
    if (!m || (m.visible===visible && m.matrix.equals(model))) return
    m.matrix.copy(model);m.matrixWorldNeedsUpdate=true;m.visible=visible
    if(!idle)this.dirty=true
  }
  draw(renderer:WebGLRenderer,camera:PerspectiveCamera,time:number,low:boolean,ultra:boolean,amount:number) {
    this.material.uniforms.polished.value=low?0:amount
    const shadows=this.dirty||time-this.lastShadow>(low?.22:ultra?.044:.108)
    // Both auxiliary passes skin the entire army. Stagger them while it
    // idles to leave room for the ice and snow shaders. A move or capture
    // still refreshes both passes at once.
    const reflectAge=time-this.lastReflection
    const reflection=!low&&amount>0&&(this.dirty||
      reflectAge>(ultra?.034:.072)&&(!shadows||ultra||reflectAge>.137))
    if(!shadows&&!reflection)return
    const saved=renderer.getClearColor(new Color()),a=renderer.getClearAlpha()
    if(shadows) {
      this.projection.uniforms.mode.value=0
      renderer.setRenderTarget(this.target)
      renderer.setClearColor(0xffffff,1);renderer.clear()
      renderer.render(this.shadowScene,this.camera)
      this.lastShadow=time
    }
    if(reflection){
      camera.updateMatrixWorld()
      this.projection.uniforms.mode.value=1
      this.projection.uniforms.flip.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(this.glass)
      // Only draw reflections whose projected footprint reaches the view.
      this.glassView.setFromProjectionMatrix(this.projection.uniforms.flip.value)
      for(const m of this.shadows.values()){
        if(!m.visible)continue
        this.figure.center.setFromMatrixPosition(m.matrix)
        this.figure.center.y+=1.17
        if(!this.glassView.intersectsSphere(this.figure)){
          this.skipped.push(m)
          m.visible=false
        }
      }
      renderer.setRenderTarget(this.mirror)
      renderer.setClearColor(0,0);renderer.clear()
      renderer.render(this.shadowScene,this.camera)
      for(const m of this.skipped)m.visible=true
      this.skipped.length=0
      this.lastReflection=time
    }
    renderer.setRenderTarget(null);renderer.setClearColor(saved,a)
    this.dirty=false
  }
}
