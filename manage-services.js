// The editor keeps unsaved input separate from the catalogue until Save.
function manageServices(root, ctx, initial={}) {
  const {en,t,esc,canEdit,services,groups,saveService,notify}=ctx
  let query=initial?.query || '', filter=initial?.filter || 'all'
  let draft=initial?.draft || null, returnY=initial?.returnY || 0
  const name=s=>en?s.en||s.zh:s.zh||s.en
  const about=s=>s.about?.[en?0:1] || s.about?.[en?1:0] || ''
  const extras=s=>s?.extras??(s?.extra?[s.extra]:[])
  const connected=s=>!s?[]:s.group==='addons'
    ?services.filter(item=>extras(item).includes(s.id)).map(item=>item.id)
    :extras(s)
  const status=s=>s.active===false?'hidden':s.group==='addons'?'addon':
    s.online===false?'phone':!s.min || s.price==null?'incomplete':'online'
  const labels={
    online:t('Online booking','可在线预约'),phone:t('Phone only','仅电话预约'),
    hidden:t('Hidden','已隐藏'),addon:t('Add-on','附加项目'),incomplete:t('Missing price or time','缺少价格或时长')
  }
  const cost=s=>{
    if(s.price==null)return t('Ask for price','询价')
    const dollars='$'+(Number.isInteger(s.price)?s.price:s.price.toFixed(2))
    return s.from?t('From '+dollars,dollars+' 起'):dollars
  }
  const minutes=s=>s.min?s.min+t(' min',' 分钟'):''
  const option=(key,label,selected)=>`<option value="${esc(key)}" ${key===selected?'selected':''}>${esc(label)}</option>`
  const options=(entries,selected)=>Object.entries(entries).map(([k,v])=>option(k,v,selected)).join('')
  const normal=v=>String(v).normalize('NFKC').toLowerCase().replace(/[’']/g,'').replace(/[$,]/g,'').replace(/[-+&]/g,' ').trim()
  function matches(s){
    if(filter!=='all' && s.group!==filter && status(s)!==filter && !(filter==='phone'&&status(s)==='incomplete'))return false
    const haystack=normal([s.en,s.zh,groups[s.group],s.price,...(s.about||[])].join(' '))
    return normal(query).split(/\s+/).every(word=>haystack.includes(word))
  }
  function results(){
    const items=services.filter(matches)
    const listing=root.querySelector('.mg-list')
    const count=key=>items.filter(s=>status(s)===key).length
    const online=count('online'), phone=count('phone')+count('incomplete'), hidden=count('hidden'), addons=count('addon')
    root.querySelector('[role="status"]').textContent=query||filter!=='all'
      ?t(`${items.length} of ${services.length} items`,`共 ${services.length} 项，显示 ${items.length} 项`)
      :[t(`${online} online`,`${online} 项可在线预约`),t(`${phone} phone only`,`${phone} 项仅电话预约`),
        addons&&t(`${addons} add-on${addons===1?'':'s'}`,`${addons} 项附加服务`),
        hidden&&t(`${hidden} hidden`,`${hidden} 项已隐藏`)].filter(Boolean).join(' · ')
    listing.innerHTML=items.map(s=>{
      const state=status(s)
      const tag=state==='incomplete'?(s.min?t('Call · Add price','电话预约 · 待填价格'):t('Call · Add duration','电话预约 · 待填时长')):labels[state]
      const linked=connected(s).length
      const countText=s.group==='addons'?t(`${linked} service${linked===1?'':'s'}`,`适用 ${linked} 项服务`)
        :linked?t(`${linked} add-on${linked===1?'':'s'}`,`${linked} 项附加项目`):''
      const details=[groups[s.group],minutes(s),state==='addon'?'':tag,countText].filter(Boolean)
      return `<button type="button" class="mg-row" data-edit-service="${esc(s.id)}">
        <span class="mg-grow"><b>${esc(name(s))}</b><small>${esc(details.join(' · '))}</small></span>
        <span class="mg-end">${esc(cost(s))}</span><span class="mg-chevron" aria-hidden="true">›</span>
      </button>`
    }).join('') || `<p>${t('No matching services.','没有找到相关服务。')}</p>
      <button type="button" class="mg-secondary" data-clear>${t('Clear filters','清除筛选')}</button>`
  }
  function list(focusId){
    draft=null
    const search=t('Search services','搜索服务')
    const filters={all:t('All services','全部服务'),online:labels.online,phone:labels.phone,incomplete:labels.incomplete,hidden:labels.hidden}
    root.innerHTML=`<div class="mg-head ms-head">
      <div><h2 tabindex="-1">${t('Services & prices','服务与价格')}</h2><p class="mg-muted" role="status"></p></div>
      ${canEdit?`<div class="ms-create">
        <button type="button" class="mg-secondary" data-add-addon>+ ${t('Add-on','附加项目')}</button>
        <button type="button" class="mg-primary" data-add-service>+ ${t('Add service','添加服务')}</button>
      </div>`:''}
    </div>
    <div class="mg-tools">
      <input type="search" name="search" placeholder="${search}" aria-label="${search}" value="${esc(query)}" autocomplete="off">
      <select name="filter" aria-label="${t('Filter services','筛选服务')}">
        ${options(filters,filter)}<optgroup label="${t('Category','类别')}">${options(groups,filter)}</optgroup>
      </select>
    </div><div class="mg-list"></div>`
    const field=root.querySelector('[name=search]')
    const select=root.querySelector('[name=filter]')
    field.oninput=()=>{query=field.value;results()}
    select.onchange=()=>{filter=select.value;results()}
    root.querySelector('.mg-list').onclick=e=>{
      const button=e.target.closest('button')
      if(!button)return
      if(button.hasAttribute('data-clear')){
        query=field.value=''
        filter=select.value='all'
        results()
        field.focus()
      }else open(services.find(s=>s.id===button.dataset.editService))
    }
    if(canEdit){
      root.querySelector('[data-add-service]').onclick=()=>open()
      root.querySelector('[data-add-addon]').onclick=()=>open(undefined,true)
    }
    results()
    if(focusId!==undefined){
      const target=Array.from(root.querySelectorAll('[data-edit-service]')).find(el=>el.dataset.editService===focusId)
      window.scrollTo(0,returnY)
      const focus=target || root.querySelector('[data-add-service]') || field
      focus.focus({preventScroll:true})
      focus.scrollIntoView({block:'nearest'})
    }
  }

  function open(s,addExtra=false){
    if(!s&&!canEdit)return
    returnY=window.scrollY
    draft={
      id:s?.id || '',en:s?.en || '',zh:s?.zh || '',
      aboutEn:s?.about?.[0] || '',aboutZh:s?.about?.[1] || '',
      group:s?.group || (addExtra?'addons':Object.hasOwn(groups,filter)&&filter!=='addons'?filter:'mani'),
      priceType:s&&s.price==null?'ask':s?.from?'from':'fixed',
      price:String(s?.price??''),min:String(s?.min??''),
      linked:[...connected(s)],
      visibility:s?.active===false?'hidden':s?.online===false&&s.group!=='addons'?'phone':'online'
    }
    renderDetail()
    root.querySelector('h2').focus({preventScroll:true})
    root.scrollIntoView({block:'start'})
  }
  function linkedItems(s){
    if(!s)return ''
    const addon=s.group==='addons'
    const linked=services.filter(item=>connected(s).includes(item.id))
    if(!linked.length)return ''
    const prefix=addon?t('Offered with','适用项目'):t('Optional add-ons','可选附加项目')
    const names=linked.map(item=>name(item)+(item.active===false?t(' (hidden)','（已隐藏）'):''))
    return `<p class="mg-muted">${prefix} · ${esc(names.join(t(', ','、')))}</p>`
  }
  function linkEditor(addon){
    const choices=services.filter(item=>(item.group==='addons')!==addon)
    if(!choices.length)return ''
    const title=addon?t('Offer with these services','适用的服务'):t('Optional add-ons','可选附加项目')
    const search=t('Find a service','查找服务')
    return `<details class="ms-links" ${addon||draft.open?'open':''}>
      <summary>${title} <span class="mg-chip" data-count></span></summary>
      <p class="mg-muted">${addon?t('Select one or more services. Guests can combine extras. Each one adds time and price.','选择一项或多项服务。顾客可选多个附加项目，价格和时长会相加。')
        :t('Each extra adds to the price and time. Only qualified technicians will appear.','选中的附加项目会增加价格和时长。仅显示能做这些项目的技师。')}</p>
      ${addon?`<input type="search" data-lookup placeholder="${search}" aria-label="${search}" autocomplete="off">`:''}
      <div class="ms-options">${choices.map(item=>`<label class="mg-check">
        <input type="checkbox" data-link value="${esc(item.id)}" ${draft.linked.includes(item.id)?'checked':''}>
        <span>${esc(name(item))}${!item.active?' · '+labels.hidden:''}</span>
        ${addon?'':`<small>${esc(cost(item))} · +${minutes(item)}</small>`}
      </label>`).join('')}
      <p class="mg-muted" data-no-result hidden>${t('No matching services.','没有找到相关服务。')}</p></div>
    </details>`
  }
  function renderDetail(){
    const s=services.find(item=>item.id===draft.id)
    if(!s && (draft.id || !canEdit))return list()
    if(!canEdit){
      const details=[groups[s.group],minutes(s),labels[status(s)]].filter(Boolean).join(' · ')
      root.innerHTML=`<button type="button" class="mg-plain">${t('‹ Services','‹ 服务列表')}</button>
        <div class="mg-form"><div class="mg-head"><h2 tabindex="-1">${esc(name(s))}</h2><b>${esc(cost(s))}</b></div>
        <p class="mg-muted">${esc(details)}</p>
        <p>${esc(about(s)||t('No description yet.','暂无服务说明。'))}</p>${linkedItems(s)}</div>`
      root.querySelector('button').onclick=()=>list(s.id)
      return
    }
    const addon=draft.group==='addons'
    const categories=Object.fromEntries(Object.entries(groups).filter(([key])=>key!=='addons'))
    const priceTypes={fixed:t('Fixed','固定价格'),from:t('Starting at','起价')}
    if(!addon)priceTypes.ask=t('Ask for price','询价')
    const visibility=addon?{online:t('Shown with services','在适用项目下显示')}:
      {online:t('Online when ready','信息完整时可在线预约'),phone:t('Phone only','仅电话预约')}
    visibility.hidden=t('Hidden from menu','从菜单隐藏')
    const field=(label,content)=>`<label class="mg-field">${label}${content}</label>`
    const pair=(a,b)=>`<div class="mg-pair">${a}${b}</div>`
    const select=(key,label,opts)=>field(label,`<select name="${key}">${options(opts,draft[key])}</select>`)
    const names=[
      field(t('English name','英文名称'),`<input name="en" lang="en" maxlength="120" value="${esc(draft.en)}">`),
      field(t('Chinese name','中文名称'),`<input name="zh" lang="zh-Hans" maxlength="120" value="${esc(draft.zh)}">`)
    ]
    const descriptions=[
      field(t('English description','英文说明'),`<textarea name="aboutEn" lang="en" maxlength="1000" rows="4">${esc(draft.aboutEn)}</textarea>`),
      field(t('Chinese description','中文说明'),`<textarea name="aboutZh" lang="zh-Hans" maxlength="1000" rows="4">${esc(draft.aboutZh)}</textarea>`)
    ]
    const title=addon?s?t('Edit add-on','编辑附加项目'):t('New add-on','新增附加项目')
      :s?t('Edit service','编辑服务'):t('Add service','添加服务')
    root.innerHTML=`<form class="mg-form" data-service-editor novalidate>
      <div class="mg-head"><h2 tabindex="-1">${title}</h2></div>
      ${pair(...(en?names:names.reverse()))}
      ${pair(addon?field(t('Category','类别'),`<input value="${esc(groups.addons)}" disabled>`):select('group',t('Category','类别'),categories),
        field(t('Duration (min)','时长（分钟）'),`<input type="number" inputmode="numeric" name="min" min="1" max="540" step="1" placeholder="${t('Not set','未设置')}" value="${esc(draft.min)}">`))}
      ${pair(select('priceType',t('Pricing','定价方式'),priceTypes),
        field(t('Price (CAD)','价格（加元）'),`<input type="number" inputmode="decimal" name="price" min="0" max="99999.99" step=".01" value="${esc(draft.price)}">`))}
      ${select('visibility',t('Customer menu','顾客菜单'),visibility)}
      <p class="mg-note" data-service-status aria-live="polite"></p>
      ${linkEditor(addon)}
      ${pair(...(en?descriptions:descriptions.reverse()))}
      <p class="mg-muted">${t('Descriptions are optional. If you enter only one language, both menus will use it.','服务说明选填。只填写一种语言时，两种语言的菜单都会显示同一份内容。')}</p>
      <p id="mg-service-error" class="mg-error" role="alert" hidden></p>
      <div class="mg-actions">
        <button type="button" class="mg-secondary" data-cancel>${t('Cancel','取消')}</button>
        <button type="submit" class="mg-primary">${addon?t('Save add-on','保存附加项目'):t('Save service','保存项目')}</button>
      </div>
    </form>`
    const form=root.querySelector('form')
    const error=form.querySelector('[role=alert]')
    const info=form.querySelector('[data-service-status]')
    const input=key=>form.elements.namedItem(key)
    const links=form.querySelector('.ms-links')
    const choices=Array.from(form.querySelectorAll('[data-link]'))
    const lookup=form.querySelector('[data-lookup]')
    if(lookup)lookup.oninput=()=>{
      const words=normal(lookup.value).split(/\s+/)
      choices.forEach(box=>{
        const item=services.find(s=>s.id===box.value)
        const full=normal([item.en,item.zh,groups[item.group]].join(' '))
        box.closest('label').hidden=!words.every(word=>full.includes(word))
      })
      form.querySelector('[data-no-result]').hidden=choices.some(box=>!box.closest('label').hidden)
    }
    function update(){
      for(const field of form.elements)if(field.name && !field.disabled)draft[field.name]=field.value
      draft.linked=choices.filter(input=>input.checked).map(input=>input.value)
      if(links){
        draft.open=links.open
        links.querySelector('[data-count]').textContent=String(draft.linked.length)
      }
      const ask=draft.priceType==='ask'
      if(input('price').disabled!==ask)input('price').value=ask?'':draft.price
      input('price').disabled=ask
      const qualified=ctx.team.filter(person=>person.active && (!person.skills || person.skills.includes(draft.id)))
      const fits=qualified.some(person=>person.shifts.some(shift=>shift && shift.end-shift.start>=Number(draft.min)))
      const message=draft.visibility==='hidden'
        ?t('Customers won’t see this item. You can show it again here.','顾客看不到此项目。之后可在这里重新显示。')
        :addon&&!draft.linked.length?t('Choose at least one service below to offer this add-on.','在下方勾选至少一项服务，才能提供此附加项目。')
        :addon?t('The extra applies to new visits. Existing appointments keep their price and time.','适用于新预约。已有预约保留原有价格和时长。')
        :draft.visibility==='phone'?t('Customers can see this service and call to book.','顾客可以查看此服务并致电预约。')
        :ask||!draft.min||!draft.price?t('Phone only until you enter both a price and a duration.','填写价格和时长后才可在线预约，目前仅可致电预约。')
        :!qualified.length?t('After saving, assign this service to a technician in Team to open booking times.','保存后，请在团队中为技师添加此项服务，才能开放预约时段。')
        :!fits?t('No qualified technician has a shift long enough. Check the duration or adjust shifts in Team.','符合条件的技师都没有足够长的班次。请核对时长或在团队中调整排班。')
        :t('Customers can book online when a technician is available.','有美甲师可接待时，顾客可以在线预约。')
      if(info.textContent!==message)info.textContent=message
    }
    function invalid(key,message){
      const field=key&&input(key)
      if(field)field.closest('.mg-pair').after(error)
      else form.querySelector('.mg-actions').before(error)
      error.hidden=false
      error.textContent=message
      if(field){
        field.setAttribute('aria-invalid','true')
        field.setAttribute('aria-describedby',error.id)
        field.focus()
      }
      error.scrollIntoView({block:'center'})
    }
    form.querySelector('[data-cancel]').onclick=()=>list(draft.id)
    form.oninput=form.onchange=()=>{
      error.hidden=true
      const invalidField=form.querySelector('[aria-invalid]')
      invalidField?.removeAttribute('aria-invalid')
      invalidField?.removeAttribute('aria-describedby')
      update()
    }
    update()
    form.onsubmit=e=>{
      e.preventDefault()
      update()
      const english=draft.en.trim(), chinese=draft.zh.trim()
      if(!english&&!chinese)return invalid(en?'en':'zh',t('Enter a service name in English or Chinese.','请填写英文或中文服务名称。'))
      const min=draft.min===''?null:Number(draft.min)
      const price=draft.priceType==='ask'?null:Number(draft.price)
      if(!input('min').validity.valid || addon&&!min)
        return invalid('min',t('Enter a whole number of minutes from 1 to 540.','时长须为 1 至 540 的整数分钟。'))
      if(price!=null && (!draft.price || !input('price').validity.valid))
        return invalid('price',t('Enter a price from $0 to $99,999.99 with up to two decimal places.','请填写 0 到 99,999.99 加元的价格，最多保留两位小数。'))
      if(addon&&draft.visibility!=='hidden'&&!draft.linked.length){
        if(links)links.open=true
        invalid(null,t('Select at least one service or hide the add-on for now.','请选择至少一项适用服务，或暂时隐藏此附加项目。'))
        if(links){links.before(error);error.scrollIntoView({block:'center'})}
        return
      }
      const a=draft.aboutEn.trim(), b=draft.aboutZh.trim()
      const item={...s,group:draft.group,en:english||chinese,zh:chinese||english,
        about:a||b?[a||b,b||a]:undefined,price,from:draft.priceType==='from',min,
        active:draft.visibility!=='hidden',online:draft.visibility==='online',
        ...(addon?{appliesTo:draft.linked}:{extras:draft.linked})}
      const result=saveService(item)
      if(!result.ok)return invalid(null,result.error)
      if(!matches(result.item)){query='';filter='all'}
      list(result.item.id)
      notify(t(`${name(result.item)} saved.`,`已保存${name(result.item)}。`))
    }
  }

  if(draft)renderDetail()
  else list()
  return ()=>({query,filter,draft:draft&&{...draft},returnY})
}
