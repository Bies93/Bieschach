import {Position} from './chess'
import {available,bonusTargets,capacity,clearShot,odds,range} from './tactics'
import {possibleSign} from './runes'
import {at,unit,file,rank,opposite,distance,sideToMove,value,type Bonus,type State,type Piece,type Role,type Side,type Move} from './model'

// Values in centipawns. In Banner a king extends the reach of the guard.
const points:Record<Role,number>={pawn:100,knight:321,bishop:332,rook:505,queen:931,king:426}
const mate=30000
const searchLevels={
  squire:{depth:2,nodes:1300,classicNoise:92,noise:171,accuracy:.73},
  knight:{depth:4,nodes:15700,classicNoise:12,noise:15,accuracy:.88},
  lord:{depth:7,nodes:82000,classicNoise:3,noise:3,accuracy:.96}
}
const centre=(sq:number)=>7-Math.abs(file(sq)-3.5)-Math.abs(rank(sq)-3.5)
const pieceTable=(p:Piece,ending:boolean)=>{
  const y=p.side==='ivory'?rank(p.sq):7-rank(p.sq)
  const x=file(p.sq),central=centre(p.sq)
  switch(p.role){
    case 'pawn':return y*(ending?10:4)+central*3+Math.max(0,y-3)**2*7+Number((x===3||x===4)&&y>=3)*19
    case 'knight':return 8*central-16*Number(x===0||x===7)-13*Number(y===0)
    case 'bishop':return 4*central-12*Number(y===0)
    case 'rook':return (y===6?26:0)+central*2
    case 'queen':return central*2-Number(y>=3&&!ending)*9
    case 'king':return ending?7*central:((x===6||x===2)&&y===0?36:0)-y*12-central*4
  }
}
function evaluation(pos:Position,side:Side,ending:boolean){
  let score=0,ivory=0,onyx=0
  for(const colour of ['ivory','onyx'] as const){
    let army=0,bishops=0
    const ours=pos.teams[colour],theirs=pos.teams[opposite(colour)]
    for(const p of ours)if(p.sq!==-1){
      let point=points[p.role]+pieceTable(p,ending)
      if(p.role==='bishop')bishops++
      if(p.role==='pawn'){
        const x=file(p.sq)
        let support=false,passed=true
        for(const other of ours)if(other.sq>=0&&other.role==='pawn'&&other!==p){
          const files=Math.abs(file(other.sq)-x)
          if(files===0)point-=7
          if(files===1)support=true
        }
        if(!support)point-=10
        for(const other of theirs)if(other.sq>=0&&other.role==='pawn'&&Math.abs(file(other.sq)-x)<2&&
          (colour==='ivory'?other.sq>p.sq:other.sq<p.sq)){passed=false;break}
        if(passed)point+=ending?38:14
      }
      army+=point
    }
    if(bishops>=2)army+=24
    if(colour==='ivory')ivory=army
    else onyx=army
  }
  score=ivory-onyx
  if(ending&&Math.abs(score)>110){
    const strong=score>0?'ivory':'onyx',weak=opposite(strong)
    const actors=pos.teams[strong],victims=pos.teams[weak]
    // A lone king has to be driven to the edge. Distance to the nearest
    // chessman alone rewards chasing him with the queen for dozens of moves.
    const bare=pos.classic&&victims.every(q=>q.sq<0||q.role==='king')&&
      actors.some(q=>q.sq>=0&&(q.role==='rook'||q.role==='queen'))
    if(bare){
      const target=pos.crowns[weak]!.sq,ours=pos.crowns[strong]!.sq
      const x=file(target),y=rank(target)
      const edge=Math.min(x,y,7-x,7-y)
      const dx=Math.abs(file(ours)-x),dy=Math.abs(rank(ours)-y)
      const squeeze=44*(3-edge)+11*(7-centre(target))+
        19*(7-Math.max(dx,dy))-6*Math.min(dx,dy)
      score+=(strong==='ivory'?1:-1)*squeeze
    }
    let spread=0
    for(const p of victims)if(p.sq>=0){
      let nearest=8
      for(const q of actors)if(q.sq>=0)nearest=Math.min(nearest,distance(q.sq,p.sq))
      spread+=nearest*8+centre(p.sq)*3
    }
    score-=(score>0?1:-1)*spread
  }
  return (side==='ivory'?score:-score)+6
}

// Independent variation avoids consuming the stream used for bonus offers.
function noise(s:State,index:number){
  let x=(s.config.seed+Math.imul(s.history.length+1,0x6d2b79f5)+Math.imul(index,7919))|0
  x=Math.imul(x^(x>>>16),0x45d9f3b)
  x=Math.imul(x^(x>>>16),0x45d9f3b)
  return ((x^(x>>>16))>>>0)/4294967296
}

