// Shared by the HTTP API, the workspace and the user editor.
const operationGroups = {
  'سرنخ‌ها': {lead_create:'ثبت سرنخ',lead_profile:'ویرایش مشخصات',lead_stage:'تغییر مرحله و ثبت بازدید',lead_follow:'ثبت سابقه پیگیری',lead_convert:'اتصال به مشتری',lead_remove:'حذف سرنخ'},
  'ارجاعات': {case_create:'ایجاد ارجاع',case_follow:'ثبت پیگیری',case_status:'تغییر وضعیت',case_transfer:'انتقال به واحد دیگر',case_assign:'تعیین مسئول',case_remove:'حذف ارجاع'},
  'قرارداد و رزرو': {contract_remove:'حذف قرارداد',contract_number:'تغییر شماره قرارداد',contract_terms:'ویرایش اطلاعات تکمیلی سند',reserve_create:'ثبت رزرو',reserve_remove:'حذف رزرو',reserve_terms:'ویرایش اطلاعات تکمیلی رزرو'},
  'مشتریان و پروژه‌ها': {customer_create:'ثبت مشتری',customer_remove:'حذف مشتری',customer_identity:'ویرایش احراز هویت',customer_notes:'ویرایش یادداشت مشتری',project_create:'ثبت پروژه',project_remove:'حذف پروژه',unit_change:'تغییر فهرست و مشخصات واحدها'},
  'حسابداری': {party_change:'تغییر طرف حساب',ledger_change:'تغییر اسناد مالی',check_change:'تغییر چک‌ها',account_change:'تغییر حساب‌های بانکی'},
  'مدارک': {file_upload:'بارگذاری مدرک',file_remove:'حذف مدرک'}
};
function permittedOperation(user,key){
  return !!user && (user.role==='admin'||!(user.blocked||[]).includes(key));
}
function referralParticipant(c,id,units=[]){
  if(!id)return false;
  const route=(c.timeline||[]).find(e=>['create','transfer','assign'].includes(e.type));
  const last=(c.timeline||[]).find(e=>e.type==='follow')||(c.follows||[])[0];
  return c.assignedTo===id || (c.audience?.includes(id)&&units.includes(c.currentUnitId)) ||
    c.referredById===id || route?.byId===id || last?.byId===id;
}
if(typeof module!=='undefined')module.exports={operationGroups,permittedOperation,referralParticipant};
