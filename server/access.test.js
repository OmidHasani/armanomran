import assert from 'node:assert/strict';
import test from 'node:test';
import { canAct, resolveDashKind } from './perms.js';
import { mergeState, scopedState } from './state-access.js';

function crm() {
  return {
    projects: [{
      id: 'p1', name: 'برج', addr: '', units: [{
        id: 'u1', no: '1', area: 80, st: 'free', floor: '1', block: '', kind: 'مسکونی',
        total: 500, ppm: 10, totalRaw: 400, ppmRaw: 8,
      }],
    }],
    customers: [{ id: 'c1', name: 'علی', phone: '09120000000', nid: '0013542419' }],
    contracts: [{
      id: 'k1', no: 'ق-1', type: 'invest', cust: 'c1', proj: 'p1', unit: 'u1',
      date: '1404/01/01', total: 1000,
      inst: [{ id: 'i1', title: 'قسط', amt: 1000, date: '1404/02/01', paid: false, pdate: '', ref: '', parts: [] }],
    }],
    reservations: [],
    leads: [{ id: 'l1', name: 'سرنخ', stage: 1 }],
    parties: [],
    ledger: [{ id: 'g1', amt: 10 }],
    checks: [],
    cfg: { accounts: [{ id: 'a', holder: 'بانک' }], drafts: [{ id: 'd' }], fine: 1, days: 20 },
  };
}

const legal = { role: 'legal', perms: ['dash', 'cust', 'cont', 'legal', 'inbox'], dashKind: '', $locals: { unitPerms: [] } };
const clerk = { role: 'staff', perms: ['dash', 'cust', 'cont', 'cont_add', 'cont_edit'], dashKind: 'contracts', $locals: { unitPerms: [] } };
const payer = { role: 'staff', perms: ['cont', 'pay_add'], dashKind: 'manage', $locals: { unitPerms: [] } };

function submit(user, mutate) {
  const prior = crm();
  const body = structuredClone(scopedState(user, prior));
  mutate(body);
  return { prior, body };
}

test('legal desk resolves from role and can be overridden', () => {
  assert.equal(resolveDashKind(legal), 'legal');
  assert.equal(resolveDashKind({ ...legal, dashKind: 'manage' }), 'manage');
  assert.equal(resolveDashKind({ role: 'staff', perms: ['dash'], dashKind: '', $locals: { dashKind: 'contracts' } }), 'contracts');
  assert.equal(canAct(legal, 'pay_add'), false);
  assert.equal(canAct(legal, 'cont_edit'), false);
  assert.equal(canAct({ role: 'staff', perms: ['cont', 'write'] }, 'pay_add'), true);
  assert.equal(canAct(clerk, 'cont_add'), true);
  assert.equal(canAct(clerk, 'pay_add'), false);
});

test('legal state hides sales inventory, revenue sources and bank accounts', () => {
  const view = scopedState(legal, crm());
  assert.equal(view.contracts.length, 1);
  assert.equal(view.projects[0].units[0].total, undefined);
  assert.equal(view.projects[0].units[0].st, undefined);
  assert.equal(view.projects[0].units[0].no, '1');
  assert.deepEqual(view.reservations, []);
  assert.deepEqual(view.leads, []);
  assert.deepEqual(view.ledger, []);
  assert.deepEqual(view.cfg.accounts, []);
  assert.deepEqual(view.cfg.drafts, []);
});

test('legal user cannot change a contract or mark a payment', () => {
  const edited = submit(legal, (body) => { body.contracts[0].total = 5; });
  assert.throws(() => mergeState(legal, edited.body, edited.prior), /ویرایش قرارداد/);
  const paid = submit(legal, (body) => { body.contracts[0].inst[0].paid = true; });
  const kept = mergeState(legal, paid.body, paid.prior);
  assert.equal(kept.contracts[0].inst[0].paid, false);
  assert.equal(kept.leads.length, 1);
});

