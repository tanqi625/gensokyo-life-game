<script setup>
import {computed,ref,shallowRef,watch,onMounted,nextTick} from 'vue'
import {spots,entrance,backdrops,indoors,describe,isPrivate,canCook} from './spots.js'
import {cast,places,scenes,fresh,turn,stamp,zones,pins,duty,readGame,newGame} from './game.js'
import {hoursText} from './shifts.js'
import {job,nextSweep,itinerary,visitor,nearbyAt,activity,nextMeeting} from './visits.js'
import {teas,teaGuests,dirtText,dustAt} from './care.js'
import DuelBoard from './DuelBoard.vue'
import CultivationPanel from './CultivationPanel.vue'
import {practitioners,powerName,lessonCost,lessonFavor,practiceSite} from './cultivation.js'
import Livelihood from './Livelihood.vue'
import {payday,sales} from './income.js'
import {actions,calendar,travel,gifts,prices,plan,isDate,services,shops,outings} from './daily.js'
import {skillLevels,farmSummary,fortuneToday} from './play.js'
import {landlordsFor,defaultOwner,homeLabel} from './housing.js'
import {ask} from './ai.js'
import {interaction,loadNarration} from './narration.js'
import ModelConnection from './ModelConnection.vue'
import NarrationSettings from './NarrationSettings.vue'
import {relationship,intimate} from './romance.js'
import StatusBar from './StatusBar.vue'
import {portraitFrame} from './portraitFrames.js'
import './style.css'
const game=shallowRef(fresh()),busy=ref(true),error=ref(''),draft=ref(''),partial=ref(''),panel=ref('')
const screen=ref('标题'),hasSave=ref(false)
const form=ref({home:0,age:18,gender:'女',name:'',lodging:null})
const slot='player-v7'
const portraits=import.meta.glob('./portraits/*.{webp,png,jpg}',{eager:true,import:'default'})
const portraitByName=new Map(Object.entries(portraits).map(([path,url])=>[
  path.slice(path.lastIndexOf('/')+1,path.lastIndexOf('.')),url
]))
const region=ref(null)
const fromMenu=ref(false),entering=ref(false),folded=ref(false),mobileActions=ref(false)
function enterGame(){
  go('场景')
  entering.value=true
  panel.value='主菜单'
}
function closePanel(){
  if(busy.value)return
  if(panel.value==='返回标题'||fromMenu.value&&panel.value!=='主菜单'){
    panel.value='主菜单'
    fromMenu.value=false
  }else{
    panel.value=''
    entering.value=false
  }
  error.value=''
}
function go(page,area=null){
  entering.value=false;fromMenu.value=false;folded.value=false;mobileActions.value=false
  region.value=area
  screen.value=page;panel.value='';error.value='';tab.value='日常'
  if(page==='地图'&&area===null)nextTick(centerMap)
  window.scrollTo(0,0)
}
const query=ref(''),focusId=ref(0),dish=ref('饭团'),moveRegion=ref(0)
const matches=computed(()=>cast.flatMap(([name],id)=>name.includes(query.value.trim())?[id]:[]))
const tracked=computed(()=>matches.value.includes(focusId.value)?focusId.value:matches.value[0])
const timeline=computed(()=>tracked.value==null?[]:itinerary(game.value,tracked.value))
function openPanel(name){
  if(name==='相处')shareTea.value=false
  if(name==='送礼')gift.value=heldGifts.value[0]??''
  if(name==='角色行踪'){query.value='';focusId.value=here.value??0}
  if(name==='搬家')moveRegion.value=game.value.player.home
  fromMenu.value=panel.value==='主菜单'
  panel.value=name
  error.value=''
}
async function create(){
  if(busy.value)return
  try{
    const next=newGame(form.value)
    if(hasSave.value&&!confirm('新游戏将覆盖当前进度。是否继续？'))return
    busy.value=true
    await commit(next)
    selected.value=-1;last.value=null;draft.value='';gift.value='粗茶'
    enterGame()
  }catch(e){error.value=e.message}finally{busy.value=false}
}
const config=ref({key:'',base:'https://api.openai.com/v1',model:'gpt-4o-mini',timeout:120})
const configKey='gensokyo-life-model-v1'
const configError=ref('')
try{
  const saved=JSON.parse(localStorage.getItem(configKey))
  if(saved&&typeof saved.key==='string'&&typeof saved.base==='string'&&
    typeof saved.model==='string'){
    config.value={key:saved.key,base:saved.base,model:saved.model,
      timeout:Number.isFinite(saved.timeout)?saved.timeout:120}
  }
}catch{configError.value='无法读取浏览器中的模型设置。'}
watch(config,value=>{
  try{
    localStorage.setItem(configKey,JSON.stringify(value))
    configError.value=''
  }catch{configError.value='浏览器未能保存更改，刷新后可能恢复旧设置。'}
},{deep:true,flush:'sync'})
const narration=ref(loadNarration()),generating=shallowRef(null)
const selected=ref(-1)
const convView=ref('normal')
const nearby=computed(()=>nearbyAt(game.value))
function offline(id){
  const [name,,line]=cast[id]
  if(relationship(game.value,id).couple){
    if(game.value.room)return '「茶还温着，来坐我旁边吧。难得有段时间只有我们两个人。」'
    if(game.value.partner===id)return '「再陪我走一会儿吧。今天想和你慢慢地走回去。」'
    return '「你来啦。刚才看见一件有趣的事，第一个就想说给你听。」'
  }
  return line||name+'此时的安排是「'+activity(game.value,id,duty(game.value.minutes,id)[2])+'」。见你走近，便停下来看向你。'
}
const here=computed(()=>nearby.value.includes(selected.value)?selected.value:nearby.value[0])
const foldName=computed(()=>cast[here.value]?.[0]??(last.value?cast[last.value.id][0]:'回应'))
const frame=computed(()=>portraitFrame(cast[here.value]?.[0]))
const portrait=computed(()=>portraitByName.get(cast[here.value]?.[0]))
function visitRegion(place){
  if(place!==game.value.place)return play('move',place)
  if(game.value.room)return play('leave')
  return go('地图',place)
}
const reachableRegions=computed(()=>places.map((_,i)=>i).filter(i=>i===game.value.place||game.value.stamina>=travel(game.value,i).cost))
const destinations=computed(()=>{
  const place=region.value
  if(place===null)return []
  const s=game.value
  const room=s.request&&(s.partner===null||s.partner===task.value.id)&&task.value.room
  const rows=room&&room.place===place?[[room.spot,'委托期间开放。和房主一起打扫，完成后当面领赏。'],...spots[place]]:spots[place]
  return rows.filter(([spot])=>spot!==s.spot).map(([spot,description])=>{
    const minutes=s.minutes+actions.walk.time
    const people=nearbyAt({...s,place,spot,room:false},minutes).map(id=>cast[id][0])
    const options=isPrivate(spot)?['私室扫除委托']:services(spot)
    const school=practiceSite({place,spot})
    if(school&&!isPrivate(spot))options.unshift(school==='summit'?'双系修行加成':powerName[school]+'修行加成')
    return {spot,description,people:people.join('、'),options:options.join(' · ')}
  })
})
const last=ref(null)
const currentLine=computed(()=>last.value?.id===here.value?last.value:null)
const tab=ref('日常')
const gift=ref('粗茶'),leaf=ref('粗茶'),shareTea=ref(false)
const heldGifts=computed(()=>gifts.filter(k=>game.value.bag[k]>0&&!offer('gift',k).reason))
const dishes=computed(()=>['饭团','烤鱼','团子','蘑菇饭','蔬菜汤'].filter(k=>!offer('meal',k).reason))
const soloTeas=computed(()=>teas.filter(k=>!offer('tea',k).reason))
const groupTeas=computed(()=>teas.filter(k=>!offer('serveTea',k,true).reason))
const servingTeas=computed(()=>shareTea.value&&panel.value==='相处'?groupTeas.value:teas.filter(k=>!offer('serveTea',k,false).reason))
const teaParty=computed(()=>teaGuests(game.value,here.value,shareTea.value,nearby.value))
const cleanliness=computed(()=>dirtText(dustAt(game.value)))
const teaSummary=computed(()=>{
  const s=game.value
  try{
    const a=plan(s,{kind:'serveTea',id:here.value,item:leaf.value,group:shareTea.value})
    return a.cups.map(c=>cast[c.id][0]+' +'+c.gain).join('、')
  }catch{return teaParty.value.map(i=>cast[i][0]).join('、')}
})
const giftOffer=computed(()=>offer('gift'))
const today=computed(()=>calendar(game.value.minutes,game.value.place))
const journey=computed(()=>travel(game.value))
const moveCost=computed(()=>journey.value.cost)
const guest=computed(()=>visitor(game.value.minutes))
const task=computed(()=>job(game.value))
const sweepWindow=computed(()=>nextSweep(game.value,task.value))
const sweepOffer=computed(()=>{
  const s=game.value,j=task.value
  if(!s.request||!j.room||j.ready||!j.at||s.spot!==j.room.spot)return null
  try{
    const a=plan(s,{kind:'clean',id:j.id})
    return s.minutes+a.time>=j.until?{reason:'来不及在期限前完成打扫'}:a
  }catch(e){return {reason:e.message}}
})
function sweepForIssuer(){
  if(!sweepOffer.value||sweepOffer.value.reason)return
  selected.value=task.value.id
  draft.value=''
  play('clean')
}
const forecast=computed(()=>calendar((Math.floor(game.value.minutes/180)+1)*180,game.value.place))
const pending=computed(()=>payday(game.value))
const categories={
  出售:sales,
  日常:['meditate','practiceBase','practiceSpirit','practiceMagic','bathe','train','clinic','rest','wait','tea','clean','work','chop','gather','mushroomGather','gatherHerbs','fish','omikuji','alchemy','nap','study','perform','sky'],
  田园:['plant','water','harvest'],
  料理:['rice','grill','cookMushroomRice','cookVegetableSoup'],
  进食:['eat','dine','snack','eatMushroomRice','eatVegetableSoup','drinkPotion'],
  商店:['procure',...Object.keys(prices).map(item=>'buy'+item)]
}
const itemFor=kind=>kind==='plant'||kind==='moveHome'?undefined:kind==='meal'?dish.value:['serveTea','tea'].includes(kind)?leaf.value:gift.value
const targetFor=kind=>outings.includes(kind)?game.value.partner:here.value
watch(dishes,items=>{if(items.length&&!items.includes(dish.value))dish.value=items[0]})
watch(()=>panel.value==='相处'?servingTeas.value:soloTeas.value,items=>{
  if(items.length&&!items.includes(leaf.value))leaf.value=items[0]
})
const skillText=computed(()=>skillLevels(game.value).map(([name,lv])=>name+' Lv'+lv).join(' · '))
const farmText=computed(()=>farmSummary(game.value))
const fortune=computed(()=>fortuneToday(game.value))
function offer(kind,item=itemFor(kind),group=shareTea.value){
  const spec=actions[kind]
  try{
    const a=plan(game.value,{kind,id:targetFor(kind),item,group})
    const amount=n=>n>0?'+'+n:n
    const stats=[['体',a.stamina],['灵力',a.powers?.spirit],['魔力',a.powers?.magic],['円',a.money],['好感',a.favor],['恋慕',a.love],...Object.entries(a.items)]
    if(kind==='danmaku')return {kind,label:spec.label,time:a.time,info:stats.slice(0,3).filter(([,n])=>n).map(([k,n])=>k+amount(n)).join(' · ')}
    return {kind,label:kind==='clean'?(isPrivate(game.value.spot)?a.label:here.value==null?'打扫':'帮忙打扫'):kind==='serveTea'?'泡茶 · '+item:a.label,time:a.time,detail:a.detail,info:stats.filter(([,n])=>n).map(([k,n])=>k+amount(n)).join(' · ')}
  }catch(e){return {kind,label:spec.label,time:spec.time,reason:e.message}}
}
function available(kinds){
  return kinds.map(k=>offer(k)).filter(a=>!a.reason)
}
function dailyChoices(name){
  return available(categories[name].filter(k=>{
    const s=game.value
    if(k==='clean')return here.value==null&&!isPrivate(s.spot)
    if(k==='nap')return s.room
    if(k==='study')return indoors(s)
    if(k==='perform')return s.bag.吉他
    if(k==='sky')return !indoors(s)
    return !actions[k].sites||actions[k].sites.includes(s.spot)
  }))
}
function canLodge(c){return Math.floor(game.value.minutes/1440)===0||game.value.people[c.id].favor>=c.trust}
function alreadyHome(place,lodging){return game.value.player.home===place&&(game.value.player.lodging??null)===(lodging??null)}
function moveTo(place,lodging){return play('moveHome',place,undefined,{id:lodging??null})}
const canShop=computed(()=>!!shops[game.value.spot])
const categoryNames=computed(()=>['日常',...(game.value.room?['田园']:[]),...(canCook(game.value)?['料理']:[]),'进食',...(canShop.value?['商店']:[]),...(game.value.spot==='集市'?['出售']:[])])
const groups=computed(()=>Object.fromEntries(categoryNames.value.map(name=>[name,dailyChoices(name)])))
const tabs=computed(()=>categoryNames.value.filter(name=>groups.value[name].length))
watch(tabs,names=>{if(!names.includes(tab.value))tab.value=names[0]??'日常'})
const choices=computed(()=>groups.value[tab.value]??[])
const dateOptions=computed(()=>available(outings))
const dateVenues=outings.map(kind=>actions[kind].label+' · '+actions[kind].sites.map(name=>{
  const i=spots.findIndex(rows=>rows.some(([spot])=>spot===name))
  return places[i]+' · '+name
}).join('、'))
const social=computed(()=>available(['date']))
const bond=computed(()=>here.value==null?null:relationship(game.value,here.value))
const affection=computed(()=>available(Object.keys(intimate)))
const extra=computed(()=>available(['serveTea','help','clean','meal','lesson','danmaku']))
function trackTeacher(id){
  query.value=''
  focusId.value=id
  panel.value='角色行踪'
}
function finishDuel(frames){
  return play('danmaku',undefined,undefined,{duel:frames})
}
const availableHomes=computed(()=>landlordsFor(moveRegion.value).filter(c=>canLodge(c)&&!alreadyHome(moveRegion.value,c.id)))
const receipt=computed(()=>game.value.log.at(-1)?.split('\n')[0])

