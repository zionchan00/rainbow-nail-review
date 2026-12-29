// Every setting uses the same dates and attendance records as the appointment book.
function manageRules(root,ctx){
  const {api,canEdit,esc,t,notify}=ctx
  const days=Array.from({length:31},(_,day)=>day)
  const choice=(n,selected,label)=>`<option value="${esc(n)}" ${n===selected?'selected':''}>${esc(label)}</option>`
  const dates=(selected,filter=()=>true)=>days.filter(filter).map(day=>choice(day,selected,(day?'':t('Today · ','今天 · '))+api.label(day))).join('')
  const showError=text=>{
    const error=root.querySelector('.mg-error')
    error.textContent=text
    error.hidden=false
    error.focus()
  }
  const actions=label=>`<div class="mg-error" role="alert" tabindex="-1" hidden></div>
    ${canEdit?`<div class="mg-actions">
      <button type="reset" class="mg-secondary">${t('Discard changes','撤销更改')}</button>
      <button type="submit" class="mg-primary">${label}</button>
    </div>`:''}`
  const openDay=day=>`<button type="button" class="mg-plain" data-calendar="${day}">${api.label(day)} ›</button>`
  const work=()=>api.all().filter(v=>['held','confirmed','waiting','started'].includes(v.status))
  const warn=visits=>{
    if(!visits.length)return ''
    const names=visits.slice(0,4).map(v=>`${api.label(v.day)} · ${api.clock(v.at)} · ${esc(v.guest||v.title)}`)
    return `<div class="mr-warning">
      <b>${t(`${visits.length} visit${visits.length===1?' needs':'s need'} coverage`,`${visits.length} 笔预约需要另行安排`)}</b>
      <p>${t('Saving keeps these bookings. Review them on the calendar to reassign or reschedule.','保存后将保留这些预约，请在日历中调整技师或改期。')}</p>
      <small>${names.join('<br>')}${visits.length>4?`<br>+${visits.length-4}`:''}</small>
    </div>`
  }
  const save=(rules,message)=>{
    if(!canEdit)return false
    const result=api.saveRules(rules)
    if(!result.ok){showError(result.error);return false}
    notify(message)
    return true
  }
  return {days,dates,choice,showError,actions,openDay,work,warn,save}
}