type Score = {depth:number;score:number;bound:'exact'|'lower'|'upper';best:Move}
const same=(m:Move,n?:Move)=>n?.from===m.from&&n.to===m.to&&n.promote===m.promote
function order(pos:Position,m:Move,best?:Move,killer?:Move){
  if(same(m,best))return 1e6
  const p=pos.cells[m.from]!,victim=pos.cells[m.to]
  return (m.capture!=null?10000+10*(victim?points[victim.role]:100)-points[p.role]:0)+
    (m.promote?4000+points[m.promote]:0)+(m.castle?130:0)+(same(m,killer)?2000:0)+centre(m.to)-centre(m.from)
}
function sort(pos:Position,moves:Move[],best?:Move,killer?:Move){
  const weighted=moves.map(m=>({m,weight:order(pos,m,best,killer)}))
  weighted.sort((a,b)=>b.weight-a.weight)
  return weighted.map(x=>x.m)
}

// Lower ranks sometimes act on the immediate prize alone. They can see an
// exchange but may overlook a defender, an exposed flank or a fork. They
// still take a winning capture. No decision depends on who is ahead.
function impulse(s:State,pos:Position,side:Side,moves:Move[]){
  const foe=opposite(side)
  let best=moves[0],lead=-Infinity
  for(const m of moves){
    if(m.capture!=null&&pos.teams[foe].length===1)return m
    const attacker=pos.cells[m.from]!,target=m.capture!=null?unit(s,m.capture):null
    const prize=target?points[target.role]:0
    const sign=s.rune?.sq===m.to&&possibleSign(s,side,s.rune.kind)?178:0
    const develop=!attacker.moved&&attacker.role!=='pawn'?20:0
    const danger=pos.attacked(m.to,foe)&&noise(s,2191+m.to)<.38?points[attacker.role]*.62:0
    const score=prize+sign+develop+(m.promote?points[m.promote]-100:0)+(m.castle?76:0)+
      13*centre(m.to)+noise(s,64*m.from+m.to)*176-danger
    if(score>lead){best=m;lead=score}
  }
  return best
}

/** Iterative deepening with a deterministic node budget. Only finished
 * iterations are used. The AI knows the position, never the next bonus. */
