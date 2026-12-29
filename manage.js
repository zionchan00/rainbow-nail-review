function manageSalon(host,role,en,shared,resume){
  // Session switching is deliberately labelled as simulated in the public preview.
  const [,,page,session]=location.hash.split('/')
  if(role==='desk'&&['personal','tablet'].includes(session))shared.personal=session==='personal'
  const api=rnBook(role,en,shared)
  const owner=api.can('admin')
  const personal=role==='desk'&&api.personal
  const scopes={team:'team',absence:'team',services:'services',hours:'hours',access:'admin'}
  const tab=Object.hasOwn(scopes,page)&&(owner||page!=='access')?page:'team'
  const canEdit=!api.offline&&api.can(scopes[tab])
  const ctx=salonData.access(en,canEdit,shared,role)
  const {t,services,team}=ctx
  const tabs={team:t('Team & shifts','团队与班次'),services:t('Services & prices','服务与价格'),hours:t('Business hours','营业时间')}
  if(owner)tabs.access=t('Access & alerts','权限与通知')
  const icons={
    team:'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM17 4a4 4 0 0 1 0 7.5M18 15a4 4 0 0 1 4 4v2',
    services:'M4 4h16v16H4zM8 9h8M8 14h5',
    hours:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
    access:'M12 2 4 5v7q0 6 8 10 8-4 8-10V5L12 2ZM8.5 12l2.5 2.5 4.5-5'
  }
  const link=key=>'#'+role+'/manage/'+key+(personal?'/personal':'')
  Object.assign(ctx,{api,role,link,calendar:day=>{api.day=day;shared.go(role,'normal')}})
  const title=t('Manage salon','管理门店')
  const root=document.createElement('section')
  root.className='manage s-workspace mg-'+tab
  root.lang=en?'en':'zh-Hans'
  root.setAttribute('aria-label',title)
  host.replaceChildren(root)
  const restore=owner&&!api.offline
  const remote=typeof rnShared!=='undefined'
  const persistence=remote?t('This demo shares changes with connected devices.','此体验版会与连接的设备同步更改。'):t('Preview changes stay in this browser.','更改仅保存在此浏览器。')
  const scope=remote?t('across the shared demo','整个共用体验版'):t('in this browser','此浏览器')
  root.innerHTML=`
    <div class="mg-top">
      <a href="#${role}">‹ ${t('Calendar','日历')}</a>
      <span>${t('Markham · Preview','万锦店 · 体验版')}</span><b>${title}</b>
    </div>
    <div class="mg-layout">
      <div class="mg-side">
        <h1>${title}</h1>
        <nav aria-label="${title}">${Object.entries(tabs).map(([key,label])=>`
          <a href="${link(key)}" ${(tab==='absence'?'team':tab)===key?'aria-current="page"':''}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="${icons[key]}"/></svg>${label}
          </a>`).join('')}</nav>
        <div class="mg-summary"></div>
      </div>
      <div class="mg-content">
        ${role!=='desk'?'':`<div class="mg-note mg-read">
          <span>${personal?t('Front desk · Personal sign-in demo','前台 · 模拟个人登录'):t('Shared tablet','共用平板')}${!canEdit&&!api.offline?t(' · View only',' · 仅可查看'):''}</span>
          <a href="#desk/manage/${tab}/${personal?'tablet':'personal'}">${personal?t('Back to shared tablet','返回共用平板'):t('Try personal admin mode','体验个人管理模式')} ›</a>
        </div>`}
        ${api.offline?`<p class="mg-note mg-read">${t('Offline · Reconnect to edit salon settings.','离线 · 恢复连接后才可更改门店设置。')}</p>`:''}
        <div class="mg-page"></div>
        ${restore?`<div class="mg-bottom"><small>${persistence} ${t('Existing appointments keep their agreed price and duration.','已有预约保留原价和时长。')}</small>
          <button type="button" class="mg-plain" data-restore>${t('Restore sample data','恢复示例数据')}</button></div>
        <dialog aria-labelledby="restore-title"><h2 id="restore-title">${t('Restore sample data?','恢复示例数据？')}</h2>
          <p>${t(`This clears changes to appointments, staff, hours, services and settings ${scope}. Your feedback and display settings will stay.`,`清除${scope}内的演示预约、员工、营业时间、服务和门店设置更改。保留反馈与显示设置。`)}</p>
          <div class="mg-head"><button type="button" class="mg-secondary" data-keep>${t('Keep edits','保留更改')}</button><button type="button" class="mg-primary" data-confirm>${t('Restore','恢复')}</button></div>
        </dialog>`:''}
      </div>
    </div>
    <div class="mg-toast" role="status"></div>`
  function summary(){
    const scheduled=team.filter(p=>p.active&&api.shift(p.id,0)).length
    const present=team.filter(p=>api.here(p.id)).length
    const listed=services.filter(s=>s.active&&s.group!=='addons').length
    root.querySelector('.mg-summary').innerHTML=`<span>${t(`${present} here · ${scheduled} scheduled today`,`${present} 人在店 · 今天 ${scheduled} 人排班`)}</span>
      <span>${t(`${listed} listed services`,`${listed} 项服务`)}</span>`
  }
  summary()
  let timeout
  ctx.notify=text=>{
    summary()
    const toast=root.querySelector('.mg-toast')
    toast.textContent=text
    clearTimeout(timeout)
    timeout=setTimeout(()=>toast.textContent='',3400)
  }
  if(restore){
    const dialog=root.querySelector('dialog')
    root.querySelector('[data-restore]').onclick=()=>dialog.showModal()
    root.querySelector('[data-keep]').onclick=()=>dialog.close()
    root.querySelector('[data-confirm]').onclick=()=>{
      const result=ctx.reset()
      dialog.close()
      if(!result.ok)return ctx.notify(result.error)
      shared.receipt=null
      api.day=0
      shared.go(role,'manage/'+tab)
    }
  }
  const render={team:manageTeam,services:manageServices,hours:manageHours,absence:manageAbsence,access:manageAccess}[tab]
  const state=render(root.querySelector('.mg-page'),ctx,resume?.[tab])
  return ()=>({[tab]:state?.()})
}
