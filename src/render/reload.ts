import {InstancedMesh,Texture,type Object3D,type BufferGeometry,type Material,type ShaderMaterial} from 'three'

/** Let Three drop references to the *lost* GL objects before rebuilding
 * its caches. CPU geometry, texture sources and skeletons remain alive. */
export function releaseBuffers(root:Object3D){
  const done=new Set<BufferGeometry|Material|Texture>()
  function drop(object:BufferGeometry|Material|Texture){
    if(done.has(object))return
    done.add(object)
    object.dispose()
  }
  root.traverse(node=>{
    if(node instanceof InstancedMesh)node.dispose()
    const {geometry,material}=node as Object3D&{geometry?:BufferGeometry,material?:Material|Material[]}
    if(geometry)drop(geometry)
    if(material)for(const m of Array.isArray(material)?material:[material]){
      for(const field of Object.values((m as ShaderMaterial).uniforms??{})){
        const tex=field.value
        if(tex instanceof Texture&&!tex.isRenderTargetTexture)drop(tex)
      }
      const map=(m as Material&{map?:Texture}).map
      if(map&&!map.isRenderTargetTexture)drop(map)
      drop(m)
    }
  })
}
