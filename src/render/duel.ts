import {Euler,Matrix4,Quaternion,Vector3} from 'three'
import {Joint as J} from './forge'
import type {Role} from '../engine/model'
import {seat} from './cuirass'
import {attacks,musket,type Key,type Stroke,type Finish} from './strikes'

const DIR=new Vector3(),start=new Vector3(),end=new Vector3(),pole=new Vector3(),q=new Quaternion()
const shoulder=new Vector3(),elbow=new Vector3(),hand=new Vector3(),hinge=new Vector3()
const rotation=new Euler()
const point=new Vector3(),ray=new Vector3(),tip=new Vector3()
const aimQ=new Quaternion(),aliveQ=new Quaternion(),identity=new Vector3(1,1,1)
const clamp=(t:number)=>Math.max(0,Math.min(1,t))
function ease(t:number){t=clamp(t);return t*t*(3-2*t)}

// Pin both gauntlets to physical grips. The bend pole keeps the elbows on the
// outside of the cuirass even when the gun traverses across the chest.
function arm(m:Matrix4[],i:number,target:Vector3,angle:Quaternion,lift=0){
  const d=i*2-1
  shoulder.set(d*.212,1.543+lift,0)
  elbow.set(d*.291,1.282+lift,.008)
  hand.set(d*.327,.956+lift,.047)
  const base=shoulder.clone().applyMatrix4(m[J.Chest])
  DIR.subVectors(target,base)
  const length=Math.max(.001,DIR.length())
  DIR.divideScalar(length)
  const a=shoulder.distanceTo(elbow),b=elbow.distanceTo(hand)
  const reach=clamp((length-.063)/(a+b-.063))*(a+b-.063)+.063
  const projected=(a*a+reach*reach-b*b)/(2*reach)
  pole.set(.704*d,-1,-.28)
  pole.addScaledVector(DIR,-pole.dot(DIR)).normalize()
  hinge.copy(base).addScaledVector(DIR,projected).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-projected*projected)))
  function bone(id:J,from:Vector3,pivot:Vector3,bend:Quaternion){
    m[id].makeRotationFromQuaternion(bend)
    m[id].setPosition(end.copy(pivot).sub(start.copy(from).applyMatrix4(m[id])))
  }
  q.setFromUnitVectors(start.subVectors(elbow,shoulder).normalize(),end.subVectors(hinge,base).normalize())
  bone(J.LArm+i,shoulder,base,q)
  q.setFromUnitVectors(start.subVectors(hand,elbow).normalize(),end.subVectors(target,hinge).normalize())
  bone(J.LElbow+i,elbow,hinge,q)
  bone(J.LHand+i,hand,target,angle)
}
function curve(keys:Key[],phase:number){
  const weight=ease(phase/keys[0][0])*(1-ease((phase-keys.at(-1)![0])/(1-keys.at(-1)![0])))
  let j=0
  while(j<keys.length-2&&keys[j+1][0]<phase)j++
  const a=keys[j],b=keys[j+1],before=keys[j-1]??a,after=keys[j+2]??b
  const t=clamp((phase-a[0])/(b[0]-a[0]))
  const sample=(k:number)=>a[k]+(b[k]-a[k])*t*t*(3-2*t)+.5*((b[k]-before[k])*t*(1-t)*(1-t)-(after[k]-a[k])*t*t*(1-t))
  return {weight,sample}
}
function salute(phase:number){
  return ease((phase-.635)/.16)*(1-ease((phase-.842)/.158))
}

