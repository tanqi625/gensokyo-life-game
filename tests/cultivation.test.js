import test from 'node:test'
import assert from 'node:assert/strict'
import {cast,newGame,readGame,turn} from '../src/game.js'
import {plan} from '../src/daily.js'
import {practitioners,currentPower,maxStamina,initialPath,practiceGain} from '../src/cultivation.js'
import {startDuel,stepDuel,quickChance,quickDuel,replay} from '../src/duel.js'

const home=(place=1)=>newGame({home:place,name:'旅人',age:25,gender:'女'})
const reload=s=>readGame(JSON.parse(JSON.stringify(s)))
const field=place=>turn(home(place),{kind:'leave'})
const who=name=>cast.findIndex(c=>c[0]===name)
const shrine=who('博丽灵梦'),fairy=who('桑妮·米尔克'),temple=who('幽谷响子')
const lesson=id=>({kind:'lesson',id})

test('室内冥想按灵力恢复体力，耗时十分钟且不占每日修行次数',()=>{
  const action={kind:'meditate'}
  const s=home()
  s.stamina=0
  const next=reload(turn(s,action))
  assert.equal(next.stamina,300)
  assert.equal(next.minutes,s.minutes+10)
  assert.deepEqual(next.path,s.path)
  next.path.spirit=150
  next.room=false
  next.spot='香霖堂'
  assert.equal(plan(next,action).stamina,450)
  next.stamina=maxStamina(next)-10
  assert.equal(plan(next,action).stamina,10)
  assert.throws(()=>plan({...next,stamina:maxStamina(next)},action),/已满/)
  assert.throws(()=>plan({...field(1),stamina:10},action),/室内/)
})

