/**
 * Comprehensive end-to-end suite for Arman CRM.
 *
 * Modes:
 *   1) Auto: starts ephemeral MongoDB + CRM server, runs suite, shuts down.
 *   2) Against a live server: set E2E_BASE / SMOKE_BASE and ADMIN_* in .env.
 *
 * Covers auth, CRUD, contracts/installments/cash remainder, payments,
 * accounting/checks, referrals, optimistic locking, idempotent saves, cleanup.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
dotenv.config({ path: path.join(root, '.env') });

const LIVE = process.env.E2E_BASE || process.env.SMOKE_BASE || '';
const ADMIN_USER = process.env.ADMIN_USERNAME || 'e2eadmin';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'e2e-admin-pass-123';
const ADMIN_NAME = process.env.ADMIN_NAME || 'مدیر تست E2E';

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

function uid(prefix = 'e') {
  return (prefix + Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^a-z0-9]/gi, '').slice(0, 16);
}

function todayJ(dt = new Date()) {
  const p = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(dt);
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

async function api(method, url, body, { allow = [] } = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(jar.size ? { Cookie: cookieHeader() } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  storeCookies(res);
  const text = await res.text();
  let data;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok && !allow.includes(res.status)) {
    throw Object.assign(new Error(`${method} ${url} → ${res.status}: ${data?.message || res.statusText}`), {
      status: res.status,
      body: data,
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

async function waitHealth(base, attempts = 60) {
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
  // Transactions in persist.js need a replica set.
  const { MongoMemoryReplSet } = await import('mongodb-memory-server');
  mongod = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  await mongod.waitUntilRunning();
  const uri = mongod.getUri('arman_e2e');
  const port = await freePort();
  BASE = `http://127.0.0.1:${port}`;
  let bootLog = '';
  const env = {
    ...process.env,
    PORT: String(port),
    HOST: '127.0.0.1',
    MONGODB_URI: uri,
    SESSION_SECRET: 'e2e-session-secret-32chars-min',
    COOKIE_SECURE: 'false',
    NODE_ENV: 'test',
    ADMIN_USERNAME: ADMIN_USER,
    ADMIN_PASSWORD: ADMIN_PASS,
    ADMIN_NAME,
  };
  serverProc = spawn(process.execPath, [path.join(root, 'server/index.js')], {
    cwd: root,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  serverProc.stdout.on('data', (c) => { bootLog += c; });
  serverProc.stderr.on('data', (c) => { bootLog += c; });
  try {
    await waitHealth(BASE);
  } catch (err) {
    throw new Error(`${err.message}\n${bootLog.slice(-2000)}`);
  }
  return { port, uri, bootLog };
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
  try { if (mongod) await mongod.stop(); } catch {}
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
    throw err;
  }
}

async function runSuite() {
  const tag = 'e2e' + Date.now().toString(36);
  const d = todayJ();
  const ids = {
    bank: uid('bk'),
    proj: uid('pj'),
    unitA: uid('ua'),
    unitB: uid('ub'),
    cust: uid('cu'),
    cust2: uid('c2'),
    lead: uid('ld'),
    res: uid('rs'),
    cont: uid('ct'),
    dep: uid('dp'),
    i1: uid('i1'),
    i2: uid('i2'),
    i3: uid('i3'),
    lump: uid('lp'),
    part: uid('pt'),
    party: uid('py'),
    led: uid('lg'),
    chk: uid('ck'),
    move: uid('mv'),
  };
  const nid = String(2000000000 + Math.floor(Math.random() * 700000000));
  const nid2 = String(2000000000 + Math.floor(Math.random() * 700000000));
  const phone = '09' + String(100000000 + Math.floor(Math.random() * 899999999));
  const phone2 = '09' + String(100000000 + Math.floor(Math.random() * 899999999));
  const total = 120_000_000;
  const down = 20_000_000;
  const cash = 30_000_000;
  const instEach = 35_000_000;
  const instLast = total - down - cash - instEach;

  await step('health', async () => {
    const { data } = await api('GET', '/api/health');
    assert(data.ok, 'health');
  });

  await step('meta options include check kind', async () => {
    const { data } = await api('GET', '/api/meta/options');
    assert(data.caseKinds?.some((k) => k.k === 'check'), 'check kind missing');
    assert(data.caseKinds?.some((k) => k.k === 'installment'), 'installment kind missing');
  });

  await step('reject unauthenticated state', async () => {
    jar = new Map();
    const { status } = await api('GET', '/api/state', undefined, { allow: [401] });
    assert(status === 401, 'expected 401');
  });

  await step('login', async () => {
    const { data } = await api('POST', '/api/auth/login', { username: ADMIN_USER, password: ADMIN_PASS });
    assert(data.user?.username === ADMIN_USER.toLowerCase() || data.user?.username, 'no user');
  });

  await step('auth/me', async () => {
    const { data } = await api('GET', '/api/auth/me');
    assert(data.user?.role === 'admin' || data.user?.perms?.includes?.('admin') || data.user?.username, 'me failed');
  });

  let { version, data } = await getState();
  let snapshot = structuredClone(data);

  await step('create bank + project + customers + lead', async () => {
    data.cfg = data.cfg || {};
    data.cfg.accounts = [...(data.cfg.accounts || []), {
      id: ids.bank, bank: 'ملت', holder: 'آرمان', iban: '', card: '', number: '123456', branch: 'مرکزی',
    }];
    data.projects.push({
      id: ids.proj,
      accountId: ids.bank,
      name: 'پروژه ' + tag,
      addr: 'تهران تست',
      note: 'e2e',
      vcName: 'هماهنگ‌کننده',
      vcPhone: '09121111111',
      vcNote: '',
      units: [
        { id: ids.unitA, no: '101', floor: '1', kind: 'مسکونی', area: 90, ppm: 1_000_000, total: 90_000_000, ppmRaw: 900_000, totalRaw: 81_000_000, st: 'free', block: 'A' },
        { id: ids.unitB, no: '102', floor: '1', kind: 'مسکونی', area: 80, ppm: 1_000_000, total, ppmRaw: 900_000, totalRaw: 108_000_000, st: 'free', block: 'A' },
      ],
    });
    data.customers.push({
      id: ids.cust, name: 'مشتری ' + tag, father: 'پدر', nid, bc: '12', phone, addr: 'تهران', kyc: {}, notes: [],
    });
    data.customers.push({
      id: ids.cust2, name: 'مشتری دوم ' + tag, father: 'پدر', nid: nid2, bc: '13', phone: phone2, addr: 'کرج', kyc: {}, notes: [],
    });
    data.leads.push({
      id: ids.lead, name: 'سرنخ ' + tag, phone, src: 'تماس', proj: ids.proj, stage: 1, next: d, loan: 'no', rep: 'تست', note: '', cust: '', h: [],
    });
    const saved = await saveFull(version, data);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.projects.some((p) => p.id === ids.proj), 'project missing');
    assert(data.customers.some((c) => c.id === ids.cust), 'customer missing');
    assert(data.leads.some((l) => l.id === ids.lead), 'lead missing');
    assert(data.cfg.accounts.some((a) => a.id === ids.bank), 'bank missing');
  });

  await step('reservation create / pay / convert path unit status', async () => {
    const next = structuredClone(data);
    next.reservations.push({
      id: ids.res,
      no: 'ر-' + tag.slice(-8),
      cust: ids.cust,
      proj: ids.proj,
      unit: ids.unitA,
      need: 50_000_000,
      fine: 5_000_000,
      deadline: addMonths(d, 1),
      date: d,
      st: 'active',
      pays: [{
        id: 'پ-' + tag.slice(-6),
        amt: 10_000_000,
        date: d,
        ref: 'RES-' + tag,
        acct: '123',
        payer: 'مشتری',
        tp: false,
        rel: '',
        appv: '',
        s: 'ok',
      }],
      by: 'تست',
      appr: '',
      log: [],
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitA);
    assert(unit.st === 'res', 'unit should be reserved', unit.st);
    assert(data.reservations.some((r) => r.id === ids.res), 'reservation missing');
  });

  await step('reservation delete frees unit', async () => {
    const next = structuredClone(data);
    next.reservations = next.reservations.filter((r) => r.id !== ids.res);
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitA);
    assert(unit.st === 'free', 'unit should be free', unit.st);
  });

  await step('contract with deposit / installments / cash remainder', async () => {
    const next = structuredClone(data);
    next.contracts.push({
      id: ids.cont,
      no: 'ق-' + tag.slice(-8),
      type: 'invest',
      cust: ids.cust,
      proj: ids.proj,
      unit: ids.unitB,
      accountId: ids.bank,
      date: d,
      total,
      baseTotal: total,
      dur: '12',
      note: 'e2e contract',
      autoMode: 'off',
      owners: [{ customer: ids.cust, share: 6000 }],
      inst: [
        { id: ids.dep, kind: 'deposit', title: 'پیش‌پرداخت', amt: down, date: d, paid: false, pdate: '', ref: '', lateDays: 0, lateCalc: 0, lateFee: 0, lateNote: '' },
        { id: ids.i1, kind: '', title: 'قسط ۱', amt: instEach, date: addMonths(d, 1), year: '1', paid: false, pdate: '', ref: '', lateDays: 0, lateCalc: 0, lateFee: 0, lateNote: '' },
        { id: ids.i2, kind: '', title: 'قسط ۲', amt: instLast, date: addMonths(d, 2), year: '1', paid: false, pdate: '', ref: '', lateDays: 0, lateCalc: 0, lateFee: 0, lateNote: '' },
        { id: ids.lump, kind: 'lump', title: 'الباقی نقدی', amt: cash, date: addMonths(d, 12), paid: false, pdate: '', ref: '', lateDays: 0, lateCalc: 0, lateFee: 0, lateNote: '' },
      ],
      movements: [],
      fac: [],
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const c = data.contracts.find((x) => x.id === ids.cont);
    assert(c, 'contract missing');
    assert(c.inst.some((i) => i.kind === 'lump' && i.amt === cash), 'lump missing');
    assert(c.inst.some((i) => i.kind === 'deposit'), 'deposit missing');
    const unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitB);
    assert(unit.st === 'sold', 'unit should be sold', unit.st);
    const scheduled = c.inst.reduce((n, i) => n + (Number(i.amt) || 0), 0);
    assert(scheduled === total, 'schedule gap after lump', `${scheduled} vs ${total}`);
  });

  await step('record installment payment with parts', async () => {
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    const inst = c.inst.find((i) => i.id === ids.i1);
    inst.parts = [{
      id: ids.part,
      amt: instEach,
      date: d,
      ref: 'PAY-' + tag,
      owner: ids.cust,
      name: 'مشتری ' + tag,
      fee: 0,
      note: 'واریز تست',
      accountId: ids.bank,
    }];
    inst.paid = true;
    inst.pdate = d;
    inst.ref = 'PAY-' + tag;
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.contracts.find((x) => x.id === ids.cont).inst.find((i) => i.id === ids.i1);
    assert(got.paid && got.parts?.length === 1, 'payment not saved');
  });

  await step('general contract movement', async () => {
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    c.movements = [{
      id: ids.move,
      type: 'in',
      amt: 1_000_000,
      date: d,
      ref: 'MOV-' + tag,
      note: 'واریز عمومی تست',
      accountId: ids.bank,
    }];
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.contracts.find((x) => x.id === ids.cont).movements?.some((m) => m.id === ids.move), 'movement missing');
  });

  await step('accounting party + ledger + check', async () => {
    const next = structuredClone(data);
    next.parties.push({
      id: ids.party, name: 'مشتری ' + tag, kind: 'cust', title: '', phone, nid, custId: ids.cust, note: 'همگام تست',
    });
    next.ledger.push({
      id: ids.led, accountId: ids.bank, party: ids.party, date: d, type: 'in', amt: 2_500_000,
      desc: 'دریافت تست', ref: 'LED-' + tag, by: 'حسابدار', source: 'manual', checkId: '',
    });
    next.checks.push({
      id: ids.chk, accountId: ids.bank, type: 'in', party: ids.party, amt: 15_000_000,
      checkDate: d, dueDate: addMonths(d, 1), regDate: d, bank: 'ملت', branch: 'مرکزی',
      sayad: '1234567890123456', serial: '8899', accountNo: '111', holder: 'مشتری',
      status: 'pending', desc: 'چک تست', note: '', by: 'حسابدار', ledgerId: '',
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.parties.some((p) => p.id === ids.party), 'party missing');
    assert(data.ledger.some((r) => r.id === ids.led), 'ledger missing');
    assert(data.checks.some((c) => c.id === ids.chk), 'check missing');
  });

  let checkCaseId = '';
  await step('refer check to legal unit', async () => {
    const units = (await api('GET', '/api/units')).data;
    const legal = units.find((u) => u.code === 'legal') || units[0];
    assert(legal?.id, 'no org unit');
    const created = (await api('POST', '/api/workcases', {
      kind: 'check',
      checkId: ids.chk,
      unitId: legal.id,
      priority: 'high',
      title: 'ارجاع چک ' + tag,
      body: 'پیگیری وصول چک تست',
    })).data;
    checkCaseId = created.id;
    assert(created.kind === 'check', 'kind not check', created.kind);
    assert(created.checkId === ids.chk || created.payment?.id === ids.chk, 'check link missing');
  });

  await step('refer installment and follow-up', async () => {
    const units = (await api('GET', '/api/units')).data;
    const legal = units.find((u) => u.code === 'legal') || units[0];
    const created = (await api('POST', '/api/workcases', {
      kind: 'installment',
      contractId: ids.cont,
      instId: ids.i2,
      unitId: legal.id,
      priority: 'high',
      title: 'ارجاع قسط ' + tag,
      body: 'پیگیری قسط معوق تست',
    })).data;
    assert(created.kind === 'installment', 'kind not installment');
    const followed = (await api('POST', `/api/workcases/${created.id}/followups`, {
      title: 'تماس اول',
      note: 'تماس گرفته شد',
      result: 'promised',
      actions: ['call'],
      subjects: ['payment'],
      next: addMonths(d, 0),
    })).data;
    assert(followed.timeline?.length || followed.follows?.length, 'follow-up missing');
    await api('DELETE', `/api/workcases/${created.id}`);
  });

  await step('idempotent requestId returns same version', async () => {
    const next = structuredClone(data);
    const c = next.customers.find((x) => x.id === ids.cust);
    const requestId = (uid('idem') + Date.now().toString(36)).slice(0, 40);
    c.addr = ((c.addr || '').trim() + ' واحد تست').slice(0, 200);
    const first = await savePatch(version, snapshot, next, requestId);
    const again = await savePatch(version, snapshot, next, requestId);
    assert(first.version === again.version, 'idempotent mismatch', `${first.version} vs ${again.version}`);
    version = first.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
  });

  await step('stale full-data save rejected with 409', async () => {
    const { status } = await api('PUT', '/api/state', {
      version: Math.max(0, version - 1),
      data,
      requestId: uid('stale'),
    }, { allow: [409] });
    assert(status === 409, 'expected conflict on stale full save');
  });

  await step('stale patch reapplies on latest server data', async () => {
    const base = structuredClone(data);
    const a = structuredClone(base);
    a.customers.find((c) => c.id === ids.cust2).name = 'مشتری پچ A ' + tag;
    // Simulate another write first
    const b = structuredClone(base);
    b.leads.find((l) => l.id === ids.lead).note = 'written-by-b';
    const mid = await savePatch(version, snapshot, b);
    // Now send A's patch with old version — server should accept via rebase/retry path
    const res = await api('PUT', '/api/state', {
      version,
      patch: changedState(base, a),
      requestId: uid('rebase'),
    }, { allow: [200, 409] });
    assert(res.ok, 'stale patch should save', res.data?.message);
    version = res.data.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.customers.find((c) => c.id === ids.cust2).name.includes('پچ A'), 'A patch lost');
    assert(data.leads.find((l) => l.id === ids.lead).note === 'written-by-b', 'B write lost');
  });

  await step('edit check status and clear into ledger sync shape', async () => {
    const next = structuredClone(data);
    const ch = next.checks.find((c) => c.id === ids.chk);
    ch.status = 'cleared';
    const ledgerId = uid('cl');
    ch.ledgerId = ledgerId;
    next.ledger.push({
      id: ledgerId, accountId: ids.bank, party: ids.party, date: d, type: 'in', amt: ch.amt,
      desc: 'چک وصول‌شده تست', ref: ch.sayad, by: 'حسابدار', source: 'check', checkId: ch.id,
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.checks.find((c) => c.id === ids.chk).status === 'cleared', 'check not cleared');
    assert(data.ledger.some((r) => r.checkId === ids.chk && r.source === 'check'), 'check ledger missing');
  });

  await step('delete payment part / movement / check case', async () => {
    if (checkCaseId) await api('DELETE', `/api/workcases/${checkCaseId}`);
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    const inst = c.inst.find((i) => i.id === ids.i1);
    inst.parts = [];
    inst.paid = false;
    inst.pdate = '';
    inst.ref = '';
    c.movements = [];
    const ledIds = new Set(next.ledger.filter((r) => r.checkId === ids.chk || r.id === ids.led).map((r) => r.id));
    next.ledger = next.ledger.filter((r) => !ledIds.has(r.id));
    next.checks = next.checks.filter((c) => c.id !== ids.chk);
    next.parties = next.parties.filter((p) => p.id !== ids.party);
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(!data.checks.some((c) => c.id === ids.chk), 'check still present');
    assert(!data.parties.some((p) => p.id === ids.party), 'party still present');
    assert(!data.contracts.find((x) => x.id === ids.cont).inst.find((i) => i.id === ids.i1).paid, 'payment still marked');
  });

  await step('delete contract frees unit', async () => {
    const next = structuredClone(data);
    next.contracts = next.contracts.filter((c) => c.id !== ids.cont);
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitB);
    assert(unit.st === 'free', 'unit not freed', unit.st);
  });

  await step('delete customers / lead / project / bank', async () => {
    const next = structuredClone(data);
    next.customers = next.customers.filter((c) => c.id !== ids.cust && c.id !== ids.cust2);
    next.leads = next.leads.filter((l) => l.id !== ids.lead);
    next.projects = next.projects.filter((p) => p.id !== ids.proj);
    next.cfg.accounts = (next.cfg.accounts || []).filter((a) => a.id !== ids.bank);
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    assert(!data.projects.some((p) => p.id === ids.proj), 'project remains');
    assert(!data.customers.some((c) => c.id === ids.cust), 'customer remains');
    assert(!data.leads.some((l) => l.id === ids.lead), 'lead remains');
  });

  await step('units list + admin settings readable', async () => {
    const units = (await api('GET', '/api/units')).data;
    assert(Array.isArray(units) && units.length, 'units empty');
    const settings = (await api('GET', '/api/admin/settings')).data;
    assert(settings.legalDays >= 1, 'settings missing');
  });

  await step('logout', async () => {
    await api('POST', '/api/auth/logout');
    const { status } = await api('GET', '/api/state', undefined, { allow: [401] });
    assert(status === 401, 'still authenticated');
  });
}

async function main() {
  console.log('E2E full suite starting…');
  const isolated = !LIVE;
  try {
    if (isolated) {
      console.log('Booting isolated MongoMemoryServer + CRM…');
      await bootIsolated();
      console.log('Server ready at', BASE);
    } else {
      if (!process.env.ADMIN_PASSWORD) throw new Error('ADMIN_PASSWORD required for live mode');
      BASE = LIVE.replace(/\/$/, '');
      console.log('Using live server', BASE);
      await waitHealth(BASE, 20);
    }
    await runSuite();
  } catch (err) {
    console.error('\nE2E FAILED');
    console.error(err.stack || err.message);
    process.exitCode = 1;
  } finally {
    if (isolated) await shutdown();
  }
  console.log('\n—— summary ——');
  console.log('passed:', steps.filter((s) => s.startsWith('✓')).length);
  console.log('failed:', failed.length);
  if (failed.length) failed.forEach((f) => console.error(f));
  if (!failed.length && !process.exitCode) console.log('\nE2E OK');
  process.exit(process.exitCode || (failed.length ? 1 : 0));
}

main();
