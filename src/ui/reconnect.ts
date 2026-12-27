import type {Game} from '../game'
import {download} from './saves'

/** Pause at the current simulation tick if the GPU is reset. A browser
 * dialog is still readable with no WebGL framebuffer behind it. */
export function guardDisplay(game:Game){
  const w=game.world,canvas=w.canvas
  const modal=document.createElement('dialog')
  modal.className='display-loss'
  modal.setAttribute('aria-labelledby','display-caption')
  modal.innerHTML='<section class="window">'+
    '<div class="overline">Königsfall</div><h2 id="display-caption">Grafik unterbrochen</h2>'+
    '<p role="status">Die Grafikkarte wird neu verbunden. Die Zeit im Spiel steht still.</p>'+
    '<button type="button" class="main-action">Spielstand sichern</button>'+
    '<small>Die Datei enthält den letzten abgeschlossenen Spielschritt.</small>'+
    '<button type="button" class="menu-link">Spiel neu laden</button></section>'
  const help=modal.querySelector('p')!,label=modal.querySelector('small')!
  modal.addEventListener('cancel',e=>e.preventDefault())
  modal.querySelector('.main-action')!.addEventListener('click',()=>{
    try{download(game.library.progress);label.textContent='Sicherung als JSON-Datei angefordert.'}
    catch{label.textContent='Die Datei konnte nicht erstellt werden.'}
  })
  modal.querySelector('.menu-link')!.addEventListener('click',()=>location.reload())
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    if(w.waitingForGPU)return
    w.waitingForGPU=true
    game.gallery?.releaseBuffers();game.fx.releaseBuffers();w.releaseBuffers()
    game.unlock()
    game.keys.clear()
    if(game.playing&&!game.screens.modal)game.screens.pause()
    game.options()
    game.sounds.suspend(true)
    help.textContent='Die Grafikkarte wird neu verbunden. Die Zeit im Spiel steht still.'
    label.textContent=game.library.progress.state?'Die Datei enthält den letzten abgeschlossenen Spielschritt.':'Die Datei enthält deine bisherigen Erfolge.'
    document.body.append(modal)
    modal.showModal()
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    help.textContent='Das Spiel baut Licht, Schatten und Spiegelungen wieder auf.'
    // Three has already re-established the context at this point. It
    // restores textures and geometry on the first render after a reset.
    requestAnimationFrame(()=>{
      if(w.renderer.getContext().isContextLost())return
      try{
        w.reconnect()
        w.waitingForGPU=false
        if(game.playing&&w.data&&w.ready)w.render(0,0)
        modal.close();modal.remove()
        game.sounds.suspend(document.hidden)
        game.options()
        if(!game.screens.modal)game.screens.toast('Grafik wiederhergestellt','','ice',1600)
      }catch{
        w.waitingForGPU=true
        help.textContent='Die Grafik konnte nicht wiederhergestellt werden. Sichere deinen Spielstand und lade das Spiel neu.'
      }
    })
  })
}
