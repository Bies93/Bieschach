import {Vector3} from 'three'
import {Forge,Steel as M,TAU,offset,polar,type Point} from './forge'

/** Texture a curved section in the atlas without projecting through the
 * reverse face. The same gold on blue steel appears on the army's pauldrons. */
const atlas=(g:Forge,columns:number,rows:number,bounds:number[],surface:(u:number,v:number)=>Point)=>{
  const [x0,y0,x1,y1]=bounds,base=g.uv.length
  g.grid(M.Gilt,columns,rows,surface)
  let idx=base
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    g.uv[idx++]=(x0+(x1-x0)*i/columns)/1254
    g.uv[idx++]=1-(y0+(y1-y0)*j/rows)/1254
  }
}

/** Tapered vambrace and riveted lames. The embossed lion is raised above
 * the steel, its relief aligned to the face in the goldsmith's panel. */
export function vambrace(g:Forge,start:Point,wrist:Point){
  g.axial(start,wrist,len=>{
    const observer=new Vector3(-.25,.25,.58).applyMatrix4(g.transform.clone().invert())
    const axis=Math.atan2(observer.x,observer.z)
    const n=g.low?16:32
    g.loft(M.Mail,[[0,.106],[len*.76,.062],[len,.054],[len+.034,.052]],n)
    g.loft(M.Armor,[[.031,.118],[len*.32,.103],[len*.723,.076],[len-.035,.062],[len-.014,.06]],n)
    const cuff=Math.min(.121,len*.24)
    const top=len-cuff
    const base=top-Math.min(.244,len*.528)
    const shell=(u:number,v:number,add=0):Point=>{
      const a=axis+(u-.5)*Math.PI*1.126
      const warp=Math.cos((u-.5)*Math.PI)
      const emboss=Math.sqrt((u-.5)**2+(.614-v)**2)
      const height=(.016*Math.exp(-(emboss**2)/.039)+.012*Math.exp(-((u-.5)**2+(.571-v)**2)/.0048))*warp
      const r=.117-.038*v+height+add
      return polar(r,a,base+(top-base)*v-.041*(1-v)*warp**5)
    }
    atlas(g,n,g.low?10:21,[635,614,1247,8],(u,v)=>shell(u,v))
    for(const edge of [0,1]){
      g.grid(M.Brass,n,4,(u,v)=>shell(u,edge+(v-.5)*.032,.0033*Math.sin(Math.PI*v)))
      g.grid(M.Trim,3,11,(u,v)=>shell(edge+(u-.5)*.025,v,.0041*Math.sin(Math.PI*u)))
    }
    const collar=(u:number,v:number,h=0):Point=>{
      const a=axis+(u-.5)*Math.PI
      const r=.087+.0055*Math.cos(Math.PI*.5*(v+.1))-.013*v+h
      return polar(r,a,top+v*cuff*.591)
    }
    for(const side of [0,1])atlas(g,n,5,[6,1085,619,916],(u,v)=>collar(side+u,v))
    for(const [at,r,w] of [[base,.122,.009],[top,.095,.0062],[top+cuff*.565,.081,.005]]){
      const h=at
      g.loft(M.Brass,[[h-w,r-.009],[h-w*.62,r],[h+w*.59,r],[h+w,r-.008]],n)
    }
    if(!g.low)for(let k=0;k<8;k++){
      const p=collar((k+.5)*.25,.517,.001)
      g.ball(M.Brass,p,.0047,.0047,.0047,7,5)
    }
    for(let i=0;i<3;i++){
      const h=top+cuff*(.562+i*.164)
      const pad=(u:number,v:number,extra=0)=>polar(.077-.0047*i-.0037*v+.003*Math.sin(v*Math.PI)+extra,
        axis+u*TAU,h+cuff*.207*v+.0064*Math.cos(TAU*u))
      g.grid(M.Gun,n,4,(u,v)=>pad(u,v),true)
      g.grid(M.Trim,n,1,(u,v)=>pad(u,.8+v*.143,.00045),true)
    }
  })
}

/** Plates on the back of the hand clear the stock of all long weapons. */
export function handGuard(g:Forge,p:Point){
  const skin=(u:number,v:number,lift=0):Point=>{
    const angle=(u-.5)*2.823-.617
    const r=.065+.011*Math.sin(Math.PI*v)+lift
    return offset(p,.022+r*Math.sin(angle)+.016*v,.031+r*Math.cos(angle),.003-.092*v-.011*Math.sin(Math.PI*u))
  }
  atlas(g,22,10,[17,611,604,54],(u,v)=>skin(u,v))
  for(const t of [0,1]){
    g.grid(M.Brass,22,3,(u,v)=>skin(u,t+(v-.5)*.072,.0024*Math.sin(v*Math.PI)))
    g.grid(M.Trim,3,10,(u,v)=>skin(t+(u-.5)*.039,v,.0027*Math.sin(u*Math.PI)))
    for(const v of [.134,.897])g.ball(M.Brass,skin(.087+.823*t,v,.002),.0042,.0042,.0042,7)
  }
}
