import {Vector3} from 'three'
import {clamp,ease,type CameraBeat,type World} from '../render/world'
import type {Warrior} from '../render/rig'
import type {Finish} from '../render/strikes'
import type {Role} from '../engine/model'

// Follow the weapon on a single side of the combat axis. The three marks
// describe the wind-up, contact and follow-through in metres and radians.
type Mark=[angle:number,height:number,radius:number]
interface Take {
  wind:Mark; hit:Mark; end:Mark
  attack:number; recovery:number; push:number; lift:number; turn:number
}
const takes:Record<Role,Take>={
  pawn:{wind:[-.55,1.48,4.12],hit:[-.12,1.13,3.42],end:[.31,1.37,4.1],
    attack:.78,recovery:.98,push:.64,lift:.045,turn:.38},
  knight:{wind:[.65,.78,5.12],hit:[.18,1.38,4.18],end:[-.24,1.72,4.83],
    attack:.92,recovery:1.08,push:1.04,lift:.24,turn:-.29},
  rook:{wind:[-.24,.72,4.21],hit:[.14,2.14,3.71],end:[.42,1.01,4.35],
    attack:1.03,recovery:1.17,push:.53,lift:0,turn:.15},
  bishop:{wind:[-.62,2.21,4.53],hit:[-.21,1.05,3.96],end:[.26,1.65,4.24],
    attack:.92,recovery:1.11,push:.87,lift:.32,turn:-.47},
  queen:{wind:[.65,1.1,4.27],hit:[-.14,1.43,3.57],end:[-.57,1.04,4.09],
    attack:1.08,recovery:1.06,push:.76,lift:.09,turn:-.76},
  king:{wind:[-.49,1.04,4.08],hit:[.16,1.31,3.47],end:[.52,1.65,4.42],
    attack:.91,recovery:1.16,push:.93,lift:.13,turn:.47}
}
// The attack sets the opening and contact cameras. The finish decides how
// the operator follows the victim. Never switch sides during a single duel.
function coverage(actor:Warrior):Take{
  const {role}=actor.unit
  const base=takes[role],stroke=actor.stroke,finish=actor.finish
  const close=stroke===1,low=stroke===2
  const wind:Mark=stroke===0?base.wind:close?[.48,1.72,4.24]:low?[-.51,.83,4.36]:[.29,2.26,4.62]
  const hit:Mark=stroke===0?base.hit:[close?.16:low?-.08:-.32,low?1.02:1.41,base.hit[2]+(low?.41:.12)]
  const end:Mark=finish===0?base.end:finish===1?[.27,.94,4.93]:[-.57,2.34,4.82]
  return {...base,wind,hit,end,attack:base.attack*[1,.91,1.04,1.12][stroke],recovery:base.recovery+[0,.19,.12][finish]}
}
const smooth=(t:number)=>ease(clamp(t))
const mix=(x:number,y:number,t:number)=>x+(y-x)*t
const weight:Record<Role,number>={pawn:1,knight:.55,rook:.62,bishop:.96,queen:.88,king:.77}

// A mounted target rocks in the saddle. Armour absorbs momentum; lighter
// infantry stagger, turn with the cut and buckle before the dissolve.
export function stagger(body:Warrior,origin:Vector3,axis:Vector3,yaw:number,t:number,by?:Role,finish:Finish=0){
  const take=by?takes[by]:undefined
  const mass=weight[body.unit.role]
  const turn=(take?.turn??.41)*mass
  const recoil=1-(1-clamp(t/.76))**3
  const flight=clamp((t-.035)/.52)
  body.anchor.copy(origin).addScaledVector(axis,(take?.push??.63)*mass*recoil)
  body.anchor.y+=4*flight*(1-flight)*(take?.lift??.09)*mass
  body.mesh.rotation.y=yaw+turn*smooth(t/.72)
  body.collapse=smooth((t-.016)/.94)**.72
  if(finish===1){
    // An upward blow. Ease back on the initial contact, then land before
    // buckling. The rider stays attached to the steed during the kick.
    const air=clamp((t-.04)/.48)
    body.anchor.copy(origin).addScaledVector(axis,(.66+(take?.push??.6)*.6)*mass*recoil)
    body.anchor.y+=4*air*(1-air)*mass*(body.unit.role==='knight'?.17:.44)
    body.collapse=.25*smooth(t/.34)+.75*smooth((t-.46)/.49)
    body.mesh.rotation.y=yaw+turn*smooth(t/.67)*.45
  }else if(finish===2){
    // Spin out of the line of attack. Limit a mount's lateral displacement.
    const twist=smooth(t/.71),dir=Math.sign(turn)
    const cross=dir*mass*.65*twist
    body.anchor.copy(origin).addScaledVector(axis,.53*mass*recoil)
    body.anchor.x+=axis.z*cross;body.anchor.z-=axis.x*cross
    body.mesh.rotation.y=yaw+dir*mass*2.18*twist
    body.collapse=.31*smooth(t/.44)+.69*smooth((t-.32)/.54)
  }
  body.brace=by?1-smooth(t/.29):0
}

