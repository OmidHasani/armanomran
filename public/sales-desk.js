let salesQuery='', salesStage='', legalQueue='due';
const LEAD_PHASES=[
  ['جذب مشتری',[0,1]],
  ['بازدید',[2,3,5]],
  ['مذاکره و خرید',[4,6,7]],
  ['نتیجه',[8,9]]
];
function canReadLeads(){return can('lead')||canAct('lead_write')||can('admin')}
function salesHead(title,sub){
  return '<header class="pipe-head"><div><h1>'+esc(title)+'</h1>'+(sub!=null?'<p class="pipe-sub" id="pipeSub">'+esc(sub)+'</p>':'')+'</div>'+
    (canAct('lead_write')&&op('lead_create')?'<button class="pri pipe-add" onclick="addL()"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>ثبت سرنخ</button>':'')+'</header>';
}
function prospectGroups(rows){
  const groups=LS.map(()=>[]);
  for(const l of rows)groups[Number(l.stage)]?.push(l);
  for(const group of groups)group.sort((a,b)=>(a.next||'9999').localeCompare(b.next||'9999')||String(a.name||'').localeCompare(String(b.name||''),'fa'));
  return groups;
}
function leadFollowTag(l){
  if(!l.next)return '<span class="pipe-muted">—</span>';
  const d=diff(l.next);
  if(d===0)return '<span class="pipe-tag today">پیگیری امروز</span>';
  if(d<0)return '<span class="pipe-tag late">'+F(-d)+' روز تأخیر</span>';
  return '<span class="pipe-muted">'+esc(F(l.next))+'</span>';
}
function pipeLeadCard(l){
  const write=canAct('lead_write')&&op('lead_stage');
  const name=l.name||'سرنخ',stage=+l.stage,next=stage<8?stage+1:null;
  const project=proj(l.proj)?.name;
  return `<article class="pipe-row" data-id="${l.id}" data-stage="${stage}" tabindex="0" ${write?'draggable="true" ondragstart="leadDragStart(event)" ondragend="leadDragEnd(event)"':''} onclick="pipeRowClick(event,'${l.id}')" onkeydown="if(event.key==='Enter'){event.preventDefault();go('lv','${l.id}')}">
    <div class="pipe-who"><div class="pipe-who-txt"><button type="button" class="pipe-nm" onclick="event.stopPropagation();go('lv','${l.id}')">${esc(name)}</button>${l.phone?`<a class="pipe-tel" dir="ltr" href="tel:${esc(N(l.phone))}" onclick="event.stopPropagation()">${esc(F(l.phone))}</a>`:''}</div></div>
    <div class="pipe-f"><small>پروژه</small>${esc(project||'—')}</div>
    <div class="pipe-f"><small>مسئول پیگیری</small>${esc(l.rep||'—')}</div>
    <div class="pipe-f"><small>پیگیری</small>${leadFollowTag(l)}</div>
    <div class="pipe-actions">${write&&next!=null?`<button type="button" class="pipe-nx" onclick="event.stopPropagation();moveLeadToStage('${l.id}',${next})" title="انتقال به «${esc(LS[next])}»">مرحله بعد<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg></button>`:write&&stage===2?`<button type="button" class="pipe-nx" onclick="event.stopPropagation();markVisitDone('${l.id}')">ثبت بازدید</button>`:''}</div>
  </article>`;
}
function pipeRowClick(e,id){
  if(e.target.closest('a,button'))return;
  if(LEAD_DND.dirty){LEAD_DND.dirty=false;return}
  go('lv',id);
}
function pipeJourney(groups){
  let done=-1;
  LS.forEach((_,i)=>{if(i<9&&groups[i].length)done=i});
  const sel=salesStage===''?null:Number(salesStage);
  return `<section class="pipe-journey" aria-label="مسیر فروش">${LEAD_PHASES.map(([title,keys])=>`<div class="pipe-ph"><div class="pipe-pl">${esc(title)}</div><div class="pipe-nodes">${keys.map(k=>{
    const n=groups[k].length;
    return `<button type="button" class="pipe-nd ${n?'on':''} ${k<=done&&k!==9?'done':''} ${k===9?'lost':''} ${sel===k?'sel':''}" data-stage="${k}" aria-pressed="${sel===k}" onclick="salesPickStage(${k})" ${canAct('lead_write')?'ondragover="leadDragOver(event)" ondragleave="leadDragLeave(event)" ondrop="leadDrop(event)"':''}><div class="pipe-c">${F(n)}</div><span>${esc(LS[k])}</span></button>`;
  }).join('')}</div></div>`).join('')}</section>`;
}
function pipeTimeline(groups,total){
  const sel=salesStage===''?null:Number(salesStage);
  const stages=LS.map((_,i)=>i).filter(i=>sel==null||i===sel);
  if(!total&&salesQuery.trim())return '<p class="pipe-none">نتیجه‌ای پیدا نشد. عبارت دیگری را جستجو کنید.</p>';
  return `<main class="pipe-tl">${stages.map(k=>{
    const rows=groups[k];
    return `<section class="pipe-st ${rows.length?'has':''} ${k===9?'lost':''}" data-stage="${k}" ${canAct('lead_write')?'ondragover="leadDragOver(event)" ondragleave="leadDragLeave(event)" ondrop="leadDrop(event)"':''}>
      <div class="pipe-rail"><i class="pipe-pin"></i></div>
      <div class="pipe-sb">
        <div class="pipe-sh"><h2>${esc(LS[k])}</h2>${rows.length?`<span class="pipe-cnt">${F(rows.length)}</span>`:`<span class="pipe-empty">سرنخی نیست</span>`}</div>
        ${rows.length?`<div class="pipe-box">${rows.map(pipeLeadCard).join('')}</div>`:`<div class="pipe-slot">اینجا رها کنید</div>`}
      </div>
    </section>`;
  }).join('')}</main>`;
}
function pipeMarkup(){
  const q=nm(N(salesQuery.trim()));
  const filtered=S.leads.filter(l=>!q||nm(N([l.name,l.phone,l.rep,proj(l.proj)?.name,LS[l.stage]].join(' '))).includes(q));
  const groups=prospectGroups(filtered);
  const activeStages=LS.filter((_,i)=>groups[i].length).length;
  const sel=salesStage===''?null:Number(salesStage);
  const sub=`${F(filtered.length)} سرنخ${q?' (فیلترشده)':''} در ${F(activeStages)} مرحله`;
  const reset=sel!=null?'<div class="pipe-reset"><button type="button" onclick="salesPickStage('+sel+')">نمایش همه مراحل</button></div>':'<div class="pipe-reset"></div>';
  const body=`<div class="pipe-tools"><label class="pipe-search"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" aria-label="جستجوی سرنخ" placeholder="نام، تلفن، پروژه یا مسئول" oninput="salesFilter(this)" value="${esc(salesQuery)}"></label></div>${pipeJourney(groups)}${reset}${pipeTimeline(groups,filtered.length)}`;
  return {sub,body};
}
function salesPickStage(k){
  salesStage=String(salesStage)===String(k)?'':String(k);
  refreshPipe();
}
function salesFilter(el){
  salesQuery=el.value;
  refreshPipe();
}
function refreshPipe(){
  const root=document.getElementById('pipeRoot');
  const sub=document.getElementById('pipeSub');
  if(!root)return;
  const {sub:text,body}=pipeMarkup();
  if(sub)sub.textContent=text;
  root.innerHTML=body;
}
function leadBoard(){
  if(!canReadLeads())return empty('به سرنخ‌ها دسترسی ندارید');
  const {sub,body}=pipeMarkup();
  return `<div class="pipe-page">${salesHead('مراحل فروش',sub)}<div id="pipeRoot">${body}</div></div>`;
}
function deskListRow(action,title,sub,tag){
  return '<button class="desk-record" type="button" onclick="'+esc(action)+'"><span><strong>'+esc(title)+'</strong><small>'+esc(sub||'')+'</small></span><em>'+esc(tag||'')+'</em></button>';
}
function deskPanel(title,rows,message){
  return '<section class="desk-list"><h3>'+title+'</h3>'+(rows.length?'<div>'+rows.join('')+'</div>':'<p class="sales-empty">'+message+'</p>')+'</section>';
}
function salesDash(){
  const notices=typeof deskNoticesPanel==='function'?deskNoticesPanel():'';
  if(!canReadLeads())return deskTop('میز کار فروش')+notices+empty('برای نمایش قیف فروش، دسترسی سرنخ‌ها لازم است.');
  const active=S.leads.filter(l=>l.stage<8),groups=prospectGroups(S.leads);
  const due=active.filter(l=>l.next&&diff(l.next)<=0).sort((a,b)=>a.next.localeCompare(b.next));
  const visits=active.filter(l=>VISIT_STAGES.has(+l.stage)&&l.visitAt&&diff(l.visitAt)>=0).sort((a,b)=>a.visitAt.localeCompare(b.visitAt));
  const meets=(S.appointments||[]).filter(a=>a.date===todayJ()&&a.status!=='cancelled'&&a.status!=='done'&&a.status!=='noshow').sort((a,b)=>String(a.start||'').localeCompare(String(b.start||'')));
  const rows=(list,key)=>list.map(l=>deskListRow("go('lv',"+JSON.stringify(l.id)+")",l.name,[LS[l.stage],l.rep].filter(Boolean).join(' · '),F(l[key])));
  const meetRows=meets.map(a=>deskListRow("go('mv',"+JSON.stringify(a.id)+")",a.title,[a.whoName,a.host,a.start].filter(Boolean).join(' · '),a.start?F(a.start):F(a.date)));
  return deskTop('میز کار فروش')+'<header class="sales-head"><div>'+uiIcon('lead')+'<h2>پیگیری فروش</h2></div>'+(canAct('lead_write')&&op('lead_create')?'<button class="pri" onclick="addL()">＋ ثبت سرنخ</button>':'')+((typeof canMeetWrite==='function'?canMeetWrite():canAct('meet_write'))?'<button onclick="addMeet()">＋ قرار ملاقات</button>':'')+'</header><div class="metrics">'+metric('سرنخ فعال',active.length,'نفر','lead','jade')+metric('موعد پیگیری رسیده',due.length,'نفر','clock','rose')+metric('قرار امروز',meets.length,'مورد','meet','blue')+metric('رسیده به قرارداد',groups[8].length,'نفر','cont','honey')+'</div>'+notices+'<div class="sales-split">'+deskPanel('تماس‌ها و پیگیری‌های سررسیدشده',rows(due,'next'),'پیگیری سررسیدشده‌ای ندارید.')+deskPanel('قرارهای امروز',meetRows,'قراری برای امروز ثبت نشده است.')+'</div><section class="desk-list"><h3>سرنخ‌ها به تفکیک مرحله</h3><div class="sales-summary">'+LS.map((label,i)=>'<button style="--stage:var(--acc)" onclick="salesStage=\''+i+'\';salesQuery=\'\';go(\'lead\')"><span>'+esc(label)+'</span><b>'+F(groups[i].length)+'</b></button>').join('')+'</div></section>';
}
function legalDeskBody(){
  const cases=new Map();
  if(canInbox())for(const c of WORK)cases.set(c.id,{c,view:'wd'});
  if(can('legal'))for(const c of LEGAL){
    const existing=cases.get(c.id)?.c;
    cases.set(c.id,{c:existing&&String(existing.updatedAt||'')>String(c.updatedAt||'')?existing:c,view:'ld'});
  }
  const open=[...cases.values()].filter(({c})=>c.status!=='done');
  const sent=open.filter(({c})=>c.referredById===meId()||(c.timeline||[]).some(e=>e.type==='transfer'&&e.byId===meId()));
  const due=open.filter(({c})=>caseDue(c)!=null&&caseDue(c)<=0);
  const queues={due,sent,open};
  const items=[...queues[legalQueue]].sort((a,b)=>(caseDue(a.c)??Infinity)-(caseDue(b.c)??Infinity)||Number(b.c.priority==='high')-Number(a.c.priority==='high'));
  const debts=[];
  if(can('cont')||can('admin'))for(const c of S.contracts)for(const i of c.inst||[]){
    const left=balance(i);
    if(i.date&&diff(i.date)<0&&left>0)debts.push({day:i.date,html:deskListRow("go('cd',"+JSON.stringify(c.id)+")",custLabel(cust(c.cust)),c.no+' · '+F(i.date),T(left))});
  }else for(const {c,view} of open.filter(x=>x.c.kind==='installment'))debts.push({day:c.chart?.dueDate||'',html:deskListRow("go('"+view+"',"+JSON.stringify(c.id)+")",c.title,c.customer?.name,c.chart?.overdueAmt?T(c.chart.overdueAmt):'')});
  debts.sort((a,b)=>a.day.localeCompare(b.day));
  const rows=items.map(({c,view})=>deskListRow("go('"+view+"',"+JSON.stringify(c.id)+")",c.title||kindLabel(c.kind),[caseHolder(c),stLabel(c.status)].filter(Boolean).join(' · '),lastFollowOf(c)?.next?F(lastFollowOf(c).next):'بدون موعد'));
  return '<div class="metrics">'+metric('ارجاع باز',open.length,'پرونده','inbox','blue')+metric('موعد پیگیری رسیده',due.length,'پرونده','clock','rose')+metric('ارجاع ارسالی باز',sent.length,'پرونده','legal','jade')+metric('قسط معوق',debts.length,'مورد','cont','honey')+'</div><div class="sales-split"><section class="desk-list"><h3>کارتابل پیگیری</h3><nav class="sales-tabs">'+[['due','موعد رسیده'],['open','همه بازها'],['sent','ارسالی من']].map(([key,l])=>'<button aria-pressed="'+(key===legalQueue)+'" onclick="legalQueue=\''+key+'\';refreshLegalDesk()">'+l+' '+F(queues[key].length)+'</button>').join('')+'</nav><div>'+ (rows.join('')||'<p class="sales-empty">ارجاعی در این فهرست نیست.</p>')+'</div></section>'+deskPanel('اقساط معوق',debts.map(x=>x.html),'قسط معوقی در پرونده‌های قابل مشاهده نیست.')+'</div>';
}
function refreshLegalDesk(){
  const el=document.querySelector('#legalDesk');if(!el)return;
  const html=legalDeskBody();if(el.dataset.queue!==legalQueue||el.lastMarkup!==html){el.innerHTML=html;el.lastMarkup=html;el.dataset.queue=legalQueue}
}
