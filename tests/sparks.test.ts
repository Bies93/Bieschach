import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,StreamDrawUsage,InterleavedBufferAttribute} from 'three'
import {Sparks} from '../src/effects/sparks'

test('Funken streamen Farbe, Lage, Geschwindigkeit und Leuchtdauer gemeinsam',()=>{
  const sparks=new Sparks()
  const geo=sparks.mesh.geometry
  const p=geo.attributes.ember as InterleavedBufferAttribute
  for(const name of ['pigment','velocity']){
    const attr=geo.attributes[name] as InterleavedBufferAttribute
    assert.equal(attr.data,p.data)
    assert.equal(attr.data.usage,StreamDrawUsage)
  }
  sparks.emit(new Vector3(3,2,1),0xffbe24,107,3)
  sparks.advance(.03,800)
  assert.equal(geo.instanceCount,107)
  assert.equal(sparks.mesh.material.uniforms.height.value,800)
  const before=p.data.version
  sparks.advance(.01,1080)
  assert.equal(p.data.version,before+1)
  assert.equal(sparks.mesh.material.uniforms.height.value,1080)
  for(let i=0;i<80;i++){
    sparks.advance(.025,960)
    for(let n=0;n<geo.instanceCount;n++){
      if(p.getY(n)<.0209||p.getW(n)<0||p.getW(n)>1.35)assert.fail('Funke unter Boden oder falsche Leuchtdauer')
    }
  }
  assert.equal(geo.instanceCount,0)
  assert(!sparks.mesh.visible)
})
test('Viele Treffer gleichzeitig laufen in einem festen Puffer und hinterlassen beim Abbruch keine Funken',()=>{
  const sparks=new Sparks(),origin=new Vector3()
  for(let i=0;i<28;i++)sparks.emit(origin,0xafffff,286,4.52)
  sparks.advance(.033,1080)
  const g=sparks.mesh.geometry
  assert.equal(g.instanceCount,890)
  const data=(g.attributes.ember as InterleavedBufferAttribute).data
  assert(data.array.every(Number.isFinite))
  sparks.clear()
  sparks.advance(.01,1080)
  assert(!sparks.mesh.visible)
  sparks.emit(origin,0x123456,3,1)
  sparks.advance(.01,1080)
  assert.equal(g.instanceCount,3)
})
