// Presentation layer shared by the workspace navigation and dashboard.
const glyphs = {
  dash:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  proj:'M3 21h18 M5 21V8l8-5v18 M13 10l6 3v8 M8 10v2m0 3v2m8-2v2',
  cust:'M16 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2 M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 5q5 3 0 7m1 3q4 1 3 6',
  lead:'M3 4h18l-7 9v5l-4 2v-7z',
  meet:'M8 3v3M16 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1z M8 12h3v3H8z',
  cont:'M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8m-8 4h6',
  res:'M4 5h16v16H4z M8 3v5m8-5v5M4 10h16 M8 15l3 3 5-5',
  acct:'M3 7h18v13H3z M3 7l14-4v4 M16 12h5v4h-5z',
  inbox:'M3 14l3-9h12l3 9v6H3z M3 14h5l2 3h4l2-3h5',
  brief:'M6 3h8l4 4v14H6z M14 3v4h4 M8 11h8 M8 15h5',
  legal:'M12 3v17m-6 1h12M3 7l18-2 M6 7l-3 7h6zm12-2-3 8h6z',
  rep:'M4 3v17h17 M8 16v-4m5 4V7m5 9v-6',
  list:'M9 6h12M9 12h12M9 18h12 M3 6h1m-1 6h1m-1 6h1',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v6l4 2'
};
function uiIcon(key) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[key]}"/></svg>`;
}
function setMenu(open) {
  document.querySelector('#shell aside').classList.toggle('expanded',open);
  document.querySelector('#menuToggle').setAttribute('aria-expanded',String(open));
}
document.querySelector('#menuToggle').onclick = e => setMenu(e.currentTarget.getAttribute('aria-expanded') !== 'true');
function workspaceNav(nav, active) {
  const groups=[['فضای کار',['dash','inbox','brief']],['فروش و املاک',['lead','meet','cust','proj','res','cont']],['مالی و سازمان',['acct','legal','rep']]];
  return groups.map(([title,keys])=>{
    const links=keys.map(key=>nav.find(([k])=>k===key)).filter(Boolean);
    if(!links.length)return '';
    return `<div class="nav-group"><span>${title}</span>${links.map(([key,label])=>`<button type="button" class="nav ${active===key?'on':''}" ${active===key?'aria-current="page"':''} onclick="go('${key}')">${uiIcon(key)}${label}${key==='inbox'||key==='dash'?'<b class="notice-count" hidden></b>':''}</button>`).join('')}</div>`;
  }).join('');
}
function metric(label,value,unit,icon,tone) {
  return `<article class="metric ${tone}"><div><i>${uiIcon(icon)}</i><span>${label}</span></div><strong>${money(value)}</strong> <small>${unit}</small></article>`;
}
function inventoryPanel(units) {
  const states=[['free','آزاد'],['res','رزرو'],['sold','فروخته‌شده']];
  const counts=states.map(([key])=>units.filter(u=>u.st===key).length);
  const degrees=n=>units.length?n*360/units.length:0;
  return `<section class="ws-panel"><header><h3>وضعیت واحدها</h3>${can('proj')?`<button onclick="go('proj')">مشاهده پروژه‌ها ‹</button>`:''}</header><div class="inventory"><div class="ring" style="--free:${degrees(counts[0])}deg;--held:${degrees(counts[0]+counts[1])}deg;${units.length?'':'background:var(--line)'}"><div><b>${F(units.length)}</b><small>کل واحدها</small></div></div><div class="legend">${states.map(([key,label],i)=>`<div><i class="dot-${key}"></i><span>${label}</span><b>${F(counts[i])}</b></div>`).join('')}</div></div></section>`;
}
let queuePeriod='all';
function updateQueue(period) {
  queuePeriod=period;
  document.querySelector('#workQueue').innerHTML=queueContent(dueList());
}
function queueContent(items) {
  const periods=[['all','همه',()=>true],['late','عقب‌افتاده',x=>x.d<0],['today','امروز',x=>x.d===0],['soon','پیش رو',x=>x.d>0]];
  const tabs=periods.map(([key,label,match])=>`<button aria-pressed="${queuePeriod===key}" onclick="updateQueue('${key}')">${label} <b>${F(items.filter(match).length)}</b></button>`).join('');
  const groups=periods.slice(1).filter(([key])=>queuePeriod==='all'||queuePeriod===key);
  return `<header><h3>صف پیگیری</h3></header><div class="queue-tabs">${tabs}</div>${items.length?'<input class="queue-search" type="search" aria-label="جستجو در پیگیری‌ها" placeholder="جستجو در پیگیری‌ها…" oninput="filt(this.value)">':''}`+
    (groups.map(([,label,match])=>compactQueue(label,items.filter(match))).join('')||'<div class="queue-empty">'+uiIcon('list')+'<strong>پیگیری در این بازه ندارید</strong><span>موعد اقساط، رزروها و تماس بعدی سرنخ‌ها اینجا نمایش داده می‌شود.</span></div>');
}
const openCount=stats=>['new','working'].reduce((n,k)=>n+(stats[k]?.count||0),0);
function refreshCaseCounts() {
  refreshLegalDesk();
  if(typeof deskRefresh==='function'&&document.querySelector('#main .desk-ui')){
    deskRefresh();
  }else{
    const queue=$('#workQueue');
    if(queue&&!queue.closest('.desk-ui')){
      const groups=queue.querySelectorAll('.queue-group,.queue-empty');
      const fresh=document.createElement('div');fresh.innerHTML=queueContent(dueList());
      groups.forEach(el=>el.remove());queue.append(...fresh.querySelectorAll('.queue-group,.queue-empty'));
    }
    const mine=document.getElementById('assignedPreview');
    if(mine){const html=assignedPreview();if(mine.lastPreview!==html){mine.innerHTML=html;mine.lastPreview=html}}
  }
  const notices=document.querySelector('#main .desk-notices');
  if(notices&&typeof deskNoticesPanel==='function'){
    const html=deskNoticesPanel();
    if(html)notices.outerHTML=html;
    else notices.remove();
  }
  const inbox=document.querySelector('#openInbox'),legal=document.querySelector('#openLegal');
  if(inbox)inbox.textContent=F(inboxScoped(WORK,'tome').filter(c=>c.status!=='done').length);
  if(legal)legal.textContent=F(openCount(LEGAL_STATS));
}
function deskDate(){
  return new Intl.DateTimeFormat('fa-IR',{dateStyle:'full'}).format(new Date());
}
function deskTop(label){
  return `<div class="desk-top"><span>فضای کار / <b>${label}</b></span><time>${uiIcon('res')}${deskDate()}</time></div>`;
}
function caseDue(c){
  const next=lastFollowOf(c)?.next;
  return next?diff(next):null;
}
function deskNoticesPanel(){
  if(typeof canInbox!=='function'||!canInbox()||typeof assignedPreview!=='function')return '';
  return `<section class="ws-panel desk-notices" id="deskNotices"><header><h3>ارجاع‌های نیازمند مشاهده</h3><button type="button" onclick="go('inbox')">صندوق ارجاعات ‹</button></header><div id="assignedPreview">${assignedPreview()}</div></section>`;
}
function legalDash(){
  return deskTop('میز کار حقوقی')+'<h2>ارجاعات و مطالبات حقوقی</h2>'+(typeof deskNoticesPanel==='function'?deskNoticesPanel():'')+'<div id="legalDesk">'+legalDeskBody()+'</div>';
}
function contractsDash(){
  const drafts=S.cfg?.drafts||[];
  const bare=S.contracts.filter(c=>!(c.inst||[]).length);
  const late=S.contracts.filter(c=>(c.inst||[]).some(i=>!i.paid&&diff(i.date)<0));
  const recent=[...S.contracts].sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,6);
  return `${deskTop('میز کار قراردادها')}
    <section class="desk-cover contract-cover"><div><h2>ثبت و پیگیری قرارداد</h2><p>${esc(actor())}، از اینجا قرارداد جدید را ثبت کنید و پرونده‌هایی که هنوز جدول اقساط یا پیگیری ندارند را کامل کنید.</p><div class="cover-actions">${canAct('cont_add')?'<button onclick="addC()">＋ ثبت قرارداد</button>':''}${canAct('cust_write')?'<button onclick="addCu()">＋ مشتری</button>':''}<button onclick="go('cont')">فهرست قراردادها</button></div></div></section>
    <div class="metrics">${metric('قراردادهای ثبت‌شده',S.contracts.length,'قرارداد','cont','blue')}${metric('پیش‌نویس باز',drafts.length,'پیش‌نویس','list','honey')}${metric('بدون جدول اقساط',bare.length,'قرارداد','clock','rose')}${metric('قسط معوق',late.length,'قرارداد','legal','jade')}</div>
    <div class="desk-actions">
      ${canAct('cont_add')?`<button type="button" class="desk-action" onclick="addC()"><i>${uiIcon('cont')}</i><b>ثبت قرارداد جدید</b><span>انتخاب واحد، خریدار و برنامه پرداخت</span></button>`:''}
      ${canAct('cont_edit')?`<button type="button" class="desk-action" onclick="go('cont')"><i>${uiIcon('list')}</i><b>ویرایش قراردادها</b><span>اصلاح مشخصات، اقساط و متن سند</span></button>`:''}
      ${can('cont')&&!canAct('cont_edit')?`<button type="button" class="desk-action" onclick="go('cont')"><i>${uiIcon('cont')}</i><b>مشاهده قراردادها</b><span>بدون امکان تغییر یا ثبت پرداخت</span></button>`:''}
      ${canAct('cust_write')?`<button type="button" class="desk-action" onclick="go('cust')"><i>${uiIcon('cust')}</i><b>مشتریان قرارداد</b><span>ثبت خریدار و باز کردن پرونده</span></button>`:''}
    </div>
    <div class="desk-grid"><section class="ws-panel"><header><h3>آخرین قراردادها</h3><button onclick="go('cont')">همه ‹</button></header>${recent.length?`<div class="follow-list">${recent.map(c=>`<button type="button" class="follow-item" onclick="go('cd','${c.id}')"><span><b>${esc(c.no)}</b><small>${esc(custLabel(cust(c.cust)))} — ${esc(unitTxt(c.proj,c.unit))}</small></span><em>${F(c.date)}</em></button>`).join('')}</div>`:'<div class="queue-empty">'+uiIcon('cont')+'<strong>هنوز قراردادی ثبت نشده</strong><span>اولین قرارداد را از دکمه بالا بسازید.</span></div>'}</section>
    <div class="desk-rail">${canInbox()?'<section class="ws-panel"><header><h3>ارجاع‌های نیازمند مشاهده</h3></header><div id="assignedPreview">'+assignedPreview()+'</div></section>':''}<section class="ws-panel"><header><h3>نیازمند تکمیل</h3></header>${bare.length?bare.slice(0,5).map(c=>`<button class="rail-link" onclick="go('cd','${c.id}')">${uiIcon('clock')}${esc(c.no)} <b>بدون قسط</b> ‹</button>`).join(''):'<p class="desk-note">قرارداد بدون برنامه اقساط ندارید.</p>'}${late.length?`<p class="desk-note">${F(late.length)} قرارداد قسط سررسیدشده دارد. پیگیری مالی فقط اگر اجازه ثبت پرداخت داشته باشید ممکن است.</p>`:''}</section></div></div>`;
}
function manageDash() {
  if(typeof deskManageHtml==='function')return deskManageHtml();
  const units=S.projects.flatMap(p=>p.units||[]);
  const due=dueList();
  const paid=sum(S.contracts,paidSum);
  const total=sum(S.contracts,c=>c.total);
  return `${deskTop('میز کار')}
    <section class="desk-cover"><div><h2>میز کار فروش و پیگیری</h2><p>${esc(actor())}، امروز ${F(due.filter(x=>x.d===0).length)} مورد سررسید و ${F(due.filter(x=>x.d<0).length)} پیگیری عقب‌افتاده دارید.</p><div class="cover-actions">${canAct('lead_write')?'<button onclick="addL()">＋ ثبت سرنخ</button>':''}${canRefer()?'<button onclick="openReferDialog()">ارجاع جدید</button>':''}</div></div></section>
    <div class="metrics">${metric('واحد قابل فروش',units.filter(u=>u.st==='free').length,'واحد','proj','jade')}${metric('قراردادهای ثبت‌شده',S.contracts.length,'قرارداد','cont','blue')}${metric('مبلغ وصول‌شده',paid,'تومان','acct','honey')}${metric('مانده مطالبات',total-paid,'تومان','clock','rose')}</div>
    <div class="desk-grid"><section id="workQueue" class="ws-panel">${queueContent(due)}</section><div class="desk-rail">${canInbox()?`<section class="ws-panel"><header><h3>ارجاع‌های نیازمند مشاهده</h3></header><div id="assignedPreview">${assignedPreview()}</div></section>`:''}${inventoryPanel(units)}
    ${canInbox()?`<section class="ws-panel"><header><h3>ارجاعات</h3></header><button class="rail-link" onclick="go('inbox')">${uiIcon('inbox')}ارجاعات باز من <b id="openInbox">${F(inboxScoped(WORK,'tome').filter(c=>c.status!=='done').length)}</b> ‹</button></section>`:''}
    </div></div>`;
}
function dash(){
  const kind=typeof dashKind==='function'?dashKind():'manage';
  if(kind==='sales')return salesDash();
  if(kind==='legal')return legalDash();
  if(kind==='contracts')return contractsDash();
  return manageDash();
}

