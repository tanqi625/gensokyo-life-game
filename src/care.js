import {cast,residents} from './atlas.js'
import {spots,canonicalSpot,isPrivate} from './spots.js'
import {catalogue} from './catalogue.js'
import tastes from './twTastes.json' with {type:'json'}

const prefs=residents.map(r=>r[3].split('\n').filter(l=>l.includes('喜欢')||l.includes('偏好')).join(' '))
const keys=new Set(['自宅',...spots.flat().map(([name])=>name)])
export const careDefaults=()=>({dust:{},lastGift:{},brews:0})
export function readCare(r,minutes){
  const {dust,lastGift,brews}={...careDefaults(),...r}
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
  if(!object(dust)||!object(lastGift)||!Number.isSafeInteger(brews)||brews<0||
    Object.entries(dust).some(([key,v])=>(!keys.has(canonicalSpot(key))&&!isPrivate(key))||!Array.isArray(v)||v.length!==2||
      !v.every(n=>Number.isSafeInteger(n)&&n>=0)||v[0]>minutes||v[1]>5000)||
    Object.entries(lastGift).some(([id,item])=>!/^\d+$/.test(id)||!cast[id]||typeof item!=='string'||!Object.hasOwn(catalogue,item)))
    throw Error('清扫或礼物记录无效')
  const migrated={}
  for(const [key,value] of Object.entries(dust)){
    const name=canonicalSpot(key)
    if(!migrated[name]||value[0]>migrated[name][0])migrated[name]=value
  }
  return {...r,dust:migrated,lastGift,brews}
}
const site=s=>s.room?'自宅':s.spot
export function dustAt(s,atMinute=s.minutes){
  const [at,base]=s.routine.dust[site(s)]??[0,isPrivate(site(s))?1000:100]
  return Math.min(5000,base+Math.floor((atMinute-at)/6))
}
export function dirtText(n){
  return n<100?'整洁':n<500?'有些积灰':n<2000?'积灰明显':'亟需清扫'
}
const sweepBonus=dirt=>dirt>=2000?4:dirt>=500?2:0
export const roomSweepTime=dirt=>dirt<1000?3:20
export function sweepPlan(s,a,id){
  if(!s.bag.竹扫帚)throw Error('缺少竹扫帚')
  const dirt=dustAt(s)
  if(isPrivate(s.spot)){
    const tidy=dirt<1000
    a.time=roomSweepTime(dirt)
    a.label=(tidy?'确认清洁 · ':'合作打扫 · ')+s.spot
    a.detail=tidy?'私室已经干净，确认完成':'与房主一起清扫私室'
    a.response=cast[id][0]+(tidy?'确认房间已经打扫干净了。':'与你一起收拾好房间，向你道了谢。')
    a.swept=tidy?0:dirt
    if(tidy){a.stamina=a.favor=0;a.social=true}
    return
  }
  if(dirt<100)throw Error('这里已很干净')
  const bonus=sweepBonus(dirt)
  a.time+=bonus*5
  a.label=(id==null?'打扫':'帮忙打扫')+' · '+(site(s)||'附近')
  a.stamina-=bonus*25
  a.favor=id==null?0:10+bonus+(/打扫|整理书架|家务|扫除|清扫/.test(prefs[id])?3:0)
  a.detail=dirtText(dirt)+' → 整洁'
  if(id!=null){
    const name=cast[id][0]
    a.response=a.favor>10?name+'接过簸箕，和你把最后一处角落也收拾干净了。':name+'看了看清扫过的地面，向你道了谢。'
  }
}
export function giftTaste(id,item){
  const data=catalogue[item]
  const tags=tastes[cast[id][0]]
  const score=data.tags.reduce((sum,tag)=>sum+(tags?.[tag]??0),0)
  if(score<0)return -1
  if(score>=5)return 2
  return score>0||data.like.test(prefs[id])?1:0
}
export function giftPlan(s,a,id,item){
  if(typeof item!=='string'||!Object.hasOwn(catalogue,item))throw Error('选择礼物')
  const taste=giftTaste(id,item)
  a.taste=taste
  a.favor=[4,12,18,25][taste+1]
  a.items[item]=-1
  a.label='赠送'+item
  const name=cast[id][0]
  a.response=name+['迟疑了一下，还是礼貌地收下了'+item+'。','接过'+item+'，向你点头致谢。','一见到'+item+'，就露出了笑容。','眼睛一亮，小心地把'+item+'捧在手心里。'][taste+1]
  a.detail=['不太合意','欣然收下','喜欢','特别喜欢'][taste+1]
}
export const teas=['粗茶','红茶']
export function teaGuests(s,id,group,nearby){
  return [id,...(group?nearby.filter(i=>i!==id):[])]
}
export function teaPlan(s,a,id,item,group,nearby){
  const leaf=item??'粗茶'
  if(!teas.includes(leaf))throw Error('请选择茶叶')
  const ids=teaGuests(s,id,group,nearby)
  const skill=Math.min(3,Math.floor(s.routine.brews/5))
  a.items={[leaf]:-ids.length}
  a.label='泡茶 · '+leaf+(ids.length>1?' · '+ids.length+' 人':'')
  a.cups=ids.map(i=>{
    const favorite=catalogue[leaf].like.test(prefs[i])
    const gain=(leaf==='红茶'?15:12)+skill+(favorite?4:0)
    return {id:i,gain:Math.min(gain,1000-s.people[i].favor),favorite}
  })
  a.favor=a.cups[0].gain
  const name=cast[id][0]
  a.response=ids.length>1?'你沏了一壶'+leaf+'。'+ids.map(i=>cast[i][0]).join('、')+'围坐下来，趁热喝了一杯。':
    name+(a.cups[0].favorite?'轻轻抿了一口'+leaf+'，把茶杯往壶边挪了挪，等着你再添一点。':'双手接过'+leaf+'，慢慢喝了起来。')
  a.detail=(a.cups[0].favorite?'茶香正合口味':'茶水已备好')+(skill?' · 茶艺加成 +'+skill:'')
}
export function settleCare(s,a,{kind,id,item},changes){
  const end=s.minutes+a.time
  if(kind==='clean'&&site(s)&&a.swept)s.routine.dust[site(s)]=[end,0]
  if(['rice','grill'].includes(kind)&&site(s))s.routine.dust[site(s)]=[end,Math.min(5000,dustAt(s,end)+50)]
  if(kind==='gift')s.routine.lastGift[id]=item
  if(kind==='serveTea'){
    s.routine.brews++
    for(const cup of a.cups){
      s.routine.serveTea[cup.id]=end
      if(cup.id===id)continue
      const person=s.people[cup.id]
      person.favor+=cup.gain
      person.notes=[...person.notes,'第'+(Math.floor(s.minutes/1440)+1)+'日 一起喝了'+(item??'粗茶')].slice(-10)
      changes.push(cast[cup.id][0]+'好感+'+cup.gain)
    }
  }
  if(a.detail)changes.push(a.detail)
}
