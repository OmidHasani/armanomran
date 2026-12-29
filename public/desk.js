/* Manage desk UI — exact mock layout, live CRM data */
let DESK_PERIOD='all', DESK_Q='', DESK_SHOW_ALL_N=false, DESK_EXPAND={}, DESK_POP=null;
const DESK_PREVIEW=3;
const DESK_IC={
  dash:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  proj:'M3 21h18 M5 21V8l8-5v18 M13 10l6 3v8 M8 10v2m0 3v2m8-2v2',
  cont:'M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8m-8 4h6',
  acct:'M3 7h18v13H3z M3 7l14-4v4 M16 12h5v4h-5z',
  inbox:'M3 14l3-9h12l3 9v6H3z M3 14h5l2 3h4l2-3h5',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v6l4 2',
  cash:'M3 7h18v10H3z M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4 M6 10v.01M18 14v.01',
  phone:'M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  plus:'M12 5v14M5 12h14',dots:'M5 12h.01M12 12h.01M19 12h.01',check:'m5 12 5 5 9-10',
  search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-3.5-3.5',
  calendar:'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16',
  swap:'M7 4 3 8l4 4 M3 8h14 M17 20l4-4-4-4 M21 16H7',
  file:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5',
  chevL:'m15 6-6 6 6 6',chevR:'m9 6 6 6-6 6',chevD:'m6 9 6 6 6-6',chevU:'m6 15 6-6 6 6',
  res:'M4 5h16v16H4z M8 3v5m8-5v5M4 10h16 M8 15l3 3 5-5'
};
const deskIc=(k,s=18,w=1.7)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${DESK_IC[k]||DESK_IC.dash}"/></svg>`;
const deskB=n=>{const v=Number(n)||0;return F((v/1e9).toFixed(1)).replace('.','٫')};
const deskBucket=x=>x.d<0?'late':x.d===0?'today':'soon';
const deskDayLabel=x=>x.d<0?F(-x.d)+' روز تأخیر':x.d===0?'امروز':F(x.d)+' روز مانده';
const deskKindIc={'قسط':'cash','مهلت رزرو':'res','تکمیل وجه؛ تعیین تکلیف':'res','لغو رزرو':'res','پیگیری سرنخ':'phone','قرار ملاقات':'clock'};
const deskFirstName=()=>{
  const n=String(actor()||ME.name||ME.username||'').trim();
  return n.split(/\s+/)[0]||'همکار';
};
function deskGreeting(){
  const h=new Date().getHours();
  return h<5?'شب بخیر':h<12?'صبح بخیر':h<17?'ظهر بخیر':h<20?'عصر بخیر':'شب بخیر';
}
function deskDue(){return typeof dueList==='function'?dueList():[]}
function deskNotices(){
  return (WORK||[]).flatMap(c=>(c.notices||[]).map(n=>({c,n}))).sort((a,b)=>String(b.n.at||'').localeCompare(String(a.n.at||'')));
}
function deskUnits(){
  const units=(S.projects||[]).flatMap(p=>p.units||[]);
  return {
    free:units.filter(u=>u.st==='free').length,
    res:units.filter(u=>u.st==='res').length,
    sold:units.filter(u=>u.st==='sold').length,
    all:units.length
  };
}
function deskReferred(x){
  const key=typeof queueKey==='function'?queueKey(x):'';
  if(!key)return false;
  if(referredSources&&referredSources.has(key))return true;
  return [...(LEGAL||[]),...(WORK||[])].some(c=>c.sourceKey===key);
}
function deskFind(id){return deskDue().find(x=>(typeof queueKey==='function'?queueKey(x):'')===id)}
function deskOpenItem(x){
  if(!x)return;
  if(x.cid)return go('cd',x.cid);
  if(x.rid)return go('rd',x.rid);
  if(x.lid)return go('lv',x.lid);
  if(typeof x.go==='string'&&x.go.startsWith('go(')){try{return Function(x.go)()}catch(_){}}
}
function deskClosePop(){DESK_POP&&DESK_POP.remove();DESK_POP=null}
function deskPop(anchor,items){
  deskClosePop();
  const m=document.createElement('div');m.className='desk-pop';m.setAttribute('role','menu');
  m.innerHTML=items.map(i=>i==='-'?'<hr>':`<button type="button" role="menuitem">${i.ic?deskIc(i.ic,16):''}${esc(i.l)}</button>`).join('');
  document.body.appendChild(m);DESK_POP=m;
  const r=anchor.getBoundingClientRect(),w=m.offsetWidth,h=m.offsetHeight;
  let left=r.left+r.width/2<innerWidth/2?r.left:r.right-w;left=Math.max(8,Math.min(left,innerWidth-w-8));
  let top=r.bottom+6;if(top+h>innerHeight-8)top=Math.max(8,r.top-h-6);
  m.style.left=left+'px';m.style.top=top+'px';
  const real=items.filter(x=>x!=='-');
  [...m.querySelectorAll('button')].forEach((b,i)=>{b.onclick=()=>{deskClosePop();real[i].f()}});
}

