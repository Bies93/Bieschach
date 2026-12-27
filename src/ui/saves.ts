import type {Progress} from '../store'
import {pack,unpack,limit} from '../archive'
import {modes,type Screens} from './screens'

function status(sc:Screens,message:string){
  const area=document.getElementById('backup-status')
  if(area)area.textContent=message
  else sc.toast(message)
}

/** A file leaves the browser only through an explicit local download. */
export function download(data:Progress){
  const blob=new Blob([pack(data)],{type:'application/json;charset=utf-8'})
  const url=URL.createObjectURL(blob)
  const link=document.createElement('a')
  link.download='Koenigsfall-'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.json'
  link.href=url
  document.body.append(link)
  try{link.click()}finally{
    link.remove()
    window.setTimeout(()=>URL.revokeObjectURL(url),20000)
  }
}
export function archiveFile(sc:Screens){
  try{
    download(sc.library.progress)
    status(sc,'Sicherung als JSON-Datei angefordert.')
  }catch{status(sc,'Die Sicherung konnte nicht erstellt werden.')}
}

export function preview(sc:Screens,data:Progress,undo=false){
  if(sc.page!=='title'||sc.layer!=='settings')return
  const p=data.state
  const battle=p?modes[p.config.mode]+' · Runde '+p.turn:'Keine Einzelpartie'
  const details=battle+' · '+data.wins+(data.wins===1?' Sieg':' Siege')
  sc.confirm(undo?'Alten Stand zurückholen?':'Sicherung laden?',
    details+'. Der bisherige Spielstand wird ersetzt. Du kannst ihn in den Einstellungen zurückholen. Grafik und Ton bleiben erhalten.',
    undo?'Zurückholen':'Sicherung laden',()=>{
      sc.library.restore(data)
      sc.title()
      sc.toast('Spielstand geladen',sc.library.persistent?details:'Nur für diese Sitzung. Der lokale Speicher ist gesperrt.','gold',3200)
    })
}
export function chooseFile(sc:Screens){
  const input=document.getElementById('backup-file') as HTMLInputElement|null
  if(!input||sc.page!=='title'||sc.layer!=='settings')return
  input.value=''
  input.onchange=async()=>{
    const file=input.files?.[0]
    if(!file)return
    if(file.size>limit){status(sc,'Die Datei ist größer als 256 KB.');return}
    try{
      const data=unpack(await file.text())
      if(input.isConnected)preview(sc,data)
    }catch{if(input.isConnected)status(sc,'Ungültige oder ältere Sicherung. Dein Spielstand bleibt erhalten.')}
  }
  input.click()
}