function projectCard(project,index) {
  const units=project.units||[];
  const free=units.filter(u=>u.st==='free').length;
  const reserved=units.filter(u=>u.st==='res').length;
  const width=count=>units.length?count*100/units.length:0;
  return `<button type="button" class="project-card" data-project="${index}" onclick="go('pd',S.projects[${index}].id)">
    <div class="project-heading"><i class="project-symbol">${uiIcon('proj')}</i><strong>${esc(project.name)}</strong></div>
    <p>${esc(project.addr||'نشانی ثبت نشده')}</p>
    <div class="project-data"><b>${F(free)} واحد آزاد</b><span>از ${F(units.length)} واحد</span></div>
    <div class="project-bar" aria-hidden="true"><i class="dot-free" style="width:${width(free)}%"></i><i class="dot-res" style="width:${width(reserved)}%"></i><i class="dot-sold" style="width:${width(units.length-free-reserved)}%"></i></div>
    <div class="project-foot">مسئول بازدید — ${esc(project.vcName||'تعیین نشده')} ${esc(F(project.vcPhone||''))}<br>ارزش کل واحدها — ${T(sum(units,u=>u.total))}</div></button>`;
}
function filterProjects() {
  const query=nm(N(document.querySelector('#projectQuery').value));
  const onlyFree=document.querySelector('#onlyFree').checked;
  let count=0;
  document.querySelectorAll('[data-project]').forEach(card=>{
    const p=S.projects[Number(card.dataset.project)];
    const text=[p.name,p.addr,p.vcName,p.vcPhone,...p.units.map(u=>u.no)].join(' ');
    card.hidden=!nm(N(text)).includes(query)||(onlyFree&&!p.units.some(u=>u.st==='free'));
    if(!card.hidden)count++;
  });
  document.querySelector('#projectNoMatch').hidden=count>0;
}
function projV() {
  return `<div class="top"><h2>پروژه‌ها و واحدها</h2><div class="cover-tools">${canAct('proj_write')?'<button class="pri" onclick="addP()">＋ پروژه جدید</button>':''}</div></div>
  ${S.projects.length?`<div class="project-tools"><input id="projectQuery" type="search" aria-label="جستجوی پروژه" placeholder="نام پروژه، نشانی، مسئول بازدید یا شماره واحد" oninput="filterProjects()"><label><input type="checkbox" id="onlyFree" onchange="filterProjects()"> دارای واحد آزاد</label></div><div class="cards">${S.projects.map(projectCard).join('')}</div><div id="projectNoMatch" class="empty" hidden>پروژه‌ای با این مشخصات پیدا نشد.</div>`:empty('هنوز پروژه‌ای ثبت نشده است.')}`;
}

