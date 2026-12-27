import {launch,tab} from './launch.mjs'
import assert from 'node:assert/strict'
const b=await launch('edge')
try{
  const p=await tab(b,1440,810),errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  const click=x=>p.locator('[data-action="'+x+'"]').first().click({timeout:5000})
  const ss=async x=>p.screenshot({path:'tests/captures/'+x+'.png'})
  await p.goto(process.env.KF_URL||'http://127.0.0.1:5173/')
  await p.waitForTimeout(1400)
  await ss('menu')
  assert.deepEqual(await p.locator('#menu nav button').evaluateAll(a=>a.map(b=>b.dataset.action)),['company','custom'])
  await click('company')
  await p.waitForTimeout(760);await ss('brief')
  await click('start')
  await p.waitForSelector('body[data-page=battle]',{timeout:80000})
  const point=async sq=>p.evaluate(sq=>window.__kf.world.squareScreen(sq),sq)
  await p.mouse.move(345,117)
  await p.waitForTimeout(649)
  await ss('board')
  assert.deepEqual(await p.evaluate(()=>{const g=window.__kf;return [g.world.pose,g.s.pieces.length,g.s.phase,g.s.history.length,g.s.config.mode]}),['board',32,'player',0,'company'])
  for(const sq of [12,28]){
    const pt=await point(sq)
    await p.mouse.click(pt.x,pt.y)
    if(sq===12){await p.waitForTimeout(270);await ss('e2')}
  }
  await p.waitForFunction(()=>window.__kf.s.history.length===2&&window.__kf.active(),{}, {timeout:18000})
  await p.waitForTimeout(378)
  await ss('round2')
  console.log('After one round',await p.evaluate(()=>{const g=window.__kf;return [g.s.history,g.world.stats,g.world.frame,g.world.ratio]}))
  await p.keyboard.press('Escape')
  await click('leave')
  await p.waitForTimeout(987)
  await ss('saved')
  await click('custom')
  await click('start')
  await click('confirm')
  await p.waitForSelector('body[data-page=battle]')
  await p.waitForTimeout(538)
  await ss('chess')
  assert.deepEqual(await p.evaluate(()=>{const g=window.__kf;return [g.world.pose,g.s.pieces.length,g.s.phase,g.s.history.length,g.s.config.mode]}),['board',32,'player',0,'custom'])
  assert.deepEqual(errors,[])
}finally{await b.close()}
