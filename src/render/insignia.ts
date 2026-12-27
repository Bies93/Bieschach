import {Forge,Joint as J,Steel as M,TAU,mix,polar,sides,type Point} from './forge'
import type {Role} from '../engine/model'
import {Quaternion,Vector3} from 'three'
import {cabochon} from './goldsmith'
const AEGIS=34,HELM=40,HOOD=41,PLUME=42
/** Hand-cut UV panels on the closed heads. Each cross-section includes the centre
 * of the face in the sheet, contour radius, depth and local visor relief. */
type Section = [number,number,number?,number?,number?]
type Patch=(u:number,v:number,i:number,j:number)=>[Point,number,number]

function surface(g:Forge,material:number,x:number,y:number,fn:Patch) {
  const offset=g.uv.length
  const map:number[]=[]
  g.grid(material,x,y,(u,v,i,j)=>{
    const [pt,a,b]=fn(u,v,i,j)
    if(material===AEGIS)map.push(a/1254,1-b/1254)
    else map.push(a/1536,1-b/1024)
    return pt
  })
  for(let i=0;i<map.length;i++)g.uv[offset+i]=map[i]
}
function visor(g:Forge,cx:number,cy:number,scale:number,rows:Section[]) {
  const high=g.far?7:g.low?12:28
  const crown=rows[0][0],height=rows.at(-1)![0]-crown
  const profile=(u:number,j:number,rear:boolean):Point=>{
    const [y,rad,z=rad*1.17,shift=0,peak=0]=rows[j]
    const a=(u-.5)*Math.PI,x=Math.sin(a),cos=Math.cos(a)
    const inset=rear?shift*(1-cos)-z*cos:shift+z*cos+peak*cos**10
    const base=y-(1-cos**5)*Math.max(0,y-cy-85)*.491
    const coordY=base-(rear?.258*Math.max(0,y-cy)*cos**3:0)
    return [x*rad*scale,1.825-(coordY-cy)*scale,inset*scale+.005]
  }
  surface(g,HELM,high,rows.length-1,(u,_v,_i,j)=>{
    const p=profile(u,j,false)
    const x=(u-.5)*Math.PI,rx=rows[j][1]
    return [p,cx+(.68*Math.sin(x)+.32*(u*2-1))*rx*.963,cy+(1.825-p[1])/scale]
  })
  // The nape has its own fluted plate and a fan-shaped inlay. The pierced
  // visor is confined to the front panel. Arc-length UVs meet at the hinges.
  surface(g,AEGIS,high,rows.length-1,(u,_v,_i,j)=>{
    const p=profile(u,j,true)
    return [p,940+(u-.5)*605,7+(rows[j][0]-crown)/height*607]
  })
  for(const d of sides){
    const seam=rows.map((_,j)=>profile((1+d)/2,j,true))
    if(!g.far)g.line(M.Brass,seam,.00281,5)
    const bolt=seam.reduce((p,q)=>Math.abs(p[1]-1.825)<Math.abs(q[1]-1.825)?p:q)
    g.ball(M.Brass,bolt,.008,.014,.014,9,7)
    if(!g.low)g.ball(M.Gun,[bolt[0]+d*.006,bolt[1],bolt[2]],.006,.009,.009)
  }
}
export function diadem(g:Forge) {
  const s=.000963,r=.132
  const arc=(a:number,y:number,expand=0):Point=>polar(r+expand,a,1.825+(254-y)*s,.145+expand,.003)
  // The gold circlet is a continuous strip with cut-away fleurons soldered to it.
  surface(g,HELM,g.far?16:g.low?32:64,g.far?2:7,(u,v)=>{
    const a=TAU*u, wave=Math.cos(a*8),py=161+42*v+4*Math.sin(Math.PI*v)-Math.pow((1+wave)*.5,2)*19
    return [arc(a,py,.008*(1-v)+.003*Math.cos(v*TAU)),288+Math.sin(a)*127,py]
  })
  for(let i=0;i<8;i++){
    const theta=i*TAU/8,tall=i%2===0
    const p=(a:number,y:number,h=0)=>arc(theta+a,151-(151-y)*(tall?1:.719),.012+(155-y)*.000062+h)
    const widths=[1,12,16,8,7,10,9,38,47]
    const ys=[8,31,43,56,71,100,119,145,163]
    surface(g,HELM,g.far?2:g.low?4:8,ys.length-1,(u,_v,_j,k)=>{
      const x=(u-.5)*2*widths[k]
      return [p(x*.0063,ys[k],.006*Math.sin(Math.PI*u)),289+x*.824,ys[k]]
    })
    for(const d of sides) {
      // Swept leaves traced with a tapering gold rib.
      const leaf:Point[]=[p(.034*d,109),p(.074*d,74),p(.127*d,59),p(.191*d,60),p(.224*d,75),p(.196*d,83)]
      for(let k=1;k<leaf.length;k++) g.rod(M.Trim,leaf[k-1],leaf[k],.007-(k-1)*.00094,.007-k*.00094,6)
      const bridge:Point[]=[p(.016*d,106),p(.163*d,126),p(.296*d,130),p(.394*d,116)]
      g.line(M.Brass,bridge,.004,5)
    }
    const center=arc(theta,166,.015)
    if(g.low)g.gem(M.Cobalt,center,.019,.027,.02,8)
    else g.local(center,new Quaternion().setFromAxisAngle(new Vector3(0,1,0),theta),()=>{
      g.ball(M.Brass,[0,0,-.004],.021,.028,.018,12,7)
      cabochon(g,[0,0,.008],.0145,.0195,.014,M.Cobalt,1,false)
    })
  }
}
function crenellations(g:Forge) {
  const radius=.124
  for(let i=0;i<10;i++){
    const t=i*TAU/10
    for(const dir of sides) surface(g,HELM,g.far?1:g.low?3:7,g.far?1:3,(u,v)=>{
      const a=(u-.5)*.381+t, r=radius+.012*v+.006*dir
      return [polar(r,a,1.969+.044*v,r*1.031),260+u*56,570-v*47]
    })
    for(const d of sides) {
      const a=t+.19*d
      g.rod(M.Trim,polar(.124,a,1.967,.129),polar(.138,a,2.014,.143),.0035,.004,5)
    }
    g.rod(M.Brass,polar(.137,t-.191,2.014,.141),polar(.137,t+.191,2.014,.141),.005,.005,6)
  }
}
function wings(g:Forge,cavalry=false) {
  const origin=cavalry?768:770,y=cavalry?774:243
  const s=cavalry?.00094:.000966
  for(const d of sides){
    const panels=cavalry?[[609,121,124],[649,109,137],[675,121,145],[735,111,164],[790,104,144],[835,101,119],[850,107,111]]:
      [[9,79,80],[57,106,119],[112,100,143],[139,94,149],[174,102,148],[221,101,125],[246,100,107]]
    for (const z of sides) surface(g,HELM,g.far?2:g.low?4:8,panels.length-1,(u,v,_i,j)=>{
      const [b,min,max]=panels[j], f=mix(min,max,u)
      return [[(f+13*(1-v))*s*d,1.825+(y-b)*s,.011+z*.035*Math.sin(u*Math.PI)*Math.min(1,(max-min)/44)-.077*(1-v)+.011*v],origin+d*f,b]
    })
  }
  if (!cavalry){
    surface(g,HELM,6,6,(u,v,_i,j)=>{
      const width=[1,9,11,15,12,13,16][j]
      return [[(2*u-1)*width*.00092,2.012-v*.166,.087+.04*v+.006*Math.sin(u*Math.PI)],770+(u*2-1)*width,56+v*166]
    })
  } else {
    const crown=[6,51,82,94,98,93,76,44,7]
    surface(g,PLUME,g.low?10:21,8,(u,v,_i,j)=>{
      const t=TAU*u,x=Math.cos(t)*crown[j]
      return [[x*.00083,1.942+Math.sin(v*Math.PI)*.175+.049*Math.sin(t)*Math.sin(v*Math.PI)-.086*v,
              .022-v*.32+.024*Math.cos(t*3)*Math.sin(v*Math.PI)],768+x,485+Math.abs(x)*.527+Math.abs(v-.5)*228]
    })
  }
}
function hood(g:Forge){
  // The cut follows the arched opening of the cowl. The inside has its own dark
  // lining, a sewn lip and folds that meet at the back seam.
  const sections=[
    // height, outer radius, aperture, lip offset, rear depth
    [6,1,0,9,4],[12,39,0,58,56],[28,71,0,87,83],[57,96,0,116,112],[94,117,0,138,130],
    [128,123,1,154,144],[151,129,20,154,149],[176,133,41,144,153],
    [214,146,69,126,156],[253,154,83,112,159],[298,167,89,108,159],
    [335,181,88,112,161],[375,199,78,118,161],[419,211,71,122,155],
    [455,202,56,145,148],[465,211,46,158,138]
  ]
  const h=sections.length-1
  // Shadowed folds of the lining close around the neck behind the mask.
  g.loft(43,[[1.635,.112,.101],[1.68,.146,.119,-.02],[1.745,.13,.114,-.013],
    [1.804,.121,.109,-.021],[1.878,.116,.107,-.024],[1.929,.096,.112,-.022],[1.97,.077,.073,-.015]],32,(p,a,k)=>{
      p[0]*=1+.054*Math.sin(k*1.3+5*a);p[2]+=.012*Math.sin(8*a+.7*k);return p
    })
  for (const d of sides) {
    const fabric=(u:number,j:number,inset=0):[Point,number,number]=>{
      const [y,r,aperture,lip,depth]=sections[j]
      const v=j/h,t=u*Math.PI
      const fold=(.08+.91*v)*Math.sin(t*7.7+v*3.23)*Math.sin(Math.PI*(.94*u+.043))*Math.sin(v*Math.PI*.721)
      const maximum=Math.min(r,(y-4)*.822+2,43+y*.377,96+y*.239)
      const band=aperture+Math.min(1,Math.sin(t*.946))*(maximum-aperture)
      const nx=(u<.5?aperture+Math.sin(t)*(r-aperture):r*Math.sin(t))+fold*13*Math.sin(t)
      const nz=Math.cos(t)*(u<.5?lip:depth)+13*Math.sin(t*5.28-v*2.9)*v+10*fold
      const hem=(.071*Math.sin(u*2.83)-.017*Math.cos(u*18.6)-.073*Math.exp(-u*8))*v**6
      return [[d*nx*.001228*(1-inset*.053),1.825+(255-y)*.001101+fold*.008-inset*.003-.014*(1-v)+hem,
        .00116*nz*(1-inset*.066)],1260+d*(band*.943),Math.min(462,y+3)]
    }
    const seg=g.far?6:g.low?12:26
    surface(g,HOOD,seg,h,(u,_v,_i,j)=>fabric(u,j))
    surface(g,43,seg,h,(u,_v,_i,j)=>fabric(u,j,1))
    surface(g,HOOD,2,h,(u,_v,_i,j)=>fabric(0,j,u))
    surface(g,HOOD,seg,1,(u,v)=>fabric(u,h,v))
    const trim:Point[]=[]
    for(let i=0;i<=seg;i++){
      const p=fabric(i/seg,h)[0]
      trim.push([p[0],p[1],p[2]])
    }
    g.line(M.Brass,trim,.0027,5)
    const piping:Point[]=[],rim:Point[]=[]
    for(let i=5;i<=h;i++){
      const p=fabric(0,i)[0]
      piping.push([p[0],p[1],p[2]+.001])
      const q=fabric(.046,i)[0]
      rim.push([q[0],q[1],q[2]+.0012])
    }
    g.line(M.Brass,piping,.0024,5)
    g.line(M.Trim,rim,.0014,4)
  }
}
export function headdress(g: Forge,role:Role) {
  if(role==='pawn')return
  g.bone=J.Head
  if(role==='king'){
    visor(g,289,251,.000947,[[153,3,7],[162,76,73],[183,117,127],[206,125,135],[229,126,138,4,12],
      [247,124,138,5,18],[253,121,124,5,14],[262,121,133,4,17],[284,117,138,4,23],[331,110,133,6,18],[376,115,126,6,29],[412,91,89,22,32],[443,46,48,57,19],[469,3,5,86]])
    diadem(g)
  } else if(role==='queen'){
    visor(g,770,250,.000994,[[106,2,14],[124,45,57],[152,74,86],[194,94,110],[222,101,124,4,19],[246,100,122,4,26],
      [258,98,116,7,28],[282,99,123,4,24],[306,94,117,5,17],[352,89,104,5,19],[381,83,87,9,21],[414,53,56,37,16],[462,3,7,92]])
    wings(g)
  } else if(role==='rook'){
    visor(g,288,739,.000845,[[577,3,3],[578,139,145],[608,151,154],[621,152,158],[637,136,148],[712,137,153,3,7],[721,142,156,3,7],[733,141,156,3,3],[738,139,145],[746,139,151],[755,141,156],[786,136,146,4,7],[887,135,149,4,12],[912,146,156,2,17],[927,145,155,1,18],[965,61,67,48],[989,2,7,82]])
    crenellations(g)
  } else if(role==='bishop') {
    visor(g,1261,259,.001244,[[153,4,12],[183,26,64],[219,70,83],[251,77,87,5,13],[267,78,81,5,14],[281,79,86,6,14],[339,74,81,7,17],[395,51,60,21,18],[441,4,19,53]])
    hood(g)
  } else if(role==='knight') {
    visor(g,769,780,.001025,[[632,11,16],[654,44,57],[691,89,92],[728,103,116],[766,101,118,3,15],
      [778,97,102,8,16],[798,97,112,6,18],[854,95,111,2,20],[879,94,104,1,22],[918,67,73,28,21],[952,4,6,81]])
    wings(g,true)
  }
}

