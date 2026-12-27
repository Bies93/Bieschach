import {readBattle} from './archive'
import type {State} from './engine/model'

// A legal game from the opening up to 12. g4. Replaying the inputs gives
// the same hidden roll on every visit, so changing one choice is meaningful.
// Neither the position nor a winning line is prescribed in the interface.
export function examplePosition():State {
  const s=readBattle({
    config:{seed:352356188,difficulty:'squire',mode:'company',stage:2},
    moves:[
      {from:12,to:28},{from:51,to:43},
      {from:3,to:12,target:null,kind:'ward'},{from:52,to:44,target:28,kind:'shot',hit:true},
      {from:12,to:39},{from:57,to:40},
      {from:8,to:40},{from:49,to:40,target:49,kind:'recall'},
      {from:11,to:27,target:null,kind:'shot'},{from:49,to:9},
      {from:2,to:9,target:null,kind:'ward'},{from:62,to:45,target:39,kind:'shot',hit:false},
      {from:39,to:36,target:null,kind:'shot'},{from:43,to:36},
      {from:27,to:36,target:null,kind:'recall'},{from:40,to:32},
      {from:5,to:26,target:null,kind:'recall'},{from:50,to:42,target:26,kind:'shot',hit:false},
      {from:9,to:45,target:null,kind:'recall'},{from:59,to:45},
      {from:0,to:32,target:null,kind:'recall'},{from:54,to:38},
      {from:14,to:30}
    ]
  })
  s.example=true
  return s
}
