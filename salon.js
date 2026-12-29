// One editable sample salon per browser. IDs, not display names, tie people to visits.
const RN_ORIGINAL_MENU = structuredClone(RN_MENU)
const RN_TEAM = []
const RN_NOW = 641
const rnEscape = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const rnCash = n => '$'+(Number.isInteger(n)?n:n.toFixed(2))
const rnHere = member => !!(member?.active && member.present && member.shifts[0]?.start<=RN_NOW && member.shifts[0]?.end>RN_NOW)
const rnId = () => crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join('')
const rnGroups = en => Object.fromEntries(Object.entries({
  mani:['Manicures','修手'],pedi:['Pedicures','修脚'],combos:['Combos','手足套餐'],
  gel:['Gel & acrylic','凝胶甲与水晶甲'],spa:['Spa','水疗护理'],polish:['Polish & repair','换色与修补'],
  kids:['Kids','儿童'],wax:['Waxing','脱毛'],addons:['Add-ons','附加项目']
}).map(([key,labels])=>[key,labels[en?0:1]]))

const salonData = (() => {
  const key='rn-salon-settings-v2'
  const remote=typeof rnShared==='undefined'?null:rnShared
  function stored(){
    if(remote)return remote.read()
    const saved=localStorage.getItem(key)
    return saved===null?localStorage.getItem('rn-salon-settings-v1'):saved
  }
  const initialPeople=['Cindy','Emma','Daisy','Gina','Bella','Fiona','Anna','Holly','Kim','Mei']
  const defaults=()=>({
    rules:{
      hours:Array.from({length:7},()=>({start:600,end:1140})), overrides:{},away:{},
      permissions:{
        desk:{book:true,edit:true,attendance:true,blocks:true,team:true,services:true,hours:true},
        tablet:{book:true,edit:false,attendance:true,blocks:false,team:false,services:false,hours:false}
      },alerts:{guest:true,tech:true,reminders:true}
    },
    bookings:null,activity:[],receipt:null,
    services:RN_ORIGINAL_MENU.map(s=>({...s,extras:s.extra?[s.extra]:[],active:true,online:true})),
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
    if(original&&(original?.group==='addons')!==(s.group==='addons'))return
    const en=clean(s.en,120),zh=clean(s.zh,120),price=s.price,min=s.min
    if(!(en||zh)||!(price===null||Number.isFinite(price)&&price>=0&&price<=99999.99&&Math.abs(price*100-Math.round(price*100))<1e-6))return
    if(!(min===null||Number.isInteger(min)&&min>=1&&min<=540))return
    if(s.group==='addons'&&(min==null||price==null))return
    const about=[0,1].map(i=>clean(s.about?.[i],1000))
    const extras=Array.isArray(s.extras)?[...new Set(s.extras.filter(validID))]:original?.extra?[original.extra]:[]
    return {...original,extras,id:s.id,group:s.group,en:en||zh,zh:zh||en,price,min,from:price!=null&&!!s.from,
      about:about.some(Boolean)?[about[0]||about[1],about[1]||about[0]]:undefined,
      legacy:original?.legacy??null,active:s.active!==false,online:s.online!==false}
  }
  function technician(p){
    const name=clean(p?.name,40)
    if(!name||!validID(p.id)||!Array.isArray(p.shifts)||p.shifts.length!==7)return
    if(!p.shifts.every(x=>x===null||(Number.isInteger(x?.start)&&Number.isInteger(x.end)&&x.start>=0&&x.end<=1440&&x.start<x.end&&x.start%15===0&&x.end%15===0)))return
    if(p.skills!==null&&!(Array.isArray(p.skills)&&p.skills.every(validID)))return
    const result={id:p.id,name,active:p.active!==false,present:!!p.present,shifts:p.shifts.map(x=>x&&({start:x.start,end:x.end})),skills:p.skills===null?null:[...new Set(p.skills)]}
    result.present=!!rnHere(result)
    return result
  }
  let state
  function set(data){
    const {services,team}=data
    state=data
    RN_MENU.splice(0,RN_MENU.length,...services)
    RN_TEAM.splice(0,RN_TEAM.length,...team)
  }
  let last=null
  function read(){
    const saved=stored()
    if(saved===last)return
    const data=defaults()
    if(saved){
      const obj=JSON.parse(saved)
      if(obj.rules?.hours?.length===7)data.rules=obj.rules
      if(Array.isArray(obj.bookings))data.bookings=obj.bookings
      if(Array.isArray(obj.activity))data.activity=obj.activity
      data.receipt=obj.receipt||null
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
    return true
  }
  set(defaults())
  function refresh(){try{return read()}catch{return false}}
  refresh()
  const offline=()=>!!remote?.offline||typeof navigator!=='undefined'&&navigator.onLine===false&&(!remote||remote.offline)
  function persist(en,patch){
    const t=(a,b)=>en?a:b
    if(offline())return {ok:false,error:t("You're offline. Reconnect to save.","当前离线，联网后再保存。")}
    try{
      if(remote?.saving)return {ok:false,error:t('Saving the previous change. Try again in a moment.','正在保存上一次更改，请稍后再试。')}
      if(stored()!==last)return {ok:false,error:t('The book changed in another tab. Reopen this screen to review the latest changes.','其他页面已有更改，请重新打开页面并核对。')}
      const next=patch?{...state,...patch}:defaults()
      const saved=JSON.stringify(next)
      if(remote)remote.write(saved)
      else localStorage.setItem(key,saved)
      last=saved
      set(next)
      return {ok:true}
    }catch{return {ok:false,error:t('This browser couldn’t save your changes. Check site storage and try again.','浏览器无法保存，请检查存储设置后重试。')}}
  }
  function access(en,canEdit,shared,role='owner'){
    const t=(a,b)=>en?a:b
    const fail=(a,b)=>({ok:false,error:t(a,b)})
    const api=rnBook(role,en,shared)
    const visits=id=>api.visits(0).filter(v=>v.tech===id&&api.active(v)).map(v=>({...v,svc:v.source==='block'?4:0}))
    const commit=(patch,permission)=>canEdit&&api.can(permission)?persist(en,patch):fail('View only on this tablet.','此平板仅可查看。')
    function put(key,item){
      let list=state[key].slice()
      const i=list.findIndex(s=>s.id===item.id)
      if(i<0)list.push(item)
      else list[i]=item
      return {...commit({[key]:list},key),item}
    }
    function saveService(input){
      const item=service({...input,id:input.id||'svc-'+rnId()})
      if(!item)return fail('Check the service name, price and duration.','请检查服务名称、价格和时长。')
      if(RN_MENU.some(s=>s.id!==item.id&&(s.en.toLowerCase()===item.en.toLowerCase()||s.zh.toLowerCase()===item.zh.toLowerCase())))
        return fail('That service name is already in use.','此服务名称已在使用。')
      if(item.group==='addons'&&Array.isArray(input.appliesTo)){
        const services=RN_MENU.filter(s=>s.id!==item.id).map(s=>{
          if(s.group==='addons')return s
          const extras=s.extras.filter(id=>id!==item.id)
          if(input.appliesTo.includes(s.id))extras.push(item.id)
          return {...s,extras}
        })
        const i=RN_MENU.findIndex(s=>s.id===item.id)
        services.splice(i<0?services.length:i,0,item)
        return {...commit({services},'services'),item}
      }
      return put('services',item)
    }
    function saveTech(input){
      const item=technician({...input,id:input.id||'tech-'+rnId()})
      if(!item)return fail('Check the name and shift hours. Use 15-minute intervals.','请检查姓名和班次，以 15 分钟为单位。')
      if(RN_TEAM.some(p=>p.id!==item.id&&p.name.toLowerCase()===item.name.toLowerCase()))
        return fail('That name is already in use. Add a last initial.','该姓名已被使用，请加上姓氏以区分。')
      const conflicts=api.all().filter(v=>{
        if(v.tech!==item.id||!api.active(v)||v.status==='done')return false
        const shift=item.shifts[v.day%7]
        return !item.active||!shift||v.at<shift.start||v.at+v.len>shift.end||
          (v.source!=='block'&&item.skills&&[v.serviceId,...v.extras].some(id=>!item.skills.includes(id)))
      })
      if(conflicts.length){
        const affected=conflicts.map(v=>api.label(v.day)+' '+api.clock(v.at)+' '+(v.guest||t('Break','休息'))).join(' · ')
        return fail('This change would leave a visit or break uncovered. Keep the required hours and services for '+affected+'.','以下预约或休息时段会受到影响，请保留相应班次与技能。'+affected)
      }
      return put('team',item)
    }
    return {api,en,canEdit,t,esc:rnEscape,now:RN_NOW,team:RN_TEAM,services:RN_MENU,groups:rnGroups(en),visits,saveTech,saveService,reset:()=>commit(null,'admin')}
  }
  return {access,refresh,key,persist,offline,get state(){return state}}
})()

// Fixed sample appointments are created once. Service edits leave booked terms intact.
function rnInitialBookings(){
  const ids=['mani','pedi','shellac-mani','acrylic-refill',null,'acrylic-full']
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
  rows.Cindy.unshift([645,'Chloe',0])
  let sequence=200
  return Object.entries(rows).flatMap(([tech,day])=>day.map(([at,guest,svc,breakLength])=>{
    const item=RN_ORIGINAL_MENU.find(s=>s.id===ids[svc])
    const len=item?.min??breakLength
    const status=!item?'block':guest==='Chloe'?'held':guest==='Jill'?'waiting':guest==='Gia'?'confirmed':at+len<=RN_NOW?'done':at<=RN_NOW?'started':'confirmed'
    return {id:guest==='Chloe'?'chloe':'sample-'+tech+'-'+at,tech,day:0,at,len,guest,
      phone:!guest?'':guest==='Chloe'?'0142':String(++sequence).padStart(4,'0'),
      serviceId:item?.id||'',extras:[],price:item?.price??null,from:!!item?.from,
      names:[item?.en||'Break',item?.zh||'休息'],source:item?'online':'block',
      status,requested:guest==='Kay',group:null,arrived:status==='waiting'?636:status==='started'||status==='done'?at:null,late:0}
  }))
}
