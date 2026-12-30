// مبالغ عمومی از برنامه تعهدات و سررسیدها مستقل‌اند.
function movementSum(c,type){
  return (c.movements||[]).reduce((total,row)=>total+(row.type===type&&paymentSettlement.settled(row)?row.amt:0),0);
}
function allocatedMovementSum(c,type){
  return (c.movements||[]).reduce((n,row)=>n+(row.type===type?row.amt:0),0);
}
function movementsPanel(c){
  const rows=[...(c.movements||[])].sort((a,b)=>b.date.localeCompare(a.date));
  const focus=typeof MOVEMENT_FOCUS!=='undefined'&&MOVEMENT_FOCUS;
  if(!rows.length&&!focus)return '';
  const inSum=movementSum(c,'in'),outSum=movementSum(c,'out');
  const canAdd=canAct('pay_add');
  return `<details class="schedule-year schedule-movement" data-movements-panel ${rows.length||focus?'open':''}>
    <summary><span class="sy-main"><span class="sy-badge">پرداخت و واریز عمومی</span></span>
      <span class="sy-meta"><span class="sy-count">${F(rows.length)} تراکنش</span><span class="sy-amt">${T(inSum)}</span></span></summary>
    <div class="inst-pad"><div class="plan-status"><span>وصولی قرارداد <b>${T(inSum)}</b></span><span>پرداختی پروژه <b>${T(outSum)}</b></span></div>
    ${rows.length?'<div class="movement-list">'+rows.map(r=>`<article class="movement-line"><div><strong>${r.type==='in'?'واریز':'پرداخت'} · ${T(r.amt)}</strong>${checkHints([r])}<small>${esc(r.note)}</small></div><div><time>${F(r.date)}</time><small>${esc(bankName(r.accountId)||'')} · پیگیری ${esc(F(r.ref))}</small></div>${canAct('pay_edit')?`<button class="sm" onclick="addMovement('${c.id}','${r.id}')">ویرایش</button>`:''}</article>`).join('')+'</div>':'<p class="fd">هنوز تراکنش عمومی ثبت نشده است.</p>'}</div>
    ${canAdd?`<div class="sy-actions noprint"><button type="button" class="btn-soft sm" onclick="event.stopPropagation();addMovement('${c.id}')"><span class=plus>+</span> ثبت پرداخت / واریز</button></div>`:''}
  </details>`;
}

