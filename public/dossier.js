const depositDefault='پیش‌پرداخت';
function receipts(c,i){
  if(Array.isArray(i.parts))return i.parts;
  if(!i.paid)return [];
  const owner=ownerOn(c,i.pdate||i.date);
  return [{id:i.id,amt:i.amt,date:i.pdate||i.date,ref:i.ref||'',owner,name:cust(owner).name,fee:i.lateFee||0,note:i.lateNote||''}];
}
function receiptReference(c,p){
  if(!p.reservePayId)return p.ref||'';
  return S.reservations.find(r=>r.id===c.reservationId)?.pays.find(x=>x.id===p.reservePayId)?.ref||'';
}
function recorded(i){return Array.isArray(i.parts)?sum(i.parts,p=>p.amt):i.paid?i.amt:0}
function stampPayAudit(next,original,keys){
  const fields=keys||['amt','date','ref','fee','note','accountId','owner','name','paymentCheck','type','kind','batchTotal'];
  if(!original){
    next.by=next.by||actor();
    next.time=next.time||nowHM();
    return next;
  }
  next.by=original.by||'';
  next.time=original.time||'';
  const changed=fields.some(k=>String(original[k]??'')!==String(next[k]??''));
  if(changed){
    next.editedBy=actor();
    next.editedAt=todayJ();
    next.editedTime=nowHM();
  }else{
    if(original.editedBy)next.editedBy=original.editedBy;
    if(original.editedAt)next.editedAt=original.editedAt;
    if(original.editedTime)next.editedTime=original.editedTime;
  }
  return next;
}
function collected(i){return paymentSettlement.received(i)}
function balance(i){return Math.max(0,i.amt-collected(i))}
function ownerOn(c,date){
  const changes=c.transfers||[];
  return changes.find(t=>date<t.date)?.from||c.cust;
}
function panelMenu(label,buttons){return '<details class="action-menu"><summary type="button">'+label+'</summary><div>'+buttons+'</div></details>'}
function payEditor(id){
  if(!canAct('pay_add')&&!canAct('pay_edit'))return toast('اجازه ثبت پرداخت ندارید');
  if(typeof PAY_PROMISE_COLLECT!=='undefined'&&PAY_PROMISE_COLLECT&&PAY_PROMISE_COLLECT.instId&&PAY_PROMISE_COLLECT.instId!==id)PAY_PROMISE_COLLECT=null;
  const [c,i]=gi(id), old=receipts(c,i),deposit=isDepositInst(i);
  const m=$('#modal');
  const got=collected(i), rem=balance(i), pct=i.amt?Math.min(100,Math.round(100*got/i.amt)):0;
  m.innerHTML=`<div class="box box-wide pay-editor dlg-form" role="dialog" aria-modal="true" aria-labelledby="dlgTitle">
    <header class="dlg-head"><div class="dlg-tile" aria-hidden="true">${dlgSvg(DLG_IC.doc)}</div><div><h3 id="dlgTitle">واریزهای ${esc(i.title)}</h3><p class="dlg-sub">${deposit?'پیش‌پرداخت توافقی':'قسط'} — مدیریت واریزها</p></div><button type="button" class="dlg-cl" aria-label="بستن" onclick="closeM()">${dlgSvg(DLG_IC.x,18)}</button></header>
    <div class="grid dlg-grid">
      <div class="pay-stats"><div class="pay-stats-row"><div><small>مبلغ قسط</small><b>${T(i.amt)}</b></div><div><small>وصول‌شده</small><b style="color:var(--dlg-acc,#0f766e)">${T(got)}</b></div><div><small>مانده</small><b>${T(rem)}</b></div></div><div class="bar"><i style="width:${pct}%"></i></div></div>
      <div id="receiptRows" class="w"></div>
      <button type="button" id="moreReceipt" class="add w">+ افزودن واریز</button>
      <p role="alert" class="payment-error w"></p>
    </div>
    <div class="act dlg-act"><button type="button" id="postReceipts" class="pri">ثبت تغییرات</button><button type="button" onclick="closeM()">انصراف</button></div></div>`;
  openM();
  function append(p){
    const n=(m.querySelectorAll('fieldset.receipt-row').length||0)+1;
    const row=document.createElement('fieldset');row.className='receipt-row';row.dataset.id=p.id;
    row.innerHTML=`<legend><span>واریز ${F(n)}${p.batch?' · یکجا':''}</span><button class="btn ghost r" type="button">${p.batch?'مدیریت واریز یکجا':'حذف این واریز'}</button></legend>${p.batch?`<p class="fd">${esc(batchPayLabel(c,p))}</p>`:''}<div class="grid"><div class="w" data-check-picker></div>
    ${(c.owners||[]).length>1?`<label class="w">پرداخت‌کننده<select name="receiptOwner">${[...new Set([p.owner||c.cust,...c.owners.map(o=>o.customer)])].map(id=>'<option value="'+esc(id)+'" '+(id===(p.owner||c.cust)?'selected':'')+'>'+esc(custLabel(cust(id)))+'</option>').join('')}</select></label>`:''}
    <label>مبلغ اصل<div class="aff"><input name="amount" class="fa-num" inputmode="numeric" lang="fa" value="${money(p.amt)}" oninput="fmtIn(this);ensureMoneyWords(this)"><span>تومان</span></div></label>
    <label>تاریخ واریز<div class="aff d"><input name="date" class="fa-num" value="${F(p.date)}" readonly onclick="dpick(this)">${dlgSvg(DLG_IC.cal,18)}</div></label>
    <label>شماره پیگیری<input name="ref" class="fa-num" maxlength="80" lang="fa" inputmode="numeric" autocomplete="off" value="${esc(F(receiptReference(c,p)))}"></label>
    <label>حساب دریافت وجه<select name="accountId">${bankOptions(p.accountId||'')}</select></label>
    <label>جریمه وصول‌شده<div class="aff"><input name="fee" class="fa-num" inputmode="numeric" lang="fa" value="${money(p.fee||0)}" oninput="fmtIn(this);ensureMoneyWords(this)"><span>تومان</span></div></label>
    <label>توضیح واریز یا تعدیل جریمه<input name="note" maxlength="1000" value="${esc(p.note||'')}"></label></div>`;
    row.readPaymentCheck=bindPaymentCheck(row,()=>row.querySelector('[name=receiptOwner]')?.value||ownerOn(c,normJ(row.querySelector('[name=date]').value)),{amount:'amount',current:p.paymentCheck});
    if(p.reservePayId||!canAct('pay_edit')&&old.some(x=>x.id===p.id))row.disabled=true;
    if(p.batch)row.querySelectorAll('input,select,textarea').forEach(el=>{el.disabled=true});
    row.querySelector('button').onclick=()=>{
      if(p.batch){if(canAct('pay_edit'))batchPayEditor(c.id,{batch:p.batch});return}
      row.remove();
    };
    bindFaDigits(row.querySelector('[name=ref]'));
    ensureMoneyWords(row.querySelector('[name=amount]'));
    ensureMoneyWords(row.querySelector('[name=fee]'));
    m.querySelector('#receiptRows').append(row);
  }
  const pending=typeof PAY_PROMISE_COLLECT!=='undefined'&&PAY_PROMISE_COLLECT&&PAY_PROMISE_COLLECT.instId===id?PAY_PROMISE_COLLECT:null;
  const add=()=>{
    const left=Math.max(0,i.amt-sum([...m.querySelectorAll('[name=amount]')],el=>num(el.value)));
    const amt=pending?Math.min(Number(pending.amt)||left,left||Number(pending.amt)||0):left;
    append({id:uid(),amt,accountId:c.accountId||proj(c.proj)?.accountId||'',date:todayJ(),ref:'',note:pending?.note||'',fee:deposit||old.length?0:calcLateFee(i.amt,instLatePct(c,i),Math.max(0,-diff(i.date)))});
  };
  old.forEach(append);if((!old.length||pending)&&canAct('pay_add'))add();
  $('#moreReceipt').hidden=!canAct('pay_add');
  $('#moreReceipt').onclick=add;
  $('#postReceipts').onclick=async()=>{
    const submit=m.querySelector('#postReceipts');if(submit.disabled)return;submit.disabled=true;
    const parts=[],seen=new Set(),warnings=[];
    const err=m.querySelector('.payment-error');if(err)err.textContent='';
    try{
      for(const row of m.querySelectorAll('fieldset')){
        const get=k=>row.querySelector('[name='+k+']').value.trim();
        const amt=num(get('amount')),date=normJ(get('date')),fee=num(get('fee'));
        let ref=get('ref');
        const original=old.find(p=>p.id===row.dataset.id);
        if(original&&ref===F(original.ref||''))ref=original.ref||'';
        if(!Number.isSafeInteger(amt)||amt<=0||amt>1e15||!date||!Number.isSafeInteger(fee)||fee<0||fee>1e15)throw Error('مبلغ مثبت و تاریخ معتبر وارد کنید.');
        if(!ref&&(!original||original.ref))throw Error('شماره پیگیری هر واریز را وارد کنید.');
        if(original&&(original.batch||original.reservePayId||!canAct('pay_edit'))){parts.push(original);continue}
        const hit=findPayRefHit(ref,{kind:'inst',id:i.id});
        if(hit)throw Error('شماره پیگیری '+F(ref)+' در '+hit.kind+' '+hit.no+' برای '+hit.who+' ثبت شده است.');
        const key=refKey(ref);if(key&&seen.has(key))throw Error('شماره پیگیری در دو واریز همین قسط تکرار شده است.');seen.add(key);
        const owner=row.querySelector('[name=receiptOwner]')?.value||(original?.date===date?original.owner:ownerOn(c,date));
        const paymentCheck=row.readPaymentCheck();
        if(paymentCheck&&parts.some(p=>p.paymentCheck===paymentCheck))throw Error('این چک برای دو واریز انتخاب شده است.');
        parts.push(stampPayAudit({
          ...(paymentCheck?{paymentCheck}:{}),
          id:row.dataset.id,amt,date,ref,fee,
          ...(get('accountId')?{accountId:get('accountId')}:{}),
          note:get('note'),owner,
          name:original?.owner===owner?original.name:cust(owner).name,
          ...(original?.batch?{batch:original.batch}:{}),
          ...(original?.batchTotal?{batchTotal:original.batchTotal}:{}),
          ...(original?.reservePayId?{reservePayId:original.reservePayId}:{}),
        },original));
        if(!deposit&&original?.amt!==amt&&(amt>i.amt||amt<i.amt/2))warnings.push(T(amt)+(amt>i.amt?' بیشتر از مبلغ قسط':' کمتر از نصف مبلغ قسط'));
      }
      const total=sum(parts,p=>p.amt);
      const mode=autoModeOf(c);
      if(deposit&&total>i.amt)throw Error('مجموع واریزها از پیش‌پرداخت توافقی بیشتر است؛ مبلغ قابل ثبت را بررسی کنید.');
      if(total>i.amt){
        warnings.push('جمع واریزها '+T(total)+'، بیشتر از مبلغ قسط '+T(i.amt));
        if(mode!=='off')warnings.push(mode==='year'
          ? 'مازاد از اقساط بازِ همین سال کم و تقسیم می‌شود'
          : 'مازاد به نسبت مبلغ اقساط باز قابل‌تعدیل از آن‌ها کم می‌شود');
        else warnings.push('محاسبه مانده خاموش است؛ فقط مبلغ همین قسط به '+T(total)+' به‌روز می‌شود');
      }
      if(total>i.amt){
        const preview=structuredClone(c);
        applyOverpay(preview,preview.inst.find(row=>row.id===i.id),total);
        const change=payParts(c).gap-payParts(preview).gap;
        if(budgetWarning(c,change))warnings.push('جمع برنامه پس از واریز '+T(c.total-payParts(preview).gap)+'، قیمت واحد '+T(c.total)+' و مبلغ مازاد '+T(-payParts(preview).gap)+' است.');
      }
      const receivedTotal=paymentSettlement.total(parts);
      const receiptWarning=budgetWarning(c,receivedTotal-collected(i),paidSum(c));
      if(receiptWarning)warnings.push('جمع وصولی با این واریز به '+T(paidSum(c)+receivedTotal-collected(i))+' می‌رسد؛ مازاد بر قیمت واحد '+T(paidSum(c)+receivedTotal-collected(i)-c.total)+' است.');
      const removed=old.some(p=>!parts.some(x=>x.id===p.id));
      if(removed)warnings.push('برخی واریزهای قبلی از این قسط حذف می‌شوند');
      if(warnings.length){
        const ok=await confirmUI({
          title:'بررسی مبلغ واریز',
          warn:true,
          body:`<p>قبل از ثبت، این موارد را یک‌بار دیگر ببینید. در صورت صحت، تأیید کنید.</p><p class="sheet-meta">مبلغ قسط <b>${T(i.amt)}</b> — جمع واریزها <b>${T(total)}</b>${total?` — ${esc(moneyWordsHint(total))}`:''}</p>`,
          items:warnings,
          okLabel:'تأیید و ثبت',
          cancelLabel:'بازگشت به ویرایش'
        });
        if(!ok)return;
      }
      if(total>i.amt)applyOverpay(c,i,total);
      i.parts=parts.sort((a,b)=>a.date.localeCompare(b.date));i.paid=total>0&&total>=i.amt;
      const last=parts.at(-1);i.ref=last?.ref||'';i.pdate=last?.date||'';i.lateFee=sum(parts,p=>p.fee);
      i.lateDays=last&&i.date?Math.max(0,daysBetween(i.date,last.date)):0;i.lateCalc=calcLateFee(i.amt,instLatePct(c,i),i.lateDays);i.lateNote=last?.note||'';
      if(c.ed){delete c.ed['rc_'+id];delete c.ed.sched}
      if(typeof finishPayPromiseCollect==='function')finishPayPromiseCollect(c,i);
      else if(typeof syncContractPayPromises==='function')syncContractPayPromises(c);
      INST_FOCUS_ID=id;V.tab='sch';V.openRow=id;V.instOpen=true;
      render();
      focusInstRow(id);
      if(await persistOk('واریز در پایگاه داده ذخیره شد')&&submit.isConnected)closeM();
    }catch(e){const error=m.querySelector('.payment-error');if(error)error.textContent=e.message;else toast(e.message)}finally{submit.disabled=false}
  };
}
function receiptEditor(instId,partId){
  if(!canAct('pay_edit'))return toast('اجازه ویرایش واریز را ندارید');
  const pair=gi(instId);if(!pair)return;
  const [c,i]=pair,old=receipts(c,i),p=old.find(x=>x.id===partId);
  if(!p)return toast('واریز پیدا نشد');
  if(p.batch)return batchPayEditor(c.id,{batch:p.batch});
  if(p.reservePayId)return toast('این واریز از رزرو آمده؛ از پرونده رزرو ویرایش کنید');
  const deposit=isDepositInst(i),m=$('#modal');
  m.innerHTML=`<div class="box box-wide pay-editor dlg-form" role="dialog" aria-modal="true" aria-labelledby="dlgTitle">
    <header class="dlg-head"><div class="dlg-tile" aria-hidden="true">${dlgSvg(DLG_IC.doc)}</div><div><h3 id="dlgTitle">ویرایش واریز ${esc(i.title)}</h3><p class="dlg-sub">${deposit?'پیش‌پرداخت توافقی':'قسط'} — اصلاح همین واریز</p></div><button type="button" class="dlg-cl" aria-label="بستن" onclick="closeM()">${dlgSvg(DLG_IC.x,18)}</button></header>
    <div class="grid dlg-grid">
      ${(c.owners||[]).length>1?`<label class="w">پرداخت‌کننده<select name="receiptOwner">${[...new Set([p.owner||c.cust,...c.owners.map(o=>o.customer)])].map(id=>'<option value="'+esc(id)+'" '+(id===(p.owner||c.cust)?'selected':'')+'>'+esc(custLabel(cust(id)))+'</option>').join('')}</select></label>`:''}
      <div class="w" data-check-picker></div>
      <label>مبلغ اصل<div class="aff"><input name="amount" class="fa-num" inputmode="numeric" lang="fa" value="${money(p.amt)}" oninput="fmtIn(this);ensureMoneyWords(this)"><span>تومان</span></div></label>
      <label>تاریخ واریز<div class="aff d"><input name="date" class="fa-num" value="${F(p.date)}" readonly onclick="dpick(this)">${dlgSvg(DLG_IC.cal,18)}</div></label>
      <label>شماره پیگیری<input name="ref" class="fa-num" maxlength="80" lang="fa" inputmode="numeric" autocomplete="off" value="${esc(F(receiptReference(c,p)))}"></label>
      <label>حساب دریافت وجه<select name="accountId">${bankOptions(p.accountId||'')}</select></label>
      <label>جریمه وصول‌شده<div class="aff"><input name="fee" class="fa-num" inputmode="numeric" lang="fa" value="${money(p.fee||0)}" oninput="fmtIn(this);ensureMoneyWords(this)"><span>تومان</span></div></label>
      <label class="w">توضیح واریز یا تعدیل جریمه<input name="note" maxlength="1000" value="${esc(p.note||'')}"></label>
      <p class="fd w">${p.by?`ثبت‌شده توسط ${esc(p.by)}`:''}${p.editedBy?`${p.by?' · ':''}آخرین ویرایش ${esc(p.editedBy)}${p.editedAt?' · '+esc(F(p.editedAt)):''}${p.editedTime?' ساعت '+esc(F(p.editedTime)):''}`:''}</p>
      <p role="alert" class="payment-error w"></p>
    </div>
    <div class="act dlg-act"><button type="button" id="saveReceipt" class="pri">ذخیره ویرایش</button><button type="button" class="x" id="dropReceipt">حذف این واریز</button><button type="button" onclick="closeM()">انصراف</button></div></div>`;
  openM();
  const box=m.querySelector('.pay-editor');
  box.readPaymentCheck=bindPaymentCheck(box,()=>box.querySelector('[name=receiptOwner]')?.value||ownerOn(c,normJ(box.querySelector('[name=date]').value)),{amount:'amount',current:p.paymentCheck});
  bindFaDigits(box.querySelector('[name=ref]'));
  ensureMoneyWords(box.querySelector('[name=amount]'));
  ensureMoneyWords(box.querySelector('[name=fee]'));
  const finish=async(parts,msg)=>{
    const total=sum(parts,x=>x.amt);
    if(deposit&&total>i.amt)throw Error('مجموع واریزها از پیش‌پرداخت توافقی بیشتر است؛ مبلغ قابل ثبت را بررسی کنید.');
    if(total>i.amt)applyOverpay(c,i,total);
    i.parts=parts;
    if(typeof refreshInstPay==='function')refreshInstPay(c,i);
    else{
      i.parts=parts.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
      i.paid=total>0&&total>=i.amt;
      const last=i.parts.at(-1);i.ref=last?.ref||'';i.pdate=last?.date||'';i.lateFee=sum(i.parts,x=>x.fee||0);
    }
    if(c.ed){delete c.ed['rc_'+i.id];delete c.ed.sched}
    if(typeof syncContractPayPromises==='function')syncContractPayPromises(c);
    INST_FOCUS_ID=i.id;V.tab='sch';V.openRow=i.id;V.instOpen=true;
    render();
    if(typeof focusInstRow==='function')focusInstRow(i.id);
    return persistOk(msg);
  };
  m.querySelector('#dropReceipt').onclick=async()=>{
    const ok=await confirmUI({title:'حذف واریز',warn:true,body:'<p>این واریز از قسط حذف می‌شود و سابقه حذف در تاریخچه ثبت می‌گردد.</p>',okLabel:'حذف واریز',cancelLabel:'انصراف'});
    if(!ok)return;
    try{
      const saved=await finish(old.filter(x=>x.id!==p.id).map(x=>({...x})),'واریز حذف شد');
      if(saved&&m.isConnected)closeM();
    }catch(e){toast(e.message)}
  };
  m.querySelector('#saveReceipt').onclick=async()=>{
    const submit=m.querySelector('#saveReceipt');if(submit.disabled)return;submit.disabled=true;
    const err=m.querySelector('.payment-error');if(err)err.textContent='';
    try{
      const get=k=>box.querySelector('[name='+k+']').value.trim();
      const amt=num(get('amount')),date=normJ(get('date')),fee=num(get('fee'));
      let ref=get('ref');
      if(ref===F(p.ref||''))ref=p.ref||'';
      if(!Number.isSafeInteger(amt)||amt<=0||amt>1e15||!date||!Number.isSafeInteger(fee)||fee<0||fee>1e15)throw Error('مبلغ مثبت و تاریخ معتبر وارد کنید.');
      if(!ref&&p.ref)throw Error('شماره پیگیری واریز را وارد کنید.');
      const hit=findPayRefHit(ref,{kind:'inst',id:i.id});
      if(hit)throw Error('شماره پیگیری '+F(ref)+' در '+hit.kind+' '+hit.no+' برای '+hit.who+' ثبت شده است.');
      if(old.some(x=>x.id!==p.id&&refKey(x.ref)&&refKey(x.ref)===refKey(ref)))throw Error('شماره پیگیری در دو واریز همین قسط تکرار شده است.');
      const owner=box.querySelector('[name=receiptOwner]')?.value||(p.date===date?p.owner:ownerOn(c,date));
      const paymentCheck=box.readPaymentCheck();
      if(paymentCheck&&old.some(x=>x.id!==p.id&&x.paymentCheck===paymentCheck))throw Error('این چک برای دو واریز انتخاب شده است.');
      const next=stampPayAudit({
        ...(paymentCheck?{paymentCheck}:{}),
        id:p.id,amt,date,ref,fee,
        ...(get('accountId')?{accountId:get('accountId')}:{}),
        note:get('note'),owner,
        name:p.owner===owner?p.name:cust(owner).name,
      },p);
      const parts=old.map(x=>x.id===p.id?next:{...x});
      const total=sum(parts,x=>x.amt),warnings=[];
      if(!deposit&&p.amt!==amt&&(amt>i.amt||amt<i.amt/2))warnings.push(T(amt)+(amt>i.amt?' بیشتر از مبلغ قسط':' کمتر از نصف مبلغ قسط'));
      if(total>i.amt){
        warnings.push('جمع واریزها '+T(total)+'، بیشتر از مبلغ قسط '+T(i.amt));
        const mode=autoModeOf(c);
        if(mode!=='off')warnings.push(mode==='year'?'مازاد از اقساط بازِ همین سال کم و تقسیم می‌شود':'مازاد به نسبت مبلغ اقساط باز قابل‌تعدیل از آن‌ها کم می‌شود');
        else warnings.push('محاسبه مانده خاموش است؛ فقط مبلغ همین قسط به '+T(total)+' به‌روز می‌شود');
      }
      if(warnings.length){
        const ok=await confirmUI({title:'بررسی مبلغ واریز',warn:true,body:`<p>قبل از ثبت، این موارد را یک‌بار دیگر ببینید. در صورت صحت، تأیید کنید.</p><p class="sheet-meta">مبلغ قسط <b>${T(i.amt)}</b> — جمع واریزها <b>${T(total)}</b></p>`,items:warnings,okLabel:'تأیید و ثبت',cancelLabel:'بازگشت به ویرایش'});
        if(!ok)return;
      }
      if(await finish(parts,'ویرایش واریز ذخیره شد')&&submit.isConnected)closeM();
    }catch(e){if(err)err.textContent=e.message;else toast(e.message)}
    finally{submit.disabled=false}
  };
}
function installmentRow(c,i){
  if(INST_EDIT===i.id)return installmentEditForm(c,i);
  const paid=collected(i),rest=balance(i),list=receipts(c,i);
  const tone=i.paid?'ok':diff(i.date)<0?'bad':'warn';
  const status=i.paid?'تسویه':paid?'پرداخت بخشی':diff(i.date)<0?'معوق':'در انتظار';
  const extra=[canAct('cont_edit')?`<button onclick="startInstEdit('${i.id}')">ویرایش قسط</button>`:'',
    canRefer()&&!i.paid?`<button onclick="referInst('${c.id}','${i.id}')">ارجاع قسط</button>`:'',
    canRemoveSchedule()?`<button class="x" onclick="delI('${i.id}')">حذف</button>`:'',
    list.length?`<button onclick="openRc('${c.id}','${i.id}')">رسید واریزها</button>`:''].join('');
  const payBtn=canAct('pay_edit')||(canAct('pay_add')&&!i.paid);
  const series=typeof seriesLabelOf==='function'&&typeof hasMultipleSeries==='function'&&hasMultipleSeries(c)?seriesLabelOf(c,i):'';
  const dueBits=[i.date?'سررسید '+F(i.date):'بدون سررسید',series].filter(Boolean).join(' · ');
  return `<article data-open-card class="install-line" data-inst-id="${i.id}"><div class="install-main"><div><b>${esc(i.title)}</b><small>${dueBits}</small></div>
  <div><small>${isDepositInst(i)?'مبلغ توافقی':'مبلغ قسط'}</small><b>${T(i.amt)}</b></div><div><small>مانده</small><b>${T(rest)}</b>${checkHints(list)}</div>
  <span class="badge ${tone}">${status}</span><div class="line-tools">${payBtn?`<button ${list.length?'':'data-card-primary'} class="sm btn-soft" onclick="payEditor('${i.id}')">${paid&&canAct('pay_edit')?'مدیریت واریزها':'＋ ثبت واریز'}</button>`:''}${extra?panelMenu('عملیات',extra):''}</div></div>
  ${list.length?`<details class="receipt-detail"><summary data-card-primary>${F(list.length)} واریز — ${T(paid)}</summary>${list.map(p=>`<p>${F(p.date)} — ${esc(p.name)} — ${T(p.amt)} — پیگیری ${esc(F(receiptReference(c,p)||'—'))}${p.accountId?' — '+esc(bankName(p.accountId)):''}${p.fee?' — جریمه '+T(p.fee):''}${p.batch&&typeof batchPayLabel==='function'?' — '+esc(batchPayLabel(c,p)):''}</p>`).join('')}</details>`:''}</article>`;
}
const isDepositInst=i=>!!i&&(i.kind==='deposit'||/پیش.پرداخت|قرض.الحسنه/.test(i.title||''));
const isCashInst=i=>!!i&&!isDepositInst(i)&&(i.kind==='lump'||(typeof isLumpInst==='function'&&isLumpInst(i))||/الباقی|نقدی|یکجا|تسویه\s*نهایی/.test(i.title||''));
const isYearInst=i=>typeof isScheduleYearRow==='function'?isScheduleYearRow(i):!!i&&!isDepositInst(i)&&!isCashInst(i);
const regular=i=>isYearInst(i)&&!recorded(i);
function editYear(cid,yearKey){
  if(!canAct('cont_edit'))return toast('اجازه ویرایش قرارداد ندارید');
  const c=S.contracts.find(x=>x.id==cid);if(!c)return;
  V.tab='sch';V.sub='';
  stampInstYears(c);
  const key=String(yearKey);
  const p=instYearParts(c,key);
  const all=(c.inst||[]).filter(i=>isYearInst(i)&&instYearOf(c,i)===key).sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
  const open=all.filter(regular);
  if(!all.length)return toast('در این سال قسطی نیست.');
  const yearNow=sum(all,i=>i.amt);
  form('ویرایش سال — '+p.title,[
    {t:'html',html:`<p class=fd>${F(all.length)} قسط · جمع فعلی <b>${T(yearNow)}</b></p><p class=fd>جمع سال شامل تمام اقساط است. تغییر مبلغ و تاریخ روی ${F(open.length)} قسطی اعمال می‌شود که هنوز واریزی ندارند.</p>`},
    {k:'yearSum',l:'جمع جدید سال (تومان)',t:'money'},
    {k:'each',l:'یا مبلغ هر قسط (تومان)',t:'money'},
    {k:'day',l:'روز ثابت ماه (اختیاری)'},
    {k:'first',l:'اولین سررسید جدید (اختیاری)',j:1},
    {k:'step',l:'فاصله از اولین سررسید جدید (ماه)',d:'1'},
  ],{yearSum:yearNow},async v=>{
    const yearSum=num(v.yearSum)===yearNow?0:num(v.yearSum);
    const eachInput=num(v.each);
    const dayRaw=String(v.day||'').trim();
    const day=Number(N(dayRaw)),step=Number(N(v.step||1));
    if(!Number.isInteger(day)||!Number.isInteger(step)||!Number.isSafeInteger(eachInput)||!Number.isSafeInteger(yearSum)||eachInput<0||yearSum<0){toast('عدد صحیح معتبر وارد کنید');return false}
    const first=normJ(v.first||'');
    if(dayRaw!==''&&!(day>=1&&day<=31)){toast('روز ماه باید بین ۱ تا ۳۱ باشد');return false}
    if(!(step>=1&&step<=12)){toast('فاصله ماه‌ها معتبر نیست');return false}
    const locked=all.filter(i=>!regular(i));
    const lockedSum=sum(locked,i=>i.amt);
    let amounts=null;
    if(yearSum&&eachInput){toast('یکی از دو مبلغ جمع سال یا مبلغ هر قسط را وارد کنید');return false}
    if(yearSum>0){
      if(!open.length){toast('همه اقساط این سال واریز دارند؛ مبلغشان ثابت می‌ماند');return false}
      if(yearSum<lockedSum){toast('جمع سال از اقساط دارای واریز کمتر است');return false}
      const pool=yearSum-lockedSum;
      const n=open.length;
      const base=Math.floor(pool/n);
      if(!(base>0)){toast('مبلغ هر قسط بعد از تقسیم باید مثبت باشد');return false}
      amounts=open.map((_,i)=>i===n-1?pool-base*(n-1):base);
    }else if(eachInput>0){
      if(!open.length){toast('همه اقساط این سال واریز دارند؛ قابل ویرایش نیستند');return false}
      amounts=open.map(()=>eachInput);
    }
    if(!amounts&&!first&&!day){toast('جمع سال، مبلغ قسط، روز ماه یا تاریخ شروع را مشخص کنید');return false}
    const dates=[];
    open.forEach((row,i)=>{
      let d=row.date;
      if(first){
        d=addM(first,i*step);
        if(day){const[y,m]=pj(d);d=fj(y,m,Math.min(day,mlen(y,m)))}
      }else if(day&&row.date){
        const[y,m]=pj(row.date);d=fj(y,m,Math.min(day,mlen(y,m)));
      }
      dates.push(d);
    });
    if(!amounts&&!dates.some((d,i)=>d!==open[i].date)){toast('تغییری برای ذخیره وجود ندارد');return false}
    if(!open.length||dates.some(d=>d&&!normJ(d))){toast('سررسید معتبر وارد کنید');return false}
    if(amounts&&!await confirmBudget(c,sum(amounts,a=>a)-sum(open,i=>i.amt)))return false;
    open.forEach((row,i)=>{
      if(amounts)row.amt=amounts[i];
      row.date=dates[i]||'';
    });
    if(amounts){(c.rates||={})[key]=amounts[0]}
    c.inst.sort(typeof compareInstRows==='function'?compareInstRows:(a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
    if(c.ed){delete c.ed.c;delete c.ed.sched}
    alignInstSchedule(c);
    render();
    return persistOk('ویرایش سال در پایگاه داده ذخیره شد');
  });
}
async function deleteYear(cid,key){
  if(!canRemoveSchedule())return toast('اجازه حذف اقساط را ندارید');
  const c=S.contracts.find(x=>x.id===cid);if(!c)return;
  const rows=c.inst.filter(i=>isYearInst(i)&&instYearOf(c,i)===key);
  const removable=rows.filter(i=>!i.paid&&!recorded(i));
  if(!removable.length)return toast('تمام اقساط این سال دارای واریز هستند.');
  const ids=new Set(removable.map(i=>i.id));
  const ok=await confirmUI({title:'حذف اقساط سال '+F(key),danger:true,okLabel:'حذف اقساط بدون واریز',
    body:'<p>'+F(ids.size)+' قسط به جمع '+T(sum(removable,i=>i.amt))+' از برنامه حذف شود؟</p><p>'+F(rows.length-ids.size)+' قسط دارای واریز حفظ می‌شود. مبلغ کل قرارداد ثابت می‌ماند.</p>'});
  if(!ok)return;
  c.inst=c.inst.filter(i=>!ids.has(i.id)||i.paid||recorded(i));
  if(c.rates&&!c.inst.some(i=>instYearOf(c,i)===key))delete c.rates[key];
  if(c.ed){delete c.ed.c;delete c.ed.sched}
  alignInstSchedule(c);render();await persistOk('اقساط بدون واریز حذف شدند');
}
function periodDeleteMeta(c,seriesId){
  const rows=(c.inst||[]).filter(i=>isScheduleYearRow(i)&&i.series===seriesId);
  const dates=rows.map(i=>normJ(i.date)).filter(Boolean).sort();
  const paid=rows.filter(i=>i.paid||recorded(i)).length;
  const label=typeof seriesLabelOf==='function'?seriesLabelOf(c,{series:seriesId}):'دوره';
  const range=dates.length?F(dates[0])+(dates.length>1?' تا '+F(dates.at(-1)):''):'بدون سررسید';
  return {rows,paid,label,range,total:sum(rows,i=>i.amt)};
}
async function deletePeriods(cid,seriesIds){
  if(!canRemoveSchedule())return toast('اجازه حذف اقساط را ندارید');
  const c=S.contracts.find(x=>x.id===cid);if(!c)return false;
  const picked=[...new Set((seriesIds||[]).filter(Boolean))];
  if(!picked.length){toast('حداقل یک دوره را انتخاب کنید');return false}
  const metas=picked.map(id=>periodDeleteMeta(c,id)).filter(m=>m.rows.length);
  if(!metas.length)return toast('دوره‌ای برای حذف پیدا نشد.');
  const rows=metas.flatMap(m=>m.rows);
  const paidCount=metas.reduce((n,m)=>n+m.paid,0);
  if(paidCount&&!canAct('pay_edit'))return toast('حذف دوره دارای واریز به دسترسی ویرایش پرداخت نیاز دارد');
  const names=metas.map(m=>m.label).join('، ');
  const ok=await confirmUI({
    title:metas.length===1?'حذف '+metas[0].label:'حذف '+F(metas.length)+' دوره',
    danger:true,
    okLabel:'بله، حذف کامل شود',
    body:`<p>${esc(names)} · ${F(rows.length)} قسط به جمع <b>${T(sum(rows,i=>i.amt))}</b> به‌طور کامل از جدول پرداخت حذف شود؟</p>`,
    items:[
      paidCount?F(paidCount)+' قسط دارای واریز هم حذف می‌شود و سابقه پرداخت از جدول برداشته می‌شود.':'همه اقساط این دوره(ها) بدون واریز هستند.',
      'مبلغ کل قرارداد ثابت می‌ماند.',
    ],
  });
  if(!ok)return false;
  const remove=new Set(rows.map(i=>i.id));
  if(INST_EDIT&&remove.has(INST_EDIT))INST_EDIT=null;
  if(V.openRow&&remove.has(V.openRow))V.openRow=null;
  c.inst=c.inst.filter(i=>!remove.has(i.id));
  if(c.ed){delete c.ed.c;delete c.ed.sched}
  alignInstSchedule(c);render();
  await persistOk(metas.length===1?metas[0].label+' حذف شد':F(metas.length)+' دوره حذف شد');
  return true;
}
async function deletePeriod(cid,seriesId){
  return deletePeriods(cid,seriesId?[seriesId]:[]);
}
function deletePeriodPrompt(cid){
  if(!canRemoveSchedule())return toast('اجازه حذف اقساط را ندارید');
  const c=S.contracts.find(x=>x.id===cid);if(!c)return;
  const ids=typeof orderedSeriesIds==='function'?orderedSeriesIds(c):[];
  if(!ids.length)return toast('دوره چندماهه‌ای برای حذف وجود ندارد.');
  const checks=ids.map(id=>{
    const m=periodDeleteMeta(c,id);
    const hint=m.paid?` · ${F(m.paid)} دارای واریز`:'';
    return `<label><input type="checkbox" name="periodPick" value="${esc(id)}"><span>${esc(m.label)} · ${F(m.rows.length)} قسط · ${m.range} · ${T(m.total)}${hint}</span></label>`;
  }).join('');
  form('حذف دوره',[
    dlgNote('دوره‌هایی را که می‌خواهید حذف شوند تیک بزنید. کل دوره — با واریز یا بدون واریز — حذف می‌شود.'),
    {t:'html',html:`<div class="checks w" id="periodDelBox" style="display:grid;gap:10px;margin:0">${checks}</div>`},
  ],{_okLabel:'ادامه',_sub:'یک یا چند دوره را انتخاب کنید',_cancelLabel:'انصراف'},async()=>{
    const picked=[...($('#modal')?.querySelectorAll('#periodDelBox input[name=periodPick]:checked')||[])].map(el=>el.value);
    if(!picked.length){toast('حداقل یک دوره را انتخاب کنید');return false}
    return deletePeriods(cid,picked);
  });
}
async function deleteAllInstallments(cid){
  if(!canRemoveSchedule())return toast('اجازه حذف اقساط را ندارید');
  const c=S.contracts.find(x=>x.id===cid);if(!c)return;
  const rows=(c.inst||[]).filter(isScheduleYearRow);
  if(!rows.length)return toast('قسط ماهانه‌ای برای حذف وجود ندارد.');
  const paidCount=rows.filter(i=>i.paid||recorded(i)).length;
  if(paidCount&&!canAct('pay_edit'))return toast('حذف اقساط دارای واریز به دسترسی ویرایش پرداخت نیاز دارد');
  const ok=await confirmUI({
    title:'حذف کل اقساط',
    danger:true,
    okLabel:'بله، همه اقساط حذف شود',
    body:`<p>${F(rows.length)} قسط ماهانه به جمع <b>${T(sum(rows,i=>i.amt))}</b> به‌طور کامل حذف شود؟</p>`,
    items:[
      paidCount?F(paidCount)+' قسط دارای واریز هم حذف می‌شود و سابقه پرداخت از جدول برداشته می‌شود.':'هیچ‌کدام از این اقساط واریز ندارند.',
      'پیش‌پرداخت و الباقی نقدی حذف نمی‌شوند.',
      'مبلغ کل قرارداد ثابت می‌ماند.',
    ],
  });
  if(!ok)return;
  const remove=new Set(rows.map(i=>i.id));
  if(INST_EDIT&&remove.has(INST_EDIT))INST_EDIT=null;
  if(V.openRow&&remove.has(V.openRow))V.openRow=null;
  c.inst=c.inst.filter(i=>!remove.has(i.id));
  if(c.rates){
    for(const key of Object.keys(c.rates)){
      if(!c.inst.some(i=>instYearOf(c,i)===key))delete c.rates[key];
    }
  }
  if(c.ed){delete c.ed.c;delete c.ed.sched}
  alignInstSchedule(c);render();await persistOk('همه اقساط ماهانه حذف شدند');
}
async function deleteUnpaidSchedule(cid){
  if(!canRemoveSchedule())return toast('اجازه حذف اقساط را ندارید');
  const c=S.contracts.find(x=>x.id===cid);if(!c)return;
  const removable=(c.inst||[]).filter(i=>!i.paid&&!recorded(i));
  if(!removable.length)return toast('مبلغ بدون واریزی برای حذف وجود ندارد.');
  const kept=(c.inst||[]).length-removable.length;
  const ok=await confirmUI({title:'حذف مبالغ بدون واریز جدول پرداخت',danger:true,okLabel:'حذف از جدول',
    body:'<p>'+F(removable.length)+' مورد به جمع '+T(sum(removable,i=>i.amt))+' از جدول پرداخت حذف شود؟</p><p>'+(kept?F(kept)+' مورد دارای واریز حفظ می‌شود. ':'')+'سال‌ها، ماه‌ها و دوره‌های بدون واریز پاک می‌شوند؛ مبلغ کل قرارداد ثابت می‌ماند.</p>'});
  if(!ok)return;
  const ids=new Set(removable.map(i=>i.id));
  c.inst=c.inst.filter(i=>!ids.has(i.id));
  if(c.rates){
    for(const key of Object.keys(c.rates)){
      if(!c.inst.some(i=>instYearOf(c,i)===key))delete c.rates[key];
    }
  }
  if(c.ed){delete c.ed.c;delete c.ed.sched}
  alignInstSchedule(c);render();await persistOk('مبالغ بدون واریز از جدول پرداخت حذف شدند');
}
function transferContract(id){
  const c=S.contracts.find(x=>x.id===id);
  form('انتقال تعهدات قرارداد',[{k:'to',l:'مشتری جدید',t:'select',o:[['','انتخاب مشتری'],...S.customers.filter(x=>x.id!==c.cust).map(x=>[x.id,custLabel(x)+' — '+F(x.nid)])],r:1},{k:'date',l:'تاریخ مؤثر انتقال',j:1,r:1,d:todayJ()}],{},async v=>{
    const last=c.transfers?.at(-1)?.date||c.date;
    if(v.date<last||v.date>todayJ()){toast('تاریخ انتقال باید بین آخرین مالکیت و امروز باشد.');return false}
    if(c.owners?.some(o=>o.customer===v.to)){toast('مشتری مقصد از قبل سهم دارد');return false}
    const latest=c.inst.flatMap(i=>receipts(c,i)).some(p=>p.date>v.date);
    if(latest){toast('برای بعد از تاریخ انتقال، پرداخت ثبت شده است. تاریخ انتقال را بررسی کنید.');return false}
    const ok=await confirmUI({title:'تأیید انتقال قرارداد',body:`<p>مانده <b>${T(c.total-paidSum(c))}</b> به <b>${esc(custLabel(cust(v.to)))}</b> منتقل شود؟</p>`,okLabel:'تأیید انتقال',cancelLabel:'انصراف'});
    if(!ok)return false;
    for(const i of c.inst)if(i.paid&&!i.parts)i.parts=receipts(c,i);
    (c.transfers||=[]).push({date:v.date,from:c.cust,to:v.to,fromName:custLabel(cust(c.cust)),toName:custLabel(cust(v.to)),by:actor()});
    if(c.owners)for(const o of c.owners)if(o.customer===c.cust)o.customer=v.to;
    c.cust=v.to;if(c.ed)delete c.ed.c;save();render();
  });
}
function contractTimeline(c){
  const events=[{date:c.date,label:'ثبت قرارداد',detail:c.transfers?.[0]?.fromName||cust(c.cust).name}];
  for(const t of c.transfers||[])events.push({date:t.date,label:'انتقال قرارداد',detail:t.fromName+' ← '+t.toName+' — ثبت‌کننده '+t.by});
  for(const i of c.inst)for(const p of receipts(c,i))events.push({date:p.date,label:i.title,detail:p.name+' — '+T(p.amt)+' — پیگیری '+F(p.ref||'—')});
  if(typeof ensureContractAudit==='function')ensureContractAudit(c.id);
  const audit=typeof CONTRACT_AUDIT!=='undefined'?CONTRACT_AUDIT[c.id]:null;
  for(const e of (typeof auditEvents==='function'?auditEvents(audit?.rows):[])){
    if(e.k==='create'||!events.some(x=>x.label===e.t&&x.date===e.d))events.push({date:e.d||'',label:e.t,detail:e.by||''});
  }
  const more=!audit||audit.loading||!audit.ready
    ?'<p class="fd">در حال بارگذاری سوابق…</p>'
    :(!audit.done?`<button type="button" class="sm" onclick="loadMoreContractAudit('${c.id}')">رویدادهای قدیمی‌تر</button>`:'');
  return `<details open class="file-fold"><summary>تاریخچه مالکیت و پرداخت‌ها <small>${F(events.length)} رویداد</small></summary>${events.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).map(e=>`<div class="event-row"><time>${F(e.date)}</time><b>${esc(e.label)}</b><span>${esc(e.detail)}</span></div>`).join('')}<div class="audit-log">${more}</div></details>`;
}
function bankLabel(a){return [a.bank,a.holder,F(a.number||a.iban||a.card||'')].filter(Boolean).join(' — ')}
function bankName(id){const a=(S.cfg.accounts||[]).find(a=>a.id===id);return a?bankLabel(a):''}
function bankField(label='حساب دریافت وجه'){return {k:'accountId',l:label,t:'select',o:[['','انتخاب حساب'],...(S.cfg.accounts||[]).map(a=>[a.id,bankLabel(a)])]}}
function bankOptions(selected){return bankField().o.map(([id,label])=>`<option value="${esc(id)}" ${id===selected?'selected':''}>${esc(label)}</option>`).join('')}
function bankBook(){
  const items=S.cfg.accounts||[];
  const m=$('#modal');
  m.innerHTML=`<div class="box"><h3>حساب‌های بانکی پروژه‌ها</h3>${items.map((a,k)=>`<div class="bank-row"><div><b>${esc(a.bank)} — ${esc(a.holder)}</b><small>${esc(F(a.iban||a.number||a.card))} — شعبه ${esc(F(a.branch||'—'))}</small></div>${can('acct')?`<button onclick="editBank(${k})">ویرایش</button>`:''}</div>`).join('')||empty('حسابی تعریف نشده است.')}
  <div class="act">${can('acct')?'<button class="pri" onclick="editBank(-1)">＋ حساب جدید</button>':''}<button onclick="closeM()">بستن</button></div></div>`;
  openM();
}
function editBank(index){if(!op('account_change'))return toast('اجازه این عملیات را ندارید');
  if(!can('acct')&&!can('admin'))return;
  const accounts=S.cfg.accounts||=[],fields=[['bank','نام بانک'],['holder','صاحب حساب'],['branch','کد شعبه'],['number','شماره حساب'],['card','شماره کارت'],['iban','شماره شبا']];
  form('مشخصات حساب بانکی',fields.map(([k,l])=>({k,l,r:k==='bank'||k==='holder'})),accounts[index],async v=>{
    for(const key of ['iban','card','number','branch'])v[key]=N(v[key]).replace(/[\s-]/g,'').toUpperCase();
    if(!v.number&&!v.card&&!v.iban||v.card&&!/^\d{16}$/.test(v.card)||v.iban&&!/^(IR)?\d{24}$/.test(v.iban)||v.number&&!/^\d+$/.test(v.number)){toast('شماره حساب، کارت ۱۶ رقمی یا شبای ۲۴ رقمی معتبر وارد کنید.');return false}
    if(v.iban)v.iban='IR'+v.iban.replace(/^IR/,'');
    if(index<0)accounts.push({id:uid(),...v});else Object.assign(accounts[index],v);
    S.cfg.accounts=accounts;if(!await persistOk('حساب بانکی ذخیره شد'))return false;render();
    if(typeof V==='object'&&V.n==='acct')return true;
    bankBook();
    return false;
  });
}
function bankDoc(id){const a=(S.cfg.accounts||[]).find(x=>x.id===id);return a?{payBank:a.bank,payName:a.holder,payCard:a.card,payAcct:a.number,paySheba:a.iban}:{}}
function captureContract(pre){
  const values={};for(const el of $('#modal').querySelectorAll('[name]'))values[el.name]=el.type==='checkbox'?el.checked:el.value;
  for(const key of ['base','down','total','cash','installBudget'])values[key]=num(values[key]);
  for(const key of ['date','ddate','first','cashDate'])values[key]=N(values[key]);
  return {...pre,...values};
}
function saveDraft(pre){
  const values=captureContract(pre),drafts=S.cfg.drafts||=[];
  const id=pre.draftId||uid();values.draftId=id;
  S.cfg.drafts=[...drafts.filter(d=>d.id!==id),{id,values}];save();closeM();go('cont');
}
function draftList(){
  const drafts=S.cfg.drafts||[];
  return `<details class="file-fold"><summary>پیش‌نویس قراردادها <small>${F(drafts.length)}</small></summary>${drafts.map((d,n)=>`<div class="bank-row"><b>${esc(custLabel(cust(d.values.cust)))} — ${esc(proj(d.values.project)?.name||'پروژه انتخاب نشده')}</b><div><button onclick="addC(S.cfg.drafts[${n}].values)">ادامه</button> <button class="x" onclick="removeDraft(${n})">حذف</button></div></div>`).join('')||empty('پیش‌نویسی ذخیره نشده است.')}</details>`;
}
async function removeDraft(n){if(await confirmUI({title:'حذف پیش‌نویس',body:'<p>این پیش‌نویس برای همیشه حذف شود؟</p>',okLabel:'بله، حذف شود',danger:true})){S.cfg.drafts.splice(n,1);save();render()}}
function filesPanel(kind,parent,opts){
  const mine=!!(opts&&opts.mine);
  const labels=kind==='customer'?[...KY,'سایر مدارک']:kind==='workcase'?['پیوست ارجاع','نامه / مدرک','فیش / رسید','سایر']:kind==='report'?['پیوست گزارش','سند','تصویر','سایر']:['قرارداد امضاشده','الحاقیه','فیش پرداخت','سایر مدارک'];
  const canUp=op('file_upload')&&(kind==='report'?mine:kind==='workcase'?(can('write')||canRefer()||canInbox()):kind==='customer'?canAct('cust_write'):canAct('cont_edit'));
  const open=((opts&&opts.open)||kind==='contract'||kind==='report')?'open':'';
  const summary=kind==='workcase'?'پیوست‌های ارجاع':kind==='report'?'پیوست‌های گزارش':'مدارک و پیوست‌های پرونده';
  return `<details ${open} class="file-fold" ontoggle="if(this.open)listFiles(this)" data-kind="${kind}" data-parent="${esc(parent)}" data-mine="${mine?'1':''}"><summary>${summary}</summary><div class="files-body"><div class="file-results"></div>${canUp?`<div class="upload-row"><label>نوع مدرک<select>${labels.map(l=>'<option>'+esc(l)+'</option>').join('')}</select></label><label>توضیح پیوست <span class="fd">(اختیاری)</span><input type="text" name="fileNote" maxlength="500" placeholder="مثلاً فیش واریز قسط اسفند"></label><label>PDF، تصویر، Word یا Excel — تا ۸ مگابایت<input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx"></label><button onclick="uploadFiles(this.closest('details'))">بارگذاری</button></div>`:''}<p role="status"></p></div></details>`;
}
const filesUrl=el=>'/api/files/'+el.dataset.kind+'/'+encodeURIComponent(el.dataset.parent);
async function listFiles(el){
  try{
    const rows=await api(filesUrl(el));
    const canDel=op('file_remove')&&(el.dataset.kind==='report'?el.dataset.mine==='1':el.dataset.kind==='workcase'?(can('write')||canRefer()||canInbox()):el.dataset.kind==='customer'?canAct('cust_write'):canAct('cont_edit'));
    const refd=!!el.closest('.refd-ui');
    if(refd){
      el.querySelector('.file-results').innerHTML=rows.map(f=>{
        const ext=(String(f.title||'').split('.').pop()||'FILE').toUpperCase().slice(0,4);
        const img=/JPE?G|PNG|WEBP|GIF/.test(ext);
        const note=String(f.note||'').trim();
        return `<div class="file"><span class="file-ic ${img?'img':''}">${esc(ext)}</span>
          <div class="file-tx"><b><a href="${filesUrl(el)}/${f._id}">${esc(f.title)}</a></b><small>${esc(f.category)} · ${F(Math.ceil(f.size/1024))} کیلوبایت</small>${note?`<span class="file-note">${esc(note)}</span>`:''}</div>
          <a class="btn sm" href="${filesUrl(el)}/${f._id}">دانلود</a>
          ${canDel?`<button type="button" class="btn sm" style="color:var(--bad)" onclick="removeFile(this.closest('details'),'${f._id}')">حذف</button>`:''}</div>`;
      }).join('')||'<p style="padding:18px 20px;color:var(--mut);margin:0">هنوز فایلی پیوست نشده است.</p>';
    }else{
      el.querySelector('.file-results').innerHTML=rows.map(f=>{
        const note=String(f.note||'').trim();
        return `<div class="bank-row"><div><a href="${filesUrl(el)}/${f._id}">${esc(f.title)}</a><small>${esc(f.category)} — ${F(Math.ceil(f.size/1024))} کیلوبایت</small>${note?`<small class="file-note">${esc(note)}</small>`:''}</div>${canDel?`<button class="sm x" onclick="removeFile(this.closest('details'),'${f._id}')">حذف</button>`:''}</div>`;
      }).join('')||'<p>هنوز فایلی پیوست نشده است.</p>';
    }
  }catch(e){el.querySelector('[role=status]').textContent=e.message}
}
async function uploadFiles(el){
  const input=el.querySelector('input[type=file]'),status=el.querySelector('[role=status]'),button=el.querySelector('.upload-row button');
  const noteEl=el.querySelector('[name=fileNote]');
  if(!input?.files?.length)return status.textContent='یک فایل انتخاب کنید.';
  button.disabled=true;
  try{
    const note=(noteEl?.value||'').trim().slice(0,500);
    for(const f of [...input.files]){
      if(f.size>8*1024*1024)throw Error('حجم '+f.name+' بیش از ۸ مگابایت است.');
      status.textContent='در حال ارسال '+f.name;
      const params=new URLSearchParams({title:f.name,category:el.querySelector('select').value});
      if(note)params.set('note',note);
      const r=await fetch(filesUrl(el)+'?'+params,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:f});
      if(!r.ok)throw Error((await r.json()).message||'بارگذاری ناموفق بود');
      await listFiles(el);
    }
    if(noteEl)noteEl.value='';
    status.textContent='فایل‌ها پیوست شدند.';
    if(el.dataset.kind==='workcase')await refreshWorkCaseFiles(el.dataset.parent);
  }catch(e){status.textContent=e.message}finally{if(input)input.value='';button.disabled=false}
}
async function refreshWorkCaseFiles(id){
  if(!id||typeof api!=='function')return;
  try{
    const updated=await api('/api/workcases/'+encodeURIComponent(id));
    if(typeof upsertCase==='function')upsertCase(updated);
    if((V?.n==='wd'||V?.n==='ld')&&V.id===id)render();
  }catch{}
}
async function removeFile(el,id){
  if(!(await confirmUI({title:'حذف فایل',body:'<p>این پیوست حذف شود؟</p>',okLabel:'بله، حذف شود',danger:true})))return;
  try{
    await api(filesUrl(el)+'/'+id,{method:'DELETE'});
    await listFiles(el);
    if(el.dataset.kind==='workcase')await refreshWorkCaseFiles(el.dataset.parent);
  }catch(e){toast(e.message)}
}
function scheduleBlock(c,{tone,title,range,rows,open,actions}){
  const total=sum(rows,i=>i.amt);
  const focus=rows.some(i=>i.id===INST_EDIT||i.id===INST_FOCUS_ID);
  return `<details class="schedule-year ${tone||''}" ${open||focus?'open':''}>
    <summary>
      <span class="sy-main">
        <span class="sy-badge">${esc(title)}</span>
        ${range||''}
      </span>
      <span class="sy-meta">
        <span class="sy-count">${F(rows.length)} مورد</span>
        <span class="sy-amt">${T(total)}</span>
      </span>
    </summary>
    ${rows.map(i=>installmentRow(c,i)).join('')}
    ${actions?`<div class="sy-actions noprint">${actions}</div>`:''}
  </details>`;
}
function scheduleHtml(c){
  alignInstSchedule(c);
  const byDue=typeof compareInstRows==='function'?compareInstRows:(a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.title||'').localeCompare(String(b.title||''),'fa');
  const sorted=[...(c.inst||[])].sort(byDue);
  const deposits=sorted.filter(isDepositInst);
  const lumps=sorted.filter(isCashInst);
  const regs=sorted.filter(isYearInst);
  const early=regs.filter(i=>instYearOf(c,i)==='early');
  const groups=new Map();
  for(const i of regs){
    const year=instYearOf(c,i);
    if(!year||year==='early')continue;
    if(!groups.has(year))groups.set(year,[]);
    groups.get(year).push(i);
  }
  const ordered=[...groups.entries()].sort((a,b)=>+a[0]-+b[0]);
  const primary=ordered.find(([,rows])=>rows.some(i=>!i.paid))?.[0]||ordered[0]?.[0];
  const canEdit=canAct('cont_edit');
  const multi=typeof hasMultipleSeries==='function'&&hasMultipleSeries(c);
  const parts=[];
  if(deposits.length){
    parts.push(scheduleBlock(c,{
      tone:'schedule-deposit',
      title:'پیش‌پرداخت',
      range:`<span class="sy-range"><span>جدا از سال‌های اقساط</span></span>`,
      rows:deposits,
      open:true,
      actions:canEdit?`<button type="button" class="btn-soft sm" onclick="event.stopPropagation();addDeposit('${c.id}')"><span class=plus>+</span> پیش‌پرداخت دیگر</button>`:'',
    }));
  }
  const movPanel=movementsPanel(c);if(movPanel)parts.push(movPanel);
  const sidePanel=sideCostsPanel(c);if(sidePanel)parts.push(sidePanel);
  if(early.length){
    parts.push(scheduleBlock(c,{
      title:'قبل از شروع اقساط',
      range:`<span class="sy-range"><span>سررسیدشان قبل از اولین قسط است</span></span>`,
      rows:early,
      open:true,
      actions:'',
    }));
  }
  for(const [year,rows] of ordered){
    const p=instYearParts(c,year);
    const sortedRows=[...rows].sort(byDue);
    const seriesIds=[...new Set(rows.map(i=>i.series).filter(Boolean))];
    const seriesHint=multi&&seriesIds.length
      ?`<span class="sy-range"><span>${seriesIds.map(id=>seriesLabelOf(c,{series:id})).join('، ')}</span></span>`
      :'';
    parts.push(scheduleBlock(c,{
      title:p.title,
      range:(seriesHint||'')+(p.from?`<span class="sy-range"><span>از ${F(p.from)}</span><i aria-hidden="true"></i><span>تا ${F(p.to)}</span></span>`:''),
      rows:sortedRows,
      open:year===primary,
      actions:[
        canEdit?`<button type="button" class="btn-soft sm" onclick="event.stopPropagation();editYear('${c.id}','${year}')">ویرایش ${esc(p.title)}</button>`:'',
        canRemoveSchedule()?`<button type="button" class="sm x" onclick="event.stopPropagation();deleteYear('${c.id}','${year}')">حذف سال</button>`:'',
        canEdit?`<button type="button" class="btn-soft sm" onclick="event.stopPropagation();addI('${c.id}','${year}')"><span class=plus>+</span> قسط در این سال</button>`:'',
      ].filter(Boolean).join(''),
    }));
  }
  if(lumps.length){
    parts.push(scheduleBlock(c,{
      tone:'schedule-lump',
      title:'الباقی نقدی',
      range:`<span class="sy-range"><span>جدا از سال‌های اقساط</span></span>`,
      rows:lumps,
      open:false,
      actions:canEdit?`<button type="button" class="btn-soft sm" onclick="event.stopPropagation();addCashRemainder('${c.id}')"><span class=plus>+</span> الباقی نقدی دیگر</button>`:'',
    }));
  }
  return parts.join('')||empty('هنوز ردیف پرداختی ثبت نشده است.');
}
function caseQueue(cols,items,view){
  return stagePipeline(view,cols,items);
}
function receiptTable(c,rows){
  return tbl(['شرح','پرداخت‌کننده','اصل (تومان)','جریمه','تاریخ','پیگیری','حساب دریافت وجه'],rows.flatMap(i=>receipts(c,i).map(p=>`<tr><td>${esc(i.title)}${p.batch&&typeof batchPayLabel==='function'?'<small> — '+esc(batchPayLabel(c,p))+'</small>':''}${checkHints([p])}</td><td>${esc(p.name)}</td><td>${money(p.amt)}</td><td>${money(p.fee)}</td><td>${F(p.date)}</td><td>${esc(F(receiptReference(c,p)||'—'))}</td><td>${esc(bankName(p.accountId)||'—')}</td></tr>`)).join(''));
}
function leadQueue(items,stage){
  const sorted=items.filter(l=>stage==null||+l.stage===stage).sort((a,b)=>(a.next||'9999').localeCompare(b.next||'9999'));
  return sorted.length?'<div class="prospect-list">'+sorted.map(l=>{
    const days=l.next?diff(l.next):null,p=proj(l.proj);
    return `<article data-s="${esc(N([l.name,l.phone,l.rep,p?.name,l.src].join(' ')))}">
      <header><div><h4>${esc(l.name)}</h4><a class=ph href="tel:${esc(N(l.phone))}">${esc(F(l.phone))}</a></div><span class="badge">${esc(LS[l.stage])}</span></header>
      <dl><dt>پروژه</dt><dd>${esc(p?.name||'تعیین نشده')}</dd><dt>کارشناس</dt><dd>${esc(l.rep||'تعیین نشده')}</dd></dl>
      <footer><span class="${days!==null&&days<0?'late-date':''}">${days===null?'بدون موعد پیگیری':days===0?'پیگیری امروز':(days<0?'پیگیری عقب‌افتاده':'پیگیری بعدی')+' — '+F(l.next)}</span><button class="sm" onclick="go('lv','${l.id}')">پرونده ‹</button></footer>
    </article>`;
  }).join('')+'</div>':empty('سرنخی در این مرحله ثبت نشده است.');
}
const CONTRACT_AUDIT={};
function auditStamp(at){
  try{return new Intl.DateTimeFormat('fa-IR',{dateStyle:'medium',timeStyle:'short'}).format(new Date(at))}catch{return F(at||'')}
}
function auditKind(text){
  const t=String(text||'');
  if(/^ثبت قرارداد/.test(t))return'create';
  if(/حذف واریز|ویرایش واریز|ثبت واریز|پرداخت/.test(t))return'pay';
  if(/هزینه/.test(t))return'cost';
  if(/انتقال/.test(t))return'swap';
  return'doc';
}
function auditEvents(rows){
  const out=[];
  for(const row of rows||[]){
    const at=row.at?new Date(row.at):null;
    const ok=at&&!Number.isNaN(at.getTime());
    const d=ok&&typeof todayJ==='function'?todayJ(at):(ok?String(at.toISOString()).slice(0,10):'');
    const h=ok&&typeof openedClock==='function'?openedClock(row.at):'';
    for(const change of row.changes||[]){
      out.push({k:auditKind(change),t:F(change),d,h,by:row.actor||'—',at:row.at,version:row.version,audit:true});
    }
  }
  return out;
}
async function ensureContractAudit(id,{force}={}){
  const cur=CONTRACT_AUDIT[id];
  if(!force&&(cur?.ready||cur?.loading))return cur;
  CONTRACT_AUDIT[id]={loading:true,ready:false,rows:cur?.rows||[],done:false};
  try{
    const rows=await api('/api/contract-history/'+id);
    CONTRACT_AUDIT[id]={ready:true,loading:false,rows,done:rows.length<30};
  }catch(e){
    CONTRACT_AUDIT[id]={ready:true,loading:false,rows:[],done:true,error:e.message};
  }
  if(V.n==='cd'&&String(V.id)===String(id)&&typeof cddNormTab==='function'&&cddNormTab(V.tab)==='log')render();
  return CONTRACT_AUDIT[id];
}
async function loadMoreContractAudit(id){
  const cur=CONTRACT_AUDIT[id];
  if(!cur?.rows?.length||cur.done||cur.loading)return;
  cur.loading=true;
  try{
    const more=await api('/api/contract-history/'+id+'?before='+cur.rows.at(-1).version);
    cur.rows=cur.rows.concat(more);
    cur.done=more.length<30;
  }catch(e){toast(e.message)}
  finally{cur.loading=false;if(V.n==='cd'&&String(V.id)===String(id))render()}
}
async function showAudit(button,id,before){
  try{
    const rows=await api('/api/contract-history/'+id+(before?'?before='+before:''));
    button.insertAdjacentHTML('beforebegin',rows.map(row=>`<section><b>${esc(row.actor)} — ${auditStamp(row.at)}</b>${row.changes.map(x=>'<p>'+esc(F(x))+'</p>').join('')}</section>`).join('')||'<p>رویداد دیگری ثبت نشده است.</p>');
    if(rows.length===30){button.textContent='رویدادهای قدیمی‌تر';button.onclick=()=>showAudit(button,id,rows.at(-1).version)}else button.remove();
  }catch(e){toast(e.message)}
}
function editReservationPayment(id,index){
  if(!canAct('pay_edit'))return toast('اجازه ویرایش پرداخت ندارید');
  const r=S.reservations.find(x=>x.id===id),p=r?.pays[index];
  if(!p||r.st!=='active')return;
  form('ویرایش واریز رزرو',[{k:'amt',l:'مبلغ واریز',t:'money',r:1},{k:'date',l:'تاریخ',j:1,r:1},...paymentFields(r.cust,p.paymentCheck)],p,v=>{
    const next=mkPay(v,cust(r.cust),p);if(!next)return false;
    const snap={...p};
    const changes=typeof payEditChanges==='function'?payEditChanges(snap,next):[];
    Object.assign(p,next);
    lg(r,'ویرایش واریز '+p.id,actor(),{k:'edit',changes:changes.length?changes:[
      {f:'مبلغ',from:T(snap.amt),to:T(next.amt)},
      {f:'فیش / پیگیری',from:F(snap.ref||''),to:F(next.ref||'')}
    ].filter(x=>x.from!==x.to)});
    save();render();
  });
  addDeletePaymentButton(r.pays,p,()=>{
    const changes=[{f:'مبلغ',from:T(p.amt),to:'حذف شد'},{f:'فیش / پیگیری',from:F(p.ref||''),to:'—'},{f:'تاریخ',from:F(p.date||''),to:'—'}];
    lg(r,'حذف واریز '+p.id,actor(),{k:'edit',changes});
    const event=r.log.at(-1);return ()=>{r.log=r.log.filter(x=>x!==event)};
  });
}
function openedJ(value){
  if(!value)return '';
  const d=new Date(value);
  return Number.isNaN(d.getTime())?'':todayJ(d);
}
function openedClock(value){
  if(!value)return '';
  const d=new Date(value);
  if(Number.isNaN(d.getTime()))return '';
  return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
}
function logActor(rows,needle){
  const hit=(rows||[]).find(l=>l?.t&&String(l.t).includes(needle));
  return hit?.by||'';
}
function eventClock(value){
  const raw=String(value||'').trim();
  if(!raw)return '';
  const m=raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if(m)return `${String(m[1]).padStart(2,'0')}:${m[2]}`;
  return openedClock(value);
}
function eventActor(...candidates){
  for(const v of candidates){
    const name=String(v||'').trim();
    if(name&&name!=='—'&&name!=='-')return name;
  }
  return '';
}
function customerEvents(c){
  const id=c.id, events=[];
  const push=(event)=>events.push(event);
  const opened=openedJ(c.openedAt);
  if(opened)push({date:opened,time:eventClock(c.openedAt),kind:'file',rank:0,title:'تشکیل پرونده مشتری',detail:'پرونده به نام '+c.name+' در سامانه ثبت شد.',by:eventActor(c.openedBy,c.by,c.createdBy)});
  for(const l of S.leads.filter(x=>x.cust===id)){
    const hist=l.h||[];
    if(!hist.length){
      const at=openedJ(l.openedAt);
      if(at)push({date:at,time:eventClock(l.openedAt),kind:'lead',rank:1,title:'ثبت سرنخ',detail:[l.src,l.rep&&'مسئول فروش: '+l.rep].filter(Boolean).join(' — '),by:eventActor(l.openedBy,l.rep),go:`go('lv','${l.id}')`});
    }
    for(const ev of hist){
      const from=ev.from!=null?LS[ev.from]:'', to=ev.s!=null?LS[ev.s]:'';
      const moved=from&&to&&from!==to;
      push({
        date:ev.d||'',time:eventClock(ev.h),kind:ev.kind==='cust'?'file':'lead',rank:ev.kind==='cust'?2:1,
        title:leadHistKindLabel(ev.kind),
        detail:[moved?from+' ← '+to:to,ev.note,ev.vcName&&'هماهنگ‌کننده بازدید: '+ev.vcName,ev.visitAt&&'زمان بازدید: '+ev.visitAt].filter(Boolean).join(' — '),
        by:eventActor(ev.by),go:`go('lv','${l.id}')`
      });
    }
  }
  for(const r of S.reservations.filter(x=>x.cust===id)){
    const unit=unitTxt(r.proj,r.unit);
    push({date:r.date,kind:'reserve',rank:2,title:'ثبت رزرونامه '+r.no,detail:[unit,r.need?('مبلغ موردنیاز '+T(r.need)):'',RS[r.st]].filter(Boolean).join(' — '),by:eventActor(r.by),extra:r.appr?('تأیید: '+r.appr):'',go:`go('rd','${r.id}')`});
    for(const p of r.pays||[]){
      const settled=paymentSettlement.settled(p);
      const payLog=(r.log||[]).find(l=>l?.t&&(String(l.t).includes(p.id)||(p.ref&&String(l.t).includes(p.ref))));
      push({date:p.date,time:eventClock(p.time||payLog?.h),kind:'pay',rank:3,title:settled?'پرداخت رزرو':'پرداخت رزرو — هنوز وصول نشده',detail:[r.no,PS[p.s]||'',p.ref&&('شماره پیگیری '+F(p.ref)),p.payer&&('از حساب '+p.payer)].filter(Boolean).join(' — '),amt:num(p.amt),pending:!settled,by:eventActor(p.by,payLog?.by,r.by),go:`go('rd','${r.id}')`});
    }
    const steps=r.cancel?.h||[];
    if(r.cancel&&!steps.length)push({date:r.cancel.date,kind:'cancel',rank:4,title:'درخواست لغو رزرو',detail:[r.no,r.cancel.reason,r.cancel.refund!=null&&('قابل استرداد '+T(r.cancel.refund))].filter(Boolean).join(' — '),by:r.cancel.by||'',go:`go('rd','${r.id}')`});
    for(const step of steps){
      push({date:step.d||r.cancel?.date||'',time:step.h||'',kind:'cancel',rank:4,title:CS[step.s]||'مرحله لغو رزرو',detail:[r.no,step.s===0&&r.cancel?.reason,step.doc&&('سند '+F(step.doc)),r.cancel?.refund!=null&&step.s===0&&('قابل استرداد '+T(r.cancel.refund))].filter(Boolean).join(' — '),by:step.by||'',go:`go('rd','${r.id}')`});
    }
    if(r.st==='conv'){
      const deal=S.contracts.find(x=>x.reservationId===r.id);
      push({date:deal?.date||r.date,kind:'contract',rank:5,title:'تبدیل رزرو به قرارداد',detail:[r.no,deal?(deal.no+' — '+typeName(deal.type)):'',unit].filter(Boolean).join(' — '),by:deal?.by||r.by||logActor(r.log,'تبدیل به قرارداد')||'',go:deal?`go('cd','${deal.id}')`:`go('rd','${r.id}')`});
    }
    for(const line of r.log||[]){
      if(/پرداخت .+ثبت شد|درخواست لغو|مرحله «|تسویه نهایی|تبدیل به قرارداد|ثبت رزرونامه/.test(line.t||''))continue;
      push({date:line.d||'',time:line.h||'',kind:'reserve',rank:6,title:'رویداد رزرو',detail:r.no+' — '+(line.t||''),by:line.by||'',go:`go('rd','${r.id}')`});
    }
  }
  for(const deal of S.contracts){
    const owners=ownerList(deal);
    const involved=owners.some(o=>o.customer===id)||(deal.transfers||[]).some(t=>t.from===id||t.to===id)||(deal.inst||[]).some(i=>receipts(deal,i).some(p=>(p.owner||ownerOn(deal,p.date))===id))||(deal.movements||[]).some(m=>ownerOn(deal,m.date)===id);
    if(!involved)continue;
    const unit=unitTxt(deal.proj,deal.unit);
    const arrived=(deal.transfers||[]).some(t=>t.to===id);
    const first=deal.transfers?.[0]?.from||deal.cust;
    const original=first===id||owners.some(o=>o.customer===id)&&!arrived;
    const fromReserve=deal.reservationId&&S.reservations.some(r=>r.id===deal.reservationId&&r.cust===id);
    if(original&&!fromReserve){
      const share=owners.find(o=>o.customer===id);
      push({date:deal.date,kind:'contract',rank:5,title:'ثبت قرارداد '+deal.no,detail:[typeName(deal.type),unit,share&&(F(share.share/1000)+' دانگ'),'مبلغ کل '+T(deal.total)].filter(Boolean).join(' — '),by:eventActor(deal.by,deal.openedBy),go:`go('cd','${deal.id}')`});
    }
    for(const t of deal.transfers||[]){
      if(t.from!==id&&t.to!==id)continue;
      push({date:t.date,kind:'transfer',rank:5,title:t.to===id?'انتقال قرارداد به این مشتری':'واگذاری قرارداد به مشتری دیگر',detail:[deal.no,(t.fromName||'—')+' ← '+(t.toName||'—')].join(' — '),by:eventActor(t.by),go:`go('cd','${deal.id}')`});
    }
    for(const i of deal.inst||[]){
      for(const p of receipts(deal,i)){
        if(p.reservePayId)continue;
        if((p.owner||ownerOn(deal,p.date))!==id)continue;
        const settled=paymentSettlement.settled(p);
        push({date:p.date,time:eventClock(p.time),kind:'pay',rank:3,title:(settled?'واریز ':'واریز در انتظار وصول — ')+(i.title||'قسط'),detail:[deal.no,p.ref&&('پیگیری '+F(p.ref)),p.fee&&('جریمه '+T(p.fee)),p.name&&('پرداخت‌کننده '+p.name)].filter(Boolean).join(' — '),amt:num(p.amt),pending:!settled,by:eventActor(p.by,p.recordedBy,deal.by),go:`go('cd','${deal.id}')`});
      }
    }
    for(const m of deal.movements||[]){
      if(ownerOn(deal,m.date)!==id)continue;
      const out=m.type==='out';
      const settled=paymentSettlement.settled(m);
      push({date:m.date,time:eventClock(m.time),kind:out?'transfer':'pay',rank:3,title:out?'خروج وجه از قرارداد':(settled?'واریز عمومی قرارداد':'واریز عمومی — هنوز وصول نشده'),detail:[deal.no,m.note,m.ref&&('پیگیری '+F(m.ref))].filter(Boolean).join(' — '),amt:num(m.amt),pending:!settled&&!out,by:eventActor(m.by,deal.by),go:`go('cd','${deal.id}')`});
    }
    if(owners.some(o=>o.customer===id)||first===id||deal.cust===id){
      for(const s of deal.sideCosts||[]){
        const settled=paymentSettlement.settled(s);
        push({date:s.date,time:eventClock(s.time),kind:'pay',rank:3,title:(settled?'هزینه جانبی — ':'هزینه جانبی در انتظار وصول — ')+sideCostKindLabel(s.kind),detail:[deal.no,s.note,s.ref&&('پیگیری '+F(s.ref))].filter(Boolean).join(' — '),amt:num(s.amt),pending:!settled,by:eventActor(s.by,deal.by),go:`go('cd','${deal.id}')`});
      }
    }
    const hand=deal.hand||deal.doc?.handDate;
    if(hand&&(owners.some(o=>o.customer===id)||first===id))push({date:hand,kind:'contract',rank:7,title:'تحویل واحد',detail:deal.no+' — '+unit,by:eventActor(deal.handBy,deal.by),go:`go('cd','${deal.id}')`});
  }
  (c.notes||[]).forEach((n,index)=>push({date:n.d||'',time:eventClock(n.h),kind:'note',rank:8,title:'تماس و پیگیری',detail:n.t||'',by:eventActor(n.by),edit:canAct('cust_write')?`editCustomerNote('${id}',${index})`:''}));
  return events.filter(e=>e.title).sort((a,b)=>{
    const da=a.date||'', db=b.date||'';
    if(da!==db)return db.localeCompare(da);
    const ta=a.time||'', tb=b.time||'';
    if(ta!==tb)return tb.localeCompare(ta);
    return (b.rank||0)-(a.rank||0);
  });
}
function customerRoadmap(c){
  const events=customerEvents(c);
  const KI={file:['folder',0,'پرونده'],lead:['flag',0,'سرنخ'],reserve:['key',0,'رزرو'],pay:['wallet',1,'واریز'],contract:['bld',1,'قرارداد'],transfer:['bld',0,'انتقال'],cancel:['flag',0,'لغو'],note:['chat',0,'پیگیری']};
  if(!events.length)return `<div class="empty">${cuIcon('folder',40)}موردی ثبت نشده است.</div>`;
  let year='';
  const body=events.map(e=>{
    const k=KI[e.kind]||['folder',0,'رویداد'];
    const y=(e.date||'').slice(0,4);
    const yearMark=y&&y!==year?(year=y,`<div class="ev-year"><span>${F(y)}</span></div>`):'';
    const actions=[e.go?`<button type="button" class="btn sm" onclick="${e.go}">پرونده</button>`:'',e.edit?`<button type="button" class="btn sm" onclick="${e.edit}">ویرایش</button>`:''].filter(Boolean).join('');
    const byLabel=e.by
      ?`<span class="ev-by">ثبت‌کننده: <b>${esc(e.by)}</b></span>`
      :`<span class="ev-by muted">ثبت‌کننده در سوابق نیست</span>`;
    const when=e.date
      ?`<time datetime="${esc(e.date)}${e.time?'T'+esc(e.time):''}">${F(e.date)}${e.time?` · ساعت ${F(e.time)}`:''}</time>`
      :'<time>بدون تاریخ</time>';
    return `${yearMark}<article class="ev${e.pending?' is-pending':''}">
      <span class="ic ${k[1]?'t':''}" aria-hidden="true">${cuIcon(k[0])}</span>
      <div class="ev-body">
        <div class="ev-top">
          <h4>${esc(e.title)}</h4>
          <span class="ev-kind">${k[2]}</span>
        </div>
        ${e.detail?`<p class="ev-detail">${esc(e.detail)}</p>`:''}
        ${e.extra?`<p class="ev-extra">${esc(e.extra)}</p>`:''}
        <div class="ev-meta">
          <span class="ev-when">${when}</span>
          ${byLabel}
        </div>
        ${actions?`<div class="ev-acts">${actions}</div>`:''}
      </div>
      ${e.kind==='pay'||e.amt?`<div class="ev-amt"><strong>${money(e.amt)}</strong><small>${e.pending?'وصول نشده':'تومان'}</small></div>`:''}
    </article>`;
  }).join('');
  return `<div class="road-wrap">
    <header class="road-head">
      <h3>روند پرونده</h3>
      <span class="road-n">${F(events.length)}</span>
    </header>
    <div class="tl">${body}</div>
  </div>`;
}
function previousContracts(id){
  const items=S.contracts.filter(c=>c.cust!==id&&c.transfers?.some(t=>t.from===id));
  if(!items.length)return '';
  return '<details class="file-fold"><summary>قراردادهای واگذارشده</summary>'+items.map(c=>`<div class="bank-row"><b>${esc(c.no)}</b><span>انتقال در ${F(c.transfers.filter(t=>t.from===id).at(-1).date)}</span><button onclick="go('cd','${c.id}')">تاریخچه قرارداد</button></div>`).join('')+'</details>';
}
const POPOVER_MENU='.more-wrap[open],.action-menu[open],.stwrap[open]';
function closePopoverMenus(except){
  for(const menu of document.querySelectorAll(POPOVER_MENU)){
    if(except&&(menu===except||menu.contains(except)))continue;
    menu.open=false;
  }
}
if(!window.__popoverMenusBound){
  window.__popoverMenusBound=1;
  document.addEventListener('pointerdown',e=>{
    const inside=e.target.closest?.('.more-wrap,.action-menu,.stwrap');
    closePopoverMenus(inside||null);
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    const open=[...document.querySelectorAll(POPOVER_MENU)];
    if(!open.length)return;
    const menu=open.at(-1);
    menu.open=false;
    menu.querySelector('summary')?.focus();
  });
}
