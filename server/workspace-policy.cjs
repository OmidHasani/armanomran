// Shared by the HTTP API, the workspace and the user editor.
const operationGroups = {
  'سرنخ‌ها': {lead_create:'ثبت سرنخ',lead_profile:'ویرایش مشخصات',lead_stage:'تغییر مرحله و ثبت بازدید',lead_follow:'ثبت سابقه پیگیری',lead_convert:'اتصال به مشتری',lead_remove:'حذف سرنخ'},
  'قرار ملاقات‌ها': {meet_create:'ثبت قرار ملاقات',meet_edit:'ویرایش قرار ملاقات',meet_status:'تغییر وضعیت و نتیجه',meet_remove:'حذف قرار ملاقات'},
  'ارجاعات': {case_create:'ایجاد ارجاع',case_follow:'ثبت پیگیری',case_status:'تغییر وضعیت',case_transfer:'انتقال به واحد دیگر',case_assign:'تعیین مسئول',case_remove:'حذف ارجاع'},
  'قرارداد و رزرو': {contract_remove:'حذف قرارداد',schedule_remove:'حذف اقساط، سال و دوره از جدول پرداخت',contract_number:'تغییر شماره قرارداد',contract_terms:'ویرایش اطلاعات تکمیلی سند',reserve_create:'ثبت رزرو',reserve_remove:'حذف رزرو',reserve_terms:'ویرایش اطلاعات تکمیلی رزرو'},
  'مشتریان و پروژه‌ها': {customer_create:'ثبت مشتری',customer_remove:'حذف مشتری',customer_identity:'ویرایش احراز هویت',customer_notes:'ویرایش یادداشت مشتری',project_create:'ثبت پروژه',project_remove:'حذف پروژه',unit_change:'تغییر فهرست و مشخصات واحدها'},
  'حسابداری': {party_change:'تغییر طرف حساب',ledger_change:'تغییر اسناد مالی',check_change:'تغییر چک‌ها',account_change:'تغییر حساب‌های بانکی'},
  'مدارک': {file_upload:'بارگذاری مدرک',file_remove:'حذف مدرک'}
};
const actionParent={cont_add:'cont',cont_edit:'cont',cust_write:'cust',lead_write:'lead',proj_write:'proj',res_write:'res',meet_write:'meet',inbox_all:'inbox',work_delete:'inbox'};
function permittedOperation(user,key){
  return !!user && (user.role==='admin'||![key,actionParent[key]].some(k=>k&&user.blocked?.includes(k)));
}
function effectiveAccess(user){
 const set=new Set([...(user.perms||[]),...(user.$locals?.unitPerms||[]).filter(k=>k!=='admin')]);
 const admin=user.role==='admin', has=k=>admin||set.has(k)&&permittedOperation(user,k);
 const visible=k=>has(k)||Object.keys(actionParent).some(a=>actionParent[a]===k&&a!=='work_delete'&&a!=='inbox_all'&&has(a))||(k==='meet'&&has('write'));
 const action=k=>{
   if(admin)return true;
   if(!permittedOperation(user,k))return false;
   if(k==='pay_add'||k==='pay_edit')return (has(k)||has('write'))&&(visible('cont')||visible('res'));
   if(k==='meet_write')return has(k)||has('write');
   return has(k)||(k!=='work_delete'&&!!actionParent[k]&&has('write')&&has(actionParent[k]));
 };
 return {has,visible,action};
}
function caseDestinations(c){
  if(Array.isArray(c?.destinations)&&c.destinations.length)return c.destinations;
  return [{unitId:c?.currentUnitId,assignedTo:c?.assignedTo,audience:c?.audience}];
}
function referralParticipant(c,id,units=[]){
  if(!id)return false;
  const route=(c.timeline||[]).find(e=>['create','transfer','assign'].includes(e.type));
  const last=(c.timeline||[]).find(e=>e.type==='follow')||(c.follows||[])[0];
  const destHit=caseDestinations(c).some(d=>d.assignedTo===id||(d.audience?.includes(id)&&units.includes(d.unitId)));
  return destHit || c.assignedTo===id || (c.audience?.includes(id)&&units.includes(c.currentUnitId)) ||
    c.referredById===id || route?.byId===id || last?.byId===id;
}
if(typeof module!=='undefined')module.exports={effectiveAccess,operationGroups,permittedOperation,referralParticipant,caseDestinations};
