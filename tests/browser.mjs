import {createServer} from 'vite'
import {mkdir} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {performance} from 'node:perf_hooks'

const cases={
  repertoire:'Angriffsvarianten und Finisher',
  scenes:'Kampfsequenzen aller Figuren',
  first:'Zwei Varianten, Taktikbrett und Onyx',
  navigation:'Schachzüge, Tastatur und Schwierigkeit',
  layout:'Aktionsflächen auf 28 Bildschirmgrößen',
  bonus:'Zielwahl, Visier und Manöver',
  wagnis:'Duellausgänge, Rückstand und vier Runen',
  example:'Beispiel mit drei Zielen und unverändertem Speicherstand',
  endings:'Sonderzüge und Partieende',
  touch:'Telefon und Querformat mit Touch',
  archive:'Dateisicherung und Fortsetzen',
  gallery:'Heerschau mit beiden Fraktionen',
  reconnect:'WebGL-Verlust und Wiederherstellung',
  profile:'Grafik und Bildrate',
  sound:'Musik, Sprache und Räumlichkeit',
  pages:'Produktionsbuild unter Projektpfad',
  file:'Einzeldatei ohne Netzwerk',
  partie:'Ganze Partie mit Königsverlust, Aufgebot, Umwandlung und Finale'
}
const selected=process.argv.slice(2)
const queue=selected.includes('--all')?Object.keys(cases):selected.length?selected:['first','navigation','layout','bonus','wagnis','endings','touch','archive']
for(const name of queue)if(!Object.hasOwn(cases,name))throw Error('Unbekannter Test '+name)
await mkdir('tests/captures',{recursive:true})
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:5275,hmr:false,watch:null},cacheDir:'node_modules/.vite/verify',logLevel:'error'})
await server.listen()
const env={...process.env,KF_URL:server.resolvedUrls.local[0]}
const errors=[]
try{
  for(const name of queue){
    const t=performance.now()
    console.log('\n▶',name,cases[name])
    const result=await new Promise((resolve,reject)=>{
      const job=spawn(process.execPath,['tests/'+name+'.mjs'],{env,stdio:'inherit',windowsHide:true})
      job.on('error',reject)
      job.on('close',resolve)
    })
    if(result!==0)errors.push(name)
    console.log(result===0?'✓':'×',((performance.now()-t)/1000).toFixed(1)+' s')
  }
}finally{await server.close()}
if(errors.length)throw Error('Fehlgeschlagene Browsertests '+errors.join(', '))
console.log(queue.length+' von '+queue.length+' Browsertests erfolgreich.')
