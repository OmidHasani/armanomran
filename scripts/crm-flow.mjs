/**
 * Always-on CRM money/ops flow check.
 *
 * Default: isolated MongoDB + CRM server, then cleanup/shutdown.
 * Live: FLOW_BASE=http://127.0.0.1:3000 with ADMIN_USERNAME / ADMIN_PASSWORD.
 *
 * Covers register, edit, cancel, deposit, single payment, batch installment
 * payment, reservation pay/cancel, check collect/status, and frontend helpers
 * that the payment dialog actually calls.
 *
 * Run: npm run test:flow
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
dotenv.config({ path: path.join(root, '.env') });

const LIVE = process.env.FLOW_BASE || '';
const ADMIN_USER = process.env.ADMIN_USERNAME || 'e2eadmin';
const ADMIN_PASS = LIVE ? process.env.ADMIN_PASSWORD : (process.env.FLOW_ADMIN_PASSWORD || 'e2e-admin-pass-123');
const ADMIN_NAME = process.env.ADMIN_NAME || 'مدیر تست جریان';

const steps = [];
const failed = [];
let BASE = LIVE;
let mongod;
let serverProc;
let jar = new Map();

function log(ok, label, detail = '') {
  const line = (ok ? '✓ ' : '✗ ') + label + (detail ? ' — ' + detail : '');
  steps.push(line);
  console[ok ? 'log' : 'error'](line);
  if (!ok) failed.push(line);
}

function assert(cond, label, detail) {
  if (!cond) throw Object.assign(new Error(detail || label), { label });
}

function uid(prefix = 'f') {
  return (prefix + Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^a-z0-9]/gi, '').slice(0, 16);
}

function todayJ(dt = new Date()) {
  const p = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', {
    year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(dt);
  const g = (t) => p.find((x) => x.type === t).value;
  return `${g('year')}/${String(g('month')).padStart(2, '0')}/${String(g('day')).padStart(2, '0')}`;
}

function addMonths(s, k) {
  const [y0, m0, d0] = String(s).split('/').map(Number);
  let y = y0;
  let m = m0 + k;
  y += Math.floor((m - 1) / 12);
  m = ((m - 1) % 12) + 1;
  const dim = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29][m - 1] || 30;
  return `${y}/${String(m).padStart(2, '0')}/${String(Math.min(d0, dim)).padStart(2, '0')}`;
}

function storeCookies(res) {
  const raw = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')] : []);
  for (const line of raw) {
    const [pair] = line.split(';');
    const i = pair.indexOf('=');
    if (i > 0) jar.set(pair.slice(0, i), pair.slice(i + 1));
  }
}

const cookieHeader = () => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');

function asText(payload) {
  if (typeof payload?.raw === 'string') return payload.raw;
  if (Buffer.isBuffer(payload?.buf)) return payload.buf.toString('utf8');
  if (typeof payload === 'string') return payload;
  return '';
}

async function api(method, url, body, { allow = [] } = {}) {
  const hasBody = body !== undefined;
  const res = await fetch(BASE + url, {
    method,
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(jar.size ? { Cookie: cookieHeader() } : {}),
    },
    body: hasBody ? JSON.stringify(body) : undefined,
  });
  storeCookies(res);
  const ct = res.headers.get('content-type') || '';
  let data;
  if (ct.includes('application/json')) data = await res.json().catch(() => null);
  else {
    const buf = Buffer.from(await res.arrayBuffer());
    data = ct.startsWith('text/') || ct.includes('javascript') || !buf.length
      ? { raw: buf.toString('utf8'), buf }
      : { buf, size: buf.length };
  }
  if (!res.ok && !allow.includes(res.status)) {
    throw Object.assign(new Error(`${method} ${url} → ${res.status}: ${data?.message || res.statusText}`), {
      status: res.status, body: data,
    });
  }
  return { status: res.status, data, ok: res.ok };
}

async function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close((err) => (err ? reject(err) : resolve(port)));
    });
    s.on('error', reject);
  });
}

async function waitHealth(base, attempts = 80) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(base + '/api/health');
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('server health timeout');
}

async function bootIsolated() {
  const { MongoMemoryReplSet } = await import('mongodb-memory-server');
  mongod = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  await mongod.waitUntilRunning();
  const uri = mongod.getUri('arman_flow');
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  let bootLog = '';
  serverProc = spawn(process.execPath, [path.join(root, 'server/index.js')], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      MONGODB_URI: uri,
      SESSION_SECRET: 'flow-session-secret-32chars-min',
      COOKIE_SECURE: 'false',
      NODE_ENV: 'test',
      ADMIN_USERNAME: ADMIN_USER,
      ADMIN_PASSWORD: ADMIN_PASS,
      ADMIN_NAME,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  serverProc.stdout.on('data', (c) => { bootLog += c; });
  serverProc.stderr.on('data', (c) => { bootLog += c; });
  try {
    await waitHealth(BASE);
  } catch (err) {
    throw new Error(`${err.message}\n${bootLog.slice(-2000)}`);
  }
}

async function shutdown() {
  if (serverProc) {
    await new Promise((resolve) => {
      const done = () => { clearTimeout(timer); resolve(); };
      const timer = setTimeout(() => {
        try { if (serverProc.exitCode == null) serverProc.kill('SIGKILL'); } catch {}
        done();
      }, 4000);
      serverProc.once('exit', done);
      try { serverProc.kill('SIGTERM'); } catch { done(); }
    });
  }
  const quiet = (err) => {
    if (err?.name === 'MongoNetworkError' || err?.code === 'ECONNRESET') return;
    console.error(err);
  };
  process.once('unhandledRejection', quiet);
  try { if (mongod) await mongod.stop(); } catch {}
  await new Promise((r) => setTimeout(r, 50));
  process.off('unhandledRejection', quiet);
}

function changedState(previous, next) {
  const patch = {};
  for (const [key, value] of Object.entries(next)) {
    if (!Array.isArray(value)) {
      if (JSON.stringify(previous[key]) !== JSON.stringify(value)) patch[key] = value;
      continue;
    }
    const old = new Map((previous[key] || []).map((row) => [row.id, row]));
    const put = value.filter((row) => {
      const prior = old.get(row.id);
      old.delete(row.id);
      return !prior || JSON.stringify(prior) !== JSON.stringify(row);
    });
    if (put.length || old.size) patch[key] = { put, remove: [...old.keys()] };
  }
  return patch;
}

async function saveFull(version, data, requestId = uid('req')) {
  const res = await api('PUT', '/api/state', { version, data, requestId }, { allow: [400, 403, 409, 500] });
  if (!res.ok) throw Object.assign(new Error(`saveFull → ${res.status}: ${res.data?.message || 'error'}`), res);
  return res.data;
}

async function savePatch(version, previous, next, requestId = uid('req')) {
  const patch = changedState(previous, next);
  const res = await api('PUT', '/api/state', { version, patch, requestId }, { allow: [400, 403, 409, 500] });
  if (!res.ok) throw Object.assign(new Error(`savePatch → ${res.status}: ${res.data?.message || 'error'}`), res);
  return res.data;
}

async function getState() {
  const { data } = await api('GET', '/api/state');
  return { version: data.version, data: data.data };
}

async function step(label, fn) {
  try {
    await fn();
    log(true, label);
  } catch (err) {
    log(false, label, err.message);
  }
}

function unpaidInst(id, title, amt, date, kind = '') {
  return {
    id, kind, title, amt, date, paid: false, pdate: '', ref: '',
    lateDays: 0, lateCalc: 0, lateFee: 0, lateNote: '',
    ...(kind ? {} : { year: '1' }),
  };
}

function freeUnit(id, no, total) {
  const area = 100;
  return {
    id, no, floor: '1', kind: 'مسکونی', area,
    ppm: Math.round(total / area), total,
    ppmRaw: Math.round((total * 0.9) / area), totalRaw: Math.round(total * 0.9),
    st: 'free', block: 'A', rooms: 2, face: 'شمالی',
    parking: true, parkingCount: 1, storage: false, storageCount: 0, storageArea: 0,
    handReady: false, handDate: '',
  };
}

function checkFrontendSources(batchText, appText, acctText, dossierText, cddText) {
  assert(batchText.includes('function batchPayEditor'), 'batchPayEditor missing');
  assert(batchText.includes('function splitBatchFees'), 'splitBatchFees missing');
  assert(batchText.includes('sum(weights,n=>n)') || batchText.includes('sum(weights, n => n)'), 'batch fee split still calls sum without mapper');
  assert(!/sum\(weights\)/.test(batchText), 'legacy sum(weights) still present');
  assert(appText.includes('const sum=(a,f)=>'), 'production sum helper missing');
  assert(dossierText.includes('function payEditor'), 'payEditor missing');
  assert(dossierText.includes('function receiptEditor'), 'receiptEditor missing');
  assert(cddText.includes('cddOpenPayEdit'), 'hover payment edit missing');
  assert(acctText.includes('function clearCheck'), 'clearCheck missing');
  assert(acctText.includes('function changeCheckStatus'), 'changeCheckStatus missing');
  assert(cddText.includes('startPayPick'), 'multi-installment pick missing');
  assert(cddText.includes('واریز یکجا هم‌روز'), 'same-day batch button missing');

  const line = appText.split('\n').find((row) => row.startsWith('const sum='));
  const sandbox = {
    isDepositInst: (i) => !!i && i.kind === 'deposit',
  };
  vm.createContext(sandbox);
  vm.runInContext(line.slice(0, line.indexOf(',toast=')) + '; this.sum = sum;', sandbox);
  const start = batchText.indexOf('function allocateBatchAmount');
  const end = batchText.indexOf('function payableInstallments');
  vm.runInContext(batchText.slice(start, end) + '\nthis.splitBatchFees = splitBatchFees;', sandbox);
  const split = sandbox.splitBatchFees([
    { amt: 100, suggestFee: 10 },
    { amt: 200, suggestFee: 30 },
  ], 40);
  assert(split[0].fee + split[1].fee === 40, 'batch fee split total mismatch');
}

async function runLocalFrontendChecks() {
  checkFrontendSources(
    fs.readFileSync(path.join(root, 'public/batch-pay.js'), 'utf8'),
    fs.readFileSync(path.join(root, 'public/app.js'), 'utf8'),
    fs.readFileSync(path.join(root, 'public/acct.js'), 'utf8'),
    fs.readFileSync(path.join(root, 'public/dossier.js'), 'utf8'),
    fs.readFileSync(path.join(root, 'public/cdd.js'), 'utf8'),
  );
}

async function runSuite() {
  const tag = 'flow' + Date.now().toString(36);
  const d = todayJ();
  const ids = {
    bank: uid('bk'), proj: uid('pj'), unitA: uid('ua'), unitB: uid('ub'),
    cust: uid('cu'), cust2: uid('c2'), res: uid('rs'), cont: uid('ct'),
    dep: uid('dp'), i1: uid('i1'), i2: uid('i2'), i3: uid('i3'),
    party: uid('py'), chk: uid('ck'), led: uid('lg'), move: uid('mv'),
  };
  const nid = String(2000000000 + Math.floor(Math.random() * 700000000));
  const nid2 = String(2000000000 + Math.floor(Math.random() * 700000000));
  const phone = '09' + String(100000000 + Math.floor(Math.random() * 899999999));
  const phone2 = '09' + String(100000000 + Math.floor(Math.random() * 899999999));
  const total = 100_000_000;
  const down = 20_000_000;
  const i1Amt = 20_000_000;
  const i2Amt = 25_000_000;
  const i3Amt = 35_000_000;

  await step('local frontend payment helpers', runLocalFrontendChecks);

  await step('health', async () => {
    const { data } = await api('GET', '/api/health');
    assert(data.ok, 'health');
  });

  await step('served payment and check scripts', async () => {
    const batchText = asText((await api('GET', '/batch-pay.js')).data);
    const appText = asText((await api('GET', '/app.js')).data);
    const acctText = asText((await api('GET', '/acct.js')).data);
    const dossierText = asText((await api('GET', '/dossier.js')).data);
    const cddText = asText((await api('GET', '/cdd.js')).data);
    checkFrontendSources(batchText, appText, acctText, dossierText, cddText);
  });

  await step('login', async () => {
    jar = new Map();
    const { data } = await api('POST', '/api/auth/login', { username: ADMIN_USER, password: ADMIN_PASS });
    assert(data.user?.username, 'no user');
  });

  let { version, data } = await getState();
  let snapshot = structuredClone(data);

  await step('register bank, project, customers', async () => {
    const next = structuredClone(data);
    next.cfg = next.cfg || {};
    next.cfg.accounts = [...(next.cfg.accounts || []), {
      id: ids.bank, bank: 'ملت', holder: 'آرمان', iban: 'IR930140040000013010694761',
      card: '6280231545915190', number: '13010694761', branch: 'مرکزی',
    }];
    next.projects.push({
      id: ids.proj, accountId: ids.bank, name: 'پروژه ' + tag, addr: 'تهران', note: 'flow',
      units: [freeUnit(ids.unitA, '201', 80_000_000), freeUnit(ids.unitB, '202', total)],
    });
    next.customers.push({
      id: ids.cust, name: 'مشتری ' + tag, father: 'پدر', nid, bc: '12', phone,
      addr: 'تهران', birth: '1370/01/01', postal: '8140000000', kyc: {}, notes: [],
    });
    next.customers.push({
      id: ids.cust2, name: 'مشتری دوم ' + tag, father: 'پدر', nid: nid2, bc: '13', phone: phone2,
      addr: 'کرج', kyc: {}, notes: [],
    });
    const saved = LIVE ? await savePatch(version, snapshot, next) : await saveFull(version, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.projects.some((p) => p.id === ids.proj), 'project missing');
    assert(data.customers.some((c) => c.id === ids.cust), 'customer missing');
  });

  await step('edit customer', async () => {
    const next = structuredClone(data);
    next.customers.find((c) => c.id === ids.cust).notes = [{ d, t: 'ویرایش تست' }];
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.customers.find((c) => c.id === ids.cust).notes?.[0]?.t === 'ویرایش تست', 'customer edit lost');
  });

  await step('register reservation + payment', async () => {
    const next = structuredClone(data);
    next.reservations.push({
      id: ids.res, no: 'ر-' + tag.slice(-7), cust: ids.cust2, proj: ids.proj, unit: ids.unitA,
      need: 40_000_000, fine: 2_000_000, deadline: addMonths(d, 1), date: d, st: 'active',
      pays: [{
        id: uid('rp'), amt: 10_000_000, date: d, ref: 'RES-' + tag, acct: '123',
        payer: 'مشتری', accountId: ids.bank, tp: false, rel: '', appv: '', s: 'ok',
      }],
      by: ADMIN_NAME, appr: '', log: [],
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitA);
    assert(unit.st === 'res', 'unit not reserved', unit.st);
    assert(data.reservations.find((r) => r.id === ids.res)?.pays?.length === 1, 'reservation payment missing');
  });

  await step('cancel reservation frees unit', async () => {
    const next = structuredClone(data);
    next.reservations = next.reservations.filter((r) => r.id !== ids.res);
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitA);
    assert(unit.st === 'free', 'unit not freed after cancel', unit.st);
  });

  await step('register contract with deposit and installments', async () => {
    const next = structuredClone(data);
    next.contracts.push({
      id: ids.cont, no: 'ق-' + tag.slice(-8), type: 'invest', cust: ids.cust, proj: ids.proj,
      unit: ids.unitB, accountId: ids.bank, date: d, total, baseTotal: total, dur: '12',
      note: 'flow contract', autoMode: 'off', owners: [{ customer: ids.cust, share: 6000 }],
      inst: [
        unpaidInst(ids.dep, 'پیش‌پرداخت', down, d, 'deposit'),
        unpaidInst(ids.i1, 'قسط ۱', i1Amt, addMonths(d, 1)),
        unpaidInst(ids.i2, 'قسط ۲', i2Amt, addMonths(d, 2)),
        unpaidInst(ids.i3, 'قسط ۳', i3Amt, addMonths(d, 3)),
      ],
      movements: [], fac: [],
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitB);
    assert(data.contracts.some((c) => c.id === ids.cont), 'contract missing');
    assert(unit.st === 'sold', 'unit not sold', unit.st);
  });

  await step('edit contract note', async () => {
    const next = structuredClone(data);
    next.contracts.find((c) => c.id === ids.cont).note = 'ویرایش قرارداد ' + tag;
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.contracts.find((c) => c.id === ids.cont).note.includes('ویرایش'), 'contract edit lost');
  });

  await step('deposit payment', async () => {
    const next = structuredClone(data);
    const inst = next.contracts.find((c) => c.id === ids.cont).inst.find((i) => i.id === ids.dep);
    inst.parts = [{
      id: uid('pd'), amt: down, date: d, ref: 'DEP-' + tag,
      owner: ids.cust, name: 'مشتری', fee: 0, note: 'پیش‌پرداخت', accountId: ids.bank,
    }];
    inst.paid = true; inst.pdate = d; inst.ref = 'DEP-' + tag;
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.contracts.find((c) => c.id === ids.cont).inst.find((i) => i.id === ids.dep).paid, 'deposit not paid');
  });

  await step('single installment payment', async () => {
    const next = structuredClone(data);
    const inst = next.contracts.find((c) => c.id === ids.cont).inst.find((i) => i.id === ids.i1);
    inst.parts = [{
      id: uid('p1'), amt: i1Amt, date: d, ref: 'PAY-' + tag,
      owner: ids.cust, name: 'مشتری', fee: 0, note: 'تک قسط', accountId: ids.bank,
      by: ADMIN_NAME, time: '10:15',
    }];
    inst.paid = true; inst.pdate = d; inst.ref = 'PAY-' + tag;
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.contracts.find((c) => c.id === ids.cont).inst.find((i) => i.id === ids.i1).paid, 'single payment missing');
  });

  await step('edit single payment amount note', async () => {
    const next = structuredClone(data);
    const inst = next.contracts.find((c) => c.id === ids.cont).inst.find((i) => i.id === ids.i1);
    inst.parts[0].note = 'ویرایش واریز';
    inst.parts[0].editedBy = ADMIN_NAME;
    inst.parts[0].editedAt = d;
    inst.parts[0].editedTime = '11:40';
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const edited = data.contracts.find((c) => c.id === ids.cont).inst.find((i) => i.id === ids.i1).parts[0];
    assert(edited.note === 'ویرایش واریز', 'payment edit lost');
    assert(edited.by === ADMIN_NAME, 'payment recorder stamp lost');
    assert(edited.editedBy === ADMIN_NAME, 'payment editor stamp lost');
    const { data: hist } = await api('GET', '/api/contract-history/' + ids.cont);
    const lines = (hist || []).flatMap((row) => row.changes || []);
    assert(lines.some((line) => /ویرایش واریز/.test(line) && /توضیح/.test(line)), 'payment edit history missing field diff', JSON.stringify(lines.slice(0, 8)));
    assert((hist || []).some((row) => row.actor), 'payment edit history missing actor');
  });

  await step('batch payment across two installments', async () => {
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    const batch = uid('bt');
    const ref = 'BATCH-' + tag;
    const totalBatch = i2Amt + i3Amt;
    for (const [id, amt] of [[ids.i2, i2Amt], [ids.i3, i3Amt]]) {
      const inst = c.inst.find((i) => i.id === id);
      inst.parts = [{
        id: uid('bp'), amt, date: d, ref, owner: ids.cust, name: 'مشتری',
        fee: id === ids.i2 ? 10_000 : 30_000, note: 'واریز یکجا', accountId: ids.bank,
        batch, batchTotal: totalBatch,
      }];
      inst.paid = true; inst.pdate = d; inst.ref = ref;
    }
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.contracts.find((x) => x.id === ids.cont);
    const p2 = got.inst.find((i) => i.id === ids.i2).parts[0];
    const p3 = got.inst.find((i) => i.id === ids.i3).parts[0];
    assert(p2.batch && p2.batch === p3.batch, 'batch id missing');
    assert(p2.batchTotal === totalBatch && p3.batchTotal === totalBatch, 'batch total mismatch');
    assert(got.inst.find((i) => i.id === ids.i2).paid && got.inst.find((i) => i.id === ids.i3).paid, 'batch installments unpaid');
  });

  await step('edit batch payment note', async () => {
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    for (const id of [ids.i2, ids.i3]) c.inst.find((i) => i.id === id).parts[0].note = 'ویرایش یکجا';
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.contracts.find((x) => x.id === ids.cont);
    assert(got.inst.find((i) => i.id === ids.i2).parts[0].note === 'ویرایش یکجا', 'batch edit lost');
  });

  await step('cancel batch payment', async () => {
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    for (const id of [ids.i2, ids.i3]) {
      const inst = c.inst.find((i) => i.id === id);
      delete inst.parts; inst.paid = false; inst.pdate = ''; inst.ref = '';
    }
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.contracts.find((x) => x.id === ids.cont);
    assert(!got.inst.find((i) => i.id === ids.i2).paid && !(got.inst.find((i) => i.id === ids.i2).parts || []).length, 'batch cancel failed');
  });

  await step('re-record batch then cancel single payment', async () => {
    let next = structuredClone(data);
    let c = next.contracts.find((x) => x.id === ids.cont);
    const batch = uid('b2');
    const ref = 'BATCH2-' + tag;
    const totalBatch = i2Amt + i3Amt;
    for (const [id, amt] of [[ids.i2, i2Amt], [ids.i3, i3Amt]]) {
      const inst = c.inst.find((i) => i.id === id);
      inst.parts = [{
        id: uid('bq'), amt, date: d, ref, owner: ids.cust, name: 'مشتری',
        fee: 0, note: 'یکجا دوباره', accountId: ids.bank, batch, batchTotal: totalBatch,
      }];
      inst.paid = true; inst.pdate = d; inst.ref = ref;
    }
    let saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);

    next = structuredClone(data);
    c = next.contracts.find((x) => x.id === ids.cont);
    const inst = c.inst.find((i) => i.id === ids.i1);
    delete inst.parts; inst.paid = false; inst.pdate = ''; inst.ref = '';
    saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(!data.contracts.find((x) => x.id === ids.cont).inst.find((i) => i.id === ids.i1).paid, 'single payment cancel failed');
  });

  await step('general deposit movement', async () => {
    const next = structuredClone(data);
    next.contracts.find((c) => c.id === ids.cont).movements = [{
      id: ids.move, type: 'in', amt: 1_000_000, date: d, ref: 'MOV-' + tag,
      note: 'واریز عمومی تست', accountId: ids.bank,
    }];
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.contracts.find((c) => c.id === ids.cont).movements?.some((m) => m.id === ids.move), 'movement missing');
  });

  await step('register accounting check', async () => {
    const next = structuredClone(data);
    next.parties.push({
      id: ids.party, name: 'مشتری ' + tag, kind: 'cust', title: '', phone, nid, custId: ids.cust, note: 'flow',
    });
    next.checks.push({
      id: ids.chk, accountId: ids.bank, type: 'in', party: ids.party, amt: 15_000_000,
      checkDate: d, dueDate: addMonths(d, 1), regDate: d, bank: 'ملت', branch: 'مرکزی',
      sayad: '1234567890123456', serial: '8899', accountNo: '111', holder: 'مشتری',
      status: 'pending', desc: 'چک تست جریان', note: '', by: ADMIN_NAME, ledgerId: '',
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.checks.some((c) => c.id === ids.chk && c.status === 'pending'), 'check missing');
  });

  await step('edit check', async () => {
    const next = structuredClone(data);
    next.checks.find((c) => c.id === ids.chk).note = 'ویرایش چک';
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.checks.find((c) => c.id === ids.chk).note === 'ویرایش چک', 'check edit lost');
  });

  await step('collect check into ledger', async () => {
    const next = structuredClone(data);
    const ch = next.checks.find((c) => c.id === ids.chk);
    ch.status = 'cleared';
    ch.ledgerId = ids.led;
    next.ledger.push({
      id: ids.led, accountId: ids.bank, party: ids.party, date: d, type: 'in', amt: ch.amt,
      desc: 'چک وصول‌شده تست', ref: ch.sayad, by: ADMIN_NAME, source: 'check', checkId: ch.id,
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.checks.find((c) => c.id === ids.chk).status === 'cleared', 'check not cleared');
    assert(data.ledger.some((r) => r.checkId === ids.chk && r.source === 'check'), 'check ledger missing');
  });

  await step('change collected check to bounced', async () => {
    const next = structuredClone(data);
    const ch = next.checks.find((c) => c.id === ids.chk);
    ch.status = 'bounced';
    ch.ledgerId = '';
    next.ledger = next.ledger.filter((r) => r.checkId !== ids.chk);
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.checks.find((c) => c.id === ids.chk).status === 'bounced', 'check bounce lost');
    assert(!data.ledger.some((r) => r.checkId === ids.chk), 'bounced check still in ledger');
  });

  await step('cancel check', async () => {
    const next = structuredClone(data);
    next.checks.find((c) => c.id === ids.chk).status = 'cancelled';
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.checks.find((c) => c.id === ids.chk).status === 'cancelled', 'check cancel lost');
  });

  await step('cleanup test records', async () => {
    const next = structuredClone(data);
    next.ledger = next.ledger.filter((r) => r.party !== ids.party && r.checkId !== ids.chk && r.id !== ids.led);
    next.checks = next.checks.filter((c) => c.id !== ids.chk);
    next.parties = next.parties.filter((p) => p.id !== ids.party);
    next.contracts = next.contracts.filter((c) => c.id !== ids.cont);
    next.reservations = next.reservations.filter((r) => r.id !== ids.res);
    next.customers = next.customers.filter((c) => c.id !== ids.cust && c.id !== ids.cust2);
    next.projects = next.projects.filter((p) => p.id !== ids.proj);
    next.cfg.accounts = (next.cfg.accounts || []).filter((a) => a.id !== ids.bank);
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(!data.contracts.some((c) => c.id === ids.cont), 'contract remains');
    assert(!data.checks.some((c) => c.id === ids.chk), 'check remains');
    assert(!data.customers.some((c) => c.id === ids.cust), 'customer remains');
  });

  await step('logout', async () => {
    await api('POST', '/api/auth/logout');
    const { status } = await api('GET', '/api/state', undefined, { allow: [401] });
    assert(status === 401, 'still authenticated');
  });
}

async function main() {
  console.log('CRM flow suite starting…');
  const isolated = !LIVE;
  try {
    if (isolated) {
      console.log('Booting isolated MongoMemoryServer + CRM…');
      await bootIsolated();
      console.log('Server ready at', BASE);
    } else {
      if (!ADMIN_PASS) throw new Error('ADMIN_PASSWORD required for live mode');
      BASE = LIVE.replace(/\/$/, '');
      console.log('Using live server', BASE);
      await waitHealth(BASE, 20);
    }
    await runSuite();
  } catch (err) {
    console.error('\nFLOW FAILED (hard stop)');
    console.error(err.stack || err.message);
    process.exitCode = 1;
  } finally {
    if (isolated) await shutdown();
  }
  const passed = steps.filter((s) => s.startsWith('✓')).length;
  console.log('\n—— summary ——');
  console.log('passed:', passed);
  console.log('failed:', failed.length);
  if (failed.length) failed.forEach((f) => console.error(f));
  if (!failed.length && !process.exitCode) console.log('\nFLOW OK —', passed, 'steps');
  process.exit(process.exitCode || (failed.length ? 1 : 0));
}

main();
