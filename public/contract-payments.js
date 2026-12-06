// مبالغ عمومی از برنامه تعهدات و سررسیدها مستقل‌اند.
function movementSum(c,type){
  return (c.movements||[]).reduce((total,row)=>total+(row.type===type&&paymentSettlement.settled(row)?row.amt:0),0);
}
function allocatedMovementSum(c,type){
  return (c.movements||[]).reduce((n,row)=>n+(row.type===type?row.amt:0),0);
}
function movementsPanel(c){
  const rows=[...(c.movements||[])].sort((a,b)=>b.date.localeCompare(a.date));
  const inSum=movementSum(c,'in'),outSum=movementSum(c,'out');
  const canAdd=canAct('pay_add')||canAct('pay_edit');
  const focus=typeof MOVEMENT_FOCUS!=='undefined'&&MOVEMENT_FOCUS;
  return `<details class="schedule-year schedule-movement" data-movements-panel ${rows.length||focus?'open':''}>
    <summary><span class="sy-main"><span class="sy-badge">پرداخت و واریز عمومی</span></span>
      <span class="sy-meta"><span class="sy-count">${F(rows.length)} تراکنش</span><span class="sy-amt">${T(inSum)}</span></span></summary>
    <div class="inst-pad"><div class="plan-status"><span>وصولی قرارداد <b>${T(inSum)}</b></span><span>پرداختی پروژه <b>${T(outSum)}</b></span></div>
    ${rows.length?'<div class="movement-list">'+rows.map(r=>`<article class="movement-line"><div><strong>${r.type==='in'?'واریز':'پرداخت'} · ${T(r.amt)}</strong>${checkHints([r])}<small>${esc(r.note)}</small></div><div><time>${F(r.date)}</time><small>${esc(bankName(r.accountId)||'')} · پیگیری ${esc(F(r.ref))}</small></div>${canAct('pay_edit')?`<button class="sm" onclick="addMovement('${c.id}','${r.id}')">ویرایش</button>`:''}</article>`).join('')+'</div>':'<p class="fd">هنوز تراکنش عمومی ثبت نشده است.</p>'}</div>
    ${canAdd?`<div class="sy-actions noprint"><button type="button" class="btn-soft sm" onclick="event.stopPropagation();addMovement('${c.id}')"><span class=plus>+</span> ثبت پرداخت / واریز</button></div>`:''}
  </details>`;
}
function budgetWarning(c,delta,base=c.total-payParts(c).gap){
  const next=base+delta;
  if(delta<=0||next<=c.total)return null;
  return {warn:true,title:'جمع مبالغ از قیمت واحد بیشتر می‌شود',
    body:`<dl class="budget-warning"><dt>قیمت کل واحد</dt><dd>${T(c.total)}</dd><dt>جمع فعلی</dt><dd>${T(base)}</dd><dt>افزایش</dt><dd>${T(delta)}</dd><dt>جمع پس از ثبت</dt><dd>${T(next)}</dd><dt>مبلغ مازاد</dt><dd><strong>${T(next-c.total)}</strong></dd></dl>`,
    okLabel:'تأیید و ثبت با مبلغ مازاد',cancelLabel:'بازگشت به ویرایش'};
}
async function confirmBudget(c,delta){
  const warning=budgetWarning(c,delta);
  return !warning||await confirmUI(warning);
}
function addDeletePaymentButton(rows,entry,afterDelete){
  if(!canAct('pay_edit'))return;
  const button=document.createElement('button');
  button.type='button';button.className='sm x';button.textContent='حذف این پرداخت';
  $('#modal .act').append(button);
  button.onclick=async()=>{
    button.disabled=true;
    try{
      const approved=await confirmUI({title:'حذف پرداخت',body:'<p>پرداخت به مبلغ '+T(entry.amt)+' با شماره پیگیری '+esc(F(entry.ref||'—'))+' حذف شود؟</p>',danger:true,okLabel:'حذف پرداخت'});
      if(!approved)return;
      const index=rows.indexOf(entry);
      if(index<0)return;
      rows.splice(index,1);
      const undoLog=afterDelete?.();
      render();
      if(await persistOk('پرداخت حذف شد')){if(button.isConnected)closeM()}
      else{rows.splice(index,0,entry);undoLog?.();render()}
    }finally{button.disabled=false}
  };
}
function addMovement(id,entryId){
  if(!canAct('pay_add')&&!canAct('pay_edit'))return;
  const c=S.contracts.find(c=>c.id===id);if(!c)return;
  const prior=entryId&&c.movements?.find(m=>m.id===entryId);
  if(entryId&&(!prior||!canAct('pay_edit')))return;
  const movementId=prior?.id||uid();
  form(prior?'ویرایش تراکنش عمومی':'ثبت تراکنش عمومی',[
    checkField(m=>ownerOn(c,normJ(m.querySelector('[name=date]').value)),{current:prior?.paymentCheck,type:m=>m.querySelector('[name=type]').value}),
    {k:'type',l:'نوع تراکنش',t:'select',o:[['in','واریز مشتری بابت مبلغ قرارداد'],['out','پرداخت از حساب پروژه']]},
    {k:'amt',l:'مبلغ (تومان)',t:'money',r:1},{k:'date',l:'تاریخ تراکنش',j:1,r:1,d:todayJ()},
    {...bankField('حساب بانکی پروژه'),d:c.accountId||proj(c.proj)?.accountId||''},
    {k:'ref',l:'شماره پیگیری',r:1},{k:'note',l:'بابت',w:1,r:1},
    {t:'html',html:'<p class="fd">واریز نقدی و چک وصول‌شده از مانده قرارداد کم می‌شود. پرداخت پروژه فقط در جمع پرداختی‌ها ثبت می‌شود.</p>'}
  ],prior||{},async v=>{
    if(!Number.isSafeInteger(v.amt)||v.amt<=0||v.amt>1e15||v.note.length>500||v.ref.length>80){toast('مبلغ، شرح و شماره پیگیری را بررسی کنید');return false}
    if(!assertPayRef(v.ref,{kind:'movement',contract:id,id:movementId}))return false;
    const current=(c.movements||[]).find(m=>m.id===movementId);
    if(!await confirmBudget(c,(v.type==='in'?v.amt:0)-(current?.type==='in'?current.amt:0)))return false;
    const entry={paymentCheck:v.paymentCheck,id:movementId,type:v.type,date:v.date,amt:v.amt,accountId:v.accountId,ref:v.ref,note:v.note};
    const existing=(c.movements||=[]).find(m=>m.id===movementId);
    if(existing)Object.assign(existing,entry);else c.movements.push(entry);
    V.tab='schedule';MOVEMENT_FOCUS=true;
    render();
    const panel=document.querySelector('[data-movements-panel]');
    if(panel){panel.open=true;panel.scrollIntoView({block:'center',behavior:'smooth'});panel.classList.add('inst-flash');setTimeout(()=>panel.classList.remove('inst-flash'),1600)}
    const ok=await persistOk('تراکنش عمومی ذخیره شد');
    if(ok)setTimeout(()=>{MOVEMENT_FOCUS=false},800);
    return ok;
  });
  if(prior)addDeletePaymentButton(c.movements,prior);
}

