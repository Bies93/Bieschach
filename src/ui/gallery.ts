import {Portrait} from '../render/portrait'
import {clamp,type World} from '../render/world'
import {roles,roster,type Side,type Role} from '../engine/model'
import {arsenal} from '../content'
import type {Soundscape} from '../effects/sound'
import {icon} from './icons'
import {action,tool,type Screens} from './screens'

/** Inspection uses the same WebGL context, baked normals, skin matrices,
 * animated meshes and gear as battle. Opening a portrait never saves a game. */
export class Gallery{
  private view:Portrait
  private side:Side='ivory'
  private role:Role
  private frame=0
  private last=0
  constructor(private screens:Screens,private sounds:Soundscape,w:World,role:Role){
    for(const id of w.units.keys())w.remove(id)
    this.view=new Portrait(w)
    this.role=role
    screens.setPage('gallery',screens.tools()+action('title','Zurück','return','back')+
      '<div class="exhibit"><div class="rotate-zone"></div><div class="gallery-info"></div>'+
      '<div class="inspection">'+tool('study:near','Zoom umschalten','eye')+tool('study:reset','Ansicht zurücksetzen','wheel')+
      '<span>Ziehen zum Drehen &nbsp;·&nbsp; Mausrad zum Zoomen</span></div></div>')
    this.select(role)
    const drag=document.querySelector<HTMLElement>('.rotate-zone')!
    let grab:{x:number;y:number}|undefined
    drag.onpointerdown=e=>{drag.setPointerCapture(e.pointerId);grab={x:e.clientX,y:e.clientY}}
    drag.onpointermove=e=>{
      if(!grab)return
      this.view.rotation+=(e.clientX-grab.x)*.0123
      this.view.level=clamp(this.view.level+(e.clientY-grab.y)/innerHeight*1.656,-1.7,.488)
      grab={x:e.clientX,y:e.clientY}
    }
    drag.onpointerup=drag.onpointercancel=()=>{grab=undefined}
    drag.ondblclick=()=>this.act('near')
    drag.onwheel=e=>{e.preventDefault();this.view.zoomBy(-Math.sign(e.deltaY)*.144)}
    this.last=performance.now()
    this.update(this.last+14)
  }
  private select(role:Role,turn=false){
    this.view.set(role,this.side,turn)
    this.role=role
    const info=arsenal[role]
    const nav=roster.map(r=>tool('study:'+r,roles[r],r,'gallery-unit'+(role===r?' picked':''))).join('')
    const dark=this.side==='onyx'
    const line=action('study:ivory','Elfenbein','colour-pick'+(dark?'':' chosen'),'','aria-pressed="'+!dark+'"')+
      action('study:onyx','Onyx','colour-pick'+(dark?' chosen':''),'','aria-pressed="'+dark+'"')
    document.querySelector<HTMLElement>('.gallery-info')!.innerHTML=
      '<div class="gallery-heading"><span class="overline">Heerschau</span><i></i><span>'+(roster.indexOf(role)+1)+' / 6</span></div>'+
      '<nav class="gallery-roster">'+nav+'</nav>'+
      '<article><div class="gallery-faction">'+line+'</div>'+
      '<h2>'+roles[role]+'</h2><h3>'+info.title+'</h3>'+
      '<p class="gallery-lore">'+info.lore+'</p>'+
      '<div class="engraved"><i></i>'+icon('star')+'<i></i></div>'+
      '<div class="gift-title">'+icon(role)+'<b>Zugweise</b></div>'+
      '<p class="gift-copy">'+info.move+'</p>'+
      '<div class="gift-stat">'+icon('target')+' Freischuss &nbsp; · &nbsp; '+info.weapon+'</div>'+
      '<div class="gallery-action">'+action('study:attack','Angriff','text-action','sword')+action('study:walk',role==='knight'?'Sprung':'Lauf','text-action','wing')+'</div></article>'
    const b=document.querySelector('.gallery-roster .picked')
    b?.setAttribute('aria-current','true')
  }
  act(key:string){
    if(roster.includes(key as Role)){this.select(key as Role);this.sounds.play('metal',.286,1.15);return}
    switch(key){
      case 'onyx':case 'ivory':
        this.side=key;this.select(this.role,true);break
      case 'near':
        this.view.zoom=this.view.zoom<.68?.906:0
        this.view.level=0
        break
      case 'reset':this.view.reset();break
      case 'attack':case 'walk':
        this.view.enact(key==='attack')
        this.sounds.play(key==='attack'?'blade':this.role==='knight'?'clop':'step',.846,.939)
        break
    }
  }
  down(e:KeyboardEvent){
    const i=roster.indexOf(this.role)
    switch(e.code){
      case 'ArrowLeft':case 'ArrowRight':
        this.select(roster[(i+(e.code==='ArrowRight'?1:5))%6])
        break
      case 'ArrowUp':case 'ArrowDown':this.view.zoomBy(e.code==='ArrowUp'?.143:-.143);break
      case 'KeyQ':case 'KeyE':this.view.rotation+=e.code==='KeyQ'?-.205:.205;break
      case 'Space':
        if(document.activeElement?.tagName==='BUTTON')return
        this.act('attack');break
      default:return
    }
    e.preventDefault()
  }
  private update=(now:number)=>{
    this.frame=requestAnimationFrame(this.update)
    if(!document.hidden&&!this.screens.modal)this.view.render(clamp((now-this.last)*.001,.001,.079))
    this.last=now
  }
  releaseBuffers(){this.view.releaseBuffers()}
  dispose(){
    cancelAnimationFrame(this.frame)
    this.view.dispose()
  }
}