let CUST_FILTER='all',CUST_Q='';
const CU_SVG={
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  back:'<path d="m9 6 6 6-6 6"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  check:'<path d="m5 12 5 5 9-10"/>',
  wallet:'<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4z"/><path d="M4 7l11-3v3M16 14h2"/>',
  key:'<circle cx="8" cy="14" r="4"/><path d="m11 11 8-8M16 6l3 3"/>',
  flag:'<path d="M5 21V4h12l-2 4 2 4H5"/>',
  chat:'<path d="M4 5h16v11H9l-5 4z"/>',
  bld:'<path d="M5 21V5l7-2v18M12 8h7v13M8 9h1M8 13h1M8 17h1M15 12h1M15 16h1"/>',
  folder:'<path d="M3 6h6l2 2h10v11H3z"/>',
  doc:'<path d="M7 3h8l4 4v14H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  user:'<circle cx="12" cy="8" r="3.5"/><path d="M5.5 19.5c1.6-3.2 4-4.8 6.5-4.8s4.9 1.6 6.5 4.8"/>',
  cal:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
  clock:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l3 1.5"/>'
};
function cuIcon(name,size=18){
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${CU_SVG[name]||''}</svg>`;
}
function custKycGap(c){
  const k=c.kyc||{};
  return (typeof KY!=='undefined'?KY:[]).filter(x=>!k[x]).length>0;
}
function custOwned(c){return (S.contracts||[]).filter(x=>ownerList(x).some(o=>o.customer===c.id))}
function custPaidAmt(c){
  return sum(S.contracts||[],x=>sum(x.inst||[],i=>sum(receipts(x,i).filter(p=>p.owner===c.id&&paymentSettlement.settled(p)),p=>p.amt))+sum((x.movements||[]).filter(m=>m.type==='in'&&paymentSettlement.settled(m)&&ownerOn(x,m.date)===c.id),m=>m.amt));
}
function custRemainAmt(cs){return sum(cs,x=>Math.max(0,(x.total||0)-paidSum(x)))}
function custPayPct(paid,remain){const t=paid+remain;return t?Math.round(paid/t*100):0}
function custBar(pct){return `<span class="bar"><u style="width:${Math.max(0,Math.min(100,pct))}%"></u></span>`}
function setCustFilter(f){CUST_FILTER=f;render()}
function customerRow(person) {
  const id=person.id;
  const cs=custOwned(person);
  const paid=custPaidAmt(person);
  const remain=custRemainAmt(cs);
  const pct=custPayPct(paid,remain);
  const incomplete=custKycGap(person);
  const actions=canAct('cust_write')||canAct('cont_add')||canAct('res_write')?`<details class="mn action-menu" onclick="event.stopPropagation()"><summary aria-label="عملیات">${cuIcon('more')}</summary><div>
    ${canAct('cust_write')?`<button type="button" onclick="editCu('${id}')">ویرایش مشخصات</button>`:''}
    ${canAct('cont_add')?`<button type="button" onclick="addC({cust:'${id}'})">ثبت قرارداد</button>`:''}
    ${canAct('res_write')?`<button type="button" onclick="addR({cust:'${id}'})">ثبت رزرو</button>`:''}
    ${canAct('cust_write')?`<button type="button" class="x" onclick="delCu('${id}')">حذف مشتری</button>`:''}</div></details>`:'';
  const progress=cs.length
    ?`<div class="cs"><div class="pl"><span>${F(cs.length)} قرارداد</span><b>${F(pct)}٪ پرداخت</b></div>${custBar(pct)}<small>مانده ${money(remain)} تومان</small></div>`
    :`<div class="cs"><small class="nc">بدون قرارداد</small></div>`;
  return `<article data-open-card class="card cu no-av" tabindex="0" data-id="${esc(id)}" data-s="${esc(N([person.name,person.nick,person.nid,person.phone].join(' ')))}" data-c="${cs.length?1:0}" data-k="${incomplete?1:0}">
    <button type="button" class="cu-hit" data-card-primary onclick="go('cv','${id}')" aria-label="پرونده ${esc(custLabel(person))}"></button>
    <div class="cm"><h3>${custLabelHtml(person)}</h3>
      <small>${cuIcon('phone',13)}${person.phone?`<span class="ph">${esc(F(person.phone))}</span>`:''}${person.nid?`<i>·</i>کد ملی ${esc(F(person.nid))}`:''}</small></div>
    ${progress}${actions}
  </article>`;
}
function custV() {
  const rows=S.customers||[];
  const nAll=rows.length;
  const nC=rows.filter(c=>custOwned(c).length).length;
  const nN=nAll-nC;
  const nK=rows.filter(custKycGap).length;
  const chips=[['all','همه',nAll],['c','دارای قرارداد',nC],['n','بدون قرارداد',nN],['k','مدارک ناقص',nK]]
    .map(([k,l,n])=>`<button type="button" class="${CUST_FILTER===k?'on':''}" onclick="setCustFilter('${k}')">${l}<small>${F(n)}</small></button>`).join('');
  return `<div class="cust-ui">
    <div class="top">
      <div><h1>مشتریان</h1><p>${F(nAll)} مشتری</p></div>
      ${canAct('cust_write')?`<div class="head-acts"><button type="button" class="btn pri" onclick="addCu()">${cuIcon('plus',16,2)}<span>مشتری جدید</span></button></div>`:''}
    </div>
    <div class="tools">
      <label class="search">${cuIcon('search',20)}<input id="custQuery" type="search" value="${esc(CUST_Q)}" aria-label="جستجو" placeholder="جستجو با نام، نام مستعار، کد ملی یا شماره همراه" oninput="filterPeople(this.value)"></label>
    </div>
    ${nAll?`<div class="chips">${chips}</div><div class="grid" id="custGrid">${rows.map(customerRow).join('')}</div><div class="empty" id="noPeople" hidden>${cuIcon('search',40)}مشتری‌ای با این مشخصات پیدا نشد.</div>`:empty('هنوز مشتری‌ای ثبت نشده است.')}
  </div>`;
}
function filterPeople(query) {
  CUST_Q=query||'';
  const n=nm(N(CUST_Q)).replace(/\s+/g,''),d=n.replace(/\D/g,'');
  let visible=0;
  document.querySelectorAll('#custGrid .cu').forEach(row=>{
    const s=nm(N(row.dataset.s||''));
    const matchQ=!n||s.includes(n)||(d&&s.replace(/\D/g,'').includes(d));
    const matchF=CUST_FILTER==='all'||(CUST_FILTER==='c'&&row.dataset.c==='1')||(CUST_FILTER==='n'&&row.dataset.c==='0')||(CUST_FILTER==='k'&&row.dataset.k==='1');
    const show=matchQ&&matchF;
    row.hidden=!show;
    if(show)visible++;
  });
  const none=document.querySelector('#noPeople');
  if(none)none.hidden=visible>0;
}

let RES_UI={proj:'all',flt:'all',q:'',sort:'due'};
const RES_FILTERS=[['all','همه'],['active','فعال'],['near','مهلت نزدیک'],['overdue','معوق'],['cancelling','در حال لغو'],['done','مختومه']];
const resBil=n=>{const v=Number(n)||0;return F((v/1e9).toFixed(1)).replace('.','٫')};
const resAmt=n=>F(Math.round(Number(n)||0).toLocaleString('en-US'));
const resIcon=(k,s=18,w=1.7)=>{
  const P={plus:'M12 5v14M5 12h14',search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-3.5-3.5',chevL:'m15 6-6 6 6 6'};
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${P[k]||''}"/></svg>`;
};
function resKind(r){
  if(r.st==='cancelling')return'cancelling';
  if(r.st==='cancel'||r.st==='conv')return'done';
  const rem=Math.max(0,reserveTotal(r)-rPaid(r));
  const days=diff(r.deadline);
  if(r.st==='active'&&rem>0&&days<0)return'overdue';
  if(r.st==='active'&&rem>0&&days<=7)return'near';
  return'active';
}
function resStatus(r){
  const st=resKind(r);
  if(st==='cancelling'){
    const step=r.cancel?CS[r.cancel.h.length]:'';
    return{st,l:step?`لغو · ${step}`:(RS.cancelling||'در حال لغو')};
  }
  if(st==='done')return{st:r.st==='conv'?'conv':'cancel',l:RS[r.st]||'مختومه'};
  if(st==='overdue')return{st,l:'مهلت گذشته'};
  if(st==='near')return{st,l:'مهلت نزدیک'};
  return{st:'active',l:RS.active||'فعال'};
}
function resInFilter(r,f){
  const st=resKind(r);
  if(f==='all')return true;
  if(f==='active')return st==='active';
  return st===f;
}
function resUnitLabel(r){
  const u=unitOf(r.proj,r.unit);
  return'واحد '+(u.no||'بدون شماره');
}
function setResProj(id){RES_UI.proj=id||'all';RES_UI.flt='all';render()}
function setResFilter(f){RES_UI.flt=f||'all';render()}
function setResSort(v){RES_UI.sort=v||'due';render()}
function setResQuery(v){
  RES_UI.q=v||'';
  const root=document.querySelector('#main .res-ui');
  if(!root)return render();
  const pos=document.activeElement===root.querySelector('#resQ')?root.querySelector('#resQ').selectionStart:null;
  render();
  const q=document.querySelector('#resQ');
  if(q&&pos!=null){q.focus();try{q.setSelectionRange(pos,pos)}catch(e){}}
}
function resetResFilters(){RES_UI.q='';RES_UI.flt='all';render()}
function resRowHtml(r){
  const paid=rPaid(r),total=reserveTotal(r),rem=Math.max(0,total-paid);
  const pct=total?Math.min(100,Math.round(100*paid/total)):0;
  const status=resStatus(r),st=status.st,kind=resKind(r);
  const person=cust(r.cust);
  const days=diff(r.deadline);
  let dueTxt='';
  if(kind==='done')dueTxt=r.st==='conv'?'تبدیل به قرارداد':'لغو و تسویه';
  else if(kind==='cancelling')dueTxt=r.cancel?.date?`درخواست ${F(r.cancel.date)}`:'';
  else if(kind==='overdue'&&r.deadline)dueTxt=`مهلت گذشته ${F(r.deadline)}`;
  else if(r.deadline)dueTxt=`مهلت ${F(r.deadline)}${days===0?' · امروز':days>0&&days<=7?` · ${F(days)} روز مانده`:''}`;
  const search=N([resUnitLabel(r),r.no,person.name,person.nick,person.phone,(proj(r.proj)||{}).name||'',RS[r.st]||''].join(' '));
  return `<button type="button" class="row" data-id="${esc(r.id)}" data-s="${esc(search)}" onclick="go('rd','${r.id}')">
    <span class="party"><b>${custLabelHtml(person)}</b><small>${person.phone?esc(F(person.phone)):'—'}</small></span>
    <span class="main"><span class="ov">رزرونامه</span><span class="tt">${esc(F(resUnitLabel(r)))}</span><span class="cno"><bdi>${esc(F(r.no))}</bdi></span></span>
    <span class="money"><span class="amt num">${resAmt(total)}<em>تومان</em></span>
      <span class="pg"><span class="bar2"><i style="width:${pct}%"></i></span><span class="num">${F(pct)}٪</span></span>
      <span class="rest num">${rem?`مانده ${resAmt(rem)}`:'مانده‌ای ندارد'}</span></span>
    <span class="stc"><span class="st ${st}">${esc(status.l)}</span>${dueTxt?`<span class="due num ${kind==='overdue'?'bad':''}">${dueTxt}</span>`:''}</span>
    <span class="chev">${resIcon('chevL',16,1.8)}</span></button>`;
}
function reservationCard(r,index){return resRowHtml(r)}
function filterBookings(){setResQuery(document.querySelector('#resQ')?.value||'')}
function res(){
  const projects=S.projects||[];
  const all=S.reservations||[];
  const ui=RES_UI;
  const write=canAct('res_write');
  const scope=ui.proj==='all'?all:all.filter(r=>r.proj===ui.proj);
  const tot=sum(scope,reserveTotal);
  const paid=sum(scope,rPaid);
  const lateN=scope.filter(r=>resKind(r)==='overdue').length;
  const qq=N(ui.q).toLowerCase().trim();
  const cmp={
    due:(a,b)=>(a.deadline||'۹')<(b.deadline||'۹')?-1:1,
    amount:(a,b)=>reserveTotal(b)-reserveTotal(a),
    rem:(a,b)=>(reserveTotal(b)-rPaid(b))-(reserveTotal(a)-rPaid(a)),
    new:(a,b)=>String(a.date||a.deadline||'')<String(b.date||b.deadline||'')?1:-1
  };
  const list=scope.filter(r=>resInFilter(r,ui.flt)&&(!qq||N([resUnitLabel(r),r.no,custLabel(cust(r.cust)),cust(r.cust).phone,(proj(r.proj)||{}).name||'',RS[r.st]||''].join(' ')).toLowerCase().includes(qq)))
    .sort(cmp[ui.sort]||cmp.due);
  const groups=(ui.proj==='all'?projects:projects.filter(p=>p.id===ui.proj))
    .map(p=>[p,list.filter(r=>r.proj===p.id)])
    .filter(g=>g[1].length);
  const orphan=list.filter(r=>!projects.some(p=>p.id===r.proj));
  if(orphan.length)groups.push([{id:'',name:'بدون پروژه'},orphan]);
  const pjItem=(id,name,rows)=>`<button type="button" class="pj ${ui.proj===id?'cur':''}" aria-current="${ui.proj===id}" onclick="setResProj('${esc(id)}')"><span class="nm">${esc(name)}</span>${rows.some(r=>resKind(r)==='overdue')?'<span class="al" title="دارای مهلت گذشته"></span>':''}<span class="n num">${F(rows.length)}</span></button>`;
  const colsH=`<div class="cols"><span>طرف رزرو</span><span>واحد</span><span>مبلغ و وصول</span><span>وضعیت</span><span></span></div>`;
  return `<div class="res-ui">
    <header class="head">
      <div><h1>رزرونامه‌ها</h1><p class="num">${F(all.length)} رزرو ثبت‌شده در ${F(projects.length)} پروژه</p></div>
      <div class="head-acts">
        <button type="button" class="btn" onclick="chkF()">استعلام فیش</button>
        ${write?`<button type="button" class="btn" onclick="cfgR()">تنظیمات</button>`:''}
        ${write?`<button type="button" class="btn pri" onclick="addR()">${resIcon('plus',16,2)}رزرو جدید</button>`:''}
      </div>
    </header>
    <div class="layout">
      <nav class="nav" aria-label="پروژه‌ها"><div class="nav-t"><span>پروژه‌ها</span></div>${pjItem('all','همه پروژه‌ها',all)}<div class="pj-sep"></div>${projects.map(p=>pjItem(p.id,p.name,all.filter(r=>r.proj===p.id))).join('')}</nav>
      <div class="res-body">
        <div class="scope"><h2>${ui.proj==='all'?'همه پروژه‌ها':esc((proj(ui.proj)||{}).name||'پروژه')}</h2><small class="num">${F(scope.length)} رزرو</small></div>
        <section class="kpi" aria-label="خلاصه">
          <div><small>مجموع رزروها</small><b class="num">${resBil(tot)}<em>میلیارد تومان</em></b></div>
          <div><small>وصول‌شده</small><b class="num">${resBil(paid)}<em>میلیارد تومان</em></b><div class="sub num">${tot?F(Math.round(paid/tot*100))+'٪ از کل':'—'}</div></div>
          <div><small>مانده</small><b class="num">${resBil(Math.max(0,tot-paid))}<em>میلیارد تومان</em></b></div>
          <div><small>مهلت گذشته</small><b class="num">${F(lateN)}</b><div class="sub">${lateN?`<span class="hint-late">نیازمند پیگیری</span>`:'بدون معوقه'}</div></div>
        </section>
        <div class="bar">
          <label class="search">${resIcon('search',17)}<input id="resQ" type="search" value="${esc(ui.q)}" placeholder="جستجوی واحد، شماره رزرو، نام یا همراه…" aria-label="جستجو" oninput="setResQuery(this.value)"></label>
          <label class="sort"><span>مرتب‌سازی</span><select id="resSort" onchange="setResSort(this.value)">
            <option value="due" ${ui.sort==='due'?'selected':''}>نزدیک‌ترین مهلت</option>
            <option value="amount" ${ui.sort==='amount'?'selected':''}>بیشترین مبلغ</option>
            <option value="rem" ${ui.sort==='rem'?'selected':''}>بیشترین مانده</option>
            <option value="new" ${ui.sort==='new'?'selected':''}>جدیدترین</option>
          </select></label>
        </div>
        <div class="chips" role="tablist">${RES_FILTERS.map(([k,l])=>{const n=scope.filter(r=>resInFilter(r,k)).length;return`<button type="button" class="cchip ${ui.flt===k?'cur':''}" role="tab" aria-selected="${ui.flt===k}" onclick="setResFilter('${k}')"><span>${l}</span><em class="num">${F(n)}</em></button>`}).join('')}</div>
        ${all.length?(groups.length?groups.map(([p,items])=>{
          const rem=sum(items,r=>Math.max(0,reserveTotal(r)-rPaid(r)));
          return `<section class="grp">
            <div class="grp-h"><h3>${esc(p.name)}<span class="num">${F(items.length)} رزرو</span></h3>
              <div class="meta num"><span>مانده <b>${resBil(rem)} میلیارد تومان</b></span>${ui.proj==='all'&&p.id?`<button type="button" class="link" onclick="setResProj('${esc(p.id)}')">فقط این پروژه</button>`:''}</div></div>
            <div class="card">${colsH}${items.map(resRowHtml).join('')}</div></section>`;
        }).join(''):`<div class="card empty"><h3>رزروی پیدا نشد</h3><p>جستجو یا فیلتر را تغییر دهید.</p><button type="button" class="btn" onclick="resetResFilters()">پاک کردن فیلترها</button></div>`)
        :`<div class="card empty"><h3>هنوز رزروی ثبت نشده است</h3><p>اولین رزرونامه را ثبت کنید.</p>${write?`<button type="button" class="btn pri" onclick="addR()">${resIcon('plus',16,2)}رزرو جدید</button>`:''}</div>`}
      </div>
    </div>
  </div>`;
}
