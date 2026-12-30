import assert from 'node:assert/strict';
import test from 'node:test';
import { ROLE_DEFAULTS, canSaveState } from './perms.js';
import { mergeState, scopedState } from './state-access.js';
import { validateState } from './validate.js';

function priorState() {
  return validateState({
    projects: [{
      id: 'proj0001', name: 'برج آسمان', addr: 'تهران', note: '',
      units: [
        { id: 'unit0001', no: '12', floor: '3', kind: 'مسکونی', area: 80, ppm: 1000000, total: 80000000, st: 'free' },
        { id: 'unit0002', no: '13', floor: '3', kind: 'مسکونی', area: 70, ppm: 900000, total: 63000000, st: 'free' },
      ],
    }],
    customers: [{
      id: 'cust0001', name: 'علی رضایی', father: 'حسن', nid: '0013542419', bc: '123', phone: '09121234567', addr: 'تهران',
    }],
    contracts: [],
    reservations: [],
    leads: [{ id: 'lead0001', name: 'سرنخ', phone: '09120000000', src: 'تماس', stage: 1, loan: 'no', h: [] }],
    parties: [],
    ledger: [],
    checks: [],
    cfg: { accounts: [{ id: 'bank0001', bank: 'ملت', holder: 'آرمان', iban: '', card: '', number: '100', branch: '' }], drafts: [], fine: 1, days: 20 },
    me: '', pn: 1000, cn: 1000, rn: 1000,
  });
}

const staff = { role: 'staff', perms: ROLE_DEFAULTS.staff, dashKind: 'manage', $locals: { unitPerms: [] } };
const clerk = { role: 'staff', perms: ['dash', 'cust', 'cont', 'cont_add', 'cont_edit'], dashKind: 'contracts', $locals: { unitPerms: [] } };
const payer = { role: 'staff', perms: ['dash', 'cont', 'pay_add'], dashKind: 'manage', $locals: { unitPerms: [] } };
const reader = { role: 'legal', perms: ['dash', 'cust', 'cont', 'legal', 'inbox'], dashKind: 'legal', $locals: { unitPerms: [] } };

function commit(user, prior, mutate) {
  const body = structuredClone(scopedState(user, prior));
  mutate(body);
  return validateState(mergeState(user, body, prior));
}

const contract = (id, unit, extra = {}) => ({
  id, no: 'ق-' + id.slice(-4), type: 'invest', cust: 'cust0001', proj: 'proj0001', unit,
  date: '1404/01/15', total: 80000000, note: '',
  inst: [{ id: 'inst' + id.slice(-4), title: 'پیش‌پرداخت', amt: 80000000, date: '1404/01/15', paid: false, pdate: '', ref: '' }],
  ...extra,
});

test('save permission follows contract, payment and other write actions', () => {
  assert.equal(canSaveState(staff), true);
  assert.equal(canSaveState(clerk), true);
  assert.equal(canSaveState(payer), true);
  assert.equal(canSaveState(reader), false);
  assert.equal(canSaveState({ role: 'staff', perms: ['brief'], $locals: { unitPerms: [] } }), false);
});

