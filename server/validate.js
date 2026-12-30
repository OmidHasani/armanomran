import settlementIndex from './settlement.cjs';
import {validateChecks} from './payment-checks.js';
import sanitizeHtml from 'sanitize-html';
import { z } from 'zod';
import { todayJ, toDate } from './dates.js';

export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function normalizeDigits(s) {
  return String(s ?? '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function digitsOnly(s) {
  return normalizeDigits(s).replace(/\D/g, '');
}

export function canonRef(s) {
  return normalizeDigits(String(s ?? ''))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, '')
    .replace(/[,٬،]/g, '')
    .toLowerCase();
}

export function trailingNumber(value) {
  const match = normalizeDigits(String(value ?? '')).match(/(\d+)\s*$/);
  return match ? Number(match[1]) : 0;
}

const id = z.string().regex(/^[a-z0-9]{4,32}$/i, 'شناسه نامعتبر است');
const docNo = z.string().trim().regex(/^[\u0600-\u06FFa-zA-Z0-9_\-\/\s]{1,40}$/, 'شماره سند نامعتبر است');
const text = (max) => z.string().trim().max(max).default('');

function asNumber(max = 1e15) {
  return z.preprocess((value) => {
    if (typeof value === 'string') {
      const n = Number(normalizeDigits(value).replace(/[,٬،\s]/g, ''));
      return Number.isFinite(n) ? n : value;
    }
    return value;
  }, z.number().finite().min(0).max(max));
}

function padDate(value) {
  if (typeof value !== 'string') return value;
  const raw = normalizeDigits(value).trim().replace(/-/g, '/');
  const match = raw.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) return raw;
  return `${match[1]}/${match[2].padStart(2, '0')}/${match[3].padStart(2, '0')}`;
}

const dateRe = /^(1[3-5]\d{2})\/(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])$/;
const timeRe = /^([01]\d|2[0-3]):([0-5]\d)$/;
function padTime(value) {
  if (value == null || value === '') return '';
  const raw = normalizeDigits(String(value)).trim();
  const match = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return raw;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}
const jtimeOrEmpty = z.preprocess(padTime, z.string().refine((value) => value === '' || timeRe.test(value), 'ساعت نامعتبر است'));
function calendarDate(value){
  if(!dateRe.test(value))return false;
  const [year,month]=value.split('/').map(Number);
  return toDate(value)<toDate(month===12?(year+1)+'/01/01':year+'/'+(month+1)+'/01');
}
const jdate = z.preprocess(padDate, z.string().refine(calendarDate, 'تاریخ نامعتبر است'));
const jdateOrEmpty = z.preprocess((value) => {
  if (value == null || value === '') return '';
  return padDate(value);
}, z.string().refine((value) => value === '' || calendarDate(value), 'تاریخ نامعتبر است'));

function cleanDoc(html) {
  if (!html) return '';
  return sanitizeHtml(String(html), {
    allowedTags: ['p', 'b', 'strong', 'i', 'em', 'u', 'br', 'div', 'span', 'h3', 'h4', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'ul', 'ol', 'li'],
    allowedAttributes: {
      td: ['colspan', 'rowspan'],
      th: ['colspan', 'rowspan'],
    },
  }).slice(0, 500000);
}

const unitSchema = z.object({
  id,
  no: text(40),
  floor: text(40),
  kind: text(40),
  area: asNumber(1e7),
  ppm: asNumber(),
  total: asNumber(),
  ppmRaw: asNumber().default(0).optional(),
  totalRaw: asNumber().default(0).optional(),
  st: z.enum(['free', 'res', 'sold']),
  block: text(80),
  rooms: asNumber(100).default(0).optional(),
  face: text(40),
  parking: z.boolean().default(false).optional(),
  parkingCount: asNumber(100).default(0).optional(),
  storage: z.boolean().default(false).optional(),
  storageCount: asNumber(100).default(0).optional(),
  storageArea: asNumber(1e5).default(0).optional(),
  handReady: z.boolean().default(false).optional(),
  handDate: jdateOrEmpty.default(''),
});

const projectSchema = z.object({
  accountId: text(32).optional(),
  id,
  name: z.string().trim().min(1).max(200),
  addr: text(500),
  note: text(4000),
  vcName: text(200),
  vcPhone: text(30),
  vcNote: text(1000),
  units: z.array(unitSchema).max(5000).default([]),
});

const KYC_KEYS = [
  'تصویر کارت ملی',
  'تصویر شناسنامه',
  'شبا/حساب بانکی متعلق به خود مشتری',
  'نشانی و شماره تماس تأییدشده',
  'فرم اعلام پرداخت امضاشده',
];

const birthDate = jdateOrEmpty.refine((value) => {
  if (!value) return true;
  const [year, month] = value.split('/').map(Number);
  const nextMonth = month === 12 ? `${year + 1}/01/01` : `${year}/${month + 1}/01`;
  return dateRe.test(value) && year >= 1301 && value <= todayJ() && toDate(value) < toDate(nextMonth);
}, 'تاریخ تولد نامعتبر است').optional();

