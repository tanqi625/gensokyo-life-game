// 本地商品价格和标签组合，喜恶权重见原版角色表。
export const catalogue={
  粗茶:{tags:['樸素'],like:/茶叶|绿茶|喝茶|好茶|品茶/},
  红茶:{price:500,tags:['洋風','高級'],like:/红茶|花茶|精致茶点/},
  团子:{tags:['和風'],like:/团子|甜食|点心|甜点|和果子/},
  饭团:{tags:['樸素'],like:/饭团|料理|美食|食物/},
  烤鱼:{tags:[],like:/烤鱼|鱼肉|美食|鱼类/},
  樱花御守:{price:380,tags:['和風','护符','樱花の','赤'],like:/御守|护符/},
  古书:{price:460,tags:['書物','懷舊','知的'],like:/古书|藏书|读书|历史/},
  星纹魔法书:{price:780,tags:['星','魔法','魔法書','書物'],like:/魔导书|魔法书/},
  银怀表:{price:850,tags:['怀表','钟表','機械','洋風'],like:/怀表|钟表/},
  陶瓷茶杯:{price:320,tags:['食器','和風','樸素'],like:/茶杯|茶具/},
  绒布人偶:{price:440,tags:['人形','可愛的','繊細'],like:/人偶|玩偶/},
  八音盒:{price:680,tags:['音楽','楽器','機械','洋風'],like:/演奏|音乐/},
  押花书签:{price:240,tags:['文具','植物','自然','緑'],like:/花卉|园艺|植物/}
}
export const souvenirs=Object.fromEntries(Object.entries(catalogue).filter(([,o])=>o.price).map(([k,o])=>[k,o.price]))
