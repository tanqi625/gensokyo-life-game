import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,newGame,readGame,turn,places} from '../src/game.js'
import {nearbyAt,job} from '../src/visits.js'
const player={home:2,age:18,gender:'女',name:'旅人'}
test('reject invalid ages at creation and import, reject legacy test slot',()=>{
 const valid=newGame(player)
 for(const age of [-1,0,17,17.9,18.5,null,NaN,'18',Infinity]){
   const bad={...player,age}
   assert.throws(()=>newGame(bad))
   assert.throws(()=>readGame({...valid,player:bad}))
 }
 assert.throws(()=>readGame(fresh()))
 assert.throws(()=>newGame({...player,home:11}))
 assert.throws(()=>newGame({...player,name:'   '}))
 assert.throws(()=>newGame({...player,gender:''}))
 assert.deepEqual(readGame(JSON.parse(JSON.stringify(valid))),valid)
})
test('private room, same-area exit, return and sleep work at all addresses',()=>{
 places.forEach((_,home)=>{
   const start=newGame({...player,home})
   assert.deepEqual(nearbyAt(start),[])
   assert.equal(job(start).offered,false)
   assert.throws(()=>turn(start,{kind:'work'}))
   const outside=turn(start,{kind:'leave'})
   assert.equal(outside.minutes,480)
   assert.equal(outside.room,false)
   assert.equal(turn(outside,{kind:'home'}).room,true)
   const away=turn(start,{kind:'move',to:(home+1)%places.length})
   assert.throws(()=>turn(away,{kind:'home'}))
   assert.throws(()=>turn(away,{kind:'sleep'}),/自宅/)
   const back=turn(away,{kind:'move',to:home})
   assert.throws(()=>turn(back,{kind:'sleep'}),/自宅/)
   const awake=readGame(turn(turn(back,{kind:'home'}),{kind:'sleep'}))
   assert.equal(awake.room,true)
   assert.equal(awake.place,home)
   assert.equal(awake.minutes,1920)
 })
})