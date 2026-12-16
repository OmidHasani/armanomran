import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDb } from '../server/db.js';
import { LegalCase, Contract, Check, Reservation } from '../server/models.js';
import settlementIndex from '../server/settlement.cjs';
import { syncInstallmentCasePayments } from '../server/legal.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

await connectDb();

const openBefore = await LegalCase.find({
  status: { $ne: 'done' },
  removedAt: null,
  sourceKey: { $regex: /^inst:/ },
}).select('sourceKey title status chart.overdueAmt').lean();

const [contracts, checks, reservations] = await Promise.all([
  Contract.find().lean(),
  Check.find().select('status dueDate').lean(),
  Reservation.find().select('pays').lean(),
]);
const settlement = settlementIndex(checks, reservations);
const contractMap = new Map(contracts.map((c) => [String(c._id), c]));

const alreadyPaid = [];
for (const item of openBefore) {
  const m = String(item.sourceKey || '').match(/^inst:([^:]+):(.+)$/);
  if (!m) continue;
  const contract = contractMap.get(m[1]);
  const inst = (contract?.inst || []).find((i) => String(i.id) === String(m[2]));
  if (inst && settlement.paid(inst)) {
    alreadyPaid.push({
      id: item._id,
      title: item.title,
      sourceKey: item.sourceKey,
      status: item.status,
    });
  }
}

console.log('Open installment referrals:', openBefore.length);
console.log('Of which installment already paid:', alreadyPaid.length);
if (alreadyPaid.length) {
  for (const row of alreadyPaid) console.log(' -', row.id, row.status, row.title || row.sourceKey);
}

const result = await syncInstallmentCasePayments('سامانه (پاکسازی ارجاع‌های تسویه‌شده)');
console.log('Sync result:', result);

const stillOpenPaid = [];
const openAfter = await LegalCase.find({
  status: { $ne: 'done' },
  removedAt: null,
  sourceKey: { $regex: /^inst:/ },
}).select('sourceKey title status').lean();
for (const item of openAfter) {
  const m = String(item.sourceKey || '').match(/^inst:([^:]+):(.+)$/);
  if (!m) continue;
  const contract = contractMap.get(m[1]);
  const inst = (contract?.inst || []).find((i) => String(i.id) === String(m[2]));
  if (inst && settlement.paid(inst)) stillOpenPaid.push(item._id);
}
console.log('Still open but paid after sync:', stillOpenPaid.length);
if (stillOpenPaid.length) console.log(stillOpenPaid);

await mongoose.disconnect();
