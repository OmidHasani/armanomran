import settlementIndex from './settlement.cjs';
import {Activity} from './activity.js';
import {changes,mergeState,scopedState,modules} from './state-access.js';
import {removeLinkedCases} from './workcases.js';
import {DossierFile} from './files.js';
import {allocations} from './payment-checks.js';
import {recordFinancialChanges} from './contract-history.js';
import mongoose from 'mongoose';
import { Appointment, Check, Contract, Customer, Lead, Ledger, Meta, Party, Project, Reservation } from './models.js';
import { AppError, trailingNumber, validateState } from './validate.js';

const DEFAULT_FINE = 30000000;
const DEFAULT_DAYS = 20;

function toClient(doc) {
  const { _id, createdAt, updatedAt, ...rest } = doc;
  const row = { id: _id, ...rest };
  if (createdAt) row.openedAt = createdAt instanceof Date ? createdAt.toISOString() : createdAt;
  return row;
}

function maxTrailing(items, pick) {
  let max = 0;
  for (const item of items) max = Math.max(max, trailingNumber(pick(item)));
  return max;
}

function applyDelta(user, prior, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new AppError('تغییرات ارسالی نامعتبر است');
  const view = {...scopedState(user, prior)};
  for (const [key, value] of Object.entries(patch)) {
    if (['cfg','pn','rn','cn','me'].includes(key)) { view[key] = value; continue; }
    if (!Object.hasOwn(modules,key) || !Array.isArray(value?.put) || !Array.isArray(value.remove))
      throw new AppError('بخش ارسالی نامعتبر است');
    const rows = new Map(view[key].map(row => [row.id, row]));
    for (const id of value.remove) rows.delete(id);
    for (const row of value.put) {
      if (!row || typeof row.id !== 'string') throw new AppError('شناسه پرونده نامعتبر است');
      rows.set(row.id, row);
    }
    view[key] = [...rows.values()];
  }
  return view;
}

async function writeChanges(Model, before, after, serialize, session) {
  const prior = new Map(before.map(row => [row.id,row]));
  const changed = after.filter(row => {
    const old = prior.get(row.id);
    prior.delete(row.id);
    return !old || JSON.stringify(old) !== JSON.stringify(row);
  });
  const removed = [...prior.keys()];
  if (removed.length) await Model.deleteMany({_id: {$in: removed}}, {session});
  if (changed.length) {
    const existing = await Model.find({_id: {$in: changed.map(row=>row.id)}}, {createdAt:1}).session(session).lean();
    const dates = new Map(existing.map(doc=>[doc._id,doc.createdAt]));
    const now = new Date();
    await Model.bulkWrite(changed.map(row=>({replaceOne:{
      filter:{_id:row.id}, replacement:{...serialize(row),createdAt:dates.get(row.id)||now,updatedAt:now},upsert:true
    }})),{session});
  }
  return {changed,removed};
}

function projectDoc(project) {
  return {
    _id: project.id,
      accountId: project.accountId,
    name: project.name,
    addr: project.addr || '',
    note: project.note || '',
    vcName: project.vcName || '',
    vcPhone: project.vcPhone || '',
    vcNote: project.vcNote || '',
    units: project.units.map((unit) => ({
      id: unit.id,
      no: unit.no,
      floor: unit.floor || '',
      kind: unit.kind || '',
      area: unit.area,
      ppm: unit.ppm,
      total: unit.total,
      ppmRaw: Number(unit.ppmRaw) || 0,
      totalRaw: Number(unit.totalRaw) || 0,
      st: unit.st,
      block: unit.block || '',
      rooms: Number(unit.rooms) || 0,
      face: unit.face || '',
      parking: !!unit.parking,
      parkingCount: Number(unit.parkingCount) || 0,
      storage: !!unit.storage,
      storageCount: Number(unit.storageCount) || 0,
      storageArea: Number(unit.storageArea) || 0,
      handReady: !!unit.handReady,
      handDate: unit.handDate || '',
    })),
  };
}