function manageHours(root,ctx,initial={}){
  const {api,canEdit,en,t}=ctx
  const {days,dates,choice,actions,openDay,work,warn,save,showError}=manageRules(root,ctx)
  const week=en?['Mon','Tue','Wed','Thu','Fri','Sat','Sun']:['周一','周二','周三','周四','周五','周六','周日']
  const full=en?['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']:week
  const base=()=>({hours:structuredClone(api.rules.hours),overrides:structuredClone(api.rules.overrides)})
  let model=initial.model||base()
  const key=day=>api.date(day)
  const special=day=>Object.hasOwn(model.overrides,key(day))
  const current=day=>special(day)?model.overrides[key(day)]:model.hours[day%7]
  const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
  const range=h=>h?`${clock(h.start)} – ${clock(h.end)}`:t('Closed','休息')
  const times=Array.from({length:97},(_,i)=>15*i)
  const buffer={}
  function row(day,custom){
    const id=(custom?'s':'w')+day
    const h=custom?model.overrides[key(day)]:model.hours[day]
    const caption=custom?api.label(day):full[day]
    const label=custom?caption:week[day]
    if(!canEdit)return `<div class="mt-read"><b>${caption}</b>${range(h)}</div>`
    const select=(which,label)=>`<select data-time="${which}" aria-label="${caption} · ${label}">
      ${(which==='start'?times.slice(0,-1):times.slice(1)).map(n=>choice(n,h[which],clock(n))).join('')}
    </select>`
    return `<div class="mr-hours ${custom?'mr-override':''}" data-ref="${id}">
      ${custom?`<div class="mr-date"><b>${caption}</b><button type="button" class="mg-plain" data-remove="${day}">${t('Use weekly hours','恢复每周时间')}</button></div>`:''}
      <label class="mg-check"><input type="checkbox" aria-label="${caption} · ${t('Open','营业')}" ${h?'checked':''}>${custom?t('Open','营业'):label}</label>
      ${h?select('start',t('Opens','开门'))+select('end',t('Closes','关门')):`<span class="mr-closed">${range(null)}</span>`}
    </div>`
  }
  const conflicts=()=>work().filter(v=>{
    const h=current(v.day)
    return !h||v.at<h.start||v.at+v.len>h.end
  })
  function update(){
    const affected=conflicts()
    const uncovered=affected.filter(v=>api.problem(v))
    const area=root.querySelector('[data-hours-warning]')
    area.innerHTML=warn(affected)+(uncovered.length?`<div class="mr-review">${t('Review calendar','查看日历')}
      ${[...new Set(uncovered.map(v=>v.day))].map(openDay).join('')}</div>`:'')
    const error=root.querySelector('.mg-error')
    if(error)error.hidden=true
  }
  function draw(){
    const overrides=days.filter(special)
    const available=days.filter(day=>!special(day))
    root.innerHTML=`<div class="mg-head"><div><h2>${t('Business hours','营业时间')}</h2>
      <p class="mg-muted">${t('Markham local time · 24-hour clock','万锦当地时间 · 24 小时制')}</p></div></div>
      <form class="mg-form mr-form">
        <fieldset>
          <legend>${t('Special dates','特殊日期')}</legend>
          <p class="mg-muted">${t('Close for a holiday or adjust one day without changing the week.','单独设置节假日休息或营业时间，不会影响其他日期。')}</p>
          ${canEdit&&available.length?`<div class="mr-add">
            <select aria-label="${t('Special date','特殊日期')}" data-date>${dates(available.includes(api.day)?api.day:available[0],d=>!special(d))}</select>
            <button type="button" class="mg-secondary" data-add>${t('+ Add date','＋ 添加日期')}</button>
          </div>`:''}
          ${overrides.map(day=>row(day,true)).join('')}
          ${!canEdit&&!overrides.length?`<p class="mg-muted">${t('No special dates.','暂无特殊日期。')}</p>`:''}
        </fieldset>
        <fieldset>
          <legend>${t('Weekly hours','每周营业时间')}</legend>
          <p class="mg-muted">${t('Uncheck a day to close. Bookings must fit both business hours and a technician’s shift.','取消勾选表示休息。预约须同时在营业和技师当班时间内。')}</p>
          ${canEdit?`<div class="mr-hours mr-labels"><span>${t('Open','营业')}</span><span>${t('Opens','开门')}</span><span>${t('Closes','关门')}</span></div>`:''}
          ${week.map((_,i)=>row(i,false)).join('')}
        </fieldset>
        <div data-hours-warning aria-live="polite"></div>
        ${actions(t('Save hours','保存时间'))}
      </form>`
    update()
  }
  root.onclick=e=>{
    const data=e.target.closest('button')?.dataset
    if(!data)return
    if('calendar' in data)return ctx.calendar(Number(data.calendar))
    if(!canEdit)return
    if('add' in data){
      const day=Number(root.querySelector('[data-date]').value)
      // A new special date defaults to a closure. Checking Open restores that weekday's hours.
      model.overrides[key(day)]=null
      draw()
      root.querySelector(`[data-ref="s${day}"] input`).focus()
    }else if('remove' in data){
      delete model.overrides[key(Number(data.remove))]
      draw()
      root.querySelector('[data-date]')?.focus()
    }
  }
  root.onchange=e=>{
    const element=e.target.closest('[data-ref]')
    if(!element||!canEdit)return
    const id=element.dataset.ref,day=Number(id.slice(1)),custom=id[0]==='s'
    const record=custom?model.overrides:model.hours,ref=custom?key(day):day
    if(e.target.type==='checkbox'){
      if(record[ref])buffer[id]=record[ref]
      record[ref]=e.target.checked?{...(buffer[id]||(custom&&model.hours[day%7])||{start:600,end:1140})}:null
      element.outerHTML=row(day,custom)
      root.querySelector(`[data-ref="${id}"] input`).focus({preventScroll:true})
    }else if(e.target.dataset.time)record[ref][e.target.dataset.time]=Number(e.target.value)
    update()
  }
  root.onreset=e=>{e.preventDefault();model=base();draw()}
  root.onsubmit=e=>{
    e.preventDefault()
    if(!canEdit)return
    const invalid=h=>h&&h.start>=h.end
    const weekly=model.hours.findIndex(invalid)
    const specialDay=days.find(day=>invalid(model.overrides[key(day)]))
    if(weekly!==-1||specialDay!==undefined){
      const label=weekly!==-1?full[weekly]:api.label(specialDay)
      return showError(t(`${label} needs a closing time after opening.`,`${label} 的关门时间必须晚于开门时间。`))
    }
    const affected=conflicts()
    if(!save({...structuredClone(api.rules),...model},t('Business hours saved.','营业时间已保存。')))return
    // Never write through a reference retained by the shared schedule.
    model=base()
    draw()
    if(affected.length)root.querySelector('[data-hours-warning]').scrollIntoView({block:'center'})
  }
  draw()
  return ()=>({model})
}

