import {test} from 'node:test'
import assert from 'node:assert/strict'
import {allMoves,afterMove,movesOf,Position} from '../src/engine/chess'
import {algebraic,bonusTargets,command,createBattle,resolveBonus} from '../src/engine/battle'
import {at,parse,opposite,unit,sideToMove,last,random,type Role,type State,type Side,type Mode,type Bonus} from '../src/engine/model'

const classic=(mode:Mode='custom',seed=121)=>createBattle({mode,seed,stage:0,difficulty:'knight'})
function play(s:State,coords:string){
  for(const str of coords.split(' '))assert.ok(command(s,{from:parse(str.slice(0,2)),to:parse(str.slice(2))}),str)
}
function board(fen:string,mode:Mode='custom'){
  const s=classic(mode)
  const codes:Record<string,Role>={p:'pawn',b:'bishop',r:'rook',q:'queen',k:'king',n:'knight'}
  let row=7,x=0
  s.pieces=[]
  for(const c of fen){
    if(c==='/'){row--;x=0}
    else if(/\d/.test(c))x+=Number(c)
    else s.pieces.push({id:s.pieces.length+1,role:codes[c.toLowerCase()],sq:row*8+x++,side:c.toLowerCase()===c?'onyx':'ivory',moved:false})
  }
  s.positions=[new Position(s).key('ivory')]
  return s
}
function perft(p:Position,d:number,side:Side='ivory'):number{
  const moves=p.moves(side)
  if(d===1)return moves.length
  let sum=0
  for(const m of moves){
    const undo=p.make(m)
    sum+=perft(p,d-1,opposite(side))
    p.undo(m,undo)
  }
  return sum
}
test('Startstellung und Spezialstellungen · bekannte Perft-Referenzen',()=>{
  const p=new Position(classic()),initial=p.key('ivory')
  assert.deepEqual([1,2,3,4].map(d=>perft(p,d)),[20,400,8902,197281])
  assert.equal(p.key('ivory'),initial)
  const castle=new Position(board('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R'))
  assert.deepEqual([1,2,3].map(d=>perft(castle,d)),[48,2039,97862])
  const ep=new Position(board('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8'))
  assert.deepEqual([1,2,3,4].map(d=>perft(ep,d)),[14,191,2812,43238])
})
test('Matt ohne Königsschlag, ohne Bonus, ohne weitere Eingabe',()=>{
  const s=classic()
  play(s,'f2f3 e7e5 g2g4 d8h4')
  assert.equal(s.winner,'onyx')
  assert.equal(s.reason,'mate')
  assert.equal(s.phase,'over')
  assert.equal(algebraic(last(s)!,true),'Dd8–h4#')
  assert.equal(s.bonus,undefined)
  assert.equal(command(s,{from:8,to:16}),undefined)
})
test('Gefesselte Figur darf den König nicht preisgeben',()=>{
  const s=board('k3r3/8/8/8/8/8/4R3/4K3')
  assert.equal(command(s,{from:12,to:11}),undefined)
  play(s,'e2e8')
  assert.equal(last(s)?.check,true)
  assert.equal(s.grave.length,1)
})
test('Rochade bewegt beide Figuren, gesperrte Zwischenfelder verhindern sie',()=>{
  const s=board('r3k2r/8/8/8/8/8/8/R3K2R')
  play(s,'e1g1 e8c8')
  assert.equal(at(s,5)?.role,'rook')
  assert.equal(at(s,59)?.role,'rook')
  assert.ok(at(s,59)?.moved)
  assert.equal(algebraic(last(s)!),'0–0–0')
  const t=board('k4r2/8/8/8/8/8/8/R3K2R')
  assert.equal(command(t,{from:4,to:6}),undefined)
  play(t,'e1c1')
})
test('En passant genau einen Zug, keine durch den Schlag geöffnete Schachlinie',()=>{
  const s=classic()
  play(s,'e2e4 a7a6 e4e5 d7d5')
  const t=structuredClone(s)
  play(s,'e5d6')
  assert.equal(at(s,parse('d5')),undefined)
  assert.equal(at(s,parse('d6'))?.side,'ivory')
  assert.equal(s.grave.length,1)
  play(t,'b2b3 b7b6')
  assert.equal(command(t,{from:36,to:43}),undefined)
  const u=board('k7/8/8/r4pPK/8/8/8/8')
  u.passant={sq:45,id:at(u,37)!.id}
  assert.equal(command(u,{from:38,to:45}),undefined)
  const key=new Position(u).key('ivory')
  delete u.passant
  assert.equal(new Position(u).key('ivory'),key)
})
test('Vier Umwandlungen, ausdrückliche Auswahl, Patt und zu wenig Material',()=>{
  const s=board('7k/P7/8/8/8/8/8/K7')
  assert.deepEqual(movesOf(s,at(s,48)!).map(m=>m.promote),['queen','rook','bishop','knight'])
  assert.equal(command(s,{from:48,to:56}),undefined)
  assert.ok(command(s,{from:48,to:56,promote:'knight'}))
  assert.equal(at(s,56)?.role,'knight')
  assert.equal(s.reason,'material')
  const t=board('7k/5K2/8/6Q1/8/8/8/8')
  play(t,'g5g6')
  assert.equal(t.reason,'stalemate')
  assert.equal(t.winner,'draw')
})
test('Dreimalige Stellung und 50-Züge-Remis, Bauernzug setzt Zähler zurück',()=>{
  const s=classic()
  play(s,'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')
  assert.equal(s.reason,'repetition')
  const t=classic();t.quiet=99
  play(t,'b1c3')
  assert.equal(t.reason,'fifty')
  const u=classic();u.quiet=99
  play(u,'a2a3')
  assert.equal(u.quiet,0)
})
test('Letztes Banner · der König kann fallen und eine Armee weiterkämpfen',()=>{
  const s=board('3k3r/3Q4/8/8/8/8/8/4K3','company')
  play(s,'d7d8 h8h7')
  assert.equal(s.phase,'player')
  assert.equal(s.grave[0].role,'king')
  const t=board('3k4/3Q4/8/8/8/8/8/4K3','company')
  play(t,'d7d8')
  assert.equal(t.reason,'annihilation')
  const u=board('8/8/8/8/8/p7/P7/4K3','company')
  play(u,'e1d1')
  assert.equal(u.reason,'blockade')
})
test('Beide Varianten und alle drei Schauplätze beginnen mit denselben 32 Figuren',()=>{
  for(const mode of ['company','custom'] as const)for(let stage=0;stage<3;stage++){
    const s=createBattle({mode,stage,difficulty:'lord',seed:22})
    assert.deepEqual(s.pieces,classic().pieces)
    assert.equal(s.bonus,undefined)
    assert.equal(resolveBonus(s,4),undefined)
    play(s,'e2e4 e7e5')
    assert.equal(s.bonus,undefined)
    assert.equal(s.turn,2)
  }
})
function offered(fen:string,from:string,to:string,kind:Bonus){
  const s=board(fen,'company')
  play(s,from+to)
  assert.notEqual(s.phase,'over')
  s.phase='player'
  s.bonus={kind,actor:at(s,parse(to))!.id}
  return s
}
test('Die Stellung vom 23. Zug · vier Bauern können eine Dame oder einen Turm duellieren',()=>{
  for(const [move,target] of [['f2f3','f6'],['b3b4','c1']]){
    const s=board('5bk1/p4pp1/5q2/8/8/1P6/P4P1P/2r5','company')
    s.turn=23;s.charge.ivory=3
    at(s,parse('f7'))!.ward=true
    s.grave.push({id:51,sq:20,side:'ivory',role:'queen',moved:true})
    play(s,move)
    assert.equal(s.bonus?.kind,'shot')
    assert.ok(bonusTargets(s).includes(parse(target)))
    assert.ok(s.bonus?.options?.includes('recall'))
    assert.deepEqual(bonusTargets(s,'recall'),[parse(move.slice(0,2))])
    if(move==='f2f3')assert.ok(bonusTargets(s,'ward').includes(parse('g2'))===false)
    const frozen=structuredClone(s)
    assert.equal(command(s,{from:8,to:16}),undefined)
    assert.equal(resolveBonus(s,63),undefined)
    assert.deepEqual(s,frozen)
    const e=resolveBonus(s,parse(target))!
    assert.equal(e.length,2)
    assert.equal(s.grave.length,2)
    assert.equal(s.phase,'enemy')
    assert.equal(s.charge.ivory,0)
    assert.equal(resolveBonus(s,parse(target)),undefined)
  }
})
test('Ein normaler Schlag, fremde Deckung, die Reichweite und blockierte Sicht verhindern den Schuss',()=>{
  for(const [fen,to] of [['7k/8/8/3p4/8/3b4/3R4/K7','d3'],['7k/8/8/3p4/3N4/8/3R4/K7','d3'],['3q3k/8/8/8/8/8/3R4/K7','d3']]){
    const s=offered(fen,'d2',to,'shot')
    assert.deepEqual(bonusTargets(s),[])
  }
  const s=offered('7k/8/8/3p4/8/8/3R4/K7','d2','d3','shot')
  at(s,35)!.ward=true
  assert.deepEqual(bonusTargets(s),[])
})
test('Laden und Aufheben sind planbar. Ein Fehlschuss gibt keinen zweiten Versuch.',()=>{
  const s=classic('company')
  play(s,'e2e4 d7d5 b1c3')
  const before=s.rng,army=structuredClone(s.pieces)
  assert.ok(s.bonus?.options?.includes('shot'))
  assert.ok(s.bonus?.options?.includes('ward'))
  resolveBonus(s,null)
  assert.equal(s.charge.ivory,3)
  assert.deepEqual(s.pieces,army)
  assert.equal(s.rng,before)
  const t=classic('company')
  play(t,'e2e4 d7d5 b1c3')
  assert.ok(resolveBonus(t,35,false))
  assert.equal(last(t)!.bonus?.result,'miss')
  assert.equal(t.charge.ivory,0)
  assert.equal(t.phase,'enemy')
  assert.deepEqual(t.pieces,army)
  assert.equal(resolveBonus(t,35),undefined)
})
test('Schild über zwei Felder, ohne König direkt benachbart. Er hält Zug und Schuss stand.',()=>{
  const s=offered('4r2k/8/8/8/8/4NN2/3R4/K7','d2','d3','ward')
  assert.deepEqual(bonusTargets(s),[20,21])
  assert.ok(resolveBonus(s,20))
  assert.equal(command(s,{from:60,to:20}),undefined)
  s.charge.onyx=2
  play(s,'e8e5')
  assert.equal(s.bonus?.kind,'shot')
  assert.deepEqual(bonusTargets(s),[21,19])
  assert.ok(resolveBonus(s,null))
  assert.equal(at(s,20)?.ward,undefined)
  const t=offered('4r2k/8/8/8/8/4NN2/3R4/8','d2','d3','ward')
  assert.deepEqual(bonusTargets(t),[20])
})
test('Einmaliges Aufgebot auch ohne Ladung, genau auf dem frei gewordenen Feld',()=>{
  const s=board('4qr1k/8/8/8/8/8/3R4/K7','company')
  s.charge.ivory=0
  s.grave.push({side:'ivory',role:'pawn',id:55,sq:25,moved:true})
  play(s,'d2d3')
  assert.equal(s.bonus?.kind,'recall')
  assert.deepEqual(bonusTargets(s),[11])
  assert.equal(resolveBonus(s,12),undefined)
  assert.equal(resolveBonus(s,11)?.[0].kind,'summon')
  assert.equal(unit(s,55)?.sq,11)
  assert.equal(unit(s,55)?.role,'knight')
  assert.equal(s.recalled.ivory,true)
  assert.equal(s.grave.length,0)
  assert.equal(s.charge.ivory,1)
})
test('Duell · ein Wurf, drei Ausgänge, nie zwei Opfer. Präzision setzt das Risiko herab.',()=>{
  const tally={hit:0,block:0,counter:0}
  const used=new Set<number>()
  const ref=offered('7k/8/3q4/8/8/8/3R4/K7','d2','d3','shot')
  for(let i=1;i<1800&&used.size<100;i++){
    const s=structuredClone(ref)
    s.rng=Math.imul(i,78431)>>>0
    const r=1+Math.floor(random({...s})*100)
    if(used.has(r))continue
    used.add(r)
    const precise=structuredClone(s)
    const events=resolveBonus(s,43,true,false)!
    const row=last(s)!.bonus!
    assert.equal(row.chance,40)
    assert.equal(row.roll,r)
    assert.equal(s.grave.length,row.result==='block'?0:1)
    assert.equal(events.filter(e=>e.kind==='damage').length,s.grave.length)
    if(row.result==='counter')assert.equal(s.grave[0].side,'ivory')
    assert.notEqual(row.result,'miss')
    tally[row.result as keyof typeof tally]++
    resolveBonus(precise,43,true,true)
    assert.equal(last(precise)!.bonus?.roll,r)
    assert.equal(last(precise)!.bonus?.chance,50)
  }
  assert.deepEqual(tally,{hit:40,block:15,counter:45})
})

