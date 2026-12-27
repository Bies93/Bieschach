import {coord,roles,file,rank,square,valid,opposite,unit,type BoardState,type Piece,type Side,type Move,type Promotion} from './model'

const rookLines = [[1,0],[0,1],[-1,0],[0,-1]]
const bishopLines = [[1,1],[1,-1],[-1,1],[-1,-1]]
const queenLines = [...rookLines,...bishopLines]
const knightLines = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]
export const promotions:Promotion[]=['queen','rook','bishop','knight']
type Cell = Piece | undefined
type Passant = BoardState['passant']
interface Undo {
  actor:Piece
  wasMoved:boolean
  rook?:Piece
  captured?:Piece
  captureSq?:number
  passant:Passant
  ward?:Piece
}

function strikes(cells:Cell[],p:Piece,sq:number) {
  if(p.sq===sq||p.sq<0)return false
  const x=file(p.sq), y=rank(p.sq), dx=file(sq)-x, dy=rank(sq)-y
  const ax=Math.abs(dx), ay=Math.abs(dy)
  switch(p.role) {
    case 'pawn':return ax===1 && dy===(p.side==='ivory'?1:-1)
    case 'knight':return ax*ay===2
    case 'king':return Math.max(ax,ay)===1
    case 'bishop':if(ax!==ay)return false; break
    case 'rook':if(ax&&ay)return false; break
    case 'queen':if(ax&&ay&&ax!==ay)return false; break
  }
  const stride=Math.sign(dx)+8*Math.sign(dy)
  for(let n=p.sq+stride;n!==sq;n+=stride)if(cells[n])return false
  return true
}

/** The UI, replay validator and search all use this exact move generator.
 * A Position owns its own pieces. Speculative play cannot mutate a live game. */
