import {launch,tab} from './launch.mjs'
import assert from 'node:assert/strict'
const b=await launch(process.env.CPU?'swift':'edge')
try{
 const p=await tab(b,1440,810)
 const problems=[]
 p.on('pageerror',e=>problems.push(e.message))
 p.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,500))})
 await p.goto(process.env.KF_URL||'http://127.0.0.1:5173/')
 p.setDefaultTimeout(40000)
 const click=k=>p.locator('[data-action="'+k+'"]').first().click()
 const snap=async k=>{await p.waitForTimeout(741);await p.screenshot({path:'tests/captures/g-'+k+'.png'})}
 const plates=async side=>assert(await p.evaluate(side=>{
   const game=window.__kf
   if(!game)return location.protocol==='file:'
   const {world:w,gallery}=game,{mesh,unit}=gallery.view.fighter,u=mesh.material.uniforms
   return unit.side===side&&mesh.geometry===w.shape(unit.role,0,side)&&
     mesh.geometry!==w.shape(unit.role,0,side==='onyx'?'ivory':'onyx')&&
     u.damask.value===w.light[side==='onyx'?'pinion':'damask'].value&&
     u.aegis.value===w.light[side==='onyx'?'corvus':'aegis'].value
 },side),'Rüstung und Wappen '+side)
 await click('gallery')
 await p.locator('.gallery-info h2').waitFor()
 await snap('king')
 await click('study:knight')
 await snap('knight')
 await click('study:attack')
 await p.waitForTimeout(908)
 await click('study:bishop')
 await click('study:near')
 await snap('hood')
 await plates('ivory')
 await click('study:onyx')
 await snap('onyx')
 await plates('onyx')
 await click('study:rook')
 await p.setViewportSize({width:1150,height:666})
 await snap('rook')
 await p.setViewportSize({width:390,height:844})
 await snap('phone')
 await p.setViewportSize({width:844,height:390})
 await snap('wide')
 await p.keyboard.press('Escape')
 assert.equal(await p.locator('body').getAttribute('data-page'),'title')
 assert.deepEqual(problems,[])
} finally{await b.close()}
