import assert from 'node:assert/strict'
import {open,load,verify,ss} from './play.mjs'

// Exercise the real director with repeated captures at one position. Restore
// only the board, leaving the same repertoire alive across both armies.
await verify(async p=>{
  await open(p)
  for(const [role,code] of Object.entries({pawn:'P',queen:'Q',king:'K',bishop:'B',rook:'R',knight:'N'})){
    const origin=role==='knight'?'c3':['rook','queen'].includes(role)?'d3':'e4'
    await load(p,{units:code+origin+' pd5 kh8 pc5 pe5',speed:1.55,camera:true})
    const seen=new Set(),ends=new Set()
    for(let i=0;i<4;i++){
      const result=await p.evaluate(async()=>{
        const g=window.__kf,w=g.world,fx=g.fx
        fx.clear();w.sync(g.s)
        const [piece,victim]=g.s.pieces,actor=w.units.get(piece.id),body=w.units.get(victim.id)
        const move={id:piece.id,from:piece.sq,to:victim.sq,capture:victim.id}
        const rng=g.s.rng
        const seq=fx.play([{kind:'move',piece,victim,move}])
        const stroke=actor.stroke,finish=actor.finish
        let wind=false,fall=false
        const monitor=()=>{
          if(!actor.directed)return
          const framed=()=>actor.mesh.visible&&body.mesh.visible&&[actor,body].every(b=>w.screen(b.anchor.clone().setY(1.31)).visible)
          if(w.battleCam&&actor.phase>.24&&actor.phase<.6&&framed())wind=true
          if(w.battleCam&&body.disarmed&&body.collapse>.05&&body.collapse<.93&&framed())fall=true
          requestAnimationFrame(monitor)
        }
        monitor()
        await seq
        return {stroke,finish,wind,fall,clean:!w.battleCam&&!w.units.has(victim.id)&&!actor.phase&&!actor.finish&&!actor.stroke&&g.s.rng===rng}
      })
      assert.ok(result.wind&&result.fall&&result.clean,role+' '+JSON.stringify(result))
      seen.add(result.stroke);ends.add(result.finish)
    }
    assert.equal(seen.size,4)
    assert.equal(ends.size,3)
    console.log(role,'4 strikes, 3 finishes')
  }
  await load(p,{units:'Bd4 pe5 kh8',speed:1,camera:true})
  // Hold a spell close-up at its contact frame for visual review.
  await p.evaluate(()=>{
    const g=window.__kf,[piece,victim]=g.s.pieces
    const move={id:piece.id,from:piece.sq,to:victim.sq,capture:victim.id}
    g.fx.repertoire.next=()=>({stroke:3,finish:2})
    void g.fx.play([{kind:'move',piece,victim,move}])
  })
  await p.waitForFunction(()=>{
    const g=window.__kf,b=g.world.units.get(2)
    if(!b?.disarmed||b.collapse<.035)return false
    g.fx.scale=0
    return true
  })
  await ss(p,'repertoire-bishop')
},{width:1024,height:576})
