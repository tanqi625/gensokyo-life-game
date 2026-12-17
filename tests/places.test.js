import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fresh,newGame,turn,readGame} from '../src/game.js'
import {calendar,travel,plan,services} from '../src/daily.js'
import {spots,indoorList,canonicalSpot,isIndoorSpot,facilities,backdrops,canCook,kitchenSpots} from '../src/spots.js'

const home=h=>newGame({home:h,name:'旅人',age:20,gender:'女'})
const reload=s=>readGame(JSON.parse(JSON.stringify(s)))

test('each public location has a distinct frame in a shipped background atlas',()=>{
  const frames=new Set(),files=new Set()
  for(const [name] of spots.flat()){
    const {backgroundImage,backgroundPosition}=backdrops.get(name)
    const path=backgroundImage.match(/^url\((\/scenes\/[a-z]+\.webp)\)$/)?.[1]
    assert.ok(path,name)
    assert.match(backgroundPosition,/^(0|100)% (0|100)%$/,name)
    const key=path+backgroundPosition
    assert.ok(!frames.has(key),name+' 的背景重复')
    frames.add(key)
    files.add(path)
  }
  for(const path of files){
    const data=readFileSync(new URL('../public'+path,import.meta.url))
    assert.equal(data.toString('ascii',8,12),'WEBP',path)
    assert.equal(data.readUInt32LE(4)+8,data.length,path)
  }
})

test('expanded TW locations have unique names, art, regions and migration aliases',()=>{
  const names=spots.flat().map(([name])=>name)
  assert.equal(names.length,89)
  assert.equal(new Set(names).size,89)
  for(const name of names)assert.ok(backdrops.has(name),name)
  assert.deepEqual(spots.map(rows=>rows.length),[8,6,7,8,9,8,9,10,7,9,8])
  assert.equal(canonicalSpot('厨房'),'红魔馆食堂')
  assert.equal(canonicalSpot('神灵庙'),'神灵庙广场')
  assert.equal(canonicalSpot('雾雨魔法店'),'雾雨魔法店')
  assert.equal(canonicalSpot('红魔馆正门'),'红魔馆正门')
  assert.ok(isIndoorSpot('永远亭'))
  assert.ok(!isIndoorSpot('红魔馆正门'))
  assert.ok(facilities.bath.includes('旧地狱温泉'))
  assert.ok(facilities.training.includes('神灵庙道场'))
  assert.ok(indoorList.includes('命莲寺方丈'))
  assert.match(services('大众浴场').join('、'),/泡澡/)
  assert.match(services('神灵庙道场').join('、'),/战斗修行/)
  assert.match(services('命莲寺方丈').join('、'),/学习 30 分/)
})

test('cooking requires a kitchen per TW COM413, not merely an indoor room',()=>{
  assert.ok(canCook(home(0)),'自宅小厨房')
  for(const spot of ['长屋街','红魔馆食堂','白玉楼','梦幻遗迹','雾雨魔法店','人偶的洋馆','仙人的宅邸','永远亭','梦幻馆','地灵殿','迷途之家','绵月亭','神社厨房','守矢神社厨房','命莲寺厨房']){
    assert.ok(kitchenSpots.has(spot),spot)
  }
  for(const spot of ['香霖堂','鲵吞亭','红魔馆大厅','大图书馆','寺子屋','命莲寺方丈','守矢神社本殿','大众浴场','情人用宿屋']){
    assert.ok(!kitchenSpots.has(spot),spot)
  }
  for(const [place,rows] of spots.entries())for(const [spot] of rows){
    const s={...home(place),room:false,spot,bag:{...home(place).bag,基础食材:2,鲜鱼:1}}
    if(canCook(s))assert.doesNotThrow(()=>plan(s,{kind:'rice'}),spot)
    else assert.throws(()=>plan(s,{kind:'rice'}),/厨房/,spot)
  }
  const privateRoom={...home(0),room:false,place:0,spot:'本居小铃的私室',bag:{...home(0).bag,基础食材:2}}
  assert.throws(()=>plan(privateRoom,{kind:'rice'}),/厨房/)
  assert.equal(plan({...home(0),room:true},{kind:'rice'}).label,'捏饭团')
  assert.match(services('红魔馆食堂').join('、'),/厨房可料理/)
  assert.match(services('香霖堂').join('、'),/室内休憩/)
  assert.ok(!services('香霖堂').join('、').includes('厨房可料理'))
})

test('cross-region travel follows the TW time matrix and weather',()=>{
  const sunny=Array.from({length:31},(_,i)=>i*1440+480).find(m=>calendar(m,0).weather==='晴朗')
  assert.ok(sunny!=null)
  const s={...fresh(),minutes:sunny,place:0,bag:{...fresh().bag,折伞:0}}
  assert.equal(travel(s,1).time,20)
  assert.equal(travel(s,8).time,100)
  assert.equal(travel(s,10).time,40)
  assert.equal(travel({...s,place:10},4).time,40)
  const rainy={...fresh(),minutes:3360,place:2}
  assert.equal(calendar(rainy.minutes,2).weather,'下雨')
  assert.equal(travel(rainy,3).time,72)
  assert.equal(turn(rainy,{kind:'move',to:3}).minutes,3360+72)
})

test('bathhouse, training hall, new shrines and expanded shops',()=>{
  const bathState={...home(0),room:false,place:0,spot:'大众浴场',minutes:780,stamina:200,money:1000}
  const bathed=reload(turn(bathState,{kind:'bathe'}))
  assert.equal(bathed.stamina,500)
  assert.equal(bathed.money,950)
  assert.equal(bathed.minutes,825)
  assert.throws(()=>turn({...bathed,stamina:1500},{kind:'bathe'}),/无需恢复/)
  assert.throws(()=>turn({...bathState,spot:'红魔馆正门'},{kind:'bathe'}),/前往/)

  const dojo={...home(7),room:false,place:7,spot:'神灵庙道场',minutes:780,stamina:600}
  const trained=reload(turn(dojo,{kind:'train'}))
  assert.equal(trained.stamina,400)
  assert.equal(trained.minutes,840)
  assert.equal(trained.play.skills.combat,2)
  assert.equal(plan(dojo,{kind:'train'}).label,'战斗修行 · 神灵庙道场')

  const shrine=turn(turn(home(1),{kind:'leave'}),{kind:'walk',spot:'神社本堂'})
  const drawn=turn(shrine,{kind:'omikuji'})
  assert.equal(drawn.money,shrine.money-20)
  assert.match(drawn.play.omikuji.label,/吉|凶/)
  const moriya={...home(4),room:false,place:4,spot:'守矢神社本殿',minutes:780,money:1000}
  assert.equal(plan(moriya,{kind:'buy樱花御守'}).items.樱花御守,1)
  assert.equal(turn(moriya,{kind:'buy樱花御守'}).bag.樱花御守,1)
  const eientei={...home(6),room:false,place:6,spot:'永远亭药房',minutes:780,money:1000}
  assert.equal(turn(eientei,{kind:'buy药草'}).bag.药草,1)
  assert.equal(plan(moriya,{kind:'omikuji'}).money,-20)
})
