import mongoose from 'mongoose';
import {dossierSettlement} from './receipts.js';
import { Check, Contract, Customer, Ledger, LegalCase, Meta, Party, Project, Reservation, User } from './models.js';
import policy from './workspace-policy.cjs';
import { hasPerm, normalizeUnitIds } from './perms.js';
import { ensureLegalUnit, getUnitByCode, getUnitById, listUnits } from './units.js';
import { AppError } from './validate.js';
import { nowTime, todayJ, uid } from './dates.js';

function caseFiles() {
  return mongoose.connection.collection('dossierfiles');
}

async function removeCaseFiles(id) {
  if (!id) return;
  await caseFiles().deleteMany({ kind: 'workcase', parent: String(id) });
}

function clockOf(dt) {
  const when = dt instanceof Date ? dt : new Date(dt);
  return Number.isNaN(when.getTime()) ? nowTime() : when.toTimeString().slice(0, 5);
}

export const FOLLOW_ACTIONS = [
  { k: 'call', l: 'تماس تلفنی' },
  { k: 'sms', l: 'پیامک / پیام‌رسان' },
  { k: 'letter', l: 'اظهارنامه / نامه' },
  { k: 'visit', l: 'مراجعه حضوری' },
  { k: 'meeting', l: 'جلسه توافق' },
  { k: 'court', l: 'اقدام قضایی' },
  { k: 'petition', l: 'ثبت دادخواست' },{ k:'hearing',l:'جلسه رسیدگی' },
  { k: 'review', l: 'بررسی قرارداد' },{ k:'enforcement',l:'پیگیری اجرای حکم' },
  { k: 'other', l: 'سایر' },
];

export const FOLLOW_SUBJECTS = [
  { k: 'payment', l: 'وصول مبلغ' },
  { k: 'promise', l: 'وعده پرداخت' },
  { k: 'docs', l: 'مدارک و احراز' },
  { k: 'notice', l: 'اخطار حقوقی' },
  { k: 'settlement', l: 'تسویه / توافق' },
  { k: 'unit', l: 'وضعیت واحد / پروژه' },
  { k: 'other', l: 'سایر موارد' },
];

export const FOLLOW_RESULTS = [
  { k: 'no_answer', l: 'عدم پاسخ' },
  { k: 'promised', l: 'وعده پرداخت' },
  { k: 'partial', l: 'پرداخت جزئی' },
  { k: 'paid', l: 'تسویه شد' },
  { k: 'escalated', l: 'ارجاع بالاتر' },
  { k: 'refused', l: 'امتناع' },
  { k: 'other', l: 'سایر' },
];

export const CASE_STATUS = [
  { k: 'new', l: 'ارجاع‌شده' },
  { k: 'working', l: 'در حال پیگیری' },
  { k: 'done', l: 'مختومه' },
];
/* legacy DB values may still be "waiting" — treat as working */
const CASE_STATUS_ACCEPT = [...CASE_STATUS, { k: 'waiting', l: 'در حال پیگیری' }];

export const CASE_KINDS = [
  { k: 'installment', l: 'قسط معوق' },
  { k: 'reservation', l: 'رزرو' },
  { k: 'contract', l: 'قرارداد' },
  { k: 'payment', l: 'پرداخت' },
  { k: 'check', l: 'چک' },
  { k: 'report', l: 'گزارش' },
  { k: 'text', l: 'متن آزاد' },
  { k: 'manual', l: 'دستی' },
];

function actorName(user) {
  return user?.name || user?.username || 'سامانه';
}

function actorId(user) {
  return user?._id ? String(user._id) : '';
}

export function customerSnap(customer = {}) {
  return {
    id: customer._id || customer.id || '',
    name: customer.name || '—',
    nick: customer.nick || '',
    nid: customer.nid || '',
    phone: customer.phone || '',
    addr: customer.addr || '',
    father: customer.father || '',
  };
}

export function projectSnap(project = {}) {
  return { id: project._id || project.id || '', name: project.name || '—', addr: project.addr || '' };
}

export function unitSnap(unit = {}) {
  return {
    id: unit.id || '',
    no: unit.no || '—',
    floor: unit.floor || '',
    kind: unit.kind || '',
    area: unit.area || 0,
    total: unit.total || 0,
  };
}

export function makeTimelineEvent(type, user, extra = {}) {
  return {
    id: uid(),
    type,
    d: todayJ(),
    h: nowTime(),
    by: actorName(user),
    byId: actorId(user),
    actions: [],
    subjects: [],
    result: '',
    note: '',
    next: '',
    fromUnitId: '',
    fromUnitName: '',
    toUnitId: '',
    toUnitName: '',
    fromUserId: '',
    fromUserName: '',
    toUserId: '',
    toUserName: '',
    fileName: '',
    status: '',
    createdAt: new Date(),
    ...extra,
  };
}

function followsFromTimeline(timeline = []) {
  return timeline
    .filter((e) => e.type === 'follow')
    .map((e) => ({
      id: e.id,
      d: e.d,
      h: e.h,
      by: e.by,
      byId: e.byId,
      title:e.title,
      actions: e.actions || [],
      subjects: e.subjects || [],
      result: e.result || '',
      note: e.note || '',
      next: e.next || '',
      createdAt: e.createdAt,
    }));
}

export function serializeCase(doc) {
  const {
    _id, seenNotices, createdAt, updatedAt, closedAt, referredAt, follows = [], timeline = [], ...rest
  } = doc;
  const tl = Array.isArray(timeline) && timeline.length
    ? [...timeline].sort((a, b) => new Date(b.createdAt||0)-new Date(a.createdAt||0))
    : [];
  const legacyFollows = Array.isArray(follows) && follows.length ? follows : followsFromTimeline(tl);
  const status = rest.status === 'waiting' ? 'working' : rest.status;
  return {
    id: String(_id),
    ...rest,
    status,
    follows: [...legacyFollows].sort((a, b) => new Date(b.createdAt||0)-new Date(a.createdAt||0)),
    timeline: tl,
    referredAt: referredAt || null,
    createdAt: createdAt || null,
    updatedAt: updatedAt || null,
    closedAt: closedAt || null,
  };
}

let cachedLegalUnitId = '';

