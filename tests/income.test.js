import test from 'node:test'
import assert from 'node:assert/strict'
import {spots} from '../src/spots.js'
import {newGame,turn,readGame,cast} from '../src/game.js'
import {plan,calendar} from '../src/daily.js'
import {payday,woodBag,quote,goods,forests,logging} from '../src/income.js'

const start=()=>newGame({home:0,name:'旅人',age:20,gender:'女'})
const at=(place,spot,minutes=480)=>({...start(),place,spot,room:false,minutes})
const act=(s,kind,extra={})=>turn(s,{kind,...extra})
const reload=s=>readGame(JSON.parse(JSON.stringify(s)))

test('cleaning carries remainders across rooms, survives midnight and pays once on sleep',()=>{
  let s=start()
  s.routine.dust={'自宅':[480,105],'村中大街':[480,100]}
  s=act(act(act(s,'clean'),'leave'),'clean')
  assert.equal(s.money,3000)
  assert.equal(s.routine.swept,210)
  assert.throws(()=>act(s,'clean'),/干净/)
  s=act(s,'work')
  assert.equal(payday(s).total,671)
  s=act(reload({...s,minutes:1445}),'home')
  assert.equal(s.money,3000)
  s=act(s,'sleep')
  assert.match(s.log.at(-1),/清扫 21 円 · 工钱 650 円/)
  assert.equal(payday(s).total,0)
  assert.equal(act(reload(s),'sleep').money,3671)
})
test('winter bonus only doubles sweeping',()=>{
  const s=start()
  s.minutes+=123*1440
  s.routine.swept=109
  s.routine.wages=300
  assert.equal(act(s,'sleep').money,3320)
})
test('assistance uses shift rates including voluntary shifts',()=>{
  for(const [place,spot,time,name,rate] of [[0,'寺子屋',490,'上白泽慧音',3],[6,'永远亭药房',785,'蓬莱山辉夜',0]]){
    const s=at(place,spot,time)
    const action={kind:'help',id:cast.findIndex(c=>c[0]===name)}
    const a=plan(s,action)
    const next=reload(turn(s,action))
    assert.equal(next.routine.wages,a.wages)
    assert.equal(next.money,3000)
    assert.ok(rate?a.wages>0&&a.wages%rate===0:a.wages===0)
    assert.ok(next.people[action.id].favor>0)
  }
})
test('wood must be delivered to market and is sold at the current quote once',()=>{
  let s=reload(act(at(2,'森林小径'),'chop'))
  assert.equal(s.bag.杉木,1)
  assert.equal(s.money,3000)
  assert.equal(s.minutes,680)
  assert.throws(()=>act(s,'chop'),/集市/)
  assert.throws(()=>act(s,'sellLog'),/集市/)
  s=act(act(s,'move',{to:0}),'walk',{spot:'集市'})
  const price=plan(s,{kind:'sellLog'}).money
  assert.ok(price>=2500&&price<4500)
  assert.notEqual(price,plan({...s,minutes:s.minutes+1440},{kind:'sellLog'}).money)
  for(const minutes of [539,1081])assert.throws(()=>act({...s,minutes},'sellLog'),/营业/)
  s=reload(act(s,'sellLog'))
  assert.equal(s.money,3000+price)
  assert.equal(s.bag.杉木,0)
  assert.throws(()=>act(s,'sellLog'),/没有/)
})
test('bamboo stacks, fish and bamboo sell one at a time, weather and time restrict logging',()=>{
  let s=act(act(at(6,'竹林小径'),'chop'),'chop')
  assert.equal(s.bag.竹材,2)
  s=act(act(s,'move',{to:0}),'walk',{spot:'集市'})
  s.bag.鲜鱼=2
  s=act(act(s,'sellBamboo'),'sellFish')
  assert.equal(s.bag.竹材,1)
  assert.equal(s.bag.鲜鱼,1)
  assert.throws(()=>act(s,'chop'),/前往/)
  assert.throws(()=>act(at(2,'森林小径',1080),'chop'),/动工/)
  const rain=Array.from({length:31},(_,i)=>480+i*1440).find(m=>calendar(m,2).weather==='大雨')
  assert.ok(rain)
  assert.throws(()=>act(at(2,'森林小径',rain),'chop'),/大雨/)
})
test('old saves migrate with empty ledger and malformed records fail',()=>{
  const s=start()
  delete s.routine.swept
  delete s.routine.wages
  for(const k of Object.keys(woodBag))delete s.bag[k]
  assert.deepEqual(reload(s),start())
  s.routine.wages=-1
  assert.throws(()=>reload(s))
  s.routine.wages=0
  s.bag.杉木=s.bag.松木=1
  assert.throws(()=>reload(s))
})

