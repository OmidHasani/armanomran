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
