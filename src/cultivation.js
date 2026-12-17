import {ratings} from './ratings.js'
import {cast} from './atlas.js'

export const powerName={spirit:'灵力',magic:'魔力'}
export const pathLimit=10000
export const lessonCost=1000,lessonFavor=50
const spiritTeachers=new Set('博丽灵梦 丰聪耳神子 物部布都 苏我屠自古 霍青娥 宫古芳香 比那名居天子'.split(' '))
const magicTeachers=new Set(('雾雨魔理沙 圣白莲 云居一轮 村纱水蜜 寅丸星 纳兹琳 多多良小伞 封兽鵺 幽谷响子 二岩猒藏 '+
  '八云紫 八云蓝 橙 风见幽香 伊吹萃香 星熊勇仪 水桥帕露西 古明地觉 古明地恋 火焰猫燐 灵乌路空 黑谷山女 琪斯美 饕餮尤魔 '+
  '高丽野阿吽 鬼人正邪 上白泽慧音 奥野田美宵 朱鹭子 蕾米莉亚·斯卡蕾特 芙兰朵露·斯卡蕾特 帕秋莉·诺蕾姬 小恶魔 红美铃 若鹭姬 蕾蒂·霍瓦特洛克 '+
  '铃仙·优昙华院·因幡 因幡帝 米斯蒂娅·萝蕾拉 今泉影狼 梅蒂欣·梅兰可莉 爱丽丝·玛格特洛依德 露米娅 莉格露·奈特巴格 '+
  '九十九弁弁 九十九八桥 堀川雷鼓 射命丸文 姬海棠果 犬走椛 河城荷取 坂田合欢 饭纲丸龙 菅牧典 姬虫百百世 山城高岭 豪德寺三花 驹草山如 永江衣玖 哆来咪·苏伊特 孙美天 三头慧之子 吉吊八千慧 骊驹早鬼').split(' '))
