/** وعده پرداخت قرارداد: تعهد زمانی مشتری، جدا از مانده و برنامه اقساط. */
const PAY_PROMISE_SECTIONS=[
  ['deposit','پیش‌پرداخت'],
  ['installment','اقساط'],
  ['cash','الباقی نقدی'],
  ['general','واریز عمومی'],
];
let PAY_PROMISE_COLLECT=null;
function canManagePayPromise(){return canAct('cont_edit')||canAct('pay_add')}
function payPromiseSectionLabel(section){
  return (PAY_PROMISE_SECTIONS.find(x=>x[0]===section)||[])[1]||'وعده پرداخت';
}
function payPromiseInstSection(i){
  if(!i)return '';
  if(typeof isDepositInst==='function'&&isDepositInst(i))return 'deposit';
  if(typeof isCashInst==='function'&&isCashInst(i))return 'cash';
  return 'installment';
}
function payPromiseReceipts(c,i){
  return typeof receipts==='function'?receipts(c,i):[];
}
function payPromiseRows(c,section){
  return [...(c.payPromises||[])].filter(p=>!section||p.section===section)
    .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')));
}
function payPromiseTargets(c,section){
  if(section==='general')return [];
  return (c.inst||[]).filter(i=>payPromiseInstSection(i)===section)
    .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
}
function payPromiseLinkedInst(c,p){
  return p?.instId?(c.inst||[]).find(i=>i.id===p.instId)||null:null;
}
function payPromiseLinkedReceipt(c,p){
  const inst=payPromiseLinkedInst(c,p);
  if(!inst||!p.receiptId)return null;
  return payPromiseReceipts(c,inst).find(r=>r.id===p.receiptId)||null;
}
function payPromiseLinkedMovement(c,p){
  return p?.movementId?(c.movements||[]).find(m=>m.id===p.movementId&&m.type==='in')||null:null;
}
function isPayPromiseCollected(c,p){
  if(!p)return false;
  if(p.section==='general')return !!payPromiseLinkedMovement(c,p);
  return !!payPromiseLinkedReceipt(c,p);
}
function payPromiseStatus(c,p){
  if(isPayPromiseCollected(c,p))return 'collected';
  if(p.date&&diff(p.date)<0)return 'overdue';
  return 'open';
}
function payPromiseStatusLabel(status){
  return status==='collected'?'وصول شده':status==='overdue'?'معوق':'پرداخت نشده';
}
function syncContractPayPromises(c){
  if(!c)return false;
  let dirty=false;
  const rows=c.payPromises||[];
  for(const p of rows){
    const before=JSON.stringify([p.status,p.instId,p.receiptId,p.movementId,p.collectedAmt,p.collectedDate]);
    if(p.section==='general'){
      p.instId='';p.receiptId='';
      const mv=payPromiseLinkedMovement(c,p);
      if(mv){p.status='collected';p.collectedAmt=mv.amt;p.collectedDate=mv.date||''}
      else{p.status='open';p.movementId='';p.collectedAmt=0;p.collectedDate=''}
    }else{
      p.movementId='';
      const inst=payPromiseLinkedInst(c,p);
      if(p.instId&&(!inst||payPromiseInstSection(inst)!==p.section))p.instId='';
      const rec=payPromiseLinkedReceipt(c,p);
      if(rec){p.status='collected';p.collectedAmt=rec.amt;p.collectedDate=rec.date||''}
      else{p.status='open';p.receiptId='';p.collectedAmt=0;p.collectedDate=''}
    }
    if(before!==JSON.stringify([p.status,p.instId,p.receiptId,p.movementId,p.collectedAmt,p.collectedDate]))dirty=true;
  }
  return dirty;
}
function syncAllPayPromises(){
  let dirty=false;
  for(const c of S.contracts||[])if(syncContractPayPromises(c))dirty=true;
  return dirty;
}
function stampPayPromise(entry,prior){
  if(typeof stampPayAudit==='function')stampPayAudit(entry,prior,['section','amt','date','note','instId','status','receiptId','movementId']);
  else{entry.by=prior?.by||actor();entry.time=prior?.time||nowHM()}
  return entry;
}
function payPromiseTargetOptions(c,section,selected){
  const rows=payPromiseTargets(c,section);
  const opts=[['','بدون اتصال به ردیف خاص']];
  for(const i of rows){
    const due=i.date?F(i.date):'بدون سررسید';
    const left=typeof balance==='function'?balance(i):0;
    opts.push([i.id,`${i.title||'ردیف'} · ${due} · مانده ${T(left)}`]);
  }
  return opts.map(([v,l])=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(l)}</option>`).join('');
}
function refreshPayPromiseTarget(m,c){
  const section=m.querySelector('[name=section]')?.value||'installment';
  const wrap=m.querySelector('[data-promise-target]');
  const sel=m.querySelector('[name=instId]');
  if(!wrap||!sel)return;
  wrap.hidden=section==='general';
  const keep=sel.value;
  sel.innerHTML=payPromiseTargetOptions(c,section,keep);
  if(![...sel.options].some(o=>o.value===keep))sel.value='';
}
function focusPayPromise(id){
  const el=document.querySelector(`[data-promise-id="${id}"]`);
  if(!el)return;
  el.scrollIntoView({block:'center',behavior:'smooth'});
  el.classList.add('inst-flash');
  setTimeout(()=>el.classList.remove('inst-flash'),1600);
}
function addPayPromise(cid,promiseId){
  if(!canManagePayPromise())return toast('اجازه ثبت وعده پرداخت را ندارید');
  const c=S.contracts.find(x=>x.id===cid);if(!c)return;
  const prior=promiseId&&(c.payPromises||[]).find(p=>p.id===promiseId);
  if(promiseId&&!prior)return;
  if(prior&&isPayPromiseCollected(c,prior)&&!canAct('pay_edit'))return toast('وعده وصول‌شده را فقط با اجازه ویرایش پرداخت می‌توان تغییر داد');
  const entryId=prior?.id||uid();
  const section=prior?.section||'installment';
  form(prior?'ویرایش وعده پرداخت':'ثبت وعده پرداخت',[
    dlgNote('وعده پرداخت تعهد زمانی مشتری است و تا زمان وصول، مانده قرارداد و برنامه اقساط را تغییر نمی‌دهد.'),
    {k:'section',l:'بخش',t:'select',r:1,w:1,o:PAY_PROMISE_SECTIONS,d:section,on:m=>refreshPayPromiseTarget(m,c)},
    {t:'html',html:`<label class="w" data-promise-target ${section==='general'?'hidden':''}><span class="fl">ردیف مرتبط</span><select name="instId">${payPromiseTargetOptions(c,section,prior?.instId||'')}</select></label>`},
    {k:'instId',skipRender:1,d:prior?.instId||''},
    {k:'amt',l:'مبلغ وعده (تومان)',t:'money',r:1,d:prior?.amt||''},
    {k:'date',l:'تاریخ وعده',j:1,r:1,d:prior?.date||todayJ()},
    {k:'note',l:'توضیح',t:'area',w:1,d:prior?.note||''},
  ],{...(prior||{}),_sub:'مشخص کنید این وعده مربوط به کدام بخش است و مشتری چه مبلغی را در چه تاریخی می‌پردازد.',_okLabel:prior?'ذخیره وعده':'ثبت وعده'},async v=>{
    const date=normJ(v.date);
    if(!PAY_PROMISE_SECTIONS.some(x=>x[0]===v.section)){toast('بخش وعده پرداخت را انتخاب کنید');return false}
    if(!date){toast('تاریخ وعده را وارد کنید');return false}
    if(!Number.isSafeInteger(v.amt)||v.amt<=0||v.amt>1e15){toast('مبلغ وعده باید مثبت باشد');return false}
    const note=String(v.note||'').trim();
    if(note.length>500){toast('توضیح طولانی است');return false}
    if((c.payPromises||[]).length>=500&&!prior){toast('سقف تعداد وعده‌های پرداخت پر است');return false}
    let instId=v.section==='general'?'':String(v.instId||'');
    if(instId){
      const inst=(c.inst||[]).find(i=>i.id===instId);
      if(!inst||payPromiseInstSection(inst)!==v.section){toast('ردیف مرتبط با بخش انتخاب‌شده هم‌خوانی ندارد');return false}
    }
    const entry=stampPayPromise({
      id:entryId,section:v.section,amt:v.amt,date,note,instId,
      status:prior?.status||'open',
      receiptId:prior?.receiptId||'',
      movementId:prior?.movementId||'',
      collectedAmt:prior?.collectedAmt||0,
      collectedDate:prior?.collectedDate||'',
    },prior);
    const list=(c.payPromises||=[]);
    const existing=list.find(p=>p.id===entryId);
    if(existing)Object.assign(existing,entry);else list.push(entry);
    syncContractPayPromises(c);
    V.tab='sch';V.sub='';V.openPromise=entryId;
    if(v.section==='installment')V.instOpen=true;
    if(v.section==='general')V.genOpen=true;
    render();
    focusPayPromise(entryId);
    return persistOk(prior?'وعده پرداخت ذخیره شد':'وعده پرداخت ثبت شد');
  });
}
async function delPayPromise(cid,promiseId){
  const c=S.contracts.find(x=>x.id===cid);if(!c)return;
  const p=(c.payPromises||[]).find(x=>x.id===promiseId);if(!p)return;
  const collected=isPayPromiseCollected(c,p);
  if(collected&&!canAct('pay_edit'))return toast('حذف وعده وصول‌شده نیاز به اجازه ویرایش پرداخت دارد');
  if(!collected&&!canManagePayPromise())return toast('اجازه حذف وعده پرداخت را ندارید');
  const ok=await confirmUI({title:'حذف وعده پرداخت',danger:true,okLabel:'حذف وعده',body:`<p>وعده ${T(p.amt)} در تاریخ ${esc(F(p.date))} حذف شود؟</p>`});
  if(!ok)return;
  c.payPromises=(c.payPromises||[]).filter(x=>x.id!==promiseId);
  if(V.openPromise===promiseId)V.openPromise=null;
  render();
  await persistOk('وعده پرداخت حذف شد');
}
function collectPayPromise(cid,promiseId){
  if(!canAct('pay_add'))return toast('اجازه ثبت پرداخت ندارید');
  const c=S.contracts.find(x=>x.id===cid);if(!c)return;
  const p=(c.payPromises||[]).find(x=>x.id===promiseId);if(!p)return;
  if(isPayPromiseCollected(c,p))return toast('این وعده قبلاً وصول شده است');
  if(p.section==='general')return collectGeneralPayPromise(c,p);
  const targets=payPromiseTargets(c,p.section);
  const preferred=p.instId&&targets.some(i=>i.id===p.instId)?p.instId:(targets.length===1?targets[0].id:'');
  if(!targets.length){
    const hint=p.section==='deposit'?'ابتدا ردیف پیش‌پرداخت را ثبت کنید':p.section==='cash'?'ابتدا ردیف الباقی نقدی را ثبت کنید':'ابتدا قسط مربوط را در جدول ثبت کنید';
    return toast(hint);
  }
  if(preferred)return startPayPromiseCollect(c,p,preferred);
  form('انتخاب ردیف وصول',[
    dlgNote('برای وصول این وعده، ردیف پرداخت مربوط را انتخاب کنید.'),
    {k:'instId',l:'ردیف',t:'select',r:1,w:1,o:targets.map(i=>[i.id,`${i.title||'ردیف'} · ${i.date?F(i.date):'بدون سررسید'} · مانده ${T(balance(i))}`])},
  ],{_okLabel:'ادامه وصول'},v=>{
    if(!v.instId){toast('ردیف وصول را انتخاب کنید');return false}
    setTimeout(()=>startPayPromiseCollect(c,p,v.instId),0);
  });
}
function startPayPromiseCollect(c,p,instId){
  const inst=(c.inst||[]).find(i=>i.id===instId);if(!inst)return toast('ردیف پرداخت پیدا نشد');
  p.instId=inst.id;
  const recs=payPromiseReceipts(c,inst);
  PAY_PROMISE_COLLECT={cid:c.id,pid:p.id,instId:inst.id,amt:p.amt,date:p.date,note:p.note||'',before:new Set(recs.map(r=>r.id))};
  if(typeof balance==='function'&&balance(inst)<=0&&recs.length){
    finishPayPromiseCollect(c,inst,recs.at(-1));
    render();
    persistOk('وعده پرداخت وصول شد');
    return;
  }
  payEditor(inst.id);
}
function collectGeneralPayPromise(c,p){
  const linked=new Set((c.payPromises||[]).filter(x=>x.section==='general'&&x.movementId&&x.id!==p.id).map(x=>x.movementId));
  const existing=(c.movements||[]).filter(m=>m.type==='in'&&!linked.has(m.id));
  const options=[['','ثبت واریز عمومی جدید'],...existing.map(m=>[m.id,`${F(m.date)} · ${T(m.amt)} · پیگیری ${F(m.ref||'—')}`])];
  form('وصول وعده واریز عمومی',[
    dlgNote('وصول وعده باید با یک واریز واقعی ثبت شود تا مانده قرارداد درست بماند.'),
    {k:'movementId',l:'واریز',t:'select',w:1,o:options},
  ],{_okLabel:'ادامه'},v=>{
    if(v.movementId){
      const mv=existing.find(m=>m.id===v.movementId);
      if(!mv){toast('واریز انتخاب‌شده پیدا نشد');return false}
      p.movementId=mv.id;
      syncContractPayPromises(c);
      V.tab='sch';V.genOpen=true;V.openPromise=p.id;
      render();
      persistOk('وعده پرداخت وصول شد');
      return;
    }
    setTimeout(()=>{
      PAY_PROMISE_COLLECT={cid:c.id,pid:p.id,general:true,before:new Set((c.movements||[]).map(m=>m.id))};
      addMovement(c.id,null,{type:'in',amt:p.amt,date:todayJ(),note:p.note||('وصول وعده پرداخت '+F(p.date))});
    },0);
  });
}
function finishPayPromiseCollect(c,inst,forcedReceipt){
  const pending=PAY_PROMISE_COLLECT;
  if(!pending||pending.cid!==c.id)return false;
  const p=(c.payPromises||[]).find(x=>x.id===pending.pid);if(!p){PAY_PROMISE_COLLECT=null;return false}
  if(pending.general)return false;
  if(inst&&pending.instId&&inst.id!==pending.instId)return false;
  const recs=inst?payPromiseReceipts(c,inst):[];
  const added=recs.filter(r=>!pending.before.has(r.id));
  const rec=forcedReceipt||added.at(-1)||(inst&&typeof balance==='function'&&balance(inst)<=0?recs.at(-1):null);
  if(!rec)return false;
  p.instId=inst.id;
  p.receiptId=rec.id;
  PAY_PROMISE_COLLECT=null;
  syncContractPayPromises(c);
  V.openPromise=p.id;
  return true;
}
function finishGeneralPayPromiseCollect(c){
  const pending=PAY_PROMISE_COLLECT;
  if(!pending?.general||pending.cid!==c.id)return false;
  const p=(c.payPromises||[]).find(x=>x.id===pending.pid);if(!p){PAY_PROMISE_COLLECT=null;return false}
  const added=(c.movements||[]).filter(m=>m.type==='in'&&!pending.before.has(m.id));
  const mv=added.at(-1);
  if(!mv)return false;
  p.movementId=mv.id;
  PAY_PROMISE_COLLECT=null;
  syncContractPayPromises(c);
  V.genOpen=true;V.openPromise=p.id;
  return true;
}
function cddTogglePromise(id){
  V.openPromise=V.openPromise===id?null:id;render();
}
function payPromiseRowsHtml(c,section){
  syncContractPayPromises(c);
  const rows=payPromiseRows(c,section);
  if(!rows.length)return '';
  return rows.map(p=>payPromiseRowHtml(c,p)).join('');
}
function payPromiseRowHtml(c,p){
  const status=payPromiseStatus(c,p);
  const collected=status==='collected';
  const on=V.openPromise===p.id;
  const inst=payPromiseLinkedInst(c,p);
  const rec=payPromiseLinkedReceipt(c,p);
  const mv=payPromiseLinkedMovement(c,p);
  const title=inst?(inst.title||payPromiseSectionLabel(p.section)):payPromiseSectionLabel(p.section);
  const dueBits=[
    p.date?'موعد '+F(p.date):'',
    inst?'متصل به '+(inst.title||'ردیف'):'',
    p.note||'',
  ].filter(Boolean).join(' · ');
  const canCollect=!collected&&canAct('pay_add');
  const canEdit=collected?canAct('pay_edit'):canManagePayPromise();
  const canDel=collected?canAct('pay_edit'):canManagePayPromise();
  const detail=collected
    ?(rec?`وصول در ${F(rec.date||p.collectedDate||'—')} · ${T(rec.amt||p.collectedAmt||p.amt)}`:mv?`واریز عمومی ${F(mv.date)} · ${T(mv.amt)}`:'وصول شده')
    :'هنوز پرداختی برای این وعده ثبت نشده است.';
  const acts=`<div class="acts">${canCollect?`<button type="button" class="btn sm pri" onclick="event.stopPropagation();collectPayPromise('${c.id}','${p.id}')">ثبت وصول</button>`:''}${canEdit?`<button type="button" class="btn sm" onclick="event.stopPropagation();addPayPromise('${c.id}','${p.id}')">ویرایش</button>`:''}${collected&&inst?`<button type="button" class="btn sm" onclick="event.stopPropagation();payEditor('${inst.id}')">مشاهده واریز</button>`:''}${canDel?`<span class="sp"></span><button type="button" class="btn sm ghost-d" onclick="event.stopPropagation();delPayPromise('${c.id}','${p.id}')">حذف</button>`:''}</div>`;
  return `<div class="ir promise ${collected?'done':''} ${on?'sel-open':''} ${status==='overdue'?'is-late':''}" data-promise-id="${p.id}" role="button" tabindex="0" aria-expanded="${on}" onclick="cddTogglePromise('${p.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();cddTogglePromise('${p.id}')}">
    <span class="no ${collected?'settled':status==='overdue'?'overdue':'pending'}">${collected&&typeof cddIcon==='function'?cddIcon('check',15,2.2):(typeof cddIcon==='function'?cddIcon('clock',15,1.8):'')}</span>
    <div class="ir-tx"><b>${esc(title)} <span class="promise-chip">وعده پرداخت</span></b><small class="num">${esc(dueBits)}${status==='overdue'?' · <span class="tg bad">معوق</span>':''}</small></div>
    <div class="ir-am num"><b>${typeof cddAmt==='function'?cddAmt(p.amt):T(p.amt)}</b><span class="bd ${collected?'settled':status==='overdue'?'overdue':'pending'}">${payPromiseStatusLabel(status)}</span></div>
    <div class="ir-ac">${canCollect&&!on?`<button type="button" class="btn sm" onclick="event.stopPropagation();collectPayPromise('${c.id}','${p.id}')">ثبت وصول</button>`:`<span class="ch">${typeof cddIcon==='function'?cddIcon(on?'chevD':'chevL',16,1.8):''}</span>`}</div>
  </div>${on?`<div class="ir-d on"><p class="fd">${esc(detail)}</p>${acts}</div>`:''}`;
}
function payPromisePrintHtml(c){
  const rows=payPromiseRows(c);
  if(!rows.length)return '';
  const body=rows.map((p,k)=>{
    const status=payPromiseStatusLabel(payPromiseStatus(c,p));
    return `<tr><td>${F(k+1)}</td><td>وعده پرداخت</td><td>${esc(payPromiseSectionLabel(p.section))}</td><td>${money(p.amt)}</td><td>${F(p.date)}</td><td>${status}</td><td>${p.collectedDate?F(p.collectedDate):'—'}</td><td style="text-align:right">${esc(p.note||'—')}</td></tr>`;
  }).join('');
  return `<h4>وعده‌های پرداخت</h4><p class=fd>این موارد تعهد زمانی مشتری هستند و تا وصول، در مانده قرارداد محاسبه نمی‌شوند.</p>${tbl(['ردیف','نوع','بخش','مبلغ','موعد','وضعیت','تاریخ وصول','توضیح'],body)}`;
}
function payPromiseDueItems(){
  const L=[],legalDays=Math.max(1,Number(S.cfg?.legalDays)||7);
  for(const c of S.contracts||[]){
    syncContractPayPromises(c);
    for(const p of c.payPromises||[]){
      if(isPayPromiseCollected(c,p)||!p.date)continue;
      const d=diff(p.date);
      if(d<=7||d<=-legalDays)L.push({d,k:'وعده پرداخت',who:custLabel(cust(c.cust)),ph:cust(c.cust).phone,cid:c.id,legal:d<=-legalDays,desc:`${c.no} – ${payPromiseSectionLabel(p.section)}`,amt:p.amt,date:p.date,go:`go('cd','${c.id}')`});
    }
  }
  return L;
}
