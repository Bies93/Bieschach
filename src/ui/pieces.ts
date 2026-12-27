import type {Piece,Role,Side} from '../engine/model'
import {paths} from './icons'

// Silhouettes remain readable at phone size, independent of installed fonts.
const shapes:Record<Role,[string,string]>={
  pawn:['M6 22v-2q0-1.6 2.2-2.7L10 12H8v-2h1.3a4.7 4.7 0 1 1 5.4 0H16v2h-2l1.8 5.3Q18 18.4 18 20v2Z','M8 18.3h8M9 12h6'],
  bishop:['M4 22v-2l3.8-2.9V15C5.4 13 5 9.5 8 6l4-4.1 2.6 2.8-4 5.5 1.4 1 3.9-4.9C19 10 18.5 13 16.2 15v2.1L20 20v2Z','M7 15h10m-9 2h8'],
  rook:['M4 22v-3l2.4-2 .9-7L4 8V2h3.5v3h2.7V2h3.6v3h2.7V2H20v6l-3.3 2 .9 7 2.4 2v3Z','M6 9h12M6.5 17h11M5 19.5h14'],
  knight:['M4 22v-2L6 18c.6-4 4.8-5.8 5.6-9L5 13.4 2.3 11 8 4.4 7 1l4.8 2C21 2.4 22 13.5 19 18l1 2v2Z','M6 18h13 M9.3 6.7h.45 M13 5c4.4.3 6 6.1 4.3 9.8'],
  queen:['M4.3 22v-2.4l2.3-3-4.8-11 5.4 4.7L8 4.2l3 5.3 1-7.3 1 7.3 3-5.3.8 6.1 5.4-4.7-4.8 11 2.3 3V22Z','M6 15.2h12M6.4 17.4h11.2'],
  king:['M5 22v-2l1.4-3.2L2.6 11C1 7.3 6.7 5 10.8 9.1V6H8.3V3.8h2.5V1h2.4v2.8h2.5V6h-2.5v3.1C17.3 5 23 7.3 21.4 11l-3.8 5.8L19 20v2Z','M6.4 17q5.6-2.1 11.2 0 M5.8 19.2q6.2-1.4 12.4 0 M12 10v4']
}
const fill=new Map<Role,Path2D>(),etch=new Map<Role,Path2D>()
const shield=new Path2D(paths.shield)
export const palette:Record<Side,{base:string;rim:string;ink:string;glow:string}>={
  ivory:{base:'#fff0cc',rim:'#fff4cf',ink:'#152536',glow:'#88ebff'},
  onyx:{base:'#32131a',rim:'#ff9877',ink:'#ffb49a',glow:'#ff7457'}
}

/** Cached medals keep the 2D layer inexpensive even at native monitor DPI. */
const atlas=new Map<string,HTMLCanvasElement>()
function medal(role:Role,side:Side,d:number){
  const key=role+side+d
  const cached=atlas.get(key)
  if(cached)return cached
  if(atlas.size>150)atlas.clear()
  const stamp=document.createElement('canvas')
  stamp.width=stamp.height=d
  const c=stamp.getContext('2d')!
  const {base,rim,ink}=palette[side]
  c.scale(d/36,d/36)
  const disc=(r:number,colour:string|CanvasGradient)=>{
    c.fillStyle=colour
    c.beginPath();c.arc(18,18,r,0,Math.PI*2);c.fill()
  }
  disc(17.85,'#020812dc')
  disc(16.24,rim)
  const depth=c.createLinearGradient(0,3,0,35)
  depth.addColorStop(0,side==='ivory'?'#fffae7':'#58252b')
  depth.addColorStop(.55,base)
  depth.addColorStop(1,side==='ivory'?'#d7ad69':'#160d17')
  disc(14.86,depth)
  if(!fill.has(role)){
    fill.set(role,new Path2D(shapes[role][0]))
    etch.set(role,new Path2D(shapes[role][1]))
  }
  const scale=role==='pawn'?1:1.079
  c.translate(18-scale*12,18-scale*12)
  c.scale(scale,scale)
  c.lineJoin='round';c.lineCap='round'
  c.fillStyle=c.strokeStyle=ink
  c.lineWidth=.5
  c.fill(fill.get(role)!);c.stroke(fill.get(role)!)
  c.lineWidth=1.12;c.strokeStyle=base
  c.stroke(etch.get(role)!)
  if(role==='queen')for(const [x,y] of [[2.3,5.9],[8,4.6],[12,2.8],[16,4.6],[21.7,5.9]]){
    c.fillStyle=ink;c.beginPath();c.arc(x,y,1.25,0,Math.PI*2);c.fill()
  }
  atlas.set(key,stamp)
  return stamp
}

export function paintPiece(c:CanvasRenderingContext2D,p:Piece,x:number,y:number,d:number,dpr:number,show=true){
  if(show){
    const s=Math.max(24,Math.ceil(d*dpr/2)*2)
    const canvas=medal(p.role,p.side,s)
    c.drawImage(canvas,Math.round((x-d/2)*dpr)/dpr,Math.round((y-d/2)*dpr)/dpr,d,d)
  }
  if(p.ward){
    c.save()
    c.translate(x-d*(show?1.09:.48),y-d*.48)
    c.scale(d/28,d/28)
    c.lineJoin='round';c.lineCap='round';c.strokeStyle='#79f9ff';c.lineWidth=2.2
    c.fillStyle='#073959'
    c.fill(shield);c.stroke(shield)
    c.restore()
  }
}
