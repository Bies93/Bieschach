import {DoubleSide,Matrix4,ShaderMaterial,Texture,Vector3} from 'three'
import {sunShadow,fabricWind} from './projection'
import {stillCloth} from './mantle'
import {JOINTS} from './forge'
import {transmission} from './eyepiece'

export const common = /* glsl */`
  uniform sampler2D atlas;
  uniform sampler2D inlay;
  uniform sampler2D warden;
  uniform sampler2D helms;
  uniform sampler2D destrier;
  uniform sampler2D damask;
  uniform sampler2D aegis;
  uniform sampler2D vista;
  uniform sampler2D beyond;
  uniform float t;
  uniform float age;
  uniform float twilight;
  uniform float volts;
  uniform float stage;
  varying vec3 vNorm;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec2 vUV;
  varying vec2 vTag;
  const float TAU=6.28318530718;
  float sat(float a){return clamp(a,0.,1.);}
  float sq(float a){return a*a;}
  float p4(float a){return sq(sq(a));}
  float p8(float a){return sq(p4(a));}
  vec3 mistColor(){return mix(mix(vec3(.32,.44,.55),vec3(.18,.37,.45),step(.5,stage)),vec3(.57,.312,.24),step(1.5,stage));}
  // The same ray through the sky and a fading tower must see the same fog.
  // Project two decks into world space so they move at different speeds
  // during the transition from the battlements to the tactical camera.
  float vapour(vec2 p,float mip) {
    vec2 uv=.019+.458*abs(2.*fract(p)-1.);
    return textureLod(atlas,uv,mip).g-.49;
  }
  vec3 undercloud(vec3 d){
    vec2 slope=d.xz/max(.33,-d.y);
    vec2 point=cameraPosition.xz+slope*(cameraPosition.y+13.);
    vec2 wind=vec2(-.152,.046)*t;
    vec2 p=(point+wind)*.0069+vec2(.01,.318);
    vec2 q=mat2(.8,-.6,.6,.8)*(point-6.*slope+wind*1.52)*.0171+.117;
    float ridge=vapour(p,4.87);
    float billow=vapour(q+ridge*.44,3.8);
    float fine=vapour(2.84*q+billow*.43+wind*.016,2.4);
    float density=smoothstep(-.176,.194,1.04*ridge+billow+.66*fine);
    float rim=max(.0,.694*ridge-.82*billow);
    float shaft=sat(.67-.37*d.x-.43*d.z);
    vec3 fog=mistColor()*(.145+.456*density);
    fog+=vec3(.738,.788,.834)*(rim+.132*density*density)*shaft;
    float depth=smoothstep(.45,.94,-d.y);
    return mix(mistColor()*.268,fog*(1.-.271*depth),depth);
  }
  vec3 amber(){return mix(vec3(1.,.774,.498),vec3(1.,.434,.192),step(1.5,stage));}
  vec3 flame(){return mix(mix(vec3(1.,.51,.151),vec3(.118,.662,1.),step(.5,stage)),vec3(1.,.241,.051),step(1.5,stage));}
  // Two openings in the cloud deck follow the sun projection used for the
  // skinned shadows. A moving piece and the square below share one light.
  float skylight(vec3 w) {
    vec2 p=w.xz+w.y*vec2(.713,-.57);
    float axis=dot(p,vec2(.886,.464))+.814*sin(.16*t);
    return sat(1.-sq((axis+.91)*.152))+.57*sat(1.-sq((axis-7.)*.43));
  }
  vec3 radianceTint(float direct) {
    vec3 fill=vec3(.619,.735,.894);
    vec3 daylight=mix(vec3(.481,.349,.197),vec3(.283,.296,.243),step(.5,stage));
    return fill+daylight*direct;
  }
  // Inputs are already display-referred. Keep the curve continuous in
  // value and slope at the knee, retaining fine detail on hot gilding.
  vec3 shoulder(vec3 c){
    vec3 highlights=max(vec3(.0),c-.711);
    return c-highlights+highlights/(1.+2.71*highlights);
  }
  #ifdef PANORAMA
  vec2 dome(vec3 d) {
    float a=atan(d.x,-d.z);
    float v=.598+(asin(clamp(d.y,-.999,.999))+.015)*1.047;
    float center=stage<.5?.458:stage<1.5?.483:.462;
    return vec2(center+a/2.13,v);
  }
  vec3 environment(vec3 d,float level) {
    vec2 uv=dome(d);
    // Two independent arcs overlap along the snow line. The sun belongs
    // to the front alone. The reverse side spans the valley of Nevenheim.
    float turn=smoothstep(-.722,-.566,d.z*inversesqrt(max(.0001,dot(d.xz,d.xz))));
    vec3 sky=vec3(0.);
    if(turn<1.)sky=texture2D(vista,vec2(uv.x,clamp(uv.y,.002,.998)),level).rgb;
    if(turn>.0){
      float a=atan(-d.x,d.z);
      vec2 back=vec2(.5+a/4.798,clamp(uv.y-.081,.002,.998));
      vec3 valley=texture2D(beyond,back,level).rgb;
      if(stage>1.5)valley=valley*vec3(1.,.945,.862);
      else if(stage>.5)valley*=vec3(.818,.953,1.097);
      else valley=valley*1.148+vec3(.046,.032,.022);
      sky=mix(sky,valley,turn);
    }
    float horizon=smoothstep(-.05,.08,uv.y);
    return mix(mistColor()*.268,sky,horizon);
  }
  #else
  // The armour samples a filtered six-face capture, avoiding inverse
  // trigonometry, a second texture lookup and colour grading at every pixel.
  uniform samplerCube radiance;
  vec3 environment(vec3 d,float level) {
    return textureCube(radiance,d,level-1.756).rgb;
  }
  #endif
  float steelGrain(vec3 v) {
    vec2 p=fract(vec2(v.x+v.z*.661,v.y-v.z*.326));
    return texture2D(atlas,vec2(.014)+p*.47).r;
  }
`
const vertex=/* glsl */`
  attribute vec2 tag;
  #ifdef HARNESS
   attribute vec3 detail;
   varying float vAO;
  #endif
  varying vec3 vNorm;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec2 vUV;
  varying vec2 vTag;
  uniform mat4 bones[${JOINTS}];
  uniform float t;
  uniform float drift;
  uniform float disintegrate;
  ${fabricWind}
  void main() {
    mat4 b=bones[int(tag.y+.5)];
    #ifdef HARNESS
    if(detail.y>.0) b=b*(1.-detail.y)+bones[int(detail.x+.5)]*detail.y;
    vAO=detail.z;
    #endif
    vec3 basis=normal;
    vec3 local=bendCloth(position,tag,uv,t,drift,basis);
    vec4 world=modelMatrix*b*vec4(local,1.);
    vNorm=normalize(mat3(modelMatrix)*mat3(b)*basis);
    vWorld=world.xyz;
    vLocal=position;
    vTag=tag;
    vUV=uv;
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`

