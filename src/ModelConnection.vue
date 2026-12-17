<script setup>
import {ref,watch,onBeforeUnmount} from 'vue'
import {fetchModels,testConnection,ModelError} from './ai.js'

const config=defineModel({required:true})
const models=ref([]),pending=ref(''),message=ref(''),failed=ref(false)
const providerKey='gensokyo-life-providers-v1'
const providers=ref([]),activeName=ref('')
try{
  const list=JSON.parse(localStorage.getItem(providerKey))
  if(Array.isArray(list))providers.value=list.filter(p=>p&&typeof p.name==='string'&&
    typeof p.base==='string'&&typeof p.key==='string'&&typeof p.model==='string')
}catch{}
function persistProviders(){try{localStorage.setItem(providerKey,JSON.stringify(providers.value))}catch{}}
function switchProvider(name){
  const p=providers.value.find(p=>p.name===name)
  if(!p){activeName.value='';return}
  config.value={key:p.key,base:p.base,model:p.model,
    timeout:Number.isFinite(p.timeout)?p.timeout:120}
  activeName.value=name
}
function saveProvider(){
  let host=''
  try{host=new URL(config.value.base).hostname}catch{}
  const name=prompt('供应商名称',activeName.value||host)?.trim()
  if(!name)return
  const p={name,base:config.value.base,model:config.value.model,key:config.value.key,
    timeout:config.value.timeout}
  const i=providers.value.findIndex(p=>p.name===name)
  if(i>=0)providers.value[i]=p
  else providers.value.push(p)
  activeName.value=name
  persistProviders()
}
function removeProvider(){
  providers.value=providers.value.filter(p=>p.name!==activeName.value)
  activeName.value=''
  persistProviders()
}
let controller
function reset(){
  controller?.abort()
  controller=null
  pending.value=''
  message.value=''
  failed.value=false
}
watch(()=>[config.value.base,config.value.key],()=>{
  reset()
  models.value=[]
},{flush:'sync'})
watch(()=>config.value.model,reset,{flush:'sync'})
onBeforeUnmount(reset)

async function run(kind){
  reset()
  const request=controller=new AbortController()
  pending.value=kind
  const start=performance.now()
  try{
    if(kind==='list'){
      models.value=[]
      const ids=await fetchModels(config.value,request.signal)
      if(request.signal.aborted)return
      models.value=ids
      message.value='已获取 '+ids.length+' 个模型'
    }else{
      await testConnection(config.value,request.signal)
      if(request.signal.aborted)return
      message.value='连接成功 · '+config.value.model+' · '+((performance.now()-start)/1000).toFixed(2)+' 秒'
    }
  }catch(e){
    if(request.signal.aborted)return
    failed.value=true
    message.value=e instanceof ModelError?e.message:e.name==='TimeoutError'?'请求超时，请重试':
      e instanceof SyntaxError?'响应格式不兼容，请检查接口地址':'连接失败，请检查网络、接口地址和跨域设置'
  }finally{
    if(controller===request){controller=null;pending.value=''}
  }
}
</script>
<template>
  <div class="connection">
    <label>供应商
      <select :value="activeName" @change="switchProvider($event.target.value)">
        <option value="">当前配置</option>
        <option v-for="p in providers" :key="p.name" :value="p.name">{{p.name}}</option>
      </select>
    </label>
    <div class="checks">
      <button type="button" @click="saveProvider">保存当前供应商</button>
      <button type="button" :disabled="!activeName" @click="removeProvider">删除所选</button>
    </div>
    <label>模型<input v-model.trim="config.model" placeholder="手动填写或从列表选择"></label>
    <label>请求超时（秒）<input type="number" min="10" max="600" step="5" v-model.number="config.timeout" placeholder="120"></label>
    <label v-if="models.length">可用模型
      <select :value="models.includes(config.model)?config.model:''" @change="config.model=$event.target.value">
        <option value="" disabled>请选择模型</option>
        <option v-for="id in models" :key="id" :value="id">{{id}}</option>
      </select>
    </label>
    <div class="checks">
      <button type="button" :disabled="!!pending" @click="run('list')">{{pending==='list'?'获取中…':'获取模型'}}</button>
      <button type="button" :disabled="!!pending" @click="run('test')">{{pending==='test'?'测试中…':'测试连接'}}</button>
    </div>
    <small v-if="message" :role="failed?'alert':'status'">{{message}}</small>
    <small v-else-if="!pending">测试会发送一条简短消息，可能产生少量费用。</small>
  </div>
</template>
<style scoped>
.connection{margin:10px 0;overflow-wrap:anywhere}
.checks{display:flex;gap:8px;margin:8px 0}
.checks button{flex:1}
select{display:block;width:100%;padding:10px;border:1px solid #cec8ba;border-radius:5px;color:inherit;background:#fffdf7;font:inherit}
[role=status]{color:#34604b}
[role=alert]{color:#963f32}
</style>
