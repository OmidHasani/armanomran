function ownerList(c) {
  return c.owners?.length ? c.owners : [{customer:c.cust,share:6000}];
}
function ownerText(c) {
  return ownerList(c).map(o=>custLabel(cust(o.customer))+' — '+F(o.share/1000)+' دانگ').join('، ');
}
function holderMap(){
  const names=new Map(S.customers.map(c=>[c.id,custLabel(c)])),holders=new Map();
  for(const r of S.reservations)if(['active','cancelling'].includes(r.st))holders.set(r.proj+'|'+r.unit,names.get(r.cust)||'—');
  for(const c of S.contracts)holders.set(c.proj+'|'+c.unit,ownerList(c).map(o=>(names.get(o.customer)||'—')+' — '+F(o.share/1000)+' دانگ').join('، '));
  return holders;
}
function shareRows(){
  return [...document.querySelectorAll('#buyerShares .buyer-row')].map(row=>({
    customer:row.querySelector('select')?.value||'',
    share:Math.round(num(row.querySelector('input').value)*1000)
  }));
}
function readOwnership(primary){
  const rows=shareRows();
  if([...document.querySelectorAll('#buyerShares input')].some(e=>!/^\d+(?:\.\d{1,3})?$/.test(N(e.value)))||rows.some(o=>!o.customer||o.share<=0)||rows[0]?.customer!==primary||
     new Set(rows.map(o=>o.customer)).size!==rows.length||sum(rows,o=>o.share)!==6000){
    toast('برای هر خریدار سهم مثبت و مجزا وارد کنید. مجموع سهم‌ها باید ۶ دانگ باشد.');return null;
  }
  return rows;
}
function customerOptions(){
  return [['','انتخاب مشتری'],...S.customers.map(c=>[c.id,custLabel(c)+' — '+F(c.nid)])];
}
function optionList(options){
  return options.map(([key,label])=>'<option value="'+esc(key)+'">'+esc(F(label))+'</option>').join('');
}
function buildOwners(host,rows,addPartner){
  const holder=document.createElement('div');holder.id='buyerShares';
  holder.innerHTML='<header><b>سهم خریداران</b><output></output></header><div class="buyer-list"></div><button type="button" class="sm">＋ افزودن شریک</button>';host.append(holder);
  const list=holder.querySelector('.buyer-list');
  const refresh=()=>{
    const left=6000-sum(shareRows(),o=>o.share);
    holder.querySelector('output').textContent=left?F(left/1000)+' دانگ باقی‌مانده':'۶ دانگ کامل';
  };
  function row(o,first){
    const div=document.createElement('div');div.className='buyer-row';
    div.innerHTML=(first?'<span>خریدار اصلی</span>':'<select aria-label="شریک قرارداد">'+optionList(customerOptions())+'</select>')+'<label>دانگ<input inputmode="decimal" aria-label="سهم به دانگ"></label>'+(first?'':'<button type="button" aria-label="حذف شریک">حذف</button>');
    list.append(div);const input=div.querySelector('input');input.value=F(o.share/1000);input.oninput=()=>{
      fmtFaDigits(input);
      if(num(input.value)<0)input.value='۰';
      const other=[...list.querySelectorAll('input')].filter(e=>e!==input).reduce((n,e)=>n+Math.round(num(e.value)*1000),0);
      const limit=Math.max(0,Math.min(6000,6000-other));
      if(Math.round(num(input.value)*1000)>limit)input.value=F(limit/1000);
      refresh();
    };
    if(first){
      const select=$('#modal [name=cust]'),label=select.parentElement;
      div.querySelector('span').replaceWith(label);
      label.firstChild.textContent='خریدار اصلی';
    }
    if(!first){const select=div.querySelector('select'),label=document.createElement('label');label.textContent='شریک قرارداد';select.replaceWith(label);label.append(select);select.value=o.customer;div.querySelector('button').onclick=()=>{div.remove();refresh()}}
    if(!first&&can('cust')){
      const more=document.createElement('button');more.type='button';more.className='sm';more.textContent='مشتری جدید';more.onclick=()=>addPartner([...list.children].indexOf(div));div.append(more);
    }
    refresh();
  }
  rows.forEach((o,i)=>row(o,!i));holder.querySelector(':scope > button').onclick=()=>{
    const shares=shareRows(),remainder=6000-sum(shares,o=>o.share);
    let share=remainder;
    if(!share){
      const index=shares.reduce((best,o,i)=>o.share>shares[best].share?i:best,0);
      share=Math.floor(shares[index].share/2);
      if(!share)return toast('سهم قابل تقسیم باقی نمانده است');
      list.children[index].querySelector('input').value=F((shares[index].share-share)/1000);
    }
    row({customer:'',share},false);
  };
}
function section(title){
  return {t:'section',l:title};
}
function dealTools(pre,record,kind){
  const modal=$('#modal'),field=k=>modal.querySelector('[name='+k+']');
  const project=field('project'),unit=field('unit'),customer=field('cust'),isContract=kind==='contract';
  modal.querySelector('.box').classList.add('deal-box');
  let shareRowsSnapshot=[];
  const current=record?record.proj+'|'+record.unit:pre.resId?pre.unit:'';
  const locked=!!pre.resId||!!record?.reservationId;
  function fill(keep){
    unit.innerHTML=optionList([['','انتخاب واحد'],...unitOpts(current).filter(([key])=>key.split('|')[0]===project.value)]);
    unit.value=keep||'';unit.disabled=locked||!project.value;
  }
  project.value=pre.project??pre.unit?.split('|')[0]??'';fill(pre.unit);
  project.disabled=locked;customer.disabled=locked||!!record?.transfers?.length||!!record?.pays?.length||!!record?.inst?.some(i=>recorded(i));
  project.onchange=()=>{fill('');if(field('accountId'))field('accountId').value=proj(project.value)?.accountId||'';unit.onchange?.()};
  if(isContract){
    modal.dataset.generalReceived=record?allocatedMovementSum(record,'in'):0;
    modal.dataset.paidInstallments=record?sum(payParts(record).instRows.filter(i=>recorded(i)),i=>i.amt):0;
    let owners=record?ownerList(record):[{customer:customer.value,share:6000}];
    if(pre.shares){try{owners=JSON.parse(pre.shares)}catch{}}
    buildOwners(modal.querySelector('#ownerArea'),owners,index=>child(addCu,c=>{
      const next=shareRowsSnapshot;next[index]={...next[index],customer:c.id};return {shares:JSON.stringify(next)};
    }));
    const deposit=field('depositLabel'),type=field('type');
    type.onchange=()=>{deposit.parentElement.hidden=type.value!=='lease'};type.onchange();
  }else unit.onchange=()=>setM(modal,'total',unitSaleTotal(unitOf(...unit.value.split('|'))));
  function snapshot(){
    const values=captureContract(pre);
    for(const k of ['need','fine','amt','plannedCash','plannedInstallments'])if(field(k))values[k]=num(field(k).value);
    if(isContract)values.shares=JSON.stringify(shareRows());
    if(!isContract){
      values.schedule=readReservationPromises(modal);
      values.finalAmount=field('finalAmount').value.trim()?num(field('finalAmount').value):'';
    }
    return values;
  }
  const reopen=v=>isContract?addC(v):addR(v);
  function button(parent,label,fn){const b=document.createElement('button');b.type='button';b.className='sm link-add';b.textContent=label;b.onclick=fn;parent.append(b)}
  function child(open,updated){
    const v=snapshot();shareRowsSnapshot=isContract?shareRows():[];window.returnDeal=()=>reopen(v);
    open(item=>{window.returnDeal=null;reopen({...v,...updated(item)})});
  }
  if(!locked&&can('proj')){
    button(project.parentElement,'＋ پروژه جدید',()=>child(addP,p=>({project:p.id,unit:'',base:0,total:0,accountId:p.accountId})));
    button(unit.parentElement,'＋ واحد جدید',()=>{const p=proj(project.value);if(!p)return toast('ابتدا پروژه را انتخاب کنید');child(done=>addU(p,done),u=>({unit:p.id+'|'+u.id,total:unitSaleTotal(u),base:unitSaleTotal(u)}))});
  }
  if(canAct('cust_write')&&op('customer_create'))button(customer.parentElement,'＋ مشتری جدید',()=>child(addCu,c=>customer.disabled?{}:{cust:c.id}));
  groupDealFields(modal,isContract);
  if(isContract&&!record&&!pre.resId&&canAct('cont_add'))button(modal.querySelector('.act'),'ذخیره پیش‌نویس',()=>saveDraft(snapshot()));
}
function editC(id){
  if(typeof canAct==='function'&&!canAct('cont_edit'))return toast('اجازه ویرایش قرارداد ندارید');
  const c=S.contracts.find(x=>x.id===id);if(!c)return;
  const parts=payParts(c),regs=parts.instRows.filter(i=>!recorded(i)),first=regs[0];
  const computed=calcInstPrice(c.baseTotal||c.total,c.extraOn,c.profitOn,c.extraPct,c.profitPct);
  const consistent=computed.total===c.total;
  const gap=regs.length>1?(pj(regs[1].date)[0]-pj(first.date)[0])*12+pj(regs[1].date)[1]-pj(first.date)[1]:1;
  addC({...c,editId:id,unit:c.proj+'|'+c.unit,extraOn:consistent&&c.extraOn,profitOn:consistent&&c.profitOn,base:consistent?(c.baseTotal||c.total):c.total,down:parts.down,cash:parts.cash,
    cashDate:c.inst.find(i=>i.kind==='lump'||isLumpInst(i))?.date||addM(c.date,12),count:regs.length,first:first?.date||addM(c.date,1),step:Math.max(1,gap)});
}
function validContractNumber(c,no){
  if(!/^[\u0600-\u06FFa-zA-Z0-9_\-/\s]{1,40}$/.test(no)||S.contracts.some(x=>x.id!==c.id&&refKey(x.no)===refKey(no))){toast('شماره قرارداد نامعتبر یا تکراری است');return false}
  return true;
}
function editContractNumber(id){if(!op('contract_number'))return toast('اجازه این عملیات را ندارید');
  const c=S.contracts.find(c=>c.id===id);
  if(!c||!canAct('cont_edit'))return;
  form('تغییر شماره قرارداد',[{k:'no',l:'شماره قرارداد',r:1}],c,async v=>{
    if(!validContractNumber(c,v.no))return false;
    c.no=v.no;render();return persistOk('شماره قرارداد ذخیره شد');
  });
}
async function updateAgreement(c,v,owners,price){
  if(!validContractNumber(c,v.no))return false;
  const copy=JSON.parse(JSON.stringify(c)),parts=payParts(c),regs=parts.instRows.filter(i=>!recorded(i));
  const lump=c.inst.find(i=>i.kind==='lump'||isLumpInst(i));
  const paidReg=sum(parts.instRows.filter(i=>recorded(i)),i=>i.amt);
  const count=num(v.count),pool=(num(v.installBudget)||price.total-num(v.down)-num(v.cash)-parts.general)-paidReg;
  if(pool<0||count<0||!Number.isInteger(count)||count>pool||count+parts.instRows.filter(i=>recorded(i)).length+Number(!!num(v.down))+Number(!!num(v.cash))>500||
    (num(v.down)<parts.downReceived)||(lump&&recorded(lump)&&parts.cash!==num(v.cash))){
    toast('مبلغ، تعداد اقساط و ردیف‌های دارای واریز را بررسی کنید');return false;
  }
  if(c.transfers?.length&&v.date>c.transfers[0].date){toast('تاریخ قرارداد بعد از انتقال است');return false}
  const step=regs.length>1?(pj(regs[1].date)[0]-pj(regs[0].date)[0])*12+pj(regs[1].date)[1]-pj(regs[0].date)[1]:1;
  if(num(v.installBudget)!==num(c.installBudget)||price.total!==c.total||num(v.down)!==parts.down||num(v.cash)!==parts.cash||count!==regs.length||
    (regs.length&&(v.first!==regs[0].date||num(v.step)!==Math.max(1,step)))||(lump&&v.cashDate!==lump.date)){
    const keepSchedule=num(v.installBudget)===num(c.installBudget)&&count===regs.length&&(!regs.length||(v.first===regs[0].date&&num(v.step)===Math.max(1,step)));
    if(!applyPayBreakdown(copy,v,keepSchedule))return false;
  }
  const [pid,unit]=v.unit.split('|');
  if((pid!==c.proj||unit!==c.unit)&&unitOf(pid,unit).st!=='free'){toast('واحد آزاد نیست');return false}
  const previousTotal=c.total-parts.gap,projectedTotal=copy.total-payParts(copy).gap;
  const notice=projectedTotal>price.total&&price.total<c.total&&projectedTotal<=previousTotal?
    {warn:true,title:'قیمت واحد کمتر از جمع مبالغ است',body:`<p>جمع برنامه پرداخت ${T(projectedTotal)} است. با قیمت جدید ${T(price.total)}، مبلغ مازاد ${T(projectedTotal-price.total)} می‌شود.</p>`,okLabel:'تأیید تغییر قیمت',cancelLabel:'بازگشت به ویرایش'}:
    budgetWarning({...c,total:price.total},projectedTotal-previousTotal,previousTotal);
  if(!await confirmUI(notice||{title:'ذخیره تغییرات قرارداد',body:'<p>'+esc(ownerText({...c,owners}))+'</p><b>'+T(price.total)+'</b>'}))return false;
  if(c.accountId!==v.accountId)copy.doc={...copy.doc,payBank:'',payName:'',payCard:'',payAcct:'',paySheba:'',...bankDoc(v.accountId)};
  Object.assign(c,copy,{no:v.no,owners,cust:v.cust,type:v.type,proj:pid,unit,date:v.date,dur:v.dur,note:v.note,latePctDaily:num(v.latePctDaily),total:price.total,installBudget:num(v.installBudget)||undefined,baseTotal:price.base,extraOn:price.extraOn,profitOn:price.profitOn,extraPct:price.extraPct,profitPct:price.profitPct,extraAmt:price.extraAmt,profitAmt:price.profitAmt,accountId:v.accountId,depositLabel:v.depositLabel});
  delete c.ed;repairLinks();render();return persistOk('قرارداد ذخیره شد');
}
const promiseBankFields=[
  ['payName','نام صاحب حساب'],['payBank','بانک مقصد'],['payCard','شماره کارت'],
  ['paySheba','شماره شبا'],['payAcct','شماره حساب']
];
function reservationPromiseCards(r){
  const doc=r.doc||{}, account={...bankDoc(proj(r.proj)?.accountId),...doc};
  const rows=(doc.schedule||[]).filter(row=>row.amt||row.date);
  const balance=doc.finalAmount??Math.max(0,reserveTotal(r)-rPaid(r)-sum(rows,row=>num(row.amt)));
  function card(label,amount,date,facts=[]){
    return `<article class="promise-card"><header><b>${label}</b><time dir="ltr">${esc(F(date||'—'))}</time></header><strong>${T(amount)}</strong>${facts.length?`<dl>${recordFacts(facts)}</dl>`:''}</article>`;
  }
  return '<div class="promise-grid">'+rows.map((row,i)=>card('وعده پرداخت '+F(i+1),row.amt,row.date,
    promiseBankFields.map(([key,label])=>[label,row[key]??account[key]]).filter(([,value])=>value))).join('')+
    card('مانده برای تنظیم قرارداد',balance,doc.finalDate||r.deadline)+'</div>';
}
function readReservationPromises(box){
  return [...box.querySelectorAll('.reservation-promise')].map(row=>{
    const value=key=>row.querySelector('[data-key="'+key+'"]').value.trim();
    return {amt:num(value('amt')),date:N(value('date')),
      ...Object.fromEntries(promiseBankFields.map(([key])=>[key,value(key)]))};
  });
}
function mountReservationPromises(box,initial,defaults){
  const host=box.querySelector('[data-promises]');
  function append(values){
    const row=document.createElement('fieldset');
    row.className='reservation-promise';
    row.innerHTML='<legend>وعدهٔ پرداخت</legend><div class="grid"><label>مبلغ وعده (تومان)<input inputmode="numeric" data-key="amt"></label>'+
      '<label>حداکثر تاریخ واریز<input data-key="date" readonly></label>'+
      '<label class="w">انتخاب حساب مقصد<select data-bank>'+optionList([['','ورود مشخصات حساب'],...(S.cfg.accounts||[]).map(a=>[a.id,bankLabel(a)])])+'</select></label>'+
      promiseBankFields.map(([key,label])=>'<label>'+label+'<input data-key="'+key+'" maxlength="'+(key==='payName'?120:key==='payBank'?80:40)+'"></label>').join('')+
      '</div><button type="button" class="sm x" data-remove>حذف وعده</button>';
    host.append(row);
    const field=key=>row.querySelector('[data-key="'+key+'"]');
    field('amt').value=values.amt?money(values.amt):'';
    field('amt').oninput=()=>fmtIn(field('amt'));
    field('date').value=F(values.date||'');
    bindDate(field('date'));
    for(const [key] of promiseBankFields)field(key).value=values[key]??defaults[key]??'';
    row.querySelector('[data-bank]').onchange=event=>{
      const account=bankDoc(event.target.value);
      for(const [key] of promiseBankFields)field(key).value=account[key]||'';
    };
    row.querySelector('[data-remove]').onclick=()=>{row.remove();host.dispatchEvent(new Event('input',{bubbles:true}))};
  }
  initial.forEach(append);
  box.querySelector('[data-add-promise]').onclick=()=>{
    if(host.children.length>=200)return toast('حداکثر ۲۰۰ وعده قابل ثبت است');
    append({});host.lastElementChild.querySelector('input').focus();
  };
}
function addR(pre={}){if(!pre.editId&&!op('reserve_create'))return toast('اجازه ثبت رزرو ندارید');
  if(!canAct('res_write'))return toast('اجازه ثبت رزرو ندارید');
  const r=S.reservations.find(x=>x.id===pre.editId);
  if(r&&r.st!=='active')return toast('این رزرو بسته شده است');
  const init={...(r?{...r,unit:r.proj+'|'+r.unit,plannedCash:r.plannedCash,plannedInstallments:r.plannedInstallments,total:reserveTotal(r)}:{}),...pre,_boxClass:'deal-box'};
  form(r?'ویرایش رزرونامه '+esc(r.no):'رزرونامه جدید',[
    section('طرف رزرو و مشخصات ملک'),{k:'project',l:'پروژه',t:'select',r:1,o:[['','انتخاب پروژه'],...S.projects.map(p=>[p.id,p.name])]},
    {k:'unit',l:'واحد',t:'select',r:1,o:unitOpts(init.unit)},{k:'cust',l:'رزروکننده',t:'select',r:1,o:customerOptions()},
    {k:'date',l:'تاریخ رزرونامه',j:1,r:1,d:todayJ()},section('مبالغ و مهلت رزرو'),
    {k:'total',l:'مبلغ کل رزرونامه (تومان)',t:'money',r:1},
    {t:'html',html:'<div class="reserve-live" aria-live="polite"></div>'},
    {k:'fine',l:'کسری انصراف (تومان)',t:'money',d:RF()},{k:'deadline',l:'مهلت تکمیل وجه',j:1,r:1,d:addD(todayJ(),RD())},
    ...(!r&&canAct('pay_add')?[section('واریز اولیه (اختیاری)'),{k:'amt',l:'مبلغ واریزی (تومان)',t:'money'},{k:'pdate',l:'تاریخ واریز',j:1,d:todayJ()},...paymentFields().map(f=>({...f,r:0}))]:[]),
    section('وعده‌های پرداخت'),{t:'html',html:'<div data-promises></div><button type="button" class="sm" data-add-promise>＋ افزودن وعده پرداخت</button>'},
    section('تعیین تکلیف مانده و تنظیم قرارداد نهایی'),
    {k:'finalAmount',l:'مبلغ مانده در بند نهایی (تومان)',t:'money',d:r?.doc?.finalAmount},
    {k:'finalDate',l:'حداکثر تاریخ تعیین تکلیف',j:1,clearable:true,d:r?.doc?.finalDate||''},
    {t:'html',html:'<small data-final-hint></small>'},
    section('ثبت و تأیید'),actorField(),{k:'appr',l:'تأییدکننده',r:1,w:1}
  ],init,async v=>{
    const [pid,unit]=v.unit.split('|');
    if((!r||r.unit!==unit||r.proj!==pid)&&unitOf(pid,unit).st!=='free'){toast('واحد آزاد نیست');return false}
    if([v.total,v.fine,v.amt].some(x=>x<0)){toast('مبلغ منفی معتبر نیست');return false}
    if(v.deadline<v.date||v.total<=0){toast('مبلغ کل و مهلت رزرو را بررسی کنید');return false}
    if(v.amt&&(!v.ref||!v.pdate)){toast('برای واریز، تاریخ و شماره پیگیری لازم است');return false}
    const schedule=readReservationPromises(box);
    if(schedule.some(x=>x.amt<=0||!normJ(x.date))){toast('برای هر وعده، مبلغ مثبت و تاریخ معتبر وارد کنید');return false}
    const finalInput=box.querySelector('[name=finalAmount]').value.trim();
    if(finalInput&&num(finalInput)<0){toast('مانده بند نهایی باید صفر یا بیشتر باشد');return false}
    const promised=schedule.reduce((sum,x)=>sum+x.amt,0);
    const finalAmount=finalInput?num(finalInput):Math.max(0,v.total-(r?rPaid(r):paymentSettlement.settled(v)?num(v.amt):0)-promised);
    const pay=v.amt?mkPay({...v,date:v.pdate,payer:v.payer},cust(v.cust)):null;
    if(v.amt&&!pay)return false;
    const row=r||{id:uid(),no:nextReserveNo(v.date),st:'active',log:[],pays:pay?[pay]:[]};
    const before=r?structuredClone({cust:r.cust,proj:r.proj,unit:r.unit,date:r.date,deadline:r.deadline,fine:r.fine,by:r.by,appr:r.appr,doc:r.doc,need:r.need}):null;
    Object.assign(row,{cust:v.cust,proj:pid,unit,need:r?.need||0,fine:v.fine,deadline:v.deadline,date:v.date,by:v.by,appr:v.appr,doc:{...row.doc,total:v.total,schedule,finalAmount,finalDate:v.finalDate||v.deadline}});
    delete row.ed;
    if(r){
      const changes=typeof reserveEditChanges==='function'?reserveEditChanges(before,row):[];
      lg(row,changes.length?`ویرایش مشخصات رزرو (${changes.length} تغییر)`:'ویرایش مشخصات رزرو',actor(),{k:'edit',changes});
    }else lg(row,'ثبت رزرونامه',actor(),{k:'create'});
    if(!r){
      S.reservations.push(row);repairLinks();
      if(!await persistOk('رزرونامه ذخیره شد')){
        S.reservations=S.reservations.filter(item=>item!==row);repairLinks();return false;
      }
      go('rd',row.id);return
    }
    repairLinks();render();
    if(!await persistOk('رزرونامه ذخیره شد'))return false;
    go('rd',row.id);
  });
  dealTools(init,r,'reservation');
  const box=$('#modal .deal-box');
  const projectAccount=bankDoc(proj(init.project||init.unit?.split('|')[0])?.accountId);
  mountReservationPromises(box,init.schedule??r?.doc?.schedule??[],{...projectAccount,...r?.doc});
  const finalField=box.querySelector('[name=finalAmount]');
  if((init.finalAmount??r?.doc?.finalAmount)===0)finalField.value='۰';
  const formatFinal=finalField.oninput;
  finalField.oninput=event=>{
    const explicitZero=/^0+$/.test(N(finalField.value.trim()));
    formatFinal.call(finalField,event);
    if(explicitZero)finalField.value='۰';
  };
  function showBalance(){
    const total=num(box.querySelector('[name=total]').value);
    const check=box.querySelector('[name=paymentCheck]')?.value;
    const paid=r?rPaid(r):paymentSettlement.settled({paymentCheck:check})?num(box.querySelector('[name=amt]')?.value||0):0;
    const promised=readReservationPromises(box).reduce((sum,x)=>sum+x.amt,0);
    const suggested=Math.max(0,total-paid-promised);
    finalField.placeholder=money(suggested);
    box.querySelector('[data-final-hint]').textContent='مانده پیشنهادی پس از کسر واریزی‌ها و وعده‌ها '+T(suggested)+' است. مبلغ خالی با همین مقدار و تاریخ خالی با مهلت تکمیل وجه ثبت می‌شود.';
    box.querySelector('.reserve-live').innerHTML=recordFacts([['میزان پرداختی',T(paid)],[paid>total?'مازاد واریزی':'الباقی مانده',T(Math.abs(total-paid))]]);
  }
  box.addEventListener('input',showBalance);box.addEventListener('change',showBalance);showBalance();
}
let inventoryIndex=[],stockMatches=[],stockOffset=0;
function stockPage(project='',status='',query=''){
  const matches=inventoryIndex.filter(r=>(!project||project===r.project)&&(!status||status===r.status)&&r.search.includes(nm(N(query))));
  stockMatches=matches;stockOffset=0;
  return '<div class="stock-scroll" onscroll="extendStock(this)">'+tbl(['پروژه','واحد / بلوک','متراژ','وضعیت','مالک / رزروکننده','قیمت واحد (تومان)'],nextStockRows())+'</div>'+(!matches.length?empty('واحدی با این مشخصات پیدا نشد.'):'')+`<footer class="page-controls">${F(matches.length)} واحد</footer>`;
}
function nextStockRows(){
  const rows=stockMatches.slice(stockOffset,stockOffset+80);stockOffset+=rows.length;
  return rows.map(r=>`<tr data-project="${esc(r.project)}" data-status="${esc(r.status)}"><td>${esc(F(r.name))}</td><td>${esc(F(r.unit))}</td><td>${F(r.area)}</td><td><span class="badge ${esc(r.status)}">${esc(UST[r.status])}</span></td><td>${esc(F(r.holder))}</td><td>${money(r.price)}</td></tr>`).join('');
}
function extendStock(el){
  if(stockOffset<stockMatches.length&&el.scrollTop+el.clientHeight>=el.scrollHeight-120)el.querySelector('tbody').insertAdjacentHTML('beforeend',nextStockRows());
}
function inventoryReport(){
  const holders=holderMap();
  inventoryIndex=S.projects.flatMap(p=>p.units.map(u=>{
    const holder=holders.get(p.id+'|'+u.id)||'—',unit=[u.no,u.block].filter(Boolean).join(' / ');
    return {project:p.id,status:u.st,name:p.name,unit,area:u.area,holder,price:unitSaleTotal(u),search:nm(N([p.name,unit,holder,UST[u.st]].join(' ')))};
  }));
  return '<section class="inventory-report"><h3>موجودی واحدها</h3><header><input type="search" id="stockQuery" aria-label="جستجوی موجودی" placeholder="جستجوی پروژه، واحد یا مالک" oninput="filterInventory()"><select aria-label="پروژه گزارش" onchange="filterInventory()" id="reportProject">'+optionList([['','همه پروژه‌ها'],...S.projects.map(p=>[p.id,p.name])])+'</select><select aria-label="وضعیت واحد" onchange="filterInventory()" id="reportStatus">'+optionList([['','همه وضعیت‌ها'],...Object.entries(UST)])+'</select></header><div id="stockResults">'+stockPage()+'</div></section>';
}
function filterInventory(){
  $('#stockResults').innerHTML=stockPage($('#reportProject').value,$('#reportStatus').value,$('#stockQuery').value);
}
function ownershipPrint(c){
  return ownerList(c).length>1?'<p class="art"><b>خریداران و سهم هر یک از شش دانگ واحد</b></p>'+ownerList(c).map(o=>'<p class="art">'+esc(cust(o.customer).name)+'، کد ملی '+esc(F(cust(o.customer).nid))+'، '+F(o.share/1000)+' دانگ</p>').join(''):'';
}
const pendingRead=new Set();
let lastAlerts=new Set(),audioAlarm,noticeUser='';
function unreadTotal(){return WORK.reduce((count,c)=>count+(c.notices?.length||0),0)}
function paintReferralBadges(){
  const count=unreadTotal();
  if(!count)document.getElementById('referral-live')?.classList.remove('visible');
  for(const badge of document.querySelectorAll('.notice-count')){
    badge.hidden=!count;badge.textContent=F(count);badge.setAttribute('aria-label',F(count)+' اعلان خوانده‌نشده');
  }
}
function inboxAlerts(){
  const count=unreadTotal();
  return count?'<section class="unread-panel"><h3>'+F(count)+' اعلان خوانده‌نشده</h3>'+assignedPreview()+'</section>':'';
}
function soundEnabled(){return localStorage.getItem('crm-referral-sound:'+meId())!=='off'}
async function enableAlarm(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return false;
  audioAlarm||=new Audio();await audioAlarm.resume();
  return audioAlarm.state==='running';
}
function ringAlarm(){
  if(audioAlarm?.state!=='running')return;
  const tone=audioAlarm.createOscillator(),gain=audioAlarm.createGain(),now=audioAlarm.currentTime;
  tone.frequency.value=740;gain.gain.setValueAtTime(.09,now);gain.gain.exponentialRampToValueAtTime(.001,now+.24);
  tone.connect(gain);gain.connect(audioAlarm.destination);tone.start();tone.stop(now+.24);
}
async function toggleReferralSound(btn){
  let enabled=!soundEnabled();
  if(enabled){try{enabled=await enableAlarm()}catch{enabled=false}if(!enabled)return toast('مرورگر اجازه پخش صدا را نداد');ringAlarm()}
  localStorage.setItem('crm-referral-sound:'+meId(),enabled?'on':'off');
  btn.setAttribute('aria-pressed',String(enabled));
  if(!btn.querySelector('svg'))btn.textContent=enabled?'صدای اعلان روشن':'فعال کردن صدای اعلان';
  toast(enabled?'صدای اعلان فعال شد':'صدای اعلان خاموش شد');
}
document.addEventListener('pointerdown',()=>{if(meId()&&soundEnabled()&&audioAlarm?.state!=='running')enableAlarm().catch(()=>{})});
function updateReferralAlerts(){
  const alerts=WORK.filter(c=>referralParticipant(c,meId(),ME.unitIds||[])).flatMap(c=>(c.notices||[]).filter(n=>n.popup!==false).map(n=>({key:c.id+':'+n.key,title:c.title,kind:n.kind})));
  if(noticeUser!==meId()){lastAlerts.clear();noticeUser=meId()}
  const fresh=alerts.filter(n=>!lastAlerts.has(n.key));
  lastAlerts=new Set(alerts.map(n=>n.key));
  if(fresh.length){
    if(soundEnabled())ringAlarm();
    const latest=fresh[0];
    const live=document.getElementById('referral-live');
    if(live){
      live.textContent=(latest.kind==='incoming'?'ارجاع جدید: ':'پیگیری جدید: ')+(latest.title||'ارجاع');
      live.classList.add('visible');clearTimeout(live.timer);live.timer=setTimeout(()=>live.classList.remove('visible'),5500);
    }
  }
  paintReferralBadges();
  const panel=document.getElementById('inboxAlerts');if(panel)panel.innerHTML=inboxAlerts();
}
async function markDisplayedReferral(){
  if(document.hidden||document.querySelector('#modal.on,.sheet.on'))return;
  const panel=document.querySelector('[data-case-id]');if(!panel)return;
  const c=WORK.find(c=>c.id===panel.dataset.caseId);if(!c)return;
  const displayed=new Set(Array.from(panel.querySelectorAll('[data-event-id]'),el=>el.dataset.eventId));
  for(const n of [...(c.notices||[])]){
    if(n.eventId&&!displayed.has(n.eventId))continue;
    const token=c.id+':'+n.key;
    if(pendingRead.has(token))continue;
    pendingRead.add(token);
    try{
      await api('/api/workcases/'+c.id+'/seen',{method:'POST',body:JSON.stringify({key:n.key})});
      const current=WORK.find(x=>x.id===c.id);
      if(current)current.notices=(current.notices||[]).filter(x=>x.key!==n.key);
      updateReferralAlerts();
    }catch(e){if(e.message!=='auth')console.warn('ثبت مشاهده ارجاع انجام نشد')}
    finally{pendingRead.delete(token)}
  }
}
function noticeCard({c,n}) {
  const title=esc(c.title||kindLabel(c.kind));
  return `<article data-open-card class="referral-notice" data-case="${esc(c.id)}">
    <div class="notice-kind">${n.kind==='incoming'?'ارجاع جدید':'پیگیری جدید'}</div>
    <button type="button" class="notice-title" data-card-primary onclick="go('wd',this.parentElement.dataset.case)">${title}</button>
    ${n.excerpt?`<p class="notice-excerpt">${esc(n.excerpt)}</p>`:''}
    <footer>${n.by?`<span class="notice-author">${uiIcon('cust')}${esc(n.by)}</span>`:''}
      <button type="button" class="notice-seen" data-key="${esc(n.key)}" onclick="seeNotice(this,this.closest('article').dataset.case,this.dataset.key)" aria-label="ثبت مشاهده برای ${title}"><span aria-hidden="true">✓</span> مشاهده کردم</button>
    </footer>
  </article>`;
}
function assignedPreview(){
  const notices=WORK.flatMap(c=>(c.notices||[]).map(n=>({c,n}))).sort((a,b)=>String(b.n.at).localeCompare(String(a.n.at)));
  if(!notices.length)return '<p class="referral-clear">'+uiIcon('inbox')+'ارجاع تازه‌ای برای بررسی ندارید.</p>';
  const first=notices.slice(0,3).map(noticeCard).join('');
  const remaining=notices.slice(3);
  const more=remaining.length?`<details class="other-notices" ${V.showOlderNotices?'open':''} ontoggle="V.showOlderNotices=this.open"><summary>${F(remaining.length)} اعلان دیگر</summary>${remaining.map(noticeCard).join('')}</details>`:'';
  return '<div class="notice-list">'+first+more+'</div>';
}
async function seeNotice(button,id,key){
  const host=button.closest('#assignedPreview,#inboxAlerts');
  const index=host?Array.from(host.querySelectorAll('.notice-seen')).indexOf(button):0;
  button.disabled=true;
  try{
    await api('/api/workcases/'+id+'/seen',{method:'POST',body:JSON.stringify({key})});
    const item=WORK.find(c=>c.id===id);
    if(item)item.notices=(item.notices||[]).filter(n=>n.key!==key);
    const restoreFocus=document.activeElement===button||document.activeElement===document.body;
    updateReferralAlerts();
    refreshCaseCounts();
    if(restoreFocus&&host?.isConnected){
      const visible=Array.from(host.querySelectorAll('.notice-seen')).filter(el=>el.getClientRects().length);
      visible[Math.min(index,visible.length-1)]?.focus({preventScroll:true});
    }
    toast('مشاهدهٔ ارجاع ثبت شد');
  }catch(e){button.disabled=false;if(e.message!=='auth')toast(e.message)}
}
function referralCard(c,view){
  const follow=lastFollowOf(c),recipient=c.assignedName||c.currentUnitName;
  const excerpt=follow?.note||c.body;
  return `<article data-open-card class="ref-ticket mini-row ${c.notices?.length?'ref-unread':''}" dir="rtl">
    <div class="mini-main"><button data-card-primary class="row-title" onclick="go('${view}','${c.id}')">${esc(c.title||c.customer?.name||kindLabel(c.kind))}</button>
    ${c.notices?.length?'<small class="unread-label">دیده‌نشده</small>':''}${c.priority==='high'?'<small class="badge warn">فوری</small>':''}</div>
    ${excerpt?`<p class="ref-excerpt">${follow?.note?'<b>آخرین پیگیری</b> ':''}${esc(excerpt)}</p>`:''}
    <div class="row-meta">${[c.customer?.name,c.referredBy&&'فرستنده '+c.referredBy,recipient&&'گیرنده '+recipient,follow?.next&&'موعد '+F(follow.next)].filter(Boolean).map(v=>'<span>'+esc(v)+'</span>').join('')}</div></article>`;
}
function queueKey(x){
  return x.pid?'inst:'+x.cid+':'+x.pid:x.rid?'res:'+x.rid:'text:lead:'+x.lid+':'+x.date;
}
function referDue(key){
  const x=dueList().find(r=>queueKey(r)===key);
  if(!x)return;
  openReferDialog({kind:x.pid?'installment':x.rid?'reservation':'text',contractId:x.cid,instId:x.pid,reservationId:x.rid,sourceKey:key,title:x.k+' — '+x.who,body:x.desc,priority:x.d<0?'high':'normal'});
}
function compactQueue(title,items){
  if(!items.length)return '';
  const cases=new Map([...LEGAL,...WORK].map(c=>[c.sourceKey,c]));
  return '<section class="queue-group"><header><h4>'+esc(title)+'</h4><small>'+F(items.length)+' مورد</small></header>'+items.map(x=>{
    const key=queueKey(x),linked=cases.get(key),days=x.d<0?F(-x.d)+' روز تأخیر':x.d===0?'امروز':F(x.d)+' روز مانده';
    const timing=x.d<0?'late':x.d===0?'today':'upcoming';
    const referred=linked||referredSources.has(key);
    return `<article data-open-card class="due-ticket followup-ticket" data-s="${esc(N([x.who,x.desc,x.ph,x.k].join(' ')))}">
      <header><div class="ticket-identity"><h4>${esc(F(x.who))}</h4><small>${esc(x.k)}</small></div>
        <div class="ticket-states"><span class="timing-${timing}">${days}</span>${referred?'<span class="ticket-referred">ارجاع شده</span>':''}</div></header>
      ${x.desc?`<p class="ticket-description">${esc(F(x.desc))}</p>`:''}
      <div class="ticket-bottom"><dl><div><dt>موعد پیگیری</dt><dd><bdi dir="ltr">${F(x.date)}</bdi></dd></div>
      ${x.amt==null?'':`<div><dt>${x.k==='لغو رزرو'?'قابل استرداد':'مانده قابل پرداخت'}</dt><dd>${T(x.amt)}</dd></div>`}</dl>
      <footer><button data-card-primary onclick="${x.go}">پرونده</button>${x.pid&&canAct('pay_add')?`<button onclick="pay('${x.pid}')">ثبت پرداخت</button>`:''}${linked?`<button onclick="go('${canInbox()?'wd':'ld'}','${linked.id}')">پیگیری ارجاع</button>`:canRefer()&&!referredSources.has(key)?`<button onclick="referDue('${esc(key)}')">ارجاع</button>`:''}</footer></div></article>`;
  }).join('')+'</section>';
}
let referredSources=new Set();
function localizeNode(root){
  if((root.parentElement||root).closest?.('.source-form:has(.source-preview[data-kind="res"]),.source-form:has(.source-preview[data-kind="lease"])'))return;
  if(root.nodeType===3){
    if(!root.parentElement?.closest('script,style,textarea,[contenteditable=true]:focus,code')&&/[0-9٠-٩]/.test(root.data))
      root.data=root.data.replace(/[0-9٠-٩]/g,c=>'۰۱۲۳۴۵۶۷۸۹'[c.charCodeAt(0)>=1632?c.charCodeAt(0)-1632:Number(c)]);
    return;
  }
  if(root.nodeType!==1)return;
  if(root.matches('input:not([type]),input[type=text],input[type=tel],textarea')&&!root.closest('#login')&&!['username','password','code'].includes(root.name))fmtFaDigits(root);
  for(const child of root.childNodes)localizeNode(child);
}
const displayObserver=new MutationObserver(records=>{for(const r of records)for(const node of r.addedNodes)localizeNode(node)});
for(const id of ['main','modal'])displayObserver.observe(document.getElementById(id),{childList:true,subtree:true});
document.addEventListener('input',e=>{
  if(e.target.matches('#main input:not([type]),#modal input:not([type]),#modal textarea,#main textarea')&&!['username','password','code'].includes(e.target.name))fmtFaDigits(e.target);
});
function legalScope(items){
  const mode=V.legalFocus;
  if(mode==='due')return items.filter(c=>c.status!=='done'&&lastFollowOf(c)?.next&&diff(lastFollowOf(c).next)<=0);
  if(mode==='urgent')return items.filter(c=>c.status!=='done'&&c.priority==='high');
  if(mode==='unassigned')return items.filter(c=>c.status!=='done'&&!(c.destinations?.length?c.destinations.some(d=>d.assignedTo):c.assignedTo));
  return items;
}
function legalDesk(items){
  const next=items.filter(c=>c.status!=='done'&&lastFollowOf(c)?.next).sort((a,b)=>lastFollowOf(a).next.localeCompare(lastFollowOf(b).next));
  const filters=[['all','کل پرونده‌ها'],['due','موعد رسیده'],['urgent','اولویت بالا'],['unassigned','بدون مسئول']];
  return '<section class="legal-desk"><h3>موعدهای پیگیری حقوقی</h3>'+(!next.length?'<p>برای پرونده‌های باز، موعد پیگیری ثبت نشده است.</p>':next.slice(0,5).map(c=>'<button class="legal-date" onclick="go(\'ld\',\''+c.id+'\')"><time>'+F(lastFollowOf(c).next)+'</time><b>'+esc(c.title||kindLabel(c.kind))+'</b><span>'+esc(c.assignedName||'همه اعضای حقوقی')+'</span></button>').join(''))+'</section><div class="stage-picks">'+filters.map(([k,l])=>'<button aria-pressed="'+((V.legalFocus||'all')===k)+'" onclick="V.legalFocus=\''+k+'\';render()">'+l+'</button>').join('')+'</div>';
}
function referralDestination(modal){
  const id=modal.querySelector('[name=assignedTo]').value;
  return id==='*'?{delivery:'members'}:id?{assignedTo:id}:{};
}
function groupDealFields(modal,contract){
  const grid=modal.querySelector('.deal-box>.grid');
  const icons=contract?['proj','cont','acct']:['proj','acct','acct','cust'];
  let group,heading,index=0;
  for(const child of [...grid.children]){
    const label=child.classList?.contains('dlg-sec')?child:child.querySelector('.deal-heading,.dlg-sec');
    if(label){
      const optional=label.textContent.includes('واریز اولیه');
      group=document.createElement(optional?'details':'section');
      group.className='deal-section';
      heading=document.createElement(optional?'summary':'h4');
      heading.innerHTML=uiIcon(icons[index++]||'cont')+'<span>'+esc(label.textContent)+'</span>';
      group.append(heading);child.replaceWith(group);
      if(optional)group.open=true;
      const fields=document.createElement('div');fields.className='grid';group.append(fields);
    }else group?.lastElementChild.append(child);
  }
  const headingEl=modal.querySelector('.deal-box .dlg-head h3, .deal-box>h3');
  if(headingEl){headingEl.classList.add('deal-title')}
  modal.scrollTop=0;
}
function agreementCard(c){
  const status=contStatus(c),paid=paidSum(c),remaining=Math.max(0,c.total-paid),percent=c.total?Math.min(100,Math.round(100*paid/c.total)):0;
  const next=c.inst.filter(i=>!i.paid).sort((a,b)=>a.date.localeCompare(b.date))[0];
  const home=unitTxt(c.proj,c.unit),owners=ownerList(c),search=[home,c.no,typeName(c.type),...owners.flatMap(o=>[custLabel(cust(o.customer)),cust(o.customer).phone])];
  return `<article data-open-card class="agreement-card" data-s="${esc(N(search.join(' ')))}">
    <header><span class="agreement-symbol">${uiIcon('cont')}</span><div><small>${esc(typeName(c.type))}</small><h4><button data-card-primary onclick="go('cd','${c.id}')">${esc(home)}</button></h4></div><span class="badge ${status.k}">${esc(status.l)}</span></header>
    <p class="agreement-meta">${esc(F(c.no))} <span>—</span> ${F(c.date)}</p>
    <ul class="buyer-chips">${owners.map(o=>'<li>'+esc(custLabel(cust(o.customer)))+' <b>'+F(o.share/1000)+' دانگ</b></li>').join('')}</ul>
    <div class="agreement-amount"><span>مبلغ قرارداد</span><strong>${T(c.total)}</strong></div><div class="barwrap"><div class="barfill" style="width:${percent}%"></div></div>
    <div class="agreement-balance"><span>وصول ${T(paid)}</span><span>مانده ${T(remaining)}</span></div>
    <footer><small>${next?'نزدیک‌ترین سررسید — '+F(next.date):remaining?'در انتظار تعیین سررسید':'تسویه شده'}</small><button class="sm" onclick="go('cd','${c.id}')">مشاهده قرارداد ‹</button></footer>
  </article>`;
}
let pollBusy=false;
async function pollReferrals(){
  if(pollBusy||$('#shell').hidden||!canInbox())return;
  pollBusy=true;
  try{await loadInbox(true);if(!document.hidden)await markDisplayedReferral()}finally{pollBusy=false}
}
setInterval(pollReferrals,15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollReferrals()});
setInterval(()=>{if(!document.hidden&&V.n==='dash'&&!$('#shell').hidden)loadReferralSources()},45000);

