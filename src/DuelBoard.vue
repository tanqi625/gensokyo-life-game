<script setup>
import {ref,onMounted,onBeforeUnmount} from 'vue'
import {quickChance,startDuel,stepDuel,width,height,fps,limit} from './duel.js'
import {powerName,powerChange,currentPower} from './cultivation.js'
const props=defineProps({game:Object,id:Number})
const emit=defineEmits(['finish','quick'])
const arena=ref(),expanded=ref(false)
function syncFullscreen(){
  expanded.value=document.fullscreenElement===arena.value
  pointer=null
  keys.clear()
}
async function toggleFullscreen(){
  if(document.fullscreenElement===arena.value){
    await document.exitFullscreen()
  }else if(expanded.value){
    expanded.value=false
  }else{
    try{await arena.value.requestFullscreen()}
    catch{expanded.value=true} // 嵌入浏览器不支持原生全屏时铺满页面
  }
}
const board=ref(),mode=ref('ready'),d=startDuel(props.game,props.id)
const costs=Object.entries(powerChange(props.game.path,false)).map(([type,n])=>powerName[type]+(-n)+' 匹').join('、')
const charges=ref(d.spells),seconds=ref(30),life=ref(d.life)
const keys=new Set(),frames=[]
let cx,background,raf,time,elapsed=0,target=[d.x,d.y],cast=false,pointer=null,drag
const {colors,title,work,tip}=d.pattern
const source=work?'https://thwiki.cc/符卡列表#'+encodeURIComponent(work):null
const motifs={
  札:'M-7 -4H7V4H-7Z',
  刃:'M-7 -2L3 -3L10 0L3 3L-7 2L-4 0Z',
  晶:'M8 0L0 -5L-8 0L0 5Z',
  瓣:'M8 0Q-1 -9 -7 -2L-5 0L-7 2Q-1 9 8 0Z',
  心:'M0 6C-14 -3 -4 -10 0 -4C4 -10 14 -3 0 6Z',
  音:'M2 3A4 4 0 1 1 0 -1V-8L6 -5V-3L2 -5Z',
  星:'M0 -7L2 -2L7 -2L3 1L4 6L0 3L-4 6L-3 1L-7 -2L-2 -2Z'
}
const glyphs=Object.fromEntries(Object.entries(motifs).map(([k,v])=>[k,new Path2D(v)]))
function drawBullet(b){
  const color=colors[b.color]
  const glyph=glyphs[b.shape]
  cx.save()
  cx.translate(b.x,b.y)
  if(b.delay>0)cx.globalAlpha=.48
  dot(0,0,b.r+4,color+'30')
  if(glyph){
    if(b.shape==='星')cx.rotate(b.age*.055)
    else if(b.shape!=='心'&&b.shape!=='音')cx.rotate(Math.atan2(b.vy,b.vx))
    cx.fillStyle=color
    cx.fill(glyph)
    cx.strokeStyle='#fff7dc'
    cx.lineWidth=.8
    cx.stroke(glyph)
    if(b.shape==='札'){
      cx.fillStyle='#fff2dc';cx.fillRect(-4,-2,8,4)
      cx.fillStyle='#b43a42';cx.fillRect(-2,-1,4,2)
    }else dot(0,0,1.6,'#fffcdf')
  }else{
    dot(0,0,b.r+.6,color)
    dot(0,0,b.r*.55,'#fffada')
  }
  if(b.frozen){
    cx.strokeStyle='#c3faff'
    cx.beginPath();cx.arc(0,0,8,0,Math.PI*2);cx.stroke()
  }
  cx.restore()
}
function drawBeam(l){
  const color=colors[l.color]
  cx.save()
  cx.translate(l.x,l.y)
  cx.rotate(Math.atan2(l.dy,l.dx))
  cx.fillStyle=color+'42';cx.fillRect(0,-l.r,600,l.r*2)
  if(l.age<=l.warn){
    cx.strokeStyle=color;cx.setLineDash([6,5]);cx.lineDashOffset=-l.age
    cx.beginPath();cx.moveTo(0,0);cx.lineTo(600,0);cx.stroke()
    dot(0,0,l.r*l.age/l.warn,color)
  }else{
    cx.fillStyle=color;cx.fillRect(0,-l.r,600,l.r*2)
    cx.fillStyle='#fffce4';cx.fillRect(0,-l.r*.55,600,l.r*1.1)
  }
  cx.restore()
}
function dot(x,y,r,color){
  cx.fillStyle=color
  cx.beginPath();cx.arc(x,y,r,0,2*Math.PI);cx.fill()
}
function crest(x,y,r,color,angle){
  cx.save()
  cx.translate(x,y);cx.rotate(angle)
  cx.lineWidth=1;cx.strokeStyle=color
  cx.beginPath();cx.arc(0,0,r,0,Math.PI*2);cx.stroke()
  for(let i=0;i<8;i++){
    cx.rotate(Math.PI/4)
    cx.beginPath();cx.moveTo(0,2);cx.lineTo(-r*.23,r*.59);cx.lineTo(0,r*1.22);cx.lineTo(r*.23,r*.59);cx.closePath();cx.stroke()
  }
  dot(0,0,r*.25,color)
  cx.restore()
}
function paint(){
  cx.fillStyle=background;cx.fillRect(0,0,width,height)
  for(let i=1;i<=72;i++){
    dot((i*113)%width,((i*i*19)+d.t*.24)%height,i%3===0?1:.5,'#e2faff72')
  }
  cx.fillStyle='#ffead728';cx.fillRect(15,12,width-30,4)
  cx.fillStyle=colors[0];cx.fillRect(15,12,(width-30)*Math.max(0,d.hp)/d.max,4)
  for(const l of d.beams)drawBeam(l)
  for(const s of d.sources){
    cx.globalAlpha=1-s.age/30
    crest(s.x,s.y,14,colors[s.color],-d.t/18)
    cx.globalAlpha=1
  }
  crest(d.bx,d.by,24,colors[0],d.t/34)
  if(d.flash){
    cx.fillStyle='rgba(145,246,248,'+d.flash/85+')';cx.fillRect(0,0,width,height)
    crest(d.x,d.y,18+(20-d.flash)*20,'#bbffe9',d.t/9)
  }
  for(const b of d.shots){
    cx.fillStyle='#8cffde';cx.fillRect(b.x-1.5,b.y,3,13)
  }
  for(const b of d.bullets)drawBullet(b)
  const second=d.hp<d.max/2
  const caption=(second?'二式 · ':'一式 · ')+title
  cx.font='12px system-ui';cx.textAlign='right'
  const length=Math.min(318,cx.measureText(caption).width)
  cx.fillStyle='#191729cb';cx.fillRect(width-21-length,19,length+12,18)
  cx.fillStyle='#fff4d8';cx.fillText(caption,width-15,33,318)
  if(d.shield)dot(d.x,d.y,17,'#77ffee59')
  crest(d.x,d.y,11,'#84ffea',-d.t/38)
  dot(d.x,d.y,4,'#fff')
}
function loop(now){
  elapsed+=Math.min(100,now-time);time=now
  while(elapsed>=1000/fps&&!d.result){
    elapsed-=1000/fps
    if(keys.size)target=[d.x+7*(keys.has('right')-keys.has('left')),d.y+7*(keys.has('down')-keys.has('up'))]
    const frame=[Math.round(Math.max(0,Math.min(width,target[0]))),Math.round(Math.max(0,Math.min(height,target[1]))),Number(cast)]
    frames.push(frame);cast=false
    stepDuel(d,frame)
  }
  seconds.value=Math.ceil((limit-d.t)/fps)
  charges.value=d.spells;life.value=d.life
  paint()
  if(d.result){
    mode.value='done'
    emit('finish',frames)
  }else raf=requestAnimationFrame(loop)
}
function resume(){
  if(mode.value==='running'||d.result)return
  mode.value='running';time=performance.now()
  raf=requestAnimationFrame(loop)
}
function pause(){
  if(mode.value!=='running')return
  cancelAnimationFrame(raf);mode.value='paused';keys.clear();cast=false;pointer=null;target=[d.x,d.y]
}
function move(e){
  if(mode.value!=='running'||(pointer!==e.pointerId&&e.pointerType!=='mouse'))return
  const rect=board.value.getBoundingClientRect()
  const x=(e.clientX-rect.left)*width/rect.width,y=(e.clientY-rect.top)*height/rect.height
  if(e.pointerType==='mouse')target=[x,y]
  else if(e.type==='pointerdown')drag=[d.x-x,d.y-y]
  else target=[x+drag[0],y+drag[1]]
}
function down(e){
  if(mode.value!=='running')return
  pointer=e.pointerId;board.value.setPointerCapture(pointer);move(e)
}
const directions={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right'}
function key(e){
  if(e.code==='Escape'&&expanded.value&&e.type==='keydown'){
    e.preventDefault()
    toggleFullscreen()
    return
  }
  if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
  if(mode.value!=='running')return
  const dir=directions[e.code]
  if(dir||e.code==='KeyJ')e.preventDefault()
  if(dir){
    if(e.type==='keydown')keys.add(dir)
    else {keys.delete(dir);target=[d.x,d.y]}
  }
  if(e.code==='KeyJ'&&e.type==='keydown'&&!e.repeat)cast=true
}
onMounted(()=>{
  document.addEventListener('fullscreenchange',syncFullscreen)
  cx=board.value.getContext('2d')
  cx.scale(2,2)
  background=cx.createLinearGradient(0,0,0,height)
  background.addColorStop(0,'#392846');background.addColorStop(.52,'#172836');background.addColorStop(1,'#07383a')
  paint()
  window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',pause)
})
onBeforeUnmount(()=>{
  document.removeEventListener('fullscreenchange',syncFullscreen)
  cancelAnimationFrame(raf)
  window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',pause)
})
</script>
<template>
  <div class="duel" ref="arena" :class="{expanded}">
    <div class="score"><b>{{d.enemy.name}} · {{powerName[d.enemy.type]}} {{d.enemy.power}} 匹</b><span>{{seconds}} 秒</span>
      <button type="button" :aria-pressed="expanded" @click="toggleFullscreen">{{expanded?'退出全屏':'全屏'}}</button>
    </div>
    <div class="field">
      <canvas ref="board" width="720" height="840" aria-label="弹幕战场" @pointermove="move" @pointerdown="down" @pointerup="pointer=null"></canvas>
      <div v-if="mode!=='running'" class="veil">
        <b>{{mode==='ready'?'符卡切磋':mode==='paused'?'暂停':d.result==='win'?'胜利':'落败'}}</b>
        <strong>{{title}}</strong>
        <p>{{tip}}。半血后追加第二段攻击。</p>
        <p>移动下方青色光点，避开弹幕，对准上方敌人自动射击。30 秒内击破即胜。</p>
        <p>方向键 / WASD · 鼠标或触屏拖动<br>按 J 或点击符卡按钮清弹并反击</p>
        <button v-if="mode!=='done'" @click="resume">{{mode==='ready'?'开始切磋':'继续战斗'}}</button>
      </div>
    </div>
    <div class="score"><span>耐久 {{life}} / {{d.hearts}}</span>
      <button v-if="mode==='ready'" @click="$emit('quick')">快速结算</button>
      <button v-if="mode==='running'" @click="pause">暂停</button>
      <button v-if="charges" aria-keyshortcuts="J" class="primary" :disabled="mode!=='running'" @click="cast=true">{{currentPower(game.path,'magic')?'星落':'结界'}} [J] · {{charges}} 次</button>
    </div>
    <div v-if="!expanded" class="source"><b>{{title}}</b>
      <a v-if="work" :href="source" target="_blank" rel="noopener noreferrer" title="在 THBWiki 核对招式出处">《{{work}}》 ↗</a>
      <small v-else>原创练习卡</small>
    </div>
    <small v-if="!expanded">弹幕技巧 {{d.enemy.technique}} / 5 · 快速结算胜率 {{quickChance(game,id)}}%<br>切磋消耗 40 分钟、60 体力、{{costs}}。手动完成额外获得 1 点战斗经验。</small>
  </div>
</template>
<style scoped>
.duel{margin-top:8px}
.source{display:flex;align-items:baseline;justify-content:space-between;gap:3px 8px;flex-wrap:wrap;margin:7px 0;font-size:13px}
.source a{color:#476950;text-underline-offset:3px}
.veil strong{font-size:16px;color:#ffe4a2;overflow-wrap:anywhere}
.field{position:relative;width:min(100%,45dvh,400px);margin:6px auto}
canvas{display:block;width:100%;border-radius:14px;touch-action:none;cursor:crosshair}
.score{display:flex;gap:6px;align-items:center;justify-content:space-between;flex-wrap:wrap;font-size:14px}
.score button{padding:7px 12px}
.veil{position:absolute;inset:0;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;background:#07172988;color:#fff8df;padding:12px;overflow:auto}
.veil b{font:700 24px STSong,serif;letter-spacing:4px}
.veil p{font-size:14px;margin:6px 0;line-height:1.55;max-width:280px}
.veil button{background:#ffeac4;color:#342532;margin-top:8px;padding:9px 25px}
@media(max-height:570px){.field{width:min(100%,58dvh)}.veil p{font-size:12px;margin:2px}.veil b{font-size:16px}}
.duel.expanded,.duel:fullscreen{
  position:fixed;inset:0;z-index:10;width:100%;height:100dvh;max-width:none;max-height:none;margin:0;
  display:grid;grid-template-rows:auto minmax(0,1fr) auto;justify-items:center;gap:5px;
  padding:max(6px,env(safe-area-inset-top)) 8px max(6px,env(safe-area-inset-bottom));
  background:radial-gradient(ellipse at top,#362b48,#0a1923 72%);color:#fff4d8
}
.expanded .field{width:min(100%,calc((100dvh - 105px) * 6 / 7));height:auto;aspect-ratio:6/7;margin:auto;align-self:center}
.expanded canvas{height:100%;width:100%;object-fit:contain}
.expanded .score{width:min(100%,max(340px,78dvh));font-size:13px;flex-wrap:nowrap}
.expanded .score b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.expanded .score span,.expanded .score button{flex:none}
.score span{font:inherit;color:inherit}
.expanded .score button{padding:6px 10px}
.expanded .veil{justify-content:safe center}
</style>