test('old v7 saves receive initial powers, invalid powers and excess stamina are rejected',()=>{
  const s=home()
  delete s.path
  const next=reload(s)
  assert.deepEqual(next.path,initialPath())
  assert.equal(maxStamina(next),1500)
  for(const bad of [{magic:-1},{spirit:99},{spirit:10001},{magic:10001},{lesson:2},{practice:0.5}]){
    assert.throws(()=>reload({...next,path:{...next.path,...bad}}),/修行/)
  }
  assert.throws(()=>reload({...next,stamina:1501}),/生活/)
})
test('NPCs have exactly one school, including the requested teachers',()=>{
  assert.equal(practitioners.length,cast.length)
  for(const p of practitioners){
    assert.ok(['spirit','magic'].includes(p.type)&&p.power>0)
    if(p.teaches)assert.equal(p.type,p.teaches)
  }
  for(const name of ['丰聪耳神子','博丽灵梦','比那名居天子'])assert.equal(practitioners[who(name)].teaches,'spirit')
  for(const name of ['圣白莲','雾雨魔理沙','八云紫'])assert.equal(practitioners[who(name)].teaches,'magic')
})
test('a lesson requires a present teacher and either funds or favor, once per day',()=>{
  const s=field(1)
  assert.throws(()=>plan(s,lesson(temple)),/在场/)
  assert.throws(()=>plan(s,lesson(fairy)),/传授/)
  assert.throws(()=>plan({...s,money:0},lesson(shrine)),/金钱/)
  const paid=reload(turn(s,lesson(shrine)))
  assert.equal(paid.money,2000)
  assert.equal(paid.path.spirit,110)
  assert.equal(maxStamina(paid),1550)
  assert.throws(()=>plan(paid,lesson(shrine)),/今日已请教/)
  s.people[shrine].favor=50
  const free=turn({...s,money:0},lesson(shrine))
  assert.equal(free.money,0)
  assert.equal(free.path.spirit,110)
})
test('daily practice is shared across schools and resets after midnight, recovery uses the new cap',()=>{
  assert.throws(()=>plan(home(),{kind:'practiceSpirit'}),/老师/)
  assert.throws(()=>plan(field(1),{kind:'practiceBase'}),/自宅/)
  const s=turn(turn(field(1),lesson(shrine)),{kind:'home'})
  const first=reload(turn(s,{kind:'practiceSpirit'}))
  assert.equal(first.path.spirit,115)
  assert.equal(maxStamina(first),1575)
  assert.equal(turn(first,{kind:'rest'}).stamina,1575)
  assert.throws(()=>turn(first,{kind:'practiceSpirit'}),/今日已修行/)
  const rested=reload(turn(first,{kind:'sleep'}))
  assert.equal(rested.stamina,1575)
  assert.equal(turn(rested,{kind:'practiceSpirit'}).path.spirit,120)
  const templeVisit=turn(rested,{kind:'move',to:7})
  const dual=reload(turn(templeVisit,lesson(temple)))
  assert.equal(dual.path.magic,10)
  const magic=reload(turn(dual,{kind:'practiceMagic'}))
  assert.equal(magic.path.magic,20)
  assert.equal(magic.path.spirit,115)
  assert.throws(()=>turn(magic,{kind:'practiceSpirit'}),/今日已修行/)
  const dojo=turn(dual,{kind:'walk',spot:'神灵庙道场'})
  assert.equal(turn(dojo,{kind:'practiceSpirit'}).path.spirit,125)
  assert.equal(practiceGain(dojo,'magic'),5)
  assert.equal(practiceGain(field(4),'magic'),8)
  assert.equal(practiceGain(field(4),'spirit'),8)
})
test('manual duels replay and settle a single time, powers strengthen cards and favor never changes odds',()=>{
  const s=field(1)
  Object.assign(s.path,{spirit:180,magic:100})
  const d=startDuel(s,shrine),frames=[]
  while(!d.result){
    const frame=[Math.round(d.bx),280,Number(d.t===250)]
    frames.push(frame)
    stepDuel(d,frame)
  }
  assert.equal(d.result,'win')
  assert.equal(d.spells,2)
  assert.equal(replay(s,shrine,frames).result,d.result)
  const next=reload(turn(s,{kind:'danmaku',id:shrine,duel:frames}))
  assert.equal(next.minutes,s.minutes+40)
  assert.equal(next.stamina,s.stamina-60)
  assert.equal(currentPower(next.path,'spirit'),144)
  assert.equal(currentPower(next.path,'magic'),80)
  assert.equal(next.people[shrine].favor,15)
  assert.equal(next.play.skills.combat,3)
  assert.throws(()=>plan(s,{kind:'danmaku',id:shrine,duel:frames.slice(0,3)}),/未结束/)
  assert.throws(()=>replay(s,shrine,[[400,2,0]]),/无效/)
  const win=quickDuel(s,shrine)
  s.people[shrine].favor=1000
  assert.equal(quickDuel(s,shrine),win)
  Object.assign(s.path,{magic:200,spirit:260})
  const powered=startDuel(s,shrine)
  assert.equal(powered.spells,3)
  assert.ok(powered.damage>d.damage&&powered.hearts>d.hearts)
})

test('常态力量、技巧和授课资格独立，切磋强度随对手变化',()=>{
  const s=home()
  const goddess=who('赫卡提亚·拉碧斯拉祖利'),moon=who('绵月依姬')
  for(const p of practitioners){
    assert.ok(Number.isInteger(p.technique)&&p.technique>=0&&p.technique<=5)
    assert.ok(Number.isInteger(p.power)&&p.power>0)
    assert.ok(quickChance(s,p.id)>0&&quickChance(s,p.id)<100)
  }
  assert.equal(practitioners[goddess].teaches,null)
  assert.equal(practitioners[goddess].power,Math.max(...practitioners.map(p=>p.power)))
  const order=[who('稗田阿求'),fairy,who('琪露诺'),shrine,moon,goddess]
  for(let i=1;i<order.length;i++){
    const a=order[i-1],b=order[i]
    assert.ok(startDuel(s,a).hp<startDuel(s,b).hp)
    assert.ok(quickChance(s,a)>quickChance(s,b))
  }
  const novice=startDuel(s,fairy),expert=startDuel(s,goddess)
  for(const d of [novice,expert])stepDuel(d,[180,350,0])
  assert.ok(expert.bullets.length>novice.bullets.length)
  const before=quickChance(s,goddess)
  Object.assign(s.path,{spirit:1000,magic:1000})
  assert.ok(quickChance(s,goddess)>before)
})

