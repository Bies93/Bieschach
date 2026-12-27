export type Side = 'ivory' | 'onyx'
export type Role = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king'
export type Promotion = Exclude<Role, 'king' | 'pawn'>
export type Mode = 'company' | 'custom'
export type Difficulty = 'squire' | 'knight' | 'lord'
export type Square = number // a1=0 .. h8=63
export type Bonus = 'shot' | 'ward' | 'recall'
export type ShotResult = 'hit' | 'block' | 'counter' | 'miss'
export type Sign = 'crown' | 'storm' | 'turncoat' | 'swap'
export interface Rune { kind:Sign; sq:Square; until:number }
export interface Twist {
  kind:Sign
  piece:Pick<Piece,'role'|'sq'|'side'>
  other?:Pick<Piece,'role'|'sq'|'side'>
  role?:Role
}
export type Reason = 'annihilation' | 'blockade' | 'mate' | 'stalemate' | 'repetition' | 'fifty' | 'material'
export interface Config {
  mode: Mode
  stage: number
  difficulty: Difficulty
  seed: number
}
export interface Piece {
  id: number
  side: Side
  role: Role
  sq: Square
  moved: boolean
  ward?: boolean
}
export interface Move {
  id: number
  from: Square
  to: Square
  capture?: number
  promote?: Promotion
  castle?: { rook: number; to: Square }
}
export interface BoardState {
  config: Config
  pieces: Piece[]
  passant?: { id: number; sq: Square }
}
export interface Entry {
  move: Move
  role: Role
  side: Side
  capture?: Role
  bonus?: {kind: Bonus; target: Square | null; role?: Role; hit?: boolean; result?:ShotResult; head?:boolean; roll?:number; chance?:number; legacy?:boolean}
  twist?: Twist
  check?: boolean
}
export interface State extends BoardState {
  example?:true
  turn: number
  phase: 'player' | 'enemy' | 'over'
  winner?: Side | 'draw'
  reason?: Reason
  rng: number
  bonus?: { kind: Bonus; actor: number; options?: Bonus[] }
  charge: Record<Side,number>
  rune?: Rune
  lastSign?: Sign
  // Validated v0.2.1 commands before this game adopted the new rules.
  legacy?: {count:number;open:boolean}
  dry: Record<Side, number>
  recalled: Record<Side, boolean>
  grave: Piece[]
  history: Entry[]
  positions: string[]
  quiet: number
}
export interface Aim { sq: Square | null; id?: number; head?: boolean }
export type BattleEvent =
  | { kind: 'move'; move: Move; piece: Piece; victim?: Piece }
  | { kind: 'damage'; piece: Piece; head: boolean; cause: 'rifle' | 'enemy' | 'melee' }
  | { kind: 'cast'; from: number; aim: Aim }
  | { kind: 'volley'; from: number; to: number; hit: boolean }
  | { kind: 'clash'; result:'counter'|'block'; actor:Piece; defender:Piece }
  | { kind: 'rune'; sign:Sign; sq:Square; piece:Piece; other?:Piece; old?:Piece }
  | { kind: 'promotion'; piece: Piece }
  | { kind: 'summon'; piece: Piece; origin: number }
  | { kind: 'ward'; piece: Piece; origin: number }
export type Events = BattleEvent[]

export const roster:Role[]=['king','queen','bishop','knight','rook','pawn']
export const roles: Record<Role,string> = {
  pawn:'Bauer', rook:'Turm', knight:'Springer', bishop:'Läufer', queen:'Dame', king:'König'
}
export const value: Record<Role,number> = { pawn: 1, knight: 3.2, bishop: 3.3, rook: 5, queen: 9, king: 4 }
export const notation: Record<Role,string> = { king:'K', queen:'D', rook:'T', bishop:'L', knight:'S', pawn:'' }
export const bonusNames: Record<Bonus,string> = {shot:'Duell',ward:'Schild',recall:'Aufgebot'}
export const file = (sq: Square) => sq & 7
export const rank = (sq: Square) => sq >> 3
export const square = (x: number,y: number) => y*8+x
export const valid = (x: number,y: number) => x>=0 && x<8 && y>=0 && y<8
export const coord = (sq: Square) => 'abcdefgh'[file(sq)] + (rank(sq)+1)
export const parse = (s: string) => square(s.toLowerCase().charCodeAt(0)-97,Number(s[1])-1)
export const opposite = (side: Side):Side => side === 'ivory'?'onyx':'ivory'
export const sideName = (side:Side)=>side==='ivory'?'Elfenbein':'Onyx'
export const at = (s: BoardState, sq: Square) => s.pieces.find(p=>p.sq===sq)
export const unit = (s: BoardState, id: number) => s.pieces.find(p=>p.id===id)
export const army = (s: BoardState, side: Side) => s.pieces.filter(p=>p.side===side)
export const king = (s: BoardState, side: Side) => s.pieces.find(p=>p.side===side && p.role==='king')
export const distance = (a: Square,b: Square) => Math.max(Math.abs(file(a)-file(b)),Math.abs(rank(a)-rank(b)))
export const sideToMove = (s:State):Side => s.phase==='enemy'?'onyx':'ivory'
export const last = (s:State) => s.history.at(-1)
export function material(s: BoardState, side:Side){
  let sum=0
  for(const p of s.pieces)if(p.side===side)sum+=value[p.role]
  return Math.round(sum*10)/10
}
export function random(s: State) {
  let n = s.rng | 0
  n ^= n << 13; n ^= n >>> 17; n ^= n << 5
  s.rng = n >>> 0
  return s.rng / 4294967296
}