let pipeline;
function stagePipeline(view,cols,items){
  const lead=view==='lead',previous=pipeline?.view===view?pipeline:{};
  const projects=new Map(S.projects.map(p=>[p.id,p.name]));
  const records=items.map(item=>({
    item,stage:String(lead?item.stage:item.status),
    search:nm(N((lead?[item.name,item.phone,item.rep,item.src,projects.get(item.proj),LS[item.stage]]:
      [item.title,item.body,item.customer?.name,item.contract?.no,item.project?.name,item.referredBy,item.currentUnitName,caseHolder(item),stLabel(item.status)]).join(' ')))
  }));
  records.sort((a,b)=>lead?(a.item.next||'9999').localeCompare(b.item.next||'9999'):
    Number(b.item.priority==='high')-Number(a.item.priority==='high')||(b.item.overdueDays||0)-(a.item.overdueDays||0));
  pipeline={view,cols,records,stage:previous.stage??null,query:previous.query||'',page:previous.page||0};
  return `<section class="flow"><input type="search" aria-label="جستجو در مراحل" placeholder="جستجو در همه مراحل…" value="${esc(pipeline.query)}" oninput="changeFlow(null,this.value)"><div id="flowBody">${flowBody()}</div></section>`;
}
function changeFlow(stage,query,step=0){
  if(query!=null){pipeline.query=query;pipeline.stage=null}
  if(stage!=null)pipeline.stage=stage;
  pipeline.page=step?pipeline.page+step:0;
  $('#flowBody').innerHTML=flowBody();
}
function flowBody(){
  const {cols,records,view,query}=pipeline,lead=view==='lead',term=nm(N(query));
  const groups=new Map(cols.map(c=>[String(c.k),[]]));
  for(const r of records)if(r.search.includes(term))groups.get(r.stage)?.push(r.item);
  const stage=pipeline.stage??String(cols.find(c=>groups.get(String(c.k)).length)?.k??cols[0].k);
  const rows=groups.get(stage)||[],pages=Math.max(1,Math.ceil(rows.length/20));
  pipeline.page=Math.max(0,Math.min(pipeline.page,pages-1));
  const page=rows.slice(20*pipeline.page,20*(pipeline.page+1));
  const stageSelector=`<label class="mobile-stage">مرحله <select onchange="changeFlow(this.value);document.querySelector('.mobile-stage select').focus()">${cols.map(c=>`<option value="${esc(c.k)}" ${stage===String(c.k)?'selected':''}>${esc(c.l)} (${F(groups.get(String(c.k)).length)})</option>`).join('')}</select></label>`;
  return `${stageSelector}<nav class="flow-rail" aria-label="مراحل">${cols.map(c=>`<button data-stage="${c.k}" aria-pressed="${stage===String(c.k)}" onclick="changeFlow('${c.k}')" ${lead?'ondragover="leadDragOver(event)" ondragleave="leadDragLeave(event)" ondrop="leadDrop(event)"':''}><span>${esc(c.l)}</span><b>${F(groups.get(String(c.k)).length)}</b></button>`).join('')}</nav><section class="flow-stage"><header><h3>${esc(cols.find(c=>String(c.k)===stage)?.l||'')}</h3><span>${F(rows.length)} ${lead?'سرنخ':'ارجاع'}</span></header><div class="flow-cards">${page.map(r=>lead?leadCardHtml(r):referralCard(r,view)).join('')||empty('موردی در این مرحله پیدا نشد.')}</div>${pages>1?`<footer class="page-controls"><button ${pipeline.page?'':'disabled'} onclick="changeFlow(null,null,-1)">قبلی</button><span>${F(pipeline.page+1)} از ${F(pages)}</span><button ${pipeline.page+1<pages?'':'disabled'} onclick="changeFlow(null,null,1)">بعدی</button></footer>`:''}</section>`;
}
let sourceRequest=0;
async function loadReferralSources(){
  if(dashKind()==='sales'||dashKind()==='legal'||!can('dash'))return;
  const seq=++sourceRequest;
  try{
    const keys=await api('/api/referral-sources');
    if(seq===sourceRequest&&V.n==='dash'&&Array.isArray(keys)){referredSources=new Set(keys);refreshCaseCounts()}
  }catch(e){if(e.message!=='auth')toast(e.message)}
}

document.getElementById('main').addEventListener('click',event=>{
  if(event.defaultPrevented||event.target.closest('a,button,input,select,textarea,summary,label,[contenteditable=true]')||window.getSelection()?.toString())return;
  const card=event.target.closest('[data-open-card]');
  card?.querySelector('[data-card-primary]')?.click();
});