export async function legalUnitId() {
  if (cachedLegalUnitId) return cachedLegalUnitId;
  const unit = await ensureLegalUnit();
  cachedLegalUnitId = unit.id;
  return cachedLegalUnitId;
}

export function caseDestinations(item) {
  if (Array.isArray(item?.destinations) && item.destinations.length) {
    return item.destinations.map((d) => ({
      unitId: String(d.unitId || ''),
      unitName: d.unitName || '',
      assignedTo: String(d.assignedTo || ''),
      assignedName: d.assignedName || '',
      audience: Array.isArray(d.audience) ? d.audience.map(String) : undefined,
    }));
  }
  return [{
    unitId: String(item?.currentUnitId || ''),
    unitName: item?.currentUnitName || '',
    assignedTo: String(item?.assignedTo || ''),
    assignedName: item?.assignedName || '',
    audience: Array.isArray(item?.audience) ? item.audience.map(String) : undefined,
  }];
}

function destVisibleTo(user, dest, legalId = '') {
  const uidStr = String(user._id);
  const headed = new Set(normalizeUnitIds(user.$locals?.headOfUnitIds));
  if (dest.unitId && headed.has(String(dest.unitId))) return true;
  if (dest.assignedTo && String(dest.assignedTo) === uidStr) return true;
  if (dest.audience?.length) return dest.audience.includes(uidStr) && normalizeUnitIds(user.unitIds).includes(String(dest.unitId));
  if (dest.assignedTo) return false;
  const units = new Set(normalizeUnitIds(user.unitIds));
  if (dest.unitId && units.has(String(dest.unitId))) return true;
  if (hasPerm(user, 'legal') && legalId && String(dest.unitId) === String(legalId)) return true;
  if (hasPerm(user, 'inbox') && dest.unitId && units.has(String(dest.unitId))) return true;
  return false;
}

function assignedHint(event) {
  const name = String(event?.toUserName || '');
  if (event?.toUserId) return true;
  if (!name) return false;
  if (name === event?.toUnitName) return false;
  return !/صندوق مشترک|همه اعضا|همه اعضای/.test(name);
}

export function stampCaseAccess(item) {
  if (!item) return item;
  const users = new Set((item.accessUserIds || []).map(String).filter(Boolean));
  const units = new Set((item.accessUnitIds || []).map(String).filter(Boolean));
  const addDest = (dest) => {
    if (!dest) return;
    if (dest.assignedTo) users.add(String(dest.assignedTo));
    else if (dest.audience?.length) dest.audience.forEach((id) => users.add(String(id)));
    else if (dest.unitId) units.add(String(dest.unitId));
  };
  if (item.referredById) users.add(String(item.referredById));
  if (item.assignedTo) users.add(String(item.assignedTo));
  else if (item.audience?.length) item.audience.forEach((id) => users.add(String(id)));
  caseDestinations(item).forEach(addDest);
  for (const event of item.timeline || []) {
    if (event.byId) users.add(String(event.byId));
    if (event.toUserId) users.add(String(event.toUserId));
    if (event.fromUserId) users.add(String(event.fromUserId));
    if (event.toUnitId && !assignedHint(event)) units.add(String(event.toUnitId));
    if (event.fromUnitId && !event.fromUserId) units.add(String(event.fromUnitId));
  }
  item.accessUserIds = [...users];
  item.accessUnitIds = [...units];
  return item;
}

export function canAccessCase(user, item, legalId = '') {
  if (!user || !item || item.removedAt || !policy.permittedOperation(user,'inbox')) return false;
  if (user.role === 'admin' || hasPerm(user, 'admin') || hasPerm(user, 'inbox_all')) return true;
  const uidStr = String(user._id);
  if (item.referredById && String(item.referredById) === uidStr) return true;
  if ((item.accessUserIds || []).map(String).includes(uidStr)) return true;
  const units = new Set([...normalizeUnitIds(user.unitIds), ...normalizeUnitIds(user.$locals?.headOfUnitIds)]);
  if ((item.accessUnitIds || []).some((id) => units.has(String(id)))) return true;
  if ((item.timeline || []).some((event) => [event.byId, event.toUserId, event.fromUserId].map(String).includes(uidStr))) return true;
  return caseDestinations(item).some((dest) => destVisibleTo(user, dest, legalId));
}

export function canAccessCaseDoc(user, doc) {
  return canAccessCase(user, doc);
}

async function accessFilter(user) {
  if(!policy.permittedOperation(user,'inbox'))return {_id:{$in:[]}};
  if (user.role === 'admin' || hasPerm(user, 'admin') || hasPerm(user, 'inbox_all')) return {};
  const uidStr = String(user._id);
  const units = normalizeUnitIds(user.unitIds);
  const headed = normalizeUnitIds(user.$locals?.headOfUnitIds);
  const legacy = { $or: [{ destinations: { $exists: false } }, { destinations: { $size: 0 } }] };
  const openDest = {
    assignedTo: { $in: ['', null] },
    $or: [{ audience: { $exists: false } }, { audience: { $size: 0 } }, { 'audience.0': { $exists: false } }],
  };
  const or = [
    { assignedTo: uidStr },
    { 'destinations.assignedTo': uidStr },
    { referredById: uidStr },
    { accessUserIds: uidStr },
    { 'timeline.byId': uidStr },
    { 'timeline.toUserId': uidStr },
    { 'timeline.fromUserId': uidStr },
  ];
  if (headed.length) or.push({ currentUnitId: { $in: headed } }, { 'destinations.unitId': { $in: headed } }, { accessUnitIds: { $in: headed } });
  if (units.length) {
    or.push(
      { ...legacy, currentUnitId: { $in: units }, audience: uidStr },
      { ...legacy, currentUnitId: { $in: units }, 'audience.0': { $exists: false }, assignedTo: { $in: ['', null] } },
      { destinations: { $elemMatch: { unitId: { $in: units }, audience: uidStr } } },
      { destinations: { $elemMatch: { unitId: { $in: units }, ...openDest } } },
      { accessUnitIds: { $in: units } },
    );
  }
  if (hasPerm(user, 'legal')) {
    const lid = await legalUnitId();
    or.push(
      { ...legacy, currentUnitId: lid, 'audience.0': { $exists: false }, assignedTo: { $in: ['', null] } },
      { destinations: { $elemMatch: { unitId: lid, ...openDest } } },
    );
  }
  if (!or.length) return { _id: '__none__' };
  return { $or: or };
}

