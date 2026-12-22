/* Project dossier UI — exact port of project-dossier mock, wired to live data */
function pddIcon(k,s=18,w=1.7){
  const P={
    chevR:'m9 6 6 6-6 6',chevD:'m6 9 6 6 6-6',chevL:'m15 6-6 6 6 6',
    layers:'m12 3 9 5-9 5-9-5z M3 13l9 5 9-5 M3 17.5l9 5 9-5',
    plus:'M12 5v14M5 12h14',dots:'M5 12h.01M12 12h.01M19 12h.01',x:'M6 6l12 12M18 6 6 18',
    edit:'M4 20h4L19 9l-4-4L4 16z',copy:'M9 9h10v11H9z M5 15V4h10',
    trash:'M4 7h16 M10 11v6m4-6v6 M6 7l1 13h10l1-13 M9 7V4h6v3',
    phone:'M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
    pin:'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5m0-8h.01',
    search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-3.5-3.5'
  };
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${P[k]||P.info}"/></svg>`;
}
function pddB(n){const v=Number(n)||0;return F((v/1e9).toFixed(1)).replace('.','٫')}
function pddEnsure(){
  if(V.view!=='map'&&V.view!=='list')V.view='map';
  if(V.blk==null||V.blk==='')V.blk='all';
  if(V.unitSel===undefined)V.unitSel=null;
  if(V.unitQ==null)V.unitQ='';
  if(!Array.isArray(V.pddFlash))V.pddFlash=[];
  if(!Array.isArray(V.pddDraftBlocks))V.pddDraftBlocks=[];
}
function setPddView(v){V.view=v==='list'?'list':'map';remember();render()}
function setPddFilt(k){UNIT_FILTER=k||'all';remember();render()}
function setPddBlk(b){V.blk=b||'all';remember();render()}
function setPddSel(id){V.unitSel=V.unitSel===id?null:id;remember();render()}
function setPddQ(v){
  V.unitQ=v||'';
  const focusQ=document.activeElement&&document.activeElement.id==='pddQ';
  const pos=focusQ?document.activeElement.selectionStart:0;
  remember();render();
  if(focusQ){const qi=document.getElementById('pddQ');if(qi){qi.focus();try{qi.setSelectionRange(pos,pos)}catch(_){}}}
}
function pddFlNum(f){
  const s=String(f||'').trim();
  if(!s||s==='همکف')return 0;
  if(s==='منفی ۱'||s==='منفی 1')return -1;
  if(s==='منفی ۲'||s==='منفی 2')return -2;
  if(s==='پنت‌هاوس'||s==='پنتهاوس')return 99;
  const n=Number(N(s).replace(/[^\d.-]/g,''));
  return Number.isFinite(n)?n:0;
}
function pddFloorLabel(f){
  const s=String(f||'').trim();
  if(!s||s==='همکف')return 'همکف';
  if(s==='پنت‌هاوس'||s==='پنتهاوس')return 'پنت‌هاوس';
  if(/^منفی/.test(s))return s;
  return 'طبقه '+F(s);
}
function pddPruneDrafts(units){
  const have=new Set((units||[]).map(u=>String(u.block||'').trim()).filter(Boolean));
  V.pddDraftBlocks=(V.pddDraftBlocks||[]).filter(b=>{
    const s=String(b||'').trim();
    return s&&!have.has(s);
  });
}
function pddBlocks(units){
  pddPruneDrafts(units);
  const set=new Set();
  (units||[]).forEach(u=>{const b=String(u.block||'').trim();if(b)set.add(b)});
  (V.pddDraftBlocks||[]).forEach(b=>{const s=String(b||'').trim();if(s)set.add(s)});
  return [...set].sort((a,b)=>String(a).localeCompare(String(b),'fa'));
}
function pddBlockUnits(p,blockKey){
  const key=String(blockKey??'').trim();
  return (p.units||[]).filter(u=>String(u.block||'').trim()===key);
}
function pddRememberDraft(name){
  const s=String(name||'').trim();
  if(!s)return;
  if(!Array.isArray(V.pddDraftBlocks))V.pddDraftBlocks=[];
  if(!V.pddDraftBlocks.includes(s))V.pddDraftBlocks.push(s);
}
function pddRenameDraft(oldName,next){
  if(!Array.isArray(V.pddDraftBlocks))return;
  V.pddDraftBlocks=V.pddDraftBlocks.map(b=>b===oldName?next:b).filter((b,i,a)=>a.indexOf(b)===i);
}
function pddBlockTitle(b){
  const s=String(b||'').trim();
  if(!s)return 'بدون بلوک';
  if(s==='همکف')return 'همکف';
  if(/^بلوک\s/i.test(s))return s;
  return 'بلوک '+s;
}
function pddFloorsPhrase(floors){
  const sorted=[...floors].sort((a,b)=>pddFlNum(a)-pddFlNum(b));
  if(!sorted.length)return '';
  const short=f=>{
    const s=String(f||'').trim()||'همکف';
    if(s==='همکف'||s==='پنت‌هاوس'||s==='پنتهاوس'||/^منفی/.test(s))return s==='پنتهاوس'?'پنت‌هاوس':s;
    return F(s);
  };
  const isPlain=f=>{
    const s=String(f||'').trim()||'همکف';
    return s!=='همکف'&&s!=='پنت‌هاوس'&&s!=='پنتهاوس'&&!/^منفی/.test(s);
  };
  if(sorted.length===1)return isPlain(sorted[0])?('طبقه '+short(sorted[0])):short(sorted[0]);
  if(sorted.every(isPlain)){
    if(sorted.length>4)return 'طبقه '+short(sorted[0])+' تا '+short(sorted[sorted.length-1]);
    return 'طبقه '+sorted.map(short).join(' و ');
  }
  return sorted.map(f=>isPlain(f)?('طبقه '+short(f)):short(f)).join(' · ');
}
function pddUnitBlob(u,holder){
  return N([u.no,u.floor,u.kind,u.block,u.face,u.rooms,UST[u.st],holder,unitHandLabel(u)].join(' '));
}
function pddMatches(u,holder){
  if(UNIT_FILTER!=='all'&&u.st!==UNIT_FILTER)return false;
  const qq=N(V.unitQ||'').toLowerCase().trim();
  if(!qq)return true;
  return pddUnitBlob(u,holder).toLowerCase().includes(qq);
}
function pddAccountLabel(p){
  const a=(S.cfg.accounts||[]).find(x=>x.id===p.accountId);
  if(!a)return 'تعیین نشده';
  return [a.bank,a.holder].filter(Boolean).join(' — ')||'حساب پروژه';
}
function pddRingHtml(sold,res,free){
  const total=sold+res+free;
  const n=total||1;
  const pct=total?Math.round(sold/n*100):0;
  const r=52,C=2*Math.PI*r,gap=total>1?4:0;
  const segs=[
    {v:sold,c:'var(--acc)',k:'sold'},
    {v:res,c:'var(--warn)',k:'res'},
    {v:free,c:'color-mix(in srgb,var(--mut) 28%,var(--line))',k:'free'}
  ];
  let off=0;
  const arcs=segs.map(s=>{
    if(!s.v)return'';
    const len=s.v/n*C;
    const draw=Math.max(0,len-(segs.filter(x=>x.v).length>1?gap:0));
    const o=off;off+=len;
    return `<circle class="sale-arc sale-arc-${s.k}" cx="70" cy="70" r="${r}" stroke="${s.c}" stroke-dasharray="${draw.toFixed(2)} ${(C-draw).toFixed(2)}" stroke-dashoffset="${(-o).toFixed(2)}"/>`;
  }).join('');
  const row=(k,label,count,tone)=>`
    <div class="sale-row">
      <span class="sale-dot ${k}"></span>
      <span class="sale-lab">${label}</span>
      <b class="num">${F(count)}</b>
      <small class="num">${total?F(Math.round(count/n*100))+'٪':'—'}</small>
      <i class="sale-bar" aria-hidden="true"><u class="${tone}" style="width:${total?Math.max(count?6:0,Math.round(count/n*100)):0}%"></u></i>
    </div>`;
  return `<div class="sale" role="img" aria-label="وضعیت فروش: ${F(pct)} درصد فروخته‌شده، ${F(sold)} از ${F(total)} واحد">
    <div class="sale-ring">
      <svg viewBox="0 0 140 140" aria-hidden="true">
        <circle class="sale-track" cx="70" cy="70" r="${r}"/>
        ${arcs}
      </svg>
      <div class="sale-core num">
        <b>${F(pct)}<em>٪</em></b>
        <small>فروخته‌شده</small>
        <span>${F(sold)} از ${F(total)} واحد</span>
      </div>
    </div>
    <div class="sale-legend num">
      ${row('sold','فروخته',sold,'sold')}
      ${row('res','رزرو',res,'res')}
      ${row('free','آزاد',free,'free')}
    </div>
  </div>`;
}
function pddTileHtml(u,holder,flash){
  const h=holder&&holder!=='—'?holder:'آزاد';
  const write=canAct('proj_write');
  return `<div class="tl ${u.st} ${pddMatches(u,holder)?'':'dim'} ${V.unitSel===u.id?'cur':''} ${flash.has(u.id)?'new':''}" role="button" tabindex="0" onclick="setPddSel('${u.id}')" ondblclick="${write?`event.preventDefault();editU('${u.id}')`:''}" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();setPddSel('${u.id}')}" aria-pressed="${V.unitSel===u.id}" aria-label="واحد ${esc(u.no)} — ${UST[u.st]}">
    <span class="tl-top"><b>${esc(u.no||'—')}</b><i class="dt"></i></span>
    <span class="tl-m num">${F(u.area||0)} متر</span>
    <span class="tl-h">${esc(h)}</span>
    ${write?`<button type="button" class="tl-ed" title="ویرایش واحد" aria-label="ویرایش واحد ${esc(u.no||'')}" onclick="event.stopPropagation();editU('${u.id}')">${pddIcon('edit',14,1.8)}</button>`:''}
  </div>`;
}
function pddApplyBlockRename(p,oldName,next){
  const units=pddBlockUnits(p,oldName);
  const clash=pddBlocks(p.units||[]).some(b=>b===next&&b!==oldName);
  if(clash){toast(`بلوک «${next}» از قبل وجود دارد`);return false}
  const dups=new Set();
  for(const u of units){
    const key=unitNoKey(u.no,next);
    if(String(u.no||'').trim()&&dups.has(key)){toast(`با این نام، شماره «${u.no}» تکراری می‌شود`);return false}
    dups.add(key);
    if((p.units||[]).some(x=>x.id!==u.id&&unitNoKey(x.no,x.block)===key)){
      toast(`شماره «${u.no}» در بلوک «${next}» از قبل هست`);return false;
    }
  }
  return true;
}
function pddBlockUnitsHtml(p,blockKey){
  const units=pddBlockUnits(p,blockKey);
  const blkJson=JSON.stringify(String(blockKey??''));
  if(!units.length){
    return `<div class="pdd-blk-empty">هنوز واحدی در این بلوک نیست. با «افزودن واحد» یکی‌یکی بسازید یا از «ساخت گروهی» چند واحد مشابه بسازید.</div>`;
  }
  return `<div class="pdd-blk-units">${units.map(u=>{
    const idJson=JSON.stringify(String(u.id));
    return `<div class="pdd-blk-row">
      <div class="pdd-blk-row-m">
        <b>واحد ${esc(u.no||'—')}</b>
        <small class="num">${esc(pddFloorLabel(u.floor))} · ${F(u.area||0)} متر · ${esc(u.kind||'—')}</small>
      </div>
      <span class="bd ${u.st}">${UST[u.st]}</span>
      <button type="button" class="btn xs" title="ویرایش واحد" aria-label="ویرایش واحد ${esc(u.no||'')}" onclick='pddBlkEditUnit(${idJson},${blkJson})'>${pddIcon('edit',14,1.8)}</button>
    </div>`;
  }).join('')}</div>`;
}
function pddBlockEditorHtml(p,blockKey){
  const units=pddBlockUnits(p,blockKey);
  const floors=[...new Set(units.map(u=>String(u.floor||'همکف').trim()||'همکف'))];
  const sold=units.filter(u=>u.st==='sold').length;
  const res=units.filter(u=>u.st==='res').length;
  const free=units.filter(u=>u.st==='free').length;
  const blkJson=JSON.stringify(String(blockKey??''));
  const stats=units.length
    ? `${F(units.length)} واحد${floors.length?` · ${esc(pddFloorsPhrase(floors))}`:''} · فروخته ${F(sold)} · رزرو ${F(res)} · آزاد ${F(free)}`
    : 'بلوک خالی — واحدها را اضافه کنید';
  return `<div class="pdd-blk-panel">
    <div class="pdd-blk-stats num">${stats}</div>
    ${pddBlockUnitsHtml(p,blockKey)}
    <div class="pdd-blk-acts">
      <button type="button" class="btn pri" onclick='pddBlkAddUnit(${blkJson})'>${pddIcon('plus',15,1.8)}افزودن واحد</button>
      <button type="button" class="btn" onclick='pddBlkBulk(${blkJson})'>${pddIcon('layers',15,1.8)}ساخت گروهی</button>
    </div>
  </div>`;
}
function pddBlkReturn(blockKey){
  window.returnDeal=null;
  V.pddReturnBlock=null;
  requestAnimationFrame(()=>pddEditBlock(blockKey));
}
function pddBlkNest(blockKey){
  const name=String(blockKey??'').trim();
  window.returnDeal=()=>pddBlkReturn(name);
  return name;
}
function pddBlkAddUnit(blockKey){
  if(!canAct('proj_write')||!op('unit_change'))return toast('اجازه تغییر ندارید');
  const name=pddBlkNest(blockKey);
  addU(proj(V.id),()=>pddBlkReturn(name),{
    block:name,
    _sub:`واحد جدید برای ${pddBlockTitle(name)}.`,
    _cancelLabel:'بازگشت به بلوک',
  });
}
function pddBlkBulk(blockKey){
  if(!canAct('proj_write')||!op('unit_change'))return toast('اجازه تغییر ندارید');
  const name=String(blockKey??'').trim();
  window.returnDeal=null;
  V.pddReturnBlock=name;
  const m=$('#modal');
  if(m?.classList.contains('on')){m.classList.remove('on');m.innerHTML='';lockShell(false)}
  pddOpenWiz({scope:'range',per:4,block:name});
}
function pddBlkEditUnit(unitId,blockKey){
  if(!canAct('proj_write')||!op('unit_change'))return toast('اجازه تغییر ندارید');
  const name=pddBlkNest(blockKey);
  editU(unitId,()=>pddBlkReturn(name),{_cancelLabel:'بازگشت به بلوک'});
}
function pddEditBlock(blockKey){
  if(!canAct('proj_write')||!op('unit_change'))return toast('اجازه تغییر ندارید');
  const p=proj(V.id);if(!p)return;
  const old=String(blockKey??'').trim();
  if(!old)return toast('نام بلوک نامعتبر است');
  form('ویرایش '+pddBlockTitle(old),[
    dlgSection('شناسه بلوک'),
    {k:'name',l:'نام بلوک / فاز',r:1,p:'مثلاً A یا غرب'},
    dlgSection('واحدهای این بلوک'),
    {t:'html',html:pddBlockEditorHtml(p,old)},
    {t:'note',l:'افزودن یا ویرایش واحد اختیاری است. با انصراف از آن فرم، دوباره به همین پنجره برمی‌گردید.'},
  ],{
    name:old,
    _sub:'نام بلوک را عوض کنید یا برایش واحد بسازید.',
    _okLabel:'ذخیره بلوک',
    _boxClass:'box-wide',
    _icon:'bld',
  },v=>{
    const next=String(v.name||'').trim();
    if(!next){toast('نام بلوک را وارد کنید');return false}
    if(next===old){closeM();return false}
    if(!pddApplyBlockRename(p,old,next))return false;
    const units=pddBlockUnits(p,old);
    askConfirm({
      title:'ذخیره نام بلوک',
      body:`<p>نام بلوک از <b>${esc(pddBlockTitle(old))}</b> به <b>${esc(pddBlockTitle(next))}</b> تغییر کند؟</p>${units.length?`<p class="fd">${F(units.length)} واحد به‌روز می‌شود.</p>`:''}`,
      okLabel:'بله، ذخیره شود',
    },async()=>{
      units.forEach(u=>{u.block=next});
      pddRenameDraft(old,next);
      if(V.blk===old)V.blk=next;
      render();
      if(units.length)return persistOk('نام بلوک ذخیره شد');
      toast('نام بلوک به‌روز شد');
      return true;
    });
    return false;
  });
}
function pddAddBlock(){
  if(!canAct('proj_write')||!op('unit_change'))return toast('اجازه تغییر ندارید');
  const p=proj(V.id);if(!p)return;
  const existing=new Set(pddBlocks(p.units||[]));
  form('بلوک جدید',[
    dlgSection('شناسه بلوک'),
    {k:'name',l:'نام بلوک / فاز',r:1,p:'مثلاً B یا شرق'},
    {t:'note',l:'بعد از ساخت می‌توانید واحدها را یکی‌یکی اضافه کنید یا ساخت گروهی بزنید — هر دو اختیاری‌اند.'},
  ],{_sub:'بلوک را بسازید و بعد واحدهایش را تعریف کنید.',_okLabel:'ساخت بلوک',_icon:'bld'},v=>{
    const name=String(v.name||'').trim();
    if(!name){toast('نام بلوک را وارد کنید');return false}
    if(existing.has(name)){toast(`بلوک «${name}» از قبل هست`);return false}
    pddRememberDraft(name);
    closeM();
    render();
    pddBlkReturn(name);
    return false;
  });
}
function pddPlanBody(p,holders,flash){
  const units=p.units||[];
  const blk=V.blk||'all';
  const pool=units.filter(u=>blk==='all'||String(u.block||'')===blk);
  const canWrite=canAct('proj_write');
  if(V.view==='list'){
    const list=pool.filter(u=>pddMatches(u,holders.get(p.id+'|'+u.id)||''));
    if(!list.length)return '<div class="empty">واحدی با این مشخصات پیدا نشد.</div>';
    return list.map(u=>{
      const holder=holders.get(p.id+'|'+u.id)||'—';
      const total=unitSaleTotal(u);
      return `<div class="lr ${V.unitSel===u.id?'cur':''}" role="button" tabindex="0" onclick="setPddSel('${u.id}')" ondblclick="${canWrite?`editU('${u.id}')`:''}" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();setPddSel('${u.id}')}">
        <div><b>واحد ${esc(u.no||'—')}</b><small class="num">${esc(pddFloorLabel(u.floor))}${u.block?' · بلوک '+esc(u.block):''} · ${F(u.area||0)} متر</small></div>
        <div class="lr-h">${holder!=='—'?`<b style="font-weight:500">${esc(holder)}</b><small>${u.st==='res'?'رزروکننده':'مالک'}</small>`:'<small>بدون مالک</small>'}</div>
        <div class="pr num lr-a"><b>${money(total)}<em>تومان</em></b></div>
        <div class="lr-ops">${canWrite?`<button type="button" class="btn xs" title="ویرایش" aria-label="ویرایش واحد" onclick="event.stopPropagation();editU('${u.id}')">${pddIcon('edit',15,1.8)}</button>`:''}<span class="bd ${u.st}">${UST[u.st]}</span></div></div>`;
    }).join('');
  }
  const liveKeys=[...new Set(pool.map(u=>String(u.block||'').trim()))];
  const draftKeys=(V.pddDraftBlocks||[]).filter(b=>{
    const s=String(b||'').trim();
    if(!s)return false;
    if(blk!=='all'&&s!==blk)return false;
    return !liveKeys.includes(s);
  });
  const blockKeys=[...new Set([...liveKeys,...draftKeys])]
    .sort((a,b)=>{
      if(!a&&b)return 1;if(a&&!b)return -1;
      return String(a).localeCompare(String(b),'fa');
    });
  const allFloors=[...new Set(pool.map(u=>String(u.floor||'همکف').trim()||'همکف'))];
  const top=allFloors.length?Math.max(...allFloors.map(pddFlNum))+1:1;
  const topLabel=top<=0?'همکف':String(top);
  const newRow=canWrite?`<div class="plan-add noprint">
    ${blk==='all'?`<button type="button" class="fl-new" onclick="pddAddBlock()">${pddIcon('plus',16,2)}بلوک جدید</button>`:''}
    <button type="button" class="fl-new" onclick="pddOpenWiz({scope:'single',floor:${top},per:2${blk!=='all'?`,block:${JSON.stringify(blk)}`:''}})">${pddIcon('plus',16,2)}افزودن ${esc(pddFloorLabel(topLabel))}</button>
  </div>`:'';
  if(!blockKeys.length)return newRow+(units.length?'<div class="empty">واحدی در این بلوک ثبت نشده است.</div>':'<div class="empty">واحدی تعریف نشده است.</div>');

  const floorRow=(f,it,blockName)=>{
    const c=k=>it.filter(u=>u.st===k).length,n=it.length||1;
    const flN=pddFlNum(f);
    const addBlock=blockName?`,block:${JSON.stringify(String(blockName))}`:'';
    return `<div class="fl">
      <div class="fl-n"><b>${esc(pddFloorLabel(f))}</b><small class="num">${F(it.length)} واحد</small>
        <div class="fl-bar" title="فروخته ${c('sold')} · رزرو ${c('res')} · آزاد ${c('free')}"><i style="width:${c('sold')/n*100}%;background:var(--acc)"></i><i style="width:${c('res')/n*100}%;background:var(--warn)"></i></div>
      </div>
      <div class="tiles">${it.map(u=>pddTileHtml(u,holders.get(p.id+'|'+u.id)||'—',flash)).join('')}${canWrite?`<button type="button" class="tl add" onclick='pddOpenWiz({scope:"single",floor:${flN},per:1${addBlock}})' aria-label="افزودن واحد به این طبقه">${pddIcon('plus',18,1.8)}<span>افزودن</span></button>`:''}</div>
    </div>`;
  };

  return newRow+blockKeys.map(blockName=>{
    const inBlock=pool.filter(u=>String(u.block||'').trim()===blockName);
    const floors=[...new Set(inBlock.map(u=>String(u.floor||'همکف').trim()||'همکف'))].sort((a,b)=>pddFlNum(b)-pddFlNum(a));
    const blkJson=JSON.stringify(String(blockName));
    const body=floors.length
      ? floors.map(f=>floorRow(f,inBlock.filter(u=>(String(u.floor||'همکف').trim()||'همکف')===f),blockName)).join('')
      : `<div class="bk-empty">${canWrite
        ? `<p>هنوز واحدی نیست.</p><div class="bk-empty-acts"><button type="button" class="btn sm pri" onclick='pddBlkAddUnit(${blkJson})'>${pddIcon('plus',14,1.8)}افزودن واحد</button><button type="button" class="btn sm" onclick='pddBlkBulk(${blkJson})'>${pddIcon('layers',14,1.8)}ساخت گروهی</button></div>`
        : '<p>هنوز واحدی در این بلوک نیست.</p>'}</div>`;
    return `<section class="bk-sec" aria-label="${esc(pddBlockTitle(blockName))}">
      <aside class="bk-rail">
        <div class="bk-brace" aria-hidden="true"><i></i></div>
        <div class="bk-meta">
          <div class="bk-label">
            <b>${esc(pddBlockTitle(blockName))}</b>
            ${canWrite?`<button type="button" class="bk-ed" title="ویرایش بلوک" aria-label="ویرایش ${esc(pddBlockTitle(blockName))}" onclick='event.stopPropagation();pddEditBlock(${blkJson})'>${pddIcon('edit',14,1.8)}</button>`:''}
          </div>
        </div>
      </aside>
      <div class="bk-body">${body}</div>
    </section>`;
  }).join('');
}
function pddPanelHtml(p,holders){
  const u=(p.units||[]).find(x=>x.id===V.unitSel);
  const waiting=S.leads.filter(l=>l.proj===p.id&&(l.stage===2||l.stage===5)).length;
  if(!u){
    const area=sum(p.units||[],x=>+x.area||0);
    const val=sum(p.units||[],x=>unitSaleTotal(x));
    const valRaw=sum(p.units||[],x=>num(x.totalRaw)||0);
    const avgPpm=area?Math.round(val/area):0;
    const genIn=can('cont')?sum(S.contracts.filter(c=>c.proj===p.id),c=>movementSum(c,'in')):null;
    const genOut=can('cont')?sum(S.contracts.filter(c=>c.proj===p.id),c=>movementSum(c,'out')):null;
    return `<section class="card blk"><div class="blk-h"><span>هماهنگی بازدید</span></div>
      ${p.vcName?`<div class="co"><div class="grow"><b>${esc(p.vcName)}</b><small class="num" dir="ltr">${esc(F(p.vcPhone||'—'))}</small></div>${p.vcPhone?`<a class="btn sm" href="tel:${N(p.vcPhone)}">${pddIcon('phone',14,1.8)}تماس</a>`:''}</div>`:`<div class="guide">هنوز مسئول بازدید تعریف نشده است.${canAct('proj_write')?` <button type="button" class="btn sm" onclick="editP()">ثبت مسئول</button>`:''}</div>`}
      ${p.vcNote?`<div class="guide">${esc(p.vcNote)}</div>`:''}
      <dl class="dl"><div><dt>سرنخ در صف بازدید</dt><dd class="num">${F(waiting)} نفر</dd></div></dl></section>
    <section class="card blk"><div class="blk-h"><span>مشخصات مالی</span></div>
      <dl class="dl num">
        <div><dt>حساب پروژه</dt><dd>${esc(pddAccountLabel(p))}</dd></div>
        ${genIn!=null?`<div><dt>واریزی عمومی قراردادها</dt><dd>${pddB(genIn)}<em>میلیارد</em></dd></div><div><dt>پرداختی عمومی پروژه</dt><dd>${pddB(genOut)}<em>میلیارد</em></dd></div>`:''}
        <div><dt>ارزش خام شرکتی</dt><dd>${pddB(valRaw)}<em>میلیارد</em></dd></div>
        <div><dt>میانگین متری تکمیل‌شده</dt><dd>${avgPpm?money(avgPpm)+'<em>تومان</em>':'—'}</dd></div>
      </dl></section>`;
  }
  const holder=holders.get(p.id+'|'+u.id)||'—';
  const hasH=holder&&holder!=='—';
  const total=num(u.total)||0,ppm=num(u.ppm)||(num(u.area)?Math.round(total/num(u.area)):0);
  const totalRaw=num(u.totalRaw)||0;
  const facts=[
    ['طبقه',pddFloorLabel(u.floor)],
    ['بلوک',u.block||'—'],
    ['متراژ',F(u.area||0)+' متر'],
    ['کاربری',u.kind||'—'],
    ['خواب',u.rooms?F(u.rooms):'—'],
    ['موقعیت',u.face||'—'],
    ['پارکینگ',unitParkLabel(u)],
    ['انباری',unitStoreLabel(u)],
    ['تحویل',unitHandLabel(u)],
  ];
  const write=canAct('proj_write');
  return `<div class="bk on" onclick="setPddSel('${u.id}')"></div>
  <section class="card pn pn-unit" aria-label="جزئیات واحد ${esc(u.no)}">
    <div class="pn-h"><div><small>${esc(p.name)} · ${esc(u.kind||'—')}</small><h3>واحد ${esc(u.no||'—')}</h3></div><div style="display:flex;gap:8px;align-items:center"><span class="bd ${u.st}">${UST[u.st]}</span><button type="button" class="btn xs" onclick="setPddSel('${u.id}')" aria-label="بستن">${pddIcon('x',18,2)}</button></div></div>
    <div class="holder"><div><b>${hasH?esc(holder):'بدون مالک'}</b><small>${u.st==='res'?'رزروکننده':u.st==='sold'?'مالک':'این واحد هنوز آزاد است'}</small></div></div>
    <div class="pn-price num"><small>قیمت تکمیل‌شده</small><b>${money(total||totalRaw)}<em>تومان</em></b><div class="sub"><span>${ppm?'هر متر '+money(ppm):'—'}</span><span>${totalRaw?'خام: '+pddB(totalRaw)+' میلیارد':'خام: —'}</span></div></div>
    <dl class="dl">${facts.map(([a,b])=>`<div><dt>${a}</dt><dd class="num">${esc(b)}</dd></div>`).join('')}</dl>
    ${write?`<div class="acts"><button type="button" class="btn pri" onclick="editU('${u.id}')">${pddIcon('edit',15,1.8)}ویرایش</button><button type="button" class="btn" onclick="dupU('${u.id}')">${pddIcon('copy',15,1.8)}ساخت مشابه</button><button type="button" class="btn ghost-d icon" style="flex:none" onclick="delU('${u.id}')" aria-label="حذف واحد">${pddIcon('trash',16,1.7)}</button></div>`:''}
  </section>`;
}

