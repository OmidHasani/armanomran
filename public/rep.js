/* Reports & backup page — live CRM data, desk-nebula UI */
let REP_RANGE='all', REP_STOCK_OFF=0, REP_STOCK_MATCH=[];

const REP_IC={
  cal:'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v6l4 2',
  cash:'M3 7h18v10H3z M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  down:'M12 3v12m0 0 4-4m-4 4-4-4 M5 19h14',
  search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-3.5-3.5',
  stack:'M12 3v18M5 8l7-5 7 5M5 16l7 5 7-5'
};
const repIc=(k,s=17,w=1.7)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${REP_IC[k]||REP_IC.cal}"/></svg>`;
const repB=n=>{const v=Number(n)||0;return F((v/1e9).toFixed(1)).replace('.','٫')};
const repLeadLv=l=>Math.max(...[l.stage,...(l.h||[]).map(x=>x.s)].filter(s=>s!=null&&s<9).concat([0]));
const repLeadStamp=l=>{
  const last=(l.h||[])[(l.h||[]).length-1];
  return last?.d||l.next||'';
};
const repInRange=l=>{
  if(REP_RANGE==='all')return true;
  const days=REP_RANGE==='30'?30:90;
  const stamp=repLeadStamp(l);
  if(!stamp)return false;
  const ago=-diff(stamp);
  return Number.isFinite(ago)&&ago>=0&&ago<=days;
};
function repGroup(leads,keyFn){
  const map=new Map();
  for(const l of leads){
    const k=keyFn(l)||'—';
    if(!map.has(k))map.set(k,[]);
    map.get(k).push(l);
  }
  return [...map.entries()].sort((a,b)=>b[1].length-a[1].length);
}
function repPerfRows(groups){
  if(!groups.length)return `<tr class="r-empty"><td colspan="4">داده‌ای نیست.</td></tr>`;
  return groups.map(([g,a])=>{
    const won=a.filter(l=>repLeadLv(l)>=8).length;
    const pct=a.length?Math.round(won/a.length*100):0;
    return `<tr><td>${esc(g)}</td><td class="num">${F(a.length)}</td><td class="num">${F(won)}</td><td class="num">${F(pct)}٪</td></tr>`;
  }).join('');
}
function repBuildStockIndex(){
  const holders=typeof holderMap==='function'?holderMap():new Map();
  return (S.projects||[]).flatMap(p=>(p.units||[]).map(u=>{
    const holder=holders.get(p.id+'|'+u.id)||'—';
    const unit=[u.no,u.block].filter(Boolean).join(' / ');
    const floor=u.floor||'—';
    return {
      project:p.id,status:u.st,name:p.name,unit,floor,area:u.area,holder,
      price:typeof unitSaleTotal==='function'?unitSaleTotal(u):0,
      search:nm(N([p.name,unit,floor,holder,UST[u.st]].join(' ')))
    };
  }));
}
function repStockMatch(){
  const project=document.getElementById('repProject')?.value||'';
  const status=document.getElementById('repStatus')?.value||'';
  const query=document.getElementById('repStockQ')?.value||'';
  const q=nm(N(query));
  const index=repBuildStockIndex();
  return index.filter(r=>(!project||project===r.project)&&(!status||status===r.status)&&(!q||r.search.includes(q)));
}
function repStockRowsHtml(rows){
  return rows.map(r=>`<tr>
    <td>${esc(F(r.name))}</td>
    <td class="strong num">${esc(F(r.unit))}</td>
    <td class="num">${esc(F(r.floor))}</td>
    <td class="num">${F(r.area||0)}</td>
    <td><span class="r-pill ${esc(r.status)}">${esc(UST[r.status]||r.status)}</span></td>
    <td>${esc(F(r.holder))}</td>
    <td class="num">${money(r.price)}</td>
  </tr>`).join('');
}
function repPaintStock(reset){
  const body=document.getElementById('repStockBody');
  const count=document.getElementById('repStockCount');
  if(!body)return;
  if(reset!==false){
    REP_STOCK_MATCH=repStockMatch();
    REP_STOCK_OFF=0;
    body.innerHTML='';
  }
  if(count)count.textContent=F(REP_STOCK_MATCH.length)+' واحد';
  if(!REP_STOCK_MATCH.length){
    body.innerHTML=`<tr class="r-empty"><td colspan="7">واحدی با این مشخصات پیدا نشد.</td></tr>`;
    return;
  }
  const chunk=REP_STOCK_MATCH.slice(REP_STOCK_OFF,REP_STOCK_OFF+80);
  REP_STOCK_OFF+=chunk.length;
  body.insertAdjacentHTML('beforeend',repStockRowsHtml(chunk));
}
function filterRepStock(){
  const q=document.getElementById('repStockQ');
  const p=q?q.selectionStart:null;
  repPaintStock(true);
  if(q&&document.activeElement===q){try{q.setSelectionRange(p,p)}catch(_){}}
}
function extendRepStock(el){
  if(REP_STOCK_OFF>=REP_STOCK_MATCH.length)return;
  if(el.scrollTop+el.clientHeight>=el.scrollHeight-120)repPaintStock(false);
}
function setRepRange(k){
  REP_RANGE=k==='30'||k==='90'?k:'all';
  const funnel=document.getElementById('repFunnel');
  const seg=document.getElementById('repRangeSeg');
  if(seg)seg.querySelectorAll('[data-range]').forEach(b=>b.classList.toggle('cur',b.dataset.range===REP_RANGE));
  if(funnel)funnel.innerHTML=repFunnelHtml();
  const src=document.getElementById('repSrcBody');
  const rep=document.getElementById('repRepBody');
  const leads=(S.leads||[]).filter(repInRange);
  if(src)src.innerHTML=repPerfRows(repGroup(leads,l=>l.src));
  if(rep)rep.innerHTML=repPerfRows(repGroup(leads,l=>l.rep));
}
function exportRepStock(){
  const rows=repStockMatch();
  if(!rows.length)return toast('ردیفی برای خروجی نیست');
  const head=['پروژه','واحد','طبقه','متراژ','وضعیت','مالک','قیمت'];
  const lines=[head.join(',')].concat(rows.map(r=>[
    r.name,r.unit,r.floor,r.area,UST[r.status]||r.status,r.holder,Math.round(r.price||0)
  ].map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')));
  const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='arman-inventory.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  toast('خروجی موجودی آماده شد');
}
function repFunnelHtml(){
  const leads=(S.leads||[]).filter(repInRange);
  const stages=(typeof LS!=='undefined'?LS:[]).slice(0,9);
  if(!stages.length)return `<div class="r-fn"><span>سرنخی ثبت نشده است.</span><div class="r-bar"></div><b class="num">۰</b></div>`;
  const max=Math.max(1,leads.length);
  return stages.map((s,i)=>{
    const n=leads.filter(l=>repLeadLv(l)>=i).length;
    return `<div class="r-fn"><span>${esc(s)}</span><div class="r-bar"><i style="width:${Math.max(n?4:0,n/max*100)}%"></i></div><b class="num">${F(n)}</b></div>`;
  }).join('');
}
function repRangeCounts(){
  const all=(S.leads||[]).length;
  const prev=REP_RANGE;
  REP_RANGE='30';const n30=(S.leads||[]).filter(repInRange).length;
  REP_RANGE='90';const n90=(S.leads||[]).filter(repInRange).length;
  REP_RANGE=prev;
  return {all,n30,n90};
}
function repPageHtml(){
  if(!can('rep')&&!can('admin'))return empty('به گزارش‌ها دسترسی ندارید');
  const od=(S.contracts||[]).flatMap(c=>(c.inst||[]).filter(i=>!i.paid&&diff(i.date)<0));
  const ag=[[1,30],[31,60],[61,1e9]].map(([a,b])=>od.filter(i=>{const d=-diff(i.date);return d>=a&&d<=b}));
  const agAmt=ag.map(list=>sum(list,balance));
  const overdueAmt=sum(od,balance);
  const cancelFine=sum((S.reservations||[]).filter(r=>r.st==='cancel'&&r.cancel),r=>r.cancel.fine||0);
  const rv=S.reservations||[];
  const leads=(S.leads||[]).filter(repInRange);
  const rc=repRangeCounts();
  let dateLabel='';
  try{dateLabel=new Intl.DateTimeFormat('fa-IR',{dateStyle:'full'}).format(new Date())}catch(_){dateLabel=F(todayJ())}

  const admin=can('admin');
  const bakActs=admin
    ? `<div class="r-acts">
        <label class="r-btn sm">بازیابی از فایل<input type="file" accept=".json,.JSON" hidden onchange="rstr(this)"></label>
        <button type="button" class="r-btn sm pri" onclick="expData()">دانلود الان</button>
      </div>`
    : `<div class="r-acts"><span class="r-ft" style="margin:0">پشتیبان فقط برای مدیر فعال است</span></div>`;

  const projRows=(S.projects||[]).length
    ? (S.projects||[]).map(p=>{
        const units=p.units||[];
        const cs=(S.contracts||[]).filter(c=>c.proj==p.id);
        const sale=sum(cs,c=>c.total);
        const paid=sum(cs,paidSum);
        return `<tr>
          <td class="strong">${esc(p.name)}</td>
          <td class="num">${F(units.length)}</td>
          <td class="num">${F(units.filter(u=>u.st==='free').length)}</td>
          <td class="num">${F(units.filter(u=>u.st==='res').length)}</td>
          <td class="num">${F(units.filter(u=>u.st==='sold').length)}</td>
          <td class="num">${money(sale)}</td>
          <td class="num">${money(paid)}</td>
          <td class="num">${money(Math.max(0,sale-paid))}</td>
        </tr>`;
      }).join('')
    : `<tr class="r-empty"><td colspan="8">پروژه‌ای ثبت نشده است.</td></tr>`;

  const stockIndex=repBuildStockIndex();
  REP_STOCK_MATCH=stockIndex;
  REP_STOCK_OFF=Math.min(80,stockIndex.length);
  const stockFirst=stockIndex.slice(0,80);

  return `<div class="rep-ui" dir="rtl">
    <header class="r-hd">
      <div>
        <small>${repIc('cal',15)}<span>${esc(dateLabel)}</span></small>
        <h1>گزارش‌ها و پشتیبان</h1>
        <p>خلاصه فروش، وصول مطالبات، قیف سرنخ‌ها و وضعیت رزروها از داده زنده سامانه.</p>
      </div>
      <div class="r-hd-a">
        ${admin?`<label class="r-btn">بازیابی از فایل<input type="file" accept=".json,.JSON" hidden onchange="rstr(this)"></label>
        <button type="button" class="r-btn pri" onclick="expData()">${repIc('down',16)}دانلود پشتیبان</button>`
        :`<span class="r-ft" style="margin:0">پشتیبان فقط برای مدیر فعال است</span>`}
      </div>
    </header>

    <section class="r-bak" aria-label="پشتیبان">
      <span class="r-ic">${repIc('down',22)}</span>
      <div>
        <b>نسخه پشتیبان سامانه</b>
        <span>${admin?'دانلود JSON کامل یا بازیابی از فایل پشتیبان معتبر. بازیابی اطلاعات فعلی را جایگزین می‌کند.':'برای دریافت یا بازیابی پشتیبان به دسترسی مدیر نیاز است.'}</span>
      </div>
      ${bakActs}
    </section>

    <section class="r-card r-kpi" aria-label="مطالبات معوق">
      <div>
        <div class="r-kp-h"><span class="r-kp-i r">${repIc('clock')}</span>مطالبات معوق</div>
        <b class="num">${repB(overdueAmt)}<em>میلیارد</em></b>
        ${od.length?`<div class="r-ft-late num">${F(od.length)} قسط معوق</div>`:`<div class="r-ft">بدون معوقه</div>`}
      </div>
      <div>
        <div class="r-kp-h"><span class="r-kp-i w">${repIc('cal')}</span>معوق تا ۳۰ روز</div>
        <b class="num">${repB(agAmt[0])}<em>میلیارد</em></b>
        <div class="r-ft num">${F(ag[0].length)} قسط</div>
      </div>
      <div>
        <div class="r-kp-h"><span class="r-kp-i">${repIc('cash')}</span>معوق ۳۱ تا ۶۰ روز</div>
        <b class="num">${repB(agAmt[1])}<em>میلیارد</em></b>
        <div class="r-ft num">${F(ag[1].length)} قسط</div>
      </div>
      <div>
        <div class="r-kp-h"><span class="r-kp-i b">${repIc('stack')}</span>معوق بیش از ۶۰ روز</div>
        <b class="num">${repB(agAmt[2])}<em>میلیارد</em></b>
        <div class="r-ft num">${F(ag[2].length)} قسط${cancelFine?` · کسر لغو ${repB(cancelFine)} میلیارد`:''}</div>
      </div>
    </section>

    <section class="r-card">
      <div class="r-ph">
        <h2>موجودی واحدها<small class="num" id="repStockCount">${F(stockIndex.length)} واحد</small></h2>
        <button type="button" class="r-link" onclick="exportRepStock()">خروجی CSV ‹</button>
      </div>
      <div class="r-tools">
        <label class="r-search">${repIc('search',15)}<input id="repStockQ" type="search" placeholder="جستجوی پروژه، واحد یا مالک…" aria-label="جستجو" oninput="filterRepStock()"></label>
        <label class="r-field"><select id="repProject" aria-label="پروژه" onchange="filterRepStock()">${optionList([['','همه پروژه‌ها'],...(S.projects||[]).map(p=>[p.id,p.name])])}</select></label>
        <label class="r-field"><select id="repStatus" aria-label="وضعیت" onchange="filterRepStock()">${optionList([['','همه وضعیت‌ها'],...Object.entries(UST)])}</select></label>
      </div>
      <div class="r-tbl" onscroll="extendRepStock(this)">
        <table>
          <thead><tr><th>پروژه</th><th>واحد</th><th>طبقه</th><th>متراژ</th><th>وضعیت</th><th>مالک / رزروکننده</th><th>قیمت تکمیل</th></tr></thead>
          <tbody id="repStockBody">${stockFirst.length?repStockRowsHtml(stockFirst):`<tr class="r-empty"><td colspan="7">واحدی ثبت نشده است.</td></tr>`}</tbody>
        </table>
      </div>
    </section>

    <section class="r-card">
      <div class="r-ph"><h2>فروش و وصولی به تفکیک پروژه</h2></div>
      <div class="r-tbl">
        <table>
          <thead><tr><th>پروژه</th><th>واحد</th><th>آزاد</th><th>رزرو</th><th>فروخته</th><th>ارزش فروش</th><th>وصول‌شده</th><th>مانده</th></tr></thead>
          <tbody>${projRows}</tbody>
        </table>
      </div>
    </section>

    <section class="r-card">
      <div class="r-ph">
        <h2>قیف فروش<small>سرنخ‌های رسیده به هر مرحله</small></h2>
        <div class="r-seg" id="repRangeSeg" role="group" aria-label="بازه">
          <button type="button" class="${REP_RANGE==='all'?'cur':''}" data-range="all" onclick="setRepRange('all')">همه<small class="num">${F(rc.all)}</small></button>
          <button type="button" class="${REP_RANGE==='30'?'cur':''}" data-range="30" onclick="setRepRange('30')">۳۰ روز<small class="num">${F(rc.n30)}</small></button>
          <button type="button" class="${REP_RANGE==='90'?'cur':''}" data-range="90" onclick="setRepRange('90')">۹۰ روز<small class="num">${F(rc.n90)}</small></button>
        </div>
      </div>
      <div class="r-funnel" id="repFunnel">${repFunnelHtml()}</div>
    </section>

    <div class="r-split">
      <section class="r-card">
        <div class="r-ph"><h2>عملکرد منابع جذب</h2></div>
        <div class="r-tbl">
          <table>
            <thead><tr><th>منبع</th><th>سرنخ</th><th>به قرارداد</th><th>نرخ تبدیل</th></tr></thead>
            <tbody id="repSrcBody">${repPerfRows(repGroup(leads,l=>l.src))}</tbody>
          </table>
        </div>
      </section>
      <section class="r-card">
        <div class="r-ph"><h2>عملکرد مسئولان فروش</h2></div>
        <div class="r-tbl">
          <table>
            <thead><tr><th>مسئول</th><th>سرنخ</th><th>به قرارداد</th><th>نرخ تبدیل</th></tr></thead>
            <tbody id="repRepBody">${repPerfRows(repGroup(leads,l=>l.rep))}</tbody>
          </table>
        </div>
      </section>
    </div>

    <section class="r-card">
      <div class="r-ph"><h2>وضعیت رزروها</h2></div>
      <div class="r-stats">
        <div class="r-st"><b class="num">${F(rv.filter(r=>r.st==='active').length)}</b><span>فعال</span></div>
        <div class="r-st"><b class="num">${F(rv.filter(r=>r.st==='conv').length)}</b><span>تبدیل به قرارداد</span></div>
        <div class="r-st"><b class="num">${F(rv.filter(r=>r.st==='cancelling').length)}</b><span>در حال لغو</span></div>
        <div class="r-st"><b class="num">${F(rv.filter(r=>r.st==='cancel').length)}</b><span>لغو و تسویه‌شده</span></div>
      </div>
    </section>
  </div>`;
}
