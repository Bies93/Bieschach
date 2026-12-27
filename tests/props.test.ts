import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {tension} from '../src/render/implements'
import {Joint,JOINTS} from '../src/render/forge'
import {plume,drift} from '../src/effects/plume'

test('Armbrust · die Sehnen bleiben an beiden Enden verankert und laufen in der Mitte zusammen',()=>{
 const m=Array.from({length:JOINTS},()=>new Matrix4())
 for(let i=0;i<101;i++){
   tension(m,i/100)
   for(const j of [Joint.LArm,Joint.LElbow]){
     const dy=j===Joint.LArm?-.009:.015
     const nock=new Vector3(0,j===Joint.LArm?.043:.054,.053)
     assert(nock.clone().applyMatrix4(m[j]).distanceTo(nock.clone().applyMatrix4(m[j+1]))<1e-8)
     for(const d of [-1,1]){
       const end=new Vector3(.583*d,.095+dy,-.702-.152*Math.sin(3.86)+.111)
       assert(end.clone().applyMatrix4(m[j+(d===1?1:0)]).distanceTo(end)<1e-8)
     }
   }
 }
})

test('Eis und Feuer · das Volumen teilt die Turbulenzdaten und löst sich auf',()=>{
 const a=plume(true,false),b=plume(false,true)
 const u=a.material.uniforms
 assert.equal(u.field.value,b.material.uniforms.field.value)
 assert.equal(u.field.value.image.data.length,64**3)
 for(const p of [a,b]){
  let size=0
  for(let i=0;i<=100;i++){
    drift(p,new Vector3(0,.224,0),i/100)
    assert(p.scale.x>=size)
    assert(p.position.equals(p.material.uniforms.center.value))
    size=p.scale.x
  }
  assert(!p.visible)
  p.material.dispose()
 }
})
