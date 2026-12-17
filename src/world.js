import {describe} from './spots.js'
import {nearbyAt,activity} from './visits.js'
import {cardContext} from './residents.js'
import {residents,places,cast,duty,atlas,scenes} from './atlas.js'
export * from './atlas.js'
const lore=[
 [/结界|外界|迷路/,'博丽大结界隔开幻想乡与外界。外来物品罕见，村民对其用途常有不同猜测。'],
 [/符卡|弹幕|决斗/,'符卡规则让冲突可以按约定的形式较量，招式有名称，胜负也讲究美感。'],
 [/异变|异常|怪事/,'大范围异常才可能称作异变。没有亲眼见证的消息应说明出处，勿把传闻当作事实。'],
 [/天狗|报纸|河童/,'天狗经营新闻，河童擅长工程。山里的消息传到人里时往往已被添油加醋。'],
 [/付丧神|妖怪|人类/,'久用的器物可能成为付丧神。人妖交往因地点而异，村里的规矩与山野不同。'],
 [/冥界|幽灵|西行妖/,'冥界与现世有别，幽灵可以往来。西行妖不是寻常的赏花树。']
]
export function worldbook(s,id,text,{notes=s.people[id].notes}={}){
  const r=residents[id]
  const context=text+' '+notes.slice(-1).join('')
  return ['幻想乡与外界隔着大结界。人类、妖怪与神明各有生活。',
    ...cardContext(id,s.place,context),
    '本回合互动对象为'+r[0]+'。若条目含多人，仅使用对应成员的身份和口吻。\n'+r[3],
    '所在地：'+places[s.place]+(s.room?' · 玩家自宅。你正和玩家在榻榻米房间里，矮桌旁只有你们两人。':(s.spot?' · '+s.spot:'')+'。'+(describe(s)||scenes[s.place])+atlas[s.place][2]),
    '此刻正在'+activity(s,id,duty(s.minutes,id)[2])+'。在场：'+nearbyAt(s).map(i=>cast[i][0]).join('、'),
    ...atlas.filter(([name],i)=>i!==s.place&&name.split('·').some(part=>context.includes(part))).slice(0,3).map(a=>a[0]+'：'+a[2]),
    ...lore.filter(([pattern])=>pattern.test(context)).map(([,info])=>info)
  ].join('\n')
}