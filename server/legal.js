import settlementIndex from './settlement.cjs';
import { Check, Contract, Customer, LegalCase, Meta, Project, Reservation } from './models.js';
import { AppError } from './validate.js';
import { diffDays, uid } from './dates.js';
import { ensureLegalUnit } from './units.js';
import {
  addWorkFollowUp,
  CASE_STATUS,
  createWorkCase,
  customerSnap,
  FOLLOW_ACTIONS,
  FOLLOW_RESULTS,
  FOLLOW_SUBJECTS,
  getWorkCase,
  listWorkCases,
  makeTimelineEvent,
  projectSnap,
  serializeCase,
  unitSnap,
  updateWorkStatus,
  workStats,
} from './workcases.js';

export {
  CASE_STATUS,
  FOLLOW_ACTIONS,
  FOLLOW_RESULTS,
  FOLLOW_SUBJECTS,
};

async function settings() {
  const meta = await Meta.findById('crm').lean();
  return {
    legalDays: Math.max(1, Number(meta?.legalDays) || 7),
    autoLegal: meta?.autoLegal !== false,
    fine: meta?.fine ?? 30000000,
    days: meta?.days ?? 20,
  };
}


export async function getAdminSettings() {
  return settings();
}

export async function saveAdminSettings(body) {
  const legalDays = Math.max(1, Math.min(3650, parseInt(String(body?.legalDays ?? 7), 10) || 7));
  const autoLegal = body?.autoLegal !== false && body?.autoLegal !== 'false' && body?.autoLegal !== 0;
  const fine = Math.max(0, Number(body?.fine) || 30000000);
  const days = Math.max(1, Math.min(3650, parseInt(String(body?.days ?? 20), 10) || 20));
  const now = new Date();
  await Meta.updateOne(
    { _id: 'crm' },
    {
      $set: { legalDays, autoLegal, fine, days, updatedAt: now },
      $setOnInsert: { createdAt: now, version: 0 },
    },
    { upsert: true },
  );
  return { legalDays, autoLegal, fine, days };
}

function faMoney(n) {
  const v = Math.round(Number(n) || 0);
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '٬').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
}

function pushCaseFollow(item, follow) {
  item.timeline = item.timeline || [];
  item.timeline.push(follow);
  item.follows = item.follows || [];
  item.follows.push({
    id: follow.id,
    title: follow.title,
    d: follow.d,
    h: follow.h,
    by: follow.by,
    byId: follow.byId,
    actions: follow.actions || [],
    subjects: follow.subjects || [],
    result: follow.result || '',
    note: follow.note || '',
    next: follow.next || '',
    createdAt: follow.createdAt,
  });
}

/**
 * واریزی جزئی: مانده و تاریخچه به‌روز می‌شود، ارجاع باز می‌ماند.
 * تسویه کامل: خودکار مختومه + تاریخچه.
 */
