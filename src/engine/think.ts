import {chooseMove} from './opponent'
import type {State} from './model'
self.onmessage=({data}:MessageEvent<State>)=>self.postMessage(chooseMove(data))
