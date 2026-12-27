import {BufferGeometry,Euler,Matrix4,Mesh,ShaderMaterial,Vector3} from 'three'
import {type Piece} from '../engine/model'
import {Joint as J,type Point} from './forge'
import {pos} from './board'
import {scales,seat} from './cuirass'
import {Mantle} from './mantle'
import type {Stroke,Finish} from './strikes'
import {kingArms,strikeArms,rangeArms} from './duel'
import {armory,surfaceDepth,type Lighting} from './light'

const around=new Matrix4(),end=new Matrix4(),turn=new Matrix4(),angles=new Euler()
function pivot(target:Matrix4,base:Matrix4|null,p:Point,x=0,y=0,z=0,off=0) {
  turn.makeRotationFromEuler(angles.set(x,y,z,'YXZ'))
  around.makeTranslation(p[0],p[1]+off,p[2]).multiply(turn).multiply(end.makeTranslation(-p[0],-p[1],-p[2]))
  if(base)target.multiplyMatrices(base,around)
  else target.copy(around)
}
export class Warrior {
  mesh:Mesh<BufferGeometry,ShaderMaterial>
  depth:Mesh<BufferGeometry,ShaderMaterial>
  matrices:Matrix4[]
  mantle:Mantle
  unit:Piece
  anchor=new Vector3()
  raised=0
  stride=0
  swing=0
  casting=0
  disarmed=false
  impactSide=0
  impactBack=1
  collapse=0
  emerge=1
  hit=0
  crouch=0
  ghost=false
  reveal=false
  phase=0
  stroke:Stroke=0
  finish:Finish=0
  looking=0
  tilt=0
  glance=0
  face=0
  attentive=0
  engaged=0
  brace=0
  directed=false
  poseListener?:()=>void
  aim=0
  slope=0
  recoil=0
  selected=false
  danger=false
  constructor(p:Piece,geometry:BufferGeometry,light:Lighting,low:boolean) {
    this.unit={...p}
    this.anchor.copy(pos(p.sq))
    const material=armory(light,low,false,true,p.side==='onyx')
    material.uniforms.side.value=p.side==='ivory'?0:1
    material.uniforms.drift.value=p.id*1.14
    this.matrices=material.uniforms.bones.value
    this.mantle=new Mantle(p.role,p.id,p.role==='knight'?seat:0)
    material.uniforms.cloth.value=this.mantle.delta
    this.mesh=new Mesh(geometry,material)
    this.depth=new Mesh(geometry,surfaceDepth(material))
    this.depth.matrixAutoUpdate=false
    this.depth.frustumCulled=false;this.depth.renderOrder=-9693
    this.depth.visible=false
    this.mesh.scale.setScalar(scales[p.role])
    this.mesh.position.copy(this.anchor)
    this.mesh.rotation.order='YXZ'
    this.mesh.rotation.y=this.face=this.defaultYaw()
    this.mesh.frustumCulled=false
    this.mesh.name=p.side+'-'+p.role+'-'+p.id
    this.tick(0,0)
  }
  defaultYaw() {return this.unit.side==='onyx'?0:Math.PI}
  head() {
    // The local visor follows the very same head and chest transforms as the shader.
    return new Vector3(0,1.825+(this.unit.role==='knight'?seat:0),.059)
      .applyMatrix4(this.matrices[J.Head]).applyMatrix4(this.mesh.matrix)
  }
  tick(t:number,dt:number,clothStep=dt) {
    const p=this.unit,b=this.matrices
    this.hit=Math.max(0,this.hit-dt*3.1)
    const u=this.mesh.material.uniforms
    u.selected.value=this.selected?1:0
    u.danger.value=this.danger?.75+.249*Math.sin(t*5.):0
    u.ghost.value=this.reveal?2:this.ghost?1:0
    u.hit.value=this.hit
    const fall=this.collapse
    const recoil=Math.sin(Math.PI*Math.min(1,fall*1.713))
    const fold=Math.min(1,Math.max(0,(fall-.108)/.721))
    const buckle=fold*fold*(3-2*fold)
    const flare=.771*recoil+.339*buckle
    const side=this.impactSide,back=this.impactBack
    u.disintegrate.value=Math.max(Math.min(1,Math.max(0,(fall-.339)/.649)),1-this.emerge)
    const rider=p.role==='knight',offset=rider?seat:0, speed=.91
    const phase=t*speed+p.id*79.78
    const breath=Math.sin(phase*2.08)
    const walking=Math.min(1,this.raised),stride=this.stride
    const a=walking*Math.sin(stride)
    const bounce=rider?Math.abs(a)*.059:-.067*Math.pow(a,2)
    const casting=this.casting
    const u1=this.phase
    const pulse=(at:number,r:number)=>Math.cos(Math.PI*.5*Math.min(1,Math.abs(u1-at)/r))**2
    const wind=pulse(.378,.36)
    const two=p.role==='queen'&&(this.stroke===0||this.stroke===3)
    const drive=two?.837*pulse(.478,.198)+.841*pulse(.647,.231):pulse(.639,.352)
    const attack=this.phase>0?drive-.64*wind:this.swing
    const follow=this.finish===0?0:pulse(.802,.166)
    const lunge=this.stroke===1?drive*.15:this.stroke===2?-.18*wind+.13*drive:this.stroke===3?.17*wind-.06*drive:0
    const cut=this.stroke===1?-.39*wind+.14*drive:this.stroke===2?.42*wind-.41*drive:this.stroke===3?-.22*wind+.42*drive:0
    const flourish=this.finish===1?-follow:follow
    const posture=this.attentive*(1-walking)*(1-this.collapse)
    const retreat=(this.brace*.112+this.hit*.139+this.recoil*.11)*(1-this.collapse)
    const planted=rider?0:Math.min(1,posture*.54+.817*drive+.292*wind+.514*this.aim)
    const stepDown=.053*planted
    const nod=Math.max(0,attack)
    // Recoil starts at the chest. The knees give way a few frames later,
    // leaving time for a visible change of pose before the armour burns.
    const duck=Math.max(this.crouch,rider?0:buckle*.913)
    this.mesh.position.copy(this.anchor)
    this.mesh.position.y+=bounce+(rider?.001:-.012*scales[p.role])-buckle*(rider?.241:.057)-stepDown
    this.mesh.rotation.x=-back*buckle*buckle*(rider?.138:.346)+this.hit*(rider?-.047:-.127)
    this.mesh.rotation.z=-side*(.061*recoil+.394*buckle)+buckle*(p.id%2===0?.109:-.109)
    const lean=(lunge+.14*flourish)*(rider?.56:1)+(rider?.077:.045)+walking*.169+attack*(rider?.279:p.role==='king'?.249:.317)+duck*.274+posture*.082-retreat-.234*back*recoil+.231*buckle
    const sightTwist=this.aim*(p.role==='king'?-.792:p.role==='queen'?.063:rider?.126:.286)
    const twist=cut+.39*flourish+(two?.351*pulse(.45,.162)-.427*pulse(.63,.221):attack*(rider?.184:.338))+
      (side*.337+back*(p.id%2===0?-.134:.134))*flare
    pivot(b[J.Chest],null,[0,offset+.99,0],lean+breath*.017,twist+a*.084-posture*.139+sightTwist,attack*-.091+Math.sin(phase)*.011+wind*.089,breath*.011-duck*.337)
    pivot(b[J.Root],null,[0,offset+.99,0],.48*lean,.419*twist+.052*a+.38*sightTwist,0,breath*.004-duck*.326)
    if(p.ward)b[J.Order].copy(b[J.Chest])
    else b[J.Order].makeScale(.0001,.0001,.0001).setPosition(0,1.377+offset,0).premultiply(b[J.Chest])
    pivot(b[J.Head],b[J.Chest],[0,offset+1.70,0],-.432*lean+.023*Math.sin(phase*2.71)+casting*.143+this.tilt-back*.334*recoil+.254*buckle,.093*Math.sin(phase*.647)+.031*a+this.looking*(1-walking)-twist*.79+posture*.102-sightTwist*.925,.037*Math.cos(phase))
    pivot(b[J.Cloak],b[J.Chest],[0,offset+1.636,-.101],.127+.371*walking+Math.cos(phase*3)*.039+.37*drive+.103*wind-.771*lean+.218*duck,Math.sin(phase*1.642)*.076-twist*.461,a*.058,duck*.061)
    const wand=p.role==='bishop'||p.role==='rook'||rider
    const shield=p.role==='pawn'||rider||p.role==='rook'
    const monarch=p.role==='king'
    const heavy=p.role==='rook'
    pivot(b[J.LArm],b[J.Chest],[-.212,offset+1.543,0],-.08-.27*a-Math.abs(attack)*.989+attack*.544-casting*.34,-.063+nod*.341,(heavy?-.138:-.062)-nod*.261-.654*flare)
    pivot(b[J.RArm],b[J.Chest],[.212,offset+1.543,0],-.053+.164*a-attack*.162-casting*.31-(shield?.183*posture+.487*this.brace:0),.06-(shield?.322*this.brace:0)+(rider?.288+.219*wind:0),.014-.145*posture+.82*flare+(rider?.348+.477*wind:0))
    const reach=(monarch?-1.068:(wand?-.887:-.714))*(1-.672*flare)
    const carry=(shield?-.974:monarch?-1.238:-.552)*(1-.766*flare)
    pivot(b[J.LElbow],b[J.LArm],[-.291,offset+1.282,.008],reach+attack*.254,-.031,.076)
    pivot(b[J.RElbow],b[J.RArm],[.291,offset+1.282,.008],carry,.016,-.095)
    pivot(b[J.LHand],b[J.LElbow],[-.326,offset+.963,.039],-reach+.056+attack*.892,0,-.053)
    pivot(b[J.RHand],b[J.RElbow],[.326,offset+.963,.039],-carry-.056,rider?.162+.464*wind:0,.036)
    if(!this.disarmed){
      if(p.role==='king')kingArms(b,a,nod,wind,casting,breath,this.aim,this.slope,this.recoil,this.phase,this.stroke,this.finish)
      else if(this.aim>0)rangeArms(b,p.role,this.aim,this.slope,this.recoil)
      else if(this.phase>0)strikeArms(b,p.role,this.phase,this.stroke,this.finish)
    }
    for (let i=0;i<2;i++) {
      const d=i*2-1
      if(rider){
        pivot(b[J.LThigh+i],null,[d*.139,offset+.9,0],-a*d*.175-.127*duck,0,d*.045,-duck*.256)
        pivot(b[J.LShin+i],b[J.LThigh+i],[d*.342,offset+.625,.131],.172+.109*duck+walking*.162*Math.sin(stride+.33))
        pivot(b[J.LFoot+i],b[J.LShin+i],[d*.345,offset+.169,.011],-.117*a*d,.101*d)
        continue
      }
      // Planar knee solve. The support foot stays on the marble while the swing
      // foot clears it. An ankle counter-rotation puts the sole down flat again.
      const rise=walking*Math.max(0,d*Math.cos(stride))**1.385
      const length=.346, lower=.458
      const height=.792-duck*.319+(bounce-stepDown)/scales[p.role]-rise*.177
      const depth=.011+d*.315*a-d*.175*planted
      const reach=Math.min(.8039,Math.hypot(height,depth))
      const face=Math.atan2(depth,height)
      const thigh=-face-Math.acos((length*length+reach*reach-lower*lower)/(2*length*reach))+.095
      const shin=-face+Math.acos((lower*lower+reach*reach-length*length)/(2*lower*reach))-.048
      // The apron rides over a raised thigh. Below the knee the second
      // joint lets the hem hang under its own weight instead of sticking out.
      if(p.role==='queen'||p.role==='king'||p.role==='bishop'){
        const swing=Math.max(0,-thigh-.04)*.527+lean*.384+walking*.049
        pivot(b[J.LSkirt+i],b[J.Root],[d*.066,1.184,.176],-swing,d*.068*planted,d*(.033+.047*duck))
        const drop=swing*.847+.158*walking*Math.sin(stride-.47)*d+.041*Math.sin(phase*1.82+d)+.022*duck
        pivot(b[J.LHem+i],b[J.LSkirt+i],[d*.095,.779,.261],drop,.051*d,.04*a)
      }
      const knee=[d*.135,.625,.033] as Point
      pivot(b[J.LThigh+i],null,[d*.139,.97,0],thigh,0,d*(.04+planted*.068),-duck*.319)
      pivot(b[J.LShin+i],b[J.LThigh+i],knee,shin-thigh)
      pivot(b[J.LFoot+i],b[J.LShin+i],[d*.151,.169,.011],-shin-.182*rise*d*Math.sin(stride),(.073+planted*.168)*d,-.04*d)
    }
    if (rider) {
      // Pivot at the saddle so that the rider keeps contact when the mount rears.
      const air=Math.min(1,Math.max(0,this.anchor.y*.98))
      const pitch=.008*breath-wind*(this.stroke===2?.45:this.stroke===1?.12:.31)-follow*.16+drive*.046-air*.082-.157*recoil+.224*buckle+walking*.039*Math.sin(stride*2)
      pivot(b[J.Steed],null,[0,1.235,0],pitch,0,0)
      for (let i=0;i<4;i++) {
        const d=i%2===0?-1:1, rear=i>=2
        const beat=stride+(rear?Math.PI:0)+d*.636
        const gait=walking*Math.sin(beat)*(.643-.476*air)
        const lift=walking*Math.max(0,Math.cos(beat))*(1-air)
        const tuck=Math.min(1,air+wind+.417*recoil+.57*buckle)
        pivot(b[J.HL+i],b[J.Steed],[d*(rear?.154:.109),rear?1.011:.938,rear?-.54:.478],
          gait+(rear?.464:-.861)*tuck-.19*lift,0,d*.008)
        pivot(b[J.HLFoot+i],b[J.HL+i],[d*(rear?.154:.109),rear?.614:.58,rear?-.712:.458],
          (rear?-.943:1.215)*tuck+(rear?-.49:.69)*lift-gait*.27)
        // Height of the lowest corner of the sculpted hoof in model space.
        const sole=b[J.HLFoot+i].elements
        const base=sole[1]*d*(rear?.168:.123)+sole[9]*((rear?-.688:.516)+d*.0283)+sole[13]
        const bottom=base-.067*Math.abs(sole[1])-.073*Math.abs(sole[9])
        const goalY=lift*.146+(rear?0:wind*.338)-bounce/scales.knight
        const correction=Math.max(-.176,Math.min(.162,goalY-bottom))*(1-air)
        sole[13]+=correction
        b[J.HL+i].elements[13]+=.556*correction
      }
      const bend=walking*Math.sin(stride*2+.57)
      pivot(b[J.Neck],b[J.Steed],[0,1.362,.499],.021*breath+.12*bend+.14*air+.417*buckle-.233*recoil,.034*Math.sin(phase*.89)+.14*side*flare)
      pivot(b[J.Brow],b[J.Neck],[0,1.821,.859],-.037*breath+.08*bend-.163*nod,.066*Math.cos(phase*.87))
      pivot(b[J.Tail],b[J.Steed],[0,1.368,-.736],.394*walking+.084*breath,0,.151*Math.sin(phase*2.871))
    }
    this.mesh.updateMatrix()
    this.mantle.update(clothStep,this.mesh.matrix,b[J.Cloak],false,walking,this.hit)
    this.poseListener?.()
  }
  dispose(){this.mesh.material.dispose();this.depth.material.dispose()}
}
