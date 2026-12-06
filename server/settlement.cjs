// Used by the API and the browser. Allocation and collection are independent.
function settlementIndex(checks=[],reservations=[],linked=[]) {
  const byId=new Map(checks.map(check=>[String(check.id||check._id),check]));
  const sources=new Map(linked);
  for(const reservation of reservations){
    for(const pay of reservation.pays||[])if(pay.paymentCheck)sources.set(pay.id,pay.paymentCheck);
  }
  const checkId=row=>row.paymentCheck||sources.get(row.reservePayId);
  const check=row=>byId.get(checkId(row));
  const settled=row=>!checkId(row)||check(row)?.status==='cleared';
  const total=rows=>(rows||[]).reduce((n,row)=>n+(settled(row)?row.amt:0),0);
  const received=i=>Array.isArray(i.parts)?total(i.parts):i.paid?i.amt:0;
  const paid=i=>{
    if(!Array.isArray(i.parts))return !!i.paid;
    const amount=received(i);
    return amount>0&&amount>=i.amt;
  };
  const contract=c=>(c.inst||[]).reduce((s,i)=>s+received(i),0)+total((c.movements||[]).filter(m=>m.type==='in'));
  return {checkId,check,settled,total,received,paid,contract};
}
if(typeof module!=='undefined'&&module.exports)module.exports=settlementIndex;
