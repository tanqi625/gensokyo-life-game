import {cast} from './atlas.js'

const idOf=name=>{
  const id=cast.findIndex(r=>r[0]===name)
  if(id<0)throw Error('未知角色：'+name)
  return id
}

// TW 4.881 各区域 DEFAULT_OWNER_x 的默认房东。
const defaultNames=[
  '稗田阿求','博丽灵梦','雾雨魔理沙','茨木华扇','八坂神奈子','蕾米莉亚·斯卡蕾特',
  '八意永琳','圣白莲','绵月丰姬','西行寺幽幽子','古明地觉'
]
export const defaultOwners=defaultNames.map(idOf)

// TW 4.881 CSV 中带「大家候補」的角色及其居住必要信賴度；信賴度在本作以好感度代替。
// [区域, 角色名, 必要好感]
const pairs=[
  [1,'桑妮·米尔克',10],[1,'冈崎梦美',20],
  [2,'爱丽丝·玛格特洛依德',60],[2,'艾伦',20],[2,'神绮',20],
  [3,'茨木华扇',40],[3,'秋静叶',40],[3,'秋穰子',40],
  [4,'八坂神奈子',40],[4,'泄矢诹访子',40],[4,'比那名居天子',20],
  [6,'蓬莱山辉夜',20],[6,'风见幽香',20],[6,'八意永琳',20],
  [7,'圣白莲',0],[7,'丰聪耳神子',40],
  [8,'绵月丰姬',40],[8,'哆来咪·苏伊特',40],[8,'纯狐',40],
  [9,'八云紫',60],[9,'四季映姬·亚玛萨那度',60],[9,'西行寺幽幽子',40],
  [10,'古明地觉',60]
]
// 轻量化：原版居住必要信賴度为 50/100/200/300，本作按 1/5 换算并改为好感门槛。
export const landlordsByPlace=Array.from({length:11},()=>[])
for(const [place,name,trust] of pairs){
  const id=idOf(name)
  landlordsByPlace[place].push({place,id,trust,name})
}
for(const list of landlordsByPlace)list.sort((a,b)=>a.id-b.id)

export const landlordsFor=place=>landlordsByPlace[place]??[]
export const defaultOwner=place=>defaultOwners[place]
export const lodgingOption=(place,id)=>landlordsFor(place).find(c=>c.id===id)??null
export function homeLabel(player){
  if(!player)return ''
  if(player.lodging!==null&&player.lodging!==undefined)return '借住于'+cast[player.lodging][0]+'处'
  const owner=defaultOwners[player.home]
  return owner==null?'自宅':'自宅 · 房东'+cast[owner][0]
}
