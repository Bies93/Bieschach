import type {Matrix4} from 'three'
import {Forge,Joint as J,Steel as M,TAU,offset,polar,sides,type Point} from './forge'

// All weapons are modelled in metres along the forward (-Z) axis of the view model.
const bowTip=(d:number,u:number,y:number,dz:number):Point=>[d*(.031+.552*u),.011+.084*u*u+y,-.702-.152*Math.sin(u*3.86)+.111*u*u+dz]
const stringEnds=(d:number,wire:boolean):[Point,Point]=>[bowTip(d,1,wire?.015:-.009,0),[0,wire?.054:.043,.053]]

// The bowstrings are fixed at the ends of the limbs. The moving nock
// drives a shear along each string's own longitudinal direction.
export function tension(m:Matrix4[],remaining:number){
  const u=Math.max(0,Math.min(1,remaining*2.35-.083))
  const snap=Math.min(1,(1-remaining)*23.71)
  const travel=-.582*u*u*(3-2*u)*snap
  const size=remaining>.44?Math.max(.0001,1-snap):1-Math.max(0,Math.min(1,remaining*6.66-1.566))
  m[J.Head].makeScale(.0001+size,.0001+size,.0001+size).setPosition(0,.098*(1-size),travel)
  for(const d of sides)for(const wire of [true,false]){
    const [a,b]=stringEnds(d,wire)
    const j=(wire?J.LElbow:J.LArm)+(d===1?1:0)
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const len=travel/(x*x+y*y+z*z)
    m[j].set(1,0,0,0, 0,1,0,0, x*len,y*len,1+z*len,-(a[0]*x+a[1]*y+a[2]*z)*len, 0,0,0,1)
  }
}
export function windlass(g:Forge){
  g.axial([0,-.041,.277],[0,-.041,-.817],()=>{
    g.loft(M.Wood,[[0,.057,.086],[.19,.06,.073],[.361,.042,.049],[.411,.047,.042],[.563,.051,.041],[1.02,.043,.039],[1.087,.031,.023]],26)
  })
  g.brick(M.Gun,[0,.004,-.35],.091,.033,.931,.006)
  for(const d of sides){
    g.brick(M.Brass,[.028*d,.024,-.352],.015,.008,.904,.003)
    g.line(M.Trim,[[.048*d,-.05,.076],[.056*d,-.024,-.177],[.051*d,-.031,-.629],[.062*d,-.011,-.789]],.0048)
    for(let i=0;i<6;i++)g.ball(M.Brass,[d*.049,-.003,.043-i*.133],.008,.009,.009,10)
    // Recurved limbs are a stack of laminated steel and gold strips.
    const rib=(u:number,y:number,dz:number):Point=>bowTip(d,u,y,dz)
    g.grid(M.Gun,26,12,(u,v)=>{
      const w=1.15-.67*u
      return rib(u,.041*Math.cos(v*TAU)*w,.019*Math.sin(v*TAU)*w)
    },true)
    for(const dy of [-1,1])g.line(M.Trim,Array.from({length:27},(_,i)=>rib(i/26,dy*.032*(1.15-.67*i/26),.016*(1.15-.67*i/26))),.0041)
    g.line(M.Brass,Array.from({length:29},(_,i)=>rib(i/28,.009*Math.cos(i*.47),.021*(1.15-.67*i/28))),.0033)
    for(const i of [1,4,9,16,19,23,26]){
      const p=rib(i/26,0,0)
      g.ball(M.Brass,p,.014,.049*(1.15-.67*i/26),.025*(1.15-.67*i/26),16,10)
      g.ball(M.Cobalt,offset(p,0,0,.022*(1.15-.67*i/26)),.008,.013,.008)
    }
    const tip=rib(1,0,0)
    g.rod(M.Brass,offset(tip,0,-.024,0),offset(tip,0,.035,0),.017,.017,16,true)
    g.bone=J.LArm+(d===1?1:0)
    g.rod(M.Leather,...stringEnds(d,false),.0032,.0038)
    g.bone=J.LElbow+(d===1?1:0)
    g.rod(M.Blade,...stringEnds(d,true),.0024)
    g.bone=0
    g.line(M.Brass,[[d*.046,.016,-.467],[d*.091,.033,-.555],[d*.17,.026,-.781]],.012,10)
    g.line(M.Gun,[[.041*d,.029,-.028],[.049*d,.058,-.062],[.036*d,.082,-.137]],.008)
    g.gem(M.Light,[d*.036,.082,-.137],.006,.011,.008,6)
  }
  g.brick(M.Brass,[0,-.014,-.723],.158,.085,.133,.012)
  g.ball(M.Gun,[0,.055,-.746],.066,.031,.076,26,10)
  g.gem(M.Light,[0,.088,-.752],.015,.018,.026,6)
  g.bone=J.Head
  g.rod(M.Wood,[0,.047,.03],[0,.047,-.931],.013,.011,14,true)
  for(const d of sides){
    g.plate(M.Velvet,[[0,.047,-.262],[.019*d,.068,-.203],[.028*d,.083,-.011],[0,.047,-.037]],[.015*d,.07,-.126])
    g.plate(M.Blade,[[0,.047,-.884],[.041*d,.047,-.873],[0,.047,-1.03]],[.013*d,.06,-.915])
  }
  for(const z of [-.24,-.26,-.826,-.855])g.rod(M.Brass,[0,.047,z],[0,.047,z+.012],.016,.016,16)
  g.bone=0
}
export function bombard(g:Forge){
  const pipe=(mat:M,z:number,b:number,r:number,p=r,cap=false)=>g.rod(mat,[0,.029,z],[0,.029,b],r,p,36,cap)
  g.brick(M.Wood,[0,-.072,-.272],.128,.134,.876,.028)
  pipe(M.Gun,.084,-.174,.078,.115,true)
  pipe(M.Gun,-.174,-.775,.114,.082,true)
  pipe(M.Gun,-.765,-.928,.082,.107)
  pipe(M.Gun,-.929,-.981,.107,.101)
  pipe(M.Trim,-.98,-1.019,.098,.089,true)
  pipe(M.Void,-1.015,-1.023,.085,.085,true)
  for(const [z,r] of [[.094,.088],[.064,.09],[.023,.099],[-.127,.116],[-.171,.119],[-.214,.119],[-.472,.104],[-.51,.103],[-.731,.094],[-.865,.109],[-.922,.116],[-.942,.114]]){
    pipe(M.Trim,z+.007,z-.009,r,r+.001)
    pipe(M.Brass,z+.011,z+.007,r-.004,r+.001)
  }
  for(let j=0;j<20;j++){
    const a=TAU*j/20,x=Math.sin(a),y=Math.cos(a)
    g.line(M.Brass,[[x*.113,.029+y*.113,-.206],[x*.102,.029+y*.102,-.469],[x*.087,.029+y*.087,-.732]],.0041)
    g.ball(M.Brass,[x*.117,.029+y*.117,-.177],.009,.009,.009)
  }
  g.bone=J.Head
  pipe(M.Gun,.13,.087,.071,.089,true)
  pipe(M.Brass,.139,.129,.053,.066,true)
  pipe(M.Gun,.145,.139,.044,.05,true)
  g.gem(M.Cobalt,[0,.028,.154],.029,.029,.017,8)
  for(let i=0;i<12;i++){
    const a=i/12*TAU,p:Point=[Math.sin(a)*.053,.029+Math.cos(a)*.053,.136]
    g.ball(i%2?M.Brass:M.Blade,p,.007,.007,.008,10)
  }
  g.bone=0
  for(const d of sides){
    g.rod(M.Trim,[d*.047,.111,-.412],[d*.033,.168,-.411],.019,.012,16)
    g.ball(M.Warm,[d*.033,.167,-.411],.009)
    g.line(M.Brass,[[d*.094,-.023,-.366],[d*.126,-.122,-.361],[d*.081,-.107,-.186]],.015)
  }
  g.gem(M.Brass,[0,.155,-.87],.012,.041,.016,6)
}
export function lance(g:Forge){
  g.axial([.027,-.058,.222],[-.042,.059,-1.699],(len)=>{
    g.loft(M.Gun,[[0,.051],[.401,.04],[.692,.048],[.994,.038],[1.46,.025],[1.51,.041],[1.53,.042]],28)
    for(let i=0;i<12;i++) {
      const t=TAU*i/12
      g.line(i%3===0?M.Blade:M.Trim,[polar(.047,t,.58),polar(.046,t+.161,.796),polar(.033,t+.383,1.257),polar(.026,t+.31,1.467)],.0037,6)
      const p:Point=polar(.142,t,.341)
      g.line(M.Brass,[polar(.041,t,.217),polar(.072,t,.249),polar(.13,t,.296),p],.0086,8)
    }
    g.loft(M.Armor,[[.176,.041],[.207,.057],[.254,.099],[.287,.138],[.31,.148],[.33,.142],[.357,.123],[.396,.049]],46,(p,a,k)=>{
      if(k>2)p[1]+=.011*Math.cos(a*12)
      return p
    })
    for(const [y,r] of [[.204,.063],[.222,.078],[.312,.153],[.377,.094],[.425,.055],[.731,.057],[1.137,.041],[1.437,.032],[1.488,.044]]){
      g.loft(M.Brass,[[y-.009,r-.004],[y-.004,r],[y+.008,r],[y+.014,r-.004]],32)
    }
    for (const d of sides){
      const shape:Point[]=[[0,1.476,0],[d*.076,1.58,0],[d*.069,1.668,0],[0,len,0]]
      g.plate(M.Blade,shape,[d*.031,1.644,.021])
      g.plate(M.Blade,shape,[d*.031,1.644,-.021])
      g.line(M.Trim,[[d*.012,1.512,-.021],[d*.028,1.631,-.022],[0,len,-.001]],.004)
      g.line(M.Brass,[[0,1.436,0],[d*.105,1.505,0],[d*.135,1.628,0]],.013,8)
    }
    g.gem(M.Light,[0,1.581,.017],.023,.093,.027,6)
    g.gem(M.Light,[0,1.581,-.017],.023,.093,.027,6)
  })
}
export function staff(g:Forge,queen:boolean,arm:(g:Forge,p:Point,w:Point)=>void){
  const wrist:Point=[.152,-.128,-.011]
  arm(g,[.317,-.441,.127],wrist)
  g.ball(M.Leather,[.087,-.039,-.126],.076,.103,.071,23,13)
  for(let i=0;i<4;i++){
    const h=-.088+i*.04
    const a:Point=[.104,h,-.153-i*.025]
    const b=offset(a,-.087,.024,.021),c=offset(b,-.037,.005,.046)
    g.rod(M.Leather,a,c,.021,.022,12)
    g.ball(M.Armor,b,.029,.024,.031,14,9)
    g.rod(M.Gun,b,c,.022,.021,12)
    g.ball(M.Armor,c,.024,.019,.022,12,8)
    g.ball(M.Brass,offset(b,-.01,0,.027),.005)
  }
  g.rod(M.Leather,[.133,-.049,-.086],[.011,.023,-.137],.036,.022,17)
  g.ball(M.Gun,[.017,.022,-.131],.027,.029,.036,17)
  g.axial([.071,-.252,.111],[.03,.403,-.742],()=>{
    const col=queen?M.Garnet:M.Cobalt
    g.loft(M.Gun,[[0,.041],[.47,.029],[.64,.032],[.787,.041],[.812,.053],[.858,.032]],32)
    for(let i=0;i<12;i++){
      const a=i/12*TAU
      g.line(i%3?M.Trim:M.Brass,[polar(.033,a,.432),polar(.034,a+.516,.613),polar(.048,a+.2,.788)],.0024)
    }
    for(const y of [.167,.362,.395,.544,.722,.761,.806]){
      const r=y>.68?.049:.039
      g.loft(M.Trim,[[y-.008,r-.006],[y-.004,r],[y+.011,r],[y+.018,r-.007]],26)
    }
    const ring=(r:number,mat:M,h:number,twist:number,thickness:number)=>{
      const pts=Array.from({length:53},(_,i)=>{
        const t=i/52*TAU
        return [r*Math.cos(t),h+.06*Math.sin(t)*Math.sin(twist),r*Math.sin(t)*Math.cos(twist)] as Point
      })
      g.line(mat,pts,thickness,8)
    }
    for(let i=0;i<8;i++){
      const a=i/8*TAU
      const wand=queen?.181:.119
      const points:Point[]=[polar(.02,a,.781),polar(.07,a+.073,.834),polar(wand,a+.163,.949),polar(wand*.791,a+.23,1.103),polar(wand*.41,a+.317,1.151)]
      g.line(M.Trim,points,.011,9)
      g.gem(col,points[2],.013,.031,.015,7)
      g.gem(M.Brass,points.at(-1)!, .014,.037,.014,7)
    }
    if(queen){
      ring(.196,M.Brass,.973,.829,.008)
      ring(.201,M.Trim,.973,-.829,.006)
    }
    g.gem(col,[0,.987,0],.081,.181,.076,8)
    g.gem(queen?M.Rune:M.Light,[0,.993,0],.085,.134,.083,7)
  })
}
