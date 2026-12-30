import mongoose from 'mongoose';
const eventSchema = new mongoose.Schema({contract:String,version:Number,actor:String,at:Date,changes:[String]}, {versionKey:false});
eventSchema.index({contract:1,version:-1});
export const ContractEvent=mongoose.model('ContractEvent',eventSchema);

const PAY_FIELDS=[
  ['date','تاریخ'],
  ['amt','مبلغ'],
  ['ref','شماره پیگیری'],
  ['name','پرداخت‌کننده'],
  ['fee','جریمه'],
  ['accountId','حساب'],
  ['paymentCheck','چک'],
  ['note','توضیح'],
];
const SIDE_FIELDS=[
  ['kind','نوع'],
  ['date','تاریخ'],
  ['amt','مبلغ'],
  ['ref','شماره پیگیری'],
  ['accountId','حساب'],
  ['paymentCheck','چک'],
  ['note','توضیح'],
];
const MOVE_FIELDS=[
  ['type','نوع'],
  ['date','تاریخ'],
  ['amt','مبلغ'],
  ['ref','شماره پیگیری'],
  ['accountId','حساب'],
  ['paymentCheck','چک'],
  ['note','توضیح'],
];
const PROMISE_FIELDS=[
  ['section','بخش'],
  ['date','تاریخ'],
  ['amt','مبلغ'],
  ['note','توضیح'],
  ['status','وضعیت'],
];
const PROMISE_SECTIONS={deposit:'پیش‌پرداخت',installment:'اقساط',cash:'الباقی نقدی',general:'واریز عمومی'};

function dash(value){
  const text=String(value??'').trim();
  return text||'—';
}
function moneyVal(value){
  return (Number(value)||0)+' تومان';
}
function fieldVal(key,value){
  if(key==='amt'||key==='fee')return moneyVal(value);
  if(key==='type')return value==='out'?'پرداخت':value==='in'?'واریز':dash(value);
  if(key==='section')return PROMISE_SECTIONS[value]||dash(value);
  if(key==='status')return value==='collected'?'وصول شده':value==='open'?'پرداخت نشده':dash(value);
  return dash(value);
}
function snapshot(title,p,fields){
  const rec={title:title||'واریز'};
  for(const [key] of fields)rec[key]=key==='amt'||key==='fee'?Number(p?.[key])||0:String(p?.[key]??'');
  if(fields===PAY_FIELDS)rec.name=String(p?.name||p?.owner||'');
  return rec;
}
function summary(rec,fields){
  return [rec.title,...fields.map(([key])=>fieldVal(key,rec[key])).filter(v=>v&&v!=='—')].join(' · ');
}
function fieldDiffs(before,after,fields){
  const bits=[];
  for(const [key,label] of fields){
    if(String(before[key]??'')!==String(after[key]??''))bits.push(label+': '+fieldVal(key,before[key])+' ← '+fieldVal(key,after[key]));
  }
  return bits;
}
function paymentMap(c){
  const result=new Map();
  for(const i of c?.inst||[]){
    const parts=i.parts||(i.paid?[{id:i.id,date:i.pdate||i.date,amt:i.amt,ref:i.ref,owner:c.cust,fee:i.lateFee,note:i.lateNote}]:[]);
    for(const p of parts)result.set(i.id+'/'+p.id,{kind:'pay',fields:PAY_FIELDS,rec:snapshot(i.title,p,PAY_FIELDS)});
  }
  for(const p of c?.sideCosts||[])result.set('side/'+p.id,{kind:'side',fields:SIDE_FIELDS,rec:snapshot('هزینه جانبی',p,SIDE_FIELDS)});
  for(const p of c?.movements||[])result.set('movement/'+p.id,{kind:'move',fields:MOVE_FIELDS,rec:snapshot(p.type==='out'?'پرداخت عمومی':'واریز عمومی',p,MOVE_FIELDS)});
  for(const p of c?.payPromises||[])result.set('promise/'+p.id,{kind:'promise',fields:PROMISE_FIELDS,rec:snapshot('وعده پرداخت',p,PROMISE_FIELDS)});
  return result;
}
function labels(kind){
  if(kind==='side')return {edit:'ویرایش هزینه جانبی',add:'ثبت هزینه جانبی',del:'حذف هزینه جانبی'};
  if(kind==='move')return {edit:'ویرایش واریز عمومی',add:'ثبت واریز عمومی',del:'حذف واریز عمومی'};
  if(kind==='promise')return {edit:'ویرایش وعده پرداخت',add:'ثبت وعده پرداخت',del:'حذف وعده پرداخت'};
  return {edit:'ویرایش واریز',add:'ثبت واریز',del:'حذف واریز'};
}
export function paymentHistoryChanges(previous,next){
  const before=paymentMap(previous||{}),after=paymentMap(next||{}),changes=[];
  for(const [id,row] of after){
    const old=before.get(id);
    const tag=labels(row.kind);
    if(!old){changes.push(tag.add+' · '+summary(row.rec,row.fields));continue}
    const diffs=fieldDiffs(old.rec,row.rec,row.fields);
    if(diffs.length)changes.push(tag.edit+' · '+row.rec.title+' · '+diffs.join(' · '));
  }
  for(const [id,row] of before){
    if(after.has(id))continue;
    changes.push(labels(row.kind).del+' · '+summary(row.rec,row.fields));
  }
  return changes;
}
export async function recordFinancialChanges(contracts,session,user,version,existing){
  const prior=new Map(existing.map(c=>[c.id,c]));
  const events=[];
  for(const c of contracts){
    const previous=prior.get(c.id);
    const changes=[];
    if(!previous)changes.push('ثبت قرارداد '+c.no);
    if(previous&&previous.no!==c.no)changes.push('تغییر شماره قرارداد از '+previous.no+' به '+c.no);
    if(previous&&previous.total!==c.total)changes.push('مبلغ قرارداد از '+previous.total+' به '+c.total+' تومان');
    if(previous&&previous.cust!==c.cust){
      const t=c.transfers?.at(-1);
      changes.push('انتقال از '+(t?.fromName||previous.cust)+' به '+(t?.toName||c.cust)+' · '+(t?.date||''));
    }
    changes.push(...paymentHistoryChanges(previous,c));
    if(changes.length)events.push({contract:c.id,version,actor:user.name||user.username,at:new Date(),changes});
  }
  if(events.length)await ContractEvent.insertMany(events,{session});
}
