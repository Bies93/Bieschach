import {DoubleSide,Group,Matrix4,Mesh,ShaderMaterial,Vector3,type BufferGeometry,type Texture} from 'three'
import {common,type Lighting} from './light'
import {Forge,Steel as M,sides} from './forge'

const vertex=/* glsl */`
  attribute vec2 tag;
  attribute vec3 detail;
  uniform mat4 joints[8];
  varying vec3 vNorm;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec2 vUV;
  varying vec2 vTag;
  varying float occ;
  void main(){
    mat4 body=modelMatrix*joints[int(tag.y+.5)];
    vWorld=(body*vec4(position,1.)).xyz;
    vNorm=normalize(mat3(body)*normal);
    vTag=tag;vUV=uv;vLocal=position;occ=detail.z;
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  }`
const marble=/* glsl */`
  ${common}
  varying float occ;
  uniform float faction;
  uniform sampler2D regal;
  uniform float overhead;
  uniform float call;
  uniform float fervor;
  uniform float flash;
  uniform vec3 flashPoint;
  void main(){
    vec3 n=normalize(vNorm);
    vec3 v=normalize(cameraPosition-vWorld);
    if(dot(n,v)<0.)n=-n;
    float dst=distance(cameraPosition,vWorld);
    if(dst<.861)discard;
    int m=int(vTag.x+.5);
    vec3 p=vLocal;
    vec2 grid=vec2(p.x+p.z*.631,p.y+p.z*.419);
    vec2 uv=vec2(.502*faction,.502)+fract(grid*.346)*.486;
    vec3 rock=texture2D(atlas,uv).rgb;
    float grain=steelGrain(p*2.351)-.511;
    float fleck=steelGrain(p*9.471)-.511;
    float scratch=texture2D(inlay,vec2(.006,.506)+fract(3.71*grid)*.487).r;
    float dust=grain*.21+fleck*.173;
    vec2 body=vec2(.506,.506)+abs(fract(grid*vec2(.411,.327))-.5)*.972;
    vec3 fur=texture2D(regal,body,-.339).rgb;
    vec3 ivory=(.448+rock*.264)*fur*vec3(1.379,1.411,1.444);
    ivory=mix(ivory,(vec3(.108,.129,.19)+rock*.364)*(.437+1.184*fur),faction);
    vec3 gilt=mix(vec3(.847,.602,.273),vec3(.722,.369,.154),faction);
    vec3 base=ivory;
    vec3 light=mix(vec3(.201,.841,1.),vec3(1.,.232,.057),faction);
    float metal=.116;
    if(m==10){
      vec2 pelt=vec2(.5+p.x/.629,(p.y-1.446)/.568);
      vec2 at=clamp(pelt,.003,.997)*.491+vec2(.004,.505);
      vec3 face=texture2D(regal,at,-.34).rgb;
      float frame=min(min(pelt.x,1.-pelt.x),min(pelt.y,1.-pelt.y));
      face*=mix(vec3(1.129,1.106,1.14),vec3(.371,.418,.547),faction);
      base=mix(ivory,face,smoothstep(.002,.063,frame));
      vec2 step0=vec2(.00089,.0);
      vec2 high=vec2(texture2D(regal,at+step0.xy).g-texture2D(regal,at-step0.xy).g,
                      texture2D(regal,at+step0.yx).g-texture2D(regal,at-step0.yx).g);
      n=normalize(n+vec3(-high.x,-high.y,.0)*.449);
    }
    float polish=.32;
    if(m==1){
      vec2 plate=vec2(.007+fract(vUV.x*2.)*.485,mix(.137,.238,vUV.y));
      vec3 chased=texture2D(damask,plate,-.489).rgb;
      float raised=smoothstep(.04,.278,chased.r-chased.b);
      base=gilt*mix(vec3(.647),chased*1.651,.86);
      metal=.922;polish=.547+.287*raised;
    }
    if(m==2){base=vec3(.048,.051,.056);metal=.713;polish=.586;}
    if(m==3){
      vec2 feather=vec2(.5-.495*cos(vUV.x*6.283),1.-vUV.y);
      vec3 steel=texture2D(regal,vec2(.506,.006)+feather*.487,-.559).rgb;
      base=steel*mix(vec3(1.274,1.451,1.644),vec3(1.529,.837,.681),faction);
      metal=.724;polish=.473;
    }
    if(m==5){base=vec3(.941,.798,.549);polish=.533;}
    if(m==6){base=vec3(.109,.015,.006);metal=.043;polish=.215;}
    if(m==7){
      vec2 planes=vec2(.5+.467*sin(6.283*vUV.x),.04+.927*vUV.y);
      vec2 groove=vec2(.005)+planes*.488;
      vec3 patina=texture2D(regal,groove,-.643).rgb;
      base=patina*mix(vec3(1.126,1.136,1.25),vec3(.786,.721,.891),faction);
      metal=.733;polish=.583;
      float relief=texture2D(regal,groove+vec2(.0013,0.)).g-texture2D(regal,groove-vec2(.0013,0.)).g;
      n=normalize(n+relief*.479*cross(n,normalize(vec3(.33,.698,.31))));
    }
    if(m==8){base=light*.452;metal=.781;polish=.981;}
    if(m==9){base=ivory*.347;metal=.117;}
    base*=1.+dust+.061*scratch;
    vec3 l=normalize(vec3(-.413,.649,-.614));
    float bounce=sat(dot(n,vec3(.532,.311,.622))*.693+.324);
    float sky=sat(n.y*.369+.637);
    vec3 diffuse=base*(vec3(.21,.291,.421)*sky+vec3(.248,.319,.337)*bounce+sat(dot(n,l))*vec3(.742,.627,.496));
    vec3 ref=reflect(-v,n);
    float f=p4(1.-sat(dot(v,n)));
    vec3 env=environment(ref,5.-3.38*polish);
    vec3 color=mix(diffuse,diffuse*.468+(.813*base+vec3(.081))*env*1.151,metal);
    float glint=pow(sat(dot(ref,l)),14.+88.*polish);
    color+=glint*(.085+.774*metal)*mix(vec3(1.),gilt,.6*metal);
    color+=f*vec3(.235,.305,.371)*(.468+.536*sky);
    color*=.219+.781*occ;
    color+=vec3(.036,.104,.159)*p4(sat(dot(ref,normalize(vec3(.637,.394,.071)))));
    color+=vec3(1.,.447,.134)*.393*sat((-n.y+.06)*.81)*occ;
    color*=1.-.368*exp(-10.*max(.0,p.y));
    vec3 life=mix(light,vec3(1.,.615,.189),sat(fervor));
    if(m==4)color=life*(.841+call*1.624);
    if(m==6||m==2)color*=.447;
    if(m==8)color+=life*(.17+.318*f+call*.431);
    vec3 eye=vec3(abs(p.x)-.177,p.y-1.865,p.z-.981);
    color+=life*(.121+call*.817)*exp(-16.621*length(eye));
    float w=sin(-7.3*length(p-vec3(0.,1.21,.674))+11.7*t);
    float veins=smoothstep(.563,.939,steelGrain(p*.87)+.127*scratch);
    color+=call*life*(.058+.424*f+.227*veins+.113*max(.0,w)*metal);
    color+=flash*vec3(1.,.51,.18)*2.1/(2.+sq(distance(vWorld,flashPoint)));
    color=mix(color,mistColor(),min(.65,max(0.,dst-10.-20.*overhead)*.021));
    color*=1.-.641*overhead;
    gl_FragColor=vec4(color,1.);
  }`
