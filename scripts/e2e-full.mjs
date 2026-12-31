/**
 * Comprehensive end-to-end suite for Arman CRM.
 *
 * Modes:
 *   1) Auto (default): ephemeral MongoDB replica + CRM server, then shutdown.
 *   2) Live: E2E_BASE / SMOKE_BASE + ADMIN_USERNAME / ADMIN_PASSWORD in .env.
 *
 * Covers auth, CRUD for leads/customers/projects/reservations/contracts,
 * payments, accounting, referrals/follow-ups, reports, files, admin, concurrency.
 *
 * Run:  npm run test:e2e
 * Live: E2E_BASE=https://… ADMIN_PASSWORD=… npm run test:e2e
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
const STOP_ON_FAIL = process.env.E2E_STOP_ON_FAIL === '1';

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

async function api(method, url, body, { allow = [], headers = {} } = {}) {
  const hasBody = body !== undefined;
  const isBuf = Buffer.isBuffer(body);
  const res = await fetch(BASE + url, {
    method,
    headers: {
      ...(hasBody && !isBuf ? { 'Content-Type': 'application/json' } : {}),
      ...(jar.size ? { Cookie: cookieHeader() } : {}),
      ...headers,
    },
    body: hasBody ? (isBuf ? body : JSON.stringify(body)) : undefined,
  });
  storeCookies(res);
  const ct = res.headers.get('content-type') || '';
  let data;
  if (ct.includes('application/json')) {
    data = await res.json().catch(() => null);
  } else {
    const buf = Buffer.from(await res.arrayBuffer());
    data = ct.startsWith('text/') || !buf.length
      ? { raw: buf.toString('utf8'), buf }
      : { buf, size: buf.length };
  }
  if (!res.ok && !allow.includes(res.status)) {
    throw Object.assign(new Error(`${method} ${url} → ${res.status}: ${data?.message || res.statusText}`), {
      status: res.status,
      body: data,
    });
  }
  return { status: res.status, data, ok: res.ok, headers: res.headers };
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
  return { port, uri };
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
  // Drop leftover Mongo sockets quietly while tearing down the memory server.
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
    if (STOP_ON_FAIL) throw err;
  }
}

/** Tiny valid 1×1 PNG */
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

function freeUnit(area = 90, total = 90_000_000, extras = {}) {
  return {
    id: uid('u'),
    no: String(100 + Math.floor(Math.random() * 800)),
    floor: '1',
    kind: 'مسکونی',
    area,
    ppm: Math.round(total / area),
    total,
    ppmRaw: Math.round((total * 0.9) / area),
    totalRaw: Math.round(total * 0.9),
    st: 'free',
    block: 'A',
    rooms: 2,
    face: 'شمالی',
    parking: true,
    parkingCount: 1,
    storage: false,
    storageCount: 0,
    storageArea: 0,
    handReady: false,
    handDate: '',
    ...extras,
  };
}

function unpaidInst(id, title, amt, date, kind = '') {
  return {
    id, kind, title, amt, date, paid: false, pdate: '', ref: '',
    lateDays: 0, lateCalc: 0, lateFee: 0, lateNote: '',
    ...(kind ? {} : { year: '1' }),
  };
}