const scroller=ref(null)
const areaStyles=zones.map(([x,y,w,h],i)=>({
  '--pin-x':(pins[i][0]-x)/w*100+'%', '--pin-y':(pins[i][1]-y)/h*100+'%',
  left:x/1344*100+'%',top:y/756*100+'%',width:w/1344*100+'%',height:h/756*100+'%'
}))
function centerMap(){
  const el=scroller.value
  if(!el)return
  const [x]=pins[game.value.place]
  el.scrollLeft=x/1344*el.scrollWidth-el.clientWidth/2
}
const person=computed(()=>game.value.people[here.value])
let db
onMounted(()=>{
  const req=indexedDB.open('gensokyo-life',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('saves')
  req.onerror=()=>error.value='本地数据库不可用，请检查浏览器设置'
  req.onsuccess=()=>{
    db=req.result
    const read=db.transaction('saves').objectStore('saves').get(slot)
    read.onsuccess=()=>{
      try{if(read.result){game.value=readGame(read.result);hasSave.value=true}}
      catch(e){error.value=e.message}

      busy.value=false
    }
    read.onerror=()=>error.value='读取失败'
  }
})
function commit(next,onSaved){
  next=readGame(next)
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('saves','readwrite')
    tx.oncomplete=()=>{game.value=next;hasSave.value=true;onSaved?.();resolve()}
    tx.onabort=()=>reject(Error('写入失败，本回合未保存'))
    tx.objectStore('saves').put(next,slot)
  })
}
async function play(kind,to,spot,overrides){
  if(busy.value)return
  busy.value=true
  error.value=''
  const id=overrides&&Object.hasOwn(overrides,'id')?overrides.id:targetFor(kind)
  try{
    const state=game.value
    const action={kind,id,text:kind==='talk'?draft.value.trim()||'今天过得怎么样？':'',to,spot,item:itemFor(kind),group:shareTea.value}
    if(overrides?.duel)action.duel=overrides.duel
    const result=plan(state,action)
    const scene=interaction(state,action,result)
    let reply=''
    if(scene){
      action.text=scene.text
      action.speaker=scene.id
      if(!scene.local&&config.value.key.trim()){
        panel.value=''
        mobileActions.value=false
        selected.value=scene.id
        generating.value=new AbortController()
        partial.value='等待'+cast[scene.id][0]+'回应…'
        try{
          reply=await ask(config.value,state,scene.id,scene.text,x=>{if(x)partial.value=x},
            {kind,narration:narration.value,signal:generating.value.signal})
        }catch(e){
          if(!generating.value.signal.aborted){
            const reason=e.name==='TimeoutError'?'请求超时':/^(模型|请使用|回复中断)/.test(e.message)?e.message:'请检查模型和连接'
            error.value=reason+'，本次使用本地反馈。'
          }
        }finally{generating.value=null}
      }
      if(!reply&&kind==='talk')reply=offline(id)
      if(!reply&&isDate(kind))reply=kind==='dinner'?'好啊，趁饭菜还热，我们一起吃吧。':kind==='dessert'?'好啊，我们挑两样不同的点心，分着尝尝。':kind==='picnic'?'好，正好坐下来歇一会儿。':'好，一起去附近走走。'
    }
    const next=turn(state,action,reply)
    const outcome=reply?'':result.response||(result.social&&['help','meal'].includes(kind)?next.log.at(-1):'')
    const effect=scene&&kind!=='talk'?next.log.at(-1).split('\n')[0].split('　').slice(4).join(' · '):''
    // 同一次渲染切换日程和回应，避免说话者离场时先清掉流式文本。
    const line=scene&&(reply||outcome)?{id:scene.id,reply,outcome,effect:outcome&&!result.response?'':effect}:null
    await commit(next,()=>{
      last.value=line
      partial.value=''
      selected.value=nearby.value.includes(scene?.id)?scene.id:next.partner??nearby.value[0]??-1
    })
    if(['sleep','home','move','leave','walk','moveHome'].includes(kind)){
      go('场景')
    }
    if(kind==='talk'||isDate(kind)||kind==='walk'||kind==='move'||kind==='sleep'||kind==='home'||kind==='moveHome')draft.value=''
    panel.value=''
  }catch(e){error.value=e.message}
  finally{busy.value=false;partial.value=''}
}
function download(){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(game.value)],{type:'application/json'}))
  a.download='花笺-'+game.value.minutes+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
