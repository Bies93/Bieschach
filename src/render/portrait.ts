import {Scene,Mesh,ShaderMaterial,PerspectiveCamera,DoubleSide,PlaneGeometry} from 'three'
import {type Role,type Side} from '../engine/model'
import {Warrior} from './rig'
import {Forge,Steel as M} from './forge'
import {approach,clamp,ease,type World} from './world'
import {common} from './light'
import {sceneVertex} from './board'
import {releaseBuffers} from './reload'
import {eyeHeight} from './cuirass'

const horizon=/* glsl */`
  uniform sampler2D vista;
  uniform float t;
  uniform float dark;
  uniform float aspect;
  varying vec2 uv0;
  void main(){
    vec2 p=uv0;
    vec2 c=vec2(.673,.633);
    vec2 v=(p-c)*vec2(aspect,1.);
    vec2 uv=vec2(.54,.503)+v*.715+vec2(.0031*sin(t*.097),.0025*cos(t*.146));
    float h=length(v);
    vec3 sky=texture2D(vista,clamp(uv,.001,.999),3.7).rgb;
    float edge=smoothstep(.12,.873,h);
    vec3 black=vec3(.014,.028,.049);
    vec3 well=mix(vec3(.047,.154,.219),vec3(.213,.087,.052),dark);
    vec3 warm=mix(vec3(1.,.747,.506),vec3(.934,.261,.04),dark);
    float fill=clamp(1.122-edge*1.35,0.,1.);
    vec3 color=mix(black,sky*.581+well*.452,fill);
    color+=warm*.187*exp(-7.*length(v-vec2(.19,.132)));
    color+=well*(.957+.18*sin(13.*v.x+1.5*sin(6.*v.y+t*.091)))*smoothstep(.0,.424,.5-p.y);
    color=mix(black,color,smoothstep(.0,.351,p.y));
    // A soft corona, composed behind the helmet rather than attached to the camera.
    color+=mix(vec3(.263,.37,.467),vec3(.387,.104,.049),dark)*exp(-9.8*h);
    gl_FragColor=vec4(color,1.);
  }`

function pedestal(w:World){
  const g=new Forge()
  const rings=[
    [-.443,.001],[-.436,1.644],[-.293,1.671],[-.286,1.678],[-.265,1.636],
    [-.193,1.638],[-.164,1.747],[-.111,1.764],[-.073,1.743],[-.036,1.691],[-.004,1.654],[0,1.64],[0,.0001],
  ]
  g.loft(M.Wall,rings.map(([h,r])=>[h,r]),160)
  for(const [a,r,h] of [[-.216,1.646,.011],[-.249,1.647,.016],[-.13,1.765,.012],[-.087,1.766,.019],[-.067,1.746,.009],[-.028,1.69,.008]]){
    g.loft(M.Trim,[[a,r-.027],[a+.003,r],[a+h,r],[a+h+.004,r-.027]],160)
  }
  const u=w.board.material.uniforms
  const material=new ShaderMaterial({
    uniforms:{...w.light,mirrorVP:u.mirrorVP,likeness:u.likeness,shadows:u.silhouettes,hasMirror:{value:1},large:{value:0}},
    side:DoubleSide,vertexShader:sceneVertex,fragmentShader:`
    ${common}
    uniform sampler2D shadows;
    uniform sampler2D likeness;
    uniform mat4 mirrorVP;
    uniform float hasMirror,large;
    void main(){
      vec2 p=vWorld.xz;
      float r=length(p);
      float y=vWorld.y;
      float a=atan(p.x,p.y)/TAU+.5;
      vec2 q=vec2(fract(10.*a),fract((r-1.29)*4.34));
      float filigrain=texture2D(inlay,vec2(.008)+q*vec2(.482,.104)).r;
      float noise=steelGrain(vLocal*.864);
      vec3 n=normalize(vNorm);
      vec3 d=normalize(cameraPosition-vWorld);
      vec3 ref=reflect(-d,n);
      vec3 light=environment(ref,2.1);
      vec3 stone=texture2D(atlas,vec2(.747,.749)+.116*p).rgb;
      float topFace=smoothstep(-.05,-.005,y);
      float v=.654+.344*n.y;
      vec3 c=vec3(.076,.097,.141)*(.426+noise)+stone*.379;
      float band=step(1.293,r)*(1.-step(1.521,r))*filigrain;
      float borders=1.-smoothstep(.002,.008,min(min(abs(r-1.247),abs(r-1.53)),min(abs(r-1.28),abs(r-1.61))));
      float studs=step(.49,fract(a*24.))*step(fract(a*24.),.526)*step(abs(r-1.577),.016);
      float gold=vTag.x<1.5?1.:topFace*max(max(studs,borders*.8),band*.926);
      vec3 trim=vec3(.686,.438,.181)*(.402+noise*.713+light*.92);
      float ray=pow(max(0.,dot(ref,normalize(vec3(.1,.47,-.915)))),35.);
      c=(c+.141*light+vec3(.225,.216,.201)*ray)*v;
      if(y>-.01){
        float occlusion=texture2D(shadows,p/23.+.5).r;
        vec4 clip=mirrorVP*vec4(vWorld,1.);
        vec4 img=texture2D(likeness,clip.xy/clip.w*.5+.5,1.63);
        c=mix(c,c*(1.-img.a)+img.rgb,.404*hasMirror);
        c*=.468+.532*occlusion;
        c*=.373+.627*smoothstep(.158,.928,length(p*vec2(1.11,1.-large*.468)));
      }
      c=mix(c,trim,gold);
      c*=mix(1.,.38,1.-smoothstep(-.459,-.237,y));
      gl_FragColor=vec4(c,1.);
    }`})
  return new Mesh(g.geometry(),material)
}

