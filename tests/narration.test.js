import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,cast,readGame,turn} from '../src/game.js'
import {plan} from '../src/daily.js'
import {job} from '../src/visits.js'
import {ask} from '../src/ai.js'
import {interaction,parsePreset,emptyNarration} from '../src/narration.js'

const start=()=>newGame({name:'旅人',age:20,gender:'女',home:0})
const school=()=>({...start(),room:false,spot:'寺子屋',minutes:485})
const id=cast.findIndex(c=>c[0]==='上白泽慧音')
const config={base:'https://example.org/v1',key:'test',model:'local'}
const preset=()=>parsePreset(JSON.stringify({
  reverse_proxy:'https://invalid.example',model:'wrong',extensions:{code:'untrusted'},
  prompts:[{identifier:'one',content:'{{char}}和{{user}}'},{identifier:'two',role:'user',content:'{{scenario}}'},
    {identifier:'unused',content:'unused'},{identifier:'chatHistory',marker:true}],
  prompt_order:[{character_id:100001,order:[{identifier:'two'},{identifier:'chatHistory'},{identifier:'unused',enabled:false},{identifier:'one'}]},
    {character_id:1,order:[{identifier:'unused'}]}]
}),'order.json')

test('preset text follows active order, keeps endpoint and model, expands character and player',async t=>{
  const narration={guide:'简短',...preset()}
  assert.equal(narration.blocks.length,2)
  assert.doesNotMatch(JSON.stringify(narration),/invalid.example|untrusted|unused/)
  const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:'多谢。'}}]}))
  const s=school(),action={kind:'gift',id,item:'粗茶'}
  const scene=interaction(s,action,plan(s,action))
  const reply=await ask(config,s,id,scene.text,undefined,{kind:action.kind,narration})
  const [url,opts]=mock.mock.calls[0].arguments
  assert.equal(url.href,'https://example.org/v1/chat/completions')
  const {messages,model}=JSON.parse(opts.body)
  assert.equal(model,'local')
  assert.equal(messages[0].role,'user')
  assert.match(messages[0].content,/寺子屋/)
  assert.match(messages[1].content,/好感度/)
  assert.equal(messages[2].content,'上白泽慧音和旅人')
  assert.match(messages[1].content,/导入预设为准.*[\s\S]*简短/)
  assert.doesNotMatch(opts.body,/自然的中文写这一刻|可带简短动作|只写简短/)
  assert.equal(messages.length,4)
  assert.equal(messages[3].role,'user')
  assert.match(messages.at(-1).content,/赠送粗茶/)
  const next=readGame(turn(s,{...action,text:scene.text},reply))
  assert.match(next.log.at(-1),/上白泽慧音：多谢。/)
  assert.match(next.people[id].notes.at(-1),/赠送粗茶/)
  assert.equal(next.bag.粗茶,2)
  assert.equal(next.minutes,495)
  assert.doesNotMatch(JSON.stringify(next),/order.json|简短/)
})

test('invalid files and empty presets rejected, disabled text stays local',async t=>{
  for(const raw of ['{','{}','{"prompts":[{"identifier":"x","enabled":false,"content":"x"}]}'])assert.throws(()=>parsePreset(raw,'a'))
  const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:' '}}]}))
  await assert.rejects(ask(config,school(),id,'你好',undefined,{narration:{...emptyNarration(),...preset(),enabled:false}}),/未返回/)
  assert.doesNotMatch(mock.mock.calls[0].arguments[1].body,/上白泽慧音和旅人/)
})

test('only interactions request speech and the issuer or companion takes priority',()=>{
  const home=start()
  for(const kind of ['rest','clean','leave','sleep'])assert.equal(interaction(home,{kind},plan(home,{kind})),null)
  const s=school()
  for(const action of [{kind:'help',id},{kind:'clean',id},{kind:'serveTea',id,item:'粗茶'}]){
    const scene=interaction(s,action,plan(s,action))
    assert.equal(scene.id,id)
    assert.ok(scene.text)
  }
  const street=turn(home,{kind:'leave'})
  const action={kind:'accept',id}
  const scene=interaction(street,action,plan(street,action))
  assert.equal(scene.id,job(street).id)
  const next=turn(street,{...action,speaker:scene.id,text:scene.text},'麻烦你了。')
  assert.match(next.people[scene.id].notes.at(-1),/麻烦你了/)
  assert.equal(interaction({...street,partner:0},{kind:'farewell',id},{}).id,0)
})
