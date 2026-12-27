// v0.2.1 replay only. The old random sequence is needed to reconstruct
// a user's exact board, including a pending action or a temporary shield.
import {allMoves} from './chess'
import {at,distance,file,king,last,material,opposite,random,rank,square,valid,type Bonus,type State,type Piece} from './model'
import {clearShot} from './tactics'
const finaleCount=6
function adjacent(sq:number){
  const cells:number[]=[]
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    const x=file(sq)+dx,y=rank(sq)+dy
    if((dx||dy)&&valid(x,y))cells.push(square(x,y))
  }
  return cells
}


const fallenPawn=(s:State,side:Piece['side'])=>s.grave.find(p=>p.side===side&&p.role==='pawn')
export function oldTargets(s:State,actor:Piece,kind:Bonus){
  const side=actor.side,foe=opposite(side)
  if(kind==='shot'){
    if(last(s)?.move.capture!=null)return []
    return s.pieces.filter(p=>p.side===foe&&!p.ward&&
      (s.pieces.length<=finaleCount||p.role==='pawn'||p.role==='knight'||p.role==='bishop')&&distance(actor.sq,p.sq)<=3&&
      clearShot(s,actor.sq,p.sq)).map(p=>p.sq)
  }
  if(kind==='recall'){
    if(s.recalled[side]||!fallenPawn(s,side)||material(s,side)>=material(s,foe))return []
    return adjacent(actor.sq).filter(sq=>rank(sq)>0&&rank(sq)<7&&!at(s,sq))
  }
  if(!king(s,side))return []
  const neighbours=adjacent(actor.sq).filter(sq=>at(s,sq)?.side===side)
  if(!neighbours.length)return []
  const moves=allMoves(s,foe)
  // A temporary shield can never decide a game by immobilising the opponent.
  return neighbours.filter(sq=>moves.some(m=>m.capture!==at(s,sq)!.id))
}


export function oldOffer(s:State,actor:Piece){
  const side=actor.side
  if(s.config.mode!=='company'||s.turn===1)return false
  if(s.dry[side]<0){s.dry[side]=0;return false}
  const foe=opposite(side)
  if(!s.pieces.some(p=>p.side===foe)||!allMoves(s,foe).length)return false
  const deficit=material(s,foe)-material(s,side)
  const chance=.32+Math.min(.13,Math.max(0,deficit)*.019)
  if(s.dry[side]<3&&random(s)>=chance){s.dry[side]++;return false}
  const choices:Bonus[]=[]
  for(const kind of ['shot','ward','recall'] as const){
    if(!oldTargets(s,actor,kind).length)continue
    choices.push(kind)
    if(kind!=='ward')choices.push(kind)
  }
  if(!choices.length)return false
  // No reroll on skip or reload. Each army rests at least one move after a bonus.
  s.dry[side]=-1
  s.bonus={kind:choices[Math.floor(random(s)*choices.length)],actor:actor.id}
  return true
}

