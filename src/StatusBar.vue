<script setup>
import {computed} from 'vue'
import {maxStamina,currentPower} from './cultivation.js'
import {day} from './daily.js'
import {clockText} from './shifts.js'

const props=defineProps({game:Object,today:Object,forecast:Object})
const meters=computed(()=>{
  const s=props.game
  return [
    {key:'stamina',label:'体力',value:s.stamina,max:maxStamina(s),icon:'M12 21S2 15 2 8.5A5.6 5.6 0 0 1 12 5a5.6 5.6 0 0 1 10 3.5C22 15 12 21 12 21Z'},
    {key:'spirit',label:'灵力',value:currentPower(s.path,'spirit'),max:s.path.spirit,icon:'M12 1Q4 10 4 15a8 8 0 0 0 16 0Q20 10 12 1M7 14q1 4 5 6-6 0-5-6'},
    {key:'magic',label:'魔力',value:currentPower(s.path,'magic'),max:s.path.magic,icon:'M12 1C14 9 15 10 23 12C15 14 14 15 12 23C10 15 9 14 1 12C9 10 10 9 12 1'}
  ]
})
const night=computed(()=>props.today.h<6||props.today.h>=19)
const compactMoney=new Intl.NumberFormat('zh-CN',{notation:'compact',maximumFractionDigits:1})
</script>

<template>
  <div class="status" role="group" aria-label="游戏状态">
    <div class="date" :title="today.date">
      <div class="seal" :data-season="today.seasonName">{{today.seasonName}}<small>{{today.monthDay}}日</small></div>
      <div class="calendar"><div>第 {{day(game.minutes)+1}} 日</div><small>{{today.weekday}}</small></div>
      <time :datetime="clockText(game.minutes)">{{clockText(game.minutes)}}</time>
    </div>
    <div class="weather" :title="'下个时段 · '+forecast.period+' '+forecast.weather">
      <svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <g v-if="!today.wet" :transform="today.weather==='多云'?'translate(1 -1) scale(.76)':undefined">
          <path v-if="night" d="M24 22A12 12 0 0 1 12 4a12.6 12.6 0 1 0 14 18Z" fill="#cfac60" stroke="#ac8038"/>
          <g v-else stroke="#be7932">
            <circle cx="16" cy="16" r="8" fill="#efbc5e"/>
            <path v-for="n in 8" :key="n" d="M16 2v3" :transform="'rotate('+45*n+' 16 16)'"/>
          </g>
        </g>
        <g v-if="today.weather!=='晴朗'" stroke="#567885" :transform="today.wet?'translate(0 -6)':undefined">
          <path d="M8 25a5.5 5.5 0 0 1 0-11 8.5 8.5 0 0 1 16.5 1.5A4.8 4.8 0 0 1 25 25Z" fill="#e3edef"/>
          <path v-if="today.weather==='落雪'" d="M9 30h.1M16 33h.1M23 30h.1" stroke-width="3"/>
          <path v-else-if="today.wet" :d="today.weather==='大雨'?'M9 28l-3 6m11-6-3 7m11-7-3 6':'M12 29l-2 4m11-4-2 4'"/>
        </g>
      </svg>
      <div>{{today.weather}}<small>{{today.period}}</small></div>
    </div>
    <div class="vitals">
      <div class="meter" v-for="m in meters" :key="m.key" :class="[m.key,{low:m.key==='stamina'&&m.value<=300}]">
        <span class="label">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" fill-rule="evenodd"><path :d="m.icon"/></svg>
          {{m.label}}
        </span>
        <div class="amount">{{m.value}} <small>/ {{m.max}}</small></div>
        <div class="track" role="meter" :aria-label="m.label" aria-valuemin="0" :aria-valuetext="m.value+' / '+m.max" :aria-valuemax="m.max" :aria-valuenow="m.value">
          <div :style="{width:(m.max?100*m.value/m.max:0)+'%'}"></div>
        </div>
      </div>
    </div>
    <div class="money" :title="'所持金 '+game.money+' 円'" :aria-label="'所持金 '+game.money+' 円'" role="group">
      <svg viewBox="0 0 24 24" aria-hidden="true" stroke="#996527">
        <circle cx="12" cy="12" r="10.5" fill="#efd08b"/>
        <circle cx="12" cy="12" r="8" fill="#deb362"/>
        <rect x="9" y="9" width="6" height="6" fill="#fff6df"/>
      </svg>
      <div :class="{large:game.money>=100000}">{{game.money.toLocaleString('zh-CN')}}</div>
      <div v-if="game.money>=100000" class="compact">{{compactMoney.format(game.money)}}</div>
      <small>円</small>
    </div>
  </div>