const fragment=/* glsl */`
  ${common}
  uniform mat4 projectionMatrix;
  #ifdef HARNESS
    varying float vAO;
    ${sunShadow}
  #endif
  uniform float side;
  uniform float hit;
  uniform float selected;
  uniform float danger;
  uniform float disintegrate;
  uniform float opacity;
  uniform vec3 flashPoint;
  uniform float flash;
  uniform float weapon;
  uniform sampler2D glassFeed;
  uniform sampler2D glassDepth;
  uniform vec3 glassPlane;
  uniform vec3 glassRect;
  uniform float ghost;
  uniform float dropped;
  uniform vec3 sight;
  uniform float mist;
  // Reuse the relief channels of the breastplate on the Onyx shields,
  // surcoats and lance pennants. Crop the gold border to the local trim.
  float raven(vec2 uv) {
    vec3 glyph=texture2D(aegis,vec2(.02,.529)+clamp(uv,0.,1.)*.449,-.5).rgb;
    float mask=1.-smoothstep(.451,.495,max(abs(uv.x-.5),abs(uv.y-.5)));
    return mask*smoothstep(.072,.289,glyph.r-glyph.b)*(.21+.768*glyph.g);
  }
  void main() {
    int m=int(vTag.x+.5);
    float white=1.-side;
    vec3 n=normalize(vNorm);
    vec3 view=normalize(cameraPosition-vWorld);
    if(dot(n,view)<0.)n=-n;
    float noise=steelGrain(vLocal*1.72);
    float grain=(noise-.55);
    float d=distance(vWorld,cameraPosition);
    // At full field of view, engraving is narrower than one pixel in
    // the opposing rank. Zoom brings the same texel back into view.
    float lod=1.-smoothstep(4.51,12.41,d/max(1.,.584*projectionMatrix[1][1]));
    #ifdef DETAIL
    float fine=.5;
    if(lod>.0){
      fine=steelGrain(vLocal*3.6+vec3(.32,.45,.2));
      n=normalize(n+vec3(grain,fine-.51,.49-noise)*.144*lod);
    }
    #endif
    // Loose weapons fall and roll in world space. Burn outward from the
    // marble, with the noise anchored to the metal as it turns.
    float fadeEdge=dropped>.5?vWorld.y+.461+grain*.775-disintegrate*2.35:
      vLocal.y+grain*.85-disintegrate*3.5+.3;
    if(disintegrate>0. && fadeEdge<0.)discard;
    float outline=0.;
    if(ghost>1.){
      // Dissolve just the part of an ally directly across the sightline.
      // Measure at the target, keeping its helmet clear even at high zoom.
      vec3 delta=sight-cameraPosition;
      vec3 nearest=delta-dot(delta,view)*view;
      float radius=length(nearest*vec3(1.,.312,1.))+(noise-.55)*.217;
      if(radius<.623)discard;
      outline=1.-smoothstep(.633,.754,radius);
      if(radius<.924 && fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))>smoothstep(.61,.924,radius))discard;
    }else if(ghost>.2 && mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*2.,4.)<3.)discard;
    #ifdef HARNESS
    if(m==53)n=normalize(view-n*(dot(n,view)*.999));
    #endif
    float nv=sat(dot(n,view));
    vec3 r=reflect(-view,n);
    float edge=p4(1.-nv);
    vec3 color=vec3(0.);
    vec3 key=mix(mix(vec3(1.,.859,.693),vec3(.641,.919,1.),step(.5,stage)),vec3(1.,.6,.365),step(1.5,stage));
    float direct=skylight(vWorld);
    vec3 jewel=mix(vec3(1.33,.137,.04),vec3(.11,1.35,1.54),white);
    #ifdef HARNESS
    if(m<30||m==50||m==51||m==52){
    #endif
    vec3 faction=mix(vec3(.32,.049,.079),vec3(.035,.191,.262),white);
    vec3 tint=mix(vec3(.167,.178,.208),vec3(.81,.856,.897),white);
    vec3 base=tint;
    float metal=.87,gloss=.74,lit=0.;
    if(m==1) {base=mix(vec3(.85,.43,.173),vec3(1.,.725,.36),white);metal=.79;gloss=.8;}
    else if(m==2) {base=vec3(.116,.083,.073);metal=.06;gloss=.22;}
    else if(m==3) {base=mix(vec3(.43,.025,.049),vec3(.77,.779,.741),white);metal=.0;gloss=.09;}
    else if(m==4) {base=jewel;metal=.49;lit=.38;}
    else if(m==5) {base=vec3(.898,.949,1.);gloss=.94;}
    else if(m==6) {base=vec3(.009,.013,.022);gloss=.02;metal=0.;}
    else if(m==7) {base=faction*1.13;metal=.14;gloss=.31;}
    else if(m==8) {base=vec3(.155,.162,.178);metal=.5;gloss=.35;}
    else if(m==9) {base=mix(vec3(.572,.284,.133),vec3(.844,.574,.27),white);gloss=.51;}
    else if(m==10||m==24){base=mix(vec3(.148,.133,.16),vec3(.893,.868,.79),white);metal=0.;gloss=.04;}
    else if(m==25||m==27){base=faction*.869;metal=.685;gloss=.53;}
    else if(m==28){base=vec3(.113,.149,.206);metal=.911;gloss=.578;}
    else if(m==29){base=vec3(.718,.807,.869);metal=.892;gloss=.817;}
    else if(m==26){base=vec3(.246,.125,.082);metal=.14;gloss=.16;}
    else if(m==11){base=vec3(1.,.43,.17);lit=1.;}
    else if(m==12){base=vec3(.114,.145,.186);gloss=.647;}
    else if(m==13){base=vec3(.033,.193,.266);metal=.91;gloss=1.;}
    else if(m==14){base=vec3(.211,.114,.064);metal=.04;gloss=.23;}
    else if(m==15){base=mix(vec3(.088,.064,.08),vec3(.57,.537,.495),white);metal=.0;gloss=.15;}
    else if(m==21){base=vec3(1.,.6,.24);lit=1.41;}
    else if(m==22){base=vec3(.76,.035,.057);metal=.82;gloss=.95;}
    else if(m==23){base=vec3(.02,.403,.576);metal=.87;gloss=.98;}
    vec3 L=normalize(vec3(-.69,.874,.42));
    float nd=sat(dot(n,L));
    #ifdef DETAIL
    vec2 samplePoint=vec2(vLocal.x+abs(vLocal.z)*.685,vLocal.y+vLocal.z*.14);
    float ornament=texture2D(inlay,vec2(.007,.507)+fract(samplePoint*1.17)*.486).r;
    float emboss=smoothstep(.22,.85,ornament);
    if (m==0 || m==7 || m==1 || m==9){
      float power=m==7?.46:(m==0?.23:.58);
      base*=1.-power*.22+power*emboss;
      gloss+=ornament*.26;
      if (m==0||m==7) base=mix(base,vec3(1.,.691,.36),emboss*power*.55);
    }
    if(m==26){
      vec2 uv=vec2(1.-abs(vUV.x*2.-1.),vUV.y);
      float brocade=texture2D(inlay,vec2(.007,.507)+fract(uv*vec2(1.476,3.54))*.486).r;
      base*=.776+brocade*.41+grain*.279;
      base+=vec3(.193,.124,.061)*smoothstep(.471,.519,abs(vUV.x-.5));
    }
    if (m==8) base*=.58+texture2D(inlay,vec2(.508,.008)+fract(samplePoint*4.64)*.482).r*1.7;
    #endif
    if(m==25||m==27||m==28||m==29||m==51||m==52){
      // A laurel and a crowned sword are struck into the shield, with a
      // separate chasing pattern in the rim, rather than a painted shadow.
      vec2 uv=vUV;
      float tower=float(m==27);
      float margin=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)*(1.+tower*.536));
      vec2 art=(uv-vec2(.5,.357))/vec2(.776,mix(.728,.528,tower))+vec2(.5,.397);
      float outside=step(.499,max(abs(art.x-.5),abs(art.y-.5)));
      vec2 faceUV=vec2(.502)+clamp(vec2(art.x,1.-art.y),.004,.996)*.497;
      vec2 patUV=vec2(.006,.506)+vec2(uv.x,1.-uv.y)*.488;
      vec2 floralUV=vec2(.006,.506)+fract(uv*vec2(1.47,2.1+tower*1.1))*.488;
      float contrast=texture2D(inlay,floralUV,.38).r;
      float isInset=1.-smoothstep(.055,.088,margin);
      float loop=sat(1.-abs(margin-.066)*221.);
      float foot=smoothstep(.633,.849,uv.y)*tower;
      vec2 lower=vec2(.006,.506)+clamp(vec2(uv.x,1.-(uv.y-.583)*2.54),.005,.995)*.49;
      if(foot>.5)faceUV=lower;
      if(m==28)faceUV=patUV;
      if(m>=51)faceUV=uv;
      if(m==29)faceUV=vec2(.006,.008)+vec2(fract(uv.y*3.),uv.x)*vec2(.488,.097);
      float pattern=texture2D(inlay,faceUV,-.58).r;
      if(m!=28&&m!=29&&m!=51)pattern*=max(1.-outside,foot*.63);
      bool ravenShield=side>.5&&(m==25||m==27)&&foot<.5;
      if(ravenShield){
        faceUV=vec2(art.x,1.-art.y);
        pattern=raven(faceUV);
        faceUV=vec2(.02,.529)+clamp(faceUV,.0,1.)*.449;
      }
      float raised=smoothstep(.075,.487,pattern);
      vec3 enamel=mix(vec3(.168,.026,.037),vec3(.033,.098,.173),white);
      enamel*=.744+contrast*.758;
      enamel=mix(enamel,vec3(.23,.184,.128),isInset);
      enamel+=vec3(.52,.367,.192)*loop;
      if(m==28)enamel=vec3(.111,.148,.194);
      if(m==29)enamel=vec3(.391,.451,.509);
      if(m==51)enamel=vec3(.032,.057,.086);
      vec3 leaf=mix(vec3(.976,.549,.271),vec3(1.,.733,.364),white);
      base=mix(enamel,leaf*(.44+pattern*.868),raised);
      if(m==51)base=mix(enamel,vec3(1.,.682,.283)*(.251+.923*pattern),raised);
      if(m==52){
        vec3 crest=texture2D(damask,uv,-.541).rgb;
        raised=smoothstep(.04,.278,crest.r-crest.b);
        base=mix(crest*vec3(.409,.623,.911),crest*vec3(1.096,.961,.816),raised);
      }
      metal=.679+.26*raised;
      gloss=.553+.319*raised+.13*grain;
      #ifdef DETAIL
      if(lod>.0){
        vec2 delta=vec2(.0013,0.);
        float dx=texture2D(inlay,faceUV+delta.xy).r-texture2D(inlay,faceUV-delta.xy).r;
        float dy=texture2D(inlay,faceUV+delta.yx).r-texture2D(inlay,faceUV-delta.yx).r;
        if(ravenShield){
          dx=texture2D(aegis,faceUV+delta.xy).g-texture2D(aegis,faceUV-delta.xy).g;
          dy=texture2D(aegis,faceUV+delta.yx).g-texture2D(aegis,faceUV-delta.yx).g;
        }
        if(m==52){
          dx=texture2D(damask,faceUV+delta.xy).g-texture2D(damask,faceUV-delta.xy).g;
          dy=texture2D(damask,faceUV+delta.yx).g-texture2D(damask,faceUV-delta.yx).g;
        }
        vec3 A=cross(dFdy(vWorld),n),B=cross(n,dFdx(vWorld));
        vec2 ds=dFdx(faceUV),dt=dFdy(faceUV);
        vec3 S=A*ds.x+B*dt.x,T=A*ds.y+B*dt.y;
        n=normalize(n-(S*dx+T*dy)*inversesqrt(max(1.e-19,max(dot(S,S),dot(T,T))))*lod*(.694+.67*raised));
        nv=sat(dot(n,view));r=reflect(-view,n);nd=sat(dot(n,L));edge=p4(1.-nv);
      }
      #endif
    }
    bool clockwork=weapon>.5||abs(vTag.y-28.)<.5;
    if(m==12 && clockwork){
      float polish=steelGrain(vec3(vLocal.xy*6.1,vLocal.z*13.9));
      float oil=steelGrain(vec3(vLocal.xz*.78,vLocal.y*1.1));
      float petal=texture2D(inlay,vec2(.007,.506)+fract(vec2(vLocal.z*3.43,(vLocal.y+vLocal.x*.46)*3.2))*.484).r;
      base=vec3(.069,.096,.137)*(.688+.211*oil+.399*polish);
      base+=vec3(.367,.253,.168)*smoothstep(.03,.961,petal)*.262;
      gloss=.761+.072*grain+.146*polish;
    }
    if(m==14 && clockwork){
      float wood=steelGrain(vec3(vLocal.x*36.,vLocal.y*17.,vLocal.z*2.41));
      float heart=steelGrain(vec3(vLocal.x*13.,vLocal.y*16.,vLocal.z*1.05));
      base=vec3(.292,.099,.057)*(.526+wood*.778+heart*.475);
      base+=vec3(.099,.053,.012)*grain;gloss=.428+wood*.144;
    }
    if(m==50){
      vec2 uv=vec2((vUV.x-.199)*3.93+.5,(vUV.y-.5)*1.31+.5);
      float clip=1.-step(.495,max(abs(uv.x-.5),abs(uv.y-.5)));
      float crest=texture2D(inlay,vec2(.504)+clamp(uv,.0,1.)*.491).r*clip;
      if(side>.5)crest=raven(uv)*clip;
      float seam=min(min(vUV.y,1.-vUV.y),(1.-vUV.x)*2.1);
      float hem=1.-smoothstep(.021,.046,seam);
      float stitch=1.-smoothstep(.004,.016,abs(seam-.092));
      float ribbon=(1.-smoothstep(.006,.019,abs(vUV.x-.569-.1*abs(vUV.y-.5))));
      float gold=smoothstep(.193,.676,max(crest,max(max(hem,stitch),ribbon)));
      float silk=texture2D(inlay,vec2(.007,.507)+fract(vUV*vec2(1.41,.84))*.486).r;
      base=faction*(1.17+.47*silk+.253*grain);
      base=mix(base,vec3(.967,.749,.342)*(.84+.283*silk),gold);
      metal=.04+.396*gold;gloss=.18+.357*gold;
    }
    if(m==3){
      float mantle=float(vTag.y>8.5&&vTag.y<9.5);
      float seam=min(min(vUV.x,1.-vUV.x),1.-vUV.y);
      vec2 uv=vec2((vUV.x-.5)*1.47+.5,1.268-vUV.y*1.656);
      float crest=texture2D(inlay,vec2(.504)+clamp(uv,.0,1.)*.491).r*mantle;
      if(side>.5)crest=raven(uv)*mantle;
      float cloth=texture2D(inlay,vec2(.007,.507)+fract(vUV*vec2(2.,2.735))*.486).r;
      vec2 edgeUV=vec2(fract(3.14*(seam==1.-vUV.y?vUV.x:vUV.y)),fract(seam*11.721));
      float hem=texture2D(inlay,vec2(.008)+edgeUV*vec2(.482,.104)).r;
      float border=1.-smoothstep(.074,.091,seam);
      vec3 velvet=mix(vec3(.319,.035,.063),vec3(.055,.122,.203),white);
      base=mix(base,velvet,max(.183+.817*border,mantle*(gl_FrontFacing?.265:.871)));
      base*=.975+.171*cloth;
      float gold=smoothstep(.152,.718,max(crest,hem*border));
      base=mix(base,vec3(.937,.639,.271),gold*.926);
      metal+=.33*gold;
      gloss+=.176*gold;
    }
    float rim=sat(dot(n,normalize(vec3(-.48,.29,-.73))));
    float kick=sat(dot(n,normalize(vec3(.691,.378,-.684))));
    float floorOcclusion=mix(smoothstep(-.27,.85,vLocal.y),1.,weapon);
    vec3 hemi=mix(vec3(.218,.218,.227),vec3(.667,.768,.88),n.y*.5+.5);
    vec3 env=environment(r,4.1-gloss*1.32);
    float sun=sat(dot(r,L));
    float strip=sat(dot(r,normalize(vec3(.158,.629,-.803))));
    vec3 spec=vec3(.014,.028,.049)+env*vec3(.682,.759,.869)+hemi*.115;
    spec+=key*(p8(sun)*.59+pow(sun,60.)*.92);
    spec+=vec3(.567,.72,.926)*(p8(strip)*.77+pow(strip,38.)*.69);
    spec+=vec3(.517,.567,.644)*sq(sat(1.-abs(r.y-.3)*7.))*.448;
    vec3 fill=hemi*.57+key*nd*.551+vec3(.416,.674,.914)*kick*.39+amber()*rim*.36;
    color=base*fill*(1.-metal*.479);
    color+=spec*mix(vec3(.128),mix(base,vec3(1.),.193),metal)*(.37+.85*gloss);
    color+=vec3(.536,.755,1.)*edge*(.16+metal*.47);
    color+=p4(kick)*vec3(.35,.587,.876)*(.18+.41*metal);
    color+=amber()*p4(rim)*(.174+.442*metal);
    if(m==10||m==24){
      float topcoat=float(m==24);
      vec2 uv=vUV;
      float u=mix(uv.x*873.+1.846*sin(6.34*uv.y),uv.x*3.77+.122*sin(7.*uv.y),topcoat);
      float strand=fract(89.749*fract(floor(u)*.0797)*fract(floor(u)*.3491));
      float ripple=cos(TAU*u*.367+1.93*uv.y)*.048;
      float hair=mix(.674,.778,topcoat)+.365*strand+ripple+.241*grain;
      float clumps=.842+.19*steelGrain(vLocal*1.64);
      float tip=topcoat*smoothstep(.15,.94,uv.y);
      vec3 fibre=mix(vec3(.066,.06,.076),vec3(.923,.913,.869),white);
      float gloss=pow(sat(1.-abs(n.y-.383)),4.)*(.041+.089*strand);
      color=fibre*(hemi*.88+key*(.153+.271*nd)+vec3(.314,.473,.661)*kick*.371)*hair*(clumps+.134*tip);
      color+=vec3(.795,.884,.942)*(.067+.054*white)*tip+key*gloss+.09*rim;
    }
    if(m==4||m==22||m==23){
      vec3 stone=m==22?vec3(.746,.035,.086):m==23?mix(vec3(.661,.022,.053),vec3(.026,.307,.531),white):mix(vec3(.948,.044,.035),vec3(.023,.594,.865),white);
      float under=sat(dot(r,normalize(vec3(.297,-.871,.461))));
      float glint=p8(sat(dot(r,normalize(vec3(-.571,.404,.623)))));
      float facets=.182+.233*nv+.393*p4(nd)+.072*grain+.594*p4(under);
      float heart=m==4?.209+.057*sin(t*3.667+vLocal.y*15.37):.046;
      color=color*.177+stone*(facets+heart)+vec3(.116,.172,.177)*p4(kick)+edge*.467;
      color+=vec3(.764,.927,1.)*(glint*glint*.826+pow(sun,28.)*.725)+env*.119;
      color+=stone*(.041+.159*p8(sat(dot(normalize(vec3(.41,.44,.74)),n))));
      if(m==4)color*=vec3(1.,.945,1.);
    }
    color*=.62+.38*floorOcclusion;
    color*=1.+grain*(.41+lod*.38);
    if (m==8) color*=.806+.194*cos(vLocal.y*454.);
    color=mix(color,base*(.71+.28*nv)+.19*pow(nv,5.),clamp(lit,0.,1.));
    if (m==0 || m==9 || m==7) color*=.91+.119*sat(n.y+.35);
    color=1.086*(color-.031);
    #ifdef HARNESS
    }else if(m==53){
      // A combed ribbon has a tangent down the lock. Reflections follow
      // this tangent, with separate warm sun and cool sky lobes.
      // The baked vector on a fibre points along its flow. Interpolate it
      // over the lock to keep the highlights continuous across triangles.
      vec3 T=normalize(vNorm);
      float slot=vUV.x*32.;
      float phase=floor(slot)*2.71, across=fract(slot);
      float stripe=slot*35.+.91*sin(vUV.y*5.31+phase);
      float fleck=.137*sin(stripe)+.114*sin(1.56*stripe+phase);
      fleck*=1.-smoothstep(.751,4.7,fwidth(stripe));
      vec3 L=normalize(vec3(-.69,.874,.42));
      float keyshine=sat(1.-sq(dot(T,normalize(view+L))));
      float reflection=sat(1.-sq(dot(T,normalize(view+vec3(.29,.82,-.937)))));
      float wrap=.43+.53*sat(.28+dot(n,L));
      float sheen=.492+.35*(1.-abs(across*2.-1.))+.161*sin(phase)+fleck;
      vec3 root=mix(vec3(.096,.062,.059),vec3(.081,.087,.11),white);
      color=root*(1.06+wrap)*(.83+sheen*.937);
      color+=key*pow(keyshine,29.)*(.331+.51*edge)*wrap*sheen;
      color+=vec3(.428,.619,.836)*pow(reflection,16.)*(.491+.19*edge)*sheen;
      color+=edge*vec3(.198,.23,.287)*(.52+.483*wrap);
      color+=vec3(.113,.14,.196)*(.414+.49*sin(stripe*.611))*(.5+.45*cos(phase))*sheen;
      color*=sat(.534+.651*vAO)*(.803+.391*vUV.y);
    }else{
      vec3 albedo=m==31||m==34?texture2D(aegis,vUV,-.35).rgb:m>=48?texture2D(damask,vUV,-.35).rgb:m>=44?texture2D(destrier,vUV,-.41).rgb:m>=40?texture2D(helms,vUV,-.46).rgb:texture2D(warden,vUV,-.46).rgb;
      float gold=smoothstep(.017,.168,albedo.r-albedo.b+.022)*(1.-float(m==32));
      float skin=dot(albedo,vec3(.269,.592,.139));
      vec3 N=normalize(vNorm);
      if(dot(N,view)<0.) N=-N;
      float isCloth=float(m==31||m==32||m==41||m==42||m==43||m==45||m==46||m==47);
      float trim=step(35.5,vTag.x);
      float ao=.38+.62*vAO;
      #ifdef DETAIL
      if(lod>.0){
      vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);
      vec2 sx=dFdx(vUV),sy=dFdy(vUV);
      vec3 a=cross(dy,N),b=cross(N,dx);
      vec3 s=a*sx.x+b*sy.x;
      vec3 k=a*sx.y+b*sy.y;
      float inverseLength=inversesqrt(max(1.e-23,max(dot(s,s),dot(k,k))));
      vec2 ox=vec2(.00091,0.);
      float Hx,Hy;
      if(m==31||m==34){
        Hx=texture2D(aegis,vUV+ox.xy).g-texture2D(aegis,vUV-ox.xy).g;
        Hy=texture2D(aegis,vUV+ox.yx).g-texture2D(aegis,vUV-ox.yx).g;
      }else if(m>=48){
        Hx=texture2D(damask,vUV+ox.xy).g-texture2D(damask,vUV-ox.xy).g;
        Hy=texture2D(damask,vUV+ox.yx).g-texture2D(damask,vUV-ox.yx).g;
      }else if(m>=44){
        Hx=texture2D(destrier,vUV+ox.xy).g-texture2D(destrier,vUV-ox.xy).g;
        Hy=texture2D(destrier,vUV+ox.yx).g-texture2D(destrier,vUV-ox.yx).g;
      }else if(m>=40){
        Hx=texture2D(helms,vUV+ox.xy).g-texture2D(helms,vUV-ox.xy).g;
        Hy=texture2D(helms,vUV+ox.yx).g-texture2D(helms,vUV-ox.yx).g;
      }else{
        Hx=texture2D(warden,vUV+ox.xy).g-texture2D(warden,vUV-ox.xy).g;
        Hy=texture2D(warden,vUV+ox.yx).g-texture2D(warden,vUV-ox.yx).g;
      }
      N=normalize(N-(s*Hx+k*Hy)*inverseLength*(.84+.55*gold)*lod+vec3(fine-.48,grain,.51-fine)*.062);
      }
      #endif
      vec3 R=reflect(-view,N);
      vec3 L1=normalize(vec3(-.84,.94,.691));
      vec3 L2=normalize(vec3(.39,.629,-.71));
      float diff=sat(dot(N,L1));
      float sp=sat(dot(R,L1));
      float ks=sat(dot(R,L2));
      float nv1=sat(dot(view,N));
      float border=p4(1.-nv1);
      vec3 reflection=environment(R,2.21+isCloth*1.96);
      vec3 surface=albedo;
      if (m==36) {gold=1.;surface=vec3(.775,.576,.294);skin=.631;}
      float warm=sat(gold*1.3);
      vec3 silver=surface*mix(vec3(.435,.49,.63),vec3(.876,1.038,1.178),white);
      silver*=.827+.379*skin;
      vec3 brass=surface*mix(vec3(1.048,.777,.525),vec3(1.23,1.048,.728),white);
      vec3 pigment=mix(silver,brass,warm);
      vec3 light=vec3(.383,.462,.582)*(.861+.382*N.y)+key*.731*diff;
      light+=vec3(.227,.341,.56)*sat(dot(N,L2));
      color=pigment*light;
      vec3 reflectance=mix(vec3(.767,.87,1.),vec3(1.,.737,.392),warm);
      float specular=(.243+.743*skin)*(1.-.731*isCloth)*(.759+.241*white);
      color+=specular*reflectance*(reflection*(.315+.414*border)+.51*vec3(.682,.771,1.)*pow(ks,18.));
      color+=specular*reflectance*key*(.458*p8(sp)+pow(sp,64.))*.921;
      float stripLight=sat(dot(R,normalize(vec3(-.047,.725,.678))));
      color+=specular*pow(stripLight,74.)*.612*reflectance;
      // Narrow lobe over the wider environment reflection. Gate at range
      // before a highlight becomes smaller than a pixel and sparkles.
      float sparkle=1./(1.+(1.-sp)*(93.+82.*skin));
      color+=key*sq(sparkle)*specular*(.69+.71*warm)*lod;
      color+=surface*vec3(.414,.63,.831)*isCloth*sq(1.-nv1)*(.259+.837*ks);
      color+=mix(vec3(.286,.534,.917),amber(),step(0.,N.x))*border*.318;
      color+=pow(sat(dot(normalize(vec3(.735,.141,-.659)),N)),6.)*vec3(.453,.654,.938)*(.27+.6*white);
      color+=p4(sat(dot(normalize(vec3(-.675,.25,-.646)),N)))*amber()*.529;
      color*=ao*(.956+grain*.427);
      color*=.718+smoothstep(.0,.31,skin)*.29;
      color=(color-.039)*1.083;
      if(m==38)color=vec3(.007,.013,.028);
      if(m==39)color=jewel;
      if(m==41){
        float panel=smoothstep(.038,.157,vLocal.z+.137*(vLocal.y-1.84));
        vec3 fabric=mix(vec3(.334,.035,.038),vec3(.785,.777,.749),white);
        vec3 damask=texture2D(inlay,vec2(.007,.507)+fract(vec2((abs(vLocal.x)+vLocal.z*.74)*1.497,vLocal.y*1.733))*.486).rgb;
        float shine=.788+.371*grain+.175*damask.r+.134*pow(ks,5.);
        float cuff=1.-smoothstep(.0,.11,abs(vLocal.y-1.674+.154*vLocal.z));
        vec3 silk=fabric*(light*.862+vec3(.137,.139,.174)*border)*shine;
        silk=mix(silk,vec3(.911,.693,.326)*light,smoothstep(.28,.692,damask.r)*cuff*.726);
        vec3 brocade=mix(color,albedo*light*mix(vec3(.544,.104,.15),vec3(1.,.992,.98),white),.615);
        color=mix(silk,brocade,panel);
      }
      if(m>=44&&m<=47){
        if(m==45)color=albedo*(.483+.739*light)+border*.126+(.736+.416*noise)*vec3(.021,.028,.041);
        if(m==46)color=albedo*(.525+.624*light)+border*.096;
        if(m==44){
          float hide=1.-smoothstep(.122,.321,skin);
          vec3 leather=albedo*(.627+.59*light)+border*.083+vec3(.11,.166,.231)*pow(ks,18.);
          color=mix(color,leather,hide*.923);
          color+=gold*vec3(.108,.083,.012);
          if(side>.5)color+=vec3(.183,.021,.016)*(1.-skin)*.53;
        }
      }
      if(m==43){
        color=vec3(.012,.017,.024)+mix(vec3(.067,.016,.027),vec3(.088,.098,.126),white)*(.193+diff*.576+border*.22);
        color*=.85+.22*noise;
      }
      if(m==42)color=albedo*light*vec3(1.37,.64,.59);
      if(m==40 && side>.5){
        color+=vec3(.113,.015,.007)*sat(1.-skin*5.);
        // The cut that Lyra recognises crosses the brow and left cheek of
        // the Onyx king. One polished edge, then the dark exposed steel.
        vec2 st=vec2(vUV.x,1.-vUV.y)*vec2(1536.,1024.);
        if(st.x>175.&&st.x<297.&&st.y>193.&&st.y<426.){
          float t=sat((st.y-199.)/196.);
          float along=sin(t*3.141593);
          float seam=st.x-202.-68.*t-5.31*sin(3.2*t)-.968*sin(35.*t);
          float sideCut=st.x-217.-23.*t-1.11*sin(t*16.);
          float d=abs(seam)-along*(2.483+.859*sin(11.*t)+.883*grain);
          float crack=abs(sideCut)+abs(t-.285)*11.5-1.217;
          float fw=clamp(.489*fwidth(seam),.317,4.5);
          float lip=1.-smoothstep(.516,1.836+fw,abs(d));
          float kerf=(1.-smoothstep(-fw,fw,min(d,crack)))*smoothstep(0.,.068,along);
          color+=vec3(.794,.788,.746)*lip*sat(seam)*along*(.811+.631*grain);
          color=mix(color,vec3(.052,.041,.046)+.119*max(grain,0.),kerf*.957);
          color+=vec3(.374,.049,.008)*p8(sat(1.-abs(seam)/4.3))*along*(1.-skin)*.729;
        }
      }
      if(m==36)color+=vec3(.151,.087,.034);
      if(side>.5&&(m==31||m==34||m==36||m>=48)){
        color*=mix(vec3(1.038,1.02,1.11),vec3(.916,.944,1.096),warm);
        color+=vec3(.089,.035,.01)*sat(dot(N,vec3(.3,-.74,.534)))*(1.-warm);
      }
      if(m>=48)color*=mix(vec3(.972,.927,.91),vec3(.877,.924,.985),gold);
      if(m==49 && vLocal.z>.009){
        // The vents are recessed into the fluted cheek. UV-space coverage
        // keeps them flush to the visor through rotation and at every LOD.
        vec2 st=vec2((abs(vUV.x*1254.-940.)/193.-.441)/.147,((1.-vUV.y)*1254.-868.)/70.);
        vec2 pin=(st-clamp(floor(st+.5),vec2(0.),vec2(4.,1.)))*vec2(4.14,3.54);
        float dist=length(pin);
        float filterWidth=clamp(fwidth(dist)*.5,.023,.82);
        float rim=(1.-smoothstep(.955,1.56,dist))*sat(pin.y*.82+.152);
        color+=vec3(.32,.288,.256)*rim;
        color=mix(vec3(.006,.009,.012),color,smoothstep(.86-filterWidth,.86+filterWidth,dist));
      }
    }
    #ifdef DETAIL
    if(sunTexel>0. && m!=4 && m!=39){
      float covered=shelter(vWorld,normalize(vNorm));
      color*=mix(vec3(1.),vec3(.524,.617,.764),covered);
    }
    #endif
    #endif
    if(m!=4&&m!=39&&m!=21){
      // Brighter edge on the side facing the break in the storm, with a
      // cool counterlight to separate dark steel from the silhouette.
      vec3 rimLight=mix(vec3(.263,.483,.739),key,sat(.5-.78*n.x));
      float grazing=sq(1.-nv)*sat(.318+.832*n.y+.59*abs(n.x));
      color*=mix(vec3(1.),radianceTint(direct),.631);
      color+=rimLight*grazing*(.117+.152*side+.116*direct);
      color+=side*(1.-lod)*vec3(.263,.103,.071)*(.26+.437*grazing+.32*sat(n.y));
      color=shoulder(max(vec3(.0),color));
    }
    #ifdef HARNESS
    // The royal visor is part of the etched faceplate (40). The older
    // closed helmets use a separate recessed insert (38).
    if((m==40||m==38)&&vLocal.z>.032){
      vec2 slit=vec2(abs(vLocal.x)-.037,vLocal.y-(m==40?1.827:1.823));
      slit.y-=.056*slit.x;
      vec2 delta=slit*vec2(57.,243.);
      float dist=dot(delta,delta);
      float core=exp(-dist*1.34);
      vec3 glint=mix(vec3(1.,.207,.035),vec3(.171,.782,1.),white);
      color+=glint*(core+.29*exp(-.123*dist))*(.916+.084*sin(3.21*t));
      color+=vec3(1.,.904,.746)*sq(core)*.527;
    }
    #endif
    if(m==13 && abs(vLocal.z+.562)<.014 && abs(vLocal.y-.133)<.056){
      vec2 uv=(vLocal.xy-vec2(0.,.133))/.055;
      vec3 tint=mix(vec3(.568,.04,.034),vec3(.034,.401,.565),white);
      float g=length(uv);
      vec3 sheen=environment(r,.675);
      float bow=1.-smoothstep(.021,.148,abs(length(uv+vec2(.13,-.242))-.507));
      color=vec3(.009,.013,.028)+tint*(.153+.454*sq(g)+.411*bow);
      color+=sheen*(.128+.341*sat(n.y+.193))+vec3(.123,.244,.391)*sat(uv.y);
      color+=vec3(.789,.847,.902)*p4(sat(1.-length(uv-vec2(.264,.41))*2.43));
      color*=1.-smoothstep(.858,1.012,g)*.914;
    }
    if(m==13 && weapon>.5 && vLocal.z>.012 && vLocal.z<.065){
      vec2 uv=(vLocal.xy-vec2(0.,.133))/.057;
      float g=length(uv);
      vec2 axis=uv+vec2(.31,-.362);
      vec3 surf=environment(normalize(vec3(uv.x*.524,.124+uv.y*.42,-1.)),1.92);
      float keylight=p4(sat(1.-length(axis)*1.66));
      float iris=1.-smoothstep(.0,.062,abs(g-.877));
      vec3 corona=mix(vec3(.016,.143,.229),vec3(.269,.121,.343),sq(uv.x));
      vec2 flare=uv+vec2(.073,.092);
      float halo=1.-smoothstep(.004,.023,abs(length(flare)-.362));
      color=vec3(.009,.037,.091)+corona*sq(g)+surf*(.292+.252*sat(uv.y+.31));
      color+=vec3(.622,.893,1.)*keylight+iris*corona*.496;
      color+=vec3(.052,.447,.663)*halo*.176+vec3(.761,.628,.966)*p4(sat(1.-length(uv+vec2(-.498,.231))*4.3))*.348;
      color+=vec3(.134,.251,.371)*smoothstep(.59,.87,g)*sat(uv.y-.16);
      color*=1.-smoothstep(.757,1.057,g)*.942;
      ${transmission}
    }
    // Coloured bounce from the braziers along both parapets.
    if(weapon<.5){
      vec2 p=abs(vWorld.xz);
      vec2 a=vec2(11.65,p.y>4.92?7.4:2.44)-p;
      vec2 b=vec2(8.98,11.76)-p;
      vec2 q=(dot(a,a)<dot(b,b)?a:b)*sign(vWorld.xz);
      vec3 fire=vec3(q.x,1.863-vWorld.y,q.y);
      float falloff=1./(2.4+dot(fire,fire));
      float lit=sat(.221+dot(n,fire)*sqrt(falloff));
      color+=flame()*lit*falloff*(1.943+.21*sin(7.21*t+vWorld.z));
    }
    color+=edge*selected*vec3(.64,.911,.974);
    color+=danger*vec3(.96,.105,.032)*(.137+edge*.94);
    if(disintegrate>0. && fadeEdge<.425){
      // Three temperatures of hot metal. Preserve the underlying engraving
      // between the white-hot cut and the cooler bronze falloff.
      float heat=1.-smoothstep(.0,.397,fadeEdge);
      float gleam=1.-smoothstep(.007,.092,fadeEdge);
      float sparkles=steelGrain(vLocal*7.173+vec3(.11,.42,.3));
      float tint=(.781+.363*grain+.236*edge+.31*sparkles);
      color*=1.-.56*heat;
      color+=vec3(.973,.217,.037)*heat*heat*tint;
      color+=vec3(1.,.732,.267)*gleam*(tint*.521+sparkles);
    }
    color+=hit*vec3(.828,.347,.115);
    color+=flash*vec3(1.,.456,.121)*3./(2.+sq(distance(vWorld,flashPoint)));
    color=mix(color,mistColor(),min(.29,mist*max(0.,d-7.)*.011));
    color+=volts*(.061+.178*max(.0,vNorm.y))*vec3(.39,.724,1.);
    gl_FragColor=vec4(color+vec3(.195,.739,.979)*outline,opacity);
  }
`
export interface Lighting {
  atlas: {value: Texture}
  climate?:{value:Texture}
  inlay: {value: Texture}
  warden: {value: Texture}
  helms: {value: Texture}
  destrier: {value: Texture}
  damask: {value: Texture}
  aegis: {value: Texture}
  corvus?:{value:Texture}
  pinion?:{value:Texture}
  solar?: {value: Texture}
  sunTexel?: {value: number}
  twilight?:{value:number}
  vista: {value: Texture}
  beyond: {value: Texture}
  radiance: {value:Texture}
  stage: {value:number}
  t:{value:number}
  flashPoint:{value:Vector3}
  volts?:{value:number}
  flash:{value:number}
  mist:{value:number}
  daybreak?:{value:number}
}
/** Draw opaque surfaces with the exact animation and camera before shading
 * their visible pixels. Glass and disintegrating armour bypass this pass. */
