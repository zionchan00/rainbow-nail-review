function ownerTodayLink(en) {
  return '<a class="s-today" href="#owner">‹ '+(en?'Back to today':'返回今天')+'</a>'
}

function staffStudy(host,role,scene,en=false,shared,resume) {
  const desk=role==='desk',owner=role==='owner',tech=role==='tech'
  const t=(a,b)=>en?a:b, esc=rnEscape
  const root=document.createElement('div')
  root.className='salon'
  root.lang=en?'en':'zh-Hans'
  host.replaceChildren(root)
  const api=rnBook(role,en,shared)
  const now=api.now, clock=n=>api.clock(n)
  const stamp=d=>d===0?t('Today','今天'):d===1?t('Tomorrow','明天'):api.label(d)
  const dateLabel=d=>(d<2?stamp(d)+' · ':'')+api.label(d)
  const person=id=>api.team.find(x=>x.id===id)
  const name=id=>esc(person(id)?.name||'–')
  const range=v=>clock(v.at)+' – '+clock(v.at+v.len)
  const guest=v=>v.source==='block'?v.title:v.guest||t('Walk-in','散客')
  const visitor=v=>esc(tech?guest(v).split(' ')[0]:guest(v))
  const byTime=(a,b)=>a.day-b.day||a.at-b.at
  const labels={held:t('Held','待确认'),confirmed:t('Confirmed','已确认'),waiting:t('Waiting','已到店'),started:t('In service','服务中'),done:t('Finished','已完成'),missed:t('No-show','未到'),block:t('Blocked','已预留'),declined:t('Declined','已拒绝'),cancelled:t('Cancelled','已取消')}
  const icons={
    back:'m15 6-6 6 6 6',next:'m9 6 6 6-6 6',plus:'M5 12h14M12 5v14',
    walk:'M17 21v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 10h6m-3-3v6',
    block:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M6 6l12 12',
    bell:'M5 11V9a7 7 0 0 1 14 0v2c0 3 2 5 2 6H3c0-1 2-3 2-6ZM10 21h4',
    expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
    reduce:'M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5',
    calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 10h18M8 3v4m8-4v4M9 10v11m6-11v11',
    list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11'
  }
  const icon=k=>`<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${icons[k]}"/></svg>`
  const btn=(text,action,cls='',attr='')=>`<button type="button" class="${cls}" data-s="${esc(action)}" ${attr}>${text}</button>`
  const labelled=text=>`aria-label="${esc(text)}" title="${esc(text)}"`
  const note=msg=>`<p class="day-caption">${msg}</p>`
  const tag=msg=>`<div class="s-label">${msg}</div>`
  const title=msg=>`<h2 class="s-title">${msg}</h2>`
  const quiet=msg=>`<div class="s-quiet">${msg}</div>`
  const actions=content=>`<div class="s-actions">${content}</div>`
  const entry=v=>`data-id="${esc(v.id)}"`
  const offline=()=>api.offline||scene==='offline'
  const can=key=>!offline()&&api.can(key)
  const initial=resume?.role===role&&resume.scene===scene?resume:{}
  let view=initial.view||scene,voice=initial.voice||(['listen','undo'].includes(scene)?scene:'')
  let mode=initial.mode||(owner&&shared.ownerView)||'calendar'
  let panel=initial.panel||'',prompt=initial.prompt||'',requestId=initial.requestId||shared.reviewId||'',receipt=initial.receipt||''
  shared.reviewId=null
  let pos=initial.pos||{x:0,y:0,wide:false},dockY=initial.dockY||0
  let all=[],visits=[],lanes=[],requests=[],waiting=[],issues=[],hours,day,from,to,noticeTimer
  function readDay(){
    if(tech&&!person(api.techId)?.active)shared.tech=api.team.find(p=>p.active)?.id
    day=api.day
    hours=api.hours(day)
    all=api.all().sort(byTime)
    visits=all.filter(v=>v.day===day&&api.active(v))
    requests=scene==='empty'?[]:all.filter(v=>v.status==='held')
    waiting=all.filter(v=>v.day===0&&v.status==='waiting').sort((a,b)=>(a.arrived??now)-(b.arrived??now)||a.at-b.at)
    issues=all.filter(v=>api.active(v)&&v.status!=='done'&&v.status!=='block'&&api.problem(v))
    const bounds=visits.flatMap(v=>[v.at,v.at+v.len])
    if(hours) bounds.push(hours.start,hours.end)
    from=bounds.length?Math.floor(Math.min(...bounds)/60)*60:600
    to=bounds.length?Math.ceil(Math.max(...bounds)/60)*60:1140
    lanes=api.team.map(p=>{
      const shift=api.shift(p.id,day)
      const list=visits.filter(v=>v.tech===p.id)
      const absent=!shift||(!day&&shift.start<=now&&shift.end>now&&!api.here(p.id))
      return {...p,shift,list,absent}
    }).filter(p=>p.active&&p.shift||p.list.length)
    if(!requests.some(v=>v.id===requestId)){requestId=requests[0]?.id||'';prompt=''}
    if(!panel)panel=requests.length?'requests':issues.length?'issues':waiting.length?'waiting':'requests'
  }
  function dates(){
    const days=Array.from({length:31},(_,d)=>`<option value="${d}" ${day===d?'selected':''}>${dateLabel(d)}</option>`)
    return `<div class="day-dates">
      ${btn(icon('back'),'prev','',labelled(t('Previous day','前一天'))+(day?'':' disabled'))}
      <select class="day-pick" aria-label="${t('Calendar date','日历日期')}">${days.join('')}</select>
      ${btn(icon('next'),'next','',labelled(t('Next day','后一天'))+(day===30?' disabled':''))}
    </div>`
  }
  function top(){
    const heading=desk?t('Front desk','前台'):t('Markham','万锦店')
    const present=api.team.filter(p=>api.here(p.id)).length
    const status=offline()?t('Offline · View only','离线 · 仅供查看'):t(`${present} here now`,`${present} 人在店`)
    const latest=api.log[0]
    const dot=latest&&latest.id!==shared.seen?'<i></i>':''
    return `<div class="s-head"><div>${title(heading)}<span class="s-note">${status}</span></div>
      <div class="s-utilities">
      ${btn(icon('bell')+dot,'log','day-bell',labelled(t('Notifications','通知')))}
      ${owner?btn(t('Prices','价目表'),'menu','s-prices'):''}
      ${desk?btn(t('Lock','锁屏'),'lock','',labelled(t('Lock screen','锁屏'))):''}
      ${offline()?'':btn(t('Manage','管理'),'manage','s-manage')}
      <div class="s-clock">${clock(now)}</div></div></div>`
  }
  function toolbar(){
    const buttons=(can('book')?btn(icon('plus')+t('Phone booking','电话预约'),'phone','s-main')+btn(icon('walk')+t('Walk-in','散客'),'walk'):'')+
      (can('blocks')?btn(icon('block')+t('Block time','预留时段'),'block'):'')
    return `<div class="day-toolbar">${dates()}${buttons?'<div class="day-actions">'+buttons+'</div>':''}</div>`
  }
  function viewSwitch(){
    return `<div class="s-view-bar"><div class="s-view-switch" role="group" aria-label="${t('Schedule view','日程视图')}">
      ${btn(icon('calendar')+t('Calendar','日历'),'calendar','',`aria-pressed="${mode==='calendar'}"`)}
      ${btn(icon('list')+t('List','列表'),'list','',`aria-pressed="${mode==='list'}"`)}
    </div></div>`
  }
  const requestCount=()=>new Set(requests.map(v=>v.group||v.id)).size
  function jumps(){
    const n=requestCount()
    const held=n?btn(t(n===1?'1 request':n+' requests',n+' 笔待确认'),'requests','s-request-link'):''
    const here=waiting.length?btn(t(waiting.length+' waiting',waiting.length+' 人等候'),'waiting'):''
    const warn=issues.length?btn(t(issues.length+' at risk',issues.length+' 笔冲突'),'issues','day-risk'):''
    return `<div class="day-jumps">${held+here+warn}</div>`
  }
  const short=n=>clock(n).replace(/:00\b/,'').replace(/\s*([ap])m/i,'$1')
  const hh=n=>clock(n).replace(/\s*[ap]m/i,'')
  const y=m=>`calc(var(--hr) * ${(m-from)/60})`
  // Build a set of non-overlapping columns for each continuous cluster.
  // A late finish should never cover up the next appointment's button.
  function events(p){
    let html='',cluster=[],ends=[]
    function flush(){
      cluster.forEach(({visit,column})=>{html+=event(visit,p,column,ends.length)})
      cluster=[];ends=[]
    }
    for(const visit of p.list){
      if(!visit.len)continue
      if(ends.length&&ends.every(end=>end<=visit.at))flush()
      const free=ends.findIndex(end=>end<=visit.at)
      const column=free<0?ends.length:free
      ends[column]=visit.at+visit.len
      cluster.push({visit,column})
    }
    flush()
    return html
  }
  function event(v,p,column,columns){
    const hold=v.status==='held',block=v.status==='block'
    const color=hold?'hold':block?4:({'mani':0,'pedi':1,'shellac-mani':2,'acrylic-refill':3,'acrylic-full':5})[v.serviceId]??2
    const danger=issues.some(x=>x.id===v.id)
    const state=labels[v.status]
    const time=range(v)
    const blurb=esc([guest(v),!block&&v.title,p.name,time,state,danger&&api.problem(v)].filter(Boolean).join(' · '))
    const marker=danger?'! ':v.status==='done'?'✓ ':v.status==='started'?'▶ ':v.status==='waiting'?'◷ ':''
    const sub=v.status==='confirmed'||block?'':` · ${state}`
    const width=100/columns
    const position=columns>1?`left:calc(${column*width}% + 1px);width:calc(${width}% - 2px)`:''
    const detail=en?v.title.replace(/^Regular manicure$/,'Manicure').replace(/^Regular pedicure$/,'Pedicure').replace(/^Shellac manicure$/,'Shellac'):v.title
    return `<button type="button" class="cal-event shade-${color} ${v.len<20?'short':''} ${v.status==='done'?'finished':''} ${v.status==='waiting'?'waiting':''} ${danger?'risk':''}" style="top:${y(v.at)};height:calc(var(--hr) * ${v.len/60} - 2px);${position}" aria-label="${blurb}" title="${blurb}" data-visit="${esc(guest(v))}" data-who="${esc(p.name)}" data-hold="${hold}" data-s="detail" ${entry(v)}>
      <b>${marker}${visitor(v)}</b>${v.len>=20?`<span>${hh(v.at)}${sub}</span>`:''}${v.len>=30&&!block?`<span>${esc(detail)}</span>`:''}</button>`
  }
  function calendar(){
    const line=day===0&&now>=from&&now<to
    const scale=Array.from({length:(to-from)/30},(_,i)=>`<span style="top:${y(from+i*30)}">${i%2?hh(from+i*30):clock(from+i*30)}</span>`).join('')
    const head=lanes.map((p,i)=>{
      const hours=!p.shift||p.absent?t('Away','未到店'):short(p.shift.start)+'–'+short(p.shift.end)
      const title=esc(p.name+' · '+hours)
      return `<div role="columnheader" title="${title}"><i class="shade-${[2,0,1,3,5][i%5]}">${esc([...p.name][0])}</i><span>${esc(p.name)}</span><small>${hours}</small></div>`
    }).join('')
    const shade=(a,b)=>a<b?`<div class="cal-off" style="top:${y(a)};height:calc(var(--hr) * ${(b-a)/60})"></div>`:''
    const cols=lanes.map(p=>{
      const closed=p.absent?shade(from,to):shade(from,p.shift.start)+shade(p.shift.end,to)
      const add=can('book')&&!p.absent
      return `<div role="cell" class="cal-lane${add?'':' closed'}" data-tech="${esc(p.id)}" ${add?'tabindex="0"':''} aria-label="${esc(p.name)}${add?t(' · Press Enter to book',' · 按回车键预约'):''}">${closed}${events(p)}</div>`
    }).join('')
    const expand=t('Expand calendar','展开日历')
    const corner=day===0?t('Mon<br>Dec 7','周一<br>12/7'):api.label(day).replace(', ','<br>')
    const schedule=!lanes.length?emptyDay():`<div class="cal-scroll" tabindex="0" role="region" aria-label="${t('Daily schedule, scroll for later times and more team members','全店日程，上下滑动看时段，左右滑动看技师')}">
      <div role="table" class="cal-grid" style="--columns:${lanes.length}" aria-label="${dateLabel(day)}">
        <div role="row" class="cal-head"><div role="columnheader" class="cal-corner">${corner}</div>${head}</div>
        <div role="row" class="cal-body" style="height:${y(to)}">
          <div role="rowheader" class="cal-axis">${scale}${line?`<b style="top:${y(now)}">${hh(now)}</b>`:''}</div>
          ${cols}${line?`<div class="cal-line" style="top:${y(now)}"></div>`:''}
        </div>
      </div></div>`
    return `<section class="cal" aria-label="${owner?t('Owner calendar','店主日历'):t('Front desk calendar','前台日历')}">
      <div class="cal-bar">${viewSwitch()}
        ${lanes.length?`<select class="cal-staff" aria-label="${t('Jump to technician','跳到美甲师')}"><option value="">${t(`Team (${lanes.length})`,`技师（${lanes.length}）`)}</option>${lanes.map((p,i)=>`<option value="${i}">${esc(p.name)}</option>`).join('')}</select>`:''}
        ${btn(day? t('Today','今天'):t('Now','现在'),'now','cal-now')}
        ${btn(icon('expand'),'expand','cal-expand',labelled(expand)+' aria-pressed="false"')}
      </div>${jumps()}${schedule}
      ${lanes.length&&can('book')?`<p class="day-tip">${t('Tap a gap to book or an appointment to manage it.','轻点空白时段预约，轻点已有预约查看或更改。')}</p>`:''}
    </section>`
  }
  function emptyDay(){
    return `<div class="day-empty"><b>${hours?t('No technicians on shift','今天没有技师排班'):t('Salon closed','门店休息')}</b>${dateLabel(day)}</div>`
  }
  function board(){
    const rows=lanes.map(p=>{
      const upcoming=p.list.filter(v=>day||v.at+v.len>now)
      const active=day?null:upcoming.find(v=>v.at<=now)
      const next=upcoming.find(v=>day||v.at>now)
      const end=next?.at??p.shift?.end
      const state=p.absent?t('Away','不在店'):day?clock(p.shift.start)+' – '+clock(p.shift.end):p.shift.start>now?t('From ','上班 ')+clock(p.shift.start):
        p.shift.end<=now?t('Off','已下班'):active?visitor(active)+' · '+clock(active.at+active.len):t(`${end-now} min free`,`空闲 ${end-now} 分钟`)
      const after=next?hh(next.at)+' · '+visitor(next):t('No more visits','无后续预约')
      return btn(`<b>${esc(p.name)}</b><span class="${!day&&!active&&!p.absent&&api.here(p.id)?'s-free':''}">${state}</span><span class="${next?.status==='held'?'s-flag':''}">${after}</span>`,'jump','s-row',`data-index="${lanes.indexOf(p)}"`)
    })
    return `<section class="s-list"><div class="cal-bar">${viewSwitch()}${day?btn(t('Today','今天'),'now'):''}</div>${jumps()}
      <div class="s-board"><div class="s-row s-label"><span>${t('Team','技师')}</span><span>${day?t('Shift','班次'):t('Now','现在')}</span><span>${t('Next','下一位')}</span></div>${rows.join('')||emptyDay()}</div></section>`
  }
  function voiceBox(v){
    if(!desk||!v||prompt||!can('approve')) return ''
    if(!voice)return btn(t('Try voice commands','体验语音指令'),'listen','s-flat')
    if(voice==='undo')return `<div class="s-voice s-pause">${tag(t('Readback complete','已复述预约'))}
      <strong>${t('Approving in 5s','5 秒后确认')}</strong><div>${stamp(v.day)} · ${clock(v.at)} · ${visitor(v)}</div>
      ${btn(t('Undo approval','撤回确认'),'stop','s-main')}${btn(t('Simulate 5s passing','模拟 5 秒后'),'approve','s-flat',entry(v))}</div>`
    if(voice==='listen')return `<div class="s-voice">${tag(t('Voice rehearsal','模拟语音'))}<strong>${t('Listening…','正在听…')}</strong>
      <div>${t('Say “Approve visit”, “Call guest” or “Decline visit”.','可以说“确认预约”、“联系客人”或“拒绝预约”。')}</div>
      ${btn(t('Simulate “Approve visit”','模拟说“确认预约”'),'heard')}${btn(t('Simulate unclear reply','模拟没听清'),'unsure','s-flat')}</div>`
    return `<div class="s-voice">${tag(t('Voice rehearsal','模拟语音'))}<strong>${voice==='unsure'?t('Still waiting','仍待确认'):t('Ready','已就绪')}</strong>
      <div>${voice==='unsure'?t('Unclear reply. Use the buttons above.','模拟没听清，请用上方按钮。'):t('No microphone needed.','无需打开麦克风。')}</div>
      ${btn(t('Try listening','模拟接收语音指令'),'listen')}</div>`
  }
  const guestLink=(v,subtitle)=>btn(`<span><b>${visitor(v)}</b><small>${subtitle}</small></span>${icon('next')}`,'detail','day-guest',entry(v))
  function requestsView(){
    const v=requests.find(x=>x.id===requestId)
    if(!v)return note(t('No requests waiting.','暂无待确认的预约。'))
    const party=v.group?requests.filter(x=>x.group===v.group):[v]
    const names=party.map(x=>name(x.tech)).join(', ')
    const alert=api.problem(v)
    const start=!v.day&&v.at>=now?t(`Starts in ${v.at-now} min`,`${v.at-now} 分钟后开始`):dateLabel(v.day)
    const call=btn(t('Call','打电话'),'call')
    const cancel=btn(t('Go back','返回'),'cancel')
    const confirm=btn(t('Approve','确认'),'approve','s-main',entry(v))
    const row=actions(confirm+call+btn(t('Decline','拒绝'),'decline','s-red'))
    let footer=row
    if(prompt==='decline')footer=`<p class="s-cue">${t('Decline this request and release the reserved time?','拒绝这笔申请并释放预约时间吗？')}</p>`+actions(cancel+btn(t('Yes, decline','确定拒绝'),'release','s-red',entry(v)))
    if(prompt==='call')footer=note(t('Preview only. Their time stays held while you call.','仅供演示。通话时保留此时段。'))+actions(cancel+btn(t('Simulate call','模拟拨号'),'called','s-main'))
    if(prompt==='called'||prompt==='undo')footer=note(prompt==='called'?t('Call simulated. No number dialled.','仅模拟通话，未实际拨号。'):t('Approval stopped. Time still held.','已撤回确认，时段仍保留。'))+row
    const n=party.length
    const amount=party.reduce((sum,x)=>sum+Math.round(x.price*100),0)/100
    const price=party.some(x=>x.price==null)?'':` · ${party.some(x=>x.from)?t('From ','起价 '):''}${rnCash(amount)}`
    const groups=new Set([v.group||v.id])
    const others=requests.filter(x=>{
      const id=x.group||x.id
      if(groups.has(id))return false
      groups.add(id)
      return true
    })
    const next=others.map(x=>btn(`<span><b>${visitor(x)}</b> · ${stamp(x.day)} · ${clock(x.at)}<small>${esc(x.title)} · ${name(x.tech)}</small></span>${icon('next')}`,'review','day-guest',entry(x))).join('')
    return `<div class="s-panel s-hold">
      ${tag(t('Request','待确认')+' · '+start)}
      <button type="button" data-s="detail" ${entry(v)} class="day-open-request">
        <span class="s-big">${range(v)}</span><b>${visitor(v)} · ${esc(v.title)}${price}</b>
        <span class="s-meta">${stamp(v.day)} · ${t(n===1?'1 guest':n+' guests',n+' 人')} · ${names}${v.phone?' · •••• '+esc(v.phone.slice(-4)):''}</span>
      </button>
      ${alert?`<p class="day-risk">${esc(alert)}</p>`:''}
      ${can('approve')?footer:''}</div>${voiceBox(v)}${next}`
  }
  function queueView(limit=waiting.length){
    // Recompute after each choice. Two simultaneous suggestions must not promise one person twice.
    const suggested=new Set()
    return waiting.slice(0,limit).map(v=>{
      const elapsed=Math.max(0,now-(v.arrived??now))
      const candidates=api.options({day:0,at:now,len:v.len,serviceId:v.serviceId,extras:v.extras,ignore:v.id})
        .filter(p=>!suggested.has(p.id)&&api.here(p.id))
      const best=candidates.find(p=>p.id===v.tech)||candidates[0]
      const swap=best&&best.id!==v.tech
      const ready=best&&can('attendance')&&(!swap||can('edit'))
      if(best)suggested.add(best.id)
      const wait=t(elapsed?`${elapsed} min waiting`:'Just arrived',elapsed?`等候 ${elapsed} 分钟`:'刚到店')
      const when=`${clock(v.at)} · ${name(v.tech)}${v.requested?t(' (requested)','（指定）'):''} · ${esc(v.title)}`
      const msg=best?t(`${esc(best.name)} can start now · finish ${clock(now+v.len)}`,`${esc(best.name)} 现在可接待 · ${clock(now+v.len)} 完成`)
        :t('No earlier opening right now.','目前没有更早时段。')
      // Count only newly released time, on the same grid customers can actually book.
      const at=Math.ceil(Math.max(v.at,swap?now:now+v.len)/15)*15
      const len=v.at+v.len-at
      const opens=ready&&len>0&&api.options({...v,at,len,ignore:v.id}).length
        ?'<small>'+t(`Frees ${name(v.tech)} at ${clock(at)} for ${len} min`,`${name(v.tech)} 可在 ${clock(at)} 空出 ${len} 分钟`)+'</small>':''
      const seat=ready?btn(swap?t('Switch & start','换人并开始'):t('Start now','立即开始'),'seat','',entry(v)+` data-tech="${esc(best.id)}"`):''
      return `<div class="day-queue-item">${guestLink(v,wait+'<br>'+when)}
        <div class="day-recommend"><span>${msg}${opens}</span>${seat}</div></div>`
    }).join('')
  }
  function coverage(){
    return issues.map(v=>{
      const match=(v.day||v.at>=now)&&api.options({day:v.day,at:v.at,len:v.len,serviceId:v.serviceId,extras:v.extras,ignore:v.id}).find(p=>p.id!==v.tech)
      const hint=match?t(`${esc(match.name)} is available then`,`${esc(match.name)} 此时有空`):v.status==='started'?t('Check the next visit','查看下一笔预约'):t('Review other times','查看其他时段')
      return guestLink(v,`${stamp(v.day)} · ${clock(v.at)} · ${name(v.tech)}<br><span class="day-risk">${esc(api.problem(v))}</span><br>${hint}`)
    }).join('')
  }
  function dock(){
    const prev=receipt&&api.find(receipt)
    const status=prev?`<div class="s-panel s-ok"><b>${visitor(prev)} · ${labels[prev.status]}</b>${prev.source==='online'?btn(t('See guest status →','查看顾客端状态 →'),'receipt','s-flat',entry(prev)):''}</div>`:''
    const options=[
      ['requests',t('Requests','待确认'),requestCount()],
      ['waiting',t('Waiting','等候'),waiting.length],
      ['issues',t('At risk','需处理'),issues.length]
    ]
    const tabs=options.map(([key,label,count])=>btn(`${label} ${count}`,key,'',`aria-pressed="${key===panel}"`+(key==='issues'&&count?' data-warn':''))).join('')
    const arrivals=can('attendance')?btn(t('Check in guest','客人签到'),'arrivals','day-arrivals'):''
    const earlier=panel==='requests'&&waiting.length?'<div class="day-dock-title"><h3>'+t('Waiting now','正在等候')+'</h3>'+btn(t('View all','全部'),'waiting','s-flat')+'</div>'+queueView(1):''
    const lists=panel==='waiting'?(queueView()||note(t('Checked-in guests appear here until their service starts.','已签到的客人在开始服务前会显示于此。'))):
      panel==='issues'?(coverage()||note(t('No uncovered visits.','暂无接待冲突。'))):requestsView()
    const tasks=offline()?'':`<nav class="s-owner-tasks" aria-label="${t('Salon tasks','店务')}">
      <a href="#${role}/manage/team">${t('Team & shifts','团队与班次')} ${icon('next')}</a>
      <a href="#${role}/manage/absence">${t('Time off','请假')} ${icon('next')}</a>
      ${owner?`<a href="#owner/close">${t('Close the day','收工核对')} ${icon('next')}</a>`:''}
      ${desk?`<a href="#desk/manage/team/${api.personal?'tablet':'personal'}">${api.personal?t('Back to shared tablet','返回共用平板'):t('Try personal admin mode','体验个人管理模式')} ${icon('next')}</a>`:''}
    </nav>`
    return `<aside class="s-dock" tabindex="-1" aria-label="${t('Front desk activity','前台动态')}">
      ${offline()?`<div class="s-panel s-hold"><b>${t('Offline · Read only','离线 · 仅可查看')}</b>${note(t('Times may have changed. Check with the desk.','预约可能已变更，请与前台核对。'))}${scene==='offline'?btn(t('Simulate reconnect','模拟重新连接'),'home'):''}</div>`:''}
      <div class="day-tabs">${tabs}</div>${lists}${earlier}${arrivals}${status}${tasks}
    </aside>`
  }
  function row(v,allow=true){
    return btn(`<span class="day-time">${clock(v.at)}</span><span class="day-what"><b>${visitor(v)}</b>${v.source!=='block'?`<small>${esc(v.title)}${tech?'':' · '+name(v.tech)}</small>`:''}</span>
      <span class="day-chip">${labels[v.status]}</span>`,'detail','',entry(v)+(allow?'':' disabled'))
  }
  function techView(){
    const p=person(api.techId)
    const shift=p&&api.shift(p.id,day)
    const list=scene==='empty'?[]:visits.filter(v=>v.tech===p?.id)
    const next=list.find(v=>(day||v.at+v.len>now)&&!['done','held','block'].includes(v.status))
    const team=api.team.filter(x=>x.active).map(x=>`<option value="${esc(x.id)}" ${p?.id===x.id?'selected':''}>${esc(x.name)}</option>`).join('')
    const picker=`<label class="day-tech-picker">${t('Preview as','模拟技师')}<select class="day-as">${team}</select></label>`
    const label=next&&!day&&next.at<=now?t('Now','当前预约'):t('Next confirmed','下一位')
    return `${picker}${dates()}<p class="day-status">${offline()?t('Offline · View only','离线 · 仅供查看'):shift?clock(shift.start)+' – '+clock(shift.end):t('Off shift','休息')}</p>
      ${next?`<div class="s-panel s-ok">${tag(label)}<div class="s-hero">${visitor(next)}</div><b>${range(next)}</b><p>${esc(next.title)}</p></div>`:''}
      ${list.length?`<div class="day-agenda">${list.map(v=>row(v,v.source==='block'&&can('blocks'))).join('')}</div>`:note(t('No visits booked','没有预约'))}
      ${shift&&can('blocks')?btn(t('Block a break','预留休息时段'),'block','s-main'):''}
      ${scene==='offline'?btn(t('Simulate reconnect','模拟重新连接'),'home','s-main'):''}`
  }
  function closeDay(){
    const entries=all.filter(v=>v.day===0&&['missed','done','confirmed','started','waiting'].includes(v.status))
    const count=s=>entries.filter(v=>v.status===s).length
    const missed=count('missed'),done=count('done')
    const due=entries.filter(v=>v.at+v.len<=now&&!['done','missed'].includes(v.status))
    const other=entries.filter(v=>!due.includes(v))
    return `${ownerTodayLink(en)}${title(t('Close the day','收工核对'))}
      <p class="day-status">${api.label(0)} · ${clock(now)}</p>
      <div class="s-panel s-ok"><b>${t(`${done} finished · ${missed} missed`,`已完成 ${done} 笔 · 未到 ${missed} 笔`)}</b>
        ${note(t(`${requests.length} requests waiting · ${due.length} ended visits to review`,`${requests.length} 笔待确认 · ${due.length} 笔待核对`))}</div>
      ${note(t('Open a visit to finish it, mark a no-show or correct attendance.','打开预约以确认完成、标记未到或更正到店情况。'))}
      <div class="day-agenda">${due.map(v=>row(v)).join('')}
        <h3 class="s-sub">${t('Other visits','其他预约')}</h3>${other.map(v=>row(v)).join('')}</div>`
  }
  const q=selector=>root.querySelector(selector)
  function message(text){
    if(!text)return
    const toast=q('.day-flash')
    toast.textContent=text
    clearTimeout(noticeTimer)
    noticeTimer=setTimeout(()=>toast.textContent='',4500)
  }
  function showDialog(heading,body){
    const box=q('.cal-dialog')
    box.innerHTML=`<h2 id="day-dialog-title">${heading}</h2>${body}${btn(t('Close','关闭'),'dismiss','cal-dismiss')}`
    box.showModal()
    return box
  }
  function activity(){
    const events=api.log
    shared.seen=events[0]?.id
    q('.day-bell i')?.remove()
    const rows=events.map(e=>{
      const details=[api.label(e.day),...e.channels].join(' · ')
      const label=`<span>${esc(e.text)}<small>${esc(details)}</small></span>`
      return e.visitId&&api.find(e.visitId)?btn(label+icon('next'),'detail','',`data-id="${esc(e.visitId)}"`):`<div class="day-history">${label}</div>`
    }).join('')
    const notice=t('Sample book activity. Texts and technician alerts are previews only.','体验版操作记录。短信与技师通知仅供预览。')
    showDialog(t('Notifications','通知'),note(notice)+`<div class="day-log">${rows||note(t('No activity yet.','暂无动态。'))}</div>`)
  }
  function arrivals(){
    const list=all.filter(v=>!v.day&&v.status==='confirmed').sort((a,b)=>Math.abs(a.at-now)-Math.abs(b.at-now))
    const box=showDialog(t('Check in guest','客人签到'),note(t('Today’s confirmed visits. Pick the guest who arrived.','今天已确认的预约。请选择已到店的客人。'))+
      `<input class="day-search" type="search" placeholder="${t('Name or last 4 digits','姓名或号码后四位')}" aria-label="${t('Search today’s bookings','搜索今日预约')}"><div class="day-log"></div>`)
    const input=box.querySelector('input')
    input.oninput=()=>{
      const find=input.value.toLowerCase().trim()
      const rows=list.filter(v=>[v.guest,v.phone,person(v.tech)?.name].join(' ').toLowerCase().includes(find)).map(v=>
        btn(`<span><b>${visitor(v)}</b> · ${clock(v.at)}<small>${name(v.tech)} · ${esc(v.title)}${v.phone?' · •••• '+esc(v.phone.slice(-4)):''}</small></span><span class="day-chip">${t('Check in','签到')}</span>`,'checkin','',entry(v)))
      box.querySelector('.day-log').innerHTML=rows.join('')||note(t('No matching arrivals.','找不到相应预约。'))
    }
    input.oninput()
    input.focus()
  }
  function seat(v,id){
    const body=`<p><b>${visitor(v)}</b> · ${esc(v.title)}</p>
      <p>${name(v.tech)} · ${range(v)}</p>
      <p>${t('New time','新时段')} · ${name(id)} · ${clock(now)} – ${clock(now+v.len)}</p>`+
      note(v.requested?t('Confirm the guest agrees to change their requested technician.','客人指定过技师，请先确认同意换人。'):t('Confirm the guest agrees to the switch before starting.','请先确认客人同意更换技师。'))+
      btn(t('Switch & start','换人并开始'),'confirm-seat','s-main',entry(v)+` data-tech="${esc(id)}"`)
    showDialog(t('Start with ','现在由 ')+name(id)+t('?',' 接待？'),body)
  }
  function openVisit(opts){
    const v=opts.id&&api.find(opts.id)
    if(offline()){
      if(v)showDialog(visitor(v),`<p>${api.label(v.day)} · ${range(v)}</p><p>${esc(v.title)} · ${name(v.tech)}</p><p>${labels[v.status]}</p>`+note(t('Offline · View only','离线 · 仅供查看')))
      return
    }
    const onReview=id=>{requestId=id;prompt='';jumpPanel('requests')}
    showVisit(api,{...opts,onReview},msg=>{
      const last=api.find(api.log[0]?.visitId)
      if(api.day!==day)pos={x:0,y:0,wide:pos.wide}
      if(last?.status==='waiting') {panel='waiting';pos.wide=false;dockY=0}
      if(last?.late&&api.problem(last)){panel='issues';pos.wide=false;dockY=0}
      if(last?.source==='online'&&['confirmed','declined'].includes(last.status))receipt=last.id
      render()
      message(msg)
      if(last?.day===day&&api.active(last)&&!last.late&&mode==='calendar'&&q('.cal-scroll')){
        const target=Array.from(root.querySelectorAll('.cal-event')).find(el=>el.dataset.id===last.id)
        if(target){
          const scroll=q('.cal-scroll')
          const y=target.offsetTop
          const x=target.parentElement.offsetLeft
          if(y<scroll.scrollTop||y+target.offsetHeight>scroll.scrollTop+scroll.clientHeight-85)scroll.scrollTop=Math.max(0,y-45)
          if(x<scroll.scrollLeft+65||x+target.offsetWidth>scroll.scrollLeft+scroll.clientWidth)scroll.scrollLeft=Math.max(0,x-90)
        }
      }
    })
  }
  function change(id,action,value){
    const res=api.act(id,action,value)
    if(!res.ok)return message(res.error)
    if(action==='approve'||action==='decline'){
      receipt=id;prompt='';voice='';panel=''
    }
    if(action==='seat'||action==='checkin'){
      api.day=0;panel='waiting';dockY=0;pos.wide=false
    }
    render()
    const info=action==='checkin'?t('Checked in','已到店'):action==='seat'?t('Service started','已开始服务'):labels[res.visit.status]
    message(res.visit.guest+' · '+info)
  }
  function expand(wide){
    const button=q('.cal-expand')
    if(!button)return
    pos.wide=wide
    q('.s-workspace').classList.toggle('cal-wide',wide)
    button.setAttribute('aria-pressed',String(wide))
    button.title=wide?t('Show request panel','显示预约面板'):t('Expand calendar','展开日历')
    button.setAttribute('aria-label',button.title)
    button.innerHTML=icon(wide?'reduce':'expand')
  }
  function jumpPanel(key){
    panel=key
    pos.wide=false
    dockY=0
    render()
    const elm=q('.s-dock')
    const target=key==='requests'&&q('[data-s=approve]')||elm
    target.focus({preventScroll:true})
    elm.scrollIntoView({block:'nearest'})
  }
  function jumpTech(id){
    const column=Array.from(root.querySelectorAll('.cal-lane')).find(el=>el.dataset.tech===id)
    if(!column)return
    const scroll=q('.cal-scroll')
    scroll.scrollLeft=column.offsetLeft-q('.cal-axis').offsetWidth
    const index=lanes.findIndex(p=>p.id===id)
    q('.cal-head .highlight')?.classList.remove('highlight')
    root.querySelectorAll('.cal-head>div')[index+1]?.classList.add('highlight')
    pos.highlight=id
  }
  function setDay(value){
    api.day=value
    pos={wide:pos.wide,x:0,y:0}
    dockY=0
    render()
  }
  function render(){
    readDay()
    const regular=!tech&&!['locked','loading','close'].includes(view)
    let body
    if(view==='locked')body=quiet(title(t('Front desk · Locked','前台 · 已锁屏'))+note(t('Unlock to see details.','解锁后查看详情。'))+btn(t('Simulate PIN unlock','模拟输入密码解锁'),'unlock','s-main'))
    else if(view==='loading')body=quiet(title(t('Updating today…','正在更新今日日程…'))+'<div class="s-skeleton"></div>'+btn(t('Simulate update','模拟更新完成'),'home'))
    else if(tech)body=techView()
    else if(view==='close')body=closeDay()
    else body=top()+toolbar()+`<div class="s-split">${mode==='list'?board():calendar()}${dock()}</div>`
    root.innerHTML=`<div class="s-layout ${regular?'s-workspace day-book':''} s-${role} ${offline()?'read-only':''}" tabindex="-1">
      ${body}<dialog class="cal-dialog day-dialog" aria-labelledby="day-dialog-title"></dialog><div class="day-flash" role="status"></div></div>`
    const scroll=q('.cal-scroll'),side=q('.s-dock')
    expand(pos.wide)
    if(scroll){
      if(pos.highlight)jumpTech(pos.highlight)
      scroll.scrollTo(pos.x,pos.y)
      scroll.onscroll=()=>{if(scroll.isConnected){pos.x=scroll.scrollLeft;pos.y=scroll.scrollTop}}
    }
    if(side){
      side.scrollTop=dockY
      side.onscroll=()=>{if(side.isConnected)dockY=side.scrollTop}
    }
  }
  root.onchange=e=>{
    const el=e.target
    if(el.matches('.day-pick'))setDay(Number(el.value))
    if(el.matches('.day-as')){shared.tech=el.value;render()}
    if(el.matches('.cal-staff')&&el.value!==''){jumpTech(lanes[Number(el.value)].id);el.value=''}
  }
  root.onkeydown=e=>{
    if(!['Enter',' '].includes(e.key)||!e.target.matches('.cal-lane:not(.closed)'))return
    e.preventDefault()
    openVisit({mode:'phone',day,tech:e.target.dataset.tech})
  }
  root.onclick=e=>{
    const target=e.target
    if(target.matches('.cal-lane:not(.closed)')&&can('book')){
      const bounds=target.getBoundingClientRect()
      const time=from+Math.floor((e.clientY-bounds.top)*(to-from)/bounds.height/15)*15
      const at=!day&&time<now?now:time
      const id=target.dataset.tech
      if(!day&&time+15<=now)return message(t('That time has passed. Pick a later opening.','此时间已过，请选择稍后的空档。'))
      return openVisit({mode:'phone',day,tech:id,at})
    }
    const button=target.closest('button[data-s]')
    if(!button)return
    const {s,id,tech:worker,index}=button.dataset
    const dialog=q('dialog')
    if(dialog?.open)dialog.close()
    switch(s){
      case 'dismiss':return
      case 'phone':return openVisit({mode:'phone',day})
      case 'walk':return openVisit({mode:'walk',day:0})
      case 'block':return openVisit({mode:'block',day,tech:tech?api.techId:undefined})
      case 'detail':return openVisit({id})
      case 'arrivals':return arrivals()
      case 'log':return activity()
      case 'checkin':return change(id,'checkin')
      case 'seat':{
        const v=api.find(id)
        if(worker!==v.tech)return seat(v,worker)
        return change(id,'seat',worker)
      }
      case 'confirm-seat':return change(id,'seat',worker)
      case 'prev':return setDay(day-1)
      case 'next':return setDay(day+1)
      case 'now':{
        if(day)setDay(0)
        const scroll=q('.cal-scroll'),line=q('.cal-line')
        if(scroll&&line)scroll.scrollTop=Math.max(0,line.offsetTop-140)
        return
      }
      case 'calendar':case 'list':mode=s;if(owner)shared.ownerView=s;break
      case 'jump':{
        const target=lanes[Number(index)].id
        mode='calendar';if(owner)shared.ownerView=mode;render();jumpTech(target);return
      }
      case 'expand':return expand(!pos.wide)
      case 'review':requestId=id;prompt='';return jumpPanel('requests')
      case 'requests':case 'issues':case 'waiting':return jumpPanel(s)
      case 'approve':return change(id,'approve')
      case 'release':return change(id,'decline')
      case 'decline':case 'call':case 'called':prompt=s;break
      case 'cancel':prompt='';break
      case 'menu':return shared.go(role,'menu')
      case 'manage':return shared.go(role,'manage')
      case 'receipt':shared.receipt=id;return shared.go('customer','receipt')
      case 'listen':voice='listen';break
      case 'heard':voice='undo';break
      case 'unsure':voice='unsure';break
      case 'stop':prompt='undo';voice='';break
      case 'lock':view='locked';break
      case 'unlock':case 'home':view='normal';return shared.go(role,'normal')
      default:return
    }
    render()
  }
  render()
  if(scene==='walk'&&!initial.scene&&can('book'))openVisit({mode:'walk',day:0})
  return ()=>({role,scene,view,mode,panel,prompt,requestId,receipt,pos,dockY,voice})
}

