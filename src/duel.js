import {patterns,moveEnemy,barrage} from './patterns.js'
import {practitioners,currentPower} from './cultivation.js'
import {skillLevel} from './play.js'

export const width=360,height=420,fps=30,limit=30*fps
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
export function startDuel(s,id){
  const enemy=practitioners[id],level=skillLevel(s.play.skills.combat)
  const spirit=currentPower(s.path,'spirit'),magic=currentPower(s.path,'magic')
  const hearts=Math.min(9,4+Math.floor((spirit-100)/40)+Math.floor(level/3))
  const max=48+Math.round(30*(enemy.power/100)**.45)
  return {enemy,hearts,life:hearts,max,hp:max,damage:4+level*.45+Math.sqrt(Math.min(1000,magic))*.32+Math.sqrt(Math.max(0,magic-1000))*.07,
    spells:1+Number(magic>=10)+Number(magic>=100),shield:0,t:0,x:180,y:354,bx:180,by:65,
    pattern:patterns[enemy.name],sources:[],beams:[],bullets:[],flash:0,shots:[],result:null}
}
export function stepDuel(d,[x,y,spell]){
  if(d.result)return
  const t=d.t++
  moveEnemy(d,t)
  const dx=x-d.x,dy=y-d.y,k=Math.min(1,7/(Math.hypot(dx,dy)||1))
  d.x=clamp(d.x+dx*k,9,width-9)
  d.y=clamp(d.y+dy*k,112,height-10)
  if(d.shield)d.shield--
  if(d.flash)d.flash--
  if(spell&&d.spells>0&&!d.flash){
    d.spells--
    d.flash=20
    d.shield=45
    d.bullets=[]
    d.beams=[]
    d.sources=[]
    d.hp-=d.damage*4
  }
  if(t%15===0)d.shots.push({x:d.x,y:d.y})
  for(const b of d.shots){
    b.y-=16
    if(b.y<=d.by&&b.y>d.by-18&&Math.abs(b.x-d.bx)<32)d.hp-=d.damage
  }
  d.shots=d.shots.filter(b=>b.y>d.by)
  barrage(d,t,width,height)
  if(d.hp<=0)d.result='win'
  else if(d.life<=0||d.t>=limit)d.result='loss'
}
// 用本局输入重算，在结算时拒绝未结束、超时或伪造的结果。
export function replay(s,id,frames){
  if(!Array.isArray(frames)||frames.length>limit)throw Error('弹幕记录无效')
  const d=startDuel(s,id)
  for(const frame of frames){
    if(d.result||!Array.isArray(frame)||frame.length!==3||!frame.every(Number.isInteger)||
      frame[0]<0||frame[0]>width||frame[1]<0||frame[1]>height||![0,1].includes(frame[2]))throw Error('弹幕记录无效')
    stepDuel(d,frame)
  }
  if(!d.result)throw Error('弹幕对决未结束')
  return d
}
// 符卡战同时考量力量和技巧。压缩双方力量差距，保留越级取胜的机会。
export function quickChance(s,id){
  const {power,technique}=practitioners[id]
  const player=(currentPower(s.path,'spirit')+currentPower(s.path,'magic'))*1.25**skillLevel(s.play.skills.combat)
  const opponent=power*1.25**(technique-2)
  return Math.round(10000*player/(player+opponent))/100
}
export function quickDuel(s,id){
  // 打散固定行动时长带来的周期，同一存档同一时刻仍可复现。
  let seed=s.minutes^Math.imul(id+1,0x9e3779b1)
  seed=Math.imul(seed^(seed>>>16),0x7feb352d)
  seed=Math.imul(seed^(seed>>>15),0x846ca68b)
  const roll=((seed^(seed>>>16))>>>0)%10000
  return roll<Math.round(quickChance(s,id)*100)
}
