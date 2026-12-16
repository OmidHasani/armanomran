import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDb } from '../server/db.js';
import { Contract, Customer, Reservation } from '../server/models.js';
import { ContractEvent } from '../server/contract-history.js';
import { Activity } from '../server/activity.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

function clockFrom(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
}

function extractRef(text) {
  const raw = String(text || '');
  const m = raw.match(/(?:پیگیری|فیش)\s*([0-9۰-۹٠-٩A-Za-z\-]+)/)
    || raw.match(/·\s*([0-9۰-۹٠-٩]{8,})\s*(?:·|$)/);
  return m?.[1] || '';
}

await connectDb();

const events = await ContractEvent.find().sort({ at: 1 }).lean();
const byContract = new Map();
for (const ev of events) {
  const list = byContract.get(ev.contract) || [];
  list.push(ev);
  byContract.set(ev.contract, list);
}

let payUpdated = 0;
let moveUpdated = 0;
const contracts = await Contract.find().select('inst movements');
for (const c of contracts) {
  const history = byContract.get(c._id) || [];
  let dirty = false;
  for (const inst of c.inst || []) {
    for (const part of inst.parts || []) {
      if (part.by && part.time) continue;
      const ref = String(part.ref || '');
      const hit = [...history].reverse().find((ev) => (ev.changes || []).some((line) => {
        if (!/ثبت واریز|ویرایش واریز/.test(line)) return false;
        if (ref && String(line).includes(ref)) return true;
        if (part.id && String(line).includes(part.id)) return true;
        return false;
      }));
      if (!hit) continue;
      if (!part.by && hit.actor) { part.by = hit.actor; dirty = true; }
      if (!part.time && hit.at) { part.time = clockFrom(new Date(hit.at)); dirty = true; }
      payUpdated += 1;
    }
  }
  for (const m of c.movements || []) {
    if (m.by && m.time) continue;
    const hit = [...history].reverse().find((ev) => (ev.changes || []).some((line) => {
      if (!/ثبت واریز|ویرایش واریز|حذف واریز/.test(line)) return false;
      if (m.ref && String(line).includes(m.ref)) return true;
      if (m.id && String(line).includes(m.id)) return true;
      return false;
    }));
    if (!hit) continue;
    if (!m.by && hit.actor) { m.by = hit.actor; dirty = true; }
    if (!m.time && hit.at) { m.time = clockFrom(new Date(hit.at)); dirty = true; }
    moveUpdated += 1;
  }
  if (dirty) {
    c.markModified('inst');
    c.markModified('movements');
    await c.save();
  }
}

let resUpdated = 0;
const reservations = await Reservation.find().select('pays log by');
for (const r of reservations) {
  let dirty = false;
  for (const p of r.pays || []) {
    if (p.by && p.time) continue;
    const log = (r.log || []).find((l) => l?.t && (
      (p.id && String(l.t).includes(p.id)) || (p.ref && String(l.t).includes(p.ref))
    ));
    if (!p.by && (log?.by || r.by)) { p.by = log?.by || r.by; dirty = true; }
    if (!p.time && log?.h) { p.time = String(log.h).slice(0, 5); dirty = true; }
    if (p.by || p.time) resUpdated += 1;
  }
  if (dirty) {
    r.markModified('pays');
    await r.save();
  }
}

let custUpdated = 0;
const customers = await Customer.find({ $or: [{ openedBy: { $exists: false } }, { openedBy: '' }] });
for (const c of customers) {
  const created = c.createdAt;
  if (!created) continue;
  const from = new Date(created.getTime() - 5 * 60 * 1000);
  const to = new Date(created.getTime() + 30 * 60 * 1000);
  const act = await Activity.findOne({
    at: { $gte: from, $lte: to },
    action: /ثبت|ویرایش/,
    $or: [
      { details: new RegExp(c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) },
      { details: c.nid ? new RegExp(c.nid) : null },
    ].filter(Boolean),
  }).sort({ at: 1 }).lean();
  if (act?.actor) {
    c.openedBy = act.actor;
    await c.save();
    custUpdated += 1;
  }
}

console.log({ payUpdated, moveUpdated, resUpdated, custUpdated, contractEvents: events.length });
await mongoose.disconnect();
