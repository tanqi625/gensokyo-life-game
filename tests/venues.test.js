import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,turn,readGame,cast} from '../src/game.js'
import {spots,hasSpot,backdrops} from '../src/spots.js'
import {services,shops,plan,actions,outings,libraries} from '../src/daily.js'
import {nearbyAt} from '../src/visits.js'
import {workShift} from '../src/shifts.js'

const at=(place,spot)=>({...newGame({home:place,name:'旅人',age:18,gender:'女'}),room:false,spot,minutes:780,stamina:600,money:10000})
const reload=s=>readGame(JSON.parse(JSON.stringify(s)))

test('every remaining destination has a usable local service',()=>{
  assert.equal(spots.flat().length,89)
  for(const [place,rows] of spots.entries())for(const [spot] of rows){
    assert.ok(backdrops.has(spot),spot)
    assert.ok(services(spot).length,spot)
    const s=at(place,spot)
    const id=nearbyAt(s)[0]
    if(shops[spot]){
      for(const item of shops[spot])assert.equal(plan(s,{kind:'buy'+item}).items[item],1)
    }else if(spot==='地底长桥'){
      assert.ok(plan(s,{kind:'help',id:cast.findIndex(c=>c[0]==='水桥帕露西')}))
    }else if(libraries.includes(spot)){
      assert.equal(plan(s,{kind:'study'}).time,30)
    }else{
      const kind=['gather','mushroomGather','gatherHerbs','fish','bathe','train','alchemy','omikuji','chop','clinic',...outings].find(k=>{
        if(!actions[k].sites?.includes(spot))return false
        const probe={...s,bag:{...s.bag,药草:1,饭团:2,鲜鱼:1}}
        if(outings.includes(k)){
          if(!Number.isInteger(id))return false
          probe.partner=id;probe.dates=[id];probe.trip=[place]
        }
        try{plan(probe,{kind:k,id});return true}catch{return false}
      })
      if(kind)continue
      if(services(spot).includes('厨房可料理'))assert.doesNotThrow(()=>plan(s,{kind:'rice'}))
      else if(services(spot).includes('室内休憩'))assert.throws(()=>plan(s,{kind:'rice'}),/厨房/)
      else assert.doesNotThrow(()=>plan(s,{kind:'sky'}))
    }
  }
})
test('market procurement checks location, money, business hours and quantity',()=>{
  const s=at(0,'集市'),action={kind:'procure'}
  const next=reload(turn(s,action))
  assert.equal(next.minutes,s.minutes+30)
  assert.equal(next.money,s.money-750)
  assert.equal(next.bag.基础食材,s.bag.基础食材+6)
  assert.throws(()=>turn(at(0,'寺子屋'),action))
  assert.throws(()=>turn({...s,money:749},action))
  assert.throws(()=>turn({...s,minutes:1080},action))
  assert.throws(()=>turn(s,{kind:'buy古书'}))
})
test('date is unavailable while working and can repeat after farewell',()=>{
  const s=at(0,'村中大街')
  const around=nearbyAt(s)
  const working=around.find(i=>workShift(s.minutes,i))
  const free=around.find(i=>!workShift(s.minutes,i))
  s.people[working].favor=20
  assert.throws(()=>turn(s,{kind:'date',id:working},'好'),/工作/)
  s.people[free].favor=20
  const dated=turn(s,{kind:'date',id:free,text:'散步'},'好')
  const left=turn(dated,{kind:'farewell'})
  assert.equal(left.partner,null)
  const again=turn(left,{kind:'date',id:free,text:'再散步'},'好')
  assert.equal(again.partner,free)
  assert.deepEqual(again.dates,[free])
})
test('one outing meal per companion trip, location and partner required',()=>{
  const s=at(0,'村中大街')
  const around=nearbyAt(s)
  const id=around.find(i=>!workShift(780,i))
  const other=around.find(i=>i!==id)
  s.people[id].favor=20
  assert.throws(()=>turn(s,{kind:'dessert',id},'好'),/结伴/)
  const invited=turn(s,{kind:'date',id,text:'一起走走'},'好')
  assert.throws(()=>turn(invited,{kind:'picnic',id},'好'),/前往/)
  assert.throws(()=>turn(invited,{kind:'dessert',id:other},'好'))
  const paid=reload(turn(invited,{kind:'dessert',id,text:'吃甜点'},'好'))
  assert.equal(paid.money,s.money-1500)
  assert.equal(paid.people[id].love,32)
  assert.deepEqual(paid.dates,[id])
  const pub=turn(paid,{kind:'walk',spot:'鲵吞亭'})
  assert.throws(()=>turn(pub,{kind:'dinner',id},'好'),/已用餐/)
  assert.equal(turn(pub,{kind:'farewell'}).dateStop,null)
})
test('retired rooms and dust migrate to the same region without creating inactive destinations',()=>{
  const old=at(5,'厨房')
  old.routine.dust={'厨房':[300,10],'红魔馆大厅':[100,150],'神灵庙':[333,0]}
  const restored=reload(old)
  assert.equal(restored.spot,'红魔馆食堂')
  assert.deepEqual(restored.routine.dust,{'红魔馆食堂':[300,10],'红魔馆大厅':[100,150],'神灵庙广场':[333,0]})
  assert.equal(hasSpot(5,'厨房'),false)
  assert.throws(()=>reload({...old,spot:'神灵庙'}))
  assert.deepEqual(reload(restored),restored)
})
