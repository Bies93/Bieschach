import {launch,tab} from './launch.mjs'
import assert from 'node:assert/strict'

// Analyse only Web Audio nodes in our own isolated test context.
// No microphone, desktop recording, or system mixer access.
const browser=await launch('edge')
try{
  const p=await tab(browser,1280,720)
  const errors=[]
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('Ton konnte nicht'))errors.push(m.text())})
  p.on('pageerror',err=>errors.push(err.message))
  const click=x=>p.locator('[data-action="'+x+'"]').first().click()
  await p.goto(process.env.KF_URL||'http://127.0.0.1:5173/')
  await click('company');await click('stage:1');await click('start')
  await p.waitForFunction(()=>window.__kf?.active()&&__kf.world.settled&&__kf.sounds.buffers.size===12,null,{timeout:49000})
  const result=await p.evaluate(async()=>{
    const g=window.__kf,w=g.world,a=g.sounds,ctx=a.ctx
    const wait=t=>new Promise(r=>setTimeout(r,t))
    const tap=(node,output=0)=>{
      const current=ctx.createAnalyser()
      current.fftSize=8192
      node.connect(current,output)
      const data=new Float32Array(current.fftSize)
      return ()=>{
        current.getFloatTimeDomainData(data)
        let total=0
        for(const v of data)total+=v*v
        return Math.sqrt(total/data.length)
      }
    }
    const measure=tap(a.master),voice=tap(a.speech),music=tap(a.score),air=tap(a.air)
    window.measure=measure
    const lr=ctx.createChannelSplitter(2)
    a.fx.connect(lr)
    const l=tap(lr,0),r=tap(lr,1)
    g.voices.stop()
    await wait(940)
    const rms=[measure(),music(),air()]
    const right=w.camera.position.clone().setFromMatrixColumn(w.camera.matrixWorld,0)
    const profiles=[]
    for(const dir of [-1,1]){
      a.at(w.camera,w.camera.position.clone().addScaledVector(right,dir*5),'snort')
      await wait(398)
      profiles.push([l(),r()])
      await wait(677)
    }
    const scoreLevel=a.score.gain.value
    const started=a.say('ivoryPass')
    await wait(745)
    const line=voice(),duck=a.score.gain.value/scoreLevel
    a.hush()
    return {rms,profiles,started,line,duck,stage:a.weather?.stage,state:ctx.state,banks:a.buffers.size}
  })
  console.log(result)
  assert.equal(result.state,'running')
  assert.equal(result.stage,1)
  assert(result.rms.every(v=>Number.isFinite(v)&&v>.00001))
  assert(result.started&&result.line>.001&&result.duck<.5)
  const [[ll,lr],[rl,rr]]=result.profiles
  assert(ll>lr*1.6&&rr>rl*1.6)
  await p.keyboard.press('m')
  await p.waitForFunction(()=>__kf.sounds.mute&&window.measure()<.0001)
  await p.keyboard.press('m')
  await p.waitForFunction(()=>!__kf.sounds.mute&&window.measure()>.001)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