test('高阶修行按比例成长，旧上限可继续突破，临近新上限时截断',()=>{
  const s=home()
  s.path.spirit=1000
  const trained=reload(turn(s,{kind:'practiceSpirit'}))
  assert.equal(trained.path.spirit,1025)
  const visit=field(1)
  visit.path.spirit=1000
  visit.people[shrine].favor=50
  assert.equal(turn(visit,lesson(shrine)).path.spirit,1050)
  s.path.magic=9998
  const capped=reload(turn(s,{kind:'practiceMagic'}))
  assert.equal(capped.path.magic,10000)
  assert.throws(()=>plan(turn(capped,{kind:'sleep'}),{kind:'practiceMagic'}),/上限/)
})

test('顶级对手与普通人拉开战力差，初始火力不足，高阶双修可击破',()=>{
  const s=home(),id=who('赫卡提亚·拉碧斯拉祖利')
  assert.equal(practitioners[id].power,100000)
  assert.ok(quickChance(s,id)<0.1)
  assert.ok(quickChance(s,who('稗田阿求'))>95)
  function fight(){
    const d=startDuel(s,id)
    while(!d.result)stepDuel(d,[Math.round(d.bx),280,Number(d.t%150===0)])
    return d.result
  }
  assert.equal(fight(),'loss')
  Object.assign(s.path,{spirit:10000,magic:10000})
  s.play.skills.combat=300
  assert.equal(fight(),'win')
})

test('旧档按修为补满，读档保留消耗，拒绝超出上限的消耗',()=>{
  const s=field(1)
  s.path={spirit:200,magic:100,lesson:-1,practice:-1}
  const old=reload(s)
  const duel={kind:'danmaku',id:shrine}
  assert.deepEqual(plan(old,duel).powers,{spirit:-40,magic:-20})
  assert.equal(currentPower(old.path,'magic'),100)
  const next=reload(turn(old,duel))
  assert.equal(currentPower(next.path,'spirit'),160)
  assert.equal(currentPower(next.path,'magic'),80)
  assert.equal(maxStamina(next),maxStamina(old))
  assert.ok(startDuel(next,shrine).damage<startDuel(old,shrine).damage)
  assert.ok(quickChance(next,shrine)<quickChance(old,shrine))
  const taught=turn(next,lesson(shrine))
  assert.equal(taught.path.spirit,210)
  assert.equal(currentPower(taught.path,'spirit'),170)
  for(const bad of [{spiritSpent:201},{magicSpent:-1},{magicSpent:0.5},{spiritSpent:null}]){
    assert.throws(()=>reload({...old,path:{...old.path,...bad}}),/修行/)
  }
})
test('单系可参战，耗尽后禁止战斗，体力全满也能冥想并按上限恢复',()=>{
  const s=field(1),duel={kind:'danmaku',id:shrine},rest={kind:'meditate'}
  assert.deepEqual(plan(s,duel).powers,{spirit:-20})
  Object.assign(s.path,{spiritSpent:100,magic:15,magicSpent:14})
  const empty=reload(turn(s,duel))
  assert.equal(currentPower(empty.path,'magic'),0)
  assert.throws(()=>plan(empty,duel),/耗尽/)
  const room=turn(empty,{kind:'home'})
  room.stamina=maxStamina(room)
  const first=reload(turn(room,rest))
  assert.equal(currentPower(first.path,'spirit'),40)
  assert.equal(currentPower(first.path,'magic'),6)
  assert.equal(first.stamina,room.stamina)
  const full=turn(turn(first,rest),rest)
  assert.equal(currentPower(full.path,'spirit'),100)
  assert.equal(currentPower(full.path,'magic'),15)
  assert.throws(()=>plan(full,rest),/已满/)
})

