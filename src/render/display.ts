import {MeshBasicMaterial as Unlit,SpriteMaterial as Billboard} from 'three'

/** Textures, cutscenes, main view and the optical feed contain display RGB.
 * Preserve the same transfer function for Three's stock sprite and unlit
 * materials, including when a glow is drawn into a secondary camera. */
function display(program:{fragmentShader:string}){
  program.fragmentShader=program.fragmentShader.replace('#include <colorspace_fragment>',
    'gl_FragColor=sRGBTransferOETF(gl_FragColor);')
}
export class SpriteMaterial extends Billboard {
  override onBeforeCompile=display
}
export class MeshBasicMaterial extends Unlit {
  override onBeforeCompile=display
}
