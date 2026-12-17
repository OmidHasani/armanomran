import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const start = src.indexOf('function j2g');
const end = src.indexOf('// ذخیره‌سازی روی سرور');
const mlen = src.slice(src.indexOf('function mlen'), src.indexOf('function mlen') + src.slice(src.indexOf('function mlen')).indexOf('\n') + 1);
const context = {
  N: (s) => String(s).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,٬،]/g, '').replace(/٫/g, '.'),
  F: (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]),
  isLumpInst: (i) => (i.kind || '') === 'lump' || /الباقی|نقدی|یکجا|تسویه\s*نهایی/.test(i.title || ''),
};
vm.createContext(context);
vm.runInContext(`${src.slice(start, end)}\n${mlen}`, context);

const { addM, alignInstSchedule, instYearOf, instSeqNo } = context;

function row(n, date, extra = {}) {
  return { id: 'i' + n, title: 'قسط ' + n, amt: 1000, date, paid: false, ...extra };
}

test('monthly installments stay in anniversary years and titles follow date order', () => {
  const anchor = '1404/01/15';
  const inst = [{ id: 'dep', kind: 'deposit', title: 'پیش‌پرداخت', amt: 5000, date: '1403/12/01', paid: false }];
  for (let i = 0; i < 132; i++) {
    const real = i + 1;
    const scrambled = real === 13 ? 121 : real === 121 ? 13 : real;
    inst.push(row(scrambled, addM(anchor, i), { id: 'i' + real }));
  }
  inst.push({ id: 'blank', title: 'قسط 999', amt: 1000, date: '', paid: false });
  const c = { inst };
  alignInstSchedule(c);

  const dated = inst.filter((i) => i.id !== 'dep' && i.id !== 'blank').sort((a, b) => a.date.localeCompare(b.date));
  assert.equal(c.scheduleAnchor, anchor);
  assert.equal(instYearOf(c, inst[0]), '');
  assert.equal(instYearOf(c, inst.at(-1)), '11');
  inst.at(-1).year='13';
  alignInstSchedule(c);
  assert.equal(instYearOf(c, inst.at(-1)), '13');
  assert.equal(instYearOf(c, dated[0]), '1');
  assert.equal(instYearOf(c, dated[11]), '1');
  assert.equal(instYearOf(c, dated[12]), '2');
  assert.equal(instSeqNo(dated[12].title), 13);
  assert.equal(instYearOf(c, dated[120]), '11');
  assert.equal(instYearOf(c, dated[131]), '11');
  assert.equal(instSeqNo(dated[120].title), 121);
  assert.equal(instSeqNo(dated[131].title), 132);
  const lastYear = dated.filter((i) => instYearOf(c, i) === '11').map((i) => instSeqNo(i.title));
  assert.deepEqual(lastYear, [121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132]);
});

test('anniversary date starts the next year and year one is twelve installments', () => {
  const anchor = '1405/01/10';
  const each = 5000000;
  const c = { scheduleAnchor: '1405/01/15', inst: [] };
  for (let i = 0; i < 24; i++) c.inst.push(row(i + 1, addM(anchor, i), { amt: each }));
  alignInstSchedule(c);
  const dated = [...c.inst].sort((a, b) => a.date.localeCompare(b.date));
  const year1 = dated.filter((i) => instYearOf(c, i) === '1');
  assert.equal(c.scheduleAnchor, anchor);
  assert.equal(year1.length, 12);
  assert.equal(year1.reduce((s, i) => s + i.amt, 0), 60000000);
  assert.equal(dated[12].date, '1406/01/10');
  assert.equal(instSeqNo(dated[12].title), 13);
  assert.equal(instYearOf(c, dated[12]), '2');
});

