import {dustAt,roomSweepTime} from './care.js'
import {clockText,workShift} from './shifts.js'
import {local} from './residents.js'
import {entrance,scheduledSpot,privateRooms,isPrivate} from './spots.js'
import {cast,places,schedule,residents,duty} from './atlas.js'

const day=m=>Math.floor(m/1440)
const hour=m=>Math.floor(m/60)%24
const pools=Array.from({length:7},(_,d)=>cast.flatMap((_,id)=>{
  for(let t=480;t<720;t+=30){
    const m=d*1440+t
    if(schedule(m,id)<=0||workShift(m,id))return []
  }
  return [id]
}))
export const guestFor=d=>pools[d%7][(d*17+5)%pools[d%7].length]
export function visitor(m){
  return hour(m)>=8&&hour(m)<12?guestFor(day(m)):null
}
export function locationOf(s,id,m=s.minutes){
  if(id===s.partner&&day(m)===day(s.minutes))return s.place
  if(id===visitor(m))return 0
  return schedule(m,id)
}
export function spotOf(s,id,m=s.minutes){
  const place=locationOf(s,id,m)
  if(place<0)return null
  if(id===s.partner&&day(m)===day(s.minutes))return s.room?'自宅':s.spot
  if(id===visitor(m))return entrance(0)
  const room=requestRoom(s)
  if(room&&id===s.request.issuer&&place===room.place&&m<deadline(s.request.day)&&!workShift(m,id))return room.spot
  return scheduledSpot(place,id,m)
}
export function isHere(s,id,m=s.minutes,place=s.place){
  if(s.room)return id!=null&&id===s.partner&&place===s.place&&day(m)===day(s.minutes)
  return locationOf(s,id,m)===place&&(!s.spot||spotOf(s,id,m)===s.spot)
}
export function nearbyAt(s,m=s.minutes,place=s.place){
  if(s.room)return isHere(s,s.partner,m,place)?[s.partner]:[]
  return cast.flatMap((_,i)=>isHere(s,i,m,place)?[i]:[])
}
export function activity(s,id,normal){
  if(id===s.partner)return s.room?'在你家做客':'与你同行'
  if(id===visitor(s.minutes))return '来村里做客'
  if(isPrivate(s.spot)&&s.request?.issuer===id)return '在自己的房间里'
  return s.spot&&local.includes(normal)?'在'+spotOf(s,id)+'附近活动':normal
}
export function itinerary(s,id){
  const rows=[]
  for(let m=s.minutes;m<s.minutes+1440;m+=30-m%30){
    const place=locationOf(s,id,m)
    const state={...s,minutes:m,partner:day(m)===day(s.minutes)?s.partner:null,spot:spotOf(s,id,m)}
    const title=place<0?duty(m,id)[2]:places[place]+' · '+state.spot
    const task=place<0?'':activity(state,id,duty(m,id)[2])+(id!==state.partner&&id!==visitor(m)&&workShift(m,id)?' · 工作中':'')
    if(rows.at(-1)?.title===title&&rows.at(-1)?.task===task)continue
    rows.push({time:m===s.minutes?'现在':(day(m)===day(s.minutes)?'':'明天 ')+clockText(m),title,task})
  }
  return rows
}
export function nextMeeting(s,id){
  for(let t=s.minutes;t<s.minutes+1500;t+=30-t%30){
    const where=locationOf(s,id,t)
    if(where>=0)return (t===s.minutes?'现在':(day(t)>day(s.minutes)?'明天':'今天')+clockText(t))+'在'+places[where]+(s.player?' · '+spotOf(s,id,t):'')
  }
  return '暂时外出'
}
const tasks=[
 {title:'旅途的干粮',item:'饭团',count:2,reward:420},
 {title:'溪边的收获',item:'鲜鱼',count:2,reward:650},
 {title:'山道报平安',to:3,reward:360},
 {title:'私室扫除',action:'clean',reward:260},
 {title:'晚饭添菜',item:'烤鱼',count:1,reward:540},
 {title:'竹林探路',to:6,reward:360},
 {title:'替我带句话',action:'talk',reward:480}
]
const messenger=cast.findIndex(r=>r[0]==='本居小铃')
export const newEvents=()=>({partner:null,dateStop:null,trip:[],request:null,handled:-1})
export function checkEvents(s){
  const {partner,dateStop=null,trip,request,handled}=s
  const valid=(i,n)=>Number.isInteger(i)&&i>=0&&i<n
  const today=day(s.minutes)
  if(dateStop!==null&&(partner===null||!['picnic','dinner','dessert'].includes(dateStop)))throw Error('约会记录无效')
  if((partner!==null&&(!valid(partner,cast.length)||!s.dates.includes(partner)))||
    !Array.isArray(trip)||trip.some(i=>!valid(i,places.length))||new Set(trip).size!==trip.length||
    (partner===null?trip.length:!trip.includes(s.place))||
    (handled!==-1&&!valid(handled,today+1))||
    (request!==null&&(!valid(request?.day,today+1)||request.day!==handled||typeof request.done!=='boolean'||s.minutes>=deadline(request.day))))
    throw Error('委托或同行存档无效')
  if(request){
    if(request.issuer===undefined){
      // 旧存档按早上八点的旧路线选访客，保留接单时的委托人。
      const old=residents.flatMap((r,i)=>r[4].findLast(([h])=>h<=8)[1]>0?[i]:[])
      return {partner,dateStop,trip,handled,request:{...request,issuer:old[(request.day*17+5)%old.length]}}
    }
    if(!valid(request.issuer,cast.length))throw Error('委托人无效')
  }
  return {partner,dateStop,trip,request,handled}
}
const deadline=d=>(d+2)*1440+1080
export function requestRoom(s){
  return s.request&&tasks[s.request.day%tasks.length]?.action==='clean'?privateRooms[s.request.issuer]:null
}
export function job(s){
  const d=s.request?.day??day(s.minutes)
  const id=s.request?.issuer??guestFor(d)
  const task=tasks[d%tasks.length]
  const ready=task.item?s.bag[task.item]>=task.count:!!s.request?.done
  const room=task.action==='clean'?privateRooms[id]:null
  const goal=task.item?'备齐'+task.item+' × '+task.count:task.to?'前往'+places[task.to]:
    room?'前往'+places[room.place]+' · '+room.spot+'，和房主一起打扫':'与本居小铃交谈（'+nextMeeting(s,messenger)+'）'
  return {...task,id,room,goal,ready,until:deadline(d),at:isHere(s,id),
    offered:isHere(s,id)&&!s.request&&s.handled!==d&&visitor(s.minutes)===id&&s.place===0}
}
export function nextSweep(s,j=job(s)){
  if(!j.room||j.ready)return null
  const {place,spot}=j.room
  const visit=s.request?s:{...s,request:{day:day(s.minutes),issuer:j.id}}
  for(let t=s.minutes;t<j.until;t+=5-t%5){
    if(!(s.partner===j.id&&day(t)===day(s.minutes))&&(locationOf(visit,j.id,t)!==place||spotOf(visit,j.id,t)!==spot))continue
    const time=roomSweepTime(dustAt({routine:s.routine,spot},t))
    if(t+time<j.until)return {at:t,location:places[place]+' · '+spot,time}
  }
  return null
}
export function eventAction(s,kind){
  if(kind==='farewell'){
    if(s.partner===null)throw Error('现在没有同行者')
    return {label:'与'+cast[s.partner][0]+'道别',time:5}
  }
  const j=job(s)
  if(kind==='accept'||kind==='decline'){
    if(!j.offered)throw Error('现在没有来访委托')
    return {label:(kind==='accept'?'接受':'婉拒')+'「'+j.title+'」',time:0}
  }
  if(!s.request||!j.ready||!j.at||s.minutes>=j.until)throw Error('需要完成委托并当面报告')
  return {label:'交付「'+j.title+'」',time:0,money:j.reward,items:j.item?{[j.item]:-j.count}:{}}
}
export function settleEvents(s,action,before){
  const {kind,id}=action
  const messages=[]
  const name=i=>cast[i][0]
  function record(i,text,delta=0){
    const p=s.people[i]
    const n=Math.min(1000,Math.max(0,p.favor+delta))-p.favor
    p.favor+=n
    p.notes=[...p.notes,'第'+(day(s.minutes)+1)+'日 '+text].slice(-10)
    messages.push(name(i)+' · '+text+(n?' 好感'+(n>0?'+':'')+n:''))
  }
  if(kind==='accept'||kind==='decline'){
    s.handled=day(s.minutes)
    if(kind==='accept')s.request={day:s.handled,done:false,issuer:guestFor(s.handled)}
  }
  if(s.request){
    const j=job(s)
    if(kind==='report'){
      record(j.id,'完成委托「'+j.title+'」',12)
      s.request=null
    }else if(s.minutes>=j.until){
      record(j.id,'委托「'+j.title+'」逾期',-3)
      s.request=null
    }else if(!s.request.done&&((kind==='move'&&action.to===j.to)||(kind===j.action&&id===(kind==='talk'?messenger:j.id)&&(!j.room||!s.player||s.spot===j.room.spot)))){
      s.request.done=true
      messages.push('委托已达成，请找'+name(j.id)+'报告')
    }
  }
  if(!s.request&&isPrivate(s.spot)){
    s.spot=entrance(s.place)
    messages.push('离开私室，回到'+s.spot)
  }
  if(kind==='date'){
    s.dateStop=null
    s.partner=id
    s.trip=[s.place]
  }
  if(s.partner!==null){
    const partner=s.partner
    if(['sleep','farewell','work'].includes(kind)||day(before)!==day(s.minutes)){
      record(partner,'结束同行')
      s.partner=null
      s.dateStop=null
      s.trip=[]
    }else if(kind==='move'&&!s.trip.includes(s.place)){
      s.trip.push(s.place)
      record(partner,'一起游览'+places[s.place],2)
    }
  }
  if(visitor(before)!==visitor(s.minutes)&&visitor(s.minutes)!==null)
    messages.push(name(visitor(s.minutes))+'到村里做客，停留至午间')
  return messages.join('　')
}