export function chooseMove(s:State,budget?:number):Move|undefined{
  if(s.phase==='over'||s.bonus)return
  const pos=new Position(s),side=sideToMove(s)
  const moves=pos.moves(side)
  if(moves.length<2)return moves[0]
  const limits=searchLevels[s.config.difficulty]
  const cap=budget??limits.nodes,table=new Map<string,Score>()
  const killers:Move[]=[],seen=new Map<string,number>()
  for(const key of s.positions)seen.set(key,(seen.get(key)??0)+1)
  const ending=s.pieces.length<13
  // The board, the current charge and the public sign are all Onyx sees.
  // No simulation inside the search gets to inspect a future die roll.
  const novice=s.config.difficulty==='squire'
  const hasty=novice?noise(s,14921)<.58:s.config.difficulty==='knight'&&noise(s,41179)<.26
  if(!pos.classic&&hasty)return impulse(s,pos,side,moves)
  const imprecise=!pos.classic&&novice&&s.history.length>1&&noise(s,9059)<.29
  const terrain=new Map<Move,number>()
  if(!pos.classic)for(const m of moves){
    let extra=0
    if(m.to===s.rune?.sq&&!m.capture&&!m.castle&&!m.promote&&possibleSign(s,side,s.rune.kind)){
      const worth={crown:236,turncoat:171,storm:149,swap:43}[s.rune.kind]
      extra=worth*(novice?.58:.91)
    }else if(s.charge[side]>=capacity-1&&!m.capture&&!novice){
      const shooter=pos.cells[m.from]!
      let best=0
      for(const p of pos.teams[opposite(side)]){
        if(p.ward||distance(m.to,p.sq)>range||!clearShot(s,m.to,p.sq,m.from))continue
        const pct=odds(m.to,p)
        best=Math.max(best,(pct.hit*value[p.role]-pct.counter*value[m.promote??shooter.role]))
      }
      extra=Math.min(204,best*.68)
    }
    terrain.set(m,extra)
  }
  const stop=Symbol('budget')
  let nodes=0
  function search(us:Side,depth:number,ply:number,alpha:number,beta:number):number{
    if(++nodes>cap)throw stop
    const them=opposite(us)
    if(!pos.classic&&!pos.teams[us].some(p=>p.sq>=0))return -mate+ply
    const inCheck=pos.classic&&pos.inCheck(us)
    const quiet=depth<=0&&!inCheck
    if(quiet&&pos.classic&&ending&&pos.teams[us].every(p=>p.sq<0||p.role==='king')&&!pos.moves(us).length)return 0
    if(quiet||depth<=-5){
      const standing=evaluation(pos,us,ending)
      if(depth<=-5||standing>=beta)return standing
      if(standing>alpha)alpha=standing
    }
    const key=depth>0?pos.key(us):''
    const visits=key?seen.get(key)??0:0
    if(visits>=2)return 0
    const old=key&&!visits?table.get(key):undefined
    if(old&&old.depth>=depth&&(old.bound==='exact'||(old.bound==='upper'?old.score<=alpha:old.score>=beta)))return old.score
    const responses=pos.moves(us,undefined,quiet)
    if(!responses.length)return quiet?alpha:inCheck||!pos.classic?-mate+ply:0
    if(pos.classic&&ending&&pos.insufficient())return 0
    const initial=alpha
    let best:Move|undefined
    if(key)seen.set(key,visits+1)
    for(const m of sort(pos,responses,old?.best,killers[ply])){
      const undo=pos.make(m)
      const score=-search(them,depth-1,ply+1,-beta,-alpha)
      pos.undo(m,undo)
      if(score>alpha){alpha=score;best=m}
      if(alpha>=beta){if(m.capture==null)killers[ply]=m;break}
    }
    if(key){
      if(visits)seen.set(key,visits)
      else{
        seen.delete(key)
        if(best&&Math.abs(alpha)<mate-60)table.set(key,{depth,score:alpha,best,bound:alpha>=beta?'lower':alpha<=initial?'upper':'exact'})
      }
    }
    return alpha
  }
  let best:Move|undefined
  const foe=opposite(side)
  try{
    for(let depth=1;depth<=(imprecise?1:limits.depth);depth++){
      let lead=-Infinity,pick:Move|undefined
      for(const move of sort(pos,moves,best)){
        const undo=pos.make(move)
        const key=pos.key(foe),past=seen.get(key)??0
        // Check terminal root replies even at the shallowest level.
        const responses=pos.moves(foe)
        const variation=(noise(s,64*move.from+move.to)-.5)*(pos.classic?limits.classicNoise:imprecise?459:limits.noise)
        let score:number
        if(!responses.length)score=pos.classic&&!pos.inCheck(foe)?0:mate
        else if(past>=2||pos.classic&&pos.insufficient()||
            s.quiet>=99&&!undo.captured&&undo.actor.role!=='pawn'&&!move.promote)score=0
        else{
          const bias=variation-past*25+(terrain.get(move)??0)
          score=-search(foe,depth-1,1,-mate,Math.min(mate,-lead+bias))+bias
        }
        pos.undo(move,undo)
        if(score>lead){lead=score;pick=move}
        if(lead===mate)return move
      }
      if(pick)best=pick
      if(lead>mate-60)break
    }
  }catch(e){if(e!==stop)throw e}
  return best??moves[0]
}

// The computer can hold a loaded shot. Giving up a queen for a remote
// pawn is rarely good, even when there's a perfectly clear line of fire.
export function chooseBonus(s:State){
  let kind:Bonus|undefined=s.bonus?.kind,target:number|null=null
  if(!s.bonus)return {kind,target,hit:false,head:false}
  const us=sideToMove(s),them=opposite(us),pos=new Position(s)
  const novice=s.config.difficulty==='squire'
  const actor=unit(s,s.bonus.actor)!
  const alone=pos.teams[them].length===1
  let best=novice?.3:.19
  for(const k of available(s))for(const sq of bonusTargets(s,k)){
    const p=at(s,sq),atRisk=pos.attacked(sq,them),covered=pos.attacked(sq,us)
    let worth=0
    if(k==='recall'){
      worth=atRisk?(covered?2.3:1.07):4.18
    }else if(k==='ward'){
      if(!atRisk)continue
      worth=value[p!.role]*(covered?.39:.82)
    }else{
      const pct=odds(actor.sq,p!)
      worth=alone?14:(pct.hit*value[p!.role]-pct.counter*value[actor.role])/100
      if(pos.attacked(actor.sq,them))worth+=.67
      if(s.pieces.length<=6)worth+=.81
    }
    worth+=(noise(s,712+sq)-.5)*(novice?1.08:.13)
    if(worth>best){best=worth;target=sq;kind=k}
  }
  const hit=kind!=='shot'||noise(s,1337)<searchLevels[s.config.difficulty].accuracy
  const head=kind==='shot'&&hit&&noise(s,5120)<({squire:.08,knight:.21,lord:.42}[s.config.difficulty])
  return {target,kind,hit,head}
}