const customerSchema = z.object({
  id,
  name: z.string().trim().min(1).max(200),
  nick: text(80),
  postal: z.string().trim().transform(normalizeDigits).pipe(z.string().regex(/^(?:[0-9]{10})?$/,'کد پستی باید ده رقم باشد')).optional(),
  father: text(200),
  nid: z.string().trim().min(1).max(30),
  bc: text(30),
  birth: birthDate,
  phone: z.string().trim().min(3).max(30),
  addr: text(1000),
  kyc: z.record(z.boolean()).optional(),
  notes: z.array(z.object({
    d: jdate,
    t: z.string().trim().min(1).max(4000),
    by: z.string().trim().max(200).default(''),
  })).max(1000).optional(),
});

const optionalPct = z.preprocess((value) => {
  if (value == null || value === '') return undefined;
  if (typeof value === 'string') {
    const n = Number(normalizeDigits(value).replace(/[,٬،\s]/g, ''));
    return Number.isFinite(n) ? n : value;
  }
  return value;
}, z.number().finite().min(0).max(100).optional());

const paymentCheck = id.optional();
const payActor = {
  by: text(200).optional(),
  time: text(20).optional(),
  editedBy: text(200).optional(),
  editedAt: jdateOrEmpty.optional(),
  editedTime: text(20).optional(),
};
const instSchema = z.object({
  year: z.coerce.string().regex(/^[1-9]\d{0,2}$/).optional(),
  series: z.string().trim().max(40).optional(),
  parts: z.array(z.object({id, paymentCheck, reservePayId:text(80).optional(), accountId:text(32).optional(), amt:z.number().int().positive().max(1e15), date:jdate, ref:text(80), owner:id, name:text(200), fee:asNumber().default(0), note:text(1000), batch:id.optional(), batchTotal:z.number().int().positive().max(1e15).optional(), ...payActor})).max(200).optional(),
  id,
  title: z.string().trim().max(200).default(''),
  amt: asNumber(),
  date: jdateOrEmpty.default(''),
  paid: z.boolean(),
  pdate: jdateOrEmpty.default(''),
  ref: z.string().trim().max(80).default(''),
  kind: z.preprocess((value) => (value == null || value === '' ? '' : String(value).trim()), z.string().max(20)).optional(),
  latePctDaily: optionalPct,
  lateDays: asNumber(1e6).default(0).optional(),
  lateCalc: asNumber().default(0).optional(),
  lateFee: asNumber().default(0).optional(),
  lateNote: text(1000),
});

const qarzPaySchema = z.object({
  accountId:text(32).optional(),
  id: z.string().trim().max(32).default(''),
  amt: asNumber(),
  date: jdateOrEmpty.default(''),
  bank: text(120),
  ref: text(80),
});

const contractDocFields = z.object({
  title: text(20),
  birth: text(40),
  addr: text(1000),
  phone: text(30),
  loc: text(500),
  area: text(40),
  floor: text(40),
  unitNo: text(40),
  start: jdateOrEmpty.default(''),
  end: jdateOrEmpty.default(''),
  handDate: jdateOrEmpty.default(''),
  qarzTotal: asNumber().default(0),
  qarzPays: z.array(qarzPaySchema).max(100).default([]),
  payDayLabel: text(40),
  coolDays: text(40),
  qarzRefundCount: text(20),
  payBank: text(80),
  payCard: text(40),
  paySheba: text(40),
  payAcct: text(40),
  payName: text(120),
  postal: text(20),
  block: text(40),
  landAddr: text(500),
  chequeNo: text(80),
  delayFineDaily: asNumber().optional(),
  delayExtraDays: text(40),
});

