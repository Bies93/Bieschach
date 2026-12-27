import './ui/screens.css'
import './ui/hud.css'
import './ui/gallery.css'
import './ui/cinema.css'
import './ui/field.css'
import {Game} from './game'
import Workshop from './render/workshop?worker&inline'
import {supply,workshop,type Loadout} from './render/loadout'

const game=new Game()
if(import.meta.env.DEV)Object.assign(window,{__kf:game,__workshop:workshop})
if(typeof Worker!=='undefined'){
  try{
    const worker=new Workshop({name:'Königsfall · Rüstkammer'})
    worker.onmessage=({data}:MessageEvent<Loadout|null>)=>data?supply(data):worker.terminate()
    worker.onerror=event=>{if(import.meta.env.DEV)console.warn(event.message);event.preventDefault();worker.terminate()}
    worker.postMessage('begin')
  }catch{ /* The procedural fallback is part of the standard renderer. */ }
}
