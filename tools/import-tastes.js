// Only import tags used by the local catalogue, keyed by the verified TW IDs.
import fs from 'node:fs'
import path from 'node:path'
import hours from '../src/twHours.json' with {type:'json'}
import {catalogue} from '../src/catalogue.js'
const root=path.join(process.argv[2],'ERB','キャラデータ')
const files=fs.readdirSync(root)
const tags=new Set(Object.values(catalogue).flatMap(o=>o.tags))
const rows=[]
for(const [name,{id}] of Object.entries(hours)){
  const file=files.find(f=>f.startsWith('Chara_data_'+id+'_'))
  if(!file)throw Error(name)
  const raw=fs.readFileSync(path.join(root,file),'utf8')
  const scores={}
  for(const [key,sign] of [['好き',1],['嫌い',-1]]){
    const line=raw.split('CASE "感性：'+key+'"')[1]?.split(/\r?\n/).find(l=>/^\s*CALLF MAKE_STR/.test(l))
    if(!line)continue
    for(const [,part,weight] of line.matchAll(/"([^"]*)"(?:\s*\*\s*(\d+))?/g)){
      for(const tag of part.split('/'))if(tags.has(tag))scores[tag]=(scores[tag]||0)+sign*Number(weight||1)
    }
  }
  rows.push('  '+JSON.stringify(name)+': '+JSON.stringify(scores))
}
fs.writeFileSync(new URL('../src/twTastes.json',import.meta.url),'{\n'+rows.join(',\n')+'\n}\n')
console.log(rows.length)
