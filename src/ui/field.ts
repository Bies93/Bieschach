import {at,bonusNames,coord,king,last,roles,unit,type Bonus,type Piece,type Side,type State} from '../engine/model'
import {available,blockChance,bonusTargets,capacity,hasReserve,odds,reserveOdds,shieldRange} from '../engine/tactics'
import {possibleSign} from '../engine/runes'
import {bonusIcons,resultTitle,runeText,signs} from '../content'
import {action} from './screens'
import {icon} from './icons'

export function diamonds(s:State,id:Side){
  if(s.config.mode!=='company'||s.phase==='over')return ''
  const n=s.charge[id],ready=n===capacity
  const label='Manöver · '+n+' von '+capacity+' Ladungen'
  const gems=Array.from({length:capacity},(_,i)=>'<i'+(n>i?' class="lit"':'')+'></i>').join('')
  const crown=king(s,id)
  return '<div class="gems'+(ready?' charged':'')+'" title="'+label+'" aria-label="'+label+'">'+gems+
    (!crown?'<small>'+icon('shield')+' 1 Feld</small>':'')+'</div>'
}

export function preparation(s:State){
  const reserve=hasReserve(s,'ivory')
  const n=capacity-s.charge.ivory
  const word=n===0?'Manöver bereit':n===1?'Manöver nach dem Zug':'Manöver in '+n+' Zügen'
  return action('book:1',word,'preparation'+(n<=1?' ready':''),'crossed','title="Regeln zu Duell, Schild und Aufgebot"')+
    (reserve?action('book:1','Aufgebot bereit','preparation rally','flag','title="Verstärkung auf dem frei werdenden Feld"'):'')
}

export function signNote(s:State){
  if(!s.rune||s.phase==='over')return ''
  const {kind,sq,until}=s.rune,o=signs[kind],life=until-s.history.length
  const label=life===1?'1 Zug':life+' Züge'
  const eligible=possibleSign(s,'ivory',kind)
  return action('book:2','<span class="sign-place">'+(s.bonus||s.phase!=='player'||!eligible?'Rune ':'Besetze ')+coord(sq)+' · '+label+'</span>'+
    '<strong>'+icon(o.icon)+o.name+'</strong><span class="sign-description">'+(eligible?o.copy:'Zurzeit nur für Onyx nutzbar.')+
    '</span><span class="sign-short">'+(eligible?o.brief:'Nur für Onyx')+'</span>','sign-info','','style="--tone:'+o.tone+'" title="Regeln der Runen"')
}

