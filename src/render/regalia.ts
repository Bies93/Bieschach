import {Forge,Joint as J,Steel as M,offset,lerp,TAU,type Point,sides} from './forge'
import type {Role} from '../engine/model'
import {kingWeapon} from './arsenal'
import {drape} from './mantle'
import {binding,enarmes,siegeFace,cabochon,girdle,armingSword,wrappedHaft,lanceHead,reliquaryBook} from './goldsmith'

export const hand=(d:number):Point=>[d*.327,.956,.047]
export function cloak(g:Forge,role:Role) {
  g.bone=J.Chest
  girdle(g)
  g.bone=J.Cloak
  const rank=role==='king'||role==='queen'
  const {half:w,length}=drape(role)
  const panels=g.far?11:g.low?20:52,h=g.far?3:g.low?6:16
  const cut=(u:number,v:number,add=0):Point=>{
    const f=u*2-1,wave=Math.sin(33.*u+v*1.1)
    const crease=Math.cos(u*48.-v*4.)
    const tuck=.063*Math.cos(u*8.15+v*1.31)
    const seam=Math.max(0,1-2.85*v)**2
    return [f*(w+v*.211)+.016*wave*v+.027*v*v,1.625-.034*f*f*seam-v*length+(v**4)*(.085*f*f+.039*wave+.024*crease)-.013*Math.cos(f*3.97),
      -.157-.113*Math.sin(v*2.7)-.133*v*v+(.086*f*f-.044)*seam+(wave*(.031+.037*v)+.015*crease)*(1-.766*seam)+v*tuck-add]
  }
  g.grid(M.Fabric,panels,h,(u,v)=>cut(u,v))
  const collar=g.uv.length
  // The curved yoke attaches the cape at the shoulder and covers the raw edge.
  const yoke=(u:number,v:number):Point=>offset(cut(u,0,.003),0,Math.sin(v*Math.PI)*.014-v*.018,.137*v)
  g.grid(M.Velvet,panels,g.low?2:6,(u,v)=>yoke(u,v))
  g.grid(M.Brass,panels,2,(u,v)=>offset(yoke(u,v*.043),0,.003,-.002))
  if(!g.low)for(const d of sides){
    const pin=yoke(.5+d*.392,0)
    g.ball(M.Brass,pin,.024,.021,.011)
    cabochon(g,offset(pin,0,0,-.008),.013,.017,.007,M.Cobalt,-1,false)
  }
  // UV also locates the matching point on the moving fabric. Pin the
  // yoke and gems, then bind the gilt bands to their actual warp and weft.
  for(let i=collar+1;i<g.uv.length;i+=2)g.uv[i]=0
  const band=(m:M,x:number,y:number,u0:number,v0:number,du:number,dv:number,z:number)=>{
    const start=g.uv.length
    g.grid(m,x,y,(u,v)=>cut(u0+u*du,v0+v*dv,z))
    for(let i=start;i<g.uv.length;i+=2){
      g.uv[i]=u0+g.uv[i]*du
      g.uv[i+1]=v0+g.uv[i+1]*dv
    }
  }
  for(const t of [.038,.074,.926,.962]){
    const du=t===.074||t===.926?.004:.014
    band(M.Trim,1,h,t-du*.5,0,du,1,.006)
  }
  band(M.Brass,panels,1,0,.921,1,.018,.009)
  band(M.Trim,panels,1,0,.956,1,.006,.009)
  if (rank||role==='bishop') {
    for(const d of sides) {
      g.bone=d<0?J.LSkirt:J.RSkirt
      const strip=(u:number,v:number,add=0):Point=>{
        const wobble=Math.cos(5.71*u+v)*.022+Math.cos(u*14+v*5)*.005+Math.sin(11.9*v+.52*d+u*.739)*v*.023
        return [d*(.007+u*(.119+v*.018)+v*v*.069),1.199-v*(role==='king'?.674:1.074)+v**4*(.1+.08*u),.178+Math.sin(v*Math.PI)*.074+.065*v+wobble*(.43+.61*v)+add]
      }
      g.grid(M.Fabric,g.low?5:10,h,(u,v)=>strip(u,v))
      for(const t of [.044,.929]) g.grid(M.Brass,1,h,(u,v)=>strip(t+u*.026,v,.004))
      g.grid(M.Trim,8,1,(u,v)=>strip(u,.953+v*.021,.004))
    }
  }
  if (rank) {
    g.bone=J.Chest
    // The hem curves around the nape, clears both pauldrons and tapers to the clasps.
    const fur=(u:number,v:number,raise=0):Point=>{
      const a=(u-.5)*4.54,t=v*2.82-1.19
      const end=Math.abs(u-.5)*2
      const q=1-.74*end**5
      const r=q*(.095+raise+.007*Math.sin(a*21.+t))*Math.sin(t)
      return [(.257+r)*Math.sin(a),1.606+(.092+raise)*Math.cos(t)*q+.025*Math.cos(a*1.6)+.011*Math.sin(13*a+t)+.052*Math.pow(Math.sin(a),4),
        -(.205+r)*Math.cos(a)-.014]
    }
    // A fitted undercollar anchors the fur to the gorget. The fur folds
    // inward at the rear instead of leaving a gap above the armour.
    g.loft(M.Velvet,[[1.54,.169,.145,-.057],[1.576,.216,.164,-.048],[1.622,.189,.144,-.027],[1.659,.12,.097,0]],28)
    g.grid(M.Fur,g.low?17:52,5,(u,v)=>{
      const p=fur(u,0)
      const target:Point=[p[0]*.714,p[1]-.063,p[2]*.676]
      return lerp(p,target,v)
    })
    const n=g.far?17:g.low?34:88
    g.grid(M.Fur,n,g.far?3:g.low?6:14,(u,v)=>fur(u,v))
    // Tapered locks lie in overlapping rows along the fibres of the mantle.
    const strata=g.far?0:g.low?1:6
    for(let layer=0;layer<strata;layer++){
      const count=g.low?63:237
      for(let i=0;i<count;i++){
        const key=i+layer*193
        const u=(i+.5+Math.sin(layer*3+i*78.23)*.39)/count
        const v=g.low?.669:.125+layer*.134+.063*Math.sin(key*53.56)
        const span=g.low?.012:.00138+.00133*Math.sin(key*1.41)**2
        const slope=.006*Math.cos(key*17.76+layer*7.35)
        const twirl=.0028*Math.sin(key*.773)
        const fall=g.low?.025:.014+.059*Math.sin(i*.9627+layer)**2
        const len=.21+.16*Math.sin(key*2.39)**2
        const tip=g.low?1.057:Math.min(1.11,v+len)
        g.grid(M.FurEdge,1,g.low?2:3,(a,b)=>{
          const s=u+(2*a-1)*span*(1.-b**1.87)+slope*b+twirl*Math.sin(5.43*b)
          const p=fur(s,Math.min(1.087,v+b*(tip-v)),.0002+.014*Math.sin(b*2.55)+.011*b*Math.cos(key))
          p[1]-=fall*b*b*(layer>3||g.low?1:.143)
          return p
        })
      }
    }
    for(const d of sides) {
      const fixing:Point=[d*.138,1.626,.099]
      g.rod(M.Brass,[d*.193,1.605,.053],fixing,.021,.029,9)
      g.ball(M.Gun,fixing,.043,.039,.017,13,9)
      g.gem(M.Brass,[d*.138,1.626,.103],.041,.039,.025,9)
      cabochon(g,[d*.138,1.626,.115],.022,.025,.018,M.Cobalt)
    }
  }
}
function longsword(g:Forge,grip:Point,d:number,down=false) {
  const end=offset(grip,d*.269,down?-.657:.641,down?.735:.707)
  g.axial(grip,end,(l)=>{
    const a:Point=[0,-.2,0],b:Point=[0,.134,0]
    g.rod(M.Leather,a,b,.023,.023,12)
    if(!g.far)for (let k=0;k<8;k++) g.band(M.Brass,a,b,k/9,.017,.024)
    g.gem(M.Trim,a,.038,.057,.032,8)
    g.gem(M.Garnet,offset(a,0,0,.03),.013,.028,.012)
    const guard:Point=[0,.111,0]
    for(const s of sides) {
      const tip=offset(guard,s*.145,.047,0)
      g.line(M.Trim,[guard,offset(guard,s*.058,.002,-.007),offset(guard,s*.093,-.012,0),tip],.016,8)
      g.gem(M.Brass,tip,.016,.027,.014,6)
    }
    armingSword(g,l)
    g.gem(M.Trim,guard,.043,.073,.021,7)
    cabochon(g,offset(guard,0,0,.026),.017,.023,.013,M.Cobalt)
  })
}
function bulwark(g:Forge,grip:Point,tower:boolean) {
  const center=offset(grip,-.053,tower?.016:.068,.129)
  const w=tower?.31:.247,h=tower?.541:.318
  const pt=(u:number,v:number,raise=0):Point=>{
    const t=(u-.5)*2
    const width=tower?1.-.103*Math.abs(2*v-1)**8:1.-.055*v-.873*Math.max(0,v)**3.61
    return offset(center,w*t*width,h*(1-2*v+(tower?.131:.095)*Math.cos(3*t)*(1-v)**3),
      -(.103*t*t*width+.044*v)*width+.012*Math.cos(2.61*v)+raise)
  }
  const n=g.far?5:g.low?10:22
  if(g.far){
    g.grid(tower?M.Pavise:M.Escutcheon,n,n,(u,v)=>pt(u,v))
    for(const f of [0,1]){
      g.grid(M.Trim,n,1,(u,v)=>pt(u,Math.abs(f-v*.031),.005))
      g.grid(M.Brass,1,n,(u,v)=>pt(Math.abs(f-u*.039),v,.005))
    }
    g.gem(M.Light,pt(.5,.36,.025),.029,.043,.017)
    return
  }
  for(const z of [-.025,0])g.grid(z===0?(tower?M.Pavise:M.Escutcheon):M.Hide,n,n,(a,b)=>pt(a,b,z))
  for(const f of [0,1]) {
    g.grid(M.Trim,1,n,(u,v)=>pt(f,v,-.024+u*.024))
    g.grid(M.Brass,n,1,(u,v)=>pt(u,f,-.024+v*.024))
    const x=f===0?.077:.923
    g.grid(M.Brass,1,n,(u,v)=>pt(f===0?.015+u*.026:.985-u*.026,v,-.028))
    g.grid(M.Brass,n,1,(u,v)=>pt(u,f===0?.017+v*.025:.983-v*.025,-.028))
    g.grid(M.Brass,1,n,(u,v)=>pt(x+(u-.5)*.006,v,-.027))
    for (let i=1;i<9;i++){
      if(g.low&&i%2)continue
      g.ball(M.Brass,pt(x,i/10,.012),.007,.007,.006,6,4)
      if(!g.low)g.ball(M.Brass,pt(x,i/10,-.034),.006,.006,.005,6,4)
    }
  }
  enarmes(g,pt,grip,tower)
  binding(g,pt,tower)
}
function sceptre(g:Forge,p:Point,role:Role) {
  const h=role==='rook'?.682:1.212
  const dx=role==='rook'?-.069:-.107,dz=.132
  const drop=role==='knight'?.734:.9
  const a=offset(p,-dx*drop/h,-drop,-dz*drop/h)
  const b=offset(p,dx,h,dz)
  wrappedHaft(g,a,b,role==='rook')
  g.gem(M.Trim,a,.038,.068,.036,8)

  if(role==='rook') {
    // A compact siege hammer. The short, hooked pick remains outside the eye slit.
    const eye=offset(b,-.021,0,0)
    const head=(dx:number,dy=0,dz=0)=>offset(eye,dx,dy,dz)
    g.brick(M.Gun,eye,.176,.183,.156,.016)
    g.brick(M.Gun,head(-.148),.171,.116,.107,.017)
    g.brick(M.Armor,head(-.207),.045,.174,.159,.012)
    g.brick(M.Brass,head(-.224),.018,.182,.163,.006)
    g.brick(M.Gun,head(-.249),.037,.186,.166,.008)
    for (const d of sides) {
      if(g.far)continue
      g.brick(M.Brass,head(d*.078),.019,.191,.157,.005)
      g.brick(M.Brass,head(0,d*.081),.178,.012,.162,.003)
      g.rod(M.Brass,head(0,0,d*.082),head(0,0,d*.09),.042,.037,12,true)
      for (let i=0;i<3;i++){
        const z=d*(.012+i*.024)
        g.line(M.Trim,[head(-.19,.049,z),head(-.159,.062,z),head(-.093,.079,z)],.0021,4)
        g.line(M.Trim,[head(-.19,-.049,z),head(-.159,-.062,z),head(-.093,-.079,z)],.0021,4)
      }
    }
    if(g.far)g.gem(M.Garnet,head(0,0,.088),.032,.046,.017)
    else siegeFace(g,head)
    const spur:Point[]=[head(.08),head(.122,.012),head(.166,.018),head(.205,.012),head(.239,-.019)]
    const sizes=[.067,.055,.034,.021,.0005]
    g.grid(M.Gun,8,4,(u,_v,_i,j)=>offset(spur[j],0,Math.sin(TAU*u)*sizes[j]*1.17,Math.cos(TAU*u)*sizes[j]),true)
    for(const d of sides){
      const ridge=spur.map((q,j)=>offset(q,0,sizes[j]*1.14*d,0))
      g.line(M.Blade,ridge,.0035,6)
    }
    g.rod(M.Brass,head(0,.091),head(0,.13),.04,.032,8,true)
    g.gem(M.Gun,head(0,.133),.035,.051,.035,8)
  } else if (role==='bishop') {
    for(const d of sides) {
      g.line(M.Trim,[offset(b,0,-.115,0),offset(b,d*.104,.015,0),offset(b,d*.122,.114,0),offset(b,d*.046,.206,0)],.017,8)
      const arch=Array.from({length:13},(_,i)=>{
        const t=i/12
        return offset(b,d*(.011+.078*Math.sin(t*3.1)),t*.264-.058,.01*Math.sin(t*7))
      })
      g.line(M.Brass,arch,.007,6)
      const upper=offset(b,d*.094,.118,0)
      g.gem(M.Brass,upper,.024,.067,.013,9)
      g.gem(M.Garnet,offset(upper,0,0,.009),.012,.024,.013,7)
      g.gem(M.Trim,offset(b,d*.056,.195,0),.014,.078,.016,8)
    }
    g.rod(M.Brass,offset(b,0,-.076,0),offset(b,0,.017,0),.039,.016,10)
    g.gem(M.Light,offset(b,0,.097,0),.038,.086,.038,9)
    for(const d of sides)g.line(M.Trim,Array.from({length:10},(_,i)=>offset(b,d*Math.cos(.349*i)*.044,.088+Math.sin(.349*i)*.023,Math.sin(.349*i)*d*.044)),.0025,4)
  } else {
    g.rod(M.Brass,lerp(a,b,.41),lerp(a,b,.524),.079,.024,12,true)
    lanceHead(g,a,b)
  }
}
export function equipment(g:Forge,role:Role){
  const one=hand(-1),two=hand(1)
  g.bone=J.LHand
  if(role==='king'){kingWeapon(g);return}
  if (role==='pawn'||role==='queen')longsword(g,one,-1)
  else sceptre(g,one,role)
  g.bone=J.RHand
  if(role==='pawn'||role==='knight'||role==='rook') bulwark(g,two,role==='rook')
  if(role==='queen')longsword(g,two,1,true)
  if(role==='bishop'){
    if(g.far)g.brick(M.Chasing,offset(two,0,0,.086),.182,.243,.071)
    else reliquaryBook(g,two)
  }
}