test('a duplicate month joins the anniversary year of its due date', () => {
  const anchor = '1405/01/10';
  const c = { inst: [] };
  for (let i = 0; i < 24; i++) c.inst.push(row(i + 1, addM(anchor, i), { amt: i < 12 ? 5000000 : 28000000 }));
  c.inst[12].date = '1405/12/15';
  alignInstSchedule(c);
  const dated = [...c.inst].sort((a, b) => a.date.localeCompare(b.date));
  const yearOf = (n) => dated.filter((i) => instYearOf(c, i) === String(n));
  assert.equal(dated.find((i) => i.id === c.inst[12].id).date, '1405/12/15');
  assert.equal(instYearOf(c, c.inst[12]), '1');
  assert.equal(yearOf(1).length, 13);
  assert.equal(yearOf(2).length, 11);
});

test('same-day parallel installments stay in the same anniversary year', () => {
  const c = { inst: [] };
  for (let i = 0; i < 12; i++) c.inst.push(row(i + 1, addM('1404/06/01', i), { amt: 22000000, series: 'a' }));
  for (let i = 0; i < 12; i++) c.inst.push(row(100 + i, addM('1404/06/01', i), { amt: 4000000, series: 'b' }));
  // Pretend an old counter-based align had pushed the second stack to year 5.
  c.inst.filter((i) => i.series === 'b').forEach((i) => { i.year = '5'; });
  alignInstSchedule(c);
  assert.equal(c.inst.filter((i) => i.date === '1404/06/01').length, 2);
  assert.ok(c.inst.filter((i) => i.date === '1404/06/01').every((i) => instYearOf(c, i) === '1'));
  assert.equal(c.inst.filter((i) => instYearOf(c, i) === '1').length, 24);
  assert.equal(c.inst.filter((i) => instYearOf(c, i) === '5').length, 0);
});

test('moving a due date across the anniversary moves its year', () => {
  const anchor = '1404/01/15';
  const c = { scheduleAnchor: anchor, inst: [] };
  for (let i = 0; i < 24; i++) c.inst.push(row(i + 1, addM(anchor, i)));
  alignInstSchedule(c);
  const target = c.inst[12];
  target.date = '1405/01/20';
  alignInstSchedule(c);
  assert.equal(instYearOf(c, target), '2');
  target.date = '1405/01/15';
  alignInstSchedule(c);
  assert.equal(instYearOf(c, target), '2');
  target.date = '1406/01/15';
  alignInstSchedule(c);
  assert.equal(instYearOf(c, target), '3');
});

test('deleting the first year preserves the anniversary of remaining installments',()=>{
  const c={scheduleAnchor:'1404/03/15',inst:[row(13,'1405/03/15')]};
  alignInstSchedule(c);
  assert.equal(instYearOf(c,c.inst[0]),'2');
  c.inst=[];
  alignInstSchedule(c);
  assert.equal(c.scheduleAnchor,undefined);
});

test('legacy monthly repair leaves a receipt-bearing due date unchanged',()=>{
  const c={inst:Array.from({length:24},(_,i)=>row(i+1,addM('1405/01/10',i)))};
  Object.assign(c.inst[12],{date:'1405/12/15',parts:[{amt:20}]});
  alignInstSchedule(c);
  assert.equal(c.inst[12].date,'1405/12/15');
});

test('principal distribution conserves every toman with uneven or zero balances',()=>{
  const text=src.slice(src.indexOf('function distributeToman'),src.indexOf('function redist(c,'));
  const split=vm.runInContext(text+';distributeToman',context);
  for(const [total,weights] of [[999,[1,500,500]],[17,[0,0,0]],[998,[700,200,99]]]){
    const shares=Array.from(split(total,weights.map(amt=>({amt}))));
    assert.equal(shares.reduce((a,b)=>a+b,0),total);
    if(weights.some(Boolean))assert.ok(shares.every((n,i)=>n<=weights[i]));
  }
});

