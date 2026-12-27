import {version} from '../../package.json'
import {asset} from '../assets'
import {bonusText,runeText,signs,guide,stages,difficulty,modes,reasons} from '../content'
import {algebraic} from '../engine/battle'
import {bonusNames,material,roles,type State,type Config,type Mode,type Difficulty} from '../engine/model'
export {modes} from '../content'
import type {Library,Prefs} from '../store'
import {icon,rule,sigil} from './icons'

export const element=(id:string)=>document.getElementById(id)!
export const action=(id:string,label:string,look='flat',glyph='',attrs='')=>
  '<button type="button" class="'+look+'" data-action="'+id+'" '+attrs+'>'+(glyph?icon(glyph):'')+'<span>'+label+'</span></button>'
export const tool=(id:string,label:string,glyph:string,look='tool')=>
  '<button type="button" data-action="'+id+'" class="'+look+'" title="'+label+'" aria-label="'+label+'">'+icon(glyph)+'</button>'
export function toggleFullscreen(){
  if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{})
  else void document.documentElement.requestFullscreen?.().catch(()=>{})
}
export type Page='gallery'|'title'|'brief'|'loading'|'battle'|'outcome'|'error'
export type Layer='pause'|'settings'|'guide'|'prompt'|'promote'|'history'|'credits'|''
const difficultyKeys:Difficulty[]=['squire','knight','lord']
const art=(id:string)=>'url("'+asset('art/'+id+'.webp')+'")'
export class Screens {
  menu=element('menu')
  cover=element('cover')
  dialog=element('dialog')
  alerts=element('alerts')
  embers=element('embers')
  page:Page='title'
  layer:Layer=''
  previous:Layer=''
  book=0
  battle?:State
  timer=0
  pending?:()=>void
  config:Config={mode:'company',stage:0,difficulty:'knight',seed:5431}
  constructor(public library:Library) {
    this.embers.innerHTML=Array.from({length:64},(_,i)=>'<i class="'+(i%4?'snow':'coal')+'" style="--x:'+Math.random()*106+'%;--size:'+(1+Math.random()*2.9)+'px;--delay:-'+Math.random()*16+'s;--speed:'+(6+10*Math.random())+'s"></i>').join('')
    this.title()
    if(library.recovered)this.toast('Spielstand geprüft','Der letzte Eintrag war beschädigt. Verfügbare Daten wurden wiederhergestellt.','ice',5300)
    else if(library.olderGame)this.toast('Neue Spielregeln','Deine bisherigen Siege zählen weiter. Die frühere Partie bleibt getrennt gespeichert.','ice',5900)
    else if(!library.persistent)this.toast('Lokaler Speicher gesperrt','Sichere deinen Fortschritt in den Einstellungen als Datei.','ice',5300)
  }
  get options(){return this.library.options}
  get inGame(){return this.page==='battle'}
  get paused(){return this.inGame&&!!this.layer}
  get modal(){return Boolean(this.layer)}
  setPage(page:Page,content:string,backdrop='regent') {
    this.close(true)
    this.page=page
    document.body.dataset.page=page
    this.menu.className=page
    this.menu.innerHTML=content
    if(page!=='battle')this.cover.style.backgroundImage=art(backdrop)
    this.alerts.innerHTML=''
  }
  tools(gallery=false){
    return '<aside class="tools">'+(gallery?action('gallery','Heerschau','gallery-launch','knight'):'')+
      tool('mute',this.options.mute?'Ton einschalten':'Stummschalten',this.options.mute?'mute':'volume')+
      tool('fullscreen','Vollbild','fullscreen')+tool('settings','Einstellungen','settings')+'</aside>'
  }
  title(){
    const {state,wins}=this.library.progress
    const subtitle='<div class="nameplate"><i></i><span>Schach unter Waffen</span><i></i></div>'
    let buttons=''
    if(state){
      const step=state.bonus&&state.phase==='player'?bonusNames[state.bonus.kind]:'Runde '+state.turn
      buttons+=action('continue','Fortsetzen<small>'+modes[state.config.mode]+' · '+step+'</small>','main-action','resume')
    }
    const option=(mode:Mode,copy:string,primary:boolean)=>action(mode,modes[mode]+'<small>'+copy+'</small>',primary?'main-action':'menu-link play-mode',primary?'flag':'')
    buttons+=option('company','Arcade · Bis zur letzten Figur',!state)
    buttons+=option('custom','Klassisch · Bis zum Matt',false)
    this.setPage('title',
      this.tools(true)+'<section class="titleblock">'+sigil()+'<h1>Königsfall</h1>'+subtitle+
      '<nav>'+buttons+'</nav>'+rule()+action('guide','Spielregeln','text-action guide-link','book')+'</section>'+
      '<footer class="titlefoot">'+action('credits','Mitwirkende','credits')+'<span>'+(wins?wins+(wins===1?' Sieg':' Siege')+' &nbsp; · &nbsp; ':'')+'V '+version+'</span></footer>')
  }
  setup(mode:Mode){
    this.config={mode,stage:this.config.stage,difficulty:this.config.difficulty,seed:1}
    this.showBrief()
  }
  showBrief(){
    const cfg=this.config,level=cfg.difficulty,company=cfg.mode==='company'
    const stage=stages[cfg.stage]
    const options=difficultyKeys.map(d=>action('level:'+d,difficulty[d].name,'segment'+(d===level?' active':''),'','aria-pressed="'+(d===level)+'"')).join('')
    const story=company?'Du führst Elfenbein. Schlage die letzte Figur von Onyx oder blockiere alle gegnerischen Züge. Auch ohne König kämpft dein Heer weiter.':
      'Du führst die weißen Figuren gegen Onyx. Setze den gegnerischen König schachmatt. Jeder Zug muss deinen eigenen König in Sicherheit lassen.'
    const goal=company?'Dein Zug, dein Risiko':'Eine klassische Partie'
    const info=company?'Drei volle Rauten erlauben nach dem Zug ein Duell oder einen Schild. Ein Konter kostet deine Figur. Erobere leuchtende Runen für überraschende Wendungen.':
      'Es gelten die Schachregeln mit Rochade, en passant und Bauernumwandlung. Du spielst ohne Boni und ohne Zeitlimit.'
    const strip='<div class="map-pager" role="group" aria-label="Schauplatz"><span class="place-label">Schauplatz</span>'+stages.map((s,i)=>action('stage:'+i,'<strong>'+s.name+'</strong>','chapter'+(cfg.stage===i?' current':''),'','aria-pressed="'+(cfg.stage===i)+'"')).join('')+'</div>'
    this.setPage('brief',this.tools()+action('title','Zurück','return','back')+
      '<section class="briefing"><div class="overline">'+(company?'Arcade-Schach':'Klassisches Schach')+' &nbsp; · &nbsp; '+stage.site+'</div>'+
      '<h2>'+modes[cfg.mode]+'</h2><p class="story">'+story+'</p>'+
      '<div class="objective">'+icon(company?'star':'crown')+'<div><h3>'+goal+'</h3><p>'+info+'</p></div></div>'+
      '<div class="overline difficulty">Schwierigkeit</div><div class="segments">'+options+'</div>'+
      '<p class="levelinfo">'+difficulty[level].hint+'</p><div class="launch">'+action('start','Partie beginnen','main-action',company?'flag':'king')+
      action('guide','Spielregeln','text-action','book')+'</div></section>'+strip,stage.art)
  }
  private progress=0
  private loadingGallery=false
  loading(gallery=false) {
    const s=stages[this.config.stage]
    const tip=gallery?'Drehe die Figur mit der Maus. Mit dem Mausrad kommst du näher.':
      this.config.mode==='company'?'Letztes Banner &nbsp; · &nbsp; Bis zur letzten Figur':'Einzelgefecht &nbsp; · &nbsp; Bis zum Schachmatt'
    this.loadingGallery=gallery
    this.setPage('loading','<section>'+sigil()+'<div class="overline">'+(gallery?'Elfenbein und Onyx':s.site)+'</div><h2>'+(gallery?'Heerschau':s.name)+'</h2><div class="loadingline"><i></i></div><p role="status"></p><aside class="load-tip">'+tip+'</aside></section>',s.art)
    this.loadingStep(gallery?'Die Waffenkammer öffnet sich':'Das Heer bezieht Stellung',this.progress)
  }
  loadingStep(message:string,fraction:number){
    this.progress=Math.max(this.progress,fraction)
    if(this.page!=='loading')return
    if(this.loadingGallery&&fraction>=.32){message='Die Waffenkammer öffnet sich';fraction=.92}
    if(!this.loadingGallery&&fraction<this.progress)return
    this.menu.querySelector<HTMLElement>('.loadingline i')!.style.transform='scaleX('+fraction+')'
    this.menu.querySelector<HTMLElement>('[role=status]')!.textContent=message+' …'
  }
  error() {
    this.setPage('error','<section>'+sigil()+'<h2>Das Tor bleibt zu</h2><p>Die 3D-Szene konnte nicht geladen werden. Öffne das Spiel in Edge oder Chrome mit aktivierter Grafikbeschleunigung.</p>'+action('retry','Erneut versuchen','main-action')+action('title','Hauptmenü')+'</section>')
  }
  enter(s:State){this.battle=s;this.config=structuredClone(s.config);this.setPage('battle','')}
  results(s:State){
    const success=s.winner==='ivory',cfg=s.config,stage=stages[cfg.stage]
    const mine=s.history.filter(m=>m.side==='ivory')
    const counter=s.history.at(-1)?.bonus?.result==='counter'&&s.reason==='annihilation'
    const subtitle=counter?(success?'Dein Konter hat die letzte Figur von Onyx besiegt.':'Deine letzte Figur fiel im Gegenfeuer.'):
      s.reason==='annihilation'&&!success?'Onyx hat deine letzte Figur geschlagen.':reasons[s.reason!]
    const metrics=[['Runden',s.turn],['Geschlagen',mine.filter(m=>m.capture).length]]
    if(cfg.mode==='company')metrics.push(['Duelle',mine.filter(m=>m.bonus?.kind==='shot'&&m.bonus.target!=null).length],['Runen',mine.filter(m=>m.twist).length])
    this.setPage('outcome','<section class="verdict '+(success?'won':'lost')+'">'+
      sigil()+'<div class="overline">'+modes[cfg.mode]+' &nbsp; / &nbsp; '+difficulty[cfg.difficulty].name+'</div>'+
      '<h2>'+(s.winner==='draw'?'Remis':success?'Sieg':'Niederlage')+'</h2><p>'+subtitle+'</p>'+
      '<div class="stats">'+metrics.map(([a,b])=>'<div><strong>'+b+'</strong><span>'+a+'</span></div>').join('')+'</div>'+
      (s.example?action('example','Erneut ausprobieren','main-action','crossed'):action('retry','Neue Partie','main-action','crossed'))+action('review','Schlussstellung','menu-link')+
      action('history','Zugverlauf','menu-link')+action('title','Hauptmenü','menu-link')+'</section>',stage.art)
  }
  popup(layer:Layer,title:string,content:string,mark=''){
    if(layer!==this.layer)this.previous=this.layer==='pause'?'pause':''
    this.menu.inert=true
    element('hud').inert=true
    this.layer=layer;document.body.dataset.layer=layer
    this.dialog.innerHTML='<section class="window '+layer+'" role="dialog" aria-modal="true" aria-label="'+title+'">'+
      (tool('close','Schließen','close','tool x'))+
      (mark?'<div class="overline">'+mark+'</div>':'')+
      '<h2>'+title+'</h2>'+rule()+content+'</section>'
    this.dialog.scrollTop=0
    this.dialog.querySelector<HTMLElement>('.window')?.setAttribute('tabindex','-1')
    this.dialog.querySelector<HTMLElement>('.window')?.focus({preventScroll:true})
  }
  close(all=false){
    if(!all&&this.layer==='prompt')this.pending=undefined
    if(!all&&this.previous==='pause'){this.previous='';this.layer='';this.pause();return}
    this.menu.inert=false
    element('hud').inert=false
    this.layer='';this.previous='';this.dialog.innerHTML=''
    document.body.dataset.layer=''
  }
  pause(){
    const s=this.battle!
    this.popup('pause','Pause','<nav>'+action('resume','Weiterspielen','main-action','resume')+
      action('history','Zugverlauf','menu-link')+action('guide','Spielregeln','menu-link')+
      action('settings','Einstellungen','menu-link')+(s.example?action('example','Stellung zurücksetzen','menu-link'):action('restart','Neu beginnen','menu-link'))+
      action('leave','Hauptmenü','menu-link')+'</nav><p class="fineprint">'+(s.example?
        'Die Übungsstellung verändert weder deinen Spielstand noch deine Statistik.':this.library.persistent?
        'Deine Partie wird nach jeder Aktion gespeichert.':'Der Browser speichert nur für diese Sitzung.')+'</p>',
      (s.example?'Übungsstellung':modes[s.config.mode])+' &nbsp; · &nbsp; Runde '+s.turn)
  }
  history(){
    const s=this.battle!
    const entries=s.history.map((entry,i)=>{
      const b=entry.bonus
      const extra=b?' · '+bonusText(b,true):entry.twist?' · '+signs[entry.twist.kind].name+' · '+runeText(entry.twist):''
      const move=algebraic(entry,s.reason==='mate'&&i===s.history.length-1)
      return '<li class="'+entry.side+'"><b>'+(Math.floor(i/2)+1)+(entry.side==='ivory'?'.':'…')+'</b>'+
        icon(entry.role)+'<span>'+roles[entry.role]+' '+move+(entry.capture?' · '+roles[entry.capture]+' geschlagen':'')+extra+'</span></li>'
    })
    this.popup('history','Zugverlauf','<ul class="record">'+(entries.reverse().join('')||'<li>Die Partie beginnt.</li>')+'</ul>',modes[s.config.mode])
  }
  settings(){
    const o=this.options
    const scale=(name:keyof Prefs,title:string)=>'<label class="pref"><span>'+title+'</span><input aria-label="'+title+'" type="range" min="0" max="100" step="1" value="'+Math.round((o[name] as number)*100)+'" data-pref="'+name+'"><output>'+Math.round((o[name] as number)*100)+'</output></label>'
    const check=(name:keyof Prefs,title:string)=>'<label class="pref"><span>'+title+'</span><input type="checkbox" data-pref="'+name+'" '+(o[name]?'checked':'')+'></label>'
    const select=(name:keyof Prefs,title:string,entries:string[][])=>'<label class="pref"><span>'+title+'</span><select data-pref="'+name+'">'+entries.map(([value,label])=>'<option value="'+value+'" '+(String(o[name])===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'
    const main=this.page==='title',current=this.library.progress.state
    const saved=this.library.persistent?
      current?modes[current.config.mode]+' · Runde '+current.turn:'Fortschritt in diesem Browser':
      'Der Browser speichert nur für diese Sitzung.'
    const backups=this.battle?.example?'<section class="save-files"><h3>Übungsstellung</h3><small>Dein Spielstand bleibt erhalten. Die Übung wird nicht gespeichert.</small></section>':'<section class="save-files"><h3>Spielstand</h3>'+
      '<div>'+action('save-file','Datei sichern','save-link')+
      (main?action('read-file','Datei laden','save-link')+'<input id="backup-file" type="file" accept=".json,application/json" hidden>':'')+'</div>'+
      (main&&this.library.beforeImport?action('restore-file','Letzten Import rückgängig machen','undo-link'):'')+
      '<small id="backup-status" role="status">'+saved+(main?'':' · Zum Laden ins Hauptmenü wechseln.')+'</small></section>'
    this.popup('settings','Einstellungen','<div class="preference-columns"><div class="list"><h3>Spiel</h3>'+
      select('quality','Grafik',[['auto','Automatisch'],['speed','Leistung'],['high','Hoch'],['ultra','Ultra']])+
      select('speed','Animationen',[['0.8','Genuss · 0,8×'],['1','Normal · 1×'],['1.55','Schnell · 1,55×'],['2.3','Blitz · 2,3×']])+
      check('emblems','Figurensymbole am Brett')+select('marks','Hilfen auf Knappe',[['both','Ziele + Angriffe'],['moves','Nur Ziele'],['none','Aus']])+
      check('camera','Nahaufnahmen beim Schlagen')+check('shake','Kameraerschütterung')+
      check('aimAssist','Großzügige Trefferzone')+check('performance','Bildrate anzeigen')+'</div><div class="list"><h3>Ton und Stimmen</h3>'+
      scale('music','Musik')+scale('effects','Effekte')+scale('voices','Stimmen')+scale('ambience','Umgebung')+
      check('mute','Stummschalten')+check('subtitles','Untertitel')+backups+
      '</div>'+
      '</div>'+action('close','Fertig','main-action'))
  }
  manual(idx=0){
    this.book=Math.max(0,Math.min(idx,guide.length-1))
    const page=guide[this.book],battle=this.battle
    const points=(n:number)=>String(n).replace('.',',')
    const balance=this.book===1&&battle?.config.mode==='company'?
      '<div class="worth">Figurenwert &nbsp; · &nbsp; Elfenbein '+points(material(battle,'ivory'))+
      ' &nbsp; · &nbsp; Onyx '+points(material(battle,'onyx'))+(battle.recalled.ivory?' &nbsp; · &nbsp; Aufgebot verbraucht':'')+'</div>':''
    const sample=this.book===1&&(this.page==='title'||this.page==='brief'&&this.config.mode==='company')?
      action('example','<b>Stellung ausprobieren</b><small>Ein Bauer, drei Ziele. Dein Spielstand bleibt erhalten.</small>','try-move','target'):''
    this.popup('guide','Spielregeln','<div class="segments">'+guide.map((item,i)=>action('book:'+i,item.name,'segment'+(i===this.book?' active':''),item.icon)).join('')+
      '</div>'+sample+balance+'<div class="rules">'+page.lines.map(([a,b])=>'<div><h3>'+a+'</h3><p>'+b+'</p></div>').join('')+'</div>'+
      '<div class="guide-foot">'+(this.book>0?action('book:'+(this.book-1),'Zurück','text-action','prev'):'<span></span>')+
      (this.book<guide.length-1?action('book:'+(this.book+1),'Weiter','main-action','next'):action('close','Verstanden','main-action','check'))+'</div>')
  }
  promote() {
    this.popup('promote','Umwandlung','<div class="promotions">'+[['queen','Dame'],['rook','Turm'],['bishop','Läufer'],['knight','Springer']].map(([key,title])=>action('promote:'+key,title,'segment',key)).join('')+'</div>','Wähle die neue Figur')
  }
  confirm(title:string,message:string,label:string,fn:()=>void) {
    this.pending=fn
    this.popup('prompt',title,'<p>'+message+'</p><nav>'+action('confirm',label,'main-action')+action('close','Abbrechen','menu-link')+'</nav>')
  }
  credits(){
    this.popup('credits','Königsfall','<p>Arcade-Schach aus Bieschach.</p><p>Spielentwurf, Programmierung, Ausrüstung und Erzählung mit Codex. Die dreidimensionalen Rüstungen entstanden mit Blender. Die Welt läuft in Three.js und WebGL.</p><p>Illustrationen und Materialvorlagen mit ImageGen. Originalmusik, Effekte und synthetische Stimmen mit Sound.</p><p>Schriften &nbsp;·&nbsp; Cinzel, Barlow Condensed und Manrope</p>'+rule()+'<small>V '+version.replace(/\.0$/,'')+' · '+(location.protocol==='file:'?'Lokale Ausgabe':'Browser-Ausgabe')+'</small>')
  }
  toast(title:string,detail='',tone='gold',duration=2200){
    clearTimeout(this.timer)
    this.alerts.innerHTML='<div class="banner '+tone+'"><strong>'+title+'</strong>'+(detail?'<span>'+detail+'</span>':'')+'</div>'
    this.timer=window.setTimeout(()=>{this.alerts.innerHTML=''},duration)
  }
}
