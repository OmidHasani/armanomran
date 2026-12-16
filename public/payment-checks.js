let paymentSettlement=settlementIndex();
function refreshSettlement(){
  paymentSettlement=settlementIndex([...(S.settlementChecks||[]),...(S.paymentChecks||[]),...(S.checks||[])],S.reservations,S.settlementLinks);
  for(const c of S.contracts)for(const i of c.inst||[])if(i.parts)i.paid=paymentSettlement.paid(i);
}
function pendingCheckText(payment){
  if(paymentSettlement.settled(payment))return '';
  const ch=paymentSettlement.check(payment);
  const statuses={pending:'در جریان',bounced:'برگشتی',returned:'مسترد',cancelled:'باطل'};
  return T(payment.amt)+' بابت چک '+(statuses[ch?.status]||'وصول‌نشده')+' · سررسید '+(ch?.dueDate?F(ch.dueDate):'ثبت نشده');
}
function checkHints(rows){
  const pending=rows.filter(p=>!paymentSettlement.settled(p));
  const lines=pending.map(p=>'<small class="check-balance-hint">'+esc(pendingCheckText(p))+'</small>').join('');
  if(pending.length<=2)return lines;
  return '<details class="check-breakdown"><summary>'+T(sum(pending,p=>p.amt))+' بابت '+F(pending.length)+' چک · سررسیدها</summary>'+lines+'</details>';
}
function paymentCheckList(){
  if(S.paymentChecks)return S.paymentChecks;
  const parties=new Map((S.parties||[]).map(p=>[p.id,p.custId]));
  return (S.checks||[]).map(c=>({...c,customer:parties.get(c.party)}));
}
function paymentCheckUses(){
  if(S.checkUses&&!canAct('pay_add')&&!canAct('pay_edit')&&!can('cont'))return S.checkUses;
  const rows=[];
  const add=(p,customer,no,title)=>{if(p.paymentCheck)rows.push({check:p.paymentCheck,customer,no,title,date:p.date,amt:p.amt+(p.fee||0)})};
  for(const c of S.contracts){
    for(const i of c.inst)for(const p of i.parts||[])add(p,p.owner,c.no,i.title);
    for(const m of c.movements||[])add(m,ownerOn(c,m.date),c.no,m.note);
    for(const s of c.sideCosts||[])add(s,c.cust,c.no,(typeof sideCostKindLabel==='function'?sideCostKindLabel(s.kind)+' — ':'')+(s.note||'هزینه جانبی'));
  }
  for(const r of S.reservations)for(const p of r.pays)add(p,r.cust,r.no,'پرداخت رزرو');
  return rows;
}
function chequeLabel(c){return 'چک '+F(c.sayad||c.serial||c.id)+(c.bank?' · '+c.bank:'')}
function customerChecks(id){
  const checks=new Map(paymentCheckList().map(c=>[c.id,c]));
  const rows=paymentCheckUses().filter(r=>r.customer===id).sort((a,b)=>b.date.localeCompare(a.date));
  return rows.length?'<h3>تاریخچه پرداخت با چک</h3>'+tbl(['چک','شماره پرونده','بابت','تاریخ پرداخت','مبلغ'],rows.map(r=>'<tr>'+[chequeLabel(checks.get(r.check)||{id:r.check}),r.no,r.title,F(r.date),T(r.amt)].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')):'';
}
function checkField(customer,options={}){
  return {t:'html',html:'<div data-check-picker></div>',bind:m=>bindPaymentCheck(m.querySelector('.box'),customer,options)};
}
function bindPaymentCheck(root,customer,{current='',amount='amt',ref='ref',bank='accountId',type=()=>'in'}={}){
  const host=root.querySelector('[data-check-picker]');if(!host)return;
  host.innerHTML='<label class="check-switch dlg-tg"><span>پرداخت با چک</span><input type="checkbox"></label><label hidden><span class="fl">انتخاب چک</span><select name="paymentCheck"></select></label>';
  const toggle=host.querySelector('input'),select=host.querySelector('select');
  const field=k=>root.querySelector('[name="'+k+'"]');
  const owner=()=>typeof customer==='function'?customer(root):customer;
  let previous=null;
  const bankInput=()=>field(bank);
  const bankRow=()=>{
    const input=bankInput();
    const row=input?.closest('label, .field');
    if(row)row.setAttribute('data-bank-row','');
    return row;
  };
  function syncMode(){
    bankRow();
    root.classList.toggle('pay-by-check',!!toggle.checked);
  }
  function choices(){
    const used=new Set(paymentCheckUses().map(u=>u.check));
    for(const s of document.querySelectorAll('#modal select[name=paymentCheck]'))if(s!==select&&s.value)used.add(s.value);
    return paymentCheckList().filter(c=>c.customer===owner()&&c.type===type(root)&&(c.id===current||(!used.has(c.id)&&['pending','cleared'].includes(c.status))));
  }
  function refresh(value){
    const list=choices();
    select.replaceChildren(new Option(list.length?'انتخاب چک':'چک قابل انتخابی برای این مشتری وجود ندارد',''),...list.map(c=>new Option(chequeLabel(c)+' · '+T(c.amt)+(c.dueDate?' · سررسید '+F(c.dueDate):''),c.id)));
    select.value=list.some(c=>c.id===value)?value:'';
    select.parentElement.hidden=!toggle.checked;
    syncMode();
  }
  function apply(){
    const c=choices().find(c=>c.id===select.value);
    for(const [key,value] of [[amount,c&&money(Math.max(0,c.amt-num(field('fee')?.value||0)))],[ref,c&&('چک-'+(c.sayad||c.serial||c.id))],['acct',c?.accountNo||''],['payer',c&&cust(owner()).name]]){
      const input=field(key);if(!input)continue;
      if(c&&(value||key==='acct')){input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}))}
      else if(!c&&previous&&key in previous)input.value=previous[key];
      if(key===amount||key===ref)input.readOnly=!!c;
    }
    const bankEl=bankInput();
    if(bankEl){
      if(toggle.checked)bankEl.value='';
      else if(previous&&bank in previous)bankEl.value=previous[bank];
    }
  }
  function remember(){previous=Object.fromEntries([amount,ref,'acct','payer',bank].filter(k=>field(k)).map(k=>[k,field(k).value]))}
  toggle.checked=!!current;refresh(current);remember();syncMode();
  if(current&&select.value){field(amount).readOnly=true;field(ref).readOnly=true;const bankEl=bankInput();if(bankEl)bankEl.value=''}
  toggle.onchange=()=>{if(toggle.checked)remember();refresh('');apply();syncMode();if(toggle.checked)select.focus()};
  select.onfocus=()=>refresh(select.value);
  select.onchange=apply;
  root.addEventListener('change',e=>{if(['cust','type','date','receiptOwner'].includes(e.target.name)&&toggle.checked){refresh(select.value);apply()}});
  field('fee')?.addEventListener('input',()=>{if(toggle.checked&&select.value)apply()});
  return ()=>{if(toggle.checked&&(!select.value||!choices().some(c=>c.id===select.value)))throw Error('یک چک قابل استفاده از فهرست انتخاب کنید.');return toggle.checked?select.value:undefined};
}

function checkUsageCell(row){
  return row?'<small class="check-use">'+esc(row.no+' · '+row.title+' · '+F(row.date))+'</small>':'';
}