/* ===== bulk wizard ===== */
let PDD_WIZ=null;
function pddFLabel(n){return n===0?'همکف':n<0?'منفی '+F(Math.abs(n)):'طبقه '+F(n)}
function pddNumOf(v){return Number(N(String(v||'')).replace(/\D/g,''))||0}
function pddTplFrom(u){
  if(!u)return{kind:'مسکونی',area:'',rooms:2,face:'جنوبی',parking:1,storage:0,ppm:0,ppmRaw:0};
  return{
    kind:u.kind||'مسکونی',area:num(u.area)||'',rooms:num(u.rooms)||0,face:u.face||'جنوبی',
    parking:u.parking||u.parkingCount?Math.max(1,num(u.parkingCount)||1):0,
    storage:u.storage||u.storageCount?num(u.storageArea)||0:0,
    ppm:num(u.ppm)||0,ppmRaw:num(u.ppmRaw)||0
  };
}
function pddNextIdx(p,floor,block){
  const on=(p.units||[]).filter(u=>pddFlNum(u.floor)===floor&&String(u.block||'')===String(block||'')).map(u=>pddNumOf(u.no)%100);
  return on.length?Math.max(...on)+1:1;
}
function pddOpenWiz(o={}){
  if(!canAct('proj_write')||!op('unit_change'))return toast('اجازه تغییر واحد را ندارید');
  const p=proj(V.id);if(!p)return;
  const units=p.units||[];
  const base=units.find(u=>u.id===o.unitId)||null;
  const floor=o.floor!=null?o.floor:(base?pddFlNum(base.floor):1);
  const blocks=pddBlocks(units);
  const block=o.block||(base?base.block:(V.blk&&V.blk!=='all'?V.blk:(blocks[0]||'A')));
  const ref=base||units.find(u=>pddFlNum(u.floor)===floor&&String(u.block||'')===String(block))||units.find(u=>pddFlNum(u.floor)===floor)||units[0]||null;
  PDD_WIZ={
    scope:o.scope||'single',floor,from:o.scope==='range'?1:floor,to:o.scope==='range'?3:Math.min(20,floor+2),
    floors:6,ground:false,block,per:o.per||2,pattern:'floor',start:pddNextIdx(p,floor,block),
    prefix:'',suffix:'',tpl:pddTplFrom(ref),step:0,skipDup:true,over:{}
  };
  V.pddWiz=true;remember();render();
}
function pddCloseWiz(){
  const back=V.pddReturnBlock;V.pddReturnBlock=null;
  PDD_WIZ=null;V.pddWiz=false;remember();render();
  if(back)requestAnimationFrame(()=>pddEditBlock(back));
}
function pddWizFloors(w){
  if(w.scope==='single')return [w.floor];
  if(w.scope==='range'){const a=Math.min(w.from,w.to),b=Math.max(w.from,w.to);return Array.from({length:b-a+1},(_,i)=>a+i)}
  const r=[];if(w.ground)r.push(0);for(let i=1;i<=w.floors;i++)r.push(i);return r;
}
function pddWizGen(p,w){
  const out=[],fl=pddWizFloors(w).sort((a,b)=>a-b),minF=fl.length?fl[0]:0,LET='ABCDEFGHIJKLMNOPQRSTUVWXYZ';let seq=w.start;
  fl.forEach(f=>{for(let i=0;i<w.per;i++){
    const idx=w.start+i;let core;
    if(w.pattern==='seq')core=F(seq++);
    else if(w.pattern==='letter')core=(f===0?'P':F(f))+LET[(w.start-1+i)%26];
    else core=f===0?'P'+F(idx):F(f*100+idx);
    const key=f+'|'+i,ov=w.over[key]||{},area=ov.area||w.tpl.area;
    const ppm=Math.round((w.tpl.ppm||0)*(1+w.step/100*(f-minF)))||0;
    const ppmRaw=w.tpl.ppmRaw||0;
    out.push({key,floor:f,no:ov.no||(w.prefix+core+w.suffix),area,ppm,ppmRaw,total:Math.round(area*ppm),totalRaw:Math.round(area*ppmRaw),skip:!!ov.skip,ed:!!(ov.no||ov.area)});
  }});
  const seen={};
  out.forEach(u=>{
    const k=N(u.no);
    u.exists=unitNoConflict(p,u.no,w.block);
    u.dup=u.exists||!!seen[k];
    seen[k]=true;
  });
  return out;
}
function pddWizEff(w,g){return g.filter(u=>!u.skip&&!(w.skipDup&&u.dup))}
function pddWizOpt(arr,sel,fn=x=>x){return arr.map(x=>`<option value="${x}" ${String(x)===String(sel)?'selected':''}>${fn(x)}</option>`).join('')}
function pddWizSyncFromDom(){
  const w=PDD_WIZ;if(!w)return;
  const $=id=>document.querySelector('#pddWz '+id);
  if(!$('.wz-form'))return;
  w.floor=pddNumOf($('#w_floor')?.value);w.from=pddNumOf($('#w_from')?.value);w.to=pddNumOf($('#w_to')?.value);
  w.floors=pddNumOf($('#w_floors')?.value)||1;w.ground=!!$('#w_ground')?.checked;w.block=$('#w_block')?.value||w.block;
  w.pattern=$('#w_pat')?.value||'floor';w.start=Math.max(1,pddNumOf($('#w_start')?.value)||1);
  w.prefix=($('#w_pre')?.value||'').trim();w.suffix=($('#w_suf')?.value||'').trim();
  const t=w.tpl;t.area=pddNumOf($('#w_area')?.value);t.rooms=pddNumOf($('#w_rooms')?.value);
  t.face=$('#w_face')?.value||t.face;t.parking=pddNumOf($('#w_park')?.value);t.storage=pddNumOf($('#w_sto')?.value);
  t.ppm=num($('#w_ppm')?.value)||0;t.ppmRaw=num($('#w_raw')?.value)||0;w.step=pddNumOf($('#w_step')?.value);w.skipDup=!!$('#w_skip')?.checked;
}
function pddWizRefresh(){
  const p=proj(V.id),w=PDD_WIZ;if(!p||!w)return;
  pddWizSyncFromDom();
  const g=pddWizGen(p,w),eff=pddWizEff(w,g),byF={};
  g.forEach(u=>(byF[u.floor]=byF[u.floor]||[]).push(u));
  const fls=Object.keys(byF).map(Number).sort((a,b)=>b-a);
  const body=document.getElementById('pvBody');
  if(body)body.innerHTML=g.length?fls.map(f=>`<div class="pv-fl"><span>${pddFLabel(f)}</span><div class="pv-ts">${byF[f].map(u=>`<button type="button" class="pv-t num ${u.dup?'dup':''} ${u.skip||(w.skipDup&&u.dup)?'skip':''} ${u.ed?'ed':''}" onclick="pddEditPv('${u.key}')" title="${u.exists?'این شماره در بلوک وجود دارد':u.dup?'شماره‌ی تکراری':'ویرایش این واحد'}">${esc(u.no)}<small>${F(u.area)} م²</small></button>`).join('')}</div></div>`).join(''):'<div class="pv-e">واحدی برای ساخت تنظیم نشده است.</div>';
  const area=eff.reduce((a,u)=>a+u.area,0),val=eff.reduce((a,u)=>a+u.total,0),dups=g.filter(u=>u.dup&&!u.skip).length;
  const cnt=document.getElementById('pvCount');if(cnt)cnt.textContent=`${F(eff.length)} واحد در ${F(new Set(eff.map(u=>u.floor)).size)} طبقه`;
  const sumEl=document.getElementById('pvSum');
  if(sumEl)sumEl.innerHTML=`<dl class="dl num"><div><dt>متراژ کل</dt><dd>${money(area)}<em>متر مربع</em></dd></div><div><dt>ارزش تکمیل‌شده</dt><dd>${pddB(val)}<em>میلیارد تومان</em></dd></div>${dups?`<div><dt style="color:var(--bad)">شماره‌ی تکراری</dt><dd style="color:var(--bad)">${F(dups)} مورد ${w.skipDup?'(رد می‌شود)':''}</dd></div>`:''}</dl>`;
  const sm=g.slice(0,3).map(u=>u.no);
  const sample=document.getElementById('wzSample');
  if(sample)sample.innerHTML=sm.length?`نمونه شماره‌ها: <b>${sm.map(esc).join('، ')}${g.length>3?' …':''}</b> ${g.length>3?`<span style="color:var(--mut)">تا ${esc(g[g.length-1].no)}</span>`:''}`:'—';
  const per=document.getElementById('w_per');if(per)per.textContent=F(w.per);
  const go=document.getElementById('wzGo');if(go){go.textContent=eff.length?`ساخت ${F(eff.length)} واحد`:'ساخت واحد';go.disabled=!eff.length}
  const msg=document.getElementById('wzMsg');
  if(msg)msg.innerHTML=eff.length?`<b>${F(eff.length)} واحد جدید</b> در بلوک ${esc(w.block)} · ${pddB(val)} میلیارد تومان${dups&&!w.skipDup?` · <em>${F(dups)} شماره‌ی تکراری</em>`:''}`:'<span style="color:var(--mut)">با تغییر تنظیمات، پیش‌نمایش به‌روز می‌شود.</span>';
}
function pddSetWizScope(k){if(!PDD_WIZ)return;PDD_WIZ.scope=k;render()}
function pddSetWizKind(k){if(!PDD_WIZ)return;PDD_WIZ.tpl.kind=k;render()}
function pddWizStep(d){if(!PDD_WIZ)return;PDD_WIZ.per=Math.min(20,Math.max(1,PDD_WIZ.per+d));render()}
function pddEditPv(key){
  const p=proj(V.id),w=PDD_WIZ;if(!p||!w)return;
  const g=pddWizGen(p,w),u=g.find(x=>x.key===key);if(!u)return;
  form('ویرایش واحد '+u.no,[
    {k:'no',l:'شماره واحد',r:1,d:u.no},
    {k:'area',l:'متراژ (متر مربع)',r:1,d:u.area},
    {k:'skip',l:'این واحد ساخته شود؟',t:'select',o:[['0','بله، ساخته شود'],['1','نه، از لیست حذف شود']],d:u.skip?'1':'0'}
  ],{_okLabel:'ذخیره'},v=>{
    const no=String(v.no||'').trim(),ar=num(v.area),sk=v.skip==='1';
    if(!no){toast('شماره واحد را وارد کنید');return false}
    const areaProblem=typeof unitAreaProblem==='function'?unitAreaProblem(v.area):(!String(v.area||'').trim()?'متراژ را وارد کنید':(!ar?'متراژ صفر است':''));
    if(areaProblem){toast(areaProblem);return false}
    const ov=w.over[key]=w.over[key]||{};
    ov.skip=sk;
    const baseNo=pddWizGen(p,{...w,over:{}}).find(x=>x.key===key)?.no;
    ov.no=N(no)!==N(baseNo)?no:undefined;
    ov.area=ar!==w.tpl.area?ar:undefined;
    render();
  });
}
async function pddWizCreate(){
  const p=proj(V.id),w=PDD_WIZ;if(!p||!w)return;
  if(!op('unit_change'))return toast('اجازه تغییر واحد را ندارید');
  pddWizSyncFromDom();
  const areaProblem=typeof unitAreaProblem==='function'?unitAreaProblem(document.querySelector('#w_area')?.value):'';
  if(areaProblem)return toast(areaProblem);
  const g=pddWizGen(p,w),eff=pddWizEff(w,g);if(!eff.length)return;
  const area=eff.reduce((a,u)=>a+u.area,0),val=eff.reduce((a,u)=>a+u.total,0);
  const floors=[...new Set(eff.map(u=>u.floor))].sort((a,b)=>a-b);
  if(!eff.some(u=>u.ppm||u.ppmRaw||u.total||u.totalRaw)){
    toast('حداقل یکی از قیمت‌های متری را وارد کنید');
    return;
  }
  askConfirm({
    title:`${F(eff.length)} واحد ساخته شود؟`,
    body:`<p>واحدها به‌صورت «آزاد» به پروژه اضافه می‌شوند.</p><div class="confirm-summary"><p>بلوک ${esc(w.block)} — ${floors.length>1?pddFLabel(floors[0])+' تا '+pddFLabel(floors[floors.length-1]):pddFLabel(floors[0])}</p><p>${esc(eff[0].no)} تا ${esc(eff[eff.length-1].no)} — متراژ ${F(area)} م² — ارزش ${pddB(val)} میلیارد</p></div>`,
    okLabel:`ساخت ${F(eff.length)} واحد`
  },async()=>{
    const ids=[];
    const t=w.tpl;
    eff.forEach(u=>{
      const floorLabel=u.floor===0?'همکف':u.floor<0?'منفی '+Math.abs(u.floor):String(u.floor);
      const unit=cloneUnitData({
        no:u.no,floor:floorLabel,kind:t.kind,area:u.area,ppm:u.ppm,total:u.total,ppmRaw:u.ppmRaw||t.ppmRaw,totalRaw:u.totalRaw,
        block:w.block,rooms:t.kind==='تجاری'?0:t.rooms,face:t.face,
        parking:t.parking>0,parkingCount:t.parking||0,
        storage:t.storage>0,storageCount:t.storage>0?1:0,storageArea:t.storage||0,
        handReady:false,handDate:''
      },{st:'free'});
      p.units.push(unit);ids.push(unit.id);
    });
    const back=V.pddReturnBlock;V.pddReturnBlock=null;
    const blockName=w.block||back;
    V.pddFlash=ids;V.unitSel=null;UNIT_FILTER='all';V.unitQ='';V.blk='all';
    PDD_WIZ=null;V.pddWiz=false;
    render();
    const ok=await persistOk(`${F(ids.length)} واحد در پایگاه داده ذخیره شد`);
    setTimeout(()=>{V.pddFlash=[];},2800);
    if(ok&&back)requestAnimationFrame(()=>pddEditBlock(blockName));
    return ok;
  });
}
function pddWizHtml(p){
  const w=PDD_WIZ;if(!w)return'';
  const t=w.tpl,fl=Array.from({length:21},(_,i)=>i);
  const blocks=pddBlocks(p.units||[]);
  if(w.block&&!blocks.includes(w.block))blocks.push(w.block);
  if(!blocks.length)blocks.push(w.block||'A');
  const FACES=['جنوبی','شمالی','شرقی','غربی','—'];
  return `<div class="wz on" id="pddWz" data-scope="${w.scope}">
  <div class="wz-in"><div class="wz-top"><button type="button" class="btn" onclick="pddCloseWiz()">${pddIcon('chevR',16,2)}بازگشت</button><span class="wz-cr">پروژه ${esc(p.name)}<i>/</i>ساخت گروهی واحدها</span></div>
  <h1 class="wz-t">ساخت گروهی واحدهای مشابه</h1><p class="wz-s">مشخصات مشترک را یک‌بار وارد کنید؛ شماره‌ی هر واحد خودکار ساخته می‌شود و پیش‌نمایش را همان لحظه می‌بینید.</p>
  <div class="wz-grid"><div class="wz-form" data-scope="${w.scope}">
    <section class="card wc"><div class="wc-h"><span class="wc-n">۱</span><div><b>کجا بسازیم؟</b><small>برای یک طبقه، چند طبقه یا کل پروژه</small></div></div>
      <div class="seg full" role="group" aria-label="محدوده">${[['single','یک طبقه'],['range','چند طبقه'],['all','کل پروژه']].map(([k,l])=>`<button type="button" class="${w.scope===k?'cur':''}" onclick="pddSetWizScope('${k}')">${l}</button>`).join('')}</div>
      <div class="fg" style="margin-top:16px">
        <label class="fi w-single"><span>طبقه</span><select id="w_floor" onchange="pddWizRefresh()">${pddWizOpt(fl,w.floor,pddFLabel)}</select></label>
        <label class="fi w-range"><span>از طبقه</span><select id="w_from" onchange="pddWizRefresh()">${pddWizOpt(fl,w.from,pddFLabel)}</select></label>
        <label class="fi w-range"><span>تا طبقه</span><select id="w_to" onchange="pddWizRefresh()">${pddWizOpt(fl,w.to,pddFLabel)}</select></label>
        <label class="fi w-all"><span>تعداد طبقات</span><select id="w_floors" onchange="pddWizRefresh()">${pddWizOpt(Array.from({length:20},(_,i)=>i+1),w.floors,x=>F(x)+' طبقه')}</select></label>
        <label class="fi"><span>بلوک</span><select id="w_block" onchange="pddWizRefresh()">${blocks.map(b=>`<option value="${esc(b)}" ${b===w.block?'selected':''}>${esc(b==='همکف'?'همکف':'بلوک '+b)}</option>`).join('')}${blocks.includes(w.block)?'':`<option value="${esc(w.block)}" selected>${esc(w.block)}</option>`}</select></label>
        <div class="fi"><span>تعداد واحد در هر طبقه</span><div class="stp"><button type="button" onclick="pddWizStep(-1)" aria-label="کمتر">−</button><b id="w_per" class="num">${F(w.per)}</b><button type="button" onclick="pddWizStep(1)" aria-label="بیشتر">+</button></div></div>
      </div>
      <label class="chk w-all"><input type="checkbox" id="w_ground" ${w.ground?'checked':''} onchange="pddWizRefresh()">شامل همکف هم باشد</label></section>

    <section class="card wc"><div class="wc-h"><span class="wc-n">۲</span><div><b>شماره‌گذاری</b><small>تنها تفاوت واحدها، شناسه‌ی آن‌هاست</small></div></div>
      <div class="fg"><label class="fi"><span>الگوی شماره</span><select id="w_pat" onchange="pddWizRefresh()"><option value="floor" ${w.pattern==='floor'?'selected':''}>طبقه + ترتیب (۱۰۱، ۱۰۲، ۲۰۱)</option><option value="letter" ${w.pattern==='letter'?'selected':''}>طبقه + حرف (۱A، ۱B)</option><option value="seq" ${w.pattern==='seq'?'selected':''}>ترتیب پیوسته (۱، ۲، ۳)</option></select></label>
        <label class="fi"><span>شروع از شماره</span><input id="w_start" inputmode="numeric" value="${F(w.start)}" oninput="pddWizRefresh()"></label>
        <label class="fi"><span>پیشوند (اختیاری)</span><input id="w_pre" value="${esc(w.prefix)}" placeholder="مثلاً A-" oninput="pddWizRefresh()"></label>
        <label class="fi"><span>پسوند (اختیاری)</span><input id="w_suf" value="${esc(w.suffix)}" placeholder="—" oninput="pddWizRefresh()"></label></div>
      <div class="sample" id="wzSample"></div></section>

    <section class="card wc"><div class="wc-h"><span class="wc-n">۳</span><div><b>مشخصات مشترک</b><small>برای همه‌ی واحدهای ساخته‌شده یکسان است</small></div></div>
      <div class="seg full" role="group" aria-label="کاربری">${['مسکونی','تجاری','اداری'].map(k=>`<button type="button" class="${t.kind===k?'cur':''}" onclick="pddSetWizKind('${k}')">${k}</button>`).join('')}</div>
      <div class="fg c3" style="margin-top:16px"><label class="fi"><span>متراژ (متر مربع)</span><input id="w_area" inputmode="numeric" value="${t.area?F(t.area):''}" oninput="pddWizRefresh()"></label>
        <label class="fi"><span>اتاق خواب</span><select id="w_rooms" onchange="pddWizRefresh()">${pddWizOpt([0,1,2,3,4,5],t.rooms,x=>x?F(x):'ندارد')}</select></label>
        <label class="fi"><span>موقعیت</span><select id="w_face" onchange="pddWizRefresh()">${pddWizOpt(FACES,t.face)}</select></label></div>
      <div class="fg c3"><label class="fi"><span>پارکینگ</span><select id="w_park" onchange="pddWizRefresh()">${pddWizOpt([0,1,2,3,4],t.parking,x=>x?F(x)+' ماشین':'ندارد')}</select></label>
        <label class="fi"><span>انباری (متر مربع)</span><input id="w_sto" inputmode="numeric" value="${t.storage?F(t.storage):''}" placeholder="ندارد" oninput="pddWizRefresh()"></label><span></span></div></section>

    <section class="card wc"><div class="wc-h"><span class="wc-n">۴</span><div><b>قیمت‌گذاری</b><small>قیمت هر متر مربع؛ جمع کل از متراژ حساب می‌شود</small></div></div>
      <div class="fg"><label class="fi"><span>تکمیل‌شده (تومان / متر)</span><input id="w_ppm" inputmode="numeric" value="${t.ppm?esc(money(t.ppm)):''}" oninput="fmtIn(this);pddWizRefresh()"></label>
        <label class="fi"><span>خام شرکتی (تومان / متر)</span><input id="w_raw" inputmode="numeric" value="${t.ppmRaw?esc(money(t.ppmRaw)):''}" oninput="fmtIn(this);pddWizRefresh()"></label>
        <label class="fi"><span>افزایش قیمت در هر طبقه</span><select id="w_step" onchange="pddWizRefresh()">${pddWizOpt([0,1,2,3,5],w.step,x=>x?F(x)+'٪ به‌ازای هر طبقه':'بدون افزایش')}</select></label></div>
      <label class="chk"><input type="checkbox" id="w_skip" ${w.skipDup?'checked':''} onchange="pddWizRefresh()">شماره‌های تکراری ساخته نشوند</label></section>
  </div>
  <aside class="card pv" aria-label="پیش‌نمایش"><div class="pv-h"><b>پیش‌نمایش</b><small class="num" id="pvCount"></small></div><div class="pv-b" id="pvBody"></div><div class="pv-f" id="pvSum"></div></aside></div>
  <div class="wz-bar"><div class="wz-bar-in"><div class="sm-t num" id="wzMsg"></div><button type="button" class="btn" onclick="pddCloseWiz()">انصراف</button><button type="button" class="btn pri" id="wzGo" onclick="pddWizCreate()"></button></div></div>
  </div></div>`;
}

