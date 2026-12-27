import {chooseBonus,chooseMove} from '../src/engine/opponent'
import {command,createBattle,resolveBonus} from '../src/engine/battle'
import {sideToMove,type Difficulty} from '../src/engine/model'
import assert from 'node:assert/strict'

const n=Number(process.env.SAMPLES??12),cap=process.env.NODES?Number(process.env.NODES):undefined
const count:Record<string,number>={},wins:Record<string,number>={}
const plies:number[]=[],outcomes:Record<string,number>={},runes:Record<string,number>={}
let skipped=0
const level=(process.env.LEVEL??'squire') as Difficulty
for(let seed=1;seed<=n;seed++){
  const s=createBattle({mode:'company',difficulty:level,seed:Math.imul(seed,839719)>>>0,stage:0})
  while(s.phase!=='over'&&s.history.length<600){
    const who=sideToMove(s)
    const m=chooseMove(s,cap)
    assert.ok(m)
    assert.ok(command(s,m))
    const sign=s.history.at(-1)?.twist?.kind
    if(sign)runes[sign]=(runes[sign]??0)+1
    if(s.bonus){
      const b=chooseBonus(s)
      const k=who+'.'+b.kind
      if(b.target===null)skipped++
      else count[k]=(count[k]??0)+1
      assert.ok(resolveBonus(s,b.target,b.hit,b.head,b.kind))
      const outcome=s.history.at(-1)?.bonus?.result
      if(outcome)outcomes[outcome]=(outcomes[outcome]??0)+1
    }
    const coords=s.pieces.map(p=>p.sq)
    assert.equal(new Set(coords).size,coords.length)
    assert.equal(s.pieces.length+s.grave.length,32)
  }
  assert.equal(s.phase,'over','No result at '+s.config.seed)
  plies.push(s.history.length)
  const result=s.winner+'.'+s.reason
  wins[result]=(wins[result]??0)+1
  if(process.env.DETAIL)console.log(seed,s.history.length,result,s.pieces.map(p=>p.side[0]+p.role[0]).join(' '))
}
plies.sort((a,b)=>a-b)
console.log({level,cap,wins,count,skipped,outcomes,runes,min:plies[0],max:plies.at(-1),median:plies[Math.floor(n/2)],bonusRate:Object.values(count).reduce((a,b)=>a+b,0)/plies.reduce((a,b)=>a+b,0)})
