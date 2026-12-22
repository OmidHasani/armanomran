/**
 * Back navigation must return to the previous in-app step,
 * not jump to the parent module list.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('app navigation keeps a previous-step stack and History API hooks', () => {
  const app = read('public/app.js');
  assert.match(app, /function goBack\(/);
  assert.match(app, /function pushNav\(/);
  assert.match(app, /function commitNav\(/);
  assert.match(app, /function bindNavHistory\(/);
  assert.match(app, /addEventListener\('popstate'/);
  assert.match(app, /history\.pushState/);
  assert.match(app, /sessionStorage\.setItem\('armanNav'/);
  assert.match(app, /function openRc\(cid,iid\)\{pushNav\(\);/);
  assert.match(app, /const openDoc=\(id,k\)=>\{pushNav\(\);/);
  assert.match(app, /<button onclick="goBack\(\)">بازگشت<\/button>/);
  assert.doesNotMatch(app, /go\('cont'\)">بازگشت/);
  assert.match(app, /onclick="goBack\(\)"/);
});

test('detail crumbs and document backs return to the previous step', () => {
  const cdd = read('public/cdd.js');
  const pdd = read('public/pdd.js');
  const acct = read('public/acct.js');
  const reports = read('public/reports.js');
  const forms = read('public/source-forms.js');
  assert.match(cdd, /onclick="goBack\(\)"/);
  assert.doesNotMatch(cdd, /onclick="go\('cont'\)"/);
  assert.match(cdd, /function setCddSub\(k\)\{const next=k\|\|'';if\(next&&V\.sub!==next&&typeof pushNav==='function'\)pushNav\(\);/);
  assert.match(cdd, /function cddCloseSub\(\)\{if\(typeof goBack==='function'\)\{goBack\(\);return\}/);
  assert.match(pdd, /onclick="goBack\(\)"/);
  assert.doesNotMatch(pdd, /onclick="go\('proj'\)"/);
  assert.match(acct, /onclick="goBack\(\)"/);
  assert.match(reports, /onclick="goBack\(\)">بازگشت<\/button>/);
  assert.match(forms, /typeof goBack==='function'\)goBack\(\)/);
});