test('all logging locations are reachable and match the livelihood preview',()=>{
  for(const spot of Object.keys(forests)){
    const region=spots.findIndex(rows=>rows.some(([name])=>name===spot))
    const s=reload(at(region,spot))
    const preview=logging(s,spot,0)
    const a=plan(s,{kind:'chop'})
    assert.equal(a.time,preview.time)
    assert.equal(a.stamina,-preview.effort)
    assert.equal(a.items[preview.key],1)
    assert.throws(()=>act({...s,stamina:preview.effort-1},'chop'),/体力不足/)
    const next=reload(act(s,'chop'))
    assert.ok(next.play.skills.logging>0)
    assert.equal(next.bag[preview.key],1)
  }
})
test('logging tools and training persist and reduce time and effort',()=>{
  const base=at(2,'森林小径')
  const legacy=at(0,'集市')
  delete legacy.bag.伐木锯
  assert.equal(reload(legacy).bag.伐木锯,0)
  const bought=reload(act({...reload(legacy),money:9000},'buy伐木锯'))
  assert.equal(bought.money,0)
  assert.throws(()=>act({...bought,money:10000},'buy伐木锯'),/已有/)
  const trained=structuredClone(base)
  trained.play.skills.logging=31
  const first=plan(base,{kind:'chop'})
  for(const s of [trained,{...base,bag:bought.bag}]){
    const a=plan(s,{kind:'chop'})
    assert.ok(a.time<first.time&&a.stamina>first.stamina)
  }
})
test('a log can be processed once before closing, or sold directly',()=>{
  let s=act(at(2,'森林小径'),'chop')
  s=reload(act(act(s,'move',{to:0}),'walk',{spot:'集市'}))
  const direct=plan(s,{kind:'sellLog'}).money
  const next=reload(act(s,'millLog'))
  assert.equal(next.money,s.money+direct+550)
  assert.equal(next.stamina,s.stamina-120)
  assert.equal(next.minutes,s.minutes+60)
  assert.throws(()=>act(next,'sellLog'),/没有/)
  assert.throws(()=>act({...s,minutes:1021},'millLog'),/收市/)
  assert.equal(act({...s,minutes:1020},'millLog').minutes,1080)
  assert.equal(act(next,'wait').money,next.money)
})
test('stalls sell single or bounded batches at the posted price and stop at closing',()=>{
  const s=at(0,'集市',600)
  for(const item of goods){
    s.bag[item]=7
    const kind=item==='鲜鱼'?'sellFish':'sell'+item
    const one=act(s,kind)
    assert.equal(one.bag[item],6)
    assert.equal(one.money,s.money+quote(item,0))
    const batch=reload(act(one,kind+'Batch'))
    assert.equal(batch.bag[item],1)
    assert.equal(batch.money,s.money+quote(item,0)*6)
    assert.throws(()=>act(batch,kind+'Batch'),/不足/)
    assert.throws(()=>act({...s,minutes:1051},kind),/收市/)
    assert.equal(act({...s,minutes:1050},kind).minutes,1080)
  }
  s.bag.竹材=3
  const sold=act(s,'sellBundle')
  assert.equal(sold.bag.竹材,0)
  assert.equal(sold.money,s.money+3*quote('竹材',0))
  assert.throws(()=>act(sold,'sellBundle'),/没有/)
})
