function dayCalendar(en,decision,walkIn,view,viewSwitch='') {
  const t=(a,b)=>en?a:b
  const clock=n=>(en?(Math.floor(n/60)%12||12):Math.floor(n/60))+':'+String(n%60).padStart(2,'0')
  const full=n=>clock(n)+(en?(n>=720?' pm':' am'):'')
  const menu=staffServices(en)
  const lanes=staffSchedule(menu,decision,walkIn,en).filter(p=>p.shifts[0]||p.visits.length)
  const esc=rnEscape
  const walkService=walkIn?.item?staffServices(en,[walkIn.item]).find(Boolean):menu[walkIn?.service]
  const names=lanes.map(lane=>lane.name)
  const service=[
    t('Manicure','普通修手'),t('Pedicure','普通修脚'),t('Shellac','甲油胶'),t('Acrylic refill','水晶甲补甲'),
    t('Break','休息'),t('Full set','水晶甲全套')
  ]
  const y=m=>`calc(var(--hr) * ${(m-600)/60})`
  const item=(who,{at,len,guest,svc,pending,walkIn:isWalk})=>{
    const desc=isWalk?walkService.name:service[svc]
    const label=guest||desc, until=at+len
    const state=svc===4?service[svc]:pending?t('Held','待确认'):t('Confirmed','已确认')
    const time=`${full(at)} – ${full(until)}`
    const blurb=esc([label,desc,who,time,state].join(' · '))
    const color=pending?'hold':svc<6?svc:[0,1,2,3,5][svc%5]
    return `<button class="cal-event shade-${color}" type="button" style="top:${y(at)};height:calc(var(--hr) * ${len/60} - 2px)" aria-label="${blurb}" title="${blurb}" data-visit="${esc(label)}" data-service="${esc(desc)}" data-index="${svc}" data-when="${time}" data-who="${esc(who)}" data-state="${state}" data-hold="${!!pending}" data-offline="${view==='offline'}" ${isWalk?`data-price="${esc(walkService.price)}" data-min="${len}"`:''}>
      <b>${esc(label)}</b><span>${clock(at)}${pending?t(' · Held',' 待批'):''}</span>${len>=30&&svc!==4?`<span>${esc(desc)}</span>`:''}</button>`
  }
  const hours=Array.from({length:18},(_,i)=>`<span style="top:${y(600+i*30)}">${i%2?clock(600+i*30):full(600+i*30)}</span>`).join('')
  const short=n=>clock(n).replace(/:00$/,'')+(en?(n>=720?'p':'a'):'')
  const head=lanes.map((lane,i)=>{
    const name=esc(lane.name), shift=lane.shifts[0]
    const hours=shift?short(shift.start)+'–'+short(shift.end):t('Off','休息')
    const label=rnHere(lane)?t('Present','在店'):shift?.start>RN_NOW?t('Later','稍后'):t('Away','未到店')
    return `<div role="columnheader" title="${name} · ${hours} · ${label}"><i class="shade-${[2,0,1,3,5][i%5]}" aria-hidden="true">${esc([...lane.name][0])}</i><span>${name}</span><small>${rnHere(lane)||shift?.start>RN_NOW?hours:label}</small></div>`
  }).join('')
  const shade=(from,to)=>to>from?`<div class="cal-off" style="top:${y(from)};height:calc(var(--hr) * ${(to-from)/60})"></div>`:''
  const cols=lanes.map(lane=>{
    const shift=lane.shifts[0]
    const closed=shift&&(rnHere(lane)||shift.start>RN_NOW)?shade(600,shift.start)+shade(shift.end,1140):shade(600,1140)
    return `<div role="cell" aria-label="${esc(lane.name)}" class="cal-lane">${closed}${lane.visits.map(o=>item(lane.name,o)).join('')}</div>`
  }).join('')
  const expand=t('Expand calendar','展开日历')
  return `<section class="cal" lang="${t('en','zh-Hans')}" aria-label="${viewSwitch?t('Owner calendar','店主日历'):t('Front desk calendar','前台日历')}">
    <div class="cal-bar">
      ${viewSwitch||`<h2>${t('Day calendar','日历')}</h2>`}
      <select class="cal-staff" aria-label="${t('Jump to technician','跳到美甲师')}"><option value="">${t(`Team (${names.length})`,`技师（${names.length}）`)}</option>${names.map((n,i)=>`<option value="${i}">${esc(n)}</option>`).join('')}</select>
      <button class="cal-now" type="button">${t('Now','现在')}</button>
      <button class="cal-expand" type="button" aria-label="${expand}" aria-pressed="false" title="${expand}">
        <svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/></svg>
      </button>
    </div>
    <div class="cal-scroll" tabindex="0" role="region" aria-label="${t('Daily schedule, scroll for later times and more team members','全店日程，上下滑动看时段，左右滑动看技师')}">
      <div role="table" class="cal-grid" style="--columns:${Math.max(1,names.length)}" aria-label="${t('Schedule for Monday, December 7','12 月 7 日周一的日程')}">
        <div role="row" class="cal-head"><div role="columnheader" class="cal-corner">${t('Mon','周一')}<br>${t('Dec 7','12/7')}</div>${head}</div>
        <div role="row" class="cal-body">
          <div role="rowheader" class="cal-axis">${hours}<b style="top:${y(641)}">${clock(641)}</b></div>
          ${cols}<div class="cal-line" aria-hidden="true" style="top:${y(641)}"></div>
        </div>
      </div>
    </div>
    <dialog class="cal-dialog" aria-labelledby="appointment-name"></dialog>
  </section>`
}

