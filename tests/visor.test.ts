import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {readHarness,dress} from '../src/render/cuirass'
import {Joint as J} from '../src/render/forge'
import type {Warrior} from '../src/render/rig'
import {viewArms,clearViewArms,inHelm} from '../src/render/visor'
import type {CameraBeat} from '../src/render/world'
import {roster} from '../src/engine/model'

const mesh=(id:string)=>{
  const raw=readFileSync('public/models/'+id+'-0.kfm')
  return readHarness(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
}
test('Ego-Nahkampf · identische Gelenke für Arm, Waffe und Schatten ohne eigenen Helm im Sichtfeld',()=>{
  const base=mesh('aurelian'),horse=mesh('sturmwind')
  for(const role of roster){
    const full=dress(base,role,0,horse)
    const close=viewArms(full)
    assert.equal(close,viewArms(full))
    assert.equal(close.attributes.position,full.attributes.position)
    assert.equal(close.attributes.detail,full.attributes.detail)
    assert(close.index!.count>800)
    assert(close.index!.count<full.index!.count)
    const visible=new Set<number>()
    for(const i of close.index!.array)visible.add(full.getAttribute('tag').getY(i))
    assert(visible.has(J.LHand)&&visible.has(J.RHand))
    if(role==='king')assert(visible.has(J.Musket))
    for(const idx of [J.Head,J.Cloak,J.Chest,J.LThigh,J.LFoot])assert(!visible.has(idx))
    for(const idx of [J.Brow,J.Steed,J.Neck])assert.equal(visible.has(idx),role==='knight')
    clearViewArms(full)
    assert.notEqual(close,viewArms(full))
    clearViewArms(full);full.dispose()
  }
})
test('Ego-Nahkampf · ein durchgehender Blick durch den Helm beim Kontakt',()=>{
  const axis=new Vector3(1,0,-1).normalize()
  for(const role of roster){
    const cam:CameraBeat={from:new Vector3(),focus:new Vector3(),side:1,power:0}
    const warrior={unit:{role},stride:4,raised:.2,anchor:new Vector3(4,0,-4)} as Warrior
    inHelm(cam,warrior,axis,0,0)
    assert.equal(cam.power,0)
    inHelm(cam,warrior,axis,1,1)
    assert.equal(cam.power,1)
    const end=cam.from.clone(),aim=cam.focus.clone(),fov=cam.fov!
    inHelm(cam,warrior,axis,0,1,true)
    assert.equal(cam.power,1)
    assert(end.distanceTo(cam.from)<1e-5&&aim.distanceTo(cam.focus)<1e-5)
    assert.equal(cam.fov,fov)
    inHelm(cam,warrior,axis,1,1,true)
    assert.equal(cam.power,0)
  }
})