test('staff can register a contract, record a payment, edit both, and free the unit on delete', () => {
  const prior = priorState();
  const created = commit(staff, prior, (body) => {
    body.contracts.push(contract('cont0001', 'unit0001', {
      note: 'ثبت اولیه',
      inst: [{
        id: 'inst0001', title: 'پیش‌پرداخت', amt: 80000000, date: '1404/01/15', paid: true, pdate: '1404/01/20', ref: '',
        parts: [{ id: 'part0001', amt: 80000000, date: '1404/01/20', ref: '445566', owner: 'cust0001', name: 'علی رضایی', fee: 0, note: '' }],
      }],
    }));
    body.customers[0].phone = '09123334455';
    body.projects[0].units[0].ppm = 1100000;
  });
  assert.equal(created.projects[0].units[0].st, 'sold');
  assert.equal(created.projects[0].units[0].ppm, 1100000);
  assert.equal(created.customers[0].phone, '09123334455');
  assert.equal(created.contracts[0].note, 'ثبت اولیه');
  assert.equal(created.contracts[0].inst[0].paid, true);
  assert.equal(created.contracts[0].inst[0].parts[0].ref, '445566');
  assert.equal(created.leads.length, 1);

  const edited = commit(staff, created, (body) => {
    body.contracts[0].note = 'اصلاح شد';
    body.contracts[0].total = 81000000;
    body.contracts[0].inst[0].parts[0].amt = 81000000;
    body.contracts[0].inst[0].amt = 81000000;
  });
  assert.equal(edited.contracts[0].note, 'اصلاح شد');
  assert.equal(edited.contracts[0].total, 81000000);
  assert.equal(edited.contracts[0].inst[0].parts[0].amt, 81000000);
  assert.equal(edited.projects[0].units[0].st, 'sold');

  const removed = commit(staff, edited, (body) => {
    body.contracts = [];
  });
  assert.equal(removed.contracts.length, 0);
  assert.equal(removed.projects[0].units[0].st, 'free');
  assert.equal(removed.customers[0].phone, '09123334455');
});

test('contract desk can register and edit a contract without changing project prices or recording a payment', () => {
  const prior = priorState();
  assert.equal(scopedState(clerk, prior).projects[0].units[0].total, 80000000);
  assert.equal(scopedState(reader, prior).projects[0].units[0].total, undefined);
  const created = commit(clerk, prior, (body) => {
    body.contracts.push(contract('cont0002', 'unit0001', {
      inst: [{ id: 'inst0002', title: 'پیش‌پرداخت', amt: 80000000, date: '1404/01/15', paid: true, pdate: '1404/01/20', ref: '999', parts: [{ id: 'part0002', amt: 80000000, date: '1404/01/20', ref: '999', owner: 'cust0001', name: 'علی', fee: 0, note: '' }] }],
    }));
    const unit = body.projects[0].units.find((item) => item.id === 'unit0001');
    if (unit) unit.total = 1;
  });
  assert.equal(created.contracts[0].total, 80000000);
  assert.equal(created.contracts[0].inst[0].paid, false);
  assert.deepEqual(created.contracts[0].inst[0].parts, []);
  assert.equal(created.projects[0].units[0].st, 'sold');
  assert.equal(created.projects[0].units[0].total, 80000000);
  assert.equal(created.leads[0].name, 'سرنخ');

  const edited = commit(clerk, created, (body) => { body.contracts[0].note = 'اصلاح کارشناس قرارداد'; });
  assert.equal(edited.contracts[0].note, 'اصلاح کارشناس قرارداد');
  assert.throws(() => commit(clerk, created, (body) => { body.contracts[0].inst[0].paid = true; }), /پرداخت/);
});

test('payment access records a receipt and leaves the contract amount unchanged', () => {
  const prior = commit(staff, priorState(), (body) => {
    body.contracts.push(contract('cont0003', 'unit0002'));
  });
  assert.equal(prior.projects[0].units[1].st, 'sold');
  const paid = commit(payer, prior, (body) => {
    body.contracts[0].inst[0].parts = [{ id: 'part0003', amt: 25000000, date: '1404/02/01', ref: '7788', owner: 'cust0001', name: 'علی رضایی', fee: 0, note: 'علی‌الحساب' }];
  });
  assert.equal(paid.contracts[0].total, 80000000);
  assert.equal(paid.contracts[0].inst[0].parts.length, 1);
  assert.equal(paid.contracts[0].inst[0].paid, false);
  assert.equal(paid.projects[0].units[1].total, 63000000);
  assert.throws(() => commit(payer, prior, (body) => { body.contracts[0].total = 1; }), /ویرایش قرارداد/);
});