const movementSchema = z.object({
  paymentCheck,
  id, type:z.enum(['in','out']), date:jdate, amt:z.number().int().positive().max(1e15),
  ref:z.string().trim().min(1).max(80), accountId:text(32), note:z.string().trim().min(1).max(500),
  ...payActor,
});
const payPromiseSchema = z.object({
  id,
  section: z.enum(['deposit', 'installment', 'cash', 'general']),
  amt: z.number().int().positive().max(1e15),
  date: jdate,
  note: text(500),
  instId: z.union([id, z.literal('')]).optional().default(''),
  status: z.enum(['open', 'collected']).default('open'),
  receiptId: z.union([id, z.literal('')]).optional().default(''),
  movementId: z.union([id, z.literal('')]).optional().default(''),
  collectedAmt: asNumber().default(0).optional(),
  collectedDate: jdateOrEmpty.default(''),
  ...payActor,
});
const sideCostSchema = z.object({
  paymentCheck,
  id,
  kind: z.enum(['fee', 'transfer', 'affidavit', 'other']),
  date: jdate,
  amt: z.number().int().positive().max(1e15),
  ref: z.string().trim().min(1).max(80),
  accountId: text(32),
  note: z.string().trim().min(1).max(500),
  ...payActor,
});
const contractSchema = z.object({
  movements:z.array(movementSchema).max(10000).optional(),
  payPromises: z.array(payPromiseSchema).max(500).optional(),
  sideCosts: z.array(sideCostSchema).max(10000).optional(),
  sourceFields: z.record(z.string().regex(/^[a-zA-Z0-9_-]{1,140}$/),text(1000)).optional(),
  installBudget:asNumber().optional(),
  owners: z.array(z.object({customer:id,share:z.number().int().min(1).max(6000)})).min(1).max(100).optional(),
  reservationId: z.union([id,z.literal('')]).optional(),
  transfers: z.array(z.object({date:jdate,from:id,to:id,fromName:text(200),toName:text(200),by:text(200)})).max(200).optional(),
  // کلید نرخ سالانه: شماره گروه اقساط (۱،۲،…) یا سال شمسی قدیمی برای سازگاری
  rates: z.record(z.string().regex(/^(?:1[3-5]\d{2}|[1-9]\d{0,2})$/),asNumber()).optional(),
  depositLabel: z.enum(['پیش‌پرداخت','قرض‌الحسنه']).optional(),
  accountId: text(32).optional(),
  id,
  no: docNo,
  type: z.enum(['lease', 'partner', 'invest', 'sale']),
  cust: id,
  proj: id,
  unit: id,
  date: jdate,
  total: asNumber(),
  baseTotal: asNumber().default(0).optional(),
  extraOn: z.boolean().default(false).optional(),
  extraPct: asNumber(100).default(0).optional(),
  extraAmt: asNumber().default(0).optional(),
  profitOn: z.boolean().default(false).optional(),
  profitPct: asNumber(100).default(0).optional(),
  profitAmt: asNumber().default(0).optional(),
  dur: z.preprocess((value) => value == null ? '' : String(value), z.string().trim().max(40)),
  note: text(4000),
  latePctDaily: asNumber(100).default(0).optional(),
  auto: z.boolean().optional(),
  autoMode: z.enum(['off', 'all', 'year']).optional(),
  scheduleAnchor: jdateOrEmpty.default(''),
  inst: z.array(instSchema).max(500).default([]),
  fac: z.array(z.object({
    t: z.string().trim().max(80),
    cost: asNumber(),
    done: z.boolean(),
  })).max(30).optional(),
  hand: text(80),
  doc: contractDocFields.optional(),
  ed: z.record(z.string().regex(/^[a-z0-9_]{1,40}$/i), z.string().max(500000)).optional(),
});

const paySchema = z.object({
  paymentCheck,
  accountId:text(32).optional(),
  id: docNo,
  amt: asNumber(),
  date: jdate,
  ref: z.string().trim().min(1).max(80),
  acct: text(40),
  payer: text(200),
  tp: z.boolean().default(false),
  rel: text(200),
  appv: text(200),
  s: z.enum(['ok', 'used', 'ref', 'closed']).default('ok'),
});

const reservationSchema = z.object({
  sourceFields: z.record(z.string().regex(/^[a-zA-Z0-9_-]{1,140}$/),text(1000)).optional(),
  plannedCash:asNumber().optional(),plannedInstallments:asNumber().optional(),
  id,
  no: docNo,
  cust: id,
  proj: id,
  unit: id,
  need: asNumber(),
  fine: asNumber(),
  deadline: jdate,
  date: jdate,
  st: z.enum(['active', 'cancelling', 'cancel', 'conv']),
  pays: z.array(paySchema).max(200).default([]),
  by: text(200),
  appr: text(200),
  log: z.array(z.object({
    d: jdate,
    h: z.string().regex(/^\d{2}:\d{2}$/),
    by: z.string().trim().max(200).default(''),
    t: z.string().trim().max(4000).default(''),
  })).max(500).default([]),
  cancel: z.object({
    reason: z.string().trim().min(1).max(2000),
    date: jdate,
    fine: asNumber(),
    refund: asNumber(),
    h: z.array(z.object({
      s: z.number().int().min(0).max(20),
      d: jdate,
      by: z.string().trim().max(200).default(''),
      doc: z.string().trim().max(80).default(''),
    })).max(20).default([]),
  }).optional(),
  doc: z.object({
    title: text(20),
    total: asNumber().optional(),
    loc: text(500),
    floor: text(40),
    unitNo: text(40),
    fromBank: text(80),
    supportPhone: text(30),
    finalAmount: asNumber().optional(),
    finalDate: jdateOrEmpty.optional(),
    refundMonths: asNumber().optional(),
    schedule: z.array(z.object({
      amt: asNumber().default(0),
      date: jdateOrEmpty.default(''),
      payName:text(120).optional(),payBank:text(80).optional(),payCard:text(40).optional(),paySheba:text(40).optional(),payAcct:text(40).optional(),
    })).max(200).default([]),
    payBank: text(80),
    payCard: text(40),
    paySheba: text(40),
    payAcct: text(40),
    payName: text(120),
  }).partial().optional(),
  ed: z.record(z.string().regex(/^[a-z0-9_]{1,40}$/i), z.string().max(500000)).optional(),
});

