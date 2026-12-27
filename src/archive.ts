import type {Progress,Prefs} from './store'
import type {State,Config} from './engine/model'
import {adoptBattle,command,createBattle,resolveBonus} from './engine/battle'

export const limit=256*1024
const bad=():never=>{throw new Error('Unvollständige oder ungültige Spieldaten')}
type Read<T=unknown>=(value:unknown)=>T
const boolean:Read<boolean>=x=>typeof x==='boolean'?x:bad()
const number=(min=0,max=0xffffffff,integral=true):Read<number>=>x=>{
  if(typeof x!=='number'||!Number.isFinite(x)||x<min||x>max||integral&&!Number.isSafeInteger(x))return bad()
  return x
}
const choice=<T extends string|number>(...values:T[]):Read<T>=>x=>values.includes(x as T)?x as T:bad()
const optional=<T>(fn:Read<T>):Read<T|undefined>=>x=>x===undefined?undefined:fn(x)
function fields<T extends Record<string,Read>>(map:T){
  return (value:unknown)=>{
    if(typeof value!=='object'||!value||Array.isArray(value))return bad()
    // Copy known properties explicitly. A backup can never introduce markup,
    // settings, extra keys or a replacement for a browser object.
    const input=value as Record<string,unknown>,result:Record<string,unknown>={}
    for(const key of Object.keys(map)){
      const v=map[key](Object.hasOwn(input,key)?input[key]:undefined)
      if(v!==undefined)result[key]=v
    }
    return result as {[K in keyof T]:ReturnType<T[K]>}
  }
}
const config=fields({mode:choice('company','custom'),stage:number(0,2),difficulty:choice('squire','knight','lord'),seed:number()})
const promote=choice('knight','rook','queen','bishop')
const square=number(0,63)
const action=fields({from:square,to:square,promote:optional(promote),target:optional(x=>x===null?null:square(x)),hit:optional(boolean),head:optional(boolean),kind:optional(choice('shot','ward','recall'))})
const progressFields=fields({saveDate:optional(number(0,8.64e15)),wins:number(),kills:number(),record:number()})
const object=(data:unknown)=>{
  if(!data||typeof data!=='object'||Array.isArray(data))return bad()
  return data as Record<string,unknown>
}

// Replay the commands to restore a position. No file supplies its own pieces,
// RNG state, turn, bonus eligibility, history labels or winning conditions.
function storePosition(s:State){
  return {config:s.config,legacy:s.legacy,moves:s.history.map(({move,bonus})=>({
    from:move.from,to:move.to,promote:move.promote,target:bonus?.target,
    kind:bonus?.legacy?undefined:bonus?.kind,
    hit:bonus?.legacy?bonus.hit:bonus?.result?bonus.result!=='miss':undefined,
    head:bonus?.head||undefined
  }))}
}
const prefix=fields({count:number(0,16384),open:boolean})
export function readBattle(data:unknown,version=3):State{
  const x=object(data),cfg=config(x.config) as Config
  const s=createBattle(cfg)
  if(!Array.isArray(x.moves)||x.moves.length>16384)return bad()
  const old=version===2?{count:x.moves.length,open:false}:optional(prefix)(x.legacy)
  if(old&&(old.count>x.moves.length||!old.count&&old.open))return bad()
  if(old&&!old.count&&!adoptBattle(s,false))return bad()
  for(const [i,raw] of x.moves.entries()){
    const m=action(raw)
    const prior=old&&i<old.count
    const boundary=old&&i+1===old.count
    if(!command(s,m,prior))return bad()
    // A v2 save may end between a chess move and its optional shot. Convert
    // that offer in place, without forcing a pass or replaying the last move.
    const pending=boundary&&(version===2?!!s.bonus&&m.target===undefined:old!.open)
    if(pending&&!adoptBattle(s,true))return bad()
    const legacy=!!prior&&!pending
    if(m.target!==undefined){
      const kind=legacy?s.bonus?.kind:m.kind
      if(!kind||legacy&&(m.kind!==undefined||m.head!==undefined))return bad()
      if((m.hit!==undefined)!==(m.target!==null&&kind==='shot')||m.head!==undefined&&!m.hit)return bad()
      if(!resolveBonus(s,m.target,m.hit,!!m.head,kind,legacy))return bad()
    }else if(m.hit!==undefined||m.head!==undefined||m.kind!==undefined)return bad()
    if(boundary&&!pending&&!adoptBattle(s,false))return bad()
  }
  if(s.phase==='over')return bad()
  return s
}
export function readProgress(data:unknown):Progress{
  const x=object(data)
  if(x.version!==2&&x.version!==3)return bad()
  const p=progressFields(x) as Progress
  if(x.state!==undefined)p.state=readBattle(x.state,x.version)
  return p
}
export function serialize(p:Progress){
  return {version:3,...progressFields(p),state:p.state?storePosition(p.state):undefined}
}
export function unpack(raw:string){
  if(raw.length>limit)return bad()
  const data=object(JSON.parse(raw))
  if(data.game!=='Koenigsfall'||data.format!==object(data.progress).version)return bad()
  return readProgress(data.progress)
}
export const pack=(p:Progress)=>JSON.stringify({game:'Koenigsfall',format:3,progress:serialize(p)})

const pct=number(0,1,false)
const prefs:Record<keyof Prefs,Read>={
  music:pct,effects:pct,voices:pct,ambience:pct,subtitles:boolean,mute:boolean,
  quality:choice('auto','speed','high','ultra'),speed:choice(.8,1,1.55,2.3),shake:boolean,camera:boolean,
  marks:choice('both','moves','none'),emblems:boolean,aimAssist:boolean,performance:boolean
}
export function readPrefs(data:unknown,base:Prefs){
  const out={...base}
  if(data&&typeof data==='object'){
    for(const k of Object.keys(prefs) as (keyof Prefs)[]){
      if(Object.hasOwn(data,k))try{Object.assign(out,{[k]:prefs[k]((data as Prefs)[k])})}catch{ /* Keep the default for this value. */ }
    }
  }
  return out
}