test('multi-year monthly periods append after existing installments and keep the last toman',()=>{
  const code=fs.readFileSync(new URL('../public/contract-payments.js',import.meta.url),'utf8');
  const box=vm.createContext({...context,pj:vm.runInContext('pj',context),num:s=>Number(context.N(s))||0,words:n=>String(n)});
  vm.runInContext(code,box);
  const c={inst:Array.from({length:12},(_,i)=>row(i+1,addM('1405/01/10',i),{amt:5000000}))};
  const v={first:'1406/01/10',end:'1420/06/10',budget:174000003};
  const p=box.monthlyPeriod(v,488);
  assert.equal(p.n,174);
  assert.throws(()=>box.monthlyPeriod({...v,count:173},488));
  assert.throws(()=>box.monthlyPeriod(v,173));
  assert.equal(box.monthlyPeriod({first:'1405/01/10',count:12,each:1000},488).first,'1405/01/10');
  for(let i=0;i<p.n;i++)c.inst.push(row(i+13,addM(p.first,i),{amt:p.base+(i===p.n-1?p.total%p.n:0)}));
  assert.equal(c.inst.reduce((n,r)=>n+r.amt,0),234000003);
  assert.match(box.installmentClauses(c).join(' '),/1000003/);
  c.inst.at(-1).amt=1000000;
  const lines=box.installmentClauses(c);
  assert.equal(lines.length,2);
  assert.match(lines[1],/۱۷۴ قسط ماهانه/);
  assert.match(lines[1],/۱۴۲۰\/۰۶\/۱۰/);
});

test('budget confirmation triggers only when the change increases an overrun',()=>{
  const text=fs.readFileSync(new URL('../public/contract-payments.js',import.meta.url),'utf8');
  const box=vm.createContext({payParts:()=>({gap:10}),T:n=>String(n)});
  vm.runInContext(text,box);
  const c={total:100};
  assert.equal(box.budgetWarning(c,10),null);
  const warning=box.budgetWarning(c,15);
  assert.equal(warning.warn,true);
  assert.match(warning.body,/بیشتر می‌شود/);
  assert.equal(warning.rows[1][1],'105');
  assert.equal(warning.rows[2][1],'5');
  assert.equal(box.budgetWarning(c,-5,120),null);
});

function periodHarness(contract){
  const text=fs.readFileSync(new URL('../public/contract-payments.js',import.meta.url),'utf8');
  let submit,created=0,uidN=0,confirms=[];
  const box=vm.createContext({
    N:context.N,F:context.F,isLumpInst:context.isLumpInst,
    pj:vm.runInContext('pj',context),fj:vm.runInContext('fj',context),
    normJ:context.normJ,addM:context.addM,addY:context.addY,mlen:context.mlen,
    isScheduleYearRow:context.isScheduleYearRow,alignInstSchedule:context.alignInstSchedule,
    instYearOf:context.instYearOf,stampInstYears:context.stampInstYears,
    instSeqNo:context.instSeqNo,isAutoInstTitle:context.isAutoInstTitle,
    scheduleAnchorOf:context.scheduleAnchorOf,instYearKeyFromAnchor:context.instYearKeyFromAnchor,
    yearForPeriodDate:context.yearForPeriodDate,
    S:{contracts:[contract]},
    num:s=>Number(context.N(s))||0,
    canAct:()=>true,
    T:n=>String(n),
    words:n=>String(n),
    form:(_title,_fields,_data,callback)=>{submit=callback},
    toast:()=>{},
    blankInst:data=>({paid:false,pdate:'',ref:'',...data,id:'new'+(++created)}),
    pushInstRows:(c,rows)=>c.inst.push(...rows),
    finishInstAdd:async()=>true,
    confirmUI:async(opts)=>{confirms.push(opts?.title||'');return true},
    uid:()=>'s'+(++uidN),
    dlgNote:l=>({t:'note',l}),
    payParts:()=>({gap:0,down:0,inst:0,cash:0}),
  });
  vm.runInContext(src.slice(src.indexOf('function scheduleYears('),src.indexOf('function suggestDateInYear(')),box);
  vm.runInContext(text,box);
  box.confirmBudget=async()=>true;
  return {
    box,
    confirms,
    addPeriod(){box.addPeriod(contract.id);return submit},
  };
}

