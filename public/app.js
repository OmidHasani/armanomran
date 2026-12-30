const COMPANY='هلدینگ آرمان', PENALTY_TO='آقای مجید اسحاقی (کدملی ۲۱۳۷۶۶۹۸۱۱)';
const TYPES={
 sale:{name:'فروش قطعی',a:'فروشنده',b:'خریدار',pr:'ثمن معامله',dur:'مدت قرارداد',end:''},
 lease:{name:'اجاره به شرط تملیک',a:'موجر',b:'مستاجر',pr:'مال‌الاجاره',dur:'مدت اجاره',end:'پس از تسویه کامل مال‌الاجاره و ایفای تعهدات، مالکیت واحد به مستاجر منتقل و سند رسمی به نام وی تنظیم می‌شود.'},
 partner:{name:'مشارکت در ساخت',a:'شرکت سازنده',b:'سرمایه‌گذار',pr:'مبلغ مشارکت',dur:'مدت تحویل',end:'پس از اتمام ساخت و تسویه کامل مبلغ قرارداد، واحد به سرمایه‌گذار تحویل و سند منتقل می‌شود.'},
 invest:{name:'سرمایه‌گذاری در ساخت',a:'شرکت سازنده',b:'سرمایه‌گذار',pr:'',dur:'',end:'',full:1}
};
const typeName=t=>(TYPES[t]&&TYPES[t].name)||'—';
const fullC=(c,cu,p,u,t)=>{const L=[['ماده ۱ – طرفین قرارداد',`شرکت سازنده: ${COMPANY} (اطلاعات ثبتی و نشانی: ........................). سرمایه‌گذار: ${esc(cu.name)} فرزند ${esc(cu.father||'—')} کد ملی ${F(cu.nid)} شماره شناسنامه ${F(cu.bc||'—')} همراه ${F(cu.phone)} نشانی: ${esc(cu.addr||'—')}.`],
['ماده ۲ – موضوع قرارداد','تعهد سرمایه‌گذار به پرداخت مبلغ مقرر و تعهد شرکت سازنده به انجام عملیات ساخت‌وساز و واگذاری یک واحد آپارتمان مسکونی به سرمایه‌گذار، مطابق شرایط و مشخصات این قرارداد.'],
['ماده ۳ – محل پروژه',`پروژه ${esc(p.name)} به نشانی ${esc(p.addr)}.`],
['ماده ۴ – مدت قرارداد',`مدت قرارداد ${F(c.dur)} ماه از تاریخ انعقاد (${F(c.date)}) است. تأخیر ناشی از قوه قهریه، موانع اداری و قانونی یا عدم پرداخت به‌موقع اقساط، موجب تمدید این مدت می‌شود و مستوجب جریمه شرکت نیست.`],
['ماده ۵ – مشخصات واحد',`واحد مسکونی شماره <b>${esc(u.no)}</b> طبقه ${esc(u.floor||'—')} با متراژ تقریبی ${F(u.area)} متر مربع به همراه سهم مشاعات و پارکینگ. انتخاب پارکینگ و انباری اختصاصی با شرکت سازنده است. متراژ نهایی پس از پایان کار طبق نقشه اجرایی تعیین می‌شود. مشخصات فنی و مصالح طبق فهرست پیوست و استانداردهای موجود است و جایگزینی مصالح مشابه با تشخیص سازنده بلامانع است.`],
['ماده ۶ – مبلغ قرارداد و نحوه پرداخت',`مبلغ کل قرارداد <b>${TW(c.total)}</b> است که از این مبلغ <b>${TW(payParts(c).down)}</b> پیش‌پرداخت، <b>${TW(payParts(c).inst)}</b> اقساط، و <b>${TW(payParts(c).cash)}</b> تسویه نقدی/الباقی می‌باشد و به حساب اعلام‌شده شرکت واریز می‌شود. ${installmentClauses(c).map(esc).join('<br>')} تاریخ و زمان ثبت واریز در سامانه بانکی ملاک است. تأخیر در پرداخت هر قسط بیش از ........ روز، شرکت را مجاز به فسخ قرارداد می‌کند و پس از کسر ........ درصد مبلغ قرارداد و هزینه‌های ایجادشده، مابقی مبالغ پرداختی مسترد می‌شود.`],
['ماده ۷ – تحویل واحد','پس از پایان عملیات ساخت و تسویه کامل مبلغ قرارداد، شرکت سازنده واحد را با تنظیم صورتجلسه تحویل به سرمایه‌گذار تحویل می‌دهد. سرمایه‌گذار پس از تحویل، ادعایی بابت متراژ، مشاعات، مصالح یا شکل ظاهری واحد نخواهد داشت.'],
['ماده ۸ – انتقال سند','پس از تشکیل پرونده مالکیت و اخذ مجوزهای لازم، شرکت سازنده مکلف است سند رسمی واحد را به نام سرمایه‌گذار منتقل نماید. هزینه‌های نقل‌وانتقال، حق ثبت، تمبر، عوارض و مالیات انتقال بر عهده سرمایه‌گذار است.'],
['ماده ۹ – شروط ضمن عقد','۹-۱) انشعابات آب، برق، گاز و فاضلاب و هزینه اخذ آن‌ها و شارژ مشاعات بر عهده سرمایه‌گذار است.<br>۹-۲) تغییر در نقشه یا مصالح به درخواست سرمایه‌گذار، منوط به موافقت کتبی شرکت و پرداخت مابه‌التفاوت است.<br>۹-۳) ابلاغ‌ها و اخطارها به نشانی و شماره همراه مندرج در قرارداد (از جمله پیام‌رسان ایتا یا بله) ابلاغ قانونی تلقی می‌شود.<br>۹-۴) سرمایه‌گذار پیش از تسویه کامل، حق واگذاری قرارداد یا واحد به غیر را بدون رضایت کتبی شرکت ندارد.<br>۹-۵) در صورت اخذ تسهیلات بانکی با وثیقه واحد، هزینه‌های آن بر عهده سرمایه‌گذار است و مبلغ وام جزئی از مبلغ قرارداد محسوب می‌شود.<br>۹-۶) چک‌های مربوط به قرارداد در صورت ثبت در سامانه صیاد معتبر است و عدم ثبت آن موجب فسخ قرارداد می‌شود.<br>۹-۷) در صورت احراز مغایرت یا فساد در اسناد پرداخت، قرارداد فسخ می‌گردد و سرمایه‌گذار متعهد به پرداخت وجه التزام طبق فرم اعلام پرداخت است.<br>۹-۸) اختلافات ابتدا با مذاکره و در غیر این صورت از طریق داور مرضی‌الطرفین حل‌وفصل می‌شود و رأی داور لازم‌الاجراست.'],
['ماده ۱۰ – نسخ',`این قرارداد در ۹ ماده و دو نسخه با اعتبار یکسان تنظیم و پس از مطالعه کامل امضا شد. ${esc(c.note||'')}`]];
 return L.map(([h,b])=>`<p><b>${h}:</b> ${b}</p>`).join('')};
const UST={free:'آزاد',res:'رزرو',sold:'فروخته'};
let S={projects:[],customers:[],contracts:[],reservations:[],leads:[],appointments:[],parties:[],ledger:[],checks:[],cfg:{},me:'',pn:1000,cn:1000,rn:1000,_v:0},V={n:'dash'},Q='';
let ME={name:'',username:'',role:'',perms:[],unitIds:[]},USERS=[],ORG_UNITS=[],DIR_USERS=[],LEGAL=[],LEGAL_STATS={},WORK=[],WORK_STATS={},LEGAL_OPTS={caseStatus:[],caseKinds:[],followActions:[],followSubjects:[],followResults:[],perms:[],roles:{}},LEAD_DRAFT={},LEAD_FOCUS=null,UNIT_EDIT=null,UNIT_DUP_HINT=null,UNIT_FILTER='all',INST_EDIT=null,INST_FOCUS_ID=null,MOVEMENT_FOCUS=false,SIDE_COST_FOCUS=false,syncText='',saveTimer=null,saveBusy=false,saveQueued=false,saveDirty=false;
const nowH=()=>{const d=new Date();return[d.getHours(),d.getMinutes(),d.getSeconds()].map(n=>String(n).padStart(2,'0')).join(':')};
const nowHM=()=>nowH().slice(0,5);
function normTime(s){
  const raw=N(String(s||'')).trim();
  const m=raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if(!m)return '';
  const h=+m[1],mi=+m[2];
  if(h>23||mi>59)return '';
  return String(h).padStart(2,'0')+':'+String(mi).padStart(2,'0');
}
const fmtDT=(date,time)=>{
  if(!date&&!time)return '—';
  const d=date?F(date):'';
  const t=time?F(normTime(time)||time):'';
  return t?`${d} — ${t}`:d||'—';
};
const actor=()=>ME.name||S.me||ME.username||'—';
let LEAD_DND={id:null,from:null,dirty:false};
const can=k=>ME.role==='admin'||(ME.perms||[]).includes(k)&&permittedOperation(ME,k);
const op=k=>permittedOperation(ME,k);
const canRemoveSchedule=()=>canAct('cont_edit')&&op('schedule_remove');
const canAct=k=>effectiveAccess(ME).action(k);
const dashKind=()=>ME.dash||(ME.role==='legal'?'legal':'manage');
const roleLabel=r=>({admin:'مدیر',staff:'کارشناس فروش',legal:'واحد حقوقی'}[r]||r);
const $=s=>document.querySelector(s),uid=()=>(Math.random().toString(36).slice(2)+'0000000').slice(0,7);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const F=s=>String(s).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const N=s=>String(s).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,٬،]/g,'').replace(/٫/g,'.');
const nm=s=>String(s||'').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/\s+/g,'').toLowerCase();
const num=s=>+N(s)||0;
const money=n=>F(Math.round(Number(n)||0).toLocaleString('en')).replace(/,/g,'٬');
const T=n=>money(n)+' تومان';
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0),toast=t=>{const e=$('#toast');clearTimeout(e.hideTimer);e.textContent=t;e.style.display='block';e.hideTimer=setTimeout(()=>e.style.display='none',4800)};
const U1=['','یک','دو','سه','چهار','پنج','شش','هفت','هشت','نه','ده','یازده','دوازده','سیزده','چهارده','پانزده','شانزده','هفده','هجده','نوزده'],T1=['','','بیست','سی','چهل','پنجاه','شصت','هفتاد','هشتاد','نود'],H1=['','صد','دویست','سیصد','چهارصد','پانصد','ششصد','هفتصد','هشتصد','نهصد'],B1=['','هزار','میلیون','میلیارد','تریلیون','کوادریلیون'];
function w3(n){const p=[];if(n>=100)p.push(H1[~~(n/100)]);n%=100;if(n>=20){p.push(T1[~~(n/10)]);if(n%10)p.push(U1[n%10])}else if(n)p.push(U1[n]);return p.join(' و ')}
function words(n){n=Math.round(n);if(!Number.isFinite(n))return '';if(n<0)return 'منفی '+words(-n);if(!n)return 'صفر';const g=[];let i=0;while(n){const r=n%1000;if(r)g.unshift(w3(r)+(B1[i]?' '+B1[i]:''));n=Math.floor(n/1000);i++}return g.join(' و ')}
const TW=n=>words(n)+' تومان';
const moneyWordsHint=n=>{const v=Math.round(Number(n)||0);return v?words(v)+' تومان':''};
function ensureMoneyWords(input){
  if(!input||input.dataset.wordsBound)return;
  input.dataset.wordsBound='1';
  const host=input.closest('.aff')||input;
  const scope=host.parentElement;
  let hint=scope?.querySelector(':scope > .money-words');
  if(!hint){hint=document.createElement('small');hint.className='money-words';hint.setAttribute('aria-live','polite');host.insertAdjacentElement('afterend',hint)}
  const sync=()=>{hint.textContent=moneyWordsHint(num(input.value))};
  input.addEventListener('input',sync);sync();
}
const DLG_IC={
  doc:'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  bld:'M4 21V5l8-2v18M12 9h8v12M8 8h.01M8 12h.01M8 16h.01',
  usr:'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  bk:'M6 3h12v18l-6-4-6 4z',
  ok:'M5 12.5l4.5 4.5L19 7.5',
  wr:'M12 3l10 18H2zM12 10v4M12 17.5h.01',
  tr:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
  lk:'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4',
  x:'M6 6l12 12M18 6L6 18',
  cal:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  inf:'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8h.01'
};
const dlgSvg=(d,s=22)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
function dlgIconKey(title='',init={}){
  if(init._icon)return init._icon;
  const t=String(title);
  if(/رمز|ورود|سیستم|دسترسی/.test(t))return 'lk';
  if(/پروژه|واحد/.test(t))return 'bld';
  if(/مشتری|سرنخ|تماس|یادداشت|پیگیری/.test(t))return 'usr';
  if(/رزرو|رزرونامه/.test(t))return 'bk';
  if(/حذف|لغو/.test(t))return 'tr';
  return 'doc';
}
const dlgNote=l=>({t:'note',l});
const dlgSection=l=>({t:'section',l});
/** تفکیک مبلغ قرارداد: پیش‌پرداخت / اقساط / نقدی */
function payParts(c){
  const rows=c.inst||[],total=num(c.total);
  const deposits=rows.filter(isDepositInst),down=sum(deposits,i=>i.amt);
  const cash=sum(rows.filter(isCashInst),i=>i.amt);
  const instRows=rows.filter(isScheduleYearRow),scheduled=sum(instRows,i=>i.amt);
  const general=allocatedMovementSum(c,'in');
  return {down,cash,general,inst:Math.max(0,total-down-cash-general),instRows,scheduled,total,
    gap:total-down-cash-general-scheduled,downReceived:sum(deposits,collected)};

}
function financialSummary(total,rows){
  return `<section class="financial-summary"><header><span>قیمت کل واحد</span><strong>${T(total)}</strong></header><dl>${rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${value==null?'تعیین نشده':T(value)}</dd></div>`).join('')}</dl></section>`;
}
function payPlanHtml(c){
  const p=payParts(c);
  return financialSummary(p.total,[['پیش‌پرداخت توافقی',p.down],['تسویه نقدی',p.cash],...(p.general?[['مبالغ ثبت‌شده عمومی',p.general]]:[]),['جمع اقساط',p.scheduled]])+
    `<div class="plan-status"><span>وصول پیش‌پرداخت <b>${T(p.downReceived)}</b></span><span>مانده پیش‌پرداخت <b>${T(Math.max(0,p.down-p.downReceived))}</b></span></div>`;

}
function scheduleGapHtml(c){
  const plan=payParts(c);
  if(!plan.gap)return '';
  const eligible=plan.instRows.some(regular);
  const label=plan.gap>0?'کسری جمع اقساط نسبت به مبلغ قرارداد':'مبلغ مازاد در برنامه پرداخت';
  const edit=canAct('cont_edit');
  const balance=edit&&eligible?`<button type="button" onclick="balanceSchedule('${c.id}')">تنظیم اقساط باز</button>`:'';
  const cash=edit&&plan.gap>0?`<button type="button" class="btn-soft" onclick="addCashRemainder('${c.id}',true)">تبدیل مانده به تسویه نقدی</button>`:'';
  return `<div class="schedule-gap"><span>${label} <b>${T(Math.abs(plan.gap))}</b></span>${balance||cash?`<span class="schedule-gap-actions">${balance}${cash}</span>`:''}</div>`;
}
async function balanceSchedule(id){
  if(!canAct('cont_edit'))return;
  const c=S.contracts.find(c=>c.id===id);
  if(!c)return;
  const plan=payParts(c),rows=plan.instRows.filter(regular);
  const previous=sum(rows,i=>i.amt),target=previous+plan.gap;
  if(!rows.length||target<rows.length)return toast('سهم اقساط برای پوشش ردیف‌های دارای واریز کافی نیست. توافق پرداخت را بررسی کنید.');
  const amounts=distributeToman(target,rows);
  if(amounts.some(n=>n<1))return toast('مبلغ یک یا چند قسط به صفر می‌رسد. برنامه را دستی بررسی کنید.');
  const ok=await confirmUI({title:'تنظیم اقساط باز',body:`<p>جمع ${F(rows.length)} قسط بدون واریز از <b>${T(previous)}</b> به <b>${T(target)}</b> می‌رسد. مبلغ هر قسط به نسبت مبلغ فعلی آن تنظیم می‌شود. تاریخ‌ها و واریزهای قبلی حفظ می‌شوند.</p>`});
  if(!ok)return;
  rows.forEach((row,index)=>row.amt=amounts[index]);
  delete c.installBudget;
  if(c.ed){delete c.ed.c;delete c.ed.sched}
  render();await persistOk('برنامه اقساط ذخیره شد');
}
function payBreakdownPanelHtml(opts){
  opts=opts||{};
  const edit=!!opts.edit;
  return `<div class="pay-break" id="payBreak">
    <div class="pay-break-h">توافق پرداخت</div>
    
    <div class="pay-break-total">
      <span>قیمت تمام‌شده واحد</span>
      <strong data-pp-total>۰</strong><em>تومان</em>
      
    </div>
    ${edit?`<label class="w" style="margin:0">مبلغ کل قرارداد (تومان)<input name="total" inputmode="numeric" class="fa-num"></label>`:''}
    <fieldset class="pay-fields"><legend>پیش‌پرداخت</legend><div class="grid">
      <label>مبلغ (تومان، اختیاری)<input name="down" inputmode="numeric" class="fa-num" placeholder="۰"></label>
      ${edit||opts.existing||opts.reservation||!canAct('pay_add')?'':`<details class="w initial-receipt"><summary>ثبت واریز هم‌زمان (اختیاری)</summary><div class="grid">
      <div class="w" data-check-picker></div><label>مبلغ این واریز<input name="initialAmount" inputmode="numeric" placeholder="۰"></label>
      <label>تاریخ واریز<input name="ddate" readonly></label><label>شماره پیگیری<input name="downRef"></label>
      <label>حساب دریافت وجه<select name="initialBank">${bankOptions('')}</select></label></div></details>`}
      </div></fieldset><fieldset class="pay-fields"><legend>تسویه نقدی</legend><div class="grid"><label>مبلغ (تومان، اختیاری)<input name="cash" inputmode="numeric" class="fa-num" placeholder="۰"></label>
      <label>سررسید تسویه نقدی<input name="cashDate" readonly style="cursor:pointer" placeholder="انتخاب از تقویم"></label>
      </div></fieldset><fieldset class="pay-fields"><legend>اقساط</legend><div class="grid"><label>مبلغ اقساط این برنامه (اختیاری)<input name="installBudget" inputmode="numeric" placeholder="مانده پس از پیش‌پرداخت و نقدی"></label><label>تعداد اقساط (اختیاری)<input name="count" inputmode="numeric" class="fa-num" placeholder="۰"></label>
      <label>تاریخ اولین قسط<input name="first" readonly style="cursor:pointer" placeholder="انتخاب از تقویم"></label>
      <label>فاصله اقساط (ماه)<input name="step" inputmode="numeric" class="fa-num" placeholder="۱"></label>
    </div></fieldset>
    <p class="fd" style="margin:0" data-pp-line></p>
    <p class="pay-plan-err" data-pp-err hidden></p>
  </div>`;
}
function syncPayPlan(m){
  if(!m)return null;
  const total=num(m.querySelector('[name=total]')?.value)||num(m.querySelector('#cprice [data-final]')?.textContent)||0;
  const down=num(m.querySelector('[name=down]')?.value);
  const cash=num(m.querySelector('[name=cash]')?.value);
  const budget=m.querySelector('[name=installBudget]');
  const scheduled=num(m.querySelector('[name=count]')?.value)>0;
  const general=num(m.dataset.generalReceived);
  const inst=budget?.value?num(budget.value):scheduled?Math.max(0,total-down-cash-general):num(m.dataset.paidInstallments);
  const box=m.querySelector('#payBreak')||m.querySelector('#payPlanBox');
  if(box){
    const set=(sel,v)=>{const el=box.querySelector(sel);if(el)el.textContent=money(v)};
    set('[data-pp-total]',total);set('[data-pp-down]',down);set('[data-pp-inst]',inst);set('[data-pp-cash]',cash);
    const w=box.querySelector('[data-pp-words]');
    if(w)w.textContent=total?words(total)+' تومان':'';
    const line=box.querySelector('[data-pp-line]');
    if(line)line.textContent=total?'سهم کل اقساط: '+T(Math.max(0,total-down-cash-general))+(scheduled?'':' · زمان‌بندی را می‌توانید بعداً تکمیل کنید.'):'';
    const err=box.querySelector('[data-pp-err]');
    const overflow=down+cash+general+inst>total&&total>0;
    if(err){err.hidden=!overflow;err.textContent=overflow?'جمع مبالغ از قیمت تمام‌شده بیشتر است.':''}
  }
  const cashDate=m.querySelector('[name=cashDate]')?.closest('label');
  if(cashDate)cashDate.hidden=!(cash>0);
  const firstLab=m.querySelector('[name=first]')?.closest('label');
  const stepLab=m.querySelector('[name=step]')?.closest('label');
  const n=Math.max(0,parseInt(N(m.querySelector('[name=count]')?.value||'0'),10)||0);
  if(firstLab)firstLab.hidden=n<1;
  if(stepLab)stepLab.hidden=n<1;
  return{total,down,cash,inst,n};
}
function autoModeOf(c){
  if(c?.autoMode==='all'||c?.autoMode==='year'||c?.autoMode==='off')return c.autoMode;
  return c?.auto===false?'off':'all';
}
function setAutoMode(id,mode){
  const c=S.contracts.find(x=>x.id==id);if(!c)return;
  const next=autoModeOf(c)===mode?'off':mode;
  c.autoMode=next;delete c.auto;save();render();
  toast(next==='all'?'مانده کلی فعال شد':next==='year'?'مانده سالانه فعال شد':'محاسبه مانده خاموش شد');
}
// تاریخ شمسی
function j2g(jy,jm,jd){jy+=1595;let days=-355668+365*jy+~~(jy/33)*8+~~((jy%33+3)/4)+jd+(jm<7?(jm-1)*31:(jm-7)*30+186),gy=400*~~(days/146097);days%=146097;if(days>36524){gy+=100*~~(--days/36524);days%=36524;if(days>=365)days++}gy+=4*~~(days/1461);days%=1461;if(days>365){gy+=~~((days-1)/365);days=(days-1)%365}let gd=days+1,sa=[0,31,(gy%4==0&&gy%100!=0)||gy%400==0?29:28,31,30,31,30,31,31,30,31,30,31],gm;for(gm=0;gm<13;gm++){if(gd<=sa[gm])break;gd-=sa[gm]}return[gy,gm,gd]}
const pj=s=>N(s).replace(/-/g,'/').split('/').map(Number);
const fj=(y,m,d)=>y+'/'+String(m).padStart(2,'0')+'/'+String(d).padStart(2,'0');
function todayJ(dt){const p=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric'}).formatToParts(dt||new Date()),g=t=>p.find(x=>x.type==t).value;return fj(+g('year'),+g('month'),+g('day'))}
const toDate=s=>{const[a,b,c]=j2g(...pj(s));return new Date(a,b-1,c)};
const addD=(s,k)=>{const d=toDate(s);d.setDate(d.getDate()+k);return todayJ(d)};
const diff=s=>s?Math.round((toDate(s)-toDate(todayJ()))/864e5):Infinity;
function normJ(s){const[y,m,d]=pj(s||'');return y>1300&&y<1600&&m>=1&&m<=12&&d>=1&&Number.isInteger(y)&&Number.isInteger(m)&&Number.isInteger(d)&&d<=mlen(y,m)?fj(y,m,d):''}
function addM(s,k){let[y,m,d]=pj(s);m+=k;y+=~~((m-1)/12);m=(m-1)%12+1;return fj(y,m,Math.min(d,mlen(y,m)))}
function addY(s,k){let[y,m,d]=pj(s);y+=+k||0;return fj(y,m,Math.min(d,mlen(y,m)))}
/** قسط عادی داخل سال‌بندی (پیش‌پرداخت و الباقی جدا هستند) */
function isScheduleYearRow(i){
  if(!i)return false;
  if(i.kind==='deposit'||i.kind==='lump')return false;
  if(/پیش.پرداخت|قرض.الحسنه/.test(i.title||''))return false;
  if(typeof isLumpInst==='function'?isLumpInst(i):/الباقی|نقدی|یکجا|تسویه\s*نهایی/.test(i.title||''))return false;
  return true;
}
function isAutoInstTitle(title){
  const t=String(title||'').trim();
  return !t||/^قسط\s*[0-9۰-۹]+$/.test(t);
}
function instSeqNo(title){
  const m=String(title||'').trim().match(/^قسط\s*([0-9۰-۹]+)$/);
  if(!m)return 0;
  const n=parseInt(N(m[1]),10);
  return n>=1?n:0;
}
function instYearKeyFromAnchor(anchor,date){
  const a=normJ(anchor),d=normJ(date);
  if(!a||!d)return '';
  if(d<a)return 'early';
  let n=1;while(d>=addY(a,n))n++;return String(n);
}
function scheduleAnchorOf(c){
  const first=(c.inst||[]).filter(isScheduleYearRow).map(i=>normJ(i.date)).filter(Boolean).sort()[0];
  return first||'';
}
function instYearOf(c,i){
  if(!isScheduleYearRow(i))return '';
  if(!/^(early|[1-9]\d{0,2})$/.test(String(i.year)))alignInstSchedule(c);
  return String(i.year);
}
// Year buckets follow the contract anniversary by due date — not a 12-row counter.
// Same-day / parallel installments therefore stay in the same year.
function alignInstSchedule(c){
  if(!Array.isArray(c?.inst))return false;
  let dirty=false;
  const rows=c.inst.filter(isScheduleYearRow);
  const dates=rows.map(i=>normJ(i.date)).filter(Boolean).sort();
  const first=dates[0]||'';
  // Keep an earlier anniversary when older years were deleted; never pull the anchor forward.
  if(!c.scheduleAnchor&&first){c.scheduleAnchor=first;dirty=true}
  else if(c.scheduleAnchor&&!first){delete c.scheduleAnchor;dirty=true}
  else if(c.scheduleAnchor&&first&&normJ(first)<normJ(c.scheduleAnchor)){c.scheduleAnchor=first;dirty=true}
  const anchor=c.scheduleAnchor||first;
  for(const row of rows){
    const d=normJ(row.date);if(!d)continue;
    const next=instYearKeyFromAnchor(anchor||d,d)||'1';
    if(String(row.year)!==String(next)){row.year=String(next);dirty=true}
  }
  const maxY=Math.max(1,...rows.map(i=>Number(i.year)||0).filter(n=>n>=1));
  for(const row of rows){
    if(normJ(row.date))continue;
    const next=/^[1-9]\d{0,2}$/.test(String(row.year))?String(row.year):String(maxY);
    if(String(row.year)!==next){row.year=next;dirty=true}
  }
  const ordered=[...rows].sort((a,b)=>
    (Number(a.year==='early'?0:a.year)||0)-(Number(b.year==='early'?0:b.year)||0)||
    (normJ(a.date)||'9999').localeCompare(normJ(b.date)||'9999')||
    (Number(b.amt)||0)-(Number(a.amt)||0)||
    (instSeqNo(a.title)||Infinity)-(instSeqNo(b.title)||Infinity)||
    String(a.id||'').localeCompare(String(b.id||'')));
  ordered.forEach((row,index)=>{
    if(isAutoInstTitle(row.title)&&instSeqNo(row.title)!==index+1){
      row.title='قسط '+F(index+1);dirty=true;
    }
  });
  return dirty;
}
/** سال مناسب برای قسط یک دوره هم‌پوشان: سال تقویمی برنامه بر اساس سررسید */
function yearForPeriodDate(c,date){
  const d=normJ(date);
  if(!d)return '1';
  const anchor=scheduleAnchorOf(c)||d;
  const y=instYearKeyFromAnchor(anchor,d);
  return y&&y!=='early'?y:'1';
}
function stampInstYears(c){return alignInstSchedule(c)}
function instYearParts(c,key){
  const n=Number(key),dates=c.inst.filter(i=>isScheduleYearRow(i)&&instYearOf(c,i)===String(key))
    .map(i=>normJ(i.date)).filter(Boolean).sort();
  return {n,title:'سال '+F(n),from:dates[0]||'',to:dates.at(-1)||''};
}
function instYearLabel(c,key){
  const p=instYearParts(c,key);
  return p.from?p.title+' — از '+F(p.from)+' تا '+F(p.to):p.title;
}
// ذخیره‌سازی روی سرور
function setSync(t){syncText=t||'';const e=$('#sync');if(e)e.textContent=syncText}
function nextSeq(key){S[key]=Math.max(1000,S[key]||0)+1;return S[key]}
function trailNo(v){const m=String(N(v||'')).match(/(\d+)\s*$/);return m?+m[1]:0}
/** شماره رزرونامه: ماه+روز / سال + حرف یکتا — مثال تاریخ ۰۲/۰۵/۱۴۰۵ → ۵۲ / ۱۴۰۵ ب */
function nextReserveNo(dateStr){
  const j=normJ(dateStr)||todayJ();
  const[y,m,d]=pj(j);
  const md=String(m)+String(d);
  const letters='ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی';
  const re=new RegExp('^\\s*'+md+'\\s*/\\s*'+y+'\\s*(.+)\\s*$');
  const taken=new Set();
  (S.reservations||[]).forEach(r=>{
    const raw=N(String(r.no||'')).replace(/ي/g,'ی').replace(/ك/g,'ک').trim();
    const hit=raw.match(re);
    if(hit)taken.add(hit[1].replace(/\s+/g,''));
  });
  const pool=[...letters].filter(ch=>!taken.has(ch));
  let mark=pool.length?pool[Math.floor(Math.random()*pool.length)]:'';
  if(!mark){
    for(const a of letters){for(const b of letters){const pair=a+b;if(!taken.has(pair)){mark=pair;break}}if(mark)break}
    if(!mark)mark=letters[0]+String((Date.now()%90)+10);
  }
  return `${F(md)} / ${F(y)} ${mark}`;
}
function bumpCounters(){
  S.cn=Math.max(1000,S.cn||0,...S.contracts.map(c=>trailNo(c.no)));
  S.rn=Math.max(1000,S.rn||0,...S.reservations.map(r=>trailNo(r.no)));
  let pn=Math.max(1000,S.pn||0);
  S.reservations.forEach(r=>(r.pays||[]).forEach(p=>{pn=Math.max(pn,trailNo(p.id))}));
  S.pn=pn;
}
function repairLinks(){
  const sold=new Set(S.contracts.map(c=>c.proj+'|'+c.unit));
  const held=new Set(S.reservations.filter(r=>r.st==='active'||r.st==='cancelling').map(r=>r.proj+'|'+r.unit));
  S.projects.forEach(p=>(p.units||[]).forEach(u=>{
    const k=p.id+'|'+u.id;
    if(!can('admin')&&((u.st==='sold'&&!can('cont'))||(u.st==='res'&&!can('res'))))return;
    if(sold.has(k)&&held.has(k))return;
    u.st=sold.has(k)?'sold':held.has(k)?'res':'free';
  }));
}
function applyState(data,version){
  const d=data||{};
  S={
    projects:Array.isArray(d.projects)?d.projects:[],
    customers:Array.isArray(d.customers)?d.customers:[],
    contracts:Array.isArray(d.contracts)?d.contracts:[],
    reservations:Array.isArray(d.reservations)?d.reservations:[],
    leads:Array.isArray(d.leads)?d.leads:[],
    appointments:Array.isArray(d.appointments)?d.appointments:[],
    parties:Array.isArray(d.parties)?d.parties:[],
    ledger:Array.isArray(d.ledger)?d.ledger:[],
    settlementLinks:d.settlementLinks,settlementChecks:d.settlementChecks,checkUses:d.checkUses,paymentChecks:d.paymentChecks,accountingMovements:d.accountingMovements,
    checks:Array.isArray(d.checks)?d.checks:[],
    cfg:d.cfg&&typeof d.cfg==='object'?d.cfg:{},
    me:d.me||'',
    pn:+d.pn||1000,
    cn:+d.cn||1000,
    rn:+d.rn||1000,
    _v:version||0
  };
  S.projects.forEach(p=>{
    if(!Array.isArray(p.units))p.units=[];
    p.units.forEach(u=>{u.ppmRaw=num(u.ppmRaw);u.totalRaw=num(u.totalRaw);u.ppm=num(u.ppm);u.total=num(u.total);u.area=num(u.area)});
  });
  let stateDirty=false;
  S.contracts.forEach(c=>{
    if(!Array.isArray(c.inst)){c.inst=[];return}
    const kept=c.inst.filter(i=>!isEmptyDraftInst(i));
    if(kept.length!==c.inst.length){c.inst=kept;stateDirty=true}
    if(stampInstYears(c))stateDirty=true;
  });
  S.reservations.forEach(r=>{if(!Array.isArray(r.pays))r.pays=[];if(!Array.isArray(r.log))r.log=[]});
  S.appointments.forEach(a=>{if(!Array.isArray(a.log))a.log=[]});
  if(!S.me&&ME.name)S.me=ME.name;
  repairLinks();
  bumpCounters();
  // Reading a file must never write the generated presentation defaults back to the server.
}
let lastServerState,savedSnapshot, pendingWrite, retryCount=0, saveSequence=0;
function applyClientPatch(base,patch){
  const merged=structuredClone(base);
  for(const [key,value] of Object.entries(patch||{})){
    if(!value||!Array.isArray(value.put)){merged[key]=value;continue}
    const rows=new Map((merged[key]||[]).map(row=>[row.id,row]));
    for(const id of value.remove||[])rows.delete(id);
    for(const row of value.put)if(row&&row.id)rows.set(row.id,row);
    merged[key]=[...rows.values()];
  }
  return merged;
}
function overlaps(a,b){
  for(const [k,v] of Object.entries(a)){
    if(!Object.hasOwn(b,k)||['me','cn','rn','pn'].includes(k))continue;
    if(!Array.isArray(v?.put)||!Array.isArray(b[k]?.put))return true;
    const touched=new Set([...v.remove,...v.put.map(x=>x.id)]);
    if([...b[k].remove,...b[k].put.map(x=>x.id)].some(id=>touched.has(id)))return true;
  }
  return false;
}
async function rebaseWrite(sent){
  const res=await fetch('/api/state',{credentials:'same-origin'});
  if(res.status===401){showLogin();return null}
  const body=await res.json().catch(()=>({}));
  if(!res.ok||!body.data||!Number.isInteger(body.version))return null;
  const fresh=body.data;
  // Compare server values as supplied, before applying UI-only defaults.
  const baseline=lastServerState||savedSnapshot;
  if(!savedSnapshot)return {conflict:true};
  const patch=changedState(savedSnapshot,sent.next);
  const local=changedState(savedSnapshot,snapshot());
  if(overlaps(local,changedState(baseline,fresh)))return {conflict:true};
  // Keep the live view synchronized so the next save cannot undo unrelated updates.
  const combined=applyClientPatch(fresh,local);
  for(const [key,value] of Object.entries(combined)){
    if(Array.isArray(value)&&Array.isArray(S[key])&&Array.isArray(local[key]?.put)){
      const retained=new Map(local[key].put.map(row=>[row.id,S[key].find(x=>x.id===row.id)]));
      S[key]=value.map(row=>retained.get(row.id)||row);
    }else S[key]=value;
  }
  refreshSettlement();
  const merged=applyClientPatch(structuredClone(fresh),patch);
  savedSnapshot=structuredClone(fresh);lastServerState=structuredClone(fresh);
  S._v=body.version;
  const requestId=uid()+'-'+Date.now().toString(36)+'-'+uid();
  return {next:merged,sequence:sent.sequence,body:JSON.stringify({version:body.version,requestId,patch:changedState(fresh,merged)})};
}
function snapshot(){
  repairLinks();
  if(typeof syncAllPayPromises==='function')syncAllPayPromises();
  bumpCounters();
  const {settlementChecks,settlementLinks,checkUses,paymentChecks,accountingMovements,_v,...data}=S;
  return JSON.parse(JSON.stringify(data));
}
function changedState(previous,next){
  const patch={};
  for(const [key,value] of Object.entries(next)){
    if(!Array.isArray(value)){
      if(JSON.stringify(previous[key])!==JSON.stringify(value))patch[key]=value;
      continue;
    }
    const old=new Map((previous[key]||[]).map(row=>[row.id,row]));
    const put=value.filter(row=>{
      const prior=old.get(row.id);
      old.delete(row.id);
      return !prior||JSON.stringify(prior)!==JSON.stringify(row);
    });
    if(put.length||old.size)patch[key]={put,remove:[...old.keys()]};
  }
  return patch;
}
function save(){
  if(!canSaveData()){toast('اجازه ثبت و ویرایش ندارید');return}
  saveSequence++;saveDirty=true;
  saveQueued=true;
  setSync('در حال ذخیره…');
  clearTimeout(saveTimer);
  saveTimer=setTimeout(()=>flushSave(),80);
}
const saveWaiters=[];
async function saveNow(){
  if(!canSaveData()){toast('اجازه ثبت و ویرایش ندارید');return false}
  saveSequence++;saveDirty=true;saveQueued=true;
  clearTimeout(saveTimer);
  const completed=new Promise(resolve=>saveWaiters.push(resolve));
  flushSave();
  return completed;
}
async function persistOk(okMsg,failMsg){
  const ok=await saveNow();
  if(ok){if(okMsg)toast(okMsg);return true}
  if(failMsg||$('#toast').style.display!=='block')toast(failMsg||'ذخیره در پایگاه داده انجام نشد. تغییرات هنوز روی صفحه است.');
  return false;
}
async function flushSave(){
  if(saveBusy||!saveQueued)return;
  if(!canSaveData()){saveQueued=false;saveDirty=false;saveWaiters.splice(0).forEach(f=>f(false));setSync('فقط مشاهده');return}
  saveQueued=false;
  saveBusy=true;
  const batch=saveWaiters.splice(0);
  let acknowledged=false,delayRetry=false,retryDelay=null;
  try{
    if(!pendingWrite){
      const next=snapshot(),version=S._v||0;
      const requestId=uid()+'-'+Date.now().toString(36)+'-'+uid();
      const payload=savedSnapshot?{patch:changedState(savedSnapshot,next)}:{data:next};
      pendingWrite={next,sequence:saveSequence,body:JSON.stringify({version,requestId,...payload})};
    }
    const sent=pendingWrite;
    const res=await fetch('/api/state',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:sent.body});
    const body=await res.json().catch(()=>({}));
    if(res.status<500 && res.status!==429)pendingWrite=null;
    if(res.status===401){saveQueued=false;showLogin();return}
    if(res.status===409){
      const conflict=Number.isInteger(body.version);
      const busy=/در حال تغییر/.test(body.message||'');
      if((conflict||busy)&&retryCount<6){
        let nextWrite=sent;
        if(conflict){try{const rebased=await rebaseWrite(sent);if(rebased?.conflict){
          saveDirty=true;saveQueued=false;setSync('تداخل ویرایش');
          toast('همین پرونده هم‌زمان تغییر کرده است. تغییرات شما ذخیره نشد. پیش از بارگذاری مجدد، ویرایش خود را کپی کنید.');
          return;
        }if(rebased)nextWrite=rebased}catch(e){console.error(e)}}
        pendingWrite=nextWrite;
        saveDirty=true;saveQueued=true;delayRetry=true;retryDelay=conflict?80:350;
        setSync('در حال ذخیره…');
        return;
      }
      saveDirty=true;saveQueued=busy||conflict;
      setSync('ذخیره نشد');
      if(busy||conflict){
        if(retryCount===6)toast('ذخیره در این لحظه تأیید نشد. سامانه دوباره تلاش می‌کند.');
        delayRetry=true;retryDelay=2000;pendingWrite=sent;
      }else toast(body.message||'ذخیره انجام نشد');
      return;
    }
    if(!res.ok){
      if(res.status<500&&res.status!==429){saveDirty=true;saveQueued=false;setSync('ذخیره نشد');toast(body.message||'داده‌ها را بررسی کنید');return}
      saveDirty=true;
      saveQueued=true;
      setSync('ذخیره نشد');
      if(!retryCount)toast(body.message||'ذخیره نشد');
      delayRetry=true;
      return;
    }
    if(!Number.isInteger(body.version)){pendingWrite=sent;throw Error('پاسخ ذخیره نامعتبر است')}
    lastServerState=applyClientPatch(lastServerState||sent.next,JSON.parse(sent.body).patch);
    savedSnapshot=sent.next;
    S._v=body.version;
    if(body.pn)S.pn=Math.max(S.pn||0,body.pn);
    if(body.cn)S.cn=Math.max(S.cn||0,body.cn);
    if(body.rn)S.rn=Math.max(S.rn||0,body.rn);
    retryCount=0;acknowledged=true;
    if(typeof CONTRACT_AUDIT==='object')for(const id of Object.keys(CONTRACT_AUDIT))delete CONTRACT_AUDIT[id];
    if(sent.sequence!==saveSequence){
      saveQueued=true;saveWaiters.unshift(...batch.splice(0));
    }
    saveDirty=saveQueued;
    setSync('ذخیره در پایگاه داده');
  }catch(e){
    saveDirty=true;
    saveQueued=true;
    delayRetry=true;
    if(!pendingWrite){
      delayRetry=false;saveQueued=false;setSync('ذخیره نشد');
      toast('آماده‌سازی اطلاعات برای ذخیره انجام نشد.');console.error(e);
    }else{
      setSync('در انتظار تأیید سرور');
      if(!retryCount)toast('پاسخ ذخیره دریافت نشد. سامانه دوباره بررسی می‌کند.');
    }
  }finally{
    saveBusy=false;
    if(delayRetry){
      saveWaiters.unshift(...batch);saveQueued=true;
      clearTimeout(saveTimer);
      const wait=retryDelay==null?Math.min(30000,1000*2**Math.min(retryCount,5)):retryDelay;
      retryCount++;
      saveTimer=setTimeout(flushSave,wait);
    }
    else{
      batch.forEach(resolve=>resolve(acknowledged));
      if(!acknowledged)saveWaiters.splice(0).forEach(resolve=>resolve(false));
    }
  }
  if(saveQueued&&!delayRetry)flushSave();
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&(saveDirty||saveQueued))flushSave()});
window.addEventListener('beforeunload',e=>{
  if(!saveDirty&&!saveQueued&&!saveBusy)return;
  // Do not race the pending transaction on unload.
  e.preventDefault();
  e.returnValue='';
});
function showLogin(msg){
  WORK=[];LEGAL=[];INBOX_READY=false;LEGAL_READY=false;
  document.getElementById('referral-live')?.classList.remove('visible');
  document.querySelector('dialog.follow-reminder')?.close();
  $('#boot').hidden=true;$('#shell').hidden=true;$('#login').hidden=false;
  const err=$('#loginErr');
  if(msg){err.hidden=false;err.textContent=msg}else err.hidden=true;
  const input=document.querySelector('#loginForm [name=username]');
  if(input)input.focus();
}
function showShell(){$('#boot').hidden=true;$('#login').hidden=true;$('#shell').hidden=false}
// مدل
const proj=id=>S.projects.find(p=>p.id==id),cust=id=>S.customers.find(c=>c.id==id)||{name:'—'};
const custLabel=c=>{const name=String(c?.name||'—').trim()||'—',nick=String(c?.nick||'').trim();return nick?`${name} (${nick})`:name};
const custLabelHtml=c=>{const name=esc(String(c?.name||'—').trim()||'—'),nick=String(c?.nick||'').trim();return nick?`${name} <span class="cu-nick">(${esc(nick)})</span>`:name};
const unitOf=(pid,id)=>(proj(pid)||{units:[]}).units.find(u=>u.id==id)||{no:'—',area:0};
const setSt=(pid,id,v)=>{const u=unitOf(pid,id);if(u.id)u.st=v};
const paidSum=c=>sum(c.inst||[],collected)+movementSum(c,'in');
const lateSum=c=>sum(c.inst||[],i=>i.parts?sum(i.parts.filter(paymentSettlement.settled),p=>p.fee||0):Number(i.lateFee)||0);
const unitTxt=(pid,id)=>`${(proj(pid)||{}).name||'—'} – واحد ${unitOf(pid,id).no||'بدون شماره'}`;
const daysBetween=(a,b)=>{if(!a||!b||!normJ(a)||!normJ(b))return 0;return Math.round((toDate(normJ(b))-toDate(normJ(a)))/864e5)};
const instLatePct=(c,i)=>{if(i&&i.latePctDaily!=null&&i.latePctDaily!=='')return Number(i.latePctDaily)||0;return Number(c&&c.latePctDaily)||0};
const calcLateFee=(amt,pct,days)=>{const d=Math.max(0,Number(days)||0),p=Number(pct)||0;if(!d||!p||!amt)return 0;return Math.round(Number(amt)*(p/100)*d)};
const clearLateFields=i=>{i.lateDays=0;i.lateCalc=0;i.lateFee=0;i.lateNote=''};
/** پیش‌نویس‌های منسوخ «ردیف جدید» / «قسط جدید» بدون مبلغ و واریز — هنگام بارگذاری پاک می‌شوند */
function isEmptyDraftInst(i){
  return !!i&&(i.title==='قسط جدید'||i.title==='ردیف جدید')&&!(Number(i.amt)>0)&&!i.paid&&!(i.parts||[]).length&&i.kind!=='deposit'&&i.kind!=='lump';
}
const lateDocLine=i=>{
  const days=Number(i.lateDays)||0,calc=Number(i.lateCalc)||0,fee=Number(i.lateFee)||0,pct=i._latePctUsed!=null?i._latePctUsed:null;
  if(!days&&!fee&&!calc)return '';
  const parts=[`تأخیر ${F(days)} روز`];
  if(pct!=null)parts.push(`نرخ ${F(pct)}٪ روزانه`);
  parts.push(`محاسبه سیستم ${money(calc)} تومان`);
  parts.push(fee===calc?`اعمال‌شده ${money(fee)} تومان`:`اعمال‌شده ${money(fee)} تومان (تعدیل دستی)`);
  if(i.lateNote)parts.push(i.lateNote);
  return parts.join(' — ');
};
const empty=t=>`<div class=empty>${t}</div>`,tbl=(h,r)=>`<div class=wrap><table><thead><tr>${h.map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${r}</tbody></table></div>`;
function remember(){try{sessionStorage.setItem('armanView',JSON.stringify(V))}catch(e){}}
const NAV_STACK=[];
let NAV_HOLD=false,NAV_BOUND=false;
function cloneNav(){try{return{v:JSON.parse(JSON.stringify(V||{n:'dash'})),q:Q||''}}catch(e){return{v:{n:(V&&V.n)||'dash',id:V&&V.id},q:Q||''}}}
function rememberNav(){try{sessionStorage.setItem('armanNav',JSON.stringify(NAV_STACK))}catch(e){}}
function loadNavStack(){NAV_STACK.length=0;try{const raw=sessionStorage.getItem('armanNav');const arr=raw?JSON.parse(raw):[];if(Array.isArray(arr))arr.forEach(x=>{if(x&&x.v&&x.v.n)NAV_STACK.push(x)})}catch(e){}}
function sameNav(a,b){try{return JSON.stringify(a)===JSON.stringify(b)}catch(e){return false}}
function histPayload(){const snap=cloneNav();return{crm:1,n:NAV_STACK.length,v:snap.v,q:snap.q}}
function syncNav(){try{history.replaceState(histPayload(),'',location.href)}catch(e){}}
function commitNav(){if(NAV_HOLD)return;try{history.pushState(histPayload(),'',location.href)}catch(e){}}
function pushNav(){
  if(NAV_HOLD)return;
  const snap=cloneNav();
  if(NAV_STACK.length&&sameNav(NAV_STACK[NAV_STACK.length-1],snap))return;
  NAV_STACK.push(snap);
  if(NAV_STACK.length>60)NAV_STACK.shift();
  rememberNav();
}
function afterViewChange(){
  const n=V.n;
  if(n==='dash'){loadReferralSources();if(dashKind()==='legal'||can('legal'))loadLegal()}
  if(n==='admin'){loadUsers();loadOrgUnits()}
  if(n==='legal'||n==='ld')loadLegal();
  if(n==='inbox'||n==='wd'||n==='dash'&&canInbox())loadInbox();
  if(n==='meet'||n==='mv')loadDirectory().catch(()=>{});
}
function applyNav(snap){
  const hold=NAV_HOLD;
  NAV_HOLD=true;
  V=JSON.parse(JSON.stringify(snap.v||{n:'dash'}));
  Q=snap.q||'';
  remember();
  afterViewChange();
  render();
  scrollTo(0,0);
  NAV_HOLD=hold;
}
function applyHist(st){
  if(!st||!st.v||!recordAlive(st.v))return false;
  applyNav({v:st.v,q:st.q||''});
  return true;
}
function recordAlive(v){
  if(!v||!v.n)return false;
  if(v.n==='cd')return S.contracts.some(c=>c.id===v.id);
  if(v.n==='rd')return S.reservations.some(r=>r.id===v.id);
  if(v.n==='cv')return S.customers.some(c=>c.id===v.id);
  if(v.n==='pd')return S.projects.some(p=>p.id===v.id);
  if(v.n==='lv')return S.leads.some(l=>l.id===v.id);
  if(v.n==='mv')return (S.appointments||[]).some(a=>a.id===v.id);
  if(v.n==='ad')return (S.parties||[]).some(p=>p.id===v.id);
  if(v.n==='doc'){
    if(v.k==='res')return S.reservations.some(r=>r.id===v.id);
    if(v.k==='acct'||v.k==='checks')return true;
    return S.contracts.some(c=>c.id===v.id);
  }
  return true;
}
function parentView(){
  if(V.n==='doc'){
    if(V.k==='res')return{n:'rd',id:V.id};
    if(V.k==='acct'||V.k==='checks')return(V.id&&V.id!=='all')?{n:'ad',id:V.id}:{n:'acct'};
    return{n:'cd',id:V.id};
  }
  const inbox=typeof canInbox==='function'&&canInbox();
  const map={cd:'cont',rd:'res',cv:'cust',pd:'proj',ld:inbox?'inbox':'dash',lv:'lead',mv:'meet',ad:'acct',wd:'inbox',bd:'brief',legal:inbox?'inbox':'dash'};
  return{n:map[V.n]||((typeof firstNav==='function'&&firstNav()[0]&&firstNav()[0][0])||'dash')};
}
function restoreNav(){
  while(NAV_STACK.length){
    const prev=NAV_STACK.pop();
    rememberNav();
    if(recordAlive(prev.v)){applyNav(prev);return true}
  }
  return false;
}
function restoreTo(n){
  let snap=null;
  while(NAV_STACK.length>n){
    const prev=NAV_STACK.pop();
    if(recordAlive(prev.v))snap=prev;
  }
  rememberNav();
  if(snap){applyNav(snap);return true}
  return false;
}
function goBack(){
  if(document.querySelector('.sheet.on'))return;
  if($('#modal.on')){closeM();return}
  if(V.n==='cd'&&V.sub){
    const prev=NAV_STACK[NAV_STACK.length-1];
    if(!(prev&&prev.v&&prev.v.n==='cd'&&prev.v.id===V.id&&!prev.v.sub)){
      V.sub='';remember();render();syncNav();return;
    }
  }
  if(NAV_STACK.length){
    const useHist=history.state&&history.state.crm&&history.state.n>0;
    if(useHist)NAV_HOLD=true;
    if(restoreNav()){
      if(useHist)history.back();
      else{NAV_HOLD=false;syncNav()}
      return;
    }
    NAV_HOLD=false;
  }
  const fb=parentView();
  NAV_HOLD=true;
  go(fb.n,fb.id);
  NAV_HOLD=false;
  syncNav();
}
function onNavPop(e){
  if(NAV_HOLD){NAV_HOLD=false;return}
  if(document.querySelector('.sheet.on')){commitNav();return}
  if($('#modal.on')){closeM();commitNav();return}
  const st=e&&e.state;
  if(st&&st.crm&&typeof st.n==='number'){
    if(st.n<NAV_STACK.length){if(restoreTo(st.n))return}
    if(st.n>NAV_STACK.length&&st.v&&recordAlive(st.v)){
      NAV_STACK.push(cloneNav());
      rememberNav();
      applyNav({v:st.v,q:st.q||''});
      return;
    }
  }
  if(V.n==='cd'&&V.sub){
    const prev=NAV_STACK[NAV_STACK.length-1];
    if(prev&&prev.v&&prev.v.n==='cd'&&prev.v.id===V.id&&!prev.v.sub){restoreNav();return}
    V.sub='';remember();render();syncNav();
    return;
  }
  restoreNav();
}
function bindNavHistory(){
  if(NAV_BOUND)return;
  NAV_BOUND=true;
  loadNavStack();
  syncNav();
  window.addEventListener('popstate',onNavPop);
}
function go(n,id){setMenu(false);pushNav();if(id&&['cd','rd','cv','ad','ld','wd','mv'].includes(n))api('/api/view-event',{method:'POST',body:JSON.stringify({view:n,id})}).catch(()=>{});V={n,id};Q='';if(n!=='pd'){UNIT_EDIT=null;UNIT_DUP_HINT=null;UNIT_FILTER='all';if(typeof PDD_WIZ!=='undefined')PDD_WIZ=null}else{V.view='map';V.blk='all';V.unitSel=null;V.unitQ='';V.pddFlash=[];V.pddWiz=false;V.pddDraftBlocks=[];V.pddReturnBlock=null;window.returnDeal=null}if(n!=='cd'){INST_EDIT=null;INST_FOCUS_ID=null;MOVEMENT_FOCUS=false;SIDE_COST_FOCUS=false}else{V.tab='sch';V.sub='';V.openRow=null;V.openMv=null;V.openYears=[];V.openSettled=[];V.openMore=[];V.instOpen=false;V.genOpen=false;V._cddInit=null}remember();afterViewChange();render();scrollTo(0,0);commitNav()}
const canSaveData=()=>can('admin')||can('acct')||can('write')||['cont_add','cont_edit','pay_add','pay_edit','cust_write','proj_write','res_write','lead_write','meet_write'].some(canAct);
const isUnitHead=()=>!!ME.isUnitHead||(ME.headOfUnitIds||[]).length>0||ORG_UNITS.some(u=>u.headId&&u.headId===ME.id);
const canInbox=()=>op('inbox')&&(can('inbox')||can('legal')||can('admin')||(ME.unitIds||[]).length>0||isUnitHead());
const canInboxAll=()=>can('admin')||can('inbox_all');
const canRoute=()=>op('inbox')&&(can('write')||can('admin')||can('legal')||can('inbox')||isUnitHead());
const canRefer=()=>op('case_create')&&canRoute();
function edKey(){return V.k==='rc'&&V.i?('rc_'+V.i):V.k}
function openRc(cid,iid){pushNav();V={n:'doc',id:cid,k:'rc',i:iid};remember();render();scrollTo(0,0);commitNav()}
function firstNav(){const labels={sales:'میز کار فروش',manage:'میز کار',legal:'میز کار حقوقی',contracts:'میز کار قراردادها'};const all=[['dash',labels[dashKind()]||'میز کار'],['lead','سرنخ‌ها و قیف فروش'],['meet','قرار ملاقات‌ها'],['proj','پروژه‌ها و واحدها'],['cust','مشتریان'],['cont','قراردادها'],['res','رزرونامه‌ها'],['acct','حسابداری'],['inbox','صندوق ارجاعات'],['brief','گزارش‌نویسی'],['rep','گزارش‌ها و پشتیبان']];const see=k=>k==='dash'?op('dash')&&(can('dash')||can('legal')||canInbox()):k==='inbox'?canInbox():k==='cont'?can('cont')||canAct('cont_add')||canAct('cont_edit'):k==='cust'?can('cust')||canAct('cust_write'):k==='proj'?can('proj')||canAct('proj_write'):k==='res'?can('res')||canAct('res_write'):k==='lead'?can('lead')||canAct('lead_write'):k==='meet'?(typeof canMeet==='function'?canMeet():can('meet')||canAct('meet_write')||can('write')):can(k);return all.filter(([k])=>see(k))}
function syncImpersonationBanner(){
  let bar=document.getElementById('impersonateBar');
  if(!ME.impersonating){bar?.remove();document.body.classList.remove('impersonating');return}
  document.body.classList.add('impersonating');
  if(!bar){
    bar=document.createElement('div');
    bar.id='impersonateBar';
    bar.className='impersonate-bar noprint';
    bar.setAttribute('role','status');
    document.body.prepend(bar);
  }
  const adminName=ME.impersonator?.name||'مدیر سیستم';
  bar.innerHTML=`<span>در حال مشاهده پرتال <b>${esc(ME.name||ME.username||'کاربر')}</b> به‌جای ${esc(adminName)}</span><button type="button" class="sm" id="stopImpersonateBtn">بازگشت به حساب مدیر</button>`;
  bar.querySelector('#stopImpersonateBtn').onclick=stopImpersonate;
}
async function stopImpersonate(){
  try{
    await api('/api/auth/stop-impersonate',{method:'POST',body:'{}'});
    location.assign('/admin');
  }catch(e){if(e.message!=='auth')toast(e.message)}
}
function render(){refreshSettlement();syncImpersonationBanner();document.querySelector('#main').dataset.view=V.n;const nav=firstNav(),act={cv:'cust',rep:'rep',rd:'res',pd:'proj',cd:'cont',ld:canInbox()?'inbox':'dash',legal:canInbox()?'inbox':'dash',wd:'inbox',lv:'lead',mv:'meet',ad:'acct',admin:'admin',bd:'brief',doc:V.k=='res'?'res':(V.k=='acct'||V.k=='checks')?'acct':'cont'}[V.n]||V.n;
 if(!nav.length){if(can('admin')&&!ME.impersonating){location.assign('/admin');return}$('#nav').innerHTML='';$('#main').innerHTML=empty('هیچ بخشی برای این حساب فعال نیست.');$('#sidefoot').innerHTML=`${ME.impersonating?`<button type=button class=sm onclick="stopImpersonate()">بازگشت به مدیر</button>`:''}<button onclick="logout()">خروج</button>`;return}
 if(!nav.some(([k])=>k===act)&&!(V.n==='admin'&&can('admin'))){V={n:nav[0]?nav[0][0]:'dash'};remember()}
 $('#nav').innerHTML=workspaceNav(nav,act);
 const foot=$('#sidefoot');
 if(foot)foot.innerHTML=`<div class=who>${esc(ME.name||ME.username||'')}<small style="display:block;color:var(--mut);font-weight:400">${esc(roleLabel(ME.role))}${ME.impersonating?' · مشاهده توسط مدیر':''}</small></div><div class=sidebtns>${ME.impersonating?`<button type=button class="sm pri" onclick="stopImpersonate()">بازگشت به مدیر</button>`:''}${can('admin')&&!ME.impersonating?`<a class=sm href="/admin" style="display:inline-flex;align-items:center;text-decoration:none">مدیریت</a>`:''}<button type=button class=sm onclick="openAppearance()">ظاهر</button>${ME.impersonating?'':`<button type=button class=sm onclick="chPass()">تغییر رمز</button>`}<button type=button class=sm onclick="logout()">خروج</button></div><div id=sync class=sync></div>`;
 const views={dash,lead:leadBoard,meet:typeof meetV==='function'?meetV:()=>empty('ماژول قرار ملاقات بارگذاری نشده'),mv:typeof meetDetail==='function'?meetDetail:()=>empty('ماژول قرار ملاقات بارگذاری نشده'),proj:projV,pd,cust:custV,cont,cd,res,rd,doc,rep:repV,cv:cuV,admin:()=>{location.href='/admin';return empty('در حال انتقال به پنل مدیریت…')},legal:legalV,ld:legalDetail,inbox:inboxV,wd:workDetail,lv:leadDetail,brief:typeof briefV==='function'?briefV:()=>empty('گزارش‌نویسی بارگذاری نشده'),bd:typeof briefDetail==='function'?briefDetail:()=>empty('گزارش‌نویسی بارگذاری نشده'),acct:typeof acctV==='function'?acctV:()=>empty('ماژول حسابداری بارگذاری نشده'),ad:typeof ad==='function'?ad:()=>empty('ماژول حسابداری بارگذاری نشده')};
 const view=views[V.n];
 $('#main').innerHTML=view?view():empty('به این بخش دسترسی ندارید');
 paintReferralBadges();if(V.n==='wd'||V.n==='ld')requestAnimationFrame(markDisplayedReferral);
 const operationButtons={
   editBank:'account_change',addParty:'party_change',editParty:'party_change',delParty:'party_change',syncAllCustomersAsParties:'party_change',
   quickPay:'ledger_change',addLedger:'ledger_change',editManualLedger:'ledger_change',delLedger:'ledger_change',
   quickCheck:'check_change',editCheck:'check_change',delCheck:'check_change',clearCheck:'check_change',changeCheckStatus:'check_change',
   delLead:'lead_remove',editL:'lead_profile',openLeadFollow:'lead_follow',markVisitDone:'lead_stage',addCu:'customer_create',delCu:'customer_remove',addN:'customer_notes',editCustomerNote:'customer_notes',addP:'project_create',delP:'project_remove',addL:'lead_create',delL:'lead_remove',delR:'reserve_remove',addU:'unit_change',delU:'unit_change',toCust:'lead_convert',editContractNumber:'contract_number',editLeaseDoc:'contract_terms',editInvestDoc:'contract_terms',editReserveDoc:'reserve_terms',addMeet:'meet_create',editMeet:'meet_edit',delMeet:'meet_remove',setMeetStatus:'meet_status'};
 for(const el of $('#main').querySelectorAll('button[onclick],input[onchange]')){
   const code=el.getAttribute('onclick')||el.getAttribute('onchange')||'';
   if(code.includes('setK(')&&!op('customer_identity'))el.disabled=true;
   if(code.includes('addR(')&&!code.includes('editId')&&!op('reserve_create'))el.remove();
   for(const match of code.matchAll(/([A-Za-z0-9_]+)\(/g)){const key=operationButtons[match[1]];if(key&&!op(key))el.remove()}
 }
 if(V.n=='doc'&&window.SourceForms?.mapped())SourceForms.mount();
 if(V.n=='doc'){const p=$('.paper'),o=docObj();if(p){const editable=V.k!=='acct'&&V.k!=='checks'&&(V.k==='res'?canAct('res_write'):canAct('cont_edit'));p.contentEditable=editable;const k=edKey();if(editable&&o&&o.ed&&o.ed[k])p.innerHTML=o.ed[k];
  if(p.classList.contains('legal')&&typeof fitLegalPages==='function'){requestAnimationFrame(()=>{fitLegalPages(p);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>fitLegalPages(p))})}}}
 if((V.n==='wd'||V.n==='ld'||V.n==='cd'||V.n==='cv'||V.n==='bd')&&typeof listFiles==='function'){
  requestAnimationFrame(()=>document.querySelectorAll('#main .file-fold[open]').forEach(el=>listFiles(el)));
 }
 if(V.n==='cust'&&typeof filterPeople==='function')filterPeople(typeof CUST_Q==='string'?CUST_Q:'');
 setSync(syncText)}
function cboxOptParts(label){
  const s=String(label||'');
  const i=s.indexOf(' – ');
  if(i<0)return{title:s,meta:''};
  return{title:s.slice(0,i),meta:s.slice(i+3)};
}
function cboxHtml(f){
  const opts=f.o||[];
  const items=opts.map(([val,label])=>{
    const {title,meta}=cboxOptParts(label);
    const needle=N(`${label} ${val}`).toLowerCase();
    return `<li role=option class=cbox-opt tabindex=-1 data-v="${esc(val)}" data-s="${esc(needle)}" data-label="${esc(label)}">
      <span class=cbox-opt-t>${esc(title||label)}</span>
      ${meta?`<span class=cbox-opt-m>${esc(meta)}</span>`:''}
    </li>`;
  }).join('');
  return `<div class=cbox data-cbox>
    <input type=hidden name=${f.k} value="">
    <button type=button class=cbox-trig aria-labelledby="field-${f.k} value-${f.k}" aria-haspopup=listbox aria-expanded=false>
      <span class=cbox-val id="value-${f.k}" data-ph=1>— انتخاب کنید —</span>
      <span class=cbox-chev aria-hidden=true></span>
    </button>
    <div class=cbox-panel hidden>
      <input type=search class=cbox-q aria-label="جستجو در گزینه‌ها" placeholder="جستجو در گزینه‌ها…" autocomplete=off>
      <ul class=cbox-list role=listbox>${items||'<li class="cbox-opt empty" aria-disabled=true>موردی ثبت نشده</li>'}</ul>
      <div class=cbox-empty hidden>نتیجه‌ای پیدا نشد</div>
    </div>
  </div>`;
}
function syncCbox(inp){
  const root=inp?.closest?.('[data-cbox]');if(!root)return;
  const val=String(inp.value||'');
  const opt=[...root.querySelectorAll('.cbox-opt[data-v]')].find(o=>o.dataset.v===val);
  const show=root.querySelector('.cbox-val');if(!show)return;
  if(opt){
    const {title,meta}=cboxOptParts(opt.dataset.label||opt.textContent);
    show.innerHTML=`<b>${esc(title)}</b>${meta?`<small>${esc(meta)}</small>`:''}`;
    show.removeAttribute('data-ph');
    root.querySelectorAll('.cbox-opt[aria-selected]').forEach(o=>o.removeAttribute('aria-selected'));
    opt.setAttribute('aria-selected','true');
  }else{
    show.textContent='— انتخاب کنید —';
    show.setAttribute('data-ph','1');
    root.querySelectorAll('.cbox-opt[aria-selected]').forEach(o=>o.removeAttribute('aria-selected'));
  }
}
function setCboxValue(root,val,fire){
  const inp=root.querySelector('input[type=hidden]');if(!inp)return;
  inp.value=val||'';
  syncCbox(inp);
  if(fire)inp.dispatchEvent(new Event('change',{bubbles:true}));
}
function filterCbox(root,q){
  const needle=N(q||'').toLowerCase().trim();
  let n=0,first=null;
  root.querySelectorAll('.cbox-opt[data-v]').forEach(o=>{
    const show=!needle||(o.dataset.s||'').includes(needle);
    o.hidden=!show;
    if(show){n++;if(!first)first=o}
  });
  const empty=root.querySelector('.cbox-empty');
  if(empty)empty.hidden=n>0;
  root.querySelectorAll('.cbox-opt.on').forEach(o=>o.classList.remove('on'));
  if(first)first.classList.add('on');
}
function closeCbox(root){
  if(!root)return;
  const panel=root.querySelector('.cbox-panel');
  const trig=root.querySelector('.cbox-trig');
  if(panel)panel.hidden=true;
  if(trig)trig.setAttribute('aria-expanded','false');
  root.classList.remove('open');
}
function openCbox(root){
  document.querySelectorAll('[data-cbox].open').forEach(r=>{if(r!==root)closeCbox(r)});
  const panel=root.querySelector('.cbox-panel');
  const trig=root.querySelector('.cbox-trig');
  const q=root.querySelector('.cbox-q');
  if(panel)panel.hidden=false;
  if(trig)trig.setAttribute('aria-expanded','true');
  root.classList.add('open');
  if(q){q.value='';filterCbox(root,'');setTimeout(()=>q.focus(),0)}
  const sel=root.querySelector('.cbox-opt[aria-selected="true"]');
  root.querySelectorAll('.cbox-opt.on').forEach(o=>o.classList.remove('on'));
  if(sel&&!sel.hidden){sel.classList.add('on');sel.scrollIntoView({block:'nearest'})}
}
function cboxMove(root,dir){
  const opts=[...root.querySelectorAll('.cbox-opt[data-v]:not([hidden])')];
  if(!opts.length)return;
  let i=opts.findIndex(o=>o.classList.contains('on'));
  if(i<0)i=opts.findIndex(o=>o.getAttribute('aria-selected')==='true');
  i=Math.max(0,Math.min(opts.length-1,(i<0?0:i)+dir));
  opts.forEach(o=>o.classList.remove('on'));
  opts[i].classList.add('on');
  opts[i].scrollIntoView({block:'nearest'});
}
function initCboxes(scope){
  const rootEl=scope||document;
  rootEl.querySelectorAll('[data-cbox]').forEach(root=>{
    if(root.dataset.ready)return;
    root.dataset.ready='1';
    const trig=root.querySelector('.cbox-trig');
    const panel=root.querySelector('.cbox-panel');
    const q=root.querySelector('.cbox-q');
    const list=root.querySelector('.cbox-list');
    syncCbox(root.querySelector('input[type=hidden]'));
    trig?.addEventListener('click',e=>{
      e.preventDefault();e.stopPropagation();
      root.classList.contains('open')?closeCbox(root):openCbox(root);
    });
    q?.addEventListener('input',()=>filterCbox(root,q.value));
    q?.addEventListener('keydown',e=>{
      if(e.key==='ArrowDown'){e.preventDefault();cboxMove(root,1)}
      else if(e.key==='ArrowUp'){e.preventDefault();cboxMove(root,-1)}
      else if(e.key==='Enter'){
        e.preventDefault();
        const on=root.querySelector('.cbox-opt.on:not([hidden])')||root.querySelector('.cbox-opt[data-v]:not([hidden])');
        if(on){setCboxValue(root,on.dataset.v,true);closeCbox(root);trig?.focus()}
      }else if(e.key==='Escape'){e.preventDefault();closeCbox(root);trig?.focus()}
    });
    list?.addEventListener('click',e=>{
      const opt=e.target.closest('.cbox-opt[data-v]');
      if(!opt)return;
      e.preventDefault();
      setCboxValue(root,opt.dataset.v,true);
      closeCbox(root);
      trig?.focus();
    });
    trig?.addEventListener('keydown',e=>{
      if(e.key==='ArrowDown'||e.key==='Enter'||e.key===' '){
        e.preventDefault();
        if(!root.classList.contains('open'))openCbox(root);
        else if(e.key==='ArrowDown')cboxMove(root,1);
      }else if(e.key==='Escape')closeCbox(root);
    });
  });
}
if(!window.__cboxDocBound){
  window.__cboxDocBound=1;
  document.addEventListener('click',e=>{
    document.querySelectorAll('[data-cbox].open').forEach(root=>{
      if(!root.contains(e.target))closeCbox(root);
    });
  });
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    document.querySelectorAll('[data-cbox].open').forEach(closeCbox);
  });
}
function form(title,fields,init,ok){const m=$('#modal');init=init||{};
 const requiredHint=f=>f.r?'<i class="rq" title="الزامی">*</i>':'';
 const fieldLabel=f=>{
  const raw=String(f.l||'').replace(/\s*\(تومان\)\s*$/,'');
  return `${esc(raw)}${requiredHint(f)}`;
 };
 const fieldHtml=(f)=>{
  if(f.t==='html')return f.html||'';
  if(f.t==='search')return cboxHtml(f);
  if(f.t==='check')return `<span>${esc(f.l||'')}</span><input type=checkbox name=${f.k} ${f.d?'checked':''}>`;
  if(f.t==='select')return `<select name=${f.k} ${f.ro?'disabled':''}>${(f.o||[]).map(o=>`<option value="${esc(o[0])}">${esc(o[1])}</option>`).join('')}</select>`;
  if(f.t==='area')return `<textarea name=${f.k} rows=3 ${f.ro?'readonly':''}></textarea>`;
  if(f.t==='money')return `<div class="aff"><input name=${f.k} inputmode=numeric placeholder="۰" autocomplete=off ${f.ro?'readonly':''}><span>تومان</span></div>`;
  if(f.j)return `<div class="aff d"><input name=${f.k} readonly placeholder="${esc(f.p||'انتخاب تاریخ')}" ${f.ro?'':''}>${dlgSvg(DLG_IC.cal,18)}</div>`;
  return `<input name=${f.k} ${f.t=='pass'?'type=password autocomplete=new-password':''} placeholder="${f.p||''}" ${f.ro?'readonly':''}>`;
 };
 const boxCls=['box','dlg-form',init._boxClass||''].filter(Boolean).join(' ');
 const saveLabel=init._okLabel||(/جدید|ثبت|افزودن|اعمال|بازسازی|تغییر/.test(String(title))?( /افزودن/.test(String(title))?'افزودن':/اعمال/.test(String(title))?'اعمال':/بازسازی/.test(String(title))?'بازسازی':/تغییر رمز/.test(String(title))?'تغییر رمز':/ثبت/.test(String(title))?'ثبت':'ثبت'):'ذخیره');
 const icon=dlgIconKey(title,init);
 const sub=init._sub?`<p class="dlg-sub">${esc(init._sub)}</p>`:'';
 m.innerHTML=`<div class="${boxCls}" role="dialog" aria-modal="true" aria-labelledby="dlgTitle"><header class="dlg-head"><div class="dlg-tile" aria-hidden="true">${dlgSvg(DLG_IC[icon]||DLG_IC.doc)}</div><div><h3 id="dlgTitle">${title}</h3>${sub}</div><button type="button" class="dlg-cl" aria-label="بستن" onclick="closeM()">${dlgSvg(DLG_IC.x,18)}</button></header><div class="grid dlg-grid">${fields.map(f=>{
  if(f.skipRender)return '';
  if(f.t==='section')return `<div class="dlg-sec">${esc(f.l||'')}</div>`;
  if(f.t==='note')return `<div class="dlg-note">${dlgSvg(DLG_IC.inf,18)}<span>${esc(f.l||'')}</span></div>`;
  if(f.t==='html')return `<div class="field w">${fieldHtml(f)}</div>`;
  if(f.t==='search')return `<div class="field w"><span class=fl id="field-${f.k}">${fieldLabel(f)}</span>${fieldHtml(f)}</div>`;
  if(f.t==='check')return `<label class="dlg-tg w">${fieldHtml(f)}</label>`;
  return `<label class="${f.w?'w':''}"><span class="fl">${fieldLabel(f)}</span>${fieldHtml(f)}</label>`;
 }).join('')}</div><div class="act dlg-act"><button type=button class=pri id=ok>${esc(saveLabel)}</button><button type=button id=cancel onclick="closeM()">${esc(init._cancelLabel||'انصراف')}</button></div></div>`;
 openM();const el=k=>m.querySelector(`[name=${k}]`),fm=v=>v===''||v==null?'':money(num(v));
 initCboxes(m);
 fields.forEach(f=>{
  if(f.t==='html'||f.t==='section'||f.t==='note'||!f.k)return;
  const e=el(f.k);if(!e)return;
  const v=init[f.k]??f.d??'';
  if(f.t==='check'){e.checked=!!v;if(f.on)e.onchange=()=>f.on(m,0);return}
  const faKey=/^(bc|area|storageArea|no|ref|acct|nid|phone|card|iban|number|branch|chequeNo|vcPhone|whoPhone|start|end|count|step|dur|day|latePctDaily|fine|need|amt)$/.test(f.k)||f.t==='fa'||f.j;
  e.value=f.t=='money'?fm(v):f.j?F(v||''):faKey?F(String(v??'')):v;
  if(f.t==='select'){e.value=String(v);if(!v&&e.selectedIndex<0)e.selectedIndex=0}if(f.t==='search')syncCbox(e);
  if(f.j){if(f.maxToday)e.dataset.maxToday='1';if(f.clearable)e.dataset.clearable='1';e.setAttribute('aria-haspopup','dialog');e.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();dpick(e)}};e.readOnly=true;e.style.cursor='pointer';e.placeholder=e.placeholder||'انتخاب تاریخ';e.onclick=ev=>{ev.preventDefault();dpick(e)}}
  if(f.t=='money'){e.classList.add('fa-num');e.oninput=()=>{e.value=e.value.trim()?fm(num(e.value)):'';ensureMoneyWords(e);if(f.on)f.on(m,0)};ensureMoneyWords(e)}
  else if(faKey&&e.tagName==='INPUT')bindFaDigits(e);
  if(f.ro&&e.tagName==='INPUT'){e.readOnly=true;e.classList.add('is-locked')}
  if(f.ro&&e.tagName==='SELECT')e.classList.add('is-locked');
  if(f.on&&f.t!=='money')e.onchange=()=>f.on(m,0);
 });
 // Hydrate all controls before running dependent totals and selectors.
 fields.forEach(f=>{if(f.on&&f.k&&el(f.k))f.on(m,1)});
 fields.forEach(f=>{
  if(f.t!=='area'||!f.k)return;
  const ta=el(f.k);if(ta)bindAutoGrow(ta,{min:72,max:360});
 });
 fields.forEach(f=>{
  if(!f.lockActor||!canEditActor())return;
  loadDirectory().then(()=>{
    const e=el(f.k);if(!e||e.tagName!=='SELECT'||!e.isConnected)return;
    const cur=e.value||actor();
    const opts=staffActorOptions();
    e.replaceChildren(...opts.map(([v,l])=>new Option(l,v)));
    e.value=opts.some(o=>o[0]===cur)?cur:actor();
  }).catch(()=>{});
 });
 m.querySelectorAll('input[inputmode=numeric],input[inputmode=decimal],input[inputmode=tel],input.fa-num').forEach(el=>{if(el.type!=='checkbox')bindFaDigits(el)});
 const initialText=new Map(fields.filter(f=>f.k&&el(f.k)).map(f=>[f.k,el(f.k).value]));
 const checks=fields.find(f=>f.bind)?.bind(m);
 $('#ok').onclick=async()=>{const v={};if(checks){try{v.paymentCheck=checks()}catch(e){toast(e.message);return}}for(const f of fields){
  if(f.t==='html'||f.t==='section'||f.t==='note'||f.skip||!f.k)continue;
  const e=el(f.k);if(!e)continue;
  if(f.t==='check'){v[f.k]=!!e.checked;continue}
  if(f.lockActor&&!canEditActor()){v[f.k]=init[f.k]??f.d??actor();continue}
  const x=e.value.trim();
  const unchangedText=!f.j&&f.t!=='select'&&f.t!=='search'&&typeof init[f.k]==='string'&&e.value===initialText.get(f.k);
  v[f.k]=f.t==='money'?num(x):unchangedText?init[f.k]:x;
  if(f.r&&!((f.k==='acct'||f.k==='accountId')&&v.paymentCheck)&&!v[f.k]&&v[f.k]!==0){const control=e.closest('[data-cbox]')?.querySelector('.cbox-trig')||e;control.focus();toast(f.req||('«'+f.l+'» را وارد کنید'));return}
  if(f.j&&v[f.k]){v[f.k]=normJ(x);if(f.maxToday&&v[f.k]>todayJ()){toast('تاریخ تولد نمی‌تواند در آینده باشد');return}if(!v[f.k]){toast('تاریخ «'+f.l+'» معتبر نیست (مثال: ۱۴۰۵/۰۸/۱۰)');return}}
 }
  const btn=$('#ok');btn.disabled=true;try{const result=await ok(v);if(result!==false&&btn.isConnected)closeM()}finally{btn.disabled=false}}}
const canEditActor=()=>ME.role==='admin';
function staffActorOptions(){
  const seen=new Set();
  const opts=[];
  const add=name=>{
    const n=String(name||'').trim();
    if(!n||seen.has(n))return;
    seen.add(n);opts.push([n,n]);
  };
  add(actor());
  for(const u of (DIR_USERS.length?DIR_USERS:USERS))add(u.name||u.username);
  return opts;
}
const actorField=(label='ثبت‌کننده')=>{
  const locked=!canEditActor();
  if(!locked&&!DIR_USERS.length)loadDirectory().catch(()=>{});
  return {k:'by',l:label,t:'select',r:1,d:actor(),w:1,o:staffActorOptions(),ro:locked,lockActor:true};
};
function lockShell(on){
  const shell=$('#shell');
  if(shell){if(on)shell.setAttribute('inert','');else if(!$('.sheet.on')&&!$('#modal.on'))shell.removeAttribute('inert')}
  document.body.classList.toggle('modal-open',!!(on||$('#modal.on')||$('.sheet.on')));
}
function addDialogClose(){/* بستن فقط با انصراف / Escape */}
/** Auto-expand textarea with typed content so the full note stays visible. */
function bindAutoGrow(el,opts){
  if(!el||el.tagName!=='TEXTAREA')return ()=>{};
  const min=Math.max(48,Number(opts?.min)||72);
  const max=Math.max(min,Number(opts?.max)||480);
  const fit=()=>{
    el.style.height='auto';
    const next=Math.min(max,Math.max(min,el.scrollHeight));
    el.style.height=next+'px';
    el.style.overflowY=el.scrollHeight>max?'auto':'hidden';
  };
  el.classList.add('grow-area');
  el.style.resize='none';
  el.style.overflowY='hidden';
  el.addEventListener('input',fit);
  requestAnimationFrame(fit);
  return fit;
}
const openM=()=>{
  const m=$('#modal');
  addDialogClose();
  m.classList.add('on');m.scrollTop=0;lockShell(true);
  if(!m.dataset.escBound){
    m.dataset.escBound='1';
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||!$('#modal.on')||$('.sheet.on'))return;
      e.preventDefault();
      const cancel=m.querySelector('#cancel,[data-cancel]');
      if(cancel)cancel.click();else closeM();
    });
  }
};
const closeM=()=>{if(window.returnDeal){const resume=window.returnDeal;window.returnDeal=null;resume();return}if(typeof PAY_PROMISE_COLLECT!=='undefined')PAY_PROMISE_COLLECT=null;const m=$('#modal');m.classList.remove('on');m.innerHTML='';lockShell(false)};
/** تأیید داخلی روی لایه جدا — مودال زیر را نگه می‌دارد و پس‌زمینه را بلر و قفل می‌کند */
function confirmUI({title,body='',items,rows,okLabel='تأیید',cancelLabel='انصراف',danger=false,warn=false}={}){
  return new Promise(resolve=>{
    document.querySelectorAll('.sheet').forEach(el=>el.remove());
    const layer=document.createElement('div');
    layer.className='sheet on';
    layer.setAttribute('role','alertdialog');
    layer.setAttribute('aria-modal','true');
    const tone=danger?'danger':warn?'warn':'ok';
    const ico=danger?DLG_IC.tr:warn?DLG_IC.wr:DLG_IC.ok;
    const list=(items||[]).filter(Boolean).map(t=>`<li>${esc(t)}</li>`).join('');
    const sum=(rows||[]).filter(Boolean).map(r=>`<div><span>${esc(r[0])}</span><b>${r[1]}</b></div>`).join('');
    layer.innerHTML=`<div class="sheet-panel sheet-${tone}" tabindex="-1">
      <div class="dlg-cf"><div class="dlg-ico" aria-hidden="true">${dlgSvg(ico,28)}</div><h3>${esc(title||'تأیید')}</h3>
      ${body?`<div class="confirm-body">${body}</div>`:''}
      ${sum?`<div class="dlg-sum">${sum}</div>`:''}
      ${list?`<ul class="dlg-al sheet-warns">${list}</ul>`:''}</div>
      <div class="dlg-cfa"><button type="button" class="${danger?'x dng':'pri'}" data-ok>${esc(okLabel)}</button><button type="button" data-cancel>${esc(cancelLabel)}</button></div>
    </div>`;
    document.body.appendChild(layer);
    $('#modal')?.classList.add('under-sheet');
    lockShell(true);
    let done=false;
    const onKey=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(false)}};
    const finish=ok=>{
      if(done)return;done=true;
      document.removeEventListener('keydown',onKey,true);
      layer.classList.add('out');
      const drop=()=>{if(!layer.isConnected)return;layer.remove();$('#modal')?.classList.remove('under-sheet');lockShell(!!$('#modal.on'));resolve(ok)};
      layer.addEventListener('animationend',drop,{once:true});
      setTimeout(drop,240);
    };
    addDialogClose(layer.firstElementChild,()=>finish(false));
    layer.querySelector('[data-cancel]').onclick=()=>finish(false);
    layer.querySelector('[data-ok]').onclick=()=>finish(true);
    layer.addEventListener('click',e=>{if(e.target===layer)finish(false)});
    document.addEventListener('keydown',onKey,true);
    layer.querySelector(warn||danger?'[data-cancel]':'[data-ok]').focus();
  });
}
function askConfirm({title,body,okLabel='تأیید و ذخیره',cancelLabel='انصراف',danger=false,warn=false,items,rows},onOk){
  const m=$('#modal');
  const previous=m.classList.contains('on')?[...m.childNodes]:[];
  const previousScroll=m.scrollTop;
  const tone=danger?'danger':warn?'warn':'ok';
  const ico=danger?DLG_IC.tr:warn?DLG_IC.wr:DLG_IC.ok;
  const list=(items||[]).filter(Boolean).map(t=>`<li>${esc(t)}</li>`).join('');
  const sum=(rows||[]).filter(Boolean).map(r=>`<div><span>${esc(r[0])}</span><b>${r[1]}</b></div>`).join('');
  m.innerHTML=`<div class="box confirm-box sheet-panel sheet-${tone}" role="alertdialog" aria-modal="true">
    <div class="dlg-cf"><div class="dlg-ico" aria-hidden="true">${dlgSvg(ico,28)}</div><h3>${esc(title||'تأیید')}</h3>
    ${body?`<div class="confirm-body">${body}</div>`:''}${sum?`<div class="dlg-sum">${sum}</div>`:''}${list?`<ul class="dlg-al sheet-warns">${list}</ul>`:''}</div>
    <div class="dlg-cfa"><button type=button class="${danger?'x dng':'pri'}" id=ok>${esc(okLabel)}</button><button type=button id=cancel>${esc(cancelLabel)}</button></div></div>`;
  openM();
  $('#cancel').onclick=()=>{if(!previous.length)return closeM();m.replaceChildren(...previous);m.querySelectorAll('#ok').forEach(btn=>btn.disabled=false);m.scrollTop=previousScroll};
  $('#ok').onclick=async()=>{
    const btn=$('#ok');btn.disabled=true;
    try{const r=await onOk();if(r!==false&&btn.isConnected)closeM()}finally{btn.disabled=false}
  };
}
const MN=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
function mlen(y,m){const a=m==12?[y+1,1]:[y,m+1];return Math.round((toDate(fj(a[0],a[1],1))-toDate(fj(y,m,1)))/864e5)}
function dpick(el,cb){
  document.getElementById('cal')?.remove();
  const sel=normJ(el.value),t=todayJ();
  const [maxYear,maxMonth]=el.dataset.maxToday?pj(t):[1599,12];
  let y,m;
  try{([y,m]=pj(sel||t))}catch(_){([y,m]=pj(t))}
  if(!(y>1300)||!(m>=1&&m<=12)||y>maxYear||y===maxYear&&m>maxMonth){([y,m]=pj(t))}
  const c=document.createElement('div');c.id='cal';c.setAttribute('role','dialog');c.setAttribute('aria-modal','true');
  document.body.appendChild(c);
  const draw=()=>{
    const first=(toDate(fj(y,m,1)).getDay()+1)%7,L=mlen(y,m);let cells='';
    for(let i=0;i<first;i++)cells+='<i></i>';
    for(let d=1;d<=L;d++){const s=fj(y,m,d);cells+=`<button type=button class="${s==sel?'s':''} ${s==t?'t':''}" data-d="${s}" ${el.dataset.maxToday&&s>t?'disabled':''}>${F(d)}</button>`}
    c.innerHTML=`<div class=cb><div class=ch><button type=button aria-label="ماه قبل" data-a=pm>‹</button><select aria-label="ماه" data-month>${MN.map((name,k)=>'<option value="'+(k+1)+'" '+(m===k+1?'selected':y===maxYear&&k+1>maxMonth?'disabled':'')+'>'+name+'</option>').join('')}</select><select aria-label="سال" data-year>${Array.from({length:maxYear-1300},(_,k)=>k+1301).map(n=>'<option value="'+n+'" '+(y===n?'selected':'')+'>'+F(n)+'</option>').join('')}</select><button type=button aria-label="ماه بعد" data-a=nm ${y===maxYear&&m===maxMonth?'disabled':''}>›</button></div><div class=cg>${['ش','ی','د','س','چ','پ','ج'].map(x=>`<u>${x}</u>`).join('')}${cells}</div><div class=cf><button type=button data-a=t>امروز</button>${el.dataset.clearable?'<button type=button data-a=clear>پاک کردن تاریخ</button>':''}<button type=button data-a=x>بستن</button></div></div>`;
    addDialogClose(c.firstElementChild,()=>{c.remove();el.focus()});
  };
  c.onchange=e=>{if(e.target.matches('[data-month]'))m=Number(e.target.value);if(e.target.matches('[data-year]'))y=Number(e.target.value);if(y===maxYear)m=Math.min(m,maxMonth);draw()};
  c.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();c.remove();el.focus()}});
  c.onclick=e=>{
    e.stopPropagation();
    const a=e.target.closest('[data-a]')?.dataset?.a,d=e.target.closest('[data-d]')?.dataset?.d;
    if(e.target==c||a=='x')return c.remove();
    if(d||a=='t'||a==='clear'){const v=a==='clear'?'':d||t;el.value=F(v);c.remove();el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));if(cb)cb(v);el.focus();return}
    if(!a)return;if(a=='pm'&&--m<1){m=12;y--}if(a=='nm'&&++m>12){m=1;y++}if(y<1301){y=1301;m=1}if(y>maxYear||y===maxYear&&m>maxMonth){y=maxYear;m=maxMonth}draw();
  };
  draw();c.querySelector('[data-d].s,[data-d].t,[data-d]')?.focus();
}
const sb=()=>'<input class=sb type="search" aria-label="جستجو در فهرست" placeholder="جستجو در فهرست…" oninput="filt(this.value)">';
const filt=v=>{const q=N(v).toLowerCase().trim();document.querySelectorAll('[data-s]').forEach(e=>e.hidden=!!q&&!e.dataset.s.toLowerCase().includes(q))};
const fmtIn=e=>{const v=Math.round(num(e.value));e.value=v?F(v.toLocaleString('en')).replace(/,/g,'٬'):''};
/** ارقام ورودی را فارسی می‌کند (حروف و نمادها حفظ می‌شوند) — مناسب شماره پیگیری و کارت */
function fmtFaDigits(e){
  const pos=e.selectionStart,raw=String(e.value??'');
  const next=raw.replace(/[٠-٩]/g,d=>'۰۱۲۳۴۵۶۷۸۹'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)]).replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
  if(next===raw)return;
  e.value=next;
  try{if(pos!=null)e.setSelectionRange(pos,pos)}catch(_){}
}
const bindFaDigits=el=>{if(!el||el.dataset.faBound)return;el.dataset.faBound='1';el.classList.add('fa-num');el.setAttribute('lang','fa');el.setAttribute('inputmode','numeric');el.addEventListener('input',()=>fmtFaDigits(el));if(el.value)fmtFaDigits(el)};
function redistTargets(c,ch,mode){
  stampInstYears(c);
  let o=c.inst.filter(x=>regular(x)&&x!==ch);
  if(mode==='year'){
    const y=ch?instYearOf(c,ch):'1';
    o=o.filter(x=>instYearOf(c,x)===y);
  }else{
    o=o.filter(x=>!c.rates?.[instYearOf(c,x)]);
  }
  return o;
}
/** تقسیم مانده بین اقساط باز — mode: all | year ؛ prevAmt مبلغ قبلی ch قبل از تغییر */
function distributeToman(total,rows){
  if(!Number.isSafeInteger(total)||rows.some(r=>!Number.isSafeInteger(r.amt))){
    const weight=rows.reduce((n,r)=>n+r.amt,0);let used=0,previous=0;
    return rows.map((r,index)=>{
      used+=weight?r.amt:1;
      const next=index===rows.length-1?total:total*used/(weight||rows.length);
      const share=next-previous;previous=next;return share;
    });
  }
  const weights=rows.map(r=>BigInt(r.amt||0)),sumWeights=weights.reduce((a,b)=>a+b,0n);
  const divisor=sumWeights||BigInt(rows.length);
  let cumulative=0n,allocated=0n;
  return weights.map(w=>{
    cumulative+=sumWeights?w:1n;
    const target=BigInt(total)*cumulative/divisor,share=target-allocated;
    allocated=target;return Number(share);
  });
}
function redist(c,ch,prevAmt){
  const mode=autoModeOf(c);if(mode==='off'||!ch)return;
  const o=redistTargets(c,ch,mode);if(!o.length)return;
  let pool;
  if(mode==='year'){
    const y=instYearOf(c,ch);
    const yearRows=c.inst.filter(x=>instYearOf(c,x)===y);
    const locked=sum(yearRows.filter(x=>!o.includes(x)&&x!==ch),x=>x.amt);
    const yearBudget=sum(yearRows.filter(x=>x!==ch),x=>x.amt)+(prevAmt!=null?Number(prevAmt):Number(ch.amt)||0);
    pool=Math.max(0,yearBudget-locked-ch.amt);
  }else{
    pool=Math.max(0,c.total-allocatedMovementSum(c,'in')-sum(c.inst.filter(x=>!o.includes(x)&&x!==ch),x=>x.amt)-ch.amt);
  }
  if(ch.amt>0&&pool===0&&o.length)toast('مبلغ از مانده قابل‌توزیع بیشتر است');
  const amounts=distributeToman(pool,o);o.forEach((row,index)=>{row.amt=amounts[index]});
}
/** وقتی واریز بیشتر از مبلغ قسط است، مازاد را از اقساط باقی‌مانده کم می‌کند */
function applyOverpay(c,i,paidTotal){
  const prev=Number(i.amt)||0,paid=Math.round(Number(paidTotal)||0);
  if(!(paid>prev))return{changed:false,excess:0};
  const excess=paid-prev;i.amt=paid;
  const mode=autoModeOf(c);
  if(mode==='off')return{changed:true,excess,mode};
  const o=redistTargets(c,i,mode);if(!o.length)return{changed:true,excess,mode};
  const cut=Math.min(excess,sum(o,x=>x.amt));
  const reductions=distributeToman(cut,o);o.forEach((row,index)=>{row.amt-=reductions[index]});
  return{changed:true,excess,mode,cut,targets:o.length};
}
const openDoc=(id,k)=>{pushNav();V={n:'doc',id,k};remember();render();scrollTo(0,0);commitNav()};
const docObj=()=>V.k=='res'?S.reservations.find(x=>x.id==V.id):S.contracts.find(x=>x.id==V.id);
function saveDoc(){const o=docObj();if(!o||!$('.paper'))return toast('سند پیدا نشد');o.ed=o.ed||{};o.ed[edKey()]=$('.paper').innerHTML;save();toast('متن ویرایش‌شده ذخیره شد')}
function resetDoc(){const o=docObj();if(!o)return;if(o.ed)delete o.ed[edKey()];save();render();toast('به متن الگو برگشت')}
function printDoc(){
  const paper=$('.paper');if(!paper)return toast('سند پیدا نشد');
  const o=docObj()||{};
  const title=V.k==='acct'?(V.mode==='summary'?'گزارش-کامل-حسابداری':'ریز-گزارش-حسابداری'):V.k==='checks'?'گزارش-چک‌ها':String(o.no||'قرارداد');
  if(typeof fitLegalPages==='function'&&paper.classList.contains('legal'))fitLegalPages(paper);
  if(typeof buildPrintHtml!=='function'||!paper.querySelector('.legal-page')){
    const prev=document.title;document.title=title;
    try{print()}catch(e){}
    setTimeout(()=>{document.title=prev},500);
    return toast('در تنظیمات چاپ، Headers and footers را خاموش کنید');
  }
  const html=buildPrintHtml(paper,title);
  const w=window.open('','_blank');
  if(!w)return toast('پنجره چاپ مسدود شد؛ اجازه pop-up بدهید');
  w.document.open();w.document.write(html);w.document.close();
  toast('در پنجره چاپ: Headers and footers خاموش، Scale=100%');
}
async function dlDoc(){
  const paper=$('.paper');if(!paper)return toast('سند پیدا نشد');
  const o=docObj()||{};
  const title=(V.k==='res'?'رزرونامه-':'قرارداد-')+(o.no||'crm');
  if(typeof fitLegalPages==='function'&&paper.classList.contains('legal'))fitLegalPages(paper);
  toast('در حال آماده‌سازی Word…');
  let h;
  try{
    if(typeof buildWordHtml==='function'&&paper.querySelector('.legal-page')){
      h=await buildWordHtml(paper,title);
    }else{
      h='<html dir="rtl"><head><meta charset="utf-8"><style>body{font-family:\'B Nazanin\',Tahoma;line-height:1.7;direction:rtl;font-size:12pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #444;padding:3px;text-align:center}</style></head><body>'+paper.innerHTML+'</body></html>';
    }
  }catch(e){
    return toast('خطا در ساخت فایل Word');
  }
  const blob=new Blob(['\ufeff'+h],{type:'application/msword'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=title+'.doc';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  toast('فایل Word آماده شد');
}
function applyPayBreakdown(c,v,keepSchedule=false){
  const total=num(v.total),down=Math.max(0,num(v.down)),cash=Math.max(0,num(v.cash));
  const nWant=Math.max(0,parseInt(N(v.count))||0);
  const step=Math.max(1,parseInt(N(v.step))||1);
  const first=normJ(v.first)||'';
  const cashDate=normJ(v.cashDate)||'';
  if(!(total>0)){toast('قیمت تمام‌شده باید مثبت باشد');return false}
  if(down+cash>total){toast('جمع پیش‌پرداخت و نقدی از قیمت تمام‌شده بیشتر است');return false}
  if(nWant>0&&!first){toast('تاریخ اولین قسط را انتخاب کنید');return false}
  if(cash&&!cashDate){toast('سررسید تسویه نقدی را انتخاب کنید');return false}
  const rest=num(v.installBudget)||Math.max(0,total-down-cash-allocatedMovementSum(c,'in'));
  const depTitle=v.type==='lease'?(v.depositLabel||c.depositLabel||depositDefault):depositDefault;
  const isDep=i=>i.kind==='deposit'||/پیش.پرداخت|قرض.الحسنه/.test(i.title||'');
  const isCash=i=>i.kind==='lump'||(typeof isLumpInst==='function'?isLumpInst(i):/الباقی|نقدی|یکجا|تسویه\s*نهایی/.test(i.title||''));
  const deposits=c.inst.filter(isDep),lumps=c.inst.filter(i=>!isDep(i)&&isCash(i));
  if((deposits.length>1&&sum(deposits,i=>i.amt)!==down)||(lumps.length>1&&sum(lumps,i=>i.amt)!==cash)){
    toast('این مبلغ چند ردیف دارد. ردیف مورد نظر را در جدول پرداخت ویرایش کنید.');return false;
  }
  let dep=deposits[0];
  if(down&&deposits.length<=1){
    if(dep){if(recorded(dep)>down){toast('مبلغ توافقی کمتر از واریزهای ثبت‌شده است');return false}if(dep.paid&&!dep.parts)dep.parts=receipts(c,dep);dep.amt=down;dep.paid=recorded(dep)===down;dep.title=depTitle;dep.kind='deposit'}
    else c.inst.unshift({id:uid(),kind:'deposit',title:depTitle,amt:down,date:'',paid:false,pdate:'',ref:'',lateDays:0,lateCalc:0,lateFee:0,lateNote:''});
  }else if(!down&&dep&&!recorded(dep)&&!dep.paid){c.inst=c.inst.filter(i=>i!==dep)}
  let lump=lumps[0];
  if(cash&&lumps.length<=1){
    if(lump){lump.amt=cash;lump.kind='lump';lump.title='الباقی نقدی';if(cashDate)lump.date=cashDate}
    else c.inst.push({id:uid(),kind:'lump',title:'الباقی نقدی',amt:cash,date:cashDate||c.date,paid:false,pdate:'',ref:'',lateDays:0,lateCalc:0,lateFee:0,lateNote:''});
  }else if(!cash&&lump&&!recorded(lump)&&!lump.paid){c.inst=c.inst.filter(i=>i!==lump)}
  if(keepSchedule){c.total=total;return true}
  const regs=c.inst.filter(i=>!isDep(i)&&!isCash(i));
  const paidRegs=regs.filter(i=>i.paid||recorded(i));
  const unpaidRegs=regs.filter(i=>!i.paid&&!recorded(i));
  const paidAmt=sum(paidRegs,i=>i.amt);
  const pool=Math.max(0,rest-paidAmt);
  if(nWant===0){
    if(unpaidRegs.some(i=>recorded(i))){toast('اقساط دارای واریز جزئی را ابتدا تسویه یا ویرایش کنید');return false}
    c.inst=c.inst.filter(i=>isDep(i)||isCash(i)||paidRegs.includes(i));
  }else if(unpaidRegs.length===nWant){
    const each=nWant?Math.floor(pool/nWant):0;let left=pool;
    unpaidRegs.forEach((row,i)=>{
      row.amt=i===nWant-1?Math.max(0,left):each;left-=row.amt;
      if(first)row.date=addM(first,i*step);
    });
  }else{
    if(unpaidRegs.some(i=>recorded(i))){toast('برای تغییر تعداد اقساط، واریز جزئی نباید روی اقساط باز باشد');return false}
    c.inst=c.inst.filter(i=>isDep(i)||isCash(i)||paidRegs.includes(i));
    const each=nWant?Math.floor(pool/nWant):0;
    for(let i=0;i<nWant;i++){
      const d=addM(first,i*step);
      c.inst.push({id:uid(),title:'قسط '+F(paidRegs.length+i+1),amt:i===nWant-1?pool-each*(nWant-1):each,date:d,paid:false,pdate:'',ref:'',lateDays:0,lateCalc:0,lateFee:0,lateNote:''});
    }
  }
  c.inst.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  stampInstYears(c);
  c.total=total;
  return true;
}
function keepOnRegen(i){
  return i.paid||i.kind==='deposit'||i.kind==='lump'||(typeof isLumpInst==='function'&&isLumpInst(i));
}
function regen(id){
  const c=S.contracts.find(x=>x.id==id);
  if(c.inst.some(i=>recorded(i)&&!i.paid))return toast('برای اقساط دارای واریز جزئی از تنظیم سالانه استفاده کنید.');
  const rest=c.total-allocatedMovementSum(c,'in')-sum(c.inst.filter(keepOnRegen),i=>i.amt);
  form('بازسازی اقساط پرداخت‌نشده',[
    {k:'count',l:'تعداد اقساط',r:1,d:'12'},
    {k:'first',l:'تاریخ اولین قسط',j:1,r:1,d:addM(todayJ(),1)},
    {k:'step',l:'فاصله (ماه)',r:1,w:1,d:'1'},
    {k:'rest',l:'مبلغ باقی‌مانده برای تقسیم (تومان)',t:'money',r:1},
    {k:'day',l:'روز ثابت هر ماه (اختیاری، مثلاً ۲۵)'},
  ],{rest,_okLabel:'بازسازی'},v=>{
    const n=parseInt(N(v.count))||0,step=Math.max(1,parseInt(N(v.step))||1),day=parseInt(N(v.day))||0,each=n?Math.floor(v.rest/n/1000)*1000:0;
    if(n<1||n+c.inst.filter(i=>i.paid).length>500||v.rest<=0){toast('تعداد اقساط یا مبلغ مانده معتبر نیست');return false}
    c.inst=c.inst.filter(keepOnRegen);c.rates={};
    for(let i=0;i<n;i++){
      let d=addM(v.first,i*step);
      if(day){const[y,m]=pj(d);d=fj(y,m,Math.min(day,mlen(y,m)))}
      c.inst.push({id:uid(),title:'قسط '+F(i+1),amt:i==n-1?v.rest-each*(n-1):each,date:d,paid:false,pdate:'',ref:'',lateDays:0,lateCalc:0,lateFee:0,lateNote:''});
    }
    c.inst.sort((a,b)=>a.date<b.date?-1:1);stampInstYears(c);save();render();
  });
}
function setDay(id){
  const c=S.contracts.find(x=>x.id==id);
  form('روز ثابت ماه برای اقساط',[{k:'day',l:'روز ماه (۱ تا ۳۱)',r:1,w:1,d:'25'}],{_sub:'فقط اقساط پرداخت‌نشده تغییر می‌کنند.',_okLabel:'اعمال'},v=>{
    const d=parseInt(N(v.day));
    if(!(d>=1&&d<=31)){toast('روز معتبر نیست');return false}
    c.inst.forEach(i=>{
      if(i.paid||recorded(i)||i.kind==='deposit'||i.kind==='lump'||(typeof isLumpInst==='function'&&isLumpInst(i)))return;
      const[y,m]=pj(i.date);i.date=fj(y,m,Math.min(d,mlen(y,m)));
    });
    c.inst.sort((a,b)=>a.date<b.date?-1:1);save();render();
  });
}
const setM=(m,k,v)=>{const e=m.querySelector(`[name=${k}]`);e.value=v?F((+v).toLocaleString('en')).replace(/,/g,'٬'):''};
// داشبورد
function dueList(){const L=[],legalDays=Math.max(1,Number(S.cfg?.legalDays)||7);
 S.contracts.forEach(c=>(c.inst||[]).forEach(i=>{if(!i.paid){const d=diff(i.date);if(d<=7||d<=-legalDays)L.push({d,k:'قسط',who:custLabel(cust(c.cust)),ph:cust(c.cust).phone,pid:i.id,cid:c.id,legal:d<=-legalDays,desc:`${c.no} – ${i.title}`,amt:balance(i),date:i.date,go:`go('cd','${c.id}')`})}}));
 if(typeof payPromiseDueItems==='function')L.push(...payPromiseDueItems());
 S.reservations.forEach(r=>{if(r.st=='cancelling'){L.push({d:diff(r.cancel.date),rid:r.id,k:'لغو رزرو',who:custLabel(cust(r.cust)),ph:cust(r.cust).phone,desc:`${r.no} – مرحله بعد: ${CS[r.cancel.h.length]}`,amt:r.cancel.refund,date:r.cancel.date,go:`go('rd','${r.id}')`})}if(r.st=='active'){const d=diff(r.deadline),rem=reserveTotal(r)-rPaid(r);if(d<=7||rem<=0||d<=-legalDays)L.push({d,rid:r.id,k:rem>0?'مهلت رزرو':'تکمیل وجه؛ تعیین تکلیف',who:custLabel(cust(r.cust)),ph:cust(r.cust).phone,legal:d<=-legalDays&&rem>0,desc:`${r.no} – ${unitTxt(r.proj,r.unit)}`,amt:Math.max(0,rem),date:r.deadline,go:`go('rd','${r.id}')`})}});
 S.leads.forEach(l=>{if(l.next&&l.stage<8){const d=diff(l.next);if(d<=7)L.push({d,lid:l.id,k:'پیگیری سرنخ',who:l.name,ph:l.phone,desc:LS[l.stage],amt:null,date:l.next,go:`go('lv','${l.id}')`})}});
 (S.appointments||[]).forEach(a=>{if(a.status==='cancelled'||a.status==='done'||a.status==='noshow'||!a.date)return;const d=diff(a.date);if(d<=7)L.push({d,mid:a.id,k:'قرار ملاقات',who:a.whoName||'—',ph:a.whoPhone||'',desc:(a.start?a.start+' · ':'')+(a.title||''),amt:null,date:a.date,go:`go('mv','${a.id}')`})});
 return L.sort((a,b)=>a.d-b.d)}
// پروژه‌ها
const PF_PROJ=[
  {k:'name',l:'نام پروژه',r:1},
  {k:'addr',l:'نشانی',w:1},
  dlgSection('مسئول بازدید'),
  {k:'vcName',l:'نام و نام‌خانوادگی',r:1},{k:'vcPhone',l:'شماره تماس',r:1},
  {k:'vcNote',l:'راهنمای هماهنگی بازدید',t:'area',w:1},{k:'note',l:'توضیحات پروژه',t:'area',w:1}
];
const UF_KIND=[['مسکونی','مسکونی'],['تجاری','تجاری'],['اداری','اداری'],['پارکینگ','پارکینگ'],['انباری','انباری']];
const UF_FACE=[
  ['','— انتخاب موقعیت —'],
  ['شمالی','شمالی'],
  ['جنوبی','جنوبی'],
  ['شرقی','شرقی'],
  ['غربی','غربی'],
  ['شمالی-جنوبی','شمالی-جنوبی'],
  ['شرقی-غربی','شرقی-غربی'],
  ['شمال شرقی','شمال شرقی'],
  ['شمال غربی','شمال غربی'],
  ['جنوب شرقی','جنوب شرقی'],
  ['جنوب غربی','جنوب غربی'],
];
const UF_YN=[['0','ندارد'],['1','دارد']];
const UF_HAND=[['0','تاریخ تکمیل / تحویل'],['1','آماده تحویل']];
const UF_FLOOR=[
  ['','— انتخاب طبقه —'],
  ['منفی ۲','منفی ۲'],['منفی ۱','منفی ۱'],['همکف','همکف'],
  ...Array.from({length:20},(_,i)=>[String(i+1),F(i+1)]),
  ['پنت‌هاوس','پنت‌هاوس'],
];
const UF_ROOMS=[['', '— انتخاب —'],...Array.from({length:8},(_,i)=>[String(i+1),F(i+1)])];
const UF_PARK_N=Array.from({length:6},(_,i)=>[String(i+1),`${F(i+1)} ماشین`]);
const UF_STORE_N=Array.from({length:5},(_,i)=>[String(i+1),`${F(i+1)} عدد`]);
const unitSelOpts=(list,cur)=>{
  const v=cur==null||cur===''?'':String(cur);
  const opts=list.slice();
  if(v&&!opts.some(([k])=>String(k)===v))opts.push([v,F(v)]);
  return opts.map(([k,l])=>`<option value="${esc(k)}" ${String(k)===v?'selected':''}>${esc(l)}</option>`).join('');
};
const unitSearchBlob=u=>N([u.no,u.floor,u.kind,u.block,u.face,u.rooms,UST[u.st],u.handReady?'آماده':'',u.handDate||''].join(' '));
const unitHandLabel=u=>u.handReady?(`آماده تحویل${u.handDate?' — '+F(u.handDate):''}`):(u.handDate?F(u.handDate):'—');
const unitParkLabel=u=>u.parking||u.parkingCount?`${F(u.parkingCount||1)} ماشین`:'ندارد';
const unitStoreLabel=u=>{
  if(!(u.storage||u.storageCount))return 'ندارد';
  const parts=[`${F(u.storageCount||1)} عدد`];
  if(u.storageArea)parts.push(`${F(u.storageArea)} م²`);
  return parts.join(' — ');
};
/** Derive ppm/total pair from whichever side the user filled. */
const pairPrices=(area,ppm,total)=>{
  let p=num(ppm),t=num(total),a=num(area);
  if(!t&&p&&a)t=Math.round(a*p);
  if(!p&&t&&a)p=Math.round(t/a);
  return{ppm:p||0,total:t||0};
};
const unitSaleTotal=u=>num(u?.total)||num(u?.totalRaw)||0;
const unitHasPrice=u=>(num(u?.total)||num(u?.ppm)||num(u?.totalRaw)||num(u?.ppmRaw))>0;
const unitPriceSummary=(u)=>[
  (num(u.totalRaw)||num(u.ppmRaw))?`خام شرکتی ${money(u.totalRaw||Math.round(num(u.area)*num(u.ppmRaw)))}`:'',
  (num(u.total)||num(u.ppm))?`تکمیل‌شده ${money(u.total||Math.round(num(u.area)*num(u.ppm)))}`:'',
].filter(Boolean).join(' — ')||'—';
function unitNoKey(no,block){return `${String(no||'').trim()}|${String(block||'').trim()}`}
function unitNoConflict(p,no,block,exceptId){
  const key=unitNoKey(no,block);
  if(!String(no||'').trim())return false;
  return (p.units||[]).some(u=>u.id!==exceptId&&unitNoKey(u.no,u.block)===key);
}
function suggestUnitNo(p,src){
  const base=String(src.no||'').trim()||'1';
  const block=src.block||'';
  const taken=no=>unitNoConflict(p,no,block);
  const m=base.match(/^(.*?)(\d+)$/);
  if(m){
    let n=parseInt(m[2],10);
    const prefix=m[1],pad=m[2].length;
    for(let i=0;i<500;i++){
      n+=1;
      const cand=prefix+String(n).padStart(pad,'0');
      if(!taken(cand))return cand;
    }
  }
  for(let i=2;i<200;i++){
    const cand=`${base}-${i}`;
    if(!taken(cand))return cand;
  }
  return `${base}-کپی`;
}
function cloneUnitData(src,overrides){
  return {
    id:uid(),
    st:'free',
    no:src.no,
    floor:src.floor||'',
    kind:src.kind||'',
    area:num(src.area),
    ppm:num(src.ppm),
    total:num(src.total),
    ppmRaw:num(src.ppmRaw),
    totalRaw:num(src.totalRaw),
    block:src.block||'',
    rooms:num(src.rooms),
    face:src.face||'',
    parking:!!src.parking,
    parkingCount:num(src.parkingCount),
    storage:!!src.storage,
    storageCount:num(src.storageCount),
    storageArea:num(src.storageArea),
    handReady:!!src.handReady,
    handDate:src.handDate||'',
    ...(overrides||{}),
  };
}
function focusUnitEdit(){
  requestAnimationFrame(()=>{
    const card=document.querySelector('.uc.edit');
    if(card)card.scrollIntoView({behavior:'smooth',block:'center'});
    const inp=$('#ue_no');
    if(inp){inp.focus();inp.select()}
  });
}
function addP(done){if(!op('project_create'))return toast('اجازه این عملیات را ندارید');form('پروژه جدید',[PF_PROJ[0],bankField(),...PF_PROJ.slice(1)],{_sub:'اطلاعات پایه و مسئول هماهنگی بازدید.',_okLabel:'ثبت پروژه'},v=>{askConfirm({title:'تأیید ثبت پروژه',body:`<p>پروژه <b>${esc(v.name)}</b> ثبت شود؟</p>`},async()=>{const created={id:uid(),accountId:v.accountId,name:v.name,addr:v.addr,note:v.note,vcName:v.vcName,vcPhone:N(v.vcPhone),vcNote:v.vcNote,units:[]};S.projects.push(created);render();if(!(await persistOk('پروژه در پایگاه داده ذخیره شد')))return false;if(typeof done==='function'){done(created);return false}return true});return false})}
function editP(){const p=proj(V.id);if(!p)return;form('ویرایش پرونده پروژه',[PF_PROJ[0],bankField(),...PF_PROJ.slice(1)],{...p,_sub:'اطلاعات پایه و مسئول هماهنگی بازدید.'},v=>{
  askConfirm({title:'تأیید ذخیره پروژه',body:`<p>تغییرات پروژه <b>${esc(v.name)}</b> ذخیره شود؟</p>`,rows:[['مسئول بازدید',esc(v.vcName)],['شماره',F(v.vcPhone||'—')]]},async()=>{Object.assign(p,{accountId:v.accountId,name:v.name,addr:v.addr,note:v.note,vcName:v.vcName,vcPhone:N(v.vcPhone),vcNote:v.vcNote});render();return persistOk('پروژه در پایگاه داده ذخیره شد')});
  return false;
})}
function unitCardHtml(u,holders){
  const editing=UNIT_EDIT===u.id&&canAct('proj_write');
  if(editing){
    const p=proj(V.id);
    const dupNow=p&&unitNoConflict(p,u.no,u.block,u.id);
    const hint=UNIT_DUP_HINT&&UNIT_DUP_HINT.id===u.id?UNIT_DUP_HINT:null;
    return `<article class="unit-line uc edit" data-s="${esc(unitSearchBlob(u))}">
      ${hint?`<div class=uc-dup-banner>
        <b>کپی از واحد ${esc(hint.from)}${hint.fromBlock?' — '+esc(hint.fromBlock):''}</b>
        <span>همه مشخصات عین واحد قبلی است. شماره واحد را عوض کنید یا همین پیشنهاد را تأیید و ذخیره کنید.</span>
      </div>`:''}
      ${dupNow?`<div class="uc-dup-banner bad">شماره <b>${esc(u.no)}</b>${u.block?' در بلوک '+esc(u.block):''} تکراری است و تا تغییر ندهید قابل ذخیره نیست.</div>`:''}
      <div class=uc-edit-grid>
        <label class="${hint||dupNow?'need-no':''}">شماره واحد<input id=ue_no value="${esc(u.no)}" aria-invalid="${dupNow?'true':'false'}"><small class=fld-hint>${dupNow?'این شماره تکراری است':'در پروژه یکتا باشد'}</small></label>
        <label>بلوک / فاز<input id=ue_block value="${esc(u.block||'')}" placeholder="مثلاً A یا بلوک غرب"></label>
        <label>طبقه<select id=ue_floor>${unitSelOpts(UF_FLOOR,u.floor||'')}</select></label>
        <label>کاربری<select id=ue_kind>${UF_KIND.map(([k,l])=>`<option value="${k}" ${u.kind===k?'selected':''}>${l}</option>`).join('')}</select></label>
        <label>متراژ واحد (م²)<input id=ue_area inputmode=numeric value="${esc(F(u.area))}" oninput="fmtIn(this)"></label>
        <label>تعداد خواب<select id=ue_rooms>${unitSelOpts(UF_ROOMS,u.rooms?String(u.rooms):'')}</select></label>
        <label class=span2>موقعیت واحد<select id=ue_face>${UF_FACE.map(([k,l])=>`<option value="${esc(k)}" ${(u.face||'')===k?'selected':''}>${esc(l)}</option>`).join('')}</select></label>
        <div class="uc-price-block span2">
          <div class=uc-price-h>قیمت خام شرکتی <small>یکی از متری یا کل کافی است</small></div>
          <div class=uc-price-row>
            <label>قیمت هر متر<input id=ue_ppmRaw inputmode=numeric value="${esc(money(u.ppmRaw||0))}" oninput="fmtIn(this);syncUnitEditTotals('raw','ppm')"></label>
            <label>قیمت کل<input id=ue_totalRaw inputmode=numeric value="${esc(money(u.totalRaw||0))}" oninput="fmtIn(this);syncUnitEditTotals('raw','total')"></label>
          </div>
        </div>
        <div class="uc-price-block span2">
          <div class=uc-price-h>قیمت تکمیل‌شده <small>یکی از متری یا کل کافی است</small></div>
          <div class=uc-price-row>
            <label>قیمت هر متر<input id=ue_ppm inputmode=numeric value="${esc(money(u.ppm))}" oninput="fmtIn(this);syncUnitEditTotals('fin','ppm')"></label>
            <label>قیمت کل<input id=ue_total inputmode=numeric value="${esc(money(u.total))}" oninput="fmtIn(this);syncUnitEditTotals('fin','total')"></label>
          </div>
        </div>
        <label class=span2 style="display:flex;gap:8px;align-items:center"><input id=ue_parking type=checkbox style="width:auto" ${u.parking||u.parkingCount?'checked':''} onchange="toggleUnitExtra('park',this.checked)"> پارکینگ دارد</label>
        <label id=ue_park_wrap ${u.parking||u.parkingCount?'':'hidden'}>تعداد ماشین<select id=ue_parkingCount>${unitSelOpts(UF_PARK_N,u.parkingCount||1)}</select></label>
        <label class=span2 style="display:flex;gap:8px;align-items:center"><input id=ue_storage type=checkbox style="width:auto" ${u.storage||u.storageCount?'checked':''} onchange="toggleUnitExtra('store',this.checked)"> انباری دارد</label>
        <label id=ue_store_c_wrap ${u.storage||u.storageCount?'':'hidden'}>تعداد انباری<select id=ue_storageCount>${unitSelOpts(UF_STORE_N,u.storageCount||1)}</select></label>
        <label id=ue_store_a_wrap ${u.storage||u.storageCount?'':'hidden'}>متراژ انباری (م²)<input id=ue_storageArea inputmode=decimal value="${u.storageArea?esc(F(u.storageArea)):''}"></label>
        <label>وضعیت تحویل<select id=ue_handReady onchange="toggleUnitExtra('hand',this.value==='1')">${UF_HAND.map(([k,l])=>`<option value="${k}" ${(u.handReady?'1':'0')===k?'selected':''}>${l}</option>`).join('')}</select></label>
        <label id=ue_hand_wrap>تاریخ تکمیل / تحویل<input id=ue_handDate readonly style="cursor:pointer" value="${u.handDate?F(u.handDate):''}" placeholder="انتخاب از تقویم" onclick="dpick(this)"></label>
      </div>
      <div class=uc-actions>
        <button class=pri onclick="saveUnitEdit('${u.id}')">ذخیره تغییرات</button>
        <button onclick="cancelUnitEdit()">انصراف</button>
      </div>
    </article>`;
  }
  const ops=canAct('proj_write')?panelMenu('عملیات',`<button onclick="startUnitEdit('${u.id}')">ویرایش واحد</button><button onclick="dupU('${u.id}')">تکثیر واحد</button><button class="x" onclick="delU('${u.id}')">حذف واحد</button>`):'';
  return `<article data-open-card class="unit-line uc" data-s="${esc(unitSearchBlob(u))}">
    <div class="unit-main">
      <div class="unit-id">
        <b>واحد ${esc(u.no)}${u.block?`<small class="unit-block">${esc(u.block)}</small>`:''}</b>
        <span class="badge ${u.st}">${UST[u.st]}</span>
      </div>
      <div class="unit-fact"><small>مالک / رزروکننده</small><b>${esc(holders.get(V.id+'|'+u.id)||'—')}</b></div><div class="unit-fact"><small>متراژ</small><b>${F(u.area)} م²</b></div>
      <div class="unit-fact"><small>طبقه</small><b>${esc(u.floor||'—')}</b></div>
      <div class="unit-fact unit-price"><small>قیمت تکمیل‌شده</small><b>${T(u.total||u.totalRaw||0)}</b></div>
      <div class="line-tools">${ops}</div>
    </div>
    <details class="unit-details">
      <summary data-card-primary>مشخصات فنی و قیمت</summary>
      <div class="uc-facts">
        <div><span>کاربری</span><strong>${esc(u.kind||'—')}</strong></div>
        <div><span>خواب</span><strong>${u.rooms?F(u.rooms):'—'}</strong></div>
        <div><span>موقعیت</span><strong>${esc(u.face||'—')}</strong></div>
        <div><span>پارکینگ</span><strong>${esc(unitParkLabel(u))}</strong></div>
        <div><span>انباری</span><strong>${esc(unitStoreLabel(u))}</strong></div>
        <div><span>تحویل</span><strong>${esc(unitHandLabel(u))}</strong></div>
        <div class="span2"><span>خام شرکتی</span><strong>${(num(u.totalRaw)||num(u.ppmRaw))?`${money(u.ppmRaw||0)} /م² — <b class="uc-price">${money(u.totalRaw||0)} تومان</b>`:'—'}</strong></div>
        <div class="span2"><span>تکمیل‌شده</span><strong>${(num(u.total)||num(u.ppm))?`${money(u.ppm||0)} /م² — <b class="uc-price">${money(u.total||0)} تومان</b>`:'—'}</strong></div>
      </div>
    </details>
  </article>`;
}
function toggleUnitExtra(kind,on){
  if(kind==='park'){const w=$('#ue_park_wrap');if(w)w.hidden=!on;if(on&&!$('#ue_parkingCount').value)$('#ue_parkingCount').value='1'}
  if(kind==='store'){['ue_store_c_wrap','ue_store_a_wrap'].forEach(id=>{const w=$('#'+id);if(w)w.hidden=!on});if(on&&!$('#ue_storageCount').value)$('#ue_storageCount').value='1'}
  if(kind==='hand'){/* تاریخ همیشه قابل ثبت است؛ برای آماده هم تاریخ اختیاری می‌ماند */}
}
function setUnitFilter(f){UNIT_FILTER=f;render()}
/* pd() lives in pdd.js — project dossier mock UI wired to live data */
function startUnitEdit(id){UNIT_EDIT=id;UNIT_DUP_HINT=null;render();focusUnitEdit()}
function cancelUnitEdit(){UNIT_EDIT=null;UNIT_DUP_HINT=null;render()}
function dupU(id){
  if(!canAct('proj_write'))return toast('اجازه ثبت ندارید');
  const p=proj(V.id);if(!p)return;
  const src=p.units.find(x=>x.id===id);if(!src)return;
  const nextNo=suggestUnitNo(p,src);
  const copy=cloneUnitData(src,{no:nextNo});
  const idx=p.units.findIndex(x=>x.id===id);
  p.units.splice(idx<0?p.units.length:idx+1,0,copy);
  save();
  if(V.n==='pd'){
    UNIT_EDIT=null;UNIT_DUP_HINT=null;V.unitSel=copy.id;render();
    toast(`کپی واحد ${src.no} ساخته شد — مشخصات را بررسی کنید`);
    editU(copy.id);
    return;
  }
  UNIT_EDIT=copy.id;
  UNIT_DUP_HINT={id:copy.id,from:src.no,fromBlock:src.block||'',suggested:nextNo};
  render();
  focusUnitEdit();
  toast(`کپی واحد ${src.no} ساخته شد — شماره را بررسی کنید`);
}
function syncUnitEditTotals(pair,src){
  const area=num($('#ue_area')?.value);
  const ppmEl=$(pair==='raw'?'#ue_ppmRaw':'#ue_ppm');
  const totEl=$(pair==='raw'?'#ue_totalRaw':'#ue_total');
  if(!ppmEl||!totEl)return;
  const ppm=num(ppmEl.value),total=num(totEl.value);
  if(src==='ppm'&&area)totEl.value=F(Math.round(area*ppm).toLocaleString('en'));
  if(src==='total'&&area)ppmEl.value=F(Math.round(total/area).toLocaleString('en'));
}
function readUnitExtraFromForm(v){
  const parking=v.parking==='1'||v.parking===true;
  const storage=v.storage==='1'||v.storage===true;
  const handReady=v.handReady==='1'||v.handReady===true;
  const parkingCount=parking?Math.max(1,num(v.parkingCount)||1):0;
  const storageCount=storage?Math.max(1,num(v.storageCount)||1):0;
  const storageArea=storage?num(v.storageArea):0;
  const handDate=v.handDate?normJ(v.handDate)||'':'';
  return {
    block:(v.block||'').trim(),
    rooms:num(v.rooms),
    face:v.face||'',
    parking,parkingCount,
    storage,storageCount,storageArea,
    handReady,handDate,
  };
}
function saveUnitEdit(id){if(!op('unit_change'))return toast('اجازه تغییر واحد را ندارید');
  const p=proj(V.id);if(!p)return;const u=p.units.find(x=>x.id==id);if(!u)return;
  const parking=!!$('#ue_parking')?.checked;
  const storage=!!$('#ue_storage')?.checked;
  const fin=pairPrices($('#ue_area')?.value,$('#ue_ppm')?.value,$('#ue_total')?.value);
  const raw=pairPrices($('#ue_area')?.value,$('#ue_ppmRaw')?.value,$('#ue_totalRaw')?.value);
  const next={
    no:($('#ue_no')?.value||'').trim(),
    floor:($('#ue_floor')?.value||'').trim(),
    kind:$('#ue_kind')?.value||u.kind,
    area:num($('#ue_area')?.value),
    ppm:fin.ppm,
    total:fin.total,
    ppmRaw:raw.ppm,
    totalRaw:raw.total,
    ...readUnitExtraFromForm({
      block:$('#ue_block')?.value,
      rooms:$('#ue_rooms')?.value,
      face:$('#ue_face')?.value,
      parking,storage,
      parkingCount:$('#ue_parkingCount')?.value,
      storageCount:$('#ue_storageCount')?.value,
      storageArea:$('#ue_storageArea')?.value,
      handReady:$('#ue_handReady')?.value==='1',
      handDate:$('#ue_handDate')?.value,
    }),
  };

  const areaProblem=unitAreaProblem($('#ue_area')?.value);
  if(areaProblem)return toast(areaProblem);
  if(!unitHasPrice(next))return toast('حداقل یکی از قیمت‌های خام شرکتی یا تکمیل‌شده را وارد کنید');
  if(unitNoConflict(p,next.no,next.block,u.id)){
    return toast(next.block
      ?`شماره واحد «${next.no}» در بلوک «${next.block}» تکراری است`
      :`شماره واحد «${next.no}» تکراری است؛ عوضش کنید`);
  }
  askConfirm({title:'تأیید ذخیره واحد',body:`<p>تغییرات واحد <b>${esc(next.no)}</b> ذخیره شود؟</p><div class=confirm-summary><p>${esc(next.kind)}${next.block?' — بلوک '+esc(next.block):''} — طبقه ${esc(next.floor||'—')} — ${F(next.area)} م²${next.rooms?' — '+F(next.rooms)+' خواب':''}${next.face?' — '+esc(next.face):''}</p><p>پارکینگ: ${esc(unitParkLabel(next))} — انباری: ${esc(unitStoreLabel(next))} — تحویل: ${esc(unitHandLabel(next))}</p><p>${esc(unitPriceSummary(next))}</p></div>`},async()=>{
    Object.assign(u,next);UNIT_EDIT=null;UNIT_DUP_HINT=null;render();
    return persistOk('واحد در پایگاه داده ذخیره شد');
  });
}
function unitFormFields(){
  return[
    dlgSection('مشخصات'),
    {k:'no',l:'شماره واحد (اختیاری)'},{k:'block',l:'بلوک / فاز'},{k:'floor',l:'طبقه',t:'select',o:UF_FLOOR},{k:'kind',l:'کاربری',t:'select',o:UF_KIND},
    {k:'area',l:'متراژ واحد (متر مربع)',r:1,req:'متراژ را وارد کنید'},{k:'rooms',l:'تعداد خواب',t:'select',o:UF_ROOMS},{k:'face',l:'موقعیت واحد',t:'select',w:1,o:UF_FACE},
    dlgSection('قیمت'),
    {k:'ppmRaw',l:'خام شرکتی – قیمت هر متر (تومان)',t:'money'},{k:'totalRaw',l:'خام شرکتی – قیمت کل (تومان)',t:'money'},
    {k:'ppm',l:'تکمیل‌شده – قیمت هر متر (تومان)',t:'money'},{k:'total',l:'تکمیل‌شده – قیمت کل (تومان)',t:'money'},
    dlgSection('پارکینگ و انباری'),
    {k:'parking',l:'پارکینگ',t:'select',o:UF_YN},{k:'parkingCount',l:'تعداد ماشین (اگر دارد)',t:'select',o:UF_PARK_N,d:'1'},
    {k:'storage',l:'انباری',t:'select',o:UF_YN},{k:'storageCount',l:'تعداد انباری (اگر دارد)',t:'select',o:UF_STORE_N,d:'1'},{k:'storageArea',l:'متراژ انباری (م²)'},
    dlgSection('تحویل'),
    {k:'handReady',l:'وضعیت تحویل',t:'select',o:UF_HAND},{k:'handDate',l:'تاریخ تکمیل / تحویل',j:1},
  ];
}
function unitFormSeed(u,extra){
  return{
    no:u?.no||'',block:u?.block||'',floor:u?.floor||'',kind:u?.kind||'مسکونی',
    area:u?.area||'',rooms:u?.rooms?String(u.rooms):'',face:u?.face||'',
    ppmRaw:u?.ppmRaw||0,totalRaw:u?.totalRaw||0,ppm:u?.ppm||0,total:u?.total||0,
    parking:(u?.parking||u?.parkingCount)?'1':'0',parkingCount:u?.parkingCount||1,
    storage:(u?.storage||u?.storageCount)?'1':'0',storageCount:u?.storageCount||1,storageArea:u?.storageArea||'',
    handReady:u?.handReady?'1':'0',handDate:u?.handDate||'',
    _boxClass:'box-wide',
    ...(extra||{}),
  };
}
function unitAreaProblem(raw){
  const text=N(String(raw??'')).replace(/\s/g,'').trim();
  if(!text)return 'متراژ را وارد کنید';
  const value=Number(text);
  if(!Number.isFinite(value)||value<0)return 'متراژ را وارد کنید';
  if(value===0)return 'متراژ صفر است';
  return '';
}
function applyUnitFormValues(p,v,exceptId){
  const areaProblem=unitAreaProblem(v.area);
  if(areaProblem){toast(areaProblem);return null}
  const a=num(v.area);v.area=a;
  const fin=pairPrices(a,v.ppm,v.total);
  const raw=pairPrices(a,v.ppmRaw,v.totalRaw);
  v.ppm=fin.ppm;v.total=fin.total;v.ppmRaw=raw.ppm;v.totalRaw=raw.total;
  if(!unitHasPrice(v)){toast('حداقل یکی از قیمت‌های خام شرکتی یا تکمیل‌شده را وارد کنید');return null}
  const extra=readUnitExtraFromForm(v);
  if(unitNoConflict(p,v.no,extra.block,exceptId)){
    toast(extra.block?`شماره واحد «${v.no}» در بلوک «${extra.block}» تکراری است`:`شماره واحد «${v.no}» تکراری است`);
    return null;
  }
  return{
    no:(v.no||'').trim(),
    floor:(v.floor||'').trim(),
    kind:v.kind||'',
    area:a,
    ppm:v.ppm,total:v.total,ppmRaw:v.ppmRaw,totalRaw:v.totalRaw,
    ...extra,
  };
}
function addU(target,done,seed){if(!op('unit_change'))return toast('اجازه تغییر واحد را ندارید');form('واحد جدید',unitFormFields(),unitFormSeed(null,{_sub:'مشخصات، قیمت و وضعیت تحویل واحد.',_okLabel:'ثبت واحد',...(seed||{})}),v=>{
  const p=target||proj(V.id);if(!p)return false;
  const next=applyUnitFormValues(p,v);if(!next)return false;
  askConfirm({title:'تأیید ثبت واحد',body:`<p>واحد <b>${esc(next.no)}</b>${next.block?' — بلوک '+esc(next.block):''} اضافه شود؟</p><p class=fd>${esc(next.kind)} — ${F(next.area)} م² — ${esc(unitPriceSummary(next))}</p><p class=fd>پارکینگ ${esc(unitParkLabel(next))} — انباری ${esc(unitStoreLabel(next))} — تحویل ${esc(unitHandLabel(next))}</p>`},async()=>{
    p.units.push(cloneUnitData(next,{no:next.no,st:'free'}));
    render();
    if(!(await persistOk('واحد در پایگاه داده ذخیره شد')))return false;
    if(done){done(p.units.at(-1));return false}
    return true;
  });
  return false;
})}
function editU(id,done,seed){
  if(!op('unit_change'))return toast('اجازه تغییر واحد را ندارید');
  if(!canAct('proj_write'))return toast('اجازه ویرایش ندارید');
  const p=proj(V.id);if(!p)return;
  const u=p.units.find(x=>x.id==id);if(!u)return;
  UNIT_EDIT=null;UNIT_DUP_HINT=null;
  form('ویرایش واحد '+((u.no&&F(u.no))||''),unitFormFields(),unitFormSeed(u,{
    _sub:'تغییرات روی مشخصات، قیمت و وضعیت تحویل این واحد اعمال می‌شود.',
    _okLabel:'ذخیره تغییرات',
    ...(seed||{}),
  }),v=>{
    const next=applyUnitFormValues(p,v,u.id);if(!next)return false;
    askConfirm({title:'تأیید ذخیره واحد',body:`<p>تغییرات واحد <b>${esc(next.no||u.no||'—')}</b> ذخیره شود؟</p><div class=confirm-summary><p>${esc(next.kind)}${next.block?' — بلوک '+esc(next.block):''} — طبقه ${esc(next.floor||'—')} — ${F(next.area)} م²${next.rooms?' — '+F(next.rooms)+' خواب':''}${next.face?' — '+esc(next.face):''}</p><p>پارکینگ: ${esc(unitParkLabel(next))} — انباری: ${esc(unitStoreLabel(next))} — تحویل: ${esc(unitHandLabel(next))}</p><p>${esc(unitPriceSummary(next))}</p></div>`},async()=>{
      Object.assign(u,next);V.unitSel=u.id;render();
      if(!(await persistOk('واحد در پایگاه داده ذخیره شد')))return false;
      if(done){done(u);return false}
      return true;
    });
    return false;
  });
}
function canDeleteRec(){return can('write')||can('admin')}
function delSummary(items){
  const rows=items.filter(x=>x && x.n>0).map(x=>`<li><b>${F(x.n)}</b> ${esc(x.l)}</li>`).join('');
  return rows?`<ul class=del-sum>${rows}</ul><p class=fd style="margin-top:10px">این کار قابل بازگشت نیست.</p>`:'<p class=fd>مورد وابسته‌ای ندارد.</p>';
}
function dropLocalCases(pred){
  WORK=(WORK||[]).filter(c=>!pred(c));
  LEGAL=(LEGAL||[]).filter(c=>!pred(c));
}
function removeAcctForCustomer(custId){
  const pids=new Set((S.parties||[]).filter(p=>p.custId===custId).map(p=>p.id));
  if(!pids.size)return 0;
  S.parties=(S.parties||[]).filter(p=>p.custId!==custId);
  S.ledger=(S.ledger||[]).filter(r=>!pids.has(r.party));
  S.checks=(S.checks||[]).filter(c=>!pids.has(c.party));
  return pids.size;
}
function removeContractCore(c){
  if(!c)return;
  setSt(c.proj,c.unit,'free');
  S.contracts=S.contracts.filter(x=>x.id!==c.id);
  dropLocalCases(x=>x.contract?.id===c.id);
}
function removeReservationCore(r){
  if(!r)return;
  if(r.st==='active'||r.st==='cancelling')setSt(r.proj,r.unit,'free');
  S.reservations=S.reservations.filter(x=>x.id!==r.id);
  dropLocalCases(x=>x.reservation?.id===r.id);
}
function delU(id){if(!op('unit_change'))return toast('اجازه تغییر واحد را ندارید');
  if(!canAct('proj_write'))return toast('اجازه حذف ندارید');
  const p=proj(V.id);if(!p)return;const u=p.units.find(x=>x.id==id);if(!u)return;
  const cs=S.contracts.filter(c=>c.proj===p.id&&c.unit===u.id);
  const rs=S.reservations.filter(r=>r.proj===p.id&&r.unit===u.id);
  askConfirm({
    title:'حذف واحد',
    body:`<p>واحد <b>${esc(u.no)}</b> از پروژه <b>${esc(p.name)}</b> حذف شود؟</p>${delSummary([
      {n:cs.length,l:'قرارداد (واحد آزاد می‌شود)'},
      {n:rs.length,l:'رزرو'},
    ])}`,
    okLabel:'بله، حذف کامل',
    danger:true,
  },async()=>{
    const contractIds=cs.map(c=>c.id),reservationIds=rs.map(r=>r.id);
    cs.forEach(removeContractCore);
    rs.forEach(removeReservationCore);
    p.units=p.units.filter(x=>x.id!=id);
    if(UNIT_EDIT===id)UNIT_EDIT=null;
    if(UNIT_DUP_HINT&&UNIT_DUP_HINT.id===id)UNIT_DUP_HINT=null;
    if(!await persistOk())return false;
    render();toast('واحد و وابستگی‌ها حذف شد');return true;
  });
}
function delP(){if(!op('project_remove'))return toast('اجازه این عملیات را ندارید');
  if(!canAct('proj_write'))return toast('اجازه حذف ندارید');
  const p=proj(V.id);if(!p)return;
  const cs=S.contracts.filter(c=>c.proj===p.id);
  const rs=S.reservations.filter(r=>r.proj===p.id);
  const ls=S.leads.filter(l=>l.proj===p.id);
  askConfirm({
    title:'حذف کامل پروژه',
    body:`<p>پروژه <b>${esc(p.name)}</b> با همه واحدها و پرونده‌های وابسته حذف شود؟</p>${delSummary([
      {n:(p.units||[]).length,l:'واحد'},
      {n:cs.length,l:'قرارداد'},
      {n:rs.length,l:'رزرو'},
      {n:ls.length,l:'سرنخ (پروژه خالی می‌شود)'},
    ])}`,
    okLabel:'بله، حذف کامل',
    danger:true,
  },async()=>{
    const contractIds=cs.map(c=>c.id),reservationIds=rs.map(r=>r.id);
    cs.forEach(removeContractCore);
    rs.forEach(removeReservationCore);
    S.leads.forEach(l=>{if(l.proj===p.id)l.proj=''});
    (S.appointments||[]).forEach(a=>{if(a.proj===p.id){a.proj='';a.unit=''}});
    dropLocalCases(x=>x.project?.id===p.id);
    S.projects=S.projects.filter(x=>x.id!=p.id);
    UNIT_EDIT=null;
    if(!await persistOk())return false;
    go('proj');toast('پروژه حذف شد');return true;
  });
}
// مشتریان
const digKey=s=>N(String(s||'')).replace(/[^\d]/g,'');
const refKey=s=>nm(N(String(s||'')));
function findCustByNid(nid,exceptId){
  const k=digKey(nid);if(!k)return null;
  return (S.customers||[]).find(c=>c.id!==exceptId&&digKey(c.nid)===k)||null;
}
function findCustByPhone(phone,exceptId){
  const k=digKey(phone);if(!k)return null;
  return (S.customers||[]).find(c=>c.id!==exceptId&&digKey(c.phone)===k)||null;
}
function findLeadByPhone(phone,exceptId){
  const k=digKey(phone);if(!k)return null;
  return (S.leads||[]).find(l=>l.id!==exceptId&&!l.cust&&digKey(l.phone)===k)||null;
}
function findPayRefHit(ref,except){
  const k=refKey(ref);if(!k)return null;
  for(const r of S.reservations||[]){
    for(const p of r.pays||[]){
      if(except?.kind==='pay'&&except.id===p.id)continue;
      if(p.ref&&refKey(p.ref)===k)return{kind:'رزرو',no:r.no,who:(cust(r.cust)||{}).name||'—'};
    }
  }
  for(const c of S.contracts||[]){
    const movement=(c.movements||[]).find(p=>refKey(p.ref)===k&&!(except?.kind==='movement'&&except.contract===c.id&&except.id===p.id));
    if(movement)return {kind:'تراکنش عمومی',no:c.no,who:custLabel(cust(c.cust))};
    const side=(c.sideCosts||[]).find(p=>refKey(p.ref)===k&&!(except?.kind==='sideCost'&&except.contract===c.id&&except.id===p.id));
    if(side)return {kind:'هزینه جانبی'+(side.kind?' · '+sideCostKindLabel(side.kind):''),no:c.no,who:custLabel(cust(c.cust))};
    for(const p of c.doc?.qarzPays||[])if(p.ref&&refKey(p.ref)===k&&!(except?.kind==='qarz'&&except.contract===c.id))return{kind:'ودیعه قرارداد',no:c.no+' / '+F(p.date),who:custLabel(cust(c.cust))};
    for(const i of c.inst||[]){
      if(i.parts){
        if(except?.kind==='inst'&&except.id===i.id)continue;
        const part=i.parts.find(p=>p.ref&&refKey(p.ref)===k&&!(except?.kind==='batch'&&except.contract===c.id&&p.batch===except.batch));
        if(part)return{kind:i.title,no:c.no+' / '+F(part.date),who:part.name};
        continue;
      }
      if(!i.paid||!i.ref)continue;
      if(except?.kind==='inst'&&except.id===i.id)continue;
      if(refKey(i.ref)===k)return{kind:i.title,no:c.no+' / '+F(i.pdate),who:(cust(c.cust)||{}).name||'—'};
    }
  }
  for(const row of S.ledger||[]){
    if(!row.ref)continue;
    if(except?.kind==='ledger'&&except.id===row.id)continue;
    if(refKey(row.ref)===k){
      const p=(S.parties||[]).find(x=>x.id===row.party);
      return{kind:'حسابداری',no:row.desc||'',who:p?.name||'—'};
    }
  }
  return null;
}
function assertCustUniq(v,exceptId){
  v.postal=N(v.postal||'').trim();
  v.nick=String(v.nick||'').trim();
  if(v.postal&&!/^\d{10}$/.test(v.postal)){toast('کد پستی باید ده رقم باشد');return false}
  const nid=digKey(v.nid),phone=digKey(v.phone);
  if(!nid){toast('کد ملی را وارد کنید');return false}
  if(nid.length<8||nid.length>14){toast('کد ملی معتبر نیست');return false}
  if(!phone){toast('شماره تماس را وارد کنید');return false}
  if(phone.length<8||phone.length>15){toast('شماره تماس معتبر نیست');return false}
  const byNid=findCustByNid(nid,exceptId);
  if(byNid){toast(`کد ملی «${F(nid)}» تکراری است — قبلاً برای مشتری «${custLabel(byNid)}» ثبت شده`);return false}
  const byPhone=findCustByPhone(phone,exceptId);
  if(byPhone){toast(`شماره تماس «${F(phone)}» تکراری است — قبلاً برای مشتری «${custLabel(byPhone)}» ثبت شده`);return false}
  v.nid=nid;v.phone=phone;if(v.bc!=null)v.bc=digKey(v.bc)||v.bc;
  return true;
}
function assertLeadPhone(phone,exceptId){
  const p=digKey(phone);
  if(!p){toast('شماره تماس را وارد کنید');return null}
  if(p.length<8||p.length>15){toast('شماره تماس معتبر نیست');return null}
  const self=(S.leads||[]).find(l=>l.id===exceptId);
  const lead=(S.leads||[]).find(l=>l.id!==exceptId&&!l.cust&&digKey(l.phone)===p);
  if(lead){toast(`شماره تماس «${F(p)}» تکراری است — قبلاً برای سرنخ «${lead.name}» ثبت شده`);return null}
  // سرنخ تبدیل‌شده می‌تواند همان موبایل مشتری لینک‌شده را نگه دارد
  if(!(self&&self.cust)){
    const cu=findCustByPhone(p);
    if(cu){toast(`شماره تماس «${F(p)}» تکراری است — قبلاً برای مشتری «${cu.name}» ثبت شده`);return null}
  }
  return p;
}
function assertPayRef(ref,except){
  const raw=String(ref||'').trim();
  if(!raw)return true;
  const hit=findPayRefHit(raw,except);
  if(!hit)return true;
  toast(`شماره پیگیری «${F(raw)}» تکراری است — قبلاً در ${hit.kind}${hit.no?' '+hit.no:''}${hit.who?' ('+hit.who+')':''} ثبت شده`);
  return false;
}
const CF=[{k:'name',l:'نام و نام خانوادگی / شرکت',r:1,w:1},{k:'nick',l:'نام مستعار'},{k:'father',l:'نام پدر'},{k:'nid',l:'کد ملی / شناسه ملی',r:1},{k:'bc',l:'شماره شناسنامه'},{k:'birth',l:'تاریخ تولد',j:1,clearable:true,maxToday:true},{k:'postal',l:'کد پستی',t:'fa'},{k:'phone',l:'شماره همراه',r:1,w:1},{k:'addr',l:'نشانی',t:'area',w:1}];
const addCu=done=>{if(!op('customer_create')||!canAct('cust_write'))return toast('اجازه ثبت مشتری ندارید');return form('مشتری جدید',CF,{_sub:'مشخصات هویتی و راه ارتباطی مشتری.',_okLabel:'ثبت مشتری'},v=>{
  if(!assertCustUniq(v))return false;
  askConfirm({title:'تأیید ثبت مشتری',body:`<p>مشتری <b>${esc(custLabel(v))}</b> با کد ملی <b>${F(v.nid)}</b> ثبت شود؟</p>`},async()=>{
    const customer={id:uid(),...v,kyc:{},notes:[],openedBy:actor(),openedAt:new Date().toISOString()};S.customers.push(customer);render();
    if(!(await persistOk('مشتری در پایگاه داده ذخیره شد')))return false;
    if(typeof done==='function'){done(customer);return false}
    return true;
  });
  return false;
})};
const editCu=id=>{if(!canAct('cust_write'))return toast('اجازه ویرایش مشتری ندارید');return form('ویرایش مشتری',CF,{...cust(id),_sub:'مشخصات هویتی و راه ارتباطی مشتری.'},v=>{
  if(!assertCustUniq(v,id))return false;
  askConfirm({title:'تأیید ذخیره مشتری',body:`<p>تغییرات مشتری <b>${esc(custLabel(v))}</b> ذخیره شود؟</p>`},async()=>{
    Object.assign(cust(id),v);render();
    return persistOk('مشتری در پایگاه داده ذخیره شد');
  });
  return false;
})};
function delCu(id){if(!op('customer_remove'))return toast('اجازه این عملیات را ندارید');
  if(S.contracts.some(c=>c.owners?.length>1&&c.owners.some(o=>o.customer===id)))return toast('ابتدا سهم این مشتری را در قرارداد مشترک بررسی کنید.');
  if(S.contracts.some(c=>c.cust!==id&&(c.transfers?.some(t=>t.from===id||t.to===id)||c.inst.some(i=>i.parts?.some(p=>p.owner===id)))))return toast('این مشتری در سابقه انتقال یا پرداخت یک قرارداد دیگر ثبت شده است.');
  if(!canAct('cust_write'))return toast('اجازه حذف ندارید');
  const c=cust(id);if(!c?.id)return;
  const cs=S.contracts.filter(x=>x.cust==id);
  const rs=S.reservations.filter(x=>x.cust==id);
  const ls=S.leads.filter(x=>x.cust==id);
  const parties=(S.parties||[]).filter(p=>p.custId===id);
  const ledgers=parties.length?(S.ledger||[]).filter(r=>parties.some(p=>p.id===r.party)).length:0;
  const checks=parties.length?(S.checks||[]).filter(ch=>parties.some(p=>p.id===ch.party)).length:0;
  askConfirm({
    title:'حذف کامل پرونده مشتری',
    body:`<p>مشتری <b>${esc(custLabel(c))}</b> و همه پرونده‌های وابسته حذف شود؟</p>${delSummary([
      {n:cs.length,l:'قرارداد'},
      {n:rs.length,l:'رزرو'},
      {n:ls.length,l:'پیوند سرنخ (جدا می‌شود)'},
      {n:parties.length,l:'پرونده حسابداری'},
      {n:ledgers,l:'تراکنش دفترکل'},
      {n:checks,l:'چک'},
    ])}`,
    okLabel:'بله، حذف کامل',
    danger:true,
  },async()=>{
    const contractIds=cs.map(x=>x.id),reservationIds=rs.map(x=>x.id);
    cs.forEach(removeContractCore);
    rs.forEach(removeReservationCore);
    S.leads.forEach(l=>{if(l.cust===id)l.cust=''});
    (S.appointments||[]).forEach(a=>{if(a.cust===id){a.cust='';if(a.withKind==='cust')a.withKind='other'}});
    removeAcctForCustomer(id);
    dropLocalCases(x=>x.customer?.id===id);
    S.customers=S.customers.filter(x=>x.id!=id);
    if(!await persistOk())return false;
    
    if(V.n==='cv'&&V.id===id)go('cust');else render();
    toast('مشتری و وابستگی‌ها حذف شد');
    return true;
  });
}
// قراردادها
const unitOpts=pre=>S.projects.flatMap(p=>p.units.filter(u=>u.st=='free'||p.id+'|'+u.id==pre).map(u=>[p.id+'|'+u.id,`${p.name} – واحد ${u.no||('بدون شماره · '+u.id)} (${F(u.area)} م²)`]));
let CONT_UI={proj:'all',flt:'all',q:'',sort:'due'};
const CONT_FILTERS=[['all','همه'],['active','جاری'],['near','سررسید نزدیک'],['overdue','معوق'],['settled','تسویه‌شده']];
const contBil=n=>{const v=Number(n)||0;return F((v/1e9).toFixed(1)).replace('.','٫')};
const contAmt=n=>F(Math.round(Number(n)||0).toLocaleString('en-US'));
const contIcon=(k,s=18,w=1.7)=>{
  const P={plus:'M12 5v14M5 12h14',search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-3.5-3.5',chevL:'m15 6-6 6 6 6'};
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${P[k]||''}"/></svg>`;
};
function contKind(c){
  const unpaid=(c.inst||[]).filter(i=>!i.paid);
  if(!unpaid.length)return paidSum(c)>=Number(c.total||0)?'settled':'pending';
  if(unpaid.some(i=>diff(i.date)<0))return'overdue';
  if(unpaid.some(i=>diff(i.date)<=7))return'near';
  return'active';
}
function contLateCount(c){return(c.inst||[]).filter(i=>!i.paid&&diff(i.date)<0).length}
function contNextDue(c){
  const unpaid=(c.inst||[]).filter(i=>!i.paid&&i.date).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  return unpaid[0]?.date||null;
}
function contStatus(c){
  const st=contKind(c),late=contLateCount(c);
  if(st==='settled')return{k:'ok',l:'تسویه کامل',st};
  if(st==='pending')return{k:'warn',l:'در انتظار برنامه پرداخت',st};
  if(st==='overdue')return{k:'bad',l:F(late)+' قسط معوق',st,late};
  if(st==='near')return{k:'warn',l:'سررسید نزدیک',st};
  return{k:'ok',l:'جاری',st};
}
function contInFilter(c,f){
  const st=contKind(c);
  if(f==='all')return true;
  if(f==='active')return st==='active'||st==='pending';
  return st===f;
}
function contUnitLabel(c){
  const u=unitOf(c.proj,c.unit);
  return'واحد '+(u.no||'بدون شماره');
}
function setContProj(id){CONT_UI.proj=id||'all';CONT_UI.flt='all';render()}
function setContFilter(f){CONT_UI.flt=f||'all';render()}
function setContSort(v){CONT_UI.sort=v||'due';render()}
function setContQuery(v){
  CONT_UI.q=v||'';
  const root=document.querySelector('#main .cont-ui');
  if(!root)return render();
  const pos=document.activeElement===root.querySelector('#contQ')?root.querySelector('#contQ').selectionStart:null;
  render();
  const q=document.querySelector('#contQ');
  if(q&&pos!=null){q.focus();try{q.setSelectionRange(pos,pos)}catch(e){}}
}
function resetContFilters(){CONT_UI.q='';CONT_UI.flt='all';render()}
function contRowHtml(c){
  const paid=paidSum(c),total=Number(c.total)||0,rem=Math.max(0,total-paid);
  const pct=total?Math.min(100,Math.round(100*paid/total)):0;
  const status=contStatus(c),st=status.st,due=contNextDue(c);
  const owners=ownerList(c);
  const party=custLabel(cust(c.cust));
  const share=owners.find(o=>o.customer===c.cust)?.share??owners[0]?.share??6000;
  const partySub=owners.length>1?`${F(owners.length)} شریک · ${F(share/1000)} دانگ`:`${F(share/1000)} دانگ`;
  const dueTxt=st==='settled'?'':st==='pending'?'سررسید تعیین نشده':st==='overdue'&&due?`سررسید گذشته ${F(due)}`:due?`سررسید ${F(due)}`:'';
  const search=N([contUnitLabel(c),c.no,party,typeName(c.type),(proj(c.proj)||{}).name||'',...(owners.map(o=>custLabel(cust(o.customer))))].join(' '));
  return `<button type="button" class="row" data-id="${esc(c.id)}" data-s="${esc(search)}" onclick="go('cd','${c.id}')">
    <span class="party"><b>${esc(party)}</b><small>${esc(partySub)}</small></span>
    <span class="main"><span class="ov">${esc(typeName(c.type))}</span><span class="tt">${esc(F(contUnitLabel(c)))}</span><span class="cno"><bdi>${esc(F(c.no))}</bdi></span></span>
    <span class="money"><span class="amt num">${contAmt(total)}<em>تومان</em></span>
      <span class="pg"><span class="bar2"><i style="width:${pct}%"></i></span><span class="num">${F(pct)}٪</span></span>
      <span class="rest num">${rem?`مانده ${contAmt(rem)}`:'مانده‌ای ندارد'}</span></span>
    <span class="stc"><span class="st ${st}">${esc(status.l)}</span>${dueTxt?`<span class="due num ${st==='overdue'?'bad':''}">${dueTxt}</span>`:''}</span>
    <span class="chev">${contIcon('chevL',16,1.8)}</span></button>`;
}
function cont(){
  const projects=S.projects||[];
  const all=S.contracts||[];
  const ui=CONT_UI;
  const scope=ui.proj==='all'?all:all.filter(c=>c.proj===ui.proj);
  const tot=sum(scope,c=>Number(c.total)||0);
  const paid=sum(scope,paidSum);
  const lateN=scope.filter(c=>contKind(c)==='overdue').length;
  const qq=N(ui.q).toLowerCase().trim();
  const cmp={
    due:(a,b)=>(contNextDue(a)||'۹')<(contNextDue(b)||'۹')?-1:1,
    amount:(a,b)=>(Number(b.total)||0)-(Number(a.total)||0),
    rem:(a,b)=>((Number(b.total)||0)-paidSum(b))-((Number(a.total)||0)-paidSum(a)),
    new:(a,b)=>String(a.date||'')<String(b.date||'')?1:-1
  };
  const list=scope.filter(c=>contInFilter(c,ui.flt)&&(!qq||N([contUnitLabel(c),c.no,custLabel(cust(c.cust)),(proj(c.proj)||{}).name||'',typeName(c.type),...ownerList(c).map(o=>custLabel(cust(o.customer)))].join(' ')).toLowerCase().includes(qq)))
    .sort(cmp[ui.sort]||cmp.due);
  const groups=(ui.proj==='all'?projects:projects.filter(p=>p.id===ui.proj))
    .map(p=>[p,list.filter(c=>c.proj===p.id)])
    .filter(g=>g[1].length);
  const orphan=list.filter(c=>!projects.some(p=>p.id===c.proj));
  if(orphan.length)groups.push([{id:'',name:'بدون پروژه'},orphan]);
  const pjItem=(id,name,rows)=>`<button type="button" class="pj ${ui.proj===id?'cur':''}" data-p="${esc(id)}" aria-current="${ui.proj===id}" onclick="setContProj('${esc(id)}')"><span class="nm">${esc(name)}</span>${rows.some(c=>contKind(c)==='overdue')?'<span class="al" title="دارای قسط معوق"></span>':''}<span class="n num">${F(rows.length)}</span></button>`;
  const colsH=`<div class="cols"><span>طرف قرارداد</span><span>واحد</span><span>مبلغ و وصول</span><span>وضعیت</span><span></span></div>`;
  const drafts=canAct('cont_add')||canAct('cont_edit')?draftList():'';
  const draftN=(S.cfg.drafts||[]).length;
  return `<div class="cont-ui">
    <header class="head">
      <div><h1>قراردادها</h1><p class="num">${F(all.length)} قرارداد ثبت‌شده در ${F(projects.length)} پروژه</p></div>
      <div class="head-acts">
        ${(canAct('cont_add')||canAct('cont_edit'))?`<button type="button" class="btn" onclick="document.querySelector('.cont-ui .file-fold')?.scrollIntoView({behavior:'smooth'})">پیش‌نویس‌ها${draftN?`<span class="cnt">${F(draftN)}</span>`:''}</button>`:''}
        ${canAct('cont_add')?`<button type="button" class="btn pri" onclick="addC()">${contIcon('plus',16,2)}قرارداد جدید</button>`:''}
      </div>
    </header>
    ${drafts}
    <div class="layout">
      <nav class="nav" aria-label="پروژه‌ها"><div class="nav-t"><span>پروژه‌ها</span></div>${pjItem('all','همه پروژه‌ها',all)}<div class="pj-sep"></div>${projects.map(p=>pjItem(p.id,p.name,all.filter(c=>c.proj===p.id))).join('')}</nav>
      <div class="cont-body">
        <div class="scope"><h2>${ui.proj==='all'?'همه پروژه‌ها':esc((proj(ui.proj)||{}).name||'پروژه')}</h2><small class="num">${F(scope.length)} قرارداد</small></div>
        <section class="kpi" aria-label="خلاصه">
          <div><small>مجموع قراردادها</small><b class="num">${contBil(tot)}<em>میلیارد تومان</em></b></div>
          <div><small>وصول‌شده</small><b class="num">${contBil(paid)}<em>میلیارد تومان</em></b><div class="sub num">${tot?F(Math.round(paid/tot*100))+'٪ از کل':'—'}</div></div>
          <div><small>مانده</small><b class="num">${contBil(Math.max(0,tot-paid))}<em>میلیارد تومان</em></b></div>
          <div><small>قرارداد معوق</small><b class="num">${F(lateN)}</b><div class="sub">${lateN?`<span class="hint-late">نیازمند پیگیری</span>`:'بدون معوقه'}</div></div>
        </section>
        <div class="bar">
          <label class="search">${contIcon('search',17)}<input id="contQ" type="search" value="${esc(ui.q)}" placeholder="جستجوی واحد، شماره قرارداد یا نام طرف قرارداد…" aria-label="جستجو" oninput="setContQuery(this.value)"></label>
          <label class="sort"><span>مرتب‌سازی</span><select id="contSort" onchange="setContSort(this.value)">
            <option value="due" ${ui.sort==='due'?'selected':''}>نزدیک‌ترین سررسید</option>
            <option value="amount" ${ui.sort==='amount'?'selected':''}>بیشترین مبلغ</option>
            <option value="rem" ${ui.sort==='rem'?'selected':''}>بیشترین مانده</option>
            <option value="new" ${ui.sort==='new'?'selected':''}>جدیدترین</option>
          </select></label>
        </div>
        <div class="chips" role="tablist">${CONT_FILTERS.map(([k,l])=>{const n=scope.filter(c=>contInFilter(c,k)).length;return`<button type="button" class="cchip ${ui.flt===k?'cur':''}" role="tab" aria-selected="${ui.flt===k}" onclick="setContFilter('${k}')"><span>${l}</span><em class="num">${F(n)}</em></button>`}).join('')}</div>
        ${all.length?(groups.length?groups.map(([p,items])=>{
          const rem=sum(items,c=>Math.max(0,(Number(c.total)||0)-paidSum(c)));
          return `<section class="grp">
            <div class="grp-h"><h3>${esc(p.name)}<span class="num">${F(items.length)} قرارداد</span></h3>
              <div class="meta num"><span>مانده <b>${contBil(rem)} میلیارد تومان</b></span>${ui.proj==='all'&&p.id?`<button type="button" class="link" onclick="setContProj('${esc(p.id)}')">فقط این پروژه</button>`:''}</div></div>
            <div class="card">${colsH}${items.map(contRowHtml).join('')}</div></section>`;
        }).join(''):`<div class="card empty"><h3>قراردادی پیدا نشد</h3><p>جستجو یا فیلتر را تغییر دهید.</p><button type="button" class="btn" onclick="resetContFilters()">پاک کردن فیلترها</button></div>`)
        :`<div class="card empty"><h3>هنوز قراردادی ثبت نشده است</h3><p>اولین قرارداد را ثبت کنید.</p>${canAct('cont_add')?`<button type="button" class="btn pri" onclick="addC()">${contIcon('plus',16,2)}قرارداد جدید</button>`:''}</div>`}
      </div>
    </div>
  </div>`;
}
const INST_EXTRA_PCT=27,INST_PROFIT_PCT=24;
function calcInstPrice(base,extraOn,profitOn,extraPct,profitPct){
  const b=Math.max(0,num(base));
  const ep=extraPct==null?INST_EXTRA_PCT:num(extraPct);
  const pp=profitPct==null?INST_PROFIT_PCT:num(profitPct);
  const extraAmt=extraOn?Math.round(b*ep/100):0;
  const afterExtra=b+extraAmt;
  const profitAmt=profitOn?Math.round(afterExtra*pp/100):0;
  return{base:b,extraOn:!!extraOn,extraPct:ep,extraAmt,afterExtra,profitOn:!!profitOn,profitPct:pp,profitAmt,total:afterExtra+profitAmt};
}
function contractPricePanelHtml(extraPct=INST_EXTRA_PCT,profitPct=INST_PROFIT_PCT){
  return `<div class=cprice id=cprice data-extra-pct="${extraPct}" data-profit-pct="${profitPct}">
    <div class=cprice-h>مدل پرداخت اقساطی</div>
    <p class=fd style="margin:0 0 8px">اگر خریدار اقساطی پرداخت می‌کند، هر مورد را جدا تیک بزنید تا به مبلغ اضافه شود.</p>
    <label class=cprice-row>
      <span class=cprice-chk><input type=checkbox name=extraOn> هزینه مازاد اقساطی <b>${F(extraPct)}٪</b> از قیمت پایه</span>
      <strong data-extra>اعمال نشده</strong>
    </label>
    <div class=cprice-sub data-after-extra hidden>مبلغ پس از هزینه مازاد: <b></b></div>
    <label class=cprice-row>
      <span class=cprice-chk><input type=checkbox name=profitOn> سود اقساطی <b>${F(profitPct)}٪</b> از مبلغ به‌روزشده</span>
      <strong data-profit>اعمال نشده</strong>
    </label>
    <div class=cprice-final>مبلغ نهایی قرارداد <b data-final>۰</b> <span>تومان</span></div>
    <input type=hidden name=total value="">
  </div>`;
}
function syncContractPrice(m){
  if(!m)return null;
  const fm=v=>v?F((+v).toLocaleString('en')).replace(/,/g,'٬'):'';
  const base=num(m.querySelector('[name=base]')?.value);
  const extraOn=!!m.querySelector('[name=extraOn]')?.checked;
  const profitOn=!!m.querySelector('[name=profitOn]')?.checked;
  const root=m.querySelector('#cprice');
  const r=calcInstPrice(base,extraOn,profitOn,root?.dataset.extraPct,root?.dataset.profitPct);
  if(root){
    const ex=root.querySelector('[data-extra]');
    const pr=root.querySelector('[data-profit]');
    const ae=root.querySelector('[data-after-extra]');
    const fin=root.querySelector('[data-final]');
    if(ex)ex.textContent=r.extraOn?`+ ${money(r.extraAmt)} تومان`:'اعمال نشده';
    if(ae){ae.hidden=!r.extraOn;const b=ae.querySelector('b');if(b)b.textContent=`${money(r.afterExtra)} تومان`}
    if(pr)pr.textContent=r.profitOn?`+ ${money(r.profitAmt)} تومان`:'اعمال نشده';
    if(fin)fin.textContent=money(r.total);
  }
  const tot=m.querySelector('[name=total]');
  if(tot)tot.value=fm(r.total);
  syncPayPlan(m);
  return r;
}
function contractPriceSummaryHtml(r){
  if(!r)return '';
  const rows=[`<div><span>قیمت پایه</span><b>${money(r.base)} تومان</b></div>`];
  if(r.extraOn)rows.push(`<div><span>هزینه مازاد ${F(r.extraPct)}٪</span><b>+ ${money(r.extraAmt)} تومان</b></div>`);
  if(r.profitOn)rows.push(`<div><span>سود ${F(r.profitPct)}٪</span><b>+ ${money(r.profitAmt)} تومان</b></div>`);
  rows.push(`<div class=cprice-sum-final><span>مبلغ نهایی</span><b>${money(r.total)} تومان</b></div>`);
  return `<div class=cprice-sum>${rows.join('')}</div>`;
}
function addC(pre){pre=pre||{};
 if(pre.editId?!canAct('cont_edit'):!canAct('cont_add'))return toast(pre.editId?'اجازه ویرایش قرارداد ندارید':'اجازه ثبت قرارداد ندارید');
 const firstUnit=pre.unit||'';
 const [fp,fu]=String(firstUnit).split('|');
 const startBase=pre.base!=null?num(pre.base):pre.total!=null&&pre.total!==''?num(pre.total):unitSaleTotal(unitOf(fp,fu));
 const editing=S.contracts.find(c=>c.id===pre.editId);
 form(editing?'ویرایش قرارداد '+esc(editing.no):'قرارداد جدید',[
  section('ملک و خریداران'),
  {k:'project',l:'پروژه',r:1,t:'select',o:[['','انتخاب پروژه'],...S.projects.map(p=>[p.id,p.name])]},
  {k:'unit',l:'واحد',r:1,t:'select',o:unitOpts(pre.unit),on:(m,f)=>{if(f&&pre.total!=null&&pre.total!==''){syncContractPrice(m);return}const[a,b]=m.querySelector('[name=unit]').value.split('|');setM(m,'base',unitSaleTotal(unitOf(a,b)));syncContractPrice(m)}},
  {k:'cust',l:'خریدار',r:1,t:'select',o:[['','انتخاب مشتری'],...S.customers.map(c=>[c.id,custLabel(c)+' – '+c.nid])]},
  {t:'html',html:'<div id="ownerArea"></div>'},section('مشخصات قرارداد'),
  ...(editing?[{k:'no',l:'شماره قرارداد',r:1}]:[]),
  {k:'type',l:'نوع قرارداد',t:'select',o:Object.entries(TYPES).map(([k,v])=>[k,v.name])},
  bankField(),{k:'depositLabel',l:'عنوان پرداخت اولیه',t:'select',d:depositDefault,o:[[depositDefault,depositDefault],['قرض‌الحسنه','قرض‌الحسنه']]},
  {k:'date',l:'تاریخ قرارداد',d:todayJ(),r:1,j:1},
  section('قیمت و برنامه پرداخت'),{k:'base',l:'قیمت پایه واحد (تومان)',t:'money',r:1,on:(m)=>syncContractPrice(m)},
  {t:'html',html:'<details class=price-options><summary>هزینه و سود اقساطی (اختیاری)</summary>'+contractPricePanelHtml(editing?.extraPct,editing?.profitPct)+'</details>'},
  {k:'extraOn',t:'check',skipRender:1,on:(m)=>syncContractPrice(m)},
  {k:'profitOn',t:'check',skipRender:1,on:(m)=>syncContractPrice(m)},
  {k:'total',t:'money',skipRender:1,r:1,l:'قیمت تمام‌شده واحد'},
  {t:'html',html:payBreakdownPanelHtml({existing:!!editing,reservation:!!pre.resId})},
  {k:'down',t:'money',skipRender:1,l:'پیش‌پرداخت',on:m=>syncPayPlan(m)},
  ...(!editing&&!pre.resId&&(canAct('pay_add'))?[{...checkField(m=>m.querySelector('[name=cust]').value,{amount:'initialAmount',ref:'downRef',bank:'initialBank'}),skipRender:true}]:[]),
  {k:'initialAmount',t:'money',skipRender:1},{k:'initialBank',skipRender:1},{k:'ddate',j:1,skipRender:1,l:'تاریخ پرداخت پیش‌پرداخت'},
  {k:'downRef',t:'fa',skipRender:1,l:'شماره پیگیری پرداخت اولیه'},
  {k:'cash',t:'money',skipRender:1,l:'تسویه نقدی',d:0,on:m=>syncPayPlan(m)},
  {k:'cashDate',j:1,skipRender:1,l:'سررسید تسویه نقدی',d:addM(todayJ(),12)},
  {k:'installBudget',skipRender:1,t:'money',l:'سهم اقساط',on:m=>syncPayPlan(m)},
  {k:'count',skipRender:1,l:'تعداد اقساط',d:'0',on:m=>syncPayPlan(m)},
  {k:'first',j:1,skipRender:1,l:'تاریخ اولین قسط',d:addM(todayJ(),1)},
  {k:'step',skipRender:1,l:'فاصله اقساط',d:'1'},
  {k:'latePctDaily',l:'جریمه دیرکرد روزانه (٪ از مبلغ قسط)',d:'0'},
  {k:'dur',l:'مدت قرارداد / تحویل (ماه)',d:'12'},
  {k:'note',l:'توضیحات',t:'area',w:1}
 ],{type:'lease',extraOn:false,profitOn:false,...pre,base:startBase,total:startBase,cash:pre.cash||0,count:pre.count??'0',_boxClass:'box-wide',_sub:editing?'ویرایش ملک، خریدار و برنامه پرداخت.':'ملک، خریدار و برنامه پرداخت را مشخص کنید.',_okLabel:editing?'ذخیره قرارداد':'ثبت قرارداد'},v=>{
 const owners=readOwnership(v.cust);if(!owners)return false;
 const price=calcInstPrice(v.base,v.extraOn,v.profitOn,editing?.extraPct,editing?.profitPct);
 v.total=price.total;
 if(!(v.total>0)){toast('قیمت تمام‌شده واحد معتبر نیست');return false}
 const cash=Math.max(0,num(v.cash)),down=Math.max(0,num(v.down));
 const nCount=Math.max(0,parseInt(N(v.count))||0);
 if([v.down,v.cash,v.installBudget].some(x=>x<0)||down+cash+num(v.installBudget)>v.total||nCount>499||!Number.isInteger(num(v.count))||num(v.count)<0||(nCount>0&&(!Number.isSafeInteger(num(v.step))||num(v.step)<1))){toast('پیش‌پرداخت، نقدی یا تعداد اقساط معتبر نیست');return false}
 const [selectedProject,selectedUnit]=v.unit.split('|');
 const reservation=pre.resId&&S.reservations.find(r=>r.id===pre.resId);
 if(pre.resId&&(!reservation||reservation.st!=='active'||reservation.proj!==selectedProject||reservation.unit!==selectedUnit||reservation.cust!==v.cust||num(v.down)<sum(reservation.pays,p=>p.amt))){toast('مشخصات یا وجه رزرو تغییر کرده است؛ تبدیل را از پرونده همان رزرو شروع کنید.');return false}
 if(editing)return updateAgreement(editing,v,owners,price);
 if(!reservation&&unitOf(selectedProject,selectedUnit).st!=='free'){toast('واحد انتخاب‌شده آزاد نیست');return false}
 if(v.down<0||v.cash<0||v.installBudget<0){toast('مبلغ منفی معتبر نیست');return false}
 const canPay=canAct('pay_add');
 const initial=num(v.initialAmount);
 if(reservation&&reservation.pays.length&&!canPay){toast('برای انتقال وجوه رزرو به قرارداد، دسترسی ثبت پرداخت لازم است.');return false}
 if(initial||v.ddate||v.downRef||v.initialBank){
   if(!canPay||reservation||!Number.isSafeInteger(initial)||initial<=0||initial>down||!normJ(v.ddate)||!v.downRef){toast('برای واریز اولیه، مبلغ تا سقف پیش‌پرداخت، تاریخ و شماره پیگیری را کامل کنید.');return false}
   if(!assertPayRef(v.downRef))return false;
 }
 if(cash&&!normJ(v.cashDate)){toast('سررسید تسویه نقدی را وارد کنید');return false}
 if(nCount>0&&!normJ(v.first)){toast('تاریخ اولین قسط را انتخاب کنید');return false}
 const[pid,unit]=v.unit.split('|'),rest=num(v.installBudget)||Math.max(0,v.total-down-cash),n=rest?nCount:0,step=Math.max(1,parseInt(N(v.step))||1),each=n?Math.floor(rest/n):0,inst=[];if(n>rest||n+Number(!!cash)+Number(!!down)>500){toast('تعداد اقساط با مبلغ و سقف ردیف‌ها سازگار نیست');return false};
 if(down){
  const paidFromReserve=reservation?rPaid(reservation):0;
  const amount=initial||paidFromReserve;
  const parts=reservation?reservation.pays.filter(p=>p.amt>0).map(p=>({
    id:uid(),amt:p.amt,date:p.date,ref:'',reservePayId:p.id,owner:v.cust,name:p.payer||cust(v.cust).name,
    fee:0,note:'انتقال از رزرو '+reservation.no,...(p.accountId?{accountId:p.accountId}:{})
  })):initial?[{id:uid(),amt:initial,date:v.ddate,ref:v.downRef,paymentCheck:v.paymentCheck,owner:v.cust,name:cust(v.cust).name,fee:0,note:'',...(v.initialBank?{accountId:v.initialBank}:{})}]:[];
  parts.sort((a,b)=>a.date.localeCompare(b.date));
  inst.push({id:uid(),kind:'deposit',title:v.type==='lease'?v.depositLabel:depositDefault,amt:down,date:'',parts,paid:amount===down,pdate:parts.at(-1)?.date||'',ref:parts.at(-1)?.ref||'',lateDays:0,lateCalc:0,lateFee:0,lateNote:''});
 }
 for(let i=0;i<n;i++){
  const d=addM(v.first,i*step);
  inst.push({id:uid(),title:'قسط '+F(i+1),amt:i==n-1?rest-each*(n-1):each,date:d,paid:false,pdate:'',ref:'',lateDays:0,lateCalc:0,lateFee:0,lateNote:''});
 }
 if(cash)inst.push({id:uid(),kind:'lump',title:'الباقی نقدی',amt:cash,date:normJ(v.cashDate)||addM(v.first||v.date,Math.max(1,n)*step),paid:false,pdate:'',ref:'',lateDays:0,lateCalc:0,lateFee:0,lateNote:''});
 askConfirm({title:`ثبت قرارداد برای ${esc(cust(v.cust).name)}؟`,body:`<p>پس از ثبت، برنامه پرداخت قابل ویرایش خواهد بود.</p>${contractPriceSummaryHtml(price)}`,rows:[['قیمت تمام‌شده',money(v.total)],['پیش‌پرداخت',money(down)],['اقساط'+(n?` (${F(n)} قسط)`:''),money(rest)],['تسویه نقدی',money(cash)]],okLabel:'تأیید و ثبت'},async()=>{
  S.contracts.push({
    id:uid(),no:'ق-'+F(nextSeq('cn')),type:v.type,cust:v.cust,owners,proj:pid,unit,date:v.date,
    total:v.total,installBudget:num(v.installBudget)||undefined,reservationId:pre.resId||'',accountId:v.accountId,doc:bankDoc(v.accountId),depositLabel:v.type==='lease'?v.depositLabel:depositDefault,baseTotal:price.base,
    extraOn:price.extraOn,extraPct:price.extraPct,extraAmt:price.extraAmt,
    profitOn:price.profitOn,profitPct:price.profitPct,profitAmt:price.profitAmt,
    dur:v.dur,note:v.note,latePctDaily:num(v.latePctDaily),autoMode:'all',inst
  });
  if(pre.draftId)S.cfg.drafts=(S.cfg.drafts||[]).filter(d=>d.id!==pre.draftId);
  setSt(pid,unit,'sold');if(pre.resId){const r=S.reservations.find(x=>x.id==pre.resId);r.st='conv';r.pays.forEach(p=>p.s='used');lg(r,'تبدیل به قرارداد؛ وجوه پرداختی در قرارداد مصرف شد')}
  go('cont');
  return persistOk('قرارداد در پایگاه داده ذخیره شد');
 });return false});dealTools(pre,editing,'contract');syncContractPrice($('#modal'));syncPayPlan($('#modal'))}
function installmentEditForm(c,i){
  const ownPct=i.latePctDaily!=null&&i.latePctDaily!=='';
  const isDep=i.kind==='deposit'||/پیش.پرداخت|قرض.الحسنه/.test(i.title||'');
  const isLump=i.kind==='lump'||(typeof isLumpInst==='function'&&isLumpInst(i));
  const kind=isDep?'deposit':isLump?'lump':'';
    return `<article class="install-line ic edit" data-inst-edit="${i.id}">
      <div class=uc-edit-grid>
        <label class=span2>شرح قسط<input id=ie_title value="${esc(i.title||'')}"></label>
        <label>مبلغ<input id=ie_amt class=fa-num inputmode=numeric lang=fa value="${esc(money(i.amt))}" oninput="fmtIn(this);ensureMoneyWords(this)"><small class=money-words>${esc(moneyWordsHint(i.amt))}</small></label>
        <label>سررسید<input id=ie_date data-clearable="1" readonly style="cursor:pointer" value="${F(i.date)}" onclick="dpick(this)"></label>
        <label>جریمه دیرکرد روزانه (٪)<input id=ie_latepct inputmode=decimal placeholder="خالی = ${F(c.latePctDaily||0)}٪ قرارداد" value="${ownPct?esc(F(String(i.latePctDaily))):''}"></label>
        <label class=span2>نوع ردیف<select id=ie_kind>
          <option value="" ${!kind?'selected':''}>قسط عادی</option>
          <option value="deposit" ${kind==='deposit'?'selected':''}>پیش‌پرداخت / قرض‌الحسنه</option>
          <option value="lump" ${kind==='lump'?'selected':''}>الباقی نقدی</option>
        </select></label>
      </div>
      <div class=uc-actions>
        <button class=pri onclick="saveInstEdit('${i.id}')">ذخیره قسط</button>
        <button onclick="cancelInstEdit()">انصراف</button>
      </div>
    </article>`;
}
/* cd() lives in cdd.js — contract dossier mock UI wired to live data */
const gi=id=>{for(const c of S.contracts){const i=c.inst.find(x=>x.id==id);if(i)return[c,i]}};
function focusInstEdit(){
  const el=document.querySelector('[data-inst-edit] #ie_title')||document.querySelector('#ie_title');
  el?.scrollIntoView({block:'center',behavior:'smooth'});
  el?.focus();
}
function startInstEdit(id){
  INST_EDIT=id;V.openRow=id;V.tab='sch';V.sub='';
  const pair=gi(id);
  if(pair&&isYearInst(pair[1])){
    const y=instYearOf(pair[0],pair[1]);
    if(y){V.openYears=[...(V.openYears||[]).filter(x=>x!==String(y)),String(y)];V.instOpen=true}
  }
  render();focusInstEdit();
}
function cancelInstEdit(){
  if(INST_EDIT){
    const pair=gi(INST_EDIT);
    if(pair&&isEmptyDraftInst(pair[1])){pair[0].inst=pair[0].inst.filter(x=>x.id!==INST_EDIT);save()}
  }
  INST_EDIT=null;render();
}
function saveInstEdit(id){
  if(!canAct('cont_edit'))return toast('اجازه ویرایش قرارداد ندارید');
  const pair=gi(id);if(!pair)return;const[c,i]=pair;
  const title=($('#ie_title')?.value||'').trim();
  const amt=num($('#ie_amt')?.value);
  const date=normJ($('#ie_date')?.value||'');
  const kind=($('#ie_kind')?.value||'').trim();
  const lump=kind==='lump';
  const deposit=kind==='deposit';
  const lateRaw=($('#ie_latepct')?.value||'').trim();
  if(!title)return toast('شرح قسط را وارد کنید');
  if(!date&&(lump||$('#ie_date')?.value.trim()))return toast('سررسید معتبر نیست');
  const previousYear=instYearOf(c,i);
  if(!(amt>0))return toast('مبلغ قسط باید مثبت باشد');
  if(amt<recorded(i))return toast('مبلغ کمتر از واریزهای ثبت‌شده است');
  const draft=structuredClone(c),changed=draft.inst.find(row=>row.id===id);
  const old=changed.amt;
  Object.assign(changed,{amt,date,title,kind});
  if(amt!==old&&!changed.paid&&!lump&&!deposit)redist(draft,changed,old);
  const warning=budgetWarning(c,payParts(c).gap-payParts(draft).gap);
  askConfirm(warning||{title:'تأیید ذخیره قسط',body:`<p>«${esc(title)}» به مبلغ <b>${T(amt)}</b> ذخیره شود؟</p>`},()=>{
    const prev=i.amt,mode=autoModeOf(c);
    if(i.paid&&!i.parts)i.parts=receipts(c,i);i.amt=amt;i.date=date;i.kind=deposit?'deposit':lump?'lump':'';if(i.parts)i.paid=collected(i)>0&&collected(i)>=amt;
    if(lateRaw==='')delete i.latePctDaily;else i.latePctDaily=num(lateRaw);
    if(deposit){i.title=/پیش.پرداخت|قرض.الحسنه/.test(title)?title:(c.depositLabel||depositDefault);delete i.year}
    else if(lump){i.title=/الباقی|نقدی/.test(title)?title:'الباقی نقدی';delete i.year}
    else{
      i.title=(title==='الباقی نقدی'||title===depositDefault||title==='قرض‌الحسنه')?'قسط':title;
      if(previousYear)i.year=previousYear;else delete i.year;
    }
    if(amt!==prev&&mode!=='off'&&!i.paid&&!lump&&!deposit)redist(c,i,prev);
    c.inst.sort(compareInstRows);
    if(c.ed)delete c.ed.c;
    INST_EDIT=null;render();
    return persistOk('قسط در پایگاه داده ذخیره شد');
  });
}
function setI(id,k,v){if(!canAct('cont_edit'))return toast('اجازه ویرایش قرارداد ندارید');const pair=gi(id);if(!pair)return;const[c,i]=pair;if(k=='amt'){const prev=i.amt;i.amt=num(v);if(autoModeOf(c)!=='off'&&!i.paid)redist(c,i,prev)}else if(k=='date'){const d=normJ(v);if(!d)return toast('تاریخ معتبر نیست');i.date=d}else i.title=v;c.inst.sort(compareInstRows);save();render()}
const pay=id=>{if(!canAct('pay_add')&&!canAct('pay_edit'))return toast('اجازه ثبت پرداخت ندارید');payEditor(id)};
const editPay=id=>pay(id);
const unpay=id=>{if(!canAct('pay_edit'))return toast('اجازه تغییر پرداخت ندارید');askConfirm({title:'لغو پرداخت',body:'وضعیت این قسط به «پرداخت‌نشده» برمی‌گردد و جریمه ثبت‌شده پاک می‌شود.',okLabel:'بله، لغو شود',danger:true},async()=>{const pair=gi(id);if(!pair)return false;if(typeof clearInstallmentReceipts==='function')clearInstallmentReceipts(pair[0],pair[1]);else{pair[1].paid=false;pair[1].pdate='';pair[1].ref='';delete pair[1].parts;clearLateFields(pair[1])}render();return persistOk('وضعیت پرداخت به‌روز شد')})};
const delI=id=>{if(!canRemoveSchedule())return toast('اجازه حذف اقساط را ندارید');const pair=gi(id);if(!pair)return;const[c,i]=pair;
  const paidAmt=recorded(i),list=receipts(c,i);
  if(paidAmt&&!canAct('pay_edit'))return toast('حذف قسط وصول‌شده به دسترسی ویرایش پرداخت نیاز دارد');
  const batchNote=typeof installmentBatchDeleteNote==='function'?installmentBatchDeleteNote(c,i):'';
  askConfirm({
    title:`حذف ${i.title||'قسط'} از جدول پرداخت؟`,
    okLabel:'بله، حذف شود',
    danger:true,
    items:[
      ...(paidAmt?[`این قسط واریز دارد؛ با حذف، سابقه پرداخت هم از جدول برداشته می‌شود. (${F(list.length)} واریز · ${money(paidAmt)})`]:[]),
      ...(batchNote?[batchNote]:[])
    ]
  },async()=>{
  const prev=i.amt,mode=autoModeOf(c),wasRegular=regular(i),ghost={year:instYearOf(c,i),date:i.date,amt:0,kind:i.kind||'',title:i.title||''};
  if(typeof detachInstallmentBatches==='function')detachInstallmentBatches(c,i);
  i.paid=false;i.pdate='';i.ref='';delete i.parts;clearLateFields(i);
  c.inst=c.inst.filter(x=>x.id!=id);if(INST_EDIT===id)INST_EDIT=null;
  if(mode!=='off'&&wasRegular)redist(c,ghost,prev);
  if(c.ed){delete c.ed.c;delete c.ed.sched}
  render();
  return persistOk('از جدول پرداخت حذف و در پایگاه داده ذخیره شد');
})};
function blankInst(partial={}){
  return {id:uid(),title:'قسط',amt:0,date:todayJ(),paid:false,pdate:'',ref:'',lateDays:0,lateCalc:0,lateFee:0,lateNote:'',...partial};
}
function nextInstTitle(c){
  const n=(c.inst||[]).filter(i=>i.kind!=='deposit'&&i.kind!=='lump'&&!/پیش.پرداخت|قرض.الحسنه|الباقی/.test(i.title||'')).length;
  return 'قسط '+F(n+1);
}
function scheduleYears(c){
  stampInstYears(c);
  return [...new Set((c.inst||[]).filter(isScheduleYearRow).map(i=>instYearOf(c,i)).filter(y=>/^[1-9]\d*$/.test(String(y||''))))].sort((a,b)=>+a-+b);
}
function nextYearKey(c){
  const keys=scheduleYears(c).map(Number);
  return String((keys.length?Math.max(...keys):0)+1);
}
/** شناسه‌های دوره اقساط، به‌ترتیب اولین سررسید هر دوره */
function orderedSeriesIds(c){
  const first=new Map();
  for(const i of c.inst||[]){
    if(!isScheduleYearRow(i)||!i.series)continue;
    const d=normJ(i.date)||'9999';
    const prev=first.get(i.series);
    if(!prev||d<prev)first.set(i.series,d);
  }
  return[...first.entries()].sort((a,b)=>a[1].localeCompare(b[1])||a[0].localeCompare(b[0])).map(([id])=>id);
}
function seriesIndexOf(c,seriesId){
  if(!seriesId)return 0;
  const idx=orderedSeriesIds(c).indexOf(seriesId);
  return idx>=0?idx+1:0;
}
function seriesLabelOf(c,i){
  const n=seriesIndexOf(c,i?.series);
  return n?'دوره '+F(n):'';
}
function hasMultipleSeries(c){
  return orderedSeriesIds(c).length>1;
}
function periodRangeOverlaps(c,first,last){
  const a=normJ(first),b=normJ(last)||a;
  if(!a)return false;
  return(c.inst||[]).some(i=>{
    if(!isScheduleYearRow(i))return false;
    const d=normJ(i.date);
    return d&&d>=a&&d<=b;
  });
}
function compareInstRows(a,b){
  return String(a.date||'').localeCompare(String(b.date||''))
    ||(Number(a.amt)||0)-(Number(b.amt)||0)
    ||String(a.title||'').localeCompare(String(b.title||''),'fa')
    ||String(a.id||'').localeCompare(String(b.id||''));
}
function yearSeriesHint(c,yearKey){
  const rows=(c.inst||[]).filter(i=>isScheduleYearRow(i)&&instYearOf(c,i)===String(yearKey)&&i.series);
  const ids=[...new Set(rows.map(i=>i.series))];
  if(ids.length===1)return ids[0];
  return '';
}
function suggestDateInYear(c,yearKey){
  const p=instYearParts(c,yearKey);
  const rows=(c.inst||[]).filter(i=>instYearOf(c,i)===String(yearKey)&&normJ(i.date)).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  if(rows.length)return addM(rows.at(-1).date,1);
  return p.from||addM(todayJ(),1);
}
function pushInstRows(c,rows,{resetRates=false}={}){
  for(const row of rows)c.inst.push(row);
  c.inst.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  if(c.ed){delete c.ed.c;delete c.ed.sched}
  if(resetRates)c.rates={};
}
function focusInstRow(id){
  const el=document.querySelector(`[data-inst-id="${id}"],[data-inst-edit="${id}"]`);
  if(!el)return;
  el.scrollIntoView({block:'center',behavior:'smooth'});
  el.classList.add('inst-flash');
  setTimeout(()=>el.classList.remove('inst-flash'),1600);
}
async function finishInstAdd(created,msg){
  V.tab='sch';
  INST_EDIT=null;
  INST_FOCUS_ID=created?.id||null;
  V.openRow=created?.id||null;
  V.instOpen=true;
  MOVEMENT_FOCUS=false;
  SIDE_COST_FOCUS=false;
  if(created&&typeof isYearInst==='function'&&isYearInst(created)){
    const y=instYearOf(S.contracts.find(x=>x.inst?.some(i=>i.id===created.id))||{},created);
    if(y)V.openYears=[...(V.openYears||[]).filter(x=>x!==String(y)),String(y)];
  }
  render();
  if(created?.id)focusInstRow(created.id);
  const ok=await persistOk(msg||'در پایگاه داده ذخیره شد');
  // بعد از بسته شدن فرم ثبت، پاپ‌آپ واریز همان ردیف باز شود (نه برگشت خام به کارت پیش‌پرداخت)
  if(ok&&created&&isDepositInst(created)&&(canAct('pay_add'))){
    setTimeout(()=>payEditor(created.id),0);
  }
  return ok;
}
function addDeposit(cid){
  if(!canAct('cont_edit'))return toast('اجازه ویرایش قرارداد ندارید');
  const c=S.contracts.find(x=>x.id==cid);if(!c)return;
  const depTitle=c.type==='lease'?(c.depositLabel||depositDefault):depositDefault;
  V.tab='schedule';
  form('افزودن پیش‌پرداخت',[
    dlgNote('بعداً می‌توانید واریز ثبت کنید یا کل ردیف را حذف کنید.'),
    {k:'title',l:'عنوان',r:1,d:depTitle,t:'select',w:1,o:[[depositDefault,depositDefault],['قرض‌الحسنه','قرض‌الحسنه']]},
    {k:'amt',l:'مبلغ (تومان)',t:'money',r:1},
    {k:'date',l:'سررسید (اختیاری)',j:1},
  ],{_sub:'یک ردیف پیش‌پرداخت برای این قرارداد ثبت می‌شود.',_okLabel:'افزودن'},async v=>{
    const date=normJ(v.date)||'';
    if(!(v.amt>0)){toast('مبلغ باید مثبت باشد');return false}
    if((c.inst||[]).length>=500){toast('سقف تعداد ردیف‌ها پر است');return false}
    if(!await confirmBudget(c,v.amt))return false;
    const row=blankInst({kind:'deposit',title:v.title||depTitle,amt:v.amt,date});
    c.inst.unshift(row);
    c.inst.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
    if(c.ed){delete c.ed.c;delete c.ed.sched}
    return finishInstAdd(row,'پیش‌پرداخت در پایگاه داده ذخیره شد');
  });
}
function addCashRemainder(cid,fromGap){
  if(!canAct('cont_edit'))return toast('اجازه ویرایش قرارداد ندارید');
  const c=S.contracts.find(x=>x.id==cid);if(!c)return;
  V.tab='schedule';
  const gap=payParts(c).gap;
  const converting=!!fromGap&&gap>0;
  const last=typeof latestInstallmentDue==='function'?latestInstallmentDue(c):'';
  const suggested=last?addM(last,1):(normJ(c.date)?addM(c.date,Math.max(1,num(c.dur)||12)):todayJ());
  form(converting?'تبدیل مانده به تسویه نقدی':'افزودن الباقی نقدی',[
    converting
      ?dlgNote(`مبلغ ${T(gap)} در پیش‌پرداخت و اقساط جا نشده است. با ثبت، همین مبلغ یک ردیف «الباقی نقدی» می‌شود و اقساط فعلی تغییر نمی‌کنند.`)
      :dlgNote('تسویه نقدی جدا از اقساط سالانه ثبت می‌شود.'+(gap>0?` مبلغ جاافتاده الان ${T(gap)} است.`:'')),
    {k:'amt',l:'مبلغ تسویه نقدی (تومان)',t:'money',r:1,d:gap>0?gap:''},
    {k:'date',l:'سررسید تسویه نقدی',j:1,r:1,d:suggested},
  ],{_sub:'تسویه نقدی جدا از اقساط سالانه ثبت می‌شود.',_okLabel:'افزودن'},async v=>{
    const date=normJ(v.date);
    if(!date){toast('سررسید تسویه نقدی را وارد کنید');return false}
    if(!(v.amt>0)){toast('مبلغ باید مثبت باشد');return false}
    if((c.inst||[]).length>=500){toast('سقف تعداد ردیف‌ها پر است');return false}
    if(!await confirmBudget(c,v.amt))return false;
    const row=blankInst({kind:'lump',title:'الباقی نقدی',amt:v.amt,date});
    pushInstRows(c,[row]);
    return finishInstAdd(row,'الباقی نقدی در پایگاه داده ذخیره شد');
  });
}
function addInstToYear(cid,yearKey){
  if(!canAct('cont_edit'))return toast('اجازه ویرایش قرارداد ندارید');
  const c=S.contracts.find(x=>x.id==cid);if(!c)return;
  const key=String(yearKey||scheduleYears(c).at(-1)||'1');
  const p=instYearParts(c,key);
  const sampleAmt=(c.inst||[]).filter(i=>regular(i)&&instYearOf(c,i)===key).at(-1)?.amt
    ||(c.inst||[]).filter(regular).at(-1)?.amt
    ||0;
  form('افزودن قسط — '+p.title,[
    dlgNote(p.from?`این قسط داخل ${p.title} ثبت می‌شود.`:`این قسط در ${p.title} ثبت می‌شود.`),
    {k:'title',l:'شرح قسط',r:1,w:1,d:nextInstTitle(c)},
    {k:'amt',l:'مبلغ قسط (تومان)',t:'money',r:1,d:sampleAmt||''},
    {k:'date',l:'سررسید قسط (اختیاری)',j:1,clearable:true,d:suggestDateInYear(c,key)},
    {k:'latePctDaily',l:'جریمه دیرکرد روزانه (٪)',d:''},
    {k:'kind',l:'نوع',t:'select',d:'',o:[['','قسط عادی'],['lump','الباقی نقدی'],['deposit','پیش‌پرداخت']]},
    dlgNote('اگر جریمه را خالی بگذارید، مقدار پیش‌فرض قرارداد اعمال می‌شود.'),
  ],{_sub:`این قسط داخل ${p.title} ثبت می‌شود.`,_okLabel:'افزودن'},async v=>{
    const date=normJ(v.date);if(!date&&v.kind==='lump'){toast('سررسید تسویه نقدی را وارد کنید');return false}
    if(!(v.amt>0)){toast('مبلغ قسط باید مثبت باشد');return false}
    const kind=v.kind||'';
    const seriesHint=kind?'':yearSeriesHint(c,key);
    if(!kind){
      const peers=c.inst.filter(i=>instYearOf(c,i)===key&&(seriesHint?i.series===seriesHint:true));
      const byDate=new Map();
      for(const i of peers){const d=normJ(i.date)||'_';byDate.set(d,(byDate.get(d)||0)+1)}
      const parallel=[...byDate.values()].some(n=>n>1)||(typeof hasMultipleSeries==='function'&&hasMultipleSeries(c));
      // سقف ۱۲ فقط برای برنامه ماهانه تک‌ردیفه؛ اقساط هم‌روز/چنددوره آزادند.
      if(!parallel&&peers.length>=12){
        toast('این سال ۱۲ قسط ماهانه دارد. برای مبلغ هم‌روز از «دوره چندماهه» استفاده کنید.');
        return false;
      }
    }
    if((c.inst||[]).length>=500){toast('سقف تعداد ردیف‌ها پر است');return false}
    let title=v.title.trim();
    if(kind==='deposit')title=/پیش.پرداخت|قرض.الحسنه/.test(title)?title:(c.depositLabel||depositDefault);
    else if(kind==='lump')title=/الباقی|نقدی/.test(title)?title:'الباقی نقدی';
    if(!await confirmBudget(c,v.amt))return false;
    const series=kind?'':seriesHint;
    const row=blankInst({title,amt:v.amt,date,kind:kind||'',...(kind?'':{year:key}),...(series?{series}:{})});
    if(String(v.latePctDaily||'').trim()!=='')row.latePctDaily=num(v.latePctDaily);
    if(kind==='deposit'){c.inst.unshift(row);c.inst.sort(compareInstRows);if(c.ed){delete c.ed.c;delete c.ed.sched}}
    else pushInstRows(c,[row]);
    return finishInstAdd(row,(kind==='deposit'?'پیش‌پرداخت':kind==='lump'?'الباقی نقدی':'قسط')+' در پایگاه داده ذخیره شد');
  });
}
function addYearPlan(cid){
  if(!canAct('cont_edit'))return toast('اجازه ویرایش قرارداد ندارید');
  const c=S.contracts.find(x=>x.id==cid);if(!c)return;
  const next=nextYearKey(c);
  const lastDue=latestInstallmentDue(c);
  const first=addM(lastDue||todayJ(),1);
  const sampleAmt=(c.inst||[]).filter(regular).at(-1)?.amt||0;
  const rem=Math.max(0,c.total-allocatedMovementSum(c,'in')-sum(c.inst||[],i=>i.amt));
  form('افزودن سال جدید اقساط',[
    dlgNote(`سال ${F(next)} با تعداد، مبلغ و بازه تاریخ دلخواه ساخته می‌شود. موعد یکسان با اقساط موجود مجاز است.`),
    {k:'count',l:'تعداد اقساط این سال',r:1,d:'12'},
    {k:'first',l:'تاریخ اولین قسط',j:1,r:1,d:first},
    {k:'step',l:'فاصله اقساط (ماه)',r:1,d:'1'},
    {k:'day',l:'روز ثابت ماه (اختیاری، مثلاً ۲۵)',d:''},
    {k:'each',l:'مبلغ هر قسط (تومان)',t:'money',d:sampleAmt||''},
    {k:'budget',l:'یا جمع کل این سال (تومان) — اگر مبلغ هر قسط خالی باشد',t:'money',d:sampleAmt?'':rem||''},
  ],{_sub:'تعداد، مبلغ و بازه تاریخ را دلخواه تعیین کنید.',_okLabel:'افزودن سال'},async v=>{
    const n=Number(N(v.count)),step=Number(N(v.step)),day=Number(N(v.day||0));
    if(!Number.isInteger(n)||!Number.isInteger(step)||step<1||step>12||!Number.isInteger(day)||day<0||day>31){toast('تعداد، فاصله ماه‌ها و روز ماه را با عدد صحیح معتبر وارد کنید');return false}
    const firstDate=normJ(v.first);
    if(!firstDate){toast('تاریخ اولین قسط معتبر نیست');return false}
    if(n<1||n>12){toast('هر سال حداکثر ۱۲ قسط دارد');return false}
    if((c.inst||[]).length+n>500){toast('سقف تعداد ردیف‌ها پر می‌شود');return false}
    let each=num(v.each),budget=num(v.budget);
    if(each>0&&budget>0){toast('فقط مبلغ هر قسط یا جمع کل سال را وارد کنید');return false}
    if(!(each>0)){
      if(!(budget>0)){toast('مبلغ هر قسط یا جمع کل سال را وارد کنید');return false}
      each=Math.floor(budget/n);
    }else budget=each*n;
    if(!(each>0)||!Number.isSafeInteger(each)||!Number.isSafeInteger(budget)){toast('مبلغ معتبر نیست');return false}
    const dates=[];
    const items=[];
    for(let i=0;i<n;i++){
      let d=addM(firstDate,i*step);
      if(day){const[y,m]=pj(d);d=fj(y,m,Math.min(day,mlen(y,m)))}
      if(!normJ(d)){toast('سررسید معتبر وارد کنید');return false}
      dates.push(d);
      items.push(F(d)+' — '+money(i===n-1?budget-each*(n-1):each)+' تومان');
    }
    if(periodRangeOverlaps(c,dates[0],dates.at(-1))){
      const overlapOk=await confirmUI({
        title:'اقساط هم‌موعد',
        body:'<p>این سال با سررسیدهای موجود هم‌پوشانی دارد؛ در یک روز چند قسط ثبت می‌شود.</p>',
        okLabel:'تأیید و ادامه',
        cancelLabel:'بازگشت',
      });
      if(!overlapOk)return false;
    }
    const warning=budgetWarning(c,budget);
    const ok=await confirmUI(warning||{
      title:'ثبت سال '+F(next),
      body:`<p><b>${F(n)}</b> قسط از <b>${F(firstDate)}</b> با فاصله <b>${F(step)}</b> ماه در <b>سال ${F(next)}</b> ثبت شود؟</p><p class=fd>جمع این سال: <b>${money(budget)}</b> تومان</p>`,
      items:items.slice(0,8).concat(items.length>8?['… و '+F(items.length-8)+' قسط دیگر']:[]),
      okLabel:'ثبت سال',
      cancelLabel:'بازگشت',
    });
    if(!ok)return false;
    const base=(c.inst||[]).filter(isScheduleYearRow).length;
    const series=uid();
    const rows=dates.map((d,i)=>blankInst({
      title:'قسط '+F(base+i+1),
      amt:i===n-1?budget-each*(n-1):each,
      date:d,
      year:String(next),
      series,
    }));
    pushInstRows(c,rows);
    (c.rates||={})[String(next)]=each;
    return finishInstAdd(rows[0],'سال '+F(next)+' با '+F(n)+' قسط در پایگاه داده ذخیره شد');
  });
}
const addI=(cid,yearKey)=>{
  if(!canAct('cont_edit'))return toast('اجازه ویرایش قرارداد ندارید');
  const c=S.contracts.find(x=>x.id==cid);if(!c)return;
  V.tab='schedule';
  if(yearKey)return addInstToYear(cid,yearKey);
  const years=scheduleYears(c);
  if(!years.length)return addYearPlan(cid);
  if(years.length===1)return addInstToYear(cid,years[0]);
  form('انتخاب سال برای قسط',[
    {t:'html',html:'<p class=fd>قسط را به کدام سال اضافه کنیم؟ برای ساخت یک سال کامل از دکمه «سال جدید» استفاده کنید.</p>'},
    {k:'year',l:'سال اقساط',t:'select',r:1,o:years.map(y=>[y,instYearLabel(c,y)]),d:years.at(-1)},
  ],{},v=>{
    addInstToYear(cid,v.year);
    return false;
  });
};
function delC(id){if(!op('contract_remove'))return toast('اجازه این عملیات را ندارید');
  if(!canAct('cont_edit'))return toast('اجازه حذف ندارید');
  const c=S.contracts.find(x=>x.id==id);if(!c)return;
  const caseN=[...WORK,...LEGAL].filter((x,i,a)=>x.contract?.id===id&&a.findIndex(y=>y.id===x.id)===i).length;
  askConfirm({
    title:'حذف کامل قرارداد',
    body:`<p>قرارداد <b>${esc(c.no)}</b> مربوط به <b>${esc(cust(c.cust).name)}</b> حذف شود و واحد آزاد گردد؟</p>${delSummary([
      {n:(c.inst||[]).length,l:'قسط'},
      {n:caseN,l:'ارجاع سازمانی / حقوقی'},
      {n:1,l:'بازگشت واحد به آزاد'},
    ])}`,
    okLabel:'بله، حذف کامل',
    danger:true,
  },async()=>{
    removeContractCore(c);
    if(!await persistOk())return false;
    go('cont');toast('قرارداد حذف شد');return true;
  });
}
function delR(id){if(!op('reserve_remove'))return toast('اجازه این عملیات را ندارید');
  if(!canAct('res_write'))return toast('اجازه حذف ندارید');
  const r=S.reservations.find(x=>x.id==id);if(!r)return;
  const linked=new Set(r.pays.filter(p=>p.paymentCheck).map(p=>p.id));
  if(S.contracts.some(c=>c.inst.some(i=>i.parts?.some(p=>linked.has(p.reservePayId)))))
    return toast('چک این رزرو به قرارداد منتقل شده است. ابتدا اتصال مالی قرارداد را بررسی کنید.');
  askConfirm({
    title:'حذف کامل رزرو',
    body:`<p>رزرو <b>${esc(r.no)}</b> برای <b>${esc(cust(r.cust).name)}</b> حذف شود؟</p>${delSummary([
      {n:(r.pays||[]).length,l:'پرداخت رزرو'},
      {n:(r.st==='active'||r.st==='cancelling')?1:0,l:'آزاد شدن واحد'},
    ])}`,
    okLabel:'بله، حذف کامل',
    danger:true,
  },async()=>{
    removeReservationCore(r);
    if(!await persistOk())return false;
    
    if(V.n==='rd')go('res');else render();
    toast('رزرو حذف شد');return true;
  });
}
function delLead(id){if(!op('lead_remove'))return toast('اجازه این عملیات را ندارید');
  if(!canAct('lead_write'))return toast('اجازه حذف ندارید');
  const l=S.leads.find(x=>x.id==id);if(!l)return;
  askConfirm({
    title:'حذف سرنخ',
    body:`<p>سرنخ <b>${esc(l.name)}</b> و سابقه مراحلش حذف شود؟</p>${l.cust?`<p class=fd>پیوند به مشتری حفظ می‌ماند و فقط خود سرنخ پاک می‌شود.</p>`:''}`,
    okLabel:'بله، حذف شود',
    danger:true,
  },async()=>{
    S.leads=S.leads.filter(x=>x.id!=id);
    (S.appointments||[]).forEach(a=>{if(a.lead===id){a.lead='';if(a.withKind==='lead')a.withKind=a.cust?'cust':'other'}});
    delete LEAD_DRAFT[id];
    if(!await persistOk())return false;
    if(V.n==='lv')go('lead');else render();
    toast('سرنخ حذف شد');return true;
  });
}
function canRemoveReferral(c){return op('case_remove')&&(can('admin')||can('work_delete')||Boolean(c?.referredById&&String(c.referredById)===meId()))}
async function delWorkCase(id,back){
  if(!canDeleteRec()&&!canInbox())return toast('اجازه حذف ندارید');
  const c=WORK.find(x=>x.id===id)||LEGAL.find(x=>x.id===id);
  if(!c||!canRemoveReferral(c))return toast('اجازه حذف این ارجاع را ندارید');
  askConfirm({
    title:'حذف ارجاع',
    body:`<p>ارجاع «${esc(c?.title||c?.customer?.name||id)}» برای همیشه حذف شود؟</p>`,
    okLabel:'بله، حذف شود',
    danger:true,
  },async()=>{
    try{
      await api('/api/workcases/'+id,{method:'DELETE'});
      dropLocalCases(x=>x.id===id);
      toast('ارجاع حذف شد');
      go(back||'inbox');
      return true;
    }catch(e){
      if(e.message!=='auth')toast(e.message);
      return false;
    }
  });
}
// رزرو
const CS=['درخواست لغو','تأیید لغو','محاسبه مبلغ استرداد','صدور چک/حواله','تحویل مدارک','تحویل چک/وجه','تسویه نهایی'],PS={ok:'تأییدشده',used:'مصرف‌شده در قرارداد',ref:'مسترد شد',closed:'تسویه و مختومه'},RS={active:'فعال',cancelling:'در حال لغو',cancel:'لغو و تسویه‌شده',conv:'تبدیل به قرارداد'};
const allPays=()=>[...S.reservations.flatMap(r=>r.pays.map(p=>({...p,r}))),...S.contracts.flatMap(c=>c.inst.flatMap(i=>receipts(c,i).map(p=>({...p,c,title:i.title})))),...(S.ledger||[]).filter(r=>r.ref).map(r=>({ref:r.ref,ledger:r}))];
const dupRef=(x,except)=>!!findPayRefHit(x,except);
const lg=(r,t,by,extra)=>{
  const entry={d:todayJ(),h:new Date().toTimeString().slice(0,5),by:by||actor()||S.me||'—',t};
  if(extra&&typeof extra==='object'){
    if(extra.k)entry.k=extra.k;
    if(Array.isArray(extra.changes)&&extra.changes.length)entry.changes=extra.changes;
  }
  (r.log=r.log||[]).push(entry);
  return entry;
};
function auditPush(list,field,from,to){
  const a=from==null||from===''?'—':String(from);
  const b=to==null||to===''?'—':String(to);
  if(a===b)return;
  list.push({f:field,from:a,to:b});
}
function jDateSortKey(d){return N(String(d||'')).replace(/\D/g,'')||'0'}
function sortByDateDesc(items,getDate){
  return (items||[]).map((item,i)=>({item,i})).sort((a,b)=>{
    const da=jDateSortKey(getDate(a.item)),db=jDateSortKey(getDate(b.item));
    if(da!==db)return da<db?1:-1;
    return b.i-a.i;
  });
}
function reserveEditChanges(before,after){
  const changes=[];
  if(!before||!after)return changes;
  auditPush(changes,'رزروکننده',cust(before.cust).name,cust(after.cust).name);
  auditPush(changes,'پروژه',(proj(before.proj)||{}).name,(proj(after.proj)||{}).name);
  auditPush(changes,'واحد',unitOf(before.proj,before.unit).no,unitOf(after.proj,after.unit).no);
  auditPush(changes,'تاریخ رزرونامه',F(before.date),F(after.date));
  auditPush(changes,'مهلت تکمیل وجه',F(before.deadline),F(after.deadline));
  auditPush(changes,'مبلغ کل',T(reserveTotal(before)),T(num(after.doc?.total)||reserveTotal(after)));
  auditPush(changes,'کسری انصراف',T(before.fine),T(after.fine));
  auditPush(changes,'ثبت‌کننده',before.by,after.by);
  auditPush(changes,'تأییدکننده',before.appr,after.appr);
  const bDoc=before.doc||{},aDoc=after.doc||{};
  auditPush(changes,'مانده بند نهایی',bDoc.finalAmount!=null?T(bDoc.finalAmount):'—',aDoc.finalAmount!=null?T(aDoc.finalAmount):'—');
  auditPush(changes,'تاریخ تعیین تکلیف',F(bDoc.finalDate||''),F(aDoc.finalDate||''));
  const bSch=bDoc.schedule||[],aSch=aDoc.schedule||[];
  const n=Math.max(bSch.length,aSch.length);
  if(bSch.length!==aSch.length)auditPush(changes,'تعداد وعده‌ها',F(bSch.length)+' مورد',F(aSch.length)+' مورد');
  for(let i=0;i<n;i++){
    const b=bSch[i],a=aSch[i],label='وعده '+(i+1);
    if(!b&&a){auditPush(changes,label,'—',T(a.amt)+' در '+F(a.date));continue}
    if(b&&!a){auditPush(changes,label,T(b.amt)+' در '+F(b.date),'حذف شد');continue}
    auditPush(changes,label+' — مبلغ',T(b.amt),T(a.amt));
    auditPush(changes,label+' — تاریخ',F(b.date),F(a.date));
    auditPush(changes,label+' — بانک',b.payBank||'',a.payBank||'');
    auditPush(changes,label+' — شبا',b.paySheba||'',a.paySheba||'');
    auditPush(changes,label+' — صاحب حساب',b.payName||'',a.payName||'');
  }
  return changes;
}
function payEditChanges(before,after){
  const changes=[];
  if(!before||!after)return changes;
  auditPush(changes,'مبلغ',T(before.amt),T(after.amt));
  auditPush(changes,'تاریخ',F(before.date),F(after.date));
  auditPush(changes,'فیش / پیگیری',F(before.ref||''),F(after.ref||''));
  auditPush(changes,'حساب شرکت',bankName(before.accountId)||'—',bankName(after.accountId)||'—');
  auditPush(changes,'صاحب حساب مبدأ',before.payer||'',after.payer||'');
  auditPush(changes,'حساب مبدأ',F(before.acct||''),F(after.acct||''));
  auditPush(changes,'رابطه',before.rel||'',after.rel||'');
  auditPush(changes,'تأییدکننده',before.appv||'',after.appv||'');
  return changes;
}
const reserveTotal=r=>num(r.doc?.total)||unitSaleTotal(unitOf(r.proj,r.unit))||num(r.need);
const rPaid=r=>paymentSettlement.total(r.pays),RF=()=>S.cfg.fine||30000000,RD=()=>S.cfg.days||20;
const paymentFields=(owner=m=>m.querySelector('[name=cust]')?.value,current='')=>[
  checkField(owner,{current}),
  {...bankField('حساب دریافت وجه شرکت'),w:1},
  {k:'ref',l:'شماره پیگیری / فیش',r:1,w:1},
  {k:'payer',l:'نام صاحب حساب مبدأ (اختیاری)'},
  {k:'acct',l:'شماره حساب یا کارت مبدأ (اختیاری)'},
  {k:'rel',l:'رابطه با مشتری (فقط پرداخت شخص ثالث)'},
  {k:'appv',l:'تأییدکننده مدیریتی (فقط شخص ثالث)'}
];
function mkPay(v,c,existing){if(!(v.amt>0)){toast('مبلغ واریز باید مثبت باشد');return}if(!assertPayRef(v.ref,existing?{kind:'pay',id:existing.id}:null))return;
 const tp=!!v.payer&&nm(v.payer)!=nm(c.name);if(tp&&(!v.rel||!v.appv)){toast('پرداخت‌کننده با مشتری یکی نیست؛ رابطه و تأییدکننده مدیریتی را ثبت کنید');return}
 const by=canEditActor()? (v.by||actor()) : actor();
 return{paymentCheck:v.paymentCheck,id:existing?.id||'پ-'+F(S.pn=(S.pn||1000)+1),amt:v.amt,date:v.date||v.pdate,ref:v.ref,accountId:v.paymentCheck?'':(v.accountId||''),acct:v.acct,payer:v.payer,tp,rel:v.rel,appv:v.appv,s:'ok',by,time:v.time||existing?.time||nowHM()}}

const payR=id=>{if(!canAct('pay_add'))return toast('اجازه ثبت پرداخت ندارید');const r=S.reservations.find(x=>x.id==id);form('پرداخت جدید رزرو',[{k:'amt',l:'مبلغ (تومان)',t:'money',r:1},{k:'date',l:'تاریخ',d:todayJ(),j:1,r:1},...paymentFields(r.cust),actorField()],{_okLabel:'ثبت پرداخت',_icon:'bk'},v=>{const p=mkPay(v,cust(r.cust));if(!p)return false;S.me=p.by;r.pays.push(p);lg(r,`پرداخت ${p.id} به مبلغ ${T(p.amt)} ثبت شد (فیش ${F(p.ref)})`,p.by);save();render()})};
const cancelR=id=>{const r=S.reservations.find(x=>x.id==id);form('ثبت درخواست لغو رزرو',[{k:'reason',l:'علت لغو',t:'area',w:1,r:1},{k:'date',l:'تاریخ درخواست',d:todayJ(),j:1,r:1},{k:'fine',l:'مبلغ کسر بابت لغو (قابل تنظیم)',t:'money',d:r.fine||RF()},actorField()],{_okLabel:'ثبت درخواست',_icon:'bk'},v=>{const paid=rPaid(r);const by=canEditActor()?v.by:actor();r.st='cancelling';r.fine=v.fine;r.cancel={reason:v.reason,date:v.date,fine:v.fine,refund:Math.max(0,paid-v.fine),h:[{s:0,d:v.date,by,doc:''}]};S.me=by;lg(r,`درخواست لغو ثبت شد (واحد تا تسویه نهایی قفل می‌ماند). علت: ${v.reason}. پرداختی ${T(paid)}، کسر ${T(v.fine)}، قابل استرداد ${T(r.cancel.refund)}`,by);save();render()})};
function nextC(id){const r=S.reservations.find(x=>x.id==id),k=r.cancel.h.length,need=k==3||k==5;form('مرحله: '+CS[k],[{k:'date',l:'تاریخ انجام',d:todayJ(),j:1,r:1},{k:'doc',l:need?'شماره چک / حواله / سند':'شماره سند (اختیاری)',r:need},actorField('انجام‌دهنده')],0,v=>{const by=canEditActor()?v.by:actor();r.cancel.h.push({s:k,d:v.date,by,doc:v.doc});S.me=by;lg(r,`مرحله «${CS[k]}» انجام شد${v.doc?' – سند '+F(v.doc):''}`,by);if(k==5)r.pays.forEach(p=>p.s='ref');if(k==CS.length-1){r.st='cancel';r.pays.forEach(p=>p.s='closed');setSt(r.proj,r.unit,'free');lg(r,'تسویه نهایی؛ پرونده مختومه و واحد آزاد شد',by)}save();render()})}
const toC=id=>{if(!canAct('cont_add'))return toast('اجازه ثبت قرارداد ندارید');const r=S.reservations.find(x=>x.id==id);addC({cust:r.cust,cash:r.plannedCash||0,installBudget:r.plannedInstallments||'',unit:r.proj+'|'+r.unit,total:r.doc?.total||unitSaleTotal(unitOf(r.proj,r.unit)),down:Math.max(r.need,sum(r.pays,p=>p.amt)),resId:id,rdate:r.pays.at(-1)?.date||r.date})};
const cfgR=()=>form('تنظیمات رویه رزرو',[{k:'fine',l:'مبلغ کسر پیش‌فرض لغو (تومان)',t:'money',d:RF()},{k:'days',l:'مهلت پیش‌فرض تکمیل وجه (روز)',d:String(RD())}],{_sub:'مقادیر پیش‌فرض برای رزروهای جدید.',_icon:'bk'},v=>{S.cfg={...S.cfg,fine:v.fine,days:parseInt(N(v.days))||20};save();toast('تنظیمات ذخیره شد')});
const chkF=()=>form('استعلام فیش / پرداخت',[{k:'ref',l:'شماره فیش، پیگیری یا شناسه پرداخت',r:1}],0,v=>{
  const q=refKey(v.ref);
  const hit=findPayRefHit(v.ref);
  const h=allPays().filter(p=>refKey(p.ref||'')==q||refKey(p.id||'')==q);
  const lines=h.length?h.map(p=>{
    if(p.r)return `<p>پرداخت ${p.id||''} (${T(p.amt)}) – ${esc(cust(p.r.cust).name)} – ${p.r.no} – ${esc(unitTxt(p.r.proj,p.r.unit))} – ${PS[p.s]||'تأییدشده'} – رزرو: ${RS[p.r.st]}</p>`;
    if(p.c)return `<p>قبلاً بابت «${esc(p.title)}»${p.batch&&typeof batchPayLabel==='function'?' · '+esc(batchPayLabel(p.c,p)):''} قرارداد ${esc(p.c.no)} — ${F(p.date)} — ${T(p.amt)} (${esc(p.name||cust(p.c.cust).name)}) ثبت شده است.</p>`;
    if(p.ledger)return `<p>قبلاً در حسابداری ثبت شده است${p.ledger.desc?' – '+esc(p.ledger.desc):''} (${T(p.ledger.amt||0)}).</p>`;
    return '';
  }).join(''):(hit?`<p class=warn-line>شماره پیگیری تکراری است — قبلاً در ${esc(hit.kind)}${hit.no?' '+esc(hit.no):''}${hit.who?' ('+esc(hit.who)+')':''} ثبت شده.</p>`:'<p>این شماره تاکنون در سامانه ثبت نشده است.</p>');
  $('#modal').innerHTML=`<div class=box><h3 style="margin-top:0">نتیجه استعلام</h3>${lines}<div class=act><button onclick=closeM()>بستن</button></div></div>`;
  return false;
});
function msgs(id){const r=S.reservations.find(x=>x.id==id),c=cust(r.cust),u=unitTxt(r.proj,r.unit),p=rPaid(r),k=r.cancel||{fine:r.fine,refund:0},n=c.name,L=[['تأیید ثبت رزرو',`${n} عزیز، سلام و احترام.\nرزرو ${u} با دریافت ${T(p)} ثبت شد و واحد تا تاریخ ${F(r.deadline)} به نام شما نگه‌داری می‌شود. از اعتماد شما سپاسگزاریم و در تمام مراحل در کنار شما هستیم.\n${COMPANY}`],['یادآوری مهلت تکمیل وجه',`${n} عزیز، سلام و وقت بخیر.\nبه‌عنوان یادآوری دوستانه، مهلت تکمیل وجه رزرو ${u} تا تاریخ ${F(r.deadline)} است و مانده مبلغ ${T(Math.max(0,reserveTotal(r)-p))} می‌باشد. اگر برای هماهنگی یا تمدید مهلت نیاز به راهنمایی دارید، همکاران ما آماده‌اند.\n${COMPANY}`],['اطلاع‌رسانی لغو رزرو',`${n} عزیز، سلام و احترام.\nدرخواست لغو رزرو ${u} ثبت شد و شرایط شما را به‌خوبی درک می‌کنیم. طبق رزرونامه، از مبلغ پرداختی ${T(p)}، مبلغ ${T(k.fine)} کسر و ${T(k.refund)} به شما مسترد خواهد شد. مراحل تسویه طبق روال شرکت پیگیری می‌شود و از هر مرحله به شما اطلاع می‌دهیم.\n${COMPANY}`],['آماده بودن چک/وجه استرداد',`${n} عزیز، سلام و وقت بخیر.\nمبلغ استرداد رزرو ${u} آماده تحویل است. لطفاً با همراه داشتن مدارک لازم به دفتر مراجعه فرمایید تا مراحل تسویه نهایی انجام شود.\n${COMPANY}`]];
 $('#modal').innerHTML=`<div class="box dlg-form" role="dialog" aria-modal="true" aria-labelledby="dlgTitle"><header class="dlg-head"><div class="dlg-tile" aria-hidden="true">${dlgSvg(DLG_IC.usr)}</div><div><h3 id="dlgTitle">پیام‌های آماده</h3><p class="dlg-sub">${esc(n)}</p></div><button type="button" class="dlg-cl" aria-label="بستن" onclick="closeM()">${dlgSvg(DLG_IC.x,18)}</button></header><div class="grid dlg-grid">${L.map((m,i)=>`<div class="dlg-msg"><div>${esc(m[0])}<button type="button" class="btn ghost" onclick="cp(${i})">کپی متن</button></div><textarea rows="3" id="m${i}">${esc(m[1])}</textarea></div>`).join('')}</div><div class="act dlg-act">${c.phone?`<a class="ph" href="tel:${N(c.phone||'')}" style="flex:1;display:inline-flex;align-items:center;justify-content:center;height:46px;border-radius:4px;border:1px solid var(--dlg-edge,#cdd8d6);text-decoration:none;color:var(--ink)">☎ ${F(c.phone||'')}</a>`:''}<button type="button" id="cancel" onclick="closeM()">بستن</button></div></div>`;openM()}
const cp=i=>{const t=$('#m'+i);t.select();try{navigator.clipboard.writeText(t.value)}catch(e){document.execCommand('copy')}const b=document.querySelector(`[onclick="cp(${i})"]`);if(b){b.textContent='کپی شد';setTimeout(()=>b.textContent='کپی متن',1400)}else toast('کپی شد')};
function resdIcon(k,s=18,w=1.7){
  const P={
    chevR:'m9 6 6 6-6 6',chevL:'m15 6-6 6 6 6',plus:'M12 5v14M5 12h14',dots:'M5 12h.01M12 12h.01M19 12h.01',
    check:'m5 12 5 5 9-10',clock:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2',
    copy:'M9 9h10v11H9z M5 15V4h10',msg:'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
    print:'M7 9V3h10v6 M7 17H4v-6h16v6h-3 M7 14h10v7H7z',edit:'M4 20h4L19 9l-4-4L4 16z',
    file:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M9 13h6 M9 17h4',
    ban:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M5.6 5.6l12.8 12.8',trash:'M4 7h16 M10 11v6m4-6v6 M6 7l1 13h10l1-13 M9 7V4h6v3',
    flag:'M5 21V4h12l-2 4.5L17 13H5'
  };
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${P[k]||P.clock}"/></svg>`;
}
function setRdTab(t){V.tab=t==='log'?'log':'fin';remember();render()}
function toggleRdPromise(i){V.openPr=V.openPr===i?null:i;render()}
function toggleRdPay(i){V.openPay=V.openPay===i?null:i;render()}
function copyResd(text){
  const v=String(text||'');
  if(!v)return toast('مقداری برای کپی نیست');
  try{navigator.clipboard.writeText(v).then(()=>toast('کپی شد'),()=>toast('کپی انجام نشد'))}catch(_){toast('کپی انجام نشد')}
}
function resdLogKind(t){
  const s=String(t||'');
  if(/پرداخت|واریز|فیش|تأیید فیش/.test(s))return'pay';
  if(/لغو|استرداد|حذف/.test(s))return'bad';
  if(/یادآوری|مهلت/.test(s))return'warn';
  if(/تبدیل|قرارداد/.test(s))return'doc';
  if(/ثبت رزرونامه|ثبت رزرو|ویرایش/.test(s))return'create';
  return'';
}
function rd(){
  const r=S.reservations.find(x=>x.id==V.id);if(!r)return res();
  const c=cust(r.cust),u=unitOf(r.proj,r.unit),p=proj(r.proj)||{};
  const total=reserveTotal(r),pd=rPaid(r),rem=Math.max(0,total-pd);
  const days=diff(r.deadline),a=r.st==='active',k=r.cancel,cur=k?k.h.length:0;
  const kind=resKind(r),status=resStatus(r);
  const tab=V.tab==='log'?'log':'fin';
  const openPr=V.openPr,openPay=V.openPay;
  const pct=total?Math.min(100,Math.round(100*pd/total)):0;
  const locked=r.st==='conv'||r.st==='cancel'||r.st==='cancelling';
  const canPay=a&&canAct('pay_add');
  const canWrite=a&&canAct('res_write');
  const canConv=canAct('cont_add')&&(a||r.st==='cancelling');
  const canDel=canAct('res_write')&&op('reserve_remove');
  const doc=r.doc||{},account={...bankDoc(p.accountId),...doc};
  const schedule=(doc.schedule||[]).filter(row=>row.amt||row.date);
  const finalAmt=doc.finalAmount??Math.max(0,total-pd-sum(schedule,row=>num(row.amt)));
  const finalDate=doc.finalDate||r.deadline;
  const flag=kind==='overdue'&&rem>0?`<span class="flag bad num">${F(Math.abs(days))} روز از مهلت گذشته</span>`
    :kind==='near'&&rem>0?`<span class="flag warn num">${F(days)} روز تا مهلت</span>`:'';
  const pillClass=kind==='done'?(r.st==='conv'?'conv':'cancel'):kind;
  const unitLabel='واحد '+(u.no||'بدون شماره');

  const paysList=r.pays||[];
  // شماره بر اساس زمان: قدیمی‌ترین=۱ … جدیدترین=آخر؛ نمایش همچنان جدیدترین بالا
  const payNoByIdx=new Map();
  paysList.map((item,i)=>({item,i})).sort((a,b)=>{
    const da=jDateSortKey(a.item.date),db=jDateSortKey(b.item.date);
    if(da!==db)return da<db?-1:1;
    return a.i-b.i;
  }).forEach(({i},ord)=>payNoByIdx.set(i,ord+1));
  const paysSorted=sortByDateDesc(paysList,p=>p.date);
  const payRows=paysSorted.map(({item:pay,i})=>{
    const bank=bankName(pay.accountId)||[pay.payer,pay.acct].filter(Boolean).join(' — ')||'—';
    const facts=[
      ['شناسه',pay.id],
      ['فیش / پیگیری',pay.ref?F(pay.ref):''],
      ['صاحب حساب مبدأ',pay.payer],
      ['حساب مبدأ',pay.acct?F(pay.acct):''],
      ['حساب شرکت',bankName(pay.accountId)],
      ['وضعیت',PS[pay.s]||''],
      ['رابطه',pay.rel],
      ['تأییدکننده',pay.appv],
      ['ثبت‌کننده',pay.by]
    ].filter(([,v])=>v);
    const open=openPay===i;
    const no=payNoByIdx.get(i)||(i+1);
    return `<button type="button" class="lg-r" aria-expanded="${open}" onclick="toggleRdPay(${i})"><span class="lg-ic">${resdIcon('check',17,2)}</span>
      <div class="lg-tx"><b>پرداخت ${F(no)}${pay.s&&pay.s!=='ok'?`<span class="chip w">${esc(PS[pay.s]||pay.s)}</span>`:''}</b><small>فیش ${esc(F(pay.ref||'—'))} · ${esc(bank)}</small></div>
      <div class="lg-am num"><b>${money(pay.amt)}<em>تومان</em></b><small>${esc(F(pay.date||''))}</small></div></button>
      <div class="lg-det ${open?'on':''}"><dl>
        ${facts.map(([dt,dd])=>`<div><dt>${esc(dt)}</dt><dd>${esc(dd)}</dd></div>`).join('')}
        ${a&&canAct('pay_edit')?`<div><dt>عملیات</dt><dd><button type="button" class="btn sm" onclick="event.stopPropagation();editReservationPayment('${r.id}',${i})">${resdIcon('edit',14,1.8)}ویرایش</button></dd></div>`:''}
      </dl></div>`;
  }).join('');

  const promiseNoByIdx=new Map();
  schedule.map((item,i)=>({item,i})).sort((a,b)=>{
    const da=jDateSortKey(a.item.date),db=jDateSortKey(b.item.date);
    if(da!==db)return da<db?-1:1;
    return a.i-b.i;
  }).forEach(({i},ord)=>promiseNoByIdx.set(i,ord+1));
  const promisesSorted=sortByDateDesc(schedule,row=>row.date);
  const promiseRows=promisesSorted.map(({item:row,i})=>{
    const bank=row.payBank||account.payBank||'—';
    const holder=row.payName||account.payName||'—';
    const iban=row.paySheba||account.paySheba||'';
    const card=row.payCard||account.payCard||'';
    const acct=row.payAcct||account.payAcct||'';
    const open=openPr===i;
    const no=promiseNoByIdx.get(i)||(i+1);
    return `<button type="button" class="lg-r up" aria-expanded="${open}" onclick="toggleRdPromise(${i})"><span class="lg-ic">${resdIcon('clock',17)}</span>
      <div class="lg-tx"><b>وعده پرداخت ${F(no)}</b><small>${esc(bank)} · جزئیات حساب</small></div>
      <div class="lg-am num"><b>${money(row.amt)}<em>تومان</em></b><small>${esc(F(row.date||'—'))}</small></div></button>
      <div class="lg-det ${open?'on':''}"><dl>
        <div><dt>بانک مقصد</dt><dd>${esc(bank)}</dd></div>
        <div><dt>صاحب حساب</dt><dd>${esc(holder)}</dd></div>
        ${card?`<div><dt>شماره کارت</dt><dd class="num"><bdi dir="ltr">${esc(F(card))}</bdi></dd></div>`:''}
        ${acct?`<div><dt>شماره حساب</dt><dd class="num"><bdi dir="ltr">${esc(F(acct))}</bdi></dd></div>`:''}
        ${iban?`<div><dt>شبا</dt><dd><bdi dir="ltr" class="num">${esc(F(iban))}</bdi><button type="button" class="btn sm" data-copy="${esc(iban)}" onclick="event.stopPropagation();copyResd(this.dataset.copy)">${resdIcon('copy',14,1.8)}کپی</button></dd></div>`:''}
      </dl></div>`;
  }).join('');

  const finalRow=finalAmt>0?`<div class="lg-r up fin"><span class="lg-ic">${resdIcon('file',17)}</span>
      <div class="lg-tx"><b>مانده برای تنظیم قرارداد</b><small>تسویه نهایی تا مهلت تکمیل وجه</small></div>
      <div class="lg-am num"><b>${money(finalAmt)}<em>تومان</em></b><small>${esc(F(finalDate||'—'))}</small></div></div>`:'';

  const upcomingN=schedule.length+(finalAmt>0?1:0);
  const ledger=`<div class="card lg">
    <div class="lg-t"><span>دریافت‌شده</span><small class="num">${F((r.pays||[]).length)} پرداخت</small></div>
    ${payRows||'<div class="lg-r"><div class="lg-tx"><small>هنوز پرداختی ثبت نشده است</small></div></div>'}
    <div class="lg-t" style="border-top:1px solid var(--line2);margin-top:6px"><span>پیش‌رو</span><small class="num">${F(upcomingN)} مورد</small></div>
    ${promiseRows}${finalRow||(!schedule.length?'<div class="lg-r"><div class="lg-tx"><small>وعده پرداختی ثبت نشده است</small></div></div>':'')}
    <div class="lg-foot"><span>جمع دریافتی <b class="num">${money(pd)} تومان</b></span><span>مانده <b class="num">${money(rem)} تومان</b></span></div>
  </div>`;

  const logIco={create:'flag',pay:'check',warn:'clock',bad:'ban',doc:'file',msg:'msg',edit:'edit'};
  const isAdmin=can('admin');
  const logs=[...(r.log||[])].slice().reverse();
  const logHtml=logs.length
    ?`<div class="card tl">${logs.map((e,li)=>{
        const kk=e.k||resdLogKind(e.t);
        const ch=Array.isArray(e.changes)?e.changes:[];
        const audit=isAdmin&&ch.length?`<details class="ev-audit"><summary><span class="audit-tag">${resdIcon('edit',13,1.8)}${F(ch.length)} تغییر</span><span class="audit-hint">مشاهده جزئیات</span></summary><div class="chg-list">${ch.map(c=>`<div class="chg-row"><span class="chg-f">${esc(c.f)}</span><span class="chg-v"><s>${esc(c.from)}</s><i aria-hidden="true">${resdIcon('chevL',12,2)}</i><b>${esc(c.to)}</b></span></div>`).join('')}</div></details>`:'';
        return `<article class="ev ${kk||(ch.length?'edit':'')}" data-log="${li}"><span class="ic">${resdIcon(logIco[kk]||(ch.length?'edit':'clock'),17,1.7)}</span><div class="ev-in"><header class="ev-h"><b>${esc(e.t||'رویداد')}</b><time class="num">${esc(F(e.d||'—'))}${e.h?` · ${esc(F(e.h))}`:''}</time></header><div class="ev-by">${esc(e.by||'—')}</div>${audit}</div></article>`;
      }).join('')}</div>`
    :`<div class="card tl"><article class="ev"><span class="ic">${resdIcon('clock',17)}</span><div class="ev-in"><header class="ev-h"><b>هنوز رویدادی ثبت نشده است</b></header></div></article></div>`;

  const cancelHtml=k?`<div class="cancel-box">
    <h3>فرآیند لغو و استرداد</h3>
    <p>علت: ${esc(k.reason||'—')}<br>پرداختی ${T(pd)} − کسر ${T(k.fine)} = <b>قابل استرداد ${T(k.refund)}</b></p>
    <div class="cancel-steps">${CS.map((s,i)=>{
      const h=k.h[i];
      const cls=h?'ok':i===cur?'cur':'';
      const meta=h?`${F(h.d)} – ${esc(h.by)}${h.doc?' – سند '+F(h.doc):''}`:i===cur?'مرحله جاری':'در انتظار';
      return `<div class="cancel-step ${cls}"><span><b>${F(i+1)} — ${esc(s)}</b><small>${meta}</small></span></div>`;
    }).join('')}</div>
    ${r.st==='cancelling'?`<button type="button" class="btn pri" onclick="nextC('${r.id}')">انجام مرحله: ${esc(CS[cur]||'')}</button>`:''}
  </div>`:'';

  const menu=[
    `<button type="button" role="menuitem" onclick="this.closest('details').open=false;msgs('${r.id}')">${resdIcon('msg',16)}پیام‌های آماده</button>`,
    `<button type="button" role="menuitem" onclick="this.closest('details').open=false;openDoc('${r.id}','res')">${resdIcon('file',16)}متن رزرونامه</button>`,
    canWrite?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;addR({editId:'${r.id}'})">${resdIcon('edit',16)}ویرایش رزرو</button>`:'',
    '<hr>',
    canConv?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;toC('${r.id}')">${resdIcon('file',16)}تبدیل به قرارداد</button>`:'',
    canWrite?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;cancelR('${r.id}')">${resdIcon('ban',16)}درخواست لغو</button>`:'',
    canDel?`<button type="button" role="menuitem" class="x" onclick="this.closest('details').open=false;delR('${r.id}')">${resdIcon('trash',16)}حذف رزرونامه</button>`:''
  ].filter(Boolean).join('');

  return `<div class="resd-ui" dir="rtl">
<nav class="crumb noprint" aria-label="مسیر">
  <button type="button" onclick="goBack()">${resdIcon('chevR',16,1.8)}بازگشت</button>
  <i>/</i><span class="num">${esc(F(r.no))}</span>
</nav>
<article>
  <header class="head">
    <div class="head-main">
      <div class="kicker">رزروکننده</div>
      <h1>${esc(c.name||'—')}</h1>
      <div class="sub num">رزرونامه ${esc(F(r.no))} · ${esc(p.name||'—')} · ${esc(F(unitLabel))}</div>
      <div class="meta">
        <span class="pill ${pillClass}"><span class="d"></span>${esc(status.l)}</span>
        ${flag}
        <span class="sep"></span>
        <span class="num">ثبت ${esc(F(r.date||'—'))}</span>
      </div>
    </div>
    <div class="head-acts noprint">
      ${canPay?`<button type="button" class="btn pri" onclick="payR('${r.id}')">${resdIcon('plus',16,2)}ثبت پرداخت</button>`
        :locked?`<button type="button" class="btn pri" disabled>${resdIcon('plus',16,2)}ثبت پرداخت</button>`:''}
      <details class="more-wrap">
        <summary class="btn icon" aria-label="گزینه‌های بیشتر">${resdIcon('dots',20,2.4)}</summary>
        <div class="pop" role="menu">${menu}</div>
      </details>
    </div>
  </header>

  <div class="grid">
    <div>
      ${cancelHtml}
      <div class="seg noprint" role="tablist">
        <button type="button" role="tab" class="${tab==='fin'?'cur':''}" aria-selected="${tab==='fin'}" onclick="setRdTab('fin')">برنامه مالی<small class="num">${F((r.pays||[]).length+upcomingN)}</small></button>
        <button type="button" role="tab" class="${tab==='log'?'cur':''}" aria-selected="${tab==='log'}" onclick="setRdTab('log')">تاریخچه<small class="num">${F((r.log||[]).length)}</small></button>
      </div>
      <div class="pane ${tab==='fin'?'on':''}">${ledger}${canWrite?`<p style="margin-top:12px"><button type="button" class="link" onclick="addR({editId:'${r.id}'})">ویرایش وعده‌ها و مانده</button></p>`:''}</div>
      <div class="pane ${tab==='log'?'on':''}">${logHtml}</div>
    </div>
    <aside class="side">
      <section class="card sum">
        <div class="lbl">مانده تا تسویه</div>
        <div class="big num">${money(rem)}<small>تومان</small></div>
        <div class="bar2"><i style="width:${pct}%"></i></div>
        <div class="two num"><span>پرداخت‌شده <b>${F(pct)}٪</b></span><span>از ${money(total)}</span></div>
        <dl class="dl">
          <div><dt>مهلت تکمیل وجه</dt><dd class="num">${esc(F(r.deadline||'—'))}</dd></div>
          ${pd>total?`<div><dt>مازاد واریزی</dt><dd class="num">${money(pd-total)}</dd></div>`:''}
        </dl>
      </section>
      <section class="card info"><dl class="dl">
        <div><dt>تلفن</dt><dd class="num">${c.phone?`<a href="tel:${esc(N(c.phone))}" dir="ltr">${esc(F(c.phone))}</a>`:'—'}</dd></div>
        <div><dt>کد ملی</dt><dd class="num">${esc(F(c.nid||'—'))}</dd></div>
        <div><dt>واحد</dt><dd class="num">${esc(F(unitLabel))}${u.floor!=null&&u.floor!==''?` · طبقه ${esc(F(u.floor))}`:''}</dd></div>
        <div><dt>متراژ</dt><dd class="num">${u.area?`${F(u.area)} متر`:'—'}</dd></div>
        <div><dt>ثبت‌کننده</dt><dd>${esc(r.by||'—')}</dd></div>
        <div><dt>تأییدکننده</dt><dd>${esc(r.appr||'—')}</dd></div>
      </dl></section>
    </aside>
  </div>
</article></div>`;
}
// سرنخ‌ها و قیف فروش
const LS=['جذب (آگهی/تماس)','هدایت به کانال اطلاع‌رسانی','درخواست بازدید','بازدید انجام شد','جلسه با مسئول فروش','بازدید مجدد','تصمیم به خرید','رزرو','قرارداد','لغو / از دست رفته'],SRC=['دیوار','تلفن ثابت شرکت','موبایل','ایتا','بله','تلگرام','معرفی','سایر'];
const VISIT_STAGES=new Set([2,5]);
const lf=()=>[{k:'name',l:'نام مشتری',r:1},{k:'phone',l:'شماره تماس',r:1},{k:'src',l:'منبع جذب',t:'select',o:SRC.map(x=>[x,x])},{k:'proj',l:'پروژه موردعلاقه',t:'select',o:[['','—'],...S.projects.map(p=>[p.id,p.name+(p.vcName?' – بازدید: '+p.vcName:'')])]},{k:'stage',l:'مرحله',t:'select',o:LS.map((s,i)=>[i,s])},{k:'rep',l:'مسئول فروش',d:S.me||ME.name||''},{k:'next',l:'تاریخ پیگیری بعدی',j:1},{k:'loan',l:'نیاز به تسهیلات',t:'select',o:[['no','خیر'],['yes','بله']]},{k:'note',l:'یادداشت',t:'area',w:1}];
function vcOf(pid){const p=proj(pid)||{};return{name:p.vcName||'',phone:p.vcPhone||'',note:p.vcNote||'',pname:p.name||'—'}}
function pushLeadHist(l,{from,to,note='',kind='stage',vcName='',vcPhone='',visitAt=''}){
  l.h=l.h||[];
  l.h.push({id:uid(),d:todayJ(),h:nowH(),by:actor(),from:from??l.stage,s:to,note,kind,vcName,vcPhone,visitAt});
}
function applyVisitAssign(l){
  const vc=vcOf(l.proj);
  l.vcName=vc.name;l.vcPhone=vc.phone;
  if(!l.visitAt)l.visitAt='';
  return vc;
}
function leadHistKindLabel(kind){
  return({create:'ثبت سرنخ',visit_done:'انجام بازدید',visit_assign:'تخصیص هماهنگی بازدید',stage:'انتقال مرحله',edit:'ویرایش مشخصات',cust:'تبدیل به مشتری'}[kind])||'رویداد';
}
function leadHistHtml(l){
  const rows=[...(l.h||[])].slice().reverse();
  if(!rows.length)return '<div class="empty soft">هنوز سابقه‌ای ثبت نشده است.</div>';
  return `<ol class=timeline>${rows.map(ev=>{
    const from=ev.from!=null?LS[ev.from]:null,to=LS[ev.s]!=null?LS[ev.s]:(ev.s!=null?'مرحله '+ev.s:null);
    const moved=from!=null&&to!=null&&from!==to;
    return `<li class=tl-item>
      <div class=tl-dot></div>
      <div class=tl-card>
        <div class=tl-top>
          <strong>${esc(ev.kind==='stage'&&from&&from===to?'ثبت پیگیری':leadHistKindLabel(ev.kind))}</strong>
          <time class=tl-when>${F(ev.d||'—')}${ev.h?` — ساعت ${F(ev.h)}`:''}</time>
        </div>
        ${moved?`<div class=tl-flow><span>${esc(from)}</span><span class=tl-arrow>←</span><span class=on>${esc(to)}</span></div>`
          :(to?`<div class=tl-flow><span class=on>${esc(to)}</span></div>`:'')}
        ${ev.vcName?`<div class=fd>هماهنگ‌کننده: ${esc(ev.vcName)}${ev.vcPhone?' — '+F(ev.vcPhone):''}</div>`:''}
        ${ev.visitAt?`<div class=fd>زمان بازدید: ${F(ev.visitAt)}</div>`:''}
        ${ev.note?`<p class=tl-note>${esc(ev.note)}</p>`:''}
        <div class=tl-by>توسط <b>${esc(ev.by||'—')}</b></div>
      </div>
    </li>`;
  }).join('')}</ol>`;
}
function showLeadHist(id){
  const l=S.leads.find(x=>x.id==id);if(!l)return;
  const m=$('#modal');
  m.innerHTML=`<div class="box hist-box">
    <h3 style="margin-top:0">تاریخچه سرنخ</h3>
    <p class=fd style="margin:0 0 12px"><b>${esc(l.name)}</b> — ${F(l.phone)} — الان در «${esc(LS[l.stage]||'—')}»</p>
    <div class=hist-scroll>${leadHistHtml(l)}</div>
    <div class=act>
      <button type=button class=pri onclick="closeM();go('lv','${l.id}')">پرونده کامل</button>
      <button type=button onclick="closeM()">بستن</button>
    </div>
  </div>`;
  openM();
}
function leadPipeHtml(l,sel){
  return canAct('lead_write')?`<label class="stage-select">مرحله پیگیری<select onchange="pickLeadStage('${l.id}',Number(this.value))">${LS.map((name,i)=>`<option value="${i}" ${i===sel?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`:'';
}
function leadCardHtml(l){
  const project=proj(l.proj)?.name,write=canAct('lead_write')&&op('lead_stage');
  const name=l.name||'سرنخ';
  const due=l.next&&diff(l.next);
  return `<article class="lb-card prospect-entry" dir="rtl" data-id="${l.id}" data-stage="${l.stage}" ${write?'draggable=true ondragstart="leadDragStart(event)" ondragend="leadDragEnd(event)"':''} onclick="leadCardClick(event,'${l.id}')">
    <div class="prospect-person"><div><button class="row-title" onclick="go('lv','${l.id}')">${esc(name)}</button>${l.phone?`<a class="prospect-phone" dir="ltr" href="tel:${esc(N(l.phone))}">${esc(F(l.phone))}</a>`:''}</div></div>
    <div class="prospect-fields">${[[project,'پروژه'],[l.rep,'مسئول پیگیری']].filter(([v])=>v).map(([v,k])=>`<div><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div>
    <div class="prospect-next">${l.next?`<time class="${due<0?'overdue':''}">${uiIcon('clock')}${due===0?'پیگیری امروز':F(l.next)}</time>`:''}${write&&+l.stage===2?`<button class="sm" onclick="markVisitDone('${l.id}')">ثبت بازدید</button>`:''}</div></article>`;

}
function leadCardClick(e,id){
  if(e.target.closest('a,button,.lb-grip'))return;
  if(LEAD_DND.dirty){LEAD_DND.dirty=false;return}
  go('lv',id);
}
function leadDragStart(e){
  if(!canAct('lead_write')){e.preventDefault();return}
  const card=e.currentTarget;
  LEAD_DND={id:card.dataset.id,from:+card.dataset.stage,dirty:false};
  e.dataTransfer.setData('text/plain',card.dataset.id);
  e.dataTransfer.effectAllowed='move';
  card.classList.add('dragging');
  document.body.classList.add('lead-dnd');
}
function leadDragEnd(){
  document.querySelectorAll('.lb-col.drop-on,.lb-body.drop-on,.pipe-st.drop-on,.pipe-nd.drop-on,.sales-lane.drop-on').forEach(el=>el.classList.remove('drop-on'));
  document.querySelectorAll('.lb-card.dragging,.pipe-row.dragging').forEach(el=>el.classList.remove('dragging'));
  document.body.classList.remove('lead-dnd');
  setTimeout(()=>{LEAD_DND.dirty=false},0);
}
function leadDragOver(e){
  if(!LEAD_DND.id)return;
  e.preventDefault();
  e.dataTransfer.dropEffect='move';
  const col=e.currentTarget.closest('.lb-col,.pipe-st,.pipe-nd,.sales-lane');
  if(col)col.classList.add('drop-on');
  e.currentTarget.classList.add('drop-on');
}
function leadDragLeave(e){
  const col=e.currentTarget.closest('.lb-col,.pipe-st,.pipe-nd,.sales-lane');
  if(col&&!col.contains(e.relatedTarget))col.classList.remove('drop-on');
  e.currentTarget.classList.remove('drop-on');
}
function leadDrop(e){
  e.preventDefault();
  const col=e.currentTarget.closest('.lb-col,.pipe-st,.pipe-nd,.sales-lane')||e.currentTarget;
  col.classList.remove('drop-on');
  e.currentTarget.classList.remove('drop-on');
  const to=+(col.dataset.stage);
  const id=LEAD_DND.id||e.dataTransfer.getData('text/plain');
  if(!id||Number.isNaN(to))return;
  const l=S.leads.find(x=>x.id==id);if(!l)return;
  if(+l.stage===to){toast('سرنخ همین الان در این مرحله است');return}
  LEAD_DND.dirty=true;
  moveLeadToStage(id,to);
}
function moveLeadToStage(id,to){if(!op('lead_stage'))return toast('اجازه این عملیات را ندارید');
  if(!canAct('lead_write'))return toast('اجازه ویرایش ندارید');
  const l=S.leads.find(x=>x.id==id);if(!l)return;
  to=+to;const from=+l.stage;
  if(to===from)return;
  if(VISIT_STAGES.has(to)&&!l.proj){toast('برای مرحله بازدید، ابتدا پروژه سرنخ را مشخص کنید');return}
  if(VISIT_STAGES.has(to)){
    const vc=vcOf(l.proj);
    if(!vc.name||!vc.phone){toast('برای این پروژه مسئول هماهنگی بازدید تعریف نشده؛ ابتدا در پروژه ثبت کنید');return}
  }
  const vc=VISIT_STAGES.has(to)?vcOf(l.proj):{name:l.vcName||'',phone:l.vcPhone||''};
  const body=`<div class=confirm-summary>
    <p>سرنخ: <b>${esc(l.name)}</b> – ${F(l.phone)}</p>
    <p>انتقال مرحله:</p>
    <p><span class=tag>${esc(LS[from])}</span> <span class=tl-arrow>←</span> <span class="tag okish">${esc(LS[to])}</span></p>
    ${VISIT_STAGES.has(to)?`<p class=visit-line>هماهنگی بازدید با: <b>${esc(vc.name)}</b> ☎ ${F(vc.phone)}</p>
      <label>تاریخ بازدید (اختیاری)<input id=mvVisit readonly style="cursor:pointer" value="${l.visitAt?F(l.visitAt):''}" placeholder="انتخاب تاریخ" onclick="dpick(this)"></label>`:''}
    <label>یادداشت انتقال<textarea id=mvNote rows=3 placeholder="دلیل انتقال یا نتیجه پیگیری…">${esc(LEAD_DRAFT[id]?.note||'')}</textarea></label>
    <p class=fd>پس از تأیید، تاریخ و ساعت و نام شما در تاریخچه ثبت می‌شود.</p>
  </div>`;
  askConfirm({title:'تأیید انتقال سرنخ',body,okLabel:'تأیید انتقال'},async()=>{
    const note=($('#mvNote')||{}).value||'';
    const visitAt=normJ(($('#mvVisit')||{}).value||'')||l.visitAt||'';
    const kind=VISIT_STAGES.has(to)&&to!==from?'visit_assign':(to===3&&from===2?'visit_done':'stage');
    if(VISIT_STAGES.has(to)){
      applyVisitAssign(l);
      if(visitAt)l.visitAt=visitAt;
    }
    if(to===3&&from===2)l.visitDoneAt=todayJ();
    pushLeadHist(l,{from,to,note,kind,vcName:l.vcName||vc.name||'',vcPhone:l.vcPhone||vc.phone||'',visitAt:l.visitAt||visitAt||''});
    l.stage=to;
    delete LEAD_DRAFT[id];
    if(!await persistOk())return false;render();toast('انتقال ثبت شد');
    return true;
  });
}
function leadV(){
  if(!canReadLeads())return empty('به سرنخ‌ها دسترسی ندارید');
  return `<div class="top"><h2>قیف فروش</h2>${canAct('lead_write')?'<button class="pri" onclick="addL()">سرنخ جدید</button>':''}</div>`+
    stagePipeline('lead',LS.map((l,i)=>({k:String(i),l})),S.leads);
}
function filtLeadStage(k){LEAD_FOCUS=k==null?null:+k;render()}
const LEAD_DOSSIER_PHASES=[['جذب مشتری',[0,1]],['بازدید',[2,3]],['مذاکره و خرید',[4,5,6,7]],['نتیجه',[8,9]]];
const LEAD_CHK='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>';
function leadFollowLabel(l){
  if(!l.next)return{text:'بدون پیگیری',cls:'no'};
  const d=diff(l.next);
  if(d===0)return{text:'امروز',cls:'today'};
  if(d===1)return{text:'فردا',cls:''};
  if(d<0)return{text:F(-d)+' روز تأخیر',cls:'today'};
  return{text:F(l.next),cls:''};
}
function leadDossierHistHtml(l){
  const rows=[...(l.h||[])].slice().reverse();
  if(!rows.length)return '<p class="ld-empty">هنوز سابقه‌ای ثبت نشده است.</p>';
  return `<ol class="ld-hist">${rows.map(ev=>{
    const from=ev.from!=null?LS[ev.from]:null,to=LS[ev.s]!=null?LS[ev.s]:null;
    const moved=from!=null&&to!=null&&from!==to;
    const title=ev.kind==='stage'&&from&&from===to?'ثبت پیگیری':leadHistKindLabel(ev.kind);
    return `<li><i class="ld-dot"></i><div>
      <div class="ld-htop"><strong>${esc(title)}</strong><time>${F(ev.d||'—')}${ev.h?` — ساعت ${F(ev.h)}`:''}</time></div>
      <div class="ld-flow">${moved?`<span>${esc(from)}</span><span>←</span><span class="on">${esc(to)}</span>`:(to?`<span class="on">${esc(to)}</span>`:'')}</div>
      ${ev.note?`<p class="ld-hnote">${esc(ev.note)}</p>`:''}
      <div class="ld-hby">توسط <b>${esc(ev.by||'—')}</b></div>
    </div></li>`;
  }).join('')}</ol>`;
}
function leadDetail(){
  if(!canReadLeads())return empty('به سرنخ‌ها دسترسی ندارید');
  const l=S.leads.find(x=>x.id===V.id);
  if(!l)return `<div class="ld-page"><button class="btn ghost" onclick="goBack()">بازگشت</button>${empty('سرنخ پیدا نشد.')}</div>`;
  const id=l.id,project=proj(l.proj),write=canAct('lead_write'),stage=Number(l.stage),next=stage<8?stage+1:null;
  const name=l.name||'سرنخ بدون نام';
  const fu=leadFollowLabel(l);
  const edit=write&&op('lead_profile')?`<button type="button" onclick="editL('${id}')">ویرایش مشخصات</button>`:'';
  const linked=l.cust&&can('cust')?`<button type="button" onclick="go('cv','${l.cust}')">مشاهده پرونده مشتری</button>`:!l.cust&&write&&canAct('cust_write')&&op('customer_create')&&op('lead_convert')?`<button type="button" onclick="toCust('${id}')">تبدیل به مشتری</button>`:'';
  const del=canAct('lead_write')&&op('lead_remove')?`<button type="button" class="dgr" onclick="delLead('${id}')">حذف سرنخ</button>`:'';
  const journey=LEAD_DOSSIER_PHASES.map(([t,ks])=>`<div class="ld-ph"><div class="ld-pl">${esc(t)}</div><div class="ld-nodes">${ks.map(i=>{
    const done=i<stage,cur=i===stage,link=i<=stage,lost=i===9;
    return `<button type="button" class="ld-nd ${done?'done':''} ${cur?'cur':''} ${link?'link':''} ${lost?'lost':''}" ${write?`onclick="moveLeadToStage('${id}',${i})"`:'disabled'} aria-label="${esc(LS[i])}" ${cur?'aria-current="step"':''}><div class="ld-c">${done?LEAD_CHK:F(i+1)}</div><span>${esc(LS[i])}</span></button>`;
  }).join('')}</div></div>`).join('');
  const menu=edit||linked||del?`<div class="ld-thw"><button type="button" class="ld-ib" onclick="this.nextElementSibling.hidden=!this.nextElementSibling.hidden" aria-label="گزینه‌های پرونده">⋯</button><div class="ld-pop" hidden>${edit}${linked}${del}</div></div>`:'';
  return `<article class="ld-page" dir="rtl">
    <div class="ld-top"><nav class="ld-crumb" aria-label="مسیر صفحه"><button type="button" onclick="goBack()">بازگشت</button><span aria-hidden="true">‹</span><span>پرونده سرنخ</span></nav></div>
    <header class="ld-hero">
      <div><h1>${esc(name)}</h1><div class="ld-hm">${l.phone?`<a class="ld-tel" dir="ltr" href="tel:${esc(N(l.phone))}">${esc(F(l.phone))}</a>`:''}<span class="ld-chip">${esc(LS[stage]||'—')}</span>${l.cust?`<span class="ld-chip">مشتری</span>`:''}</div></div>
      <span class="ld-sp"></span>
      <div class="ld-ha">
        ${write&&(op('lead_follow')||op('lead_stage'))?`<button type="button" class="btn" onclick="openLeadFollow('${id}')">ثبت پیگیری</button>`:''}
        ${write&&op('lead_stage')?`<button type="button" class="btn ghost" onclick="markVisitDone('${id}')">ثبت انجام بازدید</button>`:''}
        ${(typeof canMeetWrite==='function'?canMeetWrite():canAct('meet_write'))?`<button type="button" class="btn ghost" onclick="addMeet({lead:'${id}',kind:'visit'})">ثبت قرار</button>`:''}
        ${menu}
      </div>
    </header>
    <section class="ld-card ld-journey"><div class="ld-jg">${journey}</div><div class="ld-jf">${next!=null?`<span>مرحله بعدی: <b>${esc(LS[next])}</b></span>${write?`<button type="button" class="btn" onclick="moveLeadToStage('${id}',${next})">انتقال به مرحله بعد</button>`:''}`:`<span>این سرنخ به آخرین مرحله مسیر رسیده است.</span>`}</div></section>
    <div class="ld-grid">
      <div class="ld-stack">
        <section class="ld-card"><div class="ld-ch"><h2>وضعیت پیگیری</h2></div><div class="ld-tiles">
          <div class="ld-tile"><small>مرحله فعلی</small><b>${esc(LS[stage]||'—')}</b></div>
          <div class="ld-tile"><small>پیگیری بعدی</small><span class="ld-tag ${fu.cls}">${esc(fu.text)}</span></div>
          <div class="ld-tile"><small>آخرین بازدید</small><b>${l.visitDoneAt?esc(F(l.visitDoneAt)):(l.visitAt?esc(F(l.visitAt)):'—')}</b></div>
        </div>${VISIT_STAGES.has(stage)?`<p class="ld-visit-meta">هماهنگ‌کننده: <b>${esc(l.vcName||vcOf(l.proj).name||'—')}</b>${(l.vcPhone||vcOf(l.proj).phone)?' — '+F(l.vcPhone||vcOf(l.proj).phone):''}</p>`:''}</section>
        <section class="ld-card"><div class="ld-ch"><h2>سوابق پیگیری</h2><span class="ld-cnt">${F((l.h||[]).length)} رویداد</span></div>${leadDossierHistHtml(l)}</section>
      </div>
      <section class="ld-card ld-side"><div class="ld-ch"><h2>مشخصات سرنخ</h2></div>
        ${[['پروژه',project?.name||'—'],['مسئول فروش',l.rep||'—'],['نحوه آشنایی',l.src||'—'],['درخواست تسهیلات',l.loan==='yes'?'بله':'خیر']].map(([k,v])=>`<div class="ld-kv"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}
        <div class="ld-note"><b>یادداشت پرونده</b><p>${esc(l.note||'یادداشتی ثبت نشده است.')}</p></div>
      </section>
    </div>
  </article>`;
}
function openLeadFollow(id){
  if(!canAct('lead_write'))return toast('اجازه ویرایش ندارید');
  const l=S.leads.find(x=>x.id==id);if(!l)return;
  const stage=+l.stage;
  const noteKeep=$('#lfNote')?.value;
  const prev=LEAD_DRAFT[id]||{};
  LEAD_DRAFT[id]={
    stage:prev.stage!=null?+prev.stage:stage,
    note:noteKeep!=null?noteKeep:(prev.note||''),
    visitAt:l.visitAt||'',
    nextKey:prev.nextKey||'فردا',
    nextVal:prev.nextVal!=null?prev.nextVal:addD(todayJ(),1)
  };
  const d=LEAD_DRAFT[id];
  const m=$('#modal');
  const pills=LS.map((s,i)=>`<button type="button" class="ld-p ${i===d.stage?'cur':''} ${i===stage&&i!==d.stage?'old':''}" onclick="LEAD_DRAFT['${id}'].stage=${i};LEAD_DRAFT['${id}'].note=document.getElementById('lfNote')?.value||'';openLeadFollow('${id}')">${esc(s)}</button>`).join('');
  const nx=[['امروز',todayJ()],['فردا',addD(todayJ(),1)],['۳ روز دیگر',addD(todayJ(),3)],['هفته آینده',addD(todayJ(),7)],['بدون پیگیری','']];
  const nxPills=nx.map(([label,val])=>`<button type="button" class="ld-p ${d.nextKey===label?'cur':''}" onclick="LEAD_DRAFT['${id}'].nextKey='${label}';LEAD_DRAFT['${id}'].nextVal='${val}';LEAD_DRAFT['${id}'].note=document.getElementById('lfNote')?.value||'';openLeadFollow('${id}')">${label}</button>`).join('');
  m.innerHTML=`<div class="box ld-dialog"><h3 style="margin-top:0">ثبت پیگیری</h3>
    <div class="ld-fl">مرحله</div><div class="ld-pills">${pills}</div>
    <label class="ld-fl" for="lfNote">نتیجه پیگیری</label><textarea id="lfNote" rows="3" placeholder="نتیجه تماس یا توافق با مشتری">${esc(d.note||'')}</textarea>
    <div class="ld-fl">پیگیری بعدی</div><div class="ld-pills">${nxPills}</div>
    <div class="act"><button type="button" class="pri" onclick="saveLeadFollow('${id}')">ذخیره پیگیری</button><button type="button" class="btn-ghost" onclick="closeM()">انصراف</button></div></div>`;
  openM();
  bindAutoGrow(m.querySelector('#lfNote'),{min:88,max:420});
}
function saveLeadFollow(id){
  const l=S.leads.find(x=>x.id==id);if(!l||!LEAD_DRAFT[id])return;
  const note=($('#lfNote')||{}).value||'';
  const to=+LEAD_DRAFT[id].stage,from=+l.stage;
  const nextVal=LEAD_DRAFT[id].nextKey==='بدون پیگیری'?'':(LEAD_DRAFT[id].nextVal||'');
  if(!op(to===from?'lead_follow':'lead_stage'))return toast('اجازه این تغییر را ندارید');
  if(VISIT_STAGES.has(to)&&!l.proj){toast('برای مرحله بازدید، ابتدا پروژه سرنخ را مشخص کنید');return}
  if(VISIT_STAGES.has(to)){const vc=vcOf(l.proj);if(!vc.name||!vc.phone){toast('برای این پروژه مسئول هماهنگی بازدید تعریف نشده؛ ابتدا در پروژه ثبت کنید');return}}
  askConfirm({title:'ثبت پیگیری',body:`<p>پیگیری <b>${esc(l.name)}</b> ثبت شود${to!==from?` و مرحله به «${esc(LS[to])}» تغییر کند`:''}؟</p>`,okLabel:'تأیید و ثبت',danger:to===9},async()=>{
    if(VISIT_STAGES.has(to))applyVisitAssign(l);
    const kind=VISIT_STAGES.has(to)&&to!==from?'visit_assign':(to===3&&from===2?'visit_done':'stage');
    if(to===3&&from===2)l.visitDoneAt=todayJ();
    pushLeadHist(l,{from,to,note,kind,vcName:l.vcName||'',vcPhone:l.vcPhone||'',visitAt:l.visitAt||''});
    l.stage=to;l.next=nextVal;l.note=note||l.note;
    delete LEAD_DRAFT[id];
    if(!await persistOk())return false;render();toast('پیگیری ثبت شد');
    return true;
  });
}
function openLeadEditor(button,id){
  const l=S.leads.find(x=>x.id===id);
  if(!l||!canAct('lead_write'))return;
  const editor=document.getElementById('lf-editor');
  if(!editor.hidden){editor.hidden=true;button.setAttribute('aria-expanded','false');return}
  LEAD_DRAFT[id]??={stage:l.stage,note:'',visitAt:l.visitAt||''};
  editor.hidden=false;button.setAttribute('aria-expanded','true');editor.querySelector('select').focus();
}
function pickLeadStage(id,stage){
  const l=S.leads.find(x=>x.id==id);if(!l||!canAct('lead_write'))return;
  const note=$('#lsNote')?.value||(LEAD_DRAFT[id]?.note||'');
  const visitAt=$('#lsVisit')?normJ($('#lsVisit').value)||LEAD_DRAFT[id]?.visitAt||l.visitAt||'':(LEAD_DRAFT[id]?.visitAt||l.visitAt||'');
  LEAD_DRAFT[id]={stage:+stage,note,visitAt};
  if(V.n==='lv'||V.n==='lead')render();
}
function commitLeadStage(id){
  const l=S.leads.find(x=>x.id==id);if(!l)return;
  const note=$('#lsNote')?.value||'';
  const visitAt=normJ($('#lsVisit')?.value||'')||(LEAD_DRAFT[id]?.visitAt||l.visitAt||'');
  const stage=LEAD_DRAFT[id]?+LEAD_DRAFT[id].stage:+l.stage;
  LEAD_DRAFT[id]={stage,note,visitAt};
  saveLeadStage(id);
}
function draftLeadStage(id,stage){
  const l=S.leads.find(x=>x.id==id);if(!l)return;
  const prev=LEAD_DRAFT[id]||{};
  LEAD_DRAFT[id]={stage:+stage,note:prev.note||'',visitAt:prev.visitAt||l.visitAt||''};
  if(V.n==='lead'||V.n==='lv')render();
}
function cancelLeadStage(id){delete LEAD_DRAFT[id];if(V.n==='lv'||V.n==='lead')render();toast('تغییر مرحله لغو شد')}
function saveLeadStage(id){
  if(!canAct('lead_write'))return toast('اجازه ویرایش ندارید');
  const l=S.leads.find(x=>x.id==id);if(!l)return;
  const draft=LEAD_DRAFT[id];if(!draft)return toast('مرحله‌ای برای ذخیره نیست');
  const noteEl=$('#dn_'+id)||$('#lsNote'),visitEl=$('#dv_'+id)||$('#lsVisit');
  if(noteEl)draft.note=noteEl.value||'';
  if(visitEl)draft.visitAt=normJ(visitEl.value)||draft.visitAt||'';
  const to=+draft.stage,from=+l.stage;
  if(!op(to===from?'lead_follow':'lead_stage'))return toast('اجازه این تغییر را ندارید');
  if(to===from&&!(draft.note||'')&&(draft.visitAt||'')===(l.visitAt||'')){delete LEAD_DRAFT[id];return toast('تغییری برای ذخیره نیست')}
  if(VISIT_STAGES.has(to)&&!l.proj){toast('برای مرحله بازدید، ابتدا پروژه سرنخ را مشخص کنید');return}
  if(VISIT_STAGES.has(to)){
    const vc=vcOf(l.proj);
    if(!vc.name||!vc.phone){toast('برای این پروژه مسئول هماهنگی بازدید تعریف نشده؛ ابتدا در پروژه ثبت کنید');return}
  }
  const vc=VISIT_STAGES.has(to)?vcOf(l.proj):{name:l.vcName||'',phone:l.vcPhone||''};
  const body=`<div class=confirm-summary>
    <p>سرنخ: <b>${esc(l.name)}</b> – ${F(l.phone)}</p>
    <p>پروژه: <b>${esc((proj(l.proj)||{}).name||'—')}</b></p>
    <p>مرحله: <span class=tag>${esc(LS[from])}</span> ← <span class="tag okish">${esc(LS[to])}</span></p>
    ${VISIT_STAGES.has(to)?`<p class=visit-line>هماهنگی بازدید با: <b>${esc(vc.name)}</b> ☎ ${F(vc.phone)}</p>${draft.visitAt?`<p>زمان بازدید: <b>${F(draft.visitAt)}</b></p>`:''}`:''}
    ${draft.note?`<p>یادداشت: ${esc(draft.note)}</p>`:'<p class=fd>بدون یادداشت</p>'}
    <p class=fd>پس از تأیید، سابقه مرحله در پرونده ثبت می‌شود.</p>
   </div>`;
  askConfirm({title:'تأیید تغییر مرحله سرنخ',body,okLabel:'تأیید و ذخیره'},async()=>{
    const kind=VISIT_STAGES.has(to)&&to!==from?'visit_assign':(to===3&&from===2?'visit_done':'stage');
    if(VISIT_STAGES.has(to)){
      applyVisitAssign(l);
      if(draft.visitAt)l.visitAt=draft.visitAt;
    }
    if(to===3&&from===2){l.visitDoneAt=todayJ()}
    pushLeadHist(l,{from,to,note:draft.note||'',kind,vcName:l.vcName||vc.name||'',vcPhone:l.vcPhone||vc.phone||'',visitAt:l.visitAt||draft.visitAt||''});
    l.stage=to;
    delete LEAD_DRAFT[id];
    if(!await persistOk())return false;render();toast('مرحله ذخیره و در سوابق ثبت شد');
    return true;
  });
}
function markVisitDone(id){if(!op('lead_stage'))return toast('اجازه این عملیات را ندارید');
  if(!canAct('lead_write'))return toast('اجازه ویرایش ندارید');
  const l=S.leads.find(x=>x.id==id);if(!l)return;
  if(+l.stage!==2){LEAD_DRAFT[id]={stage:3,note:'بازدید انجام شد',visitAt:l.visitAt||''};return saveLeadStage(id)}
  askConfirm({title:'تأیید انجام بازدید',body:`<p>بازدید سرنخ <b>${esc(l.name)}</b> انجام شده و به مرحله <b>${esc(LS[3])}</b> برود؟</p>
   <p class=fd>هماهنگ‌کننده: ${esc(l.vcName||vcOf(l.proj).name||'—')} | پروژه: ${esc((proj(l.proj)||{}).name||'—')}</p>
   <label>یادداشت نتیجه بازدید<textarea id=vdNote rows=3 placeholder="نتیجه بازدید، بازخورد مشتری..."></textarea></label>`,okLabel:'بله، انجام شد'},async()=>{
    const note=($('#vdNote')||{}).value||'بازدید انجام شد';
    const from=l.stage;
    l.visitDoneAt=todayJ();
    pushLeadHist(l,{from,to:3,note,kind:'visit_done',vcName:l.vcName||'',vcPhone:l.vcPhone||'',visitAt:l.visitAt||''});
    l.stage=3;
    delete LEAD_DRAFT[id];
    if(!await persistOk())return false;render();toast('بازدید ثبت و مرحله جلو رفت');
    return true;
  });
}
const addL=()=>!op('lead_create')?toast('اجازه ثبت سرنخ ندارید'):form('سرنخ جدید',lf(),{_sub:'مشتری بالقوه را با منبع جذب و مرحله ثبت کنید.',_okLabel:'ثبت سرنخ'},v=>{
  const stage=+v.stage||0;
  const phone=assertLeadPhone(v.phone);if(!phone)return false;
  if(VISIT_STAGES.has(stage)&&!v.proj){toast('برای مرحله بازدید، پروژه را انتخاب کنید');return false}
  if(VISIT_STAGES.has(stage)){const vc=vcOf(v.proj);if(!vc.name){toast('مسئول بازدید این پروژه تعریف نشده است');return false}}
  askConfirm({title:'تأیید ثبت سرنخ',body:`<p>سرنخ <b>${esc(v.name)}</b> در مرحله <b>${esc(LS[stage])}</b> ثبت شود؟</p>${VISIT_STAGES.has(stage)?`<p>هماهنگ‌کننده بازدید: <b>${esc(vcOf(v.proj).name)}</b></p>`:''}`},()=>{
    const lead={id:uid(),name:v.name,phone,src:v.src,proj:v.proj,stage,rep:v.rep,next:v.next||'',loan:v.loan||'no',note:v.note||'',cust:'',vcName:'',vcPhone:'',visitAt:'',visitDoneAt:'',h:[]};
    if(VISIT_STAGES.has(stage))applyVisitAssign(lead);
    pushLeadHist(lead,{from:stage,to:stage,note:v.note||'ثبت اولیه سرنخ',kind:'create',vcName:lead.vcName,vcPhone:lead.vcPhone});
    S.leads.push(lead);S.me=v.rep||S.me;save();render();toast('سرنخ ثبت شد');return true;
  });
  return false;
});
const editL=id=>{if(!op('lead_profile'))return toast('اجازه ویرایش مشخصات ندارید');const l=S.leads.find(x=>x.id==id);form('ویرایش سرنخ',lf().filter(f=>f.k!=='stage'),l,v=>{
  const phone=assertLeadPhone(v.phone,id);if(!phone)return false;
  askConfirm({title:'تأیید ویرایش سرنخ',body:`<p>مشخصات سرنخ <b>${esc(v.name)}</b> ذخیره شود؟</p><p class=fd>تغییر مرحله از این فرم انجام نمی‌شود؛ کارت را بکشید یا از مسیر فروش پرونده استفاده کنید.</p>`},()=>{
    const prevProj=l.proj;
    Object.assign(l,{name:v.name,phone,src:v.src,proj:v.proj,rep:v.rep,next:v.next||'',loan:v.loan||'no',note:v.note||''});
    pushLeadHist(l,{from:l.stage,to:l.stage,note:v.note?`ویرایش مشخصات — ${v.note}`:'ویرایش مشخصات سرنخ',kind:'edit',vcName:l.vcName||'',vcPhone:l.vcPhone||'',visitAt:l.visitAt||''});
    if(VISIT_STAGES.has(+l.stage)&&(l.proj!==prevProj||!l.vcName)){
      const vc=applyVisitAssign(l);
      pushLeadHist(l,{from:l.stage,to:l.stage,note:'به‌روزرسانی هماهنگ‌کننده بازدید پس از تغییر پروژه',kind:'visit_assign',vcName:vc.name,vcPhone:vc.phone,visitAt:l.visitAt||''});
    }
    S.me=v.rep||S.me;save();render();toast('سرنخ ذخیره شد');return true;
  });
  return false;
})};
const toCust=id=>{if(!op('lead_convert')||!op('customer_create')||!canAct('cust_write'))return toast('اجازه تبدیل به مشتری ندارید');const l=S.leads.find(x=>x.id==id);form('ثبت به‌عنوان مشتری',CF,{name:l.name,phone:l.phone},v=>{
  if(!assertCustUniq(v))return false;
  askConfirm({title:'تأیید تبدیل به مشتری',body:`<p>سرنخ <b>${esc(l.name)}</b> به‌عنوان مشتری ثبت شود؟</p>`},()=>{
    const c={id:uid(),...v,kyc:{},notes:[],openedBy:actor(),openedAt:new Date().toISOString()};S.customers.push(c);l.cust=c.id;
    pushLeadHist(l,{from:l.stage,to:l.stage,note:'تبدیل سرنخ به مشتری',kind:'cust',vcName:l.vcName||'',vcPhone:l.vcPhone||'',visitAt:l.visitAt||''});
    save();render();toast('مشتری از روی سرنخ ساخته شد');return true;
  });
  return false;
})};
// تسهیلات و تحویل
const FD=['اوراق','رهن','کارشناسی','بیمه','مالیات','سایر هزینه‌ها و امور اداری'],HS=['—','واحد آماده – در انتظار تحویل','پروژه در حال ساخت','تحویل شد'],cc=id=>S.contracts.find(c=>c.id==id);
const setFac=(id,v)=>{const c=cc(id);if(!c)return;c.fac=v?FD.map(t=>({t,cost:0,done:false})):undefined;save();render()},setHand=(id,v)=>{const c=cc(id);if(!c)return;c.hand=v;save()},setF=(id,i,k,v)=>{const c=cc(id);if(!c||!c.fac||!c.fac[i])return;c.fac[i][k]=v;save();if(k=='done')render()};
function facV(c){const f=c.fac;return `<section class="units-panel noprint">
  <div class=u-head><h3>تسهیلات و تحویل</h3></div>
  <div class=fac-fields>
    <div>
      <label class=fac-l>خرید با تسهیلات</label>
      <label class="fac-sw sw"><span>فعال</span><input type=checkbox ${f?'checked':''} onchange="setFac('${c.id}',this.checked)" ${canAct('cont_edit')?'':'disabled'}></label>
    </div>
    <div>
      <label class=fac-l for="hand-${c.id}">وضعیت تحویل</label>
      <select id="hand-${c.id}" onchange="setHand('${c.id}',this.value)" ${canAct('cont_edit')?'':'disabled'}>${HS.map(x=>`<option ${c.hand==x?'selected':''}>${x}</option>`).join('')}</select>
    </div>
  </div>
  ${f?`<div class=fac-table>${tbl(['اقدام','هزینه (تومان)','انجام شد'],f.map((x,i)=>`<tr><td>${x.t}</td><td><input inputmode=numeric oninput="fmtIn(this)" value="${x.cost?money(x.cost):''}" onchange="setF('${c.id}',${i},'cost',num(this.value))" ${canAct('cont_edit')?'':'readonly'}></td><td><input type=checkbox style="width:auto" ${x.done?'checked':''} onchange="setF('${c.id}',${i},'done',this.checked)" ${canAct('cont_edit')?'':'disabled'}></td></tr>`).join(''))}<p class=fd style="padding:0 18px 14px">جمع هزینه‌ها: ${T(sum(f,x=>x.cost))} | انجام‌شده: ${F(f.filter(x=>x.done).length)} از ${F(f.length)}</p></div>`:''}
</section>`}
// پرونده مشتری، گزارش‌ها، پشتیبان
const KY=['تصویر کارت ملی','تصویر شناسنامه','شبا/حساب بانکی متعلق به خود مشتری','نشانی و شماره تماس تأییدشده','فرم اعلام پرداخت امضاشده'];
const setK=(id,k,v)=>{if(!op('customer_identity')||!canAct('cust_write'))return;const c=cust(id);if(!c.id)return;(c.kyc=c.kyc||{})[k]=!!v;if(!v)delete c.kyc[k];save();render()};
const addN=id=>canAct('cust_write')&&op('customer_notes')&&form('ثبت تماس / یادداشت',[{k:'d',l:'تاریخ',d:todayJ(),j:1,r:1},{k:'t',l:'شرح تماس یا پیگیری',t:'area',w:1,r:1},actorField()],0,v=>{const by=canEditActor()?v.by:actor();S.me=by;const c=cust(id);if(!c.id)return false;(c.notes=c.notes||[]).push({...v,by,h:nowHM()});save();render()});
function editCustomerNote(id,index){if(!op('customer_notes'))return toast('اجازه این عملیات را ندارید');
  if(!canAct('cust_write'))return;
  const note=cust(id).notes?.[index];
  if(!note)return;
  form('ویرایش پیگیری مشتری',[{k:'d',l:'تاریخ',j:1,r:1},actorField(),{k:'t',l:'شرح پیگیری',t:'area',r:1,w:1}],note,async values=>{
    Object.assign(note,values);render();return persistOk('تغییرات پیگیری ذخیره شد');
  });
}
function setCustTab(tab){V.tab=tab;remember();render()}
function custEmptyPane(msg){return `<div class="empty">${cuIcon('folder',40)}${esc(msg||'موردی ثبت نشده است.')}</div>`}
function custInfoPane(c,k){
  const facts=[['نام مستعار',c.nick],['نام پدر',c.father],['شماره شناسنامه',c.bc],['تاریخ تولد',c.birth],['کد پستی',c.postal],['نشانی',c.addr]];
  const done=KY.filter(x=>k[x]).length;
  const write=canAct('cust_write');
  const hi=`<h3>مشخصات</h3><dl class="dl" style="margin:0">${facts.map(([l,v])=>`<div><dt>${l}</dt><dd>${esc(F(v)||'—')}</dd></div>`).join('')}</dl>`;
  const hk=`<h3>مدارک و احراز هویت<span>${F(done)} از ${F(KY.length)}</span></h3>${custBar(Math.round(done/KY.length*100))}<ul class="ck" style="margin-top:12px">${KY.map(x=>`<li class="${k[x]?'ok':''}">${write?`<label><i>${k[x]?cuIcon('check',13):''}</i><input type="checkbox" ${k[x]?'checked':''} onchange="setK('${c.id}','${x}',this.checked)"><span>${esc(x)}</span></label>`:`<i>${k[x]?cuIcon('check',13):''}</i>${esc(x)}`}</li>`).join('')}</ul>`;
  const hf=`<h3>پیوست‌ها</h3>${filesPanel('customer',c.id,{open:true})}`;
  return hi+hk+hf;
}
function custContractsPane(c,cs){
  if(!cs.length)return custEmptyPane('قراردادی ندارد.');
  return cs.map(x=>{
    const share=ownerList(x).find(o=>o.customer===c.id);
    const paid=paidSum(x),rem=Math.max(0,x.total-paid),pct=x.total?Math.round(paid/x.total*100):0;
    return `<div class="card it"><div class="hd"><span class="ic t">${cuIcon('bld')}</span><div><h4>${esc(unitTxt(x.proj,x.unit))}</h4><p>${esc(x.no)} · <span class="tag">${esc(typeName(x.type))}</span> · ${share?F(share.share/1000)+' دانگ':'واگذار شده'}</p></div><button type="button" class="btn sm" onclick="go('cd','${x.id}')">باز کردن</button></div>${custBar(pct)}<div class="vals"><div><small>مبلغ کل</small><b>${money(x.total)}</b></div><div><small>پرداخت‌شده</small><b>${money(paid)}</b></div><div><small>مانده</small><b>${money(rem)}</b></div></div></div>`;
  }).join('')+(previousContracts(c.id)||'');
}
function custReservesPane(rv){
  if(!rv.length)return custEmptyPane('رزروی ندارد.');
  return rv.map(r=>`<div class="card it"><div class="hd"><span class="ic">${cuIcon('key')}</span><div><h4>${esc(unitTxt(r.proj,r.unit))}</h4><p>${esc(r.no)} · <span class="tag">${esc(RS[r.st]||'—')}</span></p></div><button type="button" class="btn sm" onclick="go('rd','${r.id}')">پرونده</button></div><div class="vals"><div><small>پرداخت‌شده</small><b>${money(rPaid(r))}</b></div></div></div>`).join('');
}
function custChecksPane(id){
  const checks=new Map(paymentCheckList().map(c=>[c.id,c]));
  const rows=paymentCheckUses().filter(r=>r.customer===id).sort((a,b)=>b.date.localeCompare(a.date));
  if(!rows.length)return custEmptyPane('پرداختی با چک ثبت نشده است.');
  return rows.map(r=>{
    const ch=checks.get(r.check)||{id:r.check};
    return `<div class="card it"><div class="hd"><span class="ic">${cuIcon('wallet')}</span><div><h4>${esc(r.title||'پرداخت')}</h4><p>${esc(chequeLabel(ch))}</p></div></div><div class="vals"><div><small>شماره پرونده</small><b>${esc(r.no)}</b></div><div><small>تاریخ پرداخت</small><b>${F(r.date)}</b></div><div><small>مبلغ</small><b>${money(r.amt)}</b></div></div></div>`;
  }).join('');
}
function custLeadsPane(ls){
  if(!ls.length)return custEmptyPane('سرنخ پیوندشده‌ای ندارد.');
  return ls.map(l=>`<div class="card it"><div class="hd"><span class="ic">${cuIcon('flag')}</span><div><h4>${esc(l.src||'سرنخ')}</h4><p>${esc(LS[l.stage]||'—')} · <span class="tag">${esc(l.rep||'—')}</span></p></div><button type="button" class="btn sm" onclick="go('lv','${l.id}')">پرونده سرنخ</button></div><div class="vals"><div><small>هماهنگ‌کننده بازدید</small><b>${esc(l.vcName||'—')}</b></div><div><small>پیگیری بعدی</small><b>${l.next?F(l.next):'—'}</b></div></div></div>`).join('');
}
function cuV(){
  const c=S.customers.find(x=>x.id==V.id);if(!c)return custV();
  const cs=custOwned(c),rv=S.reservations.filter(x=>x.cust==c.id),ls=S.leads.filter(x=>x.cust==c.id),ms=(S.appointments||[]).filter(x=>x.cust==c.id),k=c.kyc||{};
  const paid=custPaidAmt(c),remain=custRemainAmt(cs);
  const tab=V.tab||'road';
  const checkN=paymentCheckUses().filter(r=>r.customer===c.id).length;
  const tabs=[['road','روند پرونده',customerEvents(c).length],['contracts','قراردادها',cs.length],['reserves','رزروها',rv.length],['meets','قرارها',ms.length],['checks','چک‌ها',checkN],['leads','سرنخ',ls.length],['info','اطلاعات','']];
  const panes={road:()=>customerRoadmap(c),contracts:()=>custContractsPane(c,cs),reserves:()=>custReservesPane(rv),meets:()=>typeof custMeetsPane==='function'?custMeetsPane(ms):'',checks:()=>custChecksPane(c.id),leads:()=>custLeadsPane(ls),info:()=>custInfoPane(c,k)};
  const ops=[
    canAct('res_write')?`<button type="button" onclick="addR({cust:'${c.id}'})">رزرو</button>`:'',
    canAct('cont_add')?`<button type="button" onclick="addC({cust:'${c.id}'})">قرارداد</button>`:'',
    (typeof canMeetWrite==='function'?canMeetWrite():canAct('meet_write'))?`<button type="button" onclick="addMeet({cust:'${c.id}'})">قرار ملاقات</button>`:'',
    (can('acct')||can('admin'))?`<button type="button" onclick="openAcctForCustomer('${c.id}')">حسابداری / پرداخت</button>`:'',
    canAct('cust_write')?`<button type="button" onclick="addN('${c.id}')">ثبت تماس</button>`:'',
    canAct('cust_write')?`<button type="button" class="x" onclick="delCu('${c.id}')">حذف کامل پرونده</button>`:''
  ].filter(Boolean).join('');
  return `<div class="cust-ui">
    <button type="button" class="back" onclick="goBack()">${cuIcon('back',16)}بازگشت</button>
    <div class="card hero no-av"><div><h1>${custLabelHtml(c)}${custKycGap(c)?'<span class="tag w">مدارک ناقص</span>':''}</h1><p>کد ملی ${F(c.nid||'—')} · ${F(c.phone||'—')}</p></div>
      <div class="acts">${canAct('cust_write')?`<button type="button" class="btn" onclick="editCu('${c.id}')">${cuIcon('edit',16)}ویرایش مشخصات</button>`:''}${ops?`<details class="mn action-menu"><summary class="ops" aria-label="عملیات">${cuIcon('more',18)}عملیات</summary><div>${ops}</div></details>`:''}</div></div>
    <div class="card kpi"><div><b>${F(cs.length)}</b><span>قرارداد</span></div><div><b>${money(paid)}</b><span>پرداخت‌شده (تومان)</span></div><div><b>${money(remain)}</b><span>مانده (تومان)</span></div><div><b>${F(rv.length)}</b><span>رزرو</span></div></div>
    <nav class="tabs">${tabs.map(([key,label,n])=>`<button type="button" class="${tab===key?'on':''}" onclick="setCustTab('${key}')">${label}${n===''?'':`<small>${F(n)}</small>`}</button>`).join('')}</nav>
    <div class="pane" id="pane">${(panes[tab]||panes.road)()}</div>
  </div>`;
}
const dmDoc=(c,cu)=>{const L=(c.inst||[]).filter(i=>!i.paid&&diff(i.date)<=30);return `<div class=hd><span>شماره: ${c.no}</span><span>تاریخ: ${F(todayJ())}</span></div><h4>یادآوری / اظهارنامه پرداخت اقساط</h4><p>${esc(cu.name)} گرامی (کد ملی ${F(cu.nid)})؛ با سلام و احترام</p><p>بر اساس قرارداد ${c.no} مورخ ${F(c.date)} مربوط به ${esc(unitTxt(c.proj,c.unit))}، اقساط زیر سررسید شده یا نزدیک به سررسید است. خواهشمند است تا تاریخ‌های مقرر، وجه را از حساب بانکی متعلق به خودتان واریز و شماره پیگیری را به دفتر شرکت اعلام فرمایید. در صورت نیاز به هماهنگی، همکاران ما آماده راهنمایی هستند.</p>${L.length?tbl(['ردیف','شرح','مبلغ اصل','تخمین جریمه','سررسید','وضعیت'],L.map((i,k)=>{const d=diff(i.date),days=Math.max(0,-d),pct=instLatePct(c,i),fee=calcLateFee(i.amt,pct,days);return `<tr><td>${F(k+1)}</td><td>${esc(i.title)}</td><td>${money(balance(i))}</td><td>${days&&pct?money(fee)+` (${F(days)} روز × ${F(pct)}٪)`:'—'}</td><td>${F(i.date)}</td><td>${d<0?F(-d)+' روز تأخیر':d==0?'امروز':F(d)+' روز مانده'}</td></tr>`}).join('')):'<p>قسط سررسیدشده‌ای وجود ندارد.</p>'}<p>جمع اصل مبالغ: <b>${TW(sum(L,balance))}</b></p>${Number(c.latePctDaily)?`<p class=fd>نرخ جریمه دیرکرد قرارداد: ${F(c.latePctDaily)}٪ از مبلغ قسط به‌ازای هر روز تأخیر.</p>`:''}${sg([COMPANY,'خریدار'])}`};
const rcDoc=(c,cu,i)=>{
  if(i.parts)return '<h4>رسید واریزهای '+esc(i.title)+'</h4><p>قرارداد '+esc(c.no)+'</p>'+(typeof batchReceiptIntro==='function'?batchReceiptIntro(c,i):'')+receiptTable(c,[i])+'<p>جمع اصل دریافتی '+T(collected(i))+' — مانده قسط '+T(balance(i))+'</p>'+sg([COMPANY,'تحویل‌گیرنده']);
  const fee=Number(i&&i.lateFee)||0,base=Number(i&&i.amt)||0,pct=i?instLatePct(c,i):0;
  const total=base+fee;
  const lateHtml=fee||(i&&i.lateDays)?`<p>جزئیات جریمه دیرکرد: ${esc(lateDocLine({...i,_latePctUsed:pct}))}</p><p>اصل قسط: <b>${T(base)}</b> + جریمه: <b>${T(fee)}</b> = مبلغ دریافتی: <b>${TW(total)}</b></p>`:`<p>مبلغ اصل قسط: <b>${TW(base)}</b></p>`;
  return `<div class=hd><span>شماره قرارداد: ${c.no}</span><span>تاریخ: ${F((i&&i.pdate)||todayJ())}</span></div><h4>رسید دریافت وجه</h4><p>از ${esc(cu.name)} (کد ملی ${F(cu.nid)}) بابت «${esc((i&&i.title)||'—')}» ${esc(unitTxt(c.proj,c.unit))} با شماره پیگیری ${F((i&&i.ref)||'—')} دریافت شد.</p>${lateHtml}<p>جمع اصل پرداختی تا این تاریخ: ${T(paidSum(c))} | مانده قرارداد: ${T(c.total-paidSum(c))}${lateSum(c)?` | جمع جریمه‌های وصول‌شده: ${T(lateSum(c))}`:''}</p>${sg([COMPANY,'تحویل‌گیرنده'])}`;
};
const schedDoc=(c,cu)=>{
  const rows=(c.inst||[]).map((i,k)=>{
    const pct=instLatePct(c,i);
    const days=i.paid?(Number(i.lateDays)||0):Math.max(0,-diff(i.date));
    const fee=i.paid?(Number(i.lateFee)||0):calcLateFee(i.amt,pct,days);
    const status=i.paid?'پرداخت شد':collected(i)?'واریز جزئی — مانده '+T(balance(i)):(diff(i.date)<0?F(-diff(i.date))+' روز تأخیر':diff(i.date)===0?'سررسید امروز':i.date?F(diff(i.date))+' روز مانده':'بدون سررسید');
    const batchNote=i.paid&&typeof installmentBatchSummary==='function'?installmentBatchSummary(c,i):'';
    const note=[i.paid?lateDocLine({...i,_latePctUsed:pct}):(days&&pct?`تخمین: ${F(days)} روز × ${F(pct)}٪`:''),batchNote].filter(Boolean).join(' — ');
    return `<tr><td>${F(k+1)}</td><td>${esc(i.title||'قسط')}</td><td>${money(i.amt)}</td><td>${F(i.date)}</td><td>${status}</td><td>${i.paid?F(i.pdate||'—'):'—'}</td><td>${days?F(days):'—'}</td><td>${fee?money(fee):'—'}</td><td>${i.paid||fee?money(i.amt+fee):money(i.amt)}</td><td>${i.ref?F(i.ref):'—'}</td><td style="text-align:right;white-space:normal">${esc(note||'—')}</td></tr>`;
  }).join('');
  return `<div class=hd><span>شماره قرارداد: ${c.no}</span><span>تاریخ چاپ: ${F(todayJ())}</span></div>
  <h4>جدول اقساط و پرداخت‌ها</h4>
  <p>خریدار: <b>${esc(cu.name)}</b> — کد ملی ${F(cu.nid)} — ${esc(unitTxt(c.proj,c.unit))}</p>
  <p>مبلغ کل قرارداد: <b>${T(c.total)}</b> — پرداخت اصل: <b>${T(paidSum(c))}</b> — مانده: <b>${T(Math.max(0,c.total-paidSum(c)))}</b>${lateSum(c)?` — جریمه وصول‌شده: <b>${T(lateSum(c))}</b>`:''}</p>
  ${Number(c.latePctDaily)?`<p>نرخ پیش‌فرض جریمه دیرکرد: <b>${F(c.latePctDaily)}٪</b> از مبلغ هر قسط به‌ازای هر یک روز تأخیر از سررسید. فرمول: مبلغ قسط × نرخ٪ × تعداد روز تأخیر.</p>`:`<p class=fd>برای این قرارداد نرخ جریمه دیرکرد پیش‌فرض صفر است؛ در صورت تعریف روی قسط یا هنگام ثبت پرداخت اعمال می‌شود.</p>`}
  ${tbl(['ردیف','شرح','مبلغ اصل','سررسید','وضعیت','تاریخ پرداخت','روز تأخیر','جریمه','جمع','پیگیری','مستند جریمه'],rows)}
  ${typeof payPromisePrintHtml==='function'?payPromisePrintHtml(c):''}
  ${sg([COMPANY,esc(cu.name)])}`;
};
function rstr(inp){if(!can('admin'))return toast('فقط مدیر می‌تواند بازیابی کند');const f=inp.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const parsed=JSON.parse(r.result);const data=prepImport(parsed.data||parsed);if(!confirm('اطلاعات فعلی با فایل پشتیبان جایگزین شود؟'))return;applyState(data,S._v||0);save();render();toast('در حال بازیابی روی سرور…')}catch(e){toast('فایل پشتیبان معتبر نیست')}};r.readAsText(f);inp.value=''}
function repV(){
  if(typeof repPageHtml==='function')return repPageHtml();
  return empty('ماژول گزارش‌ها بارگذاری نشده است.');
}
// اسناد چاپی
const sg=(a)=>`<div class=sign>${a.map(x=>`<div>${x}</div>`).join('')}</div>`;
function doc(){if(window.SourceForms?.mapped())return SourceForms.view();
 const bar=`<div class="top noprint"><button onclick="goBack()">بازگشت</button><button class=pri onclick="printDoc()">چاپ</button>${V.k=='acct'||V.k=='checks'?'':`<button onclick="dlDoc()">دانلود Word</button><button onclick="saveDoc()">ذخیره ویرایش‌ها</button><button onclick="resetDoc()">بازنشانی به الگو</button><span style="color:var(--mut);font-size:12px">متن سند را مستقیم روی صفحه می‌توانید ویرایش کنید.</span>`}</div>`;
 if((V.k=='acct'||V.k=='checks')&&typeof acctDocView==='function')return acctDocView(bar);
 if(V.k=='res'){
  const r=S.reservations.find(x=>x.id==V.id);if(!r)return bar+empty('رزرونامه پیدا نشد');
  const c=cust(r.cust),p=proj(r.proj)||{name:'—',addr:''},u=unitOf(r.proj,r.unit);
  if(typeof reserveDoc==='function'){
    const miss=typeof reserveMissing==='function'?reserveMissing(r):[];
    return bar+`${miss.length?`<div class="note noprint">برای متن کامل‌تر این موارد را پر کنید: ${esc(miss.join('، '))} — <button class=sm onclick="editReserveDoc('${r.id}')">تکمیل فیلدها</button></div>`:`<div class="noprint" style="margin:0 0 10px"><button class=sm onclick="editReserveDoc('${r.id}')">تکمیل / ویرایش فیلدها</button></div>`}<div class="paper legal">${reserveDoc(r,c,p,u)}</div>`;
  }
  return bar+empty('قالب رزرونامه بارگذاری نشده است');
 }
 const c=S.contracts.find(x=>x.id==V.id);if(!c)return bar+empty('قرارداد پیدا نشد');const cu=cust(c.cust),p=proj(c.proj)||{name:'—',addr:''},u=unitOf(c.proj,c.unit);
 if(V.k=='dm')return bar+`<div class=paper>${dmDoc(c,cu)}</div>`;
 if(V.k=='sched')return bar+`<div class=paper>${schedDoc(c,cu)}</div>`;
 if(V.k=='rc')return bar+`<div class=paper>${rcDoc(c,cu,(c.inst||[]).find(x=>x.id==V.i)||(c.inst||[])[0]||{amt:0,title:'',pdate:'',ref:''})}</div>`;
 if(V.k=='p')return bar+`<div class=paper><h4>فرم اعلام پرداخت اقساط / بدهی</h4><p>آقای/خانم/شرکت: <b>${esc(cu.name)}</b> کد ملی: ${F(cu.nid)} شماره همراه: ${F(cu.phone)}</p>
  <p>اینجانب ${esc(cu.name)} فرزند ${esc(cu.father||'')} دارای کد ملی ${F(cu.nid)} در کمال صحت و سلامت عقلی اعلام می‌دارم در صورت احراز هرگونه مغایرت یا کشف فسادی در ارائه اطلاعات و اسناد (اصل و کپی) مربوط به پرداخت وجوه اقساط قرارداد ${c.no} مورخ ${F(c.date)}، متعهد به پرداخت دو برابر وجه کل قرارداد مذکور به ${PENALTY_TO} به عنوان وجه التزام می‌باشم و هرگونه ادعایی در این رابطه را از خود سلب و ساقط می‌نمایم.</p>
  ${Number(c.latePctDaily)?`<p class=fd>جریمه دیرکرد این قرارداد: ${F(c.latePctDaily)}٪ از مبلغ هر قسط به‌ازای هر روز تأخیر از سررسید.</p>`:''}
  ${receiptTable(c,c.inst)}
  <div class=pay-sign>
    <div class=pay-sign-box><span>امضا</span></div>
    <div class=pay-sign-box fp><span>اثر انگشت ۱</span></div>
    <div class=pay-sign-box fp><span>اثر انگشت ۲</span></div>
  </div>
  </div>`;
 const t=TYPES[c.type];if(!t)return bar+empty('نوع قرارداد نامعتبر است');
 if(c.type==='lease')return empty('قالب رسمی بارگذاری نشد. صفحه را دوباره باز کنید.');
 if(c.type==='invest'&&typeof investDoc==='function'){
  const miss=typeof investMissing==='function'?investMissing(c):[];
  return bar+`${miss.length?`<div class="note noprint">برای متن کامل‌تر این موارد را پر کنید: ${esc(miss.join('، '))} — <button class=sm onclick="editInvestDoc('${c.id}')">تکمیل فیلدها</button></div>`:''}<div class="paper legal">${investDoc(c,cu,p,u)}</div>`;
 }
 return bar+`<div class=paper><div class=hd><span>شماره: ${c.no}</span><span>تاریخ: ${F(c.date)}</span></div><p style="text-align:center">بسم الله الرحمن الرحیم</p><h4>قرارداد ${t.name}</h4>${ownershipPrint(c)}
 ${t.full?fullC(c,cu,p,u,t):`<p><b>ماده ۱ – طرفین:</b> ${t.a}: ${COMPANY}. ${t.b}: ${esc(cu.name)} فرزند ${esc(cu.father||'—')} کد ملی ${F(cu.nid)} شماره شناسنامه ${F(cu.bc||'—')} همراه ${F(cu.phone)} نشانی: ${esc(cu.addr||'—')}.</p>
 <p><b>ماده ۲ – موضوع:</b> ${t.name} یک واحد ${esc(u.kind||'')} به شماره <b>${esc(u.no)}</b> طبقه ${esc(u.floor||'—')} با متراژ ${F(u.area)} متر مربع در پروژه ${esc(p.name)} به نشانی ${esc(p.addr)} همراه با مشاعات و پارکینگ/انباری مرتبط، طبق مشخصات فنی توافق‌شده.</p>
 <p><b>ماده ۳ – ${t.dur}:</b> ${F(c.dur)} ماه از تاریخ ${F(c.date)}.</p>
 <p><b>ماده ۴ – ${t.pr} و نحوه پرداخت:</b> مبلغ کل <b>${TW(c.total)}</b> است که از این مبلغ <b>${TW(payParts(c).down)}</b> به‌عنوان پیش‌پرداخت، <b>${TW(payParts(c).inst)}</b> در قالب اقساط، و <b>${TW(payParts(c).cash)}</b> به‌صورت نقدی/الباقی تسویه می‌شود و به حساب اعلام‌شده توسط ${t.a} پرداخت می‌گردد. ${installmentClauses(c).map(esc).join('<br>')} تاریخ ثبت واریز در سامانه بانکی ملاک است.</p>
 <p><b>ماده ۵ – تعهدات ${t.b}:</b> پرداخت به‌موقع اقساط، حفظ و نگهداری واحد، رعایت مقررات ساختمان و عدم واگذاری به غیر بدون رضایت کتبی ${t.a}.</p>
 <p><b>ماده ۶ – تخلف و فسخ:</b> عدم پرداخت هر قسط در سررسید و پس از ۳ روز مهلت، ${t.a} را مجاز به فسخ قرارداد می‌کند و هزینه‌های ایجادشده از مبالغ پرداختی کسر می‌گردد.</p>
 <p><b>ماده ۷ – تحویل و انتقال:</b> ${t.end}</p>
 <p><b>ماده ۸ – حل اختلاف:</b> اختلافات ابتدا با مذاکره و در غیر این صورت از طریق داور مرضی‌الطرفین حل و فصل می‌شود و رأی داور لازم‌الاجراست.</p>
 <p><b>ماده ۹ – نسخ:</b> این قرارداد در ۹ ماده و ۲ نسخه با اعتبار یکسان تنظیم و امضا شد. ${esc(c.note||'')}</p>`}
 ${sg([t.a,t.b,'شاهد ۱','شاهد ۲'])}</div>`}
function unitNameById(id){return (ORG_UNITS.find(u=>u.id===id)||{}).name||'—'}
function adminV(){location.href='/admin';return empty('در حال انتقال به پنل مدیریت…')}
async function loadUsers(){
  try{USERS=await api('/api/users');if(V.n==='admin')render()}catch(e){if(e.message!=='auth')toast(e.message)}
}
async function loadOrgUnits(){
  try{ORG_UNITS=await api(can('admin')?'/api/units/all':'/api/units');if(V.n==='inbox'||V.n==='wd'&&!document.querySelector('.follow-entry[data-editing]'))render()}catch(e){if(e.message!=='auth')toast(e.message)}
}
async function loadDirectory(){
  try{DIR_USERS=await api('/api/users/directory')}catch(e){DIR_USERS=[]}
}
function permChecks(selected,role){
  const defs=LEGAL_OPTS.perms.length?LEGAL_OPTS.perms:[{k:'dash',l:'داشبورد'},{k:'lead',l:'سرنخ'},{k:'proj',l:'پروژه'},{k:'cust',l:'مشتری'},{k:'cont',l:'قرارداد'},{k:'res',l:'رزرو'},{k:'rep',l:'گزارش'},{k:'legal',l:'حقوقی'},{k:'inbox',l:'صندوق ارجاعات'},{k:'inbox_all',l:'مشاهده همه ارجاعات سامانه'},{k:'write',l:'ویرایش'},{k:'admin',l:'ادمین'}];
  const set=new Set(selected||[]);
  return `<div class="checks w" id=permBox>${defs.map(p=>`<label><input type=checkbox data-p="${p.k}" ${role==='admin'||set.has(p.k)?'checked':''} ${role==='admin'?'disabled':''}> ${esc(p.l)}</label>`).join('')}</div>`;
}
function unitChecks(selected){
  const set=new Set(selected||[]);
  if(!ORG_UNITS.length)return `<div class="fd w" id=unitBox>ابتدا یک واحد سازمانی بسازید.</div>`;
  return `<div class="checks w" id=unitBox>${ORG_UNITS.map(u=>`<label><input type=checkbox data-u="${u.id}" ${set.has(u.id)?'checked':''}> ${esc(u.name)}</label>`).join('')}</div>`;
}
function collectPerms(m){return [...m.querySelectorAll('#permBox [data-p]:checked')].map(e=>e.dataset.p)}
function collectUnits(m){return [...m.querySelectorAll('#unitBox [data-u]:checked')].map(e=>e.dataset.u)}
function userForm(title,init,ok){
  const m=$('#modal');init=init||{};
  m.innerHTML=`<div class=box><h3 style="margin-top:0">${title}</h3><div class=grid>
   <label>نام<input name=name></label>
   <label>نام کاربری انگلیسی<input name=username ${init.id?'readonly':''}></label>
   <label>رمز عبور<input name=password type=password autocomplete=new-password placeholder="${init.id?'خالی = بدون تغییر':''}"></label>
   <label>نقش<select name=role><option value=staff>کارشناس فروش</option><option value=legal>واحد حقوقی</option><option value=admin>مدیر</option></select></label>
   <label class=w>عضویت در واحدها${unitChecks(init.unitIds)}</label>
   <label class=w>دسترسی‌های بخشی${permChecks(init.perms,init.role||'staff')}</label>
   ${init.id?`<label class=w style="display:flex;gap:8px;align-items:center"><input name=active type=checkbox style="width:auto" ${init.active!==false?'checked':''}> حساب فعال باشد</label>`:''}
  </div><div class=act><button type=button class=pri id=ok>ثبت</button><button type=button onclick="closeM()">انصراف</button></div></div>`;
  openM();
  m.querySelector('[name=name]').value=init.name||'';
  m.querySelector('[name=username]').value=init.username||'';
  m.querySelector('[name=role]').value=init.role||'staff';
  m.querySelector('[name=role]').onchange=e=>{
    const role=e.target.value;
    const defs=LEGAL_OPTS.roleDefaults?.[role]||[];
    m.querySelector('#permBox').outerHTML=permChecks(defs,role);
  };
  $('#ok').onclick=async()=>{
    const v={name:m.querySelector('[name=name]').value.trim(),username:m.querySelector('[name=username]').value.trim(),password:m.querySelector('[name=password]').value,role:m.querySelector('[name=role]').value,perms:collectPerms(m),unitIds:collectUnits(m)};
    if(init.id)v.active=!!m.querySelector('[name=active]')?.checked;
    if(!v.name||!v.username){toast('نام و نام کاربری را وارد کنید');return}
    if(!init.id&&v.password.length<5){toast('رمز حداقل ۵ کاراکتر باشد');return false}
    if(init.id&&v.password&&v.password.length<5){toast('رمز حداقل ۵ کاراکتر باشد');return false}
    const btn=$('#ok');btn.disabled=true;
    try{const r=await ok(v);if(r!==false&&btn.isConnected)closeM()}finally{btn.disabled=false}
  };
}
function addUser(){userForm('کاربر جدید',{role:'staff',perms:LEGAL_OPTS.roleDefaults?.staff||[],unitIds:[]},async v=>{try{await api('/api/users',{method:'POST',body:JSON.stringify(v)});toast('کاربر ساخته شد');loadUsers();loadOrgUnits()}catch(e){if(e.message!=='auth')toast(e.message);return false}})}
function editUser(id){const u=USERS.find(x=>x.id===id);if(!u)return;userForm('ویرایش کاربر',u,async v=>{try{await api('/api/users/'+id,{method:'PUT',body:JSON.stringify(v)});toast('کاربر به‌روز شد');loadUsers();loadOrgUnits()}catch(e){if(e.message!=='auth')toast(e.message);return false}})}
async function delUser(id){
  if(!confirm('این کاربر حذف شود؟'))return;
  try{await api('/api/users/'+id,{method:'DELETE'});loadUsers();loadOrgUnits()}catch(e){if(e.message!=='auth')toast(e.message)}
}
function orgUnitForm(title,init,ok){
  const m=$('#modal');init=init||{};
  const activeUsers=USERS.filter(u=>u.active!==false);
  const memberSet=new Set(init.memberIds||[]);
  const memberChecks=activeUsers.length?`<div class="checks w" id=memberBox>${activeUsers.map(u=>`<label><input type=checkbox data-m="${u.id}" ${memberSet.has(u.id)?'checked':''}> ${esc(u.name)} <span class=fd>(${esc(u.username)})</span></label>`).join('')}</div>`:'<div class=fd>ابتدا کاربر بسازید.</div>';
  const headOpts=`<option value="">— بدون مدیر واحد —</option>`+activeUsers.map(u=>`<option value="${u.id}" ${init.headId===u.id?'selected':''}>${esc(u.name)} (${esc(u.username)})</option>`).join('');
  m.innerHTML=`<div class=box><h3 style="margin-top:0">${title}</h3><div class=grid>
   <label>نام واحد<input name=name placeholder="مثلاً امور قراردادها"></label>
   <label>کد انگلیسی<input name=code ${init.code==='legal'?'readonly':''} placeholder="contracts"></label>
   <label class=w>مدیر واحد<select name=headId>${headOpts}</select><span class=fd>مدیر واحد می‌تواند ارجاع بدهد، پیگیری کند و به‌عنوان گیرنده دیده شود.</span></label>
   <label class=w>توضیح<textarea name=note rows=2></textarea></label>
   <label class=w>اعضای واحد${memberChecks}</label>
   ${init.id&&init.code!=='legal'?`<label class=w style="display:flex;gap:8px;align-items:center"><input name=active type=checkbox style="width:auto" ${init.active!==false?'checked':''}> واحد فعال باشد</label>`:''}
  </div><div class=act><button type=button class=pri id=ok>ثبت</button><button type=button onclick="closeM()">انصراف</button></div></div>`;
  openM();
  m.querySelector('[name=name]').value=init.name||'';
  m.querySelector('[name=code]').value=init.code||'';
  m.querySelector('[name=note]').value=init.note||'';
  $('#ok').onclick=async()=>{
    const headId=m.querySelector('[name=headId]').value;
    const memberIds=[...m.querySelectorAll('#memberBox [data-m]:checked')].map(e=>e.dataset.m);
    if(headId&&!memberIds.includes(headId))memberIds.push(headId);
    const v={name:m.querySelector('[name=name]').value.trim(),code:m.querySelector('[name=code]').value.trim().toLowerCase(),note:m.querySelector('[name=note]').value.trim(),memberIds,headId};
    if(init.id&&init.code!=='legal')v.active=!!m.querySelector('[name=active]')?.checked;
    if(!v.name||!v.code){toast('نام و کد واحد را وارد کنید');return}
    const btn=$('#ok');btn.disabled=true;
    try{const r=await ok(v);if(r!==false&&btn.isConnected)closeM()}finally{btn.disabled=false}
  };
}
function addOrgUnit(){orgUnitForm('واحد سازمانی جدید',{},async v=>{try{await api('/api/units',{method:'POST',body:JSON.stringify(v)});toast('واحد ساخته شد');await loadOrgUnits();loadUsers()}catch(e){if(e.message!=='auth')toast(e.message);return false}})}
function editOrgUnit(id){const u=ORG_UNITS.find(x=>x.id===id);if(!u)return;orgUnitForm('ویرایش واحد',u,async v=>{try{await api('/api/units/'+id,{method:'PUT',body:JSON.stringify(v)});toast('واحد به‌روز شد');await loadOrgUnits();loadUsers()}catch(e){if(e.message!=='auth')toast(e.message);return false}})}
async function delOrgUnit(id){
  if(!confirm('این واحد حذف شود؟'))return;
  try{await api('/api/units/'+id,{method:'DELETE'});toast('واحد حذف شد');loadOrgUnits();loadUsers()}catch(e){if(e.message!=='auth')toast(e.message)}
}
async function saveAdminSettings(){
  try{
    const body={legalDays:num($('#legalDays').value),days:num($('#resDays').value),fine:num($('#fineAmt').value),autoLegal:$('#autoLegal').checked};
    const saved=await api('/api/admin/settings',{method:'PUT',body:JSON.stringify(body)});
    S.cfg={...S.cfg,legalDays:saved.legalDays,days:saved.days,fine:saved.fine,autoLegal:saved.autoLegal};
    toast(`تنظیمات ذخیره شد${saved.synced?.created?`؛ ${F(saved.synced.created)} پرونده جدید ارجاع شد`:''}`);
    render();
  }catch(e){if(e.message!=='auth')toast(e.message)}
}
async function uploadWorkAttachments(caseId,fileList,note=''){
  const files=[...fileList||[]];
  if(!files.length)return 0;
  const noteText=String(note||'').trim().slice(0,500);
  let n=0;
  for(const f of files){
    if(f.size>8*1024*1024)throw Error('حجم «'+f.name+'» بیش از ۸ مگابایت است.');
    const params=new URLSearchParams({title:f.name,category:'پیوست ارجاع'});
    if(noteText)params.set('note',noteText);
    const r=await fetch('/api/files/workcase/'+encodeURIComponent(caseId)+'?'+params,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:f,credentials:'same-origin'});
    if(!r.ok)throw Error((await r.json().catch(()=>({}))).message||'بارگذاری فایل ناموفق بود');
    n+=1;
  }
  return n;
}
function referralAssigneeOptions(uid){
  const unit=ORG_UNITS.find(u=>u.id===uid);
  const headId=unit?.headId||'';
  const inUnit=u=>(u.unitIds||[]).includes(uid)||(unit?.memberIds||[]).includes(u.id);
  const members=DIR_USERS.filter(inUnit);
  const admins=DIR_USERS.filter(u=>u.role==='admin'&&!inUnit(u));
  const seen=new Set();
  const opts=['<option value="">صندوق مشترک واحد</option>','<option value="*">همه اعضای فعلی واحد</option>'];
  const push=(u,label)=>{if(!u||seen.has(u.id))return;seen.add(u.id);opts.push(`<option value="${u.id}">${esc(label||u.name)}</option>`)};
  if(headId){
    const head=DIR_USERS.find(u=>u.id===headId)||members.find(u=>u.id===headId);
    push(head,(head?.name||'مدیر واحد')+' — مدیر واحد');
  }
  for(const u of members.sort((a,b)=>a.name.localeCompare(b.name,'fa'))){
    push(u,u.id===headId?`${u.name} — مدیر واحد`:u.role==='admin'?`${u.name} — مدیر سامانه`:u.name);
  }
  for(const u of admins.sort((a,b)=>a.name.localeCompare(b.name,'fa')))push(u,`${u.name} — مدیر سامانه`);
  return opts.join('');
}
function fillReferralAssignees(m){
  const rows=[...m.querySelectorAll('.refer-dest')];
  if(!rows.length){
    const uid=m.querySelector('[name=unitId]')?.value;
    const sel=m.querySelector('[name=assignedTo]');
    if(uid&&sel)sel.innerHTML=referralAssigneeOptions(uid);
    return;
  }
  for(const row of rows){
    const uid=row.querySelector('[data-dest=unit]').value;
    const sel=row.querySelector('[data-dest=to]');
    const keep=sel.value;
    sel.innerHTML=referralAssigneeOptions(uid);
    if([...sel.options].some(o=>o.value===keep))sel.value=keep;
  }
}
function referDestRowHtml(units,selected){
  return `<div class="refer-dest">
    <label>واحد مقصد<select data-dest="unit">${units.map(u=>`<option value="${u.id}" ${u.id===selected?'selected':''}>${esc(u.name)}</option>`).join('')}</select></label>
    <label>گیرنده<select data-dest="to"></select></label>
    <button type="button" class="refer-dest-del">حذف</button>
  </div>`;
}
function bindReferDests(m,units,defaults){
  const box=m.querySelector('#referDests');
  const fallback=defaults?.[0]?.unitId||units[0]?.id||'';
  const sync=()=>{
    const rows=[...box.querySelectorAll('.refer-dest')];
    rows.forEach(row=>{row.querySelector('.refer-dest-del').hidden=rows.length<2});
    fillReferralAssignees(m);
  };
  const add=(pref)=>{
    if(box.querySelectorAll('.refer-dest').length>=12){toast('حداکثر ۱۲ مقصد می‌توانید اضافه کنید');return}
    const unitId=pref?.unitId||fallback;
    box.insertAdjacentHTML('beforeend',referDestRowHtml(units,unitId));
    const row=box.lastElementChild;
    row.querySelector('[data-dest=unit]').onchange=()=>fillReferralAssignees(m);
    row.querySelector('.refer-dest-del').onclick=()=>{row.remove();sync()};
    sync();
    if(pref){
      const sel=row.querySelector('[data-dest=to]');
      const val=pref.audience?.length?'*':(pref.assignedTo||'');
      if([...sel.options].some(o=>o.value===val))sel.value=val;
    }
  };
  m.querySelector('#referAddDest').onclick=()=>add();
  for(const pref of (defaults?.length?defaults:[{unitId:fallback}]))add(pref);
}
function readReferDests(m){
  return [...m.querySelectorAll('.refer-dest')].map(row=>{
    const unitId=row.querySelector('[data-dest=unit]').value;
    const id=row.querySelector('[data-dest=to]').value;
    const dest={unitId};
    if(id==='*')dest.delivery='members';
    else if(id)dest.assignedTo=id;
    return dest;
  }).filter(d=>d.unitId);
}
async function openReferDialog(pre){
  if(!canRefer())return toast('اجازه ارجاع ندارید');
  pre=pre||{};
  if(!ORG_UNITS.length)await loadOrgUnits();
  if(!DIR_USERS.length)await loadDirectory();
  const units=(ORG_UNITS.filter(u=>u.active!==false));
  const legal=units.find(u=>u.code==='legal');
  const defaultUnit=pre.unitId||(pre.unitCode==='legal'&&legal?legal.id:'')||(units[0]?.id||'');
  const m=$('#modal');
  const kindOpts=((LEGAL_OPTS.caseKinds?.length&&LEGAL_OPTS.caseKinds)||[{k:'text',l:'متن آزاد'},{k:'installment',l:'قسط معوق'},{k:'contract',l:'قرارداد'},{k:'reservation',l:'رزرو'},{k:'check',l:'چک'},{k:'report',l:'گزارش'},{k:'payment',l:'پرداخت'}]).filter(k=>pre.kind?k.k===pre.kind:['text','report'].includes(k.k));
  m.innerHTML=`<div class="box refer-box"><h3 style="margin-top:0">ارجاع جدید</h3>
  <p class="fd" style="margin:-4px 0 12px">متن، فایل یا هر دو را به یک یا چند واحد یا شخص بفرستید.</p>
  <div class="refer-dests" id="referDests"></div>
  <button type="button" class="refer-add-dest" id="referAddDest">+ افزودن مقصد</button>
  <div class=grid>
   <label>نوع ارجاع<select name=kind>${kindOpts.map(k=>`<option value="${k.k}" ${(pre.kind||'text')===k.k?'selected':''}>${esc(k.l)}</option>`).join('')}</select></label>
   <label>اولویت<select name=priority><option value=normal>عادی</option><option value=high ${pre.priority==='high'?'selected':''}>بالا</option></select></label>
   <label class=w>عنوان<input name=title placeholder="خلاصهٔ کوتاه ارجاع"></label>
   <label class=w>متن ارجاع<textarea name=body class="grow-area" rows=3 placeholder="شرح کار، انتظار، مهلت و نکات مهم…"></textarea></label>
   <label class=w>پیوست فایل (اختیاری)<input type=file name=attach multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx"><span class="fd">PDF، تصویر، Word یا Excel — تا ۸ مگابایت</span></label>
   <label class=w>توضیح پیوست (اختیاری)<input name=attachNote maxlength=500 placeholder="اگر لازم است، توضیح کوتاه برای فایل بنویسید"></label>
  </div><div class=act><button type=button class=pri id=ok>ثبت و ارسال ارجاع</button><button type=button onclick="closeM()">انصراف</button></div></div>`;
  openM();
  bindReferDests(m,units,[{unitId:defaultUnit}]);
  if(pre.title)m.querySelector('[name=title]').value=pre.title;
  if(pre.body)m.querySelector('[name=body]').value=pre.body;
  bindAutoGrow(m.querySelector('[name=body]'),{min:96,max:520});
  $('#ok').onclick=async()=>{
    const destinations=readReferDests(m);
    const payload={
      destinations,
      unitId:destinations[0]?.unitId||'',
      kind:m.querySelector('[name=kind]').value,
      priority:m.querySelector('[name=priority]').value,
      title:m.querySelector('[name=title]').value.trim(),
      body:m.querySelector('[name=body]').value.trim(),
      contractId:pre.contractId,instId:pre.instId,reservationId:pre.reservationId,
      sourceKey:pre.sourceKey,ledgerId:pre.ledgerId,checkId:pre.checkId,
    };
    if(pre.kind)payload.kind=pre.kind;
    if(!destinations.length){toast('حداقل یک مقصد برای ارجاع لازم است');return}
    if(payload.kind==='text'||payload.kind==='report'){if(!payload.title&&!payload.body){toast('عنوان یا توضیحات لازم است');return}}
    const files=m.querySelector('[name=attach]')?.files;
    const attachNote=m.querySelector('[name=attachNote]')?.value||'';
    const btn=$('#ok');btn.disabled=true;btn.textContent='در حال ثبت…';
    try{
      let c=await api('/api/workcases',{method:'POST',body:JSON.stringify(payload)});
      if(files?.length){
        btn.textContent='در حال پیوست فایل…';
        await uploadWorkAttachments(c.id,files,attachNote);
        c=await api('/api/workcases/'+encodeURIComponent(c.id));
      }
      upsertCase(c);
      toast(destinations.length>1?`ارجاع برای ${F(destinations.length)} مقصد ثبت شد`:'ارجاع ثبت شد');closeM();
      if(canInbox()){pushNav();V={n:'wd',id:c.id};remember();loadInbox();commitNav()}else render();
    }catch(e){if(e.message!=='auth')toast(e.message)}
    finally{if($('#ok')){$('#ok').disabled=false;$('#ok').textContent='ثبت و ارسال ارجاع'}}
  };
}
async function referInst(cid,iid){
  const c=S.contracts.find(x=>x.id===cid);const inst=(c?.inst||[]).find(i=>i.id===iid);
  openReferDialog({
    kind:'installment',unitCode:'legal',priority:'high',
    contractId:cid,instId:iid,
    title:c?`قسط معوق ${c.no}${inst?` – ${inst.title||''}`:''}`:'قسط معوق',
    body:'ارجاع قسط معوق برای پیگیری وصول',
  });
}
function referCheck(id){
  const ch=(S.checks||[]).find(c=>c.id===id);
  if(!ch)return toast('چک پیدا نشد');
  const party=(S.parties||[]).find(p=>p.id===ch.party);
  const label=ch.sayad||ch.serial||'';
  const due=normJ(ch.dueDate);
  openReferDialog({
    kind:'check',checkId:id,
    priority:ch.status==='bounced'||(due&&due<todayJ())?'high':'normal',
    title:`چک ${label}${party?' — '+party.name:''}`.trim(),
    body:`ارجاع چک ${ch.type==='in'?'دریافتی':'پرداختی'} به مبلغ ${money(ch.amt)}${ch.dueDate?'، سررسید '+ch.dueDate:''}${ch.bank?'، بانک '+ch.bank:''}`,
  });
}
function referToLegal(){openReferDialog({unitCode:'legal',kind:'text'})}
function referContract(cid){
  const c=S.contracts.find(x=>x.id===cid);
  openReferDialog({kind:'contract',contractId:cid,title:c?`قرارداد ${c.no}`:'ارجاع قرارداد',body:''});
}
let inboxRead=0,legalRead=0,INBOX_READY=false,LEGAL_READY=false;
async function loadLegal(){
  if(!can('legal'))return;
  const request=++legalRead;
  try{
    const body=await api('/api/legal/cases');
    if(request!==legalRead)return;
    LEGAL=body.cases||[];LEGAL_STATS=body.stats||{};LEGAL_READY=true;
    if(body.settings)S.cfg={...S.cfg,...body.settings};
    if(V.n==='legal'||V.n==='ld'&&!document.querySelector('.follow-entry[data-editing]'))render();
    if(V.n==='dash')refreshCaseCounts();
  }catch(e){LEGAL_READY=true;if(e.message!=='auth')toast(e.message);if(V.n==='ld')render()}
}
async function loadInbox(background=false){
  if(!canInbox())return;
  const request=++inboxRead;
  try{
    if(!ORG_UNITS.length)ORG_UNITS=await api('/api/units').catch(()=>[]);
    const body=await api('/api/workcases');
    if(request!==inboxRead)return;
    const updated=body.cases||[];
    const changed=JSON.stringify(WORK)!==JSON.stringify(updated);
    WORK=updated;WORK_STATS=body.stats||{};INBOX_READY=true;
    updateReferralAlerts();
    if(background&&(!changed||document.hidden))return;
    if((V.n==='inbox'||V.n==='wd')&&!document.querySelector('.follow-entry[data-editing],#modal.on,.sheet.on')&&(!background||!document.activeElement?.matches('input,textarea,select')))render();
    if(V.n==='dash')refreshCaseCounts();
  }catch(e){INBOX_READY=true;if(!background&&e.message!=='auth')toast(e.message);if(V.n==='wd')render()}
}
function refdStateView({loading,title,note,backView,backLabel}){
  if(loading){
    return `<div class="refd-ui"><div class="refd-state" role="status" aria-live="polite">
      <div class="refd-spin" aria-hidden="true"></div>
      <h2>در حال بارگذاری</h2>
      <p>لطفاً چند لحظه صبر کنید…</p>
    </div></div>`;
  }
  return `<div class="refd-ui"><div class="refd-state">
    <h2>${esc(title||'پیدا نشد')}</h2>
    <p>${esc(note||'')}</p>
    <button type="button" class="btn" onclick="goBack()">${esc(backLabel||'بازگشت')}</button>
  </div></div>`;
}
function stLabel(s){return (LEGAL_OPTS.caseStatus.find(x=>x.k===s)||{l:s==='new'?'ارجاع‌شده':s==='working'||s==='waiting'?'در حال پیگیری':s==='done'?'مختومه':s}).l}
function caseStatusCols(){
  const cols=(LEGAL_OPTS.caseStatus||[]).filter(s=>s.k&&s.k!=='waiting');
  return cols.length?cols:[{k:'new',l:'ارجاع‌شده'},{k:'working',l:'در حال پیگیری'},{k:'done',l:'مختومه'}];
}
function kindLabel(k){return (LEGAL_OPTS.caseKinds.find(x=>x.k===k)||{l:({installment:'قسط معوق',reservation:'رزرو',contract:'قرارداد',check:'چک',payment:'پرداخت',report:'گزارش',text:'متن آزاد',manual:'دستی'})[k]||'ارجاع'}).l}
function moneyBar(paid,total){const p=total>0?Math.min(100,Math.round(paid/total*100)):0;return `<div class=barwrap title="${F(p)}٪"><div class=barfill style="width:${p}%"></div></div><div class=fd>وصول‌شده ${money(paid)} از ${money(total)} (${F(p)}٪)</div>`}
function meId(){return String(ME.id||'')}
function caseDests(c){
  if(c?.destinations?.length)return c.destinations;
  return [{unitId:c?.currentUnitId||'',unitName:c?.currentUnitName||'',assignedTo:c?.assignedTo||'',assignedName:c?.assignedName||'',audience:c?.audience}];
}
function caseUnitsLabel(c){
  const names=[...new Set(caseDests(c).map(d=>d.unitName).filter(Boolean))];
  return names.join('، ')||c?.currentUnitName||'—';
}
function destHolder(d){
  return d?.audience?.length?'همه اعضای واحد ('+F(d.audience.length)+' نفر)':d?.assignedName||'صندوق مشترک واحد';
}
function caseHolder(c){
  const dests=caseDests(c);
  if(dests.length===1)return destHolder(dests[0]);
  return dests.map(d=>(d.unitName?d.unitName+' · ':'')+destHolder(d)).join('؛ ');
}
function destToMe(d,id,units){
  return String(d.assignedTo||'')===id||(units.has(String(d.unitId||''))&&(d.audience?.length?d.audience.includes(id):!d.assignedTo));
}
function caseHasUnit(c,unitId){return !unitId||caseDests(c).some(d=>String(d.unitId||'')===String(unitId))}
function lastFollowOf(c){
  const tl=(c.timeline||[]).filter(e=>e.type==='follow');
  if(tl.length)return tl[0];
  return (c.follows||[])[0]||null;
}
function followCount(c){return (c.timeline||[]).filter(e=>e.type==='follow').length||(c.follows||[]).length||0}
function inboxScoped(items,scope){
  const id=meId(),name=ME.name||'',units=new Set(ME.unitIds||[]);
  if(scope==='tome')return items.filter(c=>caseDests(c).some(d=>destToMe(d,id,units)));
  if(scope==='byme')return items.filter(c=>String(c.referredById||'')===id);
  if(scope==='followed')return items.filter(c=>{
    const ev=[...(c.timeline||[]),...(c.follows||[])];
    return ev.some(e=>(!e.type||e.type==='follow')&&(String(e.byId||'')===id||e.by===name));
  });
  return items;
}
const REFD_ICONS={
  cust:'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M15 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  proj:'M4 21V6l8-3 8 3v15 M2 21h20 M9 9h1m4 0h1M9 13h1m4 0h1 M10 21v-4h4v4',
  cont:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M9 13h6 M9 17h4',
  clock:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2',
  chevL:'m15 6-6 6 6 6',chevR:'m9 6 6 6-6 6',chevD:'m6 9 6 6 6-6',
  phone:'M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  dots:'M5 12h.01M12 12h.01M19 12h.01',
  swap:'M7 4 3 8l4 4 M3 8h14 M17 20l4-4-4-4 M21 16H7',
  trash:'M4 7h16 M10 11v6m4-6v6 M6 7l1 13h10l1-13 M9 7V4h6v3',
  plus:'M12 5v14M5 12h14',
  check:'m5 12 5 5 9-10',
  flag:'M5 21V4h12l-2 4.5L17 13H5',
  msg:'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
  note:'M6 3h9l4 4v14H6z M9 12h6 M9 16h4',
  refresh:'M20 12a8 8 0 1 1-2.4-5.7 M20 4v5h-5',
  res:'M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  acct:'M4 6h16M4 12h16M4 18h10'
};
function refdIcon(k,s=18,w=1.6){
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${REFD_ICONS[k]||REFD_ICONS.note}"/></svg>`;
}
function refdInitials(name){
  return String(name||'').trim().split(/\s+/).map(w=>w[0]).filter(Boolean).slice(0,2).join('‌')||'—';
}
function focusFollowComposer(){
  const c=document.getElementById('composer');
  if(!c)return;
  c.scrollIntoView({behavior:'smooth',block:'start'});
  const card=c.querySelector('.comp');
  card?.classList.add('flash');
  setTimeout(()=>document.getElementById('ft')?.focus({preventScroll:true}),450);
  setTimeout(()=>card?.classList.remove('flash'),1600);
}
function routeLabel(unit,person){
  return [unit,person].filter(Boolean).join(' · ');
}
function timelineHtml(c){
  const acts=LEGAL_OPTS.followActions||[],subs=LEGAL_OPTS.followSubjects||[],ress=LEGAL_OPTS.followResults||[];
  const typeL={create:'ایجاد ارجاع',follow:'پیگیری',transfer:'ارجاع به واحد دیگر',status:'تغییر وضعیت',assign:'واگذاری مسئول',refer:'ارجاع به واحد دیگر',file:'پیوست فایل'};
  const events=(c.timeline&&c.timeline.length)?c.timeline:(c.follows||[]).map(f=>({...f,type:'follow'}));
  const status=c.status;
  const lf=lastFollowOf(c);
  const up=(status!=='done'&&lf?.next)?`<article class="ev up"><span class="refd-ic">${refdIcon('clock',17,1.7)}</span><div class="ev-in">
      <div class="up-box"><div><small>مرحله بعدی</small><b class="num">پیگیری در ${esc(F(lf.next))}</b></div>
      ${op('case_follow')?`<button type="button" class="btn sm" onclick="focusFollowComposer()">ثبت پیگیری</button>`:''}</div></div></article>`:'';
  const items=events.map(e=>{
    const kind=e.type==='transfer'||e.type==='refer'||e.type==='create'||e.type==='assign'?'refer':(e.type||'follow');
    const title=e.title||typeL[e.type]||'رویداد';
    const when=[e.d,e.h].filter(Boolean).map(F).join(' · ');
    let mid='';
    if(e.type==='status'){
      const m=String(e.note||'').match(/از «([^»]+)» به «([^»]+)»/);
      if(m)mid=`<div class="chg"><span class="from">${esc(m[1])}</span><i>${refdIcon('chevL',14,2)}</i><span class="to">${esc(m[2])}</span></div>`;
      else if(e.status)mid=`<div class="chg"><span class="to">${esc(stLabel(e.status))}</span></div>`;
    }
    if(e.type==='create'||e.type==='transfer'||e.type==='refer'||e.type==='assign'){
      const from=routeLabel(e.fromUnitName||e.from,e.fromUserName||(e.type==='create'?e.by:''));
      const to=routeLabel(e.toUnitName||e.to,e.toUserName||e.assignedName);
      if(from||to)mid=`<div class="chg"><span class="from">${esc(from||e.by||'فرستنده')}</span><i>${refdIcon('chevL',14,2)}</i><span class="to">${esc(to||'—')}</span></div>`;
    }
    const actL=(e.actions||[]).map(k=>acts.find(a=>a.k===k)?.l).filter(Boolean);
    const subL=(e.subjects||[]).map(k=>subs.find(a=>a.k===k)?.l).filter(Boolean);
    const res=e.result&&ress.find(a=>a.k===e.result);
    const facts=[res?`<span class="chip ${esc(res.k)}">${esc(res.l)}</span>`:'',actL.length?`<span class="tx">${esc(actL.join(' · '))}</span>`:'',subL.length?`<span class="vs"></span><span>${esc(subL.join(' · '))}</span>`:'',e.next?`<span class="vs"></span><span class="num">پیگیری ${esc(F(e.next))}</span>`:'',e.fileName?`<span class="tx">${esc(e.fileName)}</span>`:''].filter(Boolean).join('');
    const note=e.note&&e.type!=='status'&&e.type!=='file'&&![title,'ایجاد پرونده','ایجاد ارجاع'].includes(e.note)?`<p>${esc(e.note)}</p>`:'';
    const ic=e.type==='file'?'file':kind==='follow'?((e.actions||[]).includes('call')?'phone':(e.actions||[]).includes('sms')?'msg':'note'):({create:'flag',status:'refresh',refer:'swap',assign:'swap'}[kind]||'note');
    return `<article class="ev t-${esc(e.type||kind)}" data-event-id="${esc(e.id||'')}"><span class="refd-ic">${refdIcon(ic,17,1.7)}</span><div class="ev-in">
      <header class="ev-h"><b>${esc(title)}</b><time class="num">${esc(when)}</time></header>
      ${e.by?`<div class="ev-by">${esc(e.by)}</div>`:''}
      ${mid}${note}
      ${facts?`<div class="ev-facts">${facts}</div>`:''}</div></article>`;
  }).join('');
  return up+items||`<p class="ri-none" style="padding:28px 0">هنوز اقدامی ثبت نشده است.</p>`;
}
function linkedRecords(c){
  const rows=[];
  const row=(ic,label,title,sub,end='',extra='',onclick='')=>{
    if(!title&&!sub&&!extra)return;
    const tag=onclick?'button':'div';
    const hit=onclick?` type="button" onclick="${onclick}"`:'';
    rows.push(`<${tag} class="rel-row"${hit}>
      <span class="rel-ic">${refdIcon(ic,19)}</span>
      <span class="rel-tx"><small>${esc(label)}</small><b>${esc(F(title||'—'))}</b>${sub?`<em>${sub}</em>`:''}${extra||''}</span>
      <span class="rel-end">${end}${onclick?`<span class="rel-chev">${refdIcon('chevL',16,1.8)}</span>`:''}</span></${tag}>`);
  };
  const {customer,project,unit,contract,installment,reservation,payment}=c;
  if(customer?.name){
    const goCust=can('cust')&&customer.id?`go('cv','${customer.id}')`:'';
    row('cust','مشتری',custLabel(customer),[customer.nid&&`کد ملی ${F(customer.nid)}`,customer.phone&&`<bdi>${esc(F(customer.phone))}</bdi>`].filter(Boolean).join(' · '),'' ,'',goCust);
  }
  if(project?.name||unit?.no){
    const sub=[unit?.no&&`واحد ${esc(F(unit.no))}`,unit?.floor!=null&&unit?.floor!==''&&`طبقه ${esc(F(unit.floor))}`,unit?.area!=null&&unit?.area!==''&&`${F(unit.area)} مترمربع`].filter(Boolean).join(' · ');
    row('proj','ملک',project?.name||'ملک',sub,'','',can('proj')&&project?.id?`go('pd','${project.id}')`:'');
  }
  if(contract?.id||contract?.no){
    const total=+contract.total||0,paid=+contract.paid||0,pct=total>0?Math.min(100,Math.round(paid/total*100)):0;
    const meter=`<span class="meter"><span class="meter-bar" style="display:block"><i style="width:${pct}%"></i></span><span class="meter-lg"><span>وصول‌شده <b class="num">${T(paid)}</b></span><span class="num">${F(pct)}٪</span></span></span>`;
    row('cont','قرارداد',contract.no||'قرارداد',contract.date?`منعقد شده در ${esc(F(contract.date))}`:'',`<span class="rel-val num">${T(total)}</span>`,meter,can('cont')&&contract.id?`go('cd','${contract.id}')`:'');
  }
  if(installment?.title||installment?.id){
    row('clock','قسط',installment.title||'قسط',installment.date?`سررسید ${esc(F(installment.date))}`:'',installment.amt!=null?`<span class="rel-val num">${T(installment.amt)}</span>`:'','',contract?.id&&can('cont')?`openRc('${contract.id}','${installment.id}')`:'');
  }
  if(reservation?.id||reservation?.no){
    row('res','رزرو',reservation.no||'رزرو',[reservation.deadline&&`مهلت ${esc(F(reservation.deadline))}`,reservation.need!=null&&`مبلغ ${T(reservation.need)}`].filter(Boolean).join(' · '),reservation.paid!=null?`<span class="rel-val num">${T(reservation.paid)}</span>`:'','',can('res')&&reservation.id?`go('rd','${reservation.id}')`:'');
  }
  if(payment?.amt!=null){
    const label=c.kind==='check'?'چک':'پرداخت';
    row('acct',label,c.kind==='check'?(payment.ref||'چک'):(payment.ref||label),[payment.date&&esc(F(payment.date)),c.kind==='check'?payment.acct:''].filter(Boolean).join(' · '),`<span class="rel-val num">${T(payment.amt)}</span>`);
  }
  return rows.join('');
}
function inboxIsToMe(c){
  const id=meId(),units=new Set(ME.unitIds||[]);
  return caseDests(c).some(d=>destToMe(d,id,units));
}
function inboxIsByMe(c){return String(c.referredById||'')===meId()}
function inboxFollowedByMe(c){
  const id=meId(),name=ME.name||'';
  return [...(c.timeline||[]),...(c.follows||[])].some(e=>(!e.type||e.type==='follow')&&(String(e.byId||'')===id||e.by===name));
}
function inboxAnyFollow(c){return followCount(c)>0}
function inboxUnread(c){return !!(c.notices&&c.notices.length)}
function inboxAttention(c){
  if(c.status==='done'||!(inboxIsToMe(c)||inboxIsByMe(c)))return null;
  if(inboxUnread(c))return{k:'unseen',l:inboxIsToMe(c)?'باز نشده':'گیرنده ندیده'};
  if(inboxIsToMe(c)?!inboxFollowedByMe(c):!inboxAnyFollow(c))return{k:'nofollow',l:inboxIsToMe(c)?'پیگیری نشده':'بدون پیگیری'};
  return null;
}
function inboxNextStatus(status){
  const s=status==='waiting'?'working':status;
  const order=['new','working','done'],i=order.indexOf(s);
  return i>=0&&i<order.length-1?order[i+1]:null;
}
function inboxNextLabel(status){return({new:'شروع پیگیری',working:'مختومه کردن'})[status==='waiting'?'working':status]||''}
function inboxHit(c,q){
  if(!q)return true;
  const hay=nm(N([c.title,c.body,c.customer?.name,c.customer?.nick,c.referredBy,c.assignedName,c.currentUnitName,caseUnitsLabel(c),kindLabel(c.kind),caseHolder(c)].join(' ')));
  return hay.includes(nm(N(q)));
}
function inboxRowHtml(c,view,apiBase){
  const a=inboxAttention(c),late=(c.overdueDays||0)>0&&c.status!=='done',hi=c.priority==='high'&&c.status!=='done';
  const nx=op('case_status')?inboxNextStatus(c.status):null;
  const amt=c.chart?.overdueAmt??c.overdueAmt;
  const who=[c.customer&&custLabel(c.customer),c.referredBy&&(c.referredBy+' ← '+(c.assignedName||caseHolder(c)))].filter(Boolean).join(' · ');
  return `<div class="ri-row ${a?a.k:late?'late':hi?'high':''}" data-open-card tabindex="0">
    <div class="ri-main" style="min-width:0">
      <div class="ri-tt"><button type="button" class="ri-title" data-card-primary onclick="go('${view}','${c.id}')">${esc(c.title||(c.customer&&custLabel(c.customer))||kindLabel(c.kind))}</button></div>
      <div class="ri-ts"><span class="ri-kind">${esc(kindLabel(c.kind))}</span>${esc(who||'—')}</div>
    </div>
    <div class="ri-f">${esc(caseUnitsLabel(c))}</div>
    <div class="ri-f">${amt!=null?`<b>${T(amt)}</b>`:'<span class="ri-mt">—</span>'}</div>
    <div class="ri-tgs">${a?`<span class="ri-tag ${a.k}">${a.l}</span>`:''}${late?`<span class="ri-tag late">${F(c.overdueDays)} روز تأخیر</span>`:hi?'<span class="ri-tag warn">فوری</span>':''}</div>
    <div>${nx?`<button type="button" class="ri-nx" onclick="event.stopPropagation();setWorkStatus('${c.id}','${nx}','${apiBase}')" title="انتقال به «${stLabel(nx)}»">${inboxNextLabel(c.status)}</button>`:''}</div>
  </div>`;
}
function inboxListHtml(cols,items,view,apiBase){
  const order=(cols||[]).filter(c=>c.k!=='waiting');
  const list=order.length?order:caseStatusCols();
  if(!items.length)return `<p class="ri-none">${V.inboxQ||V.unitFilter||V.inboxOnly?'نتیجه‌ای پیدا نشد. عبارت یا فیلتر را تغییر دهید.':'ارجاعی وجود ندارد.'}</p>`;
  return `<div class="ri-tl">${list.map(col=>{
    const rows=items.filter(c=>{
      const st=c.status==='waiting'?'working':c.status;
      return String(st)===String(col.k);
    });
    if(!rows.length)return '';
    return `<section class="ri-sec s-${esc(col.k)}"><div class="ri-sh"><i class="ri-pin"></i><h2>${esc(col.l)}</h2><span class="ri-cnt">${F(rows.length)}</span></div><div class="ri-box">${rows.map(c=>inboxRowHtml(c,view,apiBase)).join('')}</div></section>`;
  }).join('')}</div>`;
}
function caseDetailBody(c,backView,apiBase){
  const acts=LEGAL_OPTS.followActions||[],subs=LEGAL_OPTS.followSubjects||[],ress=LEGAL_OPTS.followResults||[];
  const statusKeys=caseStatusCols().map(s=>s.k);
  const curStatus=c.status==='waiting'?'working':c.status;
  const lf=lastFollowOf(c),late=(c.overdueDays||0)>0&&c.status!=='done';
  const linked=linkedRecords(c);
  const events=(c.timeline&&c.timeline.length)?c.timeline:(c.follows||[]);
  const created=[...events].slice().reverse().find(e=>e.type==='create'||e.title==='ایجاد ارجاع');
  const holder=c.assignedName||caseHolder(c);
  const backLabel=backView==='legal'?'امور حقوقی':'صندوق ارجاعات';
  const canFollow=op('case_follow');
  const canStatus=op('case_status');
  const canXfer=canRoute()&&op('case_transfer');
  const canDel=canRemoveReferral(c);
  const overdue=c.chart?.overdueAmt;
  const stm=canStatus
    ?`<div class="stm-t">تغییر وضعیت</div>`+statusKeys.map(k=>`<button type="button" role="menuitemradio" aria-checked="${curStatus===k}" class="${curStatus===k?'cur':''}" onclick="event.preventDefault();changeWorkStatus('${c.id}','${k}','${apiBase}')"><span class="d ${esc(k)}"></span>${esc(stLabel(k))}<span class="ck">${refdIcon('check',16,2.2)}</span></button>`).join('')
    :'';
  const menuItems=[
    canXfer?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;openTransferDialog('${c.id}')">${refdIcon('swap',16)}ارجاع به واحد دیگر</button>`:'',
    canXfer&&canDel?'<hr>':'',
    canDel?`<button type="button" role="menuitem" class="danger" onclick="this.closest('details').open=false;delWorkCase('${c.id}','${backView}')">${refdIcon('trash',16)}حذف ارجاع</button>`:''
  ].filter(Boolean).join('');
  return `<div class="refd-ui" dir="rtl">
<nav class="crumb" aria-label="مسیر">
  <button type="button" onclick="goBack()">${refdIcon('chevR',16,1.8)}بازگشت</button>
  <i>/</i><span class="num">${esc(c.id)}</span>
</nav>
<article class="s-${esc(curStatus)}" id="case" data-case-id="${esc(c.id)}">
  <header class="head">
    <div class="head-main">
      <h1>${esc(c.title||(c.customer&&custLabel(c.customer))||'پرونده ارجاع')}</h1>
      <div class="meta">
        ${canStatus?`<details class="stwrap" ontoggle="if(this.open)this.closest('.refd-ui')?.querySelectorAll('details.more-wrap[open]').forEach(d=>d.open=false)"><summary class="status" aria-haspopup="true"><span class="d ${esc(curStatus)}"></span><span>${esc(stLabel(curStatus))}</span>${refdIcon('chevD',14,2)}</summary><div class="stm" role="menu">${stm}</div></details>`
          :`<span class="status" style="cursor:default"><span class="d ${esc(curStatus)}"></span><span>${esc(stLabel(curStatus))}</span></span>`}
        <span class="sep"></span><span>${esc(kindLabel(c.kind))}</span>
        <span class="sep"></span><span class="num">ایجاد ${created?.d?esc(F(created.d)):'—'}</span>
        ${c.priority==='high'?'<span class="flag warn">فوری</span>':''}
        ${late?`<span class="flag late num">${F(c.overdueDays)} روز تأخیر</span>`:''}
      </div>
    </div>
    <div class="head-acts">
      ${canFollow?`<button type="button" class="btn pri" onclick="focusFollowComposer()">${refdIcon('plus',16,2)}ثبت پیگیری</button>`:''}
      ${canXfer?`<button type="button" class="btn" onclick="openTransferDialog('${c.id}')">${refdIcon('swap',16,1.8)}ارجاع به دیگری</button>`:''}
      ${menuItems?`<details class="more-wrap" style="position:relative" ontoggle="if(this.open)this.closest('.refd-ui')?.querySelectorAll('details.stwrap[open]').forEach(d=>d.open=false)">
        <summary class="btn icon" aria-label="گزینه‌های بیشتر">${refdIcon('dots',20,2.4)}</summary>
        <div class="menu" role="menu">${menuItems}</div>
      </details>`:''}
    </div>
  </header>

  <div class="grid">
    <div class="col">
      <section class="sec"><h2>شرح ارجاع</h2><div class="card desc">${esc(c.body||'—')}</div></section>
      <section class="sec"><h2>تاریخچه اقدامات<small class="num">${F(events.length)} رویداد</small></h2><div class="card tl">${timelineHtml(c)}</div></section>
      ${linked?`<section class="sec"><h2>پرونده‌های مرتبط</h2><div class="card rel">${linked}</div></section>`:''}
      <section class="sec"><h2>پیوست‌ها</h2><div class="card">${filesPanel('workcase',c.id,{open:true})}</div></section>
      <section ${canFollow?'':'hidden'} class="sec follow-entry" id="composer" onfocusin="this.dataset.editing=1" oninput="this.dataset.editing=1" onchange="this.dataset.editing=1">
        <h2>ثبت پیگیری جدید</h2>
        <div class="card comp">
          <div class="comp-body">
            <label class="comp-box" for="followTitle">
              <span class="comp-lab">عنوان پیگیری <em>اختیاری</em></span>
              <input class="comp-title" id="followTitle" maxlength="160" placeholder="مثلاً تماس تلفنی با مشتری" autocomplete="off">
            </label>
            <label class="comp-box tall" for="ft">
              <span class="comp-lab">شرح اقدام</span>
              <textarea class="comp-note" id="ft" maxlength="4000" placeholder="چه اقدامی انجام شد؟ جزئیات را بنویسید…" rows="4"></textarea>
            </label>
          </div>
          <details class="comp-more"><summary>${refdIcon('chevL',14,2)}نوع اقدام و موضوع</summary>
            <div class="sub-l">اقدام انجام‌شده</div>
            <div class="chipsel" id="fa">${acts.map(a=>`<label><input type="checkbox" data-a="${a.k}"><span>${esc(a.l)}</span></label>`).join('')}</div>
            <div class="sub-l">موضوع</div>
            <div class="chipsel" id="fs">${subs.map(a=>`<label><input type="checkbox" data-s="${a.k}"><span>${esc(a.l)}</span></label>`).join('')}</div>
          </details>
          <div class="comp-foot">
            <label class="refd-field"><span>نتیجه</span><select id="fr">${ress.map(a=>`<option value="${a.k}">${esc(a.l)}</option>`).join('')}</select></label>
            <label class="refd-field"><span>پیگیری بعدی</span><input id="fn" class="refd-date" type="text" readonly data-clearable="1" placeholder="انتخاب از تقویم" value="" aria-haspopup="dialog" onclick="dpick(this)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();dpick(this)}"></label>
            <span class="grow"></span>
            <button type="button" class="btn pri" onclick="saveWorkFollow('${c.id}','${apiBase}',this)">ثبت پیگیری</button>
          </div>
        </div>
      </section>
    </div>

    <aside class="side">
      <section class="card sum">
        <div class="lbl">مبلغ معوق</div>
        <div class="amt num">${overdue!=null?money(overdue)+'<small>تومان</small>':'—'}</div>
        ${late?`<div class="due num">${F(c.overdueDays)} روز از سررسید گذشته</div>`:''}
        <dl class="kv">
          <div><dt>مشتری</dt><dd>${esc(c.customer?custLabel(c.customer):'—')}</dd></div>
          <div><dt>فرستنده</dt><dd>${esc(c.referredBy||'—')}</dd></div>
          <div><dt>گیرنده</dt><dd>${esc(holder)}</dd></div>
          <div><dt>واحد</dt><dd>${esc(caseUnitsLabel(c))}</dd></div>
          <div><dt>موعد بعدی</dt><dd class="num">${curStatus!=='done'&&lf?.next?esc(F(lf.next)):'—'}</dd></div>
        </dl>
      </section>
    </aside>
  </div>
</article></div>`;
}
async function changeWorkStatus(id,status,apiBase){
  const c=WORK.find(x=>x.id===id)||LEGAL.find(x=>x.id===id);
  const from=c?.status==='waiting'?'working':c?.status;
  if(!c||from===status)return;
  document.querySelectorAll('.refd-ui details.stwrap[open],.refd-ui details.more-wrap[open]').forEach(d=>{d.open=false});
  const done=status==='done';
  const ok=await confirmUI({
    title:done?'این ارجاع مختومه شود؟':'وضعیت ارجاع تغییر کند؟',
    body:`<p>${done?'با مختومه شدن، موعد پیگیری و هشدار تأخیر از ارجاع برداشته می‌شود.':'تغییر وضعیت در تاریخچه ارجاع ثبت می‌شود.'}</p>
      <p style="display:flex;align-items:center;justify-content:center;gap:10px;margin-top:14px"><span style="color:var(--mut);text-decoration:line-through">${esc(stLabel(c.status))}</span><span aria-hidden="true">←</span><b>${esc(stLabel(status))}</b></p>`,
    warn:done,
    okLabel:done?'مختومه شود':'تغییر وضعیت'
  });
  if(!ok)return;
  await setWorkStatus(id,status,apiBase);
  toast('وضعیت به «'+stLabel(status)+'» تغییر کرد');
}
function recordFacts(rows){
  return rows.filter(([,value])=>value!=null&&value!=='').map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(F(value))}</dd></div>`).join('');
}
function filterInbox(input){
  V.inboxQ=input.value;
  const start=input.selectionStart,end=input.selectionEnd;
  render();
  const next=document.querySelector('.ri-search input');
  if(next){next.focus();try{next.setSelectionRange(start,end)}catch(_){}}
}
function inboxV(){
  if(!canInbox())return empty('به صندوق ارجاعات دسترسی ندارید');
  const cols=caseStatusCols();
  const unitFilter=V.unitFilter||'';
  const seeAll=canInboxAll();
  if(V.inboxScope==='all'&&!seeAll)V.inboxScope='tome';
  const scope=V.inboxScope||'tome';
  const q=V.inboxQ||'';
  const only=!!V.inboxOnly;
  let scoped=inboxScoped(WORK,scope).filter(c=>caseHasUnit(c,unitFilter)).filter(c=>inboxHit(c,q));
  if(only)scoped=scoped.filter(inboxAttention);
  const id=meId();
  const nToMe=inboxScoped(WORK,'tome').length;
  const nByMe=WORK.filter(c=>String(c.referredById||'')===id).length;
  const nFollowed=inboxScoped(WORK,'followed').length;
  const openN=scoped.filter(c=>c.status!=='done').length;
  const needN=scoped.filter(inboxAttention).length;
  const scopes=[...(seeAll?[['all','همه ارجاعات',WORK.length]]:[]),['tome','ارجاع‌شده به من',nToMe],['byme','ارجاع‌های من',nByMe],['followed','پیگیری‌های من',nFollowed]];
  const scopeNeed=k=>WORK.filter(c=>inboxScoped([c],k).length&&inboxAttention(c)).length;
  return `<section class="inbox-shell ri-shell">
  <header class="inbox-hero ri-head">
    <div>
      <h2 class="inbox-title">صندوق ارجاعات</h2>
      <p class="ri-sub">${F(openN)} ارجاع باز${needN?` · ${F(needN)} نیازمند اقدام`:''}</p>
    </div>
    <div class="inbox-hero-actions ri-ha">
      <button type="button" class="ri-ib" aria-pressed="${soundEnabled()}" onclick="toggleReferralSound(this)" title="صدای اعلان" aria-label="صدای اعلان"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg></button>
      <button type="button" class="ri-ib" onclick="loadInbox()" title="تازه‌سازی" aria-label="تازه‌سازی"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/></svg></button>
      ${canRefer()?`<button type="button" class="pri ri-add" onclick="openReferDialog()"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>ارجاع جدید</button>`:''}
    </div>
  </header>
  <div id="inboxAlerts">${inboxAlerts()}</div>
  <div class="inbox-toolbar ri-toolbar">
    <div class="inbox-scopes ri-scopes" role="tablist">${scopes.map(([k,l,n])=>{const a=scopeNeed(k);return `<button type="button" role="tab" aria-selected="${scope===k}" onclick="V.inboxScope='${k}';render()">${esc(l)}<b>${F(n)}</b>${a?`<i class="ri-na" title="${F(a)} مورد نیازمند اقدام"></i>`:''}</button>`}).join('')}</div>
    <div class="inbox-tools ri-tools">
      <label class="ri-search"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" value="${esc(q)}" placeholder="عنوان، مشتری یا فرستنده" aria-label="جستجو" oninput="filterInbox(this)"></label>
      <button type="button" class="ri-chip" aria-pressed="${only}" onclick="V.inboxOnly=!V.inboxOnly;render()">نیازمند اقدام</button>
      <select class="inbox-filter ri-unit" onchange="V.unitFilter=this.value;render()"><option value="">همه واحدها</option>${ORG_UNITS.map(u=>`<option value="${u.id}" ${unitFilter===u.id?'selected':''}>${esc(u.name)}</option>`).join('')}</select>
    </div>
  </div>
  ${inboxListHtml(cols,scoped,'wd','work')}
</section>`;
}
function workDetail(){
  if(!canInbox())return empty('به صندوق ارجاعات دسترسی ندارید');
  const c=WORK.find(x=>x.id===V.id)||LEGAL.find(x=>x.id===V.id);
  if(c)return caseDetailBody(c,'inbox','work');
  if(!INBOX_READY)return refdStateView({loading:true});
  return refdStateView({
    title:'ارجاع پیدا نشد',
    note:'این ارجاع حذف شده، منتقل شده یا دیگر در دسترس شما نیست.',
    backView:'inbox',
    backLabel:'بازگشت به صندوق ارجاعات',
  });
}
function legalV(){
  if(!can('legal'))return empty('به واحد حقوقی دسترسی ندارید');
  const cols=caseStatusCols();
  const days=S.cfg?.legalDays??7;
  return `<section class="inbox-shell">
  <header class="inbox-hero legal-hero">
    <div>
      <h2>پرونده‌های امور حقوقی</h2>
      <p>معوقات بیش از ${F(days)} روز و ارجاع‌های دستی به این واحد.</p>
    </div>
    <div class="inbox-hero-actions">
      <button type=button onclick="loadLegal()">تازه‌سازی</button>
      ${canRefer()?`<button type=button class=pri onclick="referToLegal()">ارجاع به حقوقی</button>`:''}

    </div>
  </header>
  ${legalDesk(LEGAL)}${caseQueue(cols,legalScope(LEGAL),'ld')}
</section>`;
}
function legalDetail(){
  if(!can('legal'))return empty('به واحد حقوقی دسترسی ندارید');
  const c=LEGAL.find(x=>x.id===V.id);
  if(c)return caseDetailBody(c,'legal','legal');
  if(!LEGAL_READY)return refdStateView({loading:true});
  return refdStateView({
    title:'پرونده پیدا نشد',
    note:'این پرونده حذف شده یا دیگر در دسترس شما نیست.',
    backView:'legal',
    backLabel:'بازگشت به پرونده‌های حقوقی',
  });
}
async function openTransferDialog(id){if(!op('case_transfer'))return toast('اجازه این عملیات را ندارید');
  if(!ORG_UNITS.length)await loadOrgUnits();
  if(!DIR_USERS.length)await loadDirectory();
  const c=WORK.find(x=>x.id===id)||LEGAL.find(x=>x.id===id);
  const units=ORG_UNITS.filter(u=>u.active!==false);
  const m=$('#modal');
  m.innerHTML=`<div class="box refer-box"><h3 style="margin-top:0">ارجاع به واحد دیگر</h3>
  <p class="fd" style="margin:-4px 0 12px">می‌توانید ارجاع را به چند واحد یا چند شخص همزمان منتقل کنید.</p>
  <div class="refer-dests" id="referDests"></div>
  <button type="button" class="refer-add-dest" id="referAddDest">+ افزودن مقصد</button>
  <div class=grid>
   <label class=w>توضیح انتقال<textarea name=note rows=3 placeholder="دلیل ارجاع به واحد دیگر…"></textarea></label>
  </div><div class=act><button type=button class=pri id=ok>انتقال</button><button type=button onclick="closeM()">انصراف</button></div></div>`;
  openM();
  bindReferDests(m,units,caseDests(c||{}));
  $('#ok').onclick=async()=>{
    const destinations=readReferDests(m);
    if(!destinations.length){toast('حداقل یک مقصد برای ارجاع لازم است');return}
    const body={destinations,unitId:destinations[0].unitId,note:m.querySelector('[name=note]').value.trim()};
    try{
      const updated=await api('/api/workcases/'+id+'/transfer',{method:'POST',body:JSON.stringify(body)});
      upsertCase(updated);toast(destinations.length>1?`ارجاع به ${F(destinations.length)} مقصد منتقل شد`:'ارجاع منتقل شد');closeM();render();
    }catch(e){if(e.message!=='auth')toast(e.message)}
  };
}
function upsertCase(updated){
  ++inboxRead;++legalRead;
  let i=WORK.findIndex(x=>x.id===updated.id);if(i>=0)WORK[i]=updated;else WORK.push(updated);
  i=LEGAL.findIndex(x=>x.id===updated.id);if(i>=0)LEGAL[i]=updated;
}
async function setWorkStatus(id,status,apiBase){
  try{
    const url=apiBase==='legal'?`/api/legal/cases/${id}/status`:`/api/workcases/${id}/status`;
    const updated=await api(url,{method:'PATCH',body:JSON.stringify({status})});
    upsertCase(updated);render();
  }catch(e){if(e.message!=='auth')toast(e.message)}
}
async function setLegalStatus(id,status){return setWorkStatus(id,status,'legal')}
async function saveWorkFollow(id,apiBase,button){
  if(button?.disabled)return;
  const actions=[...document.querySelectorAll('#fa [data-a]:checked')].map(e=>e.dataset.a);
  const subjects=[...document.querySelectorAll('#fs [data-s]:checked')].map(e=>e.dataset.s);
  const result=$('#fr')?.value||'other';
  const note=$('#ft')?.value.trim()||'';
  const title=$('#followTitle')?.value.trim()||'';
  const next=normJ(String($('#fn')?.value||'').trim())||'';
  if(!note&&!title&&!actions.length&&!subjects.length){
    toast('حداقل یک اقدام، موضوع یا توضیح ثبت کنید');
    document.getElementById('ft')?.focus();
    return;
  }
  const acts=LEGAL_OPTS.followActions||[],ress=LEGAL_OPTS.followResults||[];
  const first=acts.find(a=>a.k===actions[0])?.l;
  const resLabel=(ress.find(a=>a.k===result)||{l:result}).l;
  const ok=await confirmUI({
    title:'این پیگیری ثبت شود؟',
    body:`<p>پس از ثبت، پیگیری به تاریخچه ارجاع اضافه می‌شود.</p>
      <ul class="sheet-warns" style="list-style:none;padding:0;margin:12px 0 0">
        <li style="display:flex;justify-content:space-between;gap:16px;padding:8px 0;border-top:1px solid var(--line)"><span style="color:var(--mut)">عنوان</span><b>${esc(title||first||'پیگیری')}</b></li>
        <li style="display:flex;justify-content:space-between;gap:16px;padding:8px 0;border-top:1px solid var(--line)"><span style="color:var(--mut)">نتیجه</span><b>${esc(resLabel)}</b></li>
        ${next?`<li style="display:flex;justify-content:space-between;gap:16px;padding:8px 0;border-top:1px solid var(--line)"><span style="color:var(--mut)">پیگیری بعدی</span><b class="num">${esc(F(next))}</b></li>`:''}
      </ul>`,
    okLabel:'ثبت پیگیری'
  });
  if(!ok)return;
  if(button)button.disabled=true;
  try{
    const url=apiBase==='legal'?`/api/legal/cases/${id}/followups`:`/api/workcases/${id}/followups`;
    const updated=await api(url,{method:'POST',body:JSON.stringify({title,actions,subjects,result,note,next})});
    upsertCase(updated);toast('پیگیری ثبت شد');render();
    requestAnimationFrame(()=>document.querySelector('.refd-ui .tl')?.scrollIntoView({behavior:'smooth',block:'center'}));
  }catch(e){if(e.message!=='auth')toast(e.message)}finally{if(button)button.disabled=false}
}
async function saveFollow(id){return saveWorkFollow(id,'legal')}
function chPass(){
  if(ME.impersonating)return toast('در حالت مشاهده پرتال کاربر نمی‌توان رمز را تغییر داد');
  form('تغییر رمز عبور',[{k:'current',l:'رمز فعلی',t:'pass',r:1,w:1},{k:'next',l:'رمز جدید',t:'pass',r:1},{k:'next2',l:'تکرار رمز جدید',t:'pass',r:1}],{_sub:'رمز جدید را در دو بار وارد کنید.',_okLabel:'تغییر رمز'},async v=>{
    if(v.next.length<5){toast('رمز جدید حداقل ۵ کاراکتر باشد');return false}
    if(v.next!==v.next2){toast('تکرار رمز یکسان نیست');return false}
    try{await api('/api/auth/password',{method:'POST',body:JSON.stringify({current:v.current,next:v.next})});toast('رمز عبور تغییر کرد')}catch(e){if(e.message!=='auth')toast(e.message);return false}
  });
}
async function logout(){await fetch('/api/auth/logout',{method:'POST',credentials:'same-origin'});location.reload()}
async function expData(){
  const res=await fetch('/api/admin/export',{credentials:'same-origin'});
  if(res.status===401)return showLogin();
  if(!res.ok){const b=await res.json().catch(()=>({}));return toast(b.message||'دریافت پشتیبان ناموفق بود')}
  const blob=await res.blob();
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='arman-crm-backup.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function api(url,opts){
  opts=opts||{};
  const res=await fetch(url,{credentials:'same-origin',headers:{'Content-Type':'application/json'},method:opts.method||'GET',body:opts.body});
  if(res.status===401){showLogin();const e=new Error('auth');throw e}
  const body=await res.json().catch(()=>({}));
  if(!res.ok){const e=new Error(body.message||'خطا');throw e}
  return body;
}
function prepImport(old){
  const data=JSON.parse(JSON.stringify(old||{}));
  (data.projects||[]).forEach(p=>(p.units||[]).forEach(u=>{u.area=num(u.area);u.ppm=num(u.ppm);u.total=num(u.total);u.ppmRaw=num(u.ppmRaw);u.totalRaw=num(u.totalRaw);if(!u.st)u.st='free'}));
  (data.customers||[]).forEach(c=>{c.notes=Array.isArray(c.notes)?c.notes:[];c.kyc=c.kyc&&typeof c.kyc==='object'?c.kyc:{}});
  (data.contracts||[]).forEach(c=>{c.total=num(c.total);(c.inst||[]).forEach(i=>{i.amt=num(i.amt);i.paid=!!i.paid});(c.fac||[]).forEach(f=>{f.cost=num(f.cost);f.done=!!f.done})});
  (data.reservations||[]).forEach(r=>{r.need=num(r.need);r.fine=num(r.fine);(r.pays||[]).forEach(p=>{p.amt=num(p.amt)});if(r.cancel){r.cancel.fine=num(r.cancel.fine);r.cancel.refund=num(r.cancel.refund)}});
  (data.projects||[]).forEach(p=>{p.vcName=p.vcName||'';p.vcPhone=p.vcPhone||'';p.vcNote=p.vcNote||''});
  (data.leads||[]).forEach(l=>{
    l.stage=+l.stage||0;l.rep=l.rep||'';l.vcName=l.vcName||'';l.vcPhone=l.vcPhone||'';
    l.visitAt=l.visitAt||'';l.visitDoneAt=l.visitDoneAt||'';l.h=Array.isArray(l.h)?l.h:[];
  });
  data.appointments=Array.isArray(data.appointments)?data.appointments:[];
  data.parties=Array.isArray(data.parties)?data.parties:[];
  data.ledger=Array.isArray(data.ledger)?data.ledger:[];
  data.checks=Array.isArray(data.checks)?data.checks:[];
  (data.parties||[]).forEach(p=>{p.phone=N(p.phone||'');p.nid=N(p.nid||'');p.custId=p.custId||'';p.title=p.title||'';p.note=p.note||''});
  (data.ledger||[]).forEach(r=>{r.amt=num(r.amt);r.desc=r.desc||'';r.ref=r.ref||'';r.by=r.by||'';r.time=normTime(r.time||'')||'';r.source=r.source==='check'?'check':'manual';r.checkId=r.checkId||''});
  (data.checks||[]).forEach(c=>{c.amt=num(c.amt);c.bank=c.bank||'';c.branch=c.branch||'';c.sayad=c.sayad||'';c.serial=c.serial||'';c.accountNo=c.accountNo||'';c.holder=c.holder||'';c.status=c.status||'pending';c.desc=c.desc||'';c.note=c.note||'';c.by=c.by||'';c.ledgerId=c.ledgerId||'';c.regTime=normTime(c.regTime||'')||''});
  if(data.cfg){if(data.cfg.fine!=null)data.cfg.fine=num(data.cfg.fine);if(data.cfg.days!=null)data.cfg.days=parseInt(N(data.cfg.days),10)||20}
  return data;
}
function offerLocalImport(){
  if(sessionStorage.getItem('skipLocalImport'))return;
  let old=null;
  try{const raw=localStorage.getItem('armanCRM');if(raw)old=JSON.parse(raw)}catch(e){return}
  if(!old)return;
  const has=(old.projects&&old.projects.length)||(old.customers&&old.customers.length)||(old.contracts&&old.contracts.length)||(old.reservations&&old.reservations.length)||(old.leads&&old.leads.length);
  const empty=!S.projects.length&&!S.customers.length&&!S.contracts.length&&!S.reservations.length&&!S.leads.length;
  if(!has||!empty)return;
  $('#modal').innerHTML='<div class=box><h3 style="margin-top:0">داده‌های نسخه قبلی پیدا شد</h3><p>در این مرورگر اطلاعات سامانه قدیمی ذخیره شده است. می‌توانید همان را به پایگاه داده سرور منتقل کنید.</p><div class=act><button type=button class=pri id=doImport>انتقال به سرور</button><button type=button id=skipImport>بعداً</button></div></div>';
  openM();
  $('#skipImport').onclick=()=>{sessionStorage.setItem('skipLocalImport','1');closeM()};
  $('#doImport').onclick=()=>{
    const data=prepImport(old);
    applyState(data,S._v||0);
    closeM();
    save();
    render();
    toast('در حال انتقال داده‌های قبلی به سرور…');
  };
}
async function loadOptions(){
  try{
    const opts=await fetch('/api/meta/options').then(r=>r.json());
    LEGAL_OPTS={
      caseStatus:(opts.caseStatus||[]).filter(s=>s.k&&s.k!=='waiting'),
      caseKinds:opts.caseKinds||[],
      followActions:opts.followActions||[],
      followSubjects:opts.followSubjects||[],
      followResults:opts.followResults||[],
      perms:opts.perms||[],
      roles:opts.roles||{},
      roleDefaults:opts.roleDefaults||{},
    };
  }catch(e){}
}
async function bootData(){
  showShell();
  $('#main').innerHTML='<div class=empty>در حال دریافت اطلاعات…</div>';
  try{
    await loadOptions();
    const res=await fetch('/api/state',{credentials:'same-origin'});
    if(res.status===401)return showLogin();
    const body=await res.json().catch(()=>({}));
    if(!res.ok){$('#main').innerHTML='<div class=empty>'+esc(body.message||'بارگذاری ناموفق بود')+'</div>';return}
    lastServerState=structuredClone(body.data);savedSnapshot=lastServerState;pendingWrite=null;
    applyState(body.data,body.version);
    refreshSettlement();savedSnapshot=snapshot();
    try{const raw=sessionStorage.getItem('armanView');if(raw){const v=JSON.parse(raw);if(v&&v.n)V=v}}catch(e){}
    if(V.n==='users')V={n:'admin'};
    if((V.n==='admin'&&!can('admin'))||(V.n==='legal'&&!can('legal'))||(V.n==='ld'&&!can('legal'))||((V.n==='inbox'||V.n==='wd')&&!canInbox())||((V.n==='acct'||V.n==='ad')&&!can('acct')&&!can('admin'))||((V.n==='meet'||V.n==='mv')&&!(typeof canMeet==='function'?canMeet():can('meet'))))V={n:firstNav()[0]?.[0]||'dash'};
    bindNavHistory();
    render();
    syncNav();
    if(V.n==='admin'){loadUsers();loadOrgUnits()}
    else if(canRefer()||canInbox()||can('admin'))loadOrgUnits();
    if(canRefer()||canInbox()||can('admin')||ME.role==='admin')loadDirectory();
    if(can('legal'))loadLegal();
    if(V.n==='dash')loadReferralSources();
    if(canInbox())loadInbox();
    if(can('write'))offerLocalImport();
  }catch(e){
    $('#main').innerHTML='<div class=empty>ارتباط با سرور قطع شد</div>';
  }
}
async function init(){
  $('#loginForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const fd=new FormData(e.target);
    const err=$('#loginErr');
    err.hidden=true;
    try{
      const res=await fetch('/api/auth/login',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:fd.get('username'),password:fd.get('password')})});
      const body=await res.json().catch(()=>({}));
      if(!res.ok){err.hidden=false;err.textContent=body.message||'ورود ناموفق بود';return}
      ME=body.user;
      await bootData();
    }catch(ex){err.hidden=false;err.textContent='ارتباط با سرور برقرار نشد'}
  });
  try{
    const res=await fetch('/api/auth/me',{credentials:'same-origin'});
    if(!res.ok)return showLogin();
    const body=await res.json();
    ME=body.user;
    await bootData();
  }catch(e){showLogin('ارتباط با سرور برقرار نشد')}
}
init();
