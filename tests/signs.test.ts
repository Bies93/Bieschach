import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createBattle,command,resolveBonus} from '../src/engine/battle'
import {at,army,king,last,unit,type Sign} from '../src/engine/model'
import {Position} from '../src/engine/chess'
import {changeRune,firstRune,interval,lifetime,signs} from '../src/engine/runes'
import {pack,unpack} from '../src/archive'

const fresh=(seed=1)=>createBattle({mode:'company',stage:0,difficulty:'knight',seed})
test('Eine Rune erscheint ab Runde drei, auf einem erreichbaren Feld, und läuft nach vier Halbzügen ab',()=>{
  const seen=new Set<Sign>()
  for(let i=1;i<=32;i++){
    const s=fresh(Math.imul(i,0x9e3779b9)>>>0)
    for(const [from,to] of [[12,28],[51,35],[1,18],[62,45]]){
      assert.ok(!s.rune)
      assert.ok(command(s,{from,to}))
      if(s.bonus)assert.ok(resolveBonus(s,null))
    }
    const {kind,sq,until}=s.rune!
    seen.add(kind)
    assert.equal(s.history.length,firstRune)
    assert.equal(until,firstRune+lifetime)
    assert.ok(!at(s,sq))
    const pos=new Position(s)
    const reach=(side:'ivory'|'onyx')=>pos.moves(side).some(m=>m.to===sq)
    assert.ok(reach('ivory')||reach('onyx'))
    const progress={state:s,wins:0,kills:0,record:0}
    assert.deepEqual(unpack(pack(progress)),progress)
    while(s.history.length<firstRune+interval){
      const moves=new Position(s).moves(s.phase==='player'?'ivory':'onyx')
      const move=moves.find(m=>!m.capture&&!m.castle&&!m.promote&&m.to!==sq&&at(s,m.from)?.role==='pawn')!
      assert.ok(move&&command(s,move))
      if(s.bonus)assert.ok(resolveBonus(s,null))
      if(s.history.length<until)assert.equal(s.rune?.kind,kind)
      else if(s.history.length<firstRune+interval)assert.equal(s.rune,undefined)
    }
    assert.ok(s.rune&&s.rune.kind!==kind)
  }
  assert.equal(seen.size,4)
})
for(const kind of signs)test('Rune '+kind+' · genau ein Ereignis, keine zweite Aktion, kein verlorener König oder Schutz',()=>{
  for(let i=1;i<=48;i++){
    const s=fresh(Math.imul(i,0x9e3779b9)>>>0)
    const safe=at(s,50)!
    safe.ward=true
    s.charge.ivory=3
    s.rune={kind,sq:28,until:4}
    const ev=command(s,{from:12,to:28})
    assert.deepEqual(ev?.map(e=>e.kind),['move','rune'])
    assert.equal(s.bonus,undefined)
    assert.equal(s.charge.ivory,3)
    assert.equal(s.rune,undefined)
    assert.equal(s.phase,'enemy')
    assert.equal(s.pieces.length+s.grave.length,32)
    assert.equal(new Set(s.pieces.map(p=>p.sq)).size,s.pieces.length)
    assert.equal(king(s,'ivory')?.sq,4)
    assert.equal(king(s,'onyx')?.sq,60)
    assert.equal(at(s,50)?.id,safe.id)
    assert.equal(at(s,50)?.side,'onyx')
    assert.ok(!at(s,50)?.ward)
    const twist=last(s)!.twist!
    assert.equal(twist.kind,kind)
    const old=twist.piece
    assert.notEqual(old.role,'king')
    const changed=at(s,old.sq)
    if(kind==='storm'){
      assert.equal(changed,undefined)
      assert.ok(['pawn','knight','bishop'].includes(old.role))
      assert.equal(s.grave[0].sq,old.sq)
    }else if(kind==='turncoat'){
      assert.equal(changed?.side,'ivory')
      assert.equal(changed?.role,'pawn')
      assert.equal(changed?.moved,true)
      assert.equal(army(s,'ivory').length,17)
    }else if(kind==='crown'){
      assert.equal(old.side,'ivory')
      assert.equal(old.role,'pawn')
      assert.ok(['bishop','knight','rook','queen'].includes(changed!.role))
      assert.equal(changed?.role,twist.role)
    }else{
      assert.notEqual(twist.other!.role,old.role)
      assert.equal(at(s,twist.other!.sq)?.role,old.role)
      assert.equal(changed?.role,twist.other!.role)
      assert.equal(changed?.moved,true)
      assert.equal(at(s,twist.other!.sq)?.moved,true)
    }
    for(const p of s.pieces)if(p.role==='pawn')assert.ok(p.sq>=8&&p.sq<56)
    if(s.passant)assert.equal(unit(s,s.passant.id)?.role,'pawn')
  }
})
test('Einlaufende Schlussphase entfernt die Rune und im klassischen Spiel gibt es keine',()=>{
  const s=fresh()
  s.rune={kind:'turncoat',sq:28,until:6}
  s.pieces=s.pieces.filter(p=>[3,4,12,51,59,60].includes(p.sq))
  changeRune(s,new Position(s))
  assert.equal(s.rune,undefined)
  const t=fresh()
  t.config.mode='custom'
  for(const [from,to] of [[12,28],[51,35],[1,18],[62,45]]){
    assert.ok(command(t,{from,to}))
    assert.equal(t.bonus,undefined)
    assert.equal(t.rune,undefined)
  }
})

test('Keine Anzeige mit null Restzügen bei der Zielwahl, letztes Betreten ist wirksam',()=>{
  for(const to of [28,20]){
    const s=fresh()
    s.rune={kind:'turncoat',sq:28,until:1};s.charge.ivory=3
    assert.ok(command(s,{from:12,to}))
    assert.equal(s.rune,undefined)
    if(to===28)assert.equal(last(s)?.twist?.kind,'turncoat')
    else assert.ok(s.bonus)
  }
})