test('staff can add edit and delete installments including lump cash row', () => {
  const prior = commit(staff, priorState(), (body) => {
    body.contracts.push(contract('cont0004', 'unit0001', {
      total: 100000000,
      inst: [
        { id: 'instd001', kind: 'deposit', title: 'پیش‌پرداخت', amt: 20000000, date: '1404/01/15', paid: false, pdate: '', ref: '' },
        { id: 'instr001', title: 'قسط ۱', amt: 10000000, date: '1404/02/15', paid: false, pdate: '', ref: '' },
        { id: 'instl001', kind: 'lump', title: 'الباقی نقدی', amt: 30000000, date: '1405/01/15', paid: false, pdate: '', ref: '' },
      ],
    }));
  });
  assert.equal(prior.contracts[0].inst.length, 3);

  const added = commit(staff, prior, (body) => {
    body.contracts[0].inst.push({ id: 'instr002', title: 'قسط ۲', amt: 10000000, date: '1404/03/15', paid: false, pdate: '', ref: '', kind: '' });
  });
  assert.equal(added.contracts[0].inst.length, 4);
  assert.ok(added.contracts[0].inst.some((i) => i.id === 'instl001' && i.kind === 'lump'));

  const edited = commit(staff, added, (body) => {
    const row = body.contracts[0].inst.find((i) => i.id === 'instr002');
    row.title = 'قسط دوم';
    row.amt = 12000000;
    row.date = '1404/03/20';
  });
  const row = edited.contracts[0].inst.find((i) => i.id === 'instr002');
  assert.equal(row.title, 'قسط دوم');
  assert.equal(row.amt, 12000000);
  assert.equal(row.date, '1404/03/20');

  const removed = commit(staff, edited, (body) => {
    body.contracts[0].inst = body.contracts[0].inst.filter((i) => i.id !== 'instr002');
  });
  assert.equal(removed.contracts[0].inst.length, 3);
  assert.ok(removed.contracts[0].inst.some((i) => i.kind === 'lump'));
});

test('blocked schedule_remove prevents deleting installments while allowing other contract edits', () => {
  const prior = commit(staff, priorState(), (body) => {
    body.contracts.push(contract('cont0005', 'unit0001', {
      total: 50000000,
      inst: [
        { id: 'insts001', title: 'قسط ۱', amt: 25000000, date: '1404/02/15', paid: false, pdate: '', ref: '', series: 'ser1', year: '1' },
        { id: 'insts002', title: 'قسط ۲', amt: 25000000, date: '1404/03/15', paid: false, pdate: '', ref: '', series: 'ser1', year: '1' },
      ],
    }));
  });
  const blocked = { ...clerk, blocked: ['schedule_remove'] };
  assert.throws(() => commit(blocked, prior, (body) => {
    body.contracts[0].inst = body.contracts[0].inst.filter((i) => i.id !== 'insts002');
  }), (e) => e.status === 403);
  const noted = commit(blocked, prior, (body) => {
    body.contracts[0].note = 'یادداشت مجاز';
  });
  assert.equal(noted.contracts[0].note, 'یادداشت مجاز');
  assert.equal(noted.contracts[0].inst.length, 2);
});

test('accounting party ledger and checks support create edit delete with unique refs', () => {
  const withParty = commit(staff, priorState(), (body) => {
    body.parties.push({ id: 'party001', name: 'پیمانکار الف', kind: 'contractor', phone: '09121112233', note: '' });
    body.ledger.push({ id: 'led0001', party: 'party001', date: '1404/02/01', type: 'out', amt: 5000000, desc: 'علی‌الحساب', ref: 'ACC-1', by: 'admin', source: 'manual', checkId: '' });
  });
  assert.equal(withParty.parties.length, 1);
  assert.equal(withParty.ledger[0].amt, 5000000);

  const withCheck = commit(staff, withParty, (body) => {
    body.checks.push({
      id: 'chk0001', type: 'out', party: 'party001', amt: 2000000, checkDate: '1404/02/02', dueDate: '1404/03/02',
      regDate: '1404/02/02', bank: 'ملت', branch: '', sayad: 'SAYAD99', serial: '', accountNo: '', holder: '',
      status: 'pending', desc: 'چک اول', note: '', by: 'admin', ledgerId: 'led0002',
    });
    body.ledger.push({
      id: 'led0002', party: 'party001', date: '1404/02/02', type: 'out', amt: 2000000, desc: 'چک — صیاد SAYAD99',
      ref: 'SAYAD99', by: 'admin', source: 'check', checkId: 'chk0001',
    });
  });
  assert.equal(withCheck.checks.length, 1);
  assert.equal(withCheck.ledger.length, 2);

  assert.throws(() => commit(staff, withCheck, (body) => {
    body.ledger.push({
      id: 'led0003', party: 'party001', date: '1404/02/03', type: 'in', amt: 1000, desc: 'تکراری',
      ref: 'SAYAD99', by: 'admin', source: 'manual', checkId: '',
    });
  }), /پیگیری|تکرار|صیاد|SAYAD/i);

  const cleaned = commit(staff, withCheck, (body) => {
    body.checks = [];
    body.ledger = body.ledger.filter((r) => r.source !== 'check');
  });
  assert.equal(cleaned.checks.length, 0);
  assert.equal(cleaned.ledger.length, 1);
});

