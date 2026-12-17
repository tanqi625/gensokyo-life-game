import {skillLevel} from './play.js'
// 原版 WoodData、COMF442、COMF623。依次为基价、劳动消耗。
const timber={杉木:[2500,800],桧木:[3750,800],松木:[3750,1000],枫木:[3750,1000],竹材:[500,300]}
export const forests={古木的大树:['桧木','杉木'],森林小径:['杉木','桧木'],山脚溪流:['松木','枫木'],竹林小径:['竹材'],山麓树海:['杉木','桧木'],斜角的竹林:['竹材']}
export const woodBag=Object.fromEntries(Object.keys(timber).map(k=>[k,0]))
export const logIn=bag=>Object.keys(timber).find(k=>k!=='竹材'&&bag[k])
// 单件卖价始终低于商店买价。饭团等料理只收加工后的成品。
const produce={鲜鱼:240,蘑菇:180,药草:85,蔬菜:105,烤鱼:440,蘑菇饭:510,蔬菜汤:425,药水:210}
const stalls={}
for(const item of Object.keys(produce)){
  const kind=item==='鲜鱼'?'sellFish':'sell'+item
  stalls[kind]={label:'摆摊 · '+item,sites:['集市'],time:30,hours:[8,18],product:item}
  stalls[kind+'Batch']={...stalls[kind],batch:true}
}
export const sales=['sellLog','millLog','sellBamboo','sellBundle',...Object.keys(stalls)]
export const trades={
  chop:{label:'伐木',sites:Object.keys(forests),time:0},
  sellLog:{label:'木材商 · 卖原木',sites:['集市'],time:0},
  millLog:{label:'木材商 · 加工交货',sites:['集市'],time:60,stamina:-120},
  sellBamboo:{label:'木材商 · 卖竹材',sites:['集市'],time:0},
  sellBundle:{label:'木材商 · 整批卖竹材',sites:['集市'],time:0},
  ...stalls
}
// 用日期固定行情，菜单预览、执行和读档使用同一报价。
export function quote(key,d){
  if(timber[key]){
    const spread=key==='竹材'?200:1000
    return timber[key][0]+2*((d*397+137)%spread)
  }
  const change=(d*17+key.charCodeAt(0))%41-20
  return Math.round(produce[key]*(100+change)/100)
}
export const goods=Object.keys(produce)
export function logging(s,spot,d){
  const options=forests[spot]
  if(!options)return null
  const key=options[d%options.length],level=skillLevel(s.play.skills.logging)
  const base=timber[key][1]
  const reduction=s.bag.伐木锯?Math.floor(Math.sqrt(base)*10):0
  const effort=Math.max(80,Math.ceil(base*(1-level*0.04))-reduction)
  const time=Math.ceil(effort/(4+level))
  return {key,level,effort,time,price:quote(key,d)}
}
export function tradePlan(s,a,kind,d,weather){
  const held=logIn(s.bag)
  if(kind==='chop'){
    if(held)throw Error('先到人类村落集市卖掉'+held)
    const h=Math.floor(s.minutes/60)%24
    if(h<6||h>=18)throw Error('请在 06:00–18:00 动工')
    if(weather==='大雨')throw Error('大雨中无法伐木')
    const {key,effort,time}=logging(s,s.spot,d)
    if(s.stamina<effort)throw Error('体力不足，还需 '+(effort-s.stamina)+' 点')
    a.stamina=-effort
    a.time=time
    a.skillExp=Math.max(1,Math.floor(time/60))
    a.items={[key]:1}
    a.label=key==='竹材'?'砍竹':'伐木 · '+key
    a.detail='伐木经验 +'+a.skillExp+' · 人类村落集市今日收购 '+quote(key,d)+' 円'
  }else if(a.product){
    const key=a.product
    const qty=a.batch?Math.min(s.bag[key],5):Math.min(s.bag[key],1)
    if(a.batch&&qty<2)throw Error('不足两份')
    if(!qty)throw Error('没有'+key)
    if(s.minutes%1440+a.time>1080)throw Error('收市前不足 30 分钟')
    a.items={[key]:-qty}
    a.money=quote(key,d)*qty
    a.label='摆摊 · '+key+' × '+qty
    a.detail='每份 '+quote(key,d)+' 円 · 立即到账'
  }else{
    const key=kind==='sellLog'||kind==='millLog'?held:'竹材'
    if(!key||!s.bag[key])throw Error('没有'+(key||'原木'))
    const clock=s.minutes%1440
    if(clock<540||clock>1080)throw Error('木材商 09:00–18:00 营业')
    if(clock+a.time>1080)throw Error('收市前不足 60 分钟')
    const qty=kind==='sellBundle'?s.bag[key]:1
    if(kind==='sellBundle'&&qty<2)throw Error('不足两份竹材')
    a.items={[key]:-qty}
    a.money=quote(key,d)*qty
    a.label='木材商 · 出售'+key+(qty>1?' × '+qty:'')
    if(kind==='millLog'){
      const bonus=450+skillLevel(s.play.skills.logging)*100
      a.money+=bonus
      a.label='加工交货 · '+key
      a.detail='含加工费 '+bonus+' 円 · 立即到账'
    }
  }
}

// MOVEMENTS/JOB_仕事内容，按班次中的原角色编号计件。
const rates={1:0,2:2,8:3,9:3,15:5,23:3,29:4,31:3,36:3,37:2,42:1,52:3,55:3,58:2,60:2,62:0,67:3,72:5,76:2,85:4,87:0,92:3,103:3,129:3,134:2}
export function helpPay(s,a,shift){
  const rate=shift[6]==='配药'?2:rates[shift[0]]
  const skill=Math.min(5,Math.floor(s.routine.study/3))
  const seed=s.minutes+shift[0]*31
  const units=50+75*skill+10+(seed*17%80)+(Math.floor(seed/7)*43%80)
  a.wages=units*rate
  a.detail=rate?'工作量 '+units+' × '+rate+' 円 · 就寝结算 '+a.wages+' 円':'义务帮忙 · 无工资'
}
export const emptyPay=()=>({swept:0,wages:0})
export function readPay(r,bag){
  const pay={...emptyPay(),...r}
  if(!['swept','wages'].every(k=>Number.isSafeInteger(pay[k])&&pay[k]>=0&&pay[k]<=Number.MAX_SAFE_INTEGER/2)||
    Object.keys(timber).reduce((sum,k)=>sum+(k==='竹材'?0:bag[k]),0)>1)throw Error('劳动记录或原木数量无效')
  return pay
}
export function payday(s,extraDust=0){
  const {swept,wages}=s.routine
  const winterEnd=Math.floor(s.minutes/1440)%124===123
  const clean=Math.floor((swept+extraDust)/10)*(winterEnd?2:1)
  return {total:clean+wages,summary:'清扫'+(winterEnd?'（双倍）':'')+' '+clean+' 円 · 工钱 '+wages+' 円'}
}
