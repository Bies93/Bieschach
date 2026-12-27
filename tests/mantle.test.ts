import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3,type BufferGeometry} from 'three'
import {Mantle} from '../src/render/mantle'
import {Warrior} from '../src/render/rig'
import {outfit} from '../src/render/cuirass'
import {Joint as J,Steel as M} from '../src/render/forge'
import type {Lighting} from '../src/render/light'
import {roster} from '../src/engine/model'

const root=new Matrix4()
test('Stoff simuliert mit festen Zeitschritten, angehefteter Schulter und derselben Form bei 30 und 60 Bildern',()=>{
  const a=new Mantle('king',13,0),b=new Mantle('king',13,0)
  for(const cape of [a,b])cape.update(0,root,root,false,0,0)
  for(let i=0;i<60;i++){
    const run=i<28?1:0
    a.update(1/30,root,root,false,run,0)
    b.update(1/60,root,root,false,run,0)
    b.update(1/60,root,root,false,run,0)
    assert(a.delta.slice(0,15).every(x=>x===0))
    assert(a.delta.every(Number.isFinite))
    const error=Math.max(...a.delta.map((x,j)=>Math.abs(x-b.delta[j])))
    assert(error<.013,'Randabweichung '+error)
  }
  assert(Math.max(...a.delta)>.01)
  const snapshot=a.delta.slice()
  a.update(.16,root,root,true,1,1)
  a.update(0,root,root,false,1,1)
  assert.deepEqual(a.delta,snapshot)
  a.update(.1,root,root,false,1,1)
  assert.notDeepEqual(a.delta,snapshot)
})
function cagePoint(g:BufferGeometry,delta:Float32Array,id:number){
  const u=g.attributes.uv.getX(id)*4,v=g.attributes.uv.getY(id)*5
  const x=Math.min(3,Math.floor(u)),y=Math.min(4,Math.floor(v))
  const p=new Vector3().fromBufferAttribute(g.attributes.position,id)
  for(let j=0;j<=1;j++)for(let i=0;i<=1;i++){
    const idx=((y+j)*5+x+i)*3
    const weight=(i?u-x:1-u+x)*(j?v-y:1-v+y)
    p.addScaledVector(new Vector3().fromArray(delta,idx),weight)
  }
  return p
}
test('Verzierung folgt dem Stoff auf allen Modellen, ohne dass der Saum im Boden verschwindet',()=>{
  for(const role of roster)for(const lod of [0,1,2]){
    const g=outfit(role,lod)
    const p={id:6,role,sq:4,side:'ivory' as const,moved:false}
    const w=new Warrior(p,g,{} as Lighting,lod===2)
    assert.equal(w.mesh.material.uniforms.cloth.value,w.mantle.delta)
    assert.equal(w.depth.material.uniforms.cloth.value,w.mantle.delta)
    const hem:number[]=[],tag=g.attributes.tag
    for(let i=0;i<tag.count;i++){
      if(tag.getY(i)!==J.Cloak)continue
      const u=g.attributes.uv.getX(i),v=g.attributes.uv.getY(i)
      assert(u>=0&&u<=1&&v>=0&&v<=1)
      if(tag.getX(i)!==M.Fabric&&v>0){
        assert(u<.09||u>.91||v>=.918,'Naht muss am Rand liegen')
      }
      if(v>=.89)hem.push(i)
    }
    assert(hem.length>=8)
    let low=Infinity,max=0
    for(let i=0;i<120;i++){
      w.raised=i>=15&&i<=45?1:0
      w.attentive=i>=50?1:0
      w.phase=i>=60&&i<=90?(i-60)/30:0
      w.crouch=i>=90?Math.sin((i-90)*Math.PI/30):0
      w.stride=i*.499
      w.anchor.z-=.121*w.raised
      w.mesh.rotation.y=Math.sin(i/23)
      w.tick(i/30,1/30)
      w.mantle.delta.forEach(x=>{max=Math.max(max,Math.abs(x))})
      for(const id of hem){
        const point=cagePoint(g,w.mantle.delta,id).applyMatrix4(w.matrices[J.Cloak]).applyMatrix4(w.mesh.matrix)
        low=Math.min(low,point.y)
      }
    }
    assert(max>.055&&max<1.15)
    assert(low>-.012,role+' unter Boden '+low)
    w.dispose();g.dispose()
  }
})
test('Teleports lösen keine zusätzliche Windböe aus und ein Richtungswechsel erzeugt Nachlauf',()=>{
  const sample=(x:number)=>{
    const cloak=new Mantle('bishop',1,0)
    cloak.update(0,root,root,false,0,0)
    const translated=new Matrix4().makeTranslation(x,0,0)
    cloak.update(.1,translated,root,false,0,0)
    return cloak.delta
  }
  assert.deepEqual(sample(0),sample(17))
  assert(sample(.41)[75]<sample(0)[75])
})
