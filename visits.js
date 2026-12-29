// The staff calendar and waiting list open this dialog over the same day's book.
// Keep a draft until Save. The ledger checks the selected opening again on save.
function showVisit(api, opts, refresh) {
  const en = api.en, t = (a,b) => en ? a : b, esc = rnEscape
  const now = api.now, today = api.today, techOnly = api.role === 'tech'
  const dialog = document.createElement('dialog')
  dialog.className = 'vd'
  dialog.lang = en ? 'en' : 'zh-Hans'
  dialog.setAttribute('aria-labelledby','vd-title')
  document.body.append(dialog)
  const $ = selector => dialog.querySelector(selector)
  const get = id => api.menu.find(s => s.id === id)
  const who = id => esc(api.team.find(p => p.id === id)?.name || t('Unassigned','未安排'))
  const client = v => esc(v.guest || t('Walk-in','散客'))
  const minutes = n => t(n+' min',n+' 分钟')
  const money = v => v.price == null ? t('Quote needed','需报价')
    : v.from ? t('From '+rnCash(v.price),rnCash(v.price)+' 起') : rnCash(v.price)
  const statusName = {
    held:t('Waiting for approval','待确认'), confirmed:t('Confirmed','已确认'),
    waiting:t('Checked in','已到店'), started:t('In service','服务中'),
    done:t('Completed','已完成'), missed:t('No-show','未到店'),
    cancelled:t('Cancelled','已取消'), declined:t('Declined','已拒绝'), block:t('Blocked','已预留')
  }
  const sourceName = {phone:t('Phone','电话预约'),walk:t('Walk-in','散客'),online:t('Online','线上预约'),block:t('Time off','休息')}
  const range = v => api.clock(v.at)+' – '+api.clock(v.at+(v.bookedLen??v.len))
  const button = (text,action,cls='') => '<button type="button" class="'+cls+'" data-vd="'+action+'">'+text+'</button>'
  const actions = content => content ? '<div class="vd-actions">'+content+'</div>' : ''
  const note = str => '<p class="vd-muted">'+str+'</p>'
  const warning = str => '<p class="vd-warn">'+str+'</p>'
  const pair = (a,b,cls='') => '<div class="vd-pair '+cls+'">'+a+b+'</div>'
  const option = (value,label,selected) => '<option value="'+esc(value)+'" '+(value===selected?'selected':'')+'>'+esc(label)+'</option>'
  const field = (title,control) => '<label class="vd-field"><span>'+title+'</span>'+control+'</label>'
  const select = (name,options,disabled=false) => '<select name="'+name+'" '+(disabled?'disabled':'')+'>'+options+'</select>'
  const input = (name,value,attrs='') => '<input name="'+name+'" value="'+esc(value)+'" '+attrs+'>'
  const under = (text,more) => '<div><dt>'+text+'</dt><dd>'+more+'</dd></div>'
  const errorBox = '<p class="vd-error" role="alert" tabindex="-1"></p>'
  let current = opts.id ? api.find(opts.id) : null
  let draft, mode, choices, matches, suggestions, autoTime, currentSlot, pending
  function close(){
    window.removeEventListener('hashchange',close)
    dialog.close()
  }
  dialog.onclose = () => {
    window.removeEventListener('hashchange',close)
    dialog.remove()
  }
  window.addEventListener('hashchange',close)
  dialog.addEventListener('click',event => {
    if(event.target!==dialog)return
    const r = dialog.getBoundingClientRect()
    if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom)close()
  })
  function frame(title,body,foot='',preserve){
    const oldScroll = preserve ? $('.vd-body')?.scrollTop : 0
    dialog.innerHTML = '<form autocomplete="off" class="vd-shell">'+
      '<div class="vd-head"><h2 id="vd-title" tabindex="-1" autofocus>'+title+'</h2>'+
      '<button type="button" class="vd-x" data-vd="close" aria-label="'+t('Close','关闭')+'">'+
      '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div>'+
      '<div class="vd-body">'+body+'</div><div class="vd-foot">'+foot+'</div></form>'
    if(!dialog.open)dialog.showModal()
    const focused = preserve && $(preserve)
    ;(focused || $('#vd-title')).focus({preventScroll:true})
    if(oldScroll)$('.vd-body').scrollTop = oldScroll
  }
  function error(message){
    const box = $('.vd-error')
    box.textContent = message
    box.focus()
    box.scrollIntoView({block:'nearest'})
  }
  function commit(result,msg,keep=false){
    if(!result.ok){error(result.error);return}
    current = result.visit || current
    if(current)api.day = current.day
    if(!keep)close()
    refresh(msg)
    if(keep)detail()
  }
  function change(action,value){
    const msg = {
      checkin:t('Guest checked in','顾客已到店'),start:t('Service started','服务已开始'),
      undoCheckin:t('Check-in undone. Visit still booked.','已撤销签到，仍保留预约。'),
      seat:t('Reassigned and started','已更换技师并开始服务'),
      finish:t('Visit completed','服务已完成'),extend:t('Finish time updated','结束时间已更新'),
      approve:t('Request approved','已确认预约'),decline:t('Request declined','已拒绝预约'),
      cancel:current.status==='block'?t('Time reopened','时段已开放'):t('Visit cancelled','预约已取消'),
      missed:t('Marked as a no-show','已标记未到店'),undoMissed:t('No-show corrected','已更正未到店记录'),
      remind:t('Reminder added to preview activity. No text sent.','提醒已记入体验版动态，未发送短信。')
    }
    commit(api.act(current.id,action,value),msg[action],action==='finish' || action==='missed')
  }
  function detail(){
    mode='detail'
    current = api.find(current.id) || current
    const v = current, s = v.status, block = v.source==='block' || s==='block'
    const inShop = v.day===today, attending = inShop && api.can('attendance')
    const hidden = api.offline, issue = api.problem(v)
    const label = block ? esc(v.title || t('Break','休息')) : client(v)
    const groupHold=v.group && s==='held'
    const tint = issue || s==='held' || s==='missed' ? ' warn' : ['waiting','started','done'].includes(s)?' good':''
    let body = '<div class="vd-row"><span class="vd-tag'+tint+'">'+statusName[s]+'</span>'+
      (block?'':note(sourceName[v.source] || ''))+
      (!techOnly && v.phone ? note('•••• '+esc(v.phone.slice(-4))) : '')+'</div>'+
      '<dl class="vd-info">'+under(api.label(v.day),range(v))+
      under(t('Technician','美甲师'),who(v.tech)+(v.requested?t(' · Requested',' · 指定'):''))+
      (block?'':under(t('Service','服务'),esc(v.title)))+
      under(minutes(v.bookedLen??v.len),block || techOnly?'':money(v))+
      (v.late ? under(t('Extra time','延长时间'),'+'+minutes(v.late)):'')+
      (s==='waiting' && v.arrived!=null ? under(t('Arrived','到店时间'),api.clock(v.arrived)):'')+'</dl>'
    if(v.group && !techOnly)body += note(groupHold
      ?t('Approval or decline applies to everyone still waiting for approval in this group.','确认或拒绝将影响此组所有待确认的顾客。')
      :t('Group appointment. Changes here apply to this guest only.','多人预约。更改仅适用于这位顾客。'))
    if(issue)body += warning(esc(issue))
    let primary='',secondary='',end=''
    if(hidden)body += warning(t('Offline · Read only','已离线 · 仅可查看'))
    else if(block && s==='block' && api.can('blocks') && (!techOnly || v.tech===api.techId)){
      primary=button(t('Remove block','移除预留'),'confirm-cancel','vd-danger')
    }else if(!block && !techOnly){
      if(s==='held' && api.can('approve')){
        primary=button(groupHold?t('Approve group','确认整组'):t('Approve','确认'),'approve','vd-primary')
        secondary+=button(groupHold?t('Decline group','拒绝整组'):t('Decline','拒绝'),'confirm-decline','vd-danger')
        if(opts.onReview)secondary+=button(t('Review request','查看预约申请'),'review','cal-review')
      }else if(attending && s==='confirmed'){
        primary=v.at+v.len<=now?button(t('Mark attended','标记已到店'),'finish','vd-primary'):
          button(t('Check in','顾客到店'),'checkin','vd-primary')
      }else if(attending && s==='waiting'){
        if(v.source!=='walk')secondary+=button(t('Undo check-in','撤销签到'),'undoCheckin')
        const team=api.options({day:today,at:now,len:v.len,serviceId:v.serviceId,extras:v.extras,ignore:v.id})
        if(team.some(p=>p.id===v.tech))primary=button(t('Start now','开始服务'),'start','vd-primary')
        else if(team.length&&!api.can('edit'))body+=note(t('Ask someone with editing access to switch technicians.','请有编辑权限的同事更换技师。'))
        else if(team.length){
          const next=team[0]
          primary=button(t('Start now with ','现在由 ')+esc(next.name)+t('',' 接待'),'seat','vd-primary')
          body+=note(t('Another technician can finish by ','其他技师可以在 ')+api.clock(now+v.len)+t('.',' 前完成。'))
        }else body+=note(t('No technician can fit the entire service right now.','目前没有足够时间完成这项服务的技师。'))
      }else if(attending && s==='started'){
        primary=button(t('Finish visit','完成服务'),'finish','vd-primary')
      }else if(s==='missed' && api.can('attendance')){
        primary=button(t('Undo no-show','撤销未到店记录'),'undoMissed','vd-primary')
      }
      if(['held','confirmed','waiting'].includes(s) && api.can('edit')){
        secondary+=button(t('Edit or move','修改或改期'),'edit')
        if(s!=='held')end+=button(t('Cancel visit','取消预约'),'confirm-cancel','vd-danger')
      }
      if(attending && s==='confirmed' && v.at<=now)end+=button(t('Mark no-show','标记未到店'),'confirm-missed','vd-danger')
      if(['confirmed','waiting','started'].includes(s) && attending && (s==='started' || v.at<=now)){
        body+='<div class="vd-row"><b>'+t('Running behind?','时间不够？')+'</b>'+
          button(t('+15 min','＋15 分钟'),'delay15','vd-alt')+button(t('+30 min','＋30 分钟'),'delay30','vd-alt')+'</div>'
      }
      if(s==='confirmed' && v.phone && api.can('approve'))secondary+=button(t('Preview reminder','预览提醒'),'remind')
      if(secondary)body+=actions(secondary)
      if(end)body+=actions(end)
      if(api.role==='desk'&&!api.personal&&!api.can('edit')&&['held','confirmed','waiting'].includes(s))body+=note(t('Shared tablet · Editing is restricted.','共用平板 · 编辑权限受限。'))
      if(s==='done' && api.can('book'))body+=rebook(v)
    }
    const back=button(t('Done','完成'),'close','cal-dismiss')
    frame(label,body,errorBox+actions(primary||back))
  }
  function confirmAction(action,value=0){
    pending = {action,value}
    const v = current, noun = client(v)
    let title, explanation, verb, danger=true
    if(action==='seat'){
      title=t('Start with ','换成 ')+who(value)+t('?',' 接待？')
      explanation=note(noun+' · '+esc(v.title))+
        note(t('Booked with ','原技师 ')+who(v.tech)+' · '+range(v))+
        note(t('Start now with ','现在由 ')+who(value)+' · '+range({...v,at:now}))+
        warning(v.requested?t('The guest requested a specific technician. Check with them before switching.','顾客指定过技师，请先确认同意更换。'):
          t('Check that the guest agrees to switch.','请先确认顾客同意更换。'))
      verb=t('Switch & start','换人并开始')
      danger=false
    }else if(action==='extend'){
      const until=v.at+v.len+value
      const collisions = api.visits(v.day).filter(x=>x.id!==v.id && x.tech===v.tech && api.active(x)
        && x.at<until && x.at+x.len>v.at+v.len)
      title=t('Extend by '+minutes(value)+'?','延长 '+minutes(value)+'？')
      explanation=note(t('New finish time','新的结束时间')+' · '+api.clock(until))
      if(collisions.length)explanation+=warning(t('Needs attention','需要处理')+' · '+
        collisions.map(x=>api.clock(x.at)+' '+(x.status==='block'?esc(x.title):client(x))).join(', ')+'. '+
        t('These times won’t move automatically.','这些预约或预留时段不会自动变更。'))
      verb=t('Extend visit','延长服务')
      danger=false
    }else if(action==='missed'){
      title=t('Mark '+noun+' as a no-show?','将 '+noun+' 标记为未到店？')
      explanation=note(t('This releases their time and records the missed visit. You can correct it from the visit.','将释放预约时段并记录未到店。你之后可以更正。'))
      verb=t('Mark no-show','标记未到店')
    }else if(v.status==='block'){
      title=t('Reopen this time?','重新开放这个时段？')
      explanation=note(who(v.tech)+' · '+api.label(v.day)+' · '+range(v))
      verb=t('Remove block','移除预留')
    }else{
      title=action==='decline'?t('Decline this request?','拒绝此申请？'):t('Cancel this visit?','取消此预约？')
      explanation=note(noun+' · '+api.label(v.day)+' · '+range(v))+
        note(t('This releases the time for other guests.','此时段将重新开放预约。'))
      if(v.group)explanation+=warning(action==='decline'
        ?t('All pending requests in this group will be declined.','将拒绝整组的待确认预约。')
        :t('Only this guest will be removed from the group.','只会取消这位顾客的预约。'))
      verb=action==='decline'?t('Decline request','拒绝申请'):t('Cancel visit','取消预约')
    }
    frame(title,explanation,errorBox+actions(button(t('Go back','返回'),'detail')+button(verb,'confirm',danger?'vd-destructive':'vd-primary')))
  }
  function serviceTotals(id,extras){
    const items = [id,...extras].map(get)
    return {
      len:items.every(i=>i?.min>0)?items.reduce((n,i)=>n+i.min,0):null,
      price:items.every(i=>i?.price!=null)?items.reduce((n,i)=>n+Math.round(i.price*100),0)/100:null,
      from:items.some(i=>i?.from)
    }
  }
  function repeatTotals(v,extras){
    const totals=serviceTotals(v.serviceId,extras)
    // A one-off duration on an untimed service is a suggestion, never a menu edit.
    if(!totals.len && extras.length===v.extras.length)totals.len=(v.bookedLen||v.len)-(v.late||0)||null
    return totals
  }
  // Suggest an exact repeat before alternatives. Never reserve a follow-up silently.
  function rebook(v){
    const s=get(v.serviceId)
    if(!s?.active)return note(t('This service is currently hidden.','该项目目前已隐藏。'))
    suggestions=[]
    const extras=v.extras.filter(id=>api.extras(s.id).some(a=>a.id===id))
    const totals=repeatTotals(v,extras)
    let list=''
    if(totals.len)for(const n of [2,3,4]){
      const day=v.day+n*7
      if(day>30)continue
      const slots=api.slots({day,len:totals.len,serviceId:s.id,extras})
      const nearest=rows=>rows.sort((a,b)=>Math.abs(a.at-v.at)-Math.abs(b.at-v.at))[0]
      const same=nearest(slots.filter(row=>row.team.some(p=>p.id===v.tech)))
      const slot=same||nearest(slots)
      if(!slot)continue
      const tech=same?v.tech:slot.team[0].id
      const i=suggestions.push({day,tech,at:slot.at})-1
      list+=button('<span>'+t(n+' weeks',n+' 周后')+' · '+api.label(day)+'</span><span>'+api.clock(slot.at)+' · '+who(tech)+' ›</span>','repeat'+i,'vd-repeat')
    }
    return '<div class="vd-section"><h3>'+t('Book again','再次预约')+'</h3>'+
      note(t('Review current prices and times before booking.','请先核对最新价格和时段。'))+
      (extras.length!==v.extras.length?warning(t('Some previous extras are no longer offered.','部分附加服务已下架。')):'')+
      list+'<div class="vd-gap">'+button(t('Choose another date','选择其他日期'),'repeat','vd-alt')+'</div></div>'
  }

  function begin(next,preset={}){
    mode=next
    const edit=mode==='edit', repeat=mode==='repeat', block=mode==='block', walk=mode==='walk'
    const base=edit||repeat ? current : null
    if(api.offline || !api.can(block?'blocks':edit?'edit':'book')){
      frame(t('View only','仅可查看'),note(api.offline?t('Offline · Changes are unavailable.','离线时无法更改。'):t('This action needs a different staff sign-in.','请使用有权限的员工账号。')),actions(button(t('Close','关闭'),'close')))
      return
    }
    const source=edit?base.source:block?'block':walk?'walk':'phone'
    const day=edit?base.day:walk?today:preset.day ?? (repeat?Math.min(30,base.day+14):api.day)
    const tech=techOnly?api.techId:(edit?base.tech:preset.tech ?? (repeat?base.tech:''))
    const serviceId=block?'':base?.serviceId || preset.serviceId || api.menu.find(s=>s.active&&s.group!=='addons')?.id || ''
    const extras=(base?.extras||[]).filter(id=>edit||api.extras(serviceId).some(a=>a.id===id))
    const totals=block?{len:30,price:null,from:false}:repeat?repeatTotals(base,extras):serviceTotals(serviceId,extras)
    const at=edit ? base.at : preset.at
    autoTime=at==null
    draft={
      ...(edit?{id:base.id}:{}),source,serviceId,extras,day,tech,at,
      ...totals,...(edit?{len:base.len,price:base.price,from:base.from}:{}),
      guest:base?.guest||'',phone:base?.phone?.slice(-4)||'',
      requested:!!(base?.requested && base.tech===tech),
      ...(block?{reason:t('Break','休息')}:{}),
    }
    editor()
  }
  function editor(preserve){
    const d=draft, block=mode==='block', walk=mode==='walk'
    const title=block?t('Block time','预留时段'):walk?t('Add walk-in','登记散客'):
      mode==='edit'?t('Edit visit','修改预约'):mode==='repeat'?t('Book again','再次预约'):t('Book by phone','电话预约')
    const services=api.menu.filter(s=>(s.active||s.id===d.serviceId)&&s.group!=='addons')
    const menu=Object.entries(rnGroups(en)).map(([key,label])=>{
      const items=services.filter(s=>s.group===key).map(s=>option(s.id,api.name(s),d.serviceId)).join('')
      return items?'<optgroup label="'+label+'">'+items+'</optgroup>':''
    }).join('')
    const len=field(t('Duration (min)','时长（分钟）'),input('len',d.len??'','required type="number" min="1" max="1440" step="1" inputmode="numeric" placeholder="'+t('Set minutes','填写时长')+'"'))
    const team=api.team.filter(p=>p.active&&(!techOnly||p.id===api.techId))
    const dates=Array.from({length:31},(_,day)=>option(day,(day===today?t('Today · ','今天 · '):'')+api.label(day),d.day)).join('')
    let body=''
    if(!current && (opts.at!=null || block) && !techOnly && api.can('blocks') && api.can('book')){
      body+='<div class="vd-actions">'+(block?button(t('Book a guest instead','改为预约顾客'),'phone','vd-alt'):
        button(t('Block time instead','改为预留时段'),'block','vd-alt'))+'</div>'
    }
    if(block){
      body+=field(t('Reason','用途'),input('reason',d.reason,'required maxlength="45"'))+len
    }else{
      const optional=walk||mode==='edit'
      body+='<div>'+pair(
        field(t('Guest name','顾客姓名'),input('guest',d.guest,(optional?'':'required ')+'maxlength="40" placeholder="'+(optional?t('Optional','选填'):'Chloe')+'"')),
        field(t('Phone · last 4','电话末四位'),input('phone',d.phone,(optional?'':'required ')+'type="text" minlength="4" maxlength="4" pattern="[0-9]{4}" inputmode="numeric" placeholder="'+(optional?t('Optional','选填'):'0142')+'"')))+
        '<div class="vd-matches"></div><small class="vd-muted">'+t('Use sample details only. Try Chloe · 0142.','仅填写示例资料，如 Chloe · 0142。')+'</small></div>'
      if(!services.length){
        frame(title,body+warning(t('Add a service in Manage salon to take bookings.','请先到管理门店中添加服务。')),actions(button(t('Close','关闭'),'close')))
        return
      }
      body+='<div>'+field(t('Service','服务项目'),select('serviceId',menu))+
        api.menu.filter(s=>s.group==='addons' && (d.extras.includes(s.id)||api.extras(d.serviceId).some(x=>x.id===s.id))).map(s=>
          '<label class="vd-check"><input type="checkbox" name="extra" value="'+esc(s.id)+'" '+(d.extras.includes(s.id)?'checked':'')+'>'+
          esc(api.name(s))+'<small>+'+minutes(s.min)+' · '+money(s)+'</small></label>').join('')+'</div>'
      const price=field(t('Quote (CAD)','价格（加元）'),input('price',d.price??'','required type="number" min="0" max="99999.99" step=".01" inputmode="decimal" placeholder="'+t('Set price','填写价格')+'"'))
      const item=get(d.serviceId)
      body+='<div>'+pair(len,price)+
        ((!item?.min||item.price==null)?note(t('Enter the agreed time and price for this visit only.','填写本次预约商定的时长及价格。')):'')+'</div>'
    }
    body+=field(t('Technician','美甲师'),select('tech',
      (!techOnly?option('',block?t('Choose technician','选择美甲师'):t('Any available','任意有空的美甲师'),d.tech):'')+
      team.map(p=>option(p.id,p.name,d.tech)).join(''),techOnly))
    if(!block){
      body+='<label class="vd-check" style="margin-top:0" '+(!d.tech?'hidden':'')+'><input name="requested" type="checkbox" '+(d.requested?'checked':'')+'>'+t('Guest requested this technician','顾客指定这位美甲师')+'</label>'
    }
    body+=(walk?field(t('Start today','今天开始时间'),select('at','')):
      pair(field(t('Date','日期'),select('day',dates)),field(t('Start time','开始时间'),select('at','')),'vd-date'))
    body+='<div class="vd-hints"></div>'
    if(mode==='edit'&&current.group)body+=note(t('Editing only this member of the group.','仅修改本人的预约。'))
    const verb=block?t('Block time','预留时段'):mode==='edit'?t('Save changes','保存修改'):walk?t('Add walk-in','登记散客'):t('Book visit','确认预约')
    frame(title,body,'<div class="vd-summary" role="status"></div>'+errorBox+
      actions(button(current?t('Back','返回'):t('Cancel','取消'),current?'detail':'close')+
        '<button type="submit" class="vd-primary" disabled>'+verb+'</button>'),preserve)
    updateTimes()
  }
  function lookup(){
    const search=draft.guest.toLowerCase().trim(), digits=draft.phone
    matches=(search.length || digits.length>1) ? api.clients().filter(p=>
      (!search || p.guest?.toLowerCase().includes(search))&&(!digits || p.phone?.endsWith(digits)))
      .filter(p=>p.guest!==draft.guest||p.phone!==draft.phone).slice(0,3) : []
    $('.vd-matches').innerHTML=matches.map((p,i)=>button(esc(p.guest)+(p.phone?' <span>•••• '+esc(p.phone.slice(-4))+'</span>':''),'match'+i)).join('')
  }
  function updateTimes(){
    const d=draft, block=mode==='block', walk=mode==='walk'
    const q={day:d.day,len:d.len,serviceId:d.serviceId,extras:d.extras,ignore:d.id,tech:d.tech||undefined}
    const teamRequired=block&&!d.tech
    const enough=Number.isInteger(d.len) && d.len>0 && d.len<=1440 && !teamRequired
    choices=enough?api.slots(q):[]
    if(enough && d.at!=null && !autoTime && !choices.some(row=>row.at===d.at) &&
        (d.day!==today || d.at>=now || (mode==='edit' && current.day===today && d.at===current.at))){
      const eligible=api.options({...q,at:d.at})
      if(eligible.length)choices=[...choices,{at:d.at,team:eligible}].sort((a,b)=>a.at-b.at)
    }
    if(autoTime)d.at=choices[0]?.at
    currentSlot=choices.find(row=>row.at===d.at)
    const timeLabel=at=>d.day===today&&at===now?t('Now','现在'):api.clock(at)
    const times=$('[name=at]')
    times.innerHTML=(currentSlot?'':'<option value="" disabled selected>'+(d.at==null?'—':timeLabel(d.at))+'</option>')+
      choices.map(slot=>option(slot.at,timeLabel(slot.at),d.at)).join('')
    times.disabled=!choices.length
    const canSave=currentSlot && (block || d.price!=null)
    $('[type=submit]').disabled=!canSave
    const total=block?'':money(d)
    let hint='',summary=''
    if(currentSlot){
      const tech=currentSlot.team[0].id
      summary='<div><b>'+range(d)+'</b><small>'+who(tech)+' · '+minutes(d.len)+'</small></div><strong>'+total+'</strong>'
      if(walk && d.at>now)hint=note(t('Expected wait · ','预计等待 ')+minutes(d.at-now)+t('. They’ll appear in Waiting.','，将显示在等候名单中。'))
      if(mode==='edit' && (d.at!==current.at||d.day!==current.day||d.tech!==current.tech||d.len!==current.len||d.price!==current.price)){
        hint+=note(t('Original','原预约')+' · '+api.label(current.day)+' · '+range(current)+' · '+who(current.tech)+' · '+money(current))
      }
      if(!block&&d.price==null)hint+=warning(t('Enter a quote for this visit.','请输入此预约的价格。'))
    }else if(!enough){
      summary=note(teamRequired?t('Choose a technician.','请选择美甲师。'):t('Enter a duration to see openings.','填写时长后查看可约时间。'))
    }else{
      const closed=!api.hours(d.day)
      summary=note(closed?t('Closed on this day','当天休息'):choices.length?t('That time no longer fits.','此时段已无法安排。'):t('No opening fits this visit.','暂无适合的空档。'))
      const next=choices.find(c=>c.at>=d.at)||choices.at(-1)
      if(next)hint+=button(t('Use ','改为 ')+timeLabel(next.at),'time'+next.at,'vd-alt')
      if(d.tech&&!block&&api.slots({...q,tech:undefined}).length)hint+=button(t('Try any technician','查看其他技师'),'any','vd-alt')
    }
    $('.vd-summary').innerHTML=summary
    $('.vd-hints').innerHTML=hint
  }
  function save(){
    const d=draft
    if(!currentSlot)return
    if(mode==='block'&&!d.reason.trim())return error(t('Enter a reason.','请填写用途。'))
    if(mode==='phone'||mode==='repeat'){
      if(!d.guest.trim())return error(t('Enter a guest name.','请填写顾客姓名。'))
      if(!/^[0-9]{4}$/.test(d.phone))return error(t('Use the last four digits of a sample number.','请填写示例号码末四位。'))
    }
    const payload={...d,tech:currentSlot.team[0].id,guest:d.guest.trim()}
    if(mode==='walk')Object.assign(payload,{status:'waiting',arrived:now})
    const message=mode==='block'?t('Time blocked','已预留时段'):
      mode==='edit'?t('Visit updated','预约已更新'):mode==='walk'?t('Walk-in added','已登记散客'):t('Visit booked','已预约')
    commit(api.save(payload),message+' · '+api.label(d.day)+' · '+api.clock(d.at)+' · '+(api.team.find(p=>p.id===payload.tech)?.name||''))
  }
  dialog.oninput = e=>{
    const f=e.target
    if(!f.matches('input') || f.type==='checkbox')return
    if(f.name==='phone')f.value=f.value.replace(/\D/g,'').slice(0,4)
    if(['guest','phone','reason'].includes(f.name)){
      draft[f.name]=f.value
      if(f.name!=='reason')lookup()
    }else if(f.name==='len' || f.name==='price'){
      draft[f.name]=f.value===''?null:Number(f.value)
      if(f.name==='price')draft.from=false
      updateTimes()
    }
    $('.vd-error').textContent=''
  }
  dialog.onchange = e=>{
    const f=e.target, d=draft
    switch(f.name){
      case 'serviceId':
        d.serviceId=f.value
        d.extras=[]
        Object.assign(d,serviceTotals(d.serviceId,d.extras))
        editor('[name=serviceId]')
        break
      case 'extra':{
        const extra=get(f.value)
        d.extras=[...dialog.querySelectorAll('[name=extra]:checked')].map(el=>el.value)
        const delta=f.checked?1:-1
        if(d.len!=null)d.len=Math.max(1,d.len+delta*extra.min)
        if(d.price!=null)d.price=Math.max(0,Math.round(100*(d.price+delta*extra.price))/100)
        d.from=serviceTotals(d.serviceId,d.extras).from
        editor('[name=extra][value="'+extra.id+'"]')
        break
      }
      case 'requested':d.requested=f.checked;break
      case 'tech':
        d.tech=f.value
        d.requested=false
        if($('[name=requested]')){
          $('[name=requested]').checked=false
          $('[name=requested]').closest('label').hidden=!d.tech
        }
        updateTimes()
        break
      case 'day':d.day=Number(f.value);updateTimes();break
      case 'at':d.at=Number(f.value);autoTime=false;updateTimes();break
    }
    $('.vd-error').textContent=''
  }
  dialog.onsubmit = e=>{
    e.preventDefault()
    if($('[type=submit]') && !$('[type=submit]').disabled)save()
  }
  dialog.onclick = e=>{
    const action=e.target.closest('button')?.dataset.vd
    if(!action)return
    const n=Number(action.match(/\d+$/)?.[0])
    if(action.startsWith('match')){
      const p=matches[n]
      draft.guest=$('[name=guest]').value=p.guest
      draft.phone=$('[name=phone]').value=p.phone.slice(-4)
      $('.vd-matches').innerHTML=''
      $('[name=serviceId]').focus()
    }else if(action.startsWith('confirm-'))confirmAction(action.slice(8))
    else if(action.startsWith('delay'))confirmAction('extend',n)
    else if(action.startsWith('repeat'))begin('repeat',suggestions[n] || {})
    else if(action.startsWith('time')){
      draft.at=n
      autoTime=false
      updateTimes()
      $('[name=at]').focus()
    }else switch(action){
      case 'close':close();break
      case 'seat':{
        const option=api.options({day:today,at:now,len:current.len,serviceId:current.serviceId,extras:current.extras,ignore:current.id})[0]
        if(!option)return error(t('Check the latest times.','请查看最新时段。'))
        confirmAction('seat',option.id)
        break
      }
      case 'review':close();opts.onReview(current.id);break
      case 'detail':detail();break
      case 'edit':begin('edit');break
      case 'phone':case 'block':begin(action,draft);break
      case 'any':draft.tech='';draft.requested=false;editor('[name=tech]');break
      case 'confirm':change(pending.action,pending.value);break
      default:change(action)
    }
  }
  if(opts.id && !current){
    frame(t('Visit unavailable','无法查看预约'),note(t('Check the calendar for changes.','请在日历中查看更新。')),actions(button(t('Close','关闭'),'close')))
  }else if(current && opts.mode!=='edit')detail()
  else begin(opts.mode || 'phone',opts)
}
