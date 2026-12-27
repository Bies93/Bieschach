import {dialogue,type Line} from './dialogue'
import type {Soundscape} from './sound'
import {last,type State,type Events} from '../engine/model'
import type {Prefs} from '../store'

type Mode='battle'|'story'|'verdict'
type Playing={line:Line,style:Mode,elapsed:number,started:number,live:boolean}
const speaker={ivory:'Lyra',onyx:'König von Onyx'}
const priority=new Set<Line>(['ivoryHold','onyxCheck'])

/** Pick a single line from a resolved action, never from a preview. */
export function response(s:State,events:Events,newTurn=false):Line|undefined{
  if(s.phase==='over')return
  if(newTurn&&s.config.mode==='custom'&&last(s)?.check&&last(s)?.side==='onyx')return 'onyxCheck'
  if(events.some(e=>{
    const victim=e.kind==='move'?e.victim:e.kind==='damage'?e.piece:undefined
    return victim?.role==='king'&&victim.side==='ivory'
  }))return 'ivoryHold'
  if(events.some(e=>e.kind==='rune'&&e.sign==='turncoat'&&e.piece.side==='ivory'))return 'ivoryEcho'
  if(events.some(e=>e.kind==='clash'&&e.result==='block'&&e.defender.side==='ivory'))return 'ivoryShield'
  if(events.some(e=>e.kind==='summon'&&e.piece.side==='ivory'))return 'ivoryReturn'
}

/** Dialogue uses wall time, independent of the animation speed setting.
 * Entering a menu destroys the source. It resumes at the same sample offset. */
export class Voices {
  label=document.createElement('div')
  private last=0
  private active?:Playing
  private scheduled=0
  private played=new Set<Line>()
  private enabled=true
  constructor(readonly sound:Soundscape,readonly prefs:Prefs){
    this.label.id='voice'
    this.label.setAttribute('aria-live','polite')
    this.label.setAttribute('aria-atomic','true')
    document.getElementById('game')!.append(this.label)
    document.addEventListener('visibilitychange',this.sync)
  }
  get speaking(){return this.active?.line}
  enter(s:State,save=false){
    this.stop()
    this.played.clear();this.last=0;this.enabled=true
    if(!save&&s.config.mode==='company')this.call('ivoryBanner')
  }
  react(s:State,events:Events,newTurn=false){
    const cue=response(s,events,newTurn)
    if(cue)this.call(cue)
  }
  call(line:Line){
    if(!this.enabled||this.played.has(line))return
    const urgent=priority.has(line)
    if(line==='ivoryHold')this.sound.crescendo()
    if(this.active||!urgent&&performance.now()<this.last)return
    this.played.add(line)
    this.last=performance.now()+dialogue[line][2]*1000+(urgent?9500:13100)
    this.say(line)
  }
  say(line:Line,style:Mode='battle'){
    this.stop()
    this.active={line,style,elapsed:0,started:0,live:false}
    const [who,,,text]=dialogue[line]
    this.label.className=style+' '+who
    this.label.innerHTML='<div><b>'+(style==='story'&&who==='ivory'?'Lyra · Hauptfrau der Garde':speaker[who])+'</b><span>'+text+'</span></div>'
    this.sync()
  }
  sync=()=>{
    const s=this.active
    if(!s)return
    cancelAnimationFrame(this.scheduled)
    const pause=this.sound.paused||document.hidden
    this.label.hidden=!this.prefs.subtitles||pause
    this.tick()
  }
  private tick=()=>{
    const s=this.active
    if(!s)return
    const now=performance.now()
    if(s.started)s.elapsed+=(now-s.started)*.001
    if(s.elapsed>=dialogue[s.line][2]){this.stop();return}
    if(this.sound.paused||document.hidden){
      this.sound.hush();s.live=false;s.started=0
      return
    }
    s.started=now
    if(!s.live)s.live=this.sound.say(s.line,s.elapsed)
    this.scheduled=requestAnimationFrame(this.tick)
  }
  stop(){
    this.sound.hush()
    cancelAnimationFrame(this.scheduled)
    this.active=undefined
    this.label.replaceChildren()
    this.label.hidden=true
  }
}
