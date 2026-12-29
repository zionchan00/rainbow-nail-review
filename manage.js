function manageSalon(host,role,en,shared,resume){
  // The public preview illustrates a personal staff session without signing anyone in.
  const personal=role==='desk'&&location.hash.split('/')[3]==='personal'
  const canEdit=role==='owner'||personal
  const ctx=salonData.access(en,canEdit,shared)
  const {t,services,team}=ctx
  const tab=location.hash.split('/')[2]==='services'?'services':'team'
  const tabs={team:t('Team & shifts','团队与班次'),services:t('Services & prices','服务与价格')}
  const title=t('Manage salon','管理门店')
  const root=document.createElement('section')
  root.className='manage s-workspace mg-'+tab
  root.lang=en?'en':'zh-Hans'
  root.setAttribute('aria-label',title)
  host.replaceChildren(root)
  root.innerHTML=`
    <div class="mg-top">
      <a href="#${role}">‹ ${t('Calendar','日历')}</a>
      <span>${t('Markham · Preview','万锦店 · 体验版')}</span><b>${title}</b>
    </div>
    <div class="mg-layout">
      <div class="mg-side">
        <h1>${title}</h1>
        <nav aria-label="${title}">${Object.entries(tabs).map(([key,label])=>`
          <a href="#${role}/manage/${key}${personal?'/personal':''}" ${tab===key?'aria-current="page"':''}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="${key==='team'?'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM17 4a4 4 0 0 1 0 7.5M18 15a4 4 0 0 1 4 4v2':'M4 4h16v16H4zM8 9h8M8 14h5'}"/></svg>${label}
          </a>`).join('')}</nav>
        <div class="mg-summary"></div>
      </div>
      <div class="mg-content">
        ${role!=='desk'?'':`<div class="mg-note mg-read">
          <span>${personal?t('Front desk · Personal sign-in demo','前台 · 模拟个人登录'):t('Shared tablet · View only','共用平板 · 仅可查看')}</span>
          <a href="#desk/manage/${tab}${personal?'':'/personal'}">${personal?t('Back to shared tablet','返回共用平板'):t('Try personal admin mode','体验个人管理模式')} ›</a>
        </div>`}
        <div class="mg-page"></div>
        ${canEdit?`<div class="mg-bottom"><small>${t('Edits stay in this browser. Sample appointments keep their original prices and times.','更改仅保存在此浏览器。已有演示预约保留原价和时间。')}</small>
          <button type="button" class="mg-plain" data-restore>${t('Restore sample data','恢复示例数据')}</button></div>
        <dialog aria-labelledby="restore-title"><h2 id="restore-title">${t('Restore sample data?','恢复示例数据？')}</h2>
          <p>${t('This clears your team, shift and service edits in this browser. Your feedback and display settings will stay.','清除此浏览器内的人员、班次和服务更改。保留反馈与显示设置。')}</p>
          <div class="mg-head"><button type="button" class="mg-secondary" data-keep>${t('Keep edits','保留更改')}</button><button type="button" class="mg-primary" data-confirm>${t('Restore','恢复')}</button></div>
        </dialog>`:''}
      </div>
    </div>
    <div class="mg-toast" role="status"></div>`
  function summary(){
    const scheduled=team.filter(p=>p.active&&p.shifts[0]).length
    const present=team.filter(rnHere).length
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
  if(canEdit){
    const dialog=root.querySelector('dialog')
    root.querySelector('[data-restore]').onclick=()=>dialog.showModal()
    root.querySelector('[data-keep]').onclick=()=>dialog.close()
    root.querySelector('[data-confirm]').onclick=()=>{
      const result=ctx.reset()
      dialog.close()
      if(!result.ok)return ctx.notify(result.error)
      shared.walkIn=null
      shared.status='held'
      shared.go(role,'manage/'+tab+(personal?'/personal':''))
    }
  }
  const render=tab==='services'?manageServices:manageTeam
  const state=render(root.querySelector('.mg-page'),ctx,resume?.[tab])
  return ()=>({[tab]:state?.()})
}
