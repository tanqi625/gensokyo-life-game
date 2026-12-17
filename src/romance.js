import {cast} from './atlas.js'
import {workShift} from './shifts.js'
import {indoors} from './spots.js'

// 门槛只用好感和恋慕。告白日同时作为交往纪念日，和一次同行的结束无关。
export const intimate={
  heartTalk:{label:'谈心',time:20,favor:8,love:5,needs:[30,0],
    detail:'两个人坐下来，聊了些平时不常说出口的话。',
    response:'「这些话我平时很少跟人说。你肯听，我很高兴。」'},
  holdHands:{label:'牵手',time:5,favor:4,love:6,needs:[30,12],
    detail:'指尖相触，脚步不自觉地慢了下来。',
    response:'她轻轻握住你的手，放慢了脚步。「就这样再走一会儿吧。」'},
  embrace:{label:'拥抱',time:10,favor:6,love:8,needs:[60,25],
    detail:'贴近的距离让呼吸与体温都变得清晰。',
    response:'她点了点头，张开双臂回抱住你。片刻后，她轻声说：「谢谢你在这里。」'},
  confess:{label:'告白',time:20,favor:10,love:15,needs:[100,50],
    detail:'把心意说出口，等待对方的回答。',
    response:'她认真听你说完，轻轻笑了。「我也喜欢你。以后，就以恋人的身份在一起吧。」'},
  kiss:{label:'轻吻',time:5,favor:5,love:10,
    detail:'轻轻一吻，落在脸颊与唇角之间。',
    response:'她笑着点了点头，凑近在你脸颊上轻轻一吻。'},
  pokeCheek:{label:'戳脸颊',time:5,favor:2,love:3,needs:[20,0],
    detail:'指尖轻轻戳了戳对方的脸颊。',
    response:'她怔了一下，随即失笑：「你呀，多大了还玩这个。」'},
  pinchCheek:{label:'捏脸蛋',time:5,favor:3,love:4,needs:[30,5],
    detail:'伸手捏了捏对方柔软的脸颊。',
    response:'她皱着眉拍开你的手，嘴角却忍不住翘起来：「别捏了。」'},
  headPat:{label:'摸头',time:10,favor:4,love:5,needs:[30,10],
    detail:'轻轻抚过对方的发顶。',
    response:'她先是一愣，随后微微低下头，像是默许了你的动作。'},
  lapPillow:{label:'膝枕',time:20,favor:6,love:10,needs:[60,25],indoor:true,
    detail:'枕在对方的膝上，抬眼就能看见她的脸。',
    response:'她往旁边挪了挪，拍了拍自己的腿：「躺下吧，只许一会儿。」'},
  giveLapPillow:{label:'给她膝枕',time:20,favor:5,love:8,needs:[50,20],indoor:true,
    detail:'让她枕在你的膝上。',
    response:'她犹豫了一下，还是靠了过来，把重量轻轻交给你的膝盖。'},
  listenComplaints:{label:'听牢骚',time:20,favor:5,love:4,needs:[40,10],
    detail:'安静地听她把积在心里的话说完。',
    response:'她絮絮叨叨说了好一阵，最后自己先笑了：「……说出来好多了。」'},
  sleepTogether:{label:'陪睡',time:60,favor:6,love:12,stamina:150,coupleOnly:true,partnerAlways:true,roomOnly:true,
    detail:'并肩躺下，陪对方小睡一会儿。',
    response:'她侧过身，把额头轻轻靠在你肩窝，呼吸慢慢平稳下来。「……就躺一会儿。」'}
}

const day=m=>Math.floor(m/1440)
const object=v=>v&&typeof v==='object'&&!Array.isArray(v)
export function readBonds(bonds={},minutes){
  if(!object(bonds))throw Error('关系记录无效')
  for(const [id,record] of Object.entries(bonds)){
    if(!/^(0|[1-9]\d*)$/.test(id)||!cast[id]||!object(record)||
      Object.entries(record).some(([k,t])=>(!Object.hasOwn(intimate,k)&&k!=='gift')||
        !Number.isSafeInteger(t)||t<0||t>minutes))throw Error('关系记录无效')
  }
  return bonds
}
export function relationship(s,id){
  const {favor,love}=s.people[id]
  const since=s.routine.bonds[id]?.confess
  if(since!=null)return {label:'恋人',hint:'交往第 '+(day(s.minutes)-day(since)+1)+' 天',couple:true}
  const label=favor>=60&&love>=25?'倾心':favor>=30&&love>=12?'心动':favor>=30?'朋友':favor>=10?'相识':'初见'
  const next=Object.entries(intimate).find(([,a])=>a.needs&&(favor<a.needs[0]||love<a.needs[1]))
  const hint=next?next[1].label+'还需 '+shortfall(s.people[id],next[1].needs):'心意已明，结伴散步时可以告白'
  return {label,hint,couple:false}
}
function shortfall(p,[favor,love]){
  return [p.favor<favor?'好感 '+(favor-p.favor):'',p.love<love?'恋慕 '+(love-p.love):''].filter(Boolean).join('、')
}
export function planRomance(s,a,kind,id){
  const history=s.routine.bonds[id]??{}
  const used=day(history[kind]??-1)===day(s.minutes)
  if(kind==='gift'){
    if(!used&&s.people[id].favor>=30&&a.taste>0){
      a.love=a.taste===2?5:3
      a.moment=true
      a.detail+=' · 礼物合心意'
    }
    return
  }
  if(!Object.hasOwn(intimate,kind))return
  const spec=intimate[kind]
  const {couple}=relationship(s,id)
  if(kind==='confess'&&couple)throw Error('已经是恋人')
  if(kind==='kiss'&&!couple)throw Error('成为恋人后解锁')
  if(spec.coupleOnly&&!couple)throw Error('成为恋人后解锁')
  if(spec.partnerAlways&&s.partner!==id)throw Error('请先邀请对方结伴散步')
  if(spec.roomOnly&&!s.room)throw Error('请回到自宅自室')
  if(spec.indoor&&!indoors(s))throw Error('请在室内进行')
  if(spec.needs){
    const need=shortfall(s.people[id],spec.needs)
    if(need&&!couple)throw Error('还需 '+need)
  }
  if(s.partner!==null&&s.partner!==id)throw Error('请先与同行者道别')
  if(s.partner!==id&&workShift(s.minutes,id))throw Error('等对方收工后再来吧')
  if(!couple&&kind!=='heartTalk'&&s.partner!==id)throw Error('请先邀请对方结伴散步')
  a.moment=true
  if(spec.detail)a.detail=spec.detail
  if(kind==='confess')a.detail='彼此接受了告白，正式成为恋人'
  if(kind==='holdHands'&&s.room)a.response='她握住你的手，挨着你坐了下来。「这样就很好。」'
}
export function rememberMoment(s,a,id,kind){
  if(!a.moment)return
  const record=s.routine.bonds[id]??={}
  record[kind]=s.minutes
}
