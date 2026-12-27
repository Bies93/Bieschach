import {Vector3} from 'three'
import {algebraic,bonusTargets,finaleCount} from '../engine/battle'
import {allMoves,attackers,movesOf} from '../engine/chess'
import {army,at,bonusNames,coord,king,last,roles,sideName,unit,type Bonus,type Piece,type State,type Entry,type Move,type Side} from '../engine/model'
import {bonusIcons,bonusText,difficulty,modes,runeText,signs} from '../content'
import type {Director} from '../effects/combat'
import type {Prefs} from '../store'
import {T,pos} from '../render/board'
import {clamp,type World} from '../render/world'
import {action,element,tool} from './screens'
import {icon,paths} from './icons'
import {odds} from '../engine/tactics'
import {chances,diamonds,offerDisplay,preparation,rangeOfChances,resolution,rollMeter,signNote} from './field'
import {paintPiece,palette} from './pieces'

export interface HUDState {
  busy:boolean
  hover:number|null
  cursor?:number
  aiming?:number
  choice?:Bonus
  step:'idle'|'moving'|'thinking'|'enemyBonus'|'effect'|'end'|'review'
  enemyTarget?:number
}
const glyphs=new Map<string,Path2D>()
function stamp(c:CanvasRenderingContext2D,id:string,x:number,y:number,d:number,tone:string){
  if(!glyphs.has(id))glyphs.set(id,new Path2D(paths[id]))
  c.save();c.translate(x-d*.5,y-d*.5);c.scale(d/24,d/24)
  c.lineJoin='round';c.lineCap='round';c.strokeStyle=tone;c.lineWidth=2;c.stroke(glyphs.get(id)!)
  c.restore()
}
const pad=(n:number)=>String(n).padStart(2,'0')
const trim=(v:string)=>'<span class="trim">'+v+'</span>'
const color={gold:'#ffdc8a',blue:'#85eeff',red:'#ff9473',light:'#fff4d8'}
const marker={shot:color.red,ward:color.blue,recall:'#86ffd0'}
const details=(m:Entry)=>{
  if(m.twist)return runeText(m.twist)
  if(m.move.castle&&!m.bonus)return 'König '+coord(m.move.to)+' · Turm '+coord(m.move.castle.to)
  if(!m.bonus)return m.capture?roles[m.capture]+' geschlagen':''
  return bonusText(m.bonus)
}
export class HUD{
  root=element('hud')
  canvas=element('overlay') as HTMLCanvasElement
  ctx=this.canvas.getContext('2d')!
  dpr=1
  actions:Move[]=[]
  targets:number[]=[]
  lines:{from:number;to:number;danger:boolean}[]=[]
  private textKey=''
  private cursorKey=''
  private oddsKey=''
  private announcement!:HTMLElement
  private impacts?:{squares:number[];tone:string;start:number}
  private panel!:HTMLElement
  private status!:HTMLElement
  private stats!:HTMLElement
  private roleLabel!:HTMLElement
  private cells:{x:number;y:number;size:number;shape:Path2D}[]=[]
  private offset=new Vector3()
  private geometry=''
  constructor(public world:World,public director:Director,public prefs:Prefs){
    this.root.innerHTML='<header class="match-name"></header><aside class="score"></aside>'+
      '<nav class="play-tools">'+tool('history','Zugverlauf','history')+tool('settings','Einstellungen','settings')+
      tool('pause','Pause · Esc','pause')+'</nav><aside class="turn-panel" aria-live="polite"></aside>'+
      '<aside class="omen"></aside><output class="announcement" aria-live="polite"></output><aside class="move-record"></aside><div class="role-label"></div><output class="performance"></output>'
    this.announcement=this.root.querySelector('.announcement')!
    this.announcement.addEventListener('animationend',()=>this.announcement.classList.remove('shown'))
    this.panel=this.root.querySelector('.turn-panel')!
    this.status=this.root.querySelector('.move-record')!
    this.stats=this.root.querySelector('.performance')!
    this.roleLabel=this.root.querySelector('.role-label')!
    this.resize()
  }
  get s(){return this.world.data}
  get board(){return this.world.pose==='board'}
  resize(){
    const w=this.world,{width,height}=w
    this.dpr=Math.min(devicePixelRatio||1,2.4)
    this.canvas.width=Math.round(width*this.dpr)
    this.canvas.height=Math.round(height*this.dpr)
    this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0)
    const slim=height<540&&width/height>1.34
    const wide=slim||width/height>=1.25&&width>=860
    const side=wide?Math.min(width*.24,Math.max(slim?128:200,width*.186)):0
    const top=wide?0:clamp(height*.115,88,112)
    const bottom=wide?0:clamp(height*.19,147,204)
    const h=Math.min((height-top-bottom)*1.102,(width-2*side)*.986)
    const bw=h/.949
    w.frame={x:(width-bw)/2,y:top+(height-top-bottom-h)/2-h*.0488,w:bw,h}
    this.root.dataset.layout=wide?(slim?'slim':'wide'):'compact'
    this.root.style.setProperty('--wing',Math.max(0,(width-h*.965)/2)+'px')
    const ledge=Math.max(0,(height-.81*h+top-bottom)/2),foot=Math.max(0,(height-.81*h+bottom-top)/2)
    element('game').style.setProperty('--ledge',ledge+'px')
    element('game').style.setProperty('--foot',foot+'px')
    this.root.classList.toggle('roomy',ledge>=165)
    this.geometry='';this.textKey=''
  }
  reset(){
    this.textKey='';this.cursorKey='';this.geometry=''
    this.actions=[];this.targets=[];this.lines=[]
    this.roleLabel.textContent=''
    this.canvas.style.cursor=''
    this.impacts=undefined
    this.announcement.replaceChildren()
    this.announcement.classList.remove('shown')
    this.root.classList.remove('cinematic')
  }
  sync(f:HUDState){
    const w=this.world,s=w.data
    if(!s)return
    const selected=w.selected!=null?unit(s,w.selected):undefined
    const b=s.bonus,kind=f.choice??b?.kind
    const ready=!f.busy&&s.phase==='player'
    const training=ready&&this.board&&!b&&s.config.difficulty==='squire'
    this.actions=training&&this.prefs.marks!=='none'&&selected?.side==='ivory'?movesOf(s,selected):[]
    this.targets=ready&&b?bonusTargets(s,kind):[]
    this.lines=[]
    w.dangerIds=[]
    if(training&&this.prefs.marks==='both'&&selected){
      for(const side of ['ivory','onyx'] as const){
        for(const m of allMoves(s,side)){
          if(m.capture==null||m.capture!==selected.id&&m.id!==selected.id)continue
          const to=unit(s,m.capture)!.sq
          if(this.lines.some(l=>l.to===to&&l.from===m.from))continue
          this.lines.push({from:m.from,to,danger:side==='onyx'})
          if(side==='onyx')w.dangerIds.push(m.id)
        }
      }
      // An actual check is an attack, even though capturing a king
      // never appears in the legal move list of a classic game.
      if(s.config.mode==='custom'&&last(s)?.check){
        const crown=king(s,'ivory')!
        for(const p of attackers(s,crown.sq,'onyx')){
          if(p.id!==selected.id&&crown.id!==selected.id)continue
          this.lines.push({from:p.sq,to:crown.sq,danger:true})
          w.dangerIds.push(p.id)
        }
      }
    }
    const key=[s.config.mode,s.config.stage,s.config.difficulty,s.turn,s.history.length,s.phase,f.step,f.busy,
      kind,f.aiming,w.pose,w.selected,!!s.winner,f.enemyTarget].join('.')
    if(this.textKey===key)return
    this.textKey=key;this.oddsKey=''
    const company=s.config.mode==='company',finale=company&&s.pieces.length<=finaleCount
    const entry=last(s)
    const resolving=f.step==='moving'||f.step==='effect'||f.step==='end'||f.step==='review'
    const side=resolving&&entry?entry.side:s.phase==='enemy'||f.step==='enemyBonus'?'onyx':'ivory'
    const show=b&&ready,eye=!this.board
    this.root.dataset.view=eye?'eye':'board'
    this.root.dataset.step=f.step
    this.root.dataset.side=side
    this.root.classList.toggle('has-bonus',!!show)
    this.root.classList.toggle('finished',s.phase==='over')
    const note=company&&!eye&&f.step!=='moving'?signNote(s):''
    this.root.classList.toggle('has-omen',!!note)
    this.root.querySelector('.omen')!.innerHTML=note
    this.root.querySelector('.match-name')!.innerHTML='<div class="match-title">'+(s.example?'Übungsstellung':modes[s.config.mode])+'</div>'+
      '<div class="engraving">'+difficulty[s.config.difficulty].name+'<i></i>'+(company?'Letzte Figur':'Schachmatt')+'</div>'
    const team=(id:Side)=>{
      const count=army(s,id).length,crown=king(s,id)
      return '<div class="company '+id+(side===id?' active':'')+'"><div class="crest">'+icon(crown?'king':'flag')+'</div><div>'+
        '<strong>'+sideName(id)+'</strong><span>'+count+(count===1?' Figur':' Figuren')+'</span>'+diamonds(s,id)+'</div></div>'
    }
    this.root.querySelector('.score')!.innerHTML=team('onyx')+'<span class="divider"></span>'+team('ivory')
    const index=resolving?Math.ceil(s.history.length/2):s.turn
    const title=trim((finale?'Finale · ':'')+'Runde '+pad(index))
    const selection=selected&&ready&&!b?'<div class="selected-role '+selected.side+'">'+icon(selected.role)+roles[selected.role]+' <b>'+coord(selected.sq)+'</b></div>':''
    let label=side==='ivory'?'Dein Zug':'Onyx zieht'
    let sub=(company&&ready&&!b?preparation(s):'')+selection
    if(f.step==='moving'){
      label=side==='ivory'?'Elfenbein zieht':'Onyx zieht'
      if(entry?.move.castle){
        label=entry.move.to<entry.move.from?'Lange Rochade':'Kurze Rochade'
        sub='<p>'+details(entry)+'</p>'
      }
    }
    if(f.step==='thinking')label='Onyx überlegt'
    if(f.step==='effect'){
      label=entry?.bonus?bonusNames[entry.bonus.kind]:'Zug beendet'
    }
    if(f.step==='enemyBonus'&&b){
      const actor=unit(s,b.actor)!
      label=bonusNames[kind!]
      sub='<p>Onyx · '+roles[actor.role]+' '+coord(actor.sq)+(f.enemyTarget!=null?' → '+coord(f.enemyTarget):'')+'</p>'
    }
    if(ready&&entry?.check)label='Schach'
    if(f.step==='end')label=s.reason==='mate'?'Schachmatt':'Partie beendet'
    if(f.step==='review'){
      this.panel.innerHTML=title+'<h2>'+(s.reason==='mate'?'Schachmatt':s.winner==='draw'?'Remis':'Endstand')+'</h2>'+
        action('result','Zurück','outline','back')
    }else if(show){
      this.panel.innerHTML=offerDisplay(s,kind!,eye,f.aiming)
    }else{
      this.panel.innerHTML=title+'<h2>'+label+'</h2>'+sub
    }
    const latest=f.step==='moving'?s.history.at(-2):entry
    const extra=latest&&f.step!=='effect'?details(latest):''
    this.status.innerHTML=latest?action('history',trim('Letzter Zug')+
      '<span class="entry '+latest.side+'">'+icon(latest.role)+algebraic(latest,s.reason==='mate'&&entry===latest)+'</span>'+
      (extra?'<small>'+extra+'</small>':''),'record-link'):''
    this.panel.append(this.roleLabel)
    this.root.setAttribute('aria-label',sideName(side)+' · Runde '+index)
  }
  announce(s:State){
    const note=resolution(s)
    if(!note)return
    const el=this.announcement
    el.classList.remove('shown')
    const other=last(s)?.twist?.other
    this.impacts={squares:other?[note.sq,other.sq]:[note.sq],tone:note.tone,start:this.world.time}
    el.innerHTML=icon(note.icon)+'<span class="outcome-label"><b>'+note.title+'</b>'+note.text+rollMeter(s)+'</span>'
    el.style.setProperty('--tone',note.tone)
    // Repeated hits can be identical. Restart the short, nonblocking cue.
    void el.offsetWidth
    el.classList.add('shown')
  }
  private readOdds(target?:Piece,eye=false,head=false,aimed=true){
    const key=[target?.sq,eye,head,aimed].join('-')
    if(this.oddsKey===key)return
    const meter=this.panel.querySelector('.live-odds')
    if(!meter)return
    this.oddsKey=key
    const actor=unit(this.s,this.s.bonus!.actor)!
    meter.innerHTML=target?chances(actor,target,head,eye,aimed):
      rangeOfChances(this.s,actor)
    meter.classList.toggle('off',eye&&!aimed)
  }
  private markImpact(){
    const hit=this.impacts
    if(!hit)return
    const t=(this.world.time-hit.start)/1.41
    if(t>=1){this.impacts=undefined;return}
    const c=this.ctx
    c.save()
    for(const sq of hit.squares){
      const p=this.cells[sq]
      const fade=Math.sin(Math.PI*Math.max(t,.005))**.42
      c.globalAlpha=.93*fade
      c.strokeStyle=hit.tone;c.lineWidth=1.64
      c.fillStyle=hit.tone+'2b';c.fill(p.shape);c.stroke(p.shape)
      const d=p.size*(.48-.094*t)
      c.beginPath()
      for(let i=0;i<4;i++)c.arc(p.x,p.y,d,i*Math.PI/2+.27+t,i*Math.PI/2+1.01+t)
      c.strokeStyle='#0c131fc9';c.lineWidth=4.16;c.stroke()
      c.strokeStyle=hit.tone;c.lineWidth=1.76;c.stroke()
    }
    c.restore()
  }
  private rate(square:number,percent:number,active:boolean){
    const c=this.ctx,p=this.cells[square],size=clamp(p.size*.201,11,23)
    const x=p.x-p.size*.118,y=p.y-p.size*.306
    c.save()
    c.font='700 '+size+'px Body, sans-serif'
    const msg=percent+'%',height=size*1.39,width=c.measureText(msg).width+size*.72
    c.beginPath();c.roundRect(x-width/2,y-height/2,width,height,height*.214)
    c.fillStyle=active?'#ffdfa0':'#240d10f2';c.fill()
    c.strokeStyle=active?'#fff9ca':'#ffa486';c.lineWidth=active?1.54:1;c.stroke()
    c.textAlign='center';c.fillStyle=active?'#2d110f':'#ffe3cd'
    c.fillText(msg,x,y+size*.35)
    c.restore()
  }
  private markRune(s:State){
    const c=this.ctx,{kind,sq}=s.rune!,o=signs[kind]
    const p=this.cells[sq],t=this.world.time,r=p.size
    const pulse=1+Math.cos(t*3.35)*.043
    this.tile(sq,o.tone,'31',1.51)
    c.save()
    c.translate(p.x,p.y)
    c.scale(pulse,pulse*.88)
    c.strokeStyle=o.tone;c.lineWidth=1.45
    c.beginPath();c.arc(0,0,r*.286,0,2*Math.PI);c.fillStyle='#091426ee';c.fill();c.stroke()
    c.save()
    c.rotate(t*.366)
    c.fillStyle=o.tone
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2)
      c.beginPath();c.moveTo(0,-r*.465);c.lineTo(r*.047,-r*.36);c.lineTo(0,-r*.291);c.lineTo(-r*.047,-r*.36);c.fill()
      c.beginPath();c.arc(0,0,r*.374,.18,1.406);c.stroke()
    }
    c.restore()
    stamp(c,o.icon,0,0,r*.396,o.tone)
    c.restore()
  }
  private locate(){
    const w=this.world,c=w.camera
    const id=[c.position.y,c.fov,w.width,w.height].join(':')
    if(this.geometry===id)return
    this.geometry=id
    this.cells=Array.from({length:64},(_,i)=>{
      const m=pos(i,.024),at=w.screen(m),shape=new Path2D()
      let size=0
      for(const [x,z] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){
        const p=w.screen(this.offset.set(m.x+T*x,.024,m.z+T*z))
        if(z<0&&x<0)shape.moveTo(p.x,p.y)
        else shape.lineTo(p.x,p.y)
        if(z>0&&x>0)size=(p.x-at.x)*2
      }
      shape.closePath()
      const a=w.screen(this.offset.set(m.x+T,.024,m.z))
      return {x:at.x,y:at.y,size:Math.abs(a.x-at.x)||size,shape}
    })
  }
  private tile(sq:number,tone:string,alpha:string,width:number){
    const c=this.ctx,b=this.cells[sq]
    c.fillStyle=tone+alpha;c.fill(b.shape)
    c.strokeStyle=tone+'e4';c.lineWidth=width;c.stroke(b.shape)
  }
  private ring(sq:number,tone:string,ratio:number,full=false){
    const c=this.ctx,p=this.cells[sq]
    c.beginPath();c.arc(p.x,p.y,p.size*ratio,0,Math.PI*2)
    c.lineWidth=Math.max(2,p.size*.06);c.strokeStyle='#07111cbd';c.stroke()
    if(full){c.fillStyle=tone;c.fill()}
    else{c.strokeStyle=tone;c.lineWidth=Math.max(1.3,p.size*.029);c.stroke()}
  }
  private ray(from:number,to:number,tone:string){
    const c=this.ctx,a=this.cells[from],b=this.cells[to]
    const angle=Math.atan2(b.y-a.y,b.x-a.x)
    const dx=Math.cos(angle),dy=Math.sin(angle)
    const head=Math.max(6,b.size*.136),x=b.x-dx*b.size*.219,y=b.y-dy*b.size*.219
    c.save()
    if(this.lines.some(l=>l.to===from&&l.from===to)){
      const n=Math.max(3,Math.min(6,b.size*.063))
      c.translate(-dy*n,dx*n)
    }
    c.lineCap='round'
    c.beginPath();c.moveTo(a.x+dx*a.size*.177,a.y+dy*a.size*.177);c.lineTo(x,y)
    c.lineWidth=5;c.strokeStyle='#07111c9c';c.stroke()
    c.strokeStyle=tone;c.lineWidth=2;c.stroke()
    c.beginPath();c.moveTo(x,y);c.lineTo(x-head*(dx+dy*.514),y-head*(dy-dx*.514))
    c.lineTo(x-head*(dx-dy*.514),y-head*(dy+dx*.514));c.closePath()
    c.fillStyle=tone;c.fill();c.restore()
  }
  private tactics(f:HUDState){
    this.locate()
    const c=this.ctx,w=this.world,s=this.s
    const pick=w.selected!=null?unit(s,w.selected):undefined
    const entry=last(s),m=entry?.move
    const idle=!f.busy&&s.phase==='player'
    const b=s.bonus,kind=f.choice??b?.kind
    if(m&&(!b||m.castle)){
      const tint=entry.side==='ivory'?color.gold:color.red
      this.tile(m.from,tint,'20',1.18)
      this.tile(m.to,tint,'36',1.41)
      if(m.castle){
        this.tile(m.from+(m.to<m.from?-4:3),tint,'20',1.18)
        this.tile(m.castle.to,tint,'36',1.41)
      }
    }
    if(s.rune&&s.phase!=='over'&&f.step!=='moving')this.markRune(s)
    this.markImpact()
    if(pick&&idle&&!b)this.tile(pick.sq,color.gold,'42',2.24)
    if(idle&&this.actions.length&&!b){
      const rendered=new Set<number>()
      for(const move of this.actions){
        if(rendered.has(move.to))continue
        rendered.add(move.to)
        this.ring(move.to,color.gold,move.capture!=null?.405:.087,move.capture==null)
      }
    }
    for(const l of this.lines)this.ray(l.from,l.to,l.danger?color.red:color.blue)
    if(b&&(idle||f.step==='enemyBonus')){
      const actor=unit(s,b.actor)!
      this.tile(actor.sq,color.gold,'37',2.04)
      const list=f.step==='enemyBonus'&&f.enemyTarget!=null?[f.enemyTarget]:this.targets
      const tint=marker[kind!]
      for(const sq of list){
        this.tile(sq,tint,'39',2)
        this.ring(sq,tint,.393)
        const p=this.cells[sq]
        const d=clamp(p.size*.238,13,28)
        if(kind==='shot')continue
        const x=kind==='recall'?p.x:p.x-p.size*.303,y=kind==='recall'?p.y:p.y-p.size*.233
        c.fillStyle='#061320ed';c.beginPath();c.arc(x,y,d*.714,0,Math.PI*2);c.fill()
        stamp(c,bonusIcons[kind!],x,y,d,tint)
      }
    }
    const pointed=f.cursor??f.hover
    if(idle&&pointed!==null){
      this.tile(pointed,color.light,'0e',1.32)
    }
    for(const u of w.units.values()){
      const p=u.unit
      if(u.directed||u.collapse>.1||!u.mesh.visible||u.emerge<.68||u.raised>.04||u.phase>0)continue
      const cell=this.cells[p.sq],d=clamp(cell.size*(p.role==='pawn'?.381:.448),16,57)
      const x=cell.x+cell.size*.242,y=cell.y+cell.size*.169
      paintPiece(c,p,x,y,d,this.dpr,this.prefs.emblems||p.id===w.selected)
    }
    if(b&&kind==='shot'&&idle){
      const square=pointed!=null&&this.targets.includes(pointed)?pointed:this.targets.length===1?this.targets[0]:undefined
      this.readOdds(square==null?undefined:at(s,square))
      const actor=unit(s,b.actor)!
      for(const sq of this.targets)this.rate(sq,odds(actor.sq,at(s,sq)!).hit,pointed===sq)
    }
    const hovered=pointed!=null?at(s,pointed):undefined
    const key=idle&&hovered&&!pick&&!b?hovered.id+':'+hovered.sq:''
    if(this.cursorKey!==key){
      this.cursorKey=key
      this.roleLabel.innerHTML=key&&hovered?icon(hovered.role)+roles[hovered.role]+' <b>'+coord(hovered.sq)+'</b>':''
      this.roleLabel.className='role-label selected-role '+(hovered?.side??'ivory')
    }
    this.canvas.style.cursor=!idle?'default':b&&pointed!=null&&this.targets.includes(pointed)||hovered||pick?'pointer':'default'
  }
  private sight(f:HUDState){
    const w=this.world,c=this.ctx
    const x=(.5+w.pointer.x*.5)*w.width,y=(.5-w.pointer.y*.5)*w.height
    const target=f.aiming!=null?at(this.s,f.aiming):undefined
    const focus=target?w.aim(w.pointer,this.prefs.aimAssist):undefined
    const aimed=!!target&&focus?.id===target.id
    if(!f.busy&&this.s.bonus&&target)this.readOdds(target,true,!!(aimed&&focus?.head),aimed)
    const tone=aimed?'#ffe9a8':color.light
    this.canvas.style.cursor='none'
    this.roleLabel.textContent='';this.cursorKey=''
    if(target&&!f.busy){
      const u=w.units.get(target.id)
      if(u){
        const a=w.screen(u.head()),foot=w.screen(u.anchor),d=clamp(Math.abs(a.y-foot.y)*.323,16,92)
        const sy=Math.max(26,a.y-Math.max(25,d*.815))
        c.fillStyle='#07111cd9';c.beginPath();c.roundRect(a.x-62,sy-19,124,23,3);c.fill()
        c.font='600 13px Body, sans-serif';c.textAlign='center';c.fillStyle=palette.onyx.ink
        c.fillText(roles[target.role]+' · '+coord(target.sq),a.x,sy-3)
      }
    }
    c.save();c.translate(x,y)
    c.beginPath()
    for(let i=0;i<4;i++){c.moveTo(6,0);c.lineTo(16,0);c.rotate(Math.PI/2)}
    c.lineWidth=4.42;c.strokeStyle='#02101c';c.stroke()
    c.lineWidth=2;c.strokeStyle=tone;c.stroke()
    c.beginPath();c.arc(0,0,2.46,0,Math.PI*2);c.strokeStyle='#09101a';c.lineWidth=2.2;c.stroke();c.fillStyle=aimed?'#ff7858':tone;c.fill()
    if(aimed){
      c.beginPath();c.arc(0,0,11.74,0,Math.PI*2)
      c.strokeStyle='#0a1119ab';c.lineWidth=2.8;c.stroke()
      c.strokeStyle='#ff9f70';c.lineWidth=1.16;c.stroke()
    }
    if(this.director.hit>.08){
      c.rotate(Math.PI/4);c.beginPath()
      for(let i=0;i<4;i++){c.moveTo(9,0);c.lineTo(23,0);c.rotate(Math.PI/2)}
      c.strokeStyle=color.gold;c.lineWidth=2.69;c.stroke()
    }
    c.restore()
  }
  draw(f:HUDState){
    const c=this.ctx,w=this.world
    if(this.root.dataset.view!==(this.board?'board':'eye'))this.sync(f)
    c.clearRect(0,0,w.width,w.height)
    const regular=this.board&&w.tactical>.943&&!w.battleCam
    this.root.classList.toggle('cinematic',!!w.battleCam)
    if(regular)this.tactics(f)
    else if(!w.battleCam&&!this.board&&w.tactical<.085)this.sight(f)
    else{this.roleLabel.textContent='';this.cursorKey=''}
    const label=this.prefs.performance?Math.round(w.stats.fps)+' FPS':''
    if(label!==this.stats.textContent)this.stats.textContent=label
  }
}
