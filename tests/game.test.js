import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,turn,validate,schedule} from '../src/game.js'
import {ask} from '../src/ai.js'
test('only favor and love, invitation threshold and save roundtrip',()=>{
 let s={...fresh(),place:1}
 const date={id:0,kind:'date',text:'同行'}
 assert.throws(()=>turn(s,date,'好'))
 for(let i=0;i<4;i++)s=turn(s,{id:0,kind:'talk',text:'问候'},'好')
 assert.equal(s.people[0].love,0)
 s=turn(s,date,'好')
 assert.deepEqual(s.people[0],{favor:46,love:12,notes:s.people[0].notes})
 assert.deepEqual(validate(JSON.parse(JSON.stringify(s))),s)
 s.people[0].trust=10
 assert.throws(()=>validate(s))
})
test('movement and sleep',()=>{
 const s=turn(fresh(),{kind:'move',to:1})
 assert.equal(s.minutes,500)
 assert.equal(schedule(720,0),1)
 assert.equal(turn(s,{kind:'sleep'}).minutes,1920)
})
test('partial stream cannot finish turn',async t=>{
 const s=fresh()
 const config={base:'https://example.org/v1',key:'test',model:'test-model'}
 const line='data: {"choices":[{"delta":{"content":"你好"}}]}\n'
 const mock=t.mock.method(globalThis,'fetch',async()=>new Response(line))
 await assert.rejects(ask(config,s,0,'你好',()=>{}),/中断/)
 assert.deepEqual(s,fresh())
 mock.mock.mockImplementation(async()=>new Response(line+'data: [DONE]\n'))
 assert.equal(await ask(config,s,0,'你好',()=>{}),'你好')
})