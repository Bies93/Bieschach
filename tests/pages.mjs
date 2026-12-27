import {launch,tab} from './launch.mjs'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {readdirSync,readFileSync} from 'node:fs'
import {extname} from 'node:path'
import assert from 'node:assert/strict'

// No SPA fallback or root URL alias. This exercises the production JS,
// WebGL worker, models, portraits, gameplay and persistence at a subpath.
const mime={'.html':'text/html;charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.mp3':'audio/mpeg','.svg':'image/svg+xml','.woff2':'font/woff2'}
const base='/Bieschach/'
const routes=new Map([[base,'index.html']])
for(const f of readdirSync('dist',{recursive:true,withFileTypes:true})){
  if(!f.isFile())continue
  const path=(f.parentPath+'/'+f.name).replaceAll('\\','/').replace(/^dist\//,'')
  routes.set(base+path,path)
}
const server=createServer((req,res)=>{
  const path=routes.get(req.url)
  if(!path)return res.writeHead(404).end()
  res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream')
  res.end(readFileSync('dist/'+path))
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const b=await launch('edge')
try{
  const p=await tab(b,1366,768)
  const root='http://127.0.0.1:'+server.address().port+base,errors=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('response',resp=>{if(resp.status()>=400)errors.push(resp.url())})
  await p.route('**/*',route=>{
    const url=route.request().url()
    if(url.startsWith(root)||!/^https?:/.test(url))return route.continue()
    errors.push('Off-site or incorrect relative path')
    return route.abort()
  })
  const click=x=>p.locator('[data-action="'+x+'"]').first().click({timeout:18000})
  const snap=id=>process.env.NO_PICTURES?undefined:p.screenshot({path:'tests/captures/pages-'+id+'.png'})
  await p.goto(root)
  await p.waitForTimeout(1700)
  assert.equal(await p.evaluate(()=>typeof window.__kf),'undefined')
  await snap('menu')
  async function checkMenu(resume=false){
    const keys=['company','custom']
    for(const [width,height] of [[390,844],[844,390],[1280,720],[1366,768],[1920,1080]]){
      await p.setViewportSize({width,height})
      const state=await p.evaluate(()=>{
        const buttons=Array.from(document.querySelectorAll('.titleblock nav button'))
        return {keys:buttons.map(b=>b.dataset.action),described:buttons.every(b=>!!b.querySelector('small')),
          fits:buttons.every(b=>b.getBoundingClientRect().width<=window.innerWidth)}
      })
      assert.deepEqual(state.keys,resume?['continue',...keys]:keys)
      assert(state.fits&&state.described)
    }
    await p.setViewportSize({width:1366,height:768})
  }
  await checkMenu()
  for(const key of ['custom','company']){
    await click(key)
    await p.waitForSelector('.briefing')
    await click('title')
  }
  await click('guide');await p.waitForSelector('.guide');await p.keyboard.press('Escape')
  await click('company');await click('stage:2')
  await p.waitForTimeout(600)
  await snap('setup')
  await click('start')
  await p.waitForSelector('body[data-page="battle"]',{timeout:60000})
  await p.waitForTimeout(1333)
  await snap('game')
  assert.match(await p.locator('.turn-panel').textContent(),/Dein Zug/)
  await p.keyboard.press('p')
  await p.keyboard.press('t')
  assert.equal(await p.locator('.probing,.advice').count(),0)
  for(const key of ['ArrowUp','Enter','ArrowUp','ArrowUp','Enter'])await p.keyboard.press(key)
  await p.waitForFunction(()=>document.querySelector('.turn-panel')?.innerText.match(/Runde 02/i)&&
    document.querySelector('#hud')?.dataset.step==='idle',{},{timeout:20000})
  await snap('reply')
  await p.reload()
  await checkMenu(true)
  await click('continue')
  await p.waitForSelector('body[data-page="battle"]',{timeout:60000})
  await p.setViewportSize({width:390,height:844})
  await p.waitForTimeout(980)
  assert.match(await p.locator('.turn-panel').textContent(),/02/)
  await p.waitForSelector('[data-view="board"]')
  await p.waitForTimeout(550)
  await snap('board')
  assert.deepEqual(errors,[])
  console.log('Pages production build · solo modes, help and reload verified at '+base)
}finally{await b.close();server.close()}