test('adding a monthly period continues in anniversary years and keeps its own series',async()=>{
  const c={id:'k',date:'1405/01/25',inst:Array.from({length:11},(_,i)=>row(i+1,addM('1405/01/25',i)))};
  const {addPeriod}=periodHarness(c);
  const submit=addPeriod();
  assert.equal(await submit({first:'1405/12/10',count:174,budget:174003}),true);
  const loaded=JSON.parse(JSON.stringify(c));
  alignInstSchedule(loaded);
  const added=loaded.inst.slice(11);
  assert.ok(added.every(i=>i.series));
  assert.equal(added.reduce((sum,i)=>sum+i.amt,0),174003);
  // دوره جدید سال جدا نمی‌سازد؛ با سال‌های تقویمی برنامه هم‌تراز می‌شود.
  assert.equal(instYearOf(loaded,added[0]),'1');
  assert.equal(added.filter(i=>i.year==='1').length,2); // آذر و دی قبل از سالگرد
  assert.ok(loaded.inst.filter(i=>i.year==='1').length>=13);
  assert.equal(Math.max(...added.map(i=>Number(i.year))),Math.max(...loaded.inst.map(i=>Number(i.year)||0)));
  assert.equal(added.at(-1).date,addM('1405/12/10',173));
});

test('overlapping monthly periods share years and stay separate series',async()=>{
  const c={id:'k',date:'1405/08/12',inst:[],total:1e12};
  const harness=periodHarness(c);
  let submit=harness.addPeriod();
  assert.equal(await submit({first:'1405/08/12',count:15,each:45000000}),true);
  const seriesA=c.inst[0].series;
  assert.equal(c.inst.length,15);
  assert.ok(c.inst.every(i=>i.series===seriesA&&i.amt===45000000));
  submit=harness.addPeriod();
  assert.equal(await submit({first:'1405/08/12',count:12,each:23000000}),true);
  assert.ok(harness.confirms.includes('اقساط هم‌موعد'));
  assert.equal(c.inst.length,27);
  const seriesB=c.inst.find(i=>i.amt===23000000).series;
  assert.notEqual(seriesA,seriesB);
  assert.equal(c.inst.filter(i=>i.date==='1405/08/12').length,2);
  assert.equal(c.inst.filter(i=>i.date==='1405/08/12').map(i=>i.amt).sort((a,b)=>a-b).join(','),'23000000,45000000');
  alignInstSchedule(c);
  assert.equal(c.inst.filter(i=>i.year==='1'&&i.series===seriesA).length,12);
  assert.equal(c.inst.filter(i=>i.year==='2'&&i.series===seriesA).length,3);
  assert.equal(c.inst.filter(i=>i.year==='1'&&i.series===seriesB).length,12);
  assert.equal(c.inst.filter(i=>i.year==='3').length,0);
  assert.equal(c.inst.filter(i=>i.year==='1').length,24);
  assert.equal(harness.box.orderedSeriesIds(c).length,2);
  assert.equal(harness.box.seriesLabelOf(c,{series:seriesA}),'دوره '+context.F(1));
  assert.equal(harness.box.seriesLabelOf(c,{series:seriesB}),'دوره '+context.F(2));
  const lines=harness.box.installmentClauses(c);
  assert.ok(lines.some(t=>/دوره/.test(t)));
  assert.ok(lines.length>=2);
  assert.ok(lines.some(t=>/۱۵ قسط ماهانه/.test(t)), lines.join(' | '));
  assert.ok(lines.some(t=>/۱۲ قسط ماهانه/.test(t)), lines.join(' | '));
  assert.equal(lines.filter(t=>/در یک قسط/.test(t)).length,0, lines.join(' | '));
  const runs=harness.box.groupMonthlyRuns(c.inst.filter(context.isScheduleYearRow));
  assert.equal(runs.length,2);
  assert.equal(runs.map(g=>g.count).sort((a,b)=>a-b).join(','),'12,15');
});