export async function syncInstallmentCasePayments(by = 'سامانه') {
  const open = await LegalCase.find({
    status: { $ne: 'done' },
    removedAt: null,
    sourceKey: { $regex: /^inst:/ },
  });
  if (!open.length) return { closed: 0, partial: 0, updated: 0 };

  const contractIds = [...new Set(open.map((c) => {
    const m = String(c.sourceKey || '').match(/^inst:([^:]+):/);
    return m?.[1];
  }).filter(Boolean))];
  if (!contractIds.length) return { closed: 0, partial: 0, updated: 0 };

  const [contracts, checks, reservations] = await Promise.all([
    Contract.find({ _id: { $in: contractIds } }).lean(),
    Check.find().select('status dueDate').lean(),
    Reservation.find().select('pays').lean(),
  ]);
  const settlement = settlementIndex(checks, reservations);
  const contractMap = new Map(contracts.map((c) => [String(c._id), c]));
  const actor = { name: by || 'سامانه', _id: '' };
  const stName = (k) => (CASE_STATUS.find((s) => s.k === k) || { l: k === 'waiting' ? 'در حال پیگیری' : k }).l;
  let closed = 0;
  let partial = 0;
  let updated = 0;
  const now = new Date();

  for (const item of open) {
    const m = String(item.sourceKey || '').match(/^inst:([^:]+):(.+)$/);
    if (!m) continue;
    const contract = contractMap.get(m[1]);
    if (!contract) continue;
    const inst = (contract.inst || []).find((i) => String(i.id) === String(m[2]));
    if (!inst) continue;

    const amt = Number(inst.amt) || 0;
    const received = settlement.received(inst);
    const due = Math.max(0, amt - received);
    const prevDue = item.chart?.overdueAmt != null ? Number(item.chart.overdueAmt) : amt;
    const newlyPaid = Math.max(0, prevDue - due);
    const fullyPaid = settlement.paid(inst);
    const chartPaid = settlement.contract(contract);

    let dirty = false;
    if (!item.chart) item.chart = {};
    if (Number(item.chart.overdueAmt) !== due
      || Number(item.chart.due) !== due
      || Number(item.chart.paid) !== chartPaid) {
      item.chart.overdueAmt = due;
      item.chart.due = due;
      item.chart.paid = chartPaid;
      item.chart.remaining = Math.max(0, (Number(contract.total) || 0) - chartPaid);
      item.chart.contractTotal = Number(contract.total) || item.chart.contractTotal || 0;
      dirty = true;
    }
    if (item.installment) {
      if (item.installment.paid !== fullyPaid || Number(item.installment.amt) !== amt) {
        item.installment.paid = fullyPaid;
        item.installment.amt = amt;
        dirty = true;
      }
    }

    if (fullyPaid) {
      const prev = item.status === 'waiting' ? 'working' : item.status;
      const note = newlyPaid > 0
        ? `قسط «${inst.title || 'قسط'}» با واریز ${faMoney(newlyPaid)} تومان تکمیل و تسویه شد. ارجاع به‌صورت خودکار مختومه گردید. ثبت توسط ${actor.name}`
        : `قسط «${inst.title || 'قسط'}» تسویه شد و ارجاع به‌صورت خودکار مختومه گردید. ثبت توسط ${actor.name}`;
      pushCaseFollow(item, makeTimelineEvent('follow', actor, {
        title: 'تسویه قسط',
        result: 'paid',
        subjects: ['payment'],
        note,
      }));
      item.timeline.push(makeTimelineEvent('status', actor, {
        note: `تغییر وضعیت از «${stName(prev)}» به «${stName('done')}»`,
        status: 'done',
      }));
      item.status = 'done';
      item.closedAt = now;
      item.overdueDays = 0;
      item.chart.overdueAmt = 0;
      item.chart.due = 0;
      dirty = true;
      closed += 1;
    } else if (newlyPaid > 0) {
      const note = `واریز جزئی ${faMoney(newlyPaid)} تومان برای قسط «${inst.title || 'قسط'}» ثبت شد. مانده قسط: ${faMoney(due)} تومان. ثبت توسط ${actor.name}`;
      pushCaseFollow(item, makeTimelineEvent('follow', actor, {
        title: 'واریز جزئی قسط',
        result: 'partial',
        subjects: ['payment'],
        note,
      }));
      if (item.status === 'new' || item.status === 'waiting') item.status = 'working';
      dirty = true;
      partial += 1;
    }

    if (dirty) {
      item.updatedAt = now;
      await item.save();
      updated += 1;
    }
  }
  return { closed, partial, updated };
}

/** سازگاری با مسیرهای قبلی */
export async function closeSettledInstallmentCases(by = 'سامانه') {
  const r = await syncInstallmentCasePayments(by);
  return r.closed;
}