export function kingArms(m:Matrix4[],step:number,power:number,windup:number,recoil:number,breath:number,sight=0,slope=0,kick=0,phase=0,stroke:Stroke=0,finish:Finish=0){
  const raise=.19*power+.068*windup+.014*step+.006*breath
  // Target points in the rifle's own bind space. Both hands move together.
  aimQ.setFromEuler(rotation.set(.261-.217*power+.139*windup+.118*recoil,
    -1.676-.231*power-.182*windup-.041*step,-.041-.126*windup,'YXZ'))
  point.set(-.262+.049*power,1.167+raise,.285+.149*power-.026*windup-.039*recoil)
  const gun=m[J.Musket].compose(point,aimQ,identity).premultiply(m[J.Chest])
  if(stroke&&phase>0){
    const {weight,sample}=curve(musket[stroke-1],phase)
    point.setFromMatrixPosition(gun).lerp(ray.set(sample(1),sample(2),sample(3)),weight)
    aimQ.setFromRotationMatrix(gun).slerp(q.setFromEuler(rotation.set(sample(4),sample(5),sample(6),'YXZ')),weight)
    gun.compose(point,aimQ,identity)
  }
  if(finish&&phase>.635){
    const t=salute(phase)
    const high=finish===1
    point.setFromMatrixPosition(gun).lerp(ray.set(-.25,high?1.58:1.12,.38),t)
    aimQ.setFromRotationMatrix(gun).slerp(q.setFromEuler(rotation.set(high?1.04:-.48,-1.78,high?.29:-.25,'YXZ')),t)
    gun.compose(point,aimQ,identity)
  }
  if(sight>0){
    // Pivot to the right shoulder and move the support hand back along the barrel.
    point.setFromMatrixPosition(gun).lerp(ray.set(-.136,1.518+.018*kick,.213-.102*kick),sight)
    aimQ.setFromRotationMatrix(gun).slerp(q.setFromEuler(rotation.set(slope+.147*kick,-Math.PI+.034,.027,'YXZ')),sight)
    gun.compose(point,aimQ,identity)
  }
  for(let i=0;i<2;i++){
    point.set(i?.014:-.014,i?-.069:-.063,i?-.541+.117*sight:.049).applyMatrix4(gun)
    aliveQ.setFromRotationMatrix(m[J.Chest]).multiply(q.setFromEuler(rotation.set(-.883,-.101+(i?-.279:.35),i?-.649:.475,'YXZ')))
    arm(m,i,point,aliveQ)
  }
}

// Normalized curves are in model space. The end of a blade, the hammer head,
// and the lance have distinct paths, release frames and follow-through.
type Blade={path:Key[];axis:Vector3;reach:number}
const rightSword=new Vector3(-.269,.641,.707).normalize()
const haft=new Vector3(-.107,1.212,.132).normalize()
const moves:Record<Exclude<Role,'king'>,Blade>={
  pawn:{axis:rightSword,reach:.986,path:[
    [.10,-.44,1.25,.25,-.46,.59,.71],
    [.354,-.55,1.50,.11,-.84,.47,-.262],
    [.511,-.432,1.647,.36,-.657,.487,.699],
    [.602,-.234,1.429,.534,.187,.109,.98],
    [.714,.071,1.252,.374,.903,-.24,.386],
    [.864,-.189,1.156,.305,.776,-.309,.557]]},
  queen:{axis:rightSword,reach:.986,path:[
    [.08,-.485,1.237,.276,-.64,.681,.484],
    [.248,-.597,1.226,.022,-.851,.003,-.535],
    [.378,-.427,1.37,.439,-.468,.197,.884],
    [.462,-.211,1.456,.523,.249,.15,.954],
    [.556,.064,1.614,.372,.928,.158,.388],
    [.79,-.56,1.629,.103,-.336,.883,.236]]},
  bishop:{axis:haft,reach:1.324,path:[
    [.128,-.473,1.336,.35,-.061,1,.084],
    [.391,-.536,1.757,.109,-.307,.946,-.111],
    [.509,-.476,1.763,.358,-.179,.713,.667],
    [.596,-.316,1.545,.548,.209,.017,.962],
    [.79,-.264,1.365,.454,.253,-.228,.937],
    [.89,-.349,1.322,.276,.061,.55,.787]]},
  knight:{axis:haft,reach:1.442,path:[
    [.126,-.447,1.365,.212,-.246,.973,.128],
    [.29,-.484,1.282,.139,-.159,.402,.921],
    [.448,-.413,1.215,.125,.11,-.095,1.],
    [.585,-.397,1.411,.531,.114,-.328,.927],
    [.679,-.407,1.311,.455,.185,-.351,.928],
    [.825,-.445,1.293,.137,-.221,.083,1.]]},
  rook:{axis:new Vector3(-.069,.682,.132).normalize(),reach:.705,path:[
    [.073,-.409,1.274,.294,-.272,.968,.078],
    [.306,-.56,1.738,.102,-.338,.902,-.431],
    [.412,-.462,1.941,.196,-.264,.526,-.769],
    [.512,-.337,1.901,.313,.141,.931,.329],
    [.607,-.196,1.526,.547,.243,-.052,.975],
    [.717,-.202,1.219,.431,.274,-.672,.719],
    [.832,-.285,1.163,.28,.194,-.891,.481]]}
}
const second:Blade={
  axis:new Vector3(.269,-.657,.735).normalize(),reach:1.023,path:[
    [.09,.381,1.201,.181,.263,-.713,.689],
    [.316,.639,1.391,.109,.656,-.719,-.309],
    [.463,.577,1.562,.134,.923,-.131,-.315],
    [.535,.495,1.451,.352,.571,-.218,.714],
    [.606,.224,1.394,.527,-.26,-.063,.962],
    [.732,-.126,1.28,.306,-.945,-.136,.313],
    [.86,.303,1.142,.274,-.323,-.723,.639]]
}

