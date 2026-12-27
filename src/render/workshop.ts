import {outfit} from './cuirass'
import type {Loadout} from './loadout'

self.onmessage=()=>{
  for(const lod of [1,2,0])for(const role of ['pawn','king','knight','rook','bishop','queen'] as const){
    const g=outfit(role,lod)
    const attributes:Loadout['attributes']=Object.entries(g.attributes).map(([name,a])=>[name,a.itemSize,a.array])
    const bundle:Loadout={key:role+lod,index:g.index!.array,attributes}
    const transfer=[bundle.index.buffer,...attributes.map(a=>a[2].buffer)] as ArrayBuffer[]
    self.postMessage(bundle,{transfer})
  }
  self.postMessage(null)
}
