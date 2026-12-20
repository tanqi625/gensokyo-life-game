<script setup>
import {ref,watch} from 'vue'
import {parsePreset,narrationKey,emptyNarration} from './narration.js'

const narration=defineModel({required:true})
const error=ref(''),reading=ref(false)
watch(narration,n=>{
  try{localStorage.setItem(narrationKey,JSON.stringify(n))}
  catch{error.value='浏览器无法保存，叙事设置仅在本页生效'}
},{deep:true,flush:'sync'})
async function importPreset(event){
  const file=event.target.files[0]
  if(!file)return
  reading.value=true
  error.value=''
  try{
    if(file.size>4*1024*1024)throw Error('预设文件请控制在 4 MB 内')
    narration.value={...narration.value,...parsePreset(await file.text(),file.name)}
  }catch(e){error.value=e.message}
  finally{reading.value=false;event.target.value=''}
}
function removePreset(){
  error.value=''
  narration.value={...emptyNarration(),guide:narration.value.guide}
}
</script>
<template>
  <h3>叙事预设</h3>
  <small>所有场景共用，留空时使用内置叙事。</small>
  <label>补充要求（可选）<textarea rows="3" maxlength="3000" v-model="narration.guide" placeholder="在这里填写你希望的语气、视角或篇幅"></textarea></label>
  <label>SillyTavern 聊天补全预设 · JSON<input type="file" accept=".json,application/json" :disabled="reading" @change="importPreset"></label>
  <small>预设控制旁白和排版，角色对白统一用自然口语。浏览器会保存预设副本，修改 JSON 后请重新导入，仅影响之后生成的 AI 回应。</small>
  <p v-if="error" role="alert">{{error}}</p>
  <div v-if="narration.blocks.length" class="preset">
    <label><input type="checkbox" v-model="narration.enabled"> 使用 {{narration.name}}</label>
    <details><summary>查看 {{narration.blocks.length}} 条提示词</summary>
      <div v-for="(b,i) in narration.blocks" :key="i"><b>{{b.title}} · {{b.role}}</b><p>{{b.content}}</p></div>
    </details>
    <button :disabled="reading" @click="removePreset">移除预设</button>
  </div>
</template>
<style scoped>
textarea{display:block;width:100%;resize:vertical;padding:10px;font:inherit;color:inherit;border:1px solid #d4c9ae;border-radius:6px;background:#fffcf5}
.preset{overflow-wrap:anywhere;padding:8px 12px;background:#efeada;border-radius:8px;margin:12px 0}
details{margin:8px 0;max-height:30vh;overflow:auto}
summary{cursor:pointer}
p{white-space:pre-wrap}
</style>
