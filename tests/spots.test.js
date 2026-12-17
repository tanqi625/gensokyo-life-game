import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,readGame,turn,cast,places,worldbook} from '../src/game.js'
import {spots,describe} from '../src/spots.js'
import {nearbyAt,job,spotOf,locationOf,itinerary} from '../src/visits.js'
import {travel} from '../src/daily.js'

const start=home=>newGame({home,name:'旅人',age:18,gender:'女'})
const enter=(home,spot)=>{
  const outside=turn(start(home),{kind:'leave'})
  return outside.spot===spot?outside:walk(outside,spot)
}
const walk=(s,spot)=>turn(s,{kind:'walk',spot})
const id=name=>cast.findIndex(r=>r[0]===name)

test('all local destinations support saving, travel and arrival previews',()=>{
  assert.equal(spots.length,places.length)
  const s=start(0)
  spots.forEach((rows,place)=>{
    for(const [spot] of rows){
      const next=enter(place,spot)
      assert.ok(describe(next))
      assert.deepEqual(readGame(next),next)
      const from=start(place===0?1:0)
      const arrival=turn(from,{kind:'move',to:place})
      assert.equal(arrival.spot,rows[0][0])
      assert.equal(arrival.minutes,from.minutes+travel(from,place).time)
      const local=spot!==arrival.spot
      if(local){
        assert.throws(()=>turn(from,{kind:'move',to:place,spot}),/入口/)
        assert.throws(()=>turn(start(place),{kind:'leave',spot}),/入口/)
      }
      const preview=nearbyAt({...arrival,spot},arrival.minutes+(local?5:0))
      assert.deepEqual(nearbyAt(local?walk(arrival,spot):arrival),preview)
    }
  })
  assert.throws(()=>turn(s,{kind:'leave',spot:'红魔馆大厅'}))
  assert.throws(()=>walk(s,'集市'))
  const old=enter(0,'集市')
  delete old.spot
  assert.equal(readGame(old).spot,'村中大街')
  assert.throws(()=>readGame({...old,spot:'森林小径'}))
})
test('one local destination per active resident at every hour',()=>{
  const s=enter(0,'村中大街')
  for(let m=0;m<1440;m+=60)cast.forEach((_,i)=>{
    const place=locationOf(s,i,m)
    if(place>=0)assert.equal(spots[place].filter(([name])=>name===spotOf(s,i,m)).length,1)
  })
})
test('at 09:00 the shrine maiden leaves the approach for the veranda',()=>{
  const s={...enter(1,'鸟居与参道'),minutes:535}
  const i=id('博丽灵梦')
  assert.ok(nearbyAt(s).includes(i))
  const next=walk(s,'神社缘侧')
  assert.equal(next.minutes,540)
  assert.equal(next.stamina,s.stamina)
  assert.ok(nearbyAt(next).includes(i))
  assert.match(worldbook(next,i,'喝茶'),/博丽神社 · 神社缘侧/)
  assert.throws(()=>turn({...s,minutes:540},{kind:'talk',id:i},'你好'))
  assert.throws(()=>walk(next,next.spot))
  next.people[i].favor=25
  const together=walk(turn(next,{kind:'date',id:i},'好'),'鸟居与参道')
  assert.ok(nearbyAt(together).includes(i))
  assert.equal(readGame(together).partner,i)
  const home=readGame(JSON.parse(JSON.stringify(turn(together,{kind:'home'}))))
  assert.equal(home.room,true)
  assert.equal(home.minutes,together.minutes)
  assert.equal(home.partner,i)
  assert.deepEqual(nearbyAt(home),[i])
  assert.deepEqual(nearbyAt(home,1440),[])
  assert.match(itinerary(home,i)[0].title,/自宅/)
  assert.match(worldbook(home,i,'喝茶'),/玩家自宅/)
  assert.throws(()=>turn(home,{kind:'talk',id:id('稗田阿求')},'你好'))
  assert.throws(()=>turn(home,{kind:'picnic',id:i},'好'))
  assert.throws(()=>turn(home,{kind:'buy粗茶'}))
  const tea=turn(home,{kind:'serveTea',id:i,item:'粗茶'})
  const rice=turn(tea,{kind:'rice'})
  const meal=turn(rice,{kind:'meal',id:i,item:'饭团'})
  assert.equal(meal.bag.饭团,1)
  assert.equal(meal.partner,i)
  const out=turn(meal,{kind:'leave'})
  assert.equal(out.spot,'鸟居与参道')
  assert.ok(nearbyAt(out).includes(i))
  const picnic=turn({...out,bag:{...out.bag,饭团:2}},{kind:'picnic',id:i},'好')
  assert.equal(readGame(turn(picnic,{kind:'home'})).dateStop,'picnic')
  for(const kind of ['farewell','sleep']){
    const alone=readGame(turn(meal,{kind}))
    assert.equal(alone.room,true)
    assert.equal(alone.partner,null)
    assert.deepEqual(nearbyAt(alone),[])
  }
})
test('visitors, shops and fishing require the right local destination',()=>{
  const s=enter(0,'村中大街')
  assert.ok(job(s).offered)
  assert.throws(()=>turn(s,{kind:'buy粗茶'}))
  const market=walk(s,'集市')
  assert.throws(()=>turn(market,{kind:'accept'}))
  assert.ok(turn(market,{kind:'buy粗茶'}))
  assert.throws(()=>turn(enter(5,'大图书馆'),{kind:'fish'}))
  assert.ok(turn(enter(5,'雾之湖畔'),{kind:'fish'}))
})

test('cooking requires a kitchen, meals travel, and all spots have art',async()=>{
  const {backdrops,canCook}=await import('../src/spots.js')
  const home=start(0)
  assert.equal(turn(home,{kind:'rice'}).bag.饭团,2)
  for(const [place,rows] of spots.entries())for(const [spot] of rows){
    assert.ok(backdrops.has(spot),spot)
    const s=enter(place,spot)
    s.bag.鲜鱼=1
    assert.throws(()=>turn(s,{kind:'sleep'}),/自宅/)
    for(const kind of ['grill','rice']){
      if(canCook(s))assert.doesNotThrow(()=>turn(s,{kind}),spot)
      else assert.throws(()=>turn(s,{kind}),/厨房/,spot)
    }
  }
  const kitchen=enter(5,'红魔馆食堂')
  const outside=walk(turn(kitchen,{kind:'rice'}),'雾之湖畔')
  assert.throws(()=>turn(outside,{kind:'rice'}),/厨房/)
  const hall=enter(5,'红魔馆大厅')
  assert.throws(()=>turn(hall,{kind:'rice'}),/厨房/)
  outside.stamina=800
  assert.equal(turn(outside,{kind:'eat'}).bag.饭团,1)
})
