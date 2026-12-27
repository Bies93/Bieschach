import {launch,tab} from './launch.mjs'
import assert from 'node:assert/strict'
export const point=(p,sq)=>p.evaluate(q=>window.__kf.world.squareScreen(q,.023),typeof sq==='number'?sq:sq.charCodeAt(0)-97+8*(Number(sq[1])-1))
export async function tap(p,sq,touch=false){
  const pt=await point(p,sq)
  if(touch)await p.touchscreen.tap(pt.x,pt.y)
  else await p.mouse.click(pt.x,pt.y)
}
export const button=(p,name)=>p.locator('[data-action="'+name+'"]:visible:not([inert] *)').first().click({timeout:8000})
export const ss=(p,name)=>p.screenshot({path:'tests/captures/'+name+'.png'})
export const settled=p=>p.waitForFunction(()=>window.__kf.world.settled&&window.__kf.active(),{}, {timeout:30000})
export const round=(p,n)=>p.waitForFunction(n=>window.__kf.s.history.length===n&&window.__kf.world.settled&&window.__kf.active(),n,{timeout:35000})
export async function open(p,mode='company'){
  await button(p,mode)
  await button(p,'start')
  await p.waitForSelector('body[data-page=battle]',{timeout:100000})
  await settled(p)
}
export async function verify(fn,{width=1440,height=810,touch=false}={}){
  const b=await launch('edge')
  try{
    const p=touch?await b.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:1}):await tab(b,width,height)
    const errors=[]
    p.on('pageerror',err=>errors.push(err.message))
    p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200))})
    await p.goto(process.env.KF_URL||'http://127.0.0.1:5173/')
    await fn(p)
    assert.deepEqual(errors,[])
  }finally{await b.close()}
}

// Install a position in the dev build after the WebGL pipeline has been warmed.
// Real UI interactions exercise the rest of the flow, including turn and save boundaries.
export async function load(p,options={}){
  await p.evaluate(async o=>{
    const g=window.__kf
    const {createBattle,command,resolveBonus}=await import('/src/engine/battle.ts')
    const {parse,at}=await import('/src/engine/model.ts')
    const s=createBattle({mode:'company',difficulty:'knight',seed:714753,stage:0,...o.config})
    if(o.units){
      const ids={K:'king',Q:'queen',R:'rook',B:'bishop',N:'knight',P:'pawn'}
      s.pieces=o.units.split(' ').map((code,i)=>({id:i+1,sq:parse(code.slice(1)),role:ids[code[0].toUpperCase()],side:code[0]===code[0].toUpperCase()?'ivory':'onyx',moved:false}))
    }
    if(o.loaded) s.charge={ivory:3,onyx:3}
    if(o.fallen)s.grave.push({id:41,sq:34,role:'pawn',side:'ivory',moved:true})
    for(const text of o.moves??[]){
      if(s.bonus)resolveBonus(s,null)
      if(!command(s,{from:parse(text.slice(0,2)),to:parse(text.slice(2))}))throw Error('Illegal test move '+text)
    }
    if(o.rune)s.rune={sq:parse(o.rune[0]),kind:o.rune[1],until:s.history.length+4}
    if(o.offer){
      const p=at(s,parse(o.actor))
      s.bonus={actor:p.id,kind:o.offer}
      s.phase=p.side==='ivory'?'player':'enemy'
      if(o.offer==='recall')s.grave.push({id:41,sq:34,role:'pawn',side:p.side,moved:true})
    }
    g.pref.speed=o.speed??2.3
    g.pref.camera=o.camera??false
    await g.start(s.config,s)
  },options)
  await settled(p)
}

export async function state(p){
  return p.evaluate(()=>{
    const g=window.__kf,s=g.s
    return {selected:g.world.selected,marks:g.hud.actions.map(m=>m.to),targets:g.hud.targets,pose:g.world.pose,phase:s.phase,
      step:g.flags.step,choice:g.flags.choice,bonus:s.bonus,rune:s.rune,charge:s.charge,last:s.history.at(-1),history:s.history,lines:g.hud.lines,
      danger:g.world.dangerIds,units:s.pieces,grave:s.grave,config:s.config}
  })
}
