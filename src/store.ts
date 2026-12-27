import type {State} from './engine/model'
import type {Quality} from './render/world'
import {readPrefs,readProgress,serialize} from './archive'
export interface Prefs {
  music:number
  effects:number
  voices:number
  ambience:number
  subtitles:boolean
  mute:boolean
  quality:Quality
  speed:number
  shake:boolean
  camera:boolean
  marks:'both'|'moves'|'none'
  emblems:boolean
  aimAssist:boolean
  performance:boolean
}
export interface Progress {
  state?:State
  saveDate?:number
  wins:number
  kills:number
  record:number
}
const base:Prefs={
  music:.4,effects:.69,voices:.81,ambience:.55,subtitles:true,mute:false,
  quality:'auto',speed:1,shake:true,camera:true,marks:'both',emblems:true,aimAssist:true,performance:false
}
const root='koenigsfall.3.',priorSlot='koenigsfall.2.',legacy='koenigsfall.1.'
const blank=():Progress=>({wins:0,kills:0,record:0})
type Local=Pick<Storage,'getItem'|'setItem'>
export class Library {
  persistent=true
  recovered=false
  olderGame=false
  options:Prefs={...base}
  progress=blank()
  beforeImport?:Progress
  private storage?:Local
  private previous?:string
  constructor(local?:Local){
    try{this.storage=local??localStorage}catch{this.persistent=false;return}
    const o=this.read('options')??this.read('options',priorSlot)
    this.options=readPrefs(o??this.read('options',legacy),base)
    // Older saves wrote camera:false even when the option was never touched.
    // Once the new scenes have been seen, honour an explicit opt-out.
    if(!o||typeof o!=='object'||!('scenes' in o))this.options.camera=true
    const live=this.read('victories')
    const slot=live===undefined?priorSlot:root
    const p=live===undefined?this.read('victories',slot):live
    if(p!==undefined){
      try{this.progress=readProgress(p)}
      catch{
        this.recovered=true
        try{this.progress=readProgress(this.read('safe',slot))}
        catch{
          if(p&&typeof p==='object')try{
            this.progress=readProgress({...p,state:undefined,saveDate:undefined})
          }catch{ /* Fresh start. */ }
        }
      }
    }else{
      // Older versions stored a free-form combat state. Leave that slot
      // untouched, retaining the validated career totals in the new one.
      const prior=this.read('victories',legacy)
      if(prior&&typeof prior==='object')try{
        this.progress=readProgress({...prior,version:2,state:undefined,saveDate:undefined})
        this.olderGame='state' in prior&&!!prior.state
      }catch{ /* Independent storage for this ruleset. */ }
    }
    const before=this.read('beforeImport')??this.read('beforeImport',priorSlot)
    if(before)try{this.beforeImport=readProgress(before)}catch{ /* No valid undo point. */ }
    this.previous=JSON.stringify(serialize(this.progress))
  }
  private read(key:string,namespace=root):unknown{
    try{
      const data=this.storage?.getItem(namespace+key)
      if(!data)return
      try{return JSON.parse(data)}catch{return null}
    }catch{this.persistent=false;return}
  }
  write(){
    if(!this.storage)return
    try{
      const save=JSON.stringify(serialize(this.progress))
      if(this.previous&&save!==this.previous)this.storage.setItem(root+'safe',this.previous)
      this.storage.setItem(root+'victories',save)
      this.previous=save
      this.storage.setItem(root+'options',JSON.stringify({...this.options,scenes:1}))
      this.persistent=true
    }catch{this.persistent=false}
  }
  restore(data:Progress){
    const checked=readProgress(serialize(data))
    this.beforeImport=structuredClone(this.progress)
    if(this.storage)try{
      this.storage.setItem(root+'beforeImport',JSON.stringify(serialize(this.beforeImport)))
    }catch{this.persistent=false}
    this.progress=checked
    this.write()
  }
  save(s:State){
    if(s.example||s.phase==='over')return
    this.progress.state=structuredClone(s)
    this.progress.saveDate=Date.now()
    this.write()
  }
  finish(s:State){
    if(s.example||s.phase!=='over')return
    const p=this.progress
    delete p.state;delete p.saveDate
    const taken=s.history.filter(m=>m.side==='ivory'?
      m.capture||m.bonus?.hit||m.twist?.kind==='storm':m.bonus?.result==='counter').length
    p.kills+=taken
    p.record=Math.max(p.record,taken)
    if(s.winner==='ivory')p.wins++
    this.write()
  }
}
