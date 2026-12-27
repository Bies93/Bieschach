import * as T from 'three'
import {Warrior} from '../src/render/rig'
import {readHarness,dress,scales} from '../src/render/cuirass'
import { armory, skyMaterial } from '../src/render/light'
const params=new URLSearchParams(location.search)
const own=params.has('white')
const width=innerWidth,height=innerHeight
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
const gl=r.getContext()
console.log('GPU',gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER))
r.setSize(width,height)
document.body.appendChild(r.domElement)
r.outputColorSpace=T.LinearSRGBColorSpace
const stage=new T.Scene()
const camera=new T.PerspectiveCamera(26,width/height,.01,100)
const loader=new T.TextureLoader()
const [vista,atlas,inlay,warden,helms,destrier,damask,aegis,beyond]=await Promise.all(['pass','materials','inlay','warden','helms','destrier',own?'damask':'pinion',own?'aegis':'corvus','expanse'].map(k=>loader.loadAsync('/art/'+k+'.webp')))
vista.wrapS=T.MirroredRepeatWrapping
const cube=new T.WebGLCubeRenderTarget(384,{generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter})
const env=new T.CubeCamera(.1,10,cube)
const light={radiance:{value:cube.texture},beyond:{value:beyond},daybreak:{value:0},twilight:{value:0},destrier:{value:destrier},damask:{value:damask},aegis:{value:aegis},helms:{value:helms},warden:{value:warden},inlay:{value:inlay},atlas:{value:atlas},vista:{value:vista},t:{value:0},stage:{value:0},flashPoint:{value:new T.Vector3()},flash:{value:0},mist:{value:0}}
const sky=new T.Mesh(new T.BoxGeometry(1,1,1),skyMaterial(light))
sky.frustumCulled=false;sky.renderOrder=-9999
stage.add(sky)
env.update(r,stage)
const roles=params.get('role')?.split(',')||['pawn','rook','knight','bishop','queen','king']
for(const [i,role] of roles.entries()){
  const m=armory(light,false,false,true);m.uniforms.side.value=own?0:1
  const mesh=new T.Mesh(readHarness(await (await fetch('/models/'+(own?'aurelian':'corvus')+'-'+(params.get('lod')||0)+'.kfm')).arrayBuffer()),m)
  mesh.scale.setScalar(scales[role]);mesh.position.x=(i-(roles.length-1)/2)*1.604
  mesh.rotation.y=Number(params.get('yaw')||-.22)+(params.has('spread')?i*1.27:0)
  if(params.has('full')){
    const lod=Number(params.get('lod')||0)
    const horse=readHarness(await (await fetch('/models/sturmwind-'+lod+'.kfm')).arrayBuffer())
    const body=dress(mesh.geometry,role,lod,horse,undefined,!own)
    const w=new Warrior({id:i,role,side:own?'ivory':'onyx',sq:1,moved:true},body,light,false)
    w.anchor.copy(mesh.position)
    w.mesh.rotation.y=mesh.rotation.y
    w.crouch=Number(params.get('duck')||0)
    w.stride=Number(params.get('walk')||0);w.raised=params.has('walk')?1:0
    w.phase=Number(params.get('strike')||0);w.attentive=Number(params.get('ready')||0)
    if(params.has('cloth')){
      const frames=Number(params.get('cloth'))
      w.tick(0,0)
      for(let j=0;j<frames;j++){
        w.raised=params.has('walk')?Math.max(0,Math.min(1,(50-j)/7)):0
        w.stride=Number(params.get('walk')||0)+Math.min(50,j)*.421
        w.tick(j/30,1/30)
      }
    }else w.tick(2,.05)
    stage.add(w.mesh)
  }else stage.add(mesh)
}
const y=Number(params.get('y')||1.7)
camera.position.set(0,y,Number(params.get('z')||(roles.length===1?4.7:Math.max(6,roles.length*1.1))))
camera.lookAt(0,Number(params.get('center')||1.29),0)
r.render(stage,camera)
document.body.dataset.ready='true'
