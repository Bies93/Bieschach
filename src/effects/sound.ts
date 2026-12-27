import {asset} from '../assets'
import {dialogue,type Line} from './dialogue'
import type {PerspectiveCamera,Vector3} from 'three'
import type {Role} from '../engine/model'
const clips={
  snort:['sturmwind',0,.928,.618],trot:['sturmwind',.944,.651,.432],tack:['sturmwind',1.62,1.294,.441],
  peal:['regulus',0,5.72,.912],gravel:['regulus',5.778,3.111,.723],roar:['regulus',9.083,4.24,.634],lance:['regulus',13.574,2.334,.692],
  bow:['arsenal',0,1.43,.929],cut:['arsenal',3.042,.916,.701],cannon:['arsenal',5.974,3.015,.82],
  spark:['arsenal',10.966,1.537,.77],comet:['arsenal',14.45,1.427,.664],pass:['arsenal',18.04,.943,.716],
  buckler:['arsenal',20.943,1.424,.778],draw:['arsenal',23.946,1.4,.74],gleam:['arsenal',26.938,2.426,.744],
  hoard:['wunder',.022,2.964,.643],
  ratchet:['wunder',4.04,1.187,.57],
  metal:['wunder',5.343,1.463,.697],
  portal:['wunder',7.016,3.911,.653],
  boltArc:['wunder',11.017,3.594,.893],
  wing:['wunder',15.115,.639,.68],
  phoenix:['wunder',15.111,4.728,.538],
  ward:['wunder',20.025,3.859,.698],
  shot:['klingen',.095,2.77,.76],
  bolt:['klingen',2.97,.94,.327],
  lock:['klingen',3.505,.37,.295],
  bomb:['klingen',4.98,3.319,.838],
  blade:['klingen',8.535,1.005,.532],
  clash:['klingen',9.535,2.207,.472],
  shatter:['klingen',11.97,3.38,.575],
  step:['ritual',1.045,.86,.37],
  stomp:['ritual',2.05,.936,.382],
  clop:['ritual',3.809,.541,.498],
  pick:['ritual',4.782,.435,.387],
  chrono:['ritual',7.058,4.968,.528],
  chime:['ritual',9.117,4.726,.385],
  bell:['ritual',13.962,5.808,.847],
} as const
export type Cue=keyof typeof clips
export type Track='krone'|'sturm'|'abendrot'|'finale'|'sieg'|'fall'
type Playing={name:Track,src:AudioBufferSourceNode,gain:GainNode}
const clamp=(v:number)=>Math.min(.94,Math.max(-.94,v))
const scores:Record<Track,[string,number,number,number,Track]>={
  krone:['krone',0,0,.967,'krone'],
  sturm:['sturm',0,0,.392,'abendrot'],
  abendrot:['abendrot',0,0,.574,'sturm'],
  finale:['abendrot',47.42,0,.618,'sturm'],
  sieg:['urteil',0,8.52,.645,'krone'],
  fall:['urteil',12.357,10.8,.698,'krone']
}
const stop=(g:GainNode,s:AudioBufferSourceNode,now:number,decay=.046)=>{
  // cancelAndHoldAtTime is missing in some WebKit and Gecko builds.
  if(typeof g.gain.cancelAndHoldAtTime==='function')g.gain.cancelAndHoldAtTime(now)
  else g.gain.cancelScheduledValues(now)
  g.gain.setTargetAtTime(.00001,now,decay)
  s.stop(now+decay*5.7)
}
export class Soundscape {
  ctx?:AudioContext
  master?:GainNode
  score?:GainNode
  fx?:GainNode
  speech?:GainNode
  air?:GainNode
  buffers=new Map<string,AudioBuffer>()
  mute=false
  paused=false
  music=.42
  effects=.71
  voices=.81
  ambience=.55
  private wanted:Track='krone'
  private active?:Playing
  private spoken?:{src:AudioBufferSourceNode,gain:GainNode}
  private weather?:{src:AudioBufferSourceNode,gain:GainNode,stage:number}
  private stage=-1
  private lastTick=0
  private endgame=false
  private loading=new Set<string>()
  private reflections?:GainNode
  start() {
    if(!this.ctx){
      try{
        const ctx=this.ctx=new AudioContext()
        this.master=ctx.createGain()
        this.score=ctx.createGain()
        this.fx=ctx.createGain()
        this.speech=ctx.createGain()
        this.air=ctx.createGain()
        this.score.connect(this.master);this.fx.connect(this.master)
        this.speech.connect(this.master);this.air.connect(this.master)
        // Early reflections from opposite parapets, then a soft, filtered
        // return from the rock face. The direct signal remains intelligible.
        const sum=this.reflections=ctx.createGain()
        this.speech.connect(sum)
        const send=ctx.createGain()
        send.gain.value=.41
        this.fx.connect(send);send.connect(sum)
        for(const [seconds,pan,response,hz] of [[.046,-.46,.079,4160],[.081,.57,.07,3400],[.227,-.174,.054,1900],[.313,.349,.029,1340]]){
          const tap=ctx.createDelay(),angle=ctx.createStereoPanner(),gain=ctx.createGain(),wall=ctx.createBiquadFilter()
          tap.delayTime.value=seconds;angle.pan.value=pan;gain.gain.value=response
          wall.type='lowpass';wall.frequency.value=hz
          sum.connect(tap);tap.connect(wall);wall.connect(gain);gain.connect(angle);angle.connect(this.master)
        }
        const limiter=ctx.createDynamicsCompressor()
        limiter.threshold.value=-6;limiter.ratio.value=8;limiter.knee.value=9;limiter.attack.value=.004
        this.master.connect(limiter);limiter.connect(ctx.destination)
        this.levels(true)
        for(const name of ['ritual','klingen','wunder','arsenal','krone','regulus','sturmwind'])void this.load(name)
        if(this.wanted!=='krone')this.prepare()
      } catch(err){console.warn('Audio nicht verfügbar',err)}
    }
    if(this.ctx?.state==='suspended'&&!document.hidden)void this.ctx.resume().catch(()=>{})
  }
  private async load(name:string){
    if(!this.ctx||this.loading.has(name)||this.buffers.has(name))return
    this.loading.add(name)
    try{
      const file=await fetch(asset('audio/'+name+'.mp3'))
      const sound=await this.ctx.decodeAudioData(await file.arrayBuffer())
      this.buffers.set(name,sound)
      if(name===scores[this.wanted][0])this.switchTrack()
      if(name==='wind')this.location(this.stage)
    }catch{console.warn('Ton konnte nicht geladen werden – '+name)}
    finally{this.loading.delete(name)}
  }
  private prepare(){
    for(const name of ['stimmen','wind','sturm','abendrot','urteil'])void this.load(name)
  }
  levels(instant=false) {
    if(!this.ctx)return
    const time=this.ctx.currentTime
    const talking=this.spoken&&this.voices>.01&&!this.paused
    this.master!.gain.setTargetAtTime(this.mute?0:.91,time,instant?.001:.052)
    this.score!.gain.setTargetAtTime(this.music*(this.paused?.26:talking?.334:1),time,instant?.001:talking?.042:.238)
    this.fx!.gain.setTargetAtTime(this.effects*(talking?.62:1),time,.031)
    this.air!.gain.setTargetAtTime(this.ambience*(this.paused?.16:talking?.233:.363),time,.126)
    this.speech!.gain.setTargetAtTime(this.voices,time,.026)
    this.reflections!.gain.setTargetAtTime(this.stage===1?1.38:this.stage===2?.755:.914,time,.176)
  }
  suspend(hidden:boolean){
    if (!this.ctx)return
    if(hidden)void this.ctx.suspend().catch(()=>{})
    else void this.ctx.resume().catch(()=>{})
  }
  /** One set of three precisely spliced 16-second beds. */
  location(stage=-1){
    this.stage=stage
    const ctx=this.ctx
    if(!ctx||this.weather?.stage===stage)return
    if(this.weather){
      stop(this.weather.gain,this.weather.src,ctx.currentTime,.433)
      this.weather=undefined
    }
    const buf=this.buffers.get('wind')
    if(stage<0||!buf)return
    const gain=ctx.createGain(),src=ctx.createBufferSource()
    src.buffer=buf
    src.loop=true;src.loopStart=stage*16;src.loopEnd=(stage+1)*16
    src.connect(gain);gain.connect(this.air!)
    gain.gain.value=0;gain.gain.setTargetAtTime(1,ctx.currentTime,.863)
    src.start(0,src.loopStart)
    this.weather={src,gain,stage}
    this.levels()
    src.onended=()=>{src.disconnect();gain.disconnect()}
  }
  theme(name:Track){
    this.wanted=name
    if(name==='krone'||name==='sieg'||name==='fall'){
      this.endgame=false
      this.location()
    }
    if(name!=='krone')this.prepare()
    this.switchTrack()
  }
  crescendo(){
    if(!this.endgame){this.endgame=true;this.theme('finale')}
  }
  private switchTrack(){
    const ctx=this.ctx, name=this.wanted
    const [file,offset,span,amount,next]=scores[name]
    const buf=this.buffers.get(file)
    if(!ctx||!buf||this.active?.name===name)return
    const now=ctx.currentTime
    if(this.active) {
      stop(this.active.gain,this.active.src,now,span?.1:.443)
    }
    const gain=ctx.createGain(),src=ctx.createBufferSource()
    src.buffer=buf
    src.connect(gain);gain.connect(this.score!)
    const duration=span||buf.duration-offset
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(amount,now+(span?.061:1.034))
    gain.gain.setValueAtTime(amount,now+duration-(span?.663:2.161))
    gain.gain.linearRampToValueAtTime(.0001,now+duration-.07)
    src.start(now,offset,duration)
    this.active={name,src,gain}
    src.onended=()=>{
      src.disconnect();gain.disconnect()
      if(this.active?.src===src){
        this.active=undefined
        if(this.wanted===name)this.wanted=next
        this.switchTrack()
      }
    }
  }
  hush(){
    const active=this.spoken
    if(!active||!this.ctx)return
    this.spoken=undefined
    stop(active.gain,active.src,this.ctx.currentTime,.015)
    this.levels()
  }
  say(line:Line,elapsed=0){
    this.hush()
    const ctx=this.ctx,buf=this.buffers.get('stimmen')
    const [who,start,duration]=dialogue[line]
    const left=duration-elapsed
    if(!ctx||!buf||left<.019||this.paused)return false
    const src=ctx.createBufferSource(),gain=ctx.createGain(),angle=ctx.createStereoPanner()
    const t=ctx.currentTime
    angle.pan.value=who==='onyx'?.071:-.093
    src.buffer=buf
    gain.gain.value=.0001
    gain.gain.linearRampToValueAtTime(1.09,t+.011)
    gain.gain.setValueAtTime(1.09,t+Math.max(.011,left-.045))
    gain.gain.linearRampToValueAtTime(.0001,t+left)
    src.connect(gain);gain.connect(angle);angle.connect(this.speech!)
    this.spoken={src,gain}
    this.levels()
    src.start(t,start+elapsed,left)
    src.onended=()=>{
      src.disconnect();gain.disconnect();angle.disconnect()
      if(this.spoken?.src===src){this.spoken=undefined;this.levels()}
    }
    return true
  }
  /** Pan along the current camera's right vector, even in a reverse angle. */
  at(camera:PerspectiveCamera,p:Vector3,cue:Cue,volume=1,pitch=1,delay=0){
    const dp=p.clone().sub(camera.position)
    const right=camera.matrixWorld.elements
    const x=right[0]*dp.x+right[1]*dp.y+right[2]*dp.z
    const d=dp.length()
    const width=Math.max(2.42,Math.abs(d)*Math.tan(camera.fov*Math.PI/360)*camera.aspect)
    this.play(cue,volume/(1+.041*Math.max(d-4.1,0)),pitch,clamp(x/width),delay)
  }
  shot(role:Role,volume=1,pan=0){
    switch(role){
      case 'pawn':this.play('bow',volume,1.043,pan);this.play('pass',volume*.442,1.223,pan,.063);break
      case 'knight':this.play('cut',volume,.669,pan);this.play('draw',volume*.841,1.536,pan);break
      case 'rook':this.play('cannon',volume,.878,pan);this.play('metal',volume*.736,.771,pan,.109);break
      case 'queen':this.play('comet',volume,1.224,pan);this.play('portal',volume*.434,1.893,pan);break
      case 'bishop':this.play('spark',volume,.847,pan);this.play('chime',volume*.537,1.667,pan);break
      default:this.play('shot',volume,1,pan);this.play('bolt',volume*.781,1.01,pan,.269)
    }
  }
  play(cue:Cue,volume=1,pitch=1,pan=0,delay=0) {
    if(this.mute)return
    const ctx=this.ctx,[clip,at,length,level]=clips[cue]
    const buffer=this.buffers.get(clip)
    if(!ctx||!buffer||!this.fx)return
    const time=ctx.currentTime+delay
    if(cue==='pick'&&time-this.lastTick<.082)return
    if(cue==='pick')this.lastTick=time
    const src=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner()
    stereo.pan.value=Math.min(.91,Math.max(-.91,pan))
    src.buffer=buffer;src.playbackRate.value=pitch
    const v=volume*level
    const duration=length/pitch
    gain.gain.setValueAtTime(.0001,time)
    gain.gain.linearRampToValueAtTime(v,time+.006)
    gain.gain.setValueAtTime(v,time+duration*.71)
    gain.gain.linearRampToValueAtTime(.0001,time+duration-.006)
    src.connect(gain);gain.connect(stereo);stereo.connect(this.fx)
    src.start(time,at,length)
    src.onended=()=>{src.disconnect();gain.disconnect();stereo.disconnect()}
  }
}