test('Tödlicher Konter gegen das letzte eigene Banner beendet die Partie sofort',()=>{
  const s=offered('8/8/3q4/8/8/8/3R4/8','d2','d3','shot')
  s.rng=714753
  const result=resolveBonus(s,parse('d6'))
  assert.deepEqual(result?.map(e=>e.kind),['cast','clash','damage'])
  assert.equal(last(s)?.bonus?.result,'counter')
  assert.equal(s.phase,'over')
  assert.equal(s.winner,'onyx')
  assert.equal(s.reason,'annihilation')
  assert.equal(command(s,{from:parse('d6'),to:parse('a6')}),undefined)
})
test('Abwehr, Konter und Kopftreffer werden mit derselben Zahl ausgetragen',()=>{
  const start=classic('company',11522)
  play(start,'e2e4 d7d5 b1c3')
  const head=structuredClone(start)
  assert.deepEqual(resolveBonus(start,35)?.map(e=>e.kind),['cast','clash'])
  assert.equal(last(start)?.bonus?.result,'block')
  assert.equal(start.pieces.length,32)
  assert.equal(start.charge.ivory,0)
  assert.equal(last(start)?.bonus?.roll,70)
  assert.ok(resolveBonus(head,35,true,true))
  assert.equal(last(head)?.bonus?.result,'hit')
  assert.equal(last(head)?.bonus?.chance,75)
  assert.equal(last(head)?.bonus?.roll,70)
  assert.equal(start.rng,head.rng)
})
test('Aufgebot zählt vor dem Zug, einmal pro Seite. Es kann auch nach einem Schlag kommen.',()=>{
  const s=board('5q1k/8/8/8/8/3r4/3R4/K7','company')
  s.grave.push({id:44,role:'queen',side:'ivory',sq:32,moved:true})
  s.charge.ivory=3
  play(s,'d2d3')
  assert.ok(!s.bonus?.options?.includes('shot'))
  assert.ok(resolveBonus(s,11,true,false,'recall'))
  assert.equal(s.charge.ivory,3)
  assert.equal(at(s,11)?.id,44)
  play(s,'f8f7')
  assert.ok(!s.bonus)
  s.grave.push({id:45,role:'bishop',side:'ivory',sq:32,moved:true})
  play(s,'d3d4')
  assert.ok(!s.bonus?.options?.includes('recall'))
})

