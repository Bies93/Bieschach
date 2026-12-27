import test from 'node:test'
import assert from 'node:assert/strict'
import {asset} from '../src/assets'

test('Einzeldatei · lokale Modelle werden verlustfrei gelesen und nur einmal entpackt',async()=>{
  const bytes=new Uint8Array(24513)
  for(let i=0;i<bytes.length;i++)bytes[i]=(i*i+i*29+(i>>2))&255
  const path='models/test.kfa'
  const cache={[path]:'data:application/octet-stream;base64,'+Buffer.from(bytes).toString('base64')}
  Object.assign(globalThis,{window:{KOENIGSFALL:cache}})
  const key=asset(path)
  try {
    assert.match(key,/^blob:/)
    assert.equal(asset('./'+path),key)
    assert.equal(asset('/'+path),key)
    assert.deepEqual(new Uint8Array(await (await fetch(key)).arrayBuffer()),bytes)
    assert.equal(Object.keys(cache).length,0)
    assert.equal(asset('art/pass.webp'),'./art/pass.webp')
  }finally{URL.revokeObjectURL(key);Reflect.deleteProperty(globalThis,'window')}
})