async function restore(event){
  const file=event.target.files[0]
  if(!file)return
  busy.value=true
  try{
    const s=readGame(JSON.parse(await file.text()))
    if(!hasSave.value||confirm('用导入的进度覆盖本地存档？')){
      await commit(s);enterGame();last.value=null;selected.value=-1;draft.value='';error.value=''
    }
  }catch(e){error.value=e.message}
  finally{busy.value=false;event.target.value=''}
}
</script>
<template>
<div v-if="screen==='标题'||screen==='建档'" class="cover">
  <div class="titlebox" v-if="screen==='标题'">
    <small>幻 想 乡　·　生 活 物 语</small>
    <h1>幻想乡生活物语</h1>
    <button class="primary" :disabled="busy" @click="form={home:0,age:18,gender:'女',name:'',lodging:null};go('建档')">新游戏</button>
    <button :disabled="busy||!hasSave" @click="enterGame()">继续游戏</button>
    <small>{{hasSave?game.player.name+'　'+stamp(game.minutes):'暂无本地进度'}}</small>
    <button class="quiet" :disabled="busy" @click="$refs.file.click()">导入存档</button>
  </div>
  <form class="create" v-else @submit.prevent="create">
    <h2>落户幻想乡</h2>
    <label>住址<select v-model="form.home" @change="form.lodging=null"><option v-for="(place,i) in places" :key="place" :value="i">{{place}}</option></select></label>
    <label>住所
      <select v-model="form.lodging">
        <option :value="null">自宅（房东：{{cast[defaultOwner(form.home)][0]}}）</option>
        <option v-for="c in landlordsFor(form.home)" :key="c.id" :value="c.id">借住于 {{cast[c.id][0]}} 处（必要好感 {{c.trust}}）</option>
      </select>
    </label>
    <label>年龄 · 仅限 18 岁及以上<input type="number" v-model.number="form.age" required min="18" step="1"></label>
    <label>性别<select v-model="form.gender"><option>女</option><option>男</option><option>其他</option></select></label>
    <label>名字<input v-model="form.name" maxlength="20" placeholder="输入你的名字" required></label>
    <div class="row"><button type="button" @click="go('标题')">返回</button><button class="primary" :disabled="busy">开始游戏</button></div>
  </form>
  <p v-if="error" role="alert">{{error}}</p>