export class Portrait {
  private stage=new Scene()
  private lens=new PerspectiveCamera(28,1,.05,30)
  private sky:Mesh<PlaneGeometry,ShaderMaterial>
  private dais:ReturnType<typeof pedestal>
  fighter!:Warrior
  rotation=0
  zoom=0
  level=0
  private currentZoom=0
  private currentAngle=0
  private currentLevel=0
  private life=0
  private time=0
  private move=0
  private attacking=false
  private faction=0
  constructor(private w:World){
    const l=w.light
    l.stage.value=0;l.flash.value=0;l.mist.value=0
    l.vista.value=w.textures.get('pass')!;l.beyond.value=w.textures.get('expanse')!
    w.environment()
    const back=new ShaderMaterial({
      depthTest:false,depthWrite:false,
      uniforms:{vista:l.vista,t:l.t,dark:{value:0},aspect:{value:1}},
      vertexShader:'varying vec2 uv0; void main(){ uv0=uv; gl_Position=vec4(position.xy,1.,1.); }',fragmentShader:horizon
    })
    this.sky=new Mesh(new PlaneGeometry(2,2),back)
    this.sky.frustumCulled=false;this.sky.renderOrder=-300
    this.dais=pedestal(w)
    this.stage.add(this.sky,this.dais)
  }
  set(role:Role,side:Side,turn=false,veteran=false){
    const w=this.w
    if(this.fighter){
      this.stage.remove(this.fighter.mesh)
      this.fighter.dispose()
      w.board.remove(-1)
    }
    const p={id:1,side,role,sq:27,moved:false,ward:veteran}
    this.fighter=new Warrior(p,w.shape(role,0,side),w.light,false)
    this.fighter.anchor.set(0,0,0)
    this.stage.add(this.fighter.mesh)
    this.faction=side==='ivory'?0:1
    w.board.add(-1,w.shape(role,0,side),this.fighter.matrices,this.faction,this.fighter.mantle.delta)
    this.dais.material.uniforms.large.value=+(role==='knight')
    this.life=0
    this.move=0
    if(!turn)this.reset()
  }
  reset(){
    this.rotation=this.fighter.unit.role==='knight'?.59:this.fighter.unit.role==='rook'?-.361:.367
    this.currentAngle=this.rotation-.237
    this.level=this.zoom=0
  }
  zoomBy(delta:number){this.zoom=clamp(this.zoom+delta)}
  enact(attack:boolean){this.move=attack?1.32:1.482;this.attacking=attack}
  render(dt:number){
    if(this.w.waitingForGPU)return
    const w=this.w,c=this.lens,f=this.fighter,role=f.unit.role
    this.time+=dt;this.life+=dt;this.move=Math.max(0,this.move-dt)
    const aspect=w.width/w.height
    const vertical=aspect<.93
    const t=this.time
    w.light.t.value=t
    this.currentZoom=approach(this.currentZoom,this.zoom,10.43,dt)
    this.currentAngle=approach(this.currentAngle,this.rotation,15.2,dt)
    this.currentLevel=approach(this.currentLevel,this.level,10.6,dt)
    w.light.flash.value*=Math.exp(-dt*7)
    this.sky.material.uniforms.aspect.value=aspect
    this.sky.material.uniforms.dark.value=approach(this.sky.material.uniforms.dark.value,this.faction,6.1,dt)
    const framing={king:2.527,queen:2.395,rook:2.439,pawn:2.037,knight:3.119,bishop:2.648}[role]
    const zoom=this.currentZoom
    const horizontal=vertical?0:aspect<1.26?.195:.18
    const focus=framing*.472*(1-zoom)+eyeHeight(role)*.967*zoom+this.currentLevel*framing*.38
    const size=framing*(vertical?2.16:Math.max(1.216,1.144/aspect))
    const pull=size*(1.-.768*zoom)+.117*(1.-ease(clamp(this.life*1.67)))
    const dist=pull*.5/Math.tan(c.fov*Math.PI/360)
    c.position.set(0,focus+dist*(.106-.11*zoom),dist)
    c.lookAt(0,focus,0)
    c.setViewOffset(w.width,w.height,-horizontal*w.width,(vertical?.202:.012)*w.height,w.width,w.height)
    c.updateMatrixWorld()
    const pulse=this.attacking?1.-this.move/1.32:1.-this.move/1.482
    const swing=(k:number)=>Math.sin(Math.PI*clamp(k))**1.51
    f.phase=this.move&&this.attacking?pulse:0
    f.casting=this.move&&!this.attacking?swing(pulse):0
    f.raised=f.casting
    f.stride=pulse*(role==='knight'?8.41:10.87)
    f.anchor.y=role==='knight'&&f.casting?.563*f.casting:0
    f.mesh.rotation.y=this.currentAngle+.019*Math.cos(.581*t)
    f.tick(t,dt)
    w.board.update(-1,f.mesh.matrix,true)
    w.board.dirty=true
    const r=w.renderer
    const glass=!w.low&&zoom<.573
    w.board.draw(r,c,t,w.low,false,Number(glass))
    this.dais.material.uniforms.hasMirror.value=Number(glass)
    r.clear()
    r.render(this.stage,c)
  }
  releaseBuffers(){releaseBuffers(this.stage)}
  dispose(){
    this.w.board.remove(-1)
    this.fighter?.dispose()
    this.dais.geometry.dispose()
    this.dais.material.dispose()
    this.sky.geometry.dispose()
    this.sky.material.dispose()
  }
}
