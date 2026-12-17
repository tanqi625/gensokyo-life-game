import {relationship} from './romance.js'
import {entrance,hasSpot,canonicalSpot} from './spots.js'
import {newEvents,checkEvents,settleEvents,requestRoom} from './visits.js'
import {plan,apply,initialLife,checkLife,isDate} from './daily.js'
import {cast,places} from './world.js'
import {landlordsFor} from './housing.js'
export * from './world.js'
export const fresh = () => ({version:6,...newEvents(),...initialLife(),minutes:480,place:0,people:cast.map(()=>({favor:0,love:0,notes:[]})),log:[]})
export function profileOf(p){
  if(!p||!Number.isInteger(p.home)||!places[p.home])throw Error('请选择住址')
  if(!Number.isSafeInteger(p.age)||p.age<18)throw Error('年龄必须是 18 岁或以上的整数')
  if(!['女','男','其他'].includes(p.gender))throw Error('请选择性别')
  if(typeof p.name!=='string'||!p.name.trim()||p.name.length>20||/[\r\n]/.test(p.name))throw Error('请输入 1 至 20 字的名字')
  const lodging=p.lodging??null
  if(lodging!==null&&(!Number.isInteger(lodging)||!landlordsFor(p.home).some(c=>c.id===lodging)))throw Error('住所无效')
  return {home:p.home,age:p.age,gender:p.gender,name:p.name.trim(),lodging}
}
export function newGame(input){
  const player=profileOf(input)
  return {...fresh(),version:7,player,place:player.home,room:true,spot:null}
}
export function readGame(s){
  if(s?.version!==7)throw Error('请使用含玩家资料的新版存档')
  return validate(s)
}
export function stamp(m){
  return '第 '+(1+Math.floor(m/1440))+' 日　'+[Math.floor(m/60)%24,m%60].map(x=>String(x).padStart(2,'0')).join(':')
}
export function turn(state,action,reply=''){
  const a=plan(state,action)
  const {kind,id,text}=action
  if((kind==='talk'||isDate(kind))&&!reply.trim())throw Error('对话未完成')
  const s=structuredClone(state)
  const at=stamp(s.minutes)
  let changes=apply(s,a,action)
  if(a.social&&relationship(state,id).label!==relationship(s,id).label)changes+='　关系 → '+relationship(s,id).label
  const events=settleEvents(s,action,state.minutes)
  const target=a.social&&!a.label.includes(cast[id][0])?' · '+cast[id][0]:''
  const summary=a.label+target+'　'+a.time+'分钟'+(changes?'　'+changes:'')+(events?'　'+events:'')
  const speaker=action.speaker??id
  const detail=reply?(kind==='talk'?'你：': '互动：')+text+'\n'+cast[speaker][0]+'：'+reply:''
  if(a.social||reply){
    const p=s.people[speaker]
    p.notes=[...p.notes,at+' '+(detail||a.label+(a.detail?'（'+a.detail+'）':''))].slice(-10)
  }
  s.log=[...s.log,at+'　'+summary+(detail?'\n'+detail:'')].slice(-50)
  return s
}
// 旧版 17 个地点仅用于读档转换。
const legacyRegions=[0,1,2,2,4,3,5,5,6,6,7,9,8,9,9,10,4]
export function validate(s){
  if(s?.version===7){
    const player=profileOf(s.player)
    if(typeof s.room!=='boolean'||(s.room&&s.place!==player.home))throw Error('房间数据无效')
    const spot=s.spot===undefined?(s.room?null:entrance(s.place)):canonicalSpot(s.spot)
    const state={...validate({...s,version:6}),version:7,player,room:s.room,spot}
    const room=requestRoom(state)
    const visiting=room&&room.place===s.place&&room.spot===spot&&(s.partner===null||s.partner===state.request.issuer)
    if(s.room?spot!==null:!hasSpot(s.place,spot)&&!visiting)throw Error('区域内地点无效')
    return state
  }
  if(s?.version===2 && Number.isInteger(s.place)){
    s={...s,version:3,place:legacyRegions[s.place]}
  }
  const strings=(a,n)=>Array.isArray(a)&&a.length<=n&&a.every(t=>typeof t==='string')
  if(s?.version===3&&Array.isArray(s.people)&&s.people.length===0){
    s={...s,version:4,people:fresh().people}
  }
  if(s?.version===4)s={...s,...initialLife(),version:5}
  if(s?.version===5)s={...s,...newEvents(),version:6}
  if(s?.version!==6||!Number.isSafeInteger(s.minutes)||s.minutes<0||!Number.isInteger(s.place)||!places[s.place]||
    !Array.isArray(s.people)||s.people.length!==cast.length||!s.people.every(p=>p&&Object.keys(p).length===3&&
    [p.favor,p.love].every(v=>Number.isInteger(v)&&v>=0&&v<=1000)&&strings(p.notes,10))||!strings(s.log,50))throw Error('存档格式错误')
  return {version:6,...checkLife(s),...checkEvents(s),minutes:s.minutes,place:s.place,people:s.people,log:s.log}
}