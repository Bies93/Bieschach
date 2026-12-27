// Release checks with Node's standard library. Run --source in a fresh
// checkout before installing dependencies. The regular run follows Vite.
import {execFileSync} from 'node:child_process'
import {copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync} from 'node:fs'
import {createServer} from 'node:http'
import {once} from 'node:events'

function check(ok,message){
  if(!ok)throw new Error(message)
}
const text=path=>readFileSync(path,'utf8')
function files(folder,prefix=''){
  const stat=lstatSync(folder)
  check(stat.isDirectory()&&!stat.isSymbolicLink(), 'Expected a regular directory')
  return readdirSync(folder,{withFileTypes:true}).flatMap(entry=>{
    const name=prefix+entry.name
    if(entry.isDirectory())return files(folder+'/'+entry.name,name+'/')
    check(entry.isFile(), 'Links and special files cannot be published')
    return [name]
  })
}
function sameFiles(found,expected,area){
  const allow=new Set(expected)
  check(found.every(name=>allow.has(name)), 'Unexpected file in '+area+'. Review the release list in .gitignore.')
  for(const name of allow)check(found.includes(name),'Missing '+area+'/'+name)
}

// Each shipped media file has one literal, reviewed entry in .gitignore.
// The same list guards against Vite copying an untracked file from public/.
const media=text('.gitignore').split(/\r?\n/)
  .filter(line=>/^!\/public\/[a-z\d./-]+\.(?:webp|kfm|kfa|mp3|woff2|svg)$/.test(line))
  .map(line=>line.slice('!/public/'.length))
const licenses=['Three','Barlow','Cinzel','Manrope'].map(name=>name+'.txt')
sameFiles(files('public'),media,'public')
for(const name of licenses)check(lstatSync('docs/'+name).isFile(),'Missing license '+name)

const sources=new Set(['package.json','package-lock.json','index.html','vite.config.ts','tsconfig.json',
  'public/krone.svg','tools/standalone.mjs',...licenses.map(n=>'docs/'+n),...files('src').map(n=>'src/'+n)])
if(existsSync('.git')){
  // Never print file contents, ignored paths or secret values in CI logs.
  const tracked=(...args)=>execFileSync('git',['ls-files','-z',...args],{encoding:'utf8'})
  check(!tracked('--cached','--ignored','--exclude-standard'),'Tracked files conflict with .gitignore')
  check(!tracked('--stage').split('\0').some(row=>/^(120000|160000) /.test(row)),
    'Links and nested repositories are outside the release list')
  for(const name of tracked('--cached').split('\0'))if(name)sources.add(name)
}

function safeText(value){
  check(!/(?:file:\/\/\/|[a-z]:[\\/]+users[\\/]|\/(?:home|Users)\/[^/]+\/|design[\\/]recordings|sediment:\/\/)/i.test(value),
    'A local path or private recording reference was detected')
  check(!/(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9_-]{26,})/.test(value),
    'A possible credential was detected')
}

for(const name of sources){
  if(/\.(?:html|json|ts|css|mjs|txt|svg|yml|gitignore)$/.test(name))safeText(text(name))
}
for(const item of Object.values(JSON.parse(text('package-lock.json')).packages)){
  if(!item.resolved)continue
  const url=new URL(item.resolved)
  check(url.origin==='https://registry.npmjs.org'&&!url.username&&!url.password&&!url.search&&item.integrity,
    'Expected public locked dependencies without credentials')
}
console.log('Release sources verified · '+media.length+' media files')

if(!process.argv.includes('--source')){
  // Resolve the generated URLs as the browser would under a project page.
  // A root-relative URL can work on localhost while failing on GitHub Pages.
  const root=new URL('https://example.invalid/Koenigsfall/')
  const before=files('dist')
  for(const name of before)check(lstatSync('dist/'+name).nlink===1,'Hard links cannot be published')
  const html=text('dist/index.html')
  const links=[...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)].map(m=>m[1])
  const code=links.filter(link=>/^\.\/assets\/index-[A-Za-z0-9_-]+\.(?:css|js)$/.test(link)).map(link=>link.slice(2))
  check(code.length===2&&code.some(n=>n.endsWith('.css'))&&code.some(n=>n.endsWith('.js')),
    'Expected relative Vite module and stylesheet URLs')
  const expected=['index.html',...media,...code,...licenses.map(n=>'licenses/'+n)]
  check(before.every(n=>expected.includes(n)),'Unexpected output in dist')
  mkdirSync('dist/licenses',{recursive:true})
  for(const name of licenses)copyFileSync('docs/'+name,'dist/licenses/'+name)
  sameFiles(files('dist'),expected,'dist')
  for(const name of media){
    check(readFileSync('public/'+name).equals(readFileSync('dist/'+name)),'Media changed during build · '+name)
  }
  function local(link,base){
    const url=new URL(link,base)
    check(url.href.startsWith(root.href)&&expected.includes(url.href.slice(root.href.length)),
      'An asset is missing or points outside the Pages subdirectory')
  }
  for(const link of links)local(link,root)
  for(const name of ['index.html','krone.svg',...code]){
    const value=text('dist/'+name)
    safeText(value)
    check(!/\b(?:__kf|__workshop)\b|sourceMappingURL=|localhost:\d|127\.0\.0\.1:\d/.test(value),
      'Development-only code detected in dist')
    if(name.endsWith('.css')){
      for(const [,url] of value.matchAll(/url\(\s*["']?([^)"'\s]+)/g))local(url,new URL(name,root))
    }
  }

  // Fetch every deployed URL from a loopback-only server. Only exact
  // manifest paths can resolve, with no fallback to index.html on a 404.
  const urls=new Map(expected.map(name=>[root.pathname+name,name]))
  urls.set(root.pathname,'index.html')
  const server=createServer((req,res)=>{
    const name=urls.get(req.url)
    if(!name)return res.writeHead(404).end()
    res.end(readFileSync('dist/'+name))
  })
  server.listen(0,'127.0.0.1')
  try{
    await once(server,'listening')
    const base='http://127.0.0.1:'+server.address().port
    for(const [path,name] of urls){
      const response=await fetch(base+path,{redirect:'error'})
      check(response.ok&&Buffer.from(await response.arrayBuffer()).equals(readFileSync('dist/'+name)),
        'Incorrect Pages response · '+name)
    }
    console.log('GitHub Pages · '+expected.length+' files verified under '+root.pathname)
  }finally{server.close()}
}