test('contract desk can edit terms but not record a payment', () => {
  const edited = submit(clerk, (body) => { body.contracts[0].total = 2500; });
  const saved = mergeState(clerk, edited.body, edited.prior);
  assert.equal(saved.contracts[0].total, 2500);
  const paid = submit(clerk, (body) => {
    body.contracts[0].inst[0].paid = true;
    body.contracts[0].inst[0].parts = [{ amt: 1000, ref: '1' }];
  });
  assert.throws(() => mergeState(clerk, paid.body, paid.prior), /پرداخت/);
  const created = submit(clerk, (body) => {
    body.contracts.push({
      id: 'k2', no: 'ق-2', type: 'invest', cust: 'c1', proj: 'p1', unit: 'u1', date: '1404/03/01', total: 800,
      inst: [{ id: 'i2', title: 'پیش', amt: 800, date: '1404/03/01', paid: true, parts: [{ amt: 800 }], pdate: '1404/03/01', ref: '9' }],
    });
  });
  const next = mergeState(clerk, created.body, created.prior);
  const added = next.contracts.find((c) => c.id === 'k2');
  assert.equal(added.inst[0].paid, false);
  assert.deepEqual(added.inst[0].parts, []);
  assert.equal(next.projects[0].units[0].total, 500);
});

test('payment staff can record and collect a promise without editing contract terms', () => {
  const created = submit(payer, (body) => {
    body.contracts[0].payPromises = [{ id: 'prom001', section: 'installment', amt: 200, date: '1404/02/10', note: 'قول', instId: 'i1', status: 'open' }];
  });
  const saved = mergeState(payer, created.body, created.prior);
  assert.equal(saved.contracts[0].payPromises[0].amt, 200);
  assert.equal(saved.contracts[0].total, 1000);
  const collected = structuredClone(scopedState(payer, saved));
  collected.contracts[0].inst[0].parts = [{ id: 'part001', amt: 200, ref: '77' }];
  collected.contracts[0].payPromises[0].status = 'collected';
  collected.contracts[0].payPromises[0].receiptId = 'part001';
  const next = mergeState(payer, collected, saved);
  assert.equal(next.contracts[0].payPromises[0].receiptId, 'part001');
});

test('contract desk can add an unpaid promise but cannot mark it collected', () => {
  const created = submit(clerk, (body) => {
    body.contracts[0].payPromises = [{ id: 'prom002', section: 'deposit', amt: 300, date: '1404/02/12', note: '', status: 'collected', receiptId: 'part009' }];
  });
  assert.throws(() => mergeState(clerk, created.body, created.prior), /پرداخت/);
  const open = submit(clerk, (body) => {
    body.contracts[0].payPromises = [{ id: 'prom003', section: 'cash', amt: 150, date: '1404/03/01', note: '', status: 'open' }];
  });
  const saved = mergeState(clerk, open.body, open.prior);
  assert.equal(saved.contracts[0].payPromises[0].status, 'open');
  assert.equal(saved.contracts[0].payPromises[0].receiptId, '');
});

test('payment permission appends a receipt without changing the contract amount', () => {
  const bumped = submit(payer, (body) => { body.contracts[0].total = 9; });
  assert.throws(() => mergeState(payer, bumped.body, bumped.prior), /ویرایش قرارداد/);
  const paid = submit(payer, (body) => { body.contracts[0].inst[0].parts = [{ amt: 400, ref: '22' }]; });
  const saved = mergeState(payer, paid.body, paid.prior);
  assert.equal(saved.contracts[0].total, 1000);
  assert.equal(saved.contracts[0].inst[0].parts.length, 1);
  const again = structuredClone(scopedState(payer, saved));
  again.contracts[0].inst[0].parts = [{ amt: 400, ref: '22' }, { amt: 100, ref: '23' }];
  const more = mergeState(payer, again, saved);
  assert.equal(more.contracts[0].inst[0].parts[0].ref, '22');
  const altered = structuredClone(scopedState(payer, saved));
  altered.contracts[0].inst[0].parts = [{ amt: 1, ref: '22' }];
  assert.throws(() => mergeState(payer, altered, saved), /ویرایش واریز/);
});