</div>
<main v-else class="journal" :class="{panorama:screen==='场景'}">
  <fieldset :disabled="busy">
    <header><b>幻想乡生活物语</b><small>{{game.player.name}} · {{game.player.gender}} · {{game.player.age}} 岁</small>
      <div class="tools" v-if="screen==='场景'">
        <button v-for="name in ['道具','日记','委托']" :key="name" @click="openPanel(name)">{{name}}{{name==='委托'&&(task.offered||(game.request&&task.ready))?' •':''}}</button>
      </div>
      <button v-if="screen==='地图'" @click="go('场景')">取消外出</button>
      <button v-else @click="openPanel('主菜单')" aria-haspopup="dialog">主菜单</button>
    </header>
    <div v-if="screen!=='场景'"><b>{{places[game.place]}}{{game.room?' · 自室':' · '+game.spot}}</b></div>
    <StatusBar :game="game" :today="today" :forecast="forecast" />

    <p v-if="error&&!panel" role="alert">{{error}}</p>
    <template v-if="screen==='地图'">
    <template v-if="region!==null">
      <div class="row"><h3>{{places[region]}}</h3><button @click="go('地图')">返回大地图</button></div>
      <p>{{scenes[region]}}</p>
      <small>区内步行 {{actions.walk.time}} 分钟 · 预计抵达 {{stamp(game.minutes+actions.walk.time)}} · {{calendar(game.minutes+actions.walk.time,region).weather}}</small>
      <div class="destinations">
        <button v-if="region===game.player.home" class="home-destination" @click="play('home')">
          <b>◇ 自宅</b><em>{{game.partner!==null?'与'+cast[game.partner][0]+'一起回家 · 不耗时':'直接回房 · 不耗时'}}</em>
          <small>自宅可每日修行、料理、休息和就寝。</small>
        </button>
        <button v-for="d in destinations" :key="d.spot" @click="play('walk',region,d.spot)">
          <b>◇ {{d.spot}}</b> <em>{{[d.spot===entrance(region)?'区域入口':'',d.options].filter(Boolean).join(' · ')}}</em>
          <small>{{d.description}}</small>
          <span>{{d.people||'暂无人在场'}}</span>
        </button>
      </div>
    </template>
    <template v-else>
    <p v-if="game.stamina<moveCost" role="alert">体力不足以跨区，仍可在本区活动。</p>
    <p v-if="game.partner!==null&&!game.dateStop" class="tip">约会去处　人类村落可吃甜品或请客，雾之湖畔和神社参道可吃便当。</p>
    <h3>幻想乡大区域图 <small>跨区先到入口 · 按距离与天气计时 · 体力 −{{moveCost}}</small></h3>
    <div class="scroll" ref="scroller"><div class="map">
      <img src="/parchment.png" width="1672" height="941" alt="幻想乡全图" draggable="false">
      <button v-for="i in reachableRegions" :key="i" :style="areaStyles[i]"
        :title="places[i]+' · 入口 '+entrance(i)+' · '+calendar(game.minutes+(game.place===i?0:travel(game,i).time),i).weather" :aria-label="places[i]"
        :aria-current="game.place===i?'location':undefined" @click="visitRegion(i)">
        <span class="region" :class="{reverse:[1,9].includes(i)}">{{places[i]}}</span>
        <svg class="pin" viewBox="0 0 28 36" aria-hidden="true">
          <path d="M14 34C12 29 2 23 2 14a12 12 0 1 1 24 0c0 9-10 15-12 20Z" fill="var(--paper)" stroke="currentColor" stroke-width="1.7"/>
          <g v-if="game.place===i" fill="currentColor">
            <ellipse v-for="n in 5" :key="n" cx="14" cy="9.3" rx="2.35" ry="3.5" :transform="'rotate('+n*72+' 14 14)'"/>
            <circle cx="14" cy="14" r="1.3"/>
          </g>
          <path v-else d="M14 6Q15 13 22 14Q15 15 14 22Q13 15 6 14Q13 13 14 6" fill="currentColor"/>
        </svg>
      </button>
    </div></div>
    </template>
    </template>
    <template v-else>
      <div class="playfield" :class="{folded,expanded:mobileActions}">
        <div class="stage" :class="{night:today.h<6||today.h>=19,evening:today.h>=16&&today.h<19}">
          <div class="scenery" :class="{home:game.room||isPrivate(game.spot)}" :style="game.room?{}:backdrops.get(game.spot)"></div>
          <div v-if="portrait && frame" class="portrait bust-frame">
            <img :key="portrait" :style="frame" :src="portrait" :alt="cast[here][0]">
          </div>
          <img v-else-if="portrait" :key="portrait" class="portrait" :src="portrait" :alt="cast[here][0]">
          <div class="placard" :title="game.room?undefined:describe(game)"><small>{{places[game.place]}}　·　{{game.room?'自宅':indoors(game)?'室内':'户外'}}</small>
            <b>{{game.room?'自室':game.spot}}</b></div>
          <div class="caption" v-if="!person&&!last">{{game.room?'榻榻米上摆着矮桌，隔着障子门，可以听见远处的风声。':describe(game)}}</div>
          <div class="people" v-if="!game.room||game.partner!==null" role="group" aria-label="在场人物">
            <small v-if="!nearby.length">暂无人在场</small>
            <button v-for="i in nearby" :key="i" :class="{primary:i===here}" :aria-pressed="i===here" @click="selected=i;last=null;draft=''">{{cast[i][0]}}</button>
          </div>
        </div>
        <button class="fold" :aria-expanded="!folded" @click="folded=!folded">{{folded?'‹ 展开行动':'收起 ›'}}</button>
        <button class="mobile-toggle" :aria-expanded="mobileActions" @click="mobileActions=!mobileActions">{{mobileActions?'收起行动':'生活行动'}}</button>
        <aside>
          <div class="routes">
            <button v-if="game.room" class="primary" :title="'前往'+entrance(game.place)" @click="play('leave')">外出</button>
            <button :class="{primary:!game.room}" @click="go('地图')">大地图</button>
            <button v-if="!game.room" @click="go('地图',game.place)">区内移动</button>
            <button v-if="!game.room&&game.place===game.player.home" @click="play('home')">{{game.partner!==null?'一起回家':'回到自宅'}}</button>
            <button v-if="game.room" @click="play('sleep')">{{game.partner!==null?'道别并就寝':'就寝'}}</button>
          </div>
          <div class="daily-panel">
          <div class="commands">
            <button @click="openPanel('生计')">生计 ›</button>
            <button @click="openPanel('修行')">修行 ›</button>
          </div>
          <small v-if="pending.total">就寝结算 {{pending.total}} 円 · {{pending.summary}}</small>
          <nav aria-label="生活行动">
            <button v-for="name in tabs" :key="name" :aria-pressed="tab===name" @click="tab=name">{{name}}</button>
          </nav>
          <small v-if="tab==='出售'">木材商 09:00–18:00 · 摆摊 08:00–18:00</small>
          <small v-if="tab==='商店'">营业 08:00–18:00 · 持有 {{game.money}} 円</small>
          <small v-if="tab==='田园'">播种需种子；每日浇水后过夜生长，三日后可收获。</small>
          <div v-if="tab==='日常'" class="tea-row">
            <small>{{cleanliness}}{{game.room&&cleanliness==='整洁'?' · 休息加成':''}}</small>
            <label v-if="soloTeas.length">自饮 <select v-model="leaf"><option v-for="t in soloTeas" :value="t" :key="t">{{t}} × {{game.bag[t]}}</option></select></label>
          </div>
          <div class="choices">
            <button v-for="a in choices" :key="a.kind" @click="play(a.kind)">
              {{a.label}} <small v-if="a.time">{{a.time}} 分</small><small>{{a.info||'推进时间'}}</small>
              <small v-if="a.detail">{{a.detail}}</small>
            </button>
          </div>
          <button v-if="game.partner!==null&&!game.dateStop" class="event" @click="openPanel('约会')">约会去处 · {{cast[game.partner][0]}} ›</button>
          <button v-if="sweepOffer&&!sweepOffer.reason" class="event" @click="sweepForIssuer">委托 · {{sweepOffer.label}} · {{sweepOffer.time}} 分</button>
          <button class="event" v-if="task.offered||game.request" @click="openPanel('委托')">{{task.offered?'来访委托':task.ready?'交付领赏 · '+task.title:task.action==='clean'?'帮'+cast[task.id][0]+'打扫':task.title}} ›</button>
          <div v-if="receipt" class="receipt" role="status">{{receipt}}</div>
          </div>
        </aside>
        <div class="conversation" :class="'conv-'+convView" v-if="person||last" :key="last && !currentLine ? 'departed' : here">
          <div class="conv-tools">
            <strong v-if="convView==='fold'" class="conv-foldname">{{foldName}}</strong>
            <button v-if="convView==='fold'" type="button" @click="convView='normal'">展开 ▸</button>
            <template v-else>
              <button type="button" @click="convView=convView==='full'?'normal':'full'">{{convView==='full'?'还原':'全屏'}}</button>
              <button type="button" @click="convView='fold'">折叠</button>
            </template>
          </div>
          <section class="departed" v-if="!partial && last && !currentLine">
            <div class="row"><strong>{{cast[last.id][0]}} · 已离开</strong><button @click="last=null">收起回应</button></div>
            <article>{{last.outcome || last.reply}}<small v-if="last.effect" class="effect">{{last.effect}}</small></article>
          </section>
          <section class="sheet" v-else-if="person">
            <div class="row"><strong>{{cast[here][0]}}</strong><span>好感度 {{person.favor}}　恋慕程度 {{person.love}}</span></div>
            <small class="bio" :title="cast[here][1]"><em class="bond">{{bond.label}}</em> {{activity(game,here,duty(game.minutes,here)[2])}}</small>
            <small v-if="game.partner!==null&&here===game.partner" class="bio">同行中 · 已同游 {{game.trip.length}} 区 · 过夜、打工或跨日时分开</small>
            <article>{{partial || currentLine?.outcome || currentLine?.reply || (cast[here][2]&&!bond.couple?'「'+cast[here][2]+'」':offline(here))}}<small v-if="currentLine?.effect&&!partial" class="effect">{{currentLine.effect}}</small></article>
            <form v-if="!offer('talk').reason" @submit.prevent="play('talk')"><input maxlength="500" v-model="draft" placeholder="想说点什么？"><button class="primary">会话 · 10 分</button></form>
            <div class="interactions">
            <div class="choices">
              <button v-if="extra.length||servingTeas.length||dishes.length||practitioners[here].teaches"
                :title="practitioners[here].teaches ? '请教'+powerName[practitioners[here].teaches]+' · '+(offer('lesson').reason||'今日可请教') : undefined"
                @click="openPanel('相处')">相处 ›</button>
              <button v-if="affection.length" @click="openPanel('亲密')">亲密 ›</button>
              <button v-if="heldGifts.length" @click="openPanel('送礼')">送礼 ›</button>
              <button v-if="game.partner!==null&&here===game.partner" @click="openPanel('约会')">约会 ›</button>
              <button v-if="game.partner!==null&&here===game.partner" @click="play('farewell')">道别 · 5 分</button>
              <button v-for="a in social" :key="a.kind" :title="a.info" @click="play(a.kind)">
                {{a.label}} <small>{{a.time+' 分'}}</small>
              </button>
            </div></div>
          </section>
        </div>
      </div>
    </template>
    <dialog v-if="panel" class="drawer" :aria-label="panel" :key="panel"
      @vue:mounted="vnode=>vnode.el.showModal()" @cancel.prevent="closePanel" @click.self="closePanel">
      <div class="drawer-body">
      <div class="row"><b>{{panel}}</b><button @click="closePanel">{{fromMenu||panel==='返回标题'?'返回菜单':'关闭'}}</button></div>
      <p v-if="error" role="alert">{{error}}</p>
    <DuelBoard v-if="panel==='弹幕切磋'&&person" :game="game" :id="here" @finish="finishDuel" @quick="play('danmaku')"/>
    <CultivationPanel v-if="panel==='修行'" :game="game" :nearby="nearby" @track="trackTeacher"/>
    <Livelihood v-if="panel==='生计'" :game="game"/>
    <template v-if="panel==='主菜单'">
      <button @click="openPanel('生计')">生计 · 伐木与集市</button>
      <button @click="openPanel('修行')">修行 · 灵力与魔力</button>
      <p class="address">{{game.player.name}} · {{game.player.gender}} · {{game.player.age}} 岁<br>住所　{{places[game.player.home]}} · {{homeLabel(game.player)}}</p>
      <p class="tip">{{game.request?'委托进行中 · '+task.title:'每日早间，来访者会在村中大街停留至 12:00。'}}</p>
      
      <div class="commands">
        <button class="accent" @click="closePanel()">{{entering&&game.room?'睁开眼睛':'回到场景'}}</button>
        <button @click="openPanel('道具')">所持道具</button>
        <button @click="openPanel('日记')">日记本</button>
        <button @click="openPanel('委托')">委托情况</button>
        <button @click="openPanel('角色行踪')">角色行踪</button>
        <button v-if="game.partner===null" @click="openPanel('搬家')">搬家</button>
      </div>
      <h3>系统菜单</h3>
      <div class="commands">
        <button @click="openPanel('设置')">模型设置</button>
        <button @click="download">导出存档</button>
        <button @click="$refs.file.click()">导入存档</button>
      </div>
      <footer><small>每次行动后自动保存至本机</small>
        <button class="exit" @click="panel='返回标题'">返回标题</button>
      </footer>
    </template>
    <template v-if="panel==='返回标题'">
      <p>确定要离开当前场景吗？已完成的行动会保留，未发送的对话将丢失。</p>
      <div class="row"><button class="accent" @click="panel='主菜单'">取消</button>
        <button class="exit" @click="draft='';last=null;go('标题')">确认返回标题</button>
      </div>
    </template>
    <template v-if="panel==='搬家'">
      <p>当前住所　{{places[game.player.home]}} · {{homeLabel(game.player)}}</p>
      <div class="gifts"><label>目的地
        <select v-model.number="moveRegion">
          <option v-for="(place,i) in places" :key="place" :value="i">{{place}}</option>
        </select>
      </label></div>
      <div class="commands">
        <button v-if="!alreadyHome(moveRegion,null)" @click="moveTo(moveRegion,null)">
          搬入 {{places[moveRegion]}} · 自宅<small>房东：{{cast[defaultOwner(moveRegion)][0]}}</small>
        </button>
        <button v-for="c in availableHomes" :key="c.id" @click="moveTo(moveRegion,c.id)">
          借住于 {{cast[c.id][0]}} 处<small>必要好感 {{c.trust}} · 当前 {{game.people[c.id].favor}}</small>
        </button>
      </div>
      <p v-if="!landlordsFor(moveRegion).length" class="tip">该区域没有可借住的私室，只能入住默认自宅。</p>
      <small>搬家不耗时、不花费金钱。第一日可无视好感限制；之后借住需要达到对方的好感要求。</small>
    </template>
    <template v-if="panel==='角色行踪'">
      <div class="lookup">
        <input v-model="query" placeholder="搜索角色姓名" aria-label="搜索角色姓名">
        <select v-if="matches.length" :value="tracked" @change="focusId=Number($event.target.value)" aria-label="选择角色">
          <option v-for="id in matches" :key="id" :value="id">{{cast[id][0]}}</option>
        </select>
      </div>
      <template v-if="tracked!=null">
        <strong>{{cast[tracked][0]}}</strong>
        <p>{{cast[tracked][1]}}</p>
        <small>{{powerName[practitioners[tracked].type]}} {{practitioners[tracked].power}} 匹 · 弹幕技巧 {{practitioners[tracked].technique}} / 5{{practitioners[tracked].teaches?' · 传授'+powerName[practitioners[tracked].teaches]:''}}</small><br>
        <small>{{hoursText(tracked)}}<br>{{relationship(game,tracked).label}} · 好感度 {{game.people[tracked].favor}} · 恋慕程度 {{game.people[tracked].love}}</small>
        <h3>未来一天的预计行程</h3>
        <div v-for="row in timeline" :key="row.time" class="shift">
          <time>{{row.time}}</time><div>{{row.title}}<small>{{row.task}}</small></div>
        </div>
        <small>同行、邀约和委托可能改变行程。</small>
      </template>
      <p v-else>没有匹配的角色。</p>
    </template>
    <template v-if="panel==='约会'&&game.partner!==null">
      <h3>{{cast[game.partner][0]}} · {{game.room?'自宅':game.spot}}</h3>
      <template v-if="game.room">
        <p class="tip">现在正在家中，先外出再约会吧。</p>
        <button @click="play('leave')">外出</button>
      </template>
      <template v-else>
        <button v-if="game.place===game.player.home" @click="play('home')">一起回家 · 不耗时</button>
        <p v-else>回到{{places[game.player.home]}}后，可以邀请对方到自宅做客。</p>
        <template v-if="game.dateStop">
          <p>这次同行已完成「{{actions[game.dateStop].label}}」。</p>
          <button @click="play('farewell')">与{{cast[game.partner][0]}}道别 · 5 分</button>
        </template>
        <template v-else>
          <small>每次同行可选一项，需先到对应地点。持有 {{game.money}} 円 · 饭团 {{game.bag.饭团}} 个</small>
          <section v-for="d in dateOptions" :key="d.kind">
            <div class="row"><b>{{actions[d.kind].label}}</b>
              <button class="primary" @click="play(d.kind)">{{actions[d.kind].money?Math.abs(actions[d.kind].money)+' 円':'饭团 × 1'}} · {{d.time}} 分</button>
            </div>
            <p>{{d.info}}</p>
          </section>
          <details><summary>查看约会地点</summary><p v-for="venue in dateVenues" :key="venue">{{venue}}</p></details>
          <div class="row"><button @click="go('地图',game.place)">区内移动</button><button @click="go('地图')">大地图</button></div>
        </template>
      </template>
    </template>
    <template v-if="panel==='送礼'&&person">
      <h3>送给{{cast[here][0]}}</h3>
      <small>送礼消耗对应物品，合对方口味时收益更高。</small>
      <div class="present-list">
        <button v-for="item in heldGifts" :key="item" @click="gift=item" :aria-pressed="gift===item">{{item}} × {{game.bag[item]}}</button>
      </div>
      <template v-if="gift&&!giftOffer.reason">
        <p>{{giftOffer.detail+' · '+giftOffer.info}}</p>
        <button class="primary" @click="play('gift')">送出{{gift}} · {{giftOffer.time}} 分</button>
      </template>
      <p v-else>行囊里没有可送的礼物。可以在集市买茶点、去香霖堂挑礼物，或在自宅/厨房做些料理。</p>
    </template>
    <template v-if="panel==='亲密'&&person">
      <h3>{{cast[here][0]}}　<em class="bond">{{bond.label}}</em></h3>
      <p class="tip">好感度 {{person.favor}} · 恋慕程度 {{person.love}}<br>{{bond.hint}}</p>
      <div class="choices">
        <button v-for="a in affection" :key="a.kind" @click="play(a.kind)">
          {{a.label}} <small>{{a.time}} 分</small><small v-if="a.info">{{a.info}}</small>
          <small v-if="a.kind==='confess'">确认心意，成为恋人</small>
        </button>
      </div>
      <p><small v-if="!bond.couple">好感达到 30 后，谈心和每天首次送出对方喜欢的礼物可以增加恋慕。约会中可牵手、拥抱。好感达到 100 且恋慕达到 50 后，可在约会中告白。</small>
        <small v-else>成为恋人后，约会中可牵手、拥抱、轻吻；同行时可在自室陪睡。</small>
      </p>
      <small>亲密互动可重复进行。膝枕须在室内，陪睡需同行且在自室、为恋人；工作时请等对方收工。</small>
    </template>
    <template v-if="panel==='相处'&&person">
      <p class="tip">{{powerName[practitioners[here].type]}} {{practitioners[here].power}} 匹 · 弹幕技巧 {{practitioners[here].technique}} / 5</p>
      <p v-if="practitioners[here].teaches" class="tip">
        请教{{powerName[practitioners[here].teaches]}} ·
        <template v-if="offer('lesson').reason==='今日已请教过'">今天已请教过{{powerName[practitioners[here].teaches]}}，明天可再请教。</template>
        <template v-else-if="offer('lesson').reason==='金钱不足'">学费还差 {{lessonCost-game.money}} 円，好感达到 {{lessonFavor}} 可免费请教。</template>
        <template v-else-if="offer('lesson').reason==='体力不足'">还需恢复 {{-actions.lesson.stamina-game.stamina}} 点体力。</template>
        <template v-else-if="offer('lesson').reason">{{offer('lesson').reason}}</template>
        <template v-else>{{person.favor>=lessonFavor?'好感达标，免费':'学费 '+lessonCost+' 円'}}。灵力和魔力每天各可请教一次。</template>
      </p>
      <h3>{{cast[here][0]}} · {{activity(game,here,duty(game.minutes,here)[2])}}</h3>
      <small>{{game.spot}} · {{cleanliness}}　打扫后会随时间和料理重新积灰。</small>
      <p v-if="game.request&&task.room&&!task.ready&&!isPrivate(game.spot)">此处是普通打扫。委托需前往{{places[task.room.place]}} · {{task.room.spot}}。</p>
      <div v-if="servingTeas.length" class="gifts">
        <label>茶叶 <select v-model="leaf"><option v-for="t in servingTeas" :value="t" :key="t">{{t}} × {{game.bag[t]}}</option></select></label>
        <label v-if="nearby.length>1&&groupTeas.length"><input type="checkbox" v-model="shareTea"> 邀请同场的人</label>
      </div>
      <small v-if="servingTeas.length">每位一份，{{teaParty.length}} 份{{leaf}} · {{teaSummary}}。{{shareTea?'两小时内喝过茶的其他人会跳过。':''}}</small>
      <div v-if="dishes.length" class="gifts"><label>招待用餐
        <select v-model="dish"><option v-for="food in dishes" :key="food" :value="food">{{food}} × {{game.bag[food]}}</option></select>
      </label></div>
      <div class="choices">
        <button v-for="a in extra" :key="a.kind" @click="a.kind==='danmaku'?openPanel('弹幕切磋'):play(a.kind)">
          {{a.label}} <small>{{a.time}} 分</small><small>{{a.info}}</small>
          <small v-if="a.detail">{{a.detail}}</small>
        </button>
      </div>
      <p><small>工作时可帮忙；烤鱼需在室内招待。</small></p>
      <button @click="openPanel('角色行踪')">查看行踪</button>
    </template>
    <section v-if="panel==='道具'">
      <small>泡茶 {{game.routine.brews}} 次 · 每 5 次泡茶额外增加 1 好感，最多 +3。<br>学习经验 {{game.routine.study}} · 演奏经验 {{game.routine.music}}<br>每学习 3 次，打工多赚 50 円。每演奏 3 次，听众好感增益提高 1。两项均可提升 5 次。</small>
      <small>技能　{{skillText}}</small>
      <small>田园　{{farmText}}</small>
      <small v-if="fortune">今日签运　{{fortune.label}}（{{fortune.luck>=2?'采集钓鱼易多得一份':fortune.luck<0?'诸事小心':'平平稳稳'}}）</small>
    <div class="bag">行囊　<small v-for="(count,item) in game.bag" :key="item" v-show="count">{{item}} × {{count}}</small></div>

    </section>
    <section v-if="panel==='日记'"><p v-for="entry in [...game.log].reverse()">{{entry}}</p><small v-if="!game.log.length">还没有写下第一篇日记。</small></section>
    <section v-if="panel==='设置'">
      <label>接口地址<input v-model.trim="config.base"></label>
      <label>API 密钥（留空使用本地回应）<input type="password" autocomplete="off" v-model.trim="config.key"></label>
      <small>密钥保存在当前浏览器，不随存档导出。</small>
      <button v-if="config.key" type="button" @click="config.key=''">清除密钥</button>
      <p v-if="configError" role="alert">{{configError}}</p>
      <ModelConnection v-model="config"/>
      <small>使用模型时，会向所选服务发送玩家资料、角色经历、场景和启用的预设。</small>
      <NarrationSettings v-model="narration"/>
      <button class="primary" @click="closePanel">完成</button>
    </section>

    <template v-if="panel==='委托'">
    <div class="notice" v-if="game.request || task.offered">
      <div>
        <strong>{{game.request?(task.ready?'待报告':'进行中'):'来访委托'}} · {{task.title}}</strong>
        <p>{{cast[task.id][0]}} · {{task.reward}} 円 / 好感 +12</p>
        <template v-if="task.action==='clean'">
          <p v-if="task.ready">打扫已完成，找到{{cast[task.id][0]}}当面领赏。</p>
          <template v-else>
            <p>{{task.goal}}。接单后通过「区内移动」进入私室。打扫公共地点不计入委托。</p>
            <p v-if="sweepWindow"><b>{{game.partner===task.id?'房主正与你同行':sweepWindow.at===game.minutes?'房主已在私室':'预计房主在家 · '+stamp(sweepWindow.at)}}</b></p>
            <small v-else>按当前日程，期限内暂无合适的打扫机会。</small>
            <small v-if="game.partner!==null&&game.partner!==task.id">请先与同行者道别，再进入房主的私室。</small>
            <small v-if="sweepOffer?.reason">{{sweepOffer.reason}}</small>
            <small v-else-if="sweepOffer">体力 {{sweepOffer.stamina}} · 扫完后回到「委托」领赏</small>
          </template>
        </template>
        <p v-else>{{task.goal}}</p>
        <small>请在{{stamp(task.until)}}前当面报告 · 逾期好感 −3</small>
        <small v-if="game.request">委托人{{nextMeeting(game,task.id)}}</small>
        <small v-else>访客 12:00 离开村落</small>
      </div>
      <div v-if="task.offered"><button class="primary" @click="play('accept')">接下委托</button> <button @click="play('decline')">婉拒</button></div>
      <template v-else-if="task.action==='clean'&&!task.ready">
        <button v-if="sweepOffer&&!sweepOffer.reason" class="primary" @click="sweepForIssuer">帮{{cast[task.id][0]}}打扫 · {{sweepOffer.time}} 分</button>
        <button v-else-if="game.place!==task.room.place" @click="go('地图')">大地图 · {{places[task.room.place]}}</button>
        <button v-else-if="game.room" @click="play('leave')">先外出</button>
        <button v-else-if="game.spot!==task.room.spot&&(game.partner===null||game.partner===task.id)" @click="play('walk',game.place,task.room.spot)">进入{{task.room.spot}} · 5 分</button>
        <button v-else @click="focusId=task.id;query='';panel='角色行踪'">查看委托人行踪</button>
      </template>
      <button v-else-if="task.ready&&task.at" @click="play('report')">交付并领赏</button>
    </div>
    <small v-else-if="guest!==null">{{cast[guest][0]}} 正在村中大街做客，午间离开。</small>
    <small v-else>每天 08:00–12:00 可在村中大街听取来访者的委托。</small>

    </template>
    </div></dialog>
  </fieldset>
  <button v-if="generating" class="skip-ai" @click="generating.abort()">跳过生成</button>
</main>
<input hidden type="file" ref="file" accept=".json" @change="restore">
</template>
