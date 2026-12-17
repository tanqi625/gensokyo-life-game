import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,turn,validate} from '../src/game.js'
import {calendar,plan} from '../src/daily.js'

test('work, shop, cook, eat and reload',()=>{
 let s=turn(fresh(),{kind:'work'})
 assert.equal(s.money,3000)
 assert.equal(s.routine.wages,650)
 s=turn(s,{kind:'buy基础食材'})
 s=turn(s,{kind:'rice'})
 assert.equal(s.bag.基础食材,2)
 assert.equal(s.bag.饭团,2)
 s=turn(s,{kind:'eat'})
 assert.equal(s.money,2850)
 assert.equal(s.stamina,1500)
 assert.equal(s.minutes,655)
 assert.deepEqual(validate(JSON.parse(JSON.stringify(s))),s)
})
test('gift and picnic are unlimited and atomic',()=>{
 let s={...fresh(),place:1}
 const gift={kind:'gift',id:0,item:'粗茶'}
 s=turn(s,gift)
 assert.equal(s.people[0].favor,18)
 assert.equal(s.bag.粗茶,2)
 s=turn(s,gift)
 assert.equal(s.people[0].favor,36)
 assert.equal(s.bag.粗茶,1)
 s=turn(s,{kind:'clean',id:0})
 assert.equal(s.people[0].favor,49)
 const picnic={kind:'picnic',id:0,text:'一起吃饭'}
 assert.throws(()=>turn(s,picnic,'好'),/饭团/)
 s=turn(s,{kind:'rice'})
 assert.throws(()=>turn(s,picnic),/对话未完成/)
 assert.equal(s.bag.饭团,2)
 s=turn(s,picnic,'好')
 assert.equal(s.bag.饭团,1)
 assert.equal(s.people[0].love,14)
 s=turn(s,{...picnic,kind:'date'},'好')
 assert.equal(s.people[0].love,26)
 assert.deepEqual(s.dates,[0])
 s=turn(s,{kind:'sleep'})
 assert.deepEqual(s.gifts,[])
 assert.deepEqual(s.dates,[])
 assert.equal(s.minutes,1920)
})
test('weather, fishing, umbrella and calendar rollover',()=>{
 let s={...fresh(),minutes:3360}
 assert.ok(calendar(s.minutes).wet)
 assert.equal(plan(s,{kind:'move',to:5}).stamina,-50)
 s=turn(s,{kind:'buy折伞'})
 assert.throws(()=>turn(s,{kind:'buy折伞'}),/已有/)
 s=turn(s,{kind:'move',to:5})
 assert.equal(s.stamina,1470)
 s=turn(s,{kind:'fish'})
 assert.equal(s.bag.鲜鱼,2)
 s=turn(s,{kind:'grill'})
 assert.equal(s.bag.烤鱼,1)
 assert.match(calendar(31*1440).date,/夏 · 1日/)
 assert.match(calendar(124*1440).date,/春 · 1日/)
})
test('invalid actions are rejected, rest always works',()=>{
 const s={...fresh(),stamina:0,money:0}
 assert.throws(()=>turn(s,{kind:'work'}),/体力/)
 assert.throws(()=>turn(s,{kind:'buy粗茶'}),/金钱/)
 assert.throws(()=>turn(s,{kind:'fish'}),/前往/)
 assert.throws(()=>turn({...s,minutes:1080},{kind:'buy折伞'}),/受理时间/)
 assert.equal(turn(s,{kind:'rest'}).stamina,300)
 assert.equal(turn({...s,minutes:1500},{kind:'sleep'}).minutes,1920)
 assert.equal(turn({...fresh(),place:2},{kind:'gather'}).bag.基础食材,4)
})
test('old v4 saves retain time, place and prior relationship fields',()=>{
 const old={version:4,minutes:3990,place:2,people:fresh().people,log:['雨']}
 old.people[2].favor=123
 const migrated=validate(old)
 assert.deepEqual(migrated,{...fresh(),...old,version:6})
 assert.throws(()=>validate({...migrated,bag:{...migrated.bag,粗茶:-1}}))
 assert.throws(()=>validate({...migrated,gifts:[0,0]}))
})
test('recovery previews are capped and max favor still permits love progression',()=>{
 const s={...fresh(),place:1,stamina:1495}
 assert.equal(plan(s,{kind:'tea'}).stamina,5)
 assert.throws(()=>turn(fresh(),{kind:'tea'}),/无需恢复/)
 s.people[0].favor=1000
 const next=turn(s,{kind:'date',id:0,text:'散步'},'好')
 assert.equal(next.people[0].love,12)
 assert.deepEqual(next.dates,[0])
})