export function allocations(data){
  const rows=[];
  const add=(payment,customer,type,no,title)=>{
    if(payment.paymentCheck)rows.push({check:payment.paymentCheck,customer,type,no,title,date:payment.date,amt:payment.amt+(payment.fee||0),batch:payment.batch||''});
  };
  for(const c of data.contracts){
    for(const i of c.inst)for(const p of i.parts||[])add(p,p.owner,'in',c.no,i.title);
    for(const cost of c.sideCosts||[])add(cost,c.cust,'in',c.no,cost.note);
    for(const m of c.movements||[])add(m,c.transfers?.find(t=>m.date<t.date)?.from||c.cust,m.type,c.no,m.note);
  }
  for(const r of data.reservations)for(const p of r.pays)add(p,r.cust,'in',r.no,'پرداخت رزرو');
  return rows;
}
export function validateChecks(data,AppError){
  const used=new Map(),checks=new Map(data.checks.map(c=>[c.id,c])),parties=new Map(data.parties.map(p=>[p.id,p]));
  for(const row of allocations(data)){
    const c=checks.get(row.check);
    if(!c||parties.get(c.party)?.custId!==row.customer||c.type!==row.type)
      throw new AppError('مبلغ، مشتری یا جهت چک با پرداخت مطابقت ندارد.');
    const prev=used.get(row.check);
    if(!prev){
      used.set(row.check,{customer:row.customer,type:row.type,amt:row.amt,batch:row.batch||''});
      continue;
    }
    if(!row.batch||prev.batch!==row.batch||prev.customer!==row.customer||prev.type!==row.type)
      throw new AppError('این چک قبلاً برای پرداخت دیگری ثبت شده است.');
    prev.amt+=row.amt;
  }
  for(const [id,row] of used){
    if(checks.get(id).amt!==row.amt)throw new AppError('مبلغ، مشتری یا جهت چک با پرداخت مطابقت ندارد.');
  }
}
