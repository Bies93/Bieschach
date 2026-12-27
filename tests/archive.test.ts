import test from 'node:test'
import assert from 'node:assert/strict'
import {Library,type Progress} from '../src/store'
import {pack,unpack,serialize,readBattle,limit} from '../src/archive'
import {createBattle,command,resolveBonus,bonusTargets} from '../src/engine/battle'
import {allMoves} from '../src/engine/chess'
import {sideToMove} from '../src/engine/model'

function memory(){
  const data=new Map<string,string>()
  return {data,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)}}
}
const build=(seed=1)=>createBattle({mode:'company',difficulty:'lord',stage:2,seed})
function example(){
  const s=build()
  for(const [from,to] of [[12,28],[51,35],[1,18]])command(s,{from,to})
  assert.equal(s.bonus?.kind,'shot')
  return s
}
const career=():Progress=>({wins:2,kills:24,record:13,saveDate:Date.now(),state:example()})
test('Partie mit offenem Bonus bleibt inklusive Zufallszustand erhalten',()=>{
  const p=career()
  const file=pack(p),xs=unpack(file)
  assert.deepEqual(xs,p)
  assert.ok(!file.includes('rng')&&!file.includes('pieces')&&!file.includes('options'))
  assert.deepEqual(bonusTargets(p.state!),bonusTargets(xs.state!))
  const s=xs.state!
  assert.ok(resolveBonus(s,35))
  assert.equal(s.phase,'enemy')
  assert.deepEqual(unpack(pack(xs)),xs)
})
test('Chronik ist deterministisch in allen Phasen und nach Wiederaufnahme des Gegners',()=>{
  let moves=0
  for(let seed=2;seed<=5;seed++){
    const s=build(seed*52871)
    const p={...career(),state:s}
    for(let i=0;i<127&&s.phase!=='over';i++){
      const legal=allMoves(s,sideToMove(s))
      const m=legal[(i*3781+seed*3)%legal.length]
      command(s,m);moves++
      if(s.bonus){
        assert.deepEqual(unpack(pack(p)),p)
        resolveBonus(s,i%5?bonusTargets(s)[0]:null,i%4!==0)
      }
      if(i%11===2&&s.phase!=='over')assert.deepEqual(unpack(pack(p)),p)
    }
  }
  assert.ok(moves>200)
})
test('Fremde, alte oder manipulierte Sicherungen können keine Stellungen einschleusen',()=>{
  const raw=pack(career()),data=JSON.parse(raw),saved=data.progress.state
  for(const val of ['{','{}',' '.repeat(limit+1),raw.replace('"format":3','"format":1'),raw.replace('company','trial'),raw.replace('company','duel'),raw.replace('company','assault'),raw.replace('company','campaign')])assert.throws(()=>unpack(val))
  const corrupt=(moves:unknown[])=>assert.throws(()=>readBattle({...saved,moves}))
  corrupt([{from:4,to:28}])
  corrupt([{from:12,to:28,hit:false}])
  corrupt([{from:12,to:28,target:63}])
  corrupt([{from:12,to:28,promote:'rook'}])
  corrupt([...saved.moves,{from:52,to:36}])
  corrupt([saved.moves[0],saved.moves[1],{...saved.moves[2],target:63,hit:true}])
  corrupt([{from:-1,to:0}])
  corrupt(Array(16385).fill({from:0,to:1}))
  Object.assign(saved,{log:['<script>'],winner:'onyx',pieces:[],rng:142,bonus:{kind:'recall'}})
  const restored=unpack(JSON.stringify(data))
  assert.equal(restored.state?.pieces.length,32)
  assert.equal(restored.state?.bonus?.kind,'shot')
  assert.equal(restored.state?.winner,undefined)
  assert.ok(!pack(restored).includes('<'))
})
test('Lokale Sicherung, Import und Wiederherstellung speichern nur validierte Züge',()=>{
  const db=memory(),lib=new Library(db)
  lib.save(build())
  lib.options.emblems=false;lib.write()
  lib.restore(career())
  const read=new Library(db)
  assert.equal(read.progress.state?.bonus?.kind,'shot')
  assert.equal(read.options.emblems,false)
  assert.equal(read.beforeImport?.state?.history.length,0)
  read.restore(read.beforeImport!)
  assert.equal(read.progress.state?.history.length,0)
  db.setItem('koenigsfall.3.victories','{')
  const recovered=new Library(db)
  assert.ok(recovered.recovered)
  assert.equal(recovered.progress.state?.history.length,3)
})
test('Alte Speicherplätze bleiben erhalten, die neue Version übernimmt Punkte und Grafik',()=>{
  const db=memory(),data=JSON.stringify({...career(),state:{config:{mode:'campaign'}}})
  db.setItem('koenigsfall.1.victories',data)
  db.setItem('koenigsfall.1.options',JSON.stringify({quality:'high',camera:true,help:true,safety:true,voices:-1}))
  const l=new Library(db)
  assert.ok(l.olderGame)
  assert.equal(l.progress.wins,2)
  assert.equal(l.progress.state,undefined)
  assert.equal(l.options.quality,'high')
  assert.equal(l.options.camera,true)
  assert.equal('help' in l.options,false)
  assert.equal(l.options.voices,.81)
  l.save(build())
  assert.equal(db.getItem('koenigsfall.1.victories'),data)
  assert.deepEqual(JSON.parse(db.getItem('koenigsfall.3.victories')!),JSON.parse(JSON.stringify(serialize(l.progress))))
})
test('Gesperrter Speicher ist kein Hindernis für eine Partie oder den Export',()=>{
  const locked=()=>{throw Error('locked')}
  const bank=new Library({getItem:locked,setItem:locked})
  bank.save(example())
  assert.equal(bank.persistent,false)
  assert.deepEqual(unpack(pack(bank.progress)),bank.progress)
})

