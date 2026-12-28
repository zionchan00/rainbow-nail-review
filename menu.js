// Shared service list. CAD amounts are per guest. A missing duration requires the salon to confirm a time.
// Legacy IDs keep existing questionnaire responses attached to their original services.
const RN_MENU = (() => {
  function item(id, group, legacy, en, zh, price, min, options = {}) {
    return {id, group, legacy, en, zh, price, min, from: false, ...options}
  }
  const design = ['Please tell us in advance if you’d like French tips or nail art.', '如需法式或彩绘，请提前告诉我们。']
  const gelTip = ['We apply preformed gel tips to add length, then shape and sculpt them to your preference.', '用凝胶甲片延长指甲，再按你的喜好修整长度和甲形。']
  const overlay = ['A layer of gel covers your natural nails without adding tips or length.', '在真甲上覆盖一层凝胶，不接甲片，不加长。']
  const withDesign = text => text.map((v,i) => v + (i ? '' : ' ') + design[i])
  const wax = (area,legacy,en,zh,price) => item('wax-'+area,'wax',legacy,en+' waxing',zh+'脱毛',price,null)
  const kid = (id,legacy,en,zh,price) => item('kids-'+id,'kids',legacy,'Kids’ '+en,'儿童'+zh,price,null)
  return [
    item('mani','mani',12,'Regular manicure','普通修手',25,30,{about:[
      'Includes old polish removal, nail shaping, a soak, cuticle care and regular polish. Finish with a massage and a hot towel.',
      '卸除旧甲油、修整甲形、浸泡、护理甲缘并涂普通甲油，最后按摩和热毛巾热敷。']}),
    item('pedi','pedi',13,'Regular pedicure','普通修脚',30,30,{about:[
      'Includes old polish removal, nail shaping, a soak, cuticle and callus care, regular polish, a sugar scrub, an oil massage and a hot towel.',
      '卸除旧甲油、修整甲形、泡脚、护理甲缘及去脚茧，涂普通甲油，另含糖磨砂、精油按摩和热毛巾热敷。']}),
    item('shellac-mani','mani',15,'Shellac manicure','甲油胶修手（Shellac）',38,50,{about:[
      'Includes old polish removal, nail shaping, a soak, cuticle care, Shellac polish, an oil massage and a hot towel. Please let us know in advance if you’d like a design.',
      '卸除旧甲油、修整甲形、浸泡、护理甲缘并涂 Shellac 甲油胶，另含精油按摩和热毛巾热敷。如需设计，请提前告知。']}),
    item('acrylic-full','gel',0,'Acrylic full set','水晶甲全套',50,60,{from:true,extra:'acrylic-design'}),
    item('acrylic-refill','gel',1,'Acrylic refill','水晶甲补甲',40,60,{from:true,extra:'acrylic-design'}),
    item('bio-full','gel',6,'Bio gel full set','生物凝胶甲全套',60,75,{from:true,extra:'gel-design'}),
    item('gel-refill','gel',7,'Gel refill','凝胶甲补甲',45,75,{from:true,extra:'gel-design',about:design}),
    item('regular-combo','combos',14,'Regular manicure + pedicure','普通修手＋普通修脚',48,75),
    item('mixed-combo','combos',17,'Shellac manicure + regular pedicure','甲油胶修手＋普通修脚',65,90),
    item('shellac-combo','combos',18,'Shellac manicure + Shellac pedicure','甲油胶修手＋甲油胶修脚',78,120),
    item('shellac-pedi','pedi',16,'Shellac pedicure','甲油胶修脚（Shellac）',45,50,{about:[
      'Includes old polish removal, nail shaping, a soak, cuticle and callus care, Shellac polish, a sugar scrub, an oil massage and a hot towel.',
      '卸除旧甲油、修整甲形、泡脚、护理甲缘及去脚茧，涂 Shellac 甲油胶，另含糖磨砂、精油按摩和热毛巾热敷。']}),
    item('gel-tips','gel',null,'Gel extensions with tips','凝胶甲片延长',60,80,{from:true,about:withDesign(gelTip)}),
    item('gel-overlay','gel',null,'Gel overlay','真甲凝胶加固',null,null,{about:withDesign(overlay)}),
    item('overlay-regular','combos',null,'Gel overlay + regular pedicure','真甲凝胶加固＋普通修脚',80,null,{about:withDesign(overlay)}),
    item('overlay-shellac','combos',null,'Gel overlay + Shellac pedicure','真甲凝胶加固＋甲油胶修脚',95,null,{about:withDesign(overlay)}),
    item('refill-regular','combos',null,'Gel refill + regular pedicure','凝胶甲补甲＋普通修脚',75,null,{about:design}),
    item('extensions-regular','combos',null,'Gel extensions with tips + regular pedicure','凝胶甲片延长＋普通修脚',90,null,{about:withDesign(gelTip)}),
    item('extensions-shellac','combos',null,'Gel extensions with tips + Shellac pedicure','凝胶甲片延长＋甲油胶修脚',105,null,{about:withDesign(gelTip)}),
    item('pedi-tips','pedi',null,'Shellac pedicure with tips','甲油胶修脚加甲片',78,null),
    item('spa-combo','spa',21,'Spa manicure + pedicure','水疗修手＋水疗修脚',80,90,{about:[
      'Includes a sugar scrub and hydrating masks for hands and feet, a 15-minute hand massage and a 15-minute foot massage. Nail shaping, cuticle care and regular polish are included.',
      '手足糖磨砂去角质和补水手膜、足膜，手部和足部各按摩 15 分钟。另含修整甲形、甲缘护理和普通甲油。']}),
    item('spa-pedi','spa',20,'Spa pedicure','水疗修脚',45,null,{about:[
      'Includes a sugar scrub, a foot mask and a 15-minute foot massage, plus nail shaping, cuticle care and regular polish.',
      '含足部糖磨砂去角质、足膜、15 分钟足部按摩、修整甲形、甲缘护理和普通甲油。']}),
    item('spa-shellac-mani','spa',null,'Spa Shellac manicure','水疗甲油胶修手',60,null,{about:[
      'Includes Shellac polish, an exfoliating scrub, cuticle care, a 10-minute hand massage and a hand mask.',
      '含 Shellac 甲油胶、磨砂去角质、甲缘护理、10 分钟手部按摩和手膜。']}),
    item('spa-shellac-pedi','spa',null,'Spa Shellac pedicure','水疗甲油胶修脚',60,null,{about:[
      'Includes a foot bath, callus and dry skin removal, a scrub, a 15-minute foot massage, a foot mask, a hot towel and Shellac polish.',
      '含泡脚、去脚茧和干皮、磨砂、15 分钟足部按摩、足膜、热毛巾热敷和 Shellac 甲油胶。']}),
    item('shellac-hands','polish',null,'Shellac polish change for hands','手部换甲油胶',28,40),
    item('shellac-toes','polish',null,'Shellac polish change for toes','脚部换甲油胶',28,30),
    item('polish-hands','polish',22,'Regular polish change for hands','手部换普通甲油',10,null,{about:['Includes nail reshaping and a fresh coat of regular polish.','修整手部甲形并重新涂普通甲油。']}),
    item('polish-toes','polish',23,'Regular polish change for toes','脚部换普通甲油',12,null,{about:['Includes toenail reshaping and a fresh coat of regular polish.','修整脚部甲形并重新涂普通甲油。']}),
    item('repair','polish',10,'Nail repair','指甲修补',5,10,{from:true}),
    kid('mani',27,'regular manicure','普通修手',20),
    kid('pedi',28,'regular pedicure','普通修脚',25),
    kid('combo',29,'regular manicure + pedicure','普通修手＋普通修脚',40),
    kid('polish-hands',30,'regular polish for hands','手部普通甲油',8),
    kid('polish-toes',31,'regular polish for toes','脚部普通甲油',10),
    kid('mixed',null,'Shellac manicure + regular pedicure','甲油胶修手＋普通修脚',60),
    kid('shellac',null,'Shellac manicure + Shellac pedicure','甲油胶修手＋甲油胶修脚',70),
    wax('legs',40,'Full leg','全腿',38),
    wax('half-legs',41,'Half leg','半腿',28),
    wax('arms',38,'Full arm','全臂',28),
    wax('half-arms',39,'Half arm','半臂',18),
    wax('underarms',37,'Underarm','腋下',10),
    wax('back',43,'Back','背部',40),
    wax('bikini',44,'Bikini','比基尼线',18),
    wax('brazilian',45,'Brazilian','巴西式',40),
    wax('chin',35,'Chin','下巴',10),
    wax('lip',34,'Upper lip','上唇',7),
    wax('face',36,'Full face','全脸',28),
    wax('brows',33,'Eyebrow','眉毛',10),
    wax('brows-lip',32,'Eyebrow + upper lip','眉毛＋上唇',15),
    item('acrylic-design','addons',24,'Design on acrylic','水晶甲彩绘',5,15,{from:true}),
    item('gel-design','addons',25,'Design on bio gel','生物凝胶甲彩绘',5,5,{from:true})
  ]
})()