// A date exception preserves the usual rota, existing visits and their quoted prices.
function manageAbsence(root,ctx,initial={}){
  const {api,t,esc,team,canEdit,link}=ctx
  const {days,dates,choice,openDay,work,warn,save}=manageRules(root,ctx)
  const reasons={Sick:t('Sick day','病假'),Leave:t('Vacation','休假'),Away:t('Other time off','其他请假')}
  const staff=team.filter(p=>p.active)
  const firstDay=initial.first??api.day
  let first=firstDay,last=initial.last??first,who=initial.who||staff.find(p=>api.shift(p.id,first))?.id||staff[0]?.id
  let reason=initial.reason||'Sick'
  const visits=(id,start,end)=>work().filter(v=>v.tech===id&&v.day>=start&&v.day<=end)
  const records=()=>days.flatMap(day=>team.filter(p=>api.away(p.id,day)).map(p=>{
    const count=visits(p.id,day,day).length
    const type=api.away(p.id,day)
    const description=canEdit&&Object.hasOwn(reasons,type)?reasons[type]:t('Time off','请假')
    return `<div class="mr-away">
      <div class="mg-grow"><b>${esc(p.name)}</b><small>${api.label(day)} · ${description}</small>
      ${count?`<span class="mg-chip warn">${t(`${count} to cover`,`${count} 笔待安排`)}</span>`:''}</div>
      ${count?openDay(day):''}
      ${canEdit?`<button type="button" class="mg-secondary" data-undo="${esc(p.id)}" data-day="${day}" aria-label="${esc(t(`Remove time off for ${p.name} · ${api.label(day)}`,`取消 ${p.name} ${api.label(day)} 的请假`))}">${t('Remove','移除')}</button>`:''}
    </div>`
  })).join('')
  function draw(){
    root.innerHTML=`<div class="mg-head">
        <div><h2 tabindex="-1">${t('Time off','请假')}</h2>
          <p class="mg-muted">${t('Keep weekly shifts unchanged during an absence.','请假不影响每周固定排班。')}</p></div>
        <a class="mg-plain" href="${link('team')}">‹ ${t('Team & shifts','团队与班次')}</a>
      </div>
      ${canEdit&&staff.length?`<form class="mg-form mr-form">
        <div class="mg-pair">
          <label class="mg-field">${t('Technician','技师')}
            <select name="technician">${staff.map(person=>choice(person.id,who,person.name)).join('')}</select></label>
          <label class="mg-field">${t('Reason','原因')}
            <select name="reason">${Object.entries(reasons).map(([key,label])=>choice(key,reason,label)).join('')}</select></label>
        </div>
        <div class="mg-pair">
          <label class="mg-field">${t('First day off','请假首日')}<select name="first">${dates(first)}</select></label>
          <label class="mg-field">${t('Last day off','请假末日')}<select name="last">${dates(last,day=>day>=first)}</select></label>
        </div>
        <div data-warning aria-live="polite"></div>
        <div><button type="submit" class="mg-primary">${t('Save time off','保存请假')}</button></div>
      </form>`:''}
      <div class="mg-error" role="alert" tabindex="-1" hidden></div>
      <h3 class="mr-heading" tabindex="-1">${t('Planned time off','已安排的请假')}</h3>
      ${records()||`<p class="mg-muted">${t('No absences in the next 30 days.','未来 30 天没有请假。')}</p>`}`
    update()
  }
  function update(){
    const el=root.querySelector('[data-warning]')
    if(!el)return
    const count=days.filter(d=>d>=first&&d<=last&&api.away(who,d)).length
    el.innerHTML=(count?`<p class="mg-note">${t(`This replaces time off on ${count} selected day${count===1?'':'s'}.`,`这将替换已有的 ${count} 天请假记录。`)}</p>`:'')+warn(visits(who,first,last))
    root.querySelector('.mg-error').hidden=true
  }
  root.onchange=e=>{
    const field=e.target
    if(field.name==='technician')who=field.value
    if(field.name==='reason')reason=field.value
    if(field.name==='last')last=Number(field.value)
    if(field.name==='first'){
      // A different start always proposes a single day until an end is selected.
      first=last=Number(field.value)
      root.querySelector('[name=last]').innerHTML=dates(last,day=>day>=first)
    }
    update()
  }
  root.onsubmit=e=>{
    e.preventDefault()
    if(!canEdit||!staff.some(p=>p.id===who))return
    const next=structuredClone(api.rules)
    for(let day=first;day<=last;day++){
      const date=api.date(day)
      next.away[date]={...next.away[date],[who]:reason}
    }
    if(save(next,t('Time off saved.','请假已保存。'))){
      api.day=first
      draw()
      root.querySelector('.mr-heading').focus()
      root.querySelector('.mr-heading').scrollIntoView({block:'start'})
    }
  }
  root.onclick=e=>{
    const data=e.target.closest('button')?.dataset
    if(!data)return
    if('calendar' in data)return ctx.calendar(Number(data.calendar))
    if(!canEdit||!data.undo)return
    const next=structuredClone(api.rules)
    const date=api.date(Number(data.day))
    delete next.away[date][data.undo]
    if(!Object.keys(next.away[date]).length)delete next.away[date]
    if(save(next,t('Time off removed.','已移除请假记录。'))){
      draw()
      root.querySelector('.mr-heading').focus()
    }
  }
  draw()
  return ()=>({first,last,who,reason})
}