function customerDoc(customer) {
  const doc = {
    _id: customer.id,
    name: customer.name,
    nick: customer.nick || '',
    postal: customer.postal,
    father: customer.father || '',
    nid: customer.nid,
    bc: customer.bc || '',
    birth: customer.birth || '',
    phone: customer.phone,
    addr: customer.addr || '',
    notes: customer.notes || [],
    openedBy: customer.openedBy || '',
  };
  if (customer.kyc) doc.kyc = customer.kyc;
  return doc;
}

export function contractDoc(contract) {
  const doc = {
    _id: contract.id,
    movements: contract.movements,
    sideCosts: contract.sideCosts,
    payPromises: contract.payPromises,
    sourceFields: contract.sourceFields,
    owners: contract.owners,
  installBudget:contract.installBudget,
    reservationId: contract.reservationId,
      transfers: contract.transfers,
      rates: contract.rates,
      depositLabel: contract.depositLabel,
      accountId: contract.accountId,
    no: contract.no,
    type: contract.type,
    cust: contract.cust,
    proj: contract.proj,
    unit: contract.unit,
    date: contract.date,
    total: contract.total,
    baseTotal: Number(contract.baseTotal) || 0,
    extraOn: !!contract.extraOn,
    extraPct: Number(contract.extraPct) || 0,
    extraAmt: Number(contract.extraAmt) || 0,
    profitOn: !!contract.profitOn,
    profitPct: Number(contract.profitPct) || 0,
    profitAmt: Number(contract.profitAmt) || 0,
    dur: contract.dur || '',
    note: contract.note || '',
    latePctDaily: Number(contract.latePctDaily) || 0,
    inst: contract.inst.map((inst) => {
      const row = {
        id: inst.id,
      parts: inst.parts,
        title: inst.title || '',
        amt: inst.amt,
        date: inst.date,
        paid: !!inst.paid,
        pdate: inst.pdate || '',
        ref: inst.ref || '',
        lateDays: Number(inst.lateDays) || 0,
        lateCalc: Number(inst.lateCalc) || 0,
        lateFee: Number(inst.lateFee) || 0,
        lateNote: inst.lateNote || '',
      };
      if (inst.year) row.year = inst.year;
      if(inst.series)row.series=inst.series;
      if (inst.kind) row.kind = inst.kind;
      if (inst.latePctDaily != null && inst.latePctDaily !== '') {
        row.latePctDaily = Number(inst.latePctDaily);
      }
      return row;
    }),
    hand: contract.hand || '',
  };
  if (typeof contract.auto === 'boolean') doc.auto = contract.auto;
  if (contract.autoMode === 'off' || contract.autoMode === 'all' || contract.autoMode === 'year') doc.autoMode = contract.autoMode;
  if (contract.scheduleAnchor) doc.scheduleAnchor = contract.scheduleAnchor;
  if (contract.fac?.length) doc.fac = contract.fac;
  if (contract.doc && typeof contract.doc === 'object') {
    doc.doc = {
      title: contract.doc.title || '',
      birth: contract.doc.birth || '',
      addr: contract.doc.addr || '',
      phone: contract.doc.phone || '',
      loc: contract.doc.loc || '',
      area: contract.doc.area || '',
      floor: contract.doc.floor || '',
      unitNo: contract.doc.unitNo || '',
      start: contract.doc.start || '',
      end: contract.doc.end || '',
      handDate: contract.doc.handDate || '',
      qarzTotal: Number(contract.doc.qarzTotal) || 0,
      qarzPays: Array.isArray(contract.doc.qarzPays)
        ? contract.doc.qarzPays.map((row) => ({
          id: row.id || '',
          amt: Number(row.amt) || 0,
          date: row.date || '',
          accountId:row.accountId,
          bank: row.bank || '',
          ref: row.ref || '',
        }))
        : [],
      payDayLabel: contract.doc.payDayLabel || '',
      coolDays: contract.doc.coolDays || '',
      qarzRefundCount: contract.doc.qarzRefundCount || '',
      payBank: contract.doc.payBank || '',
      payCard: contract.doc.payCard || '',
      paySheba: contract.doc.paySheba || '',
      payAcct: contract.doc.payAcct || '',
      payName: contract.doc.payName || '',
      postal: contract.doc.postal || '',
      block: contract.doc.block || '',
      landAddr: contract.doc.landAddr || '',
      chequeNo: contract.doc.chequeNo || '',
      delayFineDaily: Number(contract.doc.delayFineDaily) || 0,
      delayExtraDays: contract.doc.delayExtraDays || '',
    };
  }
  if (contract.ed) doc.ed = contract.ed;
  return doc;
}

