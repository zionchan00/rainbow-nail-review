// One editable sample salon per browser. IDs, not display names, tie people to visits.
const RN_ORIGINAL_MENU = structuredClone(RN_MENU)
const RN_TEAM = []
const RN_NOW = 641
const rnEscape = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const rnCash = n => '$'+(Number.isInteger(n)?n:n.toFixed(2))
const rnHere = member => member.active && member.present && member.shifts[0]?.start<=RN_NOW && member.shifts[0]?.end>RN_NOW
const rnGroups = en => Object.fromEntries(Object.entries({
  mani:['Manicures','修手'],pedi:['Pedicures','修脚'],combos:['Combos','手足套餐'],
  gel:['Gel & acrylic','凝胶甲与水晶甲'],spa:['Spa','水疗护理'],polish:['Polish & repair','换色与修补'],
  kids:['Kids','儿童'],wax:['Waxing','脱毛'],addons:['Add-ons','附加项目']
}).map(([key,labels])=>[key,labels[en?0:1]]))

const salonData = (() => {
  const key='rn-salon-settings-v1'
  const initialPeople=['Cindy','Emma','Daisy','Gina','Bella','Fiona','Anna','Holly','Kim','Mei']
  const defaults=()=>({
    services:RN_ORIGINAL_MENU.map(s=>({...s,active:true,online:true})),
    team:initialPeople.map(name=>({
      id:name,name,active:true,present:true,
      shifts:Array.from({length:7},()=>({start:600,end:1140})),
      skills:name==='Holly'?RN_ORIGINAL_MENU.filter(s=>s.id!=='shellac-mani').map(s=>s.id):null
    }))
  })
  const clean=(s,max)=>typeof s==='string'?s.trim().slice(0,max):''
  const validID=id=>typeof id==='string'&&/^[A-Za-z0-9-]{1,64}$/.test(id)
  function service(s){
    if(!s||!validID(s.id)||!Object.hasOwn(rnGroups(true),s.group))return
    const original=RN_ORIGINAL_MENU.find(v=>v.id===s.id)
    if((original?.group==='addons')!==(s.group==='addons'))return
    const en=clean(s.en,120),zh=clean(s.zh,120),price=s.price,min=s.min
    if(!(en||zh)||!(price===null||Number.isFinite(price)&&price>=0&&price<=99999.99&&Math.abs(price*100-Math.round(price*100))<1e-6))return
    if(!(min===null||Number.isInteger(min)&&min>=1&&min<=540))return
    if(s.group==='addons'&&(min==null||price==null))return
    const about=[0,1].map(i=>clean(s.about?.[i],1000))
    return {...original,id:s.id,group:s.group,en:en||zh,zh:zh||en,price,min,from:price!=null&&!!s.from,
      about:about.some(Boolean)?[about[0]||about[1],about[1]||about[0]]:undefined,
      legacy:original?.legacy??null,active:s.active!==false,online:s.online!==false}
  }
  function technician(p){
    const name=clean(p?.name,40)
    if(!name||!validID(p.id)||!Array.isArray(p.shifts)||p.shifts.length!==7)return
    if(!p.shifts.every(x=>x===null||(Number.isInteger(x?.start)&&Number.isInteger(x.end)&&x.start>=600&&x.end<=1140&&x.start<x.end&&x.start%15===0&&x.end%15===0)))return
    if(p.skills!==null&&!(Array.isArray(p.skills)&&p.skills.every(validID)))return
    const result={id:p.id,name,active:p.active!==false,present:!!p.present,shifts:p.shifts.map(x=>x&&({start:x.start,end:x.end})),skills:p.skills===null?null:[...new Set(p.skills)]}
    result.present=!!rnHere(result)
    return result
  }
  function set({services,team}){
    RN_MENU.splice(0,RN_MENU.length,...services)
    RN_TEAM.splice(0,RN_TEAM.length,...team)
  }
  let last=null
  function read(){
    const saved=localStorage.getItem(key)
    if(saved===last)return
    const data=defaults()
    if(saved){
      const obj=JSON.parse(saved)
      for(const [name,parse] of [['services',service],['team',technician]]){
        for(const raw of obj[name]){
          const item=parse(raw)
          if(!item)continue
          const i=data[name].findIndex(x=>x.id===item.id)
          if(i<0)data[name].push(item)
          else data[name][i]=item
        }
      }
    }
    set(data)
    last=saved
  }
  set(defaults())
  function refresh(){try{read()}catch{/* The base demo still works without storage. */}}
  refresh()
  function access(en,canEdit,shared){
    const t=(a,b)=>en?a:b
    const fail=(a,b)=>({ok:false,error:t(a,b)})
    const visits=id=>staffSchedule(staffServices(en),shared.status,shared.walkIn,en).find(p=>p.id===id)?.visits||[]
    function commit(data){
      if(!canEdit)return fail('View only on this tablet.','此平板仅可查看。')
      try{
        if(localStorage.getItem(key)!==last)return fail('Changes were made in another tab. Reload before saving.','其他页面已有更改，请刷新后再保存。')
        const next=data?JSON.stringify(data):null
        if(next)localStorage.setItem(key,next)
        else localStorage.removeItem(key)
        last=next
        set(data||defaults())
        return {ok:true}
      }catch{return fail('This browser couldn’t save your changes. Check site storage and try again.','浏览器无法保存，请检查存储设置后重试。')}
    }
    function put(key,item){
      const data={services:RN_MENU,team:RN_TEAM}
      const list=data[key].slice()
      const i=list.findIndex(s=>s.id===item.id)
      if(i<0)list.push(item)
      else list[i]=item
      const result=commit({...data,[key]:list})
      return {...result,item}
    }
    function saveService(input){
      const item=service({...input,id:input.id||'svc-'+crypto.randomUUID()})
      if(!item)return fail('Check the service name, price and duration.','请检查服务名称、价格和时长。')
      if(RN_MENU.some(s=>s.id!==item.id&&(s.en.toLowerCase()===item.en.toLowerCase()||s.zh.toLowerCase()===item.zh.toLowerCase())))
        return fail('That service name is already in use.','此服务名称已在使用。')
      return put('services',item)
    }
    function saveTech(input){
      const item=technician({...input,id:input.id||'tech-'+crypto.randomUUID()})
      if(!item)return fail('Check the name and shift hours. Use 15-minute intervals between 10 am and 7 pm.','请检查姓名和班次，营业时间为 10:00–19:00，以 15 分钟为单位。')
      if(RN_TEAM.some(p=>p.id!==item.id&&p.name.toLowerCase()===item.name.toLowerCase()))
        return fail('That name is already in use. Add a last initial.','该姓名已被使用，请加上姓氏以区分。')
      const shift=item.shifts[0]
      const conflicts=visits(item.id).filter(v=>!item.active||!shift||v.at<shift.start||v.at+v.len>shift.end||
        (v.svc!==4&&item.skills&&!item.skills.includes(v.serviceId)))
      if(conflicts.length){
        const affected=conflicts.map(v=>Math.floor(v.at/60)+':'+String(v.at%60).padStart(2,'0')+' '+(v.guest||t('Break','休息'))).join(' · ')
        return fail('This change would leave a visit or break uncovered. Keep the required hours and services for '+affected+'.','以下预约或休息时段会受到影响，请保留相应班次与技能。'+affected)
      }
      return put('team',item)
    }
    return {en,canEdit,t,esc:rnEscape,now:RN_NOW,team:RN_TEAM,services:RN_MENU,groups:rnGroups(en),visits,saveTech,saveService,reset:()=>commit(null)}
  }
  return {access,refresh}
})()