function shiftStudy(host, en=false, resume){
  const t=(english,chinese)=>en ? english : chinese;
  const root=document.createElement('section');
  root.className='shift-study';
  root.lang=t('en','zh-Hans');
  root.setAttribute('aria-label',t('Shift planner','临时调班'));
  host.replaceChildren(root);
  const field=(name,label,choices,initial)=>{
    const selected=choices.some(([v])=>v===resume?.[name]) ? resume[name] : initial;
    const options=choices.map(([v,text])=>`<option value="${v}"${v===selected?' selected':''}>${text}</option>`);
    return `<label>${label}<select name="${name}">${options.join('')}</select></label>`;
  };
  root.innerHTML=`${ownerTodayLink(en)}
    <h2>${t('Cindy needs to leave at 2 pm','Cindy 今天 14:00 要早退')}</h2>
    <p>${t('Two friends booked pedicures with Emma and Cindy at 3 pm. They want to finish together by 4. Cindy also has a one-hour acrylic refill at 3:30.','两位朋友约好 15:00 一起修脚，由 Emma 和 Cindy 接待。她们最晚 16:00 要一起离开。Cindy 在 15:30 还有一位客人要补水晶甲，需要一小时。')}</p>
    <dl>
      <dt>Emma</dt><dd>${t('Can take one guest until 4 pm','16:00 前可接待其中一位')}</dd>
      <dt>Mei</dt><dd>${t('Free from 3:15 pm · Pedicures and acrylics','15:15 起有空 · 可修脚和做水晶甲')}</dd>
      <dt>Anna</dt><dd>${t('Pedicures only','只做修脚')}</dd>
    </dl>
    <div class="shift-controls">
      ${field('available',t('Anna is free from','Anna 何时有空'),[[900,t('3:00 pm','15:00')],[930,t('3:30 pm','15:30')],[960,t('4:00 pm','16:00')]],930)}
      ${field('usual',t('Guest preference','客人偏好'),[[0,t('Any technician','不限技师')],[1,t('Cindy requested','指定 Cindy')]],0)}
    </div>
    <div class="shift-result" role="status" aria-atomic="true"></div>
    <small>${t('Practice only. No appointments will change.','仅供演练，不会修改任何预约。')}</small>`;
  const snapshot=()=>Object.fromEntries(Array.from(root.querySelectorAll('select'),s=>[s.name,Number(s.value)]));
  function update(){
    const {available,usual}=snapshot();
    const start=[900,915,930].find(at=>available<=at);
    const original=start===900;
    const headline=!start ? t('Call the pair to find another time','给两位客人打电话，另约时间')
      : usual ? t('Ask before switching technicians','先问客人是否愿意换技师')
      : original ? t('Keep both start times','两个预约都能按时开始')
      : t('Offer 3:30 pm to the pair','和两位客人商量改到 15:30');
    const pair=!start ? t('No shared time by 4 pm','无法同时开始并在 16:00 前完成')
      : (original ? t('3:00–3:30 pm','15:00–15:30') : t('3:30–4:00 pm','15:30–16:00'))+' · Emma + Anna';
    const why=original ? t('Anna can take Cindy’s guest for the full half hour.','Anna 可以接替 Cindy，为另一位客人修脚半小时。')
      : t('If Mei starts a pedicure at 3:15, she’ll miss the refill.','如果 Mei 在 15:15 开始修脚，就赶不上补甲预约。')+
        (!start ? t(' Anna arrives too late to make the deadline.','Anna 到店太晚，来不及在客人离开前做完。')
          : t(' The new time leaves no buffer. Ask if 4 pm sharp works.','新安排刚好 16:00 结束，没有余量。先问客人是否来得及。'));
    const preference=usual ? t(' One guest requested Cindy. Ask before offering a substitute.','一位客人指定了 Cindy，换技师前请先征得同意。') : '';
    root.querySelector('.shift-result').innerHTML=`<h3>${headline}</h3>
      <p><b>${t('Pedicures','双人修脚')}</b> · ${pair}</p>
      <p><b>${t('Refill','水晶甲补甲')}</b> · ${t('3:30–4:30 pm','15:30–16:30')} · Mei</p>
      <p>${why}${preference}</p>`;
  }
  root.onchange=update;
  update();
  return snapshot;
}
