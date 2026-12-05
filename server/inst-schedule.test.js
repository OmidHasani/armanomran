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
  assert.equal(instYearOf(c, inst.at(-1)), '12');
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

test('a duplicate month is grouped by installment count without rewriting its due date', () => {
  const anchor = '1405/01/10';
  const c = { inst: [] };
  for (let i = 0; i < 24; i++) c.inst.push(row(i + 1, addM(anchor, i), { amt: i < 12 ? 5000000 : 28000000 }));
  c.inst[12].date = '1405/12/15';
  alignInstSchedule(c);
  const dated = [...c.inst].sort((a, b) => a.date.localeCompare(b.date));
  const yearOf = (n) => dated.filter((i) => instYearOf(c, i) === String(n));
  assert.equal(dated[12].date, '1405/12/15');
  assert.equal(yearOf(1).length, 12);
  assert.equal(yearOf(2).length, 12);
  assert.equal(yearOf(1).reduce((s, i) => s + i.amt, 0), 60000000);
});

test('changing only the day keeps the installment in the same year', () => {
  const anchor = '1404/01/15';
  const c = { scheduleAnchor: anchor, inst: [] };
  for (let i = 0; i < 24; i++) c.inst.push(row(i + 1, addM(anchor, i)));
  const target = c.inst[12];
  target.date = '1405/01/20';
  assert.equal(instYearOf(c, target), '2');
  target.date = '1405/01/15';
  assert.equal(instYearOf(c, target), '2');
  target.date = '1406/01/15';
  assert.equal(instYearOf(c, target), '2');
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
  const p=box.monthlyPeriod(v,'1405/12/10',488);
  assert.equal(p.n,174);
  assert.throws(()=>box.monthlyPeriod({...v,count:173},'1405/12/10',488));
  assert.throws(()=>box.monthlyPeriod(v,'1406/01/10',488));
  assert.throws(()=>box.monthlyPeriod(v,'1405/12/10',173));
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
  assert.match(warning.body,/105/);
  assert.match(warning.body,/<strong>5<\/strong>/);
  assert.equal(box.budgetWarning(c,-5,120),null);
});

test('adding a monthly period after a partial year starts at the next year',async()=>{
  const text=fs.readFileSync(new URL('../public/contract-payments.js',import.meta.url),'utf8');
  const c={id:'k',date:'1405/01/25',inst:Array.from({length:11},(_,i)=>row(i+1,addM('1405/01/25',i)))};
  let submit,lastMessage,created=0;
  Object.assign(context,{S:{contracts:[c]},num:s=>Number(context.N(s))||0,canAct:()=>true,
    form:(_title,_fields,_data,callback)=>{submit=callback},toast:m=>{lastMessage=m},
    blankInst:data=>({...data,id:'new'+(++created)}),
    pushInstRows:(c,rows)=>c.inst.push(...rows),finishInstAdd:async()=>true});
  vm.runInContext(src.slice(src.indexOf('function scheduleYears('),src.indexOf('function suggestDateInYear(')),context);
  vm.runInContext(text,context);
  context.confirmBudget=async()=>true;
  context.addPeriod('k');
  const fields={first:'1405/11/25',count:174,budget:174003};
  assert.equal(await submit(fields),false);
  assert.match(lastMessage,/سررسید/);
  assert.equal(await submit({...fields,first:'1405/12/10'}),true);
  const loaded=JSON.parse(JSON.stringify(c));
  alignInstSchedule(loaded);
  assert.equal(loaded.inst.filter(i=>i.year==='1').length,11);
  assert.equal(loaded.inst.filter(i=>i.year==='2').length,12);
  assert.equal(loaded.inst.find(i=>i.year==='2').date,'1405/12/10');
  assert.equal(loaded.inst.filter(i=>i.year==='16').length,6);
  assert.equal(loaded.inst.slice(11).reduce((sum,i)=>sum+i.amt,0),174003);
});
