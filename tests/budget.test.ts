import test from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget,initialPixels} from '../src/render/budget'

function measure(){
  const controller=new FrameBudget()
  let at=100,ratio=.84
  controller.reset(at)
  return (duration:number,quiet=true)=>{
    at+=duration*28
    const next=controller.choose(duration/1000,ratio,at,quiet,1920*1080,1385000,1)
    if(next!==ratio)controller.reset(at)
    ratio=next
    return next
  }
}
test('Wechsel zwischen Aktion und ruhiger Stellung lässt die Auflösung stabil',()=>{
  const window=measure()
  for(let turn=0;turn<30;turn++)
    for(const n of [42,38,33,26,24,27,42,37])assert.equal(window(n,n<40),.84)
})
test('Dauerhaft geringe Leistung reduziert die Bildgröße auch während einer langen Szene',()=>{
  const run=measure()
  const low=Array.from({length:10},()=>run(46,false))
  assert(low.some(n=>n<.84))
  const last=low.at(-1)!
  for(let i=0;i<30;i++)assert.equal(run(26,false),last)
  assert(run(26)>last)
  let n=last
  for(let i=0;i<100;i++)n=run(18)
  assert(n<=1)
})
test('Niedrige Bildraten werden schneller abgefangen und die Untergrenze bleibt erhalten',()=>{
  const run=measure()
  assert.equal(run(75,false),.84)
  assert(run(75,false)<.84)
  let ratio=.84
  for(let i=0;i<30;i++)ratio=run(75,false)
  assert(Math.round(1920*1080*ratio*ratio)>=445000)
  assert(ratio<.5)
})
test('Kurze Phasen mit großen Effekten lösen knapp unter 25 FPS keinen Umbau im Wurf aus',()=>{
  const during=measure()
  for(let i=0;i<9;i++)assert.equal(during(41,false),.84)
  assert(during(41,true)<.84)
})

test('Reserve für den nächsten Zug bei einem längeren Schnitt um 25 FPS',()=>{
  const during=measure()
  for(let i=0;i<8;i++)assert.equal(during(39,false),.84)
  const relaxed=during(39,true)
  assert(relaxed<.84&&relaxed>.78)
  for(let i=0;i<20;i++)assert.equal(during(33),relaxed)
  const stable=measure()
  for(let i=0;i<20;i++)assert.equal(stable(37),.84)
})

test('Grafikautomatik hält kleine Bretter nativ und vermeidet den ersten Umbau auf UHD 620',()=>{
  const n=initialPixels('ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11)')
  assert.ok(n>=1352*630)
  const scale=Math.sqrt(n/(1920*1080))
  assert.ok(scale>.75&&scale<.78)
  assert.ok(initialPixels('Intel(R) UHD Graphics 770')>n)
  assert.ok(initialPixels('Discrete GPU')>1920*1080)
  assert.ok(initialPixels('Google SwiftShader')<n)
})
