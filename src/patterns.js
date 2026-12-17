import {cards} from './spellCards.js'
export const patterns=Object.fromEntries(Object.entries(cards).map(([name,row])=>{
  const [title,work,main,count,extra,boost,shape,tip,colors]=row
  return [name,{title,work,main,count,extra,boost,shape,tip,colors:colors.split(' ').map(c=>'#'+c)}]
}))

const pi=Math.PI,tau=2*pi,down=pi/2
const sin=Math.sin,cos=Math.cos
// 每一轮只采样一次目标位置。冰弹的散射由波次和弹序决定，保证手动战斗可重放。
function volley(d,extra,i){
  const {bx,by,pattern:p}=d
  const kind=extra?p.extra:p.main,n=extra?p.boost:p.count
  const v=(2.15+d.enemy.technique*.18)*(extra ? .9:1)
  const sign=i%2?-1:1,rot=i*.39,aim=Math.atan2(d.y-by,d.x-bx)
  const each=(count,fn)=>{for(let j=0;j<count;j++)fn(j,j-(count-1)/2)}
  const pair=fn=>{fn(-1);fn(1)}
  const hue=j=>(j+i+Number(extra))%p.colors.length
  const fire=(a,scale=1,opts={})=>{
    d.bullets.push({x:bx,y:by,vx:cos(a)*v*scale,vy:sin(a)*v*scale,age:0,color:hue(0),shape:p.shape,r:4,...opts})
  }
  const fan=(m,a,gap,opts)=>each(m,(j,k)=>fire(a+k*gap,1,opts))
  const ring=(m,a,fn)=>each(m,j=>fn(a+tau*j/m,j))
  const line=(fn)=>each(n,(j,k)=>fn(18+(j+.5)*324/n,j,k))
  const beam=(a,r,x=bx,y=by)=>d.beams.push({x,y,dx:cos(a),dy:sin(a),age:0,warn:30,r,color:hue(0)})
  const target=(x,y)=>Math.atan2(d.y-y,d.x-x)
  switch(kind){
    case '追玉':
      ring(n,rot,(a,j)=>fire(a,.65,{r:7,color:hue(j),turn:.042,lock:25+j*2}))
      break
    case '结界':case '光墙':case '审判':case '窄路':case '雨幕':
      line((x,j,k)=>{
        if(kind==='窄路'&&Math.abs(k-3*sin(i))<1.6)return
        const wall=kind==='光墙'
        fire(down+(kind==='雨幕' ? .19*sign:kind==='审判' ? .23*(j%2?1:-1):0),1,
          {x,y:22,color:hue(j),delay:wall?j%3*8:0,turn:kind==='结界' ? .002*sign:0})
      })
      break
    case '坠石':case '沉锚':case '坠桶':case '拳落':case '秋空':case '云草':case '暗云':
      each(n,(j,k)=>{
        const heavy=n<=3
        const x=heavy?Math.max(16,Math.min(344,d.x+k*78)):20+320*(j+.5)/n
        fire(down,.87,{x,y:30,r:heavy?10:5,delay:j*3,burst:heavy?10:4,split:kind==='沉锚'?78:kind==='云草'?23+j%2*6:44+j%3*7})
      })
      break
    case '震环':case '余波':case '圣环':case '纯环':case '钟鸣':case '玉壶':
      ring(n,rot*.6,(a,j)=>{
        fire(a,1,{color:hue(j)})
        fire(a+(kind==='纯环'?0:pi/n),kind==='钟鸣' ? .62:.82,{color:hue(j+1),delay:kind==='余波'?16:4,bounce:kind==='玉壶'})
      })
      break
    case '双狛':case '獠牙':case '交锋':case '尾鳍':case '对射':case '隙门':case '镜面':
      pair(side=>{
        const x=180+side*(kind==='隙门'?165:115+25*sin(rot))
        fan(n,target(x,48)+side*(kind==='獠牙' ? .24:.09),kind==='对射' ? .09:.17,
          {x,y:48,delay:side>0?8:0,color:hue((side+1)/2),turn:kind==='尾鳍'?side*.009:0,bounce:kind==='镜面'})
      })
      break
    case '反射':case '穿针':case '连射':case '弓列':case '横扫':case '竹枪':
      each(n,(j,k)=>{
        const x=kind==='弓列'?30+300*(j+.5)/n:bx
        const a=kind==='横扫'?aim+k*.27:target(x,by)+k*(kind==='反射' ? .34:.11)
        fire(a,kind==='穿针'?1.65:1.25,{x,delay:j*(kind==='连射'?5:2),bounce:kind==='反射',r:kind==='竹枪'?5:4})
      })
      break
    case '逆行':case '折页':case '迷心':case '幻波':case '埋火':case '梦泡':case '归魂':
      each(n,(j,k)=>fire(aim+k*.17,.95,{freeze:kind==='梦泡'?13:26+j%3*4,bend:kind==='逆行'?pi:(j%2?1:-1)*.55,
        lock:kind==='埋火'?57:0,turn:kind==='归魂' ? .03:0,sway:kind==='幻波'?i:undefined,color:hue(j)}))
      break
    case '停刀':case '冰封':
      ring(n,rot,(a,j)=>{
        const ice=kind==='冰封'
        const dir=ice?down+sin(j*3.7+i*1.8)*1.15:a
        fire(dir,ice ? .7+.45*cos(j*17+i):1,{freeze:ice?38:32,bend:ice?down-dir+.82*sin(j*21+i):.62*(j%2?1:-1),
          thaw:ice,color:hue(j)})
      })
      break
    case '魔炮':case '交光':case '月光':case '闪光':
      if(kind==='魔炮'){
        if(i%2===0)beam(aim,18)
        ring(n,rot,(a,j)=>fire(a,.9,{turn:sign*.009,color:hue(j)}))
      }else if(kind==='闪光')beam(aim,7)
      else pair(side=>beam(aim+side*.34,5))
      break
    case '散光':case '轮转':case '连星':case '青焰':case '火轮':case '雷旋':case '旋风':case '狐火':case '星屑':case '三界':
      ring(n,rot,(a,j)=>{
        const lanes=kind==='三界'||kind==='星屑'?1:kind==='火轮'?2:3
        let turn=sign*.012
        if(kind==='连星')turn=0
        if(kind==='青焰')turn=-.023
        if(kind==='散光')turn=j%2?-.006:.006
        if(kind==='三界')turn=(j%3-1)*.012
        if(kind==='狐火')turn=(j%2?-1:1)*.016
        each(lanes,k=>fire(a+(kind==='连星'?0:k*.095),1-k*.13,{turn,color:hue(j+k),delay:k*3,zig:kind==='雷旋'?sign:0}))
      })
      break
    case '星雨':case '羽落':case '水滴':case '落樱':case '钱雨':case '瀑布':case '油雨':case '舟雨':case '琴键':
      line((x,j)=>{
        const drift=['水滴','羽落','落樱'].includes(kind)
        fire(down+(kind==='舟雨' ? .32*sign:0),drift ? .75:1+j%3*.1,{x,y:22,delay:kind==='琴键'?j*4:j%4*4,
          sway:drift?j:undefined,color:hue(j),split:kind==='油雨'?54:0,burst:3})
        if(kind==='瀑布')fire(down,1,{x,y:20,delay:11})
      })
      break
    case '回音':case '音阶':case '号角':case '鼓点':case '三步':
      each(3,k=>{
        const count=kind==='三步'?5+k*4:n
        fan(count,aim+(kind==='音阶'?(k-1)*.2:0),.24,{delay:12*k,color:hue(k),r:kind==='三步'?4+2*k:4,bounce:kind==='回音'})
      })
      break
    case '莲掌':
      ring(n,rot,(a,j)=>{
        fire(a,1,{turn:.013,color:hue(j)})
        fire(a+.24,.82,{turn:-.013,color:hue(j+1)})
      })
      each(5,(j,k)=>fire(aim+k*.15,1.3,{delay:18,x:bx+9*k}))
      break
    case '疾风':case '剑阵':case '刀列':case '斩击':case '雷矢':
      each(n,(j,k)=>fire(aim,1.26,{x:bx+k*12,y:by+sign*k*3,delay:kind==='剑阵'?15:j*2,zig:kind==='雷矢'?sign:0}))
      break
    case '曲光':
      pair(side=>each(n,j=>fire(aim+side*.7,1.1,{
        x:bx+side*25,turn:-side*.019,delay:j*3,lock:48,color:hue(side===1?1:0)
      })))
      break
    case '宝珠':case '摆锤':case '聚玉':case '虫群':case '毒雾':case '萤火':case '木隐':
      each(n,(j,k)=>{
        const x=kind==='聚玉'?180+sin(j*2)*130:kind==='摆锤'?180+sin(i*.96)*134:bx+k*11
        fire(aim+k*.18,kind==='毒雾' ? .4:.78,{x,lock:kind==='聚玉'?40:18+j%4*6,color:hue(j)})
        if(kind==='木隐')fire(aim+k*.18,1.28,{delay:16})
      })
      break
    case '变翼':case '凤凰':case '蝶翼':case '夜翼':case '双蝶':case '镰弧':case '红月':case '六翼':
      pair(side=>each(n,j=>{
        const a=aim+side*(.21+j*.117)
        if(kind==='蝶翼'){
          fire(a,.84+.38*sin(j*.85),{turn:side*.011,color:hue(j)})
          return
        }
        if(kind==='夜翼'){
          fire(a,.9,{turn:-side*.02,delay:j*3})
          return
        }
        if(kind==='镰弧'){
          fire(a,1.17,{turn:-side*.026,x:bx-side*42})
          return
        }
        if(kind==='六翼'){
          each(3,k=>fire(a+k*.35,1-k*.12,{turn:side*.006,color:hue(k)}))
          return
        }
        fire(a,.82+j*.054,{turn:-side*.013,color:hue(j)})
        if(kind==='双蝶')fire(a,.7,{turn:side*.012,delay:6})
      }))
      break
    case '阶梯':case '书页':case '扇页':case '刻度':case '石阵':case '御柱':
      line((x,j,k)=>{
        const h=kind==='御柱'?4:kind==='石阵'?1+j%3:1
        each(h,l=>fire(down+(kind==='扇页'?k*.14:0),1,{x,y:18+9*l,delay:(i%2?n-j:j)*3,color:hue(j),r:kind==='刻度'?3+j%2*2:4}))
      })
      break
    case '使魔':case '人偶':case '分身':case '三火':case '猫步':
      each(n,j=>{
        const x=kind==='使魔'?180+138*cos(rot+j*tau/n):30+300*(j+.5)/n+16*sin(rot+j)
        const y=50+20*cos(rot*2+j)
        fan(kind==='猫步'?3:5,target(x,y),.18,{x,y,delay:kind==='人偶'?15:5+j*4,color:hue(j),turn:kind==='三火'?(j-1)*.009:0})
        d.sources.push({x,y,age:0,color:hue(j)})
      })
      break
    case '吸引':case '招来':case '挤压':case '分海':case '黑水':
      pair(side=>each(n,j=>{
        const sea=kind==='分海'
        fire(down+side*(sea?-.5:.58),.86+j*.042,{x:180+side*(sea?14:155),y:22+9*j,delay:2*j,color:hue(j),
          turn:sea?side*.008:0,lock:kind==='黑水'?42:0})
      }))
      break
    case '多边':case '六芒':case '经纬':case '十字':case '取景':
      ring(n,rot,(a,j)=>{
        if(kind==='经纬'){
          each(5,(k,offset)=>fire(a,1,{x:bx+offset*9,y:by+k*6}))
          return
        }
        const sides=kind==='六芒'?3:n
        const end=a+tau/sides
        each(4,k=>{
          const x=cos(a)*(4-k)/4+cos(end)*k/4,y=sin(a)*(4-k)/4+sin(end)*k/4
          fire(kind==='十字'?a:Math.atan2(y,x),kind==='十字' ? .55+k*.22:Math.hypot(x,y),{color:hue(j),turn:kind==='十字' ? .007:kind==='取景'?sign*.009:0})
        })
      })
      break
    case '泡影':
      line((x,j)=>fire(-down,.62,{x,y:200+sin(j+rot)*38,delay:18+j%3*3,split:32,burst:5,r:6,color:hue(j)}))
      break
    case '团子':case '锁链':case '丝线':case '藤蔓':case '弦振':case '波纹':case '网目':
      each(n,(j,k)=>{
        const chain=['团子','丝线','锁链','藤蔓'].includes(kind)
        each(chain?3:1,l=>fire(aim+k*.23,1-l*.15,{delay:l*4,sway:kind==='波纹'?i:j,turn:kind==='锁链' ? .01*sign:0,
          color:hue(j+l)}))
        if(kind==='网目')pair(side=>fire(down+side*.62,1,{x:180+side*(55+j*14),y:28,delay:j*2}))
      })
      break
    case '熔核':case '月蚀':case '雷球':case '潮珠':
      fire(aim,.7,{r:kind==='熔核'?14:10,shape:'珠'})
      ring(n,rot,(a,j)=>fire(a,1,{turn:.01,zig:kind==='雷球'?sign:0,color:hue(j)}))
      break
    case '五色':case '龙珠':case '阴阳':case '散札':case '鳞粉':case '春风':case '后光':case '花轮':case '伞轮':case '冰棱':case '蛛网':
      ring(n,rot,(a,j)=>{
        const steps=kind==='五色'?5:kind==='散札'?2:3
        each(steps,k=>fire(a+(kind==='花轮'||kind==='伞轮'?(k-1)*.17:0),1.16-k*.14,
          {color:hue(j),turn:kind==='阴阳'?(j%2?1:-1)*.015:kind==='散札'?sign*.012:0,delay:k*3,
            split:kind==='春风'&&k===0?26:0,burst:4}))
      })
      break
    case '铁轮':
      ring(n,rot,(a,j)=>fire(a,1.3,{r:6,bounce:true,color:hue(j)}))
      break
    default:throw Error('未知弹型 '+kind)
  }
}
export function moveEnemy(d,t){
  const dash=d.pattern.main==='莲掌'||d.pattern.main==='疾风'
  d.bx=180+(dash?128*Math.tanh(3*sin(t/39)):106*sin(t/69))
  d.by=65+9*sin(t/28)
}
export function barrage(d,t,width,height){
  const p=d.pattern
  const period=62-5*d.enemy.technique
  d.sources=d.sources.filter(s=>++s.age<30)
  if(t%period===0){
    const i=t/period
    volley(d,false,i)
    // 慢速间歇瞄准，避免阵列的中心形成永久安全位。
    if(i%4===2){
      const a=Math.atan2(d.y-d.by,d.x-d.bx)
      d.bullets.push({x:d.bx,y:d.by,vx:3*cos(a),vy:3*sin(a),age:0,color:1,shape:p.shape,r:4})
    }
  }
  if(d.hp<d.max/2){
    d.secondStart??=t
    const age=t-d.secondStart
    if(age%(period*2)===0)volley(d,true,age/(period*2))
  }
  function hit(){d.life--;d.shield=48}
  const fragments=[]
  for(const b of d.bullets){
    if(b.delay>0){b.delay--;continue}
    b.age++
    const frozen=b.freeze&&b.age>=b.freeze&&b.age<b.freeze+24
    if(!frozen){
      if(b.lock===b.age){
        const a=Math.atan2(d.y-b.y,d.x-b.x)
        b.vx=3.3*cos(a);b.vy=3.3*sin(a);b.turn=0
      }
      const rotate=b.frozen?b.bend:b.turn||0
      if(rotate){
        const vx=b.vx
        b.vx=vx*cos(rotate)-b.vy*sin(rotate)
        b.vy=vx*sin(rotate)+b.vy*cos(rotate)
      }
      if(b.thaw&&b.age>b.freeze)b.vy+=.022
      b.x+=b.vx;b.y+=b.vy
      if(b.sway!==undefined)b.x+=sin(b.age*.09+b.sway)*1.35
      if(b.zig)b.x+=(Math.floor(b.age/10)%2?1:-1)*1.45*b.zig
      if(b.bounce&&(b.x<0||b.x>width)){b.vx*=-1;b.bounce=false}
    }
    b.frozen=!!frozen
    if(b.split===b.age){
      for(let j=0;j<b.burst;j++){
        const a=tau*j/b.burst+t*.013
        fragments.push({x:b.x,y:b.y,age:0,r:3.5,vx:2.3*cos(a),vy:2.3*sin(a),shape:p.shape,color:j%p.colors.length})
      }
      b.age=300
    }else if(!d.shield&&Math.hypot(d.x-b.x,d.y-b.y)<b.r+4){hit();b.age=300}
  }
  d.bullets=d.bullets.filter(b=>b.age<240&&b.x>=-b.r&&b.x<=width+b.r&&b.y>=-b.r&&b.y<=height+b.r)
  d.bullets.push(...fragments)
  for(const l of d.beams){
    l.age++
    const x=d.x-l.x,y=d.y-l.y
    if(l.age>l.warn&&!d.shield&&x*l.dx+y*l.dy>0&&Math.abs(x*l.dy-y*l.dx)<l.r+4)hit()
  }
  d.beams=d.beams.filter(l=>l.age<l.warn+16)
}