function andClause(filter, clause) {
  if (!clause) return filter;
  filter.$and = [...(filter.$and || []), clause];
  return filter;
}

function unitMatch(unitId) {
  const id = String(unitId);
  return { $or: [{ currentUnitId: id }, { 'destinations.unitId': id }] };
}

export async function migrateWorkCases() {
  const legal = await ensureLegalUnit();
  const rows = await LegalCase.find({
    $or: [
      { currentUnitId: { $in: [null, ''] } },
      { currentUnitId: { $exists: false } },
      { timeline: { $exists: false } },
      { timeline: { $size: 0 } },
      { kind: 'manual' },
      { accessUserIds: { $exists: false } },
      { accessUserIds: { $size: 0 } },
    ],
  });
  let n = 0;
  for (const item of rows) {
    let changed = false;
    if (!item.currentUnitId) {
      item.currentUnitId = legal.id;
      item.currentUnitName = legal.name;
      changed = true;
    }
    if (!Array.isArray(item.timeline) || !item.timeline.length) {
      const tl = [];
      tl.push(makeTimelineEvent('create', { name: item.referredBy || 'سامانه', _id: item.referredById || '' }, {
        note: 'ایجاد پرونده',
        toUnitId: item.currentUnitId || legal.id,
        toUnitName: item.currentUnitName || legal.name,
        createdAt: item.referredAt || item.createdAt || new Date(),
        d: todayJ(),
      }));
      for (const f of item.follows || []) {
        tl.push({
          id: f.id || uid(),
          type: 'follow',
          d: f.d || todayJ(),
          h: f.h || nowTime(),
          by: f.by || '',
          byId: f.byId || '',
          actions: f.actions || [],
          subjects: f.subjects || [],
          result: f.result || '',
          title:f.title,
          note: f.note || '',
          next: f.next || '',
          fromUnitId: '',
          fromUnitName: '',
          toUnitId: '',
          toUnitName: '',
          fromUserId: '',
          toUserId: '',
          toUserName: '',
          status: '',
          createdAt: f.createdAt || new Date(),
        });
      }
      item.timeline = tl;
      changed = true;
    }
    if (item.kind === 'manual') {
      item.kind = 'text';
      changed = true;
    }
    const laterRoute = (item.timeline || []).some((event) => event.type === 'transfer' || event.type === 'assign');
    for (const event of item.timeline || []) {
      if (event.type !== 'create') continue;
      if (!event.fromUserId && item.referredById) {
        event.fromUserId = String(item.referredById);
        changed = true;
      }
      if (!event.fromUserName && item.referredBy) {
        event.fromUserName = String(item.referredBy);
        changed = true;
      }
      if (!laterRoute) {
        if (!event.toUnitId && item.currentUnitId) {
          event.toUnitId = item.currentUnitId;
          event.toUnitName = event.toUnitName || item.currentUnitName || '';
          changed = true;
        }
        if (!event.toUserName && item.assignedName) {
          event.toUserId = event.toUserId || item.assignedTo || '';
          event.toUserName = item.assignedName;
          changed = true;
        }
      }
    }
    const beforeAccess = JSON.stringify([item.accessUserIds || [], item.accessUnitIds || []]);
    stampCaseAccess(item);
    if (beforeAccess !== JSON.stringify([item.accessUserIds || [], item.accessUnitIds || []])) changed = true;
    if (!item.title) {
      if (item.kind === 'installment') item.title = `قسط معوق ${item.contract?.no || ''}`.trim();
      else if (item.kind === 'reservation') item.title = `رزرو ${item.reservation?.no || ''}`.trim();
      else item.title = item.title || 'ارجاع';
      changed = true;
    }
    if (changed) {
      item.updatedAt = new Date();
      await item.save();
      n += 1;
    }
  }
  n += await backfillCaseFileEvents();
  return { migrated: n, legalUnitId: legal.id };
}

export async function backfillCaseFileEvents() {
  const files = await caseFiles().find({ kind: 'workcase' }).project({ parent: 1, title: 1, by: 1, date: 1 }).toArray();
  const byParent = new Map();
  for (const file of files) {
    const id = String(file.parent || '');
    if (!id) continue;
    if (!byParent.has(id)) byParent.set(id, []);
    byParent.get(id).push(file);
  }
  let n = 0;
  for (const [id, rows] of byParent) {
    const item = await LegalCase.findById(id);
    if (!item || item.removedAt) continue;
    item.timeline = item.timeline || [];
    let changed = false;
    for (const file of rows) {
      const name = String(file.title || '').slice(0, 180);
      if (!name) continue;
      if (item.timeline.some((event) => event.type === 'file' && String(event.fileName || '') === name)) continue;
      const when = file.date ? new Date(file.date) : new Date();
      item.timeline.push(makeTimelineEvent('file', { name: file.by || 'سامانه', _id: '' }, {
        note: `پیوست فایل: ${name}`,
        fileName: name,
        title: 'پیوست فایل',
        createdAt: Number.isNaN(when.getTime()) ? new Date() : when,
        d: todayJ(Number.isNaN(when.getTime()) ? new Date() : when),
        h: clockOf(when),
      }));
      changed = true;
    }
    if (!changed) continue;
    stampCaseAccess(item);
    item.updatedAt = new Date();
    await item.save();
    n += 1;
  }
  return n;
}

async function actorFrom(user) {
  const ids = normalizeUnitIds(user?.unitIds);
  const names = [];
  for (const id of ids.slice(0, 3)) {
    try {
      const unit = await getUnitById(id);
      if (unit?.name) names.push(unit.name);
    } catch {}
  }
  return {
    fromUnitId: ids[0] || '',
    fromUnitName: names.join('، '),
    fromUserId: actorId(user),
    fromUserName: actorName(user),
  };
}

export async function noteCaseFile(caseId, user, fileName, action = 'پیوست فایل') {
  const item = await LegalCase.findById(caseId);
  if (!item) return null;
  item.timeline = item.timeline || [];
  item.timeline.push(makeTimelineEvent('file', user, {
    note: `${action}: ${fileName}`,
    fileName: String(fileName || '').slice(0, 180),
    title: action,
  }));
  stampCaseAccess(item);
  item.updatedAt = new Date();
  await item.save();
  return serializeCase(item.toObject());
}