test('Lokaler Spielstand 0.2.1 mit offenem Schuss lässt sich übernehmen, ändern und erneut laden',()=>{
  const db=memory()
  const moves=[{from:12,to:28},{from:51,to:35},{from:1,to:18}]
  const old={version:2,wins:7,kills:22,record:14,state:{config:build().config,moves}}
  const raw=JSON.stringify(old)
  db.setItem('koenigsfall.2.victories',raw)
  db.setItem('koenigsfall.2.options',JSON.stringify({music:.21,subtitles:false}))
  const lib=new Library(db)
  assert.equal(lib.recovered,false)
  assert.equal(lib.options.music,.21)
  assert.equal(lib.progress.wins,7)
  const s=lib.progress.state!
  assert.equal(s.bonus?.kind,'shot')
  assert.deepEqual(s.legacy,{count:3,open:true})
  assert.deepEqual(unpack(pack(lib.progress)),lib.progress)
  const target=bonusTargets(s,'ward')[0]
  assert.ok(resolveBonus(s,target,true,false,'ward'))
  assert.equal(s.history[2].bonus?.kind,'ward')
  lib.save(s)
  assert.deepEqual(new Library(db).progress.state,s)
  assert.equal(db.getItem('koenigsfall.2.victories'),raw)
  assert.equal(JSON.parse(db.getItem('koenigsfall.3.victories')!).version,3)
  const closed=structuredClone(old)
  Object.assign(closed.state.moves[2],{target:35,hit:true})
  const past=unpack(JSON.stringify({game:'Koenigsfall',format:2,progress:closed}))
  assert.equal(past.state?.pieces.length,31)
  assert.equal(past.state?.history.at(-1)?.bonus?.legacy,true)
  assert.deepEqual(past.state?.legacy,{count:3,open:false})
  assert.deepEqual(unpack(pack(past)),past)
})
test('Ein versuchter Schuss bleibt nach dem Laden ein Konter. Die Sicherung enthält keine frei wählbaren Würfe.',()=>{
  const p=career(),s=p.state=build(15240)
  for(const [from,to] of [[12,28],[51,35],[1,18]])assert.ok(command(s,{from,to}))
  assert.ok(resolveBonus(s,35,true,true))
  assert.equal(s.history[2].bonus?.result,'counter')
  const file=pack(p)
  assert.ok(!file.includes('"roll"')&&!file.includes('"result"')&&!file.includes('"rng"'))
  assert.deepEqual(unpack(file),p)
  const data=JSON.parse(file)
  Object.assign(data.progress.state.moves[2],{roll:1,result:'hit',rng:1})
  assert.deepEqual(unpack(JSON.stringify(data)),p)
})

test('Die Beispielstellung erlaubt drei verschiedene Duellausgänge und berührt keinen Spielstand',async()=>{
  const {examplePosition}=await import('../src/example')
  const db=memory(),lib=new Library(db)
  lib.save(example())
  const before=structuredClone(db.data),progress=structuredClone(lib.progress)
  const outcomes=new Set()
  for(const target of [45,44,38]){
    const s=examplePosition()
    assert.equal(s.turn,12)
    assert.deepEqual(s.bonus?.options,['shot','ward','recall'])
    assert.deepEqual(bonusTargets(s,'shot'),[45,44,38])
    assert.deepEqual(bonusTargets(s,'recall'),[14])
    assert.equal(s.rune?.kind,'turncoat')
    assert.ok(resolveBonus(s,target))
    outcomes.add(s.history.at(-1)?.bonus?.result)
    lib.save(s)
    lib.finish({...s,phase:'over',winner:'ivory'})
    assert.deepEqual(lib.progress,progress)
    assert.deepEqual(db.data,before)
  }
  assert.deepEqual(outcomes,new Set(['hit','counter','block']))
})

test('Kampfsequenzen starten auch mit alten Einstellungen und bleiben abschaltbar',()=>{
  const db=memory()
  assert.equal(new Library(db).options.camera,true)
  db.setItem('koenigsfall.3.options',JSON.stringify({camera:false,speed:1.55}))
  const l=new Library(db)
  assert.equal(l.options.camera,true)
  assert.equal(l.options.speed,1.55)
  l.options.camera=false
  l.write()
  assert.equal(new Library(db).options.camera,false)
})
