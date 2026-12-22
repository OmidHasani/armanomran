/**
 * Batch-pay UI helpers: fee split must work with the production `sum` helper.
 * Catches "f is not a function" before it reaches the payment dialog.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const appJs = fs.readFileSync(path.join(root, 'public/app.js'), 'utf8');
const batchJs = fs.readFileSync(path.join(root, 'public/batch-pay.js'), 'utf8');
const dossierJs = fs.readFileSync(path.join(root, 'public/dossier.js'), 'utf8');
const acctJs = fs.readFileSync(path.join(root, 'public/acct.js'), 'utf8');
const cddJs = fs.readFileSync(path.join(root, 'public/cdd.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');

function productionSum() {
  const line = appJs.split('\n').find((row) => row.startsWith('const sum='));
  assert.ok(line, 'app.js sum helper missing');
  const src = line.slice(0, line.indexOf(',toast='));
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(src + '; this.sum = sum;', sandbox);
  return sandbox.sum;
}

function loadBatchRuntime() {
  const sum = productionSum();
  const sandbox = {
    sum,
    isDepositInst: (i) => !!i && (i.kind === 'deposit' || /پیش.?پرداخت|قرض.?الحسنه/.test(i.title || '')),
  };
  vm.createContext(sandbox);
  const start = batchJs.indexOf('function allocateBatchAmount');
  const end = batchJs.indexOf('function payableInstallments');
  assert.ok(start >= 0 && end > start, 'batch allocate/split helpers missing');
  vm.runInContext(batchJs.slice(start, end) + '\nthis.allocateBatchAmount = allocateBatchAmount;\nthis.splitBatchFees = splitBatchFees;', sandbox);
  return sandbox;
}

test('production sum still requires a mapper and batch fee split uses it', () => {
  const sum = productionSum();
  assert.equal(sum([2, 3, 5], (n) => n), 10);
  assert.throws(() => sum([1, 2, 3]), /f is not a function|is not a function/);
  assert.match(batchJs, /sum\(weights,\s*n\s*=>\s*n\)/);
  assert.doesNotMatch(batchJs, /sum\(weights\)/);
});

test('splitBatchFees distributes collected late fees without throwing', () => {
  const { splitBatchFees } = loadBatchRuntime();
  const even = splitBatchFees([
    { amt: 100, suggestFee: 0 },
    { amt: 200, suggestFee: 0 },
  ], 90);
  assert.deepEqual(even.map((row) => row.fee), [45, 45]);

  const weighted = splitBatchFees([
    { amt: 100, suggestFee: 10 },
    { amt: 200, suggestFee: 30 },
  ], 80);
  assert.equal(weighted[0].fee + weighted[1].fee, 80);
  assert.equal(weighted[0].fee, 20);
  assert.equal(weighted[1].fee, 60);

  const zero = splitBatchFees([{ amt: 50, suggestFee: 4 }, { amt: 50, suggestFee: 6 }], 0);
  assert.deepEqual(zero.map((row) => row.fee), [0, 0]);
});

test('allocateBatchAmount fills older installments first', () => {
  const { allocateBatchAmount } = loadBatchRuntime();
  const plan = allocateBatchAmount([
    { inst: { id: 'a', title: 'قسط ۱' }, left: 100 },
    { inst: { id: 'b', title: 'قسط ۲' }, left: 80 },
  ], 150);
  assert.equal(plan.blocked, false);
  assert.deepEqual(plan.shares.map((row) => row.amt), [100, 50]);
});

test('payment, cancel, edit and check-collect entry points stay wired', () => {
  for (const name of ['batchPayEditor', 'startPayPick', 'openPickedBatchPay', 'paySameDayBatch', 'splitBatchFees']) {
    assert.match(batchJs, new RegExp('function ' + name + '\\b'));
  }
  assert.match(dossierJs, /function payEditor\b/);
  assert.match(dossierJs, /function receiptEditor\b/);
  assert.match(dossierJs, /function stampPayAudit\b/);
  assert.match(acctJs, /function clearCheck\b/);
  assert.match(acctJs, /function changeCheckStatus\b/);
  assert.match(cddJs, /startPayPick\(/);
  assert.match(cddJs, /cddOpenPayEdit/);
  assert.match(cddJs, /receiptEditor/);
  assert.match(cddJs, /واریز یکجا هم‌روز/);
  assert.match(indexHtml, /batch-pay\.js\?v=/);
  assert.match(indexHtml, /function payEditor\b|dossier\.js/);
});
