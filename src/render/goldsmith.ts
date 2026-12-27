/** Goldsmith's details. All fittings are part of the figure's skinned mesh,
 * so cuts, clasps, curls and settings follow the weapon into the strike. */
import {Forge,Steel as M,offset,TAU,sides,type Point} from './forge'

export type ShieldPoint=(u:number,v:number,raise?:number)=>Point

/** Rose cut with a small flat table, two tiers of facets, bezel and claws.
 * Unlike a bipyramid the table can return a broad moving highlight. */
export function cabochon(g:Forge,p:Point,w:number,h:number,depth:number,material:number,sign=1,claws=true){
  if(g.far){g.gem(material,p,w,h,depth);return}
  const n=g.low?6:12
  const get=(i:number,ratio:number,step:number,jitter=0):Point=>{
    const f=TAU*(i+jitter)/n
    const width=Math.cos(f)*w*(.871+.129*Math.abs(Math.cos(f)))
    return offset(p,width*ratio,Math.sin(f)*h*ratio,step*depth*sign)
  }
  for(let i=0;i<n;i++){
    const j=i+1
    g.patch(M.Brass,get(i,1.14,-.38),get(j,1.14,-.38),get(j,1.12,.19),get(i,1.12,.19))
    g.patch(M.Trim,get(i,1.12,.19),get(j,1.12,.19),get(j,.974,.322),get(i,.974,.322))
    const lower=get(i,.994,.293),next=get(j,.994,.293)
    const inner=get(i,.561,.831,.5),before=get(i-1,.561,.831,.5)
    g.patch(material,lower,next,inner)
    g.patch(material,lower,inner,before)
    g.patch(material,before,inner,offset(p,0,0,depth*sign))
    if(!g.low&&claws&&i%3===0)g.ball(M.Trim,get(i,.997,.421),w*.095,w*.113,w*.11,7,5)
  }
}
/** Hand-rolled edge and broad, rounded brass lip. Corner nails are set into
 * the contour, avoiding the z-fighting that parallel foil strips can cause. */
/** The grip passes through the palm. The two mountings are anchored to
 * the curved back of the shield, not to an imaginary flat plane. The second
 * loop is a riveted leather arm strap, the upper rail is engraved steel. */
export function enarmes(g:Forge,pt:ShieldPoint,grip:Point,tower:boolean){
  const half=tower?.172:.126
  const strap=(u:number,v:number,h=0):Point=>{
    const f=.23+v*.085
    const base=pt(f,.365+.33*u,-.036)
    const depth=.135*(Math.sin(Math.PI*u)**.73)
    return offset(base,.019*depth,0,h-depth)
  }
  g.grid(M.Leather,12,2,(u,v)=>strap(u,v))
  for(const s of [0,1]){
    const p=strap(s,.5)
    g.ball(M.Brass,p,.02,.026,.014,7,5)
    if(!g.low)g.grid(M.Trim,14,1,(u,v)=>strap(u,s+(v-.5)*.043,-.0017))
  }
  // Recover the exact shield coordinates at the height of each bracket.
  for(const d of sides){
    const end=offset(grip,0,d*half,0)
    let u=.6,v=.5
    for(let i=0;i<5;i++){
      const p=pt(u,v)
      u+=(end[0]-p[0])/(tower?.62:.494)
      v-=(end[1]-p[1])/(tower?1.082:.636)
    }
    const p=pt(u,v,-.033)
    g.ball(M.Brass,p,.036,.034,.013,10,5)
    g.rod(M.Brass,p,end,.024,.016,9,true)
    if(!g.low){
      g.ball(M.Gun,offset(p,0,0,-.013),.028,.027,.009,12,6)
      g.ball(M.Trim,end,.021,.022,.021,9,5)
      g.rod(M.Trim,offset(end,0,-d*.028,0),end,.021,.022,10)
    }
  }
  g.rod(M.Wood,offset(grip,0,-half,0),offset(grip,0,half,0),.019,.019,10,true)
  if(g.low)return
  for(let i=-3;i<=3;i++){
    const p=offset(grip,0,half*i/4,0)
    g.rod(M.Brass,p,offset(p,0,.0055,0),.02,.02,10)
  }
  const height=tower?.085:.124
  const section=(u:number,v:number,h=0)=>pt(.081+u*.838,.057+v*height+.016*Math.sin(u*Math.PI),-.031-.008*Math.sin(v*Math.PI)+h)
  const n=28,rows=5
  let j=g.uv.length
  g.grid(M.Gilt,n,rows,(u,v)=>section(u,v))
  for(let y=0;y<=rows;y++)for(let x=0;x<=n;x++){
    g.uv[j++]=(12+600*x/n)/1254
    g.uv[j++]=1-(634+143*y/rows)/1254
  }
  for(const edge of [0,1])g.grid(M.Brass,n,4,(u,v)=>section(u,edge+(v-.5)*.119,-.0031*Math.sin(Math.PI*v)))
  for(const shift of [0,.5,1]){
    const p=section(shift,.5,-.001)
    g.ball(M.Gun,p,.026,.026,.008,10,5)
    g.ball(M.Brass,offset(p,0,0,-.006),.018,.018,.009,10,6)
    g.ball(M.Trim,offset(p,0,0,-.014),.012,.012,.007,8,4)
  }
  for(const edge of [.014,.048]){
    g.grid(M.Trim,n,5,(u,v)=>pt(u,edge+(v-.5)*.008,-.029-.003*Math.sin(v*Math.PI)))
  }
}