function deskHeaderHtml(due){
  const today=due.filter(x=>x.d===0).length,late=due.filter(x=>x.d<0).length;
  const date=new Intl.DateTimeFormat('fa-IR',{dateStyle:'full'}).format(new Date());
  const msg=(today||late)
    ?`امروز <b class="t">${F(today)} مورد سررسید</b> و <b class="l">${F(late)} پیگیری عقب‌افتاده</b> دارید.`
    :'همه‌ی پیگیری‌ها مرتب است؛ کار امروز تمام شده.';
  return `<header class="hd"><div><small>${deskIc('calendar',15)}<span>${date}</span></small><h1>${deskGreeting()}، ${esc(deskFirstName())}</h1><p>${msg}</p></div>
    <div class="hd-a">
      ${canRefer()?`<button type="button" class="btn" data-a="newref">${deskIc('swap',16,1.8)}ارجاع جدید</button>`:''}
      ${canAct('lead_write')&&op('lead_create')?`<button type="button" class="btn pri" data-a="newlead">${deskIc('plus',16,2)}ثبت سرنخ</button>`:''}
    </div></header>`;
}
function deskKpiHtml(due){
  const u=deskUnits(),paid=sum(S.contracts||[],paidSum),total=sum(S.contracts||[],c=>c.total),remain=Math.max(0,total-paid);
  const tot=paid+remain,pct=tot?Math.round(paid/tot*100):0,late=due.filter(x=>x.d<0).length;
  return `<section class="card kpi" aria-label="شاخص‌ها">
    <div><div class="kp-h"><span class="kp-i">${deskIc('proj',17)}</span>واحد قابل فروش</div><b class="num">${F(u.free)}<em>واحد</em></b><div class="ft num">از ${F(u.all)} واحد پروژه‌ها</div></div>
    <div><div class="kp-h"><span class="kp-i b">${deskIc('cont',17)}</span>قراردادهای ثبت‌شده</div><b class="num">${F((S.contracts||[]).length)}<em>قرارداد</em></b><div class="ft">&nbsp;</div></div>
    <div><div class="kp-h"><span class="kp-i w">${deskIc('acct',17)}</span>مبلغ وصول‌شده</div><b class="num">${deskB(paid)}<em>میلیارد تومان</em></b><div class="mbar"><i style="width:${pct}%"></i></div><div class="ft num">${F(pct)}٪ از کل مطالبات</div></div>
    <div><div class="kp-h"><span class="kp-i r">${deskIc('clock',17)}</span>مانده مطالبات</div><b class="num">${deskB(remain)}<em>میلیارد تومان</em></b>${late?`<div class="ft-late num">${F(late)} پیگیری عقب‌افتاده</div>`:`<div class="ft">بدون عقب‌افتادگی</div>`}</div>
  </section>`;
}
function deskLinkedCase(x){
  const key=typeof queueKey==='function'?queueKey(x):'';
  if(!key)return null;
  return [...(LEGAL||[]),...(WORK||[])].find(c=>c.sourceKey===key)||null;
}
function deskRowHtml(x){
  const id=queueKey(x),b=deskBucket(x),referred=deskReferred(x),linked=deskLinkedCase(x);
  let primary='پرونده',act='open',pri=false;
  if(x.pid&&canAct('pay_add')){primary='ثبت پرداخت';act='pay';pri=true}
  else if(x.lid&&canAct('lead_write')&&(op('lead_follow')||op('lead_stage'))){primary='ثبت پیگیری';act='follow';pri=true}
  else if(linked&&canInbox()){primary='پیگیری ارجاع';act='refcase';pri=true}
  return `<div class="qr ${b}" data-id="${esc(id)}"><span class="qi ${b}">${deskIc(deskKindIc[x.k]||'file',18)}</span>
    <div class="qm"><b class="w">${esc(F(x.who))}</b><span class="tag">${esc(x.k)}</span>${referred?'<span class="tag ref">ارجاع‌شده</span>':''}<small>${esc(F(x.desc||''))}</small>
      <div class="qmeta num"><span class="dl ${b}">${deskDayLabel(x)}</span><span>${F(x.date||'')}</span>${x.amt!=null?`<span class="am">مانده <b>${money(x.amt)}</b> تومان</span>`:''}</div></div>
    <div class="qb">
      <button type="button" class="btn sm ${pri?'pri':''}" data-a="${act}" data-id="${esc(id)}">${primary}</button>
      <button type="button" class="btn xs" data-a="rowmenu" data-id="${esc(id)}" aria-label="گزینه‌های بیشتر">${deskIc('dots',18,2.2)}</button>
    </div></div>`;
}
function deskToggleGroup(k){
  if(!k)return;
  DESK_EXPAND[k]=!DESK_EXPAND[k];
  deskRefreshQueue();
}
function deskGroupBlock(k,l,it){
  const open=!!DESK_EXPAND[k]||!!DESK_Q.trim();
  const shown=open?it:it.slice(0,DESK_PREVIEW);
  const rest=it.length-shown.length;
  const more=rest>0
    ?`<button type="button" class="more q-more q-fade" data-a="moreQ" data-k="${esc(k)}" aria-expanded="false">
        <span class="q-arr" aria-hidden="true">${deskIc('chevD',17,2.4)}</span>
        <span class="q-more-t"><b>${F(rest)} مورد دیگر</b><small>برای دیدن بقیه بزنید</small></span>
        <span class="cv num">${F(it.length)} مورد</span>
      </button>`
    :(open&&it.length>DESK_PREVIEW&&!DESK_Q.trim()
      ?`<button type="button" class="more q-more is-open" data-a="moreQ" data-k="${esc(k)}" aria-expanded="true">
          <span class="q-arr" aria-hidden="true">${deskIc('chevU',17,2.4)}</span>
          <span class="q-more-t"><b>نمایش کمتر</b><small>جمع کردن فهرست</small></span>
        </button>`
      :'');
  return `<div class="qg${rest>0?' has-more':''}" data-g="${esc(k)}"><div class="gh ${k}"><span>${l}</span><small class="num">${F(it.length)} مورد</small></div>${shown.map(deskRowHtml).join('')}${more}</div>`;
}
function deskQueueHtml(due){
  const P=[['all','همه',()=>true],['late','عقب‌افتاده',x=>x.d<0],['today','امروز',x=>x.d===0],['soon','پیش رو',x=>x.d>0]];
  const qq=nm(N(DESK_Q.trim()));
  const hit=x=>!qq||nm(N([x.who,x.desc,x.k,x.ph].join(' '))).includes(qq);
  const groups=P.slice(1).filter(([k])=>DESK_PERIOD==='all'||DESK_PERIOD===k)
    .map(([k,l,m])=>[k,l,due.filter(x=>m(x)&&hit(x)).sort((a,b)=>a.d-b.d)])
    .filter(g=>g[2].length);
  const body=groups.map(([k,l,it])=>deskGroupBlock(k,l,it)).join('')
    ||`<div class="qe"><div class="ic">${deskIc('check',26,1.8)}</div><b>${qq?'نتیجه‌ای پیدا نشد':'پیگیری در این بازه ندارید'}</b><span>${qq?'عبارت دیگری را جستجو کنید.':'موعد اقساط، رزروها و تماس بعدی سرنخ‌ها اینجا نمایش داده می‌شود.'}</span></div>`;
  return `<div class="ph"><h2>صف پیگیری<small class="num">${F(due.length)} مورد باز</small></h2></div>
    <div class="qtb"><div class="seg" role="group" aria-label="بازه">${P.map(([k,l,m])=>`<button type="button" class="${DESK_PERIOD===k?'cur':''}" data-a="per" data-k="${k}" aria-pressed="${DESK_PERIOD===k}">${k!=='all'?`<span class="d ${k}"></span>`:''}${l}<small class="num">${F(due.filter(m).length)}</small></button>`).join('')}</div>
      ${due.length?`<label class="search">${deskIc('search',15)}<input id="deskQ" type="search" value="${esc(DESK_Q)}" placeholder="جستجو در پیگیری‌ها…" aria-label="جستجو"></label>`:''}</div>
    <div id="deskQBody">${body}</div>`;
}
function deskNoticeWhen(at){
  if(!at)return '';
  const t=Date.parse(at);if(!Number.isFinite(t))return '';
  const mins=Math.round((Date.now()-t)/6e4);
  if(mins<1)return 'همین الان';
  if(mins<60)return F(mins)+' دقیقه پیش';
  const hrs=Math.round(mins/60);
  if(hrs<24)return F(hrs)+' ساعت پیش';
  const days=Math.round(hrs/24);
  if(days<7)return F(days)+' روز پیش';
  try{return new Intl.DateTimeFormat('fa-IR',{month:'short',day:'numeric'}).format(new Date(t))}catch(_){return ''}
}
function deskNoticeHtml({c,n}){
  const title=c.title||(c.customer&&typeof custLabel==='function'?custLabel(c.customer):'')||kindLabel(c.kind);
  const by=n.by||c.referredBy||'سامانه';
  const follow=n.kind==='follow'||n.kind==='outgoing';
  const hot=c.priority==='high';
  const when=deskNoticeWhen(n.at);
  const unit=(typeof caseUnitsLabel==='function'?caseUnitsLabel(c):c.currentUnitName)||'';
  return `<article class="nt ${follow?'nt-f':''}${hot?' hot':''}" data-a="opennt" data-cid="${esc(c.id)}" data-key="${esc(n.key)}">
    <div class="nt-top">
      <span class="nt-k ${follow?'f':''}">${follow?'پیگیری جدید':'ارجاع جدید'}</span>
      ${hot?'<span class="nt-hot">فوری</span>':''}
      ${when?`<time class="nt-when num" datetime="${esc(n.at||'')}">${esc(when)}</time>`:''}
    </div>
    <b class="nt-t">${esc(title)}</b>
    ${n.excerpt?`<p class="nt-x">${esc(n.excerpt)}</p>`:''}
    <div class="nt-meta">
      <span class="nt-by"><i>${esc(String(by).trim()[0]||'؟')}</i><span>${esc(by)}${unit?`<small>${esc(unit)}</small>`:''}</span></span>
      <button type="button" class="seen" data-a="seen" data-cid="${esc(c.id)}" data-key="${esc(n.key)}" aria-label="ثبت مشاهده">${deskIc('check',14,2.2)}مشاهده کردم</button>
    </div>
  </article>`;
}
function deskNoticesHtml(){
  if(!canInbox())return '';
  const list=deskNotices();
  const preview=DESK_PREVIEW;
  const first=DESK_SHOW_ALL_N?list:list.slice(0,preview);
  const rest=list.length-first.length;
  const body=list.length
    ? `<div class="nt-list${rest>0?' has-more':''}">${first.map(deskNoticeHtml).join('')}</div>`+
      (rest>0
        ?`<button type="button" class="more q-fade nt-fade" data-a="moreNt" aria-expanded="false"><span class="q-arr" aria-hidden="true">${deskIc('chevD',17,2.4)}</span><span class="q-more-t"><b>${F(rest)} اعلان دیگر</b><small>برای دیدن بقیه بزنید</small></span><span class="cv num">${F(list.length)} مورد</span></button>`
        :(DESK_SHOW_ALL_N&&list.length>preview?`<button type="button" class="more is-open" data-a="moreNt" aria-expanded="true"><span class="q-arr" aria-hidden="true">${deskIc('chevU',17,2.4)}</span><span class="q-more-t"><b>نمایش کمتر</b><small>جمع کردن فهرست</small></span></button>`:''))
    : `<div class="clear"><span class="ic">${deskIc('check',18,1.8)}</span><div><b>همه‌چیز دیده‌شده</b><span>ارجاع تازه‌ای برای بررسی ندارید.</span></div></div>`;
  return `<section class="card nt-panel" id="deskNotices">
    <div class="ph">
      <h2>ارجاع‌های نیازمند مشاهده${list.length?`<small class="nt-cnt num">${F(list.length)}</small>`:''}</h2>
      ${canInbox()?`<button type="button" class="link" data-a="go" data-n="inbox">صندوق ارجاعات ‹</button>`:''}
    </div>
    ${body}
  </section>`;
}
async function deskSeeNotice(btn,cid,key){
  const card=btn?.closest('.nt');
  if(card)card.classList.add('out');
  btn.disabled=true;
  try{
    await api('/api/workcases/'+cid+'/seen',{method:'POST',body:JSON.stringify({key})});
    const item=WORK.find(c=>c.id===cid);
    if(item)item.notices=(item.notices||[]).filter(n=>n.key!==key);
    if(typeof updateReferralAlerts==='function')updateReferralAlerts();
    if(typeof refreshCaseCounts==='function')refreshCaseCounts();
    toast('مشاهدهٔ ارجاع ثبت شد');
    setTimeout(()=>deskRefreshPanels(),240);
  }catch(e){
    if(card)card.classList.remove('out');
    btn.disabled=false;
    if(e.message!=='auth')toast(e.message);
  }
}
function deskInventoryHtml(){
  const u=deskUnits(),total=u.all,n=total||1,pct=total?Math.round(u.sold/n*100):0;
  const r=58,C=2*Math.PI*r,gap=total?4.5:0;
  const segs=[
    {k:'sold',v:u.sold,c:'var(--desk-acc)'},
    {k:'res',v:u.res,c:'var(--desk-warn)'},
    {k:'free',v:u.free,c:'color-mix(in srgb,var(--desk-mut) 42%,var(--desk-line))'},
  ];
  let off=0;
  const arcs=segs.map(s=>{
    if(!s.v)return'';
    const len=s.v/n*C;
    const draw=Math.max(0,len-(segs.filter(x=>x.v).length>1?gap:0));
    const o=off;off+=len;
    return `<circle class="sale-arc" cx="70" cy="70" r="${r}" stroke="${s.c}" stroke-dasharray="${draw.toFixed(2)} ${(C-draw).toFixed(2)}" stroke-dashoffset="${(-o).toFixed(2)}"/>`;
  }).join('');
  const row=(k,label,count,tone)=>`
    <div class="sale-row">
      <span class="sale-dot ${k}"></span>
      <span class="sale-lab">${label}</span>
      <b class="num">${F(count)}</b>
      <small class="num">${total?F(Math.round(count/n*100))+'٪':'—'}</small>
      <i class="sale-bar" aria-hidden="true"><u class="${tone}" style="width:${total?Math.max(count?6:0,Math.round(count/n*100)):0}%"></u></i>
    </div>`;
  const openN=canInbox()?inboxScoped(WORK||[],'tome').filter(c=>c.status!=='done').length:0;
  return `<section class="card" id="deskInv" style="overflow:hidden">
    <div class="ph"><h2>وضعیت واحدها</h2>${can('proj')||canAct('proj_write')?`<button type="button" class="link" data-a="go" data-n="proj">مشاهده پروژه‌ها ‹</button>`:''}</div>
    <div class="inv"><div class="sale" role="img" aria-label="وضعیت فروش: ${F(pct)} درصد فروخته‌شده، ${F(u.sold)} از ${F(total)} واحد">
      <div class="sale-ring">
        <svg viewBox="0 0 140 140" aria-hidden="true"><circle class="sale-track" cx="70" cy="70" r="${r}"/>${arcs}</svg>
        <div class="sale-core num"><b>${F(pct)}<em>٪</em></b><small>فروخته‌شده</small><span>${F(u.sold)} از ${F(total)} واحد</span></div>
      </div>
      <div class="sale-legend num">${row('sold','فروخته',u.sold,'sold')}${row('res','رزرو',u.res,'res')}${row('free','آزاد',u.free,'free')}</div>
    </div></div>
    ${canInbox()?`<button type="button" class="rl" data-a="go" data-n="inbox"><span class="rl-ic" aria-hidden="true">${deskIc('inbox',18,1.8)}</span>ارجاعات باز من<b class="num" id="openInbox">${F(openN)}</b><span class="cv" aria-hidden="true">${deskIc('chevL',16,1.8)}</span></button>`:''}
  </section>`;
}

