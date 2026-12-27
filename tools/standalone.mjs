/** A single HTML file also works straight from the Windows file manager (no server or CORS). */
import {readFileSync,writeFileSync,readdirSync,renameSync,mkdirSync} from 'node:fs'
import {extname} from 'node:path'
const mime={'.webp':'image/webp','.mp3':'audio/mpeg','.woff2':'font/woff2','.kfm':'application/octet-stream','.kfa':'application/octet-stream','.svg':'image/svg+xml','.ogg':'audio/ogg'}
const source=p=>'data:'+mime[extname(p)]+';base64,'+readFileSync('dist/'+p).toString('base64')
const assets={}
for(const folder of ['art','models','audio']){
  for(const entry of readdirSync('dist/'+folder)){
    const path=folder+'/'+entry
    if(!mime[extname(entry)])throw new Error('Unsupported asset: '+entry)
    assets[path]=source(path)
  }
}
let html=readFileSync('dist/index.html','utf8')
const script=html.match(/<script [^>]*src="\.\/(assets\/[^"]+.js)"[^>]*><\/script>/)?.[1]
const css=html.match(/<link [^>]*href="\.\/(assets\/[^"]+.css)"[^>]*>/)?.[1]
if (!script||!css) throw new Error('Missing compiled application')
const styles=readFileSync('dist/'+css,'utf8').replace(/url\(["']?(?:\.\.\/|\.\/|\/)?(fonts\/.*?\.woff2)["']?\)/g,(_,p)=>'url('+source(p)+')')
const app=readFileSync('dist/'+script,'utf8').replaceAll('</script>','<\\/script>')
html=html.replace(/<script [^>]*src="\.\/assets\/[^"]+.js"[^>]*><\/script>/,'')
  .replace(/<link [^>]*href="\.\/assets\/[^"]+.css"[^>]*>/,()=>'<style>'+styles+'</style>')
  .replace('href="./krone.svg"','href="'+source('krone.svg')+'"')
  .replace('</body>',()=>'<script>window.KOENIGSFALL='+JSON.stringify(assets)+'</script><script type="module">'+app+'</script></body>')
if (html.includes('url(../fonts/'))throw Error('Missing local typefaces')
const credits=['Three','Cinzel','Manrope','Barlow'].map(name=>readFileSync('docs/'+name+'.txt','utf8')).join('\n\n')
html=html.replace('</body>',()=>'<script type="text/plain" id="licenses">'+credits.replace(/<\/script/gi,'<\\/script')+'</script></body>')
const preview=process.argv.includes('--preview')
if(preview)mkdirSync('.tmp',{recursive:true})
const out=preview?'.tmp/probe.html':'Koenigsfall.html'
writeFileSync(`${out}.next`,html)
renameSync(`${out}.next`,out)
console.log(out,'·',(Buffer.byteLength(html)/1048576).toFixed(2),'MB ·',Object.keys(assets).length,'local assets')