export class Position {
  cells:Cell[]=Array(64)
  teams:Record<Side,Piece[]>={ivory:[],onyx:[]}
  crowns:Record<Side,Cell>={ivory:undefined,onyx:undefined}
  classic:boolean
  passant:Passant
  ward?:Piece
  constructor(s:BoardState){
    this.classic=s.config.mode==='custom'
    this.passant=s.passant
    for(const original of s.pieces){
      const p={...original}
      this.cells[p.sq]=p
      this.teams[p.side].push(p)
      if(p.role==='king')this.crowns[p.side]=p
      if(p.ward)this.ward=p
    }
  }
  attacked(sq:number,by:Side){
    for(const p of this.teams[by])if(strikes(this.cells,p,sq))return true
    return false
  }
  inCheck(side:Side){
    const crown=this.crowns[side]
    return !!crown&&crown.sq>=0&&this.attacked(crown.sq,opposite(side))
  }
  // The b-file must be clear for the rook but need not be safe. Only the
  // king's route must be safe, including in the last-banner variant.
  castleProblem(side:Side,to:number):string|undefined{
    const home=side==='ivory'?4:60,d=Math.sign(to-home)
    const king=this.crowns[side],corner=home+(d<0?-4:3),rook=this.cells[corner]
    if(!king||king.sq!==home||king.moved||Math.abs(to-home)!==2)return 'Der König muss ungezogen auf '+coord(home)+' stehen.'
    if(rook?.role!=='rook'||rook.side!==side||rook.moved)return 'Auf '+coord(corner)+' fehlt der ungezogene Turm.'
    for(let sq=home+d;sq!==corner;sq+=d){
      const piece=this.cells[sq]
      if(piece)return roles[piece.role]+' auf '+coord(sq)+' blockiert den Weg.'
    }
    for(let sq=home;sq!==to+d;sq+=d){
      if(this.attacked(sq,opposite(side)))return 'Das Königsfeld '+coord(sq)+' ist angegriffen.'
    }
  }
  make(m:Move):Undo{
    const cells=this.cells, p=cells[m.from]!
    const state:Undo={actor:p,wasMoved:p.moved,passant:this.passant,ward:this.ward}
    if(m.capture!=null){
      const target=cells[m.to]??cells[m.to+(p.side==='ivory'?-8:8)]!
      state.captured=target
      state.captureSq=target.sq
      cells[target.sq]=undefined
      target.sq=-1
    }
    if(m.castle){
      const from=m.from+(m.to>m.from?3:-4)
      const rook=state.rook=cells[from]!
      cells[from]=undefined
      cells[m.castle.to]=rook
      rook.sq=m.castle.to;rook.moved=true
    }
    this.passant=p.role==='pawn'&&Math.abs(m.from-m.to)===16?{id:p.id,sq:(m.to+m.from)/2}:undefined
    this.ward=undefined
    cells[m.from]=undefined;cells[m.to]=p
    p.sq=m.to;p.moved=true
    if(m.promote)p.role=m.promote
    return state
  }
  undo(m:Move,state:Undo){
    const p=state.actor,cells=this.cells
    p.sq=m.from;p.moved=state.wasMoved
    if(m.promote)p.role='pawn'
    cells[m.from]=p;cells[m.to]=undefined
    if(state.captured){
      const target=state.captured
      target.sq=state.captureSq!
      cells[target.sq]=target
    }
    if(state.rook){
      const rook=state.rook
      cells[rook.sq]=undefined
      rook.sq=m.from+(m.to>m.from?3:-4)
      cells[rook.sq]=rook;rook.moved=false
    }
    this.passant=state.passant
    this.ward=state.ward
  }
  moves(side:Side,only?:number,tactical=false){
    const list:Move[]=[],cells=this.cells
    for(const p of this.teams[side]){
      const from=p.sq
      if(from<0||only!=null&&only!==p.id)continue
      const x=file(from),y=rank(from)
      const add=(to:number,victim?:Piece,castle?:Move['castle'])=>{
        if(victim&&(victim.side===side||victim===this.ward||this.classic&&victim.role==='king'))return
        const promotion=p.role==='pawn'&&(to<8||to>55)
        if(tactical&&!victim&&!promotion)return
        const m:Move={id:p.id,from,to}
        if(victim)m.capture=victim.id
        if(castle)m.castle=castle
        if(promotion)m.promote='queen'
        if(this.classic){
          const state=this.make(m)
          const illegal=this.inCheck(side)
          this.undo(m,state)
          if(illegal)return
        }
        list.push(m)
        if(promotion)for(let i=1;i<4;i++)list.push({...m,promote:promotions[i]})
      }
      if(p.role==='pawn'){
        const dy=side==='ivory'?1:-1,next=y+dy
        if(next<0||next>7)continue
        const to=square(x,next)
        if(!cells[to]){
          add(to)
          const long=to+dy*8
          if(!p.moved&&y===(dy===1?1:6)&&!cells[long])add(long)
        }
        for(const shift of [-1,1]){
          if(!valid(x+shift,next))continue
          const t=to+shift, other=cells[t]
          if(other)add(t,other)
          else if(t===this.passant?.sq){
            const pawn=cells[t-8*dy]
            if(pawn?.role==='pawn'&&pawn.id===this.passant.id)add(t,pawn)
          }
        }
        continue
      }
      const lines=p.role==='knight'?knightLines:p.role==='bishop'?bishopLines:p.role==='rook'?rookLines:queenLines
      const limit=p.role==='knight'||p.role==='king'?1:7
      for(const [dx,dy] of lines){
        for(let n=1;n<=limit;n++){
          const fx=x+dx*n,fy=y+dy*n
          if(!valid(fx,fy))break
          const t=square(fx,fy),other=cells[t]
          add(t,other)
          if(other)break
        }
      }
      if(!tactical&&p.role==='king'&&!p.moved&&from===(side==='ivory'?4:60)){
        for(const d of [-1,1]){
          const to=from+2*d
          if(this.castleProblem(side,to))continue
          const rook=cells[from+(d<0?-4:3)]!
          add(to,undefined,{rook:rook.id,to:from+d})
        }
      }
    }
    return list
  }
  insufficient(){
    // Same-colour bishops can also arise through underpromotion.
    let minors=0,knights=0,colour=-1
    for(const p of this.cells){
      if(!p||p.role==='king')continue
      if(p.role==='knight')knights++
      else if(p.role==='bishop'){
        const c=(file(p.sq)+rank(p.sq))%2
        if(colour>=0&&colour!==c)return false
        colour=c
      }else return false
      minors++
    }
    return minors<2||knights===0
  }
  key(side:Side,moves?:Move[]){
    // Only rights that change a legal continuation distinguish positions.
    let id=side[0]
    for(const p of this.cells){
      if(!p){id+='.';continue}
      const ch=p.role==='knight'?'n':p.role[0]
      id+=p.side==='ivory'?ch.toUpperCase():ch
    }
    for(const colour of ['ivory','onyx'] as const){
      const k=this.crowns[colour]
      if(!k||k.sq<0||k.moved)continue
      for(const delta of [-4,3]){
        const rook=this.cells[k.sq+delta]
        if(rook&&rook.role==='rook'&&rook.side===colour&&!rook.moved)id+='r'+rook.sq
      }
    }
    if(this.ward)id+='w'+this.ward.sq
    if(this.passant&&(moves??this.moves(side)).some(m=>m.capture===this.passant!.id&&m.to===this.passant!.sq))id+='e'+this.passant.sq
    return id
  }
}
export const movesOf=(s:BoardState,p:Piece)=>new Position(s).moves(p.side,p.id)
export const allMoves=(s:BoardState,side:Side)=>new Position(s).moves(side)
export function attackers(s:BoardState,sq:number,by:Side){
  const pos=new Position(s)
  return s.pieces.filter(p=>p.side===by&&strikes(pos.cells,p,sq))
}
export function afterMove<T extends BoardState>(s:T,m:Move):T{
  const actor=unit(s,m.id)!
  const pieces=s.pieces.filter(u=>u.id!==m.capture).map(u=>{
    if(u.id===actor.id)return {...u,sq:m.to,role:m.promote||u.role,moved:true,ward:undefined}
    if(u.id===m.castle?.rook)return {...u,sq:m.castle.to,moved:true,ward:undefined}
    return u.ward?{...u,ward:undefined}:u
  })
  const passant=actor.role==='pawn'&&Math.abs(m.from-m.to)===16?{id:actor.id,sq:(m.to+m.from)/2}:undefined
  return {...s,pieces,passant}
}
