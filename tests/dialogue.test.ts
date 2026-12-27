import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {response} from '../src/effects/speech'
import {dialogue} from '../src/effects/dialogue'
import {createBattle} from '../src/engine/battle'
import {command} from '../src/engine/battle'
const battle=()=>createBattle({mode:'custom',stage:0,difficulty:'knight',seed:714753})
test('German dialogue has non-overlapping cuts and ships in the offline audio bank',()=>{
  let end=-.25
  const lines=Object.values(dialogue)
  for(const [actor,start,duration,words] of lines){
    assert(['ivory','onyx'].includes(actor))
    assert(start>=end+.244)
    assert(duration>1)
    assert(words.length>4)
    end=start+duration
  }
  assert.equal(lines.length,23)
  assert.ok(readFileSync('public/audio/stimmen.mp3').byteLength>=Math.round(end*112000/8))
})
test('Schach wird nur in der klassischen Partie angesagt',()=>{
  const s=battle()
  command(s,{from:13,to:21});command(s,{from:52,to:36});command(s,{from:12,to:20})
  const e=command(s,{from:59,to:31})!
  assert.equal(response(s,e,true),'onyxCheck')
  s.config.mode='company'
  assert.equal(response(s,e,true),undefined)
})
