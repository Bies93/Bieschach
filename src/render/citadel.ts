import {AdditiveBlending,BufferGeometry,CanvasTexture,DoubleSide,Float32BufferAttribute,Group,InstancedMesh,Matrix4,Mesh,PlaneGeometry,Points,ShaderMaterial,Sprite,type Texture,type Vector3} from 'three'
import {SpriteMaterial} from './display'
import {Forge,Steel as M,sides,type Point} from './forge'
import {sentinels,type Guardian} from './guardian'
import {fortify,fortVertex,masonry,type Architecture} from './bastion'
import {common,type Lighting} from './light'
import {Climate,type Landforms} from './climate'
import {flameMaterial} from './fire'

const fortFragment=/* glsl */`
  ${common}
  uniform float overhead;
  uniform sampler2D climate;
  ${masonry}
  uniform vec3 flashPoint;
  uniform float flash;
  void main() {
    int m=int(vTag.x+.5);
    vec3 n=normalize(vNorm);
    vec3 v=normalize(cameraPosition-vWorld);
    if(dot(n,v)<0.)n=-n;
    if(distance(cameraPosition,vWorld)<.837)discard;
    if(vWorld.y<-6.89){
      gl_FragColor=vec4(undercloud(-v),1.);
      return;
    }
    vec2 p=mix(vec2(vWorld.x,vWorld.y),vec2(vWorld.z,vWorld.y),step(abs(n.z),abs(n.x)));
    if(abs(n.y)>.71) p=vWorld.xz;
    float g=steelGrain(vWorld*.17)-.53;
    vec3 stone=walls(p,n,v,m);
    float bright=sat(dot(n,normalize(vec3(-.43,.715,.589))));
    float rim=p4(1.-sat(dot(v,n)));
    vec3 c=stone;
    if(m==6)c=vec3(.019,.028,.054);
    if(m==53)c=texture2D(masonry,vUV).rgb*vec3(.467,.545,.749);
    if(m==55)c=texture2D(masonry,vUV,-.629).rgb*vec3(.794,.933,1.067);
    if(m==12)c=vec3(.133,.159,.178)+g*.15;
    if(m==1||m==9)c=vec3(.704,.469,.223)+g*.73;
    if(m==16)c+=mix(vec3(.413,.51,.547),vec3(.172,.092,.063),step(1.5,stage))*(.528+g*1.6);
    if(m==2)c=vec3(.106,.084,.085);
    if(m==20){
      float course=(vLocal.z-27.49)/.426;
      float w=fract(course);
      float vein=steelGrain(vec3(vLocal.x*.17,course*1.244,.11));
      float grain=steelGrain(vec3(vLocal.x*.5,course*4.74,.317));
      float lip=smoothstep(.911,1.,w);
      c=vec3(.473,.277,.138)*(.627+.437*grain+.724*(vein-.5)+.195*sin(floor(course)*24.1));
      c*=.514+.486*smoothstep(.0,.076,w);
      c+=vec3(.161,.123,.099)*(lip+.013*sin(221.*w));
    }
    if(m==60){
      vec2 uv0=vec2(-vLocal.x,vLocal.z-31.965);
      vec2 st=vec2(.75)+clamp(uv0*.181,-.241,.241);
      float mark=texture2D(inlay,st,-.32).r;
      float h=texture2D(inlay,st+.002).g-texture2D(inlay,st-.002).g;
      float ring=smoothstep(.011,.026,abs(length(uv0)-1.487));
      vec3 medal=mix(vec3(.023,.132,.209),vec3(.121,.533,.719),steelGrain(vLocal*2.54)*.35);
      c=mix(medal,vec3(1.,.781,.412)*(1.213+h),max(1.-ring,smoothstep(.134,.711,mark)))*1.194;
    }
    c*=vec3(.45,.55,.69)+vec3(.628,.545,.476)*bright;
    c+=rim*vec3(.078,.106,.141);
    c*=mix(mix(vec3(1.),vec3(.723,.974,1.107),step(.5,stage)),vec3(1.041,.712,.591),step(1.5,stage));
    if(m==21)c=flame()*1.277;
    vec2 loc=abs(vWorld.xz);
    vec3 a=vec3(loc.x-11.65,vWorld.y-1.6,min(abs(loc.y-2.44),abs(loc.y-7.4)));
    float fire=1.27/(1.101+dot(a,a))+.64/(1.+sq(loc.x-8.98)+sq(loc.y-11.76)+sq(vWorld.y-1.6));
    float bronze=float(m==1||m==9||m==12||m==59);
    float ember=1.-smoothstep(.0,.681,abs(vWorld.y-1.42));
    if(bronze>.5){
      vec3 ref=reflect(-v,n);
      vec3 gleam=environment(ref,3.126);
      vec3 metal=m==12?vec3(.132,.157,.211):m==9?vec3(.584,.327,.122):vec3(.912,.69,.377);
      if(m==59)metal=vec3(.902,.617,.292)*(.837+.179*sin(vWorld.y*66.5));
      float streak=pow(sat(dot(normalize(vec3(-.311,.385,-.826)),ref)),19.);
      c=mix(c,metal*(.229+.471*bright+gleam*.712)+vec3(.367,.543,.704)*(rim*.738+streak),.813);
      c*=.98+g*.246;
    }
    if(stage>.5&&bronze<.5&&(m==16||m==18||m==19||m==53||m==56||m==58)){
      vec2 terrace=vec2(dot(vWorld.xz,vec2(.484,.753)),vWorld.y+.379*vWorld.z);
      vec2 uv=abs(fract(terrace*.119+.131)*2.-1.);
      if(stage<1.5){
        float snow=texture2D(climate,vec2(.512)+uv*.469).r;
        float cap=smoothstep(.35,.851,snow*.391+n.y*.714+.192*g);
        if(m==16)cap=max(cap,.654*snow);
        c=mix(c,vec3(.558,.698,.844)*(.64+.49*bright+.138*snow),cap);
        c+=vec3(.048,.116,.184)*rim*(.421+.71*snow);
      }else{
        vec3 layer=texture2D(climate,vec2(.512,.014)+uv*.471).rgb;
        float heat=max(.0,layer.r-layer.b-.054);
        float warm=mix(.1,1.,smoothstep(.0,1.7,-vWorld.y)+.41*(1.-smoothstep(.0,.73,vWorld.y)));
        float veins=sat(heat*2.7)*warm;
        c*=.713+layer.g*.609;
        c+=vec3(.923,.116,.037)*veins*(.815+.146*sin(t*1.713+vWorld.y*.5));
        c+=vec3(.206,.039,.013)*sat(.352-.89*n.y)*(.24+.87*warm);
      }
    }
    c*=radianceTint(skylight(vWorld))*.838;
    float flicker=.873+.098*sin(8.7*t+loc.y)+.072*sin(13.45*t+loc.x);
    c+=flame()*fire*(.443+ember*sat(.251+.583*n.y))*(1.-bronze*.339)*flicker;
    if(m==11)c=flame()*1.154+vec3(.128,.096,.067);
    if(m==21){
      float crack=texture2D(atlas,vec2(.014)+fract(vWorld.xz*.949)*.47).r;
      c=flame()*(.271+1.052*flicker)*smoothstep(.162,.741,crack)+vec3(.181,.124,.062);
    }
    c*=.414+.586*ambient;
    vec2 plinth=loc-vec2(11.879,11.877);
    if(vWorld.y>1.91&&vWorld.y<2.16)c*=.368+.632*smoothstep(.517,1.374,length(plinth));
    if(m==54){
      vec3 rose=texture2D(masonry,vUV,-.714).rgb;
      float vibrance=stage<.5?1.:stage<1.5?.955:1.161;
      vec3 tinted=stage<.5?rose:stage<1.5?rose.bgr*vec3(.59,1.22,1.278):rose*vec3(1.314,.682,.519);
      c=tinted*(vibrance+1.261*tollLight()+.036*sin(t*4.82));
      c+=tollLight()*vec3(.379,.287,.126);
    }
    if(m==57){
      float bars=step(.24,fract(vWorld.y*7.1));
      c=flame()*vec3(1.,1.379,1.7)*(.734+.487*bars+.089*sin(vWorld.x*12.7+t*2.7)+tollLight());
    }
    if(m==59)c+=vec3(.64,.484,.138)*tollLight();
    if(vWorld.z>11.26&&vWorld.z<26.872&&loc.x<6.32){
      float z=clamp(floor((vWorld.z-9.186)/5.672),0.,2.);
      vec3 delta=vec3(loc.x-3.302,vWorld.y-1.304+z,vWorld.z-(12.022+5.672*z));
      vec3 glow=stage>.5&&stage<1.5?vec3(.136,.624,1.):vec3(1.,.472,.117);
      c+=glow*(.128+.069*flicker)*(.38+.62*sat(dot(n,-normalize(delta))))/(.183+dot(delta,delta));
    }
    if(m==61){
      float shine=smoothstep(.0,.21,min(vUV.y,1.-vUV.y));
      vec3 warm=stage>.5&&stage<1.5?vec3(.319,.793,1.):vec3(1.,.64,.224);
      c=warm*(.641+shine*(.777+flicker*.291));
    }
    c+=flash*vec3(1.,.51,.18)*3.9/(2.+sq(distance(vWorld,flashPoint)));
    c*=mix(1.,.731,overhead);
    c=mix(c,mistColor()*.79,min(.829,max(0.,distance(vWorld,cameraPosition)-15.-20.*overhead)*.0262));
    if(vWorld.y<-.761)c=mix(c,undercloud(-v),smoothstep(.761,6.89,-vWorld.y));
    if(vWorld.z>50.)c=mix(c,environment(-v,-.48),smoothstep(50.,82.,vWorld.z));
    gl_FragColor=vec4(c,1.);
  }`