test('a registered customer cheque belongs to exactly one matching payment',()=>{
  const data=priorState(), c=contract('cont0001','unit0001');
  data.contracts.push(c);
  data.parties.push({id:'party001',name:'مشتری',kind:'cust',custId:c.cust});
  data.checks.push({id:'check001',party:'party001',type:'in',amt:100,regDate:c.date});
  c.inst[0].parts=[{id:'part0001',paymentCheck:'check001',amt:100,date:c.date,ref:'چک-۱',owner:c.cust}];
  const saved=validateState(data);
  assert.equal(saved.contracts[0].inst[0].parts[0].paymentCheck,'check001');
  const view=scopedState(payer,saved);
  assert.equal(view.paymentChecks[0].customer,c.cust);
  assert.deepEqual(view.checks,[]);
  c.movements=[{id:'move0001',paymentCheck:'check001',amt:100,date:c.date,ref:'ref2',type:'in',note:'پرداخت'}];
  assert.throws(()=>validateState(data),/قبلاً/);
  delete c.movements;
  data.checks[0].amt=101;
  assert.throws(()=>validateState(data),/مطابقت/);
  data.checks[0].amt=100;data.checks[0].type='out';
  assert.throws(()=>validateState(data),/مطابقت/);
  data.checks[0].type='in';data.parties[0].custId='';
  assert.throws(()=>validateState(data),/مطابقت/);
});

test('one cheque can settle a combined deposit split across installments',()=>{
  const data=priorState();
  data.parties=[{id:'party001',name:'مشتری',kind:'cust',custId:'cust0001'}];
  data.checks=[{id:'check001',party:'party001',type:'in',amt:300,regDate:'1405/01/01',status:'cleared'}];
  data.contracts=[contract('cont0001','unit0001',{inst:[
    {id:'inst0001',title:'قسط ۱',paid:false,amt:100,date:'1405/02/01',parts:[{id:'part0001',owner:'cust0001',amt:100,date:'1405/01/01',ref:'چک-۱',paymentCheck:'check001',batch:'batch001'}]},
    {id:'inst0002',title:'قسط ۲',paid:false,amt:200,date:'1405/02/01',parts:[{id:'part0002',owner:'cust0001',amt:200,date:'1405/01/01',ref:'چک-۱',paymentCheck:'check001',batch:'batch001'}]},
  ]})];
  const saved=validateState(data);
  assert.equal(saved.contracts[0].inst[0].paid,true);
  assert.equal(saved.contracts[0].inst[1].paid,true);
  data.checks[0].amt=299;
  assert.throws(()=>validateState(data),/مطابقت/);
});

test('postal codes keep leading zeros and accept Persian digits',()=>{
  const data=priorState();
  data.customers[0].postal='۰۱۲۳۴۵۶۷۸۹';
  assert.equal(validateState(data).customers[0].postal,'0123456789');
  data.customers[0].postal='123';
  assert.throws(()=>validateState(data));
});

