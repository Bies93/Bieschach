import {afterMove,movesOf,Position} from './chess'
import {at,coord,last,notation,opposite,random,sideToMove,square,unit,
  type Config,type Entry,type Events,type Move,type Piece,type Reason,type Role,type Side,type State} from './model'
import {oldOffer,oldTargets} from './legacy'
import {bonusTargets,capacity,hasReserve,odds,offer} from './tactics'
import {changeRune,drawRole,takeRune} from './runes'
export {bonusTargets} from './tactics'

export const finaleCount=6
const back:Role[]=['rook','knight','bishop','queen','king','bishop','knight','rook']
export function createBattle(config:Config):State {
  const s:State={
    config:{...config},turn:1,phase:'player',pieces:[],grave:[],history:[],positions:[],quiet:0,
    rng:config.seed>>>0||94623,charge:{ivory:1,onyx:1},dry:{ivory:0,onyx:0},recalled:{ivory:false,onyx:false}
  }
  for(const side of ['ivory','onyx'] as const){
    const white=side==='ivory'
    for(const row of [white?0:7,white?1:6]){
      for(let x=0;x<8;x++)s.pieces.push({id:s.pieces.length+1,role:row===0||row===7?back[x]:'pawn',side,sq:square(x,row),moved:false})
    }
  }
  s.positions.push(new Position(s).key('ivory'))
  return s
}

function end(s:State,reason:Reason,winner:Side|'draw'='draw'){
  s.reason=reason
  s.winner=winner
  s.phase='over'
  delete s.bonus
}

/** Called only at a turn boundary. Nothing can be rolled or fired between
 * checkmate and the result, nor between the last capture and victory. */
function finishPly(s:State,old=false){
  delete s.bonus
  const side=sideToMove(s),next=opposite(side)
  for(const p of s.pieces)if(p.side===next&&p.ward)delete p.ward
  const pos=new Position(s)
  // Counterfire can remove the last piece of the side that just moved.
  if(!pos.teams[side].length)return end(s,'annihilation',next)
  if(!pos.teams[next].length)return end(s,'annihilation',side)
  const moves=pos.moves(next)
  if(pos.classic&&pos.inCheck(next))last(s)!.check=true
  if(!moves.length){
    if(!pos.classic)return end(s,'blockade',side)
    if(last(s)!.check)return end(s,'mate',side)
    return end(s,'stalemate')
  }
  if(pos.classic&&pos.insufficient())return end(s,'material')
  if(s.quiet>=100)return end(s,'fifty')
  const key=pos.key(next,moves)
  if(!s.quiet)s.positions=[]
  if(s.positions.filter(p=>p===key).length>=2)return end(s,'repetition')
  s.positions.push(key)
  if(next==='ivory')s.turn++
  s.phase=next==='ivory'?'player':'enemy'
  if(!old&&!pos.classic)changeRune(s,pos)
}

export type Intent=Pick<Move,'from'|'to'|'promote'>
export function command(s:State,intent:Intent,old=false):Events|undefined{
  if(s.phase==='over'||s.bonus)return
  const p=at(s,intent.from)
  if(!p||p.side!==sideToMove(s))return
  const move=movesOf(s,p).find(m=>m.to===intent.to&&m.promote===intent.promote)
  if(!move)return
  const reserve=!old&&hasReserve(s,p.side)
  const victim=move.capture!=null?unit(s,move.capture):undefined
  const events:Events=[{kind:'move',move,piece:{...p},victim:victim?{...victim}:undefined}]
  const ward=s.pieces.find(other=>other.ward)
  const result=afterMove(s,move)
  // The old ward still applies to a possible shot during this same ply.
  if(ward)unit(result,ward.id)!.ward=true
  s.pieces=result.pieces;s.passant=result.passant
  const entry:Entry={move,side:p.side,role:p.role}
  if(victim){
    s.grave.push(victim)
    entry.capture=victim.role
  }
  s.history.push(entry)
  s.quiet=victim||p.role==='pawn'?0:s.quiet+1
  const actor=unit(s,p.id)!
  if(move.promote)events.push({kind:'promotion',piece:{...actor}})
  if(old){
    if(!oldOffer(s,actor))finishPly(s,true)
  }else if(s.config.mode==='custom')finishPly(s)
  else{
    s.charge[p.side]=Math.min(capacity,s.charge[p.side]+1)
    if(takeRune(s,events)||!offer(s,actor,reserve))finishPly(s)
  }
  return events
}

