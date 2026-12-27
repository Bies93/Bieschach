import {chooseBonus,chooseMove} from '../src/engine/opponent'
import {command,createBattle,resolveBonus} from '../src/engine/battle'
import {file,material,rank,sideToMove,unit,value,type Difficulty,type Move,type State} from '../src/engine/model'
import {available,bonusTargets,reserveGap} from '../src/engine/tactics'
import {Position} from '../src/engine/chess'
import assert from 'node:assert/strict'

// Optional experiment with a simple player that only sees the immediate
// reward and occasionally notices threats. This is never used by the game.
// SKILL=.49 LEVEL=squire SAMPLES=48. Set ACTIONS=off for the control group.
const learning=process.env.SKILL!==undefined
const skill=Number(process.env.SKILL??.49),gestures=process.env.ACTIONS!=='off'
let learnerSeed=0
const trial=()=>{
  learnerSeed=(Math.imul(learnerSeed,1664525)+1013904223)>>>0
  return learnerSeed/4294967296
}
function learner(s:State){
  const pos=new Position(s)
  let max=-Infinity,best:Move|undefined
  for(const m of pos.moves('ivory')){
    const actor=pos.cells[m.from]!,target=m.capture?unit(s,m.capture):null
    const prize=(target?value[target.role]:0)+(m.promote?7:0)+(m.castle?1:0)+(gestures&&s.rune?.sq===m.to?3:0)
    const escape=pos.attacked(m.from,'onyx')&&!pos.attacked(m.from,'ivory')?value[actor.role]*.6:0
    const back=pos.make(m)
    const exposure=pos.attacked(m.to,'onyx')?value[actor.role]*(pos.attacked(m.to,'ivory')?.71:.99):0
    pos.undo(m,back)
    const central=(7-Math.abs(file(m.to)-3.5)-Math.abs(rank(m.to)-3.5))*.054
    const score=prize+(skill>trial()?escape-exposure:0)+(actor.role==='pawn'?.1:0)+central+trial()*.85
    if(score>max){max=score;best=m}
  }
  return best
}

const n=Number(process.env.SAMPLES??12),cap=process.env.NODES?Number(process.env.NODES):undefined
const count:Record<string,number>={},wins:Record<string,number>={}
const plies:number[]=[],outcomes:Record<string,number>={},runes:Record<string,number>={}
let skipped=0,behind=0,recovered=0
const level=(process.env.LEVEL??'squire') as Difficulty
for(let seed=1;seed<=n;seed++){
  learnerSeed=seed*19923
  let trailed=false
  const s=createBattle({mode:'company',difficulty:level,seed:Math.imul(seed,learning?0x9e3779b9:839719)>>>0,stage:0})
  while(s.phase!=='over'&&s.history.length<600){
    const who=sideToMove(s)
    if(who==='ivory'&&material(s,'onyx')-material(s,'ivory')>=reserveGap)trailed=true
    const amateur=learning&&who==='ivory'
    const m=amateur?learner(s):chooseMove(s,cap)
    assert.ok(m)
    assert.ok(command(s,m))
    const sign=s.history.at(-1)?.twist?.kind
    if(sign)runes[sign]=(runes[sign]??0)+1
    if(s.bonus){
      const b=chooseBonus(s)
      if(amateur){
        b.hit=trial()<=.90;b.head=trial()<.22
        if(!gestures)b.target=null
        else if(available(s).includes('recall')){
          b.kind='recall'
          b.target=bonusTargets(s,'recall')[0]
        }
      }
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
  if(trailed){behind++;if(s.winner==='ivory')recovered++}
  plies.push(s.history.length)
  const result=s.winner+'.'+s.reason
  wins[result]=(wins[result]??0)+1
  if(process.env.DETAIL)console.log(seed,s.history.length,result,s.pieces.map(p=>p.side[0]+p.role[0]).join(' '))
}
plies.sort((a,b)=>a-b)
console.log({level,cap,...learning&&{skill,gestures},wins,behind,recovered,count,skipped,outcomes,runes,min:plies[0],max:plies.at(-1),median:plies[Math.floor(n/2)],bonusRate:Object.values(count).reduce((a,b)=>a+b,0)/plies.reduce((a,b)=>a+b,0)})
