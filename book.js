function customerStudy(host, scene, layout, named, en, shared, resume) {
  const tr=(zh,english)=>en?english:zh
  const catalogue=RN_MENU
  const originalMani=RN_ORIGINAL_MENU.find(item=>item.id==='mani')
  const visible=item=>item?.active!==false
  const priced=item=>item.price!=null&&item.min>0
  const bookable=item=>!!item&&visible(item)&&priced(item)&&item.online!==false&&item.group!=='addons'
  const escape=rnEscape
  const reference=layout==='reference'
  const groups=rnGroups(en)
  let query='', category='all', inquiry=null, expanded=-1, menuScroll=0, showAbout=false
  const label=item=>(en?item.en:item.zh)||item.en||item.zh
  const textFor=item=>escape(item.about?.[en?0:1]||'')
  const addon=item=>item.extra&&catalogue.find(a=>a.id===item.extra&&a.group==='addons'&&visible(a)&&priced(a))
  const money=(value,from=false)=>{
    if(value==null)return tr('询价','Ask for price')
    const amount=rnCash(value)
    return from?tr(amount+' 起','From '+amount):amount
  }
  const priceOf=item=>money(item.price,item.from)
  const durationText=min=>en?(min<60?min+' min':Math.floor(min/60)+' hr'+(min%60?' '+min%60+' min':'')):(min<60?min+' 分钟':Math.floor(min/60)+' 小时'+(min%60?' '+min%60+' 分钟':''))
  // The held Chloe example keeps its original terms even after a menu edit.
  const service=()=>original?originalMani:catalogue[s]
  const addOn=()=>extra&&addon(service())
  const charge=(count=1)=>{
    const cents=Math.round(service().price*100)+Math.round((addOn()?.price||0)*100)
    return money(cents*count/100,service().from||addOn()?.from)
  }
  const total=()=>charge(people)
  const breakdown=()=>people>1?tr('每人 '+charge()+' × '+people+' 人',charge()+' each × '+people):''
  const amount=()=>`<span class="rn-amount">${total()}</span>`
  const name=()=>label(service())+(addOn()?tr('＋',' + ')+label(addOn()):'')
  const duration=()=>service().min+(addOn()?.min||0)
  const arrow='<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="m7 4 6 6-6 6"/></svg>'
  const town=tr('万锦店','Markham')
  const labels=[tr('今天','Today'),tr('明天','Tomorrow')]
  const days=Array.from({length:31},(_,i)=>new Date(Date.UTC(2026,11,7+i,12)).toLocaleDateString(en?'en-US':'zh-CN',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'}))
  const hh=t=>`${en?(Math.floor(t/60)%12||12):Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`
  const clock=t=>hh(t)+(en?(t>=720?' PM':' AM'):'')
  const span=(t,len)=>`${t<720&&t+len>=720?clock(t):hh(t)}–${clock(t+len)}`
  const dateTxt=d=>labels[d]?`${labels[d]} · ${days[d]}`:days[d]
  const minutes=n=>tr(`${n} 分钟`,`${n} min`)
  const returning=scene==='return', pair=scene==='pair'
  const lanes=staffSchedule(staffServices(en),shared?.status,shared?.walkIn,en)
  const staff=[tr('不指定美甲师','Any technician'),...lanes.map(lane=>lane.name)]
  const cindy=lanes.find(person=>person.id==='Cindy')
  const now=RN_NOW
  const preferred=pair?'pedi':returning?'shellac-mani':'mani'
  const first=catalogue.findIndex(bookable)
  const initial=catalogue.findIndex(item=>item.id===preferred&&bookable(item))
  let s=initial<0?first:initial, day=pair||['move','confirmed','already'].includes(scene)?1:0
  let people=pair?2:1, tech=0, extra=false
  let by=pair?960:0, after=false, all=false, pop='', phase='land', msg='', saved=''
  let chosen=day?915:645, blocked=null, prior='land', state='held', draft=scene
  let proven=returning, old=null, changed=false, linked=false
  let original=['receipt','already','move','unknown','cancel','held','confirmed'].includes(scene)
  const btn=(html,act,cls='',props='')=>`<button type="button" class="${cls}" data-c="${escape(act)}" ${props}>${html}</button>`
  const toggle=(txt,act,cls='')=>btn(txt+' ⌄',act,cls,`aria-expanded="${pop===act}"`)
  const wide=(txt,act,cls='')=>btn(txt,act,'wide '+cls)
  const main=(txt,act)=>btn(txt,act,'primary')
  const back=(txt,act)=>btn('‹ '+txt,act,'light back')
  const box=(txt,cls='')=>`<div class="callout ${cls}">${txt}</div>`
  const title=t=>`<h2>${t}</h2>`
  const note=t=>`<p class="sub">${t}</p>`
  const badge=t=>`<span class="mark">${t}</span>`
  const action=(txt,value,id,act)=>btn(txt,act+id,'',`aria-pressed="${value===id}"`)

  const headcount=()=>tr(`${people} 人`,people===1?'1 person':`${people} people`)
  const party=()=>headcount()+(people>1?tr(' · 同一项目，同时开始',' · Same service, same start'):'')
  const who=()=>tech&&people>1?tr(`其中一位由 ${staff[tech]} 服务`,`One guest with ${staff[tech]}`):staff[tech]
  const qualified=(person,item,art)=>person&&(!person.skills||(
    person.skills.includes(item.id)&&(!art||person.skills.includes(item.extra))))
  const shiftFor=(person,d)=>{
    const shift=person.shifts[d%7]
    return d===0&&shift?.start<=now&&!person.present?null:shift
  }
  // Only the original example can reuse the pending block in Cindy's column.
  const isChloe=(item,d,t,size,whom,art)=>shared?.status==='held'&&scene==='normal'&&
    d===0&&t===645&&size===1&&!whom&&!art&&
    ['id','min','price','from','en','zh'].every(key=>item[key]===originalMani[key])&&
    qualified(cindy,item,false)&&free(cindy,d,t,item.min,true)
  function free(person,d,t,len,reuseHold){
    const shift=shiftFor(person,d)
    if(!shift||t<shift.start||t+len>shift.end)return false
    return d!==0||person.visits.every(v=>v.at>=t+len||v.at+v.len<=t||
      (reuseHold&&person.id==='Cindy'&&v.pending&&v.guest==='Chloe'&&v.at===t))
  }
  function slots(d=day,index=s,whom=tech,size=people,art=extra) {
    if(d===0&&draft==='empty')return []
    const item=original&&phase==='move'?originalMani:catalogue[index]
    if(!bookable(item))return []
    const dur=item.min+(art?(addon(item)?.min??0):0)
    const start=d===0?Math.ceil(now/15)*15:600
    const team=lanes.filter(person=>qualified(person,item,art)&&shiftFor(person,d))
    if(team.length<size||(whom&&!team.includes(lanes[whom-1])))return []
    const times=[]
    for(let t=start;t+dur<=1140;t+=15) {
      if(d===old?.day&&t===old.start&&phase==='move')continue
      if(d===blocked?.day&&t===blocked.time&&(whom===blocked.who||!blocked.who))continue
      if((by&&t+dur>by)||(after&&t<1020))continue
      const reuseHold=isChloe(item,d,t,size,whom,art)
      const available=team.filter(person=>free(person,d,t,dur,reuseHold))
      if(available.length<size||(whom&&!available.includes(lanes[whom-1])))continue
      times.push(t)
    }
    return times
  }
  const visit=()=>`<div class="recap"><small>${dateTxt(day)} · ${town}</small><b>${span(chosen,duration())}</b><p>${escape(name())}</p><small>${party()}<br>${escape(who())} · ${durationText(duration())}</small>
      <div class="rn-total"><span>${tr('服务合计','Service total')}${people>1?'<small>'+breakdown()+'</small>':''}</span>${amount()}</div></div>`
  const list=(arr,act='pick')=>`<div class="times">${arr.map((t,i)=>{
    const end=t+duration()
    const endTxt=t<720&&end>=720?clock(end):hh(end)
    const label=[dateTxt(day),clock(t),tr(`预计 ${clock(end)} 结束`,`estimated finish ${clock(end)}`),act==='any'?staff[0]:who()].join(', ')
    return btn(`${clock(t)}<small>${tr(`${endTxt} 结束`,`to ${endTxt}`)}</small>`,act+t,i===0?'next':'',`aria-label="${escape(label)}"`)
  }).join('')}</div>`
  function suggested(arr) {
    if(arr.length<=6||all)return arr
    if(by)return arr.slice(-6)
    return [...new Set([arr[0],arr[1],arr[2],arr.find(t=>t>=735),arr.find(t=>t>=900),arr.find(t=>t>=1020),arr.at(-1),...arr].filter(Number.isFinite))].slice(0,6).sort((a,b)=>a-b)
  }
  function menu(){
    const heading=tr('服务与价格','Services & prices')
    const backLabel=reference?tr('今日店务','Today'):tr('时段','Times')
    const search=tr('搜索服务','Search services')
    const goBack=reference||first>=0?back(backLabel,reference?'ownerHome':'home'):''
    return `<div class="rn-menu-header">${goBack}<span>${tr('每人价格 · 加元','Per person · CAD')}</span></div>
      <h2 class="rn-menu-title">${heading}</h2>
      ${reference?`<a class="rn-edit-link" href="#owner/manage/services">${tr('编辑服务','Edit services')}${arrow}</a>`:''}
      <div class="rn-tools">
        <label class="rn-search">
          <svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="m15.5 15.5 6 6"/></svg>
          <input name="filter" type="search" autocomplete="off" aria-label="${search}" placeholder="${tr('搜索','Search')}" value="${escape(query)}">
        </label>
        <label class="rn-category"><select aria-label="${tr('服务类别','Category')}" name="category">
          <option value="all">${tr('全部','All categories')}</option>${Object.entries(groups).filter(([g])=>reference||g!=='addons').map(([g,title])=>`<option value="${g}" ${category===g?'selected':''}>${title}</option>`).join('')}
        </select>${arrow}</label>
      </div>
      <div class="rn-results">${results()}</div>`
  }
  function results(){
    const normal=x=>x.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9\u3400-\u9fff]+/g,' ').trim()
    const words=normal(query).split(/\s+/).map(w=>({kids:'kid',manicures:'manicure',pedicures:'pedicure',polishes:'polish',combos:'combo',repairs:'repair'})[w]||w)
    let result='',count=0
    for(const [group,heading] of Object.entries(groups)){
      if((group==='addons'&&!reference)||(category!=='all'&&category!==group))continue
      let entries=''
      for(const [index,item] of catalogue.entries()){
        if(!visible(item)||item.group!==group)continue
        const key=normal([item.en,item.zh,heading,group==='wax'?(item.en||'').split(' ').map(w=>w+'s').join(' '):'',group==='kids'?'children 12 and under':'',group==='combos'?'combo':'',item.price??''].join(' '))
        if(!words.every(word=>key.includes(word)))continue
        count++
        const isExtra=group==='addons'
        const available=bookable(item)
        let info=item.min?(isExtra?'+':'')+durationText(item.min):''
        if(!isExtra&&!available)info+=(info?' · ':'')+tr('致电预约','Call to book')
        if(available&&!reference&&draft!=='offline'&&draft!=='loading'){
          const art=extra&&s===index
          const who=tech&&qualified(lanes[tech-1],item,art)?tech:0
          const next=slots(day,index,who,people,art)[0]
          info+=' · '+(next==null?tr('当天无时段','No times this day'):tr('最早 '+clock(next),'Next '+clock(next)))
        }
        const art=addon(item)
        const description=[textFor(item),art?`${escape(label(art))} · ${priceOf(art)} · +${durationText(art.min)}`:''].filter(Boolean).join(' ')
        const details=description?btn(tr('详情','Details')+arrow,'expand'+index,'rn-detail',`aria-label="${escape(label(item)+' · '+tr('详情','Details'))}" aria-expanded="${expanded===index}" aria-controls="info-${index}"`):''
        const target=(available?'svc':'ask')+index
        const top=`<span class="rn-name">${escape(label(item))}</span><span class="rn-cost">${priceOf(item)}${reference?'':arrow}</span>`
        const verb=available?tr('查看时段','See times'):tr('致电预约','Call to book')
        const link=reference?`<div class="rn-open">${top}</div>`:btn(top,target,'rn-open',`aria-label="${escape([label(item),priceOf(item),info,available?verb:''].filter(Boolean).join(', '))}"`)
        entries+=`<div class="rn-row" data-service="${escape(item.id)}"><div class="rn-hit">${link}<div class="rn-meta"><span>${info}</span>${details}</div></div>
          ${description?`<p class="rn-description" id="info-${index}" ${expanded===index?'':'hidden'}>${description}</p>`:''}</div>`
      }
      if(entries)result+=`<section class="rn-group"><h3>${heading}${group==='kids'?` <span>· ${tr('12 岁及以下','Ages 12 and under')}</span>`:''}</h3>${entries}</section>`
    }
    if(!result&&!query&&category==='all')return note(tr('暂无可选服务。','No services are listed right now.'))
    return `<span class="rn-sr" role="status">${tr('共 '+count+' 个项目',count+' services')}</span>`+(result||`<div class="rn-empty"><b>${tr('没有找到相关服务','No matching services')}</b>`+note(tr('换个关键词，或查看全部服务。','Try another word or browse the full menu.'))+wide(tr('显示全部服务','Show all services'),'clearFilter')+'</div>')
  }
  function selection(){
    const item=catalogue[s]
    const text=textFor(item)
    const title=tr('上次选择','Last visit')
    const detail=text?btn(tr('服务内容','What’s included')+arrow,'info','rn-detail',`aria-expanded="${showAbout}" aria-controls="rn-about"`):''
    const row=`<div class="rn-choice"><div class="rn-hit">
      ${btn(`<span class="rn-name">${escape(name())}</span>${amount()}`,'choose','rn-open',`aria-label="${escape([tr('更换服务','Change service'),name(),total()].join(', '))}"`)}
      <div class="rn-meta"><span>${durationText(duration())}</span>${detail}<span class="rn-change" aria-hidden="true">${tr('更换','Change')}</span></div>
      </div>
      ${text?`<p class="rn-description" id="rn-about" ${showAbout?'':'hidden'}>${text}</p>`:''}
      ${people>1?`<small class="rn-breakdown">${breakdown()} · ${tr('同时开始','Same start time')}</small>`:''}
    </div>`
    return (returning&&s===initial?badge(title):'')+row
  }
  function askSalon(){
    const item=catalogue[inquiry]
    const detail=textFor(item)
    const why=item.price==null?tr('请致电确认价格和所需时间。','Call to check the price and how long to allow.'):item.min?tr('此服务需致电门店预约。','Please call the salon to book this service.'):tr('请致电确认所需时间和可约时段。','Call to check how long to allow and find a time.')
    return back(tr('服务与价格','Services & prices'),'backMenu')+title(escape(label(item)))+
      `<div class="rn-inquiry">${priceOf(item)}${item.min?' · '+durationText(item.min):''}${item.group==='kids'?` · ${tr('12 岁及以下','Ages 12 and under')}`:''}</div>`+
      (detail?note(detail):'')+note(why)+main(tr('致电万锦店','Call Markham'),'call')
  }
  function options() {
    const person=toggle(headcount(),'people')
    const technician=named?toggle(escape(staff[tech]),'tech'):''
    const art=addon(catalogue[s])
    const design=art?`<label class="check"><input type="checkbox" name="art" ${extra?'checked':''}>${escape(label(art))} · ${priceOf(art)} · +${minutes(art.min)}</label>${textFor(art)?note(textFor(art)):''}`:''
    const choices=staff.map((name,i)=>(!i||qualified(lanes[i-1],catalogue[s],extra))?action(escape(name),tech,i,'with'):'')
    const reset=msg==='tech'?tr('之前选择的美甲师不提供这项服务，已改为不指定。','Your previous technician doesn’t offer this service. Switched to any technician.'):tr('已移除彩绘，请重新确认附加项目。','Design removed. Check extras for this service.')
    return selection()+
      design+`<div class="opts">${person}${technician}</div>`+
      (pop==='people'?`<div class="chips sizes">${[1,2,3,4].map(i=>action(i,people,i,'size')).join('')}</div>`+note(tr('每人做相同项目，由不同美甲师同时开始。','Everyone gets the same service at the same time, with separate technicians.')):'')+
      (pop==='tech'?`<div class="chips">${choices.join('')}</div>`:'')+
      (people>1&&tech?note(escape(who())):'')+(msg?note(reset):'')
  }


  function picker(moving=false) {
    const choices=slots()
    const dates=`<div class="daybtns">${action(labels[0],day,0,'day')}${action(labels[1],day,1,'day')}${btn(day>1?days[day]:tr('选日期','Dates'),'dates','',`aria-expanded="${pop==='dates'}" aria-pressed="${day>1}"`)}</div>`+
      (pop==='dates'?`<div class="datepick">${days.slice(2).map((x,i)=>action(x,day,i+2,'day')).join('')}</div>`:'')
    const cutoff=by?tr(`${clock(by)} 前结束`,'Finish by '+clock(by)):after?tr('17:00 以后','After 5 PM'):tr('时间偏好','Time preferences')
    const filter=`<div class="spread"><b>${days[day]}</b>${toggle(cutoff,'limits','light')}</div>`+
      (pop==='limits'?`<div class="chips">${action(tr('不限时间','Any time'),!by&&!after?0:-1,0,'by')}${action(tr('17:00 以后','After 5 PM'),after?1:0,1,'by')}</div>
      <label class="label">${tr('最晚结束时间','Finish by')}<select name="endBy"><option value="0">${tr('不限','No deadline')}</option>${Array.from({length:33},(_,i)=>660+i*15).map(t=>`<option value="${t}" ${by===t?'selected':''}>${clock(t)}</option>`).join('')}</select></label>${wide(tr('查看可约时段','Show times'),'doneFilter','light')}`:'')
    let result=''
    if(draft==='loading')result=`<div class="times" aria-busy="true">${'<i></i>'.repeat(6)}</div>`+note(tr('正在查询可约时段…','Checking times…'))+wide(tr('模拟加载完成','Show sample times'),'online')
    else if(draft==='offline')result=box(`<b>${tr('暂时无法更新时段','Can’t update openings')}</b><small>${tr('选择已保留。请检查网络后重试。','Check your connection. Your choices are still here.')}</small>`,'hold')+wide(tr('重试','Try again'),'online')
    else if(!choices.length) {
      let next=day+1
      while(next<=30&&!slots(next).length)next++
      const alt=!tech||moving?[]:slots(day,s,0).slice(0,2)
      const none=by||after?tr('当天没有符合条件的时段','No times match your preferences'):tech?tr(`${escape(staff[tech])} 当天无可约时段`,`${escape(staff[tech])} has no openings that day`):tr('当天无可约时段','No openings that day')
      result=box(`<b>${none}</b>`,'hold')+
        (by||after?wide(tr('清除时间偏好','Clear time preferences'),'by0','light'):'')+
        (alt.length?note(tr('如果不指定美甲师，可以选','With any technician'))+list(alt,'any'):'')+
        (next<=30?`<h3>${dateTxt(next)}${tech?' · '+escape(staff[tech]):''}</h3>`+
          slots(next).slice(0,2).map(v=>wide(`${span(v,duration())} · ${labels[next]||days[next]}`,'next'+next+'-'+v)).join('')+
          wide(tr('查看这一天','See this day'),'day'+next,'light'):note(tr('请换个日期，或致电门店。','Try another date or call us.')))
    } else {
      const shown=suggested(choices)
      const summary=shown.length<choices.length?tr('推荐时段','Suggested times'):tr('可约时段','Openings')
      result=(by?note(tr(`预计 ${clock(by)} 前结束，赶时间请多留几分钟。`,`Estimated finish by ${clock(by)}. Allow extra time if you need to leave promptly.`)):'')+
        `<small class="before-times">${summary}${tech?' · '+escape(staff[tech]):''} · ${tr('下方为预计结束时间','Estimated finish below')}</small>`+list(shown)+
        (choices.length>6?wide(all?tr('收起','Show fewer'):tr(`查看全部 ${choices.length} 个时段`,`All ${choices.length} times`),'all','light'):'')
    }
    return dates+filter+result
  }
  function landing() {
    return options()+picker()+
      (returning?'':`<div class="bl"><p><strong>${tr('第一次来？','First visit?')}</strong><br>${tr('我们会先为你留位。请等门店确认后再出发。','We’ll hold your time for review. Wait for confirmation before coming in.')}</p></div>`)+
      `<small>${tr('以上均为万锦当地时间。','Times are local to Markham.')}</small>`
  }
  function imminent() {
    if(day!==0||chosen-now>15)return ''
    return box(`<b>${tr(`还有 ${chosen-now} 分钟开始`,`Starts in ${minutes(chosen-now)}`)}</b><small>${tr('已经在附近了吗？如果需要马上答复，请致电门店。','Already nearby? Call the salon if you need an answer now.')}</small>`,'hold')
  }
  function form() {
    const submit=returning?tr(`预约 ${clock(chosen)}`,`Book ${clock(chosen)}`):tr(`申请 ${clock(chosen)}`,`Request ${clock(chosen)}`)
    return back(tr('返回时段','Times'),'home')+title(tr('核对预约信息','Review your visit'))+visit()+imminent()+
      `<div class="sample"><small>${tr('示例顾客','Sample guest')}</small><strong>Chloe · ••• 0142</strong><small>${proven?tr('这台设备已验证过示例号码。','Sample number verified on this device.'):tr('仅供体验，不会发送短信。','No text will be sent.')}</small></div>`+
      note(returning?tr('这位老顾客可以直接确认预约。','This returning guest is eligible for instant confirmation.'):tr('首次到店需门店确认。验证手机后仍需等待确认。','First visits need salon approval, even after phone verification.'))+
      main(proven?submit:tr('获取示例验证码','Get sample code'),proven?'send':'getCode')
  }
  function code() {
    return back(tr('核对预约','Review visit'),'details')+title(tr('验证手机号码','Verify your number'))+visit()+
      `<div class="sample"><small>${tr('尾号 0142 的示例验证码','Sample code for ••• 0142')}</small><strong class="otp">123456</strong><small>${tr('无需输入个人信息。不会发送短信。','No personal details needed. No text is sent.')}</small></div>`+
      (saved?note(tr("已更新示例码。","Sample code refreshed.")):'')+note(tr('提交后请等门店确认再出发。','Wait for salon confirmation before heading over.'))+
      main(tr(`使用示例码申请 ${clock(chosen)}`,`Use code & request ${clock(chosen)}`),'verify')+wide(tr('重新获取示例码','Resend sample code'),'resend','light')
  }
  function receipt() {
    if(state==='cancelled'||state==='declined') {
      const declined=state==='declined'
      return title(declined?tr('门店无法接待','The salon couldn’t fit you in'):tr('已取消','Cancelled'))+
        note(`${dateTxt(day)} · ${clock(chosen)} · ${escape(name())}`)+
        note(declined?tr('这个时段没有约成。可以换个时间，或致电门店。','That time is no longer held. Try another time or call the salon.'):tr('已释放原时段。','Your time has been released.'))+
        main(declined?tr('选择其他时间','Choose another time'):tr('重新预约','Start a new visit'),'new')
    }
    const wait=state==='held'
    const status=wait?tr('等待门店确认','Waiting for the salon'):tr('预约已确认','Confirmed')
    const heading=wait?tr(`已为你预留 ${clock(chosen)}`,`${clock(chosen)} is held`):changed?tr('已成功改期','Your visit has moved'):tr('预约成功','You’re booked')
    return badge(status)+title(heading)+
      (wait?box(tr('请等门店确认后再出发。','Please wait for salon confirmation before heading over.'),'hold'):note(tr('万锦店见！如果之后还有安排，请多预留一点时间。','See you at Rainbow Nail, Markham. Allow a little extra time if you have plans afterward.')))+visit()+
      (wait?(linked?main(tr('切换到店主，处理申请','Review as owner'),'owner'):main(tr('模拟门店确认','Simulate approval'),'refresh')):main(tr('预览日历','Calendar preview'),'calendar'))+
      (saved?box(tr("门店已确认这次示例预约。","The salon approved your example visit.")):'')+wide(tr('改期','Change time'),'move')+
      wide(people>1?tr(`取消全部 ${people} 人的预约`,`Cancel all ${people} visits`):tr('取消预约','Cancel visit'),'cancel','light')
  }


  function other() {
    if(phase==='inquiry')return askSalon()
    if(phase==='taken') {
      const near=slots().filter(t=>t!==chosen).sort((a,b)=>Math.abs(a-chosen)-Math.abs(b-chosen)).slice(0,3).sort((a,b)=>a-b)
      return title(tr(`${clock(chosen)} 已被约走`,`${clock(chosen)} was taken`))+note(`${dateTxt(day)} · ${escape(name())} · ${party()}`)+
        (tech&&slots(day,s,0).includes(chosen)?main(tr(`保留 ${clock(chosen)} · 不指定美甲师`,`Keep ${clock(chosen)} · Any technician`),'any'+chosen):'')+
        (near.length?`<h3>${tech?tr(`仍选 ${escape(staff[tech])}`,'Keep '+escape(staff[tech])):tr('相近时段','Nearby times')}</h3>`+list(near):'')+
        note(tr('已保留验证结果。请核对新时间后再提交。','Your number is still verified. Review a new time before submitting.'))+
        wide(tr('查看其他时段','See other times'),'home')
    }
    if(phase==='already')return title(tr('这次预约已存在','You already have this visit'))+visit()+
      note(tr('没有重复预约。如需加人，请致电门店。','No extra booking was made. To add a guest, please call us.'))+main(tr('查看已有预约','View your booking'),'receipt')
    if(phase==='unknown')return title(tr('提交成功了吗？','Did it go through?'))+visit()+
      box(tr('提交后连接中断。请先查看本次预约，避免重复提交。','We lost the connection after you submitted. Check this visit before booking another time.'),'hold')+
      main(tr('查看本次预约','Check this booking'),'receipt')
    if(phase==='only')return title(tr('请致电预约','Let’s book by phone'))+note(tr('致电万锦店，询问这个时段能否预约。','Call our Markham team to ask about this visit.'))+visit()+main(tr('致电万锦店','Call Markham'),'call')
    if(phase==='move')return back(tr('保留原预约','Keep my visit'),'keep')+title(tr('选择新时间','Choose a new time'))+
      box(`<b>${dateTxt(old.day)}</b><br>${span(old.start,duration())}<small>${tr('改期成功前会保留原时段，美甲师不变。','Your current time stays yours until the move succeeds. Same technicians.')}</small>`)+picker(true)
    if(phase==='swap')return back(tr('另选时间','Pick another time'),'move')+title(people>1?tr('全部一起改期？','Move everyone?'):tr('确认改期？','Move your visit?'))+
      note(tr('原时间','Current visit')+' · '+dateTxt(old.day)+' · '+span(old.start,duration()))+visit()+
      (linked?note(tr('改期仅在顾客演示中生效，店主演示保留原预约。','This move is a customer-only example. The owner demo keeps the original visit.')):'')+
      main(tr(`改到 ${clock(chosen)}`,'Move to '+clock(chosen)),'commitMove')+wide(tr('保留原时间','Keep original time'),'keep')
    if(phase==='cancel') {
      const cutoff=clock(chosen-120)
      const warning=tr(`已过 ${cutoff} 的取消期限。现在取消会记一次迟取消，可能影响以后在线预约。`,`The ${cutoff} cancellation cutoff has passed. A late cancellation counts against future online booking.`)
      return title(people>1?tr(`取消全部 ${people} 人的预约？`,`Cancel all ${people} visits?`):tr('确定取消预约？','Cancel this visit?'))+visit()+
        (day===0&&chosen-now<120?box(warning+(people>1?tr('每人都会记一次。',' This applies to each guest.'):'') ,'hold'):note(tr(`${days[day]} ${cutoff} 后取消会被记为迟取消。`,`The late cancellation period starts ${days[day]} at ${cutoff}.`)))+
        main(tr('保留预约','Keep my visit'),'receipt')+wide(people===1?tr('确认取消','Yes, cancel this visit'):tr(`确认取消全部 ${people} 人`,`Yes, cancel all ${people}`),'finalCancel','danger')
    }
    if(phase==='call')return title(tr('致电万锦店','Call Markham'))+box(`<b>(905) 555-0100</b><small>${tr('示例号码，不会拨出电话。','Sample number only. No call placed.')}</small>`)+note(prior==='inquiry'?`${escape(label(catalogue[inquiry]))} · ${priceOf(catalogue[inquiry])}`:`${escape(name())} · ${party()} · ${total()}`)+wide(tr('返回','Back'),'previous')
    if(phase==='calendar')return back(tr('查看预约','Your visit'),'receipt')+title(tr('日历预览','Calendar preview'))+
      box(`<b>Rainbow Nail · ${town}</b><br>${days[day]} · ${span(chosen,duration())}<small>${tr('多伦多时间','Toronto time')} · ${party()}</small>`)+
      note(tr('预览不会写入日历，也不包含姓名、电话或预约链接。','Preview only. Nothing is added to your calendar. No guest name, phone or private booking link.'))+wide(tr('完成','Done'),'receipt')
  }
  function render(preserve='') {
    const focused=host.contains(document.activeElement)
    const contents=phase==='menu'?menu():phase==='land'?landing():phase==='details'?form():phase==='code'?code():phase==='receipt'?receipt():other()
    const phone=`<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round"><path d="M5 3h3l2 5-2.2 2.2a16 16 0 0 0 6 6l2.2-2.2 5 2v3a2 2 0 0 1-2 2C10 20.4 3.6 14 3 5a2 2 0 0 1 2-2Z"/></svg>`
    const brand=phase==='menu'||phase==='inquiry'?'':`<div class="brand"><b>${town}</b>${phase==='land'?btn(tr('服务与价格','Services & prices'),'choose','rn-browse'):''}${phase==='call'?'':btn(phone+tr('致电','Call'),'call','call')}</div>`
    host.innerHTML=`<div class="book" lang="${en?'en':'zh-CN'}" tabindex="-1">${brand}<div class="inside">${contents}</div></div>`
    const app=host.querySelector('.book')
    const previous=preserve?Array.from(app.querySelectorAll('button[data-c],input[name]')).find(el=>(el.dataset.c||el.name)===preserve):null
    if(!previous)host.scrollTop=0
    if(focused) {
      if(!previous&&(host.getBoundingClientRect().top<0||phase==='menu'||phase==='inquiry'))host.scrollIntoView({block:'start'})
      ;(previous||app).focus({preventScroll:true})
    }
  }
  function send() {
    linked=!!isChloe(catalogue[s],day,chosen,people,tech,extra)
    if(linked)tech=lanes.indexOf(cindy)+1
    state=returning?'confirmed':'held'
    phase='receipt'
    draft='normal'
  }
  function checkTechnician(){
    if(tech&&!qualified(lanes[tech-1],catalogue[s],extra)){
      tech=0
      msg='tech'
    }
  }
  host.onsubmit=null
  const refreshList=()=>{
    expanded=-1
    const target=host.querySelector('.rn-results')
    target.innerHTML=results()
    if(target.getBoundingClientRect().top<host.querySelector('.rn-tools').getBoundingClientRect().bottom){
      host.querySelector('.rn-menu-title').scrollIntoView({block:'start'})
    }
  }
  host.oninput=e=>{
    if(e.target.name==='filter'){query=e.target.value;refreshList()}
  }
  host.onchange=e=>{
    if(e.target.name==='category'){category=e.target.value;refreshList();return}
    if(e.target.name==='art'){extra=e.target.checked;msg=false;checkTechnician();all=false;render('art')}
    if(e.target.name==='endBy'){by=Number(e.target.value);after=false;pop='';all=false;render('limits')}
  }
  host.onclick=e=>{
    const a=e.target.closest('button')?.dataset.c
    if(!a)return
    const from=phase
    saved='';msg=false
    const n=Number(a.match(/\d+$/)?.[0])
    let preserve=a
    if(a.startsWith('expand')){
      const current=host.querySelector('.rn-detail[aria-expanded="true"]')
      if(current){
        current.setAttribute('aria-expanded','false')
        host.querySelector('#'+current.getAttribute('aria-controls')).hidden=true
      }
      expanded=expanded===n?-1:n
      if(expanded===n){
        const trigger=e.target.closest('button')
        trigger.setAttribute('aria-expanded','true')
        const content=host.querySelector('#info-'+n)
        content.hidden=false
        const row=trigger.closest('.rn-row')
        row.scrollIntoView({block:'nearest'})
      }
      return
    }
    if(a.startsWith('ask')){inquiry=n;phase='inquiry';menuScroll=window.scrollY}
    else if(a.startsWith('svc')){
      if(!bookable(catalogue[n]))return
      if(s!==n){msg=extra;s=n;extra=false;checkTechnician()}
      phase='land';pop='';all=false;showAbout=false
    }
    else if(a.startsWith('size')){people=n;pop='';preserve='people'}
    else if(a.startsWith('with')){tech=n;pop='';preserve='tech'}
    else if(a.startsWith('day')){day=n;pop='';all=false;preserve=day>1?'dates':a}
    else if(a.startsWith('by')){by=0;after=!!n;pop='';all=false;preserve='limits'}
    else if(a.startsWith('pick')||a.startsWith('any')||a.startsWith('next')) {
      if(a.startsWith('next'))day=Number(a.slice(4).split('-')[0])
      if(a.startsWith('any'))tech=0
      chosen=n;pop='';phase=phase==='move'?'swap':'details'
    } else switch(a) {
      case 'choose':phase='menu';expanded=-1;category='all';query='';break
      case 'info':showAbout=!showAbout;break
      case 'ownerHome':return shared.go('owner','normal')
      case 'clearFilter':query='';category='all';expanded=-1;break
      case 'backMenu':phase='menu';break
      case 'home':phase='land';pop='';break
      case 'people':case 'tech':case 'dates':case 'limits':pop=pop===a?'':a;break
      case 'doneFilter':pop='';preserve='limits';break
      case 'all':all=!all;preserve='limits';break
      case 'online':draft='normal';break
      case 'details':phase='details';break
      case 'getCode':phase='code';break
      case 'verify':proven=true;send();break
      case 'send':if(proven)send();break
      case 'resend':saved='code';break
      case 'refresh':state='confirmed';saved='approved';break
      case 'owner':return shared.go('owner','normal')
      case 'move':if(phase!=='swap')old={day,start:chosen};phase='move';pop='';all=false;break
      case 'commitMove':old=null;changed=true;linked=false;phase='receipt';break
      case 'keep':day=old.day;chosen=old.start;old=null;phase='receipt';break
      case 'cancel':phase='cancel';break
      case 'finalCancel':state='cancelled';if(linked)shared.status=state;phase='receipt';break
      case 'new':
        if(state==='declined')blocked={day,time:chosen,who:tech}
        if(original||linked)tech=0
        phase=first<0?'menu':'land';original=false;linked=false;changed=false;draft='normal';state='held';break
      case 'call':prior=phase;phase='call';break
      case 'previous':phase=prior;break
      case 'receipt':phase='receipt';break
      case 'calendar':phase='calendar';break
    }
    render(phase===from?preserve:'')
    if((a==='choose'||a.startsWith('svc')||a.startsWith('ask'))&&host.getBoundingClientRect().top<0)host.scrollIntoView({block:'start'})
    if(a==='backMenu'){
      window.scrollTo(0,menuScroll)
      host.querySelector('[data-c="ask'+inquiry+'"]')?.focus({preventScroll:true})
    }
    if(a==='clearFilter')host.querySelector('[name=filter]')?.focus({preventScroll:true})
  }
  if(resume) {
    ;({s,day,people,tech,extra,by,after,all,query,category,inquiry,expanded,menuScroll,showAbout,pop,phase,msg,saved,chosen,blocked,prior,state,draft,proven,old,changed,linked,original}=resume)
  } else if(first<0&&!original)phase='menu'
  else if(['code','taken','already','only','move','unknown','cancel'].includes(scene)) {
    phase=scene
    proven=scene!=='code'
    if(['already','move','cancel','unknown'].includes(scene))state='confirmed'
    if(scene==='taken'){
      if(named)tech=lanes.findIndex((_,i)=>slots(day,s,i+1).includes(chosen))+1
      blocked={day,time:chosen,who:tech};draft='normal'
    }
    if(scene==='move')old={day,start:chosen}
  } else if(scene==='receipt') {
    phase='receipt';linked=!!shared;state=shared?.status||'held';proven=true
    tech=lanes.indexOf(cindy)+1
  } else if(['confirmed','held'].includes(scene)) {
    phase='receipt';state=scene;proven=true
  } else if(reference||(layout==='menu'&&!returning&&!pair))phase='menu'
  render()
  return ()=>({s,day,people,tech,extra,by,after,all,query,category,inquiry,expanded,menuScroll,showAbout,pop,phase,msg,saved,chosen,blocked,prior,state,draft,proven,old,changed,linked,original})

}
