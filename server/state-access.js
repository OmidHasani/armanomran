import policy from './workspace-policy.cjs';
import {allocations} from './payment-checks.js';
import {isDeepStrictEqual as equal} from 'node:util';
import {hasPerm, resolveDashKind} from './perms.js';
import {AppError,validateState} from './validate.js';
export const modules={projects:'proj',customers:'cust',contracts:'cont',reservations:'res',leads:'lead',appointments:'meet',parties:'acct',ledger:'acct',checks:'acct'};
export const labels={projects:'پروژه',customers:'مشتری',contracts:'قرارداد',reservations:'رزرو',leads:'سرنخ',appointments:'قرار ملاقات',parties:'طرف حساب',ledger:'سند مالی',checks:'چک'};
// Reports and queues use summary fields. Documents, bank details, receipts and customer notes stay in their own modules.
const pick=(row,keys)=>Object.fromEntries(keys.filter(k=>row[k]!==undefined).map(k=>[k,row[k]]));
const CONTRACT_CORE=['no','type','cust','proj','unit','date','total','baseTotal','extraOn','extraPct','extraAmt','profitOn','profitPct','profitAmt','dur','note','latePctDaily','hand','owners','doc','sourceFields','reservationId','accountId','fac','auto','autoMode','depositLabel','rates','transfers','installBudget'];
const INST_CORE=['title','amt','date','kind','latePctDaily'];
function blank(v){return v==null||v===''}
function same(a,b){
  if(blank(a)&&blank(b))return true;
  if(typeof a==='boolean'||typeof b==='boolean')return !!a===!!b;
  return equal(a??null,b??null);
}
function legacyAct(user,key,moduleKey){
  const access=policy.effectiveAccess(user);
  return access.visible(moduleKey)&&access.action(key);
}
function paySlice(i){
  return {paid:i?.parts?.some(p=>p.paymentCheck||p.reservePayId)?false:!!i?.paid,pdate:i?.pdate||'',ref:i?.ref||'',parts:i?.parts||[],lateDays:Number(i?.lateDays)||0,lateCalc:Number(i?.lateCalc)||0,lateFee:Number(i?.lateFee)||0,lateNote:i?.lateNote||''};
}
function coreChanged(prev,next){
  return CONTRACT_CORE.some(k=>!same(prev?.[k],next?.[k]));
}
function instCore(i){
  return {title:i?.title||'',amt:Number(i?.amt)||0,date:i?.date||'',kind:i?.kind||'',latePctDaily:i?.latePctDaily??null};
}
function assertPayChange(oldInst,nextInst,flags){
  if(equal(paySlice(oldInst),paySlice(nextInst)))return;
  if(flags.payEdit){
    if(!flags.payAdd){
      enforceRows(oldInst.parts,nextInst.parts,false,true);
      if(!oldInst.paid&&!(oldInst.parts||[]).length&&nextInst.paid)throw new AppError('اجازه ثبت پرداخت ندارید',403);
    }
    return;
  }
  if(!flags.payAdd)throw new AppError('اجازه ثبت یا تغییر پرداخت را ندارید',403);
  const oldPay=paySlice(oldInst),nextPay=paySlice(nextInst);
  if(oldPay.paid&&!nextPay.paid)throw new AppError('اجازه برگشت پرداخت را ندارید',403);
  if(nextPay.parts.length<oldPay.parts.length)throw new AppError('اجازه حذف واریز را ندارید',403);
  if(oldPay.parts.length){
    const byId=new Map(nextPay.parts.map(p=>[p.id,p]));
    for(const [index,part] of oldPay.parts.entries()){
      if(!equal(part,part.id?byId.get(part.id):nextPay.parts[index]))throw new AppError('اجازه ویرایش واریز ثبت‌شده را ندارید',403);
    }
    if(nextPay.parts.length>oldPay.parts.length)return; // Settlement fields are derived from receipts during validation.
  }
  if(oldPay.ref&&oldPay.ref!==nextPay.ref)throw new AppError('اجازه ویرایش واریز ثبت‌شده را ندارید',403);
  if(oldPay.pdate&&oldPay.pdate!==nextPay.pdate)throw new AppError('اجازه ویرایش واریز ثبت‌شده را ندارید',403);
  if(oldPay.lateFee!==nextPay.lateFee||oldPay.lateNote!==nextPay.lateNote)throw new AppError('اجازه تغییر جریمه ثبت‌شده را ندارید',403);
}
function clearPay(inst){
  return {...inst,paid:false,pdate:'',ref:'',parts:[],lateDays:0,lateCalc:0,lateFee:0,lateNote:''};
}
function promiseMeta(p){
  return {section:p?.section||'',amt:Number(p?.amt)||0,date:p?.date||'',note:p?.note||'',instId:p?.instId||''};
}
function promiseCollect(p){
  return {status:p?.status||'open',receiptId:p?.receiptId||'',movementId:p?.movementId||'',collectedAmt:Number(p?.collectedAmt)||0,collectedDate:p?.collectedDate||''};
}
function mergePayPromises(prevList,nextList,flags){
  const prev=Array.isArray(prevList)?prevList:[];
  const next=Array.isArray(nextList)?nextList:prev;
  const canManage=flags.edit||flags.payAdd;
  const prevBy=new Map(prev.map(p=>[p.id,p]));
  const seen=new Set();
  const out=[];
  for(const promise of next){
    const old=prevBy.get(promise.id);
    if(!old){
      if(!canManage)throw new AppError('اجازه ثبت وعده پرداخت را ندارید',403);
      if(!flags.payAdd&&(promise.status==='collected'||promise.receiptId||promise.movementId))throw new AppError('اجازه ثبت پرداخت ندارید',403);
      out.push(flags.payAdd?promise:{...promise,status:'open',receiptId:'',movementId:'',collectedAmt:0,collectedDate:''});
      continue;
    }
    seen.add(promise.id);
    const collected=old.status==='collected'||old.receiptId||old.movementId;
    if(!equal(promiseMeta(old),promiseMeta(promise))){
      if(collected&&!flags.payEdit)throw new AppError('وعده وصول‌شده را فقط با اجازه ویرایش پرداخت می‌توان تغییر داد',403);
      if(!collected&&!canManage)throw new AppError('اجازه ویرایش وعده پرداخت را ندارید',403);
    }
    if(!equal(promiseCollect(old),promiseCollect(promise))){
      if(!flags.payAdd&&!flags.payEdit)throw new AppError('اجازه ثبت یا تغییر پرداخت را ندارید',403);
      if((old.status==='collected'||old.receiptId||old.movementId)&&!(promise.status==='collected'||promise.receiptId||promise.movementId)&&!flags.payEdit&&!flags.payAdd){
        throw new AppError('اجازه برگشت پرداخت را ندارید',403);
      }
    }
    if(flags.payAdd||flags.payEdit)out.push(promise);
    else out.push({...old,...promiseMeta(promise),...promiseCollect(old)});
  }
  for(const old of prev){
    if(seen.has(old.id))continue;
    const collected=old.status==='collected'||old.receiptId||old.movementId;
    if(collected&&!flags.payEdit)throw new AppError('حذف وعده وصول‌شده نیاز به اجازه ویرایش پرداخت دارد',403);
    if(!collected&&!canManage)throw new AppError('اجازه حذف وعده پرداخت را ندارید',403);
  }
  return out;
}
function mergeInst(prevList,nextList,flags){
  const prev=Array.isArray(prevList)?prevList:[];
  const next=Array.isArray(nextList)?nextList:[];
  const prevBy=new Map(prev.map(i=>[i.id,i]));
  const seen=new Set();
  const out=[];
  for(const inst of next){
    const old=prevBy.get(inst.id);
    if(!old){
      if(!flags.edit)throw new AppError('اجازه تغییر برنامه اقساط را ندارید',403);
      const fresh=flags.payAdd?inst:clearPay(inst);
      if(!flags.payAdd&&(inst.paid||(inst.parts||[]).length))throw new AppError('اجازه ثبت پرداخت ندارید',403);
      out.push(fresh);continue;
    }
    seen.add(inst.id);
    if(!flags.edit&&INST_CORE.some(k=>!same(instCore(old)[k],instCore(inst)[k])))throw new AppError('اجازه ویرایش قرارداد را ندارید',403);
    assertPayChange(old,inst,flags);
    out.push(flags.edit?inst:{...old,...paySlice(inst),parts:inst.parts});
  }
  for(const old of prev){
    if(seen.has(old.id))continue;
    if(!flags.edit)throw new AppError('اجازه حذف قسط را ندارید',403);
    if((old.paid||(old.parts||[]).length)&&!flags.payEdit)throw new AppError('قسط دارای واریز را نمی‌توان بدون اجازه ویرایش پرداخت حذف کرد',403);
  }
  return out;
}
function enforceRows(before=[],after=[],add,edit){
  if(equal(before,after))return;
  const old=new Map(before.map(x=>[x.id,x]));
  for(const row of after){
    if(!old.has(row.id)&&!add)throw new AppError('اجازه ثبت پرداخت ندارید',403);
    if(old.has(row.id)&&!edit&&!equal(row,old.get(row.id)))throw new AppError('اجازه تغییر تراکنش پرداخت را ندارید',403);
    old.delete(row.id);
  }
  if(old.size&&!edit)throw new AppError('اجازه حذف پرداخت ندارید',403);
}
function mergeContracts(user,submitted,prior){
  const flags={
    add:legacyAct(user,'cont_add','cont'),
    edit:legacyAct(user,'cont_edit','cont'),
    payAdd:legacyAct(user,'pay_add','cont'),
    payEdit:legacyAct(user,'pay_edit','cont'),
  };
  if(!flags.add&&!flags.edit&&!flags.payAdd&&!flags.payEdit)return null;
  const prevBy=new Map((prior||[]).map(c=>[c.id,c]));
  const seen=new Set();
  const out=[];
  for(const row of submitted||[]){
    const prev=prevBy.get(row.id);
    const movements=row.movements??prev?.movements;
    const sideCosts=row.sideCosts??prev?.sideCosts;
    enforceRows(prev?.movements,movements,flags.payAdd,flags.payEdit);
    enforceRows(prev?.sideCosts,sideCosts,flags.payAdd,flags.payEdit);
    const payPromises=mergePayPromises(prev?.payPromises,row.payPromises??prev?.payPromises,flags);
    if(!prev){
      if(!flags.add)throw new AppError('اجازه ثبت قرارداد ندارید',403);
      const inst=(row.inst||[]).map(i=>flags.payAdd?i:clearPay(i));
      out.push({...row,inst,...(payPromises.length?{payPromises}:{})});continue;
    }
    seen.add(row.id);
    if(!flags.edit&&coreChanged(prev,row))throw new AppError('اجازه ویرایش قرارداد را ندارید',403);
    const inst=mergeInst(prev.inst,Array.isArray(row.inst)?row.inst:prev.inst,flags);
    out.push({...(flags.edit?row:prev),inst,...(movements?{movements}:{}),...(sideCosts?{sideCosts}:{}),...(payPromises.length||prev.payPromises?{payPromises}:{})});
  }
  for(const prev of prior||[]){
    if(!seen.has(prev.id)&&!flags.payEdit&&(prev.movements?.length||prev.sideCosts?.length||prev.inst?.some(i=>i.paid||i.parts?.length)))throw new AppError('حذف قرارداد دارای واریز نیاز به مجوز ویرایش پرداخت دارد',403);
    if(!seen.has(prev.id)&&!flags.edit)throw new AppError('اجازه حذف قرارداد را ندارید',403);
  }
  return out;
}
function mergeReservations(user,submitted,prior){
  const full=legacyAct(user,'res_write','res');

  const payAdd=legacyAct(user,'pay_add','res');
  const payEdit=legacyAct(user,'pay_edit','res');
  if(full){
    const old=new Map(prior.map(r=>[r.id,r]));
    for(const row of submitted){
      const prev=old.get(row.id);
      enforceRows(prev?.pays,row.pays,payAdd,payEdit);
      old.delete(row.id);
    }
    if(!payEdit&&[...old.values()].some(r=>r.pays?.length))throw new AppError('حذف رزرو دارای پرداخت نیاز به مجوز ویرایش پرداخت دارد',403);
    return submitted;
  }
  if(!payAdd&&!payEdit)return null;
  const prevBy=new Map((prior||[]).map(r=>[r.id,r]));
  if((submitted||[]).length!==(prior||[]).length)throw new AppError('اجازه ثبت یا حذف رزرو را ندارید',403);
  return (submitted||[]).map(row=>{
    const prev=prevBy.get(row.id);
    if(!prev)throw new AppError('اجازه ثبت رزرو را ندارید',403);
    for(const k of ['no','cust','proj','unit','need','deadline','date','st','fine'])if(!same(prev[k],row[k]))throw new AppError('اجازه ویرایش رزرو را ندارید',403);
    const oldPays=prev.pays||[],nextPays=row.pays||[];
    if(equal(oldPays,nextPays))return prev;
    if(payEdit){enforceRows(oldPays,nextPays,payAdd,payEdit);return {...prev,pays:nextPays}}
    if(nextPays.length<oldPays.length)throw new AppError('اجازه حذف پرداخت رزرو را ندارید',403);
    for(let i=0;i<oldPays.length;i++)if(!equal(oldPays[i],nextPays[i]))throw new AppError('اجازه ویرایش پرداخت رزرو را ندارید',403);
    return {...prev,pays:nextPays};
  });
}
export function scopedState(user,data){
  if(user.role==='admin')return data;
  const view={...data,cfg:{...data.cfg}};
  const kind=resolveDashKind(user);
  const aggregate=hasPerm(user,'rep')||(kind==='manage'&&hasPerm(user,'dash'));
  const access=policy.effectiveAccess(user), deals=access.visible('cont')||access.visible('res');
  const showPrices=hasPerm(user,'proj')||hasPerm(user,'rep')||hasPerm(user,'cont_add')||hasPerm(user,'cont_edit')||(kind==='manage'&&hasPerm(user,'dash'));
  const unitKeys=kind==='legal'
    ?['id','no','area','floor','block','kind','face']
    :showPrices?['id','no','area','st','floor','block','kind','face','total','totalRaw','ppm','ppmRaw']:['id','no','area','st','floor','block','kind','face'];
  for(const [key,permission] of Object.entries(modules)){
    if(access.visible(permission))continue;
    const rows=data[key]||[];
    view[key]=[];
    if(key==='customers'&&policy.permittedOperation(user,permission)&&(aggregate||deals||hasPerm(user,'acct')||hasPerm(user,'lead')||access.visible('meet')||hasPerm(user,'write')))
      view[key]=rows.map(r=>pick(r,deals||access.visible('meet')||hasPerm(user,'write')?['id','name','nid','phone','father','addr','postal','birth']:['id','name']));
    if(key==='projects'&&policy.permittedOperation(user,permission)&&(aggregate||deals||hasPerm(user,'lead')||hasPerm(user,'cont_add')||access.visible('meet')||hasPerm(user,'write')))
      view[key]=rows.map(r=>({...pick(r,['id','name','addr',...(showPrices?['accountId']:[]),...(hasPerm(user,'lead')||access.visible('meet')||hasPerm(user,'write')?['vcName','vcPhone','vcNote']:[])]),units:(r.units||[]).map(u=>pick(u,unitKeys))}));
    if(!aggregate||!policy.permittedOperation(user,permission))continue;
    if(key==='contracts')view[key]=rows.map(r=>({...pick(r,['id','no','proj','unit','cust','owners','date','total']),movements:(r.movements||[]).map(m=>pick(m,['type','amt','paymentCheck'])),inst:r.inst.map(i=>({...pick(i,['id','title','amt','date','paid','kind']),...(i.parts?{parts:i.parts.map(p=>pick(p,['amt','paymentCheck','reservePayId']))}:{})}))}));
    if(key==='reservations')view[key]=rows.map(r=>({...pick(r,['id','no','proj','unit','cust','st','need','deadline','date']),pays:r.pays.map(p=>pick(p,['amt','paymentCheck'])),...(r.cancel?{cancel:{...pick(r.cancel,['date','refund','fine']),h:(r.cancel.h||[]).map(()=>({}))}}:{})}));
    if(key==='leads')view[key]=rows.map(r=>({...pick(r,['id','name','proj','rep','stage','src','next']),h:(r.h||[]).map(h=>({s:h.s}))}));
    if(key==='appointments')view[key]=rows.map(r=>pick(r,['id','title','kind','date','start','end','place','placeKind','status','withKind','cust','lead','whoName','whoPhone','host','proj','unit']));
  }
  if(!hasPerm(user,'cont')||!(hasPerm(user,'write')||hasPerm(user,'cont_add')||hasPerm(user,'cont_edit')))view.cfg.drafts=[];
  if(policy.permittedOperation(user,'cont')&&hasPerm(user,'acct')&&!hasPerm(user,'cont')&&!['cont_edit','cont_add','pay_add','pay_edit'].some(k=>hasPerm(user,k))){
    view.accountingMovements=data.contracts.flatMap(c=>(c.movements||[]).map(m=>({...m,no:c.no})));
  }
  if(hasPerm(user,'acct'))view.checkUses=allocations({...data,contracts:policy.permittedOperation(user,'cont')?data.contracts:[],reservations:policy.permittedOperation(user,'res')?data.reservations:[]});
  if(!hasPerm(user,'acct')&&(access.action('pay_add')||access.action('pay_edit'))){
    const customers=new Map(data.parties.map(p=>[p.id,p.custId]));
    view.paymentChecks=data.checks.filter(c=>customers.get(c.party)).map(c=>({...pick(c,['id','type','amt','bank','serial','sayad','dueDate','status']),customer:customers.get(c.party)}));
  }
  const needsAccounts=access.action('pay_add')||access.action('pay_edit')||hasPerm(user,'res_write')||hasPerm(user,'acct')||hasPerm(user,'proj')||hasPerm(user,'proj_write')||hasPerm(user,'cont_add')||hasPerm(user,'cont_edit')||(hasPerm(user,'write')&&hasPerm(user,'cont'));
  if(!needsAccounts)view.cfg.accounts=[];
  const parts=view.contracts.flatMap(c=>(c.inst||[]).flatMap(i=>i.parts||[]));
  const links=new Set(parts.map(p=>p.reservePayId).filter(Boolean));
  view.settlementLinks=links.size?data.reservations.flatMap(r=>r.pays.filter(p=>links.has(p.id)&&p.paymentCheck).map(p=>[p.id,p.paymentCheck])):[];
  if(!hasPerm(user,'acct')){
    const needed=new Set([...parts,...view.contracts.flatMap(c=>[...(c.movements||[]),...(c.sideCosts||[])]),...view.reservations.flatMap(r=>r.pays)].map(p=>p.paymentCheck));
    for(const [,id] of view.settlementLinks)needed.add(id);
    view.settlementChecks=data.checks.filter(c=>needed.has(c.id)).map(c=>pick(c,['id','status','dueDate']));
  }
  return view;
}
function checkOperationLimits(user,before,after){
  if(!user.blocked?.length||user.role==='admin')return after;
  const requireOp=key=>{
    if(!policy.permittedOperation(user,key))throw new AppError('اجازه انجام این تغییر را ندارید',403);
  };
  const collections={
    leads:['lead_create','lead_remove'],projects:['project_create','project_remove'],
    customers:['customer_create','customer_remove'],contracts:[null,'contract_remove'],
    reservations:['reserve_create','reserve_remove'],
    appointments:['meet_create','meet_remove']
  };
  for(const [kind,[add,remove]] of Object.entries(collections)){
    const old=new Map((before[kind]||[]).map(r=>[r.id,r]));
    for(const row of after[kind]||[]){
      const prev=old.get(row.id);
      if(!prev){
        if(add)requireOp(add);
        if(kind==='projects'&&row.units?.length)requireOp('unit_change');
        if(kind==='customers'&&Object.values(row.kyc||{}).some(Boolean))requireOp('customer_identity');
        if(kind==='customers'&&row.notes?.length)requireOp('customer_notes');
        if(kind==='leads'&&row.cust)requireOp('lead_convert');
        if(kind==='contracts'&&Object.keys(row.sourceFields||{}).length)requireOp('contract_terms');
        if(kind==='reservations'&&Object.keys(row.sourceFields||{}).length)requireOp('reserve_terms');
        continue;
      }
      old.delete(row.id);
      const changed=(...keys)=>keys.some(k=>!same(prev[k],row[k]));
      if(kind==='leads'){
        const profile=changed('name','phone','rep','src','proj','loan','note','next');
        if(profile)requireOp('lead_profile');
        if(changed('stage','visitAt','visitDoneAt'))requireOp('lead_stage');
        if(changed('cust'))requireOp('lead_convert');
        if(!profile&&!changed('cust','stage','visitAt','visitDoneAt')&&changed('h'))requireOp('lead_follow');
      }else if(kind==='customers'){
        if(!equal(prev.kyc||{},row.kyc||{}))requireOp('customer_identity');
        if(!equal(prev.notes||[],row.notes||[]))requireOp('customer_notes');
      }else if(kind==='contracts'){
        if(changed('no'))requireOp('contract_number');
        if(changed('doc','sourceFields'))requireOp('contract_terms');
        const prevIds=new Set((prev.inst||[]).map(i=>i.id));
        const nextIds=new Set((row.inst||[]).map(i=>i.id));
        if([...prevIds].some(id=>!nextIds.has(id)))requireOp('schedule_remove');
      }else if(kind==='reservations'&&changed('doc','sourceFields'))requireOp('reserve_terms');
      else if(kind==='appointments'){
        if(changed('title','kind','date','start','end','place','placeKind','withKind','cust','lead','whoName','whoPhone','host','hostId','guests','proj','unit','note'))requireOp('meet_edit');
        if(changed('status','result'))requireOp('meet_status');
        if(!changed('title','kind','date','start','end','place','placeKind','withKind','cust','lead','whoName','whoPhone','host','hostId','guests','proj','unit','note','status','result')&&changed('log'))requireOp('meet_edit');
      }
      else if(kind==='projects'&&changed('units'))requireOp('unit_change');
    }
    if(old.size)requireOp(remove);
  }
  for(const [key,op] of [['parties','party_change'],['checks','check_change'],['ledger','ledger_change']]){
    if(!equal(before[key]||[],after[key]||[]))requireOp(op);
  }
  if(!equal(before.cfg?.accounts||[],after.cfg?.accounts||[]))requireOp('account_change');
  return after;
}
export function mergeState(user,raw,prior){
  if(!raw||typeof raw!=='object'||!Array.isArray(raw.projects)||!Array.isArray(raw.customers)||!Array.isArray(raw.contracts)||!Array.isArray(raw.reservations))throw new AppError('اطلاعات ارسالی ناقص است');
  if(!Array.isArray(raw.appointments))raw={...raw,appointments:[...(prior.appointments||[])]};
  if(user.role==='admin')return checkOperationLimits(user,prior,raw);
  const data={...raw,cfg:{...raw.cfg}};
  const visible=scopedState(user,prior);
  const open={
    projects:legacyAct(user,'proj_write','proj'),
    customers:legacyAct(user,'cust_write','cust'),
    leads:legacyAct(user,'lead_write','lead'),
    appointments:legacyAct(user,'meet_write','meet')||hasPerm(user,'write'),
    parties:hasPerm(user,'acct'),
    ledger:hasPerm(user,'acct'),
    checks:hasPerm(user,'acct'),
  };
  for(const key of Object.keys(modules)){
    if(key==='contracts'){
      const merged=mergeContracts(user,raw.contracts,prior.contracts);
      if(merged){data.contracts=merged;continue}
    }else if(key==='reservations'){
      const merged=mergeReservations(user,raw.reservations,prior.reservations);
      if(merged){data.reservations=merged;continue}
    }else if(open[key])continue;
    const expected=visible[key],submitted=raw[key]||[];
    if(!Array.isArray(submitted)||submitted.length!==expected.length)throw new AppError('اجازه تغییر این بخش را ندارید',403);
    const byId=new Map(expected.map(r=>[r.id,r]));
    for(const r of submitted){
      const other=byId.get(r.id);
      if(!other)throw new AppError('اجازه تغییر این پرونده را ندارید',403);
      for(const k of ['name','no','date','total','cust','unit','proj','note','owners','amt','phone','nid','birth']){
        if(!equal(r[k],other[k]))throw new AppError('اجازه ویرایش '+labels[key]+' را ندارید',403);
      }
    }
    data[key]=prior[key];
  }
  if(!hasPerm(user,'cont')||!(hasPerm(user,'write')||hasPerm(user,'cont_add')||hasPerm(user,'cont_edit')))data.cfg.drafts=prior.cfg.drafts;
  if(!hasPerm(user,'acct'))data.cfg.accounts=prior.cfg.accounts;
  for(const k of ['fine','days','autoLegal','legalDays'])data.cfg[k]=prior.cfg[k];
  return checkOperationLimits(user,prior,data);
}
export function changes(before,after,user,normalized=false){
  const events=[],prior=normalized?before:validateState(before);
  for(const [key,title] of Object.entries(labels)){
    const old=new Map(prior[key].map(r=>[r.id,r]));
    const add=(action,row,fields)=>events.push({actor:user.name,user:user.username,action:action+' '+title,target:row.no||row.name||row.id,details:fields.join('، ')});
    for(const row of after[key]){
      const prev=old.get(row.id);old.delete(row.id);
      if(!prev)add('ثبت',row,[]);
      else if(!equal(prev,row)){
        const fields=[...new Set([...Object.keys(prev),...Object.keys(row)])].filter(k=>!equal(prev[k],row[k]));
        const names={owners:'سهم مالکیت',total:'مبلغ کل',movements:'تراکنش عمومی',payPromises:'وعده پرداخت',inst:'جدول اقساط و واریزها',note:'یادداشت',units:'واحدهای پروژه',doc:'متن سند',ed:'ویرایش سند',log:'تاریخچه',pays:'پرداخت‌ها',cust:'مشتری',name:'نام',date:'تاریخ',unit:'واحد',proj:'پروژه',phone:'شماره تماس',nid:'کد ملی',stage:'مرحله فروش',title:'عنوان',start:'ساعت شروع',end:'ساعت پایان',place:'محل',status:'وضعیت',host:'میزبان',whoName:'طرف ملاقات',result:'نتیجه'};
        const describe=k=>{
          if(k==='total'||k==='stage'||k==='date')return (names[k]||k)+' '+String(prev[k]??'—')+' ← '+String(row[k]??'—');
          if(k==='owners')return 'سهم مالکیت '+(row.owners||[{customer:row.cust,share:6000}]).map(o=>(after.customers.find(c=>c.id===o.customer)?.name||o.customer)+' '+o.share/1000+' دانگ').join('، ');
          return names[k]||k;
        };
        add('ویرایش',row,fields.map(describe));
      }
    }
    for(const r of old.values())add('حذف',r,[]);
  }
  for(const k of ['accounts','drafts','fine','days'])if(!equal(prior.cfg[k],after.cfg[k]))events.push({actor:user.name,user:user.username,action:'ویرایش تنظیمات',target:k});
  return events;
}