function deskManageHtml(){
  const due=deskDue();
  return `<div class="desk-ui" dir="rtl">
    ${deskHeaderHtml(due)}
    ${deskKpiHtml(due)}
    <div class="grid">
      <section class="card" id="workQueue">${deskQueueHtml(due)}</section>
      <div class="rail">${deskNoticesHtml()}${deskInventoryHtml()}</div>
    </div>
  </div>`;
}
function deskRefreshQueue(){
  const q=document.getElementById('workQueue');
  if(q)q.innerHTML=deskQueueHtml(deskDue());
}
function deskRefreshPanels(){
  const n=document.getElementById('deskNotices');
  if(n)n.outerHTML=deskNoticesHtml()||'';
  const inv=document.getElementById('deskInv');
  if(inv)inv.outerHTML=deskInventoryHtml();
}
function deskRefresh(){
  if(!document.querySelector('#main .desk-ui'))return;
  deskRefreshQueue();
  deskRefreshPanels();
}

function deskOpenFollow(x){
  if(!x)return;
  if(x.lid){
    if(!canAct('lead_write')||!(op('lead_follow')||op('lead_stage')))return toast('اجازه ثبت پیگیری ندارید');
    return openLeadFollow(x.lid);
  }
  const linked=deskLinkedCase(x);
  if(linked)return go(canInbox()?'wd':'ld',linked.id);
  if(canRefer())return referDue(queueKey(x));
  deskOpenItem(x);
}
function deskPostponeQuickHtml(name,pairs){
  return `<div class="field w desk-qd" role="group" aria-label="پیشنهاد سریع تاریخ">
    <span class="fl">پیشنهاد سریع</span>
    <div class="desk-qd-row">${pairs.map(([lab,days])=>{
      const j=addD(todayJ(),days);
      return `<button type="button" class="btn sm" data-a="setdate" data-name="${esc(name)}" data-j="${esc(j)}">${esc(lab)}<small class="num">${F(j)}</small></button>`;
    }).join('')}</div>
  </div>`;
}
function deskSetPostponeDate(name,j){
  const el=$('#modal')?.querySelector(`[name="${name}"]`);
  if(!el)return;
  el.value=F(normJ(j)||j);
  el.dispatchEvent(new Event('change',{bubbles:true}));
  el.focus();
}
function deskPostpone(id){
  const x=deskFind(id);if(!x)return;
  if(x.lid){
    const l=S.leads.find(z=>z.id==x.lid);if(!l)return;
    if(!canAct('lead_write')||!op('lead_follow'))return toast('اجازه تعویق موعد ندارید');
    const suggested=addD(todayJ(),1);
    form('تعویق موعد پیگیری',[
      {t:'note',l:`سرنخ «${l.name}» — موعد فعلی ${F(l.next||'—')}`},
      {k:'next',l:'موعد جدید',j:1,r:1,w:1},
      {t:'html',html:deskPostponeQuickHtml('next',[['فردا',1],['۳ روز',3],['یک هفته',7],['دو هفته',14]])},
      {k:'note',l:'یادداشت (اختیاری)',t:'area',w:1},
    ],{_okLabel:'تعویق بده',_sub:'تاریخ را از تقویم انتخاب کنید؛ موعد در پایگاه داده ذخیره می‌شود.',next:suggested},v=>{
      const next=normJ(v.next);
      if(!next){toast('تاریخ موعد را از تقویم انتخاب کنید');return false}
      if(next<todayJ()){toast('موعد نمی‌تواند قبل از امروز باشد');return false}
      askConfirm({
        title:'تأیید تعویق موعد',
        body:`<p>موعد پیگیری <b>${esc(l.name)}</b> به <b class="num">${esc(F(next))}</b> منتقل شود؟</p>`,
        okLabel:'تأیید و ذخیره'
      },async()=>{
        pushLeadHist(l,{from:l.stage,to:l.stage,note:v.note||('تعویق موعد به '+next),kind:'stage'});
        l.next=next;
        render();
        return persistOk('موعد پیگیری به‌روز شد');
      });
      return false;
    });
    return;
  }
  if(x.rid){
    const r=S.reservations.find(z=>z.id==x.rid);if(!r)return;
    if(!canAct('res_write'))return toast('اجازه تمدید مهلت رزرو ندارید');
    if(r.st!=='active')return toast('فقط رزرو فعال قابل تمدید مهلت است');
    const suggested=addD(todayJ(),7);
    form('تمدید مهلت رزرو',[
      {t:'note',l:`رزرو «${r.no||'—'}» — مهلت فعلی ${F(r.deadline||'—')}`},
      {k:'deadline',l:'مهلت جدید',j:1,r:1,w:1},
      {t:'html',html:deskPostponeQuickHtml('deadline',[['۳ روز',3],['یک هفته',7],['دو هفته',14],['یک ماه',30]])},
      {k:'note',l:'دلیل تمدید (اختیاری)',t:'area',w:1},
    ],{_okLabel:'تمدید مهلت',_sub:'تاریخ را از تقویم انتخاب کنید؛ مهلت در پایگاه داده ذخیره می‌شود.',deadline:suggested},v=>{
      const next=normJ(v.deadline);
      if(!next){toast('تاریخ مهلت را از تقویم انتخاب کنید');return false}
      if(next<todayJ()){toast('مهلت نمی‌تواند قبل از امروز باشد');return false}
      askConfirm({
        title:'تأیید تمدید مهلت',
        body:`<p>مهلت رزرو به <b class="num">${esc(F(next))}</b> تغییر کند؟</p>`,
        okLabel:'تأیید و ذخیره'
      },async()=>{
        r.deadline=next;
        if(r.doc)r.doc={...r.doc,finalDate:next};
        render();
        return persistOk('مهلت رزرو تمدید شد');
      });
      return false;
    });
    return;
  }
  if(x.pid){
    askConfirm({
      title:'تعویق موعد قسط',
      body:`<p>سررسید قسط از برنامه اقساط قرارداد است و با تعویق ساده تغییر نمی‌کند.</p><p>برای پیگیری وصول می‌توانید ارجاع ثبت کنید یا پرونده قرارداد را باز کنید.</p>`,
      okLabel:canRefer()?'ارجاع برای پیگیری':'باز کردن پرونده',
      cancelLabel:'انصراف'
    },()=>{
      if(canRefer())referDue(id);
      else deskOpenItem(x);
      return true;
    });
    return;
  }
  toast('برای این مورد تعویق موعد تعریف نشده است');
}
function deskRowMenu(el,id){
  const x=deskFind(id);if(!x)return;
  const linked=deskLinkedCase(x);
  const referred=!!linked||deskReferred(x);
  const items=[
    {l:'باز کردن پرونده',ic:'file',f:()=>deskOpenItem(x)},
    ...(x.pid&&canAct('pay_add')?[{l:'ثبت پرداخت',ic:'cash',f:()=>pay(x.pid)}]:[]),
    ...(x.lid&&canAct('lead_write')&&(op('lead_follow')||op('lead_stage'))
      ?[{l:'ثبت پیگیری',ic:'phone',f:()=>openLeadFollow(x.lid)}]
      :[]),
    ...(linked?[{l:'پیگیری ارجاع',ic:'swap',f:()=>go(canInbox()?'wd':'ld',linked.id)}]:[]),
    '-',
    ...(x.lid||x.rid||x.pid?[{l:x.rid?'تمدید مهلت':'تعویق موعد',ic:'calendar',f:()=>deskPostpone(id)}]:[]),
    referred&&!linked?null
      :(!referred&&canRefer()?{l:'ارجاع به واحد سازمانی',ic:'swap',f:()=>referDue(id)}:null)
  ].filter(Boolean);
  deskPop(el,items);
}