test('shared inbox and sender notices have independent read receipts for each event',async()=>{
  const {personalNotices}=await import('./workcases.js');
  const c={id:'case',currentUnitId:'unit',referredById:'sender',timeline:[
    {type:'follow',id:'second',byId:'agent'},
    {type:'follow',id:'first',byId:'agent'},
    {type:'create',id:'initial',byId:'sender'}]};
  const sender={_id:'sender',unitIds:[]},agent={_id:'agent',unitIds:['unit']};
  assert.deepEqual(personalNotices(c,sender,['sender:response-first']).map(x=>x.key),['response-second']);
  assert.deepEqual(personalNotices(c,agent,['sender:incoming-initial']).map(x=>x.key),['incoming-initial']);
  assert.deepEqual(personalNotices(c,agent,['agent:incoming-initial']),[]);
});

test('a payment operator can append a backdated receipt with another bank and cannot change the prior one',()=>{
  const {body,prior}=submit(payer,()=>{});
  const first={id:'receipt01',amt:400,ref:'11',date:'1405/02/10',accountId:'bank001'};
  const next={id:'receipt02',amt:200,ref:'12',date:'1405/02/01',accountId:'bank002'};
  Object.assign(prior.contracts[0].inst[0],{parts:[first],ref:first.ref,pdate:first.date});
  Object.assign(body.contracts[0].inst[0],{parts:[next,{...first}],ref:first.ref,pdate:first.date});
  assert.equal(mergeState(payer,body,prior).contracts[0].inst[0].parts.length,2);
  body.contracts[0].inst[0].parts[1].accountId='bank002';
  assert.throws(()=>mergeState(payer,body,prior),/ویرایش واریز/);
});

test('payment-only staff may append a general movement without altering an earlier one',()=>{
  const {body,prior}=submit(payer,()=>{});
  prior.contracts[0].movements=[{id:'pay1',amt:3}];
  body.contracts[0].movements=[{id:'pay1',amt:3},{id:'pay2',amt:5}];
  assert.equal(mergeState(payer,body,prior).contracts[0].movements.length,2);
  body.contracts[0].movements[0].amt++;
  assert.throws(()=>mergeState(payer,body,prior),/تراکنش/);
});

test('personal popups distinguish case participants from shared-inbox readers',async()=>{
  const {personalNotices}=await import('./workcases.js');
  const {referralParticipant}= (await import('./workspace-policy.cjs')).default;
  const c={id:'c',currentUnitId:'team',referredById:'sender',timeline:[{type:'follow',id:'f',byId:'writer'},{type:'create',id:'r',byId:'sender'}]};
  const reader={_id:'reader',role:'admin',unitIds:['team']};
  assert.equal(personalNotices(c,reader)[0].popup,false);
  for(const id of ['sender','writer'])assert.equal(referralParticipant(c,id,[]),true);
  assert.equal(referralParticipant(c,'reader',['team']),false);
  assert.equal(personalNotices({...c,assignedTo:'reader'},reader)[0].popup,true);
  assert.equal(referralParticipant({...c,audience:['reader']},'reader',['team']),true);
  assert.equal(referralParticipant({...c,audience:['reader']},'reader',[]),false);
});

test('personal operation limits survive inherited full editing and apply to state writes',()=>{
  const user={role:'staff',perms:['lead'],blocked:['lead_stage','lead_remove'], $locals:{unitPerms:['write']}};
  const {body,prior}=submit(user,()=>{});
  body.leads[0].name='نام تازه';
  assert.equal(mergeState(user,body,prior).leads[0].name,'نام تازه');
  body.leads[0].stage++;
  assert.throws(()=>mergeState(user,body,prior),{status:403});
  body.leads=[];
  assert.throws(()=>mergeState(user,body,prior),{status:403});
});

test('sales desk follows the user selection and unit defaults',()=>{
  assert.equal(resolveDashKind({...clerk,dashKind:'sales'}),'sales');
  assert.equal(resolveDashKind({...clerk,dashKind:'',$locals:{dashKind:'sales'}}),'sales');
});

