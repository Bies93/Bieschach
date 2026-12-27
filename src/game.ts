import Think from './engine/think?worker&inline'
import {at,coord,roles,unit,type Bonus,type Config,type Difficulty,type Move,type Piece,type Promotion,type Role,type State} from './engine/model'
import {movesOf,Position} from './engine/chess'
import {command,createBattle,finaleCount,resolveBonus} from './engine/battle'
import {available} from './engine/tactics'
import {examplePosition} from './example'
import {chooseBonus,chooseMove} from './engine/opponent'
import {Screens,element,toggleFullscreen} from './ui/screens'
import {Gallery} from './ui/gallery'
import {icon} from './ui/icons'
import {archiveFile,chooseFile,preview} from './ui/saves'
import {guardDisplay} from './ui/reconnect'
import {HUD,type HUDState} from './ui/hud'
import {World,clamp,type AimInfo} from './render/world'
import {Director} from './effects/combat'
import {Soundscape} from './effects/sound'
import {Voices} from './effects/speech'
import {Library,type Prefs} from './store'

const freshSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]||1
const controls=():HUDState=>({busy:false,hover:null,step:'idle'})
type Press={id:number;sq:number|null;canDrag:boolean;selected:boolean;aiming:boolean;x:number;y:number}

export class Game {
  library=new Library()
  screens=new Screens(this.library)
  sounds=new Soundscape()
  voices=new Voices(this.sounds,this.library.options)
  gallery?:Gallery
  world!:World
  hud!:HUD
  fx!:Director
  s!:State
  flags=controls()
  keys=new Set<string>()
  private last=performance.now()
  private loop=false
  private session=0
  private press?:Press
  private pointLive=false
  private eligibleAt=0
  private promotion?:Move[]
  private stopThinking?:()=>void
  private loadingSave?:State
  private priorSetup?:Config
  private buildingGallery=false
  constructor(){
    this.options()
    document.addEventListener('keydown',e=>this.down(e))
    document.addEventListener('keyup',e=>this.keys.delete(e.code))
    window.addEventListener('blur',()=>this.unlock())
    window.addEventListener('resize',()=>this.resize())
    document.addEventListener('visibilitychange',()=>{
      this.sounds.suspend(document.hidden||!!this.world?.waitingForGPU)
      this.unlock();this.last=performance.now()
    })
    document.addEventListener('pointerdown',()=>this.sounds.start(),{once:true})
    document.addEventListener('click',e=>{
      const btn=(e.target as Element).closest<HTMLButtonElement>('button[data-action]')
      if(!btn||btn.disabled)return
      const id=btn.dataset.action!
      if(e.detail)btn.blur()
      this.sounds.start()
      this.sounds.play('pick',.423,id==='close'?1.25:1.04)
      this.click(id)
    })
    document.addEventListener('input',e=>{
      const control=e.target as HTMLInputElement
      const key=control.dataset.pref as keyof Prefs
      if(!key||!Object.hasOwn(this.pref,key))return
      const value=control.type==='checkbox'?control.checked:control.type==='range'?Number(control.value)/100:key==='speed'?Number(control.value):control.value
      Object.assign(this.pref,{[key]:value})
      if(control.nextElementSibling?.tagName==='OUTPUT')control.nextElementSibling.textContent=control.value
      this.options()
      this.library.write()
    })
    const canvas=element('overlay') as HTMLCanvasElement
    canvas.tabIndex=0
    canvas.setAttribute('aria-label','Schachbrett. Pfeiltasten zum Auswählen, Eingabe zum Bestätigen.')
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('pointerdown',e=>this.pointerDown(e))
    canvas.addEventListener('pointermove',e=>this.pointerMove(e))
    canvas.addEventListener('pointerup',e=>this.pointerUp(e))
    canvas.addEventListener('pointercancel',()=>this.unlock())
    // Pointer events only report the first mouse button going down. A player
    // can still pull the trigger with the right button held to zoom.
    canvas.addEventListener('mousedown',e=>{
      if(e.button===0&&(e.buttons&2)&&this.active()&&!this.hud.board&&this.world.zoom){
        this.point(e);this.fire()
      }
    })
    window.addEventListener('mouseup',e=>{if(e.button===2&&this.world?.zoom)this.world.setZoom(false)})
    canvas.addEventListener('pointerleave',()=>{this.pointLive=false})
    canvas.addEventListener('wheel',e=>{
      if(!this.active()||this.hud.board)return
      e.preventDefault();this.world.setZoom(e.deltaY<0)
    },{passive:false})
    if('requestIdleCallback' in window)window.requestIdleCallback(()=>void this.preload(),{timeout:3200})
    else setTimeout(()=>void this.preload(),1250)
  }
  get playing(){return this.screens.inGame}
  get pref(){return this.library.options}
  active(){
    return this.playing&&!this.world.waitingForGPU&&!this.screens.modal&&!this.flags.busy&&this.s.phase==='player'
  }
  unlock(){
    this.keys.clear();this.press=undefined;this.pointLive=false
    this.world?.setZoom(false)
  }
  options(){
    const a=this.sounds,o=this.pref
    if(a.paused&&!this.screens.paused&&this.playing)this.last=performance.now()
    a.music=o.music;a.effects=o.effects;a.voices=o.voices;a.ambience=o.ambience
    a.mute=o.mute;a.paused=this.screens.paused;a.levels()
    this.voices.sync()
    if(this.world){
      if(this.world.quality!==o.quality){this.world.setQuality(o.quality);this.hud.resize()}
      this.world.camShake=+o.shake
      this.fx.scale=o.speed
      this.fx.cinematic=o.camera
      this.world.pauseFx=matchMedia('(prefers-reduced-motion: reduce)').matches
      if(this.playing)this.hud.sync(this.flags)
    }
    const mute=document.querySelector('[data-action=mute]')
    if(mute){
      mute.innerHTML=icon(o.mute?'mute':'volume')
      const title=o.mute?'Ton einschalten':'Stummschalten'
      mute.setAttribute('aria-label',title);mute.setAttribute('title',title)
    }
    if(!this.playing||this.screens.modal)this.unlock()
  }
  resize(){
    if(!this.world)return
    this.world.resize();this.hud.resize()
    if(this.playing){
      this.hud.sync(this.flags)
      if(this.screens.paused&&this.world.ready){this.world.render(0,0);this.hud.draw(this.flags)}
    }
  }
  click(action:string){
    const sc=this.screens
    const [key,param]=action.split(':')
    switch(key){
      case 'mute':this.pref.mute=!this.pref.mute;this.library.write();break
      case 'fullscreen':toggleFullscreen();break
      case 'settings':sc.settings();break
      case 'save-file':archiveFile(sc);break
      case 'read-file':chooseFile(sc);break
      case 'restore-file':if(this.library.beforeImport)preview(sc,this.library.beforeImport,true);break
      case 'gallery':void this.inspect('king');break
      case 'study':this.gallery?.act(param);break
      case 'guide':sc.manual();break
      case 'book':sc.manual(Number(param));break
      case 'credits':sc.credits();break
      case 'pause':if(this.playing&&!sc.modal)sc.pause();break
      case 'review':
        if(sc.page==='outcome'){
          sc.enter(this.s)
          this.mark('review')
          this.last=performance.now()
          if(!this.loop){this.loop=true;requestAnimationFrame(this.frame)}
        }
        break
      case 'result':if(this.flags.step==='review')sc.results(this.s);break
      case 'history':if(sc.battle&&(this.playing||sc.page==='outcome'))sc.history();break
      case 'close':case 'resume':
        if(sc.layer==='promote')this.promotion=undefined
        sc.close();break
      case 'confirm':{
        const fn=sc.pending
        sc.pending=undefined;sc.close(true);fn?.();break
      }
      case 'company':case 'custom':if(sc.page==='title')sc.setup(key);break
      case 'level':if(sc.page==='brief'&&['squire','knight','lord'].includes(param)){
        sc.config.difficulty=param as Difficulty;sc.showBrief()
      }break
      case 'stage':if(sc.page==='brief'&&['0','1','2'].includes(param)){
        sc.config.stage=Number(param);sc.showBrief()
      }break
      case 'example':{
        if(!((sc.layer==='guide'&&(sc.page==='title'||sc.page==='brief'))||
          (sc.battle?.example&&(sc.layer==='pause'||sc.page==='outcome'))))break
        this.priorSetup??={...sc.config}
        const s=examplePosition()
        void this.start(s.config,s)
        break
      }
      case 'start':case 'restart':{
        const begin=()=>void this.start({...sc.config,seed:freshSeed()})
        if(this.library.progress.state)sc.confirm('Neue Partie beginnen?',
          'Die neue Partie ersetzt deinen laufenden Spielstand.','Neu beginnen',begin)
        else begin()
        break
      }
      case 'retry':
        if(sc.page==='error'){
          if(this.buildingGallery)void this.inspect('king')
          else void this.start(sc.config,this.loadingSave)
        }else if(sc.page==='outcome')void this.start({...sc.config,seed:freshSeed()})
        break
      case 'continue':{
        const s=this.library.progress.state
        if(s&&sc.page==='title')void this.start(s.config,s)
        break
      }
      case 'title':case 'leave':this.home();break
      case 'board':this.returnToBoard();break
      case 'choose':this.choose(param as Bonus);break
      case 'rally':
        if(this.active()&&this.hud.board&&this.s.bonus&&
            (this.flags.choice??this.s.bonus.kind)==='recall'&&this.hud.targets.length===1)this.interact(this.hud.targets[0])
        break
      case 'skip':if(this.active()&&this.s.bonus&&this.hud.board)void this.bonus(null);break
      case 'promote':{
        const m=this.promotion?.find(m=>m.promote===param as Promotion)
        if(m&&sc.layer==='promote'){
          this.promotion=undefined;sc.close(true);void this.makeMove(m)
        }
        break
      }
    }
    this.options()
  }
  private ensureWorld(){
    if(this.world)return
    this.world=new World(element('realm') as HTMLCanvasElement,this.pref.quality)
    this.world.onLoad=(message,fraction)=>this.screens.loadingStep(message,fraction)
    this.fx=new Director(this.world,this.sounds)
    this.hud=new HUD(this.world,this.fx,this.pref)
    guardDisplay(this);this.options()
  }
  private async preload(){
    if(this.world||document.hidden||this.screens.page==='loading')return
    try{
      this.ensureWorld()
      await (this.world as World).build()
      if(!this.gallery&&this.screens.page!=='error')await this.fx.prepare()
    }catch(error){console.warn('Hintergrundvorbereitung nicht abgeschlossen',error)}
  }
  private reset(){
    this.session++
    this.stopThinking?.()
    this.world?.cancelBegin()
    this.unlock()
    this.voices.stop();this.sounds.location()
    this.gallery?.dispose();this.gallery=undefined
    this.promotion=undefined
    this.flags=controls()
    this.fx?.clear()
    this.hud?.reset()
    this.screens.battle=undefined
    this.eligibleAt=0
    return this.session
  }
  async inspect(role:Role){
    const n=this.reset()
    this.buildingGallery=true
    this.screens.loading(true)
    this.sounds.theme('krone')
    try{
      this.ensureWorld()
      await this.world.build()
      if(n!==this.session)return
      this.resize()
      this.gallery=new Gallery(this.screens,this.sounds,this.world,role)
      this.options()
    }catch(error){if(n===this.session){console.error(error);this.screens.error()}}
  }
  home(){
    this.reset()
    if(this.priorSetup){this.screens.config=this.priorSetup;this.priorSetup=undefined}
    this.screens.title()
    this.sounds.theme('krone')
    this.options()
  }
  async start(config:Config,save?:State){
    const n=this.reset()
    this.loadingSave=save
    this.buildingGallery=false
    this.screens.config={...config}
    this.screens.loading()
    this.sounds.play('bell',.541)
    this.sounds.theme(config.mode==='custom'||config.stage===1?'abendrot':'sturm')
    try{
      this.ensureWorld()
      const s=this.s=save?structuredClone(save):createBattle(config)
      await this.world.begin(s)
      if(n!==this.session)return
      await this.fx.prepare()
      if(n!==this.session)return
      this.screens.loadingStep('Die Schlacht beginnt',.98)
      await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
      if(n!==this.session)return
      this.world.pointer.set(0,0);this.resize()
      this.world.render(.37,.016)
      this.library.save(s)
      this.screens.enter(s)
      this.sounds.location(s.config.stage)
      this.last=performance.now()
      this.voices.enter(s,!!save)
      this.flags.busy=s.phase==='enemy'
      if(!this.loop){this.loop=true;requestAnimationFrame(this.frame)}
      this.options()
      this.hud.draw(this.flags)
      if(s.phase==='enemy')void this.advance(n)
    }catch(error){
      if(n===this.session){console.error(error);this.screens.error();this.options()}
    }
  }
  private point(e:MouseEvent){
    const w=this.world
    this.pointLive=!('pointerType' in e&&e.pointerType==='touch')
    this.flags.cursor=undefined
    w.pointer.set(e.clientX/w.width*2-1,1-e.clientY/w.height*2)
  }
  private pointerDown(e:PointerEvent){
    if(!this.active()||!e.isPrimary||!this.world.settled)return
    const w=this.world
    this.point(e)
    if(e.button===2){
      if(this.hud.board)this.select()
      else w.setZoom(true)
      return
    }
    if(e.button!==0||this.press||performance.now()<this.eligibleAt)return
    this.hud.canvas.focus({preventScroll:true})
    this.hud.canvas.setPointerCapture(e.pointerId)
    const sq=this.hud.board?w.squareAt():null
    const piece=sq!=null?at(this.s,sq):undefined
    const selected=!!piece&&piece.id===w.selected
    const canDrag=piece?.side==='ivory'&&!this.s.bonus
    this.press={id:e.pointerId,sq,canDrag,selected,aiming:!this.hud.board,x:e.clientX,y:e.clientY}
    if(canDrag&&!selected)this.select(piece)
  }
  private pointerMove(e:PointerEvent){
    if(!this.playing||!e.isPrimary||this.screens.modal)return
    this.point(e)
  }
  private pointerUp(e:PointerEvent){
    if(e.button===2){this.world?.setZoom(false);return}
    const start=this.press
    if(!start||start.id!==e.pointerId)return
    this.press=undefined
    if(!this.active()||!this.world.settled||start.aiming===this.hud.board)return
    this.point(e)
    if(!this.hud.board){this.fire();return}
    const sq=this.world.squareAt()
    if(sq===null){if(!this.s.bonus)this.select();return}
    if(start.canDrag&&sq===start.sq){
      if(start.selected)this.select()
      return
    }
    if(!start.canDrag&&sq!==start.sq)return
    this.interact(sq)
  }
  down(e:KeyboardEvent){
    if(e.ctrlKey||e.altKey||e.metaKey||this.world?.waitingForGPU)return
    const sc=this.screens
    if(e.code==='Escape'){
      e.preventDefault()
      if(e.repeat)return
      if(sc.modal)this.click('close')
      else if(this.playing){
        if(this.flags.step==='review')this.click('result')
        else if(!this.hud.board&&this.active())this.returnToBoard()
        else if(this.world.selected!=null&&this.active())this.select()
        else this.click('pause')
      }else if(sc.page!=='title')this.home()
      return
    }
    if(sc.modal){
      if(e.code==='Tab'){
        const items=Array.from(sc.dialog.querySelectorAll<HTMLElement>('button:enabled,input:not([hidden]),select'))
        const i=items.indexOf(document.activeElement as HTMLElement)
        if(i<0||(!e.shiftKey&&i===items.length-1)||(e.shiftKey&&i===0)){
          e.preventDefault()
          items[e.shiftKey?items.length-1:0]?.focus()
        }
      }
      return
    }
    if(this.gallery){this.gallery.down(e);return}
    if(!this.playing)return
    if((e.target as Element)?.closest('button,input,select')&&['Space','Enter'].includes(e.code))return
    if(e.code==='KeyH'){this.click('guide');return}
    if(e.code==='KeyL'){this.click('history');return}
    if(e.code==='KeyM'&&!e.repeat){this.click('mute');return}
    if(e.code==='KeyF'&&!e.repeat){toggleFullscreen();return}
    if(!this.active())return
    if(e.code==='Space'||e.code==='Enter'||e.code.startsWith('Arrow'))e.preventDefault()
    if(!this.hud.board){
      if(e.code.startsWith('Arrow'))this.keys.add(e.code)
      else if(!e.repeat&&e.code==='Enter')this.fire()
      else if(!e.repeat&&e.code==='KeyZ')this.world.setZoom(!this.world.zoom)
      return
    }
    if(e.code==='Space'&&!e.repeat){if(this.s.bonus)this.click('skip');return}
    if(!e.repeat&&this.s.bonus&&/^Digit[123]$/.test(e.code)){
      this.choose((['shot','ward','recall'] as const)[Number(e.code.slice(-1))-1]);return
    }
    const f=this.flags
    if(e.code.startsWith('Arrow')||e.code==='Enter'){
      this.pointLive=false
      const sq=f.cursor??(this.s.bonus?this.hud.targets[0]:4)??4
      const x=sq%8,y=sq>>3
      if(e.code==='Enter'&&!e.repeat){this.interact(sq);return}
      f.cursor=clamp(x+Number(e.code==='ArrowRight')-Number(e.code==='ArrowLeft'),0,7)+
        8*clamp(y+Number(e.code==='ArrowUp')-Number(e.code==='ArrowDown'),0,7)
    }
  }
  private choose(kind:Bonus){
    if(!this.active()||!this.hud.board||!available(this.s).includes(kind))return
    this.flags.choice=kind
    this.flags.cursor=undefined
    this.hud.sync(this.flags)
  }
  private select(p?:Piece){
    if(this.s.bonus)return
    this.world.selected=p?.id??null
    if(p)this.sounds.play('pick',.34,1.173)
    this.hud.sync(this.flags)
  }
  interact(sq:number){
    if(!this.active()||!this.hud.board||!this.world.settled)return
    const s=this.s,w=this.world
    if(s.bonus){
      if(!this.hud.targets.includes(sq))return
      if((this.flags.choice??s.bonus.kind)==='shot'){
        this.flags.aiming=sq
        this.flags.cursor=undefined
        w.pointer.set(0,0);w.observer=s.bonus.actor
        w.resetAim(true,sq);w.toggleView('first')
        this.sounds.play('lock',.61,1.1)
        this.eligibleAt=performance.now()+280
        this.hud.sync(this.flags)
      }else void this.bonus(sq)
      return
    }
    const piece=at(s,sq),picked=w.selected!=null?unit(s,w.selected):undefined
    if(picked?.sq===sq){this.select();return}
    if(picked?.role==='king'&&picked.side==='ivory'&&picked.sq===4&&(sq===2||sq===6)&&piece?.side!=='ivory'){
      const reason=new Position(s).castleProblem('ivory',sq)
      if(reason){
        this.sounds.play('lock',.33,.717)
        this.screens.toast('Rochade nicht möglich',reason,'red',2300)
        return
      }
    }
    if(piece?.side==='ivory'){this.select(piece);return}
    if(!picked||picked.side!=='ivory'){this.select(piece);return}
    const options=movesOf(s,picked).filter(m=>m.to===sq)
    if(!options.length){
      this.sounds.play('lock',.33,.717)
      this.screens.toast('Zug nicht möglich',roles[picked.role]+' '+coord(picked.sq)+' → '+coord(sq),'red',1170)
      return
    }
    if(options.length>1){
      this.promotion=options
      this.screens.promote();this.options()
    }else void this.makeMove(options[0])
  }
  private returnToBoard(){
    if(!this.active()||this.hud.board)return
    this.unlock()
    this.flags.aiming=undefined
    this.world.toggleView('board')
    this.hud.sync(this.flags)
  }
  private fire(){
    const w=this.world,f=this.flags
    if(!this.active()||this.hud.board||!w.settled||f.aiming==null||performance.now()<this.eligibleAt)return
    const aim=w.aim(w.pointer,this.pref.aimAssist)
    const target=at(this.s,f.aiming)
    if(!target)return
    void this.bonus(target.sq,aim.id===target.id,aim)
  }
  private mark(step:HUDState['step']){
    const f=this.flags
    f.busy=step!=='idle';f.step=step;f.hover=null
    if(step==='moving'||step==='idle')f.choice=undefined
    if(f.busy){f.cursor=undefined;this.world.selected=null;this.press=undefined}
    this.hud.sync(f)
  }
  private async animate(events:NonNullable<ReturnType<typeof command>>,step:'moving'|'effect',aim?:AimInfo){
    const n=this.session
    const s=this.s
    this.mark(step)
    // Commit at the input boundary, so reloading cannot reroll an offer
    // or repeat a capture even if the animation was still on screen.
    if(s.phase!=='over')this.library.save(s)
    else this.library.finish(s)
    await this.fx.play(events,aim,()=>{
      if(n===this.session)this.hud.announce(s)
    })
    if(n!==this.session)return false
    this.voices.react(s,events,s.phase==='player'&&!s.bonus)
    this.flags.aiming=undefined
    if(!this.hud.board){
      this.world.toggleView('board')
      await this.fx.wait(.328*this.fx.scale)
      if(n!==this.session)return false
    }
    this.world.sync(s)
    this.flags.enemyTarget=undefined
    return true
  }
  async makeMove(m:Move){
    if(!this.active()||!this.hud.board)return
    const n=this.session
    const events=command(this.s,m)
    if(events&&await this.animate(events,'moving')&&n===this.session)await this.advance(n)
  }
  private async bonus(target:number|null,hit=true,aim?:AimInfo){
    if(!this.active())return
    const n=this.session
    const events=resolveBonus(this.s,target,hit,aim?.head,this.flags.choice)
    if(!events)return
    if(await this.animate(events,'effect',aim)&&n===this.session)await this.advance(n)
  }
  private think(){
    const s=this.s
    return new Promise<Move|undefined>(resolve=>{
      let worker:Worker|undefined,done=false
      const finish=(move?:Move)=>{
        if(done)return
        done=true;worker?.terminate();clearTimeout(timer)
        this.stopThinking=undefined
        resolve(move)
      }
      const fallback=()=>{if(!done)finish(chooseMove(s,1800))}
      const timer=window.setTimeout(fallback,5500)
      this.stopThinking=()=>finish()
      try{
        worker=new Think({name:'Königsfall · Onyx'})
        worker.onmessage=({data}:MessageEvent<Move|undefined>)=>finish(data)
        worker.onerror=e=>{e.preventDefault();fallback()}
        worker.postMessage(s)
      }catch{fallback()}
    })
  }
  private async advance(n:number){
    const s=this.s
    while(n===this.session){
      if(s.phase==='over'){
        this.mark('end')
        await this.fx.wait(.84*this.fx.scale)
        if(n!==this.session)return
        this.voices.stop()
        this.sounds.location()
        this.sounds.theme(s.winner==='ivory'?'sieg':s.winner==='draw'?'abendrot':'fall')
        this.screens.results(s);this.options();return
      }
      if(s.config.mode==='company'&&s.pieces.length<=finaleCount)this.sounds.crescendo()
      if(s.phase==='player'){
        this.mark('idle')
        if(s.bonus)this.sounds.play('chime',.579,1.119)
        return
      }
      if(s.bonus){
        const {target,hit,head,kind}=chooseBonus(s)
        this.flags.choice=kind
        this.flags.enemyTarget=target??undefined
        if(target!==null){
          this.mark('enemyBonus')
          await this.fx.wait(.94)
        }
        if(n!==this.session)return
        const events=resolveBonus(s,target,hit,head,kind)!
        if(!await this.animate(events,'effect'))return
      }else{
        this.mark('thinking')
        const [m]=await Promise.all([this.think(),this.fx.wait(.568)])
        if(n!==this.session)return
        // A worker can finish after the minimum delay while the pause
        // dialog is open. Commit only from the next running game frame.
        if(this.screens.paused||document.hidden||this.world.waitingForGPU)await this.fx.wait(.001)
        if(n!==this.session)return
        const move=m??chooseMove(s,100)
        if(!move)throw Error('Kein legaler Zug')
        const events=command(s,move)
        if(!events)throw Error('Ungültiger Zug von Onyx')
        if(!await this.animate(events,'moving'))return
      }
    }
  }
  frame=(time:number)=>{
    if(!this.playing){this.loop=false;return}
    requestAnimationFrame(this.frame)
    const real=(time-this.last)*.001
    this.last=time
    if(this.screens.paused||document.hidden||this.world.waitingForGPU)return
    const dt=clamp(real,.0005,.119),w=this.world,f=this.flags
    if(this.active()&&!this.hud.board&&this.keys.size){
      const on=(k:string)=>Number(this.keys.has(k)),speed=dt*(w.zoom?.64:1.32)
      w.pointer.x=clamp(w.pointer.x+(on('ArrowRight')-on('ArrowLeft'))*speed,-1,1)
      w.pointer.y=clamp(w.pointer.y+(on('ArrowUp')-on('ArrowDown'))*speed,-1,1)
    }
    this.fx.update(dt)
    f.hover=this.pointLive&&this.active()&&this.hud.board&&w.settled?w.squareAt():null
    w.hovered=f.hover!=null?at(this.s,f.hover)?.id??null:null
    w.render(dt,real)
    this.hud.draw(f)
  }
}