const flagVertex=/* glsl */`
  attribute vec2 tag;
  varying vec2 vUV;
  varying vec2 vTag;
  varying vec3 vWorld;
  uniform float t;
  uniform float slow;
  void main(){
    vUV=uv;vTag=tag;
    vec3 p=position;
    float b=uv.y;
    p.z+=(.012+.137*smoothstep(.0,.27,b))*sin(uv.x*21.43+b*8.6+sin(t*2.76+position.z)+.619*sin(b*14.21+uv.x*11.))+.286*b*sin(uv.x*7.7+t*2.762-position.x*.68);
    p.z+=.051*b*cos(uv.x*46.+b*10.56-t*3.5);
    p.x+=b*(.138*cos(uv.y*8.-t*3.+position.x*.4)+.241);
    p.y+=b*.09*sin(uv.x*11.+t*2.);
    vWorld=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`
const flagFragment=/* glsl */`
  ${common}
  uniform float overhead;
  uniform sampler2D corvus;
  void main(){
    vec2 uv=vUV;
    float u=uv.x;
    float v=uv.y;
    if(length(cameraPosition-vWorld)<1.76)discard;
    float tear=fract(sin(floor(93.*u)*14.31)*64571.);
    float hem=.968-tear*.034-pow(tear,12.)*.132;
    if(v>hem)discard;
    vec3 base=mix(vec3(.421,.026,.057),vec3(.064,.19,.26),step(.5,vTag.x));
    float light=sin(21.*u+4.*v)*.114+.78+.072*sin(46.*u+7.*v);
    vec2 crest=clamp(vec2((u-.5)*1.23+.5,1.58-v*3.1),.01,.99);
    float decal=texture2D(inlay,vec2(.505)+crest*.49).r;
    if(vTag.x<.5){
      vec3 heraldry=texture2D(corvus,vec2(.02,.529)+crest*.449,-.535).rgb;
      float crop=1.-smoothstep(.451,.493,max(abs(crest.x-.5),abs(crest.y-.5)));
      decal=smoothstep(.047,.278,heraldry.r-heraldry.b)*(.41+.88*heraldry.g)*crop;
    }
    float edge=min(u,1.-u);
    float band=max(step(abs(edge-.041),.005),step(abs(edge-.071),.012));
    float k=sat(decal*1.124+band);
    float blade=.865-abs(u-.5)*.406;
    if(abs(v-blade)<.006||abs(v-blade-.025)<.013)k=.9;
    vec3 c=mix(base,vec3(1.,.719,.319),k);
    vec3 n=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
    float wrap=.34+.751*abs(dot(n,normalize(vec3(-.496,.254,.782))));
    float brocade=texture2D(inlay,vec2(.006,.506)+fract(uv*vec2(2.,5.72))*.487).r;
    float border=texture2D(inlay,vec2(.01,.007)+vec2(fract(8.*v)*.484,clamp((edge-.035)*18.,0.,1.)*.093)).r;
    c+=vec3(.83,.592,.276)*sat(border*step(edge,.09)*step(.034,edge));
    c*=light+.32*(steelGrain(vWorld)-.51);
    c*=(.838+.332*brocade)*(.392+.77*wrap)*(.741+.259*smoothstep(.0,.127,v));
    c+=vec3(.948,.682,.281)*k*p4(wrap)*.155;
    c*=radianceTint(skylight(vWorld))*(.823+.227*abs(n.z));
    float fray=1.-smoothstep(.0,.012,min(edge,hem-v));
    c+=vec3(.635,.414,.166)*fray*(.27+.42*tear);
    float bounce=sat(1.-.219*(vWorld.y-1.715));
    c+=flame()*sq(bounce)*(.077+.061*wrap);
    c=c/(1.+max(c-.717,0.)*.597);
    c*=1.-overhead*.553;
    gl_FragColor=vec4(c,1.);
  }`
