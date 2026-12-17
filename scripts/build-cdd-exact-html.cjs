/**
 * Builds public/mocks/contract-dossier-exact.html
 * Exact live CDD markup (cd() from cdd.js) + live cdd.css + sample Behroozi data.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const styles = fs.readFileSync(path.join(root, 'public/styles.css'), 'utf8');
const cddCss = fs.readFileSync(path.join(root, 'public/cdd.css'), 'utf8');
const cddJs = fs.readFileSync(path.join(root, 'public/cdd.js'), 'utf8');

// Only keep theme tokens + base body from styles.css (avoid whole-app chrome)
const themeMatch = styles.match(/:root\{[\s\S]*?\n\}/);
const dark1 = styles.match(/@media\(prefers-color-scheme:dark\)\{[\s\S]*?\n\}/);
const dark2 = styles.match(/:root\[data-theme="dark"\]\{[\s\S]*?\n\}/);
const fontFaces = [...styles.matchAll(/@font-face\{[^}]+\}/g)].map(m => m[0]
  .replace(/url\('\/fonts\//g, "url('../fonts/")
  .replace(/url\("\/fonts\//g, 'url("../fonts/')
).join('\n');

const themeCss = [
  fontFaces,
  themeMatch?.[0] || '',
  dark1?.[0] || '',
  dark2?.[0] || '',
  `html{color-scheme:light}
html.theme-dark,html[data-theme="dark"]{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.7 Vazirmatn,Tahoma,sans-serif;-webkit-font-smoothing:antialiased}
#main{max-width:1160px;margin:0 auto;padding:20px 18px 48px}`,
].join('\n');

const SAMPLE = {
  person: {
    id: 'cu-behroozi',
    name: 'مهدی بهروزی نیا',
    nick: '',
    phone: '09121234567',
  },
  project: { id: 'pr-1', name: 'پروژه آرمان عمران' },
  unit: { no: '۱۲' },
  contract: {
    id: 'c-behroozi',
    no: '۱۴۰۴/۱۱۸',
    cust: 'cu-behroozi',
    proj: 'pr-1',
    unit: 'u-12',
    type: 'sale',
    total: 860000000,
    date: '1404/03/12',
    dur: 24,
    note: '',
    hand: 'پروژه در حال ساخت',
    scheduleAnchor: '1404/06/01',
    autoMode: 'all',
    owners: [{ customer: 'cu-behroozi', share: 6000 }],
    sideCosts: [],
    movements: [],
    fac: null,
    inst: [
      { id: 'dep1', kind: 'deposit', title: 'پیش‌پرداخت', amt: 100000000, date: '1404/03/20', paid: true, year: '', series: '' },
      { id: 'i1', title: 'قسط ۱', amt: 22000000, date: '1404/06/01', paid: false, year: '1', series: 's1' },
      { id: 'i2', title: 'قسط الحاقیه', amt: 4000000, date: '1404/06/01', paid: false, year: '1', series: 's2' },
      { id: 'i3', title: 'قسط ۲', amt: 18000000, date: '1404/06/15', paid: false, year: '1', series: 's1' },
      { id: 'i4', title: 'قسط ۳', amt: 26000000, date: '1404/07/01', paid: false, year: '1', series: 's1' },
      { id: 'i5', title: 'قسط ۴', amt: 26000000, date: '1404/08/01', paid: false, year: '1', series: 's1' },
      { id: 'i6', title: 'قسط ۵', amt: 26000000, date: '1404/09/01', paid: false, year: '1', series: 's1' },
      { id: 'i7', title: 'قسط ۶', amt: 26000000, date: '1404/10/01', paid: false, year: '1', series: 's1' },
      { id: 'i8', title: 'قسط ۷', amt: 30000000, date: '1405/06/01', paid: false, year: '2', series: 's1' },
      { id: 'i9', title: 'قسط ۸', amt: 30000000, date: '1405/07/01', paid: false, year: '2', series: 's1' },
      { id: 'i10', title: 'قسط ۹', amt: 30000000, date: '1405/08/01', paid: false, year: '2', series: 's1' },
    ],
  },
};

function buildBrowserRuntime() {
  return `/* Exact CDD runtime snapshot — stubs + live cdd.js render */