const keys={shot:'1',ward:'2',recall:'3'}
const style=(p:Piece)=>roles[p.role]+' '+coord(p.sq)
export function offerDisplay(s:State,kind:Bonus,eye:boolean,target?:number){
  const actor=unit(s,s.bonus!.actor)!,choices=available(s)
  const tabs=choices.map(k=>action('choose:'+k,bonusNames[k],'order '+k+(kind===k?' chosen':''),bonusIcons[k],
    'aria-pressed="'+(kind===k)+'" title="'+bonusNames[k]+' · '+keys[k]+'"')).join('')
  const head=eye||choices.length===1?'<h2>'+icon(bonusIcons[kind])+bonusNames[kind]+'</h2>':
    '<div class="orders" role="group" aria-label="Manöver wählen">'+tabs+'</div>'
  let text='',buttons=eye?action('board','Zur Zielwahl','outline','back'):action('skip','Aufsparen','outline','next','title="Ladung behalten · Leertaste"')
  if(kind==='shot'){
    const pick=target==null?undefined:at(s,target)
    text='<div class="duel-info"><div class="live-odds"></div>'+
      '<p class="warning">'+(eye?'Bei einem Konter fällt deine Figur.':'Ziel wählen und schießen. Bei einem Konter fällt deine Figur.')+'</p></div>'
    if(eye&&pick)text+='<p class="scope-hint">Kopftreffer &nbsp; +10 Punkte</p>'
  }else if(kind==='ward'){
    const reach=shieldRange(s,actor.side)
    text='<p>Wähle einen Verbündeten. Der Schild hält einen gegnerischen Zug.</p><p class="range">'+
      (reach===1?'Ohne König · 1 Feld':'Reichweite · 2 Felder')+'</p>'
  }else{
    const start=coord(last(s)!.move.from)
    text='<p>Einmalige Verstärkung auf '+start+'. Deine Ladung bleibt.</p><div class="reserves">'+
      reserveOdds.map(([role,pct])=>'<span title="'+roles[role]+'" aria-label="'+roles[role]+' '+pct+' %">'+icon(role)+pct+'%</span>').join('')+'</div>'
    buttons=action('rally','Rufen','outline invoke','flag')+buttons
  }
  return '<div class="offer '+kind+'"><span class="trim">'+(eye?'Visier':'Manöver')+' · '+style(actor)+'</span>'+
    head+text+'<div class="offer-actions">'+buttons+'</div></div>'
}
export function rangeOfChances(s:State,actor:Piece){
  const targets=bonusTargets(s,'shot')
  if(!targets.length)return ''
  const rates=targets.map(sq=>odds(actor.sq,at(s,sq)!))
  const low=Math.min(...rates.map(y=>y.hit)),high=Math.max(...rates.map(y=>y.hit))
  const block=rates[0].block
  return '<div class="duel-name">'+icon('target')+targets.length+' Ziele in Reichweite</div>'+
    meter(low,high,block)
}
function meter(low:number,high:number,block:number){
  const variable=low!==high
  const show=(a:number,b:number)=>variable?a+'–'+b+'%':a+'%'
  return '<div class="odds-rail'+(variable?' variable':'')+'" style="--win:'+low+'%;--block:'+block+'%"><i></i><i></i><i></i></div>'+
    '<div class="odds-key"><span><b>'+show(low,high)+'</b>Treffer</span><span><b>'+block+'%</b>Block</span><span><b>'+show(100-block-high,100-block-low)+'</b>Konter</span></div>'
}
export function chances(actor:Piece,target:Piece,head=false,eye=false,onTarget=true){
  const p=odds(actor.sq,target,head)
  return '<div class="duel-name">'+icon(target.role)+style(target)+'<em>'+
    (eye?onTarget?head?'Kopf':'Körper':'Daneben':'')+'</em></div>'+
    meter(p.hit,p.hit,p.block)
}

export function rollMeter(s:State){
  const b=last(s)?.bonus
  if(!b?.roll||!b.chance)return ''
  const tier=b.result==='hit'?'1–'+b.chance:b.result==='block'?(b.chance+1)+'–'+(b.chance+blockChance):(b.chance+blockChance+1)+'–100'
  return '<span class="roll"><span class="odds-rail" style="--win:'+b.chance+'%;--block:'+blockChance+'%;--roll:'+(b.roll-.5)+'%"><i></i><i></i><i></i></span>'+
    '<small>Wurf '+b.roll+'<em>'+tier+'</em></small></span>'
}
export function resolution(s:State){
  const move=last(s)!
  const b=move.bonus,t=move.twist,from=move.side
  const subject=roles[move.move.promote??move.role]+' '+coord(move.move.to)
  if(t){
    const sign=signs[t.kind]
    return {icon:sign.icon,title:sign.name,text:runeText(t),tone:sign.tone,sq:t.piece.sq}
  }
  if(!b||b.target===null)return
  const dest=(b.role?roles[b.role]+' ':'')+coord(b.target)
  if(b.result){
    const bad=b.result==='hit'?from==='onyx':b.result==='counter'&&from==='ivory'
    const text=b.result==='counter'?subject+' fällt':b.result==='hit'?dest+' fällt':
      b.result==='block'?dest+' hält stand':dest+' bleibt stehen'
    return {icon:b.result==='counter'?'crossed':b.result==='block'?'shield':'target',title:resultTitle[b.result],text,
      tone:bad?'#ff9978':b.result==='block'?'#93dffa':'#ffdc94',sq:b.result==='counter'?move.move.to:b.target}
  }
  return {icon:bonusIcons[b.kind],title:b.kind==='recall'?'Verstärkung':'Geschützt',text:dest,tone:b.kind==='ward'?'#8fecff':'#89ffd0',sq:b.target}
}