async function resolveUnit(unitId, unitCode) {
  if (unitId) return getUnitById(unitId);
  if (unitCode) {
    const u = await getUnitByCode(unitCode);
    if (!u) throw new AppError('واحد سازمانی پیدا نشد', 404);
    if (!u.active) throw new AppError('این واحد غیرفعال است');
    return u;
  }
  return ensureLegalUnit();
}

async function recipients(unit,body){
  if(body?.delivery!=='members')return undefined;
  if(body.assignedTo)throw new AppError('فقط یک نوع گیرنده انتخاب کنید');
  const members=await User.find({active:true,unitIds:unit.id}).select('_id').lean();
  if(!members.length)throw new AppError('واحد مقصد عضو فعال ندارد');
  return members.map(m=>String(m._id));
}

function destLabel(dest) {
  const who = dest.assignedName || (dest.audience?.length ? 'همه اعضای واحد' : 'صندوق مشترک');
  return `${dest.unitName || 'واحد'} · ${who}`;
}

function destKey(dest) {
  return [dest.unitId, dest.assignedTo || '', dest.audience?.length ? 'members' : ''].join('|');
}

function applyCaseDestinations(item, dests) {
  item.destinations = dests.map((d) => {
    const row = {
      unitId: d.unitId,
      unitName: d.unitName,
      assignedTo: d.assignedTo || '',
      assignedName: d.assignedName || '',
    };
    if (d.audience?.length) row.audience = d.audience;
    return row;
  });
  item.currentUnitId = dests[0].unitId;
  item.currentUnitName = [...new Set(dests.map((d) => d.unitName).filter(Boolean))].join('، ');
  if (dests.length === 1) {
    item.assignedTo = dests[0].assignedTo || '';
    item.assignedName = dests[0].assignedName || '';
    item.audience = dests[0].audience?.length ? dests[0].audience : undefined;
  } else {
    item.assignedTo = '';
    item.assignedName = dests.map(destLabel).join('؛ ');
    item.audience = undefined;
  }
}

async function resolveDestinations(body) {
  const raw = Array.isArray(body?.destinations) ? body.destinations.filter((row) => row && typeof row === 'object') : [];
  const list = raw.length ? raw : [{ unitId: body?.unitId, unitCode: body?.unitCode, assignedTo: body?.assignedTo, delivery: body?.delivery }];
  if (list.length > 12) throw new AppError('حداکثر ۱۲ مقصد برای یک ارجاع مجاز است');
  const out = [];
  const seen = new Set();
  for (const row of list) {
    const unit = await resolveUnit(row.unitId, row.unitCode);
    if (!unit.active) throw new AppError('این واحد غیرفعال است');
    const assignee = await resolveAssignee(unit, row.assignedTo);
    const audience = await recipients(unit, row);
    const dest = {
      unitId: unit.id,
      unitName: unit.name,
      assignedTo: assignee.assignedTo || '',
      assignedName: assignee.assignedName || '',
      audience,
    };
    const key = destKey(dest);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(dest);
  }
  if (!out.length) throw new AppError('حداقل یک مقصد برای ارجاع لازم است');
  return out;
}

function claimSharedCase(item, user) {
  if ((item.destinations?.length || 0) > 1) return;
  if (item.assignedTo) return;
  item.assignedTo = actorId(user);
  item.assignedName = actorName(user);
  if (item.destinations?.length === 1) {
    item.destinations[0].assignedTo = item.assignedTo;
    item.destinations[0].assignedName = item.assignedName;
  }
}
async function resolveAssignee(unit, assignedTo) {
  if (!assignedTo) return { assignedTo: '', assignedName: '' };
  const id = String(assignedTo);
  const user = await User.findById(id).lean();
  if (!user || user.active === false) throw new AppError('کاربر مقصد پیدا نشد', 404);
  const inUnit = normalizeUnitIds(user.unitIds).includes(unit.id) || (unit.memberIds || []).includes(id);
  const isHead = String(unit.headId || '') === id;
  const isManager = user.role === 'admin';
  if (!inUnit && !isHead && !isManager) {
    throw new AppError('این کاربر عضو واحد مقصد یا مدیر قابل‌ارجاع نیست');
  }
  return { assignedTo: id, assignedName: user.name || user.username };
}


export function personalNotices(c,user,seen=[]){
  const id=String(user._id),events=c.timeline||[];
  const routing=events.find(e=>['assign','transfer','create'].includes(e.type));
  const unitIds=normalizeUnitIds(user.unitIds);
  const recipient=caseDestinations(c).some(d=>{
    const direct=String(d.assignedTo||'')===id;
    const unitMember=unitIds.includes(String(d.unitId||''));
    return direct||unitMember&&(d.audience?.length?d.audience.includes(id):!d.assignedTo);
  });
  const follows=events.filter(e=>e.type==='follow');
  if(!follows.length)follows.push(...(c.follows||[]));
  const result=[];
  function add(kind,event){
    const key=kind+'-'+(event?.id||c.id);
    if(!seen.includes(id+':'+key))result.push({kind,key,popup:policy.referralParticipant(c,id,normalizeUnitIds(user.unitIds)),at:event?.createdAt||c.referredAt,eventId:event?.id,excerpt:(event?.note||c.body||'').slice(0,200),by:event?.by||c.referredBy});
  }
  if(recipient&&String(routing?.byId||c.referredById)!==id)add('incoming',routing);
  if(String(c.referredById||'')===id){
    for(const follow of follows)if(follow.byId!==id)add('response',follow);
  }
  return result;
}

export async function seeWorkNotice(id,key,user){
  const c=await getWorkCase(id,user);
  if(typeof key!=='string'||!personalNotices(c,user).some(n=>n.key===key))throw new AppError('اطلاعات ارجاع تغییر کرده است. صندوق را تازه‌سازی کنید.',409);
  await LegalCase.updateOne({_id:id},{$addToSet:{seenNotices:String(user._id)+':'+key}});
  return {ok:true};
}

