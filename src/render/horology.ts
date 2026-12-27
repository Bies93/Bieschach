import {Matrix4,Quaternion,Vector3} from 'three'
import {Forge,Joint as J,Steel as M,TAU,mix,offset,type Point} from './forge'
import {cabochon} from './goldsmith'

/** Inlaid, conical bands. Keep the motif at constant scale across seams. */
export function damascene(g:Forge,y:number,z:number,to:number,r0:number,r1:number,pattern=0,copies=2){
  const starts=[630,809,964,1115]
  const ends  =[797,946,1098,1247]
  for(let i=0;i<copies;i++){
    const n=g.low?12:g.bone===J.Musket?Math.max(8,Math.ceil(36/copies)):Math.max(14,Math.ceil(72/copies))
    const offset=g.uv.length
    const map:number[]=[]
    g.grid(M.Inlay,n,g.low||g.bone===J.Musket?1:4,(u,v)=>{
      const a=TAU*(u+i)/copies
      const r=mix(r0,r1,v)+.00061*Math.sin(v*Math.PI)
      map.push((6+u*614)/1254,1-mix(starts[pattern],ends[pattern],v)/1254)
      return [Math.sin(a)*r,y+Math.cos(a)*r,mix(z,to,v)]
    })
    for(let k=0;k<map.length;k++)g.uv[offset+k]=map[k]
  }
}

const y=.133,z=-.211
const pivot:Point=[-.073,y,z+.012]
const up=new Vector3(0,1,0),face=new Quaternion().setFromAxisAngle(up,-1.017)
const spindle=new Vector3(0,0,1).applyQuaternion(face)
const dial=new Vector3(...pivot)
const hand=new Vector3(),turn=new Matrix4()
const ring=(r:number,a:number,k:number):Point=>[r*Math.sin(a),r*Math.cos(a),k]

/** The short hand measures Focus. The graduated scale and balance wheel
 * are physical details so the light breaks up as the weapon is raised. */
function gauge(g:Forge){
  const old=g.bone
  g.rod(M.Gun,[-.021,y,z],pivot,.038,.042,32)
  g.local(pivot,face,()=>{
    const disk=(m:M,z:number,end:number,r:number,r2=r,cap=false)=>g.rod(m,[0,0,z],[0,0,end],r,r2,48,cap)
    disk(M.Brass,-.017,.002,.039,.043)
    disk(M.Trim,.002,.005,.043,.041)
    disk(M.Gun,.005,.007,.041,.039,true)
    disk(M.Brass,.007,.0078,.035,.035,true)
    disk(M.Void,.0079,.008,.033,.033,true)
    disk(M.Chasing,.0081,.0083,.022,.022,true)
    for(let i=0;i<32;i++){
      const a=TAU*i/32
      g.rod(i%4?M.Brass:M.Trim,ring(.041,a,-.012),ring(.042,a,.001),.00127,.00127,5)
    }
    for(let i=0;i<=20;i++){
      const a=(i*.1-1)*2.287
      const inner=(i%5)?.0287:.0241
      g.rod(i>17?M.Light:M.Trim,ring(.0324,a,.0083),ring(inner,a,.0083),i%5?.00061:.00117,.00043,5)
    }
    if(!g.low)for(let j=0;j<4;j++){
      const a=TAU*(j+.5)/4
      g.ball(M.Brass,ring(.037,a,.007),.0021,.0021,.0011)
      g.rod(M.Gun,ring(.0358,a,.008),ring(.0384,a,.008),.00031)
    }
    g.bone=J.Brow
    const cap:Point=[0,0,.0127]
    g.plate(M.Trim,[[0,.03,.0114],[.0036,.0031,.011],[0,-.013,.011],[-.0036,.0031,.011]],cap,.37)
    g.gem(M.Light,[0,.02,.0124],.0017,.007,.0015,5)
    g.bone=old
    cabochon(g,cap,.006,.006,.0038,M.Cobalt,1,false)
    cabochon(g,[0,-.028,.009],.0042,.0038,.0031,M.Garnet,1,false)
  })
}

