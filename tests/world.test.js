import data from '../src/card.json' with {type:'json'}
import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,worldbook,places,cast,zones,pins,validate,residents,present,schedule,turn} from '../src/game.js'
import {travel} from '../src/daily.js'
test('every 15 minutes, each resident is in one valid place',()=>{
 const visited=new Set()
 for(let t=0;t<1440;t+=15){
   const ids=places.flatMap((_,i)=>present(t,i))
   assert.equal(new Set(ids).size,ids.length)
   for(const id of ids){
     visited.add(schedule(t,id))
     assert.equal(schedule(t,id),schedule(t+7*1440,id))
   }
 }
 assert.equal(visited.size,11)
 for(const r of residents)assert.equal(r[4][0][0],0)
})
test('arrival at shift change, vacant and shared locations',()=>{
 const s=turn({...fresh(),minutes:600-travel(fresh(),1).time},{kind:'move',to:1})
 const marisa=cast.findIndex(r=>r[0]==='雾雨魔理沙')
 assert.equal(s.minutes,600)
 assert.ok(present(s.minutes,s.place).includes(marisa))
 assert.deepEqual(present(240,0),[])
 assert.ok(present(600,0).length>1)
})
test('worldbook respects place, duty and subject',()=>{
 const book=worldbook(fresh(),cast.findIndex(r=>r[0]==='本居小铃'),'去红魔馆看符卡')
 assert.match(book,/铃奈庵/)
 assert.match(book,/整理书架/)
 assert.match(book,/西式洋馆/)
 assert.match(book,/符卡规则/)
 assert.doesNotMatch(book,/孢子/)
})
test('hotspots fit the uploaded map without overlap',()=>{
 assert.equal(zones.length,places.length)
 const areas=zones
 areas.forEach(([x,y,w,h],i)=>{
   assert.ok(x>=0&&y>=0&&x+w<=1344&&y+h<=756&&w>0&&h>0)
   for(const [a,b,c,d] of areas.slice(i+1))
     assert.ok(x+w<=a||a+c<=x||y+h<=b||b+d<=y)
 })
})
test('all destinations accept movement and preserve travel time',()=>{
  for(let to=0;to<places.length;to++){
    const state={...fresh(),place:to===0?1:0}
    const next=turn(state,{kind:'move',to})
    assert.equal(next.place,to)
    assert.equal(next.minutes,state.minutes+travel(state,to).time)
  }
  assert.equal(travel({...fresh(),place:0},1).time,20)
  assert.equal(travel({...fresh(),place:0},8).time,100)
  assert.equal(travel({...fresh(),place:10},4).time,40)
})
test('the map has one destination per printed region and migrates v2 only once',()=>{
 assert.deepEqual(places,['人类村落','博丽神社','魔法森林','妖怪之山（山麓）','妖怪之山（山顶）','雾之湖·红魔馆','迷途竹林','命莲寺','梦之世界·月之都','三途川·冥界','地底（旧地狱）'])
 const expected=[0,1,2,2,4,3,5,5,6,6,7,9,8,9,9,10,4]
 expected.forEach((region,place)=>{
  const old={...fresh(),people:[],place,version:2,minutes:990,log:['旧日记']}
  assert.deepEqual(validate(validate(old)),{...fresh(),minutes:old.minutes,log:old.log,place:region})
 })
 assert.throws(()=>validate({...fresh(),version:2,place:17}))
})

test('each active pin fits inside its hit area at minimum map width',()=>{
 assert.equal(pins.length,zones.length)
 zones.forEach(([x,y,w,h],i)=>{
   const [px,py]=pins[i]
   const ratio=860/1344
   assert.ok(Math.min(px-x,x+w-px)*ratio>=14 && (py-y)*ratio>=36 && py<=y+h,places[i])
 })
})
test('all sourced residents can be encountered and unpopulated v3 saves migrate',()=>{
 const seen=new Set()
 for(let h=0;h<24;h++)places.forEach((_,i)=>present(h*60,i).forEach(id=>seen.add(id)))
 assert.equal(seen.size,149)
 assert.equal(cast.length,149)
 assert.equal(new Set(cast.map(r=>r[0])).size,149)
 const old={version:3,minutes:975,place:8,people:[],log:['旧日记']}
 assert.deepEqual(validate(old),{...fresh(),minutes:old.minutes,place:old.place,log:old.log})
})
test('related profiles activate by alias without injecting unrelated profiles',()=>{
 const book=worldbook({...fresh(),place:1},0,'魔理沙来过吗')
 assert.match(book,/博丽神社第十代巫女/)
 assert.match(book,/最铁的搭档/)
 assert.doesNotMatch(book,/鲸神/)
})

test('excluded name is absent from roster and trigger keywords',()=>{
 assert.ok(!JSON.stringify(data).includes('易者'))
})
