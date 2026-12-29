// A weekly shift and a check-in are independent. A scheduled person may be away.
function manageTeam(root, ctx, initial = {}) {
  const {en, t, esc, canEdit, team, services, groups, saveTech, notify, now, api} = ctx
  const days = en ? ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'] : ['周一','周二','周三','周四','周五','周六','周日']
  const weekdays = en ? ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'] : days
  const pad = n => String(n).padStart(2,'0')
  const hhmm = n => pad(Math.floor(n/60))+':'+pad(n%60)
  const clock = n => n===1440 ? t('midnight','24:00') : api.clock(n)
  const range = shift => shift ? clock(shift.start)+'–'+clock(shift.end) : t('Day off','休息')
  const working = person => person.active && !api.away(person.id,0)
    && api.hours(0)?.start<=now && api.hours(0).end>now
    && person.shifts[0]?.start<=now && person.shifts[0].end>now
  const present = person => working(person) && person.present
  const offered = services.filter(item=>item.active!==false)
  const view = document.createElement('section')
  view.className = 'mt-team'
  root.replaceChildren(view)
  let day = initial.day ?? api.day
  let query = initial.query || ''
  let draft = initial.draft || null
  let checkIn = draft?.present || false
  let checkingOut = null
  const member = id => team.find(person=>person.id===id)
  const dayLabel = i => i===0 ? t('Today · Mon','今天 · 周一') : api.label(i)
  const status = person => {
    if(!person.active) return t('Inactive','已停用')
    if(api.away(person.id,day))return t('Time off','请假')
    const shift = api.shift(person.id,day)
    if(!shift) return t('Off','休息')
    if(day) return t('Scheduled','已排班')
    if(shift.start>now) return t('Later','稍后上班')
    if(shift.end<=now) return t('Finished','已下班')
    return present(person) ? t('Present','已到店') : t('Away','未到店')
  }
  function focus(target) {
    if(!target) return
    target.focus({preventScroll:true})
    target.scrollIntoView({block:'nearest'})
  }
  function visits(person) {
    return person.id ? api.visits(0).filter(v=>v.tech===person.id && api.active(v) && v.status!=='block' && v.status!=='done') : []
  }
  function remaining(person) {
    const count = visits(person).filter(v=>v.at+v.len>now).length
    return count ? t(`${count} ${count===1?'visit still needs':'visits still need'} coverage today. Checking out keeps these appointments on the calendar.`,
      `今天还有 ${count} 笔预约需要接待。签退后，这些预约仍会保留在日历上。`) : ''
  }
  function row(person,i) {
    const checkable = canEdit && day===0 && working(person)
    const here = present(person)
    const state = status(person)
    const badge = `mg-chip${day===0 && here?' good':day===0 && working(person)?' warn':''}`
    const name = esc(person.name)
    const hours = person.active ? range(api.shift(person.id,day)) : t('Off the roster','不参与排班')
    const confirm = checkingOut===person.id
    return `<div class="mt-row">
      <button type="button" class="mg-row" data-edit-tech="${i}">
        <span class="mg-grow"><b>${name}</b><small>${hours}</small></span>
        ${checkable?'':`<span class="${badge}">${state}</span>`}
        <span class="mg-chevron" aria-hidden="true">›</span>
      </button>
      ${checkable?`<button type="button" class="mg-secondary mt-clock" data-clock="${i}" aria-label="${here?t('Check out','签退'):t('Check in','签到')} ${name}" ${here?`aria-expanded="${confirm}"`:''}>
        ${here?t('✓ Present','✓ 已到店'):t('Check in','签到')}
      </button>`:''}
      ${confirm?`<div class="mg-note mt-confirm">
        <b>${t(`Check out ${name}?`,`确认让 ${name} 签退吗？`)}</b>
        <p>${esc(remaining(person)||t('This removes them from walk-in availability.','签退后将不再接待散客。'))}</p>
        <div><button type="button" class="mg-secondary" data-keep-present>${t('Cancel','取消')}</button>
          <button type="button" class="mg-primary" data-checkout="${i}">${t('Check out','签退')}</button></div>
      </div>`:''}
    </div>`
  }
  function rows() {
    const search = query.trim().toLowerCase()
    const html = team.map((p,i)=>(p.active||canEdit) && p.name.toLowerCase().includes(search)?row(p,i):'').join('')
    view.querySelector('.mg-list').innerHTML = html || `<p class="mg-muted">${t('No technicians found.','找不到美甲师。')}</p>`
  }
  function roster() {
    draft = null
    checkingOut = null
    const active = team.filter(p=>p.active)
    const scheduled = active.filter(p=>api.shift(p.id,day)).length
    const away = active.filter(p=>api.away(p.id,day)).length
    view.innerHTML = `<div class="mg-head">
      <div><h2 tabindex="-1">${t('Technicians','美甲师')}</h2>
        <p class="mg-muted">${api.label(day)} · ${day?t(`${scheduled} scheduled`,`${scheduled} 人排班`):clock(now)}</p></div>
      <div class="ms-create">
        <a href="${ctx.link('absence')}" class="mg-secondary" data-absence>${t('Time off','请假')}${away?' · '+away:''}</a>
        ${canEdit?`<button type="button" class="mg-primary" data-new-tech>${t('+ Add technician','＋ 添加技师')}</button>`:''}
      </div>
    </div>
    <div class="mg-tools">
      <input type="search" value="${esc(query)}" placeholder="${t('Search team','搜索技师')}" aria-label="${t('Search team','搜索技师')}">
      <select name="weekday" aria-label="${t('Team date','团队日期')}">${Array.from({length:31},(_,i)=>`<option value="${i}" ${day===i?'selected':''}>${dayLabel(i)}</option>`).join('')}</select>
    </div>
    <p class="mg-error" role="alert" hidden></p>
    <div class="mg-list"></div>`
    rows()
  }
  function fresh() {
    return {name:'',active:true,present:false,skills:null,shifts:days.map((_,i)=>i===day%7?(api.rules.hours[i]||{start:600,end:1140}):null)}
  }
  function shiftEditor(i) {
    const shift = draft.shifts[i]
    const fallback = api.rules.hours[i] || draft.shifts[day%7] || draft.shifts.find(Boolean) || {start:600,end:1140}
    const time = (field,label) => {
      const selected = (shift||fallback)[field]
      const times = Array.from({length:96},(_,k)=>(k+(field==='end'?1:0))*15)
      return `<select name="${field}${i}" aria-label="${weekdays[i]} · ${label}" ${shift?'':'disabled'}>
        ${times.map(n=>`<option value="${n}" ${n===selected?'selected':''}>${hhmm(n)}</option>`).join('')}
      </select>`
    }
    return `<div class="mt-shift" data-day="${i}">
      <label class="mg-check"><input type="checkbox" name="work${i}" aria-label="${weekdays[i]}" ${shift?'checked':''}>${days[i]}</label>
      ${time('start',t('Start','上班'))}${time('end',t('End','下班'))}
      <span class="mg-muted">${t('Day off','休息')}</span>
    </div>`
  }
  function serviceEditor() {
    const checked = item => !draft.skills || draft.skills.includes(item.id)
    const choice = item => `<label class="mg-check"><input type="checkbox" name="skill" value="${esc(item.id)}" ${checked(item)?'checked':''}>${esc((en?item.en:item.zh)||item.en||item.zh)}</label>`
    const sections = Object.entries(groups).map(([key,title])=>{
      const items = offered.filter(service=>service.group===key)
      return items.length ? `<details class="mt-category"><summary>${esc(title)} <span class="mg-muted"></span></summary>
        <label class="mg-check"><input type="checkbox" data-group>${t('All in this category','本类别全选')}</label>
        ${items.map(choice).join('')}</details>` : ''
    })
    return `<details class="mt-skills" ${initial.skillsOpen?'open':''}>
      <summary>${t('Services','服务项目')} <span class="mg-muted"></span></summary>
      <label class="mg-check"><input type="checkbox" name="allSkills" ${draft.skills?'':'checked'}>${t('All services, including new ones','所有服务，包括新增项目')}</label>
      ${sections.join('')}
    </details>`
  }
  function skillCounts() {
    for(const group of view.querySelectorAll('.mt-category, .mt-skills')){
      const total = group.querySelectorAll('[name=skill]').length
      const selected = group.querySelectorAll('[name=skill]:checked').length
      group.querySelector('summary span').textContent = `${selected} / ${total}`
      const toggle = group.querySelector(':scope > label [data-group]')
      if(toggle){
        toggle.checked = selected===total
        toggle.indeterminate = selected>0 && selected<total
      }
    }
  }
  function details() {
    const items = offered.filter(item=>!draft.skills||draft.skills.includes(item.id))
    const names = items.map(item=>esc((en?item.en:item.zh)||item.en||item.zh))
    view.innerHTML = `<div class="mg-head">
      <h2 tabindex="-1">${esc(draft.name)}</h2>
      <button type="button" class="mg-secondary" data-back-team>${t('Back to team','返回团队')}</button>
    </div>
    <p class="mg-muted">${api.label(day)} · ${range(api.shift(draft.id,day))} · ${status(draft)}</p>
    <h3>${t('Weekly hours','每周工时')}</h3>
    ${weekdays.map((day,i)=>`<div class="mt-read"><b>${day}</b><span>${range(draft.shifts[i])}</span></div>`).join('')}
    <details class="mt-skills"><summary>${t('Services','服务项目')} · ${items.length}</summary>
      <ul>${names.map(name=>`<li>${name}</li>`).join('')}</ul></details>`
  }
  function editor() {
    if(!canEdit) return details()
    checkIn=draft.present
    const booked = visits(draft)
    const earliest = Math.min(...booked.map(v=>v.at))
    const latest = Math.max(...booked.map(v=>v.at+v.len))
    view.innerHTML = `<div class="mg-head"><h2 tabindex="-1">${draft.id?t('Edit technician','编辑技师'):t('Add technician','添加技师')}</h2></div>
    <form class="mg-form" novalidate>
      <label class="mg-field">${t('Name','姓名')}<input name="name" value="${esc(draft.name)}" required maxlength="40" autocomplete="off"></label>
      <div>
        <label class="mg-check"><input name="present" type="checkbox" ${draft.present?'checked':''}>${t('Checked in now','已到店')}</label>
        <p class="mg-muted" data-presence></p>
      </div>
      <fieldset class="mt-week"><legend>${t('Weekly hours','每周排班')}</legend>
        <p class="mg-muted">${t('Repeats weekly. Only times within salon hours are bookable. Use Time off for a single date.','按周重复。只能预约营业时间内的时段。单日请假请在团队列表选择“请假”。')}</p>
        ${booked.length?`<p class="mg-note">${t(`Today’s visits run from ${clock(earliest)} to ${clock(latest)}.`,`今天的预约从 ${clock(earliest)} 至 ${clock(latest)}。`)}</p>`:''}
        <div class="mt-shift mg-muted"><span>${t('Day','星期')}</span><span>${t('Start','上班')}</span><span>${t('End','下班')}</span></div>
        ${days.map((_,i)=>shiftEditor(i)).join('')}
      </fieldset>
      ${serviceEditor()}
      ${draft.id?`<label class="mg-check"><input type="checkbox" name="active" ${draft.active?'checked':''}>${t('Active technician','在职技师')}</label>`:''}
      <p class="mg-error" role="alert" hidden></p>
      <div class="mg-actions">
        <button type="button" class="mg-secondary" data-back-team>${t('Cancel','取消')}</button>
        <button type="submit" class="mg-primary">${t('Save technician','保存技师')}</button>
      </div>
    </form>`
    updateHours()
    skillCounts()
  }
  function read() {
    const form = view.querySelector('form')
    if(!form) return draft
    const fields = form.elements
    const shifts = days.map((_,i)=>fields['work'+i].checked ?
      {start:Number(fields['start'+i].value),end:Number(fields['end'+i].value)} : null)
    const skills = fields.allSkills.checked ? null : Array.from(form.querySelectorAll('[name=skill]:checked'),node=>node.value)
    if(skills) {
      // Pausing a service must not silently remove a technician's qualifications.
      const paused = services.filter(s=>s.active===false && (!draft.skills || draft.skills.includes(s.id)))
      skills.push(...paused.map(s=>s.id))
    }
    const person = {...draft, name:fields.namedItem('name').value, active:fields.active?.checked??true, shifts, skills}
    person.present = working(person) && fields.present.checked
    return person
  }
  function updateHours() {
    const fields = view.querySelector('form').elements
    days.forEach((_,i)=>{
      fields['start'+i].disabled = fields['end'+i].disabled = !fields['work'+i].checked
    })
    if(!fields.present.disabled) checkIn=fields.present.checked
    const person = read()
    fields.present.disabled = !working(person)
    fields.present.checked = !fields.present.disabled && checkIn
    const note = view.querySelector('[data-presence]')
    note.textContent = !person.active ? t('Inactive technicians won’t appear as available.','停用后，该技师将不再显示为可预约。')
      : !working(person) ? t(`Check-in is available during Monday’s shift. It’s ${clock(now)}.`,`现在是 ${clock(now)}，仅可在周一当班时签到。`)
      : !fields.present.checked && draft.present ? remaining(person)
      : t('Only checked-in technicians appear for walk-ins.','只有已签到的技师可以接待散客。')
  }
  function error(message) {
    const problem = view.querySelector('.mg-error')
    problem.textContent=message
    problem.hidden=false
    problem.tabIndex=-1
    focus(problem)
  }
  function back(person) {
    roster()
    const index = person ? team.findIndex(p=>p.id===person.id) : -1
    focus(view.querySelector(`[data-edit-tech="${index}"]`) || view.querySelector('h2'))
  }
  function save(person,message) {
    if(!canEdit) return
    const result = saveTech(person)
    if(!result.ok) return error(result.error)
    if(!person.name.toLowerCase().includes(query.trim().toLowerCase())) query=''
    back(result.item)
    notify(message)
  }
  view.onsubmit = event => {
    event.preventDefault()
    if(!canEdit||!draft) return
    const person = read()
    person.name = person.name.trim()
    if(!person.name) return error(t('Enter the technician’s name.','请输入技师姓名。'))
    const bad = person.shifts.findIndex(s=>s && s.start>=s.end)
    if(bad>=0) return error(t(`Choose an end time after the start time on ${weekdays[bad]}.`,`${weekdays[bad]}的下班时间必须晚于上班时间。`))
    save(person,t('Technician saved.','已保存技师资料。'))
  }
  view.onclick = event => {
    const button = event.target.closest('button')
    if(!button || button.type==='submit') return
    const data = button.dataset
    if('backTeam' in data) return back(draft)
    if('editTech' in data || ('newTech' in data && canEdit)){
      draft = team[data.editTech] || fresh()
      editor()
      focus(view.querySelector('h2'))
      return
    }
    if(!canEdit) return
    if('clock' in data || 'keepPresent' in data || 'checkout' in data){
      const person = team[data.clock??data.checkout] || member(checkingOut)
      if(!person || !working(person)) return
      if('checkout' in data || !person.present) {
        const here = !person.present
        return save({...person,present:here},here?t('Checked in.','已签到。'):t('Checked out.','已签退。'))
      }
      checkingOut = checkingOut===person.id ? null : person.id
      rows()
      focus(view.querySelector('[data-keep-present]') || view.querySelector(`[data-clock="${team.indexOf(person)}"]`))
    }
  }
  view.oninput = event => {
    if(event.target.type==='search'){
      query=event.target.value
      checkingOut=null
      rows()
    }
  }
  view.onchange = event => {
    const field = event.target
    if(field.name==='weekday'){
      day=Number(field.value)
      api.day=day
      roster()
      focus(view.querySelector('[name=weekday]'))
      return
    }
    if(!canEdit || !draft) return
    view.querySelector('.mg-error').hidden=true
    if(field.closest('.mt-skills')){
      if(field.name!=='skill'){
        const scope = field.closest('.mt-category') || view
        scope.querySelectorAll('[name=skill]').forEach(input=>input.checked=field.checked)
      }
      if(field.name!=='allSkills') view.querySelector('[name=allSkills]').checked=false
      skillCounts()
    }else updateHours()
  }
  if(draft) editor()
  else roster()
  return ()=>({day,query,draft:read(),skillsOpen:!!view.querySelector('.mt-skills')?.open})
}