export function surfaceDepth(armor:ShaderMaterial){
  return new ShaderMaterial({
    uniforms:armor.uniforms,defines:armor.defines.HARNESS?{HARNESS:1}:{},
    vertexShader:vertex,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',
    colorWrite:false,depthWrite:true,side:DoubleSide
  })
}
export function armory(light:Lighting,low:boolean,firstPerson=false,harness=false,dark=false) {
  return new ShaderMaterial({
    uniforms:{
      ...light,
      damask:dark&&light.pinion?light.pinion:light.damask,
      aegis:dark&&light.corvus?light.corvus:light.aegis,
      bones:{value:Array.from({length:JOINTS},()=>new Matrix4())},
      cloth:{value:stillCloth},glassFeed:{value:null},glassRect:{value:new Vector3()},glassDepth:{value:null},glassPlane:{value:new Vector3()},
      side:{value:0},hit:{value:0},selected:{value:0},danger:{value:0},
      opacity:{value:1},disintegrate:{value:0},drift:{value:0},weapon:{value:firstPerson?1:0},ghost:{value:0},dropped:{value:0},sight:{value:new Vector3()},
    },
    defines:{...(!low&&{DETAIL:1}),...(harness&&{HARNESS:1})},
    vertexShader:vertex,fragmentShader:fragment,side:DoubleSide
  })
}
export function skyMaterial(light:Lighting) {
  return new ShaderMaterial({
    defines:{PANORAMA:1},
    uniforms:{...light},depthWrite:false,depthTest:true,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }
    `,
    fragmentShader:`
      ${common}
      varying vec3 direction;
      uniform float daybreak;
      void main(){
        vec3 dir=normalize(direction);
        // The steep tactical view sees only the underside of the cloud
        // bank. Avoid sampling either mountain range below the horizon.
        if(dir.y<-.556){
          gl_FragColor=vec4(undercloud(dir),1.);return;
        }
        vec2 uv=dome(dir);
        vec3 color=environment(dir,-.48);
        // The distant panorama ends below the zenith. A high layer of
        // windblown cloud takes over beyond its last rows.
        if(dir.y>.239){
          vec2 cloud=dir.xz/max(.203,dir.y)*.083+vec2(.437,.544)+t*vec2(.00033,.00016);
          float mass=texture2D(atlas,cloud*.583+vec2(.323,.612),3.7).g;
          float dust=texture2D(atlas,.018+cloud*.464,2.2).g;
          vec3 high=vec3(.047,.079,.123)+vec3(.191,.237,.291)*(.425*mass+abs(dust-.43)*.43);
          high*=1.067-.372*dir.y;
          color=mix(color,high,smoothstep(.239,.367,dir.y));
        }
        color+=.014*sin(dir.x*5.+t*.08)*sin(dir.y*21.+t*.13);
        float sky=smoothstep(.04,.31,dir.y);
        if(stage>.5&&stage<1.5&&dir.y>.044) {
          // A moving curtain of light. Its rays change in phase across
          // azimuth, avoiding the seam at the back of the panorama.
          float track=dot(dir.xz,vec2(.931,.539))+sin(dir.z*5.2+t*.081)*.134;
          float curtain=.225+.07*sin(8.7*track+.231*t)+.051*sin(12.1*track-.161*t);
          float drift=track+.013*t+.017*sin(17.3*track-.414*t);
          float rays=texture2D(atlas,vec2(.013,.109)+.461*vec2(fract(drift*.81),dir.y*.28),.3).g;
          float depth=dir.y-curtain;
          float glow=exp(-5.4*abs(depth))*smoothstep(-.043,.012,depth);
          float lobe=.18+.821*sq(sin(5.3*track+dir.y*.2+t*.131));
          vec3 tone=mix(vec3(.091,.536,.429),vec3(.236,.176,.51),smoothstep(.0,.227,depth));
          color+=tone*glow*sky*sat((rays-.112)*2.)*lobe*.692;
          color+=vec3(.021,.079,.087)*glow;
        }else if(stage>1.5){
          float heat=max(.0,color.r-.34*color.g-.188);
          float plume=sin(t*.923+dir.x*10.8+3.1*dir.y+14.2*dir.z);
          color+=heat*vec3(.131,.061,.021)*plume;
          color+=vec3(.134,.027,.005)*(.65+.25*plume)*exp(-abs(dir.y-.031)*8.4);
        }
        if(twilight>.0){
          float abyss=clamp(.142*twilight,0.,.61);
          float seam=exp(-abs(dir.y-.044)*6.8);
          color=mix(color,vec3(.257,.039,.045)+color*vec3(.64,.188,.113),abyss);
          color+=vec3(.864,.213,.047)*seam*abyss*(.876+.115*sin(dir.x*7.+t*.814));
        }
        if(daybreak>.0){
          // Occluding disc travelling off the sun on the Frostpass panorama.
          vec2 sun=(uv-vec2(.32628,.81733))*vec2(65.9,30.29);
          float r=length(sun);
          float light=smoothstep(.874,1.021,length(sun+vec2(-2.187,.315)*daybreak));
          float mask=(1.-smoothstep(.887,1.01,r))*light;
          color=mix(color,vec3(1.34,1.277,1.156),mask);
          float corona=(.71+.108*cos(atan(sun.x,sun.y)*13.))*exp(-.371*r);
          float beam=exp(-abs(sun.y)*10.)*exp(-abs(sun.x)*.144);
          color+=vec3(.974,.661,.284)*(corona+beam*.89)*daybreak;
          color+=vec3(.392,.283,.137)*daybreak*smoothstep(-.4,.15,dir.y);
        }
        color=mix(color,color*vec3(.614,.775,.967)+vec3(.074,.131,.196),volts);
        if(dir.y<-.443)color=mix(color,undercloud(dir),smoothstep(.443,.556,-dir.y));
        gl_FragColor=vec4(color,1.);
      }
    `,
    side:DoubleSide
  })
}