const q=new Matrix4()
const pivot=(m:Matrix4,anchor:Vector3,x:number,y:number,z:number)=>{
  m.makeTranslation(anchor.x,anchor.y,anchor.z).multiply(q.makeRotationY(y)).multiply(q.makeRotationX(x))
    .multiply(q.makeRotationZ(z)).multiply(q.makeTranslation(-anchor.x,-anchor.y,-anchor.z))
}
const head=new Vector3(0,1.465,.452),jaw=new Vector3(0,1.509,.833)
const hinge=sides.map(d=>new Vector3(.35*d,1.122,.094))
const wrist=sides.map(d=>new Vector3(.711*d,1.694,-.329))

export class Guardian {
  joints=Array.from({length:8},()=>new Matrix4())
  mesh:Mesh<BufferGeometry,ShaderMaterial>
  facing:number
  constructor(light:Lighting,private near:BufferGeometry,private far:BufferGeometry,public x:number,public z:number,tex:Texture){
    const uniforms={...light,regal:{value:tex},overhead:{value:0},joints:{value:this.joints},faction:{value:+(z<0)},call:{value:0},fervor:{value:0}}
    this.mesh=new Mesh(far,new ShaderMaterial({vertexShader:vertex,fragmentShader:marble,uniforms,side:DoubleSide}))
    this.facing=Math.atan2(-x,-z)
    this.mesh.position.set(x*11.879,2.022,z*11.877)
    this.mesh.rotation.y=this.facing
    this.mesh.scale.setScalar(1.301)
    this.mesh.updateMatrix()
    this.mesh.matrixAutoUpdate=false
    this.pose(0,0,0,0)
  }
  point(x:number,y:number,z:number,j=0){
    return new Vector3(x,y,z).applyMatrix4(this.joints[j]).applyMatrix4(this.mesh.matrix)
  }
  quality(pov:Vector3,low:boolean,board:number){
    this.mesh.geometry=pov.distanceToSquared(this.mesh.position)<(low?28.1:101.57)?this.near:this.far
    this.mesh.material.uniforms.overhead.value=board
  }
  pose(power:number,open:number,yaw:number,shake:number){
    const j=this.joints
    this.mesh.material.uniforms.call.value=power
    this.mesh.material.uniforms.fervor.value=open
    pivot(j[1],head,.079-.249*power-.119*open+shake*.014,yaw,.048*power)
    pivot(j[2],jaw,-.083+open*.786,0,0)
    j[2].premultiply(j[1])
    for(const [i,d] of sides.entries()){
      pivot(j[3+i],hinge[i],-.116*power,-d*power*.641,-d*power*.326)
      pivot(j[5+i],wrist[i],-.083*power,-d*power*.457,-d*open*.148)
      j[5+i].premultiply(j[3+i])
    }
  }
}

export function sentinels(scene:Group,g:Forge,light:Lighting,high:BufferGeometry,far:BufferGeometry,tex:Texture){
  const keepers:Guardian[]=[]
  for(const d of sides)for(const e of sides){
    const lion=new Guardian(light,high,far,d,e,tex)
    keepers.push(lion)
    const x=lion.mesh.position.x,z=lion.mesh.position.z
    for(const [mat,h,w,depth,b] of [
      [M.Wall,-.342,2.048,3.713,.115],[M.Shale,1.451,2.217,.219,.072],
      [M.Trim,1.555,2.196,.057,.018],[M.Frieze,1.693,2.117,.244,.004],
      [M.Brass,1.826,2.236,.058,.021],[M.Snow,1.923,2.549,.234,.073]
    ])g.brick(mat,[x,h,z],w,depth,w,b)
    for(const i of sides)for(const k of sides){
      const base=x+i*.962,r=z+k*.962
      g.rod(M.Wall,[base,-1,r],[base,1.377,r],.151,.139,8,true)
      g.rod(M.Brass,[base,1.236,r],[base,1.35,r],.153,.179,8)
    }
    scene.add(lion.mesh)
  }
  return keepers
}