test('第八日圣白莲招募信众时可请教，灵力和魔力每日各一次，次日恢复',()=>{
  const id=who('圣白莲')
  const s=field(1)
  s.minutes=7*1440+7*60
  s.money=4894
  s.people[id].favor=87
  const morning=turn(s,lesson(shrine))
  const street=state=>({...state,place:0,spot:'村中大街',minutes:7*1440+915,stamina:1000})
  const available=street(s)
  const used=reload(street(morning))
  for(const state of [available,used]){
    assert.match(plan(state,{kind:'help',id}).label,/招募信众/)
    assert.doesNotThrow(()=>plan(state,{kind:'danmaku',id}))
  }
  const a=plan(available,lesson(id))
  assert.equal(a.label,'向圣白莲请教魔力')
  assert.equal(a.money??0,0)
  const dual=reload(turn(used,lesson(id)))
  assert.equal(dual.path.spirit,110)
  assert.equal(dual.path.magic,10)
  assert.throws(()=>plan(dual,lesson(id)),/今日已请教过/)
  const tomorrow={...dual,minutes:8*1440+480,place:7,spot:'命莲寺方丈'}
  const learned=reload(turn(tomorrow,lesson(id)))
  assert.equal(learned.path.magic,20)
  assert.equal(learned.money,used.money)
})
test('旧档按行动记录分配次数，先学魔力仍可请教灵力，同系不能换老师重复学',()=>{
  const s=field(7)
  s.path.spirit=120
  const learned=turn(s,lesson(temple))
  delete learned.path.spiritLesson
  delete learned.path.magicLesson
  learned.path.lesson=0
  const migrated=reload(learned)
  assert.equal(migrated.path.magicLesson,0)
  assert.equal(migrated.path.spiritLesson,-1)
  const templeRoom={...migrated,spot:'命莲寺方丈'}
  assert.throws(()=>plan(templeRoom,lesson(who('圣白莲'))),/今日已请教过/)
  const both=reload(turn({...migrated,place:1,spot:'鸟居与参道'},lesson(shrine)))
  assert.equal(both.path.spiritLesson,0)
  assert.equal(both.path.magicLesson,0)
  assert.equal(both.path.practice,-1)
  for(const bad of [{spiritLesson:1},{magicLesson:-2},{magicLesson:0.5}]){
    assert.throws(()=>reload({...both,path:{...both.path,...bad}}),/修行记录无效/)
  }
})
test('第八日旧档仅学过灵力，日志缺失也能向圣白莲免费请教魔力',()=>{
  const id=who('圣白莲'),s=field(0)
  Object.assign(s,{minutes:7*1440+915,money:4894,stamina:1000})
  s.path={spirit:120,magic:0,spiritSpent:24,magicSpent:0,lesson:7,practice:7}
  s.people[id].favor=87
  const migrated=reload(s)
  assert.equal(migrated.path.spiritLesson,7)
  const after=reload(turn(migrated,lesson(id)))
  assert.equal(after.path.magic,10)
  assert.equal(after.path.magicLesson,7)
  assert.equal(after.path.practice,7)
  assert.equal(after.money,s.money)
  assert.equal(currentPower(after.path,'spirit'),96)
})
test('自宅就寝回满三项数值，魔力尚未入门时保持零上限',()=>{
  for(const magic of [0,135]){
    const s=home()
    Object.assign(s.path,{spirit:155,spiritSpent:126,magic,magicSpent:magic})
    s.stamina=1
    const next=reload(turn(s,{kind:'sleep'}))
    assert.equal(next.stamina,maxStamina(s))
    assert.equal(currentPower(next.path,'spirit'),155)
    assert.equal(currentPower(next.path,'magic'),magic)
    assert.equal(next.path.magic,magic)
    assert.equal(next.routine.meditations,0)
  }
})
test('冥想每日共三次，读档保留次数，午夜重置，未成功不扣次数',()=>{
  let s=home()
  delete s.routine.meditations
  s=reload(s)
  const meditate={kind:'meditate'}
  assert.throws(()=>plan(s,meditate),/已满/)
  assert.equal(s.routine.meditations,0)
  s.stamina=0
  for(let i=1;i<=3;i++){
    s=reload(turn(s,meditate))
    assert.equal(s.routine.meditations,i)
  }
  assert.throws(()=>turn(s,meditate),/次数已用完/)
  const slept=reload(turn(s,{kind:'sleep'}))
  assert.equal(slept.routine.meditations,0)
  const next=turn({...s,minutes:1430},{kind:'wait'})
  assert.equal(next.routine.meditations,0)
  assert.equal(turn(next,meditate).routine.meditations,1)
  for(const meditations of [-1,4,0.5]){
    assert.throws(()=>reload({...s,routine:{...s.routine,meditations}}),/冥想记录无效/)
  }
})
