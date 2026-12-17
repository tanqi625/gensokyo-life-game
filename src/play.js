// 延续 TW 原版的可持久化玩法：技能经验、田间与御神签。
export const skillNames={
  cleaning:'清扫',conversation:'会话',combat:'战斗',culture:'教养',cooking:'料理',
  music:'音乐',gathering:'采集',fishing:'钓鱼',logging:'伐木',alchemy:'调合'
}
const skillKeys=Object.keys(skillNames)
// 轻量化技能阈值：经验超过 2/10/30/60/120/250 升到 1–6 级。
const levels=[2,10,30,60,120,250]
export const skillLevel=exp=>levels.reduce((lv,n)=>lv+(exp>n?1:0),0)
export function skillLevels(s){return skillKeys.map(k=>[skillNames[k],skillLevel(s.play.skills[k]??0)])}
const emptyPlot=()=>({crop:'',growth:0,watered:false})
export const crops=['蔬菜','药草']
export const seeds={'蔬菜种子':'蔬菜','药草种子':'药草'}
export const farmSize=4
export function playDefaults(){
  return {
    skills:Object.fromEntries(skillKeys.map(k=>[k,0])),
    farm:Array.from({length:farmSize},emptyPlot),
    omikuji:{day:-1,luck:0,label:''}
  }
}
export function readPlay(p,minutes=0){
  if(p===undefined)return playDefaults()
  if(!p||typeof p!=='object'||Array.isArray(p))throw Error('技能或田园记录无效')
  const defaults=playDefaults()
  let skills
  if(p.skills===undefined)skills=defaults.skills
  else{
    if(typeof p.skills!=='object'||p.skills===null||Array.isArray(p.skills))throw Error('技能记录无效')
    if(Object.keys(p.skills).some(k=>!skillKeys.includes(k)))throw Error('技能记录无效')
    skills={}
    for(const key of skillKeys){
      const value=p.skills[key]??0
      if(!Number.isSafeInteger(value)||value<0||value>99999)throw Error('技能记录无效')
      skills[key]=value
    }
  }
  let farm
  if(p.farm===undefined)farm=defaults.farm
  else{
    if(!Array.isArray(p.farm)||p.farm.length!==farmSize)throw Error('田园记录无效')
    farm=p.farm.map(plot=>{
      if(!plot||typeof plot!=='object'||Array.isArray(plot))throw Error('田园记录无效')
      const crop=plot.crop??''
      const growth=plot.growth??0
      const watered=plot.watered??false
      if(!['',...crops].includes(crop)||!Number.isSafeInteger(growth)||growth<0||growth>4||typeof watered!=='boolean')
        throw Error('田园记录无效')
      if(!crop&&(growth!==0||watered))throw Error('田园记录无效')
      if(watered&&!crop)throw Error('田园记录无效')
      return {crop,growth,watered}
    })
  }
  let omikuji
  if(p.omikuji===undefined)omikuji=defaults.omikuji
  else{
    if(!p.omikuji||typeof p.omikuji!=='object'||Array.isArray(p.omikuji))throw Error('签文记录无效')
    const {day=-1,luck=0,label=''}=p.omikuji
    if(!Number.isSafeInteger(day)||day< -1||day>10000000||!Number.isSafeInteger(luck)||luck< -5||luck>5||
      typeof label!=='string'||label.length>12)throw Error('签文记录无效')
    omikuji={day,luck,label}
  }
  return {skills,farm,omikuji}
}
const skillGains={
  talk:'conversation',serveTea:'conversation',help:'conversation',gift:'conversation',
  study:'culture',clean:'cleaning',rice:'cooking',grill:'cooking',
  cookMushroomRice:'cooking',cookVegetableSoup:'cooking',
  perform:'music',gather:'gathering',mushroomGather:'gathering',gatherHerbs:'gathering',harvest:'gathering',
  fish:'fishing',chop:'logging',alchemy:'alchemy',danmaku:'combat',train:'combat',lesson:'combat',practiceBase:'combat',practiceSpirit:'combat',practiceMagic:'combat',bathe:null
}
// 返回升级到的等级，未升级返回 0。
export function gainSkill(s,kind,amount=1){
  const key=skillGains[kind]
  if(!key||amount<=0)return 0
  const before=skillLevel(s.play.skills[key])
  s.play.skills[key]=Math.min(99999,s.play.skills[key]+amount)
  const after=skillLevel(s.play.skills[key])
  return after>before?after:0
}
export function firstEmptyPlot(s){return s.play.farm.findIndex(plot=>!plot.crop)}
export function maturePlot(s){return s.play.farm.findIndex(plot=>plot.crop&&plot.growth>=3)}
export function plantedPlots(s){return s.play.farm.map((plot,i)=>plot.crop?i:-1).filter(i=>i>=0)}
export function fortuneForDay(day){
  const roll=(day*53+day*day*7+11)%12
  if(roll<2)return {luck:3,label:'大吉'}
  if(roll<5)return {luck:2,label:'中吉'}
  if(roll<8)return {luck:1,label:'小吉'}
  if(roll<10)return {luck:1,label:'吉'}
  if(roll===10)return {luck:-1,label:'凶'}
  return {luck:-2,label:'大凶'}
}
export function fortuneToday(s){
  const {omikuji}=s.play
  return omikuji.day===Math.floor(s.minutes/1440)&&omikuji.label?omikuji:null
}
export function farmYield(crop,s){
  const base=crop==='蔬菜'?3:2
  return base+Math.floor(skillLevel(s.play.skills.gathering)/2)
}
export function settlePlay(s,a,action){
  const {kind}=action
  if(kind==='plant'){
    s.play.farm[a.plot]={crop:a.crop,growth:0,watered:false}
  }else if(kind==='water'){
    for(const plot of s.play.farm)if(plot.crop)plot.watered=true
  }else if(kind==='harvest'){
    s.play.farm[a.plot]=emptyPlot()
  }else if(kind==='omikuji'){
    s.play.omikuji={day:a.omikuji.day,luck:a.omikuji.luck,label:a.omikuji.label}
  }
}
export function advanceDay(s){
  for(const plot of s.play.farm){
    if(!plot.crop)continue
    if(plot.watered)plot.growth=Math.min(4,plot.growth+1)
    plot.watered=false
  }
}
export function farmSummary(s){
  const plots=s.play.farm.map((plot,i)=>plot.crop?
    `${i+1}号田${plot.crop}(${plot.growth>=3?'可收':'生长'+plot.growth+'/3'}${plot.watered?'·已浇':'·缺水'})`:'')
    .filter(Boolean)
  return plots.length?plots.join('；'):'四块田都空着'
}
