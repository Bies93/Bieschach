import {writeFile} from 'node:fs/promises'
import {open,tap,load,verify,settled,round} from './play.mjs'
export async function profileStart(p) {
  await p.evaluate(full=>{
    const trace=window.__trace={frames:[],active:true,full,details:[],work:[],blocking:[],cleanup:[]}
    let budget={},events=[],start=0,stamp=0
    if(full){
      const game=window.__kf,w=game.world
      const traceTask=(obj,method,key=method)=>{
        const original=obj[method]
        obj[method]=function(...args){
          const t=performance.now()
          if(key==='update'){start=t;budget={}}
          if(key==='events')events.push(...args[0].map(e=>e.kind))
          const x=original.apply(this,args)
          budget[key]=Math.round(10*((budget[key]||0)+performance.now()-t))/10
          return x
        }
        trace.cleanup.push(()=>obj[method]=original)
      }
      traceTask(game.fx,'update')
      traceTask(game.fx,'play','events')
      traceTask(w,'render','scene')
      traceTask(w,'setSize','size')
      traceTask(w,'shape','mesh')
      traceTask(w.board,'draw','mirror')
      const piece=w.units.values().next().value
      traceTask(Object.getPrototypeOf(piece),'tick','rig')
      traceTask(Object.getPrototypeOf(piece.mantle),'update','cloth')
      traceTask(w.citadel,'update','scenery')
      traceTask(w.renderer,'render','submit')
      traceTask(game.hud,'draw','hud')
      if(full==='gpu'){
        const gl=w.renderer.getContext()
        const slow=(obj,method)=>{
          const original=obj[method]
          if(!original)return
          obj[method]=function(...args){
            const t=performance.now()
            const x=original.apply(this,args)
            const elapsed=performance.now()-t
            if(elapsed>9){
              const d=method==='renderBufferDirect'?[args[3]?.type,args[4]?.name,args[4]?.type,args[2]?.index?.count,args[3]?.id,Object.keys(args[3]?.uniforms||{}).slice(0,8).join(',')]:[]
              trace.blocking.push([trace.frames.length+1,method,Math.round(elapsed),...d])
            }
            return x
          }
          trace.cleanup.push(()=>obj[method]=original)
        }
        for(const name of ['getError','getParameter','getUniformLocation','getProgramParameter','clientWaitSync','readPixels','createTexture','bufferData','createBuffer','texImage2D','texSubImage2D','generateMipmap','texStorage2D','getShaderParameter','drawElements','drawArrays','drawElementsInstanced','bufferSubData','bindBuffer','useProgram','finish','checkFramebufferStatus','uniformMatrix4fv','bindTexture'])slow(gl,name)
        slow(w.renderer,'renderBufferDirect')
      }
      if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
        const ob=new PerformanceObserver(entries=>{
          for(const row of entries.getEntries())trace.work.push([Math.round(row.startTime),Math.round(row.duration)])
        })
        ob.observe({type:'longtask'})
        trace.cleanup.push(()=>ob.disconnect())
      }
    }
    let prev=performance.now()
    const sample=frame=>{
      if(!trace.active)return
      const g=window.__kf,w=g.world,t=performance.now(),dt=t-prev
      prev=t
      if(g.playing&&!g.screens.modal){
        const mode=w.battleCam?'cinema':g.fx.volleyLabel?'volley':w.tactical>=.055&&w.tactical<.954?'switch':g.flags.busy?'action':w.pose
        trace.frames.push([mode,dt,w.ratio,w.stats.tris,w.stats.calls])
        if(full){
          const i=trace.frames.length
          const row={i,turn:g.s.turn,mode,dt:+dt.toFixed(1),display:stamp?+(frame-stamp).toFixed(1):0,delay:+(start-frame).toFixed(1),
            time:Math.round(t),...budget,tris:Math.round(w.stats.tris/1000),programs:w.renderer.info.programs.length,actions:events.join(' '),
            units:w.units.size,effects:g.fx.jobs.length,vo:g.voices.speaking,pose:w.pose,ratio:+w.ratio.toFixed(3)}
          trace.details.push(row)
          events=[];stamp=frame
        }
      }
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  },process.env.PROFILE_DETAIL)
}
export async function profileEnd(p,name) {
  const evidence=await p.evaluate(()=>{
    window.__trace.active=false
    const w=window.__kf.world,gl=w.renderer.getContext()
    const chip=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)
    const {frames,full,details,work,blocking,cleanup}=window.__trace
    for(const fn of cleanup)fn()
    const modes=['all',...new Set(frames.map(x=>x[0]))]
    const stats=modes.map(mode=>{
      const f=mode==='all'?frames:frames.filter(x=>x[0]===mode)
      const n=f.length,sort=f.map(x=>x[1]).sort((a,b)=>a-b)
      const pct=x=>Math.round(sort[Math.floor(n*x)]*10)/10
      const mean=(idx,mult=1)=>f.reduce((a,x)=>a+x[idx]*mult,0)/n
      return {mode,n,fps:+(1000/mean(1)).toFixed(1),p50:pct(.50),p95:pct(.95),p99:pct(.99),over100ms:sort.filter(x=>x>100).length,
        ratio:Math.round(mean(2,100)),tris:Math.round(mean(3)),draws:Math.round(mean(4))}
    })
    return {chip,width:w.width,height:w.height,quality:w.quality,speed:window.__kf.pref.speed,stats,...full&&{details,work,blocking}}
  })
  console.table(evidence.stats)
  await writeFile('tests/captures/'+name+'.json',JSON.stringify(evidence,null,2))
}

if(process.argv[1]?.endsWith('profile.mjs')){
  await verify(async p=>{
    await open(p)
    await p.waitForTimeout(1576)
    await load(p,{config:{seed:1},moves:['e2e4','d7d5','b1c3'],speed:1})
    await p.waitForTimeout(976)
    await profileStart(p)
    await p.waitForTimeout(5810)
    await tap(p,'d5')
    await settled(p)
    await p.waitForTimeout(4610)
    const {x,y}=await p.evaluate(()=>({x:window.innerWidth/2,y:window.innerHeight/2}))
    await p.mouse.click(x,y)
    await round(p,4)
    await p.waitForTimeout(2770)
    await profileEnd(p,'live-profile')
  },{width:Number(process.env.W||1920),height:Number(process.env.H||1080)})
}