export function strikeArms(m:Matrix4[],role:Exclude<Role,'king'>,phase:number,stroke:Stroke=0,finish:Finish=0){
  const lift=role==='knight'?seat:0
  for(let i=0;i<(role==='queen'?2:1);i++){
    const blade=i?second:moves[role]
    const keys=stroke?attacks[i?'offhand':role][stroke-1]:blade.path
    const {weight,sample}=curve(keys,phase)
    if(weight<.003)continue
    const wrist=m[J.LHand+i]
    tip.set(sample(4),sample(5),sample(6)).normalize()
    aimQ.setFromUnitVectors(blade.axis,tip)
    aliveQ.setFromRotationMatrix(wrist).slerp(aimQ,weight)
    point.set((i*2-1)*.327,lift+.956,.047).applyMatrix4(wrist)
    point.lerp(ray.set(sample(1),lift+sample(2),sample(3)),weight)
    if(finish&&phase>.635){
      const t=salute(phase),d=i?1:-1,high=finish===1
      // A vertical salute or an outward sweep. The horseman keeps the
      // lowered point away from his mount, the queen opens both blades.
      const low=role==='knight'?-.13:role==='bishop'?-.32:-.52
      const spread=role==='queen'?.69:role==='rook'?.41:.25
      tip.set(d*(high?spread:.91),high?1:low,high?.14:.32).normalize()
      aliveQ.slerp(aimQ.setFromUnitVectors(blade.axis,tip),t)
      point.lerp(ray.set(d*(high?.37:.61),lift+(high?1.67:1.24),high?.34:.26),t)
    }
    arm(m,i,point,aliveQ,lift)
  }
}
export function rangeArms(m:Matrix4[],role:Exclude<Role,'king'>,sight:number,slope:number,kick:number){
  const lift=role==='knight'?seat:0
  for(let i=0;i<(role==='queen'?2:1);i++){
    const blade=i?second:moves[role]
    const long=role==='knight',heavy=role==='rook'||role==='bishop'
    const wrist=m[J.LHand+i]
    const d=i*2-1
    const h=lift+(heavy?1.602:long?1.462:1.393)
    const lateral=long?.427:heavy?.357:.302
    const raise=role==='bishop'?.511:role==='rook'?.389:long?-.051:.191
    tip.set(-d*(long?.036:heavy?.118:role==='queen'?.291:.139),raise+slope+.276*kick,1).normalize()
    aimQ.setFromUnitVectors(blade.axis,tip)
    aliveQ.setFromRotationMatrix(wrist).slerp(aimQ,sight)
    point.set(d*.327,lift+.956,.047).applyMatrix4(wrist)
    point.lerp(ray.set(d*lateral,h+.036*kick,(long?.42:.487)-.145*kick),sight)
    arm(m,i,point,aliveQ,lift)
  }
}

export function edge(m:Matrix4[],model:Matrix4,role:Role,i:number,k:number,out:Vector3){
  if(role==='king')return out.set(0,0,.341-1.752*k).applyMatrix4(m[J.Musket]).applyMatrix4(model)
  const blade=i?second:moves[role]
  return out.set((i*2-1)*.327,.956+(role==='knight'?seat:0),.047).addScaledVector(blade.axis,blade.reach*k)
    .applyMatrix4(m[J.LHand+i]).applyMatrix4(model)
}