/** Carved, gilt flutes bridge the changes in diameter along the scope. */
export function clockwork(g:Forge,live=true){
  const old=g.bone
  const tube=(m:M,start:number,end:number,r0:number,r1=r0,h=y)=>g.rod(m,[0,h,start],[0,h,end],r0,r1,!live?24:g.low?32:64)
  for(const [a,b,r,s,strip] of [
    [.009,-.028,.0657,.0643,2],[-.168,-.181,.042,.042,1],[-.242,-.298,.042,.042,3],[-.46,-.494,.0551,.0619,1],[-.505,-.561,.0628,.065,0],
  ]){
    damascene(g,y,a,b,r,s,strip,a===-.168?4:2)
    tube(M.Brass,a+.0016,a-.0016,r+.0007,r+.0009)
    tube(M.Trim,b+.0016,b-.0016,s+.0007,s+.0009)
  }
  for(const [a,b,r,s] of [[-.121,-.086,.0413,.045],[-.086,-.052,.045,.0617],[-.418,-.449,.044,.052]]){
    const n=!live?9:g.low?12:18
    g.grid(M.Gun,n*4,live?4:1,(u,v)=>{
      const th=u*TAU
      const rad=mix(r,s,v)+.0016*(1.+Math.cos(n*th))
      return [rad*Math.sin(th),y+rad*Math.cos(th),mix(a,b,v)]
    },true)
    if(!g.low)for(let i=0;i<n;i+=3){
      const th=TAU*i/n
      g.rod(M.Brass,offset(ring(r+.0036,th,a),0,y,0),offset(ring(s+.0036,th,b),0,y,0),.00092)
    }
  }
  damascene(g,0,-.109,-.227,.0533,.0504,0)
  damascene(g,0,-.422,-.461,.0468,.046,1,3)
  damascene(g,0,-.533,-.67,.0391,.0367,3,1)
  damascene(g,0,-.949,-1.044,.0319,.0302,2,1)
  tube(M.Brass,-.673,-.665,.0375,.0378,0)
  tube(M.Brass,-1.047,-1.043,.0324,.0323,0)
  if(!live){
    // All parts on a carried or dropped gun are rigidly attached to Musket.
    // Brow and Steed belong to the helmet and horse outside first-person view.
    for(const d of [-1,1]){
      g.rod(M.Brass,[d*.031,y,z],[d*.064,y,z],.037,.041,20)
      g.rod(M.Gun,[d*.064,y,z],[d*.070,y,z],.041,.034,20,true)
      g.local([d*.070,y,z],new Quaternion().setFromAxisAngle(up,d*Math.PI/2),()=>{
        cabochon(g,[0,0,.002],.022,.025,.009,M.Cobalt,1,false)
      })
    }
    return
  }
  // Recessed top ornament, winding screw and index hand.
  const disc=(m:M,h:number,to:number,r:number,r1=r)=>g.rod(m,[0,y+h,z],[0,y+to,z],r,r1,40,true)
  disc(M.Gun,.071,.074,.04,.039)
  disc(M.Trim,.074,.0746,.036)
  disc(M.Gun,.0746,.075,.0337)
  const rose=(a:number,r:number,h:number):Point=>[r*Math.sin(a),y+h,z+r*Math.cos(a)]
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    g.plate(i%3?M.Brass:M.Trim,[rose(a,.032,.0753),rose(a+.106,.015,.0753),rose(a,.009,.0753),rose(a-.106,.015,.0753)],rose(a,.016,.0791),.124)
  }
  disc(M.Brass,.075,.078,.009,.007)
  disc(M.Cobalt,.078,.079,.0065,.0052)
  gauge(g)
  // Hinged side port. The spent luminous shell follows an analytic tumble.
  g.brick(M.Void,[-.054,.007,-.055],.012,.037,.119,.0031)
  for(const h of [-.013,.027])g.rod(M.Brass,[-.061,h,-.115],[-.061,h,.009],.0021,.0021,8)
  g.bone=J.Steed
  g.loft(M.Brass,[[-.043,.0001],[-.043,.0145],[-.039,.0145],[-.038,.0118],[-.031,.0118],[-.029,.0142],[.021,.0138],[.031,.0118],[.037,.0118],[.037,.005]],24)
  g.rod(M.Void,[0,.036,0],[0,.037,0],.011,.011,24,true)
  g.rod(M.Light,[0,-.012,0],[0,-.008,0],.0145,.0145,24)
  g.bone=old
}

export function animateClockwork(b:Matrix4[],charge:number,chamber:number){
  const phase=(.5-charge)*4.574
  const m=b[J.Brow].makeRotationAxis(spindle,phase)
  m.setPosition(hand.copy(dial).applyMatrix4(m).negate().add(dial))
  const t=(.91-chamber)*1.81
  const shell=b[J.Steed]
  if(t<=0||t>=1) shell.makeScale(.0001,.0001,.0001)
  else{
    shell.makeRotationX(-Math.PI*.5+t*7.75).multiply(turn.makeRotationZ(t*11.7))
    shell.setPosition(-.062-.914*t,.012+.968*t-1.566*t*t,-.067+.224*t)
  }
}
