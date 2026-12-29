import mongoose from 'mongoose';
import { LegalCase, OrgUnit, User } from './models.js';
import { PERM_DEFS, normalizeDashKind, normalizeUnitIds } from './perms.js';
import { AppError } from './validate.js';
import { uid } from './dates.js';

const CODE_RE = /^[a-z][a-z0-9_-]{1,31}$/;

export function serializeUnit(doc) {
  if (!doc) return null;
  return {
    id: String(doc._id),
    name: doc.name || '',
    perms:doc.perms||[],
    dashKind:normalizeDashKind(doc.dashKind),
    code: doc.code || '',
    note: doc.note || '',
    active: doc.active !== false,
    memberIds: normalizeUnitIds(doc.memberIds),
    headId: doc.headId ? String(doc.headId) : '',
    createdAt: doc.createdAt || null,
    updatedAt: doc.updatedAt || null,
  };
}

export async function listUnits({ activeOnly = false } = {}) {
  const filter = activeOnly ? { active: true } : {};
  const rows = await OrgUnit.find(filter).sort({ name: 1 }).lean();
  return rows.map(serializeUnit);
}

export async function getUnitById(id) {
  const unit = await OrgUnit.findById(id).lean();
  if (!unit) throw new AppError('واحد سازمانی پیدا نشد', 404);
  return serializeUnit(unit);
}

export async function getUnitByCode(code) {
  const unit = await OrgUnit.findOne({ code: String(code || '').toLowerCase().trim() }).lean();
  return unit ? serializeUnit(unit) : null;
}

async function assertUserIdsExist(ids) {
  const list = normalizeUnitIds(ids);
  if (!list.length) return [];
  const found = await User.find({ _id: { $in: list.filter((id) => mongoose.isValidObjectId(id)) } }).select('_id').lean();
  const ok = new Set(found.map((u) => String(u._id)));
  const bad = list.filter((id) => !ok.has(id));
  if (bad.length) throw new AppError('یک یا چند عضو انتخاب‌شده در سامانه وجود ندارد');
  return list;
}

/** Sync membership using $addToSet / $pull — safer than full-array replace under concurrency. */
export async function syncMembership(unitId, memberIds) {
  const id = String(unitId);
  const members = new Set(normalizeUnitIds(memberIds));
  const users = await User.find().select('_id unitIds').lean();
  const ops = [];
  for (const user of users) {
    const uidStr = String(user._id);
    const has = normalizeUnitIds(user.unitIds).includes(id);
    const should = members.has(uidStr);
    if (should && !has) ops.push(User.updateOne({ _id: user._id }, { $addToSet: { unitIds: id } }));
    else if (!should && has) ops.push(User.updateOne({ _id: user._id }, { $pull: { unitIds: id } }));
  }
  if (ops.length) await Promise.all(ops);
}

export async function syncUserUnits(userId, unitIds) {
  const id = String(userId);
  const wanted = new Set(normalizeUnitIds(unitIds));
  const units = await OrgUnit.find().select('_id memberIds').lean();
  const ops = [];
  for (const unit of units) {
    const unitId = String(unit._id);
    const has = normalizeUnitIds(unit.memberIds).includes(id);
    const should = wanted.has(unitId);
    if (should && !has) {
      ops.push(OrgUnit.updateOne(
        { _id: unit._id },
        { $addToSet: { memberIds: id }, $set: { updatedAt: new Date() } },
      ));
    } else if (!should && has) {
      ops.push(OrgUnit.updateOne(
        { _id: unit._id },
        { $pull: { memberIds: id }, $set: { updatedAt: new Date() } },
      ));
    }
  }
  if (ops.length) await Promise.all(ops);
}