test('two unnumbered units remain distinct and reservation receipts can omit origin details', () => {
  const prior = priorState();
  const next = commit(staff, prior, data => {
    for (const unit of data.projects[0].units) unit.no = '';
    data.reservations.push({
      id: 'reserv01', no: 'ر-1001', proj: 'proj0001', unit: 'unit0002', cust: 'cust0001',
      need: 0, fine: 0, date: '1405/01/01', deadline: '1405/01/15', st: 'active',
      doc: {total: 12000},
      pays: [{id:'پ-1001', amt:3000, date:'1405/01/01', ref:'123456'}]
    });
  });
  assert.deepEqual(next.projects[0].units.map(unit => [unit.no,unit.st]), [['','free'],['','res']]);
  const reservation = next.reservations[0];
  assert.equal(reservation.pays[0].acct, '');
  assert.equal(reservation.pays[0].payer, '');
  assert.equal(reservation.doc.total - reservation.pays[0].amt, 9000);
});

test('reservation promises preserve destination identifiers and a separately agreed final clause', () => {
  const prior = priorState();
  const next = commit(staff,prior,data=>{
    data.reservations.push({
      id:'reserv01',no:'ر-1001',proj:'proj0001',unit:'unit0002',cust:'cust0001',
      need:0,fine:0,date:'1405/08/24',deadline:'1405/12/15',st:'active',pays:[],
      doc:{total:8000000000,finalAmount:6425000000,finalDate:'1405/12/11',
        schedule:[{amt:1000000000,date:'1405/12/10',payName:'صاحب حساب',payBank:'مسکن',
          payCard:'0123456789012345',paySheba:'IR0012345',payAcct:'0001234'}]}
    });
  });
  const doc=next.reservations[0].doc;
  assert.equal(doc.schedule[0].payAcct,'0001234');
  assert.equal(doc.schedule[0].payCard,'0123456789012345');
  assert.equal(doc.finalAmount,6425000000);
  assert.equal(doc.finalDate,'1405/12/11');
  assert.equal(next.reservations[0].pays.length,0);
});

test('only cleared checks settle an allocated installment, including changes back to an unpaid status',()=>{
  const data=priorState();
  data.parties=[{id:'party001',name:'طرف حساب',kind:'cust',custId:'cust0001'}];
  data.checks=[{id:'check001',party:'party001',type:'in',amt:12000,regDate:'1405/01/01',dueDate:'1405/02/01',status:'pending'}];
  data.contracts=[contract('cont0001','unit0001',{inst:[{id:'inst0001',title:'قسط',paid:false,amt:12000,date:'1405/02/01',
    parts:[{id:'part0001',owner:'cust0001',amt:12000,date:'1405/01/01',paymentCheck:'check001',fee:0}]}]})];
  for(const status of ['pending','cleared','bounced','returned','cancelled','cleared']){
    data.checks[0].status=status;
    const saved=validateState(data);
    assert.equal(saved.contracts[0].inst[0].paid,status==='cleared');
    assert.equal(saved.contracts[0].inst[0].parts[0].amt,12000);
  }
});

test('reservation transfers, cash receipts and incoming and outgoing checks have separate balances',async()=>{
  const {default:index}=await import('./settlement.cjs');
  const reservePay={id:'پ-۱',amt:10000,paymentCheck:'check001'};
  const contract={inst:[{amt:15000,parts:[{amt:10000,reservePayId:'پ-۱'},{amt:5000}]}],
    movements:[{type:'in',amt:3000,paymentCheck:'check002'},{type:'out',amt:2000,paymentCheck:'check003'}]};
  const checks=[{id:'check001',status:'pending'},{id:'check002',status:'pending'},{id:'check003',status:'cleared'}];
  const book=index(checks,[{pays:[reservePay]}]);
  assert.equal(book.total([reservePay]),0);assert.equal(book.contract(contract),5000);
  checks[0].status='cleared';assert.equal(book.paid(contract.inst[0]),true);
  assert.equal(book.total([reservePay]),10000);assert.equal(book.contract(contract),15000);
  checks[1].status='cleared';assert.equal(book.contract(contract),18000);
  checks[0].status='bounced';assert.equal(book.contract(contract),8000);
});

