import {AdditiveBlending,Color,DoubleSide,Group,IcosahedronGeometry,Matrix4,Mesh,PerspectiveCamera,PlaneGeometry,RingGeometry,Scene,ShaderMaterial,Sprite,Vector3,Vector4} from 'three'
import {SpriteMaterial,MeshBasicMaterial} from '../render/display'
import {plume} from './plume'
import {release} from './disarm'
import {Repertoire} from '../render/strikes'
import {edge} from '../render/duel'
import {duel,stagger} from './sequences'
import {volley} from './salvo'
import * as miracle from './miracles'
import {Cinder} from './plasma'
import {prism,sigil} from '../render/omens'
import {armTrails,Wake} from './blades'
import {haloTexture} from '../render/citadel'
import {surfaceDepth} from '../render/light'
import {pos} from '../render/board'
import {inHelm} from '../render/visor'
import {clamp,ease,type AimInfo,type World,type CameraBeat} from '../render/world'
import {Soundscape} from './sound'
import {signs} from '../content'
import {roles,type BattleEvent,type Events} from '../engine/model'
import {Sparks} from './sparks'
import {equipmentParts} from '../render/tumble'
import {releaseBuffers} from '../render/reload'

type Beat={age:number;duration:number;f:(mix:number)=>void;done:()=>void}
type Float={at:Vector3;label:string;color:string;age:number;duration:number}
export type Notice={title:string;detail?:string;tone?:'ice'|'red'|'gold'}
const ice=0x5bddff,ember=0xff7c1d,gold=0xffd66f
const white='#ffe5bc'
const smooth=(t:number)=>ease(clamp(t))
const random=(a:number,b:number)=>a+(b-a)*Math.random()
const ring=new RingGeometry(.473,1,84)
function waveSurface(color:number) {
  const material=new ShaderMaterial({side:DoubleSide,depthWrite:false,transparent:true,blending:AdditiveBlending,
    uniforms:{tone:{value:new Color(color).convertLinearToSRGB()},energy:{value:1}},
    vertexShader:`
      varying vec2 v;
      void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 v;
      uniform vec3 tone;
      uniform float energy;
      void main(){
        float r=length(v);
        float offset=sin(v.x*33.+v.y*17.)*cos(v.y*28.)*.009;
        float d=r-.911+offset;
        float flash=exp(-92.*abs(d));
        float mist=exp(d>0.?-48.*d:7.8*d)*smoothstep(.48,.81,r);
        gl_FragColor=vec4(tone+vec3(.415)*flash,energy*(flash+.436*mist));
      }`})
  return new Mesh(ring,material)
}
const orb=new IcosahedronGeometry(.105,1)
const beam=new PlaneGeometry(1,1)
const impactRange={king:.935,pawn:1.324,queen:1.443,rook:1.254,knight:1.775,bishop:1.731}
const impactY={king:1.398,pawn:1.348,queen:1.414,rook:1.592,knight:1.468,bishop:1.568}
const turnBy=(from:number,to:number)=>Math.atan2(Math.sin(to-from),Math.cos(to-from))
export class Director {
  private repertoire=new Repertoire()
  layer=new Group()
  jobs:Beat[]=[]
  words:Float[]=[]
  hit=0
  crit=false
  hurt=0
  blocking=0
  scale=1
  cinematic=true
  notify:(n:Notice)=>void=()=>{}
  aim?:AimInfo
  volleyLabel=''
  private halo=haloTexture()
  private field=sigil(gold,1.22)
  private seal=''
  private sparks=new Sparks()
  private serial=0
  private eraseTrail?:()=>void
  private reserve=new Scene()
  private preparation?:Promise<void>
  constructor(public world:World, public audio:Soundscape) {
    world.scene.add(this.layer)
    this.field.visible=false
    this.layer.add(this.sparks.mesh,this.field)
  }
  // Three releases a GPU program when its last material is disposed.
  // Keep one sample of the transient effects for the lifetime of the renderer.
  // This avoids blocking shader links on a hit, even on a subsequent cast.
  releaseBuffers(){releaseBuffers(this.reserve)}
  prepare(){
    this.preparation??=this.prime().catch(error=>{
      this.preparation=undefined
      this.reserve.clear()
      throw error
    })
    return this.preparation
  }
  private async prime(){
    const scene=this.reserve
    const w=this.world
    const soldier=w.soldier
    scene.add(new Mesh(w.bases[1],soldier),new Mesh(w.bases[1],surfaceDepth(soldier)))
    w.onLoad('Die beiden Heere sammeln sich',.37)
    scene.add(plume(false,w.low),new Cinder(this.halo),
      new Wake(0,ember).surface,this.beamSurface(ember),prism(ice,1),sigil(gold,1),
      new Mesh(orb,new MeshBasicMaterial({color:ember})),
      waveSurface(ember),miracle.haloSurface(ember),
      new Mesh(beam,new MeshBasicMaterial({map:w.floorMap,transparent:true,depthWrite:false})),
      new Mesh(orb,new MeshBasicMaterial({transparent:true,depthWrite:false,blending:AdditiveBlending})))
    const ready=Promise.all([w.renderer.compileAsync(scene,w.camera,w.scene),
      w.renderer.compileAsync(w.lens.screen,w.camera),w.renderer.compileAsync(w.optic.scene,w.optic.camera),
      w.renderer.compileAsync(w.scene,w.camera),w.renderer.compileAsync(w.arsenal.overlay,w.arsenal.camera)])
    // Build the close views while the GPU linker is running.
    const order=Object.keys(roles) as (keyof typeof roles)[]
    for(const [i,role] of order.entries()){
      await new Promise<void>(resolve=>setTimeout(resolve,0))
      for(const detail of [0,1,2])for(const side of ['ivory','onyx'] as const){
        const body=w.shape(role,detail,side)
        equipmentParts(body)
        if(detail!==2)scene.add(new Mesh(body,soldier))
      }
      w.onLoad('Die Garde bezieht Stellung',.39+(i+1)/order.length*.261)
    }
    w.onLoad('Licht und Schatten fallen auf das Brett',.68)
    await ready
    w.environment()
    w.onLoad('Die Chronisten prüfen die Siegel',.84)
    const lens=new PerspectiveCamera(55,1,.05,30)
    lens.position.z=5
    scene.add(this.sparks.mesh.clone())
    scene.traverse(obj=>{obj.visible=true;obj.frustumCulled=false})
    const viewport=w.renderer.getViewport(new Vector4())
    try{
      // Some drivers defer the expensive link until the first draw. Keep the
      // output format identical to combat, drawing into a few pixels only.
      w.renderer.setViewport(0,0,6,6)
      w.renderer.render(scene,lens)
      // The first gun used to pay the driver cost of both weapon passes.
      // Draw their original meshes while the loading cover is still visible.
      w.renderer.render(w.arsenal.overlay,w.arsenal.camera)
      w.renderer.render(w.optic.scene,w.optic.camera)
      w.lens.warmup(w.renderer,lens)
    }finally{
      w.renderer.setViewport(viewport)
    }
    w.onLoad('Die Schlacht beginnt',.93)
  }
  clear(){
    this.serial++;this.field.visible=false;this.seal=''
    this.eraseTrail?.();this.eraseTrail=undefined
    for(const job of this.jobs)job.done()
    this.jobs=[];this.words=[];this.sparks.clear();this.hit=0;this.hurt=0;this.aim=undefined;this.volleyLabel=''
    this.world.battleCam=null;this.world.hideArm=false
  }
  update(dt:number){
    const time=dt*this.scale
    const w=this.world,r=w.data?.rune
    this.field.visible=!!r&&w.data.phase!=='over'&&!w.battleCam
    if(r&&this.field.visible){
      const key=r.kind+r.sq
      const u=this.field.material.uniforms
      if(this.seal!==key){
        this.seal=key
        this.field.position.copy(pos(r.sq,.058))
        u.tone.value.set(signs[r.kind].tone).convertLinearToSRGB()
        u.age.value=0
      }
      u.age.value+=dt
      u.life.value=(.844+.111*Math.sin(u.age.value*3.147))*smooth(u.age.value/.611)
    }else if(!r)this.seal=''
    for(let i=this.jobs.length-1;i>=0;i--){
      const job=this.jobs[i];job.age+=time
      if(job.age<0)continue
      const t=clamp(job.age/job.duration)
      job.f(t)
      if(t>=1){this.jobs.splice(i,1);job.done()}
    }
    for(const f of this.words)f.age+=dt
    this.words=this.words.filter(f=>f.age<f.duration)
    this.hit=Math.max(0,this.hit-dt*3.47)
    this.hurt=Math.max(0,this.hurt-dt*1.68)
    this.sparks.advance(time,this.world.height*this.world.ratio)
  }
  motion(duration:number,f:(a:number)=>void,delay=0,clean:()=>void=()=>{}) {
    return new Promise<void>(resolve=>{
      this.jobs.push({age:-delay,duration,f,done:()=>{clean();resolve()}})
    })
  }
  wait(duration:number) { return this.motion(duration,()=>{}) }
  burst(p:Vector3,color:number,count=58,force=2.16) {
    this.sparks.emit(p,color,count,force)
  }
  wordsAt(at:Vector3,label:string,color=white,duration=1.119) {
    this.words.push({at:at.clone(),label,color,duration,age:0})
  }
  bloom(at:Vector3,color=gold,size=2,duration=.29) {
    const m=new SpriteMaterial({map:this.halo,color,blending:AdditiveBlending,depthWrite:false,transparent:true})
    const sprite=new Sprite(m)
    sprite.position.copy(at)
    this.layer.add(sprite)
    void this.motion(duration,t=>{
      sprite.scale.setScalar(size*(1+t*.577));m.opacity=(1-t)**2*1.47
    },0,()=>{this.layer.remove(sprite);m.dispose()})
    return sprite
  }
  wave(at:Vector3,r:number,color=ice,duration=.665){
    const ripple=waveSurface(color)
    const material=ripple.material
    ripple.rotation.x=-Math.PI*.5;ripple.position.copy(at);ripple.position.y=.069
    this.layer.add(ripple)
    void this.motion(duration,t=>{
      ripple.scale.setScalar(r*(1-(1-t)**2))
      material.uniforms.energy.value=1.236*(1-t)**1.367
    },0,()=>{this.layer.remove(ripple);material.dispose()})
  }
  private beamSurface(color:number) {
    const m=new ShaderMaterial({side:DoubleSide,depthWrite:false,transparent:true,blending:AdditiveBlending,
      uniforms:{tone:{value:new Color(color).convertLinearToSRGB()},energy:{value:1}},
      vertexShader:`
        varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,fragmentShader:`
        varying vec2 v;
        uniform vec3 tone;
        uniform float energy;
        void main(){
          float t=abs(v.y*2.-1.);
          float light=(.531*exp(-5.*t)+.815*exp(-40.*t*t))*(1.-smoothstep(.74,1.,t));
          float edge=smoothstep(.0,.039,min(v.x,1.-v.x));
          gl_FragColor=vec4(tone+vec3(.474,.423,.389)*pow(max(0.,1.-t),12.),light*energy*edge);
        }`})
    return new Mesh(beam,m)
  }
  trace(from:Vector3,to:Vector3,color:number,duration=.156) {
    const axis=to.clone().sub(from)
    const length=axis.length()
    if(length<.0005)return
    axis.normalize()
    const streak=this.beamSurface(color),m=streak.material
    const face=new Vector3(),across=new Vector3(),matrix=new Matrix4()
    streak.position.copy(from).lerp(to,.5)
    const update=(t:number)=>{
      face.copy(this.world.camera.position).sub(streak.position).normalize()
      across.crossVectors(face,axis).normalize();face.crossVectors(axis,across)
      streak.quaternion.setFromRotationMatrix(matrix.makeBasis(axis,across,face))
      streak.scale.set(length,.211*(1.-t)+.037,1);m.uniforms.energy.value=1-t
    }
    update(0)
    this.layer.add(streak)
    void this.motion(duration,update,0,()=>{this.layer.remove(streak);m.dispose()})
  }
  cast(e:Extract<BattleEvent,{kind:'cast'}>){
    const w=this.world
    const impact=this.aim?.point.clone()??pos(e.aim.sq??e.from,.911)
    const muzzle=w.muzzle(),role=w.player?.unit.role??'king'
    const mage=role==='bishop'||role==='queen'
    this.audio.shot(role,.94)
    if(mage)miracle.arc(this,muzzle,impact,role==='bishop'?0x74ffce:0xbc73ff,.31)
    w.kick(mage?.342:role==='rook'?1.288:role==='pawn'?.513:1);w.flash(muzzle,1.12)
    this.trace(muzzle,impact,mage?role==='queen'?0xc471ff:0x68ffdc:gold,role==='pawn'?.111:.211)
    if(!e.aim.id){
      this.burst(impact,gold,23,1.719)
      this.wordsAt(impact,'VERFEHLT','#e8d2ae')
    }
  }
  hurtPiece(e:Extract<BattleEvent,{kind:'damage'}>,source?:Vector3){
    const w=this.world.units.get(e.piece.id)
    if(!w)return
    const enemy=e.piece.side==='onyx',color=enemy?gold:ember
    w.hit=1
    this.burst(w.mesh.position.clone().add(new Vector3(0,e.head?1.831:1.216,0)),color,78,2.104)
    this.bloom(w.head(),color,2.36)
    if(enemy){
      this.hit=1;this.crit=e.head;this.audio.play(e.head?'gleam':'pick',e.head?.809:1.256,e.head?1.668:1.283)
    }
    const direction=source?w.anchor.clone().sub(source):new Vector3()
    release(this,w,direction,e.cause==='enemy'?1.142:1)
    const origin=w.anchor.clone(),yaw=w.mesh.rotation.y
    const end=miracle.reaction(this,w,origin,direction,e.head)
    const duration=this.cinematic?1.06:.487
    direction.setY(0).normalize()
    w.directed=true
    void this.motion(duration,t=>{
      stagger(w,origin,direction,yaw,t)
      end?.frame(t)
      if(t>.231&&t<.594)this.burst(w.anchor.clone().setY(t*2.35),color,3,1.52)
    },0,()=>{w.directed=false;end?.close()})
    return duration
  }
  async move(e:Extract<BattleEvent,{kind:'move'}>){
    const {move,piece:old}=e
    const serial=this.serial,world=this.world,w=world.units.get(move.id)
    if(!w)return
    const origin=w.anchor.clone(),goal=pos(move.to)
    const victim=e.victim&&world.units.get(e.victim.id)
    if(victim){
      const routine=this.repertoire.next(old.role)
      w.stroke=routine.stroke;w.finish=routine.finish
    }
    const discharge=old.role==='king'&&w.stroke===2
    const seal=old.role==='bishop'&&w.stroke===3
    const knight=old.role==='knight',heavy=old.role==='rook',queen=old.role==='queen'
    // En passant is the one capture in which the casualty is not on the destination.
    const impact=victim?.anchor.clone()??goal
    const direction=impact.clone().sub(origin).normalize()
    const angle=Math.atan2(direction.x,direction.z)
    const dist=goal.distanceTo(origin)
    const reach=(discharge?2.14:seal?2.31:old.role==='king'&&w.stroke===1?.83:impactRange[old.role])+(victim?.unit.role==='knight'?.254:0)
    const hit=impact.clone().addScaledVector(direction,victim?-reach:0)
    const startYaw=w.mesh.rotation.y,yaw=turnBy(startYaw,angle)
    const vYaw=victim?.mesh.rotation.y||0
    const shot=victim?duel(world,w,victim,hit,direction):undefined
    const cinematic=this.cinematic&&!!shot
    const duration=move.castle?1.23:cinematic?shot.take.attack+.25+dist*.042:
      .387+dist*.043+(victim?.208:0)+(knight?.147:0)+(heavy&&victim?.117:0)
    const startAttack=cinematic?1-shot.take.attack/duration:Math.max(.08,1-(queen?.751:heavy?.723:.635)/duration)
    const tower=move.castle && world.units.get(move.castle.rook)
    const otherPos=tower?.anchor.clone()
    const rookYaw=tower?.mesh.rotation.y??0
    if(tower)tower.directed=true
    const towerEnd=move.castle && pos(move.castle.to)
    const personal=cinematic&&world.pose==='first'&&world.player===w&&old.side==='ivory'
    const camera:CameraBeat|null=personal?
      {from:new Vector3(),focus:new Vector3(),power:0,side:1,visor:move.id}:
      shot?.cam??null
    const height=impactY[old.role]+(w.stroke===1?-.15:w.stroke===3?-.07:0)
    const contact=impact.clone().addScaledVector(direction,-.194).setY(height)
    const cross=new Vector3(direction.z,0,-direction.x)
    const steps=Math.max(2,Math.round(origin.distanceTo(hit)/(knight?1.619:.919)))
    let foot=-1,strike=false,follow=false,landed=false
    w.directed=true
    const look=w.looking
    if(knight){
      this.audio.at(world.camera,origin,victim?'tack':'trot',.727,random(.735,.908))
      if(victim)this.audio.at(world.camera,origin,'snort',.842,random(.855,1.04))
    }
    if(victim){
      victim.directed=true
      this.eraseTrail=armTrails(this.layer,w)
    }
    await this.motion(duration,t=>{
      const a=move.castle?smooth(t/.69):smooth((t-.05)/(cinematic?(queen?.693:.807):victim?.873:.91))
      w.anchor.lerpVectors(origin,hit,a)
      if(victim&&w.stroke){
        const pass=Math.sin(a*Math.PI)
        w.anchor.addScaledVector(cross,pass*(w.stroke===1?-.16:w.stroke===2?.17:-.38))
      }
      if(knight){
        const airborne=smooth((t-.069)/(victim?.674:.87))
        w.anchor.y+=Math.sin(airborne*Math.PI)*1.276
        if(airborne>.966&&!landed){
          landed=true
          this.audio.at(this.world.camera,w.anchor,'clop',.853,.781)
          this.burst(w.anchor,0xc09853,17,.664)
        }
      }
      w.mesh.rotation.y=startYaw+yaw*smooth(t/.29)
      w.looking=look*(1-smooth(t/.13))
      w.raised=Math.sin(Math.PI*clamp((t-.05)/(victim?.759:.946)))**.58
      w.stride=a*Math.PI*steps
      if(tower && towerEnd && otherPos) {
        // The king steps out first. Route the rook behind him, along the
        // outside of the back rank, without passing through the king.
        const r=smooth((t-.29)/.71)
        tower.anchor.lerpVectors(otherPos,towerEnd,r)
        tower.anchor.z+=Math.sin(Math.PI*r)*(old.side==='ivory'?1.17:-1.17)
        tower.mesh.rotation.y=rookYaw+turnBy(rookYaw,-angle)*smooth((t-.16)/.25)
        tower.stride=r*Math.PI*Math.round(otherPos.distanceTo(towerEnd)/.87)
        tower.raised=Math.sin(r*Math.PI)**.54
        w.raised=Math.sin(a*Math.PI)**.54
      }
      const beat=Math.floor(a*steps)
      if(foot!==beat&&beat<steps){
        foot=beat
        if(!knight||w.anchor.y<.323)this.audio.at(this.world.camera,w.anchor,knight?'clop':beat%2?'step':'stomp',.749,random(.87,1.109))
      }
      if(victim&&camera&&shot){
        const stage=clamp((t-startAttack)/(1-startAttack))
        w.phase=.605*stage
        // Keep the last fraction of the closing step for the thrust itself.
        if(w.stroke===1&&!knight)w.anchor.addScaledVector(direction,-.21*Math.sin(Math.PI*stage))
        {
          victim.mesh.rotation.y=vYaw+turnBy(vYaw,angle+Math.PI)*smooth((t-.13)/.52)
          victim.looking*=.85
          victim.brace=smooth((t-.391)/.438)
        }
        if(stage>.5&&!strike){
          const sound=discharge?'ratchet':old.role==='bishop'?'wing':knight||w.stroke===2?'cut':w.stroke===1?'pass':'blade'
          this.audio.at(world.camera,w.anchor,sound,.745,heavy?.822:queen?1.423:1.094)
          strike=true
        }
        if(queen&&(w.stroke===0||w.stroke===3)&&w.phase>.461&&!follow){
          this.burst(contact,gold,37,2.4)
          this.bloom(contact,0xd18aff,1.674,.235)
          this.audio.play('clash',.637,1.405)
          victim.hit=.328
          follow=true
        }
        // Cut once the charge is readable on the board. Stay at eye level
        // through the entire exchange, even when the animation speed is high.
        if(cinematic&&t*duration>.135&&w.anchor.distanceTo(impact)<(knight?5.8:4.8)){
          world.battleCam=camera
          if(personal)inHelm(camera,w,direction,t,stage)
          else shot.frame(stage)
        }
      }
    })
    if(serial!==this.serial)return
    if(victim&&camera&&shot){
      // Match the sparks to the actual wrist pose at contact. For a double
      // cut the second blade lands last. Projectiles keep their aim point.
      if(!seal&&!discharge){
        const hand=queen?1:0
        const tip=edge(w.matrices,w.mesh.matrix,old.role,hand,old.role==='king'?(w.stroke===1?0:.28):1,new Vector3())
        contact.y=clamp(tip.y,.86,1.93)
      }
      this.audio.at(this.world.camera,w.anchor,'clash',1.115,heavy?.751:random(.853,1.084))
      if(heavy)this.audio.at(this.world.camera,w.anchor,'buckler',.742,.739)
      if(knight)this.audio.at(this.world.camera,w.anchor,'lance',.698,.899)
      this.audio.play('stomp',heavy?1.159:.879,heavy?.589:.697)
      if(old.role==='bishop')this.audio.play('shatter',.36,1.573)
      this.world.shake=heavy?1.164:.677
      const color=old.role==='bishop'?ice:old.side==='ivory'?gold:ember
      if(discharge||seal){
        const tip=edge(w.matrices,w.mesh.matrix,old.role,0,1,new Vector3())
        if(seal){
          miracle.arc(this,tip,contact,ice,.37,.038)
          this.audio.play('boltArc',.57,1.23)
        }else{
          this.trace(tip,contact,gold,.193)
          this.bloom(tip,gold,1.42,.22)
          this.audio.shot('king',.74,0)
        }
      }
      if(cinematic){
        if(old.role==='bishop'&&!seal){
          miracle.arc(this,contact.clone().add(new Vector3(.2,4,-.3)),contact,ice,.38,.037)
          this.wave(impact,1.24,ice,.54)
        }else if(old.role==='king'){
          if(!discharge)this.audio.play('buckler',.59,.78)
          this.wave(impact,1.53,gold,.45)
        }else if(heavy)this.wave(impact,2.81,0xc58539,.67)
      }
      this.bloom(contact,color,personal?.921:cinematic?1.79:3.257,personal?.193:.267)
      this.burst(contact,color,heavy?139:93,heavy?4.316:3.433)
      this.world.flash(contact,personal?.272:1.04)
      if(heavy||knight)this.wave(impact,1.912,color,.441)
      victim.hit=personal?.292:1
      const impulse=w.finish===2?direction.clone().addScaledVector(cross,Math.sign(shot.take.turn)*.84):direction
      release(this,victim,impulse,(heavy?1.631:knight?1.476:1.142)*(w.finish===1?1.25:1))
      if(w.finish===1){
        this.burst(impact,color,47,2.91)
        this.audio.play('wing',.47,.83)
      }else if(w.finish===2){
        miracle.spiral(this,impact,Math.sign(shot.take.turn),queen?0xbc86ff:color,cinematic?shot.take.recovery*.78:.41)
        this.audio.play('cut',.51,.86)
      }
      let landedFinish=false
      const prev=w.anchor.clone(),facing=victim.mesh.rotation.y
      await this.motion(cinematic?shot.take.recovery:.487,t=>{
        const complete=smooth((t-.367)/.633)
        w.phase=.605+.395*clamp((t-(cinematic?.075:.027))/.88)
        stagger(victim,impact,direction,facing,t,old.role,w.finish)
        if(w.finish===1&&t>=.52&&!landedFinish){
          landedFinish=true
          this.wave(victim.anchor,heavy?2.22:1.51,color,.41)
          this.audio.at(world.camera,victim.anchor,'stomp',.87,.71)
          this.burst(victim.anchor,color,47,1.92)
        }
        w.anchor.lerpVectors(prev,goal,complete)
        if(w.finish===2)w.anchor.addScaledVector(cross,-Math.sign(shot.take.turn)*Math.sin(complete*Math.PI)*.28)
        w.raised=.557*Math.sin(complete*Math.PI)
        w.stride=Math.PI*(steps+complete)
        if(t>.18&&t<.588)this.burst(victim.anchor.clone().setY(1.412-t),color,4,1.747)
        if(personal)inHelm(camera,w,direction,t,1,true)
        else if(cinematic)shot.frame(t,true)
      })
      if(serial!==this.serial)return
      this.eraseTrail?.();this.eraseTrail=undefined
      world.remove(victim.unit.id)
      world.battleCam=null
    }
    w.anchor.copy(goal);w.raised=0;w.swing=0;w.phase=0;w.stroke=0;w.finish=0;w.directed=false
    if(tower&&towerEnd){tower.anchor.copy(towerEnd);tower.raised=0;tower.directed=false}
  }
  async play(events:Events,aim?:AimInfo,announce=()=>{}) {
    const clash=events.some(e=>e.kind==='clash')
    const serial=this.serial
    this.aim=aim
    let source:Vector3|undefined
    let hold=0
    for(const e of events) {
      if(serial!==this.serial)return
      switch(e.kind) {
        case 'ward':case 'summon':case 'promotion':
          if(e.kind!=='promotion')announce()
          await miracle.eventLight(this,e)
          break
        case 'rune':await miracle.rite(this,e,()=>this.serial===serial,announce);break
        case 'clash':
          source=pos(e.defender.sq)
          await miracle.clash(this,e,()=>this.serial===serial,announce)
          hold=.156
          break
        case 'cast':
          source=pos(e.from)
          this.cast(e)
          if(this.cinematic&&e.aim.id){
            // Preserve the trigger and recoil in the player's sight before
            // cutting to the impact. Retract the scope behind that cut.
            await this.wait(.147)
            if(serial!==this.serial)return
            this.world.toggleView('board')
          }
          if(!clash)announce()
          hold=.69
          break
        case 'move':await this.move(e);break
        case 'damage':hold=Math.max(hold,this.hurtPiece(e,source)??.525);break
        case 'volley':
          source=pos(e.from)
          await volley(this,e,this.halo,()=>this.serial===serial)
          if(serial===this.serial&&!clash)announce()
          hold=.496
          break
      }
    }
    if(hold&&serial===this.serial)await this.wait(hold)
    if(serial===this.serial)this.volleyLabel=''
  }
}
