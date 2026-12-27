import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Matrix4,Vector3} from 'three'
import {equipmentParts,Tumble} from '../src/render/tumble'
import {Warrior} from '../src/render/rig'
import {Joint as J} from '../src/render/forge'
import {readHarness,dress} from '../src/render/cuirass'
import {roster} from '../src/engine/model'
import type {Lighting} from '../src/render/light'

function art(stem:string){
  const raw=readFileSync('public/models/'+stem+'.kfm')
  return readHarness(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
}
for(const side of ['ivory','onyx'] as const)for(const lod of [0,1,2])test('Fallende Ausrüstung bleibt vollständig und über dem Marmor · '+side+' · Stufe '+lod,()=>{
  const base=art((side==='onyx'?'corvus-':'aurelian-')+lod),horse=art('sturmwind-'+lod)
  for(const role of roster){
    const original=dress(base,role,lod,horse,undefined,side==='onyx')
    const w=new Warrior({id:56,sq:28,role,moved:true,side},original,{} as Lighting,lod===2)
    w.brace=.812;w.mesh.rotation.y=.745;w.attentive=.77;w.tick(14,.03)
    const {unarmed,items}=equipmentParts(original)
    assert.equal(equipmentParts(original).unarmed,unarmed)
    const set=new Set(items.map(x=>x.joint))
    assert.deepEqual(set,role==='king'?new Set([J.Musket]):new Set([J.RHand,J.LHand]),role)
    let count=unarmed.index!.count
    for(const prop of items){
      count+=prop.geometry.index!.count
      const tags=prop.geometry.getAttribute('tag')
      assert(prop.geometry.index!.array.every(i=>tags.getY(i)===prop.joint))
      const grip=new Matrix4().multiplyMatrices(w.mesh.matrix,w.matrices[prop.joint])
      const toss=()=>new Tumble(prop,grip,new Vector3(-1.313,1.368,.476),new Vector3(.573,-.986,6.17))
      const propeller=toss(),reference=toss()
      assert.deepEqual(propeller.matrix,grip)
      propeller.advance(0)
      for(let i=0;i<16;i++)assert(Math.abs(propeller.matrix.elements[i]-grip.elements[i])<1e-8)
      let struck=false
      const pos=prop.geometry.getAttribute('position')
      for(let i=0;i<36;i++){
        const v=propeller.advance(1/30)
        reference.advance(1/60);reference.advance(1/60)
        const m=propeller.matrix.elements
        assert(m.every(Number.isFinite))
        assert.deepEqual(m,reference.matrix.elements)
        if(v>1){
          assert(Math.abs(propeller.point.y-.011)<1e-5)
          struck=true
        }
        let bottom=Infinity
        for(const j of prop.geometry.index!.array){
          bottom=Math.min(bottom,m[1]*pos.getX(j)+m[5]*pos.getY(j)+m[9]*pos.getZ(j)+m[13])
        }
        assert(bottom>.01089,role+' '+prop.joint+' '+bottom)
      }
      assert.equal(struck,true,role+' contact')
    }
    assert.equal(count,original.index!.count)
  }
})
