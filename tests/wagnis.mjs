import assert from 'node:assert/strict'
import {button,load,open,point,round,settled,ss,state,tap,verify} from './play.mjs'

async function shoot(p,part='body'){
  await tap(p,'d5')
  await settled(p)
  await p.waitForTimeout(383)
  const pt=await p.evaluate(part=>{
    const g=window.__kf,w=g.world,v=g.s.pieces.find(v=>v.sq===g.flags.aiming)
    const u=w.units.get(v.id)
    return w.screen(u.head().lerp(u.anchor,part==='body'?.31:0))
  },part)
  assert.ok(pt.visible)
  await p.mouse.move(pt.x,pt.y)
  const head=part==='head'
  await p.waitForFunction(aim=>document.querySelector('.duel-name em')?.textContent===aim,head?'Kopf':'Körper')
  assert.equal(await p.locator('.odds-key').textContent(),head?'75%Treffer15%Block10%Konter':'65%Treffer15%Block20%Konter')
  if(head)await ss(p,'headshot')
  await p.mouse.click(pt.x,pt.y)
}
const fourPawns={units:'bf8 kg8 pa7 pf7 pg7 qf6 Pb3 Pa2 Pf2 Ph2 rc1',loaded:true,fallen:true,config:{seed:714753},speed:1}
async function resize(p,width,height){
  await p.setViewportSize({width,height})
  await p.waitForTimeout(427)
}
await verify(async p=>{
  await open(p)
  for(const [seed,part,result] of [[11522,'body','block'],[11522,'head','hit'],[15240,'body','counter']]){
    await load(p,{config:{seed},moves:['e2e4','d7d5','b1c3'],speed:1,camera:true})
    await shoot(p,part)
    await p.waitForSelector('.announcement.shown')
    await p.waitForFunction(()=>{
      const g=window.__kf
      return g.world.battleCam?.subjects?.length===1&&g.world.battleCam.focus.y>.65
    },undefined,{timeout:5500})
    await ss(p,'duel-'+result)
    await round(p,4)
    const s=await state(p),action=s.history[2].bonus
    assert.equal(s.pose,'board')
    assert.equal(action.result,result)
    assert.equal(s.charge.ivory,0)
    assert.equal(action.roll,seed===11522?70:92)
    if(result==='counter')assert.ok(s.grave.some(u=>u.id===s.history[2].move.id))
    await button(p,'history')
    assert.match(await p.locator('.record').innerText(),new RegExp('Wurf '+action.roll+'/100'))
    if(result==='counter')await ss(p,'history-counter')
    await button(p,'close')
  }
  await load(p,fourPawns)
  assert.match(await p.locator('.preparation.rally').textContent(),/Aufgebot/)
  await tap(p,'f2');await tap(p,'f3')
  await round(p,1)
  const shot=await state(p)
  assert.deepEqual(shot.bonus.options,['shot','recall'])
  assert.ok(shot.targets.includes(45))
  await p.waitForTimeout(351)
  await ss(p,'four-pawns')
  await tap(p,'f6');await settled(p)
  await p.waitForTimeout(422)
  await ss(p,'four-pawns-sight')
  await button(p,'board');await settled(p)
  await p.keyboard.press('3')
  assert.deepEqual((await state(p)).targets,[13])
  await button(p,'rally')
  await p.waitForSelector('.announcement.shown')
  const called=await state(p)
  assert.equal(called.last.bonus.kind,'recall')
  assert.equal(called.charge.ivory,3)
  assert.ok(called.units.some(u=>u.sq===13&&u.role==='queen'))
  await ss(p,'rally')
  await round(p,2)
  for(const [kind,name] of [['swap','Maskenball'],['storm','Blitzschlag'],['turncoat','Überläufer'],['crown','Krönung']]){
    await load(p,{rune:['e4',kind],loaded:true,speed:1,camera:true})
    assert.equal(await p.locator('.sign-info strong').textContent(),name)
    await p.waitForTimeout(635)
    await ss(p,'sign-'+kind)
    if(kind==='swap'){
      await button(p,'book:2')
      await p.waitForSelector('.guide .rules')
      assert.match(await p.locator('.rules').textContent(),/Maskenball/)
      await ss(p,'codex-runes')
      await p.keyboard.press('Escape')
    }
    await tap(p,'e2');await tap(p,'e4')
    await p.waitForSelector('.announcement.shown')
    await p.waitForTimeout(kind==='storm'?162:283)
    await ss(p,'rite-'+kind)
    await round(p,2)
    const s=await state(p)
    assert.equal(s.history[0].twist.kind,kind)
    assert.equal(s.history[0].bonus,undefined)
    assert.equal(s.rune,undefined)
    assert.equal(s.charge.ivory,3)
    assert.equal(s.grave.length+s.units.length,32)
    assert.ok(await p.evaluate(()=>{
      const g=window.__kf
      return g.world.units.size===g.s.pieces.length&&g.s.pieces.every(p=>{
        const u=g.world.units.get(p.id).unit
        return p.sq===u.sq&&p.side===u.side&&p.role===u.role
      })
    }))
  }
  // Regression: independent actions and two enemies on narrow screens.
  await load(p,{units:'Ka1 Pb3 Pd2 Nc4 kh7 qd6 pf4 be7 ra8',loaded:true,fallen:true,moves:['d2d3'],rune:['e6','storm']})
  assert.equal((await state(p)).bonus.options.length,3)
  assert.ok((await state(p)).targets.length>=2)
  const a=await point(p,'d6')
  await p.mouse.move(a.x,a.y)
  await p.waitForFunction(()=>document.querySelector('.odds-key b')?.textContent==='40%')
  const b=await point(p,'f4')
  await p.mouse.move(b.x,b.y)
  await p.waitForFunction(()=>document.querySelector('.odds-key b')?.textContent==='65%')
  for(const [width,height] of [[1352,630],[1024,768],[390,844],[320,568],[844,390],[568,320]]){
    await resize(p,width,height)
    await ss(p,'trio-'+width)
    for(const k of ['shot','ward','recall']){
      await button(p,'choose:'+k)
      const result=await p.locator('#hud .offer').evaluate(el=>{
        const box=el.getBoundingClientRect()
        return [box.top>=0,box.bottom<=window.innerHeight,
          ...[...el.querySelectorAll('button')].map(b=>{
            const r=b.getBoundingClientRect()
            return r.top>=0&&r.bottom<=window.innerHeight&&r.left>=0&&r.right<=window.innerWidth
          })]
      })
      assert.ok(result.every(Boolean),'Action panel outside the screen '+width+' / '+k)
    }
    await button(p,'choose:shot')
  }
},{width:1352,height:630})