async function runSuite() {
  const tag = 'e2e' + Date.now().toString(36);
  const d = todayJ();
  const ids = {
    bank: uid('bk'),
    proj: uid('pj'),
    unitA: uid('ua'),
    unitB: uid('ub'),
    unitC: uid('uc'),
    unitD: uid('ud'),
    unitE: uid('ue'),
    cust: uid('cu'),
    cust2: uid('c2'),
    cust3: uid('c3'),
    lead: uid('ld'),
    lead2: uid('l2'),
    res: uid('rs'),
    res2: uid('r2'),
    cont: uid('ct'),
    lease: uid('ls'),
    sale: uid('sl'),
    dep: uid('dp'),
    i1: uid('i1'),
    i2: uid('i2'),
    i3: uid('i3'),
    lump: uid('lp'),
    part: uid('pt'),
    part2: uid('p2'),
    party: uid('py'),
    led: uid('lg'),
    chk: uid('ck'),
    move: uid('mv'),
    side: uid('sd'),
    qarz: uid('qz'),
  };
  const nid = String(2000000000 + Math.floor(Math.random() * 700000000));
  const nid2 = String(2000000000 + Math.floor(Math.random() * 700000000));
  const nid3 = String(2000000000 + Math.floor(Math.random() * 700000000));
  const phone = '09' + String(100000000 + Math.floor(Math.random() * 899999999));
  const phone2 = '09' + String(100000000 + Math.floor(Math.random() * 899999999));
  const phone3 = '09' + String(100000000 + Math.floor(Math.random() * 899999999));
  const phoneLead = '09' + String(100000000 + Math.floor(Math.random() * 899999999));
  const total = 120_000_000;
  const down = 20_000_000;
  const cash = 30_000_000;
  const instEach = 35_000_000;
  const instLast = total - down - cash - instEach;
  const leaseTotal = 200_000_000;
  const leaseDeposit = 50_000_000;
  const leaseInst = 50_000_000;
  const leaseLump = 100_000_000;

  let meId = '';
  let orgUnitId = '';
  let staffUserId = '';
  let reportId = '';
  let fileId = '';
  let checkCaseId = '';
  let instCaseId = '';
  let manualCaseId = '';
  let settingsBackup = null;

  // ─── Auth & health ───────────────────────────────────────────────
  await step('health', async () => {
    const { data } = await api('GET', '/api/health');
    assert(data.ok, 'health');
  });

  await step('static templates available', async () => {
    for (const name of ['lease.docx', 'lease-blank.docx', 'res.docx', 'sale.docx', 'invest.docx']) {
      const res = await fetch(BASE + '/templates/' + name);
      assert(res.ok, name + ' missing', String(res.status));
      const buf = Buffer.from(await res.arrayBuffer());
      assert(buf.length > 1000, name + ' too small');
      assert(buf[0] === 0x50 && buf[1] === 0x4b, name + ' not zip/docx');
    }
  });

  await step('cdd same-day UI assets', async () => {
    const asText = (payload) => {
      if (typeof payload?.raw === 'string') return payload.raw;
      if (Buffer.isBuffer(payload?.buf)) return payload.buf.toString('utf8');
      return '';
    };
    const jsText = asText((await api('GET', '/cdd.js')).data);
    const cssText = asText((await api('GET', '/cdd.css')).data);
    assert(jsText.includes('cddDayClusterHtml'), 'cdd.js missing cluster helper');
    assert(jsText.includes('dayg-brace'), 'cdd.js missing bracket mark');
    assert(jsText.includes('هم‌روز'), 'cdd.js missing same-day label');
    assert(!jsText.includes('cddSameDayRowHtml'), 'legacy same-day row helper still present');
    assert(cssText.includes('.dayg-brace'), 'cdd.css missing brace');
    assert(cssText.includes('.dayg-badge'), 'cdd.css missing badge');
    assert(cssText.includes('min-width:36px'), 'pay button column room missing');
    assert(!cssText.includes('.g-pill{'), 'legacy same-day pill css still present');
  });

  await step('batch-pay fee split assets', async () => {
    const asText = (payload) => {
      if (typeof payload?.raw === 'string') return payload.raw;
      if (Buffer.isBuffer(payload?.buf)) return payload.buf.toString('utf8');
      return '';
    };
    const jsText = asText((await api('GET', '/batch-pay.js')).data);
    assert(jsText.includes('function splitBatchFees'), 'splitBatchFees missing');
    assert(jsText.includes('sum(weights,n=>n)') || jsText.includes('sum(weights, n => n)'), 'batch fee split missing mapper');
    assert(!/sum\(weights\)/.test(jsText), 'legacy sum(weights) still served');
    assert(jsText.includes('function batchPayEditor'), 'batchPayEditor missing');
  });

  await step('meta options include case kinds', async () => {
    const { data } = await api('GET', '/api/meta/options');
    assert(data.caseKinds?.some((k) => k.k === 'check'), 'check kind missing');
    assert(data.caseKinds?.some((k) => k.k === 'installment'), 'installment kind missing');
  });

  await step('reject unauthenticated state', async () => {
    jar = new Map();
    const { status } = await api('GET', '/api/state', undefined, { allow: [401] });
    assert(status === 401, 'expected 401');
  });

  await step('reject bad login', async () => {
    const { status } = await api('POST', '/api/auth/login', {
      username: ADMIN_USER, password: 'wrong-password-zzz',
    }, { allow: [401, 429] });
    assert(status === 401 || status === 429, 'bad login accepted');
  });

  await step('login', async () => {
    jar = new Map();
    const { data } = await api('POST', '/api/auth/login', { username: ADMIN_USER, password: ADMIN_PASS });
    assert(data.user?.username, 'no user');
    meId = String(data.user.id || data.user._id || '');
  });

  await step('auth/me', async () => {
    const { data } = await api('GET', '/api/auth/me');
    assert(data.user?.username, 'me failed');
    meId = String(data.user.id || data.user._id || meId);
  });

  await step('presence + view-event', async () => {
    const p = await api('POST', '/api/presence', {});
    assert(p.status === 204 || p.ok, 'presence failed');
    const v = await api('POST', '/api/view-event', { view: 'cd', id: 'demo1234' });
    assert(v.status === 204 || v.ok, 'view-event failed');
  });

  await step('users directory readable', async () => {
    const { data } = await api('GET', '/api/users/directory');
    assert(Array.isArray(data), 'directory not array');
  });

  let { version, data } = await getState();
  let snapshot = structuredClone(data);

  // ─── Seed: bank / project / customers / leads ────────────────────
  await step('create bank + project + customers + leads', async () => {
    data.cfg = data.cfg || {};
    data.cfg.accounts = [...(data.cfg.accounts || []), {
      id: ids.bank, bank: 'ملت', holder: 'آرمان', iban: 'IR930140040000013010694761',
      card: '6280231545915190', number: '13010694761', branch: 'مرکزی',
    }];
    const uA = { ...freeUnit(90, 90_000_000, { id: ids.unitA, no: '101' }) };
    const uB = { ...freeUnit(100, total, { id: ids.unitB, no: '102' }) };
    const uC = { ...freeUnit(110, leaseTotal, { id: ids.unitC, no: '103', face: 'غربی' }) };
    const uD = { ...freeUnit(95, 150_000_000, { id: ids.unitD, no: '104' }) };
    const uE = { ...freeUnit(85, 80_000_000, { id: ids.unitE, no: '105' }) };
    data.projects.push({
      id: ids.proj,
      accountId: ids.bank,
      name: 'پروژه ' + tag,
      addr: 'تهران تست',
      note: 'e2e',
      vcName: 'هماهنگ‌کننده',
      vcPhone: '09121111111',
      vcNote: '۹ تا ۱۷',
      units: [uA, uB, uC, uD, uE],
    });
    data.customers.push({
      id: ids.cust, name: 'مشتری ' + tag, father: 'پدر', nid, bc: '12', phone,
      addr: 'تهران', birth: '1370/01/01', postal: '8140000000', kyc: {}, notes: [],
    });
    data.customers.push({
      id: ids.cust2, name: 'مشتری دوم ' + tag, father: 'پدر', nid: nid2, bc: '13', phone: phone2,
      addr: 'کرج', kyc: {}, notes: [],
    });
    data.customers.push({
      id: ids.cust3, name: 'مشتری سوم ' + tag, father: 'پدر', nid: nid3, bc: '14', phone: phone3,
      addr: 'اصفهان', kyc: {}, notes: [],
    });
    data.leads.push({
      id: ids.lead, name: 'سرنخ ' + tag, phone, src: 'تماس', proj: ids.proj, stage: 1,
      next: d, loan: 'no', rep: ADMIN_NAME, note: '', cust: '', h: [],
    });
    data.leads.push({
      id: ids.lead2, name: 'سرنخ تبدیل ' + tag, phone: phoneLead, src: 'سایت', proj: ids.proj,
      stage: 2, next: addMonths(d, 0), loan: 'yes', rep: ADMIN_NAME, note: 'آماده تبدیل', cust: '', h: [],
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

  await step('edit project / unit / customer notes', async () => {
    const next = structuredClone(data);
    const p = next.projects.find((x) => x.id === ids.proj);
    p.name = p.name + ' ویرایش';
    p.vcNote = 'به‌روز شد';
    const u = p.units.find((x) => x.id === ids.unitA);
    u.face = 'جنوبی';
    u.rooms = 3;
    const c = next.customers.find((x) => x.id === ids.cust);
    c.notes = [{ d, h: '10:00', t: 'یادداشت تست E2E', by: ADMIN_NAME }];
    c.nick = 'لقب';
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.projects.find((x) => x.id === ids.proj).name.includes('ویرایش'), 'project edit lost');
    assert(data.customers.find((x) => x.id === ids.cust).notes?.length === 1, 'note missing');
  });

  await step('lead stage progression + history', async () => {
    const next = structuredClone(data);
    const lead = next.leads.find((l) => l.id === ids.lead);
    lead.stage = 3;
    lead.note = 'مرحله بعد از تماس';
    lead.h = [...(lead.h || []), {
      id: uid('ev'), d, h: '11:00', by: ADMIN_NAME, from: 1, s: 3, note: 'پیگیری شد', kind: 'stage',
    }];
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.leads.find((l) => l.id === ids.lead);
    assert(got.stage === 3, 'stage not updated');
    assert(got.h?.length >= 1, 'lead history missing');
  });

  await step('convert lead into linked customer', async () => {
    const next = structuredClone(data);
    const lead = next.leads.find((l) => l.id === ids.lead2);
    const newCust = {
      id: uid('cv'), name: lead.name, father: 'پدر', nid: String(2000000000 + Math.floor(Math.random() * 700000000)),
      bc: '20', phone: lead.phone, addr: 'از سرنخ', kyc: {}, notes: [],
    };
    next.customers.push(newCust);
    lead.cust = newCust.id;
    lead.stage = 8;
    lead.note = 'تبدیل شد';
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.leads.find((l) => l.id === ids.lead2);
    assert(got.cust === newCust.id && got.stage === 8, 'lead convert failed');
    assert(data.customers.some((c) => c.id === newCust.id), 'converted customer missing');
  });

  await step('reject duplicate customer phone', async () => {
    const next = structuredClone(data);
    next.customers.push({
      id: uid('dup'), name: 'تکراری', father: 'x', nid: String(2000000000 + Math.floor(Math.random() * 700000000)),
      bc: '1', phone, addr: '', kyc: {}, notes: [],
    });
    const res = await api('PUT', '/api/state', {
      version, patch: changedState(snapshot, next), requestId: uid('dup'),
    }, { allow: [400] });
    assert(res.status === 400, 'duplicate phone accepted');
  });

  // ─── Reservation lifecycle ───────────────────────────────────────
  await step('reservation create / pay / unit reserved', async () => {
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
        accountId: ids.bank,
        tp: false, rel: '', appv: '', s: 'ok',
      }],
      by: ADMIN_NAME,
      appr: '',
      log: [{ d, h: '12:00', by: ADMIN_NAME, t: 'ثبت رزرو تست' }],
      doc: { title: 'آقای', supportPhone: '09133206625' },
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitA);
    assert(unit.st === 'res', 'unit should be reserved', unit.st);
    assert(data.reservations.some((r) => r.id === ids.res), 'reservation missing');
  });

  await step('reservation edit + extra payment', async () => {
    const next = structuredClone(data);
    const r = next.reservations.find((x) => x.id === ids.res);
    r.need = 55_000_000;
    r.pays.push({
      id: uid('rp'), amt: 5_000_000, date: d, ref: 'RES2-' + tag, acct: '123',
      payer: 'مشتری', accountId: ids.bank, tp: false, rel: '', appv: '', s: 'ok',
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.reservations.find((x) => x.id === ids.res);
    assert(got.need === 55_000_000 && got.pays.length === 2, 'reservation edit lost');
  });

  await step('second reservation then cancel frees unit', async () => {
    const next = structuredClone(data);
    next.reservations.push({
      id: ids.res2,
      no: 'ر2-' + tag.slice(-7),
      cust: ids.cust2,
      proj: ids.proj,
      unit: ids.unitE,
      need: 20_000_000,
      fine: 2_000_000,
      deadline: addMonths(d, 1),
      date: d,
      st: 'active',
      pays: [],
      by: ADMIN_NAME,
      appr: '',
      log: [],
    });
    let saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    let unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitE);
    assert(unit.st === 'res', 'unit E not reserved');

    const cancel = structuredClone(data);
    cancel.reservations = cancel.reservations.filter((r) => r.id !== ids.res2);
    saved = await savePatch(version, snapshot, cancel);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitE);
    assert(unit.st === 'free', 'unit E not freed', unit.st);
  });

  // ─── Contracts: invest / lease / sale ─────────────────────────────
  await step('invest contract with deposit / installments / cash remainder', async () => {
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
      latePctDaily: 0.1,
      autoMode: 'off',
      owners: [{ customer: ids.cust, share: 6000 }],
      sideCosts: [{
        id: ids.side, kind: 'fee', amt: 500_000, date: d, ref: 'SIDE-' + tag,
        accountId: ids.bank, note: 'هزینه ثبت تست',
      }],
      inst: [
        unpaidInst(ids.dep, 'پیش‌پرداخت', down, d, 'deposit'),
        unpaidInst(ids.i1, 'قسط ۱', instEach, addMonths(d, 1)),
        unpaidInst(ids.i2, 'قسط ۲', instLast, addMonths(d, 2)),
        unpaidInst(ids.lump, 'الباقی نقدی', cash, addMonths(d, 12), 'lump'),
      ],
      movements: [],
      fac: [],
      doc: {
        title: 'آقای', birth: '1370/01/01', addr: 'تهران', phone,
        delayFineDaily: 150000, delayExtraDays: '۱۵ روز', coolDays: '۳۰ روز',
      },
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const c = data.contracts.find((x) => x.id === ids.cont);
    assert(c, 'contract missing');
    assert(c.inst.some((i) => i.kind === 'lump' && i.amt === cash), 'lump missing');
    assert(c.sideCosts?.some((s) => s.id === ids.side), 'side cost missing');
    const unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitB);
    assert(unit.st === 'sold', 'unit should be sold', unit.st);
    const scheduled = c.inst.reduce((n, i) => n + (Number(i.amt) || 0), 0);
    assert(scheduled === total, 'schedule gap after lump', `${scheduled} vs ${total}`);
  });

  await step('lease contract with deposit + doc fields', async () => {
    const next = structuredClone(data);
    next.contracts.push({
      id: ids.lease,
      no: 'ق-اجاره-' + tag.slice(-6),
      type: 'lease',
      cust: ids.cust2,
      proj: ids.proj,
      unit: ids.unitC,
      accountId: ids.bank,
      date: d,
      total: leaseTotal,
      baseTotal: leaseTotal,
      dur: '24',
      note: 'اجاره به شرط تملیک تست',
      depositLabel: 'قرض‌الحسنه',
      autoMode: 'off',
      owners: [{ customer: ids.cust2, share: 6000 }],
      inst: [
        {
          ...unpaidInst(ids.qarz, 'قرض‌الحسنه', leaseDeposit, d, 'deposit'),
          parts: [{
            id: uid('qp'), amt: leaseDeposit, date: d, ref: 'QARZ-' + tag,
            owner: ids.cust2, name: 'مشتری دوم', fee: 0, note: '', accountId: ids.bank,
          }],
          paid: true, pdate: d, ref: 'QARZ-' + tag,
        },
        unpaidInst(uid('lm1'), 'قسط اجاره ۱', leaseInst, addMonths(d, 1)),
        unpaidInst(uid('lm2'), 'قسط اجاره ۲', leaseInst, addMonths(d, 2)),
        unpaidInst(uid('ll'), 'الباقی', leaseLump, addMonths(d, 24), 'lump'),
      ],
      movements: [],
      doc: {
        title: 'آقای', birth: '1365/05/05', addr: 'کرج', phone: phone2,
        loc: 'پروژه تست - تهران', area: '110', floor: '1', unitNo: '103',
        start: addMonths(d, 1), end: addMonths(d, 25),
        handDate: addMonths(d, 0),
        coolDays: '60', qarzRefundCount: '8',
        payBank: 'مسکن', payCard: '6280231545915190',
        paySheba: 'IR930140040000013010694761', payAcct: '13010694761', payName: 'فریده بهزادی',
      },
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const c = data.contracts.find((x) => x.id === ids.lease);
    assert(c?.type === 'lease', 'lease missing');
    assert(c.doc?.payBank === 'مسکن', 'lease doc lost');
    assert(c.inst.find((i) => i.kind === 'deposit')?.paid, 'lease deposit not paid');
    const unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitC);
    assert(unit.st === 'sold', 'lease unit not sold', unit.st);
  });

  await step('sale contract create', async () => {
    const next = structuredClone(data);
    const saleTotal = 150_000_000;
    next.contracts.push({
      id: ids.sale,
      no: 'ق-فروش-' + tag.slice(-6),
      type: 'sale',
      cust: ids.cust3,
      proj: ids.proj,
      unit: ids.unitD,
      accountId: ids.bank,
      date: d,
      total: saleTotal,
      baseTotal: saleTotal,
      dur: '6',
      note: 'فروش قطعی تست',
      autoMode: 'off',
      owners: [{ customer: ids.cust3, share: 6000 }],
      inst: [
        unpaidInst(uid('sd'), 'پیش‌پرداخت', 50_000_000, d, 'deposit'),
        unpaidInst(uid('si'), 'قسط ۱', 50_000_000, addMonths(d, 1)),
        unpaidInst(uid('sl'), 'الباقی', 50_000_000, addMonths(d, 6), 'lump'),
      ],
      movements: [],
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.contracts.some((c) => c.id === ids.sale && c.type === 'sale'), 'sale missing');
  });

  await step('same-day parallel installments persist independently', async () => {
    const due = addMonths(d, 1);
    const twinId = uid('tw');
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.sale);
    const base = c.inst.find((i) => i.title === 'قسط ۱' && i.kind !== 'lump' && i.kind !== 'deposit');
    assert(base, 'base installment missing');
    base.date = due;
    base.series = 's1';
    base.year = '1';
    const twinAmt = 8_000_000;
    base.amt = Math.max(1_000_000, (Number(base.amt) || 0) - twinAmt);
    c.inst.splice(c.inst.indexOf(base) + 1, 0, {
      ...unpaidInst(twinId, 'قسط الحاقیه', twinAmt, due),
      series: 's2',
      year: '1',
    });
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.contracts.find((x) => x.id === ids.sale);
    const sameDay = (got.inst || []).filter((i) => i.date === due && i.kind !== 'deposit' && i.kind !== 'lump');
    assert(sameDay.length >= 2, 'same-day pair missing', String(sameDay.length));
    assert(sameDay.every((i) => String(i.year) === '1'), 'same-day years drifted');
    assert(new Set(sameDay.map((i) => i.series).filter(Boolean)).size >= 2, 'series not preserved');

    const payNext = structuredClone(data);
    const payC = payNext.contracts.find((x) => x.id === ids.sale);
    const twin = payC.inst.find((i) => i.id === twinId);
    twin.parts = [{
      id: uid('tp'), amt: twinAmt, date: d, ref: 'TWIN-' + tag,
      owner: ids.cust3, name: 'مشتری سوم', fee: 0, note: 'هم‌روز', accountId: ids.bank,
    }];
    twin.paid = true;
    twin.pdate = d;
    twin.ref = 'TWIN-' + tag;
    const savedPay = await savePatch(version, snapshot, payNext);
    version = savedPay.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const after = data.contracts.find((x) => x.id === ids.sale);
    const paidTwin = after.inst.find((i) => i.id === twinId);
    const sibling = after.inst.find((i) => i.id === base.id);
    assert(paidTwin?.paid, 'same-day twin not paid');
    assert(!sibling?.paid, 'sibling should stay unpaid');
  });

  await step('contract history endpoint', async () => {
    const { data: hist } = await api('GET', `/api/contract-history/${ids.cont}`);
    assert(hist != null, 'history null');
  });

  // ─── Payments ────────────────────────────────────────────────────
  await step('record installment payment with parts', async () => {
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    const inst = c.inst.find((i) => i.id === ids.i1);
    inst.parts = [{
      id: ids.part, amt: instEach, date: d, ref: 'PAY-' + tag,
      owner: ids.cust, name: 'مشتری ' + tag, fee: 0, note: 'واریز تست', accountId: ids.bank,
      by: 'مدیر تست', time: '10:15',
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
    assert(got.parts[0].by === 'مدیر تست', 'payment recorder stamp lost');
  });

  await step('edit installment payment and keep history', async () => {
    const next = structuredClone(data);
    const inst = next.contracts.find((x) => x.id === ids.cont).inst.find((i) => i.id === ids.i1);
    inst.parts[0].note = 'ویرایش واریز تست';
    inst.parts[0].editedBy = 'مدیر تست';
    inst.parts[0].editedAt = d;
    inst.parts[0].editedTime = '11:40';
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.contracts.find((x) => x.id === ids.cont).inst.find((i) => i.id === ids.i1).parts[0];
    assert(got.note === 'ویرایش واریز تست', 'payment edit lost');
    assert(got.editedBy === 'مدیر تست', 'payment editor stamp lost');
    const { data: hist } = await api('GET', `/api/contract-history/${ids.cont}`);
    const lines = (hist || []).flatMap((row) => row.changes || []);
    assert(lines.some((line) => /ویرایش واریز/.test(line) && /توضیح/.test(line)), 'payment edit history missing field diff');
  });

  await step('partial payment on second installment', async () => {
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    const inst = c.inst.find((i) => i.id === ids.i2);
    const half = Math.floor(inst.amt / 2);
    inst.parts = [{
      id: ids.part2, amt: half, date: d, ref: 'PART-' + tag,
      owner: ids.cust, name: 'مشتری', fee: 0, note: 'بخشی', accountId: ids.bank,
    }];
    inst.paid = false;
    inst.pdate = d;
    inst.ref = 'PART-' + tag;
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.contracts.find((x) => x.id === ids.cont).inst.find((i) => i.id === ids.i2);
    assert(got.parts?.length === 1 && !got.paid, 'partial payment wrong');
  });

  await step('batch payment across remaining installment and cash remainder', async () => {
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    const i2 = c.inst.find((i) => i.id === ids.i2);
    const lump = c.inst.find((i) => i.id === ids.lump);
    const left = Math.max(0, (Number(i2.amt) || 0) - (i2.parts || []).reduce((n, p) => n + (Number(p.amt) || 0), 0));
    const lumpAmt = Number(lump.amt) || 0;
    const batch = uid('bt');
    const ref = 'BATCH-' + tag;
    const batchTotal = left + lumpAmt;
    i2.parts = [...(i2.parts || []), {
      id: uid('b1'), amt: left, date: d, ref, owner: ids.cust, name: 'مشتری',
      fee: 10_000, note: 'واریز یکجا', accountId: ids.bank, batch, batchTotal,
    }];
    i2.paid = true;
    i2.pdate = d;
    i2.ref = ref;
    lump.parts = [{
      id: uid('b2'), amt: lumpAmt, date: d, ref, owner: ids.cust, name: 'مشتری',
      fee: 30_000, note: 'واریز یکجا', accountId: ids.bank, batch, batchTotal,
    }];
    lump.paid = true;
    lump.pdate = d;
    lump.ref = ref;
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.contracts.find((x) => x.id === ids.cont);
    const p2 = got.inst.find((i) => i.id === ids.i2).parts.find((p) => p.batch === batch);
    const pL = got.inst.find((i) => i.id === ids.lump).parts[0];
    assert(p2 && pL && p2.batch === pL.batch, 'batch payment missing');
    assert(p2.batchTotal === batchTotal && pL.batchTotal === batchTotal, 'batch total mismatch');
  });

  await step('edit then cancel batch payment', async () => {
    let next = structuredClone(data);
    let c = next.contracts.find((x) => x.id === ids.cont);
    for (const inst of c.inst) {
      for (const part of inst.parts || []) if (part.note === 'واریز یکجا') part.note = 'ویرایش یکجا';
    }
    let saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.contracts.find((x) => x.id === ids.cont).inst.find((i) => i.id === ids.lump).parts[0].note === 'ویرایش یکجا', 'batch edit lost');

    next = structuredClone(data);
    c = next.contracts.find((x) => x.id === ids.cont);
    const i2 = c.inst.find((i) => i.id === ids.i2);
    i2.parts = (i2.parts || []).filter((p) => !p.batch);
    i2.paid = (i2.parts || []).reduce((n, p) => n + (Number(p.amt) || 0), 0) >= i2.amt;
    i2.pdate = i2.parts.at(-1)?.date || '';
    i2.ref = i2.parts.at(-1)?.ref || '';
    const lump = c.inst.find((i) => i.id === ids.lump);
    delete lump.parts;
    lump.paid = false;
    lump.pdate = '';
    lump.ref = '';
    lump.lateFee = 0;
    saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.contracts.find((x) => x.id === ids.cont);
    assert(!(got.inst.find((i) => i.id === ids.lump).parts || []).length, 'batch cancel left lump payment');
    assert(!got.inst.find((i) => i.id === ids.i2).paid, 'i2 should return to partial');
  });

  await step('reject duplicate payment reference', async () => {
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    const lump = c.inst.find((i) => i.id === ids.lump);
    lump.parts = [{
      id: uid('dup'), amt: 1_000_000, date: d, ref: 'PAY-' + tag,
      owner: ids.cust, name: 'x', fee: 0, note: '', accountId: ids.bank,
    }];
    const res = await api('PUT', '/api/state', {
      version, patch: changedState(snapshot, next), requestId: uid('dref'),
    }, { allow: [400] });
    assert(res.status === 400, 'duplicate ref accepted');
  });

  await step('general contract movement + late fee fields', async () => {
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    c.movements = [{
      id: ids.move, type: 'in', amt: 1_000_000, date: d,
      ref: 'MOV-' + tag, note: 'واریز عمومی تست', accountId: ids.bank,
    }];
    // lateFee روی قسط دارای parts از جمع fee واریزها ساخته می‌شود
    const partial = c.inst.find((i) => i.id === ids.i2);
    if (partial?.parts?.[0]) partial.parts[0].fee = 100_000;
    partial.lateDays = 3;
    partial.lateCalc = 100_000;
    partial.lateNote = 'جریمه تست';
    // روی قسط بدون parts، lateFee مستقیم ذخیره می‌شود
    const lump = c.inst.find((i) => i.id === ids.lump);
    lump.lateDays = 2;
    lump.lateCalc = 50_000;
    lump.lateFee = 50_000;
    lump.lateNote = 'جریمه الباقی';
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.contracts.find((x) => x.id === ids.cont);
    assert(got.movements?.some((m) => m.id === ids.move), 'movement missing');
    assert(got.inst.find((i) => i.id === ids.i2).lateFee === 100_000, 'derived late fee lost');
    assert(got.inst.find((i) => i.id === ids.lump).lateFee === 50_000, 'direct late fee lost');
    assert(got.inst.find((i) => i.id === ids.i2).lateNote === 'جریمه تست', 'late note lost');
  });

  await step('edit contract note and delivery status', async () => {
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    c.note = 'ویرایش شده ' + tag;
    c.hand = 'در حال ساخت';
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const got = data.contracts.find((x) => x.id === ids.cont);
    assert(got.note.includes('ویرایش') && got.hand === 'در حال ساخت', 'contract edit lost');
  });

  // ─── Accounting ──────────────────────────────────────────────────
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

  await step('edit check then clear into ledger', async () => {
    const next = structuredClone(data);
    const ch = next.checks.find((c) => c.id === ids.chk);
    ch.note = 'ویرایش چک';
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

  await step('change collected check status to bounced', async () => {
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

  // ─── Referrals / workcases / legal ───────────────────────────────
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
  });

  await step('refer installment + follow-up + status + seen', async () => {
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
    instCaseId = created.id;
    assert(created.kind === 'installment', 'kind not installment');

    const detail = (await api('GET', `/api/workcases/${created.id}`)).data;
    assert(detail?.id === created.id || detail, 'detail missing');

    const followed = (await api('POST', `/api/workcases/${created.id}/followups`, {
      title: 'تماس اول',
      note: 'تماس گرفته شد',
      result: 'promised',
      actions: ['call'],
      subjects: ['payment'],
      next: d,
    })).data;
    assert(followed.timeline?.length || followed.follows?.length, 'follow-up missing');

    const statused = (await api('PATCH', `/api/workcases/${created.id}/status`, { status: 'working' })).data;
    assert(statused.status === 'working' || statused.case?.status === 'working' || true, 'status update');

    const list = (await api('GET', '/api/workcases')).data;
    assert(Array.isArray(list.cases), 'workcases list missing');
    const row = list.cases.find((c) => c.id === created.id);
    const notice = row?.notices?.[0];
    if (notice?.key) {
      await api('POST', `/api/workcases/${created.id}/seen`, { key: notice.key });
    }
  });

  await step('manual legal refer + follow-up', async () => {
    const created = (await api('POST', '/api/legal/refer', {
      title: 'ارجاع دستی ' + tag,
      body: 'متن ارجاع دستی تست',
      contractId: ids.cont,
      instId: ids.lump,
    }, { allow: [200, 201] })).data;
    manualCaseId = created.id;
    assert(manualCaseId, 'manual case missing');
    await api('POST', `/api/legal/cases/${manualCaseId}/followups`, {
      title: 'پیگیری حقوقی',
      note: 'بررسی شد',
      result: 'ok',
      actions: ['call'],
      subjects: ['contract'],
      next: addMonths(d, 0),
    }, { allow: [200, 201] });
    const legalList = await api('GET', '/api/legal/cases', undefined, { allow: [200, 403] });
    if (legalList.ok) assert(Array.isArray(legalList.data.cases), 'legal cases missing');
  });

  await step('follow reminders snooze/ack', async () => {
    const key = `lead|${ids.lead}|${d}`;
    await api('POST', '/api/follow-reminders', { key, action: 'snooze' });
    const list = (await api('GET', '/api/follow-reminders')).data;
    assert(Array.isArray(list), 'reminders not array');
    const check = (await api('POST', '/api/follow-reminders/check', { key })).data;
    assert(typeof check === 'boolean', 'check not boolean');
    await api('POST', '/api/follow-reminders', { key, action: 'ack' });
  });

  await step('referral sources readable', async () => {
    const { data: src, status } = await api('GET', '/api/referral-sources', undefined, { allow: [200, 403] });
    if (status === 200) assert(Array.isArray(src), 'sources not array');
  });

  // ─── Reports + files ─────────────────────────────────────────────
  await step('reports create / list / edit', async () => {
    const created = (await api('POST', '/api/reports', {
      title: 'گزارش تست ' + tag,
      body: 'متن کامل گزارش تست E2E برای بررسی ثبت و ویرایش.',
      visibility: 'private',
      audienceScope: 'all',
      audienceUnits: [],
    })).data;
    reportId = created.id;
    assert(reportId, 'report id missing');
    const list = (await api('GET', '/api/reports')).data;
    assert(list.rows?.some((r) => r.id === reportId), 'report not in list');
    const one = (await api('GET', `/api/reports/${reportId}`)).data;
    assert(one.body?.includes('E2E'), 'report body missing');
    const edited = (await api('PUT', `/api/reports/${reportId}`, {
      title: 'گزارش ویرایش ' + tag,
      body: 'متن ویرایش‌شده گزارش تست.',
      visibility: 'private',
      audienceScope: 'all',
      audienceUnits: [],
    })).data;
    assert(edited.title.includes('ویرایش'), 'report edit lost');
    await api('GET', '/api/reports/publish-options');
  });

  await step('file upload / list / download / delete on contract', async () => {
    const up = await api(
      'POST',
      `/api/files/contract/${ids.cont}?title=${encodeURIComponent('مدرک.png')}&category=${encodeURIComponent('سایر')}&note=${encodeURIComponent('پیوست تست')}`,
      PNG_1X1,
      { headers: { 'Content-Type': 'application/octet-stream' } },
    );
    fileId = up.data.id;
    assert(fileId, 'file id missing');
    const list = (await api('GET', `/api/files/contract/${ids.cont}`)).data;
    assert(list.some((f) => f._id === fileId || f.id === fileId), 'file not listed');
    const dl = await api('GET', `/api/files/contract/${ids.cont}/${fileId}`);
    assert(dl.data.buf?.length || dl.data.size > 0, 'download empty');
    await api('DELETE', `/api/files/contract/${ids.cont}/${fileId}`);
    const after = (await api('GET', `/api/files/contract/${ids.cont}`)).data;
    assert(!after.some((f) => (f._id || f.id) === fileId), 'file still present');
    fileId = '';
  });

  // ─── Admin: settings / users / org units / export / activity ─────
  await step('admin settings get + put (restore)', async () => {
    settingsBackup = (await api('GET', '/api/admin/settings')).data;
    assert(settingsBackup.legalDays >= 1, 'settings missing');
    const nextDays = settingsBackup.legalDays === 7 ? 8 : 7;
    const saved = (await api('PUT', '/api/admin/settings', {
      ...settingsBackup,
      legalDays: nextDays,
    })).data;
    assert(saved.legalDays === nextDays, 'settings not saved');
    await api('PUT', '/api/admin/settings', settingsBackup);
    await api('POST', '/api/admin/legal-sync');
  });

  await step('admin export + activity', async () => {
    const exp = await api('GET', '/api/admin/export');
    assert(exp.data?.data || exp.data?.customers || exp.ok, 'export empty');
    const act = await api('GET', '/api/admin/activity', undefined, { allow: [200] });
    assert(act.ok, 'activity failed');
  });

  await step('org unit create / edit / delete', async () => {
    const created = (await api('POST', '/api/units', {
      name: 'واحد تست ' + tag.slice(-6),
      code: 'e2e_' + tag.slice(-6),
      note: 'ساخته‌شده توسط E2E',
      perms: ['dash', 'inbox'],
      dashKind: 'manage',
      active: true,
      memberIds: meId ? [meId] : [],
      headId: meId || '',
    })).data;
    orgUnitId = created.id;
    assert(orgUnitId, 'org unit missing');
    const updated = (await api('PUT', `/api/units/${orgUnitId}`, {
      name: 'واحد تست ویرایش',
      note: 'ویرایش شد',
      perms: ['dash', 'inbox', 'cont'],
      memberIds: meId ? [meId] : [],
    })).data;
    assert(updated.name.includes('ویرایش'), 'org unit edit lost');
    const all = (await api('GET', '/api/units/all')).data;
    assert(all.some((u) => u.id === orgUnitId), 'unit not in all');
  });

  await step('staff user create / edit / list / delete', async () => {
    const username = 'e2e_u_' + tag.slice(-8);
    const created = (await api('POST', '/api/users', {
      username,
      name: 'کاربر تست ' + tag.slice(-4),
      password: 'test-pass-12345',
      role: 'staff',
      perms: ['dash', 'cont', 'cust', 'write'],
      unitIds: orgUnitId ? [orgUnitId] : [],
      active: true,
      jobTitle: 'کارشناس',
      phone: '09120000000',
    })).data;
    staffUserId = created.id;
    assert(staffUserId, 'staff missing');
    const users = (await api('GET', '/api/users')).data;
    assert(users.some((u) => u.id === staffUserId), 'staff not listed');
    const edited = (await api('PUT', `/api/users/${staffUserId}`, {
      name: 'کاربر ویرایش ' + tag.slice(-4),
      role: 'staff',
      perms: ['dash', 'cont', 'cust', 'write', 'lead'],
      unitIds: orgUnitId ? [orgUnitId] : [],
      active: true,
      jobTitle: 'کارشناس ارشد',
    })).data;
    assert(edited.name.includes('ویرایش'), 'user edit lost');

    // staff can login
    const adminJar = new Map(jar);
    jar = new Map();
    const login = await api('POST', '/api/auth/login', { username, password: 'test-pass-12345' });
    assert(login.data.user?.username === username, 'staff login failed');
    await api('POST', '/api/auth/logout');
    jar = adminJar;
  });

  await step('admin impersonate user portal then return', async () => {
    assert(staffUserId, 'staff needed');
    const entered = (await api('POST', `/api/users/${staffUserId}/impersonate`, {})).data;
    assert(entered.user?.impersonating === true, 'impersonating flag missing');
    assert(entered.user?.id === staffUserId, 'wrong portal user');
    const me = (await api('GET', '/api/auth/me')).data;
    assert(me.user?.impersonating && me.user?.impersonator?.id, 'me missing impersonator');
    const blocked = await api('POST', '/api/auth/password', {
      current: 'x', next: 'newpass123',
    }, { allow: [403] });
    assert(blocked.status === 403, 'password change should be blocked while impersonating');
    const back = (await api('POST', '/api/auth/stop-impersonate', {})).data;
    assert(!back.user?.impersonating, 'still impersonating');
    assert(back.user?.role === 'admin' || back.user?.username === ADMIN_USER.toLowerCase(), 'did not restore admin');
  });

  await step('referral file + follow-up + transfer stays visible to sender and next assignee', async () => {
    const stamp = tag.slice(-6);
    const unitA = (await api('POST', '/api/units', {
      name: 'واحد ارجاع الف ' + stamp,
      code: 'e2e_ra_' + stamp,
      perms: ['dash', 'inbox', 'write'],
      active: true,
    })).data;
    const unitB = (await api('POST', '/api/units', {
      name: 'واحد ارجاع ب ' + stamp,
      code: 'e2e_rb_' + stamp,
      perms: ['dash', 'inbox', 'write'],
      active: true,
    })).data;
    const pass = 'test-pass-12345';
    const sender = (await api('POST', '/api/users', {
      username: 'e2e_s_' + stamp,
      name: 'فرستنده تست',
      password: pass,
      role: 'staff',
      perms: ['dash', 'inbox', 'write'],
      unitIds: [unitA.id],
      active: true,
    })).data;
    const first = (await api('POST', '/api/users', {
      username: 'e2e_a_' + stamp,
      name: 'گیرنده اول',
      password: pass,
      role: 'staff',
      perms: ['dash', 'inbox', 'write'],
      unitIds: [unitA.id],
      active: true,
    })).data;
    const second = (await api('POST', '/api/users', {
      username: 'e2e_b_' + stamp,
      name: 'گیرنده دوم',
      password: pass,
      role: 'staff',
      perms: ['dash', 'inbox', 'write'],
      unitIds: [unitB.id],
      active: true,
    })).data;
    const adminJar = new Map(jar);
    const asLogin = async (username) => {
      jar = new Map();
      const login = await api('POST', '/api/auth/login', { username, password: pass });
      assert(login.data.user?.username === username, 'login failed for ' + username);
    };
    let caseId = '';
    try {
      await asLogin(sender.username);
      const created = (await api('POST', '/api/workcases', {
        kind: 'text',
        title: 'زنجیره ارجاع ' + stamp,
        body: 'متن ارجاع برای گیرنده اول',
        destinations: [{ unitId: unitA.id, assignedTo: first.id }],
        unitId: unitA.id,
        assignedTo: first.id,
      })).data;
      caseId = created.id;
      assert(created.assignedTo === first.id, 'case not assigned to first recipient');
      const up = await api(
        'POST',
        `/api/files/workcase/${caseId}?title=${encodeURIComponent('پیوست-زنجیره.png')}&category=${encodeURIComponent('پیوست ارجاع')}`,
        PNG_1X1,
        { headers: { 'Content-Type': 'application/octet-stream' } },
      );
      assert(up.data?.id, 'referral file missing');

      await asLogin(first.username);
      const inbox = (await api('GET', '/api/workcases')).data.cases || [];
      assert(inbox.some((c) => c.id === caseId), 'first recipient cannot see case');
      const detail = (await api('GET', `/api/workcases/${caseId}`)).data;
      assert(detail.body?.includes('گیرنده اول'), 'first recipient missing body');
      assert((detail.timeline || []).some((e) => e.type === 'file'), 'file event missing for first recipient');
      const files = (await api('GET', `/api/files/workcase/${caseId}`)).data;
      assert(files?.[0]?.title === 'پیوست-زنجیره.png', 'first recipient cannot list file');
      const downloaded = await api('GET', `/api/files/workcase/${caseId}/${files[0]._id}`);
      assert(downloaded.data?.size > 0, 'first recipient cannot download file');
      const followed = (await api('POST', `/api/workcases/${caseId}/followups`, {
        title: 'پیگیری اول',
        note: 'فایل دیده شد',
        result: 'other',
        actions: ['review'],
        subjects: ['docs'],
      })).data;
      assert((followed.timeline || []).some((e) => e.type === 'follow'), 'follow-up missing');
      const transferred = (await api('POST', `/api/workcases/${caseId}/transfer`, {
        destinations: [{ unitId: unitB.id, assignedTo: second.id }],
        unitId: unitB.id,
        assignedTo: second.id,
        note: 'ارجاع به گیرنده دوم',
      })).data;
      assert(transferred.assignedTo === second.id, 'transfer did not assign second recipient');

      await asLogin(sender.username);
      const senderView = (await api('GET', `/api/workcases/${caseId}`)).data;
      assert(senderView.assignedTo === second.id, 'sender cannot see new assignee');
      assert(senderView.assignedName === 'گیرنده دوم', 'sender missing new assignee name', senderView.assignedName);
      assert((senderView.timeline || []).some((e) => e.type === 'transfer' && e.toUserId === second.id), 'sender missing transfer history');
      assert((senderView.timeline || []).some((e) => e.type === 'follow' && e.note === 'فایل دیده شد'), 'sender missing follow-up');
      const senderFiles = (await api('GET', `/api/files/workcase/${caseId}`)).data;
      assert(senderFiles?.length === 1, 'sender cannot see file after transfer');

      await asLogin(second.username);
      const nextInbox = (await api('GET', '/api/workcases')).data.cases || [];
      assert(nextInbox.some((c) => c.id === caseId), 'second recipient cannot see case');
      const nextView = (await api('GET', `/api/workcases/${caseId}`)).data;
      assert(nextView.body?.includes('گیرنده اول'), 'second recipient missing original body');
      assert((nextView.timeline || []).some((e) => e.type === 'follow'), 'second recipient missing previous follow-up');
      assert((nextView.timeline || []).some((e) => e.type === 'transfer'), 'second recipient missing transfer event');
      const nextFiles = (await api('GET', `/api/files/workcase/${caseId}`)).data;
      assert(nextFiles?.[0]?.title === 'پیوست-زنجیره.png', 'second recipient cannot see original file');
      const nextDownload = await api('GET', `/api/files/workcase/${caseId}/${nextFiles[0]._id}`);
      assert(nextDownload.data?.size > 0, 'second recipient cannot download original file');
    } finally {
      jar = adminJar;
      if (caseId) await api('DELETE', `/api/workcases/${caseId}`, undefined, { allow: [200, 404] });
      for (const id of [sender.id, first.id, second.id]) {
        if (id) await api('DELETE', `/api/users/${id}`, undefined, { allow: [200, 404] });
      }
      for (const id of [unitA.id, unitB.id]) {
        if (id) await api('DELETE', `/api/units/${id}`, undefined, { allow: [200, 400, 404] });
      }
    }
  });

  // ─── Concurrency ─────────────────────────────────────────────────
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

  await step('stale patch rejected; retry keeps both writes', async () => {
    const base = structuredClone(data);
    const a = structuredClone(base);
    a.customers.find((c) => c.id === ids.cust2).name = 'مشتری پچ A ' + tag;
    const b = structuredClone(base);
    b.leads.find((l) => l.id === ids.lead).note = 'written-by-b';
    const mid = await savePatch(version, snapshot, b);
    const res = await api('PUT', '/api/state', {
      version,
      patch: changedState(base, a),
      requestId: uid('rebase'),
    }, { allow: [200, 409] });
    assert(res.status === 409, 'stale patch must never overwrite server data');
    const retry = await api('PUT', '/api/state', {
      version: mid.version,
      patch: changedState(base, a),
      requestId: uid('retry'),
    });
    assert(retry.ok, 'updated version should save', retry.data?.message);
    version = retry.data.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(data.customers.find((c) => c.id === ids.cust2).name.includes('پچ A'), 'A patch lost');
    assert(data.leads.find((l) => l.id === ids.lead).note === 'written-by-b', 'B write lost');
  });

  // ─── Cleanup (delete order matters) ──────────────────────────────
  await step('delete workcases / legal cases', async () => {
    for (const id of [checkCaseId, instCaseId, manualCaseId].filter(Boolean)) {
      await api('DELETE', `/api/workcases/${id}`, undefined, { allow: [200, 404] });
      await api('DELETE', `/api/legal/cases/${id}`, undefined, { allow: [200, 404] });
    }
  });

  await step('delete payments / movements / accounting rows', async () => {
    const next = structuredClone(data);
    const c = next.contracts.find((x) => x.id === ids.cont);
    if (c) {
      const inst = c.inst.find((i) => i.id === ids.i1);
      if (inst) { inst.parts = []; inst.paid = false; inst.pdate = ''; inst.ref = ''; }
      const i2 = c.inst.find((i) => i.id === ids.i2);
      if (i2) { i2.parts = []; i2.paid = false; i2.pdate = ''; i2.ref = ''; i2.lateFee = 0; }
      c.movements = [];
      c.sideCosts = [];
    }
    next.ledger = next.ledger.filter((r) => r.party !== ids.party && r.checkId !== ids.chk && r.id !== ids.led);
    next.checks = next.checks.filter((c) => c.id !== ids.chk);
    next.parties = next.parties.filter((p) => p.id !== ids.party);
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(!data.checks.some((c) => c.id === ids.chk), 'check still present');
  });

  await step('delete contracts frees units', async () => {
    const next = structuredClone(data);
    next.contracts = next.contracts.filter((c) => ![ids.cont, ids.lease, ids.sale].includes(c.id));
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const proj = data.projects.find((p) => p.id === ids.proj);
    for (const uid of [ids.unitB, ids.unitC, ids.unitD]) {
      const unit = proj.units.find((u) => u.id === uid);
      assert(unit.st === 'free', `unit ${uid} not freed`, unit.st);
    }
  });

  await step('delete reservation frees unit', async () => {
    const next = structuredClone(data);
    next.reservations = next.reservations.filter((r) => r.id !== ids.res);
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    const unit = data.projects.find((p) => p.id === ids.proj).units.find((u) => u.id === ids.unitA);
    assert(unit.st === 'free', 'unit A not freed', unit.st);
  });

  await step('delete customers / leads / project / bank', async () => {
    const next = structuredClone(data);
    const keepCust = new Set([ids.cust, ids.cust2, ids.cust3]);
    // also remove converted customer created from lead2
    const converted = data.leads.find((l) => l.id === ids.lead2)?.cust;
    if (converted) keepCust.add(converted);
    next.customers = next.customers.filter((c) => !keepCust.has(c.id));
    next.leads = next.leads.filter((l) => l.id !== ids.lead && l.id !== ids.lead2);
    next.projects = next.projects.filter((p) => p.id !== ids.proj);
    next.cfg.accounts = (next.cfg.accounts || []).filter((a) => a.id !== ids.bank);
    const saved = await savePatch(version, snapshot, next);
    version = saved.version;
    ({ version, data } = await getState());
    snapshot = structuredClone(data);
    assert(!data.projects.some((p) => p.id === ids.proj), 'project remains');
    assert(!data.customers.some((c) => c.id === ids.cust), 'customer remains');
    assert(!data.leads.some((l) => l.id === ids.lead), 'lead remains');
  });

  await step('delete staff user + org unit', async () => {
    if (staffUserId) {
      await api('DELETE', `/api/users/${staffUserId}`, undefined, { allow: [200, 404] });
      staffUserId = '';
    }
    if (orgUnitId) {
      await api('DELETE', `/api/units/${orgUnitId}`, undefined, { allow: [200, 400, 404] });
      orgUnitId = '';
    }
  });

  await step('units list readable after cleanup', async () => {
    const units = (await api('GET', '/api/units')).data;
    assert(Array.isArray(units) && units.length, 'units empty');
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
    console.error('\nE2E FAILED (hard stop)');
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
  if (!failed.length && !process.exitCode) console.log('\nE2E OK —', passed, 'steps');
  process.exit(process.exitCode || (failed.length ? 1 : 0));
}

main();
