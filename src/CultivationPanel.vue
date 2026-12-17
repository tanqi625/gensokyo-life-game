<script setup>
import {computed,ref} from 'vue'
import {nextMeeting} from './visits.js'
import {day} from './daily.js'
import {skillLevel} from './play.js'
import {meditationLimit,currentPower,duelPercent,meditatePercent,pathLimit,practitioners,powerName,maxStamina,learned,practiceSite,lessonCost,lessonFavor} from './cultivation.js'
const props=defineProps({game:Object,nearby:Array})
defineEmits(['track'])
const paths=['spirit','magic']
const teachers=Object.fromEntries(paths.map(type=>[type,practitioners.filter(p=>p.teaches===type)]))
const selected=ref({spirit:teachers.spirit[0].id,magic:teachers.magic.find(p=>p.name==='雾雨魔理沙').id})
const present=computed(()=>props.nearby.map(id=>practitioners[id]).filter(p=>p.teaches))
const today=computed(()=>day(props.game.minutes))
const site=computed(()=>practiceSite(props.game))
const locationNames={spirit:'神灵庙 · 灵力加成',magic:'命莲寺 · 魔力加成',home:'自宅',summit:'山顶 · 双系加成'}
</script>
<template>
  <section class="cultivate">
    <div class="powers">
      <div v-for="type in paths" :key="type">
        {{powerName[type]}} <b>{{currentPower(game.path,type)}} / {{game.path[type]}}</b> 匹
        <small>{{type==='spirit'?'每匹上限增加 5 点体力上限，当前灵力影响耐久':'提高火力，10 / 100 匹各多一张符卡'}}</small>
      </div>
    </div>
    <p>体力 {{game.stamina}} / {{maxStamina(game)}}　战斗 Lv.{{skillLevel(game.play.skills.combat)}}　持有 {{game.money}} 円</p>
    <small>切磋消耗各系上限的 {{duelPercent}}%，不足时用尽余量。室内「日常 → 冥想」每 10 分钟恢复各系上限的 {{meditatePercent}}%，今日剩余 {{meditationLimit-game.routine.meditations}} / {{meditationLimit}} 次。就寝后体力、灵力与魔力全部回满。</small>
    <h3>每日修行 · {{locationNames[site]||'需前往修行地点'}}</h3>
    <small>请教后可修炼对应流派。每日任选一项，消耗 60 分钟、100 体力。基础增幅为自宅 +5 匹，神灵庙修灵力或命莲寺修魔力 +10 匹，山顶两系均为 +8 匹。非对应流派在庙、寺修行 +5 匹。超过 200 匹后，修行和请教的增幅按该系力量等比例提高，单系上限 {{pathLimit}} 匹。</small>
    <p v-if="game.path.practice===today" role="status">今日修行已完成，明日可继续。</p>
    <p v-else-if="!site">修行地点包括自宅、神灵庙、命莲寺和妖怪之山山顶。</p>
    <p v-else-if="game.stamina<100">体力不足，请先休息。</p>
    <small v-else>在「日常」选择基础修行或已学会的流派。</small>
    <small v-if="!paths.some(k=>learned(game.path,k))">未拜师时可练基础，获得战斗经验。</small>
    <h3>拜师请教 · 每系每日一次</h3>
    <small>同一流派的老师共享次数。请教基础提升 10 匹，消耗 40 分钟、60 体力。好感达到 {{lessonFavor}} 免费，否则支付 {{lessonCost}} 円。</small>
    <small>找到老师后，选择「相处 → 请教」。工作期间也可以请教。</small>
    <small v-if="present.length">在场老师 · {{present.map(p=>p.name).join('、')}}</small>
    <div v-for="type in paths" :key="type">
      <div class="mentor">
        <label>{{powerName[type]}}老师 · {{game.path[type+'Lesson']===today?'今日已请教':'今日剩余 1 次'}}
          <select v-model.number="selected[type]">
            <option v-for="p in teachers[type]" :value="p.id" :key="p.id">{{p.name}} · 好感 {{game.people[p.id].favor}}</option>
          </select>
        </label>
        <button @click="$emit('track',selected[type])">查看行踪</button>
      </div>
      <small>{{nextMeeting(game,selected[type])}}</small>
    </div>
  </section>
</template>
<style scoped>
.cultivate{padding:0;font-size:14px}
.powers{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr));gap:8px;margin:12px 0}
.powers div{background:#e1ebdf;color:#2a5549;border-radius:9px;padding:12px}
.powers div+div{background:#ebe4f1;color:#58456b}
.powers b{font:600 18px Georgia}
.cultivate h3{border-top:1px solid #c7b99680;padding-top:12px}
.cultivate small{display:block;line-height:1.6}
.mentor{display:flex;align-items:end;gap:8px;margin:10px 0}
.mentor label{min-width:0;flex:1;margin:0}
.mentor select{display:block;width:100%;color:inherit;padding:10px 5px;background:#fffdf6;border:1px solid #ccc2ac;border-radius:6px}
.mentor button{flex:none;padding:9px}
</style>