export async function listWorkCases(user, query = {}) {
  const filter = { ...(await accessFilter(user)), removedAt:null };
  if (query.status && CASE_STATUS_ACCEPT.some((s) => s.k === query.status)) {
    filter.status = query.status === 'working' ? { $in: ['working', 'waiting'] } : query.status;
  }
  if (query.unitId) {
    if (user.role !== 'admin' && !hasPerm(user, 'admin') && !hasPerm(user, 'inbox_all')) {
      const units = new Set(normalizeUnitIds(user.unitIds));
      const lid = hasPerm(user, 'legal') ? await legalUnitId() : '';
      if (!units.has(String(query.unitId)) && String(query.unitId) !== String(lid)) {
        throw new AppError('به این واحد دسترسی ندارید', 403);
      }
    }
    andClause(filter, unitMatch(query.unitId));
  }
  if (query.unitCode) {
    const unit = await getUnitByCode(query.unitCode);
    if (unit) andClause(filter, unitMatch(unit.id));
  }
  if (query.mine === '1' || query.mine === 'true') {
    andClause(filter, { $or: [{ assignedTo: String(user._id) }, { 'destinations.assignedTo': String(user._id) }] });
  }
  const cases = await LegalCase.find(filter).select('+seenNotices').sort({ priority: -1, overdueDays: -1, referredAt: -1 }).lean();
  return cases.map(doc=>{const c=serializeCase(doc);return {...c,notices:personalNotices(c,user,doc.seenNotices)}});
}

export async function getWorkCase(id, user) {
  const item = await LegalCase.findById(id).lean();
  if (!item) throw new AppError('ارجاع پیدا نشد', 404);
  const lid = hasPerm(user, 'legal') ? await legalUnitId() : '';
  if (!canAccessCase(user, item, lid)) throw new AppError('به این ارجاع دسترسی ندارید', 403);
  return serializeCase(item);
}

export async function workStats(user, query = {}) {
  const filter = { ...(await accessFilter(user)), removedAt:null };
  if (query.unitId) andClause(filter, unitMatch(query.unitId));
  if (query.unitCode) {
    const unit = await getUnitByCode(query.unitCode);
    if (unit) andClause(filter, unitMatch(unit.id));
  }
  const rows = await LegalCase.aggregate([
    { $match: filter },
    { $group: { _id: '$status', n: { $sum: 1 }, amt: { $sum: '$chart.overdueAmt' } } },
  ]);
  const by = Object.fromEntries(CASE_STATUS.map((s) => [s.k, { count: 0, amount: 0 }]));
  for (const row of rows) {
    const key = row._id === 'waiting' ? 'working' : row._id;
    if (!by[key]) continue;
    by[key] = { count: by[key].count + row.n, amount: (by[key].amount || 0) + (row.amt || 0) };
  }
  return by;
}

