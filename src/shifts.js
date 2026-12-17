import hours from './twHours.json' with {type:'json'}
import card from './card.json' with {type:'json'}

// CSV/Chara 工作情報，按本作地图归并。周一为 1，跨午夜的班次归前一天。
const shifts = [
 [1,'1234567',6,8,1,'鸟居与参道','清扫参道'],
 [2,'12345',18,21,1,'神社缘侧','料理家务'],
 [8,'12345',6,12,1,'鸟居与参道','整理研究记录'],
 [9,'12345',11,17,1,'鸟居与参道','研究遗迹'],
 [15,'135',8,12,5,'红魔馆大厅','准备餐食'],
 [15,'135',17,19,5,'红魔馆大厅','准备晚餐'],
 [23,'3',13,16,0,'集市','采购食材'],
 [29,'5',13,19,4,'天狗聚落','撰写报道'],
 [31,'25',12,16,0,'村中大街','招募参拜者'],
 [36,'12345',7,12,10,'地底长桥','管理怨灵'],
 [37,'1234567',10,13,10,'地底长桥','照看炉心'],
 [42,'6',17,22,4,'天狗聚落','经营照相馆'],
 [52,'4',10,18,6,'永远亭药房','配药'],
 [52,'2',10,15,0,'村中大街','出售药草'],
 [55,'14',12,16,0,'村中大街','招募信众'],
 [58,'12345',6,12,5,'红魔馆大厅','门前值守'],
 [60,'1234567',13,18,10,'地底长桥','守桥'],
 [62,'1234567',13,14,6,'永远亭药房','照料盆栽'],
 [67,'12345',8,14,0,'寺子屋','在寺子屋讲课'],
 [72,'123456',10,18,6,'永远亭药房','接诊'],
 [76,'135',10,16,9,'三途川渡口','摆渡'],
 [85,'24',7,12,7,'命莲寺山门','清扫寺院'],
 [87,'12345',5,12,7,'大雄宝殿','主持早课'],
 [92,'36',12,16,0,'村中大街','招募信众'],
 [103,'14',7,11,10,'旧都街道','料理家务'],
 [129,'12345',9,15,9,'三途川渡口','关口值守'],
 [134,'34567',18,2,0,'鲵吞亭','在鲵吞亭招呼客人']
]
const records=card.roster.map(r=>hours[r.name])
const jobs=records.map(r=>shifts.filter(row=>row[0]===r?.id))
export const clockText=m=>[Math.floor(m/60)%24,m%60].map(n=>String(n).padStart(2,'0')).join(':')
const between=(t,start,end)=>start<end?t>=start&&t<end:t>=start||t<end
export function workShift(m,id){
  const h=m%1440/60
  return jobs[id].find(([,days,start,end])=>{
    const day=Math.floor(m/1440)-(start>end&&h<end?1:0)
    return day>=0&&days.includes(String(day%7+1))&&between(h,start,end)
  })
}
export function adjustedDuty(m,id,normal){
  const r=records[id]
  if(!r)return normal
  const shift=workShift(m,id)
  if(shift)return [shift[2],shift[4],shift[6],shift[5]]
  const t=m%1440
  if(!between(t,r.wake,r.sleep))return [r.sleep/60,-1,'休息']
  const {home,guest}=card.roster[id]
  if(guest)return between(t,r.arrive,r.leave)?[r.arrive/60,home,'短暂来访']:[r.leave/60,-1,'外出']
  if(r.id===67&&normal[2]==='在寺子屋讲课')return [8,0,'整理教案','寺子屋']
  return normal[1]<0?[r.wake/60,home,'自由活动']:normal
}
export function hoursText(id){
  const r=records[id]
  if(!r)return '依照个人日程活动'
  return '起床 '+clockText(r.wake)+' · 就寝 '+clockText(r.sleep)+(card.roster[id].guest?' · 来访 '+clockText(r.arrive)+'–'+clockText(r.leave):'')
}