export function algebraic(entry:Entry,mate=false){
  const m=entry.move
  const body=m.castle?(m.from>m.to?'0–0–0':'0–0'):
    notation[entry.role]+coord(m.from)+(m.capture!=null?'×':'–')+coord(m.to)+
    (m.promote?'='+notation[m.promote]:'')
  return body+(mate?'#':entry.check?'+':'')
}

/** Finish importing a replay. The old board and pending choice survive,
 * but a second old random offer can never leak into the new game. */
export function adoptBattle(s:State,open:boolean){
  if(!!s.bonus!==open)return false
  s.legacy={count:s.history.length,open}
  if(s.config.mode==='company'){
    s.recalled={ivory:false,onyx:false}
    s.charge={ivory:capacity,onyx:capacity}
    if(s.bonus){
      const prev=s.bonus.kind,p=unit(s,s.bonus.actor)!
      delete s.bonus
      if(!offer(s,p,prev==='recall'||hasReserve(s,p.side)))return false
      if(bonusTargets(s,prev).length)s.bonus!.kind=prev
    }
  }
  return true
}

function remove(s:State,p:Piece){
  s.pieces=s.pieces.filter(x=>x!==p)
  s.grave.push(p)
  if(s.passant?.id===p.id)delete s.passant
  s.quiet=0
}

/** Only a confirmed choice spends charge or advances the random stream.
 * Aiming, changing targets and cancelling are all reversible. */
export function resolveBonus(s:State,target:number|null,aimed=true,head=false,kind=s.bonus?.kind,old=false):Events|undefined{
  const b=s.bonus
  if(!b||!kind||s.phase==='over'||s.config.mode!=='company')return
  const actor=unit(s,b.actor)
  if(!actor||actor.side!==sideToMove(s)||last(s)?.move.id!==actor.id||old&&kind!==b.kind)return
  const choices=old?oldTargets(s,actor,kind):bonusTargets(s,kind)
  if(!choices.length||target!==null&&!choices.includes(target))return
  const side=actor.side,origin=actor.sq,events:Events=[]
  const action:NonNullable<Entry['bonus']>={kind,target}
  if(old)action.legacy=true
  last(s)!.bonus=action
  if(target===null){
    finishPly(s,old)
    return events
  }
  if(!old&&kind!=='recall')s.charge[side]=0
  if(kind==='recall'){
    const i=s.grave.findIndex(p=>p.side===side&&(old?p.role==='pawn':p.role!=='king'))
    const [fallen]=s.grave.splice(i,1)
    const raised:Piece={id:fallen.id,role:old?'pawn':drawRole(s),sq:target,moved:true,side}
    s.pieces.push(raised);s.recalled[side]=true;s.quiet=0
    action.role=raised.role
    events.push({kind:'summon',piece:{...raised},origin})
    if(s.passant?.sq===target)delete s.passant
  }else{
    const piece=at(s,target)!
    action.role=piece.role
    if(kind==='ward'){
      piece.ward=true
      events.push({kind:'ward',piece:{...piece},origin})
    }else{
      const rates=odds(origin,piece,head&&aimed)
      const roll=old||!aimed?0:Math.floor(random(s)*100)+1
      const result=!aimed?'miss':roll<=rates.hit?'hit':roll<=rates.hit+rates.block?'block':'counter'
      const hit=action.hit=result==='hit'
      if(!old){
        action.result=result
        if(aimed){
          action.chance=rates.hit
          action.roll=roll
          action.head=head
        }
      }
      if(side==='ivory')events.push({kind:'cast',from:origin,aim:{sq:target,id:aimed?piece.id:undefined,head:hit&&head}})
      else events.push({kind:'volley',from:origin,to:target,hit:aimed})
      if(result==='counter'||result==='block'){
        events.push({kind:'clash',actor:{...actor},defender:{...piece},result})
      }
      if(hit||result==='counter'){
        const fallen=hit?piece:actor
        remove(s,fallen)
        events.push({kind:'damage',piece:{...fallen},head:hit&&head,cause:fallen.side==='onyx'?'rifle':'enemy'})
      }
    }
  }
  finishPly(s,old)
  return events
}