for(const mode of ['company','custom'] as const){
  test(mode+' · nur bei einer Rochade darf der König zwei Felder ziehen, immer mit Turm',()=>{
    for(const side of ['ivory','onyx'] as const)for(const long of [true,false]){
      const s=board('r3k2r/8/8/8/8/8/8/R3K2R',mode)
      const row=side==='ivory'?'1':'8'
      s.phase=side==='ivory'?'player':'enemy'
      const from=parse('e'+row),to=parse((long?'c':'g')+row)
      const corner=parse((long?'a':'h')+row),dest=parse((long?'d':'f')+row)
      const king=at(s,from)!,rook=at(s,corner)!
      const pos=new Position(s)
      const m=pos.moves(side,king.id).find(m=>m.to===to)!
      assert.deepEqual(m.castle,{rook:rook.id,to:dest})
      const before=pos.key(side),undo=pos.make(m)
      assert.equal(pos.cells[dest]?.id,rook.id)
      pos.undo(m,undo)
      assert.equal(pos.key(side),before)
      const events=command(s,{from,to})
      assert.ok(events)
      assert.deepEqual(last(s)!.move.castle,m.castle)
      for(const [id,sq] of [[king.id,to],[rook.id,dest]]){
        assert.equal(unit(s,id)?.sq,sq)
        assert.equal(unit(s,id)?.moved,true)
      }
      assert.equal(at(s,corner),undefined)
      assert.equal(at(s,from),undefined)
    }
  })
  test(mode+' · Dame auf b1, verlorene Rechte oder Angriff verhindern die lange Rochade',()=>{
    for(const fen of ['4k3/8/8/8/8/8/8/RQ2K3','4k3/8/8/8/8/8/8/4K3','k1r5/8/8/8/8/8/8/R3K3',
        'k2r4/8/8/8/8/8/8/R3K3','k3r3/8/8/8/8/8/8/R3K3']){
      const s=board(fen,mode)
      const before=structuredClone(s)
      assert.equal(command(s,{from:4,to:2}),undefined)
      assert.deepEqual(s,before)
    }
    for(const sq of [0,4]){
      const s=board('4k3/8/8/8/8/8/8/R3K3',mode)
      at(s,sq)!.moved=true
      assert.equal(command(s,{from:4,to:2}),undefined)
    }
    // An attack on b1 alone is harmless. The king never crosses it.
    play(board('1r2k3/8/8/8/8/8/8/R3K3',mode),'e1c1')
    const queen=board('4k3/8/8/8/8/8/8/R2QK3',mode)
    play(queen,'d1b1')
    assert.equal(at(queen,0)?.role,'rook')
    assert.equal(at(queen,1)?.role,'queen')
    assert.equal(last(queen)?.move.castle,undefined)
  })
}
