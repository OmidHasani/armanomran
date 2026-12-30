/**
 * CDD dossier UI regression: same-day installments render as normal rows
 * with an RTL bracket + «هم‌روز» mark (not the old heavy card UI).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cddCss = fs.readFileSync(path.join(root, 'public/cdd.css'), 'utf8');
const cddJs = fs.readFileSync(path.join(root, 'public/cdd.js'), 'utf8');
const promiseJs = fs.readFileSync(path.join(root, 'public/pay-promises.js'), 'utf8');

const SAMPLE = {
  person: { id: 'cu-1', name: 'مشتری تست', nick: '', phone: '09120000000' },
  project: { id: 'pr-1', name: 'پروژه تست' },
  unit: { no: '۱' },
  contract: {
    id: 'c-1',
    no: '۱۴۰۴/۱',
    cust: 'cu-1',
    proj: 'pr-1',
    unit: 'u-1',
    type: 'sale',
    total: 100000000,
    date: '1404/03/12',
    dur: 12,
    note: '',
    hand: '',
    scheduleAnchor: '1404/06/01',
    autoMode: 'off',
    owners: [{ customer: 'cu-1', share: 6000 }],
    sideCosts: [],
    movements: [],
    payPromises: [
      { id: 'pr1', section: 'installment', amt: 5000000, date: '1406/06/20', note: 'قول مشتری', instId: 'i3', status: 'open' },
      { id: 'pr2', section: 'deposit', amt: 2000000, date: '1406/03/18', note: '', instId: 'dep1', status: 'open' },
    ],
    fac: null,
    inst: [
      { id: 'dep1', kind: 'deposit', title: 'پیش‌پرداخت', amt: 20000000, date: '1404/03/20', paid: true, year: '', series: '' },
      { id: 'i1', title: 'قسط ۱', amt: 22000000, date: '1404/06/01', paid: false, year: '1', series: 's1' },
      { id: 'i2', title: 'قسط الحاقیه', amt: 4000000, date: '1404/06/01', paid: false, year: '1', series: 's2' },
      { id: 'i3', title: 'قسط ۲', amt: 18000000, date: '1404/07/01', paid: false, year: '1', series: 's1' },
      { id: 'lump', kind: 'lump', title: 'الباقی نقدی', amt: 36000000, date: '1405/03/01', paid: false, year: '', series: '' },
    ],
  },
};

function buildRuntime() {
  return `
const SAMPLE=${JSON.stringify(SAMPLE)};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const F=s=>String(s).replace(/\\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const money=n=>F(Math.round(Number(n)||0).toLocaleString('en')).replace(/,/g,'٬');
const T=n=>money(n)+' تومان';
const N=s=>String(s??'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const sum=(a,f)=>a.reduce((s,x)=>s+(f?f(x):x),0);
const pj=s=>N(s).replace(/-/g,'/').split('/').map(Number);
const fj=(y,m,d)=>y+'/'+String(m).padStart(2,'0')+'/'+String(d).padStart(2,'0');
function mlen(y,m){const leap=((y%33)%4===1);const days=[31,31,31,31,31,31,30,30,30,30,30,leap?30:29];return days[m-1]||30}
function j2g(jy,jm,jd){jy+=1595;let days=-355668+365*jy+~~(jy/33)*8+~~((jy%33+3)/4)+jd+(jm<7?(jm-1)*31:(jm-7)*30+186),gy=400*~~(days/146097);days%=146097;if(days>36524){gy+=100*~~(--days/36524);days%=36524;if(days>=365)days++}gy+=4*~~(days/1461);days%=1461;if(days>365){gy+=~~((days-1)/365);days=(days-1)%365}let gd=days+1,sa=[0,31,(gy%4==0&&gy%100!=0)||gy%400==0?29:28,31,30,31,30,31,31,30,31,30,31],gm;for(gm=0;gm<13;gm++){if(gd<=sa[gm])break;gd-=sa[gm]}return[gy,gm,gd]}
function todayJ(dt){const p=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric'}).formatToParts(dt||new Date()),g=t=>p.find(x=>x.type==t).value;return fj(+g('year'),+g('month'),+g('day'))}
const toDate=s=>{const[a,b,c]=j2g(...pj(s));return new Date(a,b-1,c)};
const diff=s=>s?Math.round((toDate(s)-toDate(todayJ()))/864e5):Infinity;
function normJ(s){const[y,m,d]=pj(s||'');return y>1300&&y<1600&&m>=1&&m<=12&&d>=1&&Number.isInteger(y)&&Number.isInteger(m)&&Number.isInteger(d)&&d<=mlen(y,m)?fj(y,m,d):''}
function addY(s,k){let[y,m,d]=pj(s);y+=+k||0;return fj(y,m,Math.min(d,mlen(y,m)))}
function isScheduleYearRow(i){return !!i&&i.kind!=='deposit'&&i.kind!=='lump'&&!/پیش.?پرداخت|قرض.?الحسنه|الباقی|نقدی|یکجا|تسویه\\s*نهایی/.test(i.title||'')}
function isDepositInst(i){return !!i&&(i.kind==='deposit'||/پیش.?پرداخت|قرض.?الحسنه/.test(i.title||''))}
function isCashInst(i){return !!i&&!isDepositInst(i)&&(i.kind==='lump'||/الباقی|نقدی|یکجا|تسویه\\s*نهایی/.test(i.title||''))}
const isYearInst=i=>isScheduleYearRow(i);
function instSeqNo(title){const m=String(title||'').match(/(\\d+)/);return m?+m[1]:null}
function isAutoInstTitle(title){return /^قسط\\s*[\\d۰-۹]+$/.test(String(title||'').trim())}
function instYearKeyFromAnchor(anchor,date){const a=normJ(anchor),d=normJ(date);if(!a||!d)return '';if(d<a)return 'early';let n=1;while(d>=addY(a,n))n++;return String(n)}
function scheduleAnchorOf(c){const first=(c.inst||[]).filter(isScheduleYearRow).map(i=>normJ(i.date)).filter(Boolean).sort()[0];return first||''}
function alignInstSchedule(c){
  if(!Array.isArray(c?.inst))return false;let dirty=false;
  const rows=c.inst.filter(isScheduleYearRow);
  const dates=rows.map(i=>normJ(i.date)).filter(Boolean).sort();
  const first=dates[0]||'';
  if(!c.scheduleAnchor&&first){c.scheduleAnchor=first;dirty=true}
  else if(c.scheduleAnchor&&!first){delete c.scheduleAnchor;dirty=true}
  else if(c.scheduleAnchor&&first&&normJ(first)<normJ(c.scheduleAnchor)){c.scheduleAnchor=first;dirty=true}
  const anchor=c.scheduleAnchor||first;
  for(const row of rows){const d=normJ(row.date);if(!d)continue;const next=instYearKeyFromAnchor(anchor||d,d)||'1';if(String(row.year)!==String(next)){row.year=String(next);dirty=true}}
  return dirty;
}
function stampInstYears(c){return alignInstSchedule(c)}
function instYearOf(c,i){if(!isScheduleYearRow(i))return '';if(!/^(early|[1-9]\\d{0,2})$/.test(String(i.year)))alignInstSchedule(c);return String(i.year)}
function instYearParts(c,key){const n=Number(key),dates=c.inst.filter(i=>isScheduleYearRow(i)&&instYearOf(c,i)===String(key)).map(i=>normJ(i.date)).filter(Boolean).sort();return {n,title:'سال '+F(n),from:dates[0]||'',to:dates.at(-1)||''}}
function scheduleYears(c){return [...new Set((c.inst||[]).filter(isScheduleYearRow).map(i=>instYearOf(c,i)).filter(y=>/^[1-9]\\d*$/.test(String(y||''))))].sort((a,b)=>+a-+b)}
function autoModeOf(c){if(c?.autoMode==='all'||c?.autoMode==='year'||c?.autoMode==='off')return c.autoMode;return c?.auto===false?'off':'all'}
function orderedSeriesIds(c){const seen=[];for(const i of (c.inst||[])){if(!isScheduleYearRow(i)||!i.series)continue;if(!seen.includes(i.series))seen.push(i.series)}return seen}
function seriesLabelOf(c,i){const id=typeof i==='string'?i:(i?.series||'');const idx=orderedSeriesIds(c).indexOf(id);return idx>=0?'دوره '+F(idx+1):(id?'دوره':'')}
function hasMultipleSeries(c){return orderedSeriesIds(c).length>1}
const paymentSettlement={received(i){if(!i)return 0;if(i.paid)return Number(i.amt)||0;if(Array.isArray(i.parts))return sum(i.parts,p=>Number(p.amt)||0);return Number(i.collected)||0},settled(x){return !!(x&&(x.settled||x.paid||paymentSettlement.received(x)>=(x.amt||0)))}};
function recorded(i){return Array.isArray(i.parts)?sum(i.parts,p=>p.amt):i.paid?i.amt:0}
function collected(i){return paymentSettlement.received(i)}
function balance(i){return Math.max(0,(Number(i.amt)||0)-collected(i))}
function movementSum(c,type){return sum((c.movements||[]).filter(m=>!type||m.type===type),m=>Number(m.amt)||0)}
const paidSum=c=>sum(c.inst||[],collected)+movementSum(c,'in');
function receipts(c,i){if(Array.isArray(i.parts)&&i.parts.length)return i.parts;if(i.paid)return [{id:'p-'+i.id,amt:i.amt,date:i.date||c.date,time:'',ref:'',by:'سیستم',accountId:''}];return[]}
function receiptReference(c,p){return p?.ref||''}
function checkHints(){return ''}
function sideCostKindLabel(k){return k||'هزینه جانبی'}
function typeName(t){return t==='lease'?'اجاره':t==='invest'?'مشارکت':'فروش'}
function cust(id){return S.customers.find(x=>x.id===id)||{name:'—'}}
function proj(id){return S.projects.find(x=>x.id===id)||{name:'—'}}
function unitOf(){return SAMPLE.unit}
function ownerList(c){return c.owners||[{customer:c.cust,share:6000}]}
const canAct=()=>true,canRemoveSchedule=()=>true,canRefer=()=>false,op=()=>true,canSaveData=()=>false;
const HS=['—'];
let INST_EDIT=null,INST_FOCUS_ID='i1',SIDE_COST_FOCUS=false,MOVEMENT_FOCUS=false;
const noop=()=>{};
const go=noop,goBack=noop,pushNav=noop,commitNav=noop,remember=noop,save=noop,openDoc=noop,editLeaseDoc=noop,editInvestDoc=noop,referContract=noop,editC=noop,editContractNumber=noop,setDay=noop,regen=noop,transferContract=noop,delC=noop,payEditor=noop,receiptEditor=noop,batchPayEditor=noop,addI=noop,editYear=noop,deletePeriod=noop,deletePeriodPrompt=noop,deleteYear=noop,addDeposit=noop,addCashRemainder=noop,addYearPlan=noop,addPeriod=noop,setAutoMode=noop,deleteUnpaidSchedule=noop,addMovement=noop,addSideCost=noop,startInstEdit=noop,referInst=noop,delI=noop,openRc=noop,setFac=noop,setHand=noop,setF=noop,fmtIn=noop,num=v=>Number(N(v).replace(/,/g,''))||0,cont=()=>'<p>بازگشت</p>',filesPanel=()=>'<p class="fd">پیوستی نیست.</p>',installmentEditForm=()=>'',gi=id=>{const c=S.contracts[0];const i=(c.inst||[]).find(x=>x.id===id);return i?[c,i]:null};
let S={customers:[SAMPLE.person],projects:[SAMPLE.project],contracts:[JSON.parse(JSON.stringify(SAMPLE.contract))],accounts:[]};
let V={id:SAMPLE.contract.id,tab:'sch',sub:'',openYears:['1'],openSettled:[],openMore:[],openRow:null,openMv:null,instOpen:true,genOpen:false,_cddInit:null};
${promiseJs}
${cddJs}
globalThis.__HTML=cd();
`;
}

function renderHtml() {
  const sandbox = {
    console, Intl, Date, Math, Number, String, Array, JSON, Object, Set, Map, RegExp, parseInt,
    isFinite: Number.isFinite.bind(Number),
    document: {
      getElementById: () => ({ innerHTML: '', addEventListener() {} }),
      querySelectorAll: () => [],
      addEventListener() {},
    },
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(buildRuntime(), sandbox, { timeout: 5000 });
  return sandbox.__HTML || '';
}

test('cdd.css keeps quiet same-day bracket styles and pay-button room', () => {
  assert.match(cddCss, /\.dayg-brace\s*\{/);
  assert.match(cddCss, /\.dayg-badge\s*\{/);
  assert.match(cddCss, /\.dayg-mark\s*\{/);
  assert.match(cddCss, /#main \.cdd-ui \.ir-ac\{[\s\S]*?min-width:\s*36px/);
  assert.match(cddCss, /#main \.cdd-ui \.ir-ac \.btn\.sm\{[\s\S]*?padding:\s*0 14px/);
  assert.match(cddCss, /\.ir\.picking\s*\{/);
  assert.match(cddCss, /\.btn\.hov\s*\{/);
  assert.match(cddCss, /\.ir:hover \.btn\.hov/);
  assert.match(cddCss, /\.pay-pick-bar\s*\{/);
  assert.match(cddCss, /\.ir-lead\s*\{/);
  assert.match(cddCss, /\.promise-chip\s*\{/);
  assert.match(cddCss, /\.ir\.promise\s*\{/);
  assert.doesNotMatch(cddCss, /\.g-pill\s*\{/);
  assert.doesNotMatch(cddCss, /\.g-row\s*\{/);
  assert.doesNotMatch(cddCss, /\.g-head\s*\{/);
  assert.doesNotMatch(cddCss, /#main \.cdd-ui \.ir-ac\{\s*width:\s*36px\s*;/);
});

test('same-day installments render as normal rows with RTL bracket mark', () => {
  const html = renderHtml();
  assert.match(html, /class="cdd-ui"/);
  assert.match(html, /onclick="goBack\(\)"/);
  assert.match(html, /data-due="1404\/06\/01"/);
  assert.match(html, /class="dayg-mark"/);
  assert.match(html, /class="dayg-brace"/);
  assert.match(html, /class="dayg-badge"[^>]*>هم‌روز</);
  assert.match(html, /class="dayg-list"/);
  assert.match(html, /data-inst-id="i1"[^>]*class="[^"]*in-day|class="ir[^"]*in-day[^"]*"[^>]*data-inst-id="i1"/);
  assert.match(html, /data-inst-id="i2"/);
  assert.match(html, /data-inst-id="i1"/);
  assert.equal((html.match(/class="ir[^"]*in-day/g) || []).length, 2, 'both same-day rows should use normal ir.in-day');
  assert.match(html, /ثبت واریز/);
  assert.match(html, /cddOpenPayEdit\('c-1','dep1'\)/);
  assert.match(html, /ویرایش/);
  assert.match(html, /واریز یکجا هم‌روز/);
  assert.match(html, /انتخاب چند قسط هم‌زمان/);
  assert.match(html, /aria-label="عملیات جدول"/);
  assert.match(html, /addPayPromise\('c-1'\)/);
  assert.match(html, />وعده پرداخت</);
  assert.match(html, /class="promise-chip">وعده پرداخت</);
  assert.match(html, /data-promise-id="pr1"/);
  assert.match(html, /data-promise-id="pr2"/);
  assert.match(html, /پرداخت نشده/);
  assert.doesNotMatch(html, /class="btn sm"[^>]*>انتخاب چند قسط/);
  assert.doesNotMatch(html, /class="g-row/);
  assert.doesNotMatch(html, /class="g-head/);
  assert.doesNotMatch(html, /class="g-pill/);
  assert.doesNotMatch(html, /ثبت واریز همه/);

  // Lone installment on another date stays a normal row (no second dayg due).
  assert.match(html, /data-inst-id="i3"/);
  assert.equal((html.match(/class="dayg /g) || []).length, 1, 'only one same-day cluster expected');
  assert.doesNotMatch(html, /data-due="1404\/07\/01"/);
});
