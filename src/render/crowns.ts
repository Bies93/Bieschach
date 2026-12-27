import {Float32BufferAttribute,Mesh,Vector3} from 'three'
import {armory} from './light'
import {diadem} from './insignia'
import {Forge,polar,Steel as M,TAU} from './forge'
import type {World} from './world'

/** These are the same fleurons, jewels and chased bands worn by the actors.
 * The inside, lining and sockets become visible when the helmets are gone. */
function crown(w:World,onyx:boolean){
  const g=new Forge()
  g.transform.makeTranslation(0,-1.871,0)
  diadem(g)
  g.transform.identity()
  g.loft(M.Brass,[[.064,.126,.14],[.067,.132,.146],[.063,.138,.152],[.059,.132,.146],[.013,.129,.143],[.009,.135,.149],[.001,.134,.148],[.001,.119,.133],[.003,.117,.13]],96)
  g.loft(M.Velvet,[[.004,.118,.131],[.019,.115,.129],[.049,.119,.133],[.063,.127,.141]],80)
  for(let i=0;i<80;i++){
    const a=TAU*i/80
    g.ball(i%5?M.Trim:M.Brass,polar(.134,a,.007,.148),.0032,.004,.0032)
    if(i%5===0)g.gem(M.Brass,polar(.115,a,.028,.129),.006,.013,.005,6)
  }
  g.grid(M.Brass,84,6,(u,v)=>polar(.136+.003*Math.cos(v*TAU),u*TAU,.056+.003*Math.sin(v*TAU),.151+.003*Math.cos(v*TAU)),true)
  return form(w,g,+onyx)
}
function form(w:World,g:Forge,side=0){
  const geometry=g.geometry(),detail=new Float32Array(g.points.length)
  for(let i=2;i<detail.length;i+=3)detail[i]=.953
  geometry.setAttribute('detail',new Float32BufferAttribute(detail,3))
  const mesh=new Mesh(geometry,armory(w.light,false,false,true))
  mesh.material.uniforms.side.value=side
  return mesh
}
function seat(w:World){
  const g=new Forge()
  g.loft(M.Gun,[[.0001,.001],[.0001,.211],[.01,.211],[.029,.184],[.033,.179],[.034,.164],[.031,.16],[.029,.001]],96)
  g.loft(M.Trim,[[.009,.212],[.012,.21],[.015,.207],[.016,.205]],96)
  g.loft(M.Brass,[[.029,.188],[.036,.18],[.035,.166],[.032,.162]],96)
  for(let i=0;i<36;i++){
    const a=i/36*TAU
    g.rod(M.Trim,polar(.207,a,.014),polar(.184,a+.068,.031),.0025,.0017)
    g.gem(M.Chasing,polar(.174,a+.068,.036),.005,.002,.006)
  }
  return form(w,g)
}

export class Crowns {
  private objects:ReturnType<typeof form>[]
  constructor(private w:World){
    this.objects=[seat(w),seat(w),crown(w,true),crown(w,false)]
    this.objects.forEach((m,i)=>{
      m.position.set(i%2?.226:-.226,0,i%2?.017:-.025)
      w.scene.add(m)
      w.board.add(-804-i,m.geometry,m.material.uniforms.bones.value,m.material.uniforms.side.value)
    })
    this.pose(0)
  }
  pose(t:number){
    const dark=this.objects[2],light=this.objects[3]
    dark.rotation.y=-.119
    dark.position.y=.031
    const rise=1-t
    light.position.y=.031+rise*1.092
    light.position.x=.226+rise*.154
    light.position.z=.017+rise*.38
    light.rotation.set(rise*-.2225,.27+.611*rise,-.226*rise)
    for(let i=0;i<4;i++){
      const m=this.objects[i]
      m.updateMatrix()
      this.w.board.update(-804-i,m.matrix,true)
    }
  }
  get centre(){return new Vector3(.226,.072,.016)}
  dispose(){
    this.objects.forEach((m,i)=>{
      this.w.board.remove(-804-i)
      m.removeFromParent()
      m.geometry.dispose()
      m.material.dispose()
    })
  }
}