function staffServices(en, catalogue=RN_MENU) {
  // Keep the original sample indices stable. Other services can also take walk-ins.
  const ids=['mani','pedi','shellac-mani','acrylic-refill',null,'acrylic-full']
  const services=ids.map(id=>catalogue.find(service=>service.id===id))
  services.push(...catalogue.filter(item=>!ids.includes(item.id)&&item.group!=='addons'))
  return services.map(item=>{
    if(!item)return null // technician break
    const price=item.price==null?(en?'Ask salon':'请咨询门店')
      :item.from?(en?'From '+rnCash(item.price):rnCash(item.price)+' 起'):rnCash(item.price)
    return {...item,name:en?item.en:item.zh,price,available:item.active!==false&&!!item.min&&item.price!=null}
  })
}

function staffSchedule(services,decision,walkIn,en) {
  // Existing visits retain their booked durations and prices after catalogue edits.
  const booked=staffServices(en,RN_ORIGINAL_MENU)
  const rows={
    Cindy:[[690,'Mina',2],[780,'Lea',1],[930,'Jo',3],[1110,'May',1]],
    Emma:[[600,'Gia',1],[690,'Jill',1],[735,'Kay',2],[870,'Jade',0],[900,'Mia',1],[1005,'Ana',5]],
    Daisy:[[600,'Ela',0],[720,'Rose',5],[780,'',4,30],[825,'Bea',1],[900,'Sophie',2],[1035,'Amy',3]],
    Gina:[[660,'Lin',3],[735,'Eve',1],[810,'Jean',2],[975,'Alix',1],[1080,'Kay',5]],
    Bella:[[600,'Sami',2],[750,'Jo',1],[825,'Jean',2],[915,'June',5],[975,'Linh',1],[1050,'Sue',0]],
    Fiona:[[600,'Lia',1],[630,'',4,35],[780,'Nia',1],[915,'Yun',3],[1050,'Ava',2]],
    Anna:[[615,'Lee',5],[780,'Kai',3],[870,'Elle',1],[990,'Lia',2]],
    Holly:[[705,'Mia',1],[780,'Ada',1],[885,'Ivy',0],[960,'Tea',1],[1080,'Yuna',1]],
    Kim:[[600,'Fran',3],[720,'Abi',0],[795,'Zoe',2],[975,'Lucy',1],[1035,'Lea',5]],
    Mei:[[630,'Cleo',2],[825,'Ivy',1],[930,'Emma',5],[1035,'Mel',3]]
  }
  if(decision==='held'||decision==='confirmed')rows.Cindy.unshift([645,'Chloe',0])
  return RN_TEAM.filter(person=>person.active).map(person=>{
    const visits=(rows[person.id]||[]).map(([at,guest,svc,breakLength])=>({
      at,guest,svc,len:booked[svc]?.min??breakLength,serviceId:booked[svc]?.id,
      pending:guest==='Chloe'&&decision==='held'
    }))
    if(walkIn?.tech===person.id){
      const svc=walkIn.service, item=walkIn.item||services[svc]
      if(item)visits.push({at:RN_NOW,guest:en?'Walk-in':'散客',svc,len:item.min,serviceId:item.id,walkIn:true})
    }
    return {...person,visits:visits.sort((a,b)=>a.at-b.at)}
  })
}