/** هزینه‌های جانبی: فقط ثبت می‌شوند و روی قیمت/مانده/حساب پروژه اثر ندارند. */
const SIDE_COST_KINDS=[['fee','عوارض'],['transfer','نقل و انتقالات'],['affidavit','اقرارنامه'],['other','سایر']];
const sideCostKindLabel=k=>(SIDE_COST_KINDS.find(x=>x[0]===k)||[])[1]||k||'—';
function sideCostSum(c){
  return (c.sideCosts||[]).reduce((n,row)=>n+(paymentSettlement.settled(row)?row.amt:0),0);
}
function sideCostsPanel(c){
  const rows=[...(c.sideCosts||[])].sort((a,b)=>b.date.localeCompare(a.date));
  const focus=typeof SIDE_COST_FOCUS!=='undefined'&&SIDE_COST_FOCUS;
  if(!rows.length&&!focus)return '';
  const total=sideCostSum(c);
  const canAdd=canAct('pay_add');
  return `<details class="schedule-year schedule-movement schedule-side" data-side-costs-panel ${rows.length||focus?'open':''}>
    <summary><span class="sy-main"><span class="sy-badge">هزینه‌های جانبی</span></span>
      <span class="sy-meta"><span class="sy-count">${F(rows.length)} مورد</span><span class="sy-amt">${T(total)}</span></span></summary>
    <div class="inst-pad"><p class="fd" style="margin:0 0 10px">این مبالغ جدا از قیمت قرارداد و مانده واحد ثبت می‌شوند و روی حساب پروژه اثر ندارند.</p>
    ${rows.length?'<div class="movement-list">'+rows.map(r=>`<article class="movement-line"><div><strong>${esc(sideCostKindLabel(r.kind))} · ${T(r.amt)}</strong>${checkHints([r])}<small>${esc(r.note)}</small></div><div><time>${F(r.date)}</time><small>${esc(bankName(r.accountId)||'')} · پیگیری ${esc(F(r.ref))}</small></div>${canAct('pay_edit')?`<button class="sm" onclick="addSideCost('${c.id}','${r.id}')">ویرایش</button>`:''}</article>`).join('')+'</div>':'<p class="fd">هنوز هزینه جانبی ثبت نشده است.</p>'}</div>
    ${canAdd?`<div class="sy-actions noprint"><button type="button" class="btn-soft sm" onclick="event.stopPropagation();addSideCost('${c.id}')"><span class=plus>+</span> ثبت هزینه جانبی</button></div>`:''}
  </details>`;
}
function addSideCost(id,entryId){
  if(!canAct(entryId?'pay_edit':'pay_add'))return;
  const c=S.contracts.find(x=>x.id===id);if(!c)return;
  const prior=entryId&&c.sideCosts?.find(m=>m.id===entryId);
  if(entryId&&(!prior||!canAct('pay_edit')))return;
  const entryUid=prior?.id||uid();
  form(prior?'ویرایش هزینه جانبی':'ثبت هزینه جانبی',[
    checkField(()=>c.cust,{current:prior?.paymentCheck}),
    {k:'kind',l:'بابت',t:'select',r:1,o:[['','انتخاب کنید'],...SIDE_COST_KINDS]},
    {k:'amt',l:'مبلغ (تومان)',t:'money',r:1},{k:'date',l:'تاریخ پرداخت',j:1,r:1,d:todayJ()},
    {...bankField('حساب بانکی'),d:c.accountId||proj(c.proj)?.accountId||''},
    {k:'ref',l:'شماره پیگیری',r:1},{k:'note',l:'توضیحات',t:'area',w:1,r:1},
    dlgNote('این هزینه روی قیمت، مانده قرارداد و حساب پروژه اثری ندارد.')
  ],{...(prior||{}),_okLabel:prior?'ذخیره':'ثبت هزینه'},async v=>{
    if(!v.kind||!SIDE_COST_KINDS.some(x=>x[0]===v.kind)){toast('نوع هزینه جانبی را انتخاب کنید');return false}
    const note=String(v.note||'').trim();
    if(!note){toast('توضیحات الزامی است');return false}
    if(!Number.isSafeInteger(v.amt)||v.amt<=0||v.amt>1e15||note.length>500||v.ref.length>80){toast('مبلغ، شرح و شماره پیگیری را بررسی کنید');return false}
    if(!assertPayRef(v.ref,{kind:'sideCost',contract:id,id:entryUid}))return false;
    const entry={
      paymentCheck:v.paymentCheck,id:entryUid,kind:v.kind,date:v.date,amt:v.amt,
      accountId:v.paymentCheck?'':v.accountId,ref:v.ref,note,
    };
    if(typeof stampPayAudit==='function')stampPayAudit(entry,prior);
    else{entry.by=prior?.by||actor();entry.time=prior?.time||nowHM()}
    const existing=(c.sideCosts||=[]).find(m=>m.id===entryUid);
    if(existing)Object.assign(existing,entry);else c.sideCosts.push(entry);
    V.tab='schedule';SIDE_COST_FOCUS=true;
    render();
    const panel=document.querySelector('[data-side-costs-panel]');
    if(panel){panel.open=true;panel.scrollIntoView({block:'center',behavior:'smooth'});panel.classList.add('inst-flash');setTimeout(()=>panel.classList.remove('inst-flash'),1600)}
    const ok=await persistOk('هزینه جانبی ذخیره شد');
    if(ok)setTimeout(()=>{SIDE_COST_FOCUS=false},800);
    return ok;
  });
  if(prior)addDeletePaymentButton(c.sideCosts,prior);
}
function budgetWarning(c,delta,base=c.total-payParts(c).gap){
  const next=base+delta;
  if(delta<=0||next<=c.total)return null;
  return {warn:true,title:'جمع مبالغ از قیمت واحد بیشتر می‌شود',
    body:'<p>با ثبت این مبلغ، جمع از قیمت واحد بیشتر می‌شود.</p>',
    rows:[['قیمت کل واحد',T(c.total)],['جمع پس از ثبت',T(next)],['مبلغ مازاد',T(next-c.total)]],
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
      if(typeof syncContractPayPromises==='function'){
        const host=S.contracts.find(x=>x.movements===rows||x.sideCosts===rows);
        if(host)syncContractPayPromises(host);
      }
      render();
      if(await persistOk('پرداخت حذف شد')){if(button.isConnected)closeM()}
      else{rows.splice(index,0,entry);undoLog?.();render()}
    }finally{button.disabled=false}
  };
}
function addMovement(id,entryId,extra){
  if(!canAct(entryId?'pay_edit':'pay_add'))return;
  const c=S.contracts.find(c=>c.id===id);if(!c)return;
  const prior=entryId&&c.movements?.find(m=>m.id===entryId);
  if(entryId&&(!prior||!canAct('pay_edit')))return;
  const preset=!prior&&extra&&typeof extra==='object'?extra:null;
  const movementId=prior?.id||uid();
  form(prior?'ویرایش تراکنش عمومی':'ثبت تراکنش عمومی',[
    checkField(m=>ownerOn(c,normJ(m.querySelector('[name=date]').value)),{current:prior?.paymentCheck,type:m=>m.querySelector('[name=type]').value}),
    {k:'type',l:'نوع تراکنش',t:'select',w:1,o:[['in','واریز مشتری بابت مبلغ قرارداد'],['out','پرداخت از حساب پروژه']]},
    {k:'amt',l:'مبلغ (تومان)',t:'money',r:1},{k:'date',l:'تاریخ تراکنش',j:1,r:1,d:todayJ()},
    {...bankField('حساب بانکی پروژه'),d:c.accountId||proj(c.proj)?.accountId||''},
    {k:'ref',l:'شماره پیگیری',r:1},{k:'note',l:'بابت',w:1,r:1},
    dlgNote('واریز نقدی و چک وصول‌شده از مانده قرارداد کم می‌شود. پرداخت پروژه فقط در جمع پرداختی‌ها ثبت می‌شود.')
  ],{...(prior||{}),...(preset?{type:preset.type||'in',amt:preset.amt||'',date:preset.date||todayJ(),note:preset.note||''}:{}),_okLabel:prior?'ذخیره':'ثبت تراکنش'},async v=>{
    if(!Number.isSafeInteger(v.amt)||v.amt<=0||v.amt>1e15||v.note.length>500||v.ref.length>80){toast('مبلغ، شرح و شماره پیگیری را بررسی کنید');return false}
    if(!assertPayRef(v.ref,{kind:'movement',contract:id,id:movementId}))return false;
    const current=(c.movements||[]).find(m=>m.id===movementId);
    if(!await confirmBudget(c,(v.type==='in'?v.amt:0)-(current?.type==='in'?current.amt:0)))return false;
    const entry={
      paymentCheck:v.paymentCheck,id:movementId,type:v.type,date:v.date,amt:v.amt,
      accountId:v.paymentCheck?'':v.accountId,ref:v.ref,note:v.note,
    };
    if(typeof stampPayAudit==='function')stampPayAudit(entry,prior);
    else{entry.by=prior?.by||actor();entry.time=prior?.time||nowHM()}
    const existing=(c.movements||=[]).find(m=>m.id===movementId);
    if(existing)Object.assign(existing,entry);else c.movements.push(entry);
    if(typeof finishGeneralPayPromiseCollect==='function')finishGeneralPayPromiseCollect(c);
    else if(typeof syncContractPayPromises==='function')syncContractPayPromises(c);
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
// چند دوره می‌توانند موعد یکسان یا هم‌پوشان داشته باشند؛ هر دوره با series جدا می‌شود.
function monthlyPeriod(v,capacity){
  const first=normJ(v.first),end=normJ(v.end);
  const hasCount=String(v.count??'').trim()!=='';
  const count=Number(N(v.count||''));
  if(hasCount&&(!Number.isInteger(count)||count<=0))throw Error('تعداد ماه‌ها باید عدد صحیح مثبت باشد.');
  if(!first)throw Error('اولین سررسید را وارد کنید.');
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
    try{
      const p=monthlyPeriod(values,capacity);
      let text=F(p.n)+' قسط از '+F(p.first)+' تا '+F(p.last)+'، جمع '+T(p.total)+'، هر ماه '+T(p.base)+(p.total%p.n?' و قسط آخر '+T(p.base+p.total%p.n):'');
      if(typeof periodRangeOverlaps==='function'&&periodRangeOverlaps(c,p.first,p.last))text+=' — در برخی روزها با اقساط فعلی هم‌موعد می‌شود';
      hint.textContent=text;
    }catch(e){hint.textContent=e.message}
  };
  let addedRows;
  form('افزودن دوره ماهانه',[
    dlgNote('دوره جدید با مبلغ متفاوت می‌تواند هم‌موعد اقساط فعلی باشد؛ داخل همان سال‌ها می‌ماند و فقط به‌صورت دوره جدا نشان داده می‌شود.'),
    {k:'first',l:'اولین سررسید',j:1,r:1,d:addM(lastDue||c.date,1),on:sync},
    {k:'end',l:'آخرین سررسید (در صورت تعیین بازه)',j:1,clearable:true,on:sync},
    {k:'count',l:'تعداد ماه‌ها',t:'fa',on:sync},
    {k:'each',l:'مبلغ هر ماه (تومان)',t:'money',on:sync},{k:'budget',l:'یا جمع دوره (تومان)',t:'money',on:sync},
    {t:'html',html:'<p class="fd" aria-live="polite" data-period-preview></p>'}
  ],{},async v=>{
    if(addedRows)return finishInstAdd(addedRows[0],'ثبت موفق');
    let p;try{p=monthlyPeriod(v,500-c.inst.length)}catch(e){toast(e.message);return false}
    if(typeof periodRangeOverlaps==='function'&&periodRangeOverlaps(c,p.first,p.last)){
      const overlapOk=await confirmUI({
        title:'اقساط هم‌موعد',
        body:'<p>این دوره با سررسیدهای موجود هم‌پوشانی دارد؛ در یک روز چند قسط ثبت می‌شود.</p>',
        okLabel:'تأیید و ثبت دوره',
        cancelLabel:'بازگشت',
      });
      if(!overlapOk)return false;
    }
    if(!await confirmBudget(c,p.total))return false;
    const series=uid();
    const existingYears=typeof scheduleYears==='function'?scheduleYears(c):[];
    const existingCount=c.inst.filter(isScheduleYearRow).length;
    const rows=Array.from({length:p.n},(_,i)=>{
      const date=addM(p.first,i);
      // دوره هم‌پوشان داخل همان سال‌های برنامه می‌ماند؛ سال جدید ساخته نمی‌شود.
      const year=existingYears.length
        ?(typeof yearForPeriodDate==='function'?yearForPeriodDate(c,date):'1')
        :String(1+Math.floor(i/12));
      return blankInst({
        title:'قسط '+F(existingCount+i+1),
        date,
        amt:p.base+(i===p.n-1?p.total%p.n:0),
        year,
        series,
      });
    });
    pushInstRows(c,rows);addedRows=rows;
    return finishInstAdd(rows[0],'ثبت موفق');
  });
}
/** اقساط ماهانهٔ هم‌مبلغ هر دوره را جدا جمع می‌کند تا دوره‌های هم‌پوشان قاطی نشوند. */
function groupMonthlyRuns(rows,{getSeries=i=>i.series||'',getDate=i=>normJ(i.date),getAmt=i=>Number(i.amt)||0}={}){
  const seriesOrder=[];
  for(const row of rows||[]){
    const s=getSeries(row);
    if(s&&!seriesOrder.includes(s))seriesOrder.push(s);
  }
  const rank=s=>{
    if(!s)return seriesOrder.length+1;
    const idx=seriesOrder.indexOf(s);
    return idx>=0?idx:seriesOrder.length;
  };
  const sorted=[...(rows||[])].sort((a,b)=>
    rank(getSeries(a))-rank(getSeries(b))||
    String(getDate(a)||'9999').localeCompare(String(getDate(b)||'9999'))||
    getAmt(a)-getAmt(b)||
    String(a.id||'').localeCompare(String(b.id||''))||
    String(a.title||'').localeCompare(String(b.title||''),'fa'));
  const groups=[];
  for(const row of sorted){
    const series=getSeries(row),d=getDate(row)||'',amt=getAmt(row),year=row.year;
    const g=groups.at(-1);
    const continuous=!!(g&&g.series===series&&g.amt===amt&&d&&g.first&&addM(g.first,g.count)===d);
    const undated=!!(g&&g.series===series&&g.amt===amt&&!d&&!g.first&&year===g.year);
    if(continuous||undated){
      g.count+=1;g.last=d||g.last;g.lastYear=year;g.total+=amt;g.items.push(row);
    }else{
      groups.push({series,first:d,last:d,count:1,amt,total:amt,year,lastYear:year,items:[row]});
    }
  }
  return groups;
}
function installmentClauses(c){
  alignInstSchedule(c);
  const seriesRank=id=>{
    if(!id||typeof orderedSeriesIds!=='function')return 0;
    const idx=orderedSeriesIds(c).indexOf(id);
    return idx>=0?idx+1:0;
  };
  const rows=c.inst.filter(isScheduleYearRow);
  const ordered=[...rows].sort((a,b)=>
    seriesRank(a.series)-seriesRank(b.series)||
    String(normJ(a.date)||'9999').localeCompare(String(normJ(b.date)||'9999'))||
    (Number(a.amt)||0)-(Number(b.amt)||0)||
    String(a.id||'').localeCompare(String(b.id||'')));
  const groups=groupMonthlyRuns(ordered);
  const multiSeries=typeof hasMultipleSeries==='function'&&hasMultipleSeries(c);
  const paragraphs=[];
  for(const g of groups){
    const seriesBit=multiSeries&&g.series?(typeof seriesLabelOf==='function'?seriesLabelOf(c,{series:g.series}):'')+'، ':'';
    const label=groups.length>1&&Number(g.year)>0?seriesBit+'سال '+F(g.year)+(g.year!==g.lastYear?' تا '+F(g.lastYear):'')+'، ':seriesBit;
    const when=g.first?'، '+(g.count===1?'سررسید '+F(g.first):'از '+F(g.first)+' تا '+F(g.last)):'، تاریخ سررسید تعیین نشده است';
    const term='مبلغ '+words(g.total)+' تومان'+(g.count===1?' در یک قسط':' در '+F(g.count)+(g.first?' قسط ماهانه':' قسط')+'، هر قسط '+words(g.amt)+' تومان')+when+'.';
    const previous=paragraphs.at(-1);
    if(previous&&g.year===g.lastYear&&previous.year===g.year&&previous.series===g.series)previous.text+=' '+term;
    else paragraphs.push({year:g.year===g.lastYear?g.year:null,series:g.series,text:label+term});
  }
  return paragraphs.map(p=>p.text);
}