const appointmentSchema = z.object({
  id,
  title: z.string().trim().min(1).max(200),
  kind: z.preprocess((value) => value == null || value === '' ? 'meeting' : value, z.enum(['visit', 'meeting', 'call', 'signing', 'follow', 'other'])),
  date: jdate,
  start: jtimeOrEmpty.default(''),
  end: jtimeOrEmpty.default(''),
  place: text(300),
  placeKind: z.preprocess((value) => value == null || value === '' ? 'office' : value, z.enum(['office', 'project', 'customer', 'online', 'other'])),
  status: z.preprocess((value) => value == null || value === '' ? 'scheduled' : value, z.enum(['scheduled', 'confirmed', 'done', 'cancelled', 'noshow'])),
  withKind: z.preprocess((value) => value == null || value === '' ? 'cust' : value, z.enum(['cust', 'lead', 'other'])),
  cust: z.preprocess((value) => (value == null || value === '' ? '' : value), z.union([id, z.literal('')])).default(''),
  lead: z.preprocess((value) => (value == null || value === '' ? '' : value), z.union([id, z.literal('')])).default(''),
  whoName: text(200),
  whoPhone: text(30),
  host: text(200),
  hostId: text(40),
  guests: text(500),
  proj: z.preprocess((value) => (value == null || value === '' ? '' : value), z.union([id, z.literal('')])).default(''),
  unit: z.preprocess((value) => (value == null || value === '' ? '' : value), z.union([id, z.literal('')])).default(''),
  note: text(4000),
  result: text(4000),
  by: text(200),
  log: z.array(z.object({
    d: jdate,
    h: z.string().trim().max(10).default(''),
    by: text(200),
    t: z.string().trim().min(1).max(4000),
  })).max(500).default([]),
});

const leadSchema = z.object({
  id,
  name: z.string().trim().min(1).max(200),
  phone: z.string().trim().min(3).max(30),
  src: text(40),
  proj: z.string().trim().max(40).default(''),
  stage: z.preprocess((value) => value == null || value === '' ? 0 : Number(value), z.number().int().min(0).max(9)),
  next: jdateOrEmpty.default(''),
  loan: z.preprocess((value) => value === '' || value == null ? 'no' : value, z.enum(['yes', 'no'])),
  rep: text(200),
  note: text(4000),
  cust: z.string().trim().max(40).default(''),
  vcName: text(200),
  vcPhone: text(30),
  visitAt: jdateOrEmpty.default(''),
  visitDoneAt: jdateOrEmpty.default(''),
  h: z.array(z.object({
    id: z.string().trim().max(40).optional(),
    d: jdate,
    h: z.string().trim().max(10).default(''),
    by: text(200),
    from: z.preprocess((value) => value == null || value === '' ? undefined : Number(value), z.number().int().min(0).max(9).optional()),
    s: z.number().int().min(0).max(9),
    note: text(4000),
    kind: text(40),
    vcName: text(200),
    vcPhone: text(30),
    visitAt: jdateOrEmpty.default(''),
  })).max(500).default([]),
});

const partySchema = z.object({
  id,
  name: z.string().trim().min(1).max(200),
  kind: z.enum(['cust', 'staff', 'contractor', 'org']),
  title: text(120),
  phone: text(30),
  nid: text(30),
  custId: z.preprocess((value) => (value == null || value === '' ? '' : value), z.union([id, z.literal('')])).default(''),
  note: text(4000),
});

const ledgerSchema = z.object({
  accountId:text(32).optional(),
  id,
  party: id,
  date: jdate,
  time: jtimeOrEmpty.default(''),
  type: z.enum(['in', 'out']),
  amt: asNumber(),
  desc: text(2000),
  ref: text(80),
  by: text(200),
  source: z.preprocess((value) => (value == null || value === '' ? 'manual' : value), z.enum(['manual', 'check'])).default('manual'),
  checkId: z.preprocess((value) => (value == null || value === '' ? '' : value), z.union([id, z.literal('')])).default(''),
});

const checkSchema = z.object({
  accountId:text(32).optional(),
  id,
  type: z.enum(['in', 'out']),
  party: id,
  amt: asNumber(),
  checkDate: jdateOrEmpty.default(''),
  dueDate: jdateOrEmpty.default(''),
  regDate: jdate,
  regTime: jtimeOrEmpty.default(''),
  bank: text(80),
  branch: text(120),
  sayad: text(40),
  serial: text(40),
  accountNo: text(40),
  holder: text(200),
  status: z.enum(['pending', 'cleared', 'bounced', 'returned', 'cancelled']).default('pending'),
  desc: text(2000),
  note: text(4000),
  by: text(200),
  ledgerId: z.preprocess((value) => (value == null || value === '' ? '' : value), z.union([id, z.literal('')])).default(''),
});

const stateSchema = z.object({
  projects: z.array(projectSchema).max(500).default([]),
  customers: z.array(customerSchema).max(20000).default([]),
  contracts: z.array(contractSchema).max(20000).default([]),
  reservations: z.array(reservationSchema).max(20000).default([]),
  leads: z.array(leadSchema).max(50000).default([]),
  appointments: z.array(appointmentSchema).max(50000).default([]),
  parties: z.array(partySchema).max(20000).default([]),
  ledger: z.array(ledgerSchema).max(100000).default([]),
  checks: z.array(checkSchema).max(50000).default([]),
  cfg: z.object({
    drafts: z.array(z.object({id,values:z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{0,30}$/),z.union([z.string().max(4000),z.boolean(),z.number().finite()]))})).max(500).optional(),
    accounts: z.array(z.object({id,bank:text(100),holder:text(160),iban:text(32),card:text(24),number:text(40),branch:text(80)})).max(300).optional(),
    fine: asNumber().optional(),
    days: z.preprocess((value) => value == null || value === '' ? undefined : Number(value), z.number().int().min(1).max(3650).optional()),
  }).default({}),
  me: text(200),
  pn: z.preprocess((value) => value == null || value === '' ? 1000 : Number(value), z.number().int().min(0).max(1e9)),
  cn: z.preprocess((value) => value == null || value === '' ? 1000 : Number(value), z.number().int().min(0).max(1e9)),
  rn: z.preprocess((value) => value == null || value === '' ? 1000 : Number(value), z.number().int().min(0).max(1e9)),
}).strip();

