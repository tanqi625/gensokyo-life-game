import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,newGame,readGame,turn,cast} from '../src/game.js'
import {plan,actions} from '../src/daily.js'
import {nearbyAt} from '../src/visits.js'
import {playDefaults,readPlay,skillLevel,skillLevels,skillNames,gainSkill,fortuneForDay,fortuneToday,farmYield} from '../src/play.js'

const home=(h=0)=>newGame({home:h,name:'旅人',age:20,gender:'女'})
const reload=s=>readGame(JSON.parse(JSON.stringify(s)))
const who=name=>cast.findIndex(r=>r[0]===name)

test('skill thresholds and experience gains survive reload',()=>{
  assert.equal(skillLevel(0),0)
  assert.equal(skillLevel(2),0)
  assert.equal(skillLevel(3),1)
  assert.equal(skillLevel(10),1)
  assert.equal(skillLevel(11),2)
  assert.equal(skillLevel(31),3)
  assert.equal(skillLevel(61),4)
  assert.equal(skillLevel(121),5)
  assert.equal(skillLevel(251),6)
  let s=home()
  for(let i=0;i<6;i++){
    s=turn(s,{kind:'study'})
  }
  assert.equal(s.play.skills.culture,6)
  assert.equal(skillLevel(s.play.skills.culture),1)
  const loaded=reload(s)
  assert.deepEqual(loaded.play.skills,s.play.skills)
  assert.equal(skillLevels(loaded).find(([name])=>name===skillNames.culture)[1],1)
})

test('farm plants, waters, grows across nights and harvests',()=>{
  let s=home()
  s.bag.蔬菜种子=1
  assert.equal(plan(s,{kind:'plant'}).crop,'蔬菜')
  assert.throws(()=>turn(s,{kind:'water'}),/没有作物/)
  s=reload(turn(s,{kind:'plant'}))
  assert.equal(s.bag.蔬菜种子,0)
  assert.equal(s.play.farm[0].crop,'蔬菜')
  assert.throws(()=>turn(s,{kind:'plant'}),/缺少种子/)
  assert.throws(()=>turn(s,{kind:'harvest'}),/成熟/)
  s=turn(s,{kind:'water'})
  assert.equal(s.play.farm[0].watered,true)
  assert.throws(()=>turn(s,{kind:'water'}),/浇过水/)
  s=turn(s,{kind:'sleep'})
  assert.equal(s.play.farm[0].growth,1)
  assert.equal(s.play.farm[0].watered,false)
  for(let i=0;i<2;i++){
    s=turn(turn(s,{kind:'water'}),{kind:'sleep'})
  }
  assert.equal(s.play.farm[0].growth,3)
  const harvested=turn(s,{kind:'harvest'})
  assert.equal(harvested.bag.蔬菜,farmYield('蔬菜',s))
  assert.deepEqual(harvested.play.farm[0],{crop:'',growth:0,watered:false})
  assert.throws(()=>plan(turn(home(),{kind:'leave'}),{kind:'water'}),/自宅/)
})

test('seeds and produce shops, cooking recipes and recovery items',()=>{
  let s=turn(home(),{kind:'leave'})
  s=turn(s,{kind:'walk',spot:'集市'})
  s=turn(s,{kind:'buy蔬菜种子'})
  assert.equal(s.bag.蔬菜种子,1)
  s={...home(),bag:{...home().bag,基础食材:2,蘑菇:1,蔬菜:1}}
  assert.throws(()=>turn(turn(s,{kind:'leave'}),{kind:'cookMushroomRice'}),/厨房/)
  s=turn(s,{kind:'cookMushroomRice'})
  assert.equal(s.bag.蘑菇饭,1)
  s=turn(s,{kind:'cookVegetableSoup'})
  assert.equal(s.bag.蔬菜汤,1)
  s={...s,stamina:100}
  s=turn(s,{kind:'eatMushroomRice'})
  assert.equal(s.bag.蘑菇饭,0)
  assert.equal(s.stamina,520)
  s={...s,stamina:100}
  s=turn(s,{kind:'eatVegetableSoup'})
  assert.equal(s.stamina,360)
  s.bag.药草=1
  s=turn({...s,room:false,place:6,spot:'永远亭药房'},{kind:'alchemy'})
  assert.equal(s.bag.药草,0)
  assert.equal(s.bag.药水,1)
  assert.equal(s.play.skills.alchemy,1)
  assert.throws(()=>turn({...s,stamina:1500},{kind:'drinkPotion'}),/无需恢复/)
  s={...s,stamina:100}
  const drunk=turn(s,{kind:'drinkPotion'})
  assert.equal(drunk.bag.药水,0)
  assert.equal(drunk.stamina,600)
})

