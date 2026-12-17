import test from 'node:test'
import assert from 'node:assert/strict'
import {cast,duty,newGame,readGame,turn} from '../src/game.js'
import {plan} from '../src/daily.js'
import {itinerary,locationOf,spotOf,job} from '../src/visits.js'
import {hasSpot} from '../src/spots.js'
import {workShift} from '../src/shifts.js'
import hours from '../src/twHours.json' with {type:'json'}
const home=()=>newGame({age:22,gender:'女',name:'旅人',home:0})
const leave=spot=>{
  const street=turn(home(),{kind:'leave'})
  return street.spot===spot?street:turn(street,{kind:'walk',spot})
}
const who=name=>cast.findIndex(r=>r[0]===name)
const reload=s=>readGame(JSON.parse(JSON.stringify(s)))

test('TW clock data covers 139 residents, every active shift has a valid location',()=>{
  assert.equal(Object.keys(hours).length,139)
  assert.equal(new Set(Object.values(hours).map(r=>r.id)).size,139)
  const seen=new Set(),s=home()
  for(let m=0;m<7*1440;m+=30)for(let i=0;i<cast.length;i++){
    const place=locationOf(s,i,m)
    if(place<0)continue
    assert.ok(hasSpot(place,spotOf(s,i,m)),cast[i][0])
    seen.add(i)
  }
  assert.equal(seen.size,149)
  const marisa=who('雾雨魔理沙')
  assert.equal(duty(599,marisa)[1],-1)
  assert.equal(duty(600,marisa)[1],1)
  assert.equal(duty(180,marisa)[1],-1)
  assert.ok(duty(179,marisa)[1]>=0)
  const pub=who('奥野田美宵')
  assert.ok(workShift(3*1440+60,pub))
  assert.equal(workShift(3*1440+120,pub),undefined)
})
test('school shifts, assistance and social actions work without daily lockouts',()=>{
  const id=who('上白泽慧音')
  let s=leave('寺子屋')
  assert.match(itinerary(s,id)[0].task,/工作中/)
  assert.equal(workShift(5*1440+480,id),undefined)
  s=reload(turn(s,{kind:'help',id}))
  assert.equal(s.minutes,515)
  const helpedAgain=reload(turn(s,{kind:'help',id}))
  assert.equal(helpedAgain.minutes,545)
  s=reload(turn(helpedAgain,{kind:'serveTea',id}))
  assert.equal(s.minutes,565)
  assert.equal(s.bag.粗茶,2)
  const teaAgain=turn(s,{kind:'serveTea',id})
  assert.equal(teaAgain.bag.粗茶,1)
  assert.equal(plan({...s,minutes:s.minutes+5},{kind:'serveTea',id}).time,20)
  assert.throws(()=>turn(s,{kind:'rice'}),/厨房/)
  s={...s,bag:{...s.bag,饭团:2}}
  s=reload(turn(s,{kind:'meal',id,item:'饭团'}))
  assert.equal(s.bag.饭团,1)
  const mealAgain=turn(s,{kind:'meal',id,item:'饭团'})
  assert.equal(mealAgain.bag.饭团,0)
  assert.equal(s.people[id].favor,57)
  assert.throws(()=>turn(leave('集市'),{kind:'serveTea',id}),/在场/)
})
test('study, music, nap and basic action timing',()=>{
  let s=home()
  assert.throws(()=>turn(s,{kind:'nap'}))
  for(let i=0;i<3;i++)s=turn(s,{kind:'study'})
  s=reload(turn(s,{kind:'nap'}))
  assert.equal(s.minutes,750)
  assert.throws(()=>turn(s,{kind:'nap'}),/今天/)
  assert.equal(plan(turn(s,{kind:'leave'}),{kind:'work'}).wages,700)
  const street=leave('村中大街')
  assert.equal(turn(street,{kind:'sky'}).minutes,481)
  assert.equal(turn(street,{kind:'wait'}).stamina,street.stamina)
  assert.throws(()=>turn(street,{kind:'study'}))
  assert.throws(()=>turn(street,{kind:'perform'}))
  const market=turn({...leave('集市'),money:6000},{kind:'buy吉他'})
  const id=who('上白泽慧音')
  s=turn(market,{kind:'walk',spot:'寺子屋'})
  s=reload(turn(s,{kind:'perform'}))
  assert.equal(s.people[id].favor,3)
  assert.equal(turn(s,{kind:'perform'}).people[id].favor,3)
  assert.equal(turn(s,{kind:'talk',id,text:'你好'},'早').minutes,s.minutes+10)
})
test('legacy saves keep their original issuer and initialize only missing fields',()=>{
  const s=turn(leave('村中大街'),{kind:'accept'})
  delete s.request.issuer
  delete s.bag.吉他
  delete s.routine
  const loaded=reload(s)
  assert.equal(cast[job(loaded).id][0],'留琴')
  assert.equal(loaded.bag.吉他,0)
  assert.equal(loaded.routine.study,0)
  loaded.routine.meal[1]=loaded.minutes+1
  assert.throws(()=>reload(loaded),/行动记录/)
})
