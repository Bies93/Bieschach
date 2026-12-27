import {
    CubeCamera,WebGLCubeRenderTarget,LinearMipmapLinearFilter,BoxGeometry,BufferGeometry,Euler,Frustum,Sphere,Group,Matrix4,Mesh,MirroredRepeatWrapping,PerspectiveCamera,Plane,Quaternion,Raycaster,Scene,Texture,
    LinearSRGBColorSpace,TextureLoader,Vector2,Vector3,WebGLRenderer,PlaneGeometry
} from 'three'
import {MeshBasicMaterial} from './display'
import {viewArms,clearViewArms} from './visor'
import {equipmentParts,releaseEquipment} from './tumble'
import {releaseBuffers} from './reload'
import {FrameBudget,initialPixels} from './budget'
import {asset} from '../assets'
import {king,type Aim,type Piece,type Role,type State,type Side,unit,distance} from '../engine/model'
import {armory,skyMaterial,type Lighting} from './light'
import {Board,getSquare,pos} from './board'
import {Citadel,haloTexture} from './citadel'
import {dress,fittings,readHarness,scales,eyeHeight} from './cuirass'
import {Warrior} from './rig'
import {edge} from './duel'
import {artifacts} from './omens'
import {Scope} from './scope'
import {Lens} from './lens'
import {Arsenal} from './arsenal'

export type Quality='auto'|'speed'|'high'|'ultra'
export type POV='first'|'third'|'board'
export interface AimInfo extends Aim {
  point:Vector3
}
export type ScreenPoint={x:number;y:number;visible:boolean;depth:number}
export const clamp=(a:number,l=0,h=1)=>Math.max(l,Math.min(a,h))
export const ease=(a:number)=>a*a*(3-2*a)
export const approach=(current:number,goal:number,speed:number,dt:number)=>current+(goal-current)*(1-Math.exp(-dt*speed))
const angular=(value:number)=>Math.atan2(Math.sin(value),Math.cos(value))
const plane=new Plane(new Vector3(0,1,0),0)
const PI=Math.PI
const degree=PI/180
const origin=new Vector3(),neutral=new Vector2()
const frustum=new Frustum(),clip=new Matrix4(),bounds=new Sphere()
const q=new Quaternion()
const ground=new PlaneGeometry(1,1)
const mini=new Vector3(),forward=new Vector3(),inGlass=new Vector3()