export function duel(world:World,actor:Warrior,victim:Warrior,hit:Vector3,axis:Vector3){
  const take=coverage(actor)
  const mounted=actor.unit.role==='knight'||victim.unit.role==='knight'
  const side=new Vector3(axis.z,0,-axis.x)
  const center=hit.clone().lerp(victim.anchor,.5)
  // Pick the less crowded side across the whole sweep, not just at impact.
  function cost(sign:number){
    let total=-side.z*sign*.12
    for(const other of world.units.values()){
      if(other===actor||other===victim)continue
      const off=other.anchor.clone().sub(center)
      const depth=sign*off.dot(side)
      if(depth<.1||depth>5.7)continue
      for(const [angle] of [take.wind,take.hit,take.end]){
        const gap=Math.abs(off.dot(axis)-depth*Math.tan(angle))
        total+=Math.max(0,(other.unit.role==='knight'?2.05:1.48)-gap)
      }
    }
    return total
  }
  const sign=cost(1)<=cost(-1)?1:-1
  const cam:CameraBeat={from:new Vector3(),focus:center,power:1,side:sign,
    subjects:[actor.unit.id,victim.unit.id],aperture:.82,fov:42}
  function frame(progress:number,after=false){
    const steady=world.pauseFx
    const t=steady?1:after?1-(1-progress)**1.7:smooth(progress)
    const start=after&&!steady?take.hit:take.wind,end=after&&!steady?take.end:take.hit
    const angle=mix(start[0],end[0],t)
    const spacing=actor.anchor.distanceTo(victim.anchor)
    const aspect=world.width/world.height
    const high=actor.unit.role==='rook'||actor.unit.role==='bishop'&&actor.stroke!==2||
      actor.unit.role==='king'&&actor.stroke===3||actor.unit.role==='pawn'&&actor.stroke===3
    const overhead=high&&!after?Math.sin(progress*Math.PI)**2:0
    const salute=after&&actor.finish===1?Math.sin(progress*Math.PI)**2:0
    const radius=Math.max(.81*overhead+.59*salute+mix(start[2],end[2],t)+(mounted?.62:0)+Math.max(0,spacing-2)*.38,
      (spacing+(mounted?2.48:1.86))/(Math.max(.38,aspect)*.74))
    const fall=after?smooth((progress-.18)/.57):0
    const shock=after&&!steady?world.camShake*Math.sin(progress*23)*Math.exp(-progress*10):0
    cam.focus.lerpVectors(actor.anchor,victim.anchor,.5+.13*fall)
    cam.focus.y=(mounted?1.45:1.19)+.31*overhead+actor.anchor.y*.44-.25*fall+.48*salute+victim.anchor.y*.36
    cam.from.copy(cam.focus).addScaledVector(side,sign*Math.cos(angle)*radius)
      .addScaledVector(axis,Math.sin(angle)*radius)
    cam.from.y=mix(start[1],end[1],t)+(mounted?.28:0)+actor.anchor.y*.31-.145*shock
    cam.fov=42+2.1*shock
  }
  return {cam,frame,take}
}
