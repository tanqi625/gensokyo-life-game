import {meditationLimit,powerName,powerChange,initialPath,readPath,maxStamina,pathPlan,practiceSite} from './cultivation.js'
import {quickDuel,replay} from './duel.js'
import {intimate,planRomance,rememberMoment,readBonds} from './romance.js'
import {emptyPay,readPay,woodBag,trades,tradePlan,payday,helpPay} from './income.js'
import {catalogue,souvenirs} from './catalogue.js'
import {careDefaults,readCare,dustAt,sweepPlan,giftPlan,teaPlan,settleCare,teas} from './care.js'
import {workShift,clockText} from './shifts.js'
import {entrance,hasSpot,indoors,spots,isPrivate,facilities,isIndoorSpot,canCook,kitchenSpots} from './spots.js'
import {isHere,eventAction,visitor,nearbyAt,requestRoom,job} from './visits.js'
import {cast,places} from './world.js'
import {landlordsFor,defaultOwner} from './housing.js'
import {playDefaults,readPlay,skillLevel,firstEmptyPlot,maturePlot,plantedPlots,fortuneForDay,fortuneToday,farmYield,settlePlay,advanceDay,gainSkill,seeds} from './play.js'

export const day=m=>Math.floor(m/1440)
export function calendar(m,place=0){
  const d=day(m),season=Math.floor(d/31)%4
  const h=Math.floor(m/60)%24,slot=Math.floor(h/3)
  const climate=[0,0,5,9,18,0,8,0,38,47,26][place]
  const sky=(d*37+Math.floor(d/3)*13+climate+[29,11,0,17,43,31,9,54][slot])%100
  const weather=sky<46?'晴朗':sky<68?'多云':season===3?'落雪':sky>=90?'大雨':'下雨'
  const period=['深夜','拂晓','早间','上午','午后','傍晚','入夜','深夜'][slot]
  const seasonName='春夏秋冬'[season],monthDay=d%31+1,weekday='周'+'一二三四五六日'[d%7]
  return {seasonName,monthDay,weekday,date:seasonName+' · '+monthDay+'日 '+weekday,
    period,weather,wet:sky>=68,h}
}
// TW 跨区移动时间表（博,寺,里,湖,竹,森,川,山,守,地,月）。
const twTimes=[
  [0,30,20,50,40,50,70,40,60,20,120],
  [30,0,10,40,20,40,60,70,90,50,110],
  [20,10,0,30,20,30,50,60,80,40,100],
  [50,40,30,0,50,30,50,30,50,50,70],
  [40,20,20,50,0,50,70,80,100,60,120],
  [50,40,30,30,50,0,20,60,80,70,100],
  [70,60,50,50,70,20,0,30,50,50,70],
  [80,70,60,30,80,60,30,0,20,20,40],
  [100,90,80,50,100,80,50,20,0,40,20],
  [20,50,40,50,60,70,50,20,40,0,60],
  [120,110,100,70,120,100,70,40,20,60,0]
]
// 本作 11 个大区到 TW 原版区域的映射：里,博,森,山,守,湖,竹,寺,月,川,地。
const regionMap=[2,0,5,7,8,3,4,1,10,6,9]
export function travel(s,to=s.place){
  const {weather,wet}=calendar(s.minutes,s.place)
  const factor=({'下雨':1.2,'大雨':2,'落雪':1.5})[weather]??1
  const base=to===undefined||to===s.place?30:twTimes[regionMap[s.place]][regionMap[to]]
  return {time:Math.ceil(base*factor),cost:wet&&!s.bag.折伞?50:30}
}
const routine=()=>({bonds:{},...emptyPay(),...careDefaults(),study:0,music:0,meditations:0,nap:-1,serveTea:{},meal:{},help:{},perform:{}})
function readRoutine(s){
  const r=s.routine===undefined?routine():s.routine
  const count=n=>Number.isSafeInteger(n)&&n>=0
  if(!r||!count(r.study)||!count(r.music)||!Number.isInteger(r.nap)||r.nap< -1||r.nap>day(s.minutes))
    throw Error('生活记录无效')
  const {meditations=0}=r
  if(!count(meditations)||meditations>meditationLimit)throw Error('冥想记录无效')
  for(const k of ['serveTea','meal','help','perform']){
    const entries=r[k]
    if(!entries||typeof entries!=='object'||Array.isArray(entries)||Object.entries(entries).some(([id,t])=>
      !/^([1-9]\d*|0)$/.test(id)||!cast[id]||!count(t)||t>s.minutes))throw Error('行动记录无效')
  }
  return readCare(readPay({...r,meditations,bonds:readBonds(r.bonds,s.minutes)},s.bag),s.minutes)
}
const newItems=Object.fromEntries(Object.keys(souvenirs).map(k=>[k,0]))
export const initialLife=()=>({
  path:initialPath(),stamina:1500,money:3000,
  bag:{...woodBag,...newItems,伐木锯:0,粗茶:3,竹扫帚:1,基础食材:2,鲜鱼:0,饭团:0,烤鱼:0,团子:0,折伞:0,吉他:0,
    蔬菜种子:0,药草种子:0,蔬菜:0,蘑菇:0,药草:0,药水:0,蘑菇饭:0,蔬菜汤:0},
  gifts:[],dates:[],routine:routine(),play:playDefaults()
})
export function checkLife(s){
  const num=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max
  const defaults=initialLife()
  const items=Object.keys(defaults.bag)
  if(s.bag)s={...s,bag:{...defaults.bag,...s.bag}}
  const path=readPath(s.path,s.minutes,s.log)
  if(!num(s.stamina,maxStamina({path}))||!num(s.money,Number.MAX_SAFE_INTEGER)||
    !s.bag||Object.keys(s.bag).length!==items.length||!items.every(k=>num(s.bag[k],Number.MAX_SAFE_INTEGER))||
    ![s.gifts,s.dates].every(a=>Array.isArray(a)&&a.length===new Set(a).size&&a.every(id=>num(id,cast.length-1))))
    throw Error('生活数据格式错误')
  const {stamina,money,bag,gifts,dates}=s
  return {path,stamina,money,bag,gifts,dates,routine:readRoutine(s),play:readPlay(s.play,s.minutes)}
}
export const actions={
  ...intimate,
  ...trades,
  nap:{label:'午睡',time:90,stamina:300},
  sky:{label:'眺望天空',time:1},
  study:{label:'学习',time:60,stamina:-50},
  perform:{label:'演奏吉他',time:30,stamina:-100},
  serveTea:{label:'为对方泡茶',time:20,stamina:-20,items:{粗茶:-1},favor:12},
  help:{label:'帮忙干活',time:30,stamina:-50,favor:15},
  meal:{label:'招待吃饭',time:20,favor:15},
  lesson:{label:'请教',time:40,stamina:-60,favor:1,skillExp:1},
  practiceBase:{label:'基础修行',time:60,stamina:-100,skillExp:2},
  practiceSpirit:{label:'修炼灵力',time:60,stamina:-100,skillExp:2},
  practiceMagic:{label:'修炼魔力',time:60,stamina:-100,skillExp:2},
  danmaku:{label:'弹幕胜负',time:40,stamina:-60,favor:1},
  talk:{label:'交谈',time:10,favor:10},
  date:{label:'结伴散步',time:60,stamina:-40,favor:6,love:12},
  procure:{label:'采购食材 × 6',time:30,sites:['集市'],hours:[8,18],money:-750,items:{基础食材:6}},
  clinic:{label:'请永琳诊察',time:30,sites:['永远亭药房'],money:-500,stamina:600},
  dessert:{label:'甜品店约会',time:60,sites:['村中大街'],money:-1500,favor:15,love:20},
  dinner:{label:'请吃饭',time:60,sites:['鲵吞亭','竹林小径','旧都街道'],money:-1500,favor:18,love:18,stamina:500},
  picnic:{label:'共享便当',sites:['鸟居与参道','森林小径','山脚溪流','山顶湖畔','雾之湖畔','命莲寺山门','梦境回廊','白玉楼庭院'],time:60,items:{饭团:-1},favor:10,love:14},
  gift:{label:'送礼',time:10,favor:8},
  clean:{label:'帮忙打扫',time:30,stamina:-30,favor:10},
  walk:{label:'步行',time:5},
  leave:{label:'出门',time:0},
  home:{label:'回到自宅',time:0},
  moveHome:{label:'搬家',time:0},
  move:{label:'移动',time:30,stamina:-30},
  rest:{label:'小憩',time:30,stamina:300},
  meditate:{label:'冥想',time:10},
  wait:{label:'等候',time:20},
  tea:{label:'喝茶',time:15,stamina:120,items:{粗茶:-1}},
  sleep:{label:'就寝'},
  work:{sites:['村中大街','集市'],label:'打零工',time:120,areas:[0],hours:[8,18],stamina:-150,wages:650},
  bathe:{label:'泡澡',time:45,sites:facilities.bath,money:-50,stamina:300},
  train:{label:'战斗修行',time:60,sites:facilities.training,stamina:-200,skillExp:2},
  gather:{sites:['森林小径','山脚溪流','竹林小径','山麓树海','古木的大树','再思之道','无缘塚','斜角的竹林','兔的洞穴'],label:'采集',time:45,areas:[2,3,6],stamina:-60,items:{基础食材:2}},
  mushroomGather:{sites:['森林小径','古木的大树','再思之道','无名之丘','山麓树海','兔的洞穴','无缘塚'],label:'采蘑菇',time:40,stamina:-40,items:{蘑菇:1}},
  gatherHerbs:{sites:['山脚溪流','山顶湖畔','山麓树海','玄武之泽','绝景之丘','九天瀑布','无名之丘','太阳花田','墓地','中有之道','彼岸','桃林～砂浜','再思之道','兔的洞穴','倒垂的柳树下'],label:'采药草',time:40,stamina:-40,items:{药草:1}},
  fish:{sites:['山脚溪流','雾之湖畔','三途川渡口','玄武之泽','大蛤蟆之池','倒垂的柳树下','桃林～砂浜','宁静海'],label:'钓鱼',time:60,areas:[3,5,9],stamina:-70,items:{鲜鱼:1}},
  plant:{label:'播种',time:10,stamina:-10,home:true},
  water:{label:'浇水',time:10,stamina:-10,home:true},
  harvest:{label:'收获',time:20,stamina:-20,home:true},
  alchemy:{label:'调和药水',time:30,sites:['永远亭药房','香霖堂','雾雨魔法店','间歇泉地下中枢','河童工坊'],stamina:-20,items:{药草:-1,药水:1}},
  omikuji:{label:'抽御神签',time:5,sites:['神社缘侧','神社本堂','守矢神社境内','守矢神社本殿'],money:-20},
  rice:{label:'捏饭团',time:30,items:{基础食材:-1,饭团:2}},
  grill:{label:'烤鱼',time:30,items:{鲜鱼:-1,烤鱼:1}},
  cookMushroomRice:{label:'做蘑菇饭',time:30,items:{基础食材:-1,蘑菇:-1,蘑菇饭:1}},
  cookVegetableSoup:{label:'做蔬菜汤',time:30,items:{基础食材:-1,蔬菜:-1,蔬菜汤:1}},
  eat:{label:'吃饭团',time:20,items:{饭团:-1},stamina:300},
  dine:{label:'吃烤鱼',time:40,items:{烤鱼:-1},stamina:480},
  snack:{label:'吃团子',time:20,items:{团子:-1},stamina:80},
  eatMushroomRice:{label:'吃蘑菇饭',time:20,items:{蘑菇饭:-1},stamina:420},
  eatVegetableSoup:{label:'喝蔬菜汤',time:20,items:{蔬菜汤:-1},stamina:260},
  drinkPotion:{label:'喝药水',time:5,items:{药水:-1},stamina:500}
}
export const prices={伐木锯:9000,粗茶:80,基础食材:150,团子:120,折伞:600,吉他:6000,蔬菜种子:50,药草种子:80,药草:120,...souvenirs}
export const gifts=Object.keys(catalogue)
// 将原版商铺归入现有地点，菜单和行动校验共用同一份清单。
export const shops={
  集市:['基础食材','粗茶','红茶','团子','折伞','吉他','蔬菜种子','药草种子','伐木锯'],
  铃奈庵:['古书','押花书签'],神社缘侧:['樱花御守','粗茶','团子'],
  香霖堂:['星纹魔法书','古书','绒布人偶','银怀表','药草'],
  河童工坊:['八音盒','折伞','吉他','伐木锯'],天狗聚落:['押花书签','古书'],
  红魔馆大厅:['红茶','陶瓷茶杯','银怀表'],大雄宝殿:['樱花御守','团子'],
  月都街道:['陶瓷茶杯','绒布人偶','八音盒'],旧都街道:['基础食材','粗茶','团子'],
  鲵吞亭:['团子','粗茶'],红魔馆食堂:['红茶','陶瓷茶杯','团子'],
  守矢神社本殿:['樱花御守','团子','粗茶'],玉兔之街:['团子','粗茶','樱花御守'],
  永远亭药房:['药草']
}
for(const [item,price] of Object.entries(prices)){
  const sites=Object.keys(shops).filter(name=>shops[name].includes(item))
  const areas=spots.flatMap((rows,i)=>rows.some(([name])=>sites.includes(name))?[i]:[])
  actions['buy'+item]={sites,label:'买'+item,time:5,areas,hours:[8,18],money:-price,items:{[item]:1}}
}
export const outings=['picnic','dessert','dinner']
export const isDate=k=>k==='date'||outings.includes(k)
export const libraries=facilities.library
export function services(spot){
  const labels=[]
  const add=label=>{if(label&&!labels.includes(label))labels.push(label)}
  if(spot==='村中大街')add('来访委托')
  if(spot==='集市')add('采购食材')
  if(spot==='集市')add('木材商 9–18 时')
  if(spot==='集市')add('摆摊 · 鱼获、农产、料理、药水')
  if(shops[spot])add(spot==='集市'?'商店':'商店 · '+shops[spot].join('、'))
  if(libraries.includes(spot))add('学习 30 分')
  if(spot==='地底长桥')add('守桥帮工 13–18 时')
  if(facilities.bath.includes(spot))add('泡澡')
  if(facilities.training.includes(spot))add('战斗修行')
  for(const k of ['work','gather','mushroomGather','gatherHerbs','fish','bathe','train','alchemy','omikuji','chop','clinic',...outings]){
    if(actions[k].sites?.includes(spot))add(k==='chop'?(spot.includes('竹林')?'砍竹':'砍树')+' 6–18 时':actions[k].label)
  }
  if(kitchenSpots.has(spot))add('厨房可料理')
  else if(isIndoorSpot(spot))add('室内休憩')
  else add('眺望天空')
  return labels
}
export function plan(s,{kind,id,to,item,spot,group,duel}){
  const spec=['accept','decline','report','farewell'].includes(kind)?eventAction(s,kind):Object.hasOwn(actions,kind)&&actions[kind]
  if(!spec)throw Error('未知行动')
  const {h,wet}=calendar(s.minutes,s.place)
  const a={...spec,items:{...spec.items}}
  if(s.player&&kind==='sleep'&&(!s.room||s.place!==s.player.home))throw Error('请先回到自宅再就寝')
  if(s.player&&['rice','grill','cookMushroomRice','cookVegetableSoup'].includes(kind)&&!canCook(s))throw Error('这里没有厨房，无法料理')
  if(kind==='clean'){
    if(isPrivate(s.spot)){
      if(!s.request||s.request.done)throw Error('私室已打扫，请交付委托')
      if(id!==s.request.issuer||!isHere(s,id))throw Error('请等房主回来一起打扫')
    }
    sweepPlan(s,a,id)
    if(isPrivate(s.spot)&&s.minutes+a.time>=job(s).until)throw Error('来不及在期限前完成打扫')
    a.swept??=dustAt(s)
    const delta=payday(s,a.swept).total-payday(s).total
    if(a.swept)a.detail+=' · 清除污垢 '+a.swept+' · 待结 +'+delta+' 円'
  }
  if(kind==='tea'){
    const leaf=item??'粗茶'
    if(!teas.includes(leaf))throw Error('请选择茶叶')
    a.items={[leaf]:-1}
    a.label='喝'+leaf
    if(leaf==='红茶')a.stamina=200
  }
  if(s.room&&!a.home&&(a.areas||a.sites||kind==='date'||(a.favor&&id!==s.partner)||['accept','decline'].includes(kind)))throw Error('请先外出')
  if(a.home&&!s.room)throw Error('请在自宅打理田地')
  if(kind==='leave'&&!s.room)throw Error('已经在外面')
  if(kind==='home'){
    if(!s.player||s.room||s.place!==s.player.home)throw Error('请先回到住址所在区域')
    if(s.partner!==null)a.label='与'+cast[s.partner][0]+'一起回到自宅'
  }
  if(kind==='moveHome'){
    if(!s.player)throw Error('只有玩家可以搬家')
    if(!Number.isInteger(to)||!places[to])throw Error('地点无效')
    if(s.partner!==null)throw Error('同行中不能搬家，请先道别')
    const lodging=id??null
    const option=lodging===null?null:landlordsFor(to).find(c=>c.id===lodging)
    if(lodging!==null&&!option)throw Error('该区域没有可借住的私室')
    if(to===s.player.home&&(s.player.lodging??null)===lodging)throw Error('已经住在那里')
    if(option&&day(s.minutes)>0&&s.people[option.id].favor<option.trust)
      throw Error('好感不足，需要达到 '+option.trust+' 才能借住')
    a.to=to
    a.lodging=lodging
    a.label='搬家 · '+places[to]+(lodging===null?' · 自宅':' · 借住'+cast[lodging][0]+'处')
    a.detail=lodging===null?'入住默认住所（房东'+cast[defaultOwner(to)][0]+'）':'借住于'+cast[lodging][0]+'的私室'
  }
  if(a.areas&&!a.areas.includes(s.place))throw Error('请前往'+a.areas.map(i=>places[i]).join('、'))
  if(a.sites&&(s.spot||Object.hasOwn(trades,kind))&&!a.sites.includes(s.spot))throw Error('请前往'+a.sites.join('、'))
  if(a.hours&&(h<a.hours[0]||h>=a.hours[1]))throw Error('受理时间 08:00–18:00')
  if(Object.hasOwn(trades,kind)){
    tradePlan(s,a,kind,day(s.minutes),calendar(s.minutes,s.place).weather)
  }
  if(kind==='plant'){
    const seed=['蔬菜种子','药草种子'].includes(item)?item:
      (s.bag.蔬菜种子>0?'蔬菜种子':s.bag.药草种子>0?'药草种子':null)
    if(!seed||s.bag[seed]<=0)throw Error('缺少种子')
    const plot=firstEmptyPlot(s)
    if(plot<0)throw Error('田里没有空位')
    a.plot=plot
    a.crop=seeds[seed]
    a.items={[seed]:-1}
    a.label='播种 · '+a.crop
    a.detail='在'+(plot+1)+'号田播下'+seed
  }
  if(kind==='water'){
    const plots=plantedPlots(s).filter(i=>!s.play.farm[i].watered)
    if(!plantedPlots(s).length)throw Error('田里没有作物')
    if(!plots.length)throw Error('今天已经浇过水')
    a.plots=plots
    a.detail='给'+plots.map(i=>(i+1)+'号田').join('、')+'浇了水'
  }
  if(kind==='harvest'){
    const plot=maturePlot(s)
    if(plot<0)throw Error('还没有成熟的作物')
    const crop=s.play.farm[plot].crop
    const yieldCount=farmYield(crop,s)
    a.plot=plot
    a.crop=crop
    a.items={[crop]:yieldCount}
    a.label='收获 · '+crop
    a.detail='从'+(plot+1)+'号田收获'+crop+' × '+yieldCount
  }
  if(kind==='alchemy'){
    a.items={药草:-1,药水:1+Math.floor(skillLevel(s.play.skills.alchemy)/3)}
    a.label='调和 · 药水'
    a.detail='药草 → 药水 × '+a.items.药水
  }
  if(kind==='omikuji'){
    if(s.play.omikuji.day===day(s.minutes))throw Error('今天已抽过御神签')
    const result=fortuneForDay(day(s.minutes))
    a.omikuji={day:day(s.minutes),...result}
    a.label='抽御神签 · '+result.label
    a.detail=result.luck>=2?'运势不错：采集与钓鱼更易多得一份':result.luck<0?'运势低迷：今日行事多加小心':'今日运势平稳'
  }
  if(kind==='bathe'){
    a.label='泡澡 · '+s.spot
    a.detail='热汤洗去疲惫 · 体力恢复 300'
  }
  if(kind==='practiceSpirit'||kind==='practiceMagic'||kind==='practiceBase')pathPlan(s,a,kind,id)
  if(kind==='train'){
    a.label='战斗修行 · '+s.spot
    a.detail='切磋符卡与体术 · 战斗经验 +'+(a.skillExp??1)
  }
  if(kind==='move'){
    if(!Number.isInteger(to)||!places[to]||s.place===to)throw Error('地点无效')
    a.label='前往'+places[to]
    a.time=travel(s,to).time
    a.stamina=-travel(s,to).cost
  }
  if(kind==='walk'&&(!s.player||s.room||spot===s.spot))throw Error('请选择区内其他地点')
  if(s.player&&['move','walk','leave'].includes(kind)){
    const region=kind==='move'?to:s.place
    a.spot=kind==='walk'?spot:entrance(region)
    if(!hasSpot(region,a.spot)){
      const room=requestRoom(s)
      if(kind!=='walk'||!room||room.place!==region||room.spot!==a.spot)throw Error('区域内地点无效')
      if(s.partner!==null&&s.partner!==s.request.issuer)throw Error('进入私室前，请先与同行者道别')
    }
    if(spot!==undefined&&spot!==a.spot)throw Error('请先到区域入口，再使用区内移动')
    a.label+=' · '+a.spot
  }
  if(kind==='sleep'){
    const clock=s.minutes%1440
    a.time=(clock<480?480:1920)-clock
    a.stamina=maxStamina(s)-s.stamina
    a.powers=powerChange(s.path,true,100)
    const pay=payday(s)
    a.money=pay.total
    if(pay.total)a.label+=' · '+pay.summary
  }
  if(kind==='clinic'){
    const doctor=cast.findIndex(r=>r[0]==='八意永琳')
    if(!isHere(s,doctor)||s.partner===doctor||!workShift(s.minutes,doctor))throw Error('永琳周一至周六 10:00–18:00 接诊')
  }
  if(kind==='meditate'){
    if(!indoors(s))throw Error('请先进入室内')
    a.powers=powerChange(s.path,true)
    if(s.stamina>=maxStamina(s)&&!Object.keys(a.powers).length)throw Error('体力、灵力和魔力已满')
    if(s.routine.meditations>=meditationLimit)throw Error('今日冥想次数已用完')
    a.stamina=s.path.spirit*3
    a.detail='今日剩余 '+(meditationLimit-s.routine.meditations)+' 次'
  }
  if(kind==='nap'){
    if(!s.room||s.place!==s.player?.home)throw Error('只能在自室午睡')
    if(s.routine.nap===day(s.minutes))throw Error('今天已午睡')
    if(h<11||h>=20)throw Error('11:00–20:00 可用')
    if(h>=15)a.label='假寐'
  }
  if((kind==='rest'||kind==='nap')&&s.room&&dustAt(s)<100){
    a.stamina+=50
    a.detail='自室整洁 · 体力额外恢复 50，至多恢复至上限'
  }
  if(kind==='sky'){
    if(indoors(s))throw Error('请先到户外')
    const next=(Math.floor(s.minutes/180)+1)*180
    const now=calendar(s.minutes,s.place)
    a.label+=' · '+now.period+now.weather+'，'+clockText(next)+' 预计'+calendar(next,s.place).weather
  }
  if(kind==='study'){
    if(!indoors(s))throw Error('请先进入室内')
    if(libraries.includes(s.spot))a.time=30
    a.label+=' · 学习经验 +1'
  }
  if(kind==='work'){
    a.wages+=Math.min(5,Math.floor(s.routine.study/3))*50
    a.detail='就寝结算 '+a.wages+' 円'
  }
  if(kind==='buy伐木锯'){
    if(s.bag.伐木锯)throw Error('已有伐木锯')
    a.detail='永久降低砍树和砍竹的体力消耗及用时'
  }
  if(kind==='buy吉他'&&s.bag.吉他)throw Error('已有吉他')
  if(kind==='perform'){
    if(!s.bag.吉他)throw Error('可在集市买吉他')
    a.listeners=nearbyAt(s).filter(i=>s.minutes-(s.routine.perform[i]??-90)>=90)
    a.gain=3+Math.min(5,Math.floor(s.routine.music/3))
    a.label+=' · 演奏经验 +1'
  }
  if(kind==='gather'&&wet)a.items.基础食材=1
  if(kind==='gather'&&fortuneToday(s)?.luck>=2)a.items.基础食材=(a.items.基础食材||0)+1
  if(kind==='fish'&&wet)a.items.鲜鱼++
  if(kind==='fish'&&fortuneToday(s)?.luck>=2)a.items.鲜鱼++
  if(kind==='mushroomGather'){
    a.items={蘑菇:wet?2:1}
    if(fortuneToday(s)?.luck>=2)a.items.蘑菇++
    a.detail=wet?'雨后林间菌菇正茂盛 · 运势加成':'林间寻得蘑菇'
  }
  if(kind==='gatherHerbs'){
    a.items={药草:fortuneToday(s)?.luck>=2?2:1}
    a.detail='沿溪与湖畔采到药草'
  }
  if(kind==='buy折伞'&&s.bag.折伞)throw Error('已有折伞')
  if(a.favor){
    if(!Number.isInteger(id)||!cast[id]||!isHere(s,id))throw Error('请先选择在场角色')
    if(kind==='help'){
      const shift=workShift(s.minutes,id)
      if(!shift||s.partner===id||visitor(s.minutes)===id)throw Error('对方目前没有工作')
      if(workShift(s.minutes+a.time-1,id)!==shift)throw Error('不足 30 分钟就收工了')
      a.label='帮忙 · '+shift[6]
      helpPay(s,a,shift)
      a.response=cast[id][0]+(a.wages?'和你并肩忙完手头的活，轻轻舒了口气：「帮大忙了，剩下的我来收尾。」':'和你并肩忙完了义务帮忙，认真向你道了谢。')
    }
    if(kind==='meal'){
      if(!['饭团','烤鱼','团子','蘑菇饭','蔬菜汤'].includes(item))throw Error('请选择食物')
      if(['烤鱼','蘑菇饭'].includes(item)&&!indoors(s))throw Error('请在室内招待正餐')
      if(item==='烤鱼'){a.time=40;a.favor=20}
      if(item==='蘑菇饭'){a.time=30;a.favor=20}
      if(item==='蔬菜汤'){a.time=20;a.favor=18}
      a.items[item]=-1
      a.label='招待吃'+item
      a.response=cast[id][0]+'接过你准备的'+item+'，轻声道了谢，和你一起吃起来。'
    }
    if(kind==='lesson')pathPlan(s,a,kind,id)
    if(kind==='danmaku'){
      a.powers=powerChange(s.path,false)
      if(!Object.keys(a.powers).length)throw Error('灵力与魔力耗尽，请在室内冥想')
      const match=duel===undefined?null:replay(s,id,duel)
      const win=match?match.result==='win':quickDuel(s,id)
      a.favor=win?15:6
      a.skillExp=(win?2:1)+(match?1:0)
      a.label='弹幕胜负 · '+cast[id][0]+(win?' · 胜':' · 负')
      a.detail=(win?'符卡与弹幕的较量中获胜':'符卡较量中落败')+(match?' · 剩余耐久 '+match.life:'')+' · 战斗经验 +'+a.skillExp
      a.response=cast[id][0]+(win?'收起飞散的符札，笑着约你下次再来较量。':'向你伸出手，说刚才那一下反应不错。')
    }
    if(outings.includes(kind)&&s.player){
      if(s.partner!==id)throw Error('请先邀请对方结伴散步')
      if(s.dateStop)throw Error('本次约会已用餐')
      a.label=s.spot+' · '+a.label
    }else if(isDate(kind)){
      if(s.partner!==null)throw Error('请先结束同行')
      if(workShift(s.minutes,id))throw Error('对方正在工作，无法约会')
      if(s.people[id].favor<10)throw Error('需好感 10')
    }
    if(kind==='gift')giftPlan(s,a,id,item)
    if(kind==='serveTea')teaPlan(s,a,id,item,group,nearbyAt(s))
    planRomance(s,a,kind,id)
  }
  for(const [key,name] of [['stamina','体力'],['money','金钱']]){
    if(s[key]+(a[key]||0)<0)throw Error(name+'不足')
  }
  for(const [k,n] of Object.entries(a.items))if(s.bag[k]+n<0)throw Error('缺少'+k)
  if(a.stamina>0)a.stamina=Math.min(a.stamina,maxStamina(s)-s.stamina)
  if(['tea','eat','dine','snack','clinic','drinkPotion','eatMushroomRice','eatVegetableSoup','bathe'].includes(kind)&&!a.stamina)throw Error('无需恢复')
  if(a.favor||a.cups||a.moment){
    a.favor=Math.min(a.favor,1000-s.people[id].favor)
    if(a.love)a.love=Math.min(a.love,1000-s.people[id].love)
    a.social=true
  }
  return a
}
export function apply(s,a,action){
  const {kind,id,to}=action
  const changes=[]
  if(a.pathChange){
    const {type,gain,day,field}=a.pathChange
    if(type){
      s.path[type]+=gain
      show(powerName[type]+'上限',gain)
    }
    s.path[field]=day
  }
  function show(key,n){if(n)changes.push(key+(n>0?'+':'')+n)}
  for(const [type,n] of Object.entries(a.powers??{})){
    s.path[type+'Spent']-=n
    show(powerName[type],n)
  }
  for(const [key,name,max] of [['stamina','体力',maxStamina(s)],['money','円',Number.MAX_SAFE_INTEGER]]){
    const n=Math.min(max-s[key],a[key]||0)
    s[key]+=n
    show(name,n)
  }
  for(const [k,n] of Object.entries(a.items)){s.bag[k]+=n;show(k,n)}
  if(a.social){
    for(const [key,name] of [['favor','好感'],['love','恋慕']]){
      const n=Math.min(1000-s.people[id][key],a[key]||0)
      s.people[id][key]+=n
      show(name,n)
    }
    rememberMoment(s,a,id,kind)
    if(outings.includes(kind)&&s.player)s.dateStop=kind
    else if(isDate(kind)&&!s.dates.includes(id))s.dates.push(id)
  }
  if(kind==='move')s.place=to
  if(kind==='moveHome'){
    s.player.home=a.to
    s.player.lodging=a.lodging
    s.place=a.to
    s.room=true
    s.spot=null
    delete s.routine.dust['自宅']
    changes.push('住所变更为'+places[a.to])
  }
  if(kind==='sleep'&&!s.player)s.place=0
  if(s.player){
    if(kind==='sleep'||kind==='home'){s.room=true;s.spot=null}
    if(a.spot)s.spot=a.spot
    if(kind==='leave'||kind==='move')s.room=false
  }
  const end=s.minutes+a.time
  if(kind==='meditate')s.routine.meditations++
  if(kind==='nap')s.routine.nap=day(s.minutes)
  if(kind==='study')s.routine.study++
  if(kind==='help')s.routine.help[id]=s.minutes
  if(kind==='meal')s.routine.meal[id]=end
  if(kind==='sleep')Object.assign(s.routine,emptyPay())
  if(a.swept)s.routine.swept+=a.swept
  if(a.wages)s.routine.wages+=a.wages
  settleCare(s,a,action,changes)
  settlePlay(s,a,action)
  const levelUp=gainSkill(s,kind,a.skillExp??1)
  if(levelUp)changes.push('技能提升 Lv'+levelUp)
  if(kind==='perform'){
    s.routine.music++
    for(const i of a.listeners){
      const delta=Math.min(a.gain,1000-s.people[i].favor)
      s.people[i].favor+=delta
      s.routine.perform[i]=end
      show(cast[i][0]+'好感',delta)
    }
  }
  const today=day(s.minutes)
  s.minutes+=a.time
  if(day(s.minutes)!==today){
    s.routine.meditations=0
    s.gifts=[];s.dates=[]
    advanceDay(s)
  }
  return changes.join('　')
}