export async function createWorkCase(body, user) {
  if(!policy.permittedOperation(user,'case_create'))throw new AppError('اجازه این عملیات ارجاع را ندارید',403);
  const kindRaw = String(body?.kind || 'text');
  const kind = kindRaw === 'manual' ? 'text' : kindRaw;
  if (!['installment', 'reservation', 'contract', 'payment', 'check', 'report', 'text'].includes(kind)) {
    throw new AppError('نوع ارجاع نامعتبر است');
  }
  const linked=body?.instId||body?.contractId||kind==='contract'||kind==='installment'?'cont':body?.reservationId||kind==='reservation'?'res':body?.ledgerId||body?.checkId||kind==='payment'||kind==='check'?'acct':'';
  if(linked&&!hasPerm(user,linked)&&!hasPerm(user,'admin'))throw new AppError('به پرونده مبدأ دسترسی ندارید',403);
  const dests = await resolveDestinations(body);
  const title = String(body?.title || '').trim().slice(0, 200);
  const bodyText = String(body?.body || body?.note || '').trim().slice(0, 8000);
  const priority = body?.priority === 'high' ? 'high' : 'normal';
  const now = new Date();
  const id = uid();

  let sourceKey = '';
  const clientKey = String(body?.sourceKey || '').trim();
  let customer = body?.customer || undefined;
  let project = body?.project || undefined;
  let propertyUnit = body?.unit || undefined;
  let contract = body?.contract || undefined;
  let installment = body?.installment || undefined;
  let reservation = body?.reservation || undefined;
  let payment = body?.payment || undefined;
  let chart = body?.chart || undefined;
  let overdueDays = Number(body?.overdueDays) || 0;
  let thresholdDays = Number(body?.thresholdDays) || 0;
  let finalTitle = title;
  let finalKind = kind === 'manual' ? 'text' : kind;

  async function returnExisting(exists) {
    const lid = hasPerm(user, 'legal') ? await legalUnitId() : '';
    if (!canAccessCase(user, exists, lid) && user.role !== 'admin' && !hasPerm(user, 'admin')) {
      throw new AppError('این مورد قبلاً ارجاع شده است', 409);
    }
    return serializeCase(exists);
  }

  if (kind === 'installment' || (body?.contractId && body?.instId)) {
    const contractId = String(body.contractId || body?.contract?.id || '');
    const instId = String(body.instId || body?.installment?.id || '');
    if (!contractId || !instId) throw new AppError('قسط برای ارجاع مشخص نیست');
    const c = await Contract.findById(contractId).lean();
    if (!c) throw new AppError('قرارداد پیدا نشد', 404);
    const inst = (c.inst || []).find((i) => i.id === instId);
    if (!inst) throw new AppError('قسط پیدا نشد', 404);
    const settlement=await dossierSettlement(c);
    if (settlement.paid(inst)) throw new AppError('این قسط پرداخت شده و قابل ارجاع نیست');
    sourceKey = `inst:${c._id}:${inst.id}`;
    const exists = await LegalCase.findOne({ sourceKey }).lean();
    if (exists) return returnExisting(exists);
    const cust = await Customer.findById(c.cust).lean();
    const proj = await Project.findById(c.proj).lean();
    const u = (proj?.units || []).find((x) => x.id === c.unit) || {};
    const paid = settlement.contract(c);
    customer = customerSnap(cust);
    project = projectSnap(proj);
    propertyUnit = unitSnap(u);
    contract = {
      id: String(c._id), no: c.no, type: c.type, date: c.date, total: c.total, paid,
      remaining: Math.max(0, c.total - paid),
    };
    installment = {
      id: inst.id, title: inst.title || '', amt: inst.amt || 0, date: inst.date, ref: inst.ref || '', paid: false,
    };
    chart = {
      due: Math.max(0,inst.amt-settlement.received(inst)), paid, remaining: Math.max(0, c.total - paid), contractTotal: c.total, overdueAmt: Math.max(0,inst.amt-settlement.received(inst)),
    };
    finalKind = 'installment';
    finalTitle = finalTitle || `قسط معوق ${c.no} – ${inst.title || ''}`.trim();
  } else if (kind === 'reservation' || body?.reservationId) {
    const reservationId = String(body.reservationId || body?.reservation?.id || '');
    if (!reservationId) throw new AppError('رزرو برای ارجاع مشخص نیست');
    const r = await Reservation.findById(reservationId).lean();
    if (!r) throw new AppError('رزرو پیدا نشد', 404);
    sourceKey = `res:${r._id}`;
    const exists = await LegalCase.findOne({ sourceKey }).lean();
    if (exists) return returnExisting(exists);
    const cust = await Customer.findById(r.cust).lean();
    const proj = await Project.findById(r.proj).lean();
    const u = (proj?.units || []).find((x) => x.id === r.unit) || {};
    const paid = (await dossierSettlement(null,r)).total(r.pays);
    const rem = Math.max(0, (r.doc?.total || r.need || 0) - paid);
    customer = customerSnap(cust);
    project = projectSnap(proj);
    propertyUnit = unitSnap(u);
    reservation = {
      id: String(r._id), no: r.no, need: r.doc?.total || r.need || 0, paid, deadline: r.deadline, st: r.st,
    };
    chart = { due: rem, paid, remaining: rem, contractTotal: r.doc?.total || r.need || 0, overdueAmt: rem };
    finalKind = 'reservation';
    finalTitle = finalTitle || `رزرو ${r.no}`;
  } else if (kind === 'contract' || body?.contractId) {
    const contractId = String(body.contractId || body?.contract?.id || '');
    if (!contractId) throw new AppError('قرارداد برای ارجاع مشخص نیست');
    const c = await Contract.findById(contractId).lean();
    if (!c) throw new AppError('قرارداد پیدا نشد', 404);
    sourceKey = `contract:${c._id}`;
    const openContract = await LegalCase.findOne({ sourceKey, status: { $ne: 'done' } }).lean();
    if (openContract) return returnExisting(openContract);
    const closedContract = await LegalCase.findOne({ sourceKey }).lean();
    if (closedContract) sourceKey = `contract:${c._id}:${id}`;
    const cust = await Customer.findById(c.cust).lean();
    const proj = await Project.findById(c.proj).lean();
    const u = (proj?.units || []).find((x) => x.id === c.unit) || {};
    const paid = (await dossierSettlement(c)).contract(c);
    customer = customerSnap(cust);
    project = projectSnap(proj);
    propertyUnit = unitSnap(u);
    contract = {
      id: String(c._id), no: c.no, type: c.type, date: c.date, total: c.total, paid,
      remaining: Math.max(0, c.total - paid),
    };
    chart = {
      due: Math.max(0, c.total - paid), paid, remaining: Math.max(0, c.total - paid),
      contractTotal: c.total, overdueAmt: Math.max(0, c.total - paid),
    };
    finalKind = 'contract';
    finalTitle = finalTitle || `قرارداد ${c.no}`;
  } else if (kind === 'payment' || kind === 'check' || body?.ledgerId || body?.checkId) {
    const ledgerId = String(body.ledgerId || '');
    const checkId = String(body.checkId || '');
    if (ledgerId) {
      const led = await Ledger.findById(ledgerId).lean();
      if (!led) throw new AppError('سند حسابداری پیدا نشد', 404);
      sourceKey = `ledger:${led._id}`;
      const exists = await LegalCase.findOne({ sourceKey, status: { $ne: 'done' } }).lean();
      if (exists) return returnExisting(exists);
      const any = await LegalCase.findOne({ sourceKey }).lean();
      if (any) sourceKey = `ledger:${led._id}:${id}`;
      payment = {
        id: String(led._id), amt: led.amt || 0, date: led.date || '', ref: led.ref || '',
        acct: '', payer: '',
      };
      chart = { due: led.amt || 0, paid: 0, remaining: led.amt || 0, contractTotal: led.amt || 0, overdueAmt: led.amt || 0 };
      finalKind = 'payment';
      finalTitle = finalTitle || `سند حساب ${led.desc || led._id}`;
    } else if (checkId) {
      const ch = await Check.findById(checkId).lean();
      if (!ch) throw new AppError('چک پیدا نشد', 404);
      sourceKey = `check:${ch._id}`;
      const exists = await LegalCase.findOne({ sourceKey, status: { $ne: 'done' } }).lean();
      if (exists) return returnExisting(exists);
      const any = await LegalCase.findOne({ sourceKey }).lean();
      if (any) sourceKey = `check:${ch._id}:${id}`;
      const party = ch.party ? await Party.findById(ch.party).lean() : null;
      if (party?.custId) {
        const cust = await Customer.findById(party.custId).lean();
        if (cust) customer = customerSnap(cust);
      }
      payment = {
        id: String(ch._id), amt: ch.amt || 0, date: ch.dueDate || ch.regDate || '', ref: ch.sayad || ch.serial || '',
        acct: ch.bank || '', payer: party?.name || ch.holder || '',
      };
      chart = { due: ch.amt || 0, paid: 0, remaining: ch.amt || 0, contractTotal: ch.amt || 0, overdueAmt: ch.amt || 0 };
      finalKind = 'check';
      finalTitle = finalTitle || `چک ${ch.sayad || ch.serial || ch._id}`;
    } else {
      throw new AppError('پرداخت برای ارجاع مشخص نیست');
    }
    if (!finalKind) finalKind = 'payment';
  } else {
    finalKind = kind === 'report' ? 'report' : 'text';
    if (!finalTitle && !bodyText) throw new AppError('عنوان یا متن ارجاع را وارد کنید');
    finalTitle = finalTitle || (finalKind === 'report' ? 'ارجاع گزارش' : 'ارجاع متنی');
    // Client key only allowed for free-text idempotency; otherwise unique per case
    sourceKey = (clientKey && /^text:/.test(clientKey)) ? clientKey : `text:${id}`;
  }

  if (!sourceKey) sourceKey = `${finalKind}:${id}`;
  const exists = await LegalCase.findOne({ sourceKey }).lean();
  if (exists) return returnExisting(exists);

  if (!thresholdDays) {
    const meta = await Meta.findById('crm').lean();
    thresholdDays = Math.max(1, Number(meta?.legalDays) || 7);
  }

  const from = await actorFrom(user);
  const createEv = makeTimelineEvent('create', user, {
    ...from,
    note: bodyText || 'ایجاد ارجاع',
    toUnitId: dests[0].unitId,
    toUnitName: [...new Set(dests.map((d) => d.unitName))].join('، '),
    toUserId: dests.length === 1 ? dests[0].assignedTo : '',
    toUserName: dests.length === 1 ? (dests[0].assignedName || destLabel(dests[0])) : dests.map(destLabel).join('؛ '),
  });

  const payload = {
      _id: id,
      sourceKey,
      kind: finalKind,
      title: finalTitle,
      body: bodyText,
      status: 'new',
      priority,
      referredAt: now,
      referredBy: actorName(user),
      referredById: actorId(user),
      thresholdDays,
      overdueDays,
      customer,
      project,
      unit: propertyUnit,
      contract,
      installment,
      reservation,
      payment,
      ledgerId: body?.ledgerId ? String(body.ledgerId) : '',
      checkId: body?.checkId ? String(body.checkId) : '',
      chart,
      follows: [],
      timeline: [createEv],
      createdAt: now,
      updatedAt: now,
  };
  applyCaseDestinations(payload, dests);
  stampCaseAccess(payload);

  let doc;
  try {
    doc = await LegalCase.create(payload);
  } catch (err) {
    if (err?.code === 11000) {
      const again = await LegalCase.findOne({ sourceKey }).lean();
      if (again) return returnExisting(again);
    }
    throw err;
  }
  return serializeCase(doc.toObject());
}

