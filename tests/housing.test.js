import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,turn,readGame,cast,places} from '../src/game.js'
import {plan} from '../src/daily.js'
import {landlordsFor,landlordsByPlace,defaultOwners,defaultOwner,homeLabel} from '../src/housing.js'

const home=(h=0,extra={})=>newGame({home:h,age:18,gender:'女',name:'旅人',...extra})
const reload=s=>readGame(JSON.parse(JSON.stringify(s)))
const landlord=(place,name)=>landlordsFor(place).find(c=>cast[c.id][0]===name)

test('TW home defaults and landlord room candidates are loaded',()=>{
  assert.equal(defaultOwners.length,places.length)
  assert.deepEqual(landlordsFor(0).length,0)
  assert.deepEqual(landlordsFor(1).map(c=>cast[c.id][0]),['桑妮·米尔克','冈崎梦美'])
  assert.equal(landlord(1,'桑妮·米尔克').trust,10)
  assert.equal(landlord(2,'爱丽丝·玛格特洛依德').trust,60)
  assert.equal(landlord(7,'圣白莲').trust,0)
  assert.equal(landlord(9,'八云紫').trust,60)
  assert.equal(landlordsFor(5).length,0)
  assert.equal(landlordsByPlace.reduce((n,list)=>n+list.length,0),23)
  assert.equal(homeLabel(home(0).player),'自宅 · 房东'+cast[defaultOwner(0)][0])
  const lodging=home(2,{lodging:landlord(2,'神绮').id})
  assert.equal(lodging.player.lodging,landlord(2,'神绮').id)
  assert.match(homeLabel(lodging.player),/借住于神绮处/)
  assert.throws(()=>newGame({home:0,age:18,gender:'女',name:'旅人',lodging:landlord(1,'桑妮·米尔克').id}),/住所/)
})

test('moving changes region and lodging without time or money cost, with trust checks',()=>{
  const start=home(0)
  const alice=landlord(2,'爱丽丝·玛格特洛依德')
  const ellen=landlord(2,'艾伦')
  const day1=turn(start,{kind:'leave'})
  assert.equal(day1.spot,'村中大街')
  const moved=turn(day1,{kind:'moveHome',to:2,id:alice.id})
  assert.equal(moved.player.home,2)
  assert.equal(moved.player.lodging,alice.id)
  assert.equal(moved.place,2)
  assert.equal(moved.room,true)
  assert.equal(moved.spot,null)
  assert.equal(moved.minutes,day1.minutes)
  assert.equal(moved.money,start.money)
  assert.equal(moved.stamina,day1.stamina)
  assert.deepEqual(reload(moved),moved)
  assert.throws(()=>plan(moved,{kind:'moveHome',to:2,id:alice.id}),/已经/)
  const nextDay={...moved,minutes:1440+480,player:{...moved.player,home:0,lodging:null}}
  assert.throws(()=>plan(nextDay,{kind:'moveHome',to:2,id:ellen.id}),/好感不足/)
  const trusted={...nextDay,people:nextDay.people.map((p,i)=>i===ellen.id?{...p,favor:ellen.trust}:p)}
  const ok=turn(trusted,{kind:'moveHome',to:2,id:ellen.id})
  assert.equal(ok.player.lodging,ellen.id)
  assert.throws(()=>plan({...ok,partner:0,dates:[0],trip:[2]},{kind:'moveHome',to:1}),/同行/)
  const away=turn(ok,{kind:'leave'})
  assert.equal(away.place,2)
  assert.equal(away.room,false)
  assert.equal(turn(away,{kind:'home'}).room,true)
  assert.throws(()=>plan({...ok,room:false,place:0,spot:'村中大街'},{kind:'home'}),/住址/)
})

test('old saves default to ordinary home and moving clears old room dust',()=>{
  const old=home(0)
  old.player={home:0,age:18,gender:'女',name:'旅人'}
  const loaded=reload(old)
  assert.equal(loaded.player.lodging,null)
  assert.equal(loaded.player.home,0)
  const dirty={...loaded,routine:{...loaded.routine,dust:{自宅:[100,500],寺子屋:[100,200]}}}
  const moved=turn(dirty,{kind:'moveHome',to:1})
  assert.equal(moved.player.home,1)
  assert.equal(moved.player.lodging,null)
  assert.equal(moved.routine.dust['自宅'],undefined)
  assert.deepEqual(moved.routine.dust['寺子屋'],[100,200])
  assert.deepEqual(reload(moved),moved)
})
