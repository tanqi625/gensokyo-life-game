import {cast} from './atlas.js'
import {job} from './visits.js'

export const narrationKey='gensokyo-narration-v1'
export const hasPreset=n=>!!(n?.enabled&&n.blocks?.length)
export const emptyNarration=()=>({guide:'',name:'',enabled:false,blocks:[]})
export function parsePreset(raw,name){
  let data
  try{data=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw Error('预设 JSON 无法解析')}
  const prompts=data?.prompts
  if(!Array.isArray(prompts))throw Error('请选择 SillyTavern 聊天补全预设 JSON')
  const lookup=new Map(prompts.filter(p=>typeof p?.identifier==='string').map(p=>[p.identifier,p]))
  const orders=Array.isArray(data.prompt_order)?data.prompt_order.filter(o=>Array.isArray(o?.order)&&o.order.length):[]
  const order=(orders.find(o=>String(o.character_id)==='100001')??orders.at(-1))?.order??prompts
  const blocks=[]
  let after=false
  for(const row of order){
    if(!row||row.enabled===false)continue
    if(row.identifier==='chatHistory'){after=true;continue}
    const p=lookup.get(row.identifier)
    if(!p||p.marker||typeof p.content!=='string'||!p.content.trim()||p.enabled===false&&row.enabled!==true)continue
    blocks.push({role:['user','assistant'].includes(p.role)?p.role:'system',
      title:String(p.name||p.identifier).slice(0,100),content:p.content.trim(),after})
    if(blocks.length>256)throw Error('启用的提示词超过 256 条')
  }
  if(!blocks.length)throw Error('没有可用的已启用文本提示词，请检查预设类型和启用顺序')
  if(blocks.reduce((n,b)=>n+b.content.length,0)>100000)throw Error('启用的提示词超过 10 万字，请精简后导入')
  return {name,enabled:true,blocks}
}
export function loadNarration(){
  try{
    const n=JSON.parse(localStorage.getItem(narrationKey))
    if(typeof n?.guide==='string'&&Array.isArray(n.blocks)&&n.blocks.every(b=>
      ['user','assistant','system'].includes(b?.role)&&typeof b.content==='string'))return n
  }catch{}
  return emptyNarration()
}
export function instructions(n,vars,context){
  const render=content=>content.replace(/{{\s*(char|user|scenario|description|persona|lastMessage|original)\s*}}/gi,
    (_,key)=>vars[key.toLowerCase()]??'')
  const before=[],after=[]
  if(hasPreset(n))for(const b of n.blocks){
    const content=render(b.content).trim()
    if(content)(b.after?after:before).push({role:b.role,content})
  }
  const active=before.length+after.length>0
  const guide=render(n?.guide||'').trim()
  const style=active?'叙事以导入预设为准。视角、分段、标签、篇幅、动作描写和台词安排均遵循预设，忽略与预设冲突的补充要求。':
    '用自然的中文写这一刻。交谈先回应玩家说的具体内容。劳动、赠礼、邀约等互动要承接实际结果，写出角色如何接手、回应或收尾。亲近时直接写清动作和对方的反应，分寸符合关系。按需穿插眼前的环境细节和符合角色口吻的台词，避免空泛抒情、姓名前缀和重复套话。'
  const content=[context,style,guide?'补充要求（仅在兼容时采用）：'+guide:''].filter(Boolean).join('\n')
  return [...before,{role:'system',content},...after]
}

// 收件人可能与场景中当前选中的角色不同，尤其是委托和同行。
export function interaction(s,action,a){
  const {kind,id,text}=action
  if(a.endTw)return {id,text:a.label,local:true}
  if(kind==='talk')return {id,text}
  if(kind==='date')return {id,text:'我邀请你结伴散步，你已答应，我们准备出发。'}
  if(a.moment&&kind!=='gift')return {id,text:[a.label,a.detail].filter(Boolean).join('。')}
  if(a.social)return {id,text:[a.label,a.detail,a.cups?.length>1?'在座有'+a.cups.map(c=>cast[c.id][0]).join('、'):''].filter(Boolean).join('。')}
  if(['accept','decline','report'].includes(kind)){
    const task=job(s)
    return {id:task.id,text:a.label+'。委托内容为'+task.goal}
  }
  if(kind==='farewell')return {id:s.partner,text:s.room?'做客结束，我在家门口送你离开。':'散步结束，我向你道别。'}
  if(kind==='clinic')return {id:cast.findIndex(c=>c[0]==='八意永琳'),text:'你刚刚为我做了诊察。'}
  if(kind==='perform'&&a.listeners.length)return {id:a.listeners.includes(id)?id:a.listeners[0],text:'我刚在你面前弹完一曲吉他。'}
  return null
}