export function binding(g:Forge,pt:ShieldPoint,tower:boolean){
  const n=g.low?12:32
  const stations=[[-.004,-.024],[-.008,-.017],[-.008,.003],[.001,.012],[.019,.015],[.027,.007],[.033,.001]]
  for(const s of [0,1]){
    const d=s===0?1:-1
    const map=(n:number)=>s+d*n
    for(const vertical of [true,false]){
      const push=(u:number,v:number,z:number)=>vertical?pt(map(u),v,z):pt(v,map(u*(tower?.598:.914)),z)
      g.grid(M.Brass,stations.length-1,n,(_u,v,i)=>push(stations[i][0],v,stations[i][1]))
      if(!g.low){
        // Raised double rope retained by hemispherical pins.
        for(const lane of [.017,.046])g.grid(M.Trim,5,n,(u,v)=>push(lane+.00473*Math.cos(TAU*u),v,(lane<.02?.015:.004)+.003*Math.sin(TAU*u)),true)
      }
      const count=vertical&&tower?13:8
      for(let k=1;k<count;k++){
        if(g.low&&k%2===1)continue
        const v=k/count
        const t=vertical?v:Math.min(.94,Math.max(.06,v))
        const nail=push(.016,t,.015)
        const r=k===1||k===count-1?.0089:.0059
        g.ball(M.Trim,nail,r,r,r*.79,6,4)
        if(!g.low&&k%3===1)g.ball(M.Gun,offset(nail,0,0,.005),r*.39,r*.39,r*.322,5,3)
      }
    }
    const p=pt(.5+d*.076,.357,.026)
    for(const sign of sides){
      const edge=pt(.5+d*.069,.361+sign*(tower?.057:.084),.024)
      g.plate(M.Trim,[p,offset(edge,-d*.023,0,.007),edge,offset(edge,d*.014,-sign*.01,0)],offset(p,0,-.015*sign,.011),.19)
    }
  }
  const boss=pt(.5,.36,.027)
  const w=tower?.029:.021,h=tower?.045:.032
  const ring=(t:number,r:number,z:number):Point=>offset(boss,Math.cos(t)*w*r,Math.sin(t)*h*r,z)
  for(const dir of sides){
    const from=pt(.5,.36+dir*(tower?.097:.137),.023)
    const tip=offset(boss,0,dir*h*.94,0)
    for(const d of sides){
      const rail=offset(boss,d*w*.617,dir*h*1.35,.007)
      g.plate(M.Trim,[from,offset(rail,d*w*.6,0,-.008),tip,rail],offset(rail,-d*w*.38,0,.006))
    }
  }
  const arms=g.low?8:16
  for(let i=0;i<arms;i++){
    const t=i/arms*TAU,f=TAU/arms
    const left=ring(t-f/2,1.23,.006),right=ring(t+f/2,1.23,.006)
    const pt1=ring(t,i%2?1.586:1.946,-.009)
    g.plate(i%2?M.Brass:M.Trim,[left,pt1,right,ring(t,1.19,.004)],ring(t,1.376,.019),.122)
  }
  cabochon(g,boss,w,h,.029,M.Cobalt)
}
/** Small forged volutes built from individual tapered sections. */
function scroll(g:Forge,center:Point,dx:number,dy:number,r:number,side:number){
  const at=(u:number):Point=>{
    const a=5.751*u-.417,dist=r*(1.-u*.823)
    return offset(center,dx*dist*Math.cos(a),dy*dist*Math.sin(a),side*r*.215*Math.sin(a))
  }
  const m=11
  let a=at(0)
  for(let i=1;i<=m;i++){
    const b=at(i/m)
    g.rod(M.Trim,a,b,r*.157,r*(.167-.066*i/m),5)
    a=b
  }
  g.ball(M.Brass,a,r*.176,r*.176,r*.166,6,4)
}
export function siegeFace(g:Forge,head:(x:number,y?:number,z?:number)=>Point){
  for(const d of sides){
    // Recessed goldwork on the central block and on the double-faced poll.
    g.grid(M.Chasing,4,4,(u,v)=>head((u-.5)*.136,(v-.5)*.143,d*(.0786+.003*Math.sin(Math.PI*v))))
    g.grid(M.Chasing,4,4,(u,v)=>head(-.14+(u-.5)*.095,(v-.5)*.089,d*.0548))
    cabochon(g,head(0,0,d*.089),.024,.034,.023,M.Garnet,d)
    for(const k of sides){
      g.plate(M.Brass,[head(-.062,k*.065,d*.081),head(-.046,k*.026,d*.087),head(.003,k*.043,d*.091),head(-.031,k*.051,d*.088)],head(-.031,k*.046,d*.1),.213)
      if(!g.low){
        scroll(g,head(-.042,k*.035,d*.092),-1,k,.024,d)
        scroll(g,head(.04,k*.036,d*.09),1,k,.023,d)
        g.ball(M.Trim,head(k*.062,d*.063,d*.084),.006,.006,.0054)
      }
      const shoulder=[head(-.236,d*.09,k*.056),head(-.182,d*.081,k*.055),head(-.121,d*.069,k*.043),head(-.093,d*.083,k*.062)]
      g.line(M.Trim,shoulder,.0046,6)
    }
  }
  // Twenty five hardened teeth give the striking face an identifiable profile.
  const teeth=g.low?1:2
  for(let x=-teeth;x<=teeth;x++)for(let y=-teeth;y<=teeth;y++){
    const cy=x*.033,cz=y*.028
    g.plate(M.Armor,[head(-.267,cy-.015,cz-.013),head(-.267,cy+.015,cz-.013),head(-.267,cy+.015,cz+.013),head(-.267,cy-.015,cz+.013)],head(-.292,cy,cz),.11)
  }
  if(!g.low)for(const d of sides){
    for(const dy of sides)g.line(M.Trim,[head(.096,dy*.031,d*.063),head(.131,dy*.034+.013,d*.04),head(.17,.021+dy*.018,d*.026),head(.224,.001,d*.007)],.0037,5)
    const crown=head(d*.046,.107,0)
    g.gem(M.Brass,crown,.017,.041,.016,8)
    g.gem(M.Gun,head(d*.046,.121,.011),.011,.023,.009,7)
  }
}

