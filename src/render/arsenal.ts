import {AdditiveBlending,Group,Mesh,PerspectiveCamera,Quaternion,Scene,Sprite,Vector2,Vector3} from 'three'
import {SpriteMaterial} from './display'
import {Forge,Joint as J,Steel as M,polar,offset,TAU,type Point,sides} from './forge'
import {vambrace,handGuard} from './gauntlet'
import {Eyepiece} from './eyepiece'
import {animateClockwork,clockwork} from './horology'
import {armory,surfaceDepth,type Lighting} from './light'
import {windlass,bombard,lance,staff,tension} from './implements'
import {haloTexture} from './citadel'
import type {Role} from '../engine/model'
const followRay=new Vector3()
const clamped=(v:number)=>Math.max(-1,Math.min(1,v))
const qx=(x:number)=>new Quaternion().setFromAxisAngle(new Vector3(1,0,0),x)

/** The Königslanze faces -Z in first person. Muzzle, bolt and cheek rest
 * share one bind pose with the smaller version carried by the enemy king. */
export function longarm(g: Forge,view=false) {
  const count=view?(g.low?24:48):g.low?12:24
  const tube=(m:M,z:number,end:number,r:number,r2=r,y=0,cap=false)=>{
    g.rod(m,[0,y,z],[0,y,end],r,r2,count,cap)
  }
  // Sculpted walnut stock with a raised cheekpiece.
  g.local([0,-.055,0],qx(-Math.PI/2),()=>{
    g.loft(M.Wood,[[-.416,.002,.003,-.04],[-.414,.052,.086,-.041],[-.368,.061,.084,-.035],[-.266,.057,.086,-.017],[-.163,.044,.058,.0],[-.056,.038,.051,.003],[.028,.051,.059,-.015],[.158,.052,.043,-.004],[.328,.042,.034],[.668,.034,.026],[.78,.036,.027],[.81,.016,.018]],count)
    g.loft(M.Brass,[[-.417,.057,.079,-.04],[-.401,.06,.085,-.04]],count)
  })
  tube(M.Gun,.112,-.511,.056,.043,0,true)
  tube(M.Brass,-.479,-.524,.043,.039)
  tube(M.Gun,-.511,-1.318,.038,.024)
  tube(M.Gun,-1.302,-1.407,.029,.035)
  tube(M.Trim,-1.391,-1.418,.036,.036)
  tube(M.Void,-1.417,-1.42,.031,.031,0,true)
  if(view){
    for(let i=0;i<20;i++){
      const a=i/20*TAU
      const x=Math.sin(a),y=Math.cos(a)
      g.rod(i%5===0?M.Brass:M.Gun,[x*.0275,y*.0275,-1.317],[x*.0327,y*.0327,-1.381],.0024,.0025,5)
    }
    for(const d of sides){
      const inlay=(t:number):Point=>[d*(.033+.005*t),.003+Math.cos(t*20)*.012,-1.064+t*.452]
      for(let i=0;i<44;i++)g.rod(M.Brass,inlay(i/44),inlay((i+1)/44),.0014,.0014,4)
    }
  }
  for(const z of [-1.34,-1.31,-1.184,-1.166,-.933,-.8,-.773,-.503,-.47,-.418,-.386,-.238,-.096,-.029,.066,.094]){
    const radius=z>-.51?.059+.015*z:.043+.009*z
    tube(z===-.503||z===-.238?M.Brass:M.Trim,z+.005,z-.005,radius,radius-.0005,0,true)
  }
  for(const d of sides){
    const x=d*.032
    g.line(M.Brass,[[x,-.022,.119],[x,-.041,-.052],[x*1.527,-.029,-.186],[x*1.311,-.03,-.438],[x*.857,-.039,-.784]],.0048)
    g.line(M.Trim,[[d*.046,-.06,.029],[d*.055,-.065,-.076],[d*.043,-.083,-.334],[d*.037,-.078,-.65]],.0033)
    if(view) for (let i=0;i<5;i++) {
      const z=-.098-i*.052
      g.gem(M.Brass,[d*.051,-.047,z],.007,.012,.022,6)
      g.ball(M.Gun,[d*.057,-.047,z],.004,.005,.006)
    }
  }
  g.brick(M.Gun,[0,.033,-.203],.083,.044,.422,.014)
  const rail=.133
  for(const z of [-.111,-.374]) {
    g.brick(M.Brass,[0,.082,z],.052,.057,.043,.006)
    tube(M.Gun,z+.024,z-.024,.053,.053,rail,true)
    tube(M.Trim,z+.014,z-.014,.055,.055,rail)
    for (const d of sides) {
      g.ball(M.Brass,[d*.045,.072,z],.009,.013,.011)
      g.line(M.Trim,[[d*.035,.05,z+.031],[d*.031,.078,z],[d*.025,.103,z-.043]],.006)
    }
  }
  g.local([0,rail,0],qx(-Math.PI/2),()=>{
    g.loft(M.Gun,[[-.064,.065],[-.057,.069],[-.036,.069],[-.03,.062],[.013,.064],[.052,.061],[.088,.044],[.133,.041],[.407,.041],[.451,.052],[.498,.061],[.579,.064],[.582,.063]],count)
  })
  for(const [z,r] of [[.06,.069],[.044,.07],[.011,.066],[-.049,.064],[-.065,.058],[-.134,.043],[-.163,.043],[-.304,.043],[-.458,.057],[-.499,.065],[-.569,.066]]) {
    tube(M.Trim,z+.004,z-.003,r+.001,r,rail)
  }
  // Recessed objective. The far lens is also visible from the barrel end
  // in cutscenes, in the armoury and when a carried weapon tumbles.
  tube(M.Brass,-.581,-.585,.0634,.062,rail)
  tube(M.Trim,-.585,-.586,.062,.0585,rail)
  tube(M.Gun,-.586,-.563,.0585,.054,rail)
  tube(M.Brass,-.572,-.569,.0564,.054,rail)
  g.ball(M.Glass,[0,rail,-.562],.055,.055,.009,count,8)
  // Glass, iris and the retaining ring have independent bevels.
  tube(M.Gun,.066,.051,.0687,.064,rail)
  tube(M.Void,.063,.03,.063,.056,rail)
  tube(M.Brass,.062,.059,.0648,.0648,rail)
  tube(M.Gun,.059,.054,.0645,.061,rail)
  tube(M.Trim,.054,.053,.061,.061,rail)
  tube(M.Brass,.052,.044,.062,.058,rail)
  g.ball(M.Glass,[0,rail,.037],.057,.057,.012,count,16)
  if (view) {
    for(let i=0;i<56;i++){
      const a=i/56*TAU
      const x=Math.sin(a)*.068,y=rail+Math.cos(a)*.068
      g.rod(i%7===0?M.Trim:M.Gun,[x,y,.04],[x,y,.058],.0025,.0029,5)
      const w=i%7===0?.066:.068
      g.rod(i%7===0?M.Trim:M.Brass,[x,y,.063],[Math.sin(a)*w,rail+Math.cos(a)*w,.065],.00095,.0008,4)
      if(i%7===0)g.ball(M.Cobalt,[x,y,.064],.0018,.0018,.0012,6,4)
    }
    for (const d of sides) {
      if(d<0)continue
      g.rod(M.Brass,[d*.036,rail,-.211],[d*.074,rail,-.211],.037,.037,28,true)
      g.rod(M.Gun,[d*.072,rail,-.211],[d*.079,rail,-.211],.029,.029,28,true)
      g.gem(M.Trim,[d*.079,rail,-.211],.007,.022,.018,8)
    }
  }
  g.rod(M.Gun,[0,rail,-.211],[0,rail+.071,-.211],.045,.039,count,true)
  for(const h of [.052,.068])g.rod(M.Trim,[0,rail+h,-.211],[0,rail+h+.003,-.211],.041,.042,count,true)
  if(view) for(let j=0;j<39;j++) {
    const a=TAU*j/39
    g.rod(j%3===0?M.Trim:M.Brass,polar(.041,a,rail+.055,.041,-.211),polar(.041,a,rail+.061+.004*(j%3===0?1:0),.041,-.211),.0014,.0014,4)
  }
  if(view||!g.low)clockwork(g,view)
  const old=g.bone
  if(view)g.bone=J.Head
  g.rod(M.Blade,[0,.004,.084],[0,.002,.134],.039,.044,count,true)
  g.rod(M.Gun,[.028,.004,.101],[.098,-.042,.131],.014,.011,14)
  g.ball(M.Brass,[.098,-.042,.131],.022,.019,.016,17,11)
  g.gem(M.Cobalt,[.103,-.042,.144],.012,.013,.004,8)
  g.bone=old
}
export function kingWeapon(g:Forge) {
  g.bone=J.Musket
  if(g.far){
    g.brick(M.Wood,[0,-.074,.146],.116,.136,.558)
    g.rod(M.Gun,[0,0,.105],[0,0,-1.421],.063,.033,6,true)
    g.rod(M.Gun,[0,.133,.066],[0,.133,-.593],.068,.059,6,true)
    for(const z of [-.427,-.092])g.brick(M.Trim,[0,.088,z],.05,.074,.054)
  }else longarm(g)
}
function supportingHand(g: Forge) {
  const w:Point=[-.105,-.117,-.497]
  vambrace(g,[-.424,-.418,-.18],w)
  handGuard(g,w)
  g.ball(M.Leather,offset(w,.063,.028,-.076),.084,.06,.114,18,11)
  for(let i=0;i<4;i++) {
    const p:Point=[.021,-.08,-.621+i*.037]
    g.rod(M.Leather,p,offset(p,.036,.043,.002),.021,.021,12)
    g.ball(M.Gun,offset(p,.028,.044,0),.019,.024,.021,10,7)
  }
  const thumb:Point=[-.063,-.052,-.467]
  g.rod(M.Leather,w,thumb,.048,.036,17)
  g.ball(M.Gun,thumb,.037,.036,.041,18,13)
  g.band(M.Brass,thumb,offset(thumb,.014,.026,-.074),.296,.075,.037,18)
  g.rod(M.Leather,thumb,offset(thumb,.014,.026,-.074),.036,.027,16)
  g.gem(M.Brass,offset(thumb,-.021,.009,-.006),.011,.016,.021,6)
  g.ball(M.Gun,offset(thumb,.011,.026,-.061),.031,.031,.045,17,10)
  g.ball(M.Leather,[.034,-.077,.033],.066,.064,.109,16,12)
  for(let i=0;i<3;i++) {
    const p:Point=[.033,-.096,.049-i*.034]
    g.ball(M.Gun,p,.057,.026,.023,12,8)
    g.rod(M.Leather,p,offset(p,-.077,.022,0),.025,.018,12)
  }
}
export class Arsenal {
  glass=new Eyepiece()
  overlay=new Scene()
  camera=new PerspectiveCamera(55,1,.012,6)
  mount=new Group()
  meshes:Mesh[]=[]
  focus=0
  flash:Sprite
  glow:Sprite
  constructor(light:Lighting,low:boolean,rifle=armory(light,low,true)) {
    this.overlay.add(this.mount)
    const halo=haloTexture()
    this.flash=new Sprite(new SpriteMaterial({map:halo,color:0xffae51,blending:AdditiveBlending,transparent:true,depthWrite:false}))
    this.flash.position.set(0,0,-1.423)
    this.glow=new Sprite(new SpriteMaterial({map:halo,color:0x62dbff,blending:AdditiveBlending,transparent:true,depthWrite:false}))
    this.glow.position.set(0,.132,.093);this.glow.scale.setScalar(.472)
    this.mount.add(this.flash,this.glow)
    for(const i of [0,3,4,5,6,7]) {
      const g=new Forge(low)
      if(i===0){longarm(g,true);supportingHand(g)}
      else if(i===3){windlass(g);supportingHand(g)}
      else if(i===4){bombard(g);supportingHand(g)}
      else if(i===5){lance(g);supportingHand(g)}
      else staff(g,i===7,vambrace)
      const m=new Mesh(g.geometry(),i===0?rifle:armory(light,low,true))
      m.frustumCulled=false
      const shell=new Mesh(m.geometry,surfaceDepth(m.material))
      shell.renderOrder=-2;shell.frustumCulled=false
      m.add(shell)
      this.mount.add(m);this.meshes.push(m)
    }
  }
  private toScene(camera:PerspectiveCamera,point:Vector3,depth:number){
    // Match the projected pixel between the two cameras while keeping the
    // effect in front of even a neighbouring target in the battle scene.
    const factor=Math.tan(camera.fov*Math.PI/360)/Math.tan(this.camera.fov*Math.PI/360)
    point.x*=factor;point.y*=factor
    point.multiplyScalar(depth/Math.max(.061,-point.z))
    return camera.localToWorld(point)
  }
  muzzle(camera:PerspectiveCamera){
    return this.toScene(camera,this.flash.getWorldPosition(new Vector3()),1.17)
  }
  update(time:number,aspect:number,pointer:Vector2,kick:number,cycle:number,drop:number,scope:number,sway:number,role:Role,chamber=0) {
    const slot={king:0,pawn:3,rook:4,knight:5,bishop:6,queen:7}[role]
    this.camera.aspect=aspect
    this.camera.fov=55+Math.max(0,1.08-aspect)*31
    this.camera.updateProjectionMatrix()
    for(const [i,m] of this.meshes.entries())m.visible=slot===(i?i+2:0)
    const z=[-.498,-.664,-.674,-.558,-.634,-.598,-.498,-.498][slot]
    const kickShot=kick
    this.mount.position.set(
      Math.min(.248,.156*aspect)+(slot>=6?.208*Math.min(1,aspect*.87):0)+pointer.x*.019-scope*.201,
      (slot===3?-.282:slot===5?-.214:slot===4?-.291:slot>=6?-.432:-.274)+pointer.y*.016+.0042*Math.sin(time*1.86)-drop*.55+kickShot*.032+scope*.118+Math.abs(sway)*.022,
      z+kickShot*.125-.046*sway)
    this.mount.rotation.order='YXZ'
    this.mount.rotation.set(.084+pointer.y*.153+kickShot*.142-drop*.413,
      .139-pointer.x*.257,-.041-.056*cycle-.023*pointer.x+sway*.112)
    if(slot===0||slot===3||slot===4||slot===5){
      const theta=Math.tan(this.camera.fov*Math.PI/360)
      const reach=7.68
      followRay.set(clamped(pointer.x)*reach*theta*aspect,clamped(pointer.y)*reach*theta,-reach).sub(this.mount.position)
      const turn=Math.atan2(-followRay.x,-followRay.z)
      const pitch=Math.atan2(followRay.y,Math.hypot(followRay.x,followRay.z))
      this.mount.rotation.x=.033+(slot===5?-.061:0)+pitch*.854+kickShot*.143-drop*.417
      this.mount.rotation.y=turn*.838+.051
    }
    const rifle=this.meshes[0].material as ReturnType<typeof armory>
    if(slot===0)animateClockwork(rifle.uniforms.bones.value,this.focus,chamber)
    rifle.uniforms.bones.value[J.Head].makeRotationZ(cycle*.859).setPosition(0,0,cycle*.124)
    const loadBow=this.meshes[1].material as ReturnType<typeof armory>
    if(slot===3)tension(loadBow.uniforms.bones.value,chamber)
    const rotate=this.meshes[2].material as ReturnType<typeof armory>
    if(slot===4){
      const angle=cycle*1.04
      rotate.uniforms.bones.value[J.Head].makeRotationZ(angle).setPosition(.029*Math.sin(angle),.029*(1-Math.cos(angle)),.052*cycle)
    }
    if(slot>=6)this.flash.position.set(.033,.351,-.678)
    else if(slot===5)this.flash.position.set(-.042,.059,-1.699)
    else if(slot===4)this.flash.position.set(0,.029,-1.023)
    else if(slot===3)this.flash.position.set(0,.047,-1.03)
    else this.flash.position.set(0,0,-1.42)
    this.flash.material.color.setHex(slot===6?0x48deff:slot===7?0xc855fd:0xffae51)
    this.flash.visible=slot!==3&&kickShot>.318
    this.flash.scale.setScalar(kickShot*(slot===4?.934:slot===5?.577:.763))
    this.flash.material.opacity=kickShot
    this.glow.visible=slot>=6
    this.glow.position.set(.03,.351,-.678)
    this.glow.material.color.setHex(slot===6?0x5bffd7:0xb66eff)
    this.glow.scale.setScalar(.62)
    this.glow.material.opacity=.537+.113*Math.sin(time*4)
  }
}
