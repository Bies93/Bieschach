import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Texture,ShaderMaterial,Vector3,Mesh,Box3} from 'three'
import {Climate,landforms,type Landforms} from '../src/render/climate'
import {Board,getSquare,pos} from '../src/render/board'
import {readHarness} from '../src/render/cuirass'
import type {Lighting} from '../src/render/light'
const data=()=>Object.fromEntries(landforms.map(key=>{
  const raw=readFileSync('public/models/'+key+'.kfm')
  return [key,readHarness(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))]
})) as Landforms

test('Umwelt · alle 64 Felder sind quer über die Kachel anklickbar, ohne Ereignisfelder',()=>{
  assert.equal('warning' in Board.prototype,false)
  for(let sq=0;sq<64;sq++){
    const c=pos(sq)
    for(const x of [-1.23,0,1.23])for(const z of [-1.23,0,1.23]){
      assert.equal(getSquare(new Vector3(c.x+x,0,c.z+z)),sq)
    }
  }
  assert.equal(getSquare(new Vector3(-10.01,0,0)),null)
})
test('Umwelt · jede Insel benutzt ihren eigenen Ausschnitt des Materialatlas',()=>{
  for(const [name,geo] of Object.entries(data())){
    const p=geo.getAttribute('position'),tag=geo.getAttribute('tag'),uv=geo.getAttribute('uv')
    assert(p.count>240&&geo.index!.count>500)
    assert(geo.index!.array.every(i=>i<p.count))
    for(let i=0;i<p.count;i++){
      const m=tag.getX(i)
      assert(m>=70&&m<=76,name)
      assert.equal(uv.getY(i)>.5,m<74)
      assert.equal(uv.getX(i)>.5,m===71||m===73||m===75||m===76)
      assert(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)),name)
    }
  }
})
test('Umwelt · Pfeiler, Felseis und Lavafälle lassen die Spielfläche frei',()=>{
  const models=data(),terrain=new Climate({} as Lighting,new Texture(),models,false)
  const footprint=new Box3(new Vector3(-9.99,-.041,-9.99),new Vector3(9.99,2.489,9.99))
  terrain.root.updateMatrixWorld()
  for(let stage=0;stage<3;stage++){
    terrain.update(stage,0,true,false)
    const materials=new Set<number>()
    terrain.root.traverseVisible(obj=>{
      if(!(obj instanceof Mesh))return
      const points=obj.geometry.getAttribute('position'),tags=obj.geometry.getAttribute('tag')
      const vec=new Vector3()
      for(let i=0;i<points.count;i++){
        materials.add(tags.getX(i))
        if(obj.isInstancedMesh)continue
        vec.fromBufferAttribute(points,i).applyMatrix4(obj.matrixWorld)
        if(footprint.containsPoint(vec))throw Error('Auf dem Brett '+JSON.stringify(vec))
      }
    })
    assert.deepEqual(materials,new Set(stage===0?[]:stage===1?[70,71,72,73]:[74,75,76]))
    terrain.update(stage,1,true,false)
    terrain.root.traverseVisible(obj=>assert(!(obj instanceof Mesh)))
  }
})