test('saveState + loadState round trip via in-memory model doubles, stale edits, retry and deletion',async t=>{
  const mongoose=(await import('mongoose')).default;
  const {saveState,loadState}=await import('./persist.js');
  const {ContractEvent}=await import('./contract-history.js');
  const {Activity}=await import('./activity.js');
  const {DossierFile}=await import('./files.js');
  const {Meta,Contract,Customer,Project,Lead,Reservation,Appointment,Party,Ledger,Check,LegalCase}=await import('./models.js');
  const db=new Map();
  let meta={version:0};
  const query=rows=>({select(){return this},sort(){return this},session(){return this},lean:async()=>structuredClone(rows)});
  for(const model of [Contract,Customer,Project,Lead,Reservation,Appointment,Party,Ledger,Check,LegalCase]){
    db.set(model,new Map());
    t.mock.method(model,'find',()=>query([...db.get(model).values()]));
    t.mock.method(model,'deleteMany',async q=>{for(const id of q._id.$in)db.get(model).delete(id)});
    t.mock.method(model,'bulkWrite',async ops=>{
      for(const op of ops){
        const row=new model(op.replaceOne.replacement);
        await row.validate();db.get(model).set(row._id,row.toObject());
      }
    });
  }
  t.mock.method(Meta,'findById',()=>({...query(meta),session:async()=>structuredClone(meta)}));
  t.mock.method(Meta,'findOne',q=>query(q.requestId===meta.requestId&&q.updatedBy===meta.updatedBy?meta:null));
  t.mock.method(Meta,'updateOne',async(q,u)=>Object.assign(meta,u.$set));
  t.mock.method(DossierFile,'deleteMany',async()=>({}));
  for(const model of [Activity,ContractEvent])t.mock.method(model,'insertMany',async()=>[]);
  t.mock.method(mongoose,'startSession',async()=>({withTransaction:async fn=>fn(),endSession:async()=>{}}));
  const actor={role:'admin',name:'مدیر آزمایش',username:'operator'};
  const data=priorState();data.customers[0].birth='1370/12/14';
  data.contracts.push(contract('cont0001','unit0001',{type:'lease',doc:{loc:'اصفهان'},sourceFields:{legal_face:'شرق'}}));
  data.contracts[0].inst[0].series='series101';
  data.contracts[0].payPromises=[{id:'prom0001',section:'deposit',amt:4000,date:'1405/02/10',note:'قول',status:'open'}];
  const id='round-trip-001';
  const first=await saveState(actor,0,data,undefined,undefined,id);assert.equal(first.version,1);
  assert.equal((await saveState(actor,0,data,undefined,undefined,id)).version,1);
  const loaded=(await loadState()).data;
  assert.equal(loaded.customers[0].birth,'1370/12/14');assert.equal(loaded.projects[0].units[0].st,'sold');
  const row=loaded.contracts[0];assert.equal(row.inst[0].series,'series101');assert.equal(row.sourceFields.legal_face,'شرق');
  assert.equal(row.payPromises[0].id,'prom0001');assert.equal(row.payPromises[0].amt,4000);
  row.doc.loc='آدرس جدید';row.sourceFields.legal_face='غرب';
  const patch={contracts:{put:[row],remove:[]}};
  await assert.rejects(saveState(actor,0,undefined,undefined,patch),e=>e.status===409);
  await saveState(actor,1,undefined,undefined,patch);
  const edited=(await loadState()).data.contracts[0];
  assert.equal(edited.doc.loc,'آدرس جدید');assert.equal(edited.sourceFields.legal_face,'غرب');
  await saveState(actor,2,undefined,undefined,{contracts:{put:[],remove:['cont0001']}});
  const final=await loadState();assert.equal(final.version,3);assert.equal(final.data.contracts.length,0);
  assert.equal(final.data.projects[0].units[0].st,'free');assert.equal(final.data.customers.length,1);
});
test('invalid Jalali days cannot be posted to installment or lease schedules',()=>{
 const data=priorState();const row=contract('cont0001','unit0001',{type:'lease'});
 data.contracts.push(row);
 row.inst[0].date='1405/07/31';
 assert.throws(()=>validateState(data));
 row.inst[0].date='1405/07/30';row.doc={handDate:'1404/12/30'};
 assert.throws(()=>validateState(data));
 row.doc.handDate='1403/12/30';assert.equal(validateState(data).contracts[0].doc.handDate,'1403/12/30');
});