function contact(color:number,map:Texture) {
  const mesh=new Mesh(ground,new MeshBasicMaterial({color,map,transparent:true,opacity:.931,depthWrite:false}))
  mesh.rotation.x=-PI/2
  return mesh
}
export interface CameraBeat {focus:Vector3; from:Vector3; power:number; side:number; fov?:number; aperture?:number; lensDistance?:number; sunrise?:number; visor?:number; missile?:number; window?:Vector3; subjects?:number[]}
export class World {
  renderer:WebGLRenderer
  scene=new Scene()
  army=new Group()
  camera=new PerspectiveCamera(55,1,.04,140)
  light!:Lighting
  private skies=new Scene()
  private reflection=new WebGLCubeRenderTarget(384,{
    minFilter:LinearMipmapLinearFilter,generateMipmaps:true,depthBuffer:false
  })
  private probe=new CubeCamera(.1,10,this.reflection)
  private panorama?:Texture
  private ambience=-1
  geoCache=new Map<string,BufferGeometry>()
  bases:BufferGeometry[]=[]
  corvus:BufferGeometry[]=[]
  steeds:BufferGeometry[]=[]
  textures=new Map<string,Texture>()
  private building?:Promise<void>
  private decoding=new Map<string,Promise<Texture>>()
  onLoad=(_name:string,_amount:number)=>{}
  units=new Map<number,Warrior>()
  groundShadows=new Map<number,ReturnType<typeof contact>>()
  contacts=new Group()
  floorMap=haloTexture()
  board!:Board
  citadel!:Citadel
  optic!:Scope
  arsenal!:Arsenal
  loader=new TextureLoader()
  data!:State
  width=1
  height=1
  ratio=1
  quality:Quality
  low=false
  pauseFx=false
  camShake=1
  time=0
  ready=false
  waitingForGPU=false
  combatTime=0
  motionScale=1
  strafe=0
  pointer=new Vector2(0,0)
  ray=new Raycaster()
  pose:POV='board'
  lastPOV:'first'|'third'='first'
  tactical=1
  third=0
  azimuth=0
  pitch=-.079
  pitchAim=-.079
  desiredYaw=0
  scope=0
  zoom=false
  zoomPoint=new Vector2()
  zoomAmount=.492
  zoomDepth=14
  sprint=0
  peek=new Vector2()
  offset=new Vector2()
  sway=0
  centered=false
  hideArm=false
  recoil=0
  rechamber=0
  observer?:number
  sink=0
  shake=0
  battleCam:CameraBeat|null=null
  lens=new Lens()
  selected:number|null=null
  hovered:number|null=null
  dangerIds:number[]=[]
  // X and Y in CSS pixels. This rectangle can follow the HUD on wide or portrait screens.
  frame={x:0,y:0,w:1,h:1}
  private deviceLimit=1
  private samples:number[]=[]
  private cadence=new FrameBudget()
  private adjusting=true
  private tickId=0
  private pendingFrame=true
  panning=false
  private lastHeading=new Vector2()
  stats={calls:0,tris:0,ms:0,fps:0}
  constructor(public canvas:HTMLCanvasElement,quality:Quality) {
    this.quality=quality
    this.renderer=new WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance',stencil:false})
    // All custom materials write the final display values themselves. Keep
    // main view, scope and cinematic buffers in one identical colour space.
    this.renderer.outputColorSpace=LinearSRGBColorSpace
    this.renderer.autoClear=false
    this.renderer.info.autoReset=false
    const db=this.renderer.getContext()
    const info=db.getExtension('WEBGL_debug_renderer_info')
    const chip=info?db.getParameter(info.UNMASKED_RENDERER_WEBGL):''
    this.deviceLimit=initialPixels(chip)
    this.scene.add(this.army,this.contacts)
    this.camera.rotation.order='YXZ'
    this.setQuality(quality)
  }
  async texture(name:string) {
    if(this.textures.has(name))return this.textures.get(name)!
    if(!this.decoding.has(name)){
      const job=this.readTexture(name).finally(()=>this.decoding.delete(name))
      this.decoding.set(name,job)
    }
    return this.decoding.get(name)!
  }
  private async readTexture(name:string){
    const url=asset('art/'+name+'.webp')
    // Unpack and orient each material on the browser's image pipeline.
    // The WebGL upload can then avoid converting a DOM image on the main
    // thread. Retain the source for context restoration.
    let tex:Texture|undefined
    if(typeof createImageBitmap==='function'){
      try{
        const res=await fetch(url)
        if(res.ok){
          const bitmap=await createImageBitmap(await res.blob(),{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})
          tex=new Texture(bitmap)
          tex.flipY=false
          tex.needsUpdate=true
        }
      }catch{ /* Decode from the same local resource via the image element. */ }
    }
    if(!tex){
      tex=await this.loader.loadAsync(url)
      await (tex.image as HTMLImageElement).decode?.().catch(()=>{})
    }
    tex.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy())
    tex.wrapS=MirroredRepeatWrapping
    this.renderer.initTexture(tex)
    this.textures.set(name,tex)
    return tex
  }
  async build(){
    if(this.ready)return
    this.building??=this.assemble().finally(()=>{this.building=undefined})
    return this.building
  }
  // Queue driver work while the browser is still decoding the textures.
  // Compile only, never draw this geometry. The board and the two armour
  // materials keep the same uniforms, including after a graphics reset.
  private blueprints?:{soldier:ReturnType<typeof armory>;gun:ReturnType<typeof armory>}
  private queueShaders(){
    if(!this.blueprints){
      const blank=new Texture(),empty=()=>({value:blank})
      this.light={vista:empty(),beyond:empty(),climate:empty(),radiance:{value:this.reflection.texture},
        atlas:empty(),inlay:empty(),warden:empty(),helms:empty(),destrier:empty(),damask:empty(),
        aegis:empty(),pinion:empty(),corvus:empty(),
        t:{value:0},stage:{value:0},twilight:{value:0},daybreak:{value:0},volts:{value:0},
        flashPoint:{value:new Vector3()},flash:{value:0},mist:{value:.56}}
      const sky=new Mesh(new BoxGeometry(1,1,1),skyMaterial(this.light))
      sky.frustumCulled=false;sky.renderOrder=9999
      this.scene.add(sky)
      this.skies.add(sky.clone())
      this.board=new Board(this.light,this.low)
      this.blueprints={soldier:armory(this.light,this.low,false,true),gun:armory(this.light,this.low,true)}
    }
    const {gun,soldier}=this.blueprints
    const study=new Scene()
    study.add(new Mesh(ground,soldier),new Mesh(ground,gun),new Mesh(ground,this.board.projection))
    this.renderer.compile(study,this.camera)
    this.renderer.compile(this.board.scene,this.camera)
    this.renderer.compile(this.skies,this.camera)
    this.renderer.compile(this.lens.screen,this.camera)
  }
  get soldier(){return this.blueprints!.soldier}
  private async assemble(){
    this.onLoad('Rüstungen und Waffen werden geschmiedet',.08)
    this.queueShaders()
    const [vista,atlas,inlay,warden,helms,destrier,damask,aegis,masonry,regulus,beyond,pinion,corvus,toys,climate,...bases]=await Promise.all([
      this.texture('pass'),this.texture('materials'),this.texture('inlay'),this.texture('warden'),this.texture('helms'),this.texture('destrier'),this.texture('damask'),this.texture('aegis'),this.texture('bastion'),this.texture('regulus'),this.texture('expanse'),this.texture('pinion'),this.texture('corvus'),artifacts(),
      this.texture('climate'),
      ...['aurelian','sturmwind','corvus'].flatMap(label=>[0,1,2].map(async i=>{
        const r=await fetch(asset('models/'+label+'-'+i+'.kfm'))
        if(!r.ok)throw Error('Modell konnte nicht geladen werden.')
        return readHarness(await r.arrayBuffer())
      }))
    ])
    this.onLoad('Die Wacht entzündet die Feuerschalen',.23)
    this.bases=bases.slice(0,3)
    this.steeds=bases.slice(3,6)
    this.corvus=bases.slice(6)
    const light=this.light
    light.vista.value=vista;light.beyond.value=beyond;light.climate!.value=climate
    light.atlas.value=atlas;light.inlay.value=inlay;light.warden.value=warden
    light.helms.value=helms;light.destrier.value=destrier;light.damask.value=damask
    light.aegis.value=aegis;light.pinion!.value=pinion;light.corvus!.value=corvus
    this.citadel=new Citadel(this.light,this.low,toys,masonry,regulus)
    await new Promise<void>(resolve=>setTimeout(resolve,0))
    this.arsenal=new Arsenal(this.light,this.low,this.blueprints!.gun)
    this.optic=new Scope(toys.oculus,this.light,this.low)
    this.scene.add(this.board.scene,this.citadel.scene)
    this.ready=true
    this.resize()
    this.onLoad('Die Brücke ist gesichert',.32)
  }
  releaseBuffers(){
    this.reflection.dispose();this.lens.dispose()
    for(const texture of this.textures.values())texture.dispose()
    for(const g of this.geoCache.values()){releaseEquipment(g);clearViewArms(g);g.dispose()}
    this.floorMap.dispose()
    releaseBuffers(this.scene)
    if(!this.ready)return
    this.board.target.dispose();this.board.mirror.dispose()
    this.arsenal.glass.invalidate()
    releaseBuffers(this.board.shadowScene)
    releaseBuffers(this.arsenal.overlay)
    releaseBuffers(this.optic.scene)
  }
  reconnect(){
    // The render targets are empty after a graphics reset. Their CPU-side
    // references can be unchanged even though the GPU contents are gone.
    this.renderer.info.autoReset=false
    this.renderer.autoClear=false
    this.renderer.outputColorSpace=LinearSRGBColorSpace
    this.panorama=undefined;this.ambience=-1
    this.samples.length=0;this.cadence.reset(performance.now())
    if(!this.ready)return
    this.board.dirty=true
    this.environment()
  }
  // Refresh only when the mountain pass changes. Keep the main panorama
  // at full resolution and animated, independent of the filtered reflections.
  environment(){
    if(this.panorama===this.light.vista.value&&this.ambience===this.light.stage.value)return
    const l=this.light,clock=l.t.value,dusk=l.twilight!.value,dawn=l.daybreak!.value
    try{
      l.t.value=0;l.twilight!.value=0;l.daybreak!.value=0
      this.probe.update(this.renderer,this.skies)
      this.panorama=l.vista.value
      this.ambience=l.stage.value
    }finally{
      l.t.value=clock;l.twilight!.value=dusk;l.daybreak!.value=dawn
    }
  }
  setQuality(quality:Quality) {
    const wasLow=this.low
    this.quality=quality
    this.low=quality==='speed'
    this.adjusting=quality==='auto'
    if(wasLow!==this.low && this.ready){
      const meshes=[...this.units.values()].map(w=>w.mesh).concat(this.arsenal.meshes as Warrior['mesh'][],this.optic.mechanism)
      for(const m of meshes){
        if(this.low)delete m.material.defines.DETAIL
        else m.material.defines.DETAIL=1
        m.material.needsUpdate=true
      }
    }
    this.resize()
  }
  resize() {
    this.width=Math.max(1,this.canvas.clientWidth||innerWidth)
    this.height=Math.max(1,this.canvas.clientHeight||innerHeight)
    const limit=this.quality==='speed'?731000:this.quality==='ultra'?4608000:this.quality==='high'?2359296:this.deviceLimit
    this.ratio=Math.max(.43,Math.min(this.quality==='ultra'?1.66:1.28,devicePixelRatio||1,Math.sqrt(limit/(this.width*this.height))))
    this.setSize()
    this.frame={x:0,y:0,w:this.width,h:this.height}
  }
  setSize() {
    if(this.canvas.width!==Math.floor(this.width*this.ratio)||this.canvas.height!==Math.floor(this.height*this.ratio)||this.renderer.getPixelRatio()!==this.ratio)
      this.renderer.setDrawingBufferSize(this.width,this.height,this.ratio)
    this.camera.aspect=this.width/this.height
    if(this.ready)this.board.resize(this.low,this.quality==='ultra',this.camera.aspect)
    this.camera.updateProjectionMatrix()
    this.samples.length=0
    this.cadence.reset(performance.now())
  }
  private budget(dt:number) {
    if (dt<=0||dt>.5)return
    this.samples.push(dt)
    if(this.samples.length<28) return
    const sorted=this.samples.sort((a,b)=>a-b)
    const mean=sorted.slice(2,-2).reduce((a,b)=>a+b,0)/24
    this.stats.ms=mean*1000;this.stats.fps=1/mean
    this.samples.length=0
    if(!this.adjusting)return
    const quiet=!this.battleCam&&!this.hideArm&&this.settled&&this.recoil<.1&&this.shake<.08
    const ratio=this.cadence.choose(mean,this.ratio,performance.now(),quiet,this.width*this.height,this.deviceLimit,devicePixelRatio||1)
    if(ratio!==this.ratio){this.ratio=ratio;this.setSize()}
  }
  shape(role:Role,lod:number,side:Side='ivory') {
    const key=role+lod
    if(!this.geoCache.has(key)){
      // The weapon shop transfers just one set of fittings per rank. Each
      // armour then has a separate vertex buffer shared by its whole side.
      const gear=fittings(role,lod)
      this.geoCache.set(key,dress(this.bases[lod],role,lod,this.steeds[lod],gear))
      this.geoCache.set(key+'o',dress(this.corvus[lod],role,lod,this.steeds[lod],gear,true))
      gear.dispose()
    }
    return this.geoCache.get(key+(side==='onyx'?'o':''))!
  }
  add(p:Piece) {
    const w=new Warrior(p,this.shape(p.role,1,p.side),this.light,this.low)
    this.units.set(p.id,w);this.army.add(w.mesh,w.depth)
    this.board.add(p.id,this.shape(p.role,2,p.side),w.matrices,Number(p.side==='onyx'),w.mantle.delta)
    const shade=contact(0x00020a,this.floorMap)
    const size=p.role==='knight'?2.376:1.881
    shade.scale.set(size,size,1)
    this.contacts.add(shade);this.groundShadows.set(p.id,shade)
  }
  remove(id:number){
    const w=this.units.get(id)
    if(!w)return
    this.army.remove(w.mesh,w.depth);w.dispose()
    this.units.delete(id);this.board.remove(id)
    const ground=this.groundShadows.get(id)
    if(ground){this.contacts.remove(ground);ground.material.dispose();this.groundShadows.delete(id)}
  }
  private sightlines(s:State){
    for(const w of this.units.values()){
      const p=w.unit
      const origin=pos(p.sq)
      let priority=0,square=-1
      for(const other of s.pieces){
        if(p.side===other.side)continue
        // Natural glances towards nearby figures must not reveal chess attacks.
        const range=distance(p.sq,other.sq)
        if(range>3)continue
        const score=3.6/range
        if(score>priority){priority=score;square=other.sq}
      }
      w.engaged=Math.min(1,priority*.273)
      const yaw=w.defaultYaw()
      if(square===-1){
        w.face=yaw+.032*Math.sin(5.96*p.id)
        w.glance=0
      }else{
        const delta=pos(square).sub(origin)
        const focus=angular(Math.atan2(delta.x,delta.z)-yaw)
        const toward=priority>=2.1?1:.479
        w.glance=clamp(focus*.411,-.515,.515)*toward
        w.face=yaw+focus*toward-w.glance
      }
    }
  }
  sync(s:State){
    this.pendingFrame=true
    this.data=s
    this.observer=(s.bonus?.kind==='shot'&&s.phase==='player'?s.bonus.actor:undefined)??king(s,'ivory')?.id??s.pieces.find(p=>p.side==='ivory')?.id
    for(const [id,w] of this.units) {
      const current=unit(s,id)
      if(!current||current.role!==w.unit.role||current.side!==w.unit.side)this.remove(id)
      else {
        w.unit={...current}
        w.anchor.copy(pos(current.sq))
        w.directed=false;w.phase=0;w.stroke=0;w.finish=0;w.brace=0;w.aim=0;w.recoil=0;w.slope=0
        if(w.disarmed){
          w.disarmed=false;w.impactSide=0;w.impactBack=1
          const shadow=this.board.shadows.get(id)
          if(shadow)shadow.geometry=this.shape(w.unit.role,2,w.unit.side)
        }
        w.collapse=0;w.emerge=1;w.swing=0;w.casting=0;w.raised=0
      }
    }
    for(const p of s.pieces)if(!this.units.has(p.id))this.add(p)
    this.sightlines(s)
    this.dangerIds=[]
    this.board.dirty=true
  }
  private season=0
  cancelBegin(){this.season++}
  async begin(s:State) {
    // A delayed panorama must not install its old army over a newer game
    // when the user has left the loading screen or changed arenas.
    const id=++this.season,stage=s.config.stage
    await this.build()
    if(this.season!==id)return
    const [vista,beyond]=await Promise.all([
      this.texture(['pass','fjord','pyre'][stage]).catch(()=>this.textures.get('pass')!),
      this.texture(['expanse','hollow','caldera'][stage]).catch(()=>this.textures.get('expanse')!)
    ])
    if(this.season!==id)return
    this.light.stage.value=stage
    this.light.vista.value=vista;this.light.beyond.value=beyond
    for(const key of this.units.keys())this.remove(key)
    this.sync(s)
    for(const w of this.units.values()){
      w.mesh.rotation.y=w.face
      w.looking=w.glance
      w.attentive=w.engaged
    }
    this.light.twilight!.value=0
    this.resetAim(true)
    this.citadel.reset();this.light.volts!.value=0
    this.combatTime=0;this.tactical=1;this.third=0
    this.pose='board';this.lastPOV='first';this.hideArm=false
    this.sink=0;this.zoom=false;this.scope=0;this.shake=0;this.recoil=0;this.battleCam=null
    this.motionScale=1;this.strafe=0
    this.sway=0;this.rechamber=0;this.light.flash.value=0;this.zoomPoint.set(0,0)
    this.peek.set(0,0);this.offset.set(0,0)
    this.selected=null;this.hovered=null;this.samples.length=0
  }
  resetAim(instant=false,target?:number) {
    const k=this.player?.unit
    if(!k)return
    const origin=pos(k.sq)
    const dest=target==null?new Vector3(0,0,-6):pos(target)
    const dx=origin.x-dest.x,dz=origin.z-dest.z
    this.desiredYaw=Math.atan2(dx,dz)
    const body=target===undefined?undefined:this.data.pieces.find(p=>p.sq===target)
    const targetHeight=body?eyeHeight(body.role)*.72:1.15
    this.pitchAim=-Math.atan2(eyeHeight(k.role)+.251-targetHeight,Math.max(1.84,Math.hypot(dx,dz)))
    if(instant) {this.azimuth=this.desiredYaw;this.pitch=this.pitchAim;this.pendingFrame=true}
    this.setZoom(false)
  }
  pan(dx:number,dy:number) {
    this.desiredYaw+=dx
    this.pitchAim=clamp(this.pitchAim+dy,-1.23,.618)
  }
  setZoom(active:boolean,amount=.439) {
    if(active && this.pose==='board')return
    if(active&&!this.zoom){
      this.zoomPoint.copy(this.pointer)
      const aim=this.aim()
      this.zoomDepth=aim.id?clamp(this.camera.position.distanceTo(aim.point),2,26):14
    }
    this.zoom=active
    this.zoomAmount=amount
  }
  toggleView(pov?:POV) {
    this.setZoom(false)
    this.pose=pov??(this.pose==='board'?this.lastPOV:'board')
    if(this.pose!=='board')this.lastPOV=this.pose
  }
  // A snap to a new army or viewpoint changes the pending pose. Hit tests
  // can only use it after both the camera and every rig have been posed.
  get settled() {return !this.pendingFrame&&(this.pose==='board'?this.tactical>.91:this.tactical<.07)}
  get player() {
    return this.observer==null?undefined:this.units.get(this.observer)
  }
  private updateCamera(dt:number) {
    const t=this.time
    const a=approach
    this.tactical=a(this.tactical,+(this.pose==='board'),this.pauseFx?50:9.78,dt)
    this.third=a(this.third,+(this.lastPOV==='third'&&!this.zoom),10.39,dt)
    this.scope=a(this.scope,+this.zoom,17.1,dt)
    this.azimuth+=angular(this.desiredYaw-this.azimuth)*(1-Math.exp(-15*dt))
    this.pitch=a(this.pitch,this.pitchAim,13,dt)
    this.offset.lerp(this.peek,1-Math.exp(-11*dt))
    this.sway=a(this.sway,this.peek.length()>.05||this.strafe?Math.sin(t*7):0,11,dt)
    const ext=ease(this.tactical),third=ease(this.third),sc=ease(this.scope)
    const player=this.player
    const playerPosition=player?.anchor??origin
    const y=this.azimuth
    const aspect=this.camera.aspect
    const c=Math.cos(y),s=Math.sin(y)
    const shoulder=third*.72
    const walk=this.offset.x*.81+shoulder
    const drift=this.offset.y*.72+third*2.39
    const eyeLevel=player?eyeHeight(player.unit.role)+.251:2.318
    const height=eyeLevel+third*.77+.047*this.sway
    const eye=new Vector3(
      playerPosition.x+walk*c+drift*s,
      playerPosition.y+height+(this.pauseFx?0:.006*Math.sin(t*1.59)),
      playerPosition.z-walk*s+drift*c)
    const fov=clamp(54*Math.sqrt(1.816/aspect),51,85)
    const base=Math.tan(fov*degree*.5)
    let factor=1-sc*(1-this.zoomAmount)
    const fy=Math.atan(base*factor)*2/degree
    // Solve the two rotations of the camera-space ray. This also keeps off-axis
    // targets aligned as the view slides from over the shoulder to the optic.
    let lookY=y,lookX=this.pitch-third*.089
    if(sc>.00001){
      const x=base*aspect*this.zoomPoint.x,v=base*this.zoomPoint.y
      const oldThird=Number(this.lastPOV==='third')
      const target=new Vector3(x,v,-1).normalize()
      target.applyEuler(new Euler(this.pitch-oldThird*.089,y,0,'YXZ'))
      const shift=(oldThird-third)/this.zoomDepth
      target.x+=(.72*c+2.39*s)*shift
      target.y+=.77*shift
      target.z+=(-.72*s+2.39*c)*shift
      target.normalize()
      const local=new Vector3(x*factor,v*factor,-1).normalize()
      const r=Math.hypot(local.y,local.z)
      lookX=Math.asin(clamp(target.y/r,-1,1))-Math.atan2(local.y,-local.z)
      const depth=-Math.sin(lookX)*local.y-Math.cos(lookX)*local.z
      lookY=Math.atan2(-target.x,-target.z)+Math.atan2(local.x,depth)
    }
    const kick=this.recoil*.021
    const shake=this.shake*this.camShake
    const euler=new Euler(lookX+kick+shake*.014*Math.sin(t*63),lookY+shake*.012*Math.sin(74*t),shake*.006*Math.sin(t*51),'YXZ')
    const cam=this.camera
    cam.position.copy(eye)
    cam.quaternion.setFromEuler(euler)
    cam.fov=fy
    if (ext>.0001) {
      // Slight perspective keeps the silhouettes readable without sacrificing square accuracy.
      const angle=1.115,boardFOV=28
      const usable=Math.min(this.frame.h,this.frame.w*.949)
      const span=22.51*this.height/usable
      const radius=span*.5/Math.tan(boardFOV*degree*.5)+3.62
      const target=new Vector3(0,.643,.137)
      const top=new Vector3(0,Math.sin(angle)*radius,Math.cos(angle)*radius).add(target)
      const offsetX=this.frame.x+this.frame.w*.5-this.width*.5
      const offsetY=this.frame.y+this.frame.h*.5-this.height*.5
      top.x-=span*offsetX/this.height
      top.z-=span*offsetY/this.height/Math.sin(angle)
      const targetQ=q.setFromEuler(new Euler(-angle,0,0,'YXZ'))
      cam.position.lerp(top,ext)
      cam.position.y+=5.84*Math.sin(ext*PI)
      cam.quaternion.slerp(targetQ,ext)
      cam.fov+=(boardFOV-fy)*ext
    }
    if(this.battleCam) {
      const {focus,from,power}=this.battleCam
      // Pull around one point of interest. A log dolly keeps the board in frame during the descent.
      const offset=focus.clone().sub(cam.position).applyQuaternion(cam.quaternion.clone().invert())
      const radius=Math.max(.35,offset.length())
      const to=q.setFromRotationMatrix(new Matrix4().lookAt(from,focus,new Vector3(0,1,0)))
      cam.quaternion.slerp(to,power)
      if(offset.z/radius>.25)cam.position.lerp(from,power)
      else{
        const r=radius*Math.pow(from.distanceTo(focus)/radius,power)
        const look=offset.normalize().lerp(new Vector3(0,0,-1),power).normalize().applyQuaternion(cam.quaternion)
        cam.position.copy(focus).addScaledVector(look,-r)
      }
      cam.fov+=((this.battleCam.fov??43)-cam.fov)*power
    }
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
  }
  screen(world:Vector3):ScreenPoint {
    const v=mini.copy(world).project(this.camera)
    return {x:(.5+.5*v.x)*this.width,y:(.5-.5*v.y)*this.height,visible:v.z<1&&v.z>-1&&Math.abs(v.x)<1.02&&Math.abs(v.y)<1.02,depth:v.z}
  }
  squareAt(mouse=this.pointer):number|null{
    this.ray.setFromCamera(mouse,this.camera)
    const p=this.ray.ray.intersectPlane(plane,new Vector3())
    return p?getSquare(p):null
  }
  squareScreen(sq:number,y=.05) {return this.screen(pos(sq,y))}
  aim(mouse=this.pointer,wide=false):AimInfo {
    this.ray.setFromCamera(mouse,this.camera)
    const line=this.ray.ray
    const hit=line.intersectPlane(plane,new Vector3())
    const groundSq=hit?getSquare(hit):null
    let best=AimResult()
    function AimResult(){return {id:0,head:false,point:new Vector3(),dist:Infinity,score:Infinity}}
    for (const [id,w] of this.units) {
      if(w.unit.side==='ivory'||w.collapse>.06||!w.mesh.visible)continue
      const p=w.mesh.position,role=w.unit.role
      const head=w.head()
      const size=scales[role],pad=clamp(head.distanceTo(line.origin)*.0057,.025,.12)*(wide?1.48:1)
      const headDist=Math.sqrt(line.distanceSqToPoint(head))
      const radius=.176*size+pad
      const closest=new Vector3(),aimAt=new Vector3()
      const bottom=p.clone().add(new Vector3(0,.16,0)),top=head.clone().add(new Vector3(0,-.238,-.016))
      const d=Math.sqrt(line.distanceSqToSegment(bottom,top,aimAt,closest))
      const r=(role==='rook'||role==='knight'?.435:.316)*size+pad
      const distanceTo=head.distanceTo(line.origin)
      if(headDist>radius && d>r || distanceTo>=best.dist+.1)continue
      const isHead=headDist<radius && line.closestPointToPoint(head,closest).y>head.y-radius*.984
      const point=isHead?line.closestPointToPoint(head,new Vector3()):aimAt
      best={id,head:isHead,point,dist:distanceTo,score:d}
    }
    const p=this.units.get(best.id)
    if(p) return {sq:p.unit.sq,id:best.id,head:best.head,point:best.point}
    return {sq:groundSq,point:hit||line.at(37,new Vector3())}
  }
  muzzle(){
    const actor=this.player
    if(actor&&this.third>.444&&this.scope<.336){
      const role=actor.unit.role
      const end=edge(actor.matrices,actor.mesh.matrix,role,0,role==='bishop'?.862:1,new Vector3())
      if(role==='queen')end.lerp(edge(actor.matrices,actor.mesh.matrix,role,1,1,new Vector3()),.5)
      return end
    }
    if(this.scope>.45||this.sink>.891){
      this.ray.setFromCamera(this.pointer,this.camera)
      const point=this.ray.ray.at(.882,new Vector3())
      return point.add(mini.set(.012,-.093,0).applyQuaternion(this.camera.quaternion))
    }
    return this.arsenal.muzzle(this.camera)
  }
  kick(magnitude=1) {
    this.recoil=magnitude;this.rechamber=1;this.shake=Math.max(this.shake,.7*magnitude)
  }
  flash(point:Vector3,strength=1) {
    this.light.flashPoint.value.copy(point)
    this.light.flash.value=strength
  }
  render(dt:number,real=dt){
    if(this.waitingForGPU||!this.ready||!this.data)return
    this.environment()
    this.budget(real)
    this.tickId++
    this.time+=dt
    const clothStep=dt*this.motionScale
    // Following a dropped frame, don't make every idle cloak catch up at
    // once. Directed animation, camera and the combat clock stay in sync.
    const idleStep=this.adjusting&&dt<.23?Math.min(clothStep,4/60):clothStep
    this.combatTime+=clothStep
    this.light.t.value=this.combatTime
    this.light.flash.value*=Math.exp(-10*dt)
    this.recoil*=Math.exp(-10.511*dt)
    this.rechamber=Math.max(0,this.rechamber-dt*1.154)
    this.shake*=Math.exp(-9*dt)
    this.updateCamera(dt)
    const top=ease(this.tactical),cinema=this.battleCam?.power||0
    // Measure the camera, not the mouse. Moving the cursor over a stationary
    // formation must keep every small detail in the weapon and the optic.
    const pan=Math.hypot(angular(this.lastHeading.x-this.azimuth),this.pitch-this.lastHeading.y)
    this.lastHeading.set(this.azimuth,this.pitch)
    this.panning=this.adjusting&&!this.zoom&&this.scope<.001&&top<.01&&cinema===0&&dt>0&&dt<.16&&
      !this.pendingFrame&&pan>Math.max(.0023,dt*(this.panning?.104:.241))
    const sweeping=this.panning&&this.deviceLimit<=1385000
    const pov=this.camera.position
    this.light.mist.value=.691*(1-top*(1-cinema))
    this.citadel.update(this.combatTime,top*(1-cinema),this.height*this.ratio,pov,this.low)
    this.board.material.uniforms.overhead.value=top*(1-cinema)
    this.camera.getWorldDirection(forward)
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse))
    const me=this.player
    let sight:Vector3|undefined,clipTo=0
    if(top<.01&&cinema<.12){
      const aim=this.aim(this.centered?new Vector2(0,0):this.pointer,true)
      const target=aim.id?this.units.get(aim.id):undefined
      if(target){
        sight=target.head()
        sight.y-=.565
        clipTo=pov.distanceTo(sight)
      }
    }
    let shoulder=false,gunYaw=this.azimuth+PI,gunSlope=0
    if(me&&this.third>.181&&top<.138&&cinema<.133&&!this.hideArm&&
      (this.data.bonus?.kind==='shot'||this.rechamber>.563)){
      // Traverse the actual third-person rig toward the point under the
      // cursor. The weapon must compensate for the offset of the camera.
      shoulder=true
      const shot=this.aim(this.pointer,true)
      const d=shot.point.sub(me.anchor)
      const range=Math.hypot(d.x,d.z)
      const goal=range>.272?Math.atan2(d.x,d.z):gunYaw
      gunYaw+=clamp(angular(goal-gunYaw),-1.228,1.228)
      gunSlope=clamp(Math.atan2(d.y-eyeHeight(me.unit.role)*.831,Math.max(1.37,range)),-.633,.439)
    }
    for(const [id,w] of this.units) {
      const self=w===me
      const squad=w.unit.side==='ivory'
      const d=pov.distanceTo(w.anchor)
      let lod=this.low?(d<5||this.scope>.61?1:2):
        this.scope>.531&&top<.35?0:this.quality==='ultra'&&d<17?0:
        d>(sweeping?13.5:17.9)||top>.95&&cinema<.1?2:d<(sweeping?5.76:8.75)?0:1
      const ahead=mini.copy(w.anchor).sub(pov)
      const facing=ahead.dot(forward)
      // Keep every bone and floor shadow live outside the view. A generous
      // bound includes the tip of a lunging lance and the lifting horse.
      bounds.center.copy(w.anchor);bounds.center.y+=w.unit.role==='knight'?1.39:1.168
      bounds.radius=w.phase||w.directed||w.raised?2.89:w.unit.role==='pawn'?1.489:w.unit.role==='knight'?2.081:1.919
      const personal=this.battleCam?.visor===id
      w.mesh.visible=personal?cinema>.034:!(self&&(this.battleCam?.missile||this.third<.454&&this.tactical<.132&&cinema<.42))&&frustum.intersectsSphere(bounds)
      // Foreground extras must not eclipse the performers, including where
      // a portrait camera has to back up through another rank.
      const cast=this.battleCam?.subjects
      if(cast&&cinema>.5&&w.mesh.visible){
        if(cast.includes(id))lod=this.low?1:0
        else{
          const near=Math.abs(ahead.x*forward.z-ahead.z*forward.x)
          const limit=this.battleCam!.focus.distanceTo(pov)
          const radius=w.unit.role==='knight'?1.38:.91
          if(facing>-radius&&facing<limit-.41&&near<radius+1.19*clamp(facing/limit))w.mesh.visible=false
        }
      }
      if(w.mesh.visible){
        // The bright field of the scope gets the highest mesh detail. At
        // the shaded perimeter keep a medium mesh and the full material.
        if(this.adjusting&&this.scope>.531&&lod===0&&d>4.45){
          const focus=this.centered?neutral:this.pointer
          inGlass.copy(w.anchor);inGlass.y+=eyeHeight(w.unit.role)*.786
          inGlass.project(this.camera)
          const radius=.517+1.23*this.camera.projectionMatrix.elements[5]/d
          const dx=(inGlass.x-focus.x)*this.camera.aspect,dy=inGlass.y-focus.y
          if(dx*dx+dy*dy>radius*radius)lod=1
        }
        const body=this.shape(w.unit.role,personal?0:lod,w.unit.side)
        w.mesh.geometry=personal?viewArms(body):w.disarmed?equipmentParts(body).unarmed:body
        w.mesh.renderOrder=-8590+Math.min(8000,Math.round(d*80))
      }
      if(squad&&!w.directed&&(self||w.aim||w.recoil)){
        const ready=!!(self&&shoulder&&!w.collapse)
        w.aim=approach(w.aim,ready?1:0,16.3,dt)
        if(w.aim<.001)w.aim=0
        w.slope=approach(w.slope,ready?gunSlope:0,18.63,dt)
        w.recoil=ready?this.recoil:0
        if(ready&&w.recoil>.045)this.board.dirty=true
      }
      if(!w.directed&&!w.collapse){
        const aimSelf=self&&top<.138&&cinema<.133
        const yaw=aimSelf?gunYaw:w.face
        const delta=angular(yaw-w.mesh.rotation.y)*(1-Math.exp(-dt*(aimSelf&&shoulder?17.531:9.42)))
        w.mesh.rotation.y+=delta
        w.looking=approach(w.looking,aimSelf?0:w.glance,12.7,dt)
        w.attentive=approach(w.attentive,w.engaged,7.63,dt)
        if(Math.abs(delta)>.019)this.board.dirty=true
      }
      const lastCrouch=w.crouch
      w.crouch=approach(w.crouch,squad&&!self&&d<5.19&&top<.01&&cinema<.12&&w.raised<.01?.814:0,10,dt)
      if(Math.abs(w.crouch-lastCrouch)>.004||w.swing||w.casting||w.directed||w.phase)this.board.dirty=true
      w.selected=id===this.hovered||id===this.selected
      w.danger=this.dangerIds.includes(id)
      w.ghost=false;w.reveal=false
      if(!self && squad && top<.017 && facing>.1 && cinema<.14){
        if(sight&&d<clipTo-.114){
          const across=Math.abs(ahead.x*(sight.z-pov.z)-ahead.z*(sight.x-pov.x))/clipTo
          if(across<(w.unit.role==='knight'?1.836:1.291)){
            w.reveal=true
            w.mesh.material.uniforms.sight.value.copy(sight)
          }
        }
        const cross=Math.abs(ahead.x*forward.z-ahead.z*forward.x)
        w.ghost=cross<.566 && d<2.539 && (this.third>.3||w.anchor.y+eyeHeight(w.unit.role)-w.crouch*.48>pov.y-.43)
      }
      if(this.battleCam?.missile&&this.battleCam.missile!==id&&this.battleCam.window){
        const end=this.battleCam.window
        const reach=Math.max(.31,Math.hypot(end.x-pov.x,end.z-pov.z))
        const x=(end.x-pov.x)/reach,z=(end.z-pov.z)/reach
        const section=ahead.x*x+ahead.z*z
        const clearance=Math.abs(ahead.x*z-ahead.z*x)
        const radius=w.unit.role==='knight'?1.614:1.074
        if(section>-radius&&section<reach+.289&&clearance<radius){
          w.reveal=true
          w.mesh.material.uniforms.sight.value.copy(end)
          if(cinema>.47&&Math.hypot(ahead.x,ahead.z)<radius)w.mesh.visible=false
        }
      }
      w.tick(this.combatTime,dt,w.directed||w.collapse?clothStep:idleStep)
      w.depth.visible=w.mesh.visible&&!w.reveal&&!w.ghost&&!w.collapse&&w.emerge>=1&&d<8.136/(1-.519*this.scope)
      if(w.depth.visible){
        w.depth.geometry=w.mesh.geometry
        w.depth.matrix.copy(w.mesh.matrix)
        w.depth.matrixWorldNeedsUpdate=true
      }
      // Very small camera corrections change the model matrix by nanometres.
      // Let the idle shadow clock handle those, keeping motion up to date.
      const resting=!w.directed&&!w.raised&&!w.phase&&!w.hit&&!w.collapse
      this.board.update(id,w.mesh.matrix,w.collapse<.28,resting)
      const shadow=this.groundShadows.get(id)!
      shadow.position.copy(w.anchor);shadow.position.y=.008
      shadow.material.opacity=clamp(.988-w.anchor.y*.63-w.collapse)
    }
    const renderer=this.renderer
    renderer.info.reset()
    this.board.draw(renderer,this.camera,this.time,this.low,this.quality==='ultra',Math.max(0,1-top*1.14,cinema))
    if(this.battleCam?.aperture&&!this.low){
      const shot=this.battleCam
      this.lens.draw(renderer,this.scene,this.camera,shot.lensDistance??this.camera.position.distanceTo(shot.focus),shot.aperture!,shot.sunrise)
    }else{
      renderer.clear()
      renderer.render(this.scene,this.camera)
    }
    const glass=this.optic.update(this)
    const hide=this.hideArm||this.pose!=='first'||cinema>.13
    this.sink=approach(this.sink,hide?1:0,11.3,dt)
    if(cinema<.13&&top<.34&&this.third<.4&&this.scope<.541&&this.sink<.92) {
      const cycle=Math.sin(clamp((this.rechamber-.106)*1.51)*Math.PI)**2
      this.arsenal.focus=approach(this.arsenal.focus,1,9.3,dt)
      this.arsenal.update(this.time,this.camera.aspect,this.centered?neutral:this.pointer,this.recoil,cycle,this.sink,this.scope,this.sway,me?.unit.role??'king',this.rechamber)
      const rifle=this.arsenal.meshes[0]
      const material=rifle.material as Warrior['mesh']['material']
      const visible=rifle.visible&&this.sink<.425&&this.scope<.5
      if(this.low)this.arsenal.glass.update(renderer,material,this.centered?neutral:this.pointer,visible,this.scope)
      else this.arsenal.glass.refresh(this,material,this.centered?neutral:this.pointer,visible)
      renderer.clearDepth()
      renderer.render(this.arsenal.overlay,this.arsenal.camera)
    }
    if(glass){
      renderer.clearDepth()
      renderer.render(this.optic.scene,this.optic.camera)
    }
    this.stats.tris=renderer.info.render.triangles
    this.stats.calls=renderer.info.render.calls
    this.pendingFrame=false
  }
}
