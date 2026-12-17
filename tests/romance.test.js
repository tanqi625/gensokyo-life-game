import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,readGame,turn,cast} from '../src/game.js'
import {plan,actions} from '../src/daily.js'
import {relationship} from '../src/romance.js'
import {ask} from '../src/ai.js'

const home=()=>newGame({name:'旅人',age:22,gender:'女',home:1})
const shrine=()=>turn({...home(),minutes:540,room:false,spot:'鸟居与参道'},{kind:'walk',spot:'神社缘侧'})
const id=cast.findIndex(c=>c[0]==='博丽灵梦')
const act=(s,kind)=>turn(s,{kind,id,text:kind},kind==='date'?'一起走吧。':'')
const reload=s=>readGame(JSON.parse(JSON.stringify(s)))

test('legacy saves discard the secondary resource and preserve existing relationships',()=>{
  const old=shrine()
  old.spirit=0
  old.people[id].favor=50
  old.people[id].love=18
  delete old.routine.bonds
  const s=reload(old)
  assert.ok(!('spirit' in s))
  assert.ok(Object.values(actions).every(a=>!('spirit' in a)))
  assert.equal(relationship(s,id).label,'心动')
  assert.equal(act(act(s,'date'),'wait').partner,id)
  assert.equal(turn({...s,stamina:10},{kind:'tea'}).stamina,130)
  assert.equal(plan({...s,stamina:10,bag:{...s.bag,红茶:1}},{kind:'tea',item:'红茶'}).stamina,200)
  assert.throws(()=>reload({...s,routine:{...s.routine,bonds:{0:{confess:s.minutes+1}}}}))
})
test('daily intimacy depends on both values, active partner, work and an explicit confession',()=>{
  let s=shrine()
  assert.throws(()=>act(s,'heartTalk'),/好感/)
  s.people[id].favor=30
  s=act(s,'heartTalk')
  assert.equal(s.people[id].love,5)
  s=act(reload(s),'heartTalk')
  assert.equal(s.people[id].love,10)
  s=act(s,'date')
  s=act(s,'holdHands')
  assert.equal(s.people[id].love,28)
  assert.throws(()=>act(s,'embrace'),/好感/)
  Object.assign(s.people[id],{favor:100,love:49})
  assert.throws(()=>act(s,'confess'),/恋慕/)
  s=act(s,'embrace')
  assert.equal(relationship(s,id).label,'倾心')
  assert.throws(()=>act(s,'kiss'),/恋人/)
  const before=act(s,'farewell')
  assert.throws(()=>act(before,'confess'),/散步/)
  s=reload(act(act(s,'home'),'confess'))
  assert.equal(relationship(s,id).label,'恋人')
  assert.match(s.log.at(-1),/正式成为恋人/)
  assert.throws(()=>act(s,'confess'),/已经是恋人/)
  s=act(s,'kiss')
  const kissed=act(reload(s),'kiss')
  assert.ok(kissed.people[id].love>s.people[id].love)
  s=reload(act(act(kissed,'farewell'),'sleep'))
  assert.match(relationship(s,id).hint,/第 2 天/)
  assert.equal(s.partner,null)
  const outside={...s,minutes:1440+540,spot:'神社缘侧',room:false}
  assert.ok(act(outside,'kiss').people[id].love>s.people[id].love)
  const school={...s,room:false,place:0,spot:'寺子屋'}
  const teacher=cast.findIndex(c=>c[0]==='上白泽慧音')
  school.people[teacher].favor=100
  assert.throws(()=>turn(school,{kind:'heartTalk',id:teacher}),/收工/)
})
test('casual affection follows original daily gates and can repeat without a daily lockout',()=>{
  let s=shrine()
  Object.assign(s.people[id],{favor:100,love:60})
  assert.throws(()=>act(s,'pokeCheek'),/散步/)
  const invited=act(s,'date')
  assert.throws(()=>act(invited,'lapPillow'),/室内/)
  s=turn(invited,{kind:'home'})
  for(const kind of ['pokeCheek','pinchCheek','headPat','lapPillow','giveLapPillow','listenComplaints']){
    const before=s.people[id].love
    s=act(s,kind)
    assert.ok(s.people[id].love>before,kind)
  }
  const patted=act(s,'headPat')
  assert.ok(act(reload(patted),'headPat').people[id].love>patted.people[id].love)
  assert.throws(()=>act(s,'sleepTogether'),/恋人/)
  const couple=reload(act(s,'confess'))
  const rested=turn({...couple,stamina:100},{kind:'sleepTogether',id},'')
  assert.equal(rested.stamina,250)
  assert.equal(rested.partner,id)
  assert.throws(()=>act({...couple,room:false,spot:'神社缘侧'},'sleepTogether'),/自室/)
})
test('favorite gifts grant love once per day at max favor and gains cap at 1000',()=>{
  const s=shrine()
  Object.assign(s.people[id],{favor:1000,love:990})
  const gift={kind:'gift',id,item:'粗茶'}
  const first=turn(s,gift)
  assert.ok(first.people[id].love>990)
  assert.equal(turn(reload(first),gift).people[id].love,first.people[id].love)
  assert.equal(act(first,'date').people[id].love,1000)
})
test('AI receives accepted confession and persistent relationship even after farewell',async t=>{
  const s=shrine()
  Object.assign(s.people[id],{favor:100,love:50})
  const invite=act(s,'date')
  const req=t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:'好。'}}]}))
  const cfg={base:'https://example.org/v1',key:'test',model:'test-model'}
  await ask(cfg,invite,id,'告白',undefined,{kind:'confess'})
  await ask(cfg,act(act(invite,'confess'),'farewell'),id,'你好')
  assert.match(req.mock.calls[0].arguments[1].body,/告白已经被接受/)
  assert.match(req.mock.calls[1].arguments[1].body,/当前关系为恋人/)
})
