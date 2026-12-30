import assert from 'node:assert/strict';
import test from 'node:test';
import { paymentHistoryChanges } from './contract-history.js';

test('records who-facing field diffs when a receipt is edited', () => {
  const previous = {
    inst: [{
      id: 'inst0001',
      title: 'قسط ۱',
      parts: [{ id: 'part0001', amt: 1000, date: '1405/01/10', ref: 'AAA', name: 'علی', fee: 0, note: 'اول', accountId: 'bank0001' }],
    }],
  };
  const next = {
    inst: [{
      id: 'inst0001',
      title: 'قسط ۱',
      parts: [{ id: 'part0001', amt: 1500, date: '1405/01/11', ref: 'BBB', name: 'علی', fee: 20, note: 'ویرایش', accountId: 'bank0002' }],
    }],
  };
  const changes = paymentHistoryChanges(previous, next);
  assert.equal(changes.length, 1);
  assert.match(changes[0], /^ویرایش واریز · قسط ۱ · /);
  assert.match(changes[0], /مبلغ: 1000 تومان ← 1500 تومان/);
  assert.match(changes[0], /تاریخ: 1405\/01\/10 ← 1405\/01\/11/);
  assert.match(changes[0], /شماره پیگیری: AAA ← BBB/);
  assert.match(changes[0], /جریمه: 0 تومان ← 20 تومان/);
  assert.match(changes[0], /حساب: bank0001 ← bank0002/);
  assert.match(changes[0], /توضیح: اول ← ویرایش/);
});

test('keeps create and delete receipt history labels', () => {
  const empty = { inst: [{ id: 'inst0001', title: 'قسط ۱', parts: [] }] };
  const paid = {
    inst: [{
      id: 'inst0001',
      title: 'قسط ۱',
      parts: [{ id: 'part0001', amt: 1000, date: '1405/01/10', ref: 'AAA', name: 'علی' }],
    }],
  };
  assert.match(paymentHistoryChanges(empty, paid)[0], /^ثبت واریز · /);
  assert.match(paymentHistoryChanges(paid, empty)[0], /^حذف واریز · /);
});

test('records payment promise create, collect and delete history', () => {
  const empty = { payPromises: [] };
  const open = { payPromises: [{ id: 'prom0001', section: 'installment', amt: 4000, date: '1405/02/10', note: 'قول', status: 'open' }] };
  const collected = { payPromises: [{ id: 'prom0001', section: 'installment', amt: 4000, date: '1405/02/10', note: 'قول', status: 'collected' }] };
  assert.match(paymentHistoryChanges(empty, open)[0], /^ثبت وعده پرداخت · /);
  assert.match(paymentHistoryChanges(open, collected)[0], /وضعیت: پرداخت نشده ← وصول شده/);
  assert.match(paymentHistoryChanges(collected, empty)[0], /^حذف وعده پرداخت · /);
});
