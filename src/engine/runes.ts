import {Position} from './chess'
import {at,army,opposite,random,rank,last,sideToMove,unit,type Events,type Piece,type Side,type Sign,type State} from './model'
import {reserveOdds} from './tactics'

export const firstRune=4,interval=9,lifetime=4
export const signs:Sign[]=['crown','turncoat','storm','swap']
export function drawRole(s:State){
  let roll=random(s)*100
  for(const [role,weight] of reserveOdds){
    if(roll<weight)return role
    roll-=weight
  }
  return 'queen' as const
}
const pick=<T>(s:State,list:T[])=>list[Math.floor(random(s)*list.length)]
const possible=(p:Piece,sq:number)=>p.role!=='pawn'||(rank(sq)>0&&rank(sq)<7)
const info=(p:Piece)=>({sq:p.sq,role:p.role,side:p.side})
function pieces(s:State,side:Side,kind:Sign){
  if(kind==='crown')return army(s,side).filter(p=>p.role==='pawn')
  const enemies=army(s,opposite(side))
  if(enemies.length<2)return []
  const pool=enemies.filter(p=>!p.ward&&p.role!=='king')
  if(kind==='turncoat')return pool.filter(p=>p.role==='pawn')
  if(kind==='storm')return pool.filter(p=>p.role==='pawn'||p.role==='knight'||p.role==='bishop')
  return pool.filter(p=>pool.some(q=>q.role!==p.role&&possible(q,p.sq)&&possible(p,q.sq)))
}
export function possibleSign(s:State,side:Side,kind:Sign){return pieces(s,side,kind).length>0}

// One visible square, reachable through ordinary chess movement. The sign
// is public. The affected unit is sampled only when someone takes the risk.
export function changeRune(s:State,pos:Position){
  if(pos.classic)return
  const n=s.history.length
  if(s.rune&&(n>=s.rune.until||s.pieces.length<=6||at(s,s.rune.sq)||
      !(['ivory','onyx'] as const).some(side=>possibleSign(s,side,s.rune!.kind))))delete s.rune
  const age=n-(s.legacy?.count??0)
  if(s.rune||s.pieces.length<=6||age<firstRune||(age-firstRune)%interval!==0)return
  const valid=signs.filter(k=>possibleSign(s,'ivory',k)&&possibleSign(s,'onyx',k))
  if(!valid.length)return
  const options=valid.length===1?valid:valid.filter(k=>k!==s.lastSign)
  const destinations=(side:Side)=>new Set(pos.moves(side).filter(m=>m.capture==null&&!m.castle&&!m.promote&&
    rank(m.to)>0&&rank(m.to)<7&&!pos.cells[m.to]).map(m=>m.to))
  const white=destinations('ivory'),black=destinations('onyx')
  const both=[...white].filter(sq=>black.has(sq))
  const shared=[...new Set([...white,...black])]
  // Prefer the disputed middle to a free gift on a back rank. With only
  // scattered pawns, an empty square in front of either army is still valid.
  const central=shared.filter(sq=>rank(sq)>=2&&rank(sq)<=5)
  const candidates=both.length?both:central.length?central:shared
  if(!candidates.length)return
  const kind=pick(s,options)
  s.lastSign=kind
  s.rune={kind,sq:pick(s,candidates),until:n+lifetime}
}
export function takeRune(s:State,events:Events){
  const rune=s.rune,entry=last(s)!
  if(!rune)return false
  if(rune.sq!==entry.move.to){
    // While an action is pending, the chess move has already used the
    // fourth half-turn. Do not show a dead objective with zero turns.
    if(s.history.length>=rune.until||s.pieces.length<=6)delete s.rune
    return false
  }
  delete s.rune
  // An en-passant capture or an interception of the final enemy is already
  // a complete action. Never add a second casualty to a chess capture.
  if(entry.move.capture!=null||entry.move.promote||entry.move.castle)return false
  const kind=rune.kind,side=sideToMove(s)
  const pool=pieces(s,side,kind)
  if(!pool.length)return false
  const piece=pick(s,pool)
  const old={...piece}
  const effect=entry.twist={kind,piece:info(old)} as NonNullable<typeof entry.twist>
  let other:Piece|undefined
  if(kind==='storm'){
    s.pieces=s.pieces.filter(p=>p!==piece)
    s.grave.push(piece)
  }else if(kind==='turncoat'){
    piece.side=side;piece.moved=true
  }else if(kind==='crown'){
    piece.role=effect.role=drawRole(s)
    piece.moved=true
  }else{
    other=pick(s,pool.filter(p=>p.role!==piece.role&&possible(p,piece.sq)&&possible(piece,p.sq)))
    effect.other=info(other)
    piece.sq=other.sq;other.sq=old.sq
    piece.moved=other.moved=true
  }
  if(s.passant&&(!unit(s,s.passant.id)||unit(s,s.passant.id)?.role!=='pawn'||s.passant.id===piece.id))delete s.passant
  events.push({kind:'rune',sign:kind,sq:rune.sq,piece:{...piece},old,other:other?{...other}:undefined})
  s.quiet=0
  return true
}
