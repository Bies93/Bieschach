import {chromium} from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
export async function launch(mode='swift') {
  fs.mkdirSync('tests/captures',{recursive:true})
  const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  const cache=path.join(process.env.LOCALAPPDATA||'.','ms-playwright')
  let executablePath=process.env.CHROMIUM || (mode==='edge'?edge:chromium.executablePath())
  if(!fs.existsSync(executablePath)&&fs.existsSync(cache)){
    for (const dir of fs.readdirSync(cache).filter(x=>/^chromium-\d+$/.test(x)).reverse()){
      const found=path.join(cache,dir,'chrome-win64','chrome.exe')
      if (fs.existsSync(found)) {executablePath=found;break}
    }
  }
  const opts={executablePath,headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--enable-unsafe-swiftshader','--disable-features=CalculateNativeWinOcclusion']}
  if(mode==='swift') opts.args.push('--use-gl=angle','--use-angle=swiftshader')
  return chromium.launch(opts)
}
export async function tab(b,w=1440,h=900) {
  const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1})
  p.on('console',m=>{if(m.type()!=='debug')console.log(m.type(),m.text().slice(0,1800))})
  p.on('pageerror',err=>console.error('Page error',err))
  p.on('requestfailed',req=>console.error('Network',req.url().slice(0,120),req.failure().errorText))
  return p
}
