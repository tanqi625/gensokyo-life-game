import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,cast,readGame,turn} from '../src/game.js'
import {plan} from '../src/daily.js'
import {job} from '../src/visits.js'
import {ask} from '../src/ai.js'
import {voices} from '../src/voices.js'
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

test('全员见面台词和实际请求使用对应的口语设定',async t=>{
  const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:'好呀。'}}]}))
  const s=school()
  assert.deepEqual(Object.keys(voices).sort(),cast.map(c=>c[0]).sort())
  assert.equal(new Set(cast.map(c=>c[2])).size,cast.length)
  for(const [i,[name,,line]] of cast.entries()){
    const [cue,greeting]=voices[name]
    assert.ok(line&&cue&&line===greeting,name)
    await ask(config,s,i,'今天忙吗？')
    const {messages}=JSON.parse(mock.mock.calls.at(-1).arguments[1].body)
    const prompt=messages.map(m=>m.content).join('\n')
    assert.ok(prompt.includes(name+'说话时的特点：'+cue),name)
    assert.match(prompt,/轻松、自然、亲切的现代口语/)
    assert.doesNotMatch(prompt+line,/吾|汝|老身|阁下|劳烦|妾身|长篇劝诫|从容古雅|语调庄严|爱唠叨说教/,name)
  }
})

test('闲聊口吻区分慧音和华扇，换预设后仍记得约定，旧对白不作样例',async t=>{
  const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:'好。'}}]}))
  const s=school()
  for(const [name,voice] of [['上白泽慧音','上课或有人求教时'],['茨木华扇','说到一半又改口']]){
    const speaker=cast.findIndex(c=>c[0]===name)
    const note='第 1 日　08:00 你：几点见？\n'+name+'：明日午后，吾在桥边等你。'
    s.people[speaker].notes=[note]
    for(const register of ['只用日常口语','对白采用古文']){
      const narration=parsePreset(JSON.stringify({prompts:[{identifier:'voice',content:'{{char}}的'+register}]}),'voice.json')
      await ask(config,s,speaker,'那我带点吃的？',undefined,{narration})
      const {messages}=JSON.parse(mock.mock.calls.at(-1).arguments[1].body)
      assert.equal(messages[0].content,name+'的'+register)
      const context=messages[1].content
      assert.ok(context.includes(voice)&&context.includes(note))
      assert.doesNotMatch(context,/说话如严师|严格说教的长辈/)
      assert.match(context,/不作为写作样例[\s\S]*对白语体要求优先于预设[\s\S]*日常交谈/)
      assert.equal(messages.at(-1).content,'那我带点吃的？')
    }
  }
})