function instPromiseSection(inst) {
  if (!inst) return '';
  if (inst.kind === 'deposit' || /پیش.?پرداخت|قرض.?الحسنه/.test(inst.title || '')) return 'deposit';
  if (inst.kind === 'lump' || /الباقی|نقدی|یکجا|تسویه\s*نهایی/.test(inst.title || '')) return 'cash';
  return 'installment';
}
function instPromiseReceipts(inst) {
  if (Array.isArray(inst?.parts) && inst.parts.length) return inst.parts;
  if (inst?.paid) return [{ id: inst.id, amt: inst.amt, date: inst.pdate || inst.date || '' }];
  return [];
}
function derivePayPromises(contract) {
  const rows = contract.payPromises || [];
  if (!rows.length) return;
  assertUnique(rows, 'شناسه وعده پرداخت');
  const instById = new Map((contract.inst || []).map((row) => [row.id, row]));
  const moveById = new Map((contract.movements || []).map((row) => [row.id, row]));
  for (const promise of rows) {
    if (!(promise.amt > 0)) throw new AppError('مبلغ وعده پرداخت باید مثبت باشد');
    if (promise.section === 'general') {
      promise.instId = '';
      promise.receiptId = '';
      const movement = promise.movementId ? moveById.get(promise.movementId) : null;
      if (movement && movement.type === 'in') {
        promise.status = 'collected';
        promise.collectedAmt = movement.amt;
        promise.collectedDate = movement.date || '';
      } else {
        promise.status = 'open';
        promise.movementId = '';
        promise.collectedAmt = 0;
        promise.collectedDate = '';
      }
      continue;
    }
    promise.movementId = '';
    const inst = promise.instId ? instById.get(promise.instId) : null;
    if (promise.instId && (!inst || instPromiseSection(inst) !== promise.section)) promise.instId = '';
    const linked = promise.instId ? instById.get(promise.instId) : null;
    const receipts = linked ? instPromiseReceipts(linked) : [];
    const receipt = promise.receiptId ? receipts.find((row) => row.id === promise.receiptId) : null;
    if (receipt) {
      promise.status = 'collected';
      promise.collectedAmt = receipt.amt;
      promise.collectedDate = receipt.date || '';
    } else {
      promise.status = 'open';
      promise.receiptId = '';
      promise.collectedAmt = 0;
      promise.collectedDate = '';
    }
  }
}

function assertUnique(items, label) {
  const seen = new Set();
  for (const item of items) {
    if (seen.has(item.id)) throw new AppError(`${label} تکراری است`);
    seen.add(item.id);
  }
}

function assertUniqueNo(items, label) {
  const seen = new Set();
  for (const item of items) {
    const key = canonRef(item.no);
    if (seen.has(key)) throw new AppError(`${label} تکراری است`);
    seen.add(key);
  }
}

function cleanEd(ed) {
  if (!ed || typeof ed !== 'object') return undefined;
  const next = {};
  for (const [key, value] of Object.entries(ed)) {
    if (!/^[a-z0-9_]{1,40}$/i.test(key)) continue;
    if (typeof value === 'string' && value.trim()) next[key] = cleanDoc(value);
  }
  return Object.keys(next).length ? next : undefined;
}

function cleanKyc(kyc) {
  if (!kyc || typeof kyc !== 'object') return undefined;
  const next = {};
  for (const key of KYC_KEYS) {
    if (kyc[key]) next[key] = true;
  }
  return Object.keys(next).length ? next : undefined;
}

const COLLECTION_LIMITS = {
  projects: 500,
  customers: 20000,
  contracts: 20000,
  reservations: 20000,
  leads: 50000,
  appointments: 50000,
  parties: 20000,
  ledger: 100000,
  checks: 50000,
};

