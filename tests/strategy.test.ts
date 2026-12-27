import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chooseBonus,chooseMove} from '../src/engine/opponent'
import {parse,type State,type Role} from '../src/engine/model'
import {createBattle,command,resolveBonus} from '../src/engine/battle'
import {allMoves} from '../src/engine/chess'
const newGame=(mode:State['config']['mode']='custom')=>createBattle({mode,stage:0,difficulty:'knight',seed:1234})
function army(codes:string){
  const pos=newGame('company')
  const ids:Record<string,Role>={K:'king',Q:'queen',R:'rook',B:'bishop',N:'knight',P:'pawn'}
  pos.pieces=codes.split(' ').map((code,i)=>({id:i+1,sq:parse(code.slice(1)),role:ids[code[0].toUpperCase()],side:code[0]===code[0].toUpperCase()?'ivory':'onyx',moved:false}))
  pos.phase='enemy'
  return pos
}
test('Onyx erkennt ein Matt in einem Zug auf jeder Stufe',()=>{
  for(const difficulty of ['squire','knight','lord'] as const){
    const s=newGame()
    s.config.difficulty=difficulty
    command(s,{from:13,to:21});command(s,{from:52,to:36});command(s,{from:14,to:30})
    const m=chooseMove(s)!
    assert.equal(m.from,59)
    assert.equal(m.to,31)
    assert.ok(command(s,m))
    assert.equal(s.reason,'mate')
    assert.equal(chooseMove(s),undefined)
  }
})
test('Suche liefert erlaubte Züge ohne Wissen über den Bonus und ohne Seiteneffekte',()=>{
  const s=newGame('company')
  command(s,{from:12,to:28})
  const snap=structuredClone(s)
  const m=chooseMove(s)
  assert.ok(m)
  assert.ok(allMoves(s,'onyx').some(n=>m.from===n.from&&m.to===n.to))
  assert.deepEqual(s,snap)
  s.rng=0x5f550012
  assert.deepEqual(chooseMove(s),m)
})
test('Ein freistehender König ist im Banner weniger wert als eine Dame',()=>{
  const s=army('Ka1 Qh8 ra8 kf6')
  const m=chooseMove(s)
  assert.equal(m?.to,63)
})
test('Eine Schildwacht ist auch in der Berechnung von Onyx bindend',()=>{
  const s=army('Ka1 Qh8 ra8 kf6')
  s.pieces[1].ward=true
  assert.notEqual(chooseMove(s)?.to,63)
})
test('Das letzte Banner schlägt die KI auch mit einem Bauern',()=>{
  const s=army('Rd3 pc4 kg8')
  const m=chooseMove(s)
  assert.equal(m?.to,19)
  assert.ok(command(s,m!))
  assert.equal(s.winner,'onyx')
})
test('Keine zweite Bewegung während einer Bonusaktion, die KI wählt genau ein zulässiges Ziel',()=>{
  const s=army('Ka1 Pe3 Bd3 rd7 kh8')
  assert.ok(command(s,{from:51,to:35}))
  s.phase='enemy';s.bonus={actor:4,kind:'shot'}
  assert.equal(chooseMove(s),undefined)
  const choice=chooseBonus(s)
  assert.equal(choice.target,19)
  assert.ok(resolveBonus(s,choice.target,choice.hit))
  assert.equal(s.phase,'player')
  assert.equal(resolveBonus(s,19),undefined)
})

test('Onyx drängt im Einzelgefecht den einzelnen König an den Rand und vermeidet das Patt',()=>{
  for(const codes of ['kb1 ra1 Kh6','ka1 qa2 Ke4']){
    const s=army(codes)
    s.config.mode='custom'
    s.positions=[]
    for(let i=0;i<60&&s.phase!=='over';i++){
      const move=chooseMove(s)
      assert.ok(move)
      assert.ok(command(s,move))
    }
    assert.equal(s.reason,'mate')
    assert.equal(s.winner,'onyx')
    assert.equal(s.bonus,undefined)
  }
})
