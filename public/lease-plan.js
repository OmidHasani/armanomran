// Compute document values from the same settled principal as the customer dossier.
function leasePlan(contract,settlement,{normalize,addDays,addMonths,deposit,lump}){
  const doc=contract.doc||{}, inst=contract.inst||[];
  const byDate=(a,b)=>a.date.localeCompare(b.date);
  const deposits=inst.filter(deposit);
  const schedule=inst.filter(i=>!deposit(i)).map(i=>({...i,date:normalize(i.date)})).sort(byDate);
  const monthly=schedule.filter(i=>!lump(i));
  const period=monthly.length?monthly:schedule;
  const sum=rows=>rows.reduce((n,x)=>n+Number(x.amt||0),0);
  const pledged=deposits.length?sum(deposits):Number(doc.qarzTotal)||sum(doc.qarzPays||[]);
  const legacy=deposits.length?[]:(doc.qarzPays||[]).filter(p=>p.amt>0);
  const received=deposits.length?deposits.flatMap(i=>Array.isArray(i.parts)?i.parts.filter(settlement.settled):i.paid?[{date:i.pdate,amt:i.amt}]:[]):legacy;
  let collected=0,paidOn='';
  for(const item of received.map(i=>({...i,date:normalize(i.date)})).sort(byDate)){
    if(!item.date)continue;
    collected+=item.amt;
    if(pledged>0&&collected>=pledged){paidOn=item.date;break}
  }
  // Old supplemental rows are descriptive. They aren't a second ledger.
  const due=Math.max(0,Number(contract.total)-settlement.contract(contract));
  const hand=paidOn?addDays(paidOn,5):normalize(doc.handDate||contract.hand);
  const start=period[0]?.date||'',end=period.at(-1)?.date||'';
  const lines=[],issues=[];
  if(!paidOn&&pledged)issues.push('تاریخ پرداخت کامل قرض‌الحسنه برای محاسبه تحویل پنج‌روزه مشخص نیست.');
  if(!start||!end||schedule.some(i=>!i.date))issues.push('تاریخ سررسیدها را در برنامه پرداخت کامل کنید.');
  for(const item of [...deposits.map(i=>({...i,date:normalize(i.date)})),...schedule].sort(byDate)){
    const amt=Math.max(0,item.amt-settlement.received(item));
    if(!amt)continue;
    const type=deposit(item)?'deposit':lump(item)?'lump':'monthly';
    const last=lines.at(-1);
    if(type==='monthly'&&last?.type===type&&last.series===item.series&&last.amt===amt&&last.first&&addMonths(last.first,last.count)===item.date){
      last.count++;
    }else lines.push({type,amt,series:item.series,count:1,first:item.date});
  }
  const scheduled=lines.reduce((n,g)=>n+g.amt*g.count,0);
  if(due&&scheduled!==due)issues.push('جمع تعهدات باز با مانده پرونده برابر نیست. واریز عمومی یا اختلاف برنامه را قبل از چاپ تعیین تکلیف کنید.');
  if(!due)lines.length=0;
  return {due,start,end,pledged,paidOn,hand,lines,issues,scheduled};
}
if(typeof module!=='undefined')module.exports=leasePlan;