const snowVertex=/* glsl */`
  uniform float t;
  uniform float stage;
  uniform float size;
  uniform float overhead;
  varying float opacity;
  varying float spark;
  void main(){
    float phase=position.x*128.318+position.z*68.845;
    float rate=.591+.287*sin(phase);
    vec3 p=position;
    float snow=step(.5,stage)-step(1.5,stage);
    spark=step(.766,fract(p.z*63.93))*.6*(1.-snow)+step(1.5,stage)*.78;
    float hi=step(.5,spark);
    p.x=mod(p.x+t*rate*(.621+snow*1.54)+sin(t*.386+p.z)+19.,38.)-19.;
    p.y=mod(p.y+t*(hi*2.-1.)*rate*(1.072+snow*.682)+2.,16.)-2.;
    p.z+=sin(t*.724+phase)*.372;
    vec4 projected=viewMatrix*vec4(p,1.);
    float d=-projected.z;
    opacity=smoothstep(.55,4.,d)*(1.-smoothstep(8.,34.,d))*(1.-overhead*.91)*(.46+.35*sin(t+phase));
    gl_Position=projectionMatrix*projected;
    gl_PointSize=clamp(size*(.033+.016*sin(phase))/max(d,1.),1.25,8.);
  }`
const snowFragment=/* glsl */`
  varying float opacity;
  varying float spark;
  void main(){
    float strength=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
    gl_FragColor=vec4(mix(vec3(.847,.927,1.),vec3(1.,.509,.196),min(1.,spark)),opacity*strength);
  }`