const SAMPLE=${JSON.stringify(SAMPLE)};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const F=s=>String(s).replace(/\\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const money=n=>F(Math.round(Number(n)||0).toLocaleString('en')).replace(/,/g,'٬');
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
function unitOf(pid,uid){return SAMPLE.unit}
function ownerList(c){return c.owners||[{customer:c.cust,share:6000}]}
const canAct=()=>true,canRemoveSchedule=()=>true,canRefer=()=>false,op=()=>true,canSaveData=()=>false;
const HS=['—','واحد آماده – در انتظار تحویل','پروژه در حال ساخت','تحویل شد'];
let INST_EDIT=null,INST_FOCUS_ID='i1',SIDE_COST_FOCUS=false,MOVEMENT_FOCUS=false;
const noop=()=>{};
const go=noop,remember=noop,save=noop,openDoc=noop,editLeaseDoc=noop,editInvestDoc=noop,referContract=noop,editC=noop,editContractNumber=noop,setDay=noop,regen=noop,transferContract=noop,delC=noop,payEditor=noop,addI=noop,editYear=noop,deletePeriod=noop,deletePeriodPrompt=noop,deleteYear=noop,addDeposit=noop,addCashRemainder=noop,addYearPlan=noop,addPeriod=noop,setAutoMode=noop,deleteUnpaidSchedule=noop,addMovement=noop,addSideCost=noop,startInstEdit=noop,referInst=noop,delI=noop,openRc=noop,setFac=noop,setHand=noop,setF=noop,fmtIn=noop,num=v=>Number(N(v).replace(/,/g,''))||0,cont=()=>'<p>بازگشت</p>',filesPanel=()=>'<p class="fd">پیوستی نیست.</p>',installmentEditForm=()=>'',gi=id=>{const c=S.contracts[0];const i=(c.inst||[]).find(x=>x.id===id);return i?[c,i]:null};

let S={
  customers:[SAMPLE.person],
  projects:[SAMPLE.project],
  contracts:[JSON.parse(JSON.stringify(SAMPLE.contract))],
  accounts:[],
};
let V={id:SAMPLE.contract.id,tab:'sch',sub:'',openYears:[],openSettled:[],openMore:[],openRow:null,openMv:null,instOpen:false,genOpen:false,_cddInit:null};

${cddJs}

function render(){
  const html=cd();
  document.getElementById('main').innerHTML=html;
  document.querySelectorAll('details.more-wrap').forEach(d=>{
    d.addEventListener('toggle',()=>{
      if(!d.open)return;
      document.querySelectorAll('details.more-wrap[open]').forEach(o=>{if(o!==d)o.open=false});
    });
  });
}
document.addEventListener('click',e=>{
  if(e.target.closest('details.more-wrap'))return;
  document.querySelectorAll('details.more-wrap[open]').forEach(d=>d.open=false);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('details.more-wrap[open]').forEach(d=>d.open=false)});
render();
`;
}

const runtime = buildBrowserRuntime();

// Sanity: evaluate once in Node to catch syntax errors and capture initial HTML
const sandbox = {
  console, Intl, Date, Math, Number, String, Array, JSON, Object, Set, Map, RegExp, parseInt,
  Number, isFinite: Number.isFinite.bind(Number),
  document: {
    getElementById: () => ({ innerHTML: '', addEventListener() {} }),
    querySelectorAll: () => [],
    addEventListener() {},
  },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
try {
  vm.runInContext(runtime + '\n;globalThis.__HTML=cd();', sandbox, { timeout: 5000 });
} catch (err) {
  console.error('Render check failed:', err);
  process.exit(1);
}
if (!sandbox.__HTML || !sandbox.__HTML.includes('cdd-ui')) {
  console.error('cd() did not produce cdd-ui markup');
  process.exit(1);
}
if (!sandbox.__HTML.includes('dayg')) {
  console.warn('Warning: no dayg cluster in initial HTML (expected for same-day rows)');
}

const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>پرونده قرارداد — مهدی بهروزی نیا (Exact CDD)</title>
<style>
${themeCss}

/* Live cdd.css (selectors unchanged — page uses #main .cdd-ui) */
${cddCss}
</style>
</head>
<body>
<div id="main" data-view="cd"></div>
<script>
${runtime}
</script>
</body>
</html>
`;

const out = path.join(root, 'public/mocks/contract-dossier-exact.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html, 'utf8');
// Remove the incorrect redesigned mock so it is not confused with the exact one
const old = path.join(root, 'public/mocks/contract-dossier-ui.html');
if (fs.existsSync(old)) fs.unlinkSync(old);
console.log('Wrote', out);
console.log('Initial markup bytes:', sandbox.__HTML.length);
console.log('Has dayg:', sandbox.__HTML.includes('dayg'));
