import assert from 'node:assert/strict'
import {verify,open,load,tap,ss} from './play.mjs'

await verify(async p=>{
  await open(p)
  assert.equal(await p.evaluate(()=>window.__kf.fx.cinematic),true)
  for(const [role,army,from,to] of [
    ['queen','Qd7 Ke1 kd8 rh8','d7','d8'],
    ['knight','Nc3 Ke1 pd5 kh8 pc5 pe5 pd6','c3','d5'],
    ['rook','Ra4 Ke1 pg4 kh8','a4','g4'],
    ['king','Kd4 pe5 kh8','d4','e5'],
    ['bishop','Bb2 Ke1 nf6 kh8','b2','f6'],
    ['pawn','Pe4 Pd3 Ke1 pd5 kh8 pc5 pc6 pd6 pe6','e4','d5']
  ]){
    if(role==='pawn')await p.setViewportSize({width:390,height:844})
    await load(p,{units:army,speed:1,camera:true})
    await tap(p,from);await tap(p,to)
    for(const phase of ['wind','fall']){
      await p.waitForFunction(phase=>{
        const g=window.__kf,w=g.world,c=w.battleCam
        if(!c?.subjects?.length)return false
        const [a,v]=c.subjects.map(id=>w.units.get(id))
        if(!a||!v||!a.mesh.visible||!v.mesh.visible||c.power<.99)return false
        if(phase==='wind'?a.phase<.32||a.phase>.6:!v.disarmed||v.collapse<.26||v.collapse>.85)return false
        if(![a,v].every(b=>w.screen(b.anchor.clone().setY(1.24)).visible))return false
        g.fx.scale=0
        return true
      },phase,{timeout:15000})
      await ss(p,'scene-'+role+'-'+phase)
      await p.evaluate(()=>{window.__kf.fx.scale=1})
    }
    await p.waitForFunction(()=>!window.__kf.world.battleCam)
    console.log(role,'OK')
  }
  await p.setViewportSize({width:960,height:540})
  await load(p,{units:'Ke1 Pe4 pd5 kh8',camera:true,speed:1})
  await p.evaluate(()=>{
    const g=window.__kf
    const target=g.s.pieces[2],shooter=g.s.pieces[1]
    g.fx.hurtPiece({kind:'damage',piece:target,cause:'rifle',head:true},g.world.units.get(shooter.id).anchor)
  })
  await p.waitForFunction(()=>{
    const g=window.__kf,w=g.world,body=w.units.get(3)
    if(!body.disarmed||body.collapse<.15||!w.battleCam||!w.screen(body.head()).visible)return false
    g.fx.scale=0
    return true
  },undefined,{timeout:5000})
  await ss(p,'scene-shot')
  await load(p,{units:'Ke1 Pe4 pd5 kh8',camera:true,speed:1})
  const shots=await p.evaluate(async()=>{
    const g=window.__kf,w=g.world,seen=new Set()
    const [,target,shooter]=g.s.pieces
    let done=false
    function observe(){
      const id=w.battleCam?.subjects?.[0]
      if(id&&w.units.get(id)?.mesh.visible)seen.add(id)
      if(!done)requestAnimationFrame(observe)
    }
    observe()
    await g.fx.play([{kind:'volley',from:shooter.sq,to:target.sq,hit:true},
      {kind:'damage',piece:target,cause:'enemy',head:false}])
    done=true
    return [[...seen],w.battleCam===null,w.units.get(target.id).collapse]
  })
  assert.deepEqual(shots,[[3,2],true,1])
  await load(p,{units:'Ke1 Pe4 pd5 kh8',camera:true,speed:1})
  const onyx=await p.evaluate(async()=>{
    const g=window.__kf,w=g.world
    const [,target,actor]=g.s.pieces
    const move={id:actor.id,from:actor.sq,to:target.sq,capture:target.id}
    const finished=g.fx.play([{kind:'move',piece:actor,victim:target,move}])
    await g.fx.wait(.6)
    const cast=w.battleCam?.subjects
    await finished
    return [cast,!w.battleCam,!w.units.has(target.id)]
  })
  assert.deepEqual(onyx,[[3,2],true,true])
},{width:1120,height:650})
