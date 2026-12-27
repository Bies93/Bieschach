import {button,load,open,settled,ss,state,tap,verify} from './play.mjs'
import assert from 'node:assert/strict'

// Play an entire match on the production input path, including the last
// remaining unit. Only the starting seed, arena and animation speed are fixed.
await verify(async p=>{
  await open(p)
  await load(p,{config:{seed:3872769570,difficulty:'squire',stage:2}})
  const script=await p.evaluate(async()=>{
    const {command,resolveBonus}=await import('/src/engine/battle.ts')
    const {chooseMove,chooseBonus}=await import('/src/engine/opponent.ts')
    const expected=structuredClone(window.__kf.s)
    while(expected.phase!=='over'&&expected.history.length<180){
      const m=chooseMove(expected)
      if(!m||!command(expected,m))throw Error('Missing reference move')
      if(expected.bonus){
        const {target,hit,head,kind}=chooseBonus(expected)
        if(!resolveBonus(expected,target,expected.phase==='player'||hit,expected.phase==='enemy'&&head,kind))throw Error('Missing reference action')
      }
    }
    return expected.history
  })
  const waitPly=async n=>p.waitForFunction(n=>{
    const g=window.__kf
    return g.screens.page==='outcome'||(g.active()&&g.world.settled&&g.s.history.length>=n)
  },n,{timeout:25000})
  const awards=new Set()
  assert.equal(script.length,75)
  assert.equal(new Set(script.map(e=>e.twist?.kind).filter(Boolean)).size,4)
  assert.ok(script.some(e=>e.move.promote&&e.side==='ivory'))
  for(let i=0;i<script.length;i+=2){
    const row=script[i],m=row.move
    await tap(p,m.from)
    await tap(p,m.to)
    if(m.promote)await button(p,'promote:'+m.promote)
    if(row.bonus){
      await waitPly(i+1)
      let pending=await state(p)
      assert.ok(pending.bonus?.options.includes(row.bonus.kind),'Manöver at ply '+(i+1))
      if(row.bonus.target===null){
        await button(p,'skip')
      }else{
        awards.add(row.bonus.kind)
        if(pending.bonus.kind!==row.bonus.kind){
          await button(p,'choose:'+row.bonus.kind)
          pending=await state(p)
        }
        assert.ok(pending.targets.includes(row.bonus.target))
        await tap(p,row.bonus.target)
      }
      if(row.bonus.kind==='shot'&&row.bonus.target!==null){
        await settled(p)
        await p.waitForTimeout(341)
        const pt=await p.evaluate(()=>{
          const g=window.__kf,w=g.world,id=g.s.pieces.find(v=>v.sq===g.flags.aiming).id
          const u=w.units.get(id)
          return w.screen(u.head().lerp(u.anchor,.31))
        })
        assert.ok(pt.visible)
        if(i===74)await ss(p,'final-shot')
        await p.mouse.click(pt.x,pt.y)
        await p.waitForFunction(()=>window.__kf.s.history.at(-1)?.bonus||window.__kf.s.phase!=='player')
      }
    }
    const n=Math.min(i+2,script.length)
    await waitPly(n)
    const board=await state(p)
    assert.equal(board.pose,'board')
    assert.deepEqual(board.history.slice(i),script.slice(i,n),'Resolution at ply '+(i+1))
    assert.equal(board.grave.length+board.units.length,32)
    assert.equal(new Set(board.units.map(u=>u.sq)).size,board.units.length)
    if(n===70){
      assert.ok(!board.units.some(u=>u.side==='ivory'&&u.role==='king'))
      assert.ok(!board.units.some(u=>u.side==='onyx'&&u.role==='king'))
      assert.equal(board.phase,'player')
      await ss(p,'without-crown')
    }
    if(n===24){
      await p.reload()
      await button(p,'continue')
      await p.waitForSelector('body[data-page=battle]',{timeout:100000})
      await settled(p)
      const resumed=await state(p)
      assert.deepEqual(resumed.history,board.history)
      assert.deepEqual(resumed.units,board.units)
      assert.deepEqual(resumed.grave,board.grave)
    }
    if(n===62||n===74)await ss(p,'finale-'+n)
    if(n%14===0||n===script.length)console.log(n,'plies ·',board.units.length,'pieces ·',board.phase)
  }
  assert.deepEqual(awards,new Set(['ward','recall','shot']))
  const ending=await p.evaluate(()=>{
    const g=window.__kf
    return [g.s.winner,g.s.reason,g.library.progress.wins,!!g.library.progress.state]
  })
  assert.deepEqual(ending,['ivory','annihilation',1,false])
  await p.waitForTimeout(670)
  await ss(p,'banner-win')
  await button(p,'review')
  await p.waitForSelector('[data-step=review] [data-action=result]')
  await ss(p,'banner-end')
  await button(p,'result')
  await button(p,'title')
  assert.equal(await p.locator('[data-action=continue]').count(),0)
},{width:1366,height:768})
