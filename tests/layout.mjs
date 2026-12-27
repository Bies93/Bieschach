import assert from 'node:assert/strict'
import {launch,tab} from './launch.mjs'

// Layout-only harness. Use the real HUD with the same CSS, fonts, commands
// and state. No need to recompile a WebGL scene for each device size.
const browser=await launch('edge')
try{
  const p=await tab(browser,1440,810)
  await p.route('**/src/main.ts',route=>route.fulfill({contentType:'text/javascript',body:''}))
  await p.goto(process.env.KF_URL||'http://localhost:5173/')
  await p.evaluate(async()=>{
    document.body.dataset.page='battle'
    for(const n of ['screens','hud','cinema','field'])await import('/src/ui/'+n+'.css')
    const {HUD}=await import('/src/ui/hud.ts')
    const {command,createBattle}=await import('/src/engine/battle.ts')
    const {at}=await import('/src/engine/model.ts')
    const s=createBattle({mode:'company',stage:0,difficulty:'knight',seed:144})
    s.pieces=s.pieces.filter(p=>[1,4,11,12,13,18,28,51,50,59,60,61].includes(p.sq))
    s.grave.push({id:99,role:'pawn',side:'ivory',sq:30,moved:true})
    const w={data:s,pose:'board'}
    s.charge.ivory=3
    s.rune={kind:'turncoat',sq:33,until:6}
    command(s,{from:11,to:19})
    s.bonus={actor:at(s,19).id,kind:'shot',options:['shot','ward','recall']}
    at(s,50).sq=28
    at(s,51).sq=43
    const hud=new HUD(w,{},{}),flags={busy:false,step:'idle',hover:null}
    window.renderHUD=(kind,eye=false)=>{
      w.width=innerWidth;w.height=innerHeight;w.pose=eye?'first':'board'
      flags.choice=kind;flags.aiming=eye?43:undefined
      hud.resize();hud.sync(flags)
      if(kind==='shot')hud.readOdds(eye?at(s,43):undefined,eye)
    }
    window.renderHUD('shot')
    await document.fonts.ready
  })
  const errors=[]
  for(const [width,height] of [[1920,1080],[1440,810],[1366,768],[1280,720],[1352,630],[1200,900],[1024,768],[960,600],[860,540],[900,650],[880,700],[1024,1024],[800,620],[600,450],
      [844,390],[768,1024],[768,575],[700,700],[650,480],[640,360],[568,320],[540,720],[480,800],[412,915],[390,844],[375,667],[360,640],[320,568]]){
    await p.setViewportSize({width,height})
    const issues=await p.evaluate(()=>{
      const failed=[]
      const hud=document.getElementById('hud')
      for(const flag of ['shot','ward','recall','eye']){
        document.getAnimations().forEach(a=>a.finish())
        window.renderHUD(flag==='eye'?'shot':flag,flag==='eye')
        document.getAnimations().forEach(a=>a.finish())
        const rect=el=>el.getBoundingClientRect()
        const bad=(el,msg)=>{
          const b=rect(el)
          failed.push([flag,el.classList[0],msg,...[b.x,b.y,b.width,b.height].map(Math.round)])
        }
        const visible=el=>rect(el).width>0
        const panel=hud.querySelector('.turn-panel')
        const controls=[...hud.querySelectorAll('button')].filter(visible)
        const children=[...hud.querySelectorAll('.score,.omen,.turn-panel,.play-tools')].filter(visible)
        for(const el of [...controls,...children]){
          const r=rect(el)
          if(r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)bad(el,'outside')
          if(el.matches('button')&&el.scrollWidth>el.clientWidth+1)bad(el,'text')
        }
        const cross=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1
        for(const el of children)for(const other of children){
          if(el!==other&&children.indexOf(el)>children.indexOf(other)&&cross(rect(el),rect(other)))bad(el,'cross '+other.classList[0])
        }
        if(flag!=='eye'&&hud.dataset.layout==='compact'){
          const foot=parseFloat(getComputedStyle(hud).getPropertyValue('--foot'))
          const ledge=parseFloat(getComputedStyle(hud).getPropertyValue('--ledge'))
          if(rect(panel).height>foot-1)bad(panel,'board '+Math.round(foot))
          if(rect(hud.querySelector('.omen')).bottom>ledge+1)bad(hud.querySelector('.omen'),'ledge '+Math.round(ledge))
        }
      }
      return failed
    })
    for(const problem of issues)errors.push([width,height,...problem].join(' '))
  }
  assert.deepEqual(errors,[])
  console.log('HUD across 28 viewport sizes in board and first-person views.')
}finally{await browser.close()}