export async function syncLegalReferrals(by = 'سامانه') {
  const paySync = await syncInstallmentCasePayments(by);
  const cfg = await settings();
  if (!cfg.autoLegal) {
    return { created: 0, closed: paySync.closed, partial: paySync.partial, updated: paySync.updated, legalDays: cfg.legalDays };
  }
  const legalUnit = await ensureLegalUnit();
  const [contracts, customers, projects, reservations, checks] = await Promise.all([
    Contract.find().lean(),
    Customer.find().lean(),
    Project.find().lean(),
    Reservation.find().lean(),
    Check.find().select("status dueDate").lean(),
  ]);
  const settlement=settlementIndex(checks,reservations);
  const custMap = new Map(customers.map((c) => [String(c._id), c]));
  const projMap = new Map(projects.map((p) => [String(p._id), p]));
  const existing = new Set((await LegalCase.find({}, { sourceKey: 1,removedSource:1 }).lean()).map((c) => c.removedSource||c.sourceKey));
  const docs = [];
  const now = new Date();
  const systemUser = { name: by, _id: '' };

  for (const contract of contracts) {
    const customer = custMap.get(String(contract.cust));
    const project = projMap.get(String(contract.proj));
    const unit = (project?.units || []).find((u) => u.id === contract.unit) || {};
    const paid = settlement.contract(contract);
    for (const inst of contract.inst || []) {
      if (settlement.paid(inst) || !inst.date) continue;
      const d = diffDays(inst.date);
      if (d > -cfg.legalDays) continue;
      const sourceKey = `inst:${contract._id}:${inst.id}`;
      if (existing.has(sourceKey)) continue;
      const title = `قسط معوق ${contract.no} – ${inst.title || ''}`.trim();
      docs.push({
        _id: uid(),
        sourceKey,
        kind: 'installment',
        title,
        body: '',
        status: 'new',
        priority: -d >= cfg.legalDays * 2 ? 'high' : 'normal',
        referredAt: now,
        referredBy: by,
        referredById: '',
        currentUnitId: legalUnit.id,
        currentUnitName: legalUnit.name,
        thresholdDays: cfg.legalDays,
        overdueDays: -d,
        customer: customerSnap(customer),
        project: projectSnap(project),
        unit: unitSnap(unit),
        contract: {
          id: String(contract._id),
          no: contract.no,
          type: contract.type,
          date: contract.date,
          total: contract.total,
          paid,
          remaining: Math.max(0, contract.total - paid),
        },
        installment: {
          id: inst.id,
          title: inst.title || '',
          amt: inst.amt || 0,
          date: inst.date,
          ref: inst.ref || '',
          paid: false,
        },
        chart: {
          due: Math.max(0,inst.amt-settlement.received(inst)),
          paid,
          remaining: Math.max(0, contract.total - paid),
          contractTotal: contract.total,
          overdueAmt: Math.max(0,inst.amt-settlement.received(inst)),
        },
        follows: [],
        timeline: [makeTimelineEvent('create', systemUser, {
          note: 'ارجاع خودکار معوقه',
          toUnitId: legalUnit.id,
          toUnitName: legalUnit.name,
          createdAt: now,
        })],
        createdAt: now,
        updatedAt: now,
      });
      existing.add(sourceKey);
    }
  }

  for (const reservation of reservations) {
    if (reservation.st !== 'active') continue;
    const rem = Math.max(0, (reservation.doc?.total || reservation.need || 0) - settlement.total(reservation.pays));
    if (rem <= 0) continue;
    const d = diffDays(reservation.deadline);
    if (d > -cfg.legalDays) continue;
    const sourceKey = `res:${reservation._id}`;
    if (existing.has(sourceKey)) continue;
    const customer = custMap.get(String(reservation.cust));
    const project = projMap.get(String(reservation.proj));
    const unit = (project?.units || []).find((u) => u.id === reservation.unit) || {};
    const paid = settlement.total(reservation.pays);
    docs.push({
      _id: uid(),
      sourceKey,
      kind: 'reservation',
      title: `رزرو معوق ${reservation.no}`,
      body: '',
      status: 'new',
      priority: -d >= cfg.legalDays * 2 ? 'high' : 'normal',
      referredAt: now,
      referredBy: by,
      referredById: '',
      currentUnitId: legalUnit.id,
      currentUnitName: legalUnit.name,
      thresholdDays: cfg.legalDays,
      overdueDays: -d,
      customer: customerSnap(customer),
      project: projectSnap(project),
      unit: unitSnap(unit),
      reservation: {
        id: String(reservation._id),
        no: reservation.no,
        need: reservation.doc?.total || reservation.need || 0,
        paid,
        deadline: reservation.deadline,
        st: reservation.st,
      },
      chart: {
        due: rem,
        paid,
        remaining: rem,
        contractTotal: reservation.doc?.total || reservation.need || 0,
        overdueAmt: rem,
      },
      follows: [],
      timeline: [makeTimelineEvent('create', systemUser, {
        note: 'ارجاع خودکار رزرو معوق',
        toUnitId: legalUnit.id,
        toUnitName: legalUnit.name,
        createdAt: now,
      })],
      createdAt: now,
      updatedAt: now,
    });
    existing.add(sourceKey);
  }

  if (docs.length) {
    try {
      await LegalCase.insertMany(docs, { ordered: false });
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
  }
  return {
    created: docs.length,
    closed: paySync.closed,
    partial: paySync.partial,
    updated: paySync.updated,
    legalDays: cfg.legalDays,
  };
}

export async function listLegalCases(query = {}, user = null) {
  await syncLegalReferrals('سامانه');
  if (user) {
    return listWorkCases(user, { ...query, unitCode: 'legal' });
  }
  const legalUnit = await ensureLegalUnit();
  const filter = { $or: [{ currentUnitId: legalUnit.id }, { 'destinations.unitId': legalUnit.id }], removedAt:null };
  if (query.status && CASE_STATUS.some((s) => s.k === query.status)) {
    filter.status = query.status === 'working' ? { $in: ['working', 'waiting'] } : query.status;
  }
  const cases = await LegalCase.find(filter).sort({ priority: -1, overdueDays: -1, referredAt: -1 }).lean();
  return cases.map(serializeCase);
}

export async function getLegalCase(id, user = null) {
  if (user) return getWorkCase(id, user);
  const item = await LegalCase.findById(id).lean();
  if (!item) throw new AppError('پرونده حقوقی پیدا نشد', 404);
  return serializeCase(item);
}

export async function referManual(body, user) {
  return createWorkCase({
    kind: 'installment',
    contractId: body?.contractId,
    instId: body?.instId,
    unitCode: 'legal',
    priority: 'high',
    title: body?.title,
    body: body?.body || body?.note,
  }, user);
}

export async function updateLegalStatus(id, status, user) {
  return updateWorkStatus(id, status, user);
}

export async function addFollowUp(id, body, user) {
  return addWorkFollowUp(id, body, user);
}

export async function legalStats(user = null) {
  await syncLegalReferrals('سامانه');
  if (user) return workStats(user, { unitCode: 'legal' });
  const legalUnit = await ensureLegalUnit();
  return workStats({ role: 'admin', _id: 'system', unitIds: [] }, { unitId: legalUnit.id });
}
