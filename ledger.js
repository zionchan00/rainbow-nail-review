// One dated book for every role. In the public preview all guests are fictitious.
// Book changes and the corresponding notification previews are saved together.
const rnBook = (() => {
  const initial=rnInitialBookings()
  const dates=Array.from({length:31},(_,i)=>new Date(Date.UTC(2026,11,7+i,12)))
  const iso=dates.map(d=>d.toISOString().slice(0,10))
  const labels=['en-US','zh-CN'].map(lang=>dates.map(d=>d.toLocaleDateString(lang,{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'})))
  const active=v=>!['missed','cancelled','declined'].includes(v.status)
  const state=()=>salonData.state
  const records=()=>state().bookings||initial
  const byId=id=>records().find(v=>v.id===id)
  const item=id=>RN_MENU.find(m=>m.id===id)
  const person=id=>RN_TEAM.find(p=>p.id===id)
  const date=day=>iso[day]
  const validDay=d=>Number.isInteger(d)&&!!dates[d]
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
  const ids=x=>Array.isArray(x)?x:x?[x]:[]
  const names=(service,extras)=>['en','zh'].map(key=>[service,...extras.map(item)].filter(Boolean).map(s=>s[key]).join(' + '))
  const rules=()=>state().rules
  const hours=day=>Object.hasOwn(rules().overrides,date(day))?rules().overrides[date(day)]:rules().hours[day%7]
  const away=(tech,day)=>rules().away[date(day)]?.[tech]||''
  const overlap=(a,b)=>a.at<b.at+b.len&&b.at<a.at+a.len
  const matchSkills=(p,s,extras)=>!s||!p.skills||[s,...extras].every(id=>p.skills.includes(id))
  const effective=(p,d)=>{
    const shop=hours(d), shift=p?.shifts[d%7]
    if(!shop||!p?.active||!shift||away(p.id,d))return null
    const start=Math.max(shift.start,shop.start),end=Math.min(shift.end,shop.end)
    return end>start?{start,end}:null
  }
  const here=tech=>{
    const p=person(tech),shift=effective(p,0)
    return !!(shift&&rnHere(p)&&shift.start<=RN_NOW&&shift.end>RN_NOW)
  }
  function busy(day,ignore){
    const roster=new Map(), skip=new Set(ids(ignore))
    for(const v of records()){
      if(v.day!==day||skip.has(v.id)||!active(v))continue
      if(!roster.has(v.tech))roster.set(v.tech,[])
      roster.get(v.tech).push(v)
    }
    return roster
  }
  // Build the eligible staff list once per search, then check each candidate time.
  function candidates({day,tech,serviceId,extras=[],ignore}){
    const taken=busy(day,ignore),pool=[]
    for(const p of RN_TEAM){
      if(tech&&p.id!==tech||!matchSkills(p,serviceId,extras))continue
      const shift=effective(p,day)
      if(!shift||day===0&&shift.start<=RN_NOW&&!p.present&&serviceId)continue
      const bookings=taken.get(p.id)||[]
      pool.push({p,shift,bookings,load:bookings.reduce((sum,v)=>sum+v.len,0)})
    }
    pool.sort((a,b)=>a.load-b.load)
    return (at,len)=>pool.filter(({shift,bookings})=>at>=shift.start&&at+len<=shift.end&&
      !bookings.some(v=>overlap(v,{at,len}))).map(x=>x.p)
  }
  const options=q=>candidates(q)(q.at,q.len)
  function slots(q){
    const shop=hours(q.day)
    if(!shop||!q.len||q.len<1)return []
    const free=candidates(q),list=[]
    const add=at=>{const team=free(at,q.len);if(team.length)list.push({at,team})}
    const start=Math.max(q.day===0?RN_NOW:0,shop.start)
    if(start%15)add(start)
    for(let at=Math.ceil(start/15)*15;at+q.len<=shop.end;at+=15)add(at)
    return list
  }
  return function rnBook(role,en,shared={}){
    const t=(a,b)=>en?a:b
    const techId=()=>shared.tech||'Cindy'
    const personal=()=>role==='desk'&&!!shared.personal
    const name=s=>s?(en?s.en:s.zh)||s.name||'':''
    const label=d=>labels[en?0:1][d]
    const clock=n=>(en?(Math.floor(n/60)%12||12):Math.floor(n/60))+':'+String(n%60).padStart(2,'0')+(en?(n>=720&&n<1440?' pm':' am'):'')
    const clean=(s,n=70)=>String(s||'').trim().slice(0,n)
    const fail=(a,b)=>({ok:false,error:t(a,b)})
    const denied=()=>fail('This role can’t make that change.','此身份无权更改。')
    const gone=()=>fail('This visit has changed. Check the calendar.','预约已更改，请查看日历。')
    const clash=()=>fail('This time no longer fits. Try another opening or technician.','此时段不再可用，请更换时间或技师。')
    const can=key=>role==='owner'||(role==='desk'&&(key==='approve'||rules().permissions[personal()?'desk':'tablet'][key]===true))||(role==='tech'&&key==='blocks')
    const extras=id=>(item(id)?.extras||[]).map(item).filter(m=>m?.active&&m.group==='addons')
    function project(v){
      if(!v||role==='tech'&&v.tech!==techId())return null
      const title=v.names?.[en?0:1]||v.reason||name(item(v.serviceId))||t('Break','休息')
      const result={...v,title}
      if(role==='tech'){
        result.phone=''
        result.guest=v.guest.split(' ')[0]
        result.price=null
      }
      return result
    }
    const all=()=>records().map(project).filter(Boolean)
    const visits=(day=shared.day||0)=>all().filter(v=>v.day===day).sort((a,b)=>a.at-b.at)
    function clients(){
      if(!can('book')&&!can('edit'))return []
      const list=new Map()
      for(const v of records())if(v.guest&&v.phone&&v.source!=='block')list.set(v.phone+' '+v.guest,{guest:v.guest,phone:v.phone})
      return Array.from(list.values()).reverse()
    }
    function problem(v){
      if(!active(v)||v.status==='done')return ''
      const p=person(v.tech),shift=effective(p,v.day)
      if(!shift||v.at<shift.start||v.at+v.len>shift.end)return t('Outside shift','不在班次内')
      if(v.day===0&&shift.start<=RN_NOW&&!p.present)return t('Technician away','技师未到店')
      if(!matchSkills(p,v.serviceId,v.extras))return t('Needs a qualified technician','需更换技师')
      if(records().some(o=>o.id!==v.id&&o.day===v.day&&o.tech===v.tech&&active(o)&&overlap(o,v)))return t('Overlapping visits','时间冲突')
      return ''
    }
    function event(v,words,internal=false,reminder=false){
      const channels=[]
      if(v?.source!=='block'&&!internal){
        if(v?.phone&&rules().alerts.guest)channels.push('guest')
        if(v?.tech&&rules().alerts.tech&&!reminder)channels.push('tech')
      }
      return {id:rnId(),visitId:v?.id||null,day:v?.day??0,at:RN_NOW,words,guest:v?.guest||'',tech:person(v?.tech)?.name||'',time:v?.at,channels,role}
    }
    function log(){
      if(!['owner','desk'].includes(role))return []
      return state().activity.map(e=>({...e,text:[e.words[en?0:1],e.guest,e.tech,Number.isFinite(e.time)?clock(e.time):''].filter(Boolean).join(' · '),
        channels:e.channels.map(c=>c==='guest'?t('Guest text','顾客短信'):t('Technician alert','技师通知'))}))
    }
    function commit(changes,words,settings={}){
      const map=new Map(changes.map(v=>[v.id,v]))
      const bookings=records().filter(v=>!map.has(v.id)).concat(changes)
      const updates=changes.map(v=>event(v,words,settings.internal,settings.reminder))
      const patch={bookings,activity:[...updates,...state().activity].slice(0,180)}
      if(settings.receipt)patch.receipt=changes[0].id
      const res=salonData.persist(en,patch)
      if(!res.ok)return res
      return {ok:true,visit:project(changes[0]),visits:changes.map(project)}
    }
    function saveRules(next){
      const valid=h=>h===null||Number.isInteger(h?.start)&&Number.isInteger(h.end)&&h.start>=0&&h.start<h.end&&h.end<=1440&&h.start%15===0&&h.end%15===0
      const current=rules()
      if(!can('admin')&&(
        !same(next.permissions,current.permissions)||!same(next.alerts,current.alerts)||
        !can('team')&&!same(next.away,current.away)||
        !can('hours')&&(!same(next.hours,current.hours)||!same(next.overrides,current.overrides))
      ))return denied()
      if(next.hours?.length!==7||!next.hours.every(valid)||!Object.values(next.overrides).every(valid))
        return fail('Check opening and closing times.','请检查营业时间。')
      const ev=event(null,!same(next.away,current.away)?['Time off updated','已更新请假']:!same(next.alerts,current.alerts)||!same(next.permissions,current.permissions)?['Access and alerts updated','已更新权限及通知']:['Business hours updated','已更新营业时间'],true)
      return salonData.persist(en,{rules:structuredClone(next),activity:[ev,...state().activity].slice(0,180)})
    }
    function save(data){
      const old=data.id&&byId(data.id)
      if(data.id&&!old||old&&(!active(old)||old.status==='done'))return gone()
      const source=old?.source||data.source||'phone'
      const block=source==='block'
      if(!can(block?'blocks':old?'edit':'book'))return denied()
      const q={...old,...data}
      if(role==='tech'&&(q.tech!==techId()||old&&old.tech!==techId()))return denied()
      if(!validDay(q.day)||!Number.isInteger(q.at)||!Number.isInteger(q.len)||q.len<1||q.len>1440||
        !person(q.tech)||q.day===0&&q.at<RN_NOW&&!(old&&old.day===0&&old.at===q.at))return clash()
      const serviceId=block?'':q.serviceId, add=block?[]:[...new Set(q.extras||[])]
      const keep=old&&old.serviceId===serviceId&&same(old.extras,add)
      if(!block&&!keep&&(!item(serviceId)?.active||item(serviceId).group==='addons'||add.some(id=>!extras(serviceId).some(s=>s.id===id))))
        return fail('Check this service and its extras.','请检查服务和附加项目。')
      if(!options({...q,ignore:old?.id,serviceId,extras:add}).length)return clash()
      const phone=block?'':clean(q.phone,25).replace(/\D/g,'').slice(-4)
      if(source==='phone'&&phone.length!==4)return fail('Enter four sample digits.','请输入四位示例号码。')
      const price=block?null:q.price??null
      if(price!==null&&(!Number.isFinite(price)||price<0||price>99999.99))return fail('Check the price.','请检查价格。')
      const waiting=source==='walk'&&q.day===0&&(q.at===RN_NOW||q.status==='waiting')
      let status=block?'block':old?.status||(waiting?'waiting':'confirmed')
      if(old?.status==='waiting'&&q.day!==old.day)status='confirmed'
      const reason=block?clean(q.reason||q.guest||q.title):''
      const v={id:old?.id||rnId(),day:q.day,tech:q.tech,at:q.at,len:q.len,serviceId,extras:add,source,status,
        guest:block?'':clean(q.guest)||t('Walk-in','散客'),phone,price,from:!!q.from,requested:!!q.requested,
        group:old?.group||null,arrived:status==='waiting'?old?.arrived??RN_NOW:old?.status===status?old.arrived:null,
        late:old?.late||0,reason,names:block?[reason||'Break',reason||'休息']:keep?old.names:names(item(serviceId),add)}
      return commit([v],block?['Time blocked','已预留时间']:old?['Visit changed','预约已更新']:source==='walk'?['Walk-in added','已登记散客']:['Phone booking','电话预约'],{internal:block})
    }
    function act(id,action,value){
      const old=byId(id)
      if(!old||role==='tech'&&old.tech!==techId())return gone()
      const approval=['approve','decline'].includes(action)
      const need=old.source==='block'?'blocks':approval||action==='remind'?'approve':action==='cancel'?'edit':'attendance'
      if(!can(need))return denied()
      if(approval){
        if(old.status!=='held')return gone()
        const list=old.group?records().filter(v=>v.group===old.group&&v.status==='held'):[old]
        const approve=action==='approve'
        if(approve&&list.some(v=>problem(v)))return clash()
        return commit(list.map(v=>({...v,status:approve?'confirmed':'declined'})),approve?['Confirmed','预约已确认']:['Declined','已拒绝'])
      }
      if(action==='undoMissed'){
        if(old.status!=='missed')return gone()
        if(records().some(v=>active(v)&&v.day===old.day&&v.tech===old.tech&&overlap(v,old)))return clash()
        return commit([{...old,status:old.beforeMissed||'confirmed'}],['No-show corrected','已更正爽约记录'],{internal:true})
      }
      if(!active(old)||old.status==='done')return gone()
      if(action==='cancel')return commit([{...old,status:'cancelled'}],old.source==='block'?['Time unblocked','已取消预留']:['Cancelled','已取消'])
      if(old.source==='block')return gone()
      if(action==='remind'){
        if(!old.phone||!rules().alerts.guest||!rules().alerts.reminders)return fail('Check the guest contact and reminder settings.','请核对顾客联系方式和提醒设置。')
        return commit([old],['Reminder preview','提醒预览'],{reminder:true})
      }
      if(old.day!==0||old.status==='held')return gone()
      const v={...old}
      switch(action){
        case 'checkin':
          if(old.status!=='confirmed')return gone()
          v.status='waiting';v.arrived=RN_NOW
          return commit([v],['Checked in','已到店'],{internal:true})
        case 'undoCheckin':
          if(old.status!=='waiting'||old.source==='walk')return gone()
          v.status='confirmed';v.arrived=null
          return commit([v],['Check-in corrected','已撤销到店签到'],{internal:true})
        case 'start':case 'seat':{
          if(!['waiting','confirmed'].includes(old.status))return gone()
          const tech=action==='seat'?value:old.tech
          if(tech!==old.tech&&!can('edit'))return denied()
          if(!tech||!here(tech)||!options({...v,at:RN_NOW,tech,ignore:id}).length)return clash()
          Object.assign(v,{tech,at:RN_NOW,status:'started',arrived:v.arrived??RN_NOW})
          return commit([v],['Service started','服务已开始'],{internal:tech===old.tech})
        }
        case 'finish':
          if(old.status!=='started'&&old.at>RN_NOW)return gone()
          v.status='done'
          // Immediately release unused time. A zero-minute demonstration still records a visit.
          v.len=Math.max(1,Math.min(v.len,RN_NOW-v.at))
          v.bookedLen=old.bookedLen||old.len
          return commit([v],['Visit complete','服务已完成'],{internal:true})
        case 'missed':
          if(v.status!=='confirmed'||v.at>RN_NOW)return fail('Only a guest who hasn’t checked in and is due can be marked absent.','仅可标记已到预约时间且未签到的客人。')
          v.beforeMissed=v.status
          v.status='missed'
          return commit([v],['Marked no-show','已记为爽约'],{internal:true})
        case 'extend':
          if(!Number.isInteger(value)||value<=0||v.at+v.len+value>1440)return clash()
          v.len+=value;v.late+=value
          return commit([v],['Running late +'+value+' min','延长 '+value+' 分钟'])
        default:return gone()
      }
    }
    // A group reserves all its technicians in one write. Until a move succeeds
    // the original time remains occupied. Never move a partially split group.
    function guestSave({day,at,serviceId,extras:add=[],size=1,tech,guest,confirmed=false,moveId}){
      const old=moveId&&byId(moveId)
      if(!validDay(day)||!Number.isInteger(at)||at%15||day===0&&at<RN_NOW||size<1||size>4)return clash()
      if(moveId&&!old)return gone()
      if(old){
        const group=old.group?records().filter(v=>v.group===old.group):[old]
        if(group.some(v=>!['held','confirmed'].includes(v.status)||v.day!==old.day||v.at!==old.at||v.day===0&&v.at<RN_NOW))return gone()
        if(group.some(v=>!options({...v,day,at,ignore:group.map(x=>x.id)}).length))return clash()
        return commit(group.map(v=>({...v,day,at})),['Time changed','预约已改期'],{receipt:true})
      }
      const service=item(serviceId)
      if(!service?.active||!service.online||!service.min||service.price==null||service.group==='addons'||
        add.some(id=>!extras(serviceId).some(x=>x.id===id)))return gone()
      const items=[service,...add.map(item)]
      const len=items.reduce((n,x)=>n+x.min,0)
      const price=items.reduce((n,x)=>n+Math.round(x.price*100),0)/100
      const team=options({day,at,len,serviceId,extras:add})
      if(team.length<size||tech&&!team.some(p=>p.id===tech))return clash()
      if(tech)team.unshift(...team.splice(team.findIndex(p=>p.id===tech),1))
      const group=size>1?rnId():null
      const changes=team.slice(0,size).map((p,i)=>({
        id:rnId(),group,day,at,len,serviceId,extras:[...add],price,from:items.some(x=>x.from),tech:p.id,requested:!!tech&&i===0,
        guest:(clean(guest,40)||'Nora')+(i?' '+(i+1):''),phone:'0196',source:'online',
        names:names(service,add),status:confirmed?'confirmed':'held',arrived:null,late:0
      }))
      return commit(changes,confirmed?['Confirmed','预约已确认']:['New request','新预约申请'],{receipt:true})
    }
    function guestCancel(id){
      const v=byId(id)
      if(!v)return gone()
      const list=(v.group?records().filter(x=>x.group===v.group):[v]).filter(x=>['held','confirmed'].includes(x.status))
      if(!list.length)return gone()
      return commit(list.map(x=>({...x,status:'cancelled'})),['Guest cancelled','顾客已取消'],{receipt:true})
    }
    return {role,en,team:RN_TEAM,menu:RN_MENU,today:0,now:RN_NOW,name,extras,date,label,clock,hours,away,here,
      get techId(){return techId()},get personal(){return personal()},
      get day(){return shared.day||0},set day(d){if(validDay(d))shared.day=d},
      get log(){return log()},get latest(){return state().receipt||'chloe'},
      get rules(){return rules()},get offline(){return salonData.offline()},
      can,saveRules,visits,all,find:id=>project(byId(id)),active,problem,clients,options,slots,save,act,
      shift:(id,day)=>effective(person(id),day),guestSave,guestCancel}
  }
})()
