// Pass the TW directory that contains CSV/Chara. Only schedule fields are read.
import fs from 'node:fs'
import path from 'node:path'
import hours from '../src/twHours.json' with {type:'json'}
if(!process.argv[2])throw Error('请提供包含 CSV/Chara 的 TW 游戏目录')
const root=path.join(process.argv[2],'CSV','Chara')
const files=fs.readdirSync(root)
const rows=[]
for(const [name,{id}] of Object.entries(hours)){
  const file=files.find(f=>f.startsWith('Chara'+id+' ')&&f.toLowerCase().endsWith('.csv'))
  if(!file)throw Error('找不到 '+name+' 的 Chara'+id)
  const csv=fs.readFileSync(path.join(root,file),'utf8')
  const [wake,sleep,arrive,leave]=['起床時間','就寝時間','来訪時間','帰宅時間'].map(key=>{
    const minutes=Number(csv.match(new RegExp('^フラグ,'+key+',([0-9]+)','m'))?.[1])
    if(!Number.isInteger(minutes)||minutes<0||minutes>1440||minutes%30)throw Error(file+' 时间格式异常 '+key)
    return minutes
  })
  rows.push('  '+JSON.stringify(name)+': '+JSON.stringify({id,wake,sleep,arrive,leave}))
}
fs.writeFileSync(new URL('../src/twHours.json',import.meta.url),'{\n'+rows.join(',\n')+'\n}\n')
console.log('角色作息已更新',rows.length)
