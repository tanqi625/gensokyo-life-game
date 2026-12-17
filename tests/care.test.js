import test from 'node:test'
import assert from 'node:assert/strict'
import {cast,newGame,readGame,turn} from '../src/game.js'
import {dustAt,giftTaste} from '../src/care.js'
import {plan} from '../src/daily.js'

const home=()=>newGame({name:'旅人',age:20,gender:'女',home:0})
const shop=()=>turn(turn(home(),{kind:'leave'}),{kind:'walk',spot:'铃奈庵'})
const reload=s=>readGame(JSON.parse(JSON.stringify(s)))
const who=name=>cast.findIndex(r=>r[0]===name)
const a=who('本居小铃'),b=who('朱鹭子')

test('a clean room stays clean across visits and changing targets',()=>{
  const s=shop()
  const clean=reload(turn(s,{kind:'clean',id:a}))
  assert.equal(dustAt(clean),0)
  assert.equal(clean.people[a].favor,13)
  assert.throws(()=>turn(clean,{kind:'clean',id:b}),/干净/)
  const elsewhere=turn(clean,{kind:'walk',spot:'寺子屋'})
  assert.ok(dustAt(elsewhere)>=100)
  const back=turn(elsewhere,{kind:'walk',spot:'铃奈庵'})
  assert.ok(dustAt(back)<100)
  assert.ok(dustAt({...back,minutes:back.minutes+600})>=100)
  assert.throws(()=>turn({...s,bag:{...s.bag,竹扫帚:0}},{kind:'clean',id:a}),/竹扫帚/)
})
test('cleaning at home improves rest and cooking builds dirt',()=>{
  let s=turn({...home(),stamina:500},{kind:'clean'})
  assert.equal(plan(s,{kind:'rest'}).stamina,350)
  s=turn(turn(s,{kind:'rice'}),{kind:'rice'})
  assert.equal(dustAt(s),110)
  assert.equal(plan(s,{kind:'rest'}).stamina,300)
})
test('a shared pot charges every cup and records each participant only once',()=>{
  const s=shop(),tea={kind:'serveTea',id:a,item:'粗茶',group:true}
  const before=structuredClone(s)
  assert.throws(()=>turn({...s,bag:{...s.bag,粗茶:1}},tea),/缺少粗茶/)
  assert.deepEqual(s,before)
  const served=reload(turn(s,tea))
  assert.equal(served.bag.粗茶,1)
  assert.equal(served.routine.brews,1)
  for(const id of [a,b]){
    assert.equal(served.people[id].favor,12)
    assert.equal(served.people[id].notes.length,1)
  }
  const again=turn(served,{...tea,id:a,group:false})
  assert.equal(again.people[a].favor,24)
  assert.equal(again.bag.粗茶,0)
  const one=turn(s,{...tea,group:false})
  assert.deepEqual(plan(one,{...tea,id:b}).cups.map(c=>c.id),[b,a])
  assert.equal(plan({...served,minutes:served.minutes+5},{...tea,group:false}).time,20)
  assert.throws(()=>turn(s,{...tea,item:'饭团'}),/茶叶/)
})
test('gift taste, unlimited gifting and no repeat penalty',()=>{
  assert.equal(giftTaste(who('博丽灵梦'),'银怀表'),-1)
  assert.equal(giftTaste(who('十六夜咲夜'),'银怀表'),2)
  const s=shop()
  s.bag.古书=2
  const gift={kind:'gift',id:a,item:'古书'}
  const got=reload(turn(s,gift))
  assert.equal(got.people[a].favor,18)
  assert.equal(got.bag.古书,1)
  const again=turn(got,gift)
  assert.equal(again.people[a].favor,36)
  assert.equal(again.bag.古书,0)
  const next=turn({...got,minutes:1430},{kind:'wait'})
  assert.equal(plan({...next,minutes:1440+485},gift).favor,18)
  assert.throws(()=>turn(s,{...gift,item:'竹扫帚'}),/礼物/)
})
test('old saves acquire care defaults and corrupted progress is rejected',()=>{
  const s=home()
  delete s.routine.dust
  delete s.routine.lastGift
  delete s.routine.brews
  delete s.bag.红茶
  const loaded=reload(s)
  assert.equal(loaded.bag.红茶,0)
  assert.deepEqual(loaded.routine.dust,{})
  loaded.routine.dust.自宅=[9999,0]
  assert.throws(()=>reload(loaded))
})