export function haloTexture() {
  const c=document.createElement('canvas'),context=c.getContext('2d')!
  c.width=128;c.height=128
  const grad=context.createRadialGradient(64,64,0,64,64,64)
  for(const [n,a] of [[0,1],[.12,.813],[.26,.461],[.5,.161],[.81,.036],[1,0]]) grad.addColorStop(n,'rgba(255,255,255,'+a+')')
  context.fillStyle=grad;context.fillRect(0,0,128,128)
  return new CanvasTexture(c)
}
function standard(g:Forge,b:Forge,x:number,z:number,y:number,side:number,w=2,foot=.53) {
  const p:Point=[x,y,z]
  // Anchored masts. All points below the parapets remain visible to the
  // low cameras used for the winged guardians and a mounted charge.
  g.brick(M.Shale,[x,(foot-7.8)*.5,z],.966,foot+7.8,1.046,.072)
  g.brick(M.Wall,[x,foot-.342,z],1.094,.683,1.146,.092)
  g.brick(M.Snow,[x,foot,z],1.173,.132,1.198,.042)
  g.rod(M.Gun,[x,foot,z],p,.072,.054,10)
  g.rod(M.Brass,[x,foot+.041,z],[x,foot+.513,z],.242,.105,8,true)
  g.gem(M.Trim,p,.114,.421,.114)
  const pole=z+(z>0?-.188:.188)
  g.rod(M.Brass,[x-w*.65,y-.476,pole],[x+w*.65,y-.476,pole],.054,.054,12)
  g.rod(M.Trim,[x,y-.476,z],[x,y-.476,pole],.083,.073,9)
  for(const d of sides){
    g.rod(M.Brass,[x,y-.068,z],[x+d*.594*w,y-.47,pole],.019,.015,8)
    for(const k of [.261,.423]){
      const pos=x+w*d*k
      g.rod(M.Gun,[pos-.044,y-.473,pole],[pos+.044,y-.473,pole],.074,.074,8,true)
    }
  }
  for(const d of sides) g.gem(M.Trim,[x+w*.65*d,y-.476,pole],.103,.123,.082)
  b.grid(side,40,25,(u,v)=>[x+(u-.5)*w,y-.472-v*(w*2.753-w*.389*Math.abs(u-.5)*2),z+(z>0?-.271:.271)])
}
function cresset(g:Forge,x:number,z:number) {
  g.brick(M.Shale,[x,.063,z],.905,1.127,.916,.08)
  g.brick(M.Brass,[x,.571,z],.993,.075,.993,.027)
}

