<script setup>
import {computed} from 'vue'
import {plan,day,calendar,prices} from './daily.js'
import {forests,goods,logIn,logging,payday,quote} from './income.js'
import {places,stamp} from './game.js'
import {spots} from './spots.js'
import {skillLevel} from './play.js'

const props=defineProps({game:Object})
const regions=Object.fromEntries(spots.flatMap((rows,i)=>rows.map(([name])=>[name,i])))
const today=computed(()=>day(props.game.minutes))
const due=computed(()=>payday(props.game))
const held=computed(()=>logIn(props.game.bag))
const current=computed(()=>logging(props.game,props.game.spot,today.value))
const cargo=computed(()=>[held.value,'竹材',...goods].filter(k=>k&&props.game.bag[k]))
const market=computed(()=>props.game.spot==='集市')
const sites=computed(()=>Object.keys(forests).map(spot=>({
  spot,region:regions[spot],...logging(props.game,spot,today.value)
})))
const chop=computed(()=>{
  if(!current.value)return null
  try{return plan(props.game,{kind:'chop'})}
  catch(e){return {reason:e.message}}
})
const clock=computed(()=>props.game.minutes%1440)
</script>
<template>
  <div class="livelihood">
    <div class="ledger">
      <div><b>{{game.money}} 円</b> · {{stamp(game.minutes)}} · {{game.room?'自宅':game.spot}}</div>
      <span>体力 {{game.stamina}}　伐木 Lv.{{skillLevel(game.play.skills.logging)}}{{game.bag.伐木锯?' · 已装备伐木锯':''}}</span>
      <span>就寝到账 {{due.total}} 円 · {{due.summary}}</span>
    </div>
    <small>在林地通过「日常」伐木，携带货物到人类村落的集市，在「出售」中交货。</small>
    <section v-if="current">
      <h3>{{game.spot}} · {{current.key}}　{{calendar(game.minutes,game.place).weather}}</h3>
      <p>{{current.time}} 分钟 · 消耗 {{current.effort}} 体力 · 今日收购 {{current.price}} 円</p>
      <p v-if="chop.reason" class="notice">{{chop.reason}}</p>
      <p v-else>现在可在「日常」{{current.key==='竹材'?'砍竹':'伐木'}}，预计 {{stamp(game.minutes+current.time).split('　')[1]}} 完工。</p>
      <small v-if="!chop.reason&&clock+current.time>=1080">完工后赶不上今天的收购，可留到明天按新报价出售。</small>
    </section>
    <section v-if="market||cargo.length">
      <h3>{{market?'集市 · 出售':'待售货物'}}</h3>
      <p v-if="cargo.length">{{cargo.map(k=>k+' × '+game.bag[k]).join('　')}}</p>
      <small>木材商 09:00–18:00 · 摆摊 08:00–18:00 · 售出即到账</small>
      <template v-if="market">
        <p v-if="clock<540||clock>1080" class="notice">木材商尚未营业或已收摊。</p>
        <p v-else-if="held&&clock<=1020&&game.stamina<120">加工交货还需 {{120-game.stamina}} 体力，可直接出售。</p>
        <p v-if="clock>1050&&cargo.some(k=>goods.includes(k))">今天已来不及摆摊。</p>
        <p v-if="!cargo.length">暂时没有货物。可在林地伐木，或到水边钓鱼。</p>
      </template>
    </section>
    <section v-if="!market">
      <h3>人类村落 · 集市</h3>
      <small>跨区先到村中大街，再步行 5 分钟到集市。</small>
      <small v-if="!cargo.length">木材商 09:00–18:00 · 摆摊 08:00–18:00</small>
    </section>
    <section>
      <h3>伐木地点 · 06:00–18:00</h3>
      <small>大雨停工。原木只能携带一根，竹材可累积。售价按交货当天计算。</small>
      <div class="sites" v-for="r in sites" :key="r.spot">
        <div>{{places[r.region]}} · {{r.spot}}
          <small>{{r.key}} {{r.price}} 円 · {{r.time}} 分钟 · 体力 −{{r.effort}}</small>
        </div>
        <span v-if="game.spot===r.spot">当前地点</span>
      </div>
      <small v-if="!game.bag.伐木锯">集市、河童工坊的「商店」出售伐木锯（{{prices.伐木锯}} 円），可节省体力和时间。</small>
    </section>
    <section>
      <h3>集市行情 · 每份</h3>
      <div class="goods"><span v-for="k in goods" :key="k">{{k}}　{{quote(k,today)}} 円</span></div>
      <small>每次摆摊 30 分钟，可单卖或批量出售同类货物，最多 5 份。</small>
    </section>
    <section>
      <h3>零工与清扫</h3>
      <small>村中大街或集市 08:00–18:00 可在「日常」打零工。也可在角色工作时选择「相处 → 帮忙干活」。工资与清扫报酬回家就寝时领取。</small>
    </section>
  </div>
</template>
<style scoped>
.livelihood{font-size:14px;line-height:1.55}
.livelihood section{margin:10px 0;padding:10px 0;border:0;border-top:1px solid #d6c8ad;background:none;box-shadow:none}
.livelihood h3,.livelihood p{margin:4px 0}
.ledger{display:grid;gap:3px;background:#eae8d9;border-radius:8px;padding:10px 13px;margin:12px 0;color:#385445}
.ledger b{font-size:19px}
.livelihood small{display:block;overflow-wrap:anywhere}
.sites{display:flex;justify-content:space-between;align-items:center;gap:6px;margin:10px 0}
.goods{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(185px,100%),1fr));gap:6px;margin:8px 0}
.notice{color:#924533}
</style>
