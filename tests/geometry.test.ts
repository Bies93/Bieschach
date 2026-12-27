import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {causeway} from '../src/render/drawbridge'
import {longarm} from '../src/render/arsenal'
import {vambrace,handGuard} from '../src/render/gauntlet'
import {animateClockwork} from '../src/render/horology'
import {bombard,windlass,lance,staff} from '../src/render/implements'
import {Matrix4,Vector3,type BufferGeometry} from 'three'
import {supply,workshop,type Loadout} from '../src/render/loadout'
import {dress,readHarness,outfit} from '../src/render/cuirass'
import {Forge,Joint as J,JOINTS} from '../src/render/forge'
import {Warrior} from '../src/render/rig'
import {edge} from '../src/render/duel'
import {Repertoire,type Routine} from '../src/render/strikes'
import {roster} from '../src/engine/model'
import type {Lighting} from '../src/render/light'
const model=(stem:string)=>{
  const raw=readFileSync('public/models/'+stem+'.kfm')
  return readHarness(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
}
function sound(g:BufferGeometry,label:string){
  const n=g.getAttribute('position').count
  assert(n>0&&g.index!.count>0,label)
  assert(g.index!.array.every(i=>i<n),label+' index out of bounds')
  for(const [key,attr] of Object.entries(g.attributes)){
    assert.equal(attr.count,n,label+' '+key)
    assert(attr.array.every(Number.isFinite),label+' '+key+' non-finite value')
  }
  assert(Number.isFinite(g.boundingSphere?.radius),label+' bounds')
  const joints=g.getAttribute('tag')
  for(let i=0;i<joints.count;i++){
    const bone=joints.getY(i)
    if(bone<0||!Number.isInteger(bone)||bone>=JOINTS)throw Error(label+' invalid bone '+bone)
  }
}
for(const side of ['ivory','onyx'] as const)for(const lod of [0,1,2])test('Geometrie und Posen aller Rollen · '+side+' · Stufe '+lod,()=>{
  const base=model((side==='onyx'?'corvus-':'aurelian-')+lod),horse=model('sturmwind-'+lod)
  for(const role of roster){
    const gear=outfit(role,lod)
    const snapshot=gear.getAttribute('position').array.slice()
    const g=dress(base,role,lod,horse,gear,side==='onyx')
    assert.deepEqual(gear.getAttribute('position').array,snapshot,'Die geteilte Ausrüstung bleibt unverändert')
    gear.dispose()
    sound(g,role)
    const w=new Warrior({role,side,sq:0,id:1,moved:true},g,{} as Lighting,lod===2)
    for(let i=0;i<116;i++){
      const n=(i%29)/28
      w.phase=i<29?n:0
      w.raised=i>=29&&i<58?n:0
      w.collapse=i>=58&&i<87?n:0
      w.aim=i>=87?n:0
      w.recoil=i>=87?Math.sin(n*Math.PI):0
      w.slope=.245*(2*n-1)
      w.stride=i*.418
      w.attentive=Math.sin(i*.15)**2
      w.tick(i*.17,.037)
      assert(w.head().toArray().every(Number.isFinite),role+' head')
      assert(w.matrices.every(m=>m.elements.every(Number.isFinite)),role+' pose')
    }
    w.dispose();g.dispose()
  }
  base.dispose();horse.dispose()
})
test('Alle ausgelieferten Requisiten haben gültige Indizes und Gelenke',()=>{
  for(const name of ['beacon','oculus','campanile','ogive','regulus-0','regulus-1']){
    const g=model(name)
    sound(g,name)
    g.dispose()
  }
})

test('Alle Fernwaffen und Armschienen behalten gültige Daten in beiden Stufen',()=>{
  for(const low of [true,false]){
    const builds=[(g:Forge)=>longarm(g,true),windlass,bombard,lance,(g:Forge)=>staff(g,false,vambrace),(g:Forge)=>staff(g,true,vambrace)]
    for(const [index,make] of builds.entries()){
      const g=new Forge(low)
      make(g)
      if(index<4){vambrace(g,[-.42,-.42,-.18],[-.12,-.1,-.53]);handGuard(g,[-.12,-.1,-.53])}
      const mesh=g.geometry()
      sound(mesh,'Waffe '+index)
      mesh.dispose()
    }
  }
})
test('Der Fokuszeiger dreht auf einer festen Achse und die Hülse löst sich nur beim Nachladen',()=>{
  const bones=Array.from({length:JOINTS},()=>new Matrix4())
  const pivot=new Vector3(-.073,.133,-.199),tip=new Vector3(-.073,.158,-.199)
  let prev:Vector3|undefined
  for(let i=0;i<=100;i++){
    const t=i*.01
    animateClockwork(bones,t,1-t)
    const matrix=bones[J.Brow],shell=bones[J.Steed]
    assert(pivot.clone().applyMatrix4(matrix).distanceTo(pivot)<1e-12)
    const now=tip.clone().applyMatrix4(matrix)
    assert(Math.abs(now.distanceTo(pivot)-.025)<1e-12)
    if(prev)assert(now.distanceTo(prev)>.0011)
    prev=now
    assert(shell.elements.every(Number.isFinite))
    if(i<9||i>65)assert(shell.determinant()<1e-9)
    if(i>=11&&i<64)assert(Math.abs(shell.determinant()-1)<1e-12)
  }
})

test('Direkte Modellierung und die im Hintergrund montierten Teile sind identisch',()=>{
  const base=model('aurelian-0'),steed=model('sturmwind-0')
  const direct=dress(base,'knight',0,steed)
  const gear=outfit('knight',0)
  const data:Loadout={key:'knight0',index:gear.index!.array,attributes:Object.entries(gear.attributes).map(([k,a])=>[k,a.itemSize,a.array])}
  supply(data)
  // Already used. A late reply must not replace the live mesh.
  const second=dress(base,'knight',0,steed)
  assert.equal(workshop.hits,0)
  assert.deepEqual(direct.getAttribute('position').array,second.getAttribute('position').array)
  // A fresh cache key exercises the transfer path using identical equipment.
  supply({...data,key:'knight3'})
  const transferred=dress(base,'knight',3,steed)
  assert.equal(workshop.hits,1)
  for(const [name,attr] of Object.entries(direct.attributes))assert.deepEqual(transferred.getAttribute(name).array,attr.array)
  assert.deepEqual(transferred.index!.array,direct.index!.array)
  for(const mesh of [direct,second,gear,transferred,base,steed])mesh.dispose()
})

test('Zugbrücke mit Scharnier, Fahrbahn und mitbewegten Ketten',()=>{
  for(const reduced of [true,false]){
    const g=causeway(reduced)
    sound(g,'Zugbrücke')
    const tag=g.getAttribute('tag')
    const ids=new Set(Array.from({length:tag.count},(_,i)=>tag.getY(i)))
    assert.deepEqual([...ids],[0,10,11])
    g.dispose()
  }
})

test('Zwölf Kombinationen je Rolle ohne direkte Wiederholung, auch am Zykluswechsel',()=>{
  for(const rng of [()=>0,()=>.999,Math.random]){
    const rep=new Repertoire(rng)
    for(const role of roster){
      let last:Routine|undefined
      for(let cycle=0;cycle<24;cycle++){
        const pairs=new Set<string>()
        for(let i=0;i<12;i++){
          const beat=rep.next(role)
          assert.notEqual(beat.stroke,last?.stroke)
          assert.notEqual(beat.finish,last?.finish)
          pairs.add(beat.stroke+'-'+beat.finish)
          last=beat
        }
        assert.equal(pairs.size,12)
      }
    }
  }
})
test('24 verschiedene Angriffe, drei Ausgänge, stabile Gelenke und Kontakt im Zielbereich',()=>{
  const base=model('corvus-2'),horse=model('sturmwind-2')
  const range={pawn:1.324,rook:1.254,queen:1.443,knight:1.775,bishop:1.731,king:.935}
  for(const role of roster){
    const kit=outfit(role,2)
    const body=dress(base,role,2,horse,kit,true)
    const w=new Warrior({id:2,role,side:'onyx',sq:35,moved:false},body,{} as Lighting,true)
    w.mesh.rotation.y=0
    w.anchor.set(0,0,0)
    const wind=new Set<string>()
    const tip=(k=1)=>edge(w.matrices,w.mesh.matrix,role,role==='queen'?1:0,k,new Vector3())
    const signature=()=>tip().toArray().map(n=>n.toFixed(2)).join('/')
    for(const stroke of [0,1,2,3] as const){
      w.stroke=stroke
      const end=new Set<string>()
      for(const finish of [0,1,2] as const){
        w.finish=finish
        for(const phase of [0,.15,.36,.5,.605,.7,.81,.92,1]){
          w.phase=phase;w.tick(1,.016)
          assert(w.matrices.every(m=>m.elements.every(Number.isFinite)),role+' pose')
          if(phase===.36)wind.add(signature())
          if(phase===.81)end.add(signature())
          if(phase===.605){
            if(role==='king'&&stroke===2||role==='bishop'&&stroke===3)continue
            let gap=Infinity
            for(let i=0;i<=20;i++){
              const p=tip(i/20)
              if(p.y>.83&&p.y<1.95)gap=Math.min(gap,Math.hypot(p.x,p.z-range[role]))
            }
            assert(gap<.44,role+' '+stroke+' gap '+gap)
          }
        }
      }
      assert.equal(end.size,3,role+' finish '+stroke)
    }
    assert.equal(wind.size,4,role+' wind')
    w.dispose();body.dispose();kit.dispose()
  }
  base.dispose();horse.dispose()
})