/** A tapered fuller, raised back, bright honed edges and a chased central strip.
 * Widths drop at the shoulder before the long point. Local +Y is the blade axis. */
export function armingSword(g:Forge,length:number){
  if(g.far){
    for(const d of sides){
      const edge:Point=[d*.038,.149,0],rise:Point=[d*.023,length-.151,0],point:Point=[0,length,0]
      g.patch(M.Blade,edge,rise,point,[0,.15,.012])
      g.patch(M.Armor,[0,.15,-.013],point,rise,edge)
    }
    return
  }
  const stops=[[.131,.034],[.172,.043],[.203,.048],[.231,.04],[.37,.036],[length-.195,.031],[length-.128,.026],[length-.07,.014],[length-.03,.007],[length,.0001]]
  const section=[[0,.0063],[.29,.0065],[.4,.011],[.69,.0085],[.79,.007],[1,.00038]]
  const at=(d:number,face:number,j:number,k:number):Point=>{
    const [y,w]=stops[j],[u,z]=section[k]
    return [d*u*w,y,face*z*Math.min(1,w/.031)]
  }
  for(const s of sides)for(const d of sides){
    for(let i=0;i<5;i++){
      const mat=[M.Gun,M.Trim,M.Armor,M.Blade,M.Blade][i]
      g.grid(mat,1,stops.length-1,(_u,_v,k,j)=>at(d,s,j,k+i))
    }
    const a=at(d,s,1,1),b=at(d,s,2,1),c=at(d,s,3,1),e=at(d,s,5,1)
    g.line(M.Brass,[a,b,c,e],.00118,4)
  }
  for(const side of sides){
    g.grid(M.Fuller,4,8,(u,v)=>{
      const w=(.0123-.005*v)*(1.-v**8)
      return [w*(2*u-1),.19+v*(length-.387),side*(.0079+.00082*Math.sin(Math.PI*u))]
    })
    for(const d of sides){
      const k=(x:number,y:number,z:number):Point=>[d*x,y,side*z]
      const edge=[k(.014,.229,.013),k(.038,.197,.012),k(.056,.178,.009),k(.124,.116,.016),k(.11,.14,.017)]
      g.plate(M.Trim,edge,k(.06,.158,.024),.44)
      g.line(M.Brass,[k(.07,.127,.013),k(.114,.112,.011),k(.132,.126,.012),k(.159,.158,.001)],.0052,6)
      if(!g.low)scroll(g,k(.076,.137,.016),d,-1,.026,side)
    }
    cabochon(g,[0,.159,side*.022],.015,.024,.016,M.Garnet,side,false)
    if(!g.low)for(let k=0;k<4;k++){
      const c:Point=[0,.225+k*.017,side*.011]
      g.gem(M.Trim,c,.0045,.0067,.0025,4)
    }
  }
}