function pd(){
  const p=proj(V.id);if(!p)return projV();
  pddEnsure();
  if(UNIT_EDIT){const id=UNIT_EDIT;UNIT_EDIT=null;UNIT_DUP_HINT=null;requestAnimationFrame(()=>editU(id))}
  if(V.unitSel&&!(p.units||[]).some(u=>u.id===V.unitSel))V.unitSel=null;
  if(V.pddWiz&&PDD_WIZ){
    requestAnimationFrame(()=>pddWizRefresh());
    return `<div class="pdd-ui" dir="rtl">${pddWizHtml(p)}</div>`;
  }

  const units=p.units||[];
  const n=units.length,free=units.filter(u=>u.st==='free').length,res=units.filter(u=>u.st==='res').length,sold=units.filter(u=>u.st==='sold').length;
  const area=+sum(units,u=>+u.area||0).toFixed(2);
  const val=sum(units,u=>unitSaleTotal(u));
  const soldVal=sum(units.filter(u=>u.st==='sold'),u=>unitSaleTotal(u));
  const holders=holderMap();
  const flash=new Set(V.pddFlash||[]);
  const blocks=pddBlocks(units);
  const floorCount=new Set(units.map(u=>String(u.floor||'همکف').trim()||'همکف')).size;
  const shown=units.filter(u=>(V.blk==='all'||String(u.block||'')===V.blk)&&pddMatches(u,holders.get(p.id+'|'+u.id)||'')).length;
  const write=canAct('proj_write');

  const menu=write?[
    `<button type="button" role="menuitem" onclick="this.closest('details').open=false;editP()">${pddIcon('edit',16)}ویرایش مشخصات و حساب</button>`,
    '<hr>',
    `<button type="button" role="menuitem" class="x" onclick="this.closest('details').open=false;delP()">${pddIcon('trash',16)}حذف پروژه</button>`
  ].join(''):'';

  return `<div class="pdd-ui" dir="rtl">
<nav class="crumb noprint" aria-label="مسیر">
  <button type="button" onclick="go('proj')">${pddIcon('chevR',16,1.8)}پروژه‌ها</button>
  <i>/</i><span>پروژه ${esc(p.name)}</span>
</nav>
<article>
  <section class="card hero">
    <div class="hero-top">
      <div>
        <div class="kicker">پرونده پروژه</div>
        <h1>${esc(p.name)}</h1>
        <div class="addr">${pddIcon('pin',15)}<span>${esc(p.addr||'نشانی ثبت نشده')}</span></div>
        ${p.note?`<div class="note">${pddIcon('info',15)}<span>${esc(p.note)}</span></div>`:''}
        ${write?`<div class="hero-acts noprint">
          <details class="more-wrap">
            <summary class="btn pri">${pddIcon('plus',16,2)}واحد جدید${pddIcon('chevD',14,2.2)}</summary>
            <div class="pop" role="menu">
              <button type="button" role="menuitem" onclick="this.closest('details').open=false;addU()">${pddIcon('plus',16)}افزودن یک واحد</button>
              <button type="button" role="menuitem" onclick="this.closest('details').open=false;pddOpenWiz({scope:'range',per:4})">${pddIcon('layers',16)}ساخت گروهی واحدهای مشابه</button>
            </div>
          </details>
          <details class="more-wrap">
            <summary class="btn icon" aria-label="مدیریت پروژه">${pddIcon('dots',20,2.4)}</summary>
            <div class="pop" role="menu">${menu}</div>
          </details>
        </div>`:''}
      </div>
      ${pddRingHtml(sold,res,free)}
    </div>
    <div class="hs num">
      <div><small>ارزش تکمیل‌شده</small><b>${pddB(val)}<em>میلیارد</em></b></div>
      <div><small>ارزش فروخته‌شده</small><b>${pddB(soldVal)}<em>میلیارد</em></b></div>
      <div><small>ارزش باقی‌مانده</small><b>${pddB(val-soldVal)}<em>میلیارد</em></b></div>
      <div><small>متراژ کل</small><b>${F(area)}<em>متر مربع</em></b></div>
    </div>
  </section>

  <div class="body">
    <section class="card" style="overflow:hidden">
      <div class="pl-h"><div><h2>${V.view==='map'?'نقشه واحدها':'فهرست واحدها'}</h2><p class="pl-s num">${UNIT_FILTER==='all'&&!V.unitQ&&V.blk==='all'?`${F(n)} واحد · ${F(floorCount)} طبقه · ${F(blocks.length)} بلوک`:`${F(shown)} واحد از ${F(n)} مطابق فیلتر`}</p></div>
        <div class="pl-acts noprint"><div class="seg" role="group" aria-label="نحوه نمایش"><button type="button" class="${V.view==='map'?'cur':''}" onclick="setPddView('map')">نقشه</button><button type="button" class="${V.view==='list'?'cur':''}" onclick="setPddView('list')">فهرست</button></div>
          ${write?`<button type="button" class="btn sm pri" onclick="pddOpenWiz({scope:'range',per:4})">${pddIcon('layers',15,1.8)}ساخت گروهی</button>`:''}</div></div>
      <div class="pl-tb noprint">
        <div class="st-seg" role="group" aria-label="وضعیت">${[['all','همه',n],['sold','فروخته',sold],['res','رزرو',res],['free','آزاد',free]].map(([k,l,c])=>`<button type="button" class="${UNIT_FILTER===k?'cur':''}" onclick="setPddFilt('${k}')" aria-pressed="${UNIT_FILTER===k}"><span class="d ${k}"></span>${l}<small class="num">${F(c)}</small></button>`).join('')}</div>
        <div class="pl-r"><select class="sel" aria-label="بلوک" onchange="setPddBlk(this.value)"><option value="all">همه بلوک‌ها</option>${blocks.map(b=>`<option value="${esc(b)}" ${V.blk===b?'selected':''}>${esc(b==='همکف'?'همکف':'بلوک '+b)}</option>`).join('')}</select>
          <label class="search">${pddIcon('search',15)}<input id="pddQ" type="search" value="${esc(V.unitQ||'')}" placeholder="جستجو…" aria-label="جستجو" oninput="setPddQ(this.value)"></label></div>
      </div>
      <div id="planBody">${pddPlanBody(p,holders,flash)}</div>
    </section>
    <aside class="side" id="side">${pddPanelHtml(p,holders)}</aside>
  </div>
</article>
</div>`;
}