import policy from './workspace-policy.cjs';
import {publicUser,hasPerm} from './perms.js';
import {canAccessCase,removeLinkedCases,stampCaseAccess} from './workcases.js';
import {LegalCase,Contract} from './models.js';
import {contractDoc} from './persist.js';
import {validateChecks} from './payment-checks.js';
import {AppError} from './validate.js';
for(const [module,action,collection] of [['cust','cust_write','customers'],['proj','proj_write','projects'],['lead','lead_write','leads'],['cont','cont_edit','contracts'],['res','res_write','reservations']]){
  test('explicit deny wins against direct + inherited rights: '+module,()=>{
    const user={role:'staff',perms:['dash','rep',action],blocked:[module],$locals:{unitPerms:[module,'write','admin']}};
    const effective=policy.effectiveAccess(publicUser(user));
    assert.equal(hasPerm(user,'admin'),false);
    assert.equal(effective.visible(module),false);
    assert.equal(effective.action(action),false);
    assert.equal(canAct(user,action),false);
    const prior=crm();prior.reservations=[{id:'r',pays:[]}];
    const view=scopedState(user,prior);
    assert.deepEqual(view[collection],[]);
    view[collection]=prior[collection];
    assert.throws(()=>mergeState(user,view,prior),e=>e.status===403);
  });
}
test('payment scope is confined to its authorized module',()=>{
  const prior=crm();prior.reservations=[{id:'res100',pays:[{id:'receipt',amt:100}]}];
  assert.deepEqual(scopedState(payer,prior).reservations,[]);
  const resOnly={role:'staff',perms:['res','pay_add']};
  assert.deepEqual(scopedState(resOnly,prior).contracts,[]);
  assert.equal(canAct({role:'staff',perms:['pay_add']},'pay_add'),false);
  assert.deepEqual(mergeState(payer,scopedState(payer,prior),prior).reservations,prior.reservations);
});
test('reservation write cannot create, alter, remove or indirectly delete receipts',()=>{
  const user={role:'staff',perms:['res','res_write']};
  const prior=crm();prior.reservations=[{id:'r1',pays:[{id:'p1',amt:30}]}];
  for(const change of [r=>r[0].pays.push({id:'p2',amt:20}),r=>r[0].pays[0].amt++,r=>r[0].pays.pop(),r=>r.pop()]){
    const body=structuredClone(scopedState(user,prior));change(body.reservations);
    assert.throws(()=>mergeState(user,body,prior),e=>e.status===403);
  }
});
test('side expenses are persisted for cashiers and protected from contract-only edits',()=>{
  const {prior,body}=submit(payer,b=>b.contracts[0].sideCosts=[{id:'cost',amt:12}]);
  assert.equal(mergeState(payer,body,prior).contracts[0].sideCosts[0].amt,12);
  assert.throws(()=>mergeState(clerk,body,prior),e=>e.status===403);
});
test('cannot reuse a bank cheque for a side expense and a movement',()=>{
  const data=crm();data.checks=[{id:'cc',party:'p',amt:25,type:'in'}];data.parties=[{id:'p',custId:'c1'}];
  data.contracts[0].sideCosts=[{amt:25,paymentCheck:'cc'}];validateChecks(data,AppError);
  data.contracts[0].movements=[{amt:25,paymentCheck:'cc',type:'in'}];
  assert.throws(()=>validateChecks(data,AppError),/قبلاً/);
});
test('explicit inbox denial excludes direct assignments and unit leads',()=>{
  const user={_id:'user1',perms:['inbox_all','inbox'],role:'staff',blocked:['inbox'],unitIds:['sales'],$locals:{headOfUnitIds:['sales']}};
  assert.equal(canAccessCase(user,{assignedTo:'user1',currentUnitId:'sales'}),false);
});
test('linked referrals require permission and use the same transaction',async t=>{
  const session={}, cases=[{_id:'case1',assignedTo:'u'}];
  t.mock.method(LegalCase,'find',()=>({session(s){assert.equal(s,session);return {lean:async()=>cases}}}));
  const del=t.mock.method(LegalCase,'deleteMany',async(q,opt)=>{assert.equal(opt.session,session);assert.deepEqual(q._id.$in,['case1'])});
  await assert.rejects(removeLinkedCases('contracts',['k1'],{_id:'u',role:'staff',perms:['write']},session),e=>e.status===403);
  assert.equal(del.mock.callCount(),0);
  assert.deepEqual(await removeLinkedCases('contracts',['k1'],{role:'admin'},session),['case1']);
  assert.equal(del.mock.callCount(),1);
});
test('contract serializer and Mongoose schema preserve installment series, document and side charges',async()=>{
  const c=crm().contracts[0];c.inst[0].series='series100';c.inst[0].year='1';
  c.sourceFields={legal_face:'شمال'};c.doc={addr:'اصفهان',qarzPays:[{date:'1404/02/14',amt:50}]};c.sideCosts=[{id:'cost',amt:20}];
  c.payPromises=[{id:'prom0001',section:'installment',amt:4000,date:'1405/02/10',note:'قول',status:'open'}];
  const model=new Contract(contractDoc(c));await model.validate();
  const copy=model.toObject();assert.equal(copy.inst[0].series,'series100');assert.deepEqual(copy.sourceFields,c.sourceFields);
  assert.deepEqual(copy.sideCosts,c.sideCosts);assert.deepEqual(copy.payPromises,c.payPromises);assert.equal(copy.doc.qarzPays[0].amt,50);
});
test('multi-destination referrals are visible to every addressed unit or person',()=>{
  const shared={
    referredById:'sender',
    currentUnitId:'sales',
    currentUnitName:'فروش، حقوقی',
    destinations:[
      {unitId:'sales',unitName:'فروش',assignedTo:'',assignedName:''},
      {unitId:'legal',unitName:'حقوقی',assignedTo:'lawyer',assignedName:'وکیل'},
    ],
  };
  const sales={_id:'clerk',role:'staff',perms:['inbox'],unitIds:['sales']};
  const legalPerson={_id:'lawyer',role:'staff',perms:['inbox'],unitIds:['legal']};
  const legalOther={_id:'other',role:'staff',perms:['inbox'],unitIds:['legal']};
  const outsider={_id:'acct',role:'staff',perms:['inbox'],unitIds:['acct']};
  assert.equal(canAccessCase(sales,shared),true);
  assert.equal(canAccessCase(legalPerson,shared),true);
  assert.equal(canAccessCase(legalOther,shared),false);
  assert.equal(canAccessCase(outsider,shared),false);
  assert.equal(canAccessCase({_id:'sender',role:'staff',perms:['inbox'],unitIds:[]},shared),true);
  const handed={
    referredById:'sender',
    currentUnitId:'legal',
    assignedTo:'lawyer',
    destinations:[{unitId:'legal',unitName:'حقوقی',assignedTo:'lawyer',assignedName:'وکیل'}],
    timeline:[
      {type:'create',byId:'sender',toUserId:'clerk',toUnitId:'sales'},
      {type:'follow',byId:'clerk'},
      {type:'transfer',byId:'clerk',fromUserId:'clerk',toUserId:'lawyer',toUnitId:'legal'},
    ],
  };
  stampCaseAccess(handed);
  assert.equal(canAccessCase({_id:'clerk',role:'staff',perms:['inbox'],unitIds:['sales']},handed),true);
  assert.equal(canAccessCase({_id:'lawyer',role:'staff',perms:['inbox'],unitIds:['legal']},handed),true);
  assert.equal(canAccessCase({_id:'sender',role:'staff',perms:['inbox'],unitIds:[]},handed),true);
  assert.equal(canAccessCase({_id:'outsider',role:'staff',perms:['inbox'],unitIds:['acct']},handed),false);
  assert.ok(handed.accessUserIds.includes('clerk'));
  assert.ok(handed.accessUserIds.includes('lawyer'));
  assert.ok(handed.accessUserIds.includes('sender'));
  assert.equal(handed.accessUnitIds.includes('legal'),false);
  const {referralParticipant}=policy;
  assert.equal(referralParticipant(shared,'lawyer',['legal']),true);
  assert.equal(referralParticipant(shared,'clerk',['sales']),false);
  assert.equal(referralParticipant({...shared,destinations:[shared.destinations[0],{...shared.destinations[1],assignedTo:'',audience:['other']}]},'other',['legal']),true);
});
test('read-only accounting permits viewing and rejects changes in all four areas',()=>{
 const user={role:'staff',perms:['acct','write'],blocked:Object.keys(policy.operationGroups['حسابداری'])};
 const prior=crm();const view=scopedState(user,prior);assert.equal(view.ledger.length,1);
 for(const key of ['parties','ledger','checks','accounts']){
  const body=structuredClone(view);(key==='accounts'?body.cfg.accounts:body[key]).push({id:'extra001'});
  assert.throws(()=>mergeState(user,body,prior),e=>e.status===403);
 }
});
