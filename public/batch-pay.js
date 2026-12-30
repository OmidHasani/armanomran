/** واریز یکجا: یک فیش و یک شماره پیگیری برای چند قسط */
let PAY_PICK=null;
function payPickOn(cid){return !!(PAY_PICK&&(!cid||PAY_PICK.cid===cid))}
function payPickIds(){return PAY_PICK?.ids||[]}
function payPickReset(cid){if(PAY_PICK&&cid&&PAY_PICK.cid!==cid)PAY_PICK=null}
function batchId(){return uid()+uid().slice(0,1)}
function instTitle(i){return (i&&i.title)||'قسط'}
function batchMembers(c,batch){
  if(!c||!batch)return [];
  const rows=[];
  for(const i of c.inst||[]){
    const part=(i.parts||[]).find(p=>p.batch===batch);
    if(part)rows.push({inst:i,part});
  }
  return rows.sort((a,b)=>String(a.inst.date||'').localeCompare(String(b.inst.date||''))||String(a.inst.title||'').localeCompare(String(b.inst.title||''),'fa'));
}
function batchPayLabel(c,part){
  if(!part?.batch)return '';
  const names=batchMembers(c,part.batch).map(x=>instTitle(x.inst));
  if(names.length<2)return 'واریز یکجا';
  return 'واریز یکجا برای '+names.join('، ');
}
function installmentBatchSummary(c,i){
  const batches=[...new Set(receipts(c,i).map(p=>p.batch).filter(Boolean))];
  return batches.map(batch=>batchPayLabel(c,(i.parts||[]).find(p=>p.batch===batch))).filter(Boolean).join(' · ');
}
function batchReceiptIntro(c,i){
  const text=installmentBatchSummary(c,i);
  return text?'<p>'+esc(text)+'</p>':'';
}
function installmentBatchDeleteNote(c,i){
  const batches=[...new Set((i.parts||[]).map(p=>p.batch).filter(Boolean))];
  if(!batches.length)return '';
  const others=new Set();
  for(const batch of batches)for(const row of batchMembers(c,batch))if(row.inst.id!==i.id)others.add(instTitle(row.inst));
  return others.size?'این قسط در واریز یکجا با '+[...others].join('، ')+' است؛ سهم همین قسط از آن واریز برداشته می‌شود.':'';
}
function refreshInstPay(c,i){
  const parts=[...(i.parts||[])].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
  i.parts=parts;
  const total=sum(parts,p=>p.amt);
  i.paid=total>0&&total>=i.amt;
  const last=parts.at(-1);
  i.ref=last?.ref||'';
  i.pdate=last?.date||'';
  i.lateFee=sum(parts,p=>p.fee||0);
  i.lateDays=last&&i.date?Math.max(0,daysBetween(i.date,last.date)):0;
  i.lateCalc=calcLateFee(i.amt,instLatePct(c,i),i.lateDays);
  i.lateNote=last?.note||'';
  if(!parts.length){i.paid=false;clearLateFields(i)}
}
function detachBatch(c,batch,{keepInst}={}){
  if(!c||!batch)return;
  for(const i of c.inst||[]){
    if(!(i.parts||[]).some(p=>p.batch===batch))continue;
    i.parts=i.parts.filter(p=>p.batch!==batch||(keepInst&&i.id===keepInst));
    const left=batchMembers(c,batch);
    if(left.length===1){
      delete left[0].part.batch;
      delete left[0].part.batchTotal;
    }
    refreshInstPay(c,i);
  }
}
function detachInstallmentBatches(c,i){
  const batches=[...new Set((i.parts||[]).map(p=>p.batch).filter(Boolean))];
  for(const batch of batches)detachBatch(c,batch,{keepInst:i.id});
}
function clearInstallmentReceipts(c,i){
  detachInstallmentBatches(c,i);
  i.paid=false;i.pdate='';i.ref='';delete i.parts;clearLateFields(i);
}
function recordedPrincipal(parts){return sum(parts||[],p=>Number(p.amt)||0)}
function principalLeft(i,batch){
  if(!Array.isArray(i?.parts))return i?.paid?0:Math.max(0,Number(i?.amt)||0);
  const others=i.parts.filter(p=>!batch||p.batch!==batch);
  return Math.max(0,(Number(i.amt)||0)-recordedPrincipal(others));
}
function revealPayableSchedule(c){
  V.tab='sch';V.sub='';V.instOpen=true;V.openRow=null;
  const years=new Set(Array.isArray(V.openYears)?V.openYears.map(String):[]);
  const first=payableInstallments(c).find(i=>!isDepositInst(i)&&!isCashInst(i))||payableInstallments(c)[0];
  if(first){
    const year=typeof instYearOf==='function'?instYearOf(c,first):'';
    if(year&&year!=='early')years.add(String(year));
  }
  V.openYears=[...years];
}
function suggestedLateFee(c,i,date){
  if(isDepositInst(i)||!i.date)return 0;
  const days=Math.max(0,daysBetween(i.date,date||todayJ()));
  return calcLateFee(i.amt,instLatePct(c,i),days);
}
function allocateBatchAmount(rows,amount){
  let left=Math.max(0,Math.round(Number(amount)||0));
  const shares=rows.map(row=>{
    const take=Math.min(row.left,left);
    left-=take;
    return {...row,amt:take};
  });
  if(left>0&&shares.length){
    const last=shares.at(-1);
    if(isDepositInst(last.inst))return {shares,extra:left,blocked:true};
    last.amt+=left;
    left=0;
  }
  return {shares:shares.filter(row=>row.amt>0),extra:left,blocked:false};
}
function splitBatchFees(shares,totalFee){
  const fee=Math.max(0,Math.round(Number(totalFee)||0));
  if(!shares.length)return shares;
  const weights=shares.map(row=>Math.max(0,row.suggestFee||0));
  const weightSum=sum(weights,n=>n);
  let used=0;
  return shares.map((row,index)=>{
    const part=index===shares.length-1?fee-used:weightSum?Math.round(fee*weights[index]/weightSum):Math.round(fee/shares.length);
    used+=index===shares.length-1?0:part;
    return {...row,fee:Math.max(0,part)};
  });
}
function payableInstallments(c){
  return (c.inst||[]).filter(i=>principalLeft(i)>0).sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.title||'').localeCompare(String(b.title||''),'fa'));
}
function startPayPick(cid,ids){
  if(!canAct('pay_add'))return toast('اجازه ثبت پرداخت ندارید');
  const c=S.contracts.find(x=>x.id===cid);if(!c)return;
  PAY_PICK={cid,ids:[...new Set(ids||[])].filter(id=>payableInstallments(c).some(i=>i.id===id)),anchor:ids?.[0]||''};
  revealPayableSchedule(c);
  bindPayPickKeys();
  render();
}
function stopPayPick(){PAY_PICK=null;render()}
function clearPayPick(){
  if(!PAY_PICK)return;
  PAY_PICK.ids=[];
  PAY_PICK.anchor='';
  render();
}
function bindPayPickKeys(){
  if(bindPayPickKeys.done)return;
  bindPayPickKeys.done=true;
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!PAY_PICK)return;
    if(document.querySelector('#modal .box'))return;
    event.preventDefault();
    stopPayPick();
  });
}
function setPayPickIds(ids){
  if(!PAY_PICK)return;
  PAY_PICK.ids=[...new Set(ids)];
  render();
}
function togglePayPick(id,opts={}){
  const pair=typeof gi==='function'?gi(id):null;if(!pair)return;
  const [c,i]=pair;
  if(!payPickOn(c.id)){startPayPick(c.id,principalLeft(i)>0?[id]:[]);return}
  if(principalLeft(i)<=0)return toast('این قسط مانده‌ای برای واریز ندارد');
  const payable=payableInstallments(c).map(row=>row.id);
  const ids=new Set(payPickIds());
  if(opts.shift&&PAY_PICK.anchor){
    const from=payable.indexOf(PAY_PICK.anchor),to=payable.indexOf(id);
    if(from>=0&&to>=0){
      const [start,end]=from<to?[from,to]:[to,from];
      for(let index=start;index<=end;index++)ids.add(payable[index]);
      PAY_PICK.anchor=id;
      setPayPickIds([...ids]);
      return;
    }
  }
  if(ids.has(id))ids.delete(id);else ids.add(id);
  PAY_PICK.anchor=id;
  setPayPickIds([...ids]);
}
function pickSameDay(cid,date){
  const c=S.contracts.find(x=>x.id===cid);if(!c)return;
  const ids=payableInstallments(c).filter(i=>normJ(i.date)===normJ(date)).map(i=>i.id);
  if(ids.length<2)return toast('برای انتخاب هم‌روز حداقل دو قسط باز لازم است');
  if(!payPickOn(cid)){startPayPick(cid,ids);return}
  const selected=new Set(payPickIds());
  const allOn=ids.every(id=>selected.has(id));
  for(const id of ids){if(allOn)selected.delete(id);else selected.add(id)}
  PAY_PICK.anchor=ids[0];
  setPayPickIds([...selected]);
}
function paySameDayBatch(cid,date){
  const c=S.contracts.find(x=>x.id===cid);if(!c)return;
  const ids=payableInstallments(c).filter(i=>normJ(i.date)===normJ(date)).map(i=>i.id);
  if(ids.length<2)return toast('برای واریز یکجا حداقل دو قسط باز در این روز لازم است');
  batchPayEditor(cid,{ids});
}
function openPickedBatchPay(){
  if(!PAY_PICK)return;
  if(PAY_PICK.ids.length<2)return toast('حداقل دو قسط را انتخاب کنید');
  batchPayEditor(PAY_PICK.cid,{ids:PAY_PICK.ids});
}
function payPickNames(rows){
  const names=rows.map(i=>instTitle(i));
  if(!names.length)return '';
  if(names.length===1)return names[0];
  if(names.length<=4)return names.slice(0,-1).join('، ')+' و '+names.at(-1);
  return names.slice(0,3).join('، ')+' و '+F(names.length-3)+' قسط دیگر';
}
function payPickHtml(c){
  if(!payPickOn(c.id))return '';
  const rows=payPickIds().map(id=>(c.inst||[]).find(i=>i.id===id)).filter(Boolean)
    .sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.title||'').localeCompare(String(b.title||''),'fa'));
  const due=sum(rows,i=>principalLeft(i));
  const ready=rows.length>=2;
  const names=payPickNames(rows);
  return `<div class="pay-pick-bar noprint" role="region" aria-label="انتخاب چند قسط هم‌زمان" aria-live="polite">
    <div class="pay-pick-copy">
      <p class="pay-pick-kicker">حالت انتخاب چند قسط</p>
      <b>${rows.length?F(rows.length)+' قسط برای یک واریز':'اقساط این واریز را انتخاب کنید'}</b>
      <small>${rows.length?esc(names):'روی هر قسط بزنید. برای اقساط هم‌روز می‌توانید کل روز را یکجا انتخاب کنید.'}</small>
      <small class="num pay-pick-total">${rows.length?'جمع مانده '+money(due)+' تومان':'حداقل دو قسط لازم است'}</small>
    </div>
    <div class="pay-pick-acts">
      ${rows.length?`<button type="button" class="btn" onclick="clearPayPick()">پاک کردن</button>`:''}
      <button type="button" class="btn pri" ${ready?'':'disabled'} onclick="openPickedBatchPay()">ثبت واریز یکجا</button>
      <button type="button" class="btn" onclick="stopPayPick()">انصراف</button>
    </div>
  </div>`;
}
function batchPayEditor(cid,opts={}){
  const editing=!!opts.batch;
  if(editing?!canAct('pay_edit'):!canAct('pay_add'))return toast(editing?'اجازه ویرایش واریز را ندارید':'اجازه ثبت پرداخت ندارید');
  const c=S.contracts.find(x=>x.id===cid);if(!c)return;
  const batch=opts.batch||'';
  const current=batch?batchMembers(c,batch):[];
  if(editing&&current.length<2)return toast('واریز یکجا پیدا نشد');
  const selected=new Set(editing?current.map(x=>x.inst.id):(opts.ids||[]));
  const byDue=(a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.title||'').localeCompare(String(b.title||''),'fa');
  const pool=(c.inst||[]).filter(i=>selected.has(i.id)||principalLeft(i,batch)>0)
    .sort((a,b)=>(selected.has(b.id)-selected.has(a.id))||byDue(a,b));
  if(pool.filter(i=>selected.has(i.id)).length<2&&!editing)return toast('حداقل دو قسط را انتخاب کنید');
  const sample=current[0]?.part;
  const feeNow=sum(current,x=>x.part.fee||0);
  const amtNow=sum(current,x=>x.part.amt);
  const dateNow=sample?.date||todayJ();
  const ownerNow=sample?.owner||c.cust;
  const m=$('#modal');
  m.innerHTML=`<div class="box box-wide pay-editor batch-pay dlg-form" role="dialog" aria-modal="true" aria-labelledby="dlgTitle">
    <header class="dlg-head"><div class="dlg-tile" aria-hidden="true">${dlgSvg(DLG_IC.doc)}</div><div><h3 id="dlgTitle">${editing?'ویرایش واریز یکجا':'ثبت واریز یکجا'}</h3><p class="dlg-sub">یک واریز و یک شماره پیگیری برای چند قسط</p></div><button type="button" class="dlg-cl" aria-label="بستن" onclick="closeM()">${dlgSvg(DLG_IC.x,18)}</button></header>
    <div class="grid dlg-grid">
      ${(c.owners||[]).length>1?`<label class="w">پرداخت‌کننده<select name="receiptOwner">${[...new Set([ownerNow,...c.owners.map(o=>o.customer)])].map(id=>'<option value="'+esc(id)+'" '+(id===ownerNow?'selected':'')+'>'+esc(custLabel(cust(id)))+'</option>').join('')}</select></label>`:''}
      <div class="w" data-check-picker></div>
      <label>مبلغ اصل کل<div class="aff"><input name="amount" class="fa-num" inputmode="numeric" lang="fa" value="${money(amtNow||sum(pool.filter(i=>selected.has(i.id)),i=>principalLeft(i,batch)))}" oninput="fmtIn(this);ensureMoneyWords(this)"><span>تومان</span></div></label>
      <label>تاریخ واریز<div class="aff d"><input name="date" class="fa-num" value="${F(dateNow)}" readonly onclick="dpick(this)">${dlgSvg(DLG_IC.cal,18)}</div></label>
      <label>شماره پیگیری<input name="ref" class="fa-num" maxlength="80" lang="fa" inputmode="numeric" autocomplete="off" value="${esc(F(sample?.ref||''))}"></label>
      <label>حساب دریافت وجه<select name="accountId">${bankOptions(sample?.accountId||c.accountId||proj(c.proj)?.accountId||'')}</select></label>
      <label>جریمه وصول‌شده<div class="aff"><input name="fee" class="fa-num" inputmode="numeric" lang="fa" value="${money(editing?feeNow:0)}" oninput="fmtIn(this);ensureMoneyWords(this)"><span>تومان</span></div></label>
      <label class="w">توضیح واریز<input name="note" maxlength="1000" value="${esc(sample?.note||'')}"></label>
      <div class="w pay-stats" id="batchAlloc"><div class="pay-stats-row"><div><small>قسط انتخابی</small><b>—</b></div><div><small>جمع مانده</small><b>—</b></div><div><small>مبلغ واریز</small><b>—</b></div></div></div>
      <p class="fd w" id="batchAllocHint"></p>
      <p class="fd w">اقساط این واریز؛ موارد انتخاب‌شده اول فهرست هستند.</p>
      <div class="w batch-pick-list" id="batchPickList">${pool.map(i=>{
        const left=principalLeft(i,batch);
        const on=selected.has(i.id);
        return `<label class="batch-pick-row${on?' on':''}"><input type="checkbox" value="${esc(i.id)}" ${on?'checked':''}><span><b>${esc(instTitle(i))}</b><small class="num">${i.date?'سررسید '+F(i.date)+' · ':''}مانده ${money(left)} تومان</small></span></label>`;
      }).join('')}</div>
      <p role="alert" class="payment-error w"></p>
    </div>
    <div class="act dlg-act"><button type="button" id="postBatchPay" class="pri">${editing?'ذخیره واریز یکجا':'ثبت واریز یکجا'}</button>${editing&&canAct('pay_edit')?'<button type="button" class="x" id="dropBatchPay">حذف این واریز یکجا</button>':''}<button type="button" onclick="closeM()">انصراف</button></div>
  </div>`;
  openM();
  const box=m.querySelector('.batch-pay');
  const readCheck=bindPaymentCheck(box,()=>box.querySelector('[name=receiptOwner]')?.value||ownerOn(c,normJ(box.querySelector('[name=date]').value)),{amount:'amount',current:sample?.paymentCheck,fee:'fee'});
  bindFaDigits(box.querySelector('[name=ref]'));
  ensureMoneyWords(box.querySelector('[name=amount]'));
  ensureMoneyWords(box.querySelector('[name=fee]'));
  const chosen=()=>[...box.querySelectorAll('#batchPickList input:checked')].map(el=>pool.find(i=>i.id===el.value)).filter(Boolean).sort(byDue);
  const amountInput=box.querySelector('[name=amount]');
  const syncAmountDefault=()=>{
    if(editing||amountInput.dataset.touched)return;
    const due=sum(chosen(),i=>principalLeft(i,batch));
    amountInput.value=due?money(due):'';
    ensureMoneyWords(amountInput);
  };
  const syncFeeDefault=()=>{
    if(editing||box.querySelector('[name=fee]').dataset.touched)return;
    const date=normJ(box.querySelector('[name=date]').value)||todayJ();
    const fee=sum(chosen(),i=>suggestedLateFee(c,i,date));
    box.querySelector('[name=fee]').value=fee?money(fee):'';
    ensureMoneyWords(box.querySelector('[name=fee]'));
  };
  const paint=()=>{
    const rows=chosen().map(i=>({inst:i,left:principalLeft(i,batch),suggestFee:suggestedLateFee(c,i,normJ(box.querySelector('[name=date]').value)||todayJ())}));
    const amount=num(box.querySelector('[name=amount]').value);
    const plan=allocateBatchAmount(rows,amount);
    const due=sum(rows,r=>r.left);
    box.querySelector('#batchAlloc').innerHTML=`<div class="pay-stats-row"><div><small>قسط انتخابی</small><b>${F(rows.length)}</b></div><div><small>جمع مانده</small><b>${T(due)}</b></div><div><small>مبلغ واریز</small><b>${T(amount)}</b></div></div>
      <div class="batch-share-list">${plan.shares.map(row=>`<div><span>${esc(instTitle(row.inst))}</span><b class="num">${money(row.amt)}</b></div>`).join('')||'<div><span>هنوز سهمی تخصیص نشده</span></div>'}</div>`;
    const hint=box.querySelector('#batchAllocHint');
    if(rows.length<2)hint.textContent='حداقل دو قسط را انتخاب کنید.';
    else if(amount>due)hint.textContent='مبلغ بیشتر از جمع مانده است؛ مازاد روی آخرین قسط انتخابی می‌نشیند.';
    else if(amount<due)hint.textContent='مبلغ کمتر از جمع مانده است؛ از سررسید قدیمی‌تر پر می‌شود و قسط آخر ممکن است جزئی بماند.';
    else hint.textContent='مبلغ با جمع مانده اقساط انتخابی برابر است.';
  };
  box.querySelector('[name=fee]').addEventListener('input',()=>{box.querySelector('[name=fee]').dataset.touched='1'});
  amountInput.addEventListener('input',()=>{amountInput.dataset.touched='1'});
  box.querySelector('#batchPickList').addEventListener('change',event=>{
    event.target.closest('.batch-pick-row')?.classList.toggle('on',event.target.checked);
    syncAmountDefault();syncFeeDefault();paint();
  });
  amountInput.addEventListener('input',paint);
  box.querySelector('[name=date]').addEventListener('change',()=>{syncFeeDefault();paint()});
  syncFeeDefault();paint();
  const drop=box.querySelector('#dropBatchPay');
  if(drop)drop.onclick=async()=>{
    const ok=await confirmUI({title:'حذف واریز یکجا',danger:true,okLabel:'حذف واریز یکجا',body:'<p>'+esc(batchPayLabel(c,sample))+' حذف شود؟ سهم همه اقساط این فیش برداشته می‌شود.</p>'});
    if(!ok)return;
    detachBatch(c,batch);
    PAY_PICK=null;render();
    if(await persistOk('واریز یکجا حذف شد'))closeM();
  };
  box.querySelector('#postBatchPay').onclick=async()=>{
    const submit=box.querySelector('#postBatchPay');if(submit.disabled)return;submit.disabled=true;
    const err=box.querySelector('.payment-error');if(err)err.textContent='';
    try{
      const rows=chosen().map(i=>({inst:i,left:principalLeft(i,batch),suggestFee:suggestedLateFee(c,i,normJ(box.querySelector('[name=date]').value)||todayJ())}));
      if(rows.length<2)throw Error('حداقل دو قسط را انتخاب کنید.');
      const amount=num(box.querySelector('[name=amount]').value);
      const date=normJ(box.querySelector('[name=date]').value);
      const fee=num(box.querySelector('[name=fee]').value);
      let ref=box.querySelector('[name=ref]').value.trim();
      if(sample&&ref===F(sample.ref||''))ref=sample.ref||'';
      if(!Number.isSafeInteger(amount)||amount<=0||amount>1e15||!date||!Number.isSafeInteger(fee)||fee<0)throw Error('مبلغ مثبت و تاریخ معتبر وارد کنید.');
      if(!ref)throw Error('شماره پیگیری واریز را وارد کنید.');
      const nextBatch=batch||batchId();
      const hit=findPayRefHit(ref,{kind:'batch',contract:c.id,batch:nextBatch});
      if(hit)throw Error('شماره پیگیری '+F(ref)+' در '+hit.kind+' '+hit.no+' برای '+hit.who+' ثبت شده است.');
      const paymentCheck=readCheck();
      const plan=allocateBatchAmount(rows,amount);
      if(plan.blocked)throw Error('مازاد واریز را نمی‌توان روی پیش‌پرداخت نشاند؛ مبلغ را کم کنید یا قسط دیگری انتخاب کنید.');
      if(plan.shares.length<2)throw Error('با این مبلغ فقط یک قسط پوشش داده می‌شود؛ مبلغ را بیشتر کنید یا قسط‌ها را کمتر کنید.');
      const shares=splitBatchFees(plan.shares,fee);
      if(paymentCheck){
        const check=paymentCheckList().find(x=>x.id===paymentCheck);
        const total=sum(shares,row=>row.amt+row.fee);
        if(!check||check.amt!==total)throw Error('مبلغ چک باید با جمع اصل و جریمه این واریز یکجا برابر باشد.');
      }
      const owner=box.querySelector('[name=receiptOwner]')?.value||ownerOn(c,date);
      const accountId=paymentCheck?'':box.querySelector('[name=accountId]').value;
      const note=box.querySelector('[name=note]').value.trim();
      const warnings=[];
      const due=sum(rows,r=>r.left);
      if(amount!==due)warnings.push(amount>due?'مبلغ واریز از جمع مانده بیشتر است':'مبلغ واریز از جمع مانده کمتر است و بعضی اقساط کامل تسویه نمی‌شوند');
      if(shares.some(row=>isDepositInst(row.inst)&&row.amt>row.left))throw Error('مجموع واریز پیش‌پرداخت از مبلغ توافقی بیشتر می‌شود.');
      warnings.push(batchPayLabel({...c,inst:c.inst}, {batch:nextBatch}) || ('واریز یکجا برای '+shares.map(row=>instTitle(row.inst)).join('، ')));
      const ok=await confirmUI({
        title:'تأیید واریز یکجا',
        body:`<p>یک فیش به مبلغ <b>${T(amount)}</b> با پیگیری <b>${esc(F(ref))}</b> روی این اقساط ثبت می‌شود.</p><p class="sheet-meta">${esc(moneyWordsHint(amount))}</p>`,
        items:shares.map(row=>instTitle(row.inst)+' · '+T(row.amt)+(row.fee?' · جریمه '+T(row.fee):'')),
        okLabel:'تأیید و ثبت',
        cancelLabel:'بازگشت به ویرایش'
      });
      if(!ok)return;
      if(batch){
        for(const i of c.inst||[]){
          if(!(i.parts||[]).some(p=>p.batch===batch))continue;
          i.parts=i.parts.filter(p=>p.batch!==batch);
          refreshInstPay(c,i);
        }
      }
      const stamp={date,ref,owner,name:cust(owner).name,accountId,note,batch:nextBatch,batchTotal:amount};
      for(const row of shares){
        const i=row.inst;
        const prev=(current.find(x=>x.inst.id===i.id)||{}).part;
        const next={
          ...(paymentCheck?{paymentCheck}:{}),
          id:prev?.id||uid(),
          amt:row.amt,fee:row.fee,
          ...stamp,
          name:prev?.owner===owner?prev.name:stamp.name,
        };
        if(typeof stampPayAudit==='function')stampPayAudit(next,editing?prev:null);
        else{next.by=prev?.by||actor();next.time=prev?.time||nowHM()}
        i.parts=[...(i.parts||[]),next];
        const recorded=recordedPrincipal(i.parts);
        if(recorded>i.amt&&!isDepositInst(i))applyOverpay(c,i,recorded);
        refreshInstPay(c,i);
        if(c.ed){delete c.ed['rc_'+i.id];delete c.ed.sched}
      }
      PAY_PICK=null;
      if(typeof syncContractPayPromises==='function')syncContractPayPromises(c);
      INST_FOCUS_ID=shares[0].inst.id;V.tab='sch';V.openRow=shares[0].inst.id;V.instOpen=true;
      render();
      if(typeof focusInstRow==='function')focusInstRow(shares[0].inst.id);
      if(await persistOk('واریز یکجا در پایگاه داده ذخیره شد')&&submit.isConnected)closeM();
    }catch(e){const error=box.querySelector('.payment-error');if(error)error.textContent=e.message;else toast(e.message)}
    finally{submit.disabled=false}
  };
}