export async function updateWorkStatus(id, status, user) {
  if(!policy.permittedOperation(user,'case_status'))throw new AppError('اجازه این عملیات ارجاع را ندارید',403);
  if (!CASE_STATUS.some((s) => s.k === status)) throw new AppError('وضعیت نامعتبر است');
  const item = await LegalCase.findById(id);
  if (!item) throw new AppError('ارجاع پیدا نشد', 404);
  const lid = hasPerm(user, 'legal') ? await legalUnitId() : '';
  if (!canAccessCase(user, item, lid)) throw new AppError('به این ارجاع دسترسی ندارید', 403);
  const prev = item.status === 'waiting' ? 'working' : item.status;
  item.status = status;
  item.updatedAt = new Date();
  if (status === 'done') item.closedAt = new Date();
  if (status === 'working') claimSharedCase(item, user);
  const stName = (k) => (CASE_STATUS.find((s) => s.k === k) || { l: k }).l;
  item.timeline = item.timeline || [];
  item.timeline.push(makeTimelineEvent('status', user, {
    note: `تغییر وضعیت از «${stName(prev)}» به «${stName(status)}»`,
    status,
  }));
  stampCaseAccess(item);
  await item.save();
  return serializeCase(item.toObject());
}

export async function addWorkFollowUp(id, body, user) {
  if(!policy.permittedOperation(user,'case_follow'))throw new AppError('اجازه این عملیات ارجاع را ندارید',403);
  const item = await LegalCase.findById(id);
  if (!item) throw new AppError('ارجاع پیدا نشد', 404);
  const lid = hasPerm(user, 'legal') ? await legalUnitId() : '';
  if (!canAccessCase(user, item, lid)) throw new AppError('به این ارجاع دسترسی ندارید', 403);
  const actions = Array.isArray(body?.actions) ? body.actions.filter((a) => FOLLOW_ACTIONS.some((x) => x.k === a)) : [];
  const subjects = Array.isArray(body?.subjects) ? body.subjects.filter((a) => FOLLOW_SUBJECTS.some((x) => x.k === a)) : [];
  const result = FOLLOW_RESULTS.some((x) => x.k === body?.result) ? body.result : 'other';
  const note = String(body?.note || '').trim();
  if (!actions.length && !subjects.length && !note) throw new AppError('حداقل یک اقدام، موضوع یا توضیح ثبت کنید');
  if (note.length > 4000) throw new AppError('توضیح پیگیری خیلی طولانی است');
  const next = String(body?.next || '').trim();
  const title=String(body?.title||'').trim();
  if(title.length>160)throw new AppError('عنوان پیگیری بیش از ۱۶۰ نویسه است');
  const follow = makeTimelineEvent('follow', user, {
    title,
    actions, subjects, result, note, next,
  });
  item.timeline = item.timeline || [];
  item.timeline.push(follow);
  item.follows = item.follows || [];
  item.follows.push({
    id: follow.id,
    title,
    d: follow.d,
    h: follow.h,
    by: follow.by,
    byId: follow.byId,
    actions,
    subjects,
    result,
    note,
    next,
    createdAt: follow.createdAt,
  });
  if (result === 'paid') item.status = 'done';
  else if (result === 'promised' || next) item.status = 'working';
  else if (item.status === 'new' || item.status === 'waiting') item.status = 'working';
  claimSharedCase(item, user);
  stampCaseAccess(item);
  item.updatedAt = new Date();
  if (item.status === 'done') item.closedAt = new Date();
  await item.save();
  return serializeCase(item.toObject());
}