document.addEventListener('click',e=>{
  if(DESK_POP&&!e.target.closest('.desk-pop')&&!e.target.closest('[data-a="rowmenu"]'))deskClosePop();
  const root=e.target.closest('#main .desk-ui');if(!root)return;
  const el=e.target.closest('[data-a]');if(!el)return;
  const a=el.dataset.a,id=el.dataset.id;
  switch(a){
    case 'per':DESK_PERIOD=el.dataset.k;DESK_EXPAND={};deskRefreshQueue();break;
    case 'moreQ':
      e.preventDefault();
      e.stopPropagation();
      deskToggleGroup(el.dataset.k);
      break;
    case 'pay':{const x=deskFind(id);if(x?.pid)pay(x.pid);break}
    case 'follow':deskOpenFollow(deskFind(id));break;
    case 'refcase':{
      const x=deskFind(id),linked=deskLinkedCase(x);
      if(linked)go(canInbox()?'wd':'ld',linked.id);
      else deskOpenItem(x);
      break;
    }
    case 'open':deskOpenItem(deskFind(id));break;
    case 'rowmenu':deskRowMenu(el,id);break;
    case 'seen':{
      e.stopPropagation();
      deskSeeNotice(el,el.dataset.cid,el.dataset.key);
      break;
    }
    case 'opennt':
      if(!e.target.closest('.seen'))go(canInbox()?'wd':'ld',el.dataset.cid);
      break;
    case 'moreNt':DESK_SHOW_ALL_N=!DESK_SHOW_ALL_N;deskRefreshPanels();break;
    case 'go':go(el.dataset.n);break;
    case 'newlead':addL();break;
    case 'newref':openReferDialog();break;
  }
},true);
document.addEventListener('click',e=>{
  const el=e.target.closest('#modal [data-a="setdate"]');
  if(!el)return;
  e.preventDefault();
  deskSetPostponeDate(el.dataset.name,el.dataset.j);
},true);
document.addEventListener('input',e=>{
  if(e.target.id!=='deskQ')return;
  DESK_Q=e.target.value;
  const p=e.target.selectionStart;
  deskRefreshQueue();
  const el=document.getElementById('deskQ');
  if(el){el.focus();try{el.setSelectionRange(p,p)}catch(_){}}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')deskClosePop()});
window.addEventListener('scroll',deskClosePop,{passive:true});