export class Citadel {
  scene=new Group()
  uniforms
  flames:Sprite[]=[]
  motes:Points
  private lastBell=-30
  private lastGate=0
  draw=false
  warning=false
  weather:Climate
  keepers:Guardian[]
  constructor(light:Lighting,low:boolean,models:Landforms&Architecture&{beacon:BufferGeometry},tiles:Texture,regulus:Texture) {
    this.uniforms={...light,overhead:{value:0},size:{value:900},masonry:{value:tiles},toll:{value:30},hoist:{value:0}}
    const fixed=new ShaderMaterial({uniforms:this.uniforms,vertexShader:fortVertex,fragmentShader:fortFragment,side:DoubleSide})
    const flags=new ShaderMaterial({uniforms:this.uniforms,vertexShader:flagVertex,fragmentShader:flagFragment,side:DoubleSide})
    const g=new Forge(low),b=new Forge(low),halo=haloTexture()
    fortify(this.scene,models,fixed,low)
    this.weather=new Climate(light,light.climate!.value,models,low)
    this.scene.add(this.weather.root)
    this.keepers=sentinels(this.scene,g,light,models['regulus-0'],models['regulus-1'],regulus)
    const baskets=new InstancedMesh(models.beacon,fixed,12)
    const tongues=new InstancedMesh(new PlaneGeometry(1,1),flameMaterial(this.uniforms),12)
    tongues.frustumCulled=false
    tongues.renderOrder=1
    this.scene.add(baskets,tongues)
    g.brick(M.Shale,[0,-1.03,0],24.7,1.39,24.7,.193)
    g.brick(M.Wall,[0,-.39,0],24.18,.38,24.18,.078)
    g.brick(M.Wall,[0,-4.59,0],23.756,6.53,23.756,.24)
    g.brick(M.Brass,[0,-.572,0],24.37,.056,24.37)
    for(const d of sides) {
      for(const q of sides) {
        standard(g,b,d*8.14,q*13.143,7.618,q>0?1:0,2.073)
        standard(g,b,d*14.27,q*4.771,6.362,q>0?1:0,1.938)
        for (const [x,z] of [[11.65,7.4],[11.65,2.44],[8.98,11.765]]) {
          cresset(g,x*d,z*q)
          baskets.setMatrixAt(this.flames.length,new Matrix4().makeTranslation(x*d,.617,z*q))
          tongues.setMatrixAt(this.flames.length,new Matrix4().makeTranslation(x*d,1.399,z*q))
          const light=new Sprite(new SpriteMaterial({map:halo,color:0xff8134,blending:AdditiveBlending,opacity:.59,depthWrite:false}))
          light.position.set(x*d,1.807,z*q)
          this.scene.add(light);this.flames.push(light)
        }
        for(const x of [3.84,5.64,7.27,10.48]){
          g.brick(M.Shale,[x*d,.165,11.712*q],.9,.984,.942,.036)
          g.brick(M.Snow,[x*d,.65,11.712*q],1.006,.102,1.016,.031)
        }
        g.brick(M.Wall,[d*7.547,.02,q*11.719],9.123,.573,1.336,.034)
        for(const z of [0,4.92,9.78]){
          g.brick(M.Wall,[11.698*d,.139,z*q],.959,1.088,.915,.067)
          g.brick(M.Snow,[11.698*d,.66,z*q],1.109,.168,1.113,.036)
        }
        standard(g,b,d*22.159,q*12.764,10.685,q>0?1:0,2.42,3.291)
      }
      g.brick(M.Shale,[d*11.764,-.054,0],.918,.778,23.219,.071)
      g.brick(M.Snow,[d*11.764,.349,0],1.031,.109,23.256,.033)
      for(let j=0;j<21;j++) {
        const y=-j*.125-.327,z=d*(12.022+j*.709)
        g.brick(M.Wall,[0,y,z],6.657,.395,.714,.026)
        if(j%4===0) for(const q of sides){
          g.brick(M.Shale,[q*3.302,y+.564,z],.734,1.411,.734,.04)
          g.brick(M.Snow,[q*3.302,y+1.25,z],.811,.146,.811,.02)
        }
      }
    }
    const main=g.geometry()
    main.setAttribute('detail',new Float32BufferAttribute(new Float32Array(main.getAttribute('position').count*3),3))
    this.scene.add(new Mesh(main,fixed),new Mesh(b.geometry(),flags))
    const ash=new BufferGeometry(),coords=[]
    for(let j=0;j<(low?460:1240);j++) coords.push(Math.random()*38-19,Math.random()*16,Math.random()*38-19)
    ash.setAttribute('position',new Float32BufferAttribute(coords,3))
    this.motes=new Points(ash,new ShaderMaterial({uniforms:this.uniforms,vertexShader:snowVertex,fragmentShader:snowFragment,transparent:true,depthWrite:false,blending:AdditiveBlending}))
    this.motes.frustumCulled=false
    this.scene.add(this.motes)
    this.fireEffects()
  }
  fireEffects(){
    const a:number[]=[]
    for(const sprite of this.flames) {
      const p=sprite.position
      for(let j=0;j<36;j++)a.push(p.x+Math.random()*.54-.27,j/36,p.z+Math.random()*.54-.27)
    }
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(a,3))
    const particles=new Points(geo,new ShaderMaterial({uniforms:this.uniforms,transparent:true,blending:AdditiveBlending,depthWrite:false,
      vertexShader:`
        uniform float t;
        uniform float size;
        varying float phase;
        varying float ember;
        void main(){
          phase=fract(position.y+t*(1.1+.331*sin(114.*position.x)));
          vec3 q=position;
          ember=step(.786,fract(position.y*9.56));
          q.y=1.49+phase*(.936+ember*1.86);
          q.x+=sin(7.*t+position.z)*phase*.22+phase*phase*.14;
          vec4 view=viewMatrix*vec4(q,1.);
          gl_Position=projectionMatrix*view;
          gl_PointSize=clamp(size*(.211-.192*phase)*(1.-ember*.84)/max(1.,-view.z),1.,96.);
        }`,
      fragmentShader:`
        varying float phase;
        varying float ember;
        uniform float stage;
        void main(){
          vec2 uv=gl_PointCoord-.5;uv.x*=1.24;
          float d=1.-smoothstep(.0,.5,length(uv));
          vec3 tone=stage>.5&&stage<1.5?vec3(.095,.88-.483*phase,1.):vec3(1.,.582-.43*phase,.063);
          gl_FragColor=vec4(tone,d*(1.-phase)*.884);
        }`}))
    particles.frustumCulled=false;this.scene.add(particles)
  }
  ring(){this.lastBell=this.uniforms.t.value}
  reset(){this.lastBell=-30;this.lastGate=0;this.uniforms.hoist.value=0;for(const guard of this.keepers)guard.pose(0,0,0,0)}
  update(t:number,overhead:number,height:number,pov:Vector3,low:boolean) {
    this.weather.update(this.uniforms.stage.value,overhead,this.warning,low)
    for(const lion of this.keepers)lion.quality(pov,low,overhead)
    const dt=Math.max(0,Math.min(.1,t-this.lastGate))
    this.lastGate=t
    const hoist=this.uniforms.hoist
    hoist.value+=Math.max(-dt*.799,Math.min(dt*.785,+this.draw-hoist.value))
    this.uniforms.toll.value=t-this.lastBell
    this.uniforms.overhead.value=overhead
    this.uniforms.size.value=height
    for(const [i,f] of this.flames.entries()) {
      const n=3.462+.15*Math.sin(t*7.18+i*19)+.13*Math.sin(t*16.71+i)
      f.scale.set(n,n*1.22,n)
      const stage=this.uniforms.stage.value
      f.material.color.setHex(stage===1?0x34baff:stage===2?0xff5421:0xff8134)
      f.material.opacity=.531-overhead*.337
    }
  }
}