export function validateState(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  for (const [key, max] of Object.entries(COLLECTION_LIMITS)) {
    if (Array.isArray(source[key]) && source[key].length > max) {
      throw new AppError('حجم داده بیش از حد مجاز است');
    }
  }
  const parsed = stateSchema.safeParse(source);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    console.error('State validation failed:', parsed.error.issues.slice(0, 6));
    throw new AppError(`داده نامعتبر است${issue?.path?.length ? ': ' + issue.path.join('.') : ''}`);
  }
  const data = parsed.data;
  assertUnique(data.projects, 'شناسه پروژه');
  assertUnique(data.customers, 'شناسه مشتری');
  assertUnique(data.contracts, 'شناسه قرارداد');
  assertUnique(data.reservations, 'شناسه رزرو');
  assertUnique(data.leads, 'شناسه سرنخ');
  assertUnique(data.appointments, 'شناسه قرار ملاقات');
  assertUnique(data.parties, 'شناسه شخص حسابداری');
  assertUnique(data.ledger, 'شناسه تراکنش حسابداری');
  assertUnique(data.checks, 'شناسه چک');
  assertUniqueNo(data.contracts, 'شماره قرارداد');
  assertUniqueNo(data.reservations, 'شماره رزرو');

  const nids = new Set();
  const phones = new Set();
  for (const customer of data.customers) {
    customer.nid = digitsOnly(customer.nid);
    customer.phone = digitsOnly(customer.phone);
    customer.bc = digitsOnly(customer.bc);
    if (customer.nid.length < 8 || customer.nid.length > 14) {
      throw new AppError(`کد ملی «${customer.name}» معتبر نیست`);
    }
    if (customer.phone.length < 8 || customer.phone.length > 15) {
      throw new AppError(`شماره همراه «${customer.name}» معتبر نیست`);
    }
    if (nids.has(customer.nid)) {
      throw new AppError(`کد ملی «${customer.nid}» تکراری است و برای بیش از یک مشتری ثبت شده`);
    }
    nids.add(customer.nid);
    if (phones.has(customer.phone)) {
      throw new AppError(`شماره تماس «${customer.phone}» تکراری است و برای بیش از یک مشتری ثبت شده`);
    }
    phones.add(customer.phone);
    customer.kyc = cleanKyc(customer.kyc);
    if (customer.notes?.length) {
      customer.notes = customer.notes.slice(-1000);
    } else {
      delete customer.notes;
    }
  }

  for (const project of data.projects) {
    const unitIds = new Set();
    for (const unit of project.units) {
      if (unitIds.has(unit.id)) throw new AppError(`شماره داخلی واحد در پروژه ${project.name} تکراری است`);
      unitIds.add(unit.id);
      if (!(unit.area > 0)) throw new AppError(unit.area === 0 ? 'متراژ صفر است' : 'متراژ را وارد کنید');
    }
  }

  const projectMap = new Map(data.projects.map((project) => [project.id, project]));
  const customerIds = new Set(data.customers.map((customer) => customer.id));
  const instIds = new Set();
  const payIds = new Set();
  const banks=data.cfg.accounts||[];
  assertUnique(banks,'شناسه حساب بانکی');
  assertUnique(data.cfg.drafts||[],'شناسه پیش‌نویس');
  const bankIds=new Set(banks.map(a=>a.id));
  const checkBank=item=>{
    if(item.accountId&&!bankIds.has(item.accountId))throw new AppError('حساب بانکی انتخاب‌شده پیدا نشد');
  };
  for(const items of [data.projects,data.contracts,data.ledger,data.checks])items.forEach(checkBank);
  const refs = new Map();

  const rememberRef = (ref, source, share = '') => {
    const key = canonRef(ref);
    if (!key) return;
    const prev = refs.get(key);
    if (prev) {
      if (share && prev.share === share) return;
      throw new AppError(`شماره پیگیری «${ref}» تکراری است؛ ثبت قبلی: ${prev.source}، ثبت دیگر: ${source}`);
    }
    refs.set(key, { source, share });
  };

  for (const contract of data.contracts) {
    if (!customerIds.has(contract.cust)) throw new AppError(`قرارداد ${contract.no} به مشتری ناموجود وصل است`);
    assertUnique(contract.movements||[],'شناسه تراکنش عمومی');
    for(const row of contract.movements||[]){
      checkBank(row);
      rememberRef(row.ref,contract.no+' / تراکنش عمومی');
    }
    assertUnique(contract.sideCosts||[],'شناسه هزینه جانبی');
    for(const row of contract.sideCosts||[]){
      checkBank(row);
      rememberRef(row.ref,contract.no+' / هزینه جانبی');
    }
    if(contract.installBudget>contract.total)throw new AppError('سهم اقساط از مبلغ کل بیشتر است');
    if(contract.owners){
      const ids = new Set(contract.owners.map(o=>o.customer));
      if(ids.size!==contract.owners.length || contract.owners[0].customer!==contract.cust ||
          contract.owners.some(o=>!customerIds.has(o.customer)) || contract.owners.reduce((n,o)=>n+o.share,0)!==6000)
        throw new AppError('خریداران و مجموع شش دانگ قرارداد را بررسی کنید');
    }
    const project = projectMap.get(contract.proj);
    if (!project || !project.units.some((unit) => unit.id === contract.unit)) {
      throw new AppError(`قرارداد ${contract.no} به واحد ناموجود وصل است`);
    }
    let lastOwner=null,lastDate=contract.date;
    for(const change of contract.transfers||[]){
      if(change.date<lastDate||change.from===change.to||lastOwner&&lastOwner!==change.from)throw new AppError('ترتیب انتقال‌های قرارداد معتبر نیست');
      lastOwner=change.to;lastDate=change.date;
    }
    if(lastOwner&&lastOwner!==contract.cust)throw new AppError('خریدار فعلی با آخرین انتقال قرارداد مغایرت دارد');
    for (const inst of contract.inst) {
      if(!inst.date&&inst.kind==='lump')throw new AppError('تاریخ سررسید قسط معتبر نیست');
      if (instIds.has(inst.id)) throw new AppError('شناسه قسط تکراری است');
      instIds.add(inst.id);
      const label = contract.no + ' / ' + inst.title;
      if (inst.parts) {
        assertUnique(inst.parts, 'شناسه دریافت');
        let amount=0;
        for (const part of inst.parts) {
          checkBank(part);
          if(part.paymentCheck){
            const holder=contract.transfers?.find(t=>part.date<t.date)?.from||contract.cust;
            if(part.reservePayId||!(part.owner===holder||contract.owners?.some(o=>o.customer===part.owner)))
              throw new AppError('پرداخت‌کننده چک با خریدار قرارداد مطابقت ندارد');
          }
          if (!customerIds.has(part.owner)) throw new AppError('مشتری پرداخت نامعتبر است');
          rememberRef(part.ref, label+' / '+part.date+' / '+part.amt, part.batch ? contract.id + ':' + part.batch : '');
          amount+=part.amt;
        }
        if((inst.kind==='deposit'||/پیش.پرداخت|قرض.الحسنه/.test(inst.title))&&amount>inst.amt)throw new AppError('مجموع واریزهای پیش‌پرداخت از مبلغ توافقی بیشتر است');
        inst.paid=amount>0 && amount>=inst.amt;
        const last=inst.parts.at(-1);
        inst.pdate=last?.date||'';
        inst.ref=last?.ref||'';
        inst.lateFee=inst.parts.reduce((n,x)=>n+x.fee,0);
      } else if(inst.paid) rememberRef(inst.ref,label);

    }
    derivePayPromises(contract);
    const batches = new Map();
    for (const inst of contract.inst) {
      for (const part of inst.parts || []) {
        if (!part.batch) {
          delete part.batchTotal;
          continue;
        }
        if (part.reservePayId) throw new AppError('واریز یکجا نمی‌تواند از پرداخت رزرو آمده باشد');
        const group = batches.get(part.batch) || { instIds: new Set(), parts: [] };
        if (group.instIds.has(inst.id)) throw new AppError('هر قسط در یک واریز یکجا فقط یک سهم دارد');
        group.instIds.add(inst.id);
        group.parts.push(part);
        batches.set(part.batch, group);
      }
    }
    for (const group of batches.values()) {
      if (group.instIds.size < 2) {
        for (const part of group.parts) {
          delete part.batch;
          delete part.batchTotal;
        }
        continue;
      }
      const first = group.parts[0];
      const same = (key) => group.parts.every((part) => String(part[key] || '') === String(first[key] || ''));
      if (!same('ref') || !same('date') || !same('owner') || !same('paymentCheck') || !same('accountId')) {
        throw new AppError('واریز یکجا باید تاریخ، پیگیری، پرداخت‌کننده و حساب یکسان داشته باشد');
      }
      const total = group.parts.reduce((n, part) => n + part.amt, 0);
      for (const part of group.parts) part.batchTotal = total;
    }
    for(const pay of contract.doc?.qarzPays||[]){checkBank(pay);rememberRef(pay.ref,contract.no+" / ودیعه "+pay.date)}
    contract.ed = cleanEd(contract.ed);
  }

  for (const reservation of data.reservations) {
    if((reservation.plannedCash||reservation.plannedInstallments)&&reservation.doc?.total>0&&
      reservation.need+(reservation.plannedCash||0)+(reservation.plannedInstallments||0)>reservation.doc.total)throw new AppError('مجموع برنامه پرداخت رزرو بیشتر از قیمت واحد است');
    if (!customerIds.has(reservation.cust)) throw new AppError(`رزرو ${reservation.no} به مشتری ناموجود وصل است`);
    const project = projectMap.get(reservation.proj);
    if (!project || !project.units.some((unit) => unit.id === reservation.unit)) {
      throw new AppError(`رزرو ${reservation.no} به واحد ناموجود وصل است`);
    }
    for (const pay of reservation.pays) {
      checkBank(pay);
      if (payIds.has(pay.id)) throw new AppError('شناسه پرداخت رزرو تکراری است');
      payIds.add(pay.id);
      rememberRef(pay.ref,reservation.no+" / "+pay.date+" / "+pay.amt);
    }
    reservation.ed = cleanEd(reservation.ed);
  }

  const soldKeys = data.contracts.map((contract) => `${contract.proj}|${contract.unit}`);
  if (new Set(soldKeys).size !== soldKeys.length) throw new AppError('دو قرارداد به یک واحد وصل شده‌اند');
  const held = data.reservations.filter((reservation) => reservation.st === 'active' || reservation.st === 'cancelling');
  const heldKeys = held.map((reservation) => `${reservation.proj}|${reservation.unit}`);
  if (new Set(heldKeys).size !== heldKeys.length) throw new AppError('دو رزرو فعال به یک واحد وصل شده‌اند');
  const sold = new Set(soldKeys);
  const reserved = new Set(heldKeys);
  for (const key of sold) {
    if (reserved.has(key)) throw new AppError('یک واحد هم‌زمان قرارداد و رزرو فعال دارد');
  }
  for (const project of data.projects) {
    for (const unit of project.units) {
      const key = `${project.id}|${unit.id}`;
      unit.st = sold.has(key) ? 'sold' : reserved.has(key) ? 'res' : 'free';
    }
  }

  for (const project of data.projects) {
    if (project.vcPhone) project.vcPhone = digitsOnly(project.vcPhone);
  }

  const leadPhones = new Set();
  for (const lead of data.leads) {
    lead.phone = digitsOnly(lead.phone);
    if (lead.vcPhone) lead.vcPhone = digitsOnly(lead.vcPhone);
    if (lead.phone.length < 8 || lead.phone.length > 15) throw new AppError(`شماره تماس سرنخ «${lead.name}» معتبر نیست`);
    // فقط سرنخ‌های باز نسبت به هم یکتا باشند؛ تداخل با مشتری در UI کنترل می‌شود
    // (سرنخ تبدیل‌شده می‌تواند همان موبایل مشتری را داشته باشد)
    if (!lead.cust) {
      if (leadPhones.has(lead.phone)) {
        throw new AppError(`شماره تماس «${lead.phone}» تکراری است و برای بیش از یک سرنخ ثبت شده`);
      }
      leadPhones.add(lead.phone);
    }
    if (lead.proj && !projectMap.has(lead.proj)) lead.proj = '';
    if (lead.cust && !customerIds.has(lead.cust)) lead.cust = '';
    if (lead.proj && !id.safeParse(lead.proj).success) lead.proj = '';
    if (lead.cust && !id.safeParse(lead.cust).success) lead.cust = '';
    for (const ev of lead.h || []) {
      if (ev.vcPhone) ev.vcPhone = digitsOnly(ev.vcPhone);
    }
  }

  const leadIds = new Set(data.leads.map((lead) => lead.id));
  for (const row of data.appointments) {
    if (row.whoPhone) row.whoPhone = digitsOnly(row.whoPhone);
    if (row.start && row.end && row.end < row.start) throw new AppError(`ساعت پایان قرار «${row.title}» باید بعد از شروع باشد`);
    if (row.cust && !customerIds.has(row.cust)) row.cust = '';
    if (row.lead && !leadIds.has(row.lead)) row.lead = '';
    if (row.proj && !projectMap.has(row.proj)) { row.proj = ''; row.unit = ''; }
    if (row.unit) {
      const project = projectMap.get(row.proj);
      if (!project || !project.units.some((unit) => unit.id === row.unit)) row.unit = '';
    }
    if (row.withKind === 'cust' && row.cust) {
      const customer = data.customers.find((item) => item.id === row.cust);
      if (customer) {
        if (!row.whoName) row.whoName = customer.name;
        if (!row.whoPhone) row.whoPhone = customer.phone;
      }
    }
    if (row.withKind === 'lead' && row.lead) {
      const lead = data.leads.find((item) => item.id === row.lead);
      if (lead) {
        if (!row.whoName) row.whoName = lead.name;
        if (!row.whoPhone) row.whoPhone = lead.phone;
        if (lead.cust && !row.cust) row.cust = lead.cust;
      }
    }
    if (!row.whoName) throw new AppError(`طرف قرار «${row.title}» مشخص نیست`);
    if (!Array.isArray(row.log)) row.log = [];
  }

  const seenCustParty = new Set();
  for (const party of data.parties) {
    if (party.phone) party.phone = digitsOnly(party.phone);
    if (party.nid) party.nid = digitsOnly(party.nid);
    if (party.custId && !customerIds.has(party.custId)) party.custId = '';
    if (party.kind !== 'cust') party.custId = '';
    if (party.custId) {
      if (seenCustParty.has(party.custId)) {
        throw new AppError(`مشتری بیش از یک پرونده حسابداری دارد (${party.name || party.custId})`);
      }
      seenCustParty.add(party.custId);
    }
  }

  const partyIds = new Set(data.parties.map((party) => party.id));
  for (const row of data.ledger) {
    if (!partyIds.has(row.party)) throw new AppError('تراکنش به شخص حسابداری ناموجود وصل است');
    if (!(row.amt > 0)) throw new AppError('مبلغ تراکنش حسابداری باید بزرگ‌تر از صفر باشد');
    if (row.source !== 'check') {
      row.source = 'manual';
      row.checkId = '';
    }
    rememberRef(row.ref,"حسابداری / "+(row.desc||row.id));
  }

  const ledgerIds = new Set(data.ledger.map((row) => row.id));
  const checkIds = new Set(data.checks.map((row) => row.id));
  for (const ch of data.checks) {
    if (!partyIds.has(ch.party)) throw new AppError(`چک به شخص حسابداری ناموجود وصل است`);
    if (!(ch.amt > 0)) throw new AppError('مبلغ چک باید بزرگ‌تر از صفر باشد');
    if (ch.ledgerId && !ledgerIds.has(ch.ledgerId)) ch.ledgerId = '';
  }
  for (const row of data.ledger) {
    if (row.source === 'check' && row.checkId && !checkIds.has(row.checkId)) {
      row.source = 'manual';
      row.checkId = '';
    }
  }

  validateChecks(data,AppError);
  const settlement=settlementIndex(data.checks,data.reservations);
  for(const c of data.contracts)for(const inst of c.inst){
    if(inst.parts)inst.paid=settlement.paid(inst);
  }
  return data;
}