const spiritUsers=new Set('东风谷早苗 八坂神奈子 泄矢诹访子 四季映姬·亚玛萨那度 茨木华扇 魂魄妖梦 西行寺幽幽子 小野冢小町 键山雏 秋静叶 秋穰子 摩多罗隐岐奈 绵月依姬 绵月丰姬 稀神探女 纯狐 依神女苑 依神紫苑 秦心 玉造魅须丸 天弓千亦 埴安神袿姬 庭渡久侘歌 矢田寺成美'.split(' '))
// NPC 永远只持有一系。归属与战斗强度采用本作平衡设定。
export const practitioners=cast.map(([name],id)=>{
  const teaches=spiritTeachers.has(name)?'spirit':magicTeachers.has(name)?'magic':null
  const type=teaches??(spiritUsers.has(name)?'spirit':'magic')
  const [power,technique]=ratings[name]
  return {id,name,type,power,technique,teaches}
})
export const initialPath=()=>({spirit:100,magic:0,spiritSpent:0,magicSpent:0,spiritLesson:-1,magicLesson:-1,practice:-1})
// 旧档只记请教日期。优先读当天的行动标题，日志已滚出时按唯一已入门的流派判断。
function legacyLessons(path,log){
  const days={spiritLesson:-1,magicLesson:-1}
  if(path.lesson<0)return days
  const entry=log.map(line=>/^第 (\d+) 日[ 　]\d{2}:\d{2}[ 　]向[^　\n]+请教(灵力|魔力)[ 　]/.exec(line))
    .find(match=>match&&Number(match[1])===path.lesson+1)
  if(entry?.[2]==='灵力'||(!entry&&path.magic===0))days.spiritLesson=path.lesson
  else if(entry?.[2]==='魔力'||(!entry&&path.spirit===100))days.magicLesson=path.lesson
  return days
}
export function readPath(path=initialPath(),minutes,log=[]){
  const validDay=d=>Number.isSafeInteger(d)&&d>=-1&&d<=Math.floor(minutes/1440)
  if(!path||!['spirit','magic'].every(k=>Number.isSafeInteger(path[k]))||
    path.spirit<100||path.spirit>pathLimit||path.magic<0||path.magic>pathLimit||
    !validDay(path.practice)||('lesson' in path&&!validDay(path.lesson)))throw Error('修行记录无效')
  const {spiritLesson,magicLesson}='lesson' in path&&!('spiritLesson' in path||'magicLesson' in path)
    ?legacyLessons(path,log):path
  if(!validDay(spiritLesson)||!validDay(magicLesson))throw Error('修行记录无效')
  const {spiritSpent=0,magicSpent=0}=path
  if(!Number.isSafeInteger(spiritSpent)||spiritSpent<0||spiritSpent>path.spirit||
    !Number.isSafeInteger(magicSpent)||magicSpent<0||magicSpent>path.magic)throw Error('修行余量无效')
  return {spirit:path.spirit,magic:path.magic,spiritSpent,magicSpent,spiritLesson,magicLesson,practice:path.practice}
}
// 修行记录保存永久上限和未恢复的消耗，突破时当前值与上限同步增加。
export const currentPower=(path,type)=>path[type]-(path[type+'Spent']??0)
export const duelPercent=20,meditatePercent=40,meditationLimit=3
export function powerChange(path,restoring,percent=restoring?meditatePercent:duelPercent){
  const change={}
  for(const type of ['spirit','magic']){
    const current=currentPower(path,type)
    const amount=Math.ceil(path[type]*percent/100)
    if(restoring&&current<path[type])change[type]=Math.min(path[type]-current,amount)
    if(!restoring&&current>0)change[type]=-Math.min(current,amount)
  }
  return change
}
export const maxStamina=s=>1500+((s.path?.spirit??100)-100)*5
export const learned=(path,type)=>path[type]>(type==='spirit'?100:0)
export function practiceSite(s){
  if(s.room)return 'home'
  if(s.spot?.startsWith('神灵庙'))return 'spirit'
  if(s.place===7)return 'magic'
  if(s.place===4)return 'summit'
  return null
}
export function practiceGain(s,type){
  const site=practiceSite(s)
  return !site?0:site===type?10:site==='summit'?8:5
}
export function pathPlan(s,a,kind,id){
  const today=Math.floor(s.minutes/1440)
  const study=kind==='lesson'
  if(!study&&s.path.practice===today)throw Error('今日已修行过')
  if(!study&&!practiceSite(s))throw Error('请在自宅、神灵庙、命莲寺或山顶修行')
  if(kind==='practiceBase'){
    if(learned(s.path,'spirit')||learned(s.path,'magic'))throw Error('请选择已学会的修行方向')
    a.pathChange={day:today,field:'practice'}
    a.detail='战斗经验 +2'
    return
  }
  const type=study?practitioners[id]?.teaches:kind==='practiceSpirit'?'spirit':'magic'
  if(!type)throw Error('对方不传授修行')
  if(study){
    if(s.path[type+'Lesson']===today)throw Error('今日已请教过')
    if(s.people[id].favor<lessonFavor)a.money=-lessonCost
    a.label='向'+cast[id][0]+'请教'+powerName[type]
    a.response=cast[id][0]+'陪你练习了'+powerName[type]+'的运用。'
  }else if(!learned(s.path,type))throw Error('请先请教对应的老师')
  const base=study?10:practiceGain(s,type)
  const gain=Math.min(pathLimit-s.path[type],Math.floor(base*Math.max(1,s.path[type]/200)))
  if(!gain)throw Error('已达到修行上限')
  a.pathChange={type,gain,day:today,field:study?type+'Lesson':'practice'}
  a.detail=powerName[type]+' +'+gain+' 匹'+(type==='spirit'?' · 体力上限 +'+gain*5:'')+' · 战斗经验 +'+a.skillExp
}
