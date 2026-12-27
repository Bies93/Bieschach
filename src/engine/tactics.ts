import {allMoves} from './chess'
import {at,distance,file,king,last,material,opposite,rank,sideToMove,unit,type Bonus,type Piece,type Side,type State,type Role} from './model'

// The segment must pass a standing figure with room for its shoulders.
// This check is independent of the current level of detail or camera angle.
export function clearShot(s:State,from:number,to:number,vacated?:number){
  const ax=file(from),ay=rank(from),dx=file(to)-ax,dy=rank(to)-ay
  const length2=dx*dx+dy*dy
  for(const p of s.pieces){
    if(p.sq===vacated)continue
    const u=file(p.sq)-ax,v=rank(p.sq)-ay,t=u*dx+v*dy
    if(t>0&&t<length2&&(u*dy-v*dx)**2<.39**2*length2)return false
  }
  return true
}

export const capacity=3
export const range=3
export const reserveGap=5
export const blockChance=15
export const reserveOdds=[['knight',35],['bishop',35],['rook',20],['queen',10]] as const
export const heavy=(role:Role)=>role==='rook'||role==='queen'||role==='king'
export function odds(from:number,p:Piece,head=false){
  const steps=distance(from,p.sq)
  const hit=75-Math.max(0,steps-1)*10-(heavy(p.role)?15:0)+(head?10:0)
  return {hit,block:blockChance,counter:100-blockChance-hit}
}
export function hasReserve(s:State,side:Side){
  return s.config.mode==='company'&&!s.recalled[side]&&material(s,opposite(side))-material(s,side)>=reserveGap-1e-6&&
    s.grave.some(p=>p.side===side&&p.role!=='king')
}
export const shieldRange=(s:State,side:Side)=>king(s,side)?2:1
export function targets(s:State,actor:Piece,kind:Bonus,reply?:ReturnType<typeof allMoves>){
  const side=actor.side,foe=opposite(side)
  const move=last(s)?.move
  if(!move||actor.id!==move.id)return []
  if(kind==='recall'){
    // Eligibility is established before the move. A clever capture can
    // narrow the material gap without silently taking away this choice.
    return !s.recalled[side]&&!at(s,move.from)&&s.grave.some(p=>p.side===side&&p.role!=='king')?[move.from]:[]
  }
  if(kind==='shot'){
    if(move.capture!=null)return []
    return s.pieces.filter(p=>p.side===foe&&!p.ward&&distance(actor.sq,p.sq)<=range&&clearShot(s,actor.sq,p.sq)).map(p=>p.sq)
  }
  const radius=shieldRange(s,side)
  const allies=s.pieces.filter(p=>p.side===side&&p.id!==actor.id&&distance(actor.sq,p.sq)<=radius)
  if(!allies.length)return []
  const moves=reply??allMoves(s,foe)
  return allies.filter(p=>moves.some(m=>m.capture!==p.id)).map(p=>p.sq)
}
export function available(s:State):Bonus[]{
  return s.bonus?.options??(s.bonus?[s.bonus.kind]:[])
}
export function bonusTargets(s:State,kind=s.bonus?.kind):number[]{
  const b=s.bonus
  if(!b||!kind||s.phase==='over'||s.config.mode!=='company'||!available(s).includes(kind))return []
  const actor=unit(s,b.actor)
  return actor&&actor.side===sideToMove(s)?targets(s,actor,kind):[]
}
export function offer(s:State,actor:Piece,reserve:boolean){
  const side=actor.side
  if(s.config.mode!=='company'||s.charge[side]<capacity&&!reserve)return false
  const replies=allMoves(s,opposite(side))
  if(!replies.length)return false
  const options:Bonus[]=[]
  if(s.charge[side]>=capacity){
    if(targets(s,actor,'shot',replies).length)options.push('shot')
    if(targets(s,actor,'ward',replies).length)options.push('ward')
  }
  if(reserve&&targets(s,actor,'recall',replies).length)options.push('recall')
  if(!options.length)return false
  // Offer a comeback before an ordinary shield. Picking a different action
  // is local UI state. Only the command that commits it is part of a save.
  const kind=options.includes('shot')?'shot':reserve&&options.includes('recall')?'recall':options[0]
  s.bonus={actor:actor.id,kind,options}
  return true
}