/** Keep legal unit membership aligned with role=legal + active users. */
export async function ensureLegalUnit() {
  const now = new Date();
  let unit = await OrgUnit.findOne({ code: 'legal' });
  if (!unit) {
    unit = await OrgUnit.create({
      _id: uid(),
      name: 'واحد حقوقی',
      code: 'legal',
      note: 'ارجاع معوقات و پرونده‌های حقوقی',
      dashKind: 'legal',
      active: true,
      memberIds: [],
      headId: '',
      createdAt: now,
      updatedAt: now,
    });
  }
  const legalId = String(unit._id);
  const legalUsers = await User.find({ role: 'legal', active: { $ne: false } }).select('_id').lean();
  const legalMemberIds = legalUsers.map((u) => String(u._id));

  // Add current legal users
  await User.updateMany(
    { _id: { $in: legalMemberIds } },
    { $addToSet: { unitIds: legalId } },
  );

  const extras = await User.find({
    unitIds: legalId,
    _id: { $nin: legalMemberIds },
    active: { $ne: false },
  }).select('_id').lean();
  const merged = [...new Set([...legalMemberIds, ...extras.map((u) => String(u._id))])];
  unit.memberIds = merged;
  if (!normalizeDashKind(unit.dashKind)) unit.dashKind = 'legal';
  unit.updatedAt = now;
  await unit.save();
  return serializeUnit(unit.toObject ? unit.toObject() : unit);
}

/** After user save: force legal membership when role is legal; sync dual-write. */
export async function applyUserUnitMembership(user) {
  let unitIds = normalizeUnitIds(user.unitIds);
  if (user.role === 'legal' && user.active !== false) {
    let legal = await getUnitByCode('legal');
    if (!legal) legal = await ensureLegalUnit();
    if (!unitIds.includes(legal.id)) unitIds.push(legal.id);
  }
  if (user.active === false) unitIds = [];
  user.unitIds = unitIds;
  await User.updateOne({ _id: user._id }, { $set: { unitIds } });
  await syncUserUnits(user._id, unitIds);
  return unitIds;
}

export async function createUnit(body) {
  const name = String(body?.name || '').trim();
  const code = String(body?.code || '').trim().toLowerCase();
  const note = String(body?.note || '').trim();
  const active = body?.active !== false && body?.active !== 'false';
  const memberIds = await assertUserIdsExist(body?.memberIds);
  const headId = body?.headId ? String(body.headId) : '';
  if (name.length < 2 || name.length > 80) throw new AppError('نام واحد را وارد کنید');
  if (!CODE_RE.test(code)) throw new AppError('کد واحد فقط حروف انگلیسی کوچک، عدد، خط تیره و زیرخط (۲ تا ۳۲ نویسه)');
  if (headId) {
    await assertUserIdsExist([headId]);
    if (!memberIds.includes(headId)) memberIds.push(headId);
  }
  const now = new Date();
  try {
    const unit = await OrgUnit.create({
      _id: uid(),
      name,
      code,
      perms:PERM_DEFS.filter(p=>p.k!=='admin'&&body?.perms?.includes(p.k)).map(p=>p.k),
      dashKind:normalizeDashKind(body?.dashKind),
      note: note.slice(0, 1000),
      active,
      memberIds,
      headId,
      createdAt: now,
      updatedAt: now,
    });
    await syncMembership(unit._id, memberIds);
    return serializeUnit(unit.toObject());
  } catch (err) {
    if (err?.code === 11000) throw new AppError('کد واحد تکراری است', 409);
    throw err;
  }
}