import settlementIndex from './settlement.cjs';
const planSource=fs.readFileSync(new URL('../public/lease-plan.js',import.meta.url),'utf8');
vm.runInContext(planSource,context);
const options={normalize:context.normJ,addDays:vm.runInContext('addD',context),addMonths:context.addM,deposit:i=>i.kind==='deposit',lump:i=>i.kind==='lump'};
const baseLease=()=>({total:400,inst:[
 {kind:'deposit',amt:100,date:'1404/01/01',parts:[{date:'1404/12/28',amt:40},{date:'1404/12/10',amt:60}]},
 {amt:100,date:'1405/03/12'},{amt:100,date:'1405/02/12'},{amt:100,date:'1405/01/12',parts:[{date:'1405/01/11',amt:20}]}]});
test('lease dates use first/last contractual due dates and 5 days after full deposit across Nowruz',()=>{
  const plan=context.leasePlan(baseLease(),settlementIndex(),options);
  assert.equal(plan.hand,'1405/01/04');assert.equal(plan.start,'1405/01/12');assert.equal(plan.end,'1405/03/12');
  assert.equal(plan.due,280);assert.equal(plan.lines.length,2);assert.equal(plan.lines[1].count,2);assert.equal(plan.issues.length,0);
});
test('lease amount excludes pending checks and side charges and includes settled incoming amounts',()=>{
  const c=baseLease();c.inst[1].parts=[{amt:100,paymentCheck:'c1'}];c.sideCosts=[{amt:20}];
  for(const [status,expected] of [['pending',280],['cleared',180],['returned',280]]){
    const plan=context.leasePlan(c,settlementIndex([{id:'c1',status}]),options);
    assert.equal(plan.due,expected);assert.equal(plan.scheduled,expected);
  }
  c.movements=[{amt:80,type:'in'},{amt:70,type:'out'}];
  const plan=context.leasePlan(c,settlementIndex(),options);
  assert.equal(plan.due,200);assert.ok(plan.issues.length);
});
test('incomplete deposit does not generate a handover date',()=>{
  const c=baseLease();c.inst[0].parts.pop();
  const plan=context.leasePlan(c,settlementIndex(),options);assert.equal(plan.paidOn,'');assert.equal(plan.hand,'');assert.ok(plan.issues.length);
});
test('fully paid and lump payments remain distinct',()=>{
  const c=baseLease();c.inst[1].kind='lump';
  const plan=context.leasePlan(c,settlementIndex(),options);assert.equal(plan.lines.at(-1).type,'lump');
  c.inst.forEach(i=>i.parts=[{amt:i.amt,date:i.date}]);
  const paid=context.leasePlan(c,settlementIndex(),options);assert.equal(paid.due,0);assert.equal(paid.lines.length,0);
});
test('lease plan groups overlapping monthly series instead of writing one installment each',()=>{
  const c={total:26_560_000*2,inst:[
    {kind:'deposit',amt:1,date:'1404/03/01',parts:[{date:'1404/03/01',amt:1}]},
    {id:'a1',series:'s1',amt:4_200_000,date:'1404/06/01'},
    {id:'b1',series:'s2',amt:22_360_000,date:'1404/06/01'},
    {id:'a2',series:'s1',amt:4_200_000,date:'1404/07/01'},
    {id:'b2',series:'s2',amt:22_360_000,date:'1404/07/01'},
    {id:'a3',series:'s1',amt:4_200_000,date:'1404/08/01'},
    {id:'b3',series:'s2',amt:22_360_000,date:'1404/08/01'},
  ]};
  const plan=context.leasePlan(c,settlementIndex(),options);
  const monthly=plan.lines.filter(l=>l.type==='monthly');
  assert.equal(monthly.length,2, JSON.stringify(monthly));
  assert.equal(monthly.map(l=>l.count).sort((a,b)=>a-b).join(','),'3,3');
  assert.equal(monthly.map(l=>l.amt).sort((a,b)=>a-b).join(','),'4200000,22360000');
  assert.equal(monthly.every(l=>l.first==='1404/06/01'),true);
});