// تعداد از بازه شمسی نیز قابل استخراج است. تاریخ‌ها همواره از اولین ماه محاسبه می‌شوند.
function monthlyPeriod(v,lastDue,capacity){
  const first=normJ(v.first),end=normJ(v.end);
  const hasCount=String(v.count??'').trim()!=='';
  const count=Number(N(v.count||''));
  if(hasCount&&(!Number.isInteger(count)||count<=0))throw Error('تعداد ماه‌ها باید عدد صحیح مثبت باشد.');
  if(!first||lastDue&&first<=lastDue)throw Error('اولین سررسید باید پس از آخرین قسط موجود باشد.');
  const [y,m]=pj(first),[ey,em]=pj(end||first);
  const n=count||((ey-y)*12+em-m+1);
  if(!Number.isInteger(n)||n<1||n>capacity||(!count&&!end))throw Error('تعداد یا آخرین سررسید را در ظرفیت باقی‌مانده جدول وارد کنید.');
  const last=addM(first,n-1);
  if(!normJ(last)||end&&end!==last)throw Error('آخرین سررسید با تعداد و روز اقساط ماهانه هم‌خوانی ندارد.');
  const each=num(v.each),budget=num(v.budget);
  if(Boolean(each)===Boolean(budget))throw Error('مبلغ هر ماه یا جمع دوره را وارد کنید؛ فقط یکی لازم است.');
  const total=each?each*n:budget,base=Math.floor(total/n);
  if(!Number.isSafeInteger(total)||base<1||total-base*(n-1)>1e15)throw Error('مبلغ دوره معتبر نیست.');
  return {first,last,n,total,base};
}
function latestInstallmentDue(c){
  return c.inst.filter(isScheduleYearRow).map(i=>normJ(i.date)).filter(Boolean).sort().at(-1)||'';
}
function addPeriod(cid){
  if(!canAct('cont_edit'))return;
  const c=S.contracts.find(c=>c.id===cid);if(!c)return;
  const lastDue=latestInstallmentDue(c);
  const capacity=500-c.inst.length;
  const sync=m=>{
    const hint=m.querySelector('[data-period-preview]');if(!hint)return;
    const values=Object.fromEntries(['first','end','count','each','budget'].map(k=>[k,m.querySelector('[name='+k+']')?.value]));
    try{const p=monthlyPeriod(values,lastDue,capacity);hint.textContent=F(p.n)+' قسط از '+F(p.first)+' تا '+F(p.last)+'، جمع '+T(p.total)+'، هر ماه '+T(p.base)+(p.total%p.n?' و قسط آخر '+T(p.base+p.total%p.n):'')}catch(e){hint.textContent=e.message}
  };
  let addedRows;
  form('افزودن دوره ماهانه',[
    {k:'first',l:'اولین سررسید',j:1,r:1,d:addM(lastDue||c.date,1),on:sync},
    {k:'end',l:'آخرین سررسید (در صورت تعیین بازه)',j:1,clearable:true,on:sync},
    {k:'count',l:'تعداد ماه‌ها',t:'fa',on:sync},
    {k:'each',l:'مبلغ هر ماه (تومان)',t:'money',on:sync},{k:'budget',l:'یا جمع دوره (تومان)',t:'money',on:sync},
    {t:'html',html:'<p class="fd" aria-live="polite" data-period-preview></p>'}
  ],{},async v=>{
    if(addedRows)return finishInstAdd(addedRows[0],'دوره اقساط ذخیره شد');
    let p;try{p=monthlyPeriod(v,latestInstallmentDue(c),500-c.inst.length)}catch(e){toast(e.message);return false}
    if(!await confirmBudget(c,p.total))return false;
    const startYear=Number(nextYearKey(c));
    const existingCount=c.inst.filter(isScheduleYearRow).length;
    const rows=Array.from({length:p.n},(_,i)=>blankInst({
      title:'قسط '+F(existingCount+i+1),
      date:addM(p.first,i),
      amt:p.base+(i===p.n-1?p.total%p.n:0),
      year:String(startYear+Math.floor(i/12)),
    }));
    pushInstRows(c,rows);addedRows=rows;
    return finishInstAdd(rows[0],F(p.n)+' قسط به برنامه اضافه شد');
  });
}
function installmentClauses(c){
  alignInstSchedule(c);
  const rows=c.inst.filter(isScheduleYearRow).sort((a,b)=>Number(a.year)-Number(b.year)||
    (a.date||'9999').localeCompare(b.date||'9999'));
  const groups=[];
  for(const row of rows){
    const g=groups.at(-1),d=normJ(row.date),year=row.year;
    if(g&&g.amt===row.amt&&(d&&g.first&&addM(g.first,g.count)===d||!d&&!g.first&&year===g.year)){
      g.count++;g.last=d;g.lastYear=year;
    }else groups.push({first:d,last:d,count:1,amt:row.amt,year,lastYear:year});
  }
  const paragraphs=[];
  for(const g of groups){
    const label=groups.length>1&&Number(g.year)>0?'سال '+F(g.year)+(g.year!==g.lastYear?' تا '+F(g.lastYear):'')+'، ':'';
    const when=g.first?'، '+(g.count===1?'سررسید '+F(g.first):'از '+F(g.first)+' تا '+F(g.last)):'، تاریخ سررسید تعیین نشده است';
    const term='مبلغ '+words(g.count*g.amt)+' تومان'+(g.count===1?' در یک قسط':' در '+F(g.count)+(g.first?' قسط ماهانه':' قسط')+'، هر قسط '+words(g.amt)+' تومان')+when+'.';
    const previous=paragraphs.at(-1);
    if(previous&&g.year===g.lastYear&&previous.year===g.year)previous.text+=' '+term;
    else paragraphs.push({year:g.year===g.lastYear?g.year:null,text:label+term});
  }
  return paragraphs.map(p=>p.text);
}
