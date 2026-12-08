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
function collected(i){return paymentSettlement.received(i)}
function balance(i){return Math.max(0,i.amt-collected(i))}
function ownerOn(c,date){
  const changes=c.transfers||[];
  return changes.find(t=>date<t.date)?.from||c.cust;
}
function panelMenu(label,buttons){return '<details class="action-menu"><summary type="button">'+label+'</summary><div>'+buttons+'</div></details>'}
function payEditor(id){
  if(!canAct('pay_add')&&!canAct('pay_edit'))return toast('اجازه ثبت پرداخت ندارید');
  const [c,i]=gi(id), old=receipts(c,i),deposit=isDepositInst(i);
  const m=$('#modal');
  m.innerHTML=`<div class="box box-wide pay-editor"><h3>واریزهای ${esc(i.title)}</h3><p class="pay-editor-meta">${deposit?'پیش‌پرداخت توافقی':'مبلغ قسط'} <b>${T(i.amt)}</b> — وصول‌شده <b>${T(collected(i))}</b> — مانده <b>${T(balance(i))}</b></p>
    <div id="receiptRows"></div><button id="moreReceipt">＋ افزودن واریز</button><div class="act"><button id="postReceipts" class="pri">ثبت تغییرات</button><button onclick="closeM()">انصراف</button></div><p role="alert" class="payment-error"></p></div>`;
  openM();
  function append(p){
    const row=document.createElement('fieldset');row.className='receipt-row';row.dataset.id=p.id;
    row.innerHTML=`<legend>واریز</legend><div class="grid"><div class="w" data-check-picker></div>
    ${(c.owners||[]).length>1?`<label>پرداخت‌کننده<select name="receiptOwner">${[...new Set([p.owner||c.cust,...c.owners.map(o=>o.customer)])].map(id=>'<option value="'+esc(id)+'" '+(id===(p.owner||c.cust)?'selected':'')+'>'+esc(cust(id).name)+'</option>').join('')}</select></label>`:''}
    <label>مبلغ اصل (تومان)<input name="amount" class="fa-num" inputmode="numeric" lang="fa" value="${money(p.amt)}" oninput="fmtIn(this);ensureMoneyWords(this)"><small class="money-words">${esc(moneyWordsHint(p.amt))}</small></label>
    <label>تاریخ واریز<input name="date" class="fa-num" value="${F(p.date)}" readonly onclick="dpick(this)"></label>
    <label>شماره پیگیری<input name="ref" class="fa-num" maxlength="80" lang="fa" inputmode="numeric" autocomplete="off" value="${esc(F(receiptReference(c,p)))}"></label>
    <label>حساب دریافت وجه<select name="accountId">${bankOptions(p.accountId||'')}</select></label>
    <label>جریمه وصول‌شده (تومان)<input name="fee" class="fa-num" inputmode="numeric" lang="fa" value="${money(p.fee||0)}" oninput="fmtIn(this);ensureMoneyWords(this)"><small class="money-words">${esc(moneyWordsHint(p.fee||0))}</small></label>
    <label class="w">توضیح واریز یا تعدیل جریمه<input name="note" maxlength="1000" value="${esc(p.note||'')}"></label></div><button class="sm x" type="button">حذف این واریز</button>`;
    row.readPaymentCheck=bindPaymentCheck(row,()=>row.querySelector('[name=receiptOwner]')?.value||ownerOn(c,normJ(row.querySelector('[name=date]').value)),{amount:'amount',current:p.paymentCheck});
    if(p.reservePayId||!canAct('pay_edit')&&old.some(x=>x.id===p.id))row.disabled=true;
    row.querySelector('button').onclick=()=>row.remove();
    bindFaDigits(row.querySelector('[name=ref]'));
    ensureMoneyWords(row.querySelector('[name=amount]'));
    ensureMoneyWords(row.querySelector('[name=fee]'));
    m.querySelector('#receiptRows').append(row);
  }
  const add=()=>append({id:uid(),amt:Math.max(0,i.amt-sum([...m.querySelectorAll('[name=amount]')],el=>num(el.value))),accountId:c.accountId||proj(c.proj)?.accountId||'',date:todayJ(),ref:'',fee:deposit||old.length?0:calcLateFee(i.amt,instLatePct(c,i),Math.max(0,-diff(i.date)))});
  old.forEach(append);if(!old.length)add();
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
        if(original&&(original.reservePayId||!canAct('pay_edit'))){parts.push(original);continue}
        const hit=findPayRefHit(ref,{kind:'inst',id:i.id});
        if(hit)throw Error('شماره پیگیری '+F(ref)+' در '+hit.kind+' '+hit.no+' برای '+hit.who+' ثبت شده است.');
        const key=refKey(ref);if(key&&seen.has(key))throw Error('شماره پیگیری در دو واریز همین قسط تکرار شده است.');seen.add(key);
        const owner=row.querySelector('[name=receiptOwner]')?.value||(original?.date===date?original.owner:ownerOn(c,date));
        const paymentCheck=row.readPaymentCheck();
        if(paymentCheck&&parts.some(p=>p.paymentCheck===paymentCheck))throw Error('این چک برای دو واریز انتخاب شده است.');
        parts.push({...(paymentCheck?{paymentCheck}:{}),id:row.dataset.id,amt,date,ref,fee,...(get('accountId')?{accountId:get('accountId')}:{}),note:get('note'),owner,name:original?.owner===owner?original.name:cust(owner).name});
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
      INST_FOCUS_ID=id;V.tab='schedule';
      render();
      focusInstRow(id);
      if(await persistOk('واریز در پایگاه داده ذخیره شد')&&submit.isConnected)closeM();
    }catch(e){const error=m.querySelector('.payment-error');if(error)error.textContent=e.message;else toast(e.message)}finally{submit.disabled=false}
  };
}
function installmentRow(c,i){
  if(INST_EDIT===i.id)return installmentEditForm(c,i);
  const paid=collected(i),rest=balance(i),list=receipts(c,i);
  const tone=i.paid?'ok':diff(i.date)<0?'bad':'warn';
  const status=i.paid?'تسویه':paid?'پرداخت بخشی':diff(i.date)<0?'معوق':'در انتظار';
  const extra=[canAct('cont_edit')?`<button onclick="startInstEdit('${i.id}')">ویرایش قسط</button>`:'',
    canRefer()&&!i.paid?`<button onclick="referInst('${c.id}','${i.id}')">ارجاع قسط</button>`:'',
    canAct('cont_edit')?`<button class="x" onclick="delI('${i.id}')">حذف</button>`:'',
    list.length?`<button onclick="openRc('${c.id}','${i.id}')">رسید واریزها</button>`:''].join('');
  const payBtn=canAct('pay_edit')||(canAct('pay_add')&&!i.paid);
  return `<article data-open-card class="install-line" data-inst-id="${i.id}"><div class="install-main"><div><b>${esc(i.title)}</b><small>${i.date?'سررسید '+F(i.date):'بدون سررسید'}</small></div>
  <div><small>${isDepositInst(i)?'مبلغ توافقی':'مبلغ قسط'}</small><b>${T(i.amt)}</b></div><div><small>مانده</small><b>${T(rest)}</b>${checkHints(list)}</div>
  <span class="badge ${tone}">${status}</span><div class="line-tools">${payBtn?`<button ${list.length?'':'data-card-primary'} class="sm btn-soft" onclick="payEditor('${i.id}')">${paid&&canAct('pay_edit')?'مدیریت واریزها':'＋ ثبت واریز'}</button>`:''}${extra?panelMenu('عملیات',extra):''}</div></div>
  ${list.length?`<details class="receipt-detail"><summary data-card-primary>${F(list.length)} واریز — ${T(paid)}</summary>${list.map(p=>`<p>${F(p.date)} — ${esc(p.name)} — ${T(p.amt)} — پیگیری ${esc(F(receiptReference(c,p)||'—'))}${p.accountId?' — '+esc(bankName(p.accountId)):''}${p.fee?' — جریمه '+T(p.fee):''}</p>`).join('')}</details>`:''}</article>`;
}
const isDepositInst=i=>!!i&&(i.kind==='deposit'||/پیش.پرداخت|قرض.الحسنه/.test(i.title||''));
const isCashInst=i=>!!i&&!isDepositInst(i)&&(i.kind==='lump'||(typeof isLumpInst==='function'&&isLumpInst(i))||/الباقی|نقدی|یکجا|تسویه\s*نهایی/.test(i.title||''));
const isYearInst=i=>typeof isScheduleYearRow==='function'?isScheduleYearRow(i):!!i&&!isDepositInst(i)&&!isCashInst(i);
const regular=i=>isYearInst(i)&&!recorded(i);
function editYear(cid,yearKey){
  if(!canAct('cont_edit'))return toast('اجازه ویرایش قرارداد ندارید');
  const c=S.contracts.find(x=>x.id==cid);if(!c)return;
  V.tab='schedule';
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
    c.inst.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
    if(c.ed){delete c.ed.c;delete c.ed.sched}
    alignInstSchedule(c);
    render();
    return persistOk('ویرایش سال در پایگاه داده ذخیره شد');
  });
}
async function deleteYear(cid,key){
  if(!canAct('cont_edit'))return toast('اجازه ویرایش اقساط ندارید');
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
function transferContract(id){
  const c=S.contracts.find(x=>x.id===id);
  form('انتقال تعهدات قرارداد',[{k:'to',l:'مشتری جدید',t:'select',o:[['','انتخاب مشتری'],...S.customers.filter(x=>x.id!==c.cust).map(x=>[x.id,x.name+' — '+F(x.nid)])],r:1},{k:'date',l:'تاریخ مؤثر انتقال',j:1,r:1,d:todayJ()}],{},async v=>{
    const last=c.transfers?.at(-1)?.date||c.date;
    if(v.date<last||v.date>todayJ()){toast('تاریخ انتقال باید بین آخرین مالکیت و امروز باشد.');return false}
    if(c.owners?.some(o=>o.customer===v.to)){toast('مشتری مقصد از قبل سهم دارد');return false}
    const latest=c.inst.flatMap(i=>receipts(c,i)).some(p=>p.date>v.date);
    if(latest){toast('برای بعد از تاریخ انتقال، پرداخت ثبت شده است. تاریخ انتقال را بررسی کنید.');return false}
    const ok=await confirmUI({title:'تأیید انتقال قرارداد',body:`<p>مانده <b>${T(c.total-paidSum(c))}</b> به <b>${esc(cust(v.to).name)}</b> منتقل شود؟</p>`,okLabel:'تأیید انتقال',cancelLabel:'انصراف'});
    if(!ok)return false;
    for(const i of c.inst)if(i.paid&&!i.parts)i.parts=receipts(c,i);
    (c.transfers||=[]).push({date:v.date,from:c.cust,to:v.to,fromName:cust(c.cust).name,toName:cust(v.to).name,by:actor()});
    if(c.owners)for(const o of c.owners)if(o.customer===c.cust)o.customer=v.to;
    c.cust=v.to;if(c.ed)delete c.ed.c;save();render();
  });
}
function contractTimeline(c){
  const events=[{date:c.date,label:'ثبت قرارداد',detail:c.transfers?.[0]?.fromName||cust(c.cust).name}];
  for(const t of c.transfers||[])events.push({date:t.date,label:'انتقال قرارداد',detail:t.fromName+' ← '+t.toName+' — ثبت‌کننده '+t.by});
  for(const i of c.inst)for(const p of receipts(c,i))events.push({date:p.date,label:i.title,detail:p.name+' — '+T(p.amt)+' — پیگیری '+F(p.ref||'—')});
  return `<details open class="file-fold"><summary>تاریخچه مالکیت و پرداخت‌ها <small>${F(events.length)} رویداد</small></summary>${events.sort((a,b)=>b.date.localeCompare(a.date)).map(e=>`<div class="event-row"><time>${F(e.date)}</time><b>${esc(e.label)}</b><span>${esc(e.detail)}</span></div>`).join('')}<div class="audit-log"><button onclick="showAudit(this,'${c.id}')">سوابق ثبت و اصلاح واریزها</button></div></details>`;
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
  form('مشخصات حساب بانکی',fields.map(([k,l])=>({k,l,r:k==='bank'||k==='holder'})),accounts[index],v=>{
    for(const key of ['iban','card','number','branch'])v[key]=N(v[key]).replace(/[\s-]/g,'').toUpperCase();
    if(!v.number&&!v.card&&!v.iban||v.card&&!/^\d{16}$/.test(v.card)||v.iban&&!/^(IR)?\d{24}$/.test(v.iban)||v.number&&!/^\d+$/.test(v.number)){toast('شماره حساب، کارت ۱۶ رقمی یا شبای ۲۴ رقمی معتبر وارد کنید.');return false}
    if(v.iban)v.iban='IR'+v.iban.replace(/^IR/,'');
    if(index<0)accounts.push({id:uid(),...v});else Object.assign(accounts[index],v);
    S.cfg.accounts=accounts;save();render();bankBook();return false;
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
  return `<details class="file-fold"><summary>پیش‌نویس قراردادها <small>${F(drafts.length)}</small></summary>${drafts.map((d,n)=>`<div class="bank-row"><b>${esc(cust(d.values.cust).name)} — ${esc(proj(d.values.project)?.name||'پروژه انتخاب نشده')}</b><div><button onclick="addC(S.cfg.drafts[${n}].values)">ادامه</button> <button class="x" onclick="removeDraft(${n})">حذف</button></div></div>`).join('')||empty('پیش‌نویسی ذخیره نشده است.')}</details>`;
}
async function removeDraft(n){if(await confirmUI({title:'حذف پیش‌نویس',body:'<p>این پیش‌نویس برای همیشه حذف شود؟</p>',okLabel:'بله، حذف شود',danger:true})){S.cfg.drafts.splice(n,1);save();render()}}
function filesPanel(kind,parent,opts){
  const mine=!!(opts&&opts.mine);
  const labels=kind==='customer'?[...KY,'سایر مدارک']:kind==='workcase'?['پیوست ارجاع','نامه / مدرک','فیش / رسید','سایر']:kind==='report'?['پیوست گزارش','سند','تصویر','سایر']:['قرارداد امضاشده','الحاقیه','فیش پرداخت','سایر مدارک'];
  const canUp=op('file_upload')&&(kind==='report'?mine:kind==='workcase'?(can('write')||canRefer()||canInbox()):kind==='customer'?canAct('cust_write'):canAct('cont_edit'));
  const open=kind==='contract'||kind==='report'?'open':'';
  const summary=kind==='workcase'?'پیوست‌های ارجاع':kind==='report'?'پیوست‌های گزارش':'مدارک و پیوست‌های پرونده';
  return `<details ${open} class="file-fold" ontoggle="if(this.open)listFiles(this)" data-kind="${kind}" data-parent="${esc(parent)}" data-mine="${mine?'1':''}"><summary>${summary}</summary><div class="files-body"><div class="file-results"></div>${canUp?`<div class="upload-row"><label>نوع مدرک<select>${labels.map(l=>'<option>'+esc(l)+'</option>').join('')}</select></label><label>PDF، تصویر، Word یا Excel — تا ۸ مگابایت<input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx"></label><button onclick="uploadFiles(this.closest('details'))">بارگذاری</button></div>`:''}<p role="status"></p></div></details>`;
}
const filesUrl=el=>'/api/files/'+el.dataset.kind+'/'+encodeURIComponent(el.dataset.parent);
async function listFiles(el){
  try{
    const rows=await api(filesUrl(el));
    const canDel=op('file_remove')&&(el.dataset.kind==='report'?el.dataset.mine==='1':el.dataset.kind==='workcase'?(can('write')||canRefer()||canInbox()):el.dataset.kind==='customer'?canAct('cust_write'):canAct('cont_edit'));
    el.querySelector('.file-results').innerHTML=rows.map(f=>`<div class="bank-row"><div><a href="${filesUrl(el)}/${f._id}">${esc(f.title)}</a><small>${esc(f.category)} — ${F(Math.ceil(f.size/1024))} کیلوبایت</small></div>${canDel?`<button class="sm x" onclick="removeFile(this.closest('details'),'${f._id}')">حذف</button>`:''}</div>`).join('')||'<p>هنوز فایلی پیوست نشده است.</p>';
  }catch(e){el.querySelector('[role=status]').textContent=e.message}
}
async function uploadFiles(el){
  const input=el.querySelector('input'),status=el.querySelector('[role=status]'),button=el.querySelector('.upload-row button');
  if(!input.files.length)return status.textContent='یک فایل انتخاب کنید.';
  button.disabled=true;
  try{
    for(const f of [...input.files]){
      if(f.size>8*1024*1024)throw Error('حجم '+f.name+' بیش از ۸ مگابایت است.');
      status.textContent='در حال ارسال '+f.name;
      const params=new URLSearchParams({title:f.name,category:el.querySelector('select').value});
      const r=await fetch(filesUrl(el)+'?'+params,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:f});
      if(!r.ok)throw Error((await r.json()).message||'بارگذاری ناموفق بود');
      await listFiles(el);
    }
    status.textContent='فایل‌ها پیوست شدند.';
  }catch(e){status.textContent=e.message}finally{input.value='';button.disabled=false}
}
async function removeFile(el,id){
  if(!(await confirmUI({title:'حذف فایل',body:'<p>این پیوست حذف شود؟</p>',okLabel:'بله، حذف شود',danger:true})))return;
  try{await api(filesUrl(el)+'/'+id,{method:'DELETE'});await listFiles(el)}catch(e){toast(e.message)}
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
  const sorted=[...(c.inst||[])].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.title||'').localeCompare(String(b.title||''),'fa'));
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
  parts.push(movementsPanel(c));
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
    const sortedRows=[...rows].sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.id).localeCompare(String(b.id)));
    parts.push(scheduleBlock(c,{
      title:p.title,
      range:p.from?`<span class="sy-range"><span>از ${F(p.from)}</span><i aria-hidden="true"></i><span>تا ${F(p.to)}</span></span>`:'',
      rows:sortedRows,
      open:year===primary,
      actions:canEdit?`<button type="button" class="btn-soft sm" onclick="event.stopPropagation();editYear('${c.id}','${year}')">ویرایش ${esc(p.title)}</button>
        <button type="button" class="sm x" onclick="event.stopPropagation();deleteYear('${c.id}','${year}')">حذف سال</button>
        <button type="button" class="btn-soft sm" onclick="event.stopPropagation();addI('${c.id}','${year}')"><span class=plus>+</span> قسط در این سال</button>`:'',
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
  return tbl(['شرح','پرداخت‌کننده','اصل (تومان)','جریمه','تاریخ','پیگیری','حساب دریافت وجه'],rows.flatMap(i=>receipts(c,i).map(p=>`<tr><td>${esc(i.title)}${checkHints([p])}</td><td>${esc(p.name)}</td><td>${money(p.amt)}</td><td>${money(p.fee)}</td><td>${F(p.date)}</td><td>${esc(F(receiptReference(c,p)||'—'))}</td><td>${esc(bankName(p.accountId)||'—')}</td></tr>`)).join(''));
}
function leadQueue(items,stage){
  const sorted=items.filter(l=>stage==null||+l.stage===stage).sort((a,b)=>(a.next||'9999').localeCompare(b.next||'9999'));
  return sorted.length?'<div class="prospect-list">'+sorted.map(l=>{
    const days=l.next?diff(l.next):null,p=proj(l.proj);
    return `<article data-s="${esc(N([l.name,l.phone,l.rep,p?.name,l.src].join(' ')))}">
      <header><span class="prospect-avatar">${esc(l.name?.trim()[0]||'؟')}</span><div><h4>${esc(l.name)}</h4><a class=ph href="tel:${esc(N(l.phone))}">${esc(F(l.phone))}</a></div><span class="badge">${esc(LS[l.stage])}</span></header>
      <dl><dt>پروژه</dt><dd>${esc(p?.name||'تعیین نشده')}</dd><dt>کارشناس</dt><dd>${esc(l.rep||'تعیین نشده')}</dd></dl>
      <footer><span class="${days!==null&&days<0?'late-date':''}">${days===null?'بدون موعد پیگیری':days===0?'پیگیری امروز':(days<0?'پیگیری عقب‌افتاده':'پیگیری بعدی')+' — '+F(l.next)}</span><button class="sm" onclick="go('lv','${l.id}')">پرونده ‹</button></footer>
    </article>`;
  }).join('')+'</div>':empty('سرنخی در این مرحله ثبت نشده است.');
}
async function showAudit(button,id,before){
  try{
    const rows=await api('/api/contract-history/'+id+(before?'?before='+before:''));
    button.insertAdjacentHTML('beforebegin',rows.map(row=>`<section><b>${esc(row.actor)} — ${new Intl.DateTimeFormat('fa-IR',{dateStyle:'medium',timeStyle:'short'}).format(new Date(row.at))}</b>${row.changes.map(x=>'<p>'+esc(F(x))+'</p>').join('')}</section>`).join('')||'<p>رویداد دیگری ثبت نشده است.</p>');
    if(rows.length===30){button.textContent='رویدادهای قدیمی‌تر';button.onclick=()=>showAudit(button,id,rows.at(-1).version)}else button.remove();
  }catch(e){toast(e.message)}
}
function editReservationPayment(id,index){
  if(!canAct('pay_edit'))return toast('اجازه ویرایش پرداخت ندارید');
  const r=S.reservations.find(x=>x.id===id),p=r?.pays[index];
  if(!p||r.st!=='active')return;
  form('ویرایش واریز رزرو',[{k:'amt',l:'مبلغ واریز',t:'money',r:1},{k:'date',l:'تاریخ',j:1,r:1},...paymentFields(r.cust,p.paymentCheck)],p,v=>{
    const next=mkPay(v,cust(r.cust),p);if(!next)return false;
    lg(r,'ویرایش واریز '+p.id+' — از '+T(p.amt)+' با پیگیری '+p.ref+' به '+T(next.amt)+' با پیگیری '+next.ref);
    Object.assign(p,next);save();render();
  });
  addDeletePaymentButton(r.pays,p,()=>{lg(r,'حذف واریز '+p.id);const event=r.log.at(-1);return ()=>{r.log=r.log.filter(x=>x!==event)}});
}
let roadFor='', roadFilter='all';
function openedJ(value){
  if(!value)return '';
  const d=new Date(value);
  return Number.isNaN(d.getTime())?'':todayJ(d);
}
function customerEvents(c){
  const id=c.id, events=[];
  const push=(event)=>events.push(event);
  const opened=openedJ(c.openedAt);
  if(opened)push({date:opened,kind:'file',rank:0,title:'تشکیل پرونده مشتری',detail:'پرونده به نام '+c.name+' در سامانه ثبت شد.'});
  for(const l of S.leads.filter(x=>x.cust===id)){
    const hist=l.h||[];
    if(!hist.length){
      const at=openedJ(l.openedAt);
      if(at)push({date:at,kind:'lead',rank:1,title:'ثبت سرنخ',detail:[l.src,l.rep&&'مسئول '+l.rep].filter(Boolean).join(' — '),go:`go('lv','${l.id}')`});
    }
    for(const ev of hist){
      const from=ev.from!=null?LS[ev.from]:'', to=ev.s!=null?LS[ev.s]:'';
      const moved=from&&to&&from!==to;
      push({
        date:ev.d||'',time:ev.h||'',kind:ev.kind==='cust'?'file':'lead',rank:ev.kind==='cust'?2:1,
        title:leadHistKindLabel(ev.kind),
        detail:[moved?from+' ← '+to:to,ev.note,ev.vcName&&'هماهنگ‌کننده '+ev.vcName,ev.visitAt&&'بازدید '+ev.visitAt].filter(Boolean).join(' — '),
        meta:ev.by,go:`go('lv','${l.id}')`
      });
    }
  }
  for(const r of S.reservations.filter(x=>x.cust===id)){
    const unit=unitTxt(r.proj,r.unit);
    push({date:r.date,kind:'reserve',rank:2,title:'ثبت رزرونامه',detail:[r.no,unit,r.need?T(r.need):'',RS[r.st]].filter(Boolean).join(' — '),meta:[r.by&&'ثبت '+r.by,r.appr&&'تأیید '+r.appr].filter(Boolean).join(' — '),go:`go('rd','${r.id}')`});
    for(const p of r.pays||[]){
      const settled=paymentSettlement.settled(p);
      push({date:p.date,kind:'pay',rank:3,title:settled?'پرداخت رزرو':'پرداخت رزرو، هنوز وصول نشده',detail:[r.no,PS[p.s]||'',p.ref&&'پیگیری '+F(p.ref)].filter(Boolean).join(' — '),amt:num(p.amt),pending:!settled,go:`go('rd','${r.id}')`});
    }
    const steps=r.cancel?.h||[];
    if(r.cancel&&!steps.length)push({date:r.cancel.date,kind:'cancel',rank:4,title:'درخواست لغو رزرو',detail:[r.no,r.cancel.reason,r.cancel.refund!=null&&'قابل استرداد '+T(r.cancel.refund)].filter(Boolean).join(' — '),go:`go('rd','${r.id}')`});
    for(const step of steps){
      push({date:step.d||r.cancel?.date||'',kind:'cancel',rank:4,title:CS[step.s]||'مرحله لغو رزرو',detail:[r.no,step.s===0&&r.cancel?.reason,step.doc&&'سند '+F(step.doc),r.cancel?.refund!=null&&step.s===0&&'قابل استرداد '+T(r.cancel.refund)].filter(Boolean).join(' — '),meta:step.by,go:`go('rd','${r.id}')`});
    }
    if(r.st==='conv'){
      const deal=S.contracts.find(x=>x.reservationId===r.id);
      push({date:deal?.date||r.date,kind:'contract',rank:5,title:'تبدیل رزرو به قرارداد',detail:[r.no,deal?deal.no+' — '+typeName(deal.type):'',unit].filter(Boolean).join(' — '),go:deal?`go('cd','${deal.id}')`:`go('rd','${r.id}')`});
    }
    for(const line of r.log||[]){
      if(/پرداخت .+ثبت شد|درخواست لغو|مرحله «|تسویه نهایی|تبدیل به قرارداد|ثبت رزرونامه/.test(line.t||''))continue;
      push({date:line.d||'',time:line.h||'',kind:'reserve',rank:6,title:'رویداد رزرو',detail:r.no+' — '+(line.t||''),meta:line.by,go:`go('rd','${r.id}')`});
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
      push({date:deal.date,kind:'contract',rank:5,title:'ثبت قرارداد',detail:[deal.no,typeName(deal.type),unit,share&&F(share.share/1000)+' دانگ',T(deal.total)].filter(Boolean).join(' — '),go:`go('cd','${deal.id}')`});
    }
    for(const t of deal.transfers||[]){
      if(t.from!==id&&t.to!==id)continue;
      push({date:t.date,kind:'transfer',rank:5,title:t.to===id?'انتقال قرارداد به این مشتری':'واگذاری قرارداد به مشتری دیگر',detail:[deal.no,(t.fromName||'—')+' ← '+(t.toName||'—')].join(' — '),meta:t.by,go:`go('cd','${deal.id}')`});
    }
    for(const i of deal.inst||[]){
      for(const p of receipts(deal,i)){
        if(p.reservePayId)continue;
        if((p.owner||ownerOn(deal,p.date))!==id)continue;
        const settled=paymentSettlement.settled(p);
        push({date:p.date,kind:'pay',rank:3,title:(settled?'واریز ':'واریز در انتظار وصول — ')+(i.title||'قسط'),detail:[deal.no,p.ref&&'پیگیری '+F(p.ref),p.fee? 'جریمه '+T(p.fee):''].filter(Boolean).join(' — '),amt:num(p.amt),pending:!settled,go:`go('cd','${deal.id}')`});
      }
    }
    for(const m of deal.movements||[]){
      if(ownerOn(deal,m.date)!==id)continue;
      const out=m.type==='out';
      const settled=paymentSettlement.settled(m);
      push({date:m.date,kind:out?'transfer':'pay',rank:3,title:out?'خروج وجه از قرارداد':(settled?'واریز عمومی قرارداد':'واریز عمومی، هنوز وصول نشده'),detail:[deal.no,m.note,m.ref&&'پیگیری '+F(m.ref)].filter(Boolean).join(' — '),amt:num(m.amt),pending:!settled&&!out,go:`go('cd','${deal.id}')`});
    }
    const hand=deal.hand||deal.doc?.handDate;
    if(hand&&(owners.some(o=>o.customer===id)||first===id))push({date:hand,kind:'contract',rank:7,title:'تحویل واحد',detail:deal.no+' — '+unit,go:`go('cd','${deal.id}')`});
  }
  (c.notes||[]).forEach((n,index)=>push({date:n.d||'',kind:'note',rank:8,title:'تماس و پیگیری',detail:n.t||'',meta:n.by,edit:canAct('cust_write')?`editCustomerNote('${id}',${index})`:''}));
  return events.filter(e=>e.title).sort((a,b)=>{
    const da=a.date||'9999/99/99', db=b.date||'9999/99/99';
    if(da!==db)return da<db?-1:1;
    const ta=a.time||'00:00', tb=b.time||'00:00';
    if(ta!==tb)return ta<tb?-1:1;
    return (a.rank||9)-(b.rank||9);
  });
}
function setRoadFilter(id,kind){roadFor=id;roadFilter=kind;render()}
function customerRoadmap(c){
  if(roadFor!==c.id){roadFor=c.id;roadFilter='all'}
  const events=customerEvents(c);
  const kinds=[['all','همه'],['file','پرونده'],['lead','سرنخ'],['reserve','رزرو'],['pay','پرداخت'],['contract','قرارداد'],['transfer','انتقال'],['cancel','لغو'],['note','پیگیری']];
  const labels={file:'پرونده',lead:'سرنخ',reserve:'رزرو',pay:'پرداخت',contract:'قرارداد',transfer:'انتقال',cancel:'لغو',note:'پیگیری'};
  const shown=events.filter(e=>roadFilter==='all'||e.kind===roadFilter);
  const paid=shown.filter(e=>e.kind==='pay'&&!e.pending).reduce((n,e)=>n+num(e.amt),0);
  const chips=kinds.filter(([key])=>key==='all'||events.some(e=>e.kind===key)).map(([key,label])=>`<button type="button" class="${roadFilter===key?'on':''}" aria-pressed="${roadFilter===key}" onclick="setRoadFilter('${c.id}','${key}')">${label}</button>`).join('');
  let year='', body='';
  if(!shown.length)body='<p class="road-empty">برای این بخش هنوز رویدادی ثبت نشده است.</p>';
  else{
    body='<ol class="road-list">'+shown.map(e=>{
      const y=(e.date||'').slice(0,4);
      const mark=y&&y!==year?(year=y,`<li class="road-year"><span>${F(y)}</span></li>`):'';
      const when=[e.date?F(e.date):'بدون تاریخ',e.time&&'ساعت '+F(e.time)].filter(Boolean).join(' — ');
      return mark+`<li class="road-item kind-${e.kind}${e.pending?' is-pending':''}">
        <div class="road-axis" aria-hidden="true"><i></i></div>
        <article class="road-card">
          <div class="road-main">
            <div class="road-top"><time>${when}</time><span>${labels[e.kind]||'رویداد'}</span></div>
            <h4>${esc(e.title)}</h4>
            ${e.detail?`<p>${esc(e.detail)}</p>`:''}
            ${e.meta||e.go||e.edit?`<footer>${e.meta?`<b>${esc(e.meta)}</b>`:''}${e.go?`<button type="button" onclick="${e.go}">پرونده</button>`:''}${e.edit?`<button type="button" onclick="${e.edit}">ویرایش</button>`:''}</footer>`:''}
          </div>
          ${e.kind==='pay'?`<strong class="road-amt">${money(e.amt)}<small>${e.pending?'وصول نشده':'تومان'}</small></strong>`:''}
        </article>
      </li>`;
    }).join('')+'</ol>';
  }
  return `<section class="road" aria-label="روند پرونده مشتری">
    <header class="road-head"><div><h3>روند پرونده</h3><p>از تشکیل پرونده تا آخرین قرارداد، پرداخت، تبدیل و لغو؛ به ترتیب تاریخ.</p></div><b>${F(shown.length)} رویداد${paid?`<small>جمع پرداخت‌های این فهرست ${T(paid)}</small>`:''}</b></header>
    <div class="road-filters" role="group" aria-label="فیلتر روند">${chips}</div>
    ${body}
  </section>`;
}
function previousContracts(id){
  const items=S.contracts.filter(c=>c.cust!==id&&c.transfers?.some(t=>t.from===id));
  if(!items.length)return '';
  return '<details class="file-fold"><summary>قراردادهای واگذارشده</summary>'+items.map(c=>`<div class="bank-row"><b>${esc(c.no)}</b><span>انتقال در ${F(c.transfers.filter(t=>t.from===id).at(-1).date)}</span><button onclick="go('cd','${c.id}')">تاریخچه قرارداد</button></div>`).join('')+'</details>';
}
document.addEventListener('pointerdown',e=>{
  for(const menu of document.querySelectorAll('.action-menu[open]')){
    if(menu.contains(e.target))continue;
    menu.open=false;
  }
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  const menu=document.querySelector('.action-menu[open]');if(menu){menu.open=false;menu.querySelector('summary')?.focus()}
});