export function wrappedHaft(g:Forge,start:Point,end:Point,short:boolean){
  if(g.far){
    g.rod(M.Wood,start,end,.025,.022,6)
    for(const t of [.032,.377,.681,.917])g.band(M.Brass,start,end,t,.012,.029)
    return
  }
  g.axial(start,end,length=>{
    const grip=short?.566:.423
    const bands=short?[[.01,.102],[.38,.653],[.814,.959]]:[[.032,.145],[.302,.481],[.798,.975]]
    g.loft(M.Wood,[[0,.013],[.057,.024],[length*.22,.022],[length*grip,.024],[length*.782,.021],[length,.026]],16)
    for(const [a,b] of bands){
      const lo=length*a,hi=length*b
      g.loft(M.Leather,[[lo,.023],[lo+.012,.026],[hi-.008,.026],[hi,.021]],12)
      for(const q of [lo,hi]){
        g.loft(M.Brass,[[q-.018,.023],[q-.014,.03],[q-.012,.031],[q+.009,.032],[q+.012,.029],[q+.018,.025]],12)
        g.loft(M.Trim,[[q+.003,.033],[q+.006,.033]],13)
      }
      if(!g.low){
        const loops=Math.max(2,Math.round((hi-lo)/.032))
        for(const d of sides){
          const n=loops*9
          g.grid(d===1?M.Brass:M.Gun,n,2,(u,v)=>{const a=TAU*u*loops*d,r=.0267+.00074*Math.sin(v*Math.PI)
            return [r*Math.cos(a),lo+u*(hi-lo)+(v-.5)*.0039,r*Math.sin(a)]})
        }
      }
    }
    for(const [a,b] of [[.183,.268],[.693,.779]])for(let i=0;i<5;i++){
      const az=TAU*i/5
      const blade=(u:number,v:number):Point=>{
        const taper=Math.sin(v*Math.PI),ang=az+(u-.5)*taper*.814
        const r=.024+.0023*taper+.0027*Math.sin(Math.PI*u)
        return [r*Math.cos(ang),(a+(b-a)*v)*length,r*Math.sin(ang)]
      }
      g.grid(M.Brass,2,g.low?3:6,blade)
    }
  })
}
export function reliquaryBook(g:Forge,grip:Point){
  const pos=(x:number,y:number,z:number)=>offset(grip,x,y,z)
  g.brick(M.Leather,pos(0,0,.088),.166,.239,.074,.009)
  g.brick(M.Brass,pos(.011,0,.088),.158,.218,.048,.009)
  for(const d of sides){
    g.brick(M.Hide,pos(0,0,.089+d*.036),.183,.243,.015,.006)
    g.brick(M.Brass,pos(d*.075,0,.133),.008,.228,.003,.001)
    g.brick(M.Trim,pos(0,d*.104,.134),.168,.004,.004,.001)
    for(const y of sides) {
      const q=pos(d*.068,y*.095,.135)
      g.plate(M.Trim,[pos(d*.086,y*.117,.134),pos(d*.046,y*.117,.134),pos(d*.064,y*.091,.135),pos(d*.086,y*.066,.134)],q,.12)
      g.ball(M.Garnet,offset(q,0,0,.004),.006)
    }
  }
  g.grid(M.Chasing,10,10,(u,v)=>pos((u-.5)*.143,(v-.5)*.202,.133))
  g.rod(M.Leather,pos(-.081,-.108,.087),pos(-.081,.108,.087),.038,.038,14,true)
  for(const f of [-.104,-.076,.076,.104])g.rod(M.Trim,pos(-.081,f-.006,.087),pos(-.081,f+.006,.087),.04,.04,13)
  for(let i=0;i<4;i++)g.brick(M.Brass,pos(.091,0,.068+i*.013),.002,.214,.0015)
  g.gem(M.Trim,pos(0,0,.135),.048,.072,.013,8)
  cabochon(g,pos(0,0,.148),.023,.031,.013,M.Garnet)
}


