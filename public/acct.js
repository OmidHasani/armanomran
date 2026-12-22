/* بخش حسابداری و چک‌ها – وابسته به توابع سراسری app.js */
(function () {
  const PARTY_KIND = {
    cust: 'مشتری',
    org: 'سازمانی',
    staff: 'سازمانی',
    contractor: 'سازمانی',
  };
  const PARTY_KIND_OPTS = [
    ['org', 'سازمانی'],
    ['cust', 'مشتری'],
  ];
  const CHECK_STATUS = {
    pending: 'نزد صندوق / در جریان',
    cleared: 'وصول‌شده',
    bounced: 'برگشتی',
    returned: 'مسترد',
    cancelled: 'باطل',
  };
  const RANGE_OPTS = [
    ['all', 'همه'],
    ['week', 'هفتگی'],
    ['month', 'ماهانه'],
    ['year', 'سالانه'],
    ['custom', 'بازه سفارشی'],
  ];

  let ACCT_TAB = 'desk';
  let ACCT_RANGE = 'all';
  let ACCT_FROM = '';
  let ACCT_TO = '';
  let CHECK_FILTER = 'all';
  let CHECK_FOCUS = 'all';
  let HOME_TYPE = 'all';
  let ACCT_Q = '';
  let PARTY_GROUP = 'org'; /* دیفالت: سازمانی */

  const MON = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  const IC = {
    in: '<path d="M17 7 7 17M7 8v9h9"/>',
    out: '<path d="M7 17 17 7M8 7h9v9"/>',
  };

  const canAcctWrite = () => can('acct')&&['party_change','ledger_change','account_change','check_change'].some(op);
  const partyOf = (id) => (S.parties || []).find((p) => p.id === id);
  const checkOf = (id) => (S.checks || []).find((c) => c.id === id);
  const partyKindLabel = (k) => (k === 'cust' ? 'مشتری' : 'سازمانی');
  const isCustParty = (p) => p && (p.kind === 'cust' || !!p.custId);
  const isOrgParty = (p) => p && !isCustParty(p);
  const checkStatusLabel = (k) => CHECK_STATUS[k] || k || '—';
  const isCheckRow = (r) => r && (r.source === 'check' || !!r.checkId);
  const rowTime = (r) => normTime(r?.time || r?.regTime || '') || '';
  const stampOf = (r) => `${normJ(r?.date || r?.regDate || '') || ''} ${rowTime(r) || '00:00'}`;
  const joinParts = (...parts) => parts.filter((x) => x !== '' && x != null && x !== false).join(' - ');
  const ini = (n) => {
    const w = String(n || '؟').trim().split(/\s+/);
    return w.length > 1 ? w[0][0] + '‌' + w[1][0] : [...String(n || '؟')].slice(0, 2).join('‌');
  };
  const quiet = (t) => `<p class="quiet">${esc(t)}</p>`;
  const moneyT = (n) => `${money(n)} تومان`;
  const pd = (d) => {
    if (!d) return '—';
    const parts = String(d).split('/');
    const m = +parts[1];
    const x = +parts[2];
    if (!m || !x) return F(d);
    return F(x) + ' ' + (MON[m - 1] || '');
  };
  const when = (date, time) => {
    const t = normTime(time || '');
    return t ? joinParts(pd(date), F(t)) : pd(date);
  };
  const wrap = (html) => `<div class="acct-ui page">${html}</div>`;
  const plusIcon = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M12 5v14M5 12h14"/></svg>`;
  const formBox = { _boxClass: 'acct-dialog' };
  const themeBtn = () => {
    const mode = (typeof Theme !== 'undefined' && Theme.getMode) ? Theme.getMode() : 'auto';
    return `<div class="thw"><button type="button" class="ib" onclick="event.stopPropagation();const p=this.nextElementSibling;p.hidden=!p.hidden" aria-label="ظاهر"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg></button>
      <div class="pop" hidden><div class="lb2">حالت نمایش</div><div class="seg">
        <button type="button" data-theme-mode="light" aria-pressed="${mode === 'light'}" onclick="Theme.setMode('light');render()">روشن</button>
        <button type="button" data-theme-mode="dark" aria-pressed="${mode === 'dark'}" onclick="Theme.setMode('dark');render()">تیره</button>
        <button type="button" data-theme-mode="auto" aria-pressed="${mode === 'auto'}" onclick="Theme.setMode('auto');render()">خودکار</button>
      </div><p class="lb2" style="margin-top:12px">رنگ اصلی فیروزه‌ای است و با ظاهر سامانه هماهنگ می‌شود.</p></div></div>`;
  };

  function ensureAcctState() {
    if (!Array.isArray(S.parties)) S.parties = [];
    if (!Array.isArray(S.ledger)) S.ledger = [];
    if (!Array.isArray(S.checks)) S.checks = [];
  }

  function partyByCust(custId) {
    return (S.parties || []).find((p) => p.custId === custId && p.kind === 'cust');
  }

  /** Find or create accounting party linked to CRM customer — single source of truth. */
  function ensurePartyForCustomer(custId) {
    ensureAcctState();
    const c = (S.customers || []).find((x) => x.id === custId);
    if (!c) return null;
    let p = partyByCust(custId);
    if(!op('party_change')||!can('acct'))return p||null;
    if (p) {
      // Keep identity fields in sync with CRM
      p.name = c.name || p.name;
      p.phone = N(c.phone || p.phone || '');
      p.nid = N(c.nid || p.nid || '');
      return p;
    }
    p = {
      id: uid(),
      name: c.name,
      kind: 'cust',
      title: '',
      phone: N(c.phone || ''),
      nid: N(c.nid || ''),
      custId: c.id,
      note: 'همگام با پرونده مشتری',
    };
    S.parties.push(p);
    return p;
  }

  function resolvePartyRef(ref) {
    const raw = String(ref || '');
    if (raw.startsWith('cust:')) {
      const p = ensurePartyForCustomer(raw.slice(5));
      if (p) save();
      return p;
    }
    return partyOf(raw);
  }

  /** Parties + CRM customers not yet linked — pick customer without redefining. */
  function partyOpts() {
    ensureAcctState();
    const linked = new Set((S.parties || []).filter((p) => p.custId).map((p) => p.custId));
    const fromParties = (S.parties || [])
      .slice()
      .sort((a, b) => (a.name < b.name ? -1 : 1))
      .map((p) => {
        const tag = p.custId ? 'مشتری' : partyKindLabel(p.kind);
        return [p.id, joinParts(p.name, tag, p.nid || '', p.phone || '')];
      });
    const fromCust = (S.customers || [])
      .filter((c) => !linked.has(c.id))
      .slice()
      .sort((a, b) => (a.name < b.name ? -1 : 1))
      .map((c) => [`cust:${c.id}`, joinParts(typeof custLabel === 'function' ? custLabel(c) : c.name, 'مشتری (جدید)', c.nid || '', c.phone || '')]);
    return fromParties.concat(fromCust);
  }

  async function syncAllCustomersAsParties() {
    if(!op('party_change'))return toast('اجازه تغییر طرف حساب ندارید');
    if (!canAcctWrite()) return toast('اجازه ثبت ندارید');
    ensureAcctState();
    let n = 0;
    (S.customers || []).forEach((c) => {
      if (!partyByCust(c.id)) {
        ensurePartyForCustomer(c.id);
        n += 1;
      } else ensurePartyForCustomer(c.id);
    });
    if(!await persistOk())return;
    render();
    toast(n ? `${F(n)} مشتری به اشخاص حسابداری اضافه شد` : 'همه مشتریان از قبل در حسابداری بودند و همگام شدند');
  }

  async function openAcctForCustomer(custId) {
    if (!can('acct') && !can('admin')) return toast('به حسابداری دسترسی ندارید');
    const p = ensurePartyForCustomer(custId);
    if (!p) return toast('مشتری پیدا نشد');
    if(op('party_change')&&!await persistOk())return;
    go('ad', p.id);
  }

  function settledLedger(){
    return (S.ledger||[]).filter(r=>!isCheckRow(r)||paymentSettlement.check({paymentCheck:r.checkId})?.status==='cleared');
  }
  function partyBalance(partyId, rows) {
    const list = rows || settledLedger().filter((r) => r.party === partyId);
    const debit = sum(list.filter((r) => r.type === 'in'), (r) => r.amt);
    const credit = sum(list.filter((r) => r.type === 'out'), (r) => r.amt);
    return { debit, credit, bal: debit - credit, rows: list };
  }

  function balLabel(bal) {
    if (!bal) return 'مانده تسویه است.';
    return bal > 0
      ? `شخص به شرکت بدهکار — ${money(bal)} تومان`
      : `شرکت به شخص بدهکار — ${money(-bal)} تومان`;
  }

  function balShort(bal) {
    if (!bal) return 'تسویه';
    return bal > 0 ? `بدهکار ${money(bal)}` : `بستانکار ${money(-bal)}`;
  }

  function balCells(bal) {
    return {
      deb: bal > 0 ? money(bal) : '—',
      cre: bal < 0 ? money(-bal) : '—',
    };
  }

  function sortLedgerAsc(a, b) {
    const cmp = stampOf(a).localeCompare(stampOf(b));
    if (cmp) return cmp;
    return String(a.id || '').localeCompare(String(b.id || ''));
  }
  function sortLedgerDesc(a, b) {
    return sortLedgerAsc(b, a);
  }

  /** مانده قبل از تاریخ شروع بازه (برای ریزگزارش با مانده جاری) */
  function openingBalance(partyId, from) {
    if (!from) return 0;
    const prior = settledLedger().filter((r) => r.party === partyId && normJ(r.date) && normJ(r.date) < from);
    return partyBalance(partyId, prior).bal;
  }

  /** تراکنش‌های بازه + مانده پس از هر ردیف (ترتیب زمانی) */
  function detailLedger(partyId) {
    const bounds = rangeBounds(ACCT_RANGE, ACCT_FROM, ACCT_TO);
    const rows = settledLedger()
      .filter((r) => r.party === partyId && inRange(r.date, bounds.from, bounds.to))
      .slice()
      .sort(sortLedgerAsc);
    let bal = openingBalance(partyId, bounds.from);
    const open = bal;
    const mapped = rows.map((r) => {
      bal += r.type === 'in' ? Number(r.amt) || 0 : -(Number(r.amt) || 0);
      return { ...r, runBal: bal };
    });
    const debit = sum(mapped.filter((r) => r.type === 'in'), (r) => r.amt);
    const credit = sum(mapped.filter((r) => r.type === 'out'), (r) => r.amt);
    return { bounds, rows: mapped, open, bal, debit, credit };
  }

  function partiesSummary() {
    const bounds = rangeBounds(ACCT_RANGE, ACCT_FROM, ACCT_TO);
    return (S.parties || [])
      .slice()
      .sort((a, b) => (a.name < b.name ? -1 : 1))
      .map((p) => {
        const all = partyBalance(p.id);
        const inRangeRows = settledLedger().filter((r) => r.party === p.id && inRange(r.date, bounds.from, bounds.to));
        const ranged = partyBalance(p.id, inRangeRows);
        return { party: p, all, ranged };
      });
  }

  function rangeBounds(mode, from, to) {
    const t = todayJ();
    const [y, m] = pj(t);
    if (mode === 'all') return { from: '', to: '', label: 'همه تاریخ‌ها' };
    if (mode === 'week') return { from: addD(t, -6), to: t, label: 'هفت روز اخیر' };
    if (mode === 'month') return { from: fj(y, m, 1), to: t, label: `ماه ${MN[m - 1]} ${F(y)}` };
    if (mode === 'year') return { from: fj(y, 1, 1), to: t, label: `سال ${F(y)}` };
    const a = normJ(from) || '';
    const b = normJ(to) || t;
    if (!a) return { from: '', to: b, label: 'بازه سفارشی (تاریخ شروع را انتخاب کنید)' };
    return { from: a, to: b, label: `از ${F(a)} تا ${F(b)}` };
  }

  function inRange(date, from, to) {
    if (!from && !to) return true;
    const d = normJ(date);
    if (!d) return false;
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  }

  function filteredLedger(partyId) {
    const bounds = rangeBounds(ACCT_RANGE, ACCT_FROM, ACCT_TO);
    const rows = settledLedger()
      .filter((r) => r.party === partyId && inRange(r.date, bounds.from, bounds.to))
      .slice()
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    return { bounds, rows, ...partyBalance(partyId, rows) };
  }

  function contractMovements() {
    const movements = S.accountingMovements || S.contracts.flatMap((c) => (c.movements || []).map((row) => ({ ...row, no: c.no })));
    return movements.filter((row) => !row.paymentCheck).map((row) => ({ ...row, source: 'contract', desc: 'قرارداد ' + row.no + ' — ' + (row.note || '') }));
  }

  function receiptMovements() {
    const rows = [];
    const carried = new Set();
    for (const c of S.contracts || []) {
      const who = typeof cust === 'function' ? (cust(c.cust).name || '') : '';
      for (const i of c.inst || []) {
        for (const p of i.parts || []) {
          if (p.reservePayId) carried.add(p.reservePayId);
          if (!(Number(p.amt) > 0) || p.paymentCheck) continue;
          const batchNote = p.batch && typeof batchPayLabel === 'function' ? ' — ' + batchPayLabel(c, p) : '';
          rows.push({ id: 'part-' + p.id, date: p.date || '', type: 'in', amt: Number(p.amt) || 0, desc: 'قرارداد ' + (c.no || '') + ' — ' + (i.title || 'قسط') + batchNote, ref: p.ref || '', source: 'contract', name: p.name || who });
        }
      }
    }
    for (const r of S.reservations || []) {
      const who = typeof cust === 'function' ? (cust(r.cust).name || '') : '';
      for (const p of r.pays || []) {
        if (!(Number(p.amt) > 0) || p.paymentCheck || carried.has(p.id)) continue;
        rows.push({ id: 'pay-' + p.id, date: p.date || '', type: 'in', amt: Number(p.amt) || 0, desc: 'رزرو ' + (r.no || ''), ref: p.ref || '', source: 'contract', name: p.name || who });
      }
    }
    return rows;
  }

  function filteredAllLedger() {
    const bounds = rangeBounds(ACCT_RANGE, ACCT_FROM, ACCT_TO);
    const general = contractMovements();
    let rows = [...settledLedger(), ...general, ...receiptMovements()]
      .filter((r) => inRange(r.date, bounds.from, bounds.to))
      .slice()
      .sort(sortLedgerDesc);
    if (HOME_TYPE === 'in' || HOME_TYPE === 'out') rows = rows.filter((r) => r.type === HOME_TYPE);
    if (ACCT_Q.trim()) {
      const q = ACCT_Q.trim();
      rows = rows.filter((r) => N([partyOf(r.party)?.name, r.desc, r.ref, r.name, bankName(r.accountId)].join(' ')).includes(N(q)));
    }
    const debit = sum(rows.filter((r) => r.type === 'in'), (r) => r.amt);
    const credit = sum(rows.filter((r) => r.type === 'out'), (r) => r.amt);
    return { bounds, rows, debit, credit, bal: debit - credit };
  }

  function toolsHtml(opts = {}) {
    const rangeSel = `<select aria-label="بازه" onchange="setAcctRange(this.value)">${RANGE_OPTS.filter(([k]) => k !== 'custom').map(([k, l]) => `<option value="${k}" ${ACCT_RANGE === k ? 'selected' : ''}>${l}</option>`).join('')}<option value="custom" ${ACCT_RANGE === 'custom' ? 'selected' : ''}>بازه سفارشی</option></select>`;
    const typeSel = opts.checks
      ? `<select aria-label="نوع چک" onchange="setCheckFilter(this.value)"><option value="all">همه انواع</option><option value="in" ${CHECK_FILTER === 'in' ? 'selected' : ''}>دریافتی</option><option value="out" ${CHECK_FILTER === 'out' ? 'selected' : ''}>پرداختی</option></select>
         <select aria-label="وضعیت" onchange="setCheckFocus(this.value)"><option value="all">همه وضعیت‌ها</option><option value="open" ${CHECK_FOCUS === 'open' ? 'selected' : ''}>در جریان</option><option value="hot" ${CHECK_FOCUS === 'hot' ? 'selected' : ''}>سررسید / برگشتی</option><option value="cleared" ${CHECK_FOCUS === 'cleared' ? 'selected' : ''}>وصول‌شده</option></select>`
      : `<select aria-label="نوع تراکنش" onchange="setHomeType(this.value)"><option value="all">همه تراکنش‌ها</option><option value="in" ${HOME_TYPE === 'in' ? 'selected' : ''}>دریافتی</option><option value="out" ${HOME_TYPE === 'out' ? 'selected' : ''}>پرداختی</option></select>`;
    return `<div class="tools">
      <label class="search"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="q" type="search" value="${esc(ACCT_Q)}" placeholder="${esc(opts.ph || 'جستجو…')}" aria-label="جستجو" oninput="setAcctQ(this.value)"></label>
      ${opts.noRange ? '' : rangeSel}${opts.noType ? '' : typeSel}
    </div>
    ${!opts.noRange && ACCT_RANGE === 'custom' ? `<div class="tools">
      <button type="button" class="chip" onclick="dpick(this,d=>setAcctCustom('from',d))">${ACCT_FROM ? F(ACCT_FROM) : 'از تاریخ'}</button>
      <button type="button" class="chip" onclick="dpick(this,d=>setAcctCustom('to',d))">${ACCT_TO ? F(ACCT_TO) : 'تا تاریخ'}</button>
    </div>` : ''}`;
  }

  function filteredChecks() {
    const bounds = rangeBounds(ACCT_RANGE, ACCT_FROM, ACCT_TO);
    let rows = (S.checks || []).filter((c) => inRange(c.regDate || c.checkDate, bounds.from, bounds.to));
    if (CHECK_FILTER === 'in' || CHECK_FILTER === 'out') rows = rows.filter((c) => c.type === CHECK_FILTER);
    rows = rows.slice().sort((a, b) => ((a.regDate || a.dueDate || '') < (b.regDate || b.dueDate || '') ? -1 : 1));
    const debit = sum(rows.filter((c) => c.type === 'in' && c.status !== 'cancelled'), (c) => c.amt);
    const credit = sum(rows.filter((c) => c.type === 'out' && c.status !== 'cancelled'), (c) => c.amt);
    return { bounds, rows, debit, credit };
  }

  function ledgerDescHtml(r) {
    const base = esc([r.desc,bankName(r.accountId)].filter(Boolean).join(' — ')||'—');
    if (!isCheckRow(r)) return base;
    return `${base}<div class="acct-check-tag">(چک)</div>`;
  }

  function ledgerDescPrint(r) {
    const base = [r.desc,bankName(r.accountId)].filter(Boolean).join(' — ')||'—';
    return isCheckRow(r) ? `${base} (چک)` : base;
  }

  function checkLedgerDesc(ch) {
    const parts = [];
    parts.push(ch.type === 'in' ? 'چک دریافتی' : 'چک پرداختی');
    if (ch.bank) parts.push(`بانک ${ch.bank}`);
    if (ch.sayad) parts.push(`صیاد ${ch.sayad}`);
    else if (ch.serial) parts.push(`سریال ${ch.serial}`);
    if (ch.dueDate) parts.push(`سررسید ${ch.dueDate}`);
    if (ch.desc) parts.push(ch.desc);
    return parts.join(' — ');
  }

  function syncCheckLedger(ch) {
    ensureAcctState();
    const existing = S.ledger.find(r=>r.checkId===ch.id)||S.ledger.find(r=>ch.ledgerId&&r.id===ch.ledgerId);
    if (ch.status !== 'cleared') {
      if (existing) S.ledger = S.ledger.filter((r) => r.id !== existing.id);
      ch.ledgerId = '';
      return;
    }
    const payload = {
      party: ch.party,
      date: ch.regDate || ch.checkDate || todayJ(),
      time: normTime(ch.regTime) || nowHM(),
      type: ch.type,
      amt: ch.amt,
      desc: checkLedgerDesc(ch),
      ref: ch.sayad || ch.serial || '',
      by: ch.by || '',
      accountId: ch.accountId,
      source: 'check',
      checkId: ch.id,
    };
    if (existing) {
      Object.assign(existing, payload);
      ch.ledgerId = existing.id;
    } else {
      const id = uid();
      S.ledger.push({ id, ...payload });
      ch.ledgerId = id;
    }
  }

  function checkTone(c) {
    const due = normJ(c.dueDate);
    const t = todayJ();
    if (c.status === 'bounced') return 'bounced';
    if (c.status === 'cleared') return 'cleared';
    if (c.status === 'cancelled' || c.status === 'returned') return 'closed';
    if (due && due < t) return 'overdue';
    if (due && due <= addD(t, 7)) return 'soon';
    return 'open';
  }

  function checkMatchesFocus(c) {
    const tone = checkTone(c);
    if (CHECK_FOCUS === 'open') return tone === 'open' || tone === 'soon' || tone === 'overdue';
    if (CHECK_FOCUS === 'hot') return tone === 'soon' || tone === 'overdue' || tone === 'bounced';
    if (CHECK_FOCUS === 'bounced') return c.status === 'bounced';
    if (CHECK_FOCUS === 'cleared') return c.status === 'cleared';
    return true;
  }

  function referBtn(id) {
    return typeof canRefer === 'function' && canRefer() ? `<button type="button" class="btn sm ghost" onclick="event.stopPropagation();referCheck('${id}')">ارجاع</button>` : '';
  }

  const canChangeCheck = () => canAcctWrite() && op('check_change');
  const canCollectCheck = (c) => canChangeCheck() && (c.status === 'pending' || c.status === 'bounced');

  function checkBtns(c) {
    const write = canChangeCheck();
    return [
      canCollectCheck(c) ? `<button type="button" class="btn sm" onclick="event.stopPropagation();clearCheck('${c.id}')">وصول</button>` : '',
      write ? `<button type="button" class="btn sm ghost" onclick="event.stopPropagation();changeCheckStatus('${c.id}')">تغییر وضعیت</button>` : '',
      write ? `<button type="button" class="btn sm ghost" onclick="event.stopPropagation();editCheck('${c.id}')">ویرایش</button>` : '',
      referBtn(c.id),
      write ? `<button type="button" class="btn sm ghost danger" onclick="event.stopPropagation();delCheck('${c.id}')">حذف</button>` : '',
    ].filter(Boolean).join('');
  }

  function checkRows(rows) {
    if (!rows.length) return quiet('چکی با این فیلتر نیست.');
    const uses = new Map((typeof paymentCheckUses === 'function' ? paymentCheckUses() : []).map((u) => [u.check, u]));
    return `<ul class="ls">${rows.map((c) => {
      const p = partyOf(c.party);
      const tone = checkTone(c);
      const [, m, d] = String(c.dueDate || '//').split('/');
      const use = uses.get(c.id);
      const detail = joinParts(
        c.type === 'in' ? 'دریافتی' : 'پرداختی',
        [c.bank, c.sayad || c.serial].filter(Boolean).join(' - ') || '—',
        use ? joinParts(use.no, use.title) : '',
      );
      const acts = checkBtns(c);
      return `<li class="li chk" onclick="go('ad','${c.party}')">
        <span class="db ${tone}"><b>${d ? F(+d) : '—'}</b><i>${m ? MON[+m - 1] || '' : ''}</i></span>
        <div class="mn"><b>${esc(p?.name || '—')}</b><small>${esc(detail)}</small></div>
        <div class="rt"><span class="amt">${money(c.amt)}</span><span class="tag ${tone}">${esc(joinParts(checkStatusLabel(c.status), tone === 'overdue' ? 'گذشته' : tone === 'soon' ? 'نزدیک' : ''))}</span></div>
        ${acts ? `<div class="chk-acts">${acts}</div>` : ''}
      </li>`;
    }).join('')}</ul>`;
  }

  function moveRows(rows) {
    if (!rows.length) return quiet('موردی نیست.');
    return `<ul class="ls">${rows.map((r) => {
      const p = partyOf(r.party);
      const bank = bankName(r.accountId);
      const goParty = p ? `go('ad','${p.id}')` : '';
      return `<li class="li" ${goParty ? `onclick="${goParty}"` : ''}>
        <span class="ico ${r.type}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[r.type] || IC.in}</svg></span>
        <div class="mn"><b>${esc(r.desc || (r.type === 'in' ? 'دریافتی' : 'پرداختی'))}</b><small>${esc(joinParts(p?.name || r.name || '—', when(r.date, rowTime(r)), bank ? bank.split(' — ')[0] : '', isCheckRow(r) ? 'چک' : ''))}</small></div>
        <span class="amt ${r.type}">${r.type === 'in' ? '+' : '−'}${money(r.amt)}</span>
      </li>`;
    }).join('')}</ul>`;
  }

  function partyRows(rows) {
    if (!rows.length) return quiet('طرف‌حسابی پیدا نشد.');
    return `<ul class="ls">${rows.map(({ p, b }) => `<li class="li" onclick="go('ad','${p.id}')">
      <div class="mn"><b>${esc(p.name)}</b><small>${esc(joinParts(partyKindLabel(p.kind), p.phone ? F(p.phone) : ''))}</small></div>
      <span class="bal ${b.bal > 0 ? 'dr' : b.bal < 0 ? 'cr' : ''}">${esc(balShort(b.bal))}</span>
    </li>`).join('')}</ul>`;
  }

  /* keep aliases used by reports / older calls */
  const checkTable = checkRows;
  const movementTable = moveRows;
  const partyTable = partyRows;

  function setAcctTab(tab) {
    const next = tab === 'checks' ? 'checks' : tab === 'parties' ? 'parties' : tab === 'ledger' ? 'ledger' : tab === 'banks' ? 'banks' : 'desk';
    if (next === 'checks' && ACCT_TAB !== 'checks') CHECK_FOCUS = 'all';
    if (next !== ACCT_TAB) ACCT_Q = '';
    ACCT_TAB = next;
    render();
  }

  function setAcctQ(q) {
    const start = document.activeElement?.selectionStart;
    const end = document.activeElement?.selectionEnd;
    ACCT_Q = String(q || '');
    render();
    const box = document.getElementById('q');
    if (box) {
      box.focus();
      try {
        if (typeof start === 'number') box.setSelectionRange(start, end);
        else box.setSelectionRange(box.value.length, box.value.length);
      } catch (_) {}
    }
  }

  function setCheckFocus(focus) {
    CHECK_FOCUS = ['open', 'hot', 'bounced', 'cleared'].includes(focus) ? focus : 'all';
    ACCT_TAB = 'checks';
    render();
  }

  function setCheckFilter(f) {
    CHECK_FILTER = f;
    render();
  }

  function setHomeType(f) {
    HOME_TYPE = f;
    render();
  }

  function acctTabs() {
    const counts = {
      desk: '',
      ledger: F((S.ledger || []).length + contractMovements().length + receiptMovements().length),
      checks: F((S.checks || []).length),
      parties: F((S.parties || []).length),
      banks: F((S.cfg.accounts || []).length),
    };
    return `<nav class="tabs" role="tablist">${[['desk', 'خلاصه مالی'], ['ledger', 'دفتر تراکنش‌ها'], ['checks', 'چک‌ها'], ['parties', 'طرف‌حساب‌ها'], ['banks', 'حساب‌های بانکی']].map(([k, l]) =>
      `<button type="button" role="tab" aria-selected="${ACCT_TAB === k}" onclick="setAcctTab('${k}')">${l}${counts[k] ? `<b>${counts[k]}</b>` : ''}</button>`).join('')}</nav>`;
  }

  function acctHead(title, sub, actions) {
    return `<header class="head"><div><h1>${esc(title)}</h1><p class="sub">${sub || ''}</p></div>
      <div class="ha">${themeBtn()}${actions || ''}</div></header>`;
  }

  function acctV() {
    if (!can('acct') && !can('admin')) return empty('به بخش حسابداری دسترسی ندارید');
    ensureAcctState();
    ensureCustomersInPartiesQuiet();
    if (ACCT_TAB === 'checks') return checksV();
    if (ACCT_TAB === 'parties') return partiesV();
    if (ACCT_TAB === 'ledger') return ledgerV();
    if (ACCT_TAB === 'banks') return banksV();
    return deskV();
  }

  function deskV() {
    const checks = S.checks || [];
    const open = checks.filter((c) => ['open', 'soon', 'overdue'].includes(checkTone(c)));
    const hot = checks.filter((c) => ['soon', 'overdue', 'bounced'].includes(checkTone(c)))
      .sort((a, b) => String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')));
    const movements = [...settledLedger(), ...contractMovements(), ...receiptMovements()].sort(sortLedgerDesc);
    const recent = movements.slice(0, 6);
    const people = (S.parties || []).map((p) => ({ p, b: partyBalance(p.id) })).sort((a, b) => Math.abs(b.b.bal) - Math.abs(a.b.bal)).slice(0, 6);
    const debit = sum(movements.filter((r) => r.type === 'in'), (r) => r.amt);
    const credit = sum(movements.filter((r) => r.type === 'out'), (r) => r.amt);
    const watch = (hot.length ? hot : open).slice(0, 5);
    return wrap(
      acctHead('حسابداری', joinParts(`${F((S.parties || []).length)} طرف‌حساب`, `${F(movements.length)} تراکنش`, `${F(checks.length)} چک`),
        `${canAcctWrite() ? `<button type="button" class="btn soft" onclick="quickCheck()">ثبت چک</button><button type="button" class="btn add" onclick="quickPay()">${plusIcon}ثبت دریافت / پرداخت</button>` : ''}`)
      + acctTabs() + `
      <div class="kpis">
        <button type="button" class="kpi" onclick="setAcctTab('ledger')"><b>${money(debit)}</b><span>دریافتی کل</span></button>
        <button type="button" class="kpi" onclick="setAcctTab('ledger')"><b>${money(credit)}</b><span>پرداختی کل</span></button>
        <button type="button" class="kpi" onclick="setCheckFocus('open')"><b>${F(open.length)}</b><span>چک در جریان - ${money(sum(open, (c) => c.amt))}</span></button>
        <button type="button" class="kpi ${hot.length ? 'hot' : ''}" onclick="setCheckFocus('hot')"><b>${F(hot.length)}</b><span>نزدیک سررسید، گذشته یا برگشتی</span></button>
      </div>
      <div class="split">
        <section class="pn"><header><h3>چک‌های نیازمند توجه</h3><span class="sp"></span><button type="button" class="link sm" onclick="setAcctTab('checks')">همه</button></header>${checkRows(watch)}</section>
        <section class="pn"><header><h3>آخرین تراکنش‌ها</h3><span class="sp"></span><button type="button" class="link sm" onclick="setAcctTab('ledger')">دفتر</button></header>${moveRows(recent)}</section>
      </div>
      <section class="pn"><header><h3>طرف‌حساب‌ها با بیشترین مانده</h3><span class="sp"></span><button type="button" class="link sm" onclick="setAcctTab('parties')">فهرست کامل</button></header>${partyRows(people)}</section>`);
  }

  function ledgerV() {
    const rep = filteredAllLedger();
    return wrap(
      acctHead('دفتر تراکنش‌ها', joinParts(esc(rep.bounds.label), `${F(rep.rows.length)} ردیف`),
        `${canAcctWrite() ? `<button type="button" class="btn soft" onclick="quickCheck()">ثبت چک</button><button type="button" class="btn add" onclick="quickPay()">ثبت دریافت / پرداخت</button>` : ''}`)
      + acctTabs() + toolsHtml({ ph: 'طرف حساب، شرح یا پیگیری' }) + `
      <div class="kpis">
        <div class="kpi" style="cursor:default"><b>${F(rep.rows.length)}</b><span>تراکنش بازه</span></div>
        <div class="kpi" style="cursor:default"><b>${money(rep.debit)}</b><span>دریافتی بازه</span></div>
        <div class="kpi" style="cursor:default"><b>${money(rep.credit)}</b><span>پرداختی بازه</span></div>
        <div class="kpi" style="cursor:default"><b>${money(Math.abs(rep.bal))}</b><span>${rep.bal > 0 ? 'خالص دریافتی' : rep.bal < 0 ? 'خالص پرداختی' : 'تسویه'}</span></div>
      </div>
      <section class="pn">${moveRows(rep.rows)}</section>`);
  }

  function ensureCustomersInPartiesQuiet() {
    if (!canAcctWrite()||!op('party_change')) return 0;
    ensureAcctState();
    let n = 0;
    (S.customers || []).forEach((c) => {
      const before = partyByCust(c.id);
      ensurePartyForCustomer(c.id);
      if (!before) n += 1;
    });
    if (n) save();
    return n;
  }

  function setPartyGroup(g) {
    PARTY_GROUP = g === 'cust' ? 'cust' : 'org';
    render();
  }

  function partiesV() {
    ensureCustomersInPartiesQuiet();
    let list = (S.parties || []).slice().sort((a, b) => a.name.localeCompare(b.name, 'fa'));
    const custCount = list.filter(isCustParty).length;
    const orgCount = list.filter(isOrgParty).length;
    list = list.filter((p) => (PARTY_GROUP === 'cust' ? isCustParty(p) : isOrgParty(p)));
    if (ACCT_Q.trim()) {
      list = list.filter((p) => [p.name, p.phone, p.nid, partyKindLabel(p.kind), p.title].join(' ').includes(ACCT_Q.trim())
        || N([p.name, p.phone, p.nid, p.title].join(' ')).includes(N(ACCT_Q.trim())));
    }
    const rows = list.map((p) => ({ p, b: partyBalance(p.id) }));
    const groupChips = `<div class="tools">
      <button type="button" class="chip" aria-pressed="${PARTY_GROUP === 'org'}" onclick="setPartyGroup('org')">سازمانی <b>${F(orgCount)}</b></button>
      <button type="button" class="chip" aria-pressed="${PARTY_GROUP === 'cust'}" onclick="setPartyGroup('cust')">مشتری <b>${F(custCount)}</b></button>
    </div>`;
    return wrap(
      acctHead('طرف‌حساب‌ها', `${F(rows.length)} شخص - ${PARTY_GROUP === 'cust' ? 'مشتری' : 'سازمانی'}`,
        `${canAcctWrite() ? `<button type="button" class="btn add" onclick="addParty()">${plusIcon}شخص جدید</button>` : ''}`)
      + acctTabs() + groupChips + toolsHtml({ noRange: true, noType: true, ph: 'نام، تماس یا کد ملی' })
      + `<section class="pn">${partyRows(rows)}</section>`);
  }

  function checksV() {
    ensureAcctState();
    const rep = filteredChecks();
    let rows = rep.rows.filter(checkMatchesFocus);
    if (ACCT_Q.trim()) {
      rows = rows.filter((c) => [partyOf(c.party)?.name, c.bank, c.sayad, c.serial, c.desc].join(' ').includes(ACCT_Q.trim())
        || N([partyOf(c.party)?.name, c.bank, c.sayad, c.desc].join(' ')).includes(N(ACCT_Q.trim())));
    }
    const debit = sum(rows.filter((c) => c.type === 'in' && c.status !== 'cancelled'), (c) => c.amt);
    const credit = sum(rows.filter((c) => c.type === 'out' && c.status !== 'cancelled'), (c) => c.amt);
    return wrap(
      acctHead('چک‌ها', `${F(rows.length)} فقره در فیلتر فعلی`,
        `${canAcctWrite() ? `<button type="button" class="btn add" onclick="quickCheck()">ثبت چک</button>` : ''}`)
      + acctTabs() + toolsHtml({ checks: true, ph: 'طرف حساب، بانک یا صیاد' }) + `
      <div class="kpis">
        <div class="kpi" style="cursor:default"><b>${F(rows.length)}</b><span>فقره</span></div>
        <div class="kpi" style="cursor:default"><b>${money(debit)}</b><span>دریافتی</span></div>
        <div class="kpi" style="cursor:default"><b>${money(credit)}</b><span>پرداختی</span></div>
        <div class="kpi ${rows.some((c) => checkTone(c) === 'overdue' || c.status === 'bounced') ? 'hot' : ''}" style="cursor:default"><b>${F(rows.filter((c) => checkTone(c) === 'overdue' || c.status === 'bounced').length)}</b><span>گذشته یا برگشتی</span></div>
      </div>
      <section class="pn">${checkRows(rows)}</section>`);
  }

  function banksV() {
    const items = S.cfg.accounts || [];
    const byBank = (id) => settledLedger().filter((r) => r.accountId === id).reduce((s, r) => s + (r.type === 'in' ? Number(r.amt) || 0 : -(Number(r.amt) || 0)), 0);
    return wrap(
      acctHead('حساب‌های بانکی', 'حساب‌های متصل به صندوق و پروژه‌ها',
        canAcctWrite() ? `<button type="button" class="btn add" onclick="editBank(-1)">${plusIcon}حساب جدید</button>` : '')
      + acctTabs()
      + (items.length
        ? `<div class="banks">${items.map((a, k) => `<article class="bank"><h4>${esc(a.bank)} — ${esc(a.holder)}</h4><small dir="ltr">${esc(F(a.iban || a.number || a.card || '—'))}</small><b>${moneyT(byBank(a.id))}</b>${canAcctWrite() ? `<div class="bank-acts"><button type="button" class="btn sm ghost" onclick="editBank(${k})">ویرایش</button></div>` : ''}</article>`).join('')}</div>`
        : quiet('حسابی تعریف نشده است.')));
  }

  function partyFields(init) {
    init = init || {};
    const linkedElse = new Set((S.parties || []).filter((p) => p.custId && p.id !== init.id).map((p) => p.custId));
    const custOpts = [['', '— انتخاب مشتری CRM —']].concat(
      (S.customers || [])
        .filter((c) => !linkedElse.has(c.id) || c.id === init.custId)
        .map((c) => [c.id, `${typeof custLabel === 'function' ? custLabel(c) : c.name} – ${c.nid || '—'} – ${c.phone || '—'}`]),
    );
    const kind = init.kind === 'cust' || init.custId ? 'cust' : 'org';
    return [
      { k: 'kind', l: 'دسته', t: 'select', o: PARTY_KIND_OPTS, r: 1, d: kind },
      { k: 'custId', l: 'مشتری CRM (برای دسته مشتری)', t: 'search', o: custOpts, w: 1 },
      { k: 'name', l: 'نام (برای سازمانی)' },
      { k: 'title', l: 'سمت / عنوان' },
      { k: 'phone', l: 'شماره تماس' },
      { k: 'nid', l: 'کد ملی (اختیاری)' },
      { k: 'note', l: 'توضیحات', t: 'area', w: 1 },
    ];
  }

  function buildPartyFromForm(v, existingId) {
    const kind = v.kind === 'cust' ? 'cust' : 'org';
    if (kind === 'cust') {
      if (!v.custId) { toast('برای دسته مشتری، یک مشتری CRM انتخاب کنید'); return null; }
      const dup = (S.parties || []).find((p) => p.custId === v.custId && p.id !== existingId);
      if (dup) { toast('این مشتری قبلاً در حسابداری تعریف شده است'); return null; }
      const c = (S.customers || []).find((x) => x.id === v.custId);
      if (!c) { toast('مشتری پیدا نشد'); return null; }
      return {
        name: c.name,
        kind: 'cust',
        title: v.title || '',
        phone: N(c.phone || ''),
        nid: N(c.nid || ''),
        custId: c.id,
        note: v.note || '',
      };
    }
    if (!v.name) { toast('نام را وارد کنید'); return null; }
    const phone = N(v.phone || '');
    const nid = N(v.nid || '');
    if (nid && typeof findCustByNid === 'function') {
      const byNid = findCustByNid(nid);
      if (byNid) { toast(`کد ملی «${F(nid)}» تکراری است — قبلاً برای مشتری «${byNid.name}» ثبت شده`); return null; }
    }
    if (phone && typeof findCustByPhone === 'function') {
      const byPhone = findCustByPhone(phone);
      if (byPhone) { toast(`شماره تماس «${F(phone)}» تکراری است — قبلاً برای مشتری «${byPhone.name}» ثبت شده`); return null; }
    }
    const dig = (s) => N(String(s || '')).replace(/[^\d]/g, '');
    const nidKey = dig(nid);
    const phoneKey = dig(phone);
    const other = (S.parties || []).find((p) => p.id !== existingId && !isCustParty(p) && (
      (nidKey && dig(p.nid) === nidKey) || (phoneKey && dig(p.phone) === phoneKey)
    ));
    if (other && nidKey && dig(other.nid) === nidKey) {
      toast(`کد ملی «${F(nid)}» تکراری است — قبلاً برای «${other.name}» در حسابداری ثبت شده`);
      return null;
    }
    if (other && phoneKey && dig(other.phone) === phoneKey) {
      toast(`شماره تماس «${F(phone)}» تکراری است — قبلاً برای «${other.name}» در حسابداری ثبت شده`);
      return null;
    }
    return {
      name: v.name,
      kind: 'org',
      title: v.title || '',
      phone,
      nid,
      custId: '',
      note: v.note || '',
    };
  }

  function addParty() {if(!op('party_change'))return toast('اجازه این عملیات را ندارید');
    if (!canAcctWrite()) return toast('اجازه ثبت ندارید');
    form('شخص حسابداری جدید', partyFields({ kind: PARTY_GROUP === 'cust' ? 'cust' : 'org' }), { ...formBox, kind: PARTY_GROUP === 'cust' ? 'cust' : 'org' }, (v) => {
      ensureAcctState();
      const row = buildPartyFromForm(v);
      if (!row) return false;
      askConfirm({ title: 'تأیید ثبت شخص', body: `<p><b>${esc(row.name)}</b> به‌عنوان ${esc(partyKindLabel(row.kind))} ثبت شود؟</p>` }, async () => {
        const id = uid();
        S.parties.push({ id, ...row });
        PARTY_GROUP = row.kind === 'cust' ? 'cust' : 'org';
        if(!await persistOk())return false;
        go('ad', id);
        toast('شخص ثبت شد');
        return true;
      });
      return false;
    });
  }

  function editParty(id) {if(!op('party_change'))return toast('اجازه این عملیات را ندارید');
    if (!canAcctWrite()) return toast('اجازه ویرایش ندارید');
    const p = partyOf(id);
    if (!p) return;
    const init = { ...p, ...formBox, kind: isCustParty(p) ? 'cust' : 'org' };
    form('ویرایش شخص حسابداری', partyFields(init), init, (v) => {
      const next = buildPartyFromForm(v, id);
      if (!next) return false;
      askConfirm({ title: 'تأیید ذخیره', body: `<p>تغییرات «${esc(next.name)}» ذخیره شود؟</p>` }, async () => {
        Object.assign(p, next);
        if(!await persistOk())return false;
        render();
        toast('شخص به‌روز شد');
        return true;
      });
      return false;
    });
  }

  function delParty(id) {if(!op('party_change'))return toast('اجازه این عملیات را ندارید');
    if (!canAcctWrite()) return toast('اجازه حذف ندارید');
    const p = partyOf(id);
    if (!p) return;
    const n = (S.ledger || []).filter((r) => r.party === id).length;
    const cn = (S.checks || []).filter((c) => c.party === id).length;
    askConfirm({
      title: 'حذف شخص',
      body: `<p>«${esc(p.name)}» حذف شود؟${n ? ` <b>${F(n)}</b> تراکنش` : ''}${cn ? ` و <b>${F(cn)}</b> چک` : ''}${n || cn ? ' مرتبط هم حذف می‌شود.' : ''}</p>`,
      okLabel: 'بله، حذف شود',
      danger: true,
    }, async () => {
      S.parties = (S.parties || []).filter((x) => x.id !== id);
      S.ledger = (S.ledger || []).filter((r) => r.party !== id);
      S.checks = (S.checks || []).filter((c) => c.party !== id);
      if(!await persistOk())return false;
      go('acct');
      return true;
    });
  }

  function quickPay(pre,existing) {
    if(!op('ledger_change'))return toast('اجازه تغییر اسناد مالی ندارید');
    if (!canAcctWrite()) return toast('اجازه ثبت ندارید');
    ensureAcctState();
    const parties = partyOpts();
    if (!parties.length) return toast('ابتدا مشتری CRM یا شخص حسابداری تعریف کنید');
    pre = pre || {};
    if(existing&&(!S.ledger.includes(existing)||isCheckRow(existing)))return;
    const initPay = existing
      ? { ...existing, time: existing.time || nowHM() }
      : { type: pre.type || 'in', party: pre.party || parties[0][0], time: nowHM() };
    form(existing ? 'ویرایش پرداخت / دریافت' : 'ثبت پرداخت / دریافت', [
      { k: 'type', l: 'نوع تراکنش', t: 'select', o: [['in', 'دریافتی'], ['out', 'پرداختی']], r: 1 },
      { k: 'party', l: 'طرف حساب (مشتری یا شخص)', t: 'search', o: parties, r: 1, w: 1 },
      { k: 'amt', l: 'مبلغ (تومان)', t: 'money', r: 1 },
      { k: 'date', l: 'تاریخ', d: todayJ(), j: 1, r: 1 },
      { k: 'time', l: 'ساعت و دقیقه', r: 1, d: nowHM(), p: '۱۴:۳۰', t: 'fa' },
      { k: 'desc', l: 'شرح', t: 'area', w: 1, r: 1 },
      bankField('حساب بانکی شرکت'),
      { k: 'ref', l: 'شماره پیگیری / فیش' },
      { k: 'by', l: 'ثبت‌کننده', r: 1, d: S.me || ME.name || '' },
    ], { ...initPay, ...formBox }, (v) => {
      if (!(v.amt > 0)) { toast('مبلغ معتبر نیست'); return false; }
      const time = normTime(v.time);
      if (!time) { toast('ساعت معتبر نیست (مثال: ۱۴:۳۰)'); return false; }
      const p = resolvePartyRef(v.party);
      if (!p) { toast('طرف حساب معتبر نیست'); return false; }
      if (typeof assertPayRef === 'function' && !assertPayRef(v.ref, existing ? { kind: 'ledger', id: existing.id } : null)) return false;
      askConfirm({
        title: existing ? 'تأیید ویرایش تراکنش' : 'تأیید ثبت تراکنش',
        body: `<p>${v.type === 'in' ? 'دریافتی' : 'پرداختی'} <b>${money(v.amt)}</b> تومان برای <b>${esc(p.name)}</b> در <b>${fmtDT(v.date, time)}</b> ثبت شود؟</p><p class=fd>${esc(v.desc)}</p>${v.ref ? `<p class=fd>پیگیری: ${F(v.ref)}</p>` : ''}`,
      }, async () => {
        S.me = v.by;
        const next = {
          id: existing?.id || uid(),
          party: p.id,
          date: v.date,
          time,
          type: v.type,
          amt: v.amt,
          desc: v.desc || '',
          ref: v.ref || '',
          by: v.by || '',
          accountId: v.accountId,
          source: 'manual',
          checkId: '',
        };
        if (existing) Object.assign(existing, next); else S.ledger.push(next);
        render();
        if (typeof persistOk === 'function') return persistOk('تراکنش در پایگاه داده ذخیره شد');
        save();
        toast('تراکنش ثبت شد');
        return true;
      });
      return false;
    });
    if(existing){
      const button=document.createElement('button');
      button.type='button';button.className='sm x';button.textContent='حذف این پرداخت';
      button.onclick=()=>delLedger(existing.id);$('#modal .act').append(button);
    }
  }

  function editManualLedger(id){if(!op('ledger_change'))return toast('اجازه این عملیات را ندارید');
    const row=S.ledger.find(r=>r.id===id);
    if(row&&!isCheckRow(row))quickPay(null,row);
  }

  function addLedger(partyId, type) {if(!op('ledger_change'))return toast('اجازه این عملیات را ندارید');
    quickPay({ party: partyId, type: type || 'in' });
  }

  function delLedger(id) {if(!op('ledger_change'))return toast('اجازه این عملیات را ندارید');
    if (!canAcctWrite()) return toast('اجازه حذف ندارید');
    const row = (S.ledger || []).find((r) => r.id === id);
    if (!row) return;
    if (isCheckRow(row)) {
      if(paymentCheckUses().some(r=>r.check===row.checkId))return toast('این چک به یک پرداخت متصل است.');
      askConfirm({
        title: 'حذف ردیف چک',
        body: '<p>این ردیف از یک چک آمده است. با حذف، خود چک هم حذف می‌شود. ادامه می‌دهید؟</p>',
        okLabel: 'بله، حذف شود',
        danger: true,
      }, async () => {
        if (row.checkId) S.checks = (S.checks || []).filter((c) => c.id !== row.checkId);
        S.ledger = (S.ledger || []).filter((r) => r.id !== id);
        if(!await persistOk())return false;
        render();
        return true;
      });
      return;
    }
    askConfirm({
      title: 'حذف تراکنش',
      body: `<p>ردیف ${row.type === 'in' ? 'دریافتی' : 'پرداختی'} به مبلغ <b>${money(row.amt)}</b> حذف شود؟</p>`,
      okLabel: 'بله، حذف شود',
      danger: true,
    }, async () => {
      S.ledger = (S.ledger || []).filter((r) => r.id !== id);
      render();
      if(await persistOk('تراکنش حذف شد'))return true;
      S.ledger.push(row);render();return false;
    });
  }

  function checkFields(includeType) {
    const parties = partyOpts();
    if (!parties.length) return null;
    const fields = [];
    if (includeType) fields.push({ k: 'type', l: 'نوع چک', t: 'select', o: [['in', 'چک دریافتی'], ['out', 'چک پرداختی']], r: 1 });
    fields.push(
      bankField('حساب بانکی شرکت'),
      { k: 'party', l: 'طرف حساب (مشتری یا شخص)', t: 'search', o: parties, r: 1, w: 1 },
      { k: 'amt', l: 'مبلغ چک (تومان)', t: 'money', r: 1 },
      { k: 'regDate', l: 'تاریخ دریافت / پرداخت (ثبت)', d: todayJ(), j: 1, r: 1 },
      { k: 'regTime', l: 'ساعت ثبت', r: 1, d: nowHM(), p: '۱۴:۳۰', t: 'fa' },
      { k: 'checkDate', l: 'تاریخ روی چک', j: 1 },
      { k: 'dueDate', l: 'سررسید چک', j: 1 },
      { k: 'bank', l: 'بانک' },
      { k: 'branch', l: 'شعبه' },
      { k: 'sayad', l: 'شماره صیاد' },
      { k: 'serial', l: 'سریال / شماره چک' },
      { k: 'accountNo', l: 'شماره حساب' },
      { k: 'holder', l: 'نام روی چک (صاحب حساب)' },
      { k: 'status', l: 'وضعیت', t: 'select', o: Object.entries(CHECK_STATUS) },
      { k: 'desc', l: 'شرح', t: 'area', w: 1 },
      { k: 'note', l: 'یادداشت داخلی', t: 'area', w: 1 },
      { k: 'by', l: 'ثبت‌کننده', r: 1, d: S.me || ME.name || '' },
    );
    return fields;
  }

  function saveNewCheck(v, type) {if(!op('check_change'))return toast('اجازه این عملیات را ندارید');
    if (!(v.amt > 0)) { toast('مبلغ معتبر نیست'); return false; }
    const party = resolvePartyRef(v.party);
    if (!party) { toast('طرف حساب معتبر نیست'); return false; }
    const regTime = normTime(v.regTime);
    if (!regTime) { toast('ساعت ثبت معتبر نیست (مثال: ۱۴:۳۰)'); return false; }
    const t = type || v.type || 'in';
    const trackRef = String(v.sayad || v.serial || '').trim();
    if (typeof assertPayRef === 'function' && !assertPayRef(trackRef)) return false;
    const ch = {
      id: uid(),
      type: t,
      party: party.id,
      amt: v.amt,
      checkDate: v.checkDate || '',
      dueDate: v.dueDate || '',
      regDate: v.regDate,
      regTime,
      accountId: v.accountId,
      bank: v.bank || '',
      branch: v.branch || '',
      sayad: v.sayad || '',
      serial: v.serial || '',
      accountNo: v.accountNo || '',
      holder: v.holder || '',
      status: v.status || 'pending',
      desc: v.desc || '',
      note: v.note || '',
      by: v.by || '',
      ledgerId: '',
    };
    askConfirm({
      title: 'تأیید ثبت چک',
      body: `<p>چک ${t === 'in' ? 'دریافتی' : 'پرداختی'} به مبلغ <b>${money(ch.amt)}</b> از/به <b>${esc(partyOf(ch.party)?.name || '')}</b> در <b>${fmtDT(ch.regDate, ch.regTime)}</b> ثبت شود؟</p>`,
    }, async () => {
      S.me = ch.by;
      S.checks.push(ch);
      syncCheckLedger(ch);
      render();
      if (typeof persistOk === 'function') return persistOk('چک در پایگاه داده ذخیره شد');
      save();
      toast('چک ثبت شد');
      return true;
    });
    return false;
  }

  function quickCheck(pre) {
    if(!op('check_change'))return toast('اجازه تغییر چک ندارید');
    if (!canAcctWrite()) return toast('اجازه ثبت ندارید');
    ensureAcctState();
    const fields = checkFields(true);
    if (!fields) return toast('ابتدا مشتری CRM یا شخص حسابداری تعریف کنید');
    pre = pre || {};
    form('ثبت چک', fields, {
      ...formBox,
      type: pre.type || 'in',
      party: pre.party || partyOpts()[0][0],
      status: 'pending',
      regTime: nowHM(),
    }, (v) => saveNewCheck(v));
  }

  function addCheck(type) {
    quickCheck({ type: type || 'in' });
  }

  function editCheck(id) {if(!op('check_change'))return toast('اجازه این عملیات را ندارید');
    if (!canAcctWrite()) return toast('اجازه ویرایش ندارید');
    const ch = checkOf(id);
    if (!ch) return;
    const fields = checkFields(true);
    if (!fields) return;
    form('ویرایش چک', fields, { ...formBox, ...ch, regTime: ch.regTime || nowHM() }, (v) => {
      if (!(v.amt > 0)) { toast('مبلغ معتبر نیست'); return false; }
      const party = resolvePartyRef(v.party);
      if (!party) { toast('طرف حساب معتبر نیست'); return false; }
      if(paymentCheckUses().some(r=>r.check===id)&&(ch.amt!==v.amt||party.id!==ch.party||ch.type!==v.type)){toast('برای تغییر مبلغ، شخص یا جهت چک، ابتدا اتصال آن به پرداخت را ویرایش کنید.');return false}
      const trackRef = String(v.sayad || v.serial || '').trim();
      if (typeof assertPayRef === 'function' && !assertPayRef(trackRef, ch.ledgerId ? { kind: 'ledger', id: ch.ledgerId } : null)) return false;
      const regTime = normTime(v.regTime);
      if (!regTime) { toast('ساعت ثبت معتبر نیست (مثال: ۱۴:۳۰)'); return false; }
      askConfirm({ title: 'تأیید ذخیره چک', body: `<p>تغییرات چک به مبلغ <b>${money(v.amt)}</b> در <b>${fmtDT(v.regDate, regTime)}</b> ذخیره شود؟</p>` }, async () => {
        Object.assign(ch, {
          type: v.type || ch.type,
          party: party.id,
          amt: v.amt,
          checkDate: v.checkDate || '',
          dueDate: v.dueDate || '',
          regDate: v.regDate,
          regTime,
          accountId: v.accountId,
          bank: v.bank || '',
          branch: v.branch || '',
          sayad: v.sayad || '',
          serial: v.serial || '',
          accountNo: v.accountNo || '',
          holder: v.holder || '',
          status: v.status || 'pending',
          desc: v.desc || '',
          note: v.note || '',
          by: v.by || '',
        });
        S.me = ch.by;
        syncCheckLedger(ch);
        render();
        if (typeof persistOk === 'function') return persistOk('چک در پایگاه داده ذخیره شد');
        save();
        toast('چک به‌روز شد');
        return true;
      });
      return false;
    });
  }

  function checkStatusHint(ch, next) {
    const used = typeof paymentCheckUses === 'function' && paymentCheckUses().some((r) => r.check === ch.id);
    if (ch.status === 'cleared' && next !== 'cleared' && used) {
      return 'با خارج شدن چک از حالت وصول، پرداخت متصل به آن دوباره وصول‌نشده می‌شود.';
    }
    if (next === 'cleared' && used) {
      return 'با وصول چک، پرداخت متصل به آن در قرارداد یا رزرو تسویه می‌شود.';
    }
    if (next === 'cleared') return 'با وصول، مبلغ چک در دفتر تراکنش‌ها و مانده طرف‌حساب ثبت می‌شود.';
    return '';
  }

  async function commitCheckStatus(ch, next, okMsg) {
    const prevStatus = ch.status;
    const prevLedgerId = ch.ledgerId;
    const prevLedger = (S.ledger || []).slice();
    ch.status = next;
    syncCheckLedger(ch);
    render();
    if (typeof persistOk === 'function') {
      if (await persistOk(okMsg)) return true;
      ch.status = prevStatus;
      ch.ledgerId = prevLedgerId;
      S.ledger = prevLedger;
      render();
      return false;
    }
    save();
    toast(okMsg);
    return true;
  }

  function clearCheck(id) {
    if (!op('check_change')) return toast('اجازه این عملیات را ندارید');
    if (!canAcctWrite()) return toast('اجازه ویرایش ندارید');
    const ch = checkOf(id);
    if (!ch) return;
    if (ch.status === 'cleared') return toast('این چک قبلاً وصول شده است');
    if (ch.status === 'cancelled' || ch.status === 'returned') return toast('وضعیت این چک را ابتدا از تغییر وضعیت اصلاح کنید');
    const trackRef = String(ch.sayad || ch.serial || '').trim();
    if (typeof assertPayRef === 'function' && !assertPayRef(trackRef, ch.ledgerId ? { kind: 'ledger', id: ch.ledgerId } : null)) return;
    const hint = checkStatusHint(ch, 'cleared');
    askConfirm({
      title: 'وصول چک',
      body: `<p>چک ${ch.type === 'in' ? 'دریافتی' : 'پرداختی'} به مبلغ <b>${money(ch.amt)}</b> به عنوان وصول‌شده ثبت شود؟</p>${hint ? `<p>${esc(hint)}</p>` : ''}`,
      okLabel: 'وصول شد',
    }, async () => commitCheckStatus(ch, 'cleared', 'چک به‌عنوان وصول‌شده ثبت شد'));
  }

  function changeCheckStatus(id) {
    if (!op('check_change')) return toast('اجازه این عملیات را ندارید');
    if (!canAcctWrite()) return toast('اجازه ویرایش ندارید');
    const ch = checkOf(id);
    if (!ch) return;
    form('تغییر وضعیت چک', [
      { k: 'status', l: 'وضعیت جدید', t: 'select', o: Object.entries(CHECK_STATUS), r: 1, w: 1 },
      { t: 'note', l: 'وصول‌شده در دفتر تراکنش‌ها ثبت می‌شود. وضعیت‌های دیگر چک را از مانده وصولی خارج می‌کنند.' },
    ], {
      ...formBox,
      status: ch.status || 'pending',
      _okLabel: 'ثبت وضعیت',
      _sub: joinParts(partyOf(ch.party)?.name || '', money(ch.amt) + ' تومان', checkStatusLabel(ch.status)),
    }, (v) => {
      const next = CHECK_STATUS[v.status] ? v.status : '';
      if (!next) { toast('وضعیت معتبر نیست'); return false; }
      if (next === (ch.status || 'pending')) { toast('وضعیت چک تغییری نکرده است'); return false; }
      if (next === 'cleared') {
        const trackRef = String(ch.sayad || ch.serial || '').trim();
        if (typeof assertPayRef === 'function' && !assertPayRef(trackRef, ch.ledgerId ? { kind: 'ledger', id: ch.ledgerId } : null)) return false;
      }
      const hint = checkStatusHint(ch, next);
      askConfirm({
        title: 'تأیید تغییر وضعیت',
        body: `<p>وضعیت چک از <b>${esc(checkStatusLabel(ch.status))}</b> به <b>${esc(checkStatusLabel(next))}</b> تغییر کند؟</p>${hint ? `<p>${esc(hint)}</p>` : ''}`,
        okLabel: 'ثبت وضعیت',
      }, async () => commitCheckStatus(ch, next, 'وضعیت چک ذخیره شد'));
      return false;
    });
  }

  function delCheck(id) {if(!op('check_change'))return toast('اجازه این عملیات را ندارید');
    if(paymentCheckUses().some(r=>r.check===id))return toast('ابتدا اتصال چک را در پرداخت مربوط به آن ویرایش کنید.');
    if (!canAcctWrite()) return toast('اجازه حذف ندارید');
    const ch = checkOf(id);
    if (!ch) return;
    askConfirm({
      title: 'حذف چک',
      body: `<p>چک ${ch.type === 'in' ? 'دریافتی' : 'پرداختی'} به مبلغ <b>${money(ch.amt)}</b> و ردیف دفترکل مرتبط حذف شود؟</p>`,
      okLabel: 'بله، حذف شود',
      danger: true,
    }, async () => {
      if (ch.ledgerId) S.ledger = (S.ledger || []).filter((r) => r.id !== ch.ledgerId && r.checkId !== ch.id);
      else S.ledger = (S.ledger || []).filter((r) => r.checkId !== ch.id);
      S.checks = (S.checks || []).filter((c) => c.id !== id);
      if(!await persistOk())return false;
      render();
      return true;
    });
  }

  function setAcctRange(mode) {
    ACCT_RANGE = mode;
    if (mode !== 'custom') {
      ACCT_FROM = '';
      ACCT_TO = '';
    } else if (!ACCT_FROM || !ACCT_TO) {
      const b = rangeBounds('month');
      ACCT_FROM = b.from;
      ACCT_TO = b.to;
    }
    render();
  }

  function setAcctCustom(which, val) {
    const d = normJ(val);
    if (!d) return toast('تاریخ معتبر نیست');
    if (which === 'from') ACCT_FROM = d;
    else ACCT_TO = d;
    ACCT_RANGE = 'custom';
    render();
  }

  function ad() {
    if (!can('acct') && !can('admin')) return empty('به بخش حسابداری دسترسی ندارید');
    ensureAcctState();
    const p = partyOf(V.id);
    if (!p) return acctV();
    const all = partyBalance(p.id);
    const rep = detailLedger(p.id);
    const show = rep.rows.slice().reverse();
    const ch = (S.checks || []).filter((c) => c.party === p.id);
    const rangeChips = [['all', 'همه'], ['week', 'هفتگی'], ['month', 'ماهانه'], ['year', 'سالانه'], ['custom', 'بازه سفارشی']]
      .map(([k, l]) => `<button type="button" class="chip" aria-pressed="${ACCT_RANGE === k}" onclick="setAcctRange('${k}')">${l}</button>`).join('');
    const metaBits = [
      p.title ? esc(p.title) : '',
      p.phone ? F(p.phone) : '—',
      p.nid ? 'کد ملی ' + F(p.nid) : '',
    ].filter(Boolean).join(' · ');
    const partyNote = String(p.note || '').trim();
    const showPartyNote = partyNote && partyNote !== 'همگام با پرونده مشتری';
    return wrap(`
      <button type="button" class="back" onclick="go('acct')"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 6 6 6-6 6"/></svg>حسابداری</button>
      <div class="dtop">
        <div class="dwho">
          <h1>${esc(p.name)}</h1>
          <div class="meta"><span class="tag in">${esc(partyKindLabel(p.kind))}</span>${metaBits}</div>
          ${showPartyNote ? `<p class="dnote">${esc(partyNote)}</p>` : ''}
        </div>
        <div class="acts">
          ${canAcctWrite() ? `<button type="button" class="btn" onclick="quickPay({party:'${p.id}'})">ثبت دریافت / پرداخت</button>
          <button type="button" class="btn ghost" onclick="quickCheck({party:'${p.id}'})">ثبت چک</button>
          <button type="button" class="btn ghost" onclick="editParty('${p.id}')">ویرایش</button>
          <button type="button" class="btn ghost" onclick="delParty('${p.id}')">حذف</button>` : ''}
          <button type="button" class="btn ghost" onclick="openAcctReport('${p.id}')">گزارش</button>
        </div>
      </div>
      <div class="payrow">
        <div class="paycell"><small>جمع دریافتی</small><b>${money(all.debit)}</b></div>
        <div class="paycell"><small>جمع پرداختی</small><b>${money(all.credit)}</b></div>
        <div class="paycell rem"><small>${all.bal > 0 ? 'بدهکار' : all.bal < 0 ? 'بستانکار' : 'تسویه'}</small><b>${money(Math.abs(all.bal))}</b></div>
      </div>
      <p class="dnote">${esc(balLabel(all.bal))}</p>
      <div class="tools">${rangeChips}</div>
      ${ACCT_RANGE === 'custom' ? `<div class="tools">
        <button type="button" class="chip" onclick="dpick(this,d=>setAcctCustom('from',d))">${ACCT_FROM ? F(ACCT_FROM) : 'از تاریخ'}</button>
        <button type="button" class="chip" onclick="dpick(this,d=>setAcctCustom('to',d))">${ACCT_TO ? F(ACCT_TO) : 'تا تاریخ'}</button>
      </div>` : ''}
      <div class="dgrid">
        <div>
          <section class="pn"><header><h3>تراکنش‌ها</h3><span class="sp"></span><span class="tag in">${F(show.length)}</span></header>
            ${show.length ? `<div class="tbl-wrap"><table><thead><tr><th>تاریخ</th><th>نوع</th><th>مبلغ</th><th>شرح</th><th>مانده جاری</th><th>پیگیری</th>${canAcctWrite() ? '<th></th>' : ''}</tr></thead><tbody>
            ${show.map((r) => {
              const actions = [
                isCheckRow(r) ? `<button type="button" class="btn sm ghost" onclick="editCheck('${r.checkId}')">چک</button>` : '',
                !isCheckRow(r) && r.source !== 'contract' ? `<button type="button" class="btn sm ghost" onclick="editManualLedger('${r.id}')">ویرایش</button>` : '',
                r.source !== 'contract' ? `<button type="button" class="btn sm ghost" onclick="delLedger('${r.id}')">حذف</button>` : '',
              ].filter(Boolean).join(' ');
              return `<tr>
                <td>${F(r.date)}</td>
                <td><span class="tag ${r.type}">${r.type === 'in' ? 'دریافتی' : 'پرداختی'}</span></td>
                <td class="money">${money(r.amt)}</td>
                <td>${esc(r.desc || '—')}</td>
                <td>${esc(balShort(r.runBal))}</td>
                <td>${r.ref ? F(r.ref) : '—'}</td>
                ${canAcctWrite() ? `<td>${actions}</td>` : ''}
              </tr>`;
            }).join('')}
            </tbody></table></div>` : `<p class="quiet">در این بازه تراکنشی نیست.</p>`}
          </section>
          <section class="pn" style="margin-top:14px"><header><h3>چک‌ها</h3><span class="sp"></span><span class="tag open">${F(ch.length)}</span></header>${checkRows(ch)}</section>
        </div>
        <aside class="side">
          <section class="pn info-card">
            <h3>اطلاعات</h3>
            <dl class="kv">
              <div><dt>نوع</dt><dd>${esc(partyKindLabel(p.kind))}</dd></div>
              <div><dt>تماس</dt><dd dir="ltr">${p.phone ? F(p.phone) : '—'}</dd></div>
              <div><dt>کد ملی</dt><dd dir="ltr">${p.nid ? F(p.nid) : '—'}</dd></div>
              <div><dt>عنوان</dt><dd>${esc(p.title || '—')}</dd></div>
              <div><dt>مانده</dt><dd>${esc(balShort(all.bal))}</dd></div>
            </dl>
          </section>
        </aside>
      </div>`);
  }

  function addCheckForParty(partyId, type) {
    quickCheck({ party: partyId, type: type || 'in' });
  }

  function detailSection(p) {
    const rep = detailLedger(p.id);
    const rows = rep.rows.map((r, i) => {
      const bc = balCells(r.runBal);
      return `<tr>
      <td>${F(i + 1)}</td>
      <td>${fmtDT(r.date, rowTime(r))}</td>
      <td>${r.type === 'in' ? 'دریافتی' : 'پرداختی'}</td>
      <td>${money(r.amt)}</td>
      <td style="text-align:right;white-space:normal">${esc(ledgerDescPrint(r))}</td>
      <td>${bc.deb}</td>
      <td>${bc.cre}</td>
      <td>${r.ref ? esc(F(r.ref)) : '—'}</td>
      <td>${esc(r.by || '—')}</td>
    </tr>`;
    }).join('');
    return `<div class="acct-party-block">
      <h5 style="margin:18px 0 8px">${esc(p.name)} <span style="font-weight:400;font-size:12px">— ${esc(partyKindLabel(p.kind))}${p.title ? ' — ' + esc(p.title) : ''}</span></h5>
      <p class=fd style="margin:0 0 8px">ابتدای بازه: <b>${esc(balShort(rep.open))}</b> — پایان بازه: <b>${esc(balShort(rep.bal))}</b> — دریافتی بازه: ${money(rep.debit)} — پرداختی بازه: ${money(rep.credit)}</p>
      ${tbl(['ردیف', 'تاریخ و ساعت', 'نوع', 'مبلغ', 'شرح', 'بدهکار', 'بستانکار', 'پیگیری', 'ثبت‌کننده'], rows || '<tr><td colspan="9">تراکنشی در این بازه نیست</td></tr>')}
    </div>`;
  }

  function acctDetailDoc(p) {
    const bounds = rangeBounds(ACCT_RANGE, ACCT_FROM, ACCT_TO);
    const body = p
      ? detailSection(p)
      : (S.parties || []).slice().sort((a, b) => (a.name < b.name ? -1 : 1)).map(detailSection).join('')
        || empty('شخصی ثبت نشده است.');
    return `<div class="paper acct-paper">
      <div class=hd><span>${esc(COMPANY)}</span><span>تاریخ چاپ: ${F(todayJ())}</span></div>
      <h4>ریز گزارش حسابداری</h4>
      ${p ? `<p>طرف حساب: <b>${esc(p.name)}</b></p>` : '<p>ریز تراکنش‌ها به تفکیک طرف‌حساب‌ها با بدهکار / بستانکار پس از هر ردیف</p>'}
      <p>بازه گزارش: <b>${esc(bounds.label)}</b></p>
      ${body}
      <div class=sign><div>تهیه‌کننده</div><div>تأییدکننده</div></div>
    </div>`;
  }

  function acctSummaryDoc(p) {
    const bounds = rangeBounds(ACCT_RANGE, ACCT_FROM, ACCT_TO);
    const list = p
      ? [{ party: p, all: partyBalance(p.id), ranged: partyBalance(p.id, settledLedger().filter((r) => r.party === p.id && inRange(r.date, bounds.from, bounds.to))) }]
      : partiesSummary();
    const rows = list.map((x, i) => {
      const bc = balCells(x.all.bal);
      return `<tr>
        <td>${F(i + 1)}</td>
        <td>${esc(x.party.name)}</td>
        <td>${esc(partyKindLabel(x.party.kind))}</td>
        <td>${x.party.title ? esc(x.party.title) : '—'}</td>
        <td>${money(x.all.debit)}</td>
        <td>${money(x.all.credit)}</td>
        <td>${bc.deb}</td>
        <td>${bc.cre}</td>
      </tr>`;
    }).join('');
    const totDeb = sum(list, (x) => x.all.debit);
    const totCre = sum(list, (x) => x.all.credit);
    return `<div class="paper acct-paper">
      <div class=hd><span>${esc(COMPANY)}</span><span>تاریخ چاپ: ${F(todayJ())}</span></div>
      <h4>گزارش کامل طرف‌حساب‌ها</h4>
      <p>${p ? `خلاصه وضعیت <b>${esc(p.name)}</b>` : 'فهرست اشخاص با جمع دریافتی، پرداختی و بدهکار / بستانکار در لحظه'}</p>
      ${tbl(
        ['ردیف', 'طرف حساب', 'نوع', 'سمت', 'جمع دریافتی', 'جمع پرداختی', 'بدهکار', 'بستانکار'],
        rows || '<tr><td colspan="8">شخصی نیست</td></tr>',
      )}
      <div class=acct-sum>
        <p>جمع کل دریافتی‌ها: <b>${T(totDeb)}</b></p>
        <p>جمع کل پرداختی‌ها: <b>${T(totCre)}</b></p>
        <p>تعداد طرف‌حساب: <b>${F(list.length)}</b></p>
      </div>
      <div class=sign><div>تهیه‌کننده</div><div>تأییدکننده</div></div>
    </div>`;
  }

  function checksReportDoc() {
    const uses=new Map(paymentCheckUses().map(u=>[u.check,u]));
    const rep = filteredChecks();
    const rows = rep.rows.map((c, i) => {
      const p = partyOf(c.party);
      return `<tr>
        <td>${F(i + 1)}</td>
        <td>${c.type === 'in' ? 'دریافتی' : 'پرداختی'}</td>
        <td>${esc(p?.name || '—')}</td>
        <td>${money(c.amt)}</td>
        <td>${fmtDT(c.regDate, c.regTime)}</td>
        <td>${c.checkDate ? F(c.checkDate) : '—'}</td>
        <td>${c.dueDate ? F(c.dueDate) : '—'}</td>
        <td>${esc(c.bank || '—')}</td>
        <td>${esc(F(c.sayad || c.serial || '—'))}${checkUsageCell(uses.get(c.id))}</td>
        <td>${esc(checkStatusLabel(c.status))}</td>
        <td style="text-align:right;white-space:normal">${esc(c.desc || '—')}</td>
      </tr>`;
    }).join('');
    return `<div class="paper acct-paper">
      <div class=hd><span>${esc(COMPANY)}</span><span>تاریخ چاپ: ${F(todayJ())}</span></div>
      <h4>گزارش چک‌ها</h4>
      <p>بازه: <b>${esc(rep.bounds.label)}</b>${CHECK_FILTER !== 'all' ? ` — فقط چک‌های ${CHECK_FILTER === 'in' ? 'دریافتی' : 'پرداختی'}` : ''}</p>
      ${tbl(['ردیف', 'نوع', 'طرف حساب', 'مبلغ', 'ثبت', 'تاریخ چک', 'سررسید', 'بانک', 'صیاد/سریال', 'وضعیت', 'شرح'], rows || '<tr><td colspan="11">چکی در این بازه نیست</td></tr>')}
      <div class=acct-sum>
        <p>جمع چک‌های دریافتی: <b>${T(rep.debit)}</b></p>
        <p>جمع چک‌های پرداختی: <b>${T(rep.credit)}</b></p>
        <p>تعداد فقره: <b>${F(rep.rows.length)}</b></p>
      </div>
      <div class=sign><div>تهیه‌کننده</div><div>تأییدکننده</div></div>
    </div>`;
  }

  function showAcctReport(id, mode) {
    V = { n: 'doc', id: id || 'all', k: 'acct', mode: mode === 'summary' ? 'summary' : 'detail' };
    remember();
    render();
    scrollTo(0, 0);
  }

  function openAcctReport(id) {
    const scope = id || 'all';
    const m = $('#modal');
    m.innerHTML = `<div class="box confirm-box">
      <h3 style="margin-top:0">نوع گزارش</h3>
      <div class=confirm-body>
        <p>کدام گزارش را می‌خواهید؟</p>
        <p class=fd style="margin:0"><b>ریز گزارش:</b> تراکنش‌ها تک‌به‌تک با مبلغ و بدهکار / بستانکار پس از هر ردیف</p>
        <p class=fd style="margin:8px 0 0"><b>گزارش کامل:</b> فهرست اشخاص با بدهکار و بستانکار کلی در لحظه</p>
      </div>
      <div class=act style="flex-wrap:wrap">
        <button type=button class=pri id=rptDetail>ریز گزارش</button>
        <button type=button class=btn-soft id=rptSum>گزارش کامل</button>
        <button type=button id=rptCancel>انصراف</button>
      </div>
    </div>`;
    openM();
    $('#rptCancel').onclick = () => closeM();
    $('#rptDetail').onclick = () => { closeM(); showAcctReport(scope, 'detail'); };
    $('#rptSum').onclick = () => { closeM(); showAcctReport(scope, 'summary'); };
  }

  function openChecksReport() {
    V = { n: 'doc', id: 'checks', k: 'checks' };
    remember();
    render();
    scrollTo(0, 0);
  }

  function acctDocView(bar) {
    if (V.k === 'checks') return bar + checksReportDoc();
    const p = (!V.id || V.id === 'all') ? null : partyOf(V.id);
    if (V.id && V.id !== 'all' && !p) return bar + empty('شخص پیدا نشد');
    if (V.mode === 'summary') return bar + acctSummaryDoc(p);
    return bar + acctDetailDoc(p);
  }

  window.PARTY_KIND = PARTY_KIND;
  window.acctV = acctV;
  window.ad = ad;
  window.addParty = addParty;
  window.editParty = editParty;
  window.delParty = delParty;
  window.syncAllCustomersAsParties = syncAllCustomersAsParties;
  window.openAcctForCustomer = openAcctForCustomer;
  window.ensurePartyForCustomer = ensurePartyForCustomer;
  window.addLedger = addLedger;
  window.delLedger = delLedger;
  window.quickPay = quickPay;
  window.editManualLedger=editManualLedger;
  window.quickCheck = quickCheck;
  window.addCheck = addCheck;
  window.addCheckForParty = addCheckForParty;
  window.editCheck = editCheck;
  window.delCheck = delCheck;
  window.clearCheck = clearCheck;
  window.changeCheckStatus = changeCheckStatus;
  window.setAcctTab = setAcctTab;
  window.setAcctQ = setAcctQ;
  window.setPartyGroup = setPartyGroup;
  window.setCheckFocus = setCheckFocus;
  window.setCheckFilter = setCheckFilter;
  window.setHomeType = setHomeType;
  window.setAcctRange = setAcctRange;
  window.setAcctCustom = setAcctCustom;
  window.openAcctReport = openAcctReport;
  window.showAcctReport = showAcctReport;
  window.openChecksReport = openChecksReport;
  window.acctDocView = acctDocView;
})();