function attachCalendar(root) {
  const dock=root.querySelector('.s-dock')
  const cal=root.querySelector('.cal')
  function reviewRequest(){
    if(cal)expand(false)
    dock.querySelector('.s-hold')?.scrollIntoView({block:'nearest'})
    dock.querySelector('button')?.focus({preventScroll:true})
  }
  root.querySelector('.s-request-link')?.addEventListener('click',reviewRequest)
  if(!cal)return
  const tr=(a,b)=>cal.lang==='en'?a:b
  const scroller=cal.querySelector('.cal-scroll')
  const lanes=cal.querySelectorAll('.cal-lane')
  const layout=cal.closest('.s-workspace')
  const exp=cal.querySelector('.cal-expand')
  const dialog=cal.querySelector('dialog')
  const restore=root._calPosition||{x:0,y:0,wide:false}
  function expand(wide) {
    layout.classList.toggle('cal-wide',wide)
    exp.setAttribute('aria-pressed',String(wide))
    exp.title=wide?tr('Show request panel','显示预约面板'):tr('Expand calendar','展开日历')
    exp.setAttribute('aria-label',exp.title)
    exp.querySelector('path').setAttribute('d',wide?'M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5':'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5')
    restore.wide=wide
  }
  expand(restore.wide)
  scroller.scrollTo(restore.x,restore.y)
  root._calPosition=restore
  scroller.onscroll=()=>{restore.x=scroller.scrollLeft; restore.y=scroller.scrollTop}
  function highlight(index){
    cal.querySelector('.highlight')?.classList.remove('highlight')
    cal.querySelectorAll('.cal-head > div')[index+1]?.classList.add('highlight')
    restore.highlight=index
  }
  if(restore.highlight!=null)highlight(restore.highlight)
  exp.onclick=()=>expand(!restore.wide)
  cal.querySelector('.cal-now').onclick=()=>{
    const line=cal.querySelector('.cal-line')
    scroller.scrollTop=Math.max(0,line.offsetTop-Math.min(140,scroller.clientHeight*.35))
  }
  cal.querySelector('.cal-staff').onchange=e=>{
    if(!e.target.value)return
    const column=lanes[Number(e.target.value)]
    scroller.scrollLeft=column.offsetLeft-lanes[0].offsetLeft
    highlight(Number(e.target.value))
    e.target.value=''
  }
  scroller.onclick=e=>{
    const button=e.target.closest('.cal-event')
    if(!button)return
    const d=button.dataset
    const service=d.price?{name:d.service,min:d.min,price:d.price}:staffServices(cal.lang==='en',RN_ORIGINAL_MENU)[d.index]
    const actionable=d.hold==='true'&&d.offline!=='true'
    dialog.innerHTML=`<div class="cal-status">${d.state}</div><h2 id="appointment-name">${d.visit}</h2>
      <p><b>${d.when}</b></p><p>${service ? rnEscape(service.name)+' · ' : ''}${rnEscape(d.who)}</p>
      ${service?`<p>${service.min}${tr(' min',' 分钟')} · <b>${service.price}</b></p>`:''}
      ${d.offline==='true'?`<p>${tr('Offline · Last updated at 10:37 am','已离线 · 上次更新 10:37')}</p>`:''}
      ${actionable?`<button class="s-main cal-review">${tr('Review request','查看预约申请')}</button>`:''}
      <button class="cal-dismiss">${tr('Close','关闭')}</button>`
    dialog.querySelector('.cal-dismiss').onclick=()=>dialog.close()
    if(actionable)dialog.querySelector('.cal-review').onclick=()=>{
      dialog.close()
      reviewRequest()
    }
    dialog.showModal()
  }
  dialog.onclick=e=>{if(e.target===dialog && (e.clientX<dialog.getBoundingClientRect().left||e.clientX>dialog.getBoundingClientRect().right||e.clientY<dialog.getBoundingClientRect().top||e.clientY>dialog.getBoundingClientRect().bottom))dialog.close()}
}

