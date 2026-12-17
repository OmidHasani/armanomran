/* قالب رسمی قرارداد اجاره به شرط تملیک – وابسته به app.js و legal-ui.js */
(function () {
  const LESSOR = {
    name: 'شرکت آیینه گستر ساختمان اصفهان',
    regNo: '37548',
    nid: '10260551180',
    regDate: '07/05/1388',
    phone: '03131318351',
    addr: 'اصفهان خیابان چهارباغ بالا – کوچه باغ ارم – ساختمان ارم – طبقه چهارم – واحد ۴۱',
  };
  const LEASE_PAY_DEFAULTS = {
    payBank: '',
    payCard: '',
    paySheba: '',
    payAcct: '',
    payName: '',
    coolDays: 60,
    qarzRefundCount: 8,
  };
  function isLumpInst(i) {
    if ((i.kind || '') === 'lump') return true;
    return /الباقی|نقدی|یکجا|تسویه\s*نهایی/.test(i.title || '');
  }

  function groupInstForLease(inst) {
    const list = [...(inst || [])];
    const lumps = list.filter(isLumpInst);
    const regs = list.filter((i) => !isLumpInst(i) && i.kind !== 'deposit' && !/پیش.پرداخت|قرض.الحسنه/.test(i.title || ''));
    const deposits = list.filter((i) => i.kind === 'deposit' || /پیش.پرداخت|قرض.الحسنه/.test(i.title || ''));
    const groups = typeof groupMonthlyRuns === 'function'
      ? groupMonthlyRuns(regs).map((g) => ({
          amt: g.amt,
          count: g.count,
          total: g.total,
          first: g.first,
          series: g.series,
          items: g.items,
        }))
      : (() => {
          const out = [];
          const sorted = [...regs].sort((a, b) =>
            String(a.series || '').localeCompare(String(b.series || '')) ||
            String(a.date || '').localeCompare(String(b.date || '')) ||
            (Number(a.amt) || 0) - (Number(b.amt) || 0));
          for (const i of sorted) {
            const last = out[out.length - 1];
            const d = typeof normJ === 'function' ? (normJ(i.date) || i.date) : i.date;
            const ok = last && last.series === (i.series || '') && last.amt === i.amt && d && last.first
              && (typeof addM === 'function' ? addM(last.first, last.count) === d : true);
            if (ok) {
              last.items.push(i);
              last.count += 1;
              last.total += Number(i.amt) || 0;
            } else {
              out.push({ amt: i.amt, count: 1, total: Number(i.amt) || 0, first: d, series: i.series || '', items: [i] });
            }
          }
          return out;
        })();
    return { groups, lumps, deposits };
  }

  function currentLeasePlan(c){
    return leasePlan(c,paymentSettlement,{normalize:normJ,addDays:addD,addMonths:addM,deposit:isDepositInst,lump:isLumpInst});
  }
  window.currentLeasePlan=currentLeasePlan;
  function leaseDocDefaults(c, cu, p, u) {
    const d = c.doc || {};
    const plan=currentLeasePlan(c);
    return {
      title: d.title || '',
      birth: d.birth || cu.birth || '',
      addr: d.addr || cu.addr || '',
      phone: d.phone || cu.phone || '',
      loc: d.loc || [p.name, p.addr].filter(Boolean).join(' - '),
      area: d.area || (u.area != null && u.area !== '' ? String(u.area) : ''),
      floor: d.floor || u.floor || (u.floor===0?'0':''),
      unitNo: d.unitNo || u.no || '',
      start: plan.start, end:plan.end, handDate:plan.hand,
      qarzTotal: plan.pledged,
      qarzPays: Array.isArray(d.qarzPays) && d.qarzPays.length ? d.qarzPays : [{ id: uid(), amt: 0, date: '', bank: '', ref: '' }],
      payBank: d.payBank || (c.accountId?'':LEASE_PAY_DEFAULTS.payBank),
      payCard: d.payCard || (c.accountId?'':LEASE_PAY_DEFAULTS.payCard),
      paySheba: d.paySheba || (c.accountId?'':LEASE_PAY_DEFAULTS.paySheba),
      payAcct: d.payAcct || (c.accountId?'':LEASE_PAY_DEFAULTS.payAcct),
      payName: d.payName || (c.accountId?'':LEASE_PAY_DEFAULTS.payName),
    };
  }

  function editLeaseDoc(id) {
    const c = S.contracts.find((x) => x.id == id);
    if (!c || c.type !== 'lease') return toast('فقط برای اجاره به شرط تملیک');
    if (!op('contract_terms')||!canAct('cont_edit')) return toast('دسترسی ویرایش ندارید');
    const cu = cust(c.cust);
    const p = proj(c.proj) || { name: '', addr: '' };
    const u = unitOf(c.proj, c.unit);
    const init = leaseDocDefaults(c, cu, p, u);
    const m = $('#modal');
    const qarzRows = () => {
      const box = m.querySelector('#qarzBox');
      if (!box) return;
      box.innerHTML = init.qarzPays.map((row, i) => `<div class="qarz-row" data-i="${i}">
      <label>مبلغ (تومان)<input data-k="amt" inputmode="numeric" value="${esc(row.amt ? money(row.amt) : '')}"></label>
      <label>تاریخ واریز<input data-k="date" readonly style="cursor:pointer" value="${row.date ? F(row.date) : ''}" placeholder="انتخاب از تقویم"></label>
      <label>حساب دریافت وجه<select data-k="accountId">${bankOptions(row.accountId||'')}</select></label><label>بانک مبدأ<input data-k="bank" value="${esc(row.bank || '')}"></label>
      <label>شماره پیگیری<input data-k="ref" value="${esc(row.ref || '')}"></label>
      <button type="button" class="sm x" data-del="${i}">حذف</button>
    </div>`).join('');
      box.querySelectorAll('[data-k=amt]').forEach((el) => {
        el.oninput = () => { const v = Math.round(num(el.value)); el.value = v ? F(v.toLocaleString('en')) : ''; };
      });
      box.querySelectorAll('[data-k=date]').forEach((el) => bindDate(el));
      box.querySelectorAll('[data-del]').forEach((btn) => {
        btn.onclick = () => {
          syncQarzFromDom();
          init.qarzPays.splice(+btn.dataset.del, 1);
          if (!init.qarzPays.length) init.qarzPays.push({ id: uid(), amt: 0, date: '', bank: '', ref: '' });
          qarzRows();
        };
      });
    };
    const syncQarzFromDom = () => {
      const box = m.querySelector('#qarzBox');
      if (!box) return;
      init.qarzPays = [...box.querySelectorAll('.qarz-row')].map((row) => {
        const g = (k) => row.querySelector(`[data-k=${k}]`)?.value?.trim() || '';
        return {
          id: init.qarzPays[+row.dataset.i]?.id || uid(),
          amt: num(g('amt')),
          date: normJ(g('date')) || '',
          accountId:g('accountId'),bank: g('bank'),
          ref: g('ref'),
        };
      });
    };
    m.innerHTML = `<div class="box lease-box">
    <div class="lease-form-head">
      <h3>تکمیل فیلدهای قرارداد اجاره به شرط تملیک</h3>
      <p class=fd>شروع و پایان از اولین و آخرین سررسید اجاره و تاریخ تحویل از پنج روز بعد از پرداخت کامل قرض‌الحسنه محاسبه می‌شود. مبلغ ماده ۴ مانده وصول‌نشده پرونده است.</p>
    </div>
    ${crmSnapHtml(c, cu, p, u)}
    <div class=lease-sec>
      <h4>۰. قیمت تمام‌شده و نحوه پرداخت</h4>
      ${typeof payPlanHtml === 'function' ? payPlanHtml(c) : ''}
      <p class=fd>پیش‌پرداخت، نقدی و اقساط از پرونده قرارداد خوانده می‌شود. برای تغییر مبالغ روی «ویرایش قیمت و نحوه پرداخت» در کادر بالا بزنید.</p>
    </div>
    <div class=lease-sec>
      <h4>۱. طرفین</h4>
      <div class=grid>
        <label>عنوان مستاجر
          <select name=title><option value="">انتخاب عنوان</option>
            <option value="آقای">آقای</option>
            <option value="خانم">خانم</option>
            <option value="آقای/خانم">آقای/خانم</option>
          </select>
        </label>
        <label>ت.ت / تاریخ ثبت<input name=birth readonly style="cursor:pointer" placeholder="انتخاب از تقویم"></label>
        <label>همراه (در صورت نیاز به تغییر)<input name=phone inputmode=tel></label>
        <label class=w>آدرس مستاجر در قرارداد<textarea name=addr rows=2></textarea></label>
      </div>
    </div>
    <div class=lease-sec>
      <h4>۲. موضوع و واحد</h4>
      <div class=grid>
        <label>متراژ<input name=area inputmode=decimal></label>
        <label>طبقه<input name=floor></label>
        <label>شماره واحد<input name=unitNo></label>
        <label class=w>نشانی کامل واحد در متن قرارداد<textarea name=loc rows=2></textarea></label>
      </div>
    </div>
    <div class=lease-sec>
      <h4>۳. مدت، تسلیم و مهلت‌ها</h4>
      <div class=grid>
        <label>شروع اجاره<input name=start readonly style="cursor:pointer" placeholder="انتخاب از تقویم"></label>
        <label>پایان اجاره<input name=end readonly style="cursor:pointer" placeholder="انتخاب از تقویم"></label>
        <label>تاریخ تسلیم مورد اجاره<input name=handDate readonly style="cursor:pointer" placeholder="انتخاب از تقویم"></label>
        <p class="w fd">تاریخ‌های محاسبه‌شده از پرونده خوانده می‌شوند. مهلت و شرایط فسخ مطابق متن ثابت قرارداد است.</p>
      </div>
    </div>
    <div class=lease-sec>
      <h4>۴. قرض‌الحسنه</h4>
      <div class=grid>
        <label>جمع قرض‌الحسنه (تومان) – خالی = جمع ردیف‌ها<input name=qarzTotal inputmode=numeric></label>
      </div>
      <div id=qarzBox class=qarz-box></div>
      <button type=button class="sm btn-soft" id=addQarz><span class=plus>+</span> ردیف واریز</button>
    </div>
    <div class=lease-sec>
      <h4>۵. حساب واریز</h4>
      <div class=grid>
        <label>بانک<input name=payBank></label>
        <label>شماره کارت<input name=payCard inputmode=numeric></label>
        <label>شبا<input name=paySheba></label>
        <label>شماره حساب<input name=payAcct inputmode=numeric></label>
        <label class=w>به نام<input name=payName></label>
      </div>
    </div>
    <div class=act sticky-act>
      <button type=button class=pri id=ok>ذخیره فیلدها</button>
      <button type=button onclick="closeM()">انصراف</button>
    </div>
  </div>`;
    openM();
    m.querySelector('[name=title]').value = init.title;
    const set = (k, v) => { const e = m.querySelector(`[name=${k}]`); if (e) e.value = v == null ? '' : String(v); };
    set('phone', init.phone); set('addr', init.addr);
    set('area', init.area); set('floor', init.floor); set('unitNo', init.unitNo); set('loc', init.loc);
    set('payBank', init.payBank); set('payCard', init.payCard); set('paySheba', init.paySheba); set('payAcct', init.payAcct); set('payName', init.payName);
    m.querySelector('[name=qarzTotal]').value = init.qarzTotal ? money(init.qarzTotal) : '';
    if((c.inst||[]).some(isDepositInst)){
      m.querySelector('[name=qarzTotal]').readOnly=true;
      m.querySelector('#qarzBox').hidden=true;m.querySelector('#addQarz').hidden=true;
      m.querySelector('#qarzBox').before(Object.assign(document.createElement('p'),{textContent:'مبلغ و تاریخ پرداخت از واریزهای پیش‌پرداخت پرونده خوانده می‌شوند.'}));
    }
    m.querySelector('[name=qarzTotal]').oninput = function () { fmtIn(this); };
    ['birth', 'start', 'end', 'handDate'].forEach((k) => {
      const e = m.querySelector(`[name=${k}]`);
      e.value = init[k] ? F(init[k]) : '';
      if(k==='birth'||(k==='handDate'&&!currentLeasePlan(c).paidOn))bindDate(e);else e.disabled=true;
    });
    m.querySelectorAll('input[inputmode=numeric],input[inputmode=decimal],input[inputmode=tel]').forEach((el) => {
      if (typeof bindFaDigits === 'function') bindFaDigits(el);
    });
    qarzRows();
    m.querySelector('#addQarz').onclick = () => {
      syncQarzFromDom();
      init.qarzPays.push({ id: uid(), amt: 0, date: '', bank: '', ref: '' });
      qarzRows();
    };
    m.querySelector('#ok').onclick = async () => {
      syncQarzFromDom();
      const g = (k) => (m.querySelector(`[name=${k}]`)?.value || '').trim();
      const birth = normJ(g('birth'));
      const start = normJ(g('start'));
      const end = normJ(g('end'));
      const handDate = normJ(g('handDate'));
      if (g('birth') && !birth) return toast('تاریخ تولد/ثبت معتبر نیست');
      if (g('start') && !start) return toast('تاریخ شروع معتبر نیست');
      if (g('end') && !end) return toast('تاریخ پایان معتبر نیست');
      if (g('handDate') && !handDate) return toast('تاریخ تسلیم معتبر نیست');
      const qarzPays = (c.inst||[]).some(isDepositInst)?(c.doc?.qarzPays||[]):init.qarzPays.filter((r) => r.amt || r.date || r.bank || r.ref).map((r) => ({
        id: r.id || uid(),
        amt: Number(r.amt) || 0,
        date: r.date || '',
        accountId:r.accountId,bank: r.bank || '',
        ref: r.ref || '',
      }));
      const refs=new Set();
      for(const row of qarzPays){
        const key=refKey(row.ref);if(!key)continue;
        if(refs.has(key)){toast('شماره پیگیری در ردیف‌های ودیعه تکراری است');return}
        if(!assertPayRef(row.ref,{kind:'qarz',contract:c.id}))return;
        refs.add(key);
      }
      const qarzTotal = num(g('qarzTotal')) || sum(qarzPays, (r) => r.amt);
      if(!(c.inst||[]).some(isDepositInst)&&qarzPays.some(x=>!x.amt||!normJ(x.date)))return toast('مبلغ و تاریخ پرداخت قرض‌الحسنه را کامل کنید');
      c.doc = {
        ...(c.doc || {}),
        title: g('title') || 'آقای/خانم',
        birth: birth || '',
        addr: g('addr'),
        phone: N(g('phone')),
        loc: g('loc'),
        area: g('area'),
        floor: g('floor'),
        unitNo: g('unitNo'),
        start: start || '',
        end: end || '',
        handDate: handDate || '',
        qarzTotal,
        qarzPays,
        payDayLabel:c.doc?.payDayLabel||'',
        coolDays: "60",
        qarzRefundCount:c.doc?.qarzRefundCount||"",
        payBank: g('payBank'),
        payCard: N(g('payCard')),
        paySheba: N(g('paySheba')),
        payAcct: N(g('payAcct')),
        payName: g('payName'),
      };
      if (handDate) c.hand = handDate;
      if (c.ed) delete c.ed.c;
      const submit=m.querySelector('#ok');submit.disabled=true;
      try{
        if(!await persistOk('فیلدهای قرارداد ذخیره شد'))return;
        if(m.contains(submit)){closeM();render()}
      }finally{submit.disabled=false}
    };
  }

  window.LESSOR = LESSOR;
  window.isLumpInst = isLumpInst;
  window.groupInstForLease = groupInstForLease;


  window.editLeaseDoc = editLeaseDoc;
})();
