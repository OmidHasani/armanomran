/* Contract dossier UI — exact port of contract-dossier mock, wired to live data */
function cddIcon(k,s=18,w=1.7){
  const P={
    chevR:'m9 6 6 6-6 6',chevL:'m15 6-6 6 6 6',chevD:'m6 9 6 6 6-6',
    pick:'M9 11l3 3L22 4 M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
    plus:'M12 5v14M5 12h14',dots:'M5 12h.01M12 12h.01M19 12h.01',
    check:'m5 12 5 5 9-10',clock:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2',
    file:'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M9 13h6 M9 17h4',
    flag:'M5 21V4h12l-2 4.5L17 13H5',trash:'M4 7h16 M10 11v6m4-6v6 M6 7l1 13h10l1-13 M9 7V4h6v3',
    swap:'M7 4 3 8l4 4 M3 8h14 M17 20l4-4-4-4 M21 16H7',edit:'M4 20h4L19 9l-4-4L4 16z',
    down:'M12 4v11m0 0-4-4m4 4 4-4 M5 20h14',up:'M12 20V9m0 0-4 4m4-4 4 4 M5 4h14',
    bank:'M3 10 12 4l9 6 M5 10v8m4-8v8m6-8v8m4-8v8 M3 20h18',info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5m0-8h.01',
    alert:'M12 9v4m0 4h.01 M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
    receipt:'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',user:'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M15 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
    home:'M4 11 12 4l8 7v9H4z M10 20v-6h4v6',send:'M4 12 20 4l-6 16-3-7z'
  };
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${P[k]||P.clock}"/></svg>`;
}
function cddAmt(n){return `${money(n)}<em>تومان</em>`}
function cddBigAmt(n){return `${money(n)}<small>تومان</small>`}
function cddNormTab(t){
  if(t==='schedule'||t==='movements'||t==='sch')return'sch';
  if(t==='history'||t==='log')return'log';
  if(t==='tx'||t==='side')return'tx';
  if(t==='info'||t==='files'||t==='hand'||t==='handover')return t==='handover'?'hand':t;
  return'sch';
}
function setCddTab(t){V.tab=cddNormTab(t);V.sub='';remember();render()}
function setCddSub(k){const next=k||'';if(next&&V.sub!==next&&typeof pushNav==='function')pushNav();V.sub=next;if(next==='info'||next==='files'||next==='hand')V.tab='sch';remember();render();if(next&&typeof commitNav==='function')commitNav();scrollTo(0,0)}
function cddCloseSub(){if(typeof goBack==='function'){goBack();return}V.sub='';remember();render()}
function cddToggle(key,id){
  const arr=Array.isArray(V[key])?V[key]:[];
  V[key]=arr.includes(id)?arr.filter(x=>x!==id):[...arr,id];
  render();
}
function cddToggleRow(id,ev){
  if(typeof payPickOn==='function'&&payPickOn()){togglePayPick(id,{shift:!!(ev&&ev.shiftKey)});return}
  V.openRow=V.openRow===id?null:id;render();
}
function cddToggleYear(id){cddToggle('openYears',id)}
function cddToggleSettled(id){cddToggle('openSettled',id)}
function cddToggleMore(id){cddToggle('openMore',id)}
function cddToggleInsts(){V.instOpen=!V.instOpen;render()}
function cddToggleGen(){V.genOpen=!V.genOpen;render()}
function cddToggleMv(id){V.openMv=V.openMv===id?null:id;render()}
function cddInstSt(i){
  const rem=balance(i),paid=collected(i);
  if(rem<=0||i.paid)return'settled';
  if(i.date&&diff(i.date)<0)return'overdue';
  if(paid>0)return'partial';
  return'pending';
}
function cddInstName(i){
  if(isDepositInst(i))return i.title||'پیش‌پرداخت';
  if(isCashInst(i))return i.title||'الباقی نقدی';
  return i.title||'قسط';
}
function cddFocusItem(c){
  const open=[...(c.inst||[])].filter(i=>balance(i)>0).sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
  return open.find(i=>cddInstSt(i)==='overdue')||open[0]||null;
}
function cddPayFocus(cid,id){
  if(id){payEditor(id);return}
  const c=S.contracts.find(x=>x.id==cid);if(!c)return;
  const f=cddFocusItem(c);
  if(f)payEditor(f.id);else toast('همه‌ی موارد تسویه شده است');
}
function cddYearRem(c,yearKey,mode){
  const rows=(c.inst||[]).filter(i=>isYearInst(i)&&instYearOf(c,i)===String(yearKey));
  if(mode==='year'||mode==='annual')return sum(rows,balance);
  const keys=scheduleYears(c).map(String);
  const idx=keys.indexOf(String(yearKey));
  const from=keys.slice(idx<0?0:idx);
  const instRem=sum((c.inst||[]).filter(i=>isYearInst(i)&&from.includes(instYearOf(c,i))),balance);
  const cashRem=sum((c.inst||[]).filter(isCashInst),balance);
  return instRem+cashRem;
}
function cddEnsureOpen(c){
  if(V._cddInit===c.id)return;
  V._cddInit=c.id;
  const realigned=stampInstYears(c);
  V.openYears=[];
  V.openSettled=[];
  V.openMore=[];
  V.openRow=null;
  V.openMv=null;
  V.openPromise=null;
  V.instOpen=false;
  V.genOpen=false;
  if(INST_FOCUS_ID||INST_EDIT){
    V.openRow=INST_EDIT||INST_FOCUS_ID;
    const pair=gi(V.openRow);
    if(pair&&isYearInst(pair[1])){
      const y=instYearOf(c,pair[1]);
      if(y){V.openYears=[String(y)];V.instOpen=true}
    }else if(pair&&(isDepositInst(pair[1])||isCashInst(pair[1]))){
      /* keep row open on deposit/cash without opening years */
    }
  }
  // سال‌بندی قدیمیِ شمارشی را بی‌سروصدا با سال تقویمی هم‌تراز و ذخیره کن.
  if(realigned&&typeof canSaveData==='function'&&canSaveData()&&typeof save==='function')save();
}
function cddClock(t){
  try{return typeof eventClock==='function'?eventClock(t):String(t||'').trim()}catch(_){return String(t||'').trim()}
}
function cddWhen(date,time){
  const d=date?F(date):'';
  const h=time?F(cddClock(time)):'';
  if(d&&h)return `در تاریخ ${d} ساعت ${h}`;
  if(d)return `در تاریخ ${d}`;
  if(h)return `ساعت ${h}`;
  return 'بدون تاریخ';
}
function cddAccount(id){
  return id?(S.cfg.accounts||[]).find(a=>a.id===id)||null:null;
}
function cddActorName(...names){
  if(typeof eventActor==='function')return eventActor(...names)||'';
  for(const v of names){const s=String(v||'').trim();if(s&&s!=='—'&&s!=='-')return s}
  return '';
}
function cddAccountLines(accountId){
  const a=cddAccount(accountId);
  if(!a)return {title:'',sub:''};
  const title=[a.bank,a.holder].filter(Boolean).join(' — ')||'حساب بانکی';
  const sub=[
    a.number?('شماره حساب '+F(a.number)):'',
    a.iban?('شبا '+F(a.iban)):'',
    a.card?('کارت '+F(a.card)):''
  ].filter(Boolean).join(' · ');
  return {title,sub};
}
function cddPayFacts(c,p){return cddWhen(p.date,p.time)}
function cddFactCard(c,{amt,date,time,ref,by,accountId,checkHtml='',extra='',editedBy='',editedAt='',editedTime='',editHtml=''}={}){
  const accId=accountId||c.accountId||proj(c.proj)?.accountId||'';
  const acc=cddAccountLines(accId);
  const who=by||'نامشخص';
  const track=ref?F(ref):'ثبت نشده';
  const bank=acc.title||'ثبت نشده';
  const bankSub=acc.sub||'';
  const editor=editedBy?cddActorName(editedBy):'';
  return `<div class="rc cdd-rc">
    <div class="cdd-rc-main">
      <div class="cdd-rc-line"><span>ثبت‌شده توسط</span><b>${esc(who)}</b></div>
      ${editor?`<div class="cdd-rc-line"><span>ویرایش‌شده توسط</span><b>${esc(editor)}</b>${editedAt||editedTime?`<small class="num">${esc(cddWhen(editedAt,editedTime))}</small>`:''}</div>`:''}
      <div class="cdd-rc-line"><span>شماره پیگیری</span><b class="num">${esc(track)}</b></div>
      ${extra?`<div class="cdd-rc-line"><span>پوشش واریز</span><b>${esc(extra)}</b></div>`:''}
      <div class="cdd-rc-line"><span>حساب واریز</span><b>${esc(bank)}</b>${bankSub?`<small class="num">${esc(bankSub)}</small>`:''}</div>
      <small class="cdd-when num">${esc(cddWhen(date,time))}${checkHtml||''}</small>
    </div>
    <div class="cdd-rc-side">
      <b class="num cdd-rc-amt">${money(amt||0)}</b>
      ${editHtml||''}
    </div>
  </div>`;
}
function cddReceiptEditBtn(c,i,p){
  if(!canAct('pay_edit')||!p)return '';
  if(p.reservePayId)return '';
  if(p.batch)return `<button type="button" class="btn sm hov" onclick="event.stopPropagation();batchPayEditor('${c.id}',{batch:'${p.batch}'})">${cddIcon('edit',14,1.8)}ویرایش</button>`;
  return `<button type="button" class="btn sm hov" onclick="event.stopPropagation();receiptEditor('${i.id}','${p.id}')">${cddIcon('edit',14,1.8)}ویرایش</button>`;
}
function cddOpenPayEdit(cid,instId){
  const c=S.contracts.find(x=>x.id===cid);if(!c)return;
  const i=(c.inst||[]).find(x=>x.id===instId);if(!i)return;
  if(!canAct('pay_edit'))return toast('اجازه ویرایش واریز را ندارید');
  const list=receipts(c,i);
  if(!list.length){if(canAct('pay_add')||canAct('pay_edit'))payEditor(i.id);return}
  if(list.length===1){
    const p=list[0];
    if(p.batch)return batchPayEditor(c.id,{batch:p.batch});
    if(p.reservePayId)return payEditor(i.id);
    return receiptEditor(i.id,p.id);
  }
  const batches=[...new Set(list.map(p=>p.batch).filter(Boolean))];
  const own=list.filter(p=>!p.batch&&!p.reservePayId);
  if(batches.length===1&&!own.length)return batchPayEditor(c.id,{batch:batches[0]});
  payEditor(i.id);
}
function cddInstRow(c,i,top,opts={}){
  if(INST_EDIT===i.id)return installmentEditForm(c,i);
  const s=cddInstSt(i),paid=collected(i),rem=balance(i);
  const picking=typeof payPickOn==='function'&&payPickOn(c.id);
  const on=!picking&&V.openRow===i.id;
  const focus=cddFocusItem(c);
  const act=rem>0&&(s==='overdue'||s==='partial'||(focus&&focus.id===i.id));
  const tag=s==='overdue'?' · <span class="tg bad">معوق</span>':s==='partial'?' · <span class="tg warn">پرداخت بخشی</span>':'';
  const kind=isDepositInst(i)?'dep':isCashInst(i)?'cash':'';
  const seriesChip=opts.showSeries&&i.series&&typeof seriesLabelOf==='function'
    ?`<span class="ser-chip">${esc(seriesLabelOf(c,i))}</span>`:'';
  const dueLine=`${i.date?'سررسید '+F(i.date):'بدون سررسید'}${seriesChip?` · ${seriesChip}`:''}${tag}`;
  const noEl=kind
    ?`<span class="no ${s}">${s==='settled'?cddIcon('check',15,2.2):cddIcon(kind==='dep'?'bank':'file',15)}</span>`
    :`<span class="no ${s}">${s==='settled'?cddIcon('check',15,2.2):esc(F(instSeqNo(i.title)||'·'))}</span>`;
  let det='';
  if(on){
    const list=receipts(c,i);
    const pays=list.length
      ?`<div class="rcs">${list.map(p=>cddFactCard(c,{
          amt:p.amt,date:p.date,time:p.time,
          ref:receiptReference(c,p)||p.ref,
          by:cddActorName(p.by,p.recordedBy),
          accountId:p.accountId,
          checkHtml:checkHints([p]),
          extra:p.batch&&typeof batchPayLabel==='function'?batchPayLabel(c,p):'',
          editedBy:p.editedBy,editedAt:p.editedAt,editedTime:p.editedTime,
          editHtml:cddReceiptEditBtn(c,i,p)
        })).join('')}</div>`
      :'<p class="fd">هنوز واریزی برای این مورد ثبت نشده است.</p>';
    const canPay=canAct('pay_edit')||(canAct('pay_add')&&rem>0);
    const payB=canPay?`<button type="button" class="btn sm pri" onclick="event.stopPropagation();payEditor('${i.id}')">${cddIcon('plus',14,2)}${paid&&canAct('pay_edit')?'مدیریت واریزها':'ثبت واریز'}</button>`:'';
    const batchPays=[...new Set(list.map(p=>p.batch).filter(Boolean))];
    const batchB=batchPays.length&&canAct('pay_edit')?batchPays.map(batch=>`<button type="button" class="btn sm" onclick="event.stopPropagation();batchPayEditor('${c.id}',{batch:'${batch}'})">ویرایش واریز یکجا</button>`).join(''):'';
    const editB=canAct('cont_edit')?`<button type="button" class="btn sm" onclick="event.stopPropagation();startInstEdit('${i.id}')">ویرایش</button>`:'';
    const refB=canRefer()&&rem?`<button type="button" class="btn sm" onclick="event.stopPropagation();referInst('${c.id}','${i.id}')">ارجاع</button>`:'';
    const delB=canRemoveSchedule()?`<button type="button" class="btn sm ghost-d" onclick="event.stopPropagation();delI('${i.id}')">حذف</button>`:'';
    const rcB=list.length?`<button type="button" class="btn sm" onclick="event.stopPropagation();openRc('${c.id}','${i.id}')">رسید واریزها</button>`:'';
    det=`<div class="ir-d on">${pays}<div class="acts">${payB}${batchB}${editB}${!kind?refB:''}${delB?`<span class="sp"></span>${delB}`:''}${rcB}</div></div>`;
  }
  const picked=picking&&payPickIds().includes(i.id);
  const canPick=picking&&(typeof principalLeft==='function'?principalLeft(i):balance(i))>0;
  const showPay=!picking&&rem&&!on&&canAct('pay_add');
  const showEdit=!picking&&!on&&!rem&&(paid>0||recorded(i)>0)&&canAct('pay_edit');
  const batchHint=typeof installmentBatchSummary==='function'?installmentBatchSummary(c,i):'';
  if(picking)det='';
  const lead=picking
    ?`<span class="ir-lead"><span class="pick ${canPick?'':'off'}" aria-hidden="true">${picked?cddIcon('check',14,2.4):''}</span>${noEl}</span>`
    :noEl;
  const rowAct=picking?'':showPay?`<button type="button" class="btn sm ${act?'':'hov'}" onclick="event.stopPropagation();payEditor('${i.id}')">ثبت واریز</button>`:showEdit?`<button type="button" class="btn sm hov" onclick="event.stopPropagation();cddOpenPayEdit('${c.id}','${i.id}')">${cddIcon('edit',14,1.8)}ویرایش</button>`:`<span class="ch">${cddIcon(on?'chevD':'chevL',16,1.8)}</span>`;
  return `<div class="ir ${s==='settled'?'done':''} ${top?'top':''} ${opts.sameDay?'in-day':''} ${on?'sel-open':''} ${picked?'picked':''} ${picking?'picking':''} ${picking&&!canPick?'unpickable':''}" data-inst-id="${i.id}" role="${picking?'checkbox':'button'}" tabindex="0" aria-expanded="${picking?undefined:on}" ${picking?`aria-checked="${picked}" aria-disabled="${!canPick}" aria-label="${esc(cddInstName(i))}${picked?'، انتخاب شده':'، انتخاب نشده'}"`:''} onclick="cddToggleRow('${i.id}',event)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();cddToggleRow('${i.id}',event)}">
    ${lead}
    <div class="ir-tx"><b>${esc(cddInstName(i))}</b><small class="num">${dueLine}${batchHint?` · ${esc(batchHint)}`:''}</small></div>
    <div class="ir-am num"><b>${cddAmt(i.amt)}</b>${paid&&rem?`<small>پرداخت‌شده ${money(paid)}</small>`:paid&&!rem?`<span class="bd settled">تسویه کامل</span>`:''}</div>
    <div class="ir-ac">${rowAct}</div>
  </div>${det}`;
}
function cddMvRow(c,m,kind){
  const id=m.id,on=V.openMv===id;
  const side=kind==='side';
  const out=!side&&m.type==='out';
  const title=side?sideCostKindLabel(m.kind):(out?'پرداخت عمومی':'واریز عمومی');
  const ic=side?'receipt':(out?'up':'down');
  const tone=side?'cost':(out?'out':'');
  const canEdit=canAct('pay_edit');
  const editCall=side?`addSideCost('${c.id}','${id}')`:`addMovement('${c.id}','${id}')`;
  const det=on?`<div class="ir-d on"><div class="rcs">${cddFactCard(c,{
      amt:m.amt,date:m.date,time:m.time,ref:m.ref,
      by:cddActorName(m.by),accountId:m.accountId,
      editedBy:m.editedBy,editedAt:m.editedAt,editedTime:m.editedTime,
      editHtml:canEdit?`<button type="button" class="btn sm hov" onclick="event.stopPropagation();${editCall}">${cddIcon('edit',14,1.8)}ویرایش</button>`:''
    })}</div>
    <div class="acts">${canEdit?`<button type="button" class="btn sm" onclick="event.stopPropagation();${editCall}">${cddIcon('edit',14,1.8)}ویرایش</button>`:''}<span class="sp"></span></div></div>`:'';
  return `<div class="mv-row ${on?'sel-open':''}"><button type="button" class="mv ${on?'sel-open':''}" aria-expanded="${on}" onclick="cddToggleMv('${id}')"><span class="mv-ic ${tone}">${cddIcon(ic,17,1.8)}</span>
    <div class="mv-tx"><b>${esc(title)}</b><small class="cdd-when num">${esc(cddWhen(m.date,m.time))}</small></div>
    <div class="mv-am num"><b>${cddAmt(m.amt)}</b></div><span class="mv-ch">${cddIcon(on?'chevD':'chevL',16,1.8)}</span></button>${canEdit&&!on?`<button type="button" class="btn sm hov mv-edit" onclick="event.stopPropagation();${editCall}">${cddIcon('edit',14,1.8)}ویرایش</button>`:''}${det}</div>`;
}
function cddDayGroups(rows){
  const sorted=[...rows].sort((a,b)=>
    String(a.date||'').localeCompare(String(b.date||''))||
    (Number(b.amt)||0)-(Number(a.amt)||0)||
    String(a.title||'').localeCompare(String(b.title||''),'fa')||
    String(a.id||'').localeCompare(String(b.id||'')));
  const groups=[];
  for(const row of sorted){
    const date=normJ(row.date)||'';
    const g=groups.at(-1);
    if(g&&g.date===date)g.rows.push(row);
    else groups.push({date,rows:[row]});
  }
  return groups;
}
function cddDayClusterHtml(c,g,showSeries){
  if(g.rows.length<2||!g.date){
    return g.rows.map(i=>cddInstRow(c,i,false,{showSeries})).join('');
  }
  const od=g.rows.some(i=>cddInstSt(i)==='overdue');
  const openSame=g.rows.filter(i=>balance(i)>0);
  const picking=typeof payPickOn==='function'&&payPickOn(c.id);
  const payableSame=openSame.filter(i=>(typeof principalLeft==='function'?principalLeft(i):balance(i))>0);
  const allPicked=picking&&payableSame.length>1&&payableSame.every(i=>payPickIds().includes(i.id));
  const together=!canAct('pay_add')||payableSame.length<2?'':picking
    ?`<div class="dayg-pay noprint"><button type="button" class="btn sm" onclick="event.stopPropagation();pickSameDay('${c.id}','${g.date}')">${allPicked?'برداشتن انتخاب این روز':'انتخاب اقساط این روز'}</button></div>`
    :`<div class="dayg-pay noprint"><button type="button" class="btn sm" onclick="event.stopPropagation();paySameDayBatch('${c.id}','${g.date}')">واریز یکجا هم‌روز</button></div>`;
  return `<div class="dayg${od?' bad':''}" data-due="${esc(g.date)}" aria-label="اقساط هم‌روز ${esc(F(g.date))}">
    <aside class="dayg-mark" aria-hidden="true">
      <span class="dayg-brace"></span>
      <span class="dayg-badge">هم‌روز</span>
    </aside>
    <div class="dayg-list">${g.rows.map(i=>cddInstRow(c,i,false,{sameDay:true,showSeries})).join('')}${together}</div>
  </div>`;
}
function cddRenderRows(c,rows){
  const showSeries=typeof hasMultipleSeries==='function'&&hasMultipleSeries(c);
  return cddDayGroups(rows).map(g=>cddDayClusterHtml(c,g,showSeries)).join('');
}
function cddInstListHtml(c,listId,rows){
  const done=rows.filter(i=>balance(i)<=0),pend=rows.filter(i=>balance(i)>0);
  const allDone=pend.length===0&&rows.length>0,showS=(V.openSettled||[]).includes(listId);
  if(allDone)return cddRenderRows(c,rows);
  let html='';
  if(done.length)html+=`<button type="button" class="stg ${showS?'on':''}" onclick="cddToggleSettled('${listId}')">${cddIcon('chevL',14,2)}${showS?'پنهان کردن':'نمایش'} ${F(done.length)} قسط تسویه‌شده</button>`+(showS?cddRenderRows(c,done):'');
  const lim=(V.openMore||[]).includes(listId)||pend.length<=8?pend:pend.slice(0,6);
  // Keep same-day siblings visible together when truncating.
  let visible=lim;
  if(lim.length&&lim.length<pend.length){
    const last=normJ(lim.at(-1).date)||'';
    visible=pend.filter((i,idx)=>idx<lim.length||(last&&normJ(i.date)===last));
  }
  html+=cddRenderRows(c,visible)||(rows.length?'':'<p class="empty-r">قسطی برای این بخش ثبت نشده است.</p>');
  if(pend.length>visible.length)html+=`<button type="button" class="stg" onclick="cddToggleMore('${listId}')">${cddIcon('chevD',14,2)}نمایش ${F(pend.length-visible.length)} قسط دیگر</button>`;
  else if(pend.length>8)html+=`<button type="button" class="stg on" onclick="cddToggleMore('${listId}')">${cddIcon('chevD',14,2)}نمایش کمتر</button>`;
  return html;
}
function cddYearHtml(c,yearKey,rows,mode){
  const id=String(yearKey),done=rows.filter(i=>balance(i)<=0);
  const rem=cddYearRem(c,id,mode),on=(V.openYears||[]).includes(id);
  const od=rows.some(i=>cddInstSt(i)==='overdue');
  const p=instYearParts(c,id);
  const dayParallel=cddDayGroups(rows).filter(g=>g.date&&g.rows.length>1).length;
  const seriesIds=[...new Set(rows.map(i=>i.series).filter(Boolean))];
  const range=p.from?`${F(p.from)} تا ${F(p.to)}`:'بدون قسط';
  const extra=[
    seriesIds.length>1?`${F(seriesIds.length)} دوره`:'',
    dayParallel?`${F(dayParallel)} روز چندقسطی`:'',
  ].filter(Boolean).join(' · ');
  const body=cddInstListHtml(c,id,rows)||'<p class="empty-r">قسطی برای این سال ثبت نشده است.</p>';
  const canEdit=canAct('cont_edit');
  const canDel=canRemoveSchedule();
  const yearMenu=canEdit||canDel?`<details class="more-wrap"><summary class="btn xs yr-k" aria-label="عملیات سال">${cddIcon('dots',18,2.2)}</summary><div class="pop" role="menu">
    ${canEdit?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;addI('${c.id}','${id}')">${cddIcon('plus',16)}افزودن قسط در این سال</button>
    <button type="button" role="menuitem" onclick="this.closest('details').open=false;editYear('${c.id}','${id}')">${cddIcon('edit',16)}ویرایش سال</button>`:''}
    ${canDel?`${canEdit?'<hr>':''}
    <button type="button" role="menuitem" class="x" onclick="this.closest('details').open=false;deleteYear('${c.id}','${id}')">${cddIcon('trash',16)}حذف اقساط این سال</button>`:''}
  </div></details>`:`<span></span>`;
  return `<div class="yr ${on?'on':''}" id="cdd-y-${id}">
    <div class="yr-h" role="button" tabindex="0" aria-expanded="${on}" onclick="if(!event.target.closest('details'))cddToggleYear('${id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();cddToggleYear('${id}')}">
      <span class="cv">${cddIcon('chevL',16,1.8)}</span>
      <span class="yr-tx"><b>${esc(p.title)}</b>${od?' <span class="tg bad" style="margin-inline-start:6px;font-size:12px">· معوق</span>':''}<small class="num">${F(done.length)} از ${F(rows.length)} تسویه${extra?` · ${extra}`:''} · ${range}</small></span>
      <span class="yr-m num">${rem?`<b>${cddAmt(rem)}</b><small>${mode==='year'||mode==='annual'?'مانده سال':'مانده کلی'}</small>`:`<b style="color:var(--acc)">تسویه شد</b><small>&nbsp;</small>`}</span>
      ${yearMenu}
    </div>
    <div class="yr-body">${body}</div></div>`;
}
function cddFocusHtml(c){
  const f=cddFocusItem(c);
  if(!f)return `<div class="focus ok"><span class="fc-ic">${cddIcon('check',19,2)}</span><div class="fc-tx"><b>همه‌ی اقساط تسویه شده است</b><small>مانده‌ای برای پرداخت وجود ندارد.</small></div></div>`;
  const od=cddInstSt(f)==='overdue';
  const pay=canAct('pay_add');
  return `<div class="focus ${od?'bad':''}"><span class="fc-ic">${cddIcon(od?'alert':'clock',19,1.8)}</span>
    <div class="fc-tx"><b>${od?`${esc(cddInstName(f))} معوق است`:`قسط بعدی: ${esc(cddInstName(f))}`}</b><small class="num">${f.date?'سررسید '+F(f.date)+' · ':''}مانده ${money(balance(f))} تومان</small></div>
    ${pay?`<button type="button" class="btn sm pri" onclick="payEditor('${f.id}')">${cddIcon('plus',14,2)}ثبت واریز</button>`:''}</div>`;
}
function cddScheduleHtml(c){
  stampInstYears(c);
  const sorted=[...(c.inst||[])].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.title||'').localeCompare(String(b.title||''),'fa'));
  const deposits=sorted.filter(isDepositInst);
  const lumps=sorted.filter(isCashInst);
  const regs=sorted.filter(isYearInst);
  const early=regs.filter(i=>instYearOf(c,i)==='early');
  const groups=new Map();
  for(const i of regs){
    const year=instYearOf(c,i);
    if(!year||year==='early')continue;
    if(!groups.has(year))groups.set(year,[]);
    groups.get(year).push(i);
  }
  const ordered=[...groups.entries()].sort((a,b)=>+a[0]-+b[0]);
  const years=ordered.map(([y,rows])=>({y,rows}));
  const ins=regs.filter(i=>instYearOf(c,i)!=='early');
  const done=ins.filter(i=>balance(i)<=0).length,left=ins.length-done;
  const rem=sum(ins,balance),tot=ins.length?done/ins.length*100:0;
  const gen=c.movements||[];
  const gi=gen.filter(g=>g.type==='in').reduce((a,g)=>a+(paymentSettlement.settled(g)?g.amt:0),0);
  const go=gen.filter(g=>g.type==='out').reduce((a,g)=>a+g.amt,0);
  const odI=ins.some(i=>cddInstSt(i)==='overdue');
  const mode=autoModeOf(c);
  const remMode=mode==='year'?'annual':'total';
  const canEdit=canAct('cont_edit');
  const canDel=canRemoveSchedule();
  const canPay=canAct('pay_add');
  const canPromise=typeof canManagePayPromise==='function'?canManagePayPromise():(canEdit||canPay);
  const openPromises=(c.payPromises||[]).filter(p=>typeof isPayPromiseCollected==='function'&&!isPayPromiseCollected(c,p)).length;
  const hasSeries=typeof orderedSeriesIds==='function'&&orderedSeriesIds(c).length>0;
  const hasYearInsts=(c.inst||[]).some(isScheduleYearRow);
  const hasUnpaid=(c.inst||[]).some(i=>!i.paid&&!recorded(i));
  const depPromises=typeof payPromiseRowsHtml==='function'?payPromiseRowsHtml(c,'deposit'):'';
  const instPromises=typeof payPromiseRowsHtml==='function'?payPromiseRowsHtml(c,'installment'):'';
  const cashPromises=typeof payPromiseRowsHtml==='function'?payPromiseRowsHtml(c,'cash'):'';
  const genPromises=typeof payPromiseRowsHtml==='function'?payPromiseRowsHtml(c,'general'):'';
  const depBlock=deposits.length||depPromises
    ?`<div class="sec-t first"><span>پیش‌پرداخت</span></div>${deposits.map(i=>cddInstRow(c,i,true)).join('')}${depPromises}`
    :canEdit?`<div class="sec-t first"><span>پیش‌پرداخت</span></div><div class="add-r"><button type="button" class="btn sm" onclick="addDeposit('${c.id}')">${cddIcon('plus',14,2)}افزودن پیش‌پرداخت</button></div>`
    :'';
  const earlyBlock=early.length?`<div class="sec-t"><span>قبل از شروع اقساط</span></div>${early.map(i=>cddInstRow(c,i)).join('')}`:'';
  const cashBlock=lumps.length||cashPromises
    ?`<div class="sec-t"><span>الباقی نقدی</span></div>${lumps.map(i=>cddInstRow(c,i,true)).join('')}${cashPromises}`
    :'';
  const genSorted=[...gen].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  const genRows=genSorted.length?genSorted.map(m=>cddMvRow(c,m,'gen')).join(''):'<p class="empty-r">تراکنشی ثبت نشده است.</p>';
  const genNet=gi-go;
  if(typeof payPickReset==='function')payPickReset(c.id);
  const picking=typeof payPickOn==='function'&&payPickOn(c.id);
  const tableMenu=`<details class="more-wrap"><summary class="btn icon" aria-label="عملیات جدول">${cddIcon('dots',20,2.4)}</summary><div class="pop" role="menu">
    ${canPay?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;${picking?'stopPayPick()':`startPayPick('${c.id}')`}">${cddIcon(picking?'check':'pick',16)}${picking?'خروج از انتخاب چند قسط':'انتخاب چند قسط هم‌زمان'}</button><hr>`:''}
    ${canPay?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;V.genOpen=true;addMovement('${c.id}')">${cddIcon('plus',16)}واریز / پرداخت عمومی</button>`:''}
    ${canPromise?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;addPayPromise('${c.id}')">${cddIcon('plus',16)}وعده پرداخت</button>`:''}
    ${canEdit?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;addYearPlan('${c.id}')">${cddIcon('plus',16)}سال جدید</button>
    <button type="button" role="menuitem" onclick="this.closest('details').open=false;addPeriod('${c.id}')">${cddIcon('plus',16)}دوره چندماهه</button>
    <button type="button" role="menuitem" onclick="this.closest('details').open=false;addDeposit('${c.id}')">${cddIcon('plus',16)}پیش‌پرداخت</button>
    <button type="button" role="menuitem" onclick="this.closest('details').open=false;addCashRemainder('${c.id}')">${cddIcon('plus',16)}الباقی نقدی</button>
    <hr>
    <button type="button" role="menuitem" onclick="this.closest('details').open=false;setAutoMode('${c.id}','${mode==='year'?'all':'year'}')">${cddIcon('swap',16)}${remMode==='annual'?'نمایش «مانده کلی»':'نمایش «مانده سالانه»'}</button>`:''}
    ${canDel&&(hasSeries||hasYearInsts||hasUnpaid)?`<hr>
    ${hasSeries?`<button type="button" role="menuitem" class="x" onclick="this.closest('details').open=false;deletePeriodPrompt('${c.id}')">${cddIcon('trash',16)}حذف دوره</button>`:''}
    ${hasYearInsts?`<button type="button" role="menuitem" class="x" onclick="this.closest('details').open=false;deleteAllInstallments('${c.id}')">${cddIcon('trash',16)}حذف کل اقساط</button>`:''}
    ${hasUnpaid?`<button type="button" role="menuitem" class="x" onclick="this.closest('details').open=false;deleteUnpaidSchedule('${c.id}')">${cddIcon('trash',16)}حذف مبالغ بدون واریز</button>`:''}`:''}
    <button type="button" role="menuitem" onclick="this.closest('details').open=false;openDoc('${c.id}','sched')">${cddIcon('receipt',16)}چاپ جدول اقساط</button>
  </div></details>`;
  return `${cddFocusHtml(c)}<section class="card${picking?' pick-on':''}">
    <div class="sch-h"><h2>جدول پرداخت${picking?' <small>انتخاب چند قسط</small>':''}</h2><div class="tools">${tableMenu}</div></div>
    ${typeof payPickHtml==='function'?payPickHtml(c):''}
    ${depBlock}
    ${earlyBlock}
    <div class="sec-t"><span>اقساط ماهانه</span></div>
    ${instPromises}
    <button type="button" class="ins-t ${V.instOpen?'on':''}" aria-expanded="${!!V.instOpen}" onclick="cddToggleInsts()">
      <span class="ins-ic">${cddIcon('clock',17,1.8)}</span>
      <span><b>جدول اقساط${odI?' <span class="tg bad" style="font-size:12px">· معوق</span>':''}</b><small class="num">${F(years.length)} سال · ${F(ins.length)} قسط · ${F(left)} باقی‌مانده${openPromises?` · ${F(openPromises)} وعده باز`:''}</small><span class="ins-bar" style="display:block"><i style="width:${tot}%"></i></span></span>
      <span class="ins-m num"><b>${cddAmt(rem)}</b><small>مانده اقساط</small></span>
      <span class="cv">${cddIcon('chevL',16,1.8)}</span>
    </button>
    ${V.instOpen?`<div class="ins-body">${years.map(({y,rows})=>cddYearHtml(c,y,rows,mode)).join('')||'<p class="empty-r">قسطی ثبت نشده است.</p>'}</div>`:''}
    ${cashBlock}
    <div class="sec-t"><span>واریز و پرداخت عمومی</span></div>
    ${genPromises}
    <button type="button" class="ins-t ${V.genOpen?'on':''}" aria-expanded="${!!V.genOpen}" onclick="cddToggleGen()">
      <span class="ins-ic">${cddIcon('swap',17,1.8)}</span>
      <span><b>واریزهای عمومی</b><small class="num">وصولی ${money(gi)} · پرداختی ${money(go)}${gen.length?` · ${F(gen.length)} مورد`:''}</small></span>
      <span class="ins-m num"><b>${cddAmt(Math.abs(genNet))}</b><small>${genNet>=0?'خالص وصولی':'خالص پرداختی'}</small></span>
      <span class="cv">${cddIcon('chevL',16,1.8)}</span>
    </button>
    ${V.genOpen?`<div class="ins-body">${genRows}${canPay?`<div class="add-r"><button type="button" class="btn sm" onclick="addMovement('${c.id}')">${cddIcon('plus',14,2)}ثبت واریز / پرداخت عمومی</button></div>`:''}</div>`:''}
  </section>`;
}
function cddTxHtml(c){
  const side=c.sideCosts||[];
  const sc=side.reduce((a,x)=>a+(paymentSettlement.settled(x)?x.amt:x.amt||0),0);
  const canPay=canAct('pay_add');
  const rows=[...side].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).map(m=>cddMvRow(c,m,'side')).join('');
  return `<section class="card">
    <div class="sch-h"><h2>هزینه‌های جانبی<small class="num">جمع ${money(sc)} تومان</small></h2>${canPay?`<button type="button" class="btn sm" onclick="addSideCost('${c.id}')">${cddIcon('plus',14,2)}ثبت هزینه جانبی</button>`:''}</div>
    <p class="fd" style="padding:0 24px 14px">این مبالغ جدا از قیمت قرارداد ثبت می‌شوند و روی مانده‌ی واحد اثر ندارند.</p>
    ${rows||'<p class="empty-r" style="border-top:1px solid var(--line2);padding-top:18px">هزینه‌ای ثبت نشده است.</p>'}
  </section>`;
}
function cddLogHtml(c){
  if(typeof ensureContractAudit==='function')ensureContractAudit(c.id);
  const auditRows=typeof CONTRACT_AUDIT!=='undefined'?CONTRACT_AUDIT[c.id]:null;
  const fromAudit=typeof auditEvents==='function'?auditEvents(auditRows?.rows):[];
  const events=[];
  // ثبت قرارداد همیشه یکی از رویدادهای تاریخچه است (حتی قبل از آمدن سوابق سرور).
  if(!fromAudit.some(e=>e.k==='create')){
    events.push({k:'create',t:'ثبت قرارداد'+(c.no?' '+c.no:''),d:c.date,h:'',by:c.by||c.openedBy||'—'});
  }
  for(const e of fromAudit)events.push(e);
  if(!fromAudit.length){
    for(const t of c.transfers||[])events.push({k:'swap',t:'انتقال قرارداد',d:t.date,h:'',by:t.by||'—',detail:t.fromName+' ← '+t.toName});
    for(const i of c.inst||[])for(const p of receipts(c,i)){
      events.push({k:'pay',t:`${cddInstName(i)} — ${money(p.amt)} تومان`,d:p.date,h:'',by:p.by||p.name||'—'});
    }
    for(const m of c.movements||[]){
      events.push({k:m.type==='out'?'cost':'pay',t:(m.type==='out'?'پرداخت عمومی ':'واریز عمومی ')+money(m.amt)+' تومان'+(m.note?' — '+m.note:''),d:m.date,h:'',by:m.by||'—'});
    }
    for(const s of c.sideCosts||[]){
      events.push({k:'cost',t:'هزینه جانبی — '+sideCostKindLabel(s.kind),d:s.date,h:'',by:s.by||'—'});
    }
    for(const p of c.payPromises||[]){
      const collected=typeof isPayPromiseCollected==='function'&&isPayPromiseCollected(c,p);
      events.push({k:collected?'pay':'warn',t:'وعده پرداخت '+money(p.amt)+' تومان · '+(typeof payPromiseSectionLabel==='function'?payPromiseSectionLabel(p.section):'')+(collected?' · وصول شده':' · پرداخت نشده'),d:p.date,h:'',by:p.by||'—'});
    }
  }
  events.sort((a,b)=>{
    const dd=String(b.d||'').localeCompare(String(a.d||''));
    if(dd)return dd;
    return String(b.h||'').localeCompare(String(a.h||''));
  });
  const ico={create:'flag',pay:'check',cost:'receipt',warn:'alert',bad:'alert',doc:'file',swap:'swap'};
  const body=events.length
    ?events.map(e=>`<article class="ev ${e.k}"><span class="ev-ic" aria-hidden="true">${cddIcon(ico[e.k]||'clock',17,1.7)}</span><div class="ev-in"><header class="ev-h"><b>${esc(e.t)}</b><time class="num">${F(e.d||'—')}${e.h?' · '+esc(e.h):''}</time></header><div class="ev-by">${esc(e.by||'—')}${e.detail?' · '+esc(e.detail):''}</div></div></article>`).join('')
    :`<article class="ev"><span class="ev-ic" aria-hidden="true">${cddIcon('clock',17)}</span><div class="ev-in"><header class="ev-h"><b>هنوز رویدادی ثبت نشده است</b></header></div></article>`;
  const more=!auditRows||auditRows.loading||!auditRows.ready
    ?`<p class="fd" style="padding:8px 4px 0">در حال بارگذاری سوابق…</p>`
    :auditRows.error
      ?`<p class="fd" style="padding:8px 4px 0">${esc(auditRows.error)}</p>`
      :(!auditRows.done?`<div class="tl-foot noprint"><button type="button" class="btn sm" onclick="loadMoreContractAudit('${c.id}')">رویدادهای قدیمی‌تر</button></div>`:'');
  return `<div class="card tl">${body}${more}</div>`;
}
function cddSubHtml(c,k){
  const cu=cust(c.cust),pr=proj(c.proj),u=unitOf(c.proj,c.unit);
  const owners=ownerList(c);
  const share=owners.find(o=>o.customer===c.cust)?.share??owners[0]?.share??6000;
  const account=[c.doc?.payBank,c.doc?.payName,c.doc?.payAcct].filter(Boolean).join(' — ')||'تعیین نشده';
  const titles={info:'مشخصات قرارداد',files:'پیوست‌ها',hand:'تسهیلات و تحویل'};
  let body='';
  if(k==='info'){
    const miss=[
      c.type==='lease'&&typeof leaseMissing==='function'?leaseMissing(c):[],
      c.type==='invest'&&typeof investMissing==='function'?investMissing(c):[]
    ].flat();
    body=`<div class="card fp-hero"><div><b>${esc(cu.name||'—')}${cu.nick?` <span>(${esc(cu.nick)})</span>`:''}</b><a href="tel:${N(cu.phone||'')}" class="num" dir="ltr">${esc(F(cu.phone||'—'))}</a></div><span class="grow"></span>${cu.id&&can('cust')?`<button type="button" class="btn" onclick="go('cv','${cu.id}')">پرونده مشتری</button>`:''}</div>
    ${miss.length?`<p class="fd" style="margin-bottom:14px;color:var(--warn)">برای چاپ رسمی هنوز کامل نیست: ${esc(miss.join('، '))}</p>`:''}
    <div class="fp-grid">
      <section class="card fp-card"><h3>اطلاعات خریدار</h3><dl class="dl"><div><dt>کد ملی</dt><dd class="num">${esc(F(cu.nid||'—'))}</dd></div><div><dt>نام پدر</dt><dd>${esc(cu.father||'—')}</dd></div><div><dt>سهم مالکیت</dt><dd class="num">${F(share/1000)} دانگ</dd></div></dl></section>
      <section class="card fp-card"><h3>واحد</h3><dl class="dl"><div><dt>پروژه</dt><dd>${esc(pr?.name||'—')}</dd></div><div><dt>شماره واحد</dt><dd class="num">${esc(u.no||'—')}</dd></div><div><dt>متراژ</dt><dd class="num">${u.area?F(u.area)+' متر مربع':'—'}</dd></div></dl></section>
      <section class="card fp-card"><h3>قرارداد</h3><dl class="dl"><div><dt>نوع</dt><dd>${esc(typeName(c.type))}</dd></div><div><dt>مدت</dt><dd class="num">${c.dur?F(c.dur)+' ماه':'—'}</dd></div><div><dt>تاریخ شروع</dt><dd class="num">${F(c.date||'—')}</dd></div></dl></section>
      <section class="card fp-card"><h3>مالی</h3><dl class="dl"><div><dt>قیمت کل واحد</dt><dd class="num">${money(c.total)}</dd></div><div><dt>حساب مقصد</dt><dd>${esc(account)}</dd></div>${c.reservationId&&can('res')?`<div><dt>مبدأ پیش‌پرداخت</dt><dd><button type="button" class="link" onclick="go('rd','${c.reservationId}')">ریز واریزهای رزرو</button></dd></div>`:''}${(c.extraOn||c.profitOn)?`<div><dt>قیمت پایه</dt><dd class="num">${money(c.baseTotal||c.total)}</dd></div>`:''}</dl></section>
    </div>`;
  }else if(k==='files'){
    body=`<section class="card"><div class="fp-top"><span class="fd">حداکثر ۸ مگابایت برای هر فایل</span></div>${filesPanel('contract',c.id,{open:true})}</section>`;
  }else{
    const f=c.fac,canE=canAct('cont_edit');
    const tot=f?sum(f,x=>x.cost):0;
    body=`<section class="card fp-card" style="margin-bottom:16px"><div class="fp-grid" style="gap:28px">
      <div><div class="lbl" style="margin-bottom:10px">خرید با تسهیلات</div><div class="hrow" style="border:0;padding:0"><span>${f?'فعال':'غیرفعال'}</span><label class="sw"><input type="checkbox" ${f?'checked':''} ${canE?'':'disabled'} onchange="setFac('${c.id}',this.checked)" aria-label="خرید با تسهیلات"></label></div></div>
      <div><div class="lbl" style="margin-bottom:10px">وضعیت تحویل</div><select class="sel" ${canE?'':'disabled'} onchange="setHand('${c.id}',this.value)">${HS.map(o=>`<option ${o===(c.hand||'—')?'selected':''}>${esc(o)}</option>`).join('')}</select></div>
    </div></section>
    ${f?`<section class="card"><div class="fp-top"><b style="font-size:15px">هزینه‌های تحویل</b><span class="fd num">انجام‌شده ${F(f.filter(x=>x.done).length)} از ${F(f.length)}</span></div>
      ${f.map((x,i)=>`<div class="cost-r"><input type="checkbox" ${x.done?'checked':''} ${canE?'':'disabled'} onchange="setF('${c.id}',${i},'done',this.checked)" aria-label="انجام شد"><span>${esc(x.t)}</span><input type="text" inputmode="numeric" value="${x.cost?money(x.cost):''}" placeholder="۰ تومان" ${canE?'':'readonly'} oninput="fmtIn(this)" onchange="setF('${c.id}',${i},'cost',num(this.value))"></div>`).join('')}
      <div class="fp-foot num"><span>جمع هزینه‌ها <b>${money(tot)} تومان</b></span></div></section>`:`<p class="fd" style="padding:8px 4px">برای ثبت هزینه‌های تحویل، خرید با تسهیلات را فعال کنید.</p>`}`;
  }
  return `<div class="fp on"><div class="fp-in"><div class="fp-bar"><button type="button" class="btn" onclick="cddCloseSub()">${cddIcon('chevR',16,2)}بازگشت</button><span class="fp-cr num">${esc(c.no)}<i>/</i>${titles[k]}</span></div><h1 class="fp-h">${titles[k]}</h1><p class="fp-s">${esc(cu.name||'—')} · ${esc(pr?.name||'—')} · واحد ${esc(u.no||'—')}</p>${body}</div></div>`;
}
function cd(){
  const c=S.contracts.find(x=>x.id==V.id);if(!c)return cont();
  if(INST_EDIT&&!(c.inst||[]).some(i=>i.id===INST_EDIT))INST_EDIT=null;
  cddEnsureOpen(c);
  if(typeof syncContractPayPromises==='function')syncContractPayPromises(c);
  if(SIDE_COST_FOCUS){V.tab='tx';SIDE_COST_FOCUS=false}
  else if(MOVEMENT_FOCUS){V.tab='sch';V.genOpen=true;MOVEMENT_FOCUS=false}
  const raw=V.tab,norm=cddNormTab(raw);
  if(raw==='info'||raw==='files'||raw==='handover'||raw==='hand'){V.sub=raw==='handover'?'hand':raw;V.tab='sch'}
  const tab=(V.sub&&['info','files','hand'].includes(V.sub))?'sch':(norm==='info'||norm==='files'||norm==='hand'?'sch':norm);
  if(V.tab!==tab&&!V.sub)V.tab=tab;
  const sub=V.sub&&['info','files','hand'].includes(V.sub)?V.sub:'';
  if(sub)return `<div class="cdd-ui" dir="rtl">${cddSubHtml(c,sub)}</div>`;

  const cu=cust(c.cust),paid=paidSum(c),rem=Math.max(0,c.total-paid),pct=c.total>0?Math.min(100,Math.round(paid/c.total*100)):0;
  const unpaid=(c.inst||[]).filter(i=>balance(i)>0);
  const late=unpaid.filter(i=>i.date&&diff(i.date)<0);
  const settledAll=rem<=0&&!unpaid.length;
  const owners=ownerList(c);
  const share=owners.find(o=>o.customer===c.cust)?.share??owners[0]?.share??6000;
  const pr=proj(c.proj),u=unitOf(c.proj,c.unit);
  const sideN=(c.sideCosts||[]).length;
  const canPay=canAct('pay_add');
  const canEdit=canAct('cont_edit');
  const menu=[
    `<button type="button" role="menuitem" onclick="this.closest('details').open=false;openDoc('${c.id}','c')">${cddIcon('file',16)}متن قرارداد</button>`,
    c.type==='lease'&&op('contract_terms')&&canEdit?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;editLeaseDoc('${c.id}')">${cddIcon('edit',16)}تکمیل فیلدهای قرارداد</button>`:'',
    c.type==='invest'&&op('contract_terms')&&canEdit?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;editInvestDoc('${c.id}')">${cddIcon('edit',16)}تکمیل فیلدهای قرارداد</button>`:'',
    `<button type="button" role="menuitem" onclick="this.closest('details').open=false;openDoc('${c.id}','sched')">${cddIcon('receipt',16)}چاپ جدول اقساط</button>`,
    `<button type="button" role="menuitem" onclick="this.closest('details').open=false;openDoc('${c.id}','p')">${cddIcon('receipt',16)}فرم پرداخت</button>`,
    `<button type="button" role="menuitem" onclick="this.closest('details').open=false;openDoc('${c.id}','dm')">${cddIcon('file',16)}اظهارنامه</button>`,
    '<hr>',
    canRefer()?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;referContract('${c.id}')">${cddIcon('swap',16)}ارجاع سازمانی</button>`:'',
    canEdit?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;editC('${c.id}')">${cddIcon('edit',16)}ویرایش</button>`:'',
    canEdit&&op('contract_number')?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;editContractNumber('${c.id}')">${cddIcon('edit',16)}تغییر شماره قرارداد</button>`:'',
    canEdit?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;setDay('${c.id}')">${cddIcon('clock',16)}روز ثابت اقساط</button>`:'',
    canEdit?`<button type="button" role="menuitem" onclick="this.closest('details').open=false;regen('${c.id}')">${cddIcon('swap',16)}بازسازی اقساط</button>`:'',
    canEdit?'<hr>':'',
    canEdit?`<button type="button" role="menuitem" class="x" onclick="this.closest('details').open=false;transferContract('${c.id}')">${cddIcon('swap',16)}انتقال قرارداد</button>`:'',
    canEdit&&op('contract_remove')?`<button type="button" role="menuitem" class="x" onclick="this.closest('details').open=false;delC('${c.id}')">${cddIcon('trash',16)}حذف قرارداد</button>`:''
  ].filter(Boolean).join('');

  return `<div class="cdd-ui" dir="rtl">
<nav class="crumb noprint" aria-label="مسیر">
  <button type="button" onclick="goBack()">${cddIcon('chevR',16,1.8)}بازگشت</button>
  <i>/</i><span class="num">${esc(c.no)}</span>
</nav>
<article>
  <header class="head">
    <div class="head-main">
      <div class="kicker">پرونده قرارداد · <span class="num">${esc(c.no)}</span></div>
      <h1>${esc(cu.name||'—')}${cu.nick?`<small>(${esc(cu.nick)}) · ${F(share/1000)} دانگ</small>`:`<small>${F(share/1000)} دانگ</small>`}</h1>
      <div class="sub">${esc(pr?.name||'—')} · واحد ${esc(u.no||'—')} · ${esc(typeName(c.type))}</div>
      <div class="meta"><span class="pill ${settledAll?'done':''}"><span class="d"></span>${settledAll?'تسویه کامل':'در جریان'}</span>${late.length?`<span class="flag bad num">${F(late.length)} قسط معوق</span>`:''}<span class="sep"></span><span class="num">${c.dur?F(c.dur)+' ماهه · ':''}از ${F(c.date||'—')}</span></div>
      ${c.note?`<div class="note">${cddIcon('info',15)}<span>${esc(c.note)}</span></div>`:''}
    </div>
    <div class="head-acts noprint">
      ${canPay?`<button type="button" class="btn pri" onclick="cddPayFocus('${c.id}')">${cddIcon('plus',16,2)}ثبت واریز</button>`:''}
      <details class="more-wrap">
        <summary class="btn icon" aria-label="گزینه‌های بیشتر">${cddIcon('dots',20,2.4)}</summary>
        <div class="pop" role="menu">${menu}</div>
      </details>
    </div>
  </header>

  <div class="grid">
    <div class="main">
      <div><div class="seg noprint" role="tablist">
        <button type="button" role="tab" class="${tab==='sch'?'cur':''}" aria-selected="${tab==='sch'}" onclick="setCddTab('sch')">اقساط</button>
        <button type="button" role="tab" class="${tab==='tx'?'cur':''}" aria-selected="${tab==='tx'}" onclick="setCddTab('tx')">هزینه‌های جانبی<small class="num">${F(sideN)}</small></button>
        <button type="button" role="tab" class="${tab==='log'?'cur':''}" aria-selected="${tab==='log'}" onclick="setCddTab('log')">تاریخچه</button>
      </div></div>
      <div class="pane ${tab==='sch'?'on':''}">${tab==='sch'?cddScheduleHtml(c):''}</div>
      <div class="pane ${tab==='tx'?'on':''}">${tab==='tx'?cddTxHtml(c):''}</div>
      <div class="pane ${tab==='log'?'on':''}">${tab==='log'?cddLogHtml(c):''}</div>
    </div>
    <aside class="side">
      <section class="card sum">
        <div class="lbl">مانده قرارداد</div>
        <div class="big num">${cddBigAmt(rem)}</div>
        <div class="bar2"><i style="width:${pct}%"></i></div>
        <div class="two num"><span>پرداخت‌شده <b>${F(pct)}٪</b></span><span>از ${money(c.total)}</span></div>
        <dl class="dl num">
          <div><dt>اقساط باقی‌مانده</dt><dd>${F(unpaid.filter(isYearInst).length)}</dd></div>
          <div><dt>اقساط معوق</dt><dd class="${late.length?'bad':''}">${F(late.length)}</dd></div>
        </dl>
      </section>
      <section class="card lk-card blk-card">
        <div class="lk-top"><div><b>${esc(cu.name||'—')}</b><a href="tel:${N(cu.phone||'')}" class="num" dir="ltr">${esc(F(cu.phone||'—'))}</a></div></div>
        <button type="button" class="lk" onclick="setCddSub('info')"><span class="lk-ic">${cddIcon('user',16)}</span><span class="t">مشخصات قرارداد<small>خریدار، واحد، حساب مقصد</small></span><span class="cv">${cddIcon('chevL',16,1.8)}</span></button>
        <button type="button" class="lk" onclick="setCddSub('files')"><span class="lk-ic">${cddIcon('file',16)}</span><span class="t">پیوست‌ها<small>مدارک و فایل‌ها</small></span><span class="cv">${cddIcon('chevL',16,1.8)}</span></button>
        <button type="button" class="lk" onclick="setCddSub('hand')"><span class="lk-ic">${cddIcon('home',16)}</span><span class="t">تسهیلات و تحویل<small>${esc(c.hand||'—')}</small></span><span class="cv">${cddIcon('chevL',16,1.8)}</span></button>
      </section>
    </aside>
  </div>
</article>
</div>`;
}