export async function transferWorkCase(id, body, user) {
  if(!policy.permittedOperation(user,'case_transfer'))throw new AppError('اجازه این عملیات ارجاع را ندارید',403);
  const item = await LegalCase.findById(id);
  if (!item) throw new AppError('ارجاع پیدا نشد', 404);
  const lid = hasPerm(user, 'legal') ? await legalUnitId() : '';
  if (!canAccessCase(user, item, lid)) throw new AppError('به این ارجاع دسترسی ندارید', 403);
  const dests = await resolveDestinations(body);
  const prev = caseDestinations(item);
  if (dests.length === prev.length && dests.every((d, i) => destKey(d) === destKey(prev[i]))) {
    throw new AppError('مقصد ارجاع تغییری نکرده است');
  }
  const note = String(body?.note || body?.body || '').trim().slice(0, 4000);
  const fromUnitId = item.currentUnitId || '';
  const fromUnitName = item.currentUnitName || '';
  const fromUserId = item.assignedTo || actorId(user);
  const fromUserName = item.assignedName || actorName(user);
  const toUnitName = [...new Set(dests.map((d) => d.unitName))].join('، ');
  item.timeline = item.timeline || [];
  item.timeline.push(makeTimelineEvent('transfer', user, {
    note: note || `انتقال به ${toUnitName}`,
    fromUnitId,
    fromUnitName,
    fromUserId,
    fromUserName,
    toUnitId: dests[0].unitId,
    toUnitName,
    toUserId: dests.length === 1 ? dests[0].assignedTo : '',
    toUserName: dests.length === 1 ? (dests[0].assignedName || destLabel(dests[0])) : dests.map(destLabel).join('؛ '),
  }));
  applyCaseDestinations(item, dests);
  stampCaseAccess(item);
  // واحد جدید باید از «ارجاع‌شده» شروع کند تا خودش «در حال پیگیری» بزند
  const prevUnits = new Set(prev.map((d) => d.unitId).filter(Boolean));
  const unitChanged = dests.some((d) => !prevUnits.has(d.unitId)) || dests.length !== prev.length;
  if (unitChanged) {
    item.status = 'new';
    item.closedAt = undefined;
  }
  item.updatedAt = new Date();
  await item.save();
  return serializeCase(item.toObject());
}

export async function assignWorkCase(id, body, user) {
  if(!policy.permittedOperation(user,'case_assign'))throw new AppError('اجازه این عملیات ارجاع را ندارید',403);
  const item = await LegalCase.findById(id);
  if (!item) throw new AppError('ارجاع پیدا نشد', 404);
  const lid = hasPerm(user, 'legal') ? await legalUnitId() : '';
  if (!canAccessCase(user, item, lid)) throw new AppError('به این ارجاع دسترسی ندارید', 403);
  const dests = caseDestinations(item);
  let idx = 0;
  if (body?.unitId) {
    idx = dests.findIndex((d) => d.unitId === String(body.unitId));
    if (idx < 0) throw new AppError('این واحد در مقصدهای ارجاع نیست');
  } else if (dests.length > 1) {
    const mine = new Set(normalizeUnitIds(user.unitIds));
    const found = dests.findIndex((d) => mine.has(d.unitId));
    if (found >= 0) idx = found;
  }
  const unit = dests[idx]?.unitId
    ? await getUnitById(dests[idx].unitId)
    : await ensureLegalUnit();
  const assignee = await resolveAssignee(unit, body?.assignedTo);
  if (!assignee.assignedTo) throw new AppError('مسئول را انتخاب کنید');
  const fromUserId = dests[idx]?.assignedTo || '';
  const fromUserName = dests[idx]?.assignedName || '';
  dests[idx] = {
    ...dests[idx],
    unitId: unit.id,
    unitName: unit.name,
    assignedTo: assignee.assignedTo,
    assignedName: assignee.assignedName,
    audience: undefined,
  };
  item.timeline = item.timeline || [];
  item.timeline.push(makeTimelineEvent('assign', user, {
    note: String(body?.note || '').trim().slice(0, 2000) || `واگذاری به ${assignee.assignedName}`,
    fromUnitId: dests[idx]?.unitId || unit.id,
    fromUnitName: dests[idx]?.unitName || unit.name,
    fromUserId,
    fromUserName,
    toUserId: assignee.assignedTo,
    toUserName: assignee.assignedName,
    toUnitId: unit.id,
    toUnitName: unit.name,
  }));
  applyCaseDestinations(item, dests);
  stampCaseAccess(item);
  if (item.status === 'new') item.status = 'working';
  item.updatedAt = new Date();
  await item.save();
  return serializeCase(item.toObject());
}

export async function unitsForRefer() {
  return listUnits({ activeOnly: true });
}

export async function deleteWorkCase(id, user) {
  if(!policy.permittedOperation(user,'case_remove'))throw new AppError('اجازه این عملیات ارجاع را ندارید',403);
  const item = await LegalCase.findById(id);
  if (!item) throw new AppError('ارجاع پیدا نشد', 404);
  const lid = hasPerm(user, 'legal') ? await legalUnitId() : '';
  if(item.removedAt)throw new AppError('ارجاع پیدا نشد',404);
  const allowed = hasPerm(user,'admin') || (canAccessCase(user,item,lid) && (hasPerm(user,'work_delete') || actorId(user)===String(item.referredById)));
  if (!allowed) throw new AppError('اجازه حذف این ارجاع را ندارید', 403);
  if(/^(inst|res):/.test(item.sourceKey)){
    await LegalCase.updateOne({_id:id,removedAt:null},{$set:{removedSource:item.sourceKey,sourceKey:'removed:'+id,removedAt:new Date(),status:'done'}});
  }else await item.deleteOne();
  await removeCaseFiles(id);
  return { ok: true, id: String(id) };
}

// Called only for IDs actually deleted inside the CRM transaction.
export async function removeLinkedCases(kind,removed,user,session){
  const field={customers:'customer.id',contracts:'contract.id',reservations:'reservation.id',projects:'project.id'}[kind];
  if(!field||!removed.length)return [];
  const matches=await LegalCase.find({[field]:{$in:removed}}).session(session).lean();
  if(!matches.length)return [];
  const legalId=!hasPerm(user,'admin')&&hasPerm(user,'legal')?await legalUnitId():'';
  for(const item of matches){
    const allowed=hasPerm(user,'admin')||(canAccessCase(user,item,legalId)&&(hasPerm(user,'work_delete')||actorId(user)===String(item.referredById)));
    if(!allowed||!policy.permittedOperation(user,'case_remove'))throw new AppError('پرونده ارجاع وابسته دارد و مجوز حذف آن را ندارید',403);
  }
  const ids=matches.map(item=>item._id);
  await LegalCase.deleteMany({_id:{$in:ids}},{session});
  return ids;
}
