function startPreview(){
  const $=id=>document.getElementById(id)
  const icons={
    customer:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM8 3v4m8-4v4M3 10h18M9 15l2 2 4-4',
    owner:'M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 13v7h14v-7M10 20v-4h4v4',
    desk:'M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM2 8h20M9 8v10M15 8v10M8 21h8',
    tech:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0',
    reset:'M3 11a9 9 0 1 1 2 7M3 5v6h6',
    menu:'M3 5h18M3 12h18M3 19h18',
    close:'M5 5l14 14M19 5 5 19',
    guide:'M20 5.6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3l3 3 3-3h3a2 2 0 0 0 2-2ZM8 9h8m-8 4h5',
    next:'m9 6 6 6-6 6',
    theme:'M21 13a9 9 0 1 1-10-10 8 8 0 0 0 10 10Z',
    zoom:'M3 20 9 4l6 16M5 16h8M16 9h6m-3-3v6',
    globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z'
  }
  const icon=id=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[id]}"/></svg>`
  const doc=document.documentElement
  const saved=key=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}}
  const previous=saved('rainbow-review-v2')
  const prefs=saved('rn-preview-display')
  const initial=new URLSearchParams(location.search)
  let en=(initial.get('lang')||prefs.lang||previous.language)==='en'
  let zoom=prefs.large??previous.large??false
  const t=(english,chinese)=>en?english:chinese
  const lang=()=>en?'en':'zh'
  const theme=()=>doc.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')
  if(prefs.theme==='dark'||prefs.theme==='light')doc.dataset.theme=prefs.theme
  let role,scene,snapshot,ownerBeforePrices
  const shared={status:'held',go}
  const roles={customer:['Customer','顾客'],owner:['Owner','店主'],desk:['Front desk','前台'],tech:['Technician','美甲师']}
  const titles={customer:['Book your visit','预约美甲'],owner:['Your salon today','今日店务'],desk:['Front desk calendar','前台日历'],tech:['Your shift','我的班次']}
  const common={loading:['Loading','加载中'],empty:['No requests','没有待处理的申请'],offline:['Offline','网络中断']}
  const choices={
    customer:{
      normal:['First visit','首次预约'],return:['Returning guest','熟客再约'],pair:['Two pedicures by 4 pm','双人修脚，下午四点前结束'],
      menu:['Services & prices','服务与价格'],...common,empty:['Fully booked today','今天已约满'],
      code:['Verify a number','验证手机号'],taken:['Time just taken','时段刚被订走'],unknown:['Connection lost on submit','提交后断网'],
      already:['Already booked','已有预约'],only:['Call to book','需致电预约'],held:['Waiting for approval','等待确认'],
      confirmed:['Confirmed visit','已确认的预约'],move:['Reschedule','更改预约时间'],cancel:['Late cancellation','临时取消'],
      receipt:['Chloe’s request','Chloe 的申请']
    },
    owner:{normal:['Today’s requests','今天的申请'],menu:['Services & prices','服务与价格'],walk:['Fit a walk-in','接待散客'],close:['Close the day','收工核对'],shift:['Shift change','调整班次'],...common},
    desk:{normal:['Day calendar','日历'],listen:['Voice commands','语音指令'],undo:['Undo approval','撤回确认'],locked:['Locked screen','锁屏'],...common},
    tech:{normal:['My schedule','我的日程'],...common,empty:['No visits today','今天没有预约']}
  }
  const suggestions={customer:['menu','return','pair','move','taken','receipt'],owner:['menu','walk','shift','close','normal'],desk:[],tech:['offline','empty','normal']}
  const help={
    menu:['Compare prices per guest. Open Details to see what’s included. The salon can confirm timing by phone for services without a duration.','这里显示每人价格。点击详情查看服务内容。未列时长的项目，请致电门店确认。'],
    customer:['Try the 10:45 am manicure to follow Chloe’s request from booking to approval.','选择上午 10:45 的普通修手，跟着 Chloe 体验预约和店主审批。'],
    owner:['Check who’s free, review a request or see which walk-ins will fit between visits.','看谁有空、处理申请，或找出能接待散客的技师。'],
    tech:['Check your next confirmed visit and see how much time you can take for a break.','查看下一位已确认的客人，试试能休息多久。'],
    return:['Chloe’s number is already verified. Pick a time and confirm in two taps.','Chloe 已验证手机号。选好时间后，再点一下就能确认。'],
    pair:['Two friends want to finish by 4 pm. Only times with two free technicians are shown.','两位朋友想在下午四点前结束。只显示两位技师能同时开始的时段。'],
    move:['Compare another time. Your current appointment stays in place until you confirm.','试试换个时间。确认之前，原来的预约会一直保留。'],
    shift:['Try a different start time for Anna and see which appointments can stay in place.','调整 Anna 的上班时间，看看哪些预约能保持不变。'],
    close:['Mark only missed visits, then review the exceptions before saving.','只需标记未到的客人，保存前再核对一次。'],
    receipt:['Review the same 10:45 am request from the owner or front desk view.','切换到店主或前台，处理同一笔 10:45 的申请。'],
    walk:['Choose a service to see who can finish it before their next booking.','选择项目，看哪位技师能在下一笔预约前完成。'],
    taken:['Compare nearby times or change technicians to keep the original start.','看看相近的时段，或换位技师保留原来的时间。'],
    offline:['This example simulates a connection problem. You can reconnect when ready.','这里模拟网络中断。可以试试重新连接。'],
    other:['Try the next step, or pick a different scenario to start again.','尝试下一步，或选择其他情景重新开始。']
  }
  function persist(){
    try{localStorage.setItem('rn-preview-display',JSON.stringify({lang:lang(),large:zoom,theme:doc.dataset.theme}))}catch{}
  }
  function settings(){
    doc.style.fontSize=zoom?'125%':'100%'
    doc.dataset.large=zoom
    $('zoom').innerHTML=icon('zoom')+(zoom?t('Standard text','标准字'):t('Large text','大字版'))
    $('theme').innerHTML=icon('theme')+(theme()==='dark'?t('Light mode','浅色模式'):t('Dark mode','深色模式'))
  }
  function draw(resume){
    const desk=role==='desk'
    doc.lang=en?'en':'zh-Hans'
    doc.dataset.role=role
    document.title=t(...titles[role])+' · Rainbow Nail '+t('Preview','体验版')
    $('title').textContent=t(...titles[role])
    document.querySelector('.logo').href='index.html?lang='+lang()
    $('lang').innerHTML=icon('globe')+t('中文','English')
    $('lang').lang=en?'zh-Hans':'en'
    $('guide').textContent=t('Walkthrough & feedback','讲解与反馈')
    $('feedback').innerHTML=icon('guide')+$('guide').textContent
    $('more').textContent=t('Walkthrough & feedback','讲解与反馈')+' ↗'
    for(const id of ['guide','more','feedback'])$(id).href='practice.html?v=menu1&lang='+lang()
    $('menu-title').textContent=t('Preview settings','体验版设置')
    $('menu').innerHTML=`<span>${t('Menu','菜单')}</span>`+icon('menu')
    $('menu').setAttribute('aria-label',t('Menu','菜单'))
    $('close').innerHTML=icon('close')
    $('close').setAttribute('aria-label',t('Close','关闭'))
    $('privacy').textContent=t('Sample visits only. Nothing is booked, called or sent. The walkthrough saves feedback in this browser.','所有预约均为演示，不会真的预约、拨号或发短信。讲解页的反馈保存在当前浏览器中。')
    $('footnote').textContent=t('Markham · Demo only. No real bookings, calls or texts.','万锦店 · 仅供体验，不会真的预约、打电话或发短信。')
    $('roles').setAttribute('aria-label',t('Choose a role','选择身份'))
    $('roles').innerHTML=Object.entries(roles).map(([id,name])=>`<a data-role="${id}" href="#${id}" ${role===id?'aria-current="page"':''}>${icon(id)}<span>${t(...name)}</span></a>`).join('')
    $('case-label').textContent=t('Demo','演示')
    $('case').setAttribute('aria-label',t('Try a scenario','选择演示情景'))
    $('case').innerHTML=Object.entries(choices[role]).map(([id,name])=>`<option value="${id}" ${id===scene?'selected':''}>${t(...name)}</option>`).join('')
    const reset=t('Reset demo','重置演示')
    $('reset').innerHTML=icon('reset')
    $('reset').title=reset
    $('reset').setAttribute('aria-label',reset)
    $('notice').textContent=t('No real bookings, calls or texts.','不会真的预约、打电话或发短信。')
    $('prompt').textContent=desk?'':t(...(help[scene==='normal'?role:scene]||help.other))
    const more=[...suggestions[role].filter(x=>x!==scene),...(!suggestions[role].includes('normal')&&scene!=='normal'?['normal']:[])]
    $('shortcuts').innerHTML=`<h2>${t('Try another scenario','试试其他情景')}</h2>`+more.slice(0,4).map(id=>`<a href="#${role}/${id}">${t(...choices[role][id])}${icon('next')}</a>`).join('')
    settings()
    const host=$('screen')
    host.setAttribute('aria-label',t(...titles[role]))
    host.onclick=host.onchange=host.onsubmit=host.oninput=null
    host.replaceChildren()
    if(role==='customer')snapshot=customerStudy(host,scene,scene==='menu'?'menu':'direct',true,en,shared,resume)
    else if(role==='owner'&&scene==='menu')snapshot=customerStudy(host,scene,'reference',false,en,shared,resume)
    else if(role==='owner'&&scene==='shift')snapshot=shiftStudy(host,en,resume)
    else snapshot=staffStudy(host,role,scene,en,shared,resume)
  }
  function route(){
    let [r,s]=location.hash.slice(1).split('/')
    if(role==='owner'&&scene==='normal'&&r==='owner'&&s==='menu')ownerBeforePrices=snapshot?.()
    const restoreOwner=role==='owner'&&scene==='menu'&&r==='owner'&&(!s||s==='normal')
    role=Object.hasOwn(roles,r)?r:'customer'
    scene=Object.hasOwn(choices[role],s)?s:'normal'
    draw(restoreOwner?ownerBeforePrices:undefined)
    if(role!=='owner'||scene!=='menu')ownerBeforePrices=undefined
    window.scrollTo(0,0)
  }
  function go(r,s='normal'){
    const hash='#'+r+(s==='normal'?'':'/'+s)
    if(location.hash===hash)route()
    else location.hash=hash
  }
  $('case').onchange=e=>go(role,e.target.value)
  $('roles').onclick=e=>{
    const link=e.target.closest('a')
    if(!link||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    e.preventDefault()
    go(link.dataset.role)
  }
  $('reset').onclick=()=>{shared.status='held';ownerBeforePrices=undefined;route();$('reset').focus({preventScroll:true})}
  $('lang').onclick=()=>{
    const state=snapshot?.()
    const scroll=$('screen').querySelector('.cal-scroll')
    const position=scroll&&[scroll.scrollLeft,scroll.scrollTop]
    const wide=!!$('screen').querySelector('.cal-wide')
    en=!en
    const url=new URL(location.href)
    url.searchParams.set('lang',lang())
    history.replaceState(null,'',url)
    persist()
    draw(state)
    if(wide)$('screen').querySelector('.cal-expand')?.click()
    if(position)$('screen').querySelector('.cal-scroll')?.scrollTo(...position)
    if($('screen').querySelector('[data-s=unlock]'))$('case').value='locked'
    $('lang').focus({preventScroll:true})
  }
  $('screen').addEventListener('click',e=>{
    const a=e.target.closest('button')?.dataset.s
    if(!a||role!=='desk')return
    if(a==='lock')$('case').value='locked'
    if(a==='unlock'){
      if(scene==='locked'){history.replaceState(null,'','#desk');route()}
      else $('case').value=scene
    }
    if(a==='home'&&['offline','loading'].includes(scene))go('desk')
    if(a==='lock'||a==='unlock'||a==='home'||a.startsWith('service')||a.startsWith('book'))window.scrollTo(0,0)
  },true)
  const dialog=$('settings')
  $('menu').onclick=()=>{dialog.showModal();$('menu').setAttribute('aria-expanded','true')}
  dialog.onclose=()=>$('menu').setAttribute('aria-expanded','false')
  dialog.onclick=e=>{
    const b=dialog.getBoundingClientRect()
    if(e.target===dialog&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))dialog.close()
  }
  $('close').onclick=()=>dialog.close()
  $('zoom').onclick=()=>{zoom=!zoom;settings();persist()}
  $('theme').onclick=()=>{doc.dataset.theme=theme()==='dark'?'light':'dark';settings();persist()}
  window.addEventListener('hashchange',route)
  route()
}
startPreview()
