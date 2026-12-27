import {Float32BufferAttribute} from 'three'
import {Forge,Steel as M,TAU,sides,type Point} from './forge'

// The palace end of the road has two winches flanking a nine-metre bascule.
// Coordinates in metres, pivot at (0, -2.6, 27.5). Groups 10–11 move on
// the GPU, so the two hoists and their rivets stay one draw call.
function links(g:Forge,a:Point,b:Point,span:number,thickness:number,sag=0) {
  g.axial(a,b,len=>{
    const count=Math.ceil(len/span)
    const stride=len/count
    const radius=thickness*.42
    const rings=g.low?6:9
    for(let i=0;i<count;i++){
      const station=(i+.5)/count
      const angle=Math.PI*(.5*i+.14)
      const cs=Math.cos(angle),sn=Math.sin(angle)
      const base=-sag*4*station*(1-station)
      g.grid(i%11===5?M.Brass:M.Gun,rings,4,(u,v)=>{
        const x=TAU*u,t=TAU*v
        const local=(thickness+radius*Math.cos(t))*Math.cos(x)
        const y=(stride*.677+radius*Math.cos(t))*Math.sin(x)
        const z=radius*Math.sin(t)
        return [local*cs-z*sn,station*len+y,base+local*sn+z*cs]
      })
    }
  })
}
function lamp(g:Forge,x:number,y:number,z:number){
  g.loft(M.Brass,[[y-.03,.137,.137,z,x],[y+.044,.188,.188,z,x],[y+.123,.117,.117,z,x]],8)
  g.rod(61,[x,y+.123,z],[x,y+.537,z],.101,.144,10)
  for(const [dy,r] of [[.024,.154],[.089,.147],[.138,.118],[.201,.121],[.461,.151],[.523,.161],[.553,.193],[.602,.145]]){
    g.rod(dy===.461||dy===.201?M.Gun:M.Trim,[x,y+dy-.009,z],[x,y+dy+.009,z],r,r,12,true)
  }
  g.rod(M.Brass,[x,y+.661,z],[x,y+.714,z],.102,.057,10)
  g.ball(M.Trim,[x,y+.797,z],.043,.056,.043)
  for(let j=0;j<4;j++){
    const a=TAU*(j+.5)/4,dx=Math.sin(a),dz=Math.cos(a)
    for(const k of sides){
      const mid:Point=[x+dx*.132-dz*.071*k,y+.34,z+dz*.132+dx*.071*k]
      g.line(M.Brass,[[x+dx*.121,y+.195,z+dz*.121],mid,[x+dx*.153,y+.457,z+dz*.153]],.009,5)
    }
  }
  for(const d of sides)for(const e of sides)
    g.rod(M.Gun,[x+d*.078,y+.083,z+e*.078],[x+d*.109,y+.55,z+e*.109],.023,.024,6)
  g.loft(M.Brass,[[y+.513,.179,.179,z,x],[y+.563,.195,.195,z,x],[y+.651,.092,.092,z,x],[y+.826,.009,.009,z,x]],8)
}
export function causeway(low=false) {
  const g=new Forge(low)
  for(const d of sides){
    const x=3.302*d
    for(let j=0;j<21;j+=4){
      const y=-j*.125-.327,z=12.022+j*.709
      g.rod(M.Brass,[x,y+1.107,z],[x,y+1.182,z],.401,.41,8)
      if(j%8===0)lamp(g,x,y+1.307,z)
      else g.gem(M.Brass,[x,y+1.308,z],.152,.213,.152,6)
      if(j<20){
        // In the axial frame of a +Z run, local +Z points down.
        links(g,[x,y+1.022,z+.342],[x,y+.522,z+2.494],.147,.052,-.311)
        g.brick(M.Shale,[x,y-.411,z+1.418],.475,.875,2.833)
      }
    }
    const p=d*4.181
    // Winch tower, spoked drum, suspension point.
    g.brick(M.Wall,[p,-3.427,27.292],1.272,10.971,1.552,.14)
    for(const [h,w,r] of [[-2.793,1.54,.522],[-2.438,1.871,.213],[1.807,1.591,.439],[2.107,1.832,.159]])
      g.brick(M.Shale,[p,h,27.22],w,r,w,.043)
    g.brick(M.Trim,[p,1.93,27.22],1.64,.076,1.637,.018)
    lamp(g,p,2.163,26.746)
    g.rod(M.Gun,[d*3.23,.83,27.35],[d*3.776,.83,27.35],.291,.307,16,true)
    for(const k of [3.272,3.575]){
      g.rod(M.Brass,[d*(k-.03),.83,27.35],[d*(k+.03),.83,27.35],.438,.438,14,true)
    }
    // The upper return pulley keeps the pulling direction above the leaf.
    const pulley:Point=[d*3.425,4.353,27.071]
    g.rod(M.Gun,[d*3.255,4.353,27.071],[d*3.983,4.353,27.071],.277,.277,12,true)
    for(const k of [3.27,3.54])g.rod(M.Brass,[d*(k-.03),4.353,27.071],[d*(k+.03),4.353,27.071],.356,.356,14,true)
    links(g,[d*3.425,.83,26.99],pulley,.237,.086)
    for(let j=0;j<5;j++){
      const z=37.188+j*5.572
      g.brick(M.Wall,[x,-6.514,z],.682,9.685,.919)
      g.brick(M.Snow,[x,-1.702,z],.826,.124,1.106)
      if(j<4)g.brick(M.Shale,[x,-2.324,z+2.786],.373,.679,5.63)
    }
    // A real metal hinge, seated below the timber road.
    g.rod(M.Brass,[d*2.813,-2.603,27.5],[d*3.762,-2.603,27.5],.243,.243,16,true)
  }
  g.brick(M.Wall,[0,-3.355,26.972],7.182,1.445,1.234,.076)
  g.brick(M.Shale,[0,-4.216,48.996],6.656,3.068,24.931)
  g.brick(M.Shale,[0,-5.474,75.782],6.657,5.518,29.859)
  g.bone=10
  for(let n=0;n<21;n++)
    g.brick(M.Oak,[0,-2.686,27.703+n*.426],6.351,.296,.418,.016)
  for(const d of sides){
    const x=d*3.11
    g.brick(M.Gun,[x,-2.663,31.972],.294,.441,8.953,.043)
    g.brick(M.Gun,[d*2.177,-2.827,31.972],.196,.454,8.959,.036)
    for(let j=0;j<=5;j++){
      const z=28.007+1.632*j
      g.brick(M.Gun,[0,-2.531,z],6.332,.042,.148,.016)
      for(const q of [2.089,2.967])g.ball(M.Brass,[d*q,-2.498,z],.061,.049,.061,6,3)
    }
    g.rod(M.Brass,[x,-2.768,36.188],[x,-2.338,36.188],.114,.119,10,true)
  }
  // A low medallion and flush tie rods so carts can cross when lowered.
  for(const d of sides){
    const from:Point=[d*3.126,-2.496,27.714]
    const to:Point=[-d*3.126,-2.496,36.219]
    g.line(M.Gun,[from,to],.116,8)
    g.line(M.Brass,[[from[0],-2.414,from[2]],[to[0],-2.414,to[2]]],.043,7)
  }
  const center=31.965
  g.loft(M.Brass,[[-2.533,1.779,1.779,center],[-2.391,1.822,1.822,center],[-2.338,1.749,1.749,center],[-2.333,1.623,1.623,center],[-2.368,1.586,1.586,center]],40)
  g.rod(60,[0,-2.477,center],[0,-2.353,center],1.614,1.614,40,true)
  for(let j=0;j<24;j++){
    const x=Math.sin(TAU*j/24),z=Math.cos(TAU*j/24)
    g.ball(M.Trim,[x*1.704,-2.325,center+z*1.704],.047,.048,.047,6,3)
    if(j%3===0)g.rod(M.Brass,[x*1.732,-2.435,center+z*1.732],[x*2.381,-2.489,center+z*2.381],.147,.012,5)
  }
  g.bone=11
  for(const d of sides)links(g,[d*3.425,4.353,27.071],[d*3.11,-2.41,36.188],.231,.087)
  const geo=g.geometry()
  geo.setAttribute('detail',new Float32BufferAttribute(new Float32Array(geo.getAttribute('position').count*3),3))
  return geo
}

export const gateMotion=/* glsl */`
  uniform float hoist;
  void pivotBridge(inout vec3 p,inout vec3 n,float motion){
    if(motion<9.5||hoist<.0001)return;
    const vec2 axle=vec2(-2.6,27.5);
    float a=hoist*1.386;
    mat2 shift=mat2(cos(a),-sin(a),sin(a),cos(a));
    if(motion<10.5){
      p.yz=axle+shift*(p.yz-axle);
      n.yz=shift*n.yz;
    }else{
      const vec2 drum=vec2(4.353,27.071);
      const vec2 end0=vec2(-2.41,36.188);
      vec2 start=end0-drum, current=axle+shift*(end0-axle)-drum;
      float u=dot(start,p.yz-drum)/dot(start,start);
      vec2 tangent=p.yz-drum-u*start;
      float normalOffset=dot(tangent,normalize(vec2(-start.y,start.x)));
      p.yz=drum+current*u+normalOffset*normalize(vec2(-current.y,current.x));
      vec2 r=normalize(current),s=normalize(start);
      n.yz=mat2(r,vec2(-r.y,r.x))*mat2(s.x,-s.y,s.y,s.x)*n.yz;
    }
  }`