function reservationDoc(reservation) {
  const doc = {
    _id: reservation.id,
    sourceFields: reservation.sourceFields,
    no: reservation.no,
    cust: reservation.cust,
    proj: reservation.proj,
    unit: reservation.unit,
    plannedCash:reservation.plannedCash,plannedInstallments:reservation.plannedInstallments,
    need: reservation.need,
    fine: reservation.fine,
    deadline: reservation.deadline,
    date: reservation.date,
    st: reservation.st,
    pays: reservation.pays,
    by: reservation.by || '',
    appr: reservation.appr || '',
    log: reservation.log || [],
  };
  if (reservation.cancel) doc.cancel = reservation.cancel;
  if (reservation.doc && typeof reservation.doc === 'object') {
    doc.doc = {
      title: reservation.doc.title || '',
      total: Number(reservation.doc.total) || 0,
      loc: reservation.doc.loc || '',
      floor: reservation.doc.floor || '',
      unitNo: reservation.doc.unitNo || '',
      fromBank: reservation.doc.fromBank || '',
      supportPhone: reservation.doc.supportPhone || '',
      refundMonths: Number(reservation.doc.refundMonths) || 0,
      finalDate:reservation.doc.finalDate,
      finalAmount:reservation.doc.finalAmount,
      schedule:reservation.doc.schedule||[],
      payBank: reservation.doc.payBank || '',
      payCard: reservation.doc.payCard || '',
      paySheba: reservation.doc.paySheba || '',
      payAcct: reservation.doc.payAcct || '',
      payName: reservation.doc.payName || '',
    };
  }
  if (reservation.ed) doc.ed = reservation.ed;
  return doc;
}

function appointmentDoc(row) {
  return {
    _id: row.id,
    title: row.title,
    kind: row.kind || 'meeting',
    date: row.date,
    start: row.start || '',
    end: row.end || '',
    place: row.place || '',
    placeKind: row.placeKind || 'office',
    status: row.status || 'scheduled',
    withKind: row.withKind || 'cust',
    cust: row.cust || '',
    lead: row.lead || '',
    whoName: row.whoName || '',
    whoPhone: row.whoPhone || '',
    host: row.host || '',
    hostId: row.hostId || '',
    guests: row.guests || '',
    proj: row.proj || '',
    unit: row.unit || '',
    note: row.note || '',
    result: row.result || '',
    by: row.by || '',
    log: row.log || [],
  };
}

function leadDoc(lead) {
  return {
    _id: lead.id,
    name: lead.name,
    phone: lead.phone,
    src: lead.src || '',
    proj: lead.proj || '',
    stage: lead.stage,
    next: lead.next || '',
    loan: lead.loan || 'no',
    rep: lead.rep || '',
    note: lead.note || '',
    cust: lead.cust || '',
    vcName: lead.vcName || '',
    vcPhone: lead.vcPhone || '',
    visitAt: lead.visitAt || '',
    visitDoneAt: lead.visitDoneAt || '',
    h: lead.h || [],
  };
}

function partyDoc(party) {
  return {
    _id: party.id,
    name: party.name,
    kind: party.kind,
    title: party.title || '',
    phone: party.phone || '',
    nid: party.nid || '',
    custId: party.custId || '',
    note: party.note || '',
  };
}

function ledgerDoc(row) {
  return {
    _id: row.id,
    accountId:row.accountId,
    party: row.party,
    date: row.date,
    type: row.type,
    amt: row.amt,
    desc: row.desc || '',
    ref: row.ref || '',
    by: row.by || '',
    source: row.source === 'check' ? 'check' : 'manual',
    checkId: row.checkId || '',
  };
}

