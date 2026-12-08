let salesQuery='', salesStage='', legalQueue='due';
const stageTones=['#697d94','#7287a5','#3c8492','#438a77','#6f77a4','#547e92','#927444','#ae834d','#427659','#916467'];
function canReadLeads(){return can('lead')||canAct('lead_write')||can('admin')}
function salesHead(title){
  return '<header class="sales-head"><div>'+uiIcon('lead')+'<h2>'+title+'</h2></div>'+
    (canAct('lead_write')&&op('lead_create')?'<button class="pri" onclick="addL()">＋ ثبت سرنخ</button>':'')+'</header>';
}
function prospectGroups(rows){
  const groups=LS.map(()=>[]);
  for(const l of rows)groups[Number(l.stage)]?.push(l);
  for(const group of groups)group.sort((a,b)=>(a.next||'9999').localeCompare(b.next||'9999')||String(a.name||'').localeCompare(String(b.name||''),'fa'));
  return groups;
}
function salesRoster(){
  const q=nm(N(salesQuery.trim()));
  const groups=prospectGroups(S.leads.filter(l=>!q||nm(N([l.name,l.phone,l.rep,proj(l.proj)?.name,LS[l.stage]].join(' '))).includes(q)));
  const stages=LS.map((label,i)=>{
    if(salesStage!==''&&Number(salesStage)!==i||q&&!groups[i].length)return '';
    const rows=groups[i];
    return '<section class="sales-lane" style="--stage:'+stageTones[i]+'" ondragover="leadDragOver(event)" ondragleave="leadDragLeave(event)" ondrop="leadDrop(event)" data-stage="'+i+'"><header><i></i><h3>'+esc(label)+'</h3><b>'+F(rows.length)+'</b></header>'+
      (rows.length?'<div class="sales-stack">'+rows.slice(0,4).map(leadCardHtml).join('')+'</div>':'<p class="sales-empty">سرنخی در این مرحله نیست</p>')+
      (rows.length>4?'<details><summary>نمایش '+F(rows.length-4)+' سرنخ دیگر</summary><div class="sales-stack">'+rows.slice(4).map(leadCardHtml).join('')+'</div></details>':'')+'</section>';
  }).join('');
  return stages||empty('سرنخی با این مشخصات پیدا نشد.');
}
function salesFilter(el){
  if(el.tagName==='SELECT')salesStage=el.value;else salesQuery=el.value;
  document.querySelector('#salesRoster').innerHTML=salesRoster();
}
function leadBoard(){
  if(!canReadLeads())return empty('به سرنخ‌ها دسترسی ندارید');
  return salesHead('مراحل فروش')+'<div class="sales-tools"><input type="search" aria-label="جستجوی سرنخ" placeholder="نام، تلفن، پروژه یا مسئول پیگیری" oninput="salesFilter(this)" value="'+esc(salesQuery)+'"><select aria-label="مرحله فروش" onchange="salesFilter(this)"><option value="">همه مراحل</option>'+LS.map((l,i)=>'<option value="'+i+'" '+(String(i)===salesStage?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></div><div class="sales-roster" id="salesRoster">'+salesRoster()+'</div>';
}
function deskListRow(action,title,sub,tag){
  return '<button class="desk-record" type="button" onclick="'+esc(action)+'"><span><strong>'+esc(title)+'</strong><small>'+esc(sub||'')+'</small></span><em>'+esc(tag||'')+'</em></button>';
}
function deskPanel(title,rows,message){
  return '<section class="desk-list"><h3>'+title+'</h3>'+(rows.length?'<div>'+rows.join('')+'</div>':'<p class="sales-empty">'+message+'</p>')+'</section>';
}
function salesDash(){
  if(!canReadLeads())return deskTop('میز کار فروش')+empty('برای نمایش قیف فروش، دسترسی سرنخ‌ها لازم است.');
  const active=S.leads.filter(l=>l.stage<8),groups=prospectGroups(S.leads);
  const due=active.filter(l=>l.next&&diff(l.next)<=0).sort((a,b)=>a.next.localeCompare(b.next));
  const visits=active.filter(l=>VISIT_STAGES.has(+l.stage)&&l.visitAt&&diff(l.visitAt)>=0).sort((a,b)=>a.visitAt.localeCompare(b.visitAt));
  const rows=(list,key)=>list.map(l=>deskListRow("go('lv',"+JSON.stringify(l.id)+")",l.name,[LS[l.stage],l.rep].filter(Boolean).join(' · '),F(l[key])));
  return deskTop('میز کار فروش')+salesHead('پیگیری فروش')+'<div class="metrics">'+metric('سرنخ فعال',active.length,'نفر','lead','jade')+metric('موعد پیگیری رسیده',due.length,'نفر','clock','rose')+metric('بازدید پیش رو',visits.length,'مورد','res','blue')+metric('رسیده به قرارداد',groups[8].length,'نفر','cont','honey')+'</div><div class="sales-split">'+deskPanel('تماس‌ها و پیگیری‌های سررسیدشده',rows(due,'next'),'پیگیری سررسیدشده‌ای ندارید.')+deskPanel('نوبت‌های بازدید',rows(visits,'visitAt'),'بازدید پیش رویی ثبت نشده است.')+'</div><section class="desk-list"><h3>سرنخ‌ها به تفکیک مرحله</h3><div class="sales-summary">'+LS.map((label,i)=>'<button style="--stage:'+stageTones[i]+'" onclick="salesStage=\''+i+'\';salesQuery=\'\';go(\'lead\')"><span>'+esc(label)+'</span><b>'+F(groups[i].length)+'</b></button>').join('')+'</div></section>';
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
    if(i.date&&diff(i.date)<0&&left>0)debts.push({day:i.date,html:deskListRow("go('cd',"+JSON.stringify(c.id)+")",cust(c.cust).name,c.no+' · '+F(i.date),T(left))});
  }else for(const {c,view} of open.filter(x=>x.c.kind==='installment'))debts.push({day:c.chart?.dueDate||'',html:deskListRow("go('"+view+"',"+JSON.stringify(c.id)+")",c.title,c.customer?.name,c.chart?.overdueAmt?T(c.chart.overdueAmt):'')});
  debts.sort((a,b)=>a.day.localeCompare(b.day));
  const rows=items.map(({c,view})=>deskListRow("go('"+view+"',"+JSON.stringify(c.id)+")",c.title||kindLabel(c.kind),[caseHolder(c),stLabel(c.status)].filter(Boolean).join(' · '),lastFollowOf(c)?.next?F(lastFollowOf(c).next):'بدون موعد'));
  return '<div class="metrics">'+metric('ارجاع باز',open.length,'پرونده','inbox','blue')+metric('موعد پیگیری رسیده',due.length,'پرونده','clock','rose')+metric('ارجاع ارسالی باز',sent.length,'پرونده','legal','jade')+metric('قسط معوق',debts.length,'مورد','cont','honey')+'</div><div class="sales-split"><section class="desk-list"><h3>کارتابل پیگیری</h3><nav class="sales-tabs">'+[['due','موعد رسیده'],['open','همه بازها'],['sent','ارسالی من']].map(([key,l])=>'<button aria-pressed="'+(key===legalQueue)+'" onclick="legalQueue=\''+key+'\';refreshLegalDesk()">'+l+' '+F(queues[key].length)+'</button>').join('')+'</nav><div>'+ (rows.join('')||'<p class="sales-empty">ارجاعی در این فهرست نیست.</p>')+'</div></section>'+deskPanel('اقساط معوق',debts.map(x=>x.html),'قسط معوقی در پرونده‌های قابل مشاهده نیست.')+'</div>';
}
function refreshLegalDesk(){
  const el=document.querySelector('#legalDesk');if(!el)return;
  const html=legalDeskBody();if(el.dataset.queue!==legalQueue||el.lastMarkup!==html){el.innerHTML=html;el.lastMarkup=html;el.dataset.queue=legalQueue}
}