function ownerTodayLink(en){
  return `<a class="s-today" href="#owner">‹ ${en?'Back to today':'返回今天'}</a>`
}

function staffStudy(host, role, scene, en=false, shared, resume) {
  const desk = role === 'desk', tech = role === 'tech', owner = role === 'owner';
  const t = (english, chinese) => en ? english : chinese;
  const root = document.createElement('div');
  root.className = 'salon';
  root.lang = t('en', 'zh-Hans');
  host.replaceChildren(root);
  const linked = scene === 'normal' && shared;
  let decision = scene === 'empty' ? 'empty' : linked?.status || 'held';
  let view = scene, unlockedView = 'normal', prompt = '', voice = ['listen', 'undo'].includes(scene) ? scene : '';
  let chosen = scene === 'walk' ? 0 : -1, walkIn = linked?.walkIn || null;
  let scheduleView = linked?.ownerView || 'calendar';
  let block = 0, breakChoice = 0, saved = false, reviewing = false;
  const missed = new Set();
  const now = RN_NOW;
  const fmt = n => `${en ? Math.floor(n/60)%12 || 12 : Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;
  const clock = n => fmt(n) + t(n>=720 ? ' pm' : ' am','');
  const span = (start,end) => `${start<720 && end>=720 ? clock(start) : fmt(start)}–${clock(end)}`;
  const minutes = n => t(`${n} min`,`${n} 分钟`);
  const menu = staffServices(en);
  const [manicure,pedicure,shellac,refill] = staffServices(en,RN_ORIGINAL_MENU);
  const techName=id=>rnEscape(RN_TEAM.find(p=>p.id===id)?.name||id);
  const eligible=menu.map((item,i)=>item?.available?i:-1).filter(i=>i>=0);
  if(view==='walk'&&!eligible.includes(chosen))chosen=eligible[0]??-1;
  const chloeTime = span(645,645+manicure.min);
  const shortNames = [t('Manicure','普通修手'),t('Pedicure','普通修脚'),t('Shellac mani','甲油胶修手')];
  const endRows = [
    [870,'Jade','Emma'], [900,'Sophie','Daisy'], [975,'Linh','Bella'],
    [1050,'Ava','Fiona'], [1080,'Kay','Gina'], [1110,'May','Cindy']
  ];
  const btn = (label,action,css='',pressed=null) =>
    `<button type="button" data-s="${action}" class="${css}"${pressed===null ? '' : ` aria-pressed="${pressed}"`}>${label}</button>`;
  const hint = text => `<div class="s-note">${text}</div>`;
  const tag = text => `<div class="s-label">${text}</div>`;
  const title = text => `<div role="heading" aria-level="3" class="s-title">${text}</div>`;
  const flash = (text,more='') => `<div class="s-panel s-ok" role="status"><strong>${text}</strong>${more ? hint(more) : ''}</div>`;
  const held = content => `<div class="s-panel s-hold">${content}</div>`;
  const controls = content => `<div class="s-actions">${content}</div>`;
  const back = btn(t('‹ Back to today','‹ 返回今天'),'home','s-flat');
  const top = () => {
    const heading = tech ? techName('Cindy') : desk ? t('Front desk','前台') : t('Markham','万锦店');
    const date = view==='offline' ? t('Offline · Last updated 10:37 am','已离线 · 上次更新 10:37') : t('Today · Mon, Dec 7','今天 · 12 月 7 日 周一');
    const lock = desk && !['locked','loading','walk'].includes(view) ? btn(t('Lock screen','锁屏'),'lock') : '';
    const manage = !tech&&linked?.go&&view==='normal';
    const count=RN_TEAM.filter(rnHere).length;
    const when=manage?t('Mon, Dec 7','12 月 7 日 周一')+` · <span style="white-space:nowrap">${t(`${count} here`,`${count} 人在店`)}</span>`:date;
    return `<div class="s-head"><div>${title(heading)}${hint(when)}</div><div class="s-utilities">
      ${manage&&owner?btn(t('Prices','价目表'),'menu','s-prices'):''}
      ${manage?btn(t('Manage','管理'),'manage','s-manage'):''}
      <div class="s-clock">${clock(view==='close' ? 1170 : now)}</div>${lock}</div></div>`;
  };

  function team(){
    return staffSchedule(menu,decision,walkIn,en).filter(p=>p.shifts[0]||p.visits.length).map(p=>{
      const active = p.visits.find(v=>v.at<=now && v.at+v.len>now);
      const next = p.visits.find(v=>v.at>now);
      const shift=p.shifts[0];
      return {
        ...p,name:rnEscape(p.name),until:active ? active.at+active.len : 0,
        next:next?.at??shift?.end??now,who:next?.guest,pending:next?.pending,
        here:rnHere(p),away:shift?.start>now?t('Starts '+clock(shift.start),clock(shift.start)+' 上班'):t('Away','未到店'),
        current:active?.svc===4 ? t('Break','休息') : active?.guest
      };
    });
  }
  function board(){
    const rows = team().map(p=>{
      const gap = p.next-now;
      const next = !p.who?t('No more visits','无后续预约'):`${fmt(p.next)} · ${p.who}${p.pending ? t(' · Held',' · 待确认') : ''}`;
      const current = desk || p.id==='Fiona' ? p.current : t('Busy','忙');
      const occupied = `${current}${t(' to ','至 ')}${fmt(p.until)}`;
      const state = view==='offline' ? t('Check desk','请问前台') : !p.here ? p.away : p.until ? occupied : t(`${gap} min free`,`空闲 ${gap} 分钟`);
      return `<div class="s-row" role="row"><b role="rowheader">${p.name}</b><span role="cell" class="${view!=='offline'&&p.here&&!p.until&&gap>0 ? 's-free':''}">${state}</span><span role="cell" class="${p.pending ? 's-flag' : ''}">${next}</span></div>`;
    }).join('');
    return `<div class="s-board" role="table" aria-label="${t('Team schedule','技师日程')}"><div class="s-row s-label" role="row"><span role="columnheader">${t('Team','技师')}</span><span role="columnheader">${t('Now','现在')}</span><span role="columnheader">${t('Next','下一位')}</span></div>${rows}</div>`;
  }

  function viewSwitch(){
    const icon=path=>`<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
    const grid=icon('M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 10h18M8 3v4m8-4v4M9 10v11m6-11v11');
    const list=icon('M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13');
    const jump=decision==='held'&&view!=='offline'
      ? `<button type="button" class="s-request-link">${t('1 request','1 笔待确认')} <span aria-hidden="true">↓</span></button>` : '';
    return `<div class="s-view-bar"><div class="s-view-switch" role="group" aria-label="${t('Schedule view','日程视图')}">
      ${btn(grid+t('Calendar','日历'),'calendar','',scheduleView==='calendar')}
      ${btn(list+t('List','列表'),'list','',scheduleView==='list')}
    </div>${jump}</div>`;
  }

  function decisionReceipt(){
    if(decision==='empty') return flash(t('No requests waiting','暂无待确认的预约'),t('You’re all caught up.','今天的预约都已处理。'));
    const label = decision==='confirmed' ? t('Chloe confirmed · 10:45 am','已确认 Chloe 的预约 · 10:45')
      : decision==='cancelled' ? t('Chloe cancelled · 10:45 am released','Chloe 已取消 · 10:45 已空出')
      : t('Request declined · 10:45 am released','已拒绝预约 · 10:45 已空出');
    return flash(label,t('Demo only. No text sent.','仅供演示，未发送短信。')) +
      (linked?.go ? btn(t('See guest status →','查看顾客端状态 →'),'receipt','s-flat') : '');
  }

  function voiceBox(){
    if(!desk || prompt) return '';
    if(voice==='undo') return `<div class="s-voice s-pause">${tag(t('Readback complete','已复述预约'))}
      <strong>${t('Approving in 5s','5 秒后确认')}</strong><div>${t('Today · 10:45 am · 1 guest','今天 · 10:45 · 1 人')}</div>
      ${btn(t('Undo approval','撤回确认'),'stop','s-main')}${btn(t('Simulate 5s passing','模拟 5 秒后'),'approve','s-flat')}</div>`;
    if(voice==='listen') return `<div class="s-voice">${tag(t('Voice rehearsal','模拟语音'))}<strong>${t('Listening…','正在听…')}</strong>
      <div>${t('Say “Approve visit”, “Call guest” or “Decline visit”.','可以说“确认预约”、“联系客人”或“拒绝预约”。')}</div>
      ${btn(t('Simulate “Approve visit”','模拟说“确认预约”'),'heard')}${btn(t('Simulate unclear reply','模拟没听清'),'unsure','s-flat')}</div>`;
    const unsure = voice==='unsure';
    return `<div class="s-voice">${tag(t('Voice rehearsal','模拟语音'))}<strong>${unsure ? t('Still waiting','仍待确认') : t('Ready','已就绪')}</strong>
      <div>${unsure ? t('Unclear reply. Use the buttons above.','没听清，请用上方按钮处理。') : t('No microphone needed.','无需打开麦克风。')}</div>
      ${btn(t('Try listening','模拟接收语音指令'),'listen')}</div>`;
  }
  function request(){
    if(decision!=='held') return decisionReceipt();
    const actionRow = controls(btn(t('Approve','确认'),'approve','s-main') + btn(t('Call','打电话'),'call') + btn(t('Decline','拒绝'),'decline','s-red'));
    const content = tag(t('New request · Starts in 4 min','新预约 · 4 分钟后开始'))+
      `<div class="s-big">${chloeTime}</div><b>Chloe · ${manicure.name} · ${manicure.price}</b>
      <div class="s-meta">${t('Today · 1 guest with ','今天 · 1 人 · 技师 ')+techName('Cindy')}${desk ? ' · •••• 0142' : ''}</div>`;
    const cancel = btn(t('Go back','返回'),'cancel');
    let footer = actionRow;
    if(prompt==='decline') footer = `<div class="s-cue">${t('Decline Chloe’s request and release this time?','拒绝 Chloe 的预约并空出这个时段吗？')}</div>${controls(cancel + btn(t('Yes, decline','确定拒绝'),'release','s-red'))}`;
    if(prompt==='call') footer = `<div class="s-cue">${desk ? t('The desk phone will ring first, then connect to Chloe.','前台电话会先响，然后接通 Chloe。') : t('Your phone will ring first, then connect to Chloe.','你的手机会先响，然后接通 Chloe。')} ${t('Her time stays held.','这段时间会继续为她保留。')}</div>${controls(cancel + btn(t('Simulate call','模拟拨号'),'called','s-main'))}`;
    if(prompt==='called') footer = hint(t('Call simulated. No number dialled. Time still held.','模拟通话结束，未实际拨号。时段仍为她保留。'))+actionRow;
    if(prompt==='undo') footer = hint(t('Approval stopped. Chloe’s time is still held.','已撤回确认，时段仍为 Chloe 保留。'))+actionRow;
    return held(content+footer)+voiceBox();
  }

  function servicePicker(){
    const cards = eligible.filter(i=>i<3).map(i=>{
      const label=menu[i].name===[manicure,pedicure,shellac][i].name?shortNames[i]:rnEscape(menu[i].name);
      return btn(`${label}<small>${minutes(menu[i].min)} · ${menu[i].price}</small>`,'service'+i,'s-service',i===chosen);
    });
    const more=eligible.filter(i=>i>=3);
    const label=t('More services','更多服务');
    const options=more.map(i=>`<option value="${i}" ${chosen===i?'selected':''}>${rnEscape(menu[i].name)} · ${minutes(menu[i].min)} · ${menu[i].price}</option>`).join('');
    return `<div class="s-picker"><div class="s-sub">${t('Fit a walk-in now','现在接散客')}</div>${controls(cards.join(''))}
      ${options?`<select class="s-more" aria-label="${label}"><option value="">${label}</option>${options}</select>`:''}</div>`;
  }
  function skilled(p){
    return !p.skills||p.skills.includes(menu[chosen].id);
  }
  function fits(p){
    return p.here&&!p.until&&p.next-now>=menu[chosen].min&&skilled(p);
  }
  function walk(){
    if(!menu[chosen]?.available)return back+hint(t('No timed services available.','没有可预约的计时服务。'));
    const {name,min:len,price} = menu[chosen];
    const staff = team(), fit = staff.filter(fits);
    const reason = p=>{
      if(!p.here)return p.away;
      if(!skilled(p)) return t('Service unavailable','不做此项目');
      if(p.until) return p.id==='Fiona' ? t(`On break to ${fmt(p.until)}`,`休息至 ${fmt(p.until)}`) : t(`Busy until ${fmt(p.until)}`,`忙至 ${fmt(p.until)}`);
      return t(`${p.next-now} min free`,`空闲 ${p.next-now} 分钟`);
    };
    const count = t(`${fit.length} available now`,`${fit.length} 位技师现在可接待`);
    return back+servicePicker()+`<div class="s-panel s-ok">${tag(count)}<div class="s-big">${span(now,now+len)}</div>
      <div>${rnEscape(name)} · ${minutes(len)} · ${price}</div>
      ${fit.map((p,i)=>btn(t(`Book with ${p.name}`,`安排给 ${p.name}`),'book'+p.id,i?'':'s-main')).join('')}</div>` +
      hint(fit.length ? t('Tap a name above to save a walk-in without a guest name.','点选上方技师即可登记散客，无需客人姓名。') : t('No one has enough time for this service right now.','现在没有技师能接这项服务。')) +
      `<div class="s-sub">${t('Other technicians','其他技师')}</div>`+
      staff.filter(p=>!fits(p)).map(p=>`<div class="s-pair"><b>${p.name}</b><span>${reason(p)}</span></div>`).join('');
  }
  function close(){
    const count = missed.size, attended = endRows.length-count;
    const totals = t(`${attended} attended · ${count} missed`,`${attended} 人到店 · ${count} 人未到`);
    if(saved) return title(t('Attendance saved','到店记录已保存')) +
      flash(t('40 recorded · 0 unsaved','已记录 40 笔 · 全部完成'),t('Last six visits · ','最后 6 笔 · ')+totals) +
      hint(t('Demo only. No records changed.','仅供演示，未修改真实记录。'));
    const save = btn(t('Save 6 visits','保存 6 笔记录'),'save','s-main');
    if(reviewing){
      const names = [...missed].map(i=>endRows[i][1]).join(t(', ','、'));
      const consequence = t('One no-show strike each. Two strikes mean phone booking only.','每人记一次爽约。累计两次后只能电话预约。');
      return title(t('Review attendance','核对到店记录')) + held(`<b>${totals}</b><div>${names} · ${consequence}</div>`) +
        controls(btn(t('Go back','返回修改'),'revise')+save);
    }
    const rows = endRows.map(([when,name,person],i)=>{
      const badge = missed.has(i) ? t('× Missed','× 未到') : t('✓ Attended','✓ 已到');
      return btn(`<span>${clock(when)}</span><span><b>${name}</b><small>${techName(person)}</small></span><span>${badge}</span>`, 'miss'+i,'s-attend',missed.has(i));
    });
    return title(t('Close the day','日结')) + hint(t('34 recorded · 6 left · 0 pending','已记录 34 笔 · 还剩 6 笔 · 无待确认预约')) +
      `<div class="s-sub">${t('Tap only the no-shows','只需点选没来的客人')}</div>` + rows.join('') +
      `<div class="s-foot"><strong aria-live="polite">${totals}</strong>${count ? btn(t('Review no-shows','核对未到名单'),'review','s-main') : save}</div>`;
  }
  function breaks(){
    const interval = n=>n===15 ? span(690-n,690) : span(780-n,780);
    if(prompt==='remove'){
      return held(`<b>${t(`Reopen ${interval(block)}?`,`重新开放 ${interval(block)} 这个时段吗？`)}</b>`+
        controls(btn(t('Keep break','保留休息'),'cancel')+btn(t('Remove','取消休息'),'unblock','s-red')));
    }
    if(block) return flash(t('Break · ','休息 · ')+interval(block))+btn(t('Remove break','取消休息'),'remove','s-flat');
    return `<div class="s-sub">${t('Find a break','安排休息')}</div>`+
      controls([15,30].map(n=>btn(minutes(n),'break'+n,'',breakChoice===n)).join(''))+
      (breakChoice ? btn(t('Block ','预留 ')+interval(breakChoice),'block','s-main') : '');
  }
  function personal(){
    if(view==='empty') return title(t('No visits booked','今天暂无预约')) + hint(t('You’re on shift today, 10 am–7 pm.','今天的班次是 10:00–19:00。'));
    const offline = view==='offline', chloeFirst = decision==='confirmed';
    const nextLabel = offline ? t('Confirmed at last update','上次更新时已确认') :
      chloeFirst ? t('Next confirmed · In 4 min','下一位已确认 · 4 分钟后开始') : t('Next confirmed · In 49 min','下一位已确认 · 49 分钟后开始');
    const first = `<div class="s-panel s-ok">${tag(nextLabel)}<div class="s-hero">${chloeFirst ? 'Chloe' : 'Mina'}</div>
      <b>${chloeFirst ? chloeTime : span(690,690+shellac.min)}</b>
      <div>${chloeFirst ? manicure.name : shellac.name} · ${minutes(chloeFirst ? manicure.min : shellac.min)}</div></div>`;
    const pending = decision==='held' ? held(
      tag(offline ? t('On hold at last update','上次更新时待确认') : t('Earlier hold · In 4 min','另有更早的预约待确认 · 4 分钟后开始')) +
      `<div class="s-sub">Chloe · ${chloeTime}</div><div>${manicure.name}</div>`+hint(t('Waiting for the desk to approve.','等前台确认后再接待。'))
    ) : '';
    const later = (at,who,service) => `<div class="s-pair"><b>${clock(at)}</b><span>${who} · ${service}</span></div>`;
    return first+pending+`<div class="s-sub">${t('Later today','今天接下来')}</div>`+
      (chloeFirst ? later(690,'Mina',shellac.name) : '')+
      later(780,'Lea',pedicure.name)+later(930,'Jo',refill.name)+later(1110,'May',pedicure.name)+
      hint(t('Shift ends at ','下班时间 ')+clock(RN_TEAM.find(p=>p.id==='Cindy').shifts[0]?.end??1140))+(offline ? '' : breaks());
  }
  function body(){
    if(view==='loading') return `<div role="status" class="s-quiet">${title(t('Updating today…','正在更新今日日程…'))}${hint(t('Checking appointments and changes.','正在核对预约和变动。'))}<div class="s-skeleton"></div>${btn(t('Simulate update','模拟更新完成'),'home')}</div>`;
    if(view==='locked') return `<div class="s-quiet">${tag(t('Front desk · Locked','前台 · 已锁屏'))}${title(decision==='held' ? t('1 request waiting','1 笔预约待确认') : t('No requests waiting','暂无待确认的预约'))}${hint(t('Unlock to see details.','解锁后查看详情。'))}${btn(t('Simulate PIN unlock','模拟输入密码解锁'),'unlock','s-main')}</div>`;
    if(view==='close') return close();
    if(view==='walk') return walk();
    const offline = view==='offline';
    const warning = offline ? held(`<b>${t('Offline · Read only','已离线 · 仅可查看')}</b><div>${t('Times may have changed. Check with the desk.','时间可能有变，请与前台核对。')}</div>`+btn(t('Simulate reconnect','模拟重新连接'),'home')) : '';
    if(tech) return warning+personal();
    const panel = offline ? warning : request();
    const bookedWalk=walkIn?.item?staffServices(en,[walkIn.item]).find(Boolean):menu[walkIn?.service];
    const status = bookedWalk ? flash(t('Walk-in saved · ','已登记散客 · ')+techName(walkIn.tech),rnEscape(bookedWalk.name)+' · '+bookedWalk.price+' · '+span(now,now+bookedWalk.min)) : offline ? '' : servicePicker();
    const tasks = owner && !offline ? `<nav class="s-owner-tasks" aria-label="${t('Salon tasks','店务')}">
      <a href="#owner/manage/team">${t('Team & shifts','团队与班次')} <span aria-hidden="true">›</span></a>
      <a href="#owner/close">${t('Close the day','收工核对')} <span aria-hidden="true">›</span></a>
    </nav>` : '';
    const dock = `<div class="s-dock">${panel}${status}${tasks}</div>`;
    const schedule = owner && scheduleView==='list'
      ? `<div class="s-list">${viewSwitch()}${board()}</div>`
      : dayCalendar(en,decision,walkIn,view,owner?viewSwitch():'');
    return `<div class="s-split">${schedule}${dock}</div>`;
  }

  function render(focus=''){
    const workspace = desk || (owner && !['walk','close','loading'].includes(view));
    const home = owner && view==='close' ? ownerTodayLink(en) : '';
    root.innerHTML = `<div class="s-layout ${workspace?'s-workspace':''} ${desk?'s-desk':owner?'s-owner':''} ${view==='walk'||view==='close' ? 's-form' : ''}" tabindex="-1">${home}${top()}${body()}</div>`;
    attachCalendar(root);
    if(focus){
      const target = root.querySelector(`[data-s="${focus}"]`) || root.firstElementChild;
      if(tech && view==='normal' && focus!=='screen') host.scrollTop = host.scrollHeight;
      else if(target===root.firstElementChild) host.scrollTop=0;
      target.focus({preventScroll:true});
    }
  }
  root.onchange = event=>{
    if(event.target.matches('.s-more')&&event.target.value!==''){
      chosen=Number(event.target.value);
      view='walk';prompt='';voice='';
      render('screen');
      window.scrollTo(0,0);
    }
  };
  root.onclick = event=>{
    const action = event.target.closest('button')?.dataset.s;
    if(!action) return;
    let focus = 'screen';
    if(action.startsWith('service')){
      chosen = Number(action.slice(-1));
      if(view==='walk') focus=action;
      view='walk';
    }else if(action.startsWith('book')){
      const person = team().find(p=>p.id===action.slice(4));
      if(!person || !fits(person)) return;
      walkIn = {tech:person.id,service:chosen,item:{...RN_MENU.find(item=>item.id===menu[chosen].id)}};
      if(linked) linked.walkIn=walkIn;
      view='normal';
    }else if(action.startsWith('miss')){
      const i=Number(action.slice(-1));
      if(missed.has(i)) missed.delete(i); else missed.add(i);
      focus=action;
    }else if(action.startsWith('break')){
      breakChoice=Number(action.slice(5));
      focus=action;
    }else switch(action){
      case 'calendar': case 'list':
        if(!owner || action===scheduleView) return;
        scheduleView=action;
        if(linked) linked.ownerView=action;
        focus=action;
        break;
      case 'home': view='normal'; break;
      case 'unlock': view=unlockedView; break;
      case 'approve': case 'release':
        if(decision!=='held') return;
        decision = action==='approve' ? 'confirmed' : 'declined';
        if(linked) linked.status=decision;
        break;
      case 'menu': linked.go('owner','menu'); return;
      case 'manage': linked.go(role,'manage'); return;
      case 'receipt': linked.go('customer','receipt'); return;
      case 'decline': case 'call': case 'remove': prompt=action; focus='cancel'; break;
      case 'called': prompt=action; break;
      case 'cancel': prompt=''; focus=tech ? 'remove' : 'screen'; break;
      case 'review': reviewing=true; break;
      case 'revise': reviewing=false; break;
      case 'save': saved=true; break;
      case 'block': block=breakChoice; focus='remove'; break;
      case 'unblock': block=0; breakChoice=0; prompt=''; focus='break15'; break;
      case 'listen': voice='listen'; focus='heard'; break;
      case 'unsure': voice='unsure'; focus='listen'; break;
      case 'heard': voice='undo'; focus='stop'; break;
      case 'stop': prompt='undo'; break;
      case 'lock': unlockedView=view; view='locked'; break;
      default: return;
    }
    if(!['listen','unsure','heard'].includes(action)) voice='';
    if(['home','unlock','lock'].includes(action)||action.startsWith('service')||action.startsWith('book')) prompt='';
    if(action==='home'||action==='unlock'||action.startsWith('book')) chosen=-1;
    render(focus);
  };
  // Preserve the current view across a price lookup or language change.
  if(resume?.role===role && resume.scene===scene){
    ({view,unlockedView,prompt,voice,chosen,block,breakChoice,saved,reviewing}=resume);
    scheduleView=resume.scheduleView || 'calendar';
    if(resume.calendar) root._calPosition={...resume.calendar};
    if(!linked) decision=resume.decision;
    endRows.forEach((_,i)=>{ if(resume.missed.includes(i)) missed.add(i); });
    if(!linked&&resume.walkIn)walkIn=resume.walkIn;
  }
  render();
  return ()=>({role,scene,view,unlockedView,prompt,voice,decision,chosen,block,
    breakChoice,saved,reviewing,missed:[...missed],scheduleView,
    calendar:root._calPosition && {...root._calPosition},
    walkIn});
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
      ${field('chairs',t('Pedicure chairs','可用修脚椅'),[[2,t('Two chairs','两把')],[1,t('One chair','一把')]],2)}
      ${field('usual',t('Guest preference','客人偏好'),[[0,t('Any technician','不限技师')],[1,t('Cindy requested','指定 Cindy')]],0)}
    </div>
    <div class="shift-result" role="status" aria-atomic="true"></div>
    <small>${t('Practice only. No appointments will change.','仅供演练，不会修改任何预约。')}</small>`;
  const snapshot=()=>Object.fromEntries(Array.from(root.querySelectorAll('select'),s=>[s.name,Number(s.value)]));
  function update(){
    const {available,chairs,usual}=snapshot();
    const start=[900,915,930].find(at=>chairs===2 && available<=at);
    const original=start===900;
    const headline=!start ? t('Call the pair to find another time','给两位客人打电话，另约时间')
      : usual ? t('Ask before switching technicians','先问客人是否愿意换技师')
      : original ? t('Keep both start times','两个预约都能按时开始')
      : t('Offer 3:30 pm to the pair','和两位客人商量改到 15:30');
    const pair=!start ? t('No shared time by 4 pm','无法同时开始并在 16:00 前完成')
      : (original ? t('3:00–3:30 pm','15:00–15:30') : t('3:30–4:00 pm','15:30–16:00'))+' · Emma + Anna';
    const why=chairs===1 ? t('With only one pedicure chair, the friends can’t start together.','只有一把修脚椅，两位朋友没法同时开始。')
      : original ? t('Anna can take Cindy’s guest for the full half hour.','Anna 可以接替 Cindy，为另一位客人修脚半小时。')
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
