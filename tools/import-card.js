// Run from the project root: node tools/import-card.js <card directory>
// Read only indexed, enabled worldbook prose. Do not load plugins or execute card scripts.
import fs from 'node:fs'
import path from 'node:path'
const root=process.argv[2]
const excluded=new Set(['易者'])
function read(file){return fs.readFileSync(path.join(root,file),'utf8').trim().replace(/\r/g,'')}
const entries=[]
for(const [,file] of read('src/index.yaml').matchAll(/^ +\- (src\/worldbook\/(?:角色|地理|世界设定)\/.*\.yaml)$/gm)){
 const meta=read(file)
 if(!/^启用: true/m.test(meta))continue
 if(excluded.has(path.basename(file,'.yaml')))continue
 const body=read(file.replace(/\.yaml$/,'.md'))
 const tags=(meta.match(/关键词:\n((?:  - .+\n)+)/)?.[1]||'').trim().split(/\n/).map(s=>s.replace(/^\s*- /,'').trim()).filter(tag=>tag&&!excluded.has(tag))
 entries.push({file,key:path.basename(file,'.yaml'),body,tags})
}
const get=key=>entries.find(e=>e.key===key).body
const regions=['人间之里','博丽神社','魔法之森','妖怪之山山麓','妖怪之山山顶与守矢神社','红魔馆与雾之湖','迷途竹林与永远亭','命莲寺与神灵庙','月之都与静海','三途川与冥界','地底与旧地狱']
const geography=regions.map(get)
const roster=[]
const groups=['人间之里','博丽神社','魔法之森','妖怪之山','妖怪之山','红魔馆与雾之湖','迷途竹林与永远亭','命莲寺与神灵庙','月之都与梦境地狱','三途川与冥界','地底与旧地狱']
const visits={比那名居天子:1,永江衣玖:4,依神女苑:7,依神紫苑:1,庭渡久侘歌:9,戎璎花:9,牛崎润美:9,孙美天:3,三头慧之子:2,冈崎梦美:1,北白河千百合:1,朝仓理香子:2,里香:1,明罗:1,小兔姬:0,神玉:1,露易丝:0}
for(const [,group,list] of get('角色总览').matchAll(/^  (.+?): (.+)$/gm)){
 const dir=group.replace('三途川与冥界及花田','三途川与冥界').replace('天界与异界及旧作','天界畜生界与旧作')
 const pages=entries.filter(e=>e.file.includes('/角色/'+dir+'/'))
 for(const short of list.split('、')){
  if(excluded.has(short))continue
  const header=new RegExp('^  (?:  - )?'+short+'(?:[·（:]|与舞)','m')
  const page=pages.find(e=>e.key===short||e.key.startsWith(short+'·'))||
    pages.find(e=>header.test(e.body))||pages.find(e=>e.body.includes('、'+short+'）')||e.body.includes('、'+short+'、')||e.body.includes('（'+short+'、')||e.body.includes('- '+short+'（'))
  if(!page){console.log('No profile:',short);continue}
  const solo=/^  身份:/m.test(page.body)
  const name=solo?page.key:short
  const section=solo?page.body:page.body.split(/\n(?=  \S)/).find(s=>header.test(s))||page.body
  const identity=section.match(/身份: (.+)/)?.[1]||page.body.split(':\n')[0]+' · '+name
  const routine=section.match(/常驻(?:与作息|与活动)?: (.+)/)?.[1]||page.body.match(/常驻(?:与作息|与活动)?: (.+)/)?.[1]||''
  let home=groups.indexOf(dir)
  const guest=home===-1
  if(guest)home=visits[name]??10
  if(dir==='妖怪之山'&&!geography[3].includes(short))home=4
  roster.push({name,home,guest,identity,routine,entry:page.key})
 }
}
const profiles=Object.fromEntries(entries.filter(e=>e.file.includes('/角色/')&&e.key!=='角色总览').map(e=>[e.key,{text:e.body,tags:e.tags}]))
console.log(roster.length,'residents',Object.keys(profiles).length,'profiles')
console.log('Unused:',Object.keys(profiles).filter(key=>!roster.some(r=>r.entry===key)))
console.log(roster.filter(r=>r.entry!==r.name).map(r=>r.name+'='+r.entry).join(' '))
if(roster.length<100||new Set(roster.map(r=>r.name)).size!==roster.length)throw Error('Check roster')
fs.writeFileSync('src/card.json',JSON.stringify({world:get('世界观'),geography,profiles,roster},null,2))
