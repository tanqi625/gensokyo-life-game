import test from 'node:test'
import assert from 'node:assert/strict'
import {fetchModels,testConnection} from '../src/ai.js'
import worker from '../worker.js'

const config={base:'https://example.org/v1/',key:'mock-key',model:'demo'}
test('models use configured endpoint and return sorted unique identifiers',async t=>{
  const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({data:[{id:'z'},{id:'a'},{id:'a'},{}]}))
  assert.deepEqual(await fetchModels(config),['a','z'])
  const [url,opts]=mock.mock.calls[0].arguments
  assert.equal(url.href,'https://example.org/v1/models')
  assert.equal(opts.method,'GET')
  assert.equal(opts.headers.Authorization,'Bearer mock-key')
  assert.equal(opts.redirect,'error')
})
test('connection test sends only the probe and requires a nonempty reply',async t=>{
  const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:'OK'}}]}))
  await testConnection(config)
  const [url,opts]=mock.mock.calls[0].arguments
  assert.equal(url.href,'https://example.org/v1/chat/completions')
  assert.deepEqual(JSON.parse(opts.body),{model:'demo',stream:true,messages:[{role:'user',content:'只回复 OK'}]})
  mock.mock.mockImplementation(async()=>Response.json({choices:[]}))
  await assert.rejects(testConnection(config),/未返回/)
})
test('invalid connection settings never send credentials and provider errors are not echoed',async t=>{
  const mock=t.mock.method(globalThis,'fetch',async()=>new Response('mock-key',{status:401}))
  await assert.rejects(fetchModels({...config,key:''}),/密钥/)
  await assert.rejects(fetchModels({...config,base:'http://example.org'}),/HTTPS/)
  await assert.rejects(testConnection({...config,model:''}),/模型/)
  assert.equal(mock.mock.calls.length,0)
  await assert.rejects(fetchModels(config),e=>e.message.includes('401')&&!e.message.includes(config.key))
})
test('worker serves static assets for every path without forwarding upstream',async t=>{
  const calls=[]
  const env={ASSETS:{fetch:req=>{calls.push(req.url);return new Response('asset')}}}
  const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({data:[]}))
  assert.equal(await (await worker.fetch(new Request('https://game.example/'),env)).text(),'asset')
  assert.equal(await (await worker.fetch(new Request('https://game.example/v1/models'),env)).text(),'asset')
  assert.equal(calls.length,2)
  assert.equal(mock.mock.calls.length,0)
})
