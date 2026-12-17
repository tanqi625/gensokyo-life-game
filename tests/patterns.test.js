import test from 'node:test'
import assert from 'node:assert/strict'
import {patterns} from '../src/patterns.js'
import {practitioners} from '../src/cultivation.js'
import {startDuel,stepDuel,limit,replay} from '../src/duel.js'
import {newGame} from '../src/game.js'

const s=newGame({name:'旅人',age:22,home:1,gender:'女'})
const target=name=>practitioners.find(p=>p.name===name).id
const frame=[180,345,0]
test('每位对手的二阶段弹道有效，弹量有界，固定站位不能全程避弹',()=>{
  assert.deepEqual(Object.keys(patterns).sort(),practitioners.map(p=>p.name).sort())
  const safe=[]
  for(const p of practitioners){
    const d=startDuel(s,p.id)
    d.hp=d.max*.45
    d.damage=0
    d.life=100
    for(let t=0;t<limit;t++){
      stepDuel(d,frame)
      assert.ok(d.bullets.length<250,p.name)
      if(t%10===0)for(const b of [...d.bullets,...d.beams]){
        assert.ok(Number.isFinite(b.x+b.y)&&d.pattern.colors[b.color],p.name)
      }
    }
    if(d.life===100)safe.push(p.name)
  }
  assert.deepEqual(safe,[])
})
test('光束锁定后先预警，激活产生伤害，符卡清除光束',()=>{
  const d=startDuel(s,target('雾雨魔理沙'))
  d.hp=d.max*.49
  const stay=[180,354,0]
  stepDuel(d,stay)
  const beam=d.beams[0]
  assert.ok(beam)
  while(beam.age<beam.warn)stepDuel(d,stay)
  assert.equal(d.life,d.hearts)
  stepDuel(d,stay)
  assert.equal(d.life,d.hearts-1)
  stepDuel(d,[180,354,1])
  assert.equal(d.beams.length+d.bullets.length,0)
})
test('飞刀在空中停顿后改变方向，停顿期间位置不变',()=>{
  const d=startDuel(s,target('十六夜咲夜'))
  for(let i=0;i<32;i++)stepDuel(d,frame)
  const b=d.bullets.find(b=>b.frozen)
  const {x,y,vx}=b
  for(let i=0;i<23;i++)stepDuel(d,frame)
  assert.deepEqual([b.x,b.y],[x,y])
  stepDuel(d,frame)
  assert.notEqual(b.vx,vx)
})
test('两阶段切磋按输入重放，结果与弹道完全一致',()=>{
  for(const name of ['圣白莲','雾雨魔理沙','十六夜咲夜','琪露诺','八云紫','芙兰朵露·斯卡蕾特']){
    const id=target(name),d=startDuel(s,id),frames=[]
    while(!d.result){
      const input=[Math.round(d.bx),280,Number(d.t===100)]
      stepDuel(d,input)
      frames.push(input)
    }
    assert.deepEqual(replay(s,id,frames),d)
  }
})
test('全员拥有唯一招式和独立首段轨迹，排除颜色、技巧和数值的影响',()=>{
  const titles=new Set(),paths=new Map()
  for(const {name,id} of practitioners){
    const d=startDuel(s,id)
    assert.ok(d.pattern.title&&d.pattern.tip)
    assert.ok(!titles.has(d.pattern.title),name)
    titles.add(d.pattern.title)
    d.enemy={...d.enemy,technique:3}
    d.damage=0
    const trajectory=[]
    for(let j=0;j<160;j++){
      stepDuel(d,[180,300,0])
      if(j%17===0)trajectory.push(d.bullets.map(b=>[Math.round(b.x),Math.round(b.y)]))
    }
    const key=JSON.stringify(trajectory)
    assert.ok(!paths.has(key),name+' 与 '+paths.get(key)+' 弹道重合')
    paths.set(key,name)
  }
  assert.equal(patterns.圣白莲.work,'东方星莲船')
  assert.equal(patterns.稗田阿求.work,null)
})