function checkDoc(ch) {
  return {
    _id: ch.id,
    accountId:ch.accountId,
    type: ch.type,
    party: ch.party,
    amt: ch.amt,
    checkDate: ch.checkDate || '',
    dueDate: ch.dueDate || '',
    regDate: ch.regDate,
    bank: ch.bank || '',
    branch: ch.branch || '',
    sayad: ch.sayad || '',
    serial: ch.serial || '',
    accountNo: ch.accountNo || '',
    holder: ch.holder || '',
    status: ch.status || 'pending',
    desc: ch.desc || '',
    note: ch.note || '',
    by: ch.by || '',
    ledgerId: ch.ledgerId || '',
  };
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function loadState() {
  for (let attempt = 0; attempt < 8; attempt++) {
    const start = await Meta.findById('crm').select('version').lean();
    const state = await readCollections();
    const end = await Meta.findById('crm').select('version').lean();
    if ((start?.version || 0) === state.version && state.version === (end?.version || 0)) return state;
    await pause(40 * (attempt + 1));
  }
  throw new AppError('اطلاعات در حال تغییر است؛ دوباره تلاش کنید', 409);
}
async function readCollections() {
  const [projects, customers, contracts, reservations, leads, appointments, parties, ledger, checks, meta] = await Promise.all([
    Project.find().sort({ createdAt: 1 }).lean(),
    Customer.find().sort({ createdAt: 1 }).lean(),
    Contract.find().sort({ createdAt: 1 }).lean(),
    Reservation.find().sort({ createdAt: 1 }).lean(),
    Lead.find().sort({ createdAt: 1 }).lean(),
    Appointment.find().sort({ date: 1, start: 1, createdAt: 1 }).lean(),
    Party.find().sort({ createdAt: 1 }).lean(),
    Ledger.find().sort({ date: 1, createdAt: 1 }).lean(),
    Check.find().sort({ regDate: 1, createdAt: 1 }).lean(),
    Meta.findById('crm').lean(),
  ]);
  const settlement=settlementIndex(checks,reservations);
  for(const c of contracts)for(const i of c.inst||[])if(i.parts)i.paid=settlement.paid(i);
  return {
    version: meta?.version || 0,
    data: {
      projects: projects.map(toClient),
      customers: customers.map(toClient),
      contracts: contracts.map(toClient),
      reservations: reservations.map(toClient),
      leads: leads.map(toClient),
      appointments: appointments.map(toClient),
      parties: parties.map(toClient),
      ledger: ledger.map(toClient),
      checks: checks.map(toClient),
      cfg: {
        drafts: meta?.drafts || [],
        accounts: meta?.accounts || [],
        fine: meta?.fine ?? DEFAULT_FINE,
        days: meta?.days ?? DEFAULT_DAYS,
        legalDays: meta?.legalDays ?? 7,
        autoLegal: meta?.autoLegal !== false,
      },
      me: meta?.me || '',
      pn: meta?.pn ?? 1000,
      cn: meta?.cn ?? 1000,
      rn: meta?.rn ?? 1000,
    },
  };
}

export async function saveState(user, version, raw, afterPersist, patch, requestId) {
  if(requestId != null && (typeof requestId!=='string' || !/^[a-zA-Z0-9-]{12,80}$/.test(requestId)))throw new AppError('شناسه درخواست نامعتبر است');
  if(requestId){
    const ack=await Meta.findOne({_id:'crm',requestId,updatedBy:user.username}).select('version pn rn cn -_id').lean();
    if(ack)return ack;
  }
  let lastError;
  for (let attempt = 0; attempt < 6; attempt++) {
    let prior;
    try { prior = await loadState(); }
    catch (err) {
      lastError = err;
      if (err?.status === 409 && attempt < 5) { await pause(50 * (attempt + 1)); continue; }
      throw err;
    }
    const expected=prior.version||0;
    if(prior.version!==version){
      const err=new AppError('نسخه داده تغییر کرده است. صفحه را تازه‌سازی کنید.',409);
      err.version=prior.version;
      throw err;
    }
    const data = validateState(mergeState(user,patch===undefined?raw:applyDelta(user,prior.data,patch),prior.data));
    const previousSources=settlementIndex(prior.data.checks,prior.data.reservations);
    const nextSources=settlementIndex(data.checks,data.reservations);
    for(const c of data.contracts)for(const inst of c.inst)for(const part of inst.parts||[]){
      if(part.reservePayId && previousSources.checkId(part) && previousSources.checkId(part)!==nextSources.checkId(part))
        throw new AppError('چک واریزی منتقل‌شده به قرارداد قابل حذف یا تغییر نیست');
    }
    const previousChecks=new Set(allocations(prior.data).map(r=>r.check));
    const eligible=new Set(data.checks.filter(c=>['pending','cleared'].includes(c.status)).map(c=>c.id));
    if(allocations(data).some(r=>!eligible.has(r.check)&&!previousChecks.has(r.check)))throw new AppError('این چک با وضعیت فعلی قابل تخصیص نیست');
    const cn = Math.max(data.cn || 0, maxTrailing(data.contracts, (contract) => contract.no), 1000);
    const rn = Math.max(data.rn || 0, maxTrailing(data.reservations, (reservation) => reservation.no), 1000);
    const pn = Math.max(
      data.pn || 0,
      maxTrailing(data.reservations.flatMap((reservation) => reservation.pays), (pay) => pay.id),
      1000,
    );
    let result = null;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const meta = await Meta.findById('crm').session(session);
        const current = meta?.version || 0;
        if (expected !== current) {
          const error = new AppError('شخص دیگری داده‌ها را تغییر داده است. صفحه را تازه‌سازی کنید.', 409);
          error.version = current;
          throw error;
        }
      const before=validateState(prior.data);
      const events=changes(before,data,user,true);
      if(events.length)await Activity.insertMany(events,{session});
      for(const [key,Model,serialize] of [
        ['projects',Project,projectDoc],['customers',Customer,customerDoc],['contracts',Contract,contractDoc],
        ['reservations',Reservation,reservationDoc],['leads',Lead,leadDoc],['appointments',Appointment,appointmentDoc],['parties',Party,partyDoc],
        ['ledger',Ledger,ledgerDoc],['checks',Check,checkDoc]
      ]){
        const {removed,changed}=await writeChanges(Model,before[key],data[key],serialize,session);
        const linked=await removeLinkedCases(key,removed,user,session);
        if(linked.length)await DossierFile.deleteMany({kind:'workcase',parent:{$in:linked}},{session});
        if(removed.length && ['customers','contracts'].includes(key))
          await DossierFile.deleteMany({kind:key==='customers'?'customer':'contract',parent:{$in:removed}},{session});
        if(key==='contracts' && changed.length)
          await recordFinancialChanges(changed,session,user,current+1,before.contracts);
      }
      const now = new Date();
      const nextVersion = current + 1;
      await Meta.updateOne(
        { _id: 'crm' },
        {
          $set: {
            version: nextVersion, requestId: requestId || null,
            drafts: data.cfg.drafts ?? meta?.drafts ?? [],
            accounts: data.cfg.accounts ?? meta?.accounts ?? [],
            fine: data.cfg?.fine > 0 ? data.cfg.fine : (meta?.fine ?? DEFAULT_FINE),
            days: data.cfg?.days > 0 ? data.cfg.days : (meta?.days ?? DEFAULT_DAYS),
            me: data.me || '',
            pn,
            cn,
            rn,
            updatedBy: user.username,
            updatedAt: now,
          },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true, session },
      );
      if(afterPersist)await afterPersist(session);
      result = { version: nextVersion, pn, cn, rn };
    });
    } catch (err) {
      lastError = err;
      const conflict = err?.status === 409 && err.version != null;
      if (conflict && patch !== undefined && attempt < 5) {
        await pause(50 * (attempt + 1));
        continue;
      }
      if (err instanceof AppError) throw err;
      if (err?.code === 11000 || err?.cause?.code === 11000) {
        throw new AppError('یک مقدار یکتا تکراری است. شماره قرارداد، رزرو یا کد ملی را بررسی کنید.', 409);
      }
      throw err;
    } finally {
      await session.endSession();
    }
    if (!result) throw new AppError('ذخیره انجام نشد', 500);
    return result;
  }
  throw lastError || new AppError('ذخیره انجام نشد', 500);
}