export async function updateUnit(id, body) {
  const unit = await OrgUnit.findById(id);
  if (!unit) throw new AppError('واحد سازمانی پیدا نشد', 404);
  if(Array.isArray(body?.perms))unit.perms=PERM_DEFS.filter(p=>p.k!=='admin'&&body.perms.includes(p.k)).map(p=>p.k);
  if(body?.dashKind!==undefined)unit.dashKind=normalizeDashKind(body.dashKind);
  if (body?.name != null) {
    const name = String(body.name).trim();
    if (name.length < 2 || name.length > 80) throw new AppError('نام واحد را وارد کنید');
    unit.name = name;
  }
  if (body?.code != null && String(body.code).trim().toLowerCase() !== unit.code) {
    if (unit.code === 'legal') throw new AppError('کد واحد حقوقی قابل تغییر نیست');
    const code = String(body.code).trim().toLowerCase();
    if (!CODE_RE.test(code)) throw new AppError('کد واحد فقط حروف انگلیسی کوچک، عدد، خط تیره و زیرخط (۲ تا ۳۲ نویسه)');
    unit.code = code;
  }
  if (body?.note != null) unit.note = String(body.note).trim().slice(0, 1000);
  if (typeof body?.active === 'boolean') {
    if (unit.code === 'legal' && !body.active) throw new AppError('واحد حقوقی را نمی‌توان غیرفعال کرد');
    unit.active = body.active;
  }
  if (Array.isArray(body?.memberIds)) {
    unit.memberIds = await assertUserIdsExist(body.memberIds);
  }
  if (body?.headId !== undefined) {
    unit.headId = body.headId ? String(body.headId) : '';
    if (unit.headId) {
      await assertUserIdsExist([unit.headId]);
      if (!unit.memberIds.includes(unit.headId)) unit.memberIds.push(unit.headId);
    }
  }
  unit.updatedAt = new Date();
  try {
    await unit.save();
  } catch (err) {
    if (err?.code === 11000) throw new AppError('کد واحد تکراری است', 409);
    throw err;
  }
  await syncMembership(unit._id, unit.memberIds);
  // Keep names on open workcases in sync when unit renamed
  if (body?.name != null) {
    const unitId = String(unit._id);
    await LegalCase.updateMany(
      { currentUnitId: unitId, $or: [{ destinations: { $exists: false } }, { destinations: { $size: 0 } }, { destinations: { $size: 1 } }] },
      { $set: { currentUnitName: unit.name, updatedAt: new Date() } },
    );
    await LegalCase.updateMany(
      { 'destinations.unitId': unitId },
      { $set: { 'destinations.$[d].unitName': unit.name, updatedAt: new Date() } },
      { arrayFilters: [{ 'd.unitId': unitId }] },
    );
    const multi = await LegalCase.find({ 'destinations.unitId': unitId, 'destinations.1': { $exists: true } }).select('destinations').lean();
    for (const row of multi) {
      const names = [...new Set((row.destinations || []).map((d) => d.unitId === unitId ? unit.name : d.unitName).filter(Boolean))];
      await LegalCase.updateOne({ _id: row._id }, { $set: { currentUnitName: names.join('، '), updatedAt: new Date() } });
    }
  }
  return serializeUnit(unit.toObject());
}

export async function deleteUnit(id) {
  const unit = await OrgUnit.findById(id);
  if (!unit) throw new AppError('واحد سازمانی پیدا نشد', 404);
  if (unit.code === 'legal') throw new AppError('واحد حقوقی قابل حذف نیست');
  const open = await LegalCase.countDocuments({
    $or: [{ currentUnitId: String(unit._id) }, { 'destinations.unitId': String(unit._id) }],
    status: { $ne: 'done' },
    removedAt: null,
  });
  if (open > 0) {
    throw new AppError(`این واحد ${open} ارجاع باز دارد؛ اول منتقل یا مختومه کنید`);
  }
  // Remap done cases label so history stays readable
  const unitId = String(unit._id);
  const gone = `${unit.name} (حذف‌شده)`;
  await LegalCase.updateMany(
    { currentUnitId: unitId, $or: [{ destinations: { $exists: false } }, { destinations: { $size: 0 } }, { destinations: { $size: 1 } }] },
    { $set: { currentUnitName: gone, updatedAt: new Date() } },
  );
  await LegalCase.updateMany(
    { 'destinations.unitId': unitId },
    { $set: { 'destinations.$[d].unitName': gone, updatedAt: new Date() } },
    { arrayFilters: [{ 'd.unitId': unitId }] },
  );
  const leftover = await LegalCase.find({ 'destinations.unitId': unitId, 'destinations.1': { $exists: true } }).select('destinations').lean();
  for (const row of leftover) {
    const names = [...new Set((row.destinations || []).map((d) => d.unitId === unitId ? gone : d.unitName).filter(Boolean))];
    await LegalCase.updateOne({ _id: row._id }, { $set: { currentUnitName: names.join('، '), updatedAt: new Date() } });
  }
  await syncMembership(unit._id, []);
  await unit.deleteOne();
  return { ok: true };
}