test('mushroom and herb gathering plus fortune bonus',()=>{
  const s=turn(home(2),{kind:'leave'})
  assert.equal(s.spot,'森林小径')
  const base=plan(s,{kind:'mushroomGather'})
  assert.ok(base.items.蘑菇>=1)
  const lucky={...s,play:{...s.play,omikuji:{day:Math.floor(s.minutes/1440),luck:2,label:'大吉'}}}
  assert.equal(plan(lucky,{kind:'mushroomGather'}).items.蘑菇,base.items.蘑菇+1)
  assert.equal(plan(lucky,{kind:'gather'}).items.基础食材,plan(s,{kind:'gather'}).items.基础食材+1)
  const herb=turn(home(3),{kind:'leave'})
  assert.equal(herb.spot,'山脚溪流')
  const picked=turn(herb,{kind:'gatherHerbs'})
  assert.ok(picked.bag.药草>=1)
  assert.equal(picked.play.skills.gathering,1)
})

test('omikuji once per day, deterministic result and save roundtrip',()=>{
  const s=turn(turn(home(1),{kind:'leave'}),{kind:'walk',spot:'神社缘侧'})
  const expected=fortuneForDay(Math.floor(s.minutes/1440))
  const drawn=turn(s,{kind:'omikuji'})
  assert.equal(drawn.money,s.money-20)
  assert.equal(drawn.play.omikuji.label,expected.label)
  assert.equal(drawn.play.omikuji.luck,expected.luck)
  assert.equal(fortuneToday(drawn).label,expected.label)
  assert.throws(()=>turn(drawn,{kind:'omikuji'}),/已抽过/)
  assert.deepEqual(reload(drawn),drawn)
  const nextDay=turn(turn(turn(drawn,{kind:'home'}),{kind:'sleep'}),{kind:'leave'})
  assert.doesNotThrow(()=>plan(turn(nextDay,{kind:'walk',spot:'神社缘侧'}),{kind:'omikuji'}))
})

test('danmaku duel with an on-site character grants favor and combat experience',()=>{
  let s=turn(home(),{kind:'leave'})
  const id=nearbyAt(s)[0]
  assert.ok(Number.isInteger(id))
  const a=plan(s,{kind:'danmaku',id})
  assert.ok(['胜','负'].some(t=>a.label.includes(t)))
  const next=reload(turn(s,{kind:'danmaku',id}))
  assert.ok([6,15].includes(next.people[id].favor))
  assert.ok(next.play.skills.combat>=1)
  assert.equal(next.minutes,s.minutes+40)
  assert.throws(()=>turn(s,{kind:'danmaku',id:who('稗田阿求')}),/在场/)
  const away=turn(home(),{kind:'move',to:3})
  assert.throws(()=>plan(away,{kind:'danmaku',id}),/在场|外出/)
})

test('old saves migrate play defaults and malformed play data is rejected',()=>{
  const s=home()
  delete s.play
  assert.deepEqual(reload(s),home())
  assert.deepEqual(readPlay(undefined),playDefaults())
  for(const bad of [
    {skills:{cleaning:-1}},
    {skills:{cleaning:'x'}},
    {skills:{unknown:1}},
    {farm:[{crop:'',growth:0,watered:false}]},
    {farm:[{crop:'石头',growth:0,watered:false},{crop:'',growth:0,watered:false},{crop:'',growth:0,watered:false},{crop:'',growth:0,watered:false}]},
    {omikuji:{day:0,luck:99,label:'大吉'}}
  ])assert.throws(()=>readPlay(bad,0))
})