/** Military order. The collar is fitted over the gorget and follows the
 * chest joint. A separate skin matrix reveals it at the second victory. */
export function order(g:Forge){
  const center:Point=[0,1.492,.193]
  if(g.far){
    g.gem(M.Trim,center,.056,.069,.021,7)
    return
  }
  for(const d of sides){
    const chain=(u:number,v=0):Point=>[d*(.023+.141*u),1.518+.083*u+v,.186-.063*u-.016*u*u]
    const links=g.low?6:11
    for(let i=0;i<links;i++){
      const n=(i+.5)/links
      const p=chain(n),turn=i%2===0
      if(g.low)g.rod(M.Brass,chain(i/links),chain((i+1)/links),.006,.006,5)
      else{
        const at=(a:number)=>{
          const dx=Math.cos(a)*.687/links,dy=.006*Math.sin(a)
          return offset(chain(n+dx),-d*dy*.54,dy*(turn?.46:.879),dy*(turn?.877:.47))
        }
        for(let j=0;j<10;j++)g.rod(M.Trim,at(j*TAU/10),at((j+1)*TAU/10),.00231,.00231,4)
      }
      if(i===links-1||i%4===2)g.ball(M.Brass,p,.009,.009,.007,7,5)
    }
  }
  const point=(a:number,r:number,z:number)=>offset(center,Math.cos(a)*r,Math.sin(a)*r,z)
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    const l=point(a-.232,.034,.002),r=point(a+.232,.034,.002)
    g.plate(i%3===0?M.Trim:M.Brass,[point(a,.025,.004),l,point(a,i%3===0?.073:.052,.004),r],point(a,.041,.018),.18)
    if(i%3===0&&!g.low)g.ball(M.Trim,point(a,.062,.007),.004,.004,.004,6,4)
  }
  g.rod(M.Brass,center,offset(center,0,0,.013),.035,.035,16,true)
  cabochon(g,offset(center,0,0,.016),.021,.025,.017,M.Light)
  g.gem(M.Trim,offset(center,0,-.077,.006),.008,.02,.009,6)
}
/** A socket fitted to the actual haft axis keeps the blade and ferrule
 * together even when the rider couches the lance. The pennon shares the
 * same UV coordinates in the cloth and its moving shadow. */
export function lanceHead(g:Forge,start:Point,end:Point){
  g.axial(start,end,len=>{
    g.loft(M.Gun,[[len-.171,.029],[len-.138,.033],[len-.126,.039],[len-.079,.039],[len-.068,.032],[len+.039,.023],[len+.042,.001]],18)
    for(const k of [-.407,-.383,-.181,-.163,-.142,-.071,-.059]){
      const r=k<-.143?.034:.041
      g.loft(M.Trim,[[len+k-.007,r-.004],[len+k-.003,r],[len+k+.004,r],[len+k+.007,r-.003]],18)
    }
    const outline=[[-.067,.021,.022],[-.021,.051,.027],[.032,.067,.028],[.075,.061,.024],[.137,.034,.017],[.199,.01,.004],[.225,.0008,.0006]]
    for(const d of sides){
      const xy=(u:number,v:number,j:number):Point=>{
        const [h,r,w]=outline[j]
        const x=u*2-1
        return [r*x,len+h,w*(1.-Math.abs(x))*(1.-.096*Math.sin(v*Math.PI))*d]
      }
      g.grid(M.Blade,g.far?2:8,6,(u,v,_i,j)=>xy(u,v,j))
      if(!g.far){
        g.grid(M.Gun,4,6,(u,v,_i,j)=>offset(xy(.439+.122*u,v,j),0,0,.0013*d))
        for(const cross of sides){
          g.grid(M.Trim,2,6,(u,v,_i,j)=>offset(xy(.5+cross*(.094+u*.068),v,j),0,0,.00167*d))
          g.line(M.Brass,[[-.024*cross,len-.123,.015*d],[-.048*cross,len-.104,.009*d],[-.054*cross,len-.071,.014*d],[-.046*cross,len-.049,.018*d]],.0054,6)
        }
        g.gem(M.Light,[0,len+.012,.028*d],.009,.041,.004,6)
        cabochon(g,[0,len-.098,.041*d],.018,.027,.009,M.Cobalt,d,false)
      }
    }
    g.grid(M.Pennant,g.far?6:g.low?15:32,g.far?4:g.low?6:14,(u,v)=>{
      const fork=Math.max(0,1-Math.abs(2*v-1))
      const trail=u*(.646-.211*fork)
      const height=len-.276+.019*Math.sin(u*5.)+.048*u*u
      const x=-.009-.236*trail+.037*Math.sin(trail*17)*u
      const y=height+(v-.5)*(.221-.121*u)
      const z=-.019-trail
      return [x,y,z]
    })
  })
}

/** The waist clasp has a slightly curved front. Keep its central stone on
 * the moving girdle rather than embedding a second painted belt in the skirt. */
export function girdle(g:Forge){
  if(g.far)return
  const p:Point=[0,1.218,.181]
  const at=(x:number,y:number,z=0)=>offset(p,x,y-x*.073,z-1.833*x*x)
  g.brick(M.Leather,offset(p,0,0,-.013),.086,.066,.028,.005)
  const outline=(u:number,h:number,depth:number):Point=>{
    const s=Math.sin(TAU*u),c=Math.cos(TAU*u)
    return at(Math.sign(s)*Math.pow(Math.abs(s),.631)*.049*h,Math.sign(c)*Math.pow(Math.abs(c),.659)*.037*h,depth)
  }
  g.grid(M.Brass,g.low?10:28,3,(u,_v,_i,j)=>outline(u,[1,1,.883,.78][j],[-.012,.003,.008,.003][j]),true)
  g.grid(M.Chasing,7,5,(u,v)=>at((u-.5)*.084,(v-.5)*.058,.004))
  cabochon(g,at(0,0,.01),.014,.016,.009,M.Cobalt,1,false)
  if(g.low)return
  for(const d of sides){
    for(const s of sides)g.ball(M.Trim,at(d*.031,s*.019,.004),.0035,.0035,.004,6,4)
    for(let i=0;i<2;i++){
      const n=.06+i*.023
      const center=at(d*n,0,-.015-.009*i)
      g.brick(M.Brass,center,.008,.056,.017,.002)
      for(const s of sides)g.ball(M.Trim,offset(center,0,s*.021,.009),.003,.003,.004,6,4)
    }
  }
}