</template>

<style scoped>
.status{
  --line:#cabc9f99;
  display:grid;grid-template-columns:auto minmax(0,1fr) auto;
  grid-template-areas:"date bars weather" "date bars money";
  align-items:center;gap:2px 14px;width:min(100%,590px);
  margin:10px 0;padding:6px 12px;white-space:nowrap;
  background:linear-gradient(105deg,#fffaf0f7,#f6efe0f2);backdrop-filter:blur(12px);
  border:1px solid #fffbed;border-radius:12px;
  box-shadow:0 4px 18px #32241424,inset 0 0 0 1px #bb9d694a;
  color:#413d33;font:600 12px/1.2 system-ui;font-variant-numeric:tabular-nums
}
.panorama .status{position:absolute;left:var(--edge);top:12px;z-index:3;margin:0;max-width:calc(100% - 2 * var(--edge))}
.date{grid-area:date;display:grid;grid-template-columns:auto auto;align-items:center;gap:2px 8px}
.seal{grid-row:1/3;display:grid;justify-items:center;align-content:center;gap:2px;width:32px;height:42px;background:#a04841;border-radius:7px 5px 7px 4px;color:#fff9eb;font:bold 18px/1 KaiTi,STKaiti,serif;outline:1px solid #ffedce9c;outline-offset:-3px}
.seal[data-season=夏]{background:#477563}
.seal[data-season=秋]{background:#a45f29}
.seal[data-season=冬]{background:#486c85}
.seal small{font:500 10px/1.1 system-ui;color:inherit}
.calendar,.weather,.weather>div,.money,.label{display:flex;align-items:center;gap:5px}
small{font:500 11px/1.2 system-ui;color:#746957}
time{color:#813b32;font:600 24px/1 Cambria,serif;font-variant-numeric:tabular-nums}
.weather{grid-area:weather}
.weather svg{width:20px}
.money{grid-area:money;color:#805124;font-size:14px}
.money svg{width:17px}
.money .large{display:none}
.money small{color:inherit}
.vitals{grid-area:bars;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:3px 8px;border-inline:1px solid var(--line);padding-inline:14px}
.meter{--ink:#47765c;--tint:#8eac75;grid-column:1/-1;display:grid;grid-template-columns:subgrid;align-items:center;color:var(--ink)}
.spirit{--ink:#35698b;--tint:#77adbf}
.magic{--ink:#76518d;--tint:#b190c3}
.low{--ink:#ad4033;--tint:#d57d43}
.label{font:inherit;color:inherit;gap:3px}
.label svg{width:13px}
.amount{grid-column:3;text-align:right;color:#353c36;display:flex;justify-content:flex-end;align-items:baseline;gap:4px}
.low .amount{color:var(--ink)}
.track{grid-area:1/2;position:relative;height:7px;border-radius:6px;background:#e3dccc;box-shadow:inset 0 1px 2px #58452e22;overflow:hidden}
.track>div{height:100%;background:linear-gradient(90deg,var(--ink),var(--tint));border-radius:inherit;transition:width .35s ease}
.track:after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 calc(20% - 1px),#fff8e685 calc(20% - 1px) 20%)}
@media(max-width:960px){
  .panorama .status{top:51px}
}
@media(max-width:600px){
  .status{padding-inline:8px;column-gap:8px}
  .vitals{padding-inline:8px;column-gap:5px}
}
@media(max-width:490px){
  .status{grid-template-areas:"date weather money" "bars bars bars";gap:5px 4px}
  .date{display:flex;gap:5px}
  .seal{height:30px;width:26px;font-size:14px;gap:0}
  .calendar{display:grid;gap:0}
  time{font-size:20px}
  .weather{justify-self:center;gap:3px}
  .weather>div{display:grid;gap:0}
  .money{font-size:13px;gap:3px}
  .vitals{padding:5px 0 0;border:0;border-top:1px solid var(--line);column-gap:7px}
}
@media(max-width:370px){
  .money svg,.weather svg{display:none}
  .calendar,.money{font-size:11px}
}
@media(prefers-reduced-motion:reduce){.track>div{transition:none}}
</style>