function manageAccess(root,ctx,initial={}){
  const {api,t,canEdit}=ctx
  const {actions,save}=manageRules(root,ctx)
  const base=()=>({permissions:structuredClone(api.rules.permissions),alerts:{...api.rules.alerts}})
  let model=initial.model||base()
  const roles={desk:t('Personal sign-in','个人登录'),tablet:t('Shared tablet','共用平板')}
  const grants={
    book:t('Phone bookings & walk-ins','电话预约与散客'),
    edit:t('Change or cancel visits','改期、换技师或取消'),
    attendance:t('Check-in, delays & no-shows','签到、延时及爽约'),
    blocks:t('Breaks & blocked time','休息与预留时段'),
    team:t('Team, shifts & time off','员工、排班与请假'),
    services:t('Services, prices & add-ons','服务、价格与附加项目'),
    hours:t('Business hours & closures','营业时间与休息日')
  }
  const channels={
    guest:t('Guest texts for booking changes','预约变动时通知顾客'),
    tech:t('Technician alerts for assigned visits','预约变动时通知相关技师'),
    reminders:t('Guest reminders by text','顾客短信预约提醒')
  }
  function draw(){
    root.innerHTML=`<div class="mg-head"><div>
      <h2>${t('Access & alerts','权限与通知')}</h2>
      <p class="mg-muted">${t('Only the owner can change these settings.','只有店主可更改这些设置。')}</p>
    </div></div>
    <form class="mg-form mr-form">
      <fieldset ${canEdit?'':'disabled'}>
        <legend>${t('Front desk permissions','前台权限')}</legend>
        <p class="mg-muted">${t('Both desk modes can review requests. Anyone using the unlocked tablet can perform its checked actions.','两种前台模式都可审批预约。所有使用已解锁平板的人都可执行勾选的操作。')}</p>
        <table class="mr-access">
          <thead><tr><th scope="col">${t('Action','操作')}</th>${Object.values(roles).map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead>
          <tbody>${Object.entries(grants).map(([key,action])=>`<tr>
            <th scope="row">${action}</th>
            ${Object.entries(roles).map(([role,label])=>`<td><label>
              <input type="checkbox" data-role-key="${role}" name="${key}" aria-label="${label} · ${action}" ${model.permissions[role][key]?'checked':''}></label></td>`).join('')}
          </tr>`).join('')}</tbody>
        </table>
      </fieldset>
      <p class="mg-note">${t('This preview simulates sign-in. Technicians see their own schedule and can block their own time.','此体验版使用模拟登录。技师可查看自己的日程，并预留自己的时间。')}</p>
      <fieldset ${canEdit?'':'disabled'}>
        <legend>${t('Notifications','通知')}</legend>
        <p class="mg-muted">${t('The activity list previews who would receive updates. No texts or alerts are sent.','动态列表会预览通知对象，不会实际发送短信或提醒。')}</p>
        ${Object.entries(channels).map(([key,label])=>`<label class="mg-check">
          <input type="checkbox" name="${key}" ${model.alerts[key]?'checked':''}
            ${key==='reminders'&&!model.alerts.guest?'disabled':''}>${label}</label>`).join('')}
      </fieldset>
      ${actions(t('Save settings','保存设置'))}
    </form>`
  }
  root.onchange=e=>{
    const field=e.target
    const role=field.dataset.roleKey
    if(role)model.permissions[role][field.name]=field.checked
    else model.alerts[field.name]=field.checked
    if(field.name==='guest'){
      const reminders=root.querySelector('[name=reminders]')
      reminders.disabled=!field.checked
      if(!field.checked)reminders.checked=model.alerts.reminders=false
    }
    root.querySelector('.mg-error').hidden=true
  }
  root.onreset=e=>{e.preventDefault();model=base();draw()}
  root.onsubmit=e=>{
    e.preventDefault()
    if(save({...structuredClone(api.rules),...model},t('Access and alerts saved.','权限与通知已保存。')))model=base()
  }
  draw()
  return ()=>({model})
}
