import {equipmentParts} from './tumble'
import type {World} from './world'
import type {Warrior} from './rig'
import {FramebufferTexture,DepthTexture,LinearMipmapLinearFilter,LinearFilter,Vector2,PerspectiveCamera,WebGLRenderTarget,Sphere,Frustum,Matrix4,type BufferGeometry,type WebGLRenderer,type ShaderMaterial} from 'three'

/** Aim through the centre of the physical lens. At normal quality the
 * glass is a high-detail off-axis view. The performance preset reuses a
 * small square from the main framebuffer, still entirely on the GPU. */
export class Eyepiece {
  private lens=new PerspectiveCamera()
  private field=new Frustum()
  private pv=new Matrix4()
  private bounds=new Sphere()
  private target?:WebGLRenderTarget
  private previous=new Vector2(4,4)
  private last=-10
  private yaw=0
  private pitch=0
  private changed:{unit:Warrior;geometry:BufferGeometry;depth:boolean}[]=[]
  invalidate(){
    this.target?.dispose();this.image?.dispose()
    this.last=-10
  }
  refresh(w:World,material:ShaderMaterial,aim:Vector2,visible:boolean){
    const u=material.uniforms
    if(!visible){this.last=-10;u.glassRect.value.z=0;return}
    // When the whole camera sweeps across the ranks the miniature lens can
    // reuse the same pixels that just reached the main framebuffer. Zooming
    // or slowing down always refreshes the full-detail view immediately.
    if(w.panning){
      this.last=-10
      this.update(w.renderer,material,aim,true,w.scope)
      return
    }
    const n=w.quality==='ultra'?512:w.quality==='high'?384:264
    if(!this.target||this.target.width!==n){
      this.target?.dispose()
      this.target=new WebGLRenderTarget(n,n,{
        depthTexture:new DepthTexture(n,n),samples:w.quality==='auto'?0:2,
        generateMipmaps:true,minFilter:LinearMipmapLinearFilter
      })
      this.last=-10
    }
    const tx=this.target,r=w.renderer
    const width=r.domElement.width,height=r.domElement.height
    const diameter=.097*height*(1+.889*w.scope)
    const a=aim.x*width*.5+width*.5
    const b=height*.5-aim.y*height*.5
    const motion=aim.distanceToSquared(this.previous)>.0000001||!!w.peek.lengthSq()||
      Math.abs(this.yaw-w.azimuth)+Math.abs(this.pitch-w.pitch)>.00025||w.scope>.001
    u.glassFeed.value=tx.texture
    u.glassDepth.value=tx.depthTexture
    u.glassRect.value.set(.5,.5,.5)
    if(!motion&&w.quality==='auto'&&w.time-this.last<.069&&w.recoil<.035)return
    this.previous.copy(aim);this.last=w.time;this.yaw=w.azimuth;this.pitch=w.pitch
    const c=this.lens.copy(w.camera,false)
    c.setViewOffset(width,height,a-.5*diameter,b-.5*diameter,diameter,diameter)
    // Three resets aspect in setViewOffset. Retain the actual viewport ratio
    // even if the dynamic render resolution rounds to uneven pixel counts.
    c.aspect=w.camera.aspect
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    const focus=w.aim(aim,true)
    u.glassPlane.value.set(c.near,c.far,focus.id?-focus.point.applyMatrix4(c.matrixWorldInverse).z:0)
    this.field.setFromProjectionMatrix(this.pv.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
    // Supply high resolution models only to this small view. The soldier
    // geometry in the primary view and both shadow maps remains untouched.
    const previousTarget=r.getRenderTarget()
    try{
      for(const unit of w.units.values()){
        const mesh=unit.mesh
        if(!mesh.visible)continue
        this.changed.push({unit,geometry:mesh.geometry,depth:unit.depth.visible})
        unit.depth.visible=false
        const rider=unit.unit.role==='knight'
        this.bounds.center.copy(unit.anchor);this.bounds.center.y+=rider?1.38:1.101
        this.bounds.radius=unit.directed?2.871:rider?2.144:1.648
        mesh.visible=this.field.intersectsSphere(this.bounds)
        if(mesh.visible){
          const body=w.shape(unit.unit.role,0,unit.unit.side)
          mesh.geometry=unit.disarmed?equipmentParts(body).unarmed:body
        }
      }
      r.setRenderTarget(tx)
      r.clear()
      r.render(w.scene,c)
    }finally{
      r.setRenderTarget(previousTarget)
      for(const {unit,geometry,depth} of this.changed){
        unit.mesh.visible=true;unit.mesh.geometry=geometry;unit.depth.visible=depth
      }
      this.changed.length=0
    }
  }
  private image?:FramebufferTexture
  private corner=new Vector2()
  update(renderer:WebGLRenderer,material:ShaderMaterial,aim:Vector2,visible:boolean,zoom:number){
    const u=material.uniforms
    if(!visible){
      u.glassRect.value.z=0
      return
    }
    const {width:w,height:h}=renderer.domElement
    const n=Math.min(w,h,h>=1430?320:h>=900?208:144)
    if(!this.image||n!==this.image.image.width){
      this.image?.dispose()
      this.image=new FramebufferTexture(n,n)
      this.image.minFilter=this.image.magFilter=LinearFilter
      this.image.needsUpdate=true
    }
    u.glassFeed.value=this.image
    u.glassDepth.value=null
    u.glassPlane.value.z=0
    const x=(aim.x*.5+.5)*w,y=(aim.y*.5+.5)*h
    this.corner.set(Math.max(0,Math.min(w-n,Math.round(x-.5*n))),Math.max(0,Math.min(h-n,Math.round(y-.5*n))))
    renderer.copyFramebufferToTexture(this.image,this.corner)
    const radius=Math.min(.469,h*.0473*(1+.889*zoom)/n)
    u.glassRect.value.set((x-this.corner.x)/n,(y-this.corner.y)/n,radius)
  }
}

/** Convex optics. Near the edge of the viewport, gracefully lose the
 * transmitted light rather than stretching an out-of-view texel. */
export const transmission=/* glsl */`
    if(glassRect.z>.0){
      vec2 p=uv*(1.+.094*g*g);
      vec2 sampleAt=glassRect.xy+p*glassRect.z;
      vec2 clearance=min(sampleAt,1.-sampleAt);
      float rim=1.-smoothstep(.59,.989,g);
      float open=smoothstep(.0,.018,min(clearance.x,clearance.y))*rim;
      vec3 far=texture2D(glassFeed,sampleAt).rgb;
      if(glassPlane.z>.01){
        float depth=texture2D(glassDepth,sampleAt).r;
        float diopter=(1.-depth)/glassPlane.x+depth/glassPlane.y;
        float cd=1.-diopter*glassPlane.z;
        float defocus=smoothstep(.047,.208,abs(cd));
        vec3 hazy=textureLod(glassFeed,sampleAt,1.8+1.63*defocus).rgb;
        far=mix(far,hazy*(1.-.236*defocus)+vec3(.039,.045,.059),smoothstep(.0,.58,defocus));
        // A soft key light separates armour from a second rank behind it.
        far*=1.161-.154*defocus;
      }
      far=clamp((far-.36)*1.13+.355,.0,1.12)*vec3(.864,.966,1.08);
      vec2 d=abs(p);
      float minor=min(d.x,d.y),major=max(d.x,d.y);
      float w=clamp(fwidth(p.x)*.69,.004,.024);
      float crossline=(1.-smoothstep(.004,.004+w,minor))*smoothstep(.086,.172,major);
      float crossbar=(1.-smoothstep(.004,.004+w,abs(fract(major*5.)-.5)*.2))*step(.169,major)*(1.-smoothstep(.037,.049,minor));
      float circle=1.-smoothstep(.002,.003+w,abs(g-.124));
      float draw=max(max(crossline,crossbar),circle*.658);
      far=mix(far,vec3(.007,.017,.023),draw*.832);
      far+=vec3(.99,.74,.338)*(1.-smoothstep(.009,.013+w,g));
      vec3 caustic=vec3(.046,.108,.269)*pow(g,4.)+vec3(.111,.189,.212)*max(0.,-.45-p.x+p.y*.533);
      vec3 optic=far*(.928-.456*g*g)+.216*color+caustic;
      color=mix(color,optic,open*.946);
    }
`
