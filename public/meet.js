const MEET_KIND={visit:'بازدید ملک',meeting:'جلسه حضوری',call:'تماس تلفنی',signing:'امضای قرارداد',follow:'پیگیری',other:'سایر'};
const MEET_ST={scheduled:'برنامه‌ریزی‌شده',confirmed:'تأییدشده',done:'انجام‌شده',cancelled:'لغوشده',noshow:'عدم حضور'};
const MEET_PLACE={office:'دفتر شرکت',project:'محل پروژه',customer:'محل مشتری',online:'آنلاین / تلفنی',other:'سایر'};
const MEET_WD=['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
let MEET_UI={view:'month',month:'',day:'',openDay:'',q:'',status:'all',scope:'all',sel:'',menu:false,pending:''};

function canMeet(){return can('meet')||canAct('meet_write')||can('write')}
function canMeetWrite(){return canAct('meet_write')||can('write')}
function meetRows(){return Array.isArray(S.appointments)?S.appointments:[]}
function meetOf(id){return meetRows().find(x=>x.id===id)}
function meetOpen(row){return row&&row.status!=='done'&&row.status!=='cancelled'&&row.status!=='noshow'}
function meetMins(t){const n=normTime(t);if(!n)return null;const [h,m]=n.split(':').map(Number);return h*60+m}
function meetEnd(row){return meetMins(row.end)??((meetMins(row.start)??0)+60)}
function meetWhen(row){const t=row.start?F(row.start)+(row.end?' تا '+F(row.end):''):'';return (row.date?F(row.date):'—')+(t?' · '+t:'')}
function meetWho(row){return row.whoName||(row.cust&&cust(row.cust).name)||(S.leads.find(l=>l.id===row.lead)||{}).name||'—'}
function meetPlace(row){return row.place||MEET_PLACE[row.placeKind]||'—'}
function meetCode(row){if(row.status==='done')return 'd';if(row.status==='cancelled'||row.status==='noshow')return 'c';return 'u'}
function meetMark(row){return {d:'✓',u:'●',c:'✕'}[meetCode(row)]}
function meetFace(row){return {d:'انجام‌شده',u:'پیش رو',c:'لغوشده'}[meetCode(row)]}
function meetJoin(names){const a=names.filter(Boolean);if(!a.length)return '—';if(a.length===1)return a[0];return a.slice(0,-1).join('، ')+' و '+a[a.length-1]}
function meetTeam(row){return meetJoin([row.host,...String(row.guests||'').split(/[،,]/).map(s=>s.trim()).filter(Boolean)])}
function meetPerson(row){return meetWho(row)}
function meetDayLabel(date){const [y,m,d]=pj(date);return MEET_WD[(toDate(date).getDay()+1)%7]+' '+F(d)+' '+MN[m-1]}
function meetEnsureUi(){
  const t=todayJ();
  if(!MEET_UI.month){const [y,m]=pj(t);MEET_UI.month=fj(y,m,1)}
  if(!MEET_UI.day)MEET_UI.day=t;
}
function meetSameName(a,b){return N(String(a||'').trim()).toLowerCase()===N(String(b||'').trim()).toLowerCase()&&!!String(a||'').trim()}
function meetMine(row){
  const id=String(ME.id||'');
  if(id&&row.hostId&&String(row.hostId)===id)return true;
  const names=[actor(),ME.name,ME.username,S.me].filter(Boolean);
  if(names.some(n=>meetSameName(row.host,n)))return true;
  const guests=String(row.guests||'').split(/[،,]/).map(s=>s.trim()).filter(Boolean);
  return guests.some(g=>names.some(n=>meetSameName(g,n)));
}
function meetInScope(row){return MEET_UI.scope!=='mine'||meetMine(row)}
function meetMatch(row){
  const ui=MEET_UI,qq=N(ui.q||'').trim().toLowerCase();
  if(!meetInScope(row))return false;
  if(ui.status==='upcoming'&&meetCode(row)!=='u')return false;
  if(ui.status==='done'&&meetCode(row)!=='d')return false;
  if(ui.status==='cancelled'&&meetCode(row)!=='c')return false;
  if(!qq)return true;
  const hay=N([row.title,meetWho(row),meetPerson(row),row.whoPhone,row.host,row.guests,meetTeam(row),row.place,row.note,row.result,(proj(row.proj)||{}).name,MEET_KIND[row.kind],MEET_ST[row.status],meetFace(row)].join(' ')).toLowerCase();
  return hay.includes(qq);
}
function meetFiltered(){return meetRows().filter(meetMatch).sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.start||'').localeCompare(String(b.start||''))||String(a.title).localeCompare(String(b.title),'fa'))}
function meetMonthRows(){meetEnsureUi();const prefix=MEET_UI.month.slice(0,7);return meetFiltered().filter(r=>String(r.date||'').slice(0,7)===prefix)}
function meetConflicts(row,exceptId){
  if(!row?.date||!row.host||!meetOpen(row))return [];
  const a0=meetMins(row.start);if(a0==null)return [];
  const a1=meetEnd(row);
  return meetRows().filter(x=>x.id!==exceptId&&x.host===row.host&&x.date===row.date&&meetOpen(x)).filter(x=>{
    const b0=meetMins(x.start);if(b0==null)return false;
    return a0<meetEnd(x)&&b0<a1;
  });
}
function meetLog(row,text){
  if(!Array.isArray(row.log))row.log=[];
  row.log.unshift({d:todayJ(),h:nowHM(),by:actor(),t:text});
  row.log=row.log.slice(0,200);
}
function meetHosts(){
  const names=new Set(meetRows().map(r=>r.host).filter(Boolean));
  for(const u of (DIR_USERS.length?DIR_USERS:USERS))if(u.name||u.username)names.add(u.name||u.username);
  if(actor())names.add(actor());
  return [...names].sort((a,b)=>a.localeCompare(b,'fa'));
}
function meetProjOpts(){return [['','— بدون پروژه —'],...S.projects.map(p=>[p.id,p.name])]}
function meetUnitOpts(pid){
  const units=(proj(pid)||{units:[]}).units||[];
  return [['','— بدون واحد —'],...units.map(u=>[u.id,'واحد '+(u.no||'بدون شماره')+(u.floor?' · طبقه '+u.floor:'')])];
}
function setMeetUi(patch){Object.assign(MEET_UI,patch);render();const q=$('#meetQ');if(q&&patch.q!=null){q.focus();q.setSelectionRange(q.value.length,q.value.length)}}
function meetShift(dir){
  meetEnsureUi();
  const [y,m]=pj(MEET_UI.month);
  let nm=m+dir,ny=y;if(nm<1){nm=12;ny--}if(nm>12){nm=1;ny++}
  MEET_UI.month=fj(ny,nm,1);
  if(MEET_UI.day.slice(0,7)!==MEET_UI.month.slice(0,7))MEET_UI.day=MEET_UI.month;
  render();
}
function meetToday(){const t=todayJ();const [y,m]=pj(t);MEET_UI.month=fj(y,m,1);MEET_UI.day=t;render()}
function meetPickDay(d){MEET_UI.day=d;MEET_UI.openDay=d;const [y,m]=pj(d);MEET_UI.month=fj(y,m,1);render()}
function meetCloseDay(){MEET_UI.openDay='';render()}
function meetShow(id){MEET_UI.sel=id;MEET_UI.menu=false;MEET_UI.pending='';render()}
function meetHide(){MEET_UI.sel='';MEET_UI.menu=false;MEET_UI.pending='';if(V.n==='mv')go('meet');else render()}
function meetToggleMenu(){MEET_UI.menu=!MEET_UI.menu;MEET_UI.pending='';render()}
function meetCloseMenu(){MEET_UI.menu=false;MEET_UI.pending='';render()}
function meetAskStatus(code){MEET_UI.pending=code;MEET_UI.menu=true;render()}
function meetCancelAsk(){MEET_UI.pending='';MEET_UI.menu=true;render()}
function meetConfirmStatus(){
  const row=meetOf(MEET_UI.sel),code=MEET_UI.pending;MEET_UI.pending='';
  if(!row||!code)return render();
  const status=code==='d'?'done':code==='c'?'cancelled':'scheduled';
  MEET_UI.menu=false;
  setMeetStatus(row.id,status);
}

function meetPad(n){return String(n).padStart(2,'0')}
function meetTimeParts(t,fallback){
  const n=normTime(t)||fallback||'10:00';
  const [h,m]=n.split(':');
  return {h,m};
}
function meetTimesHtml(start,end){
  const pick=(key,label,value,required,fallback)=>{
    const p=meetTimeParts(value,fallback);
    const hours=Array.from({length:24},(_,i)=>meetPad(i)).map(h=>`<option value="${h}"${h===p.h?' selected':''}>${F(h)}</option>`).join('');
    const mins=Array.from({length:60},(_,i)=>meetPad(i));
    if(!mins.includes(p.m))mins.push(p.m);
    const minutes=mins.map(m=>`<option value="${m}"${m===p.m?' selected':''}>${F(m)}</option>`).join('');
    return `<div class="meet-time" data-meet-time="${key}"><span class="fl">${esc(label)}${required?'<i class="rq" title="الزامی">*</i>':''}</span><div class="meet-time-row"><label><span>دقیقه</span><select data-part="m" aria-label="${esc(label)}، دقیقه">${minutes}</select></label><span class="meet-time-sep" aria-hidden="true">:</span><label><span>ساعت</span><select data-part="h" aria-label="${esc(label)}، ساعت">${hours}</select></label></div><input type="hidden" name="${key}" value="${p.h}:${p.m}"></div>`;
  };
  return `<div class="meet-times">${pick('start','ساعت شروع',start,true,'10:00')}<div class="meet-time-to" aria-hidden="true">تا</div>${pick('end','ساعت پایان',end,false,'11:00')}<p class="meet-time-dur" id="meetDur"></p></div>`;
}
function meetBindTimes(m){
  if(!m)return;
  const hidden=key=>m.querySelector(`input[type=hidden][name=${key}]`);
  const sync=()=>{
    m.querySelectorAll('[data-meet-time]').forEach(box=>{
      const h=box.querySelector('[data-part=h]')?.value||'00';
      const min=box.querySelector('[data-part=m]')?.value||'00';
      const input=box.querySelector('input[type=hidden]');
      if(input)input.value=h+':'+min;
    });
    const start=hidden('start')?.value,end=hidden('end')?.value,dur=m.querySelector('#meetDur');
    if(!dur)return;
    const a=meetMins(start),b=meetMins(end);
    if(a==null){dur.textContent='';return}
    if(!end){dur.textContent='';return}
    if(b==null||b<=a){dur.textContent='ساعت پایان باید بعد از شروع باشد.';dur.classList.add('is-bad');return}
    dur.classList.remove('is-bad');
    const d=b-a,hh=Math.floor(d/60),mm=d%60;
    dur.textContent='مدت جلسه: '+(hh?F(hh)+' ساعت':'')+(hh&&mm?' و ':'')+(mm?F(mm)+' دقیقه':'');
  };
  const bumpEnd=()=>{
    const start=hidden('start')?.value,end=hidden('end')?.value,box=m.querySelector('[data-meet-time=end]');
    if(!start||!box)return;
    if(end&&meetMins(end)>meetMins(start))return;
    const next=Math.min(23*60+55,(meetMins(start)||0)+60);
    box.querySelector('[data-part=h]').value=meetPad(Math.floor(next/60));
    box.querySelector('[data-part=m]').value=meetPad(next%60);
  };
  m.querySelectorAll('[data-meet-time] select').forEach(sel=>{
    sel.onchange=()=>{
      sync();
      if(sel.closest('[data-meet-time=start]'))bumpEnd();
      sync();
    };
  });
  sync();
}
function meetForm(editing,pre){
  if(!canMeetWrite())return toast(editing?'اجازه ویرایش قرار ملاقات ندارید':'اجازه ثبت قرار ملاقات ندارید');
  if(editing&&!op('meet_edit'))return toast('اجازه ویرایش قرار ملاقات ندارید');
  if(!editing&&!op('meet_create'))return toast('اجازه ثبت قرار ملاقات ندارید');
  loadDirectory().catch(()=>{});
  const init={
    title:'',kind:'meeting',status:'scheduled',date:MEET_UI.day||todayJ(),start:'10:00',end:'11:00',
    whoName:'',host:actor(),guests:'',placeKind:'office',place:'',proj:pre?.proj||'',unit:pre?.unit||'',note:'',result:'',
    ...(editing||{}),...(pre||{}),
    _boxClass:'box-wide',_sub:editing?'زمان، طرف ملاقات، محل و مسئول را به‌روز کنید.':'زمان، طرف ملاقات، محل و مسئول جلسه را مشخص کنید.',
    _okLabel:editing?'ذخیره قرار':'ثبت قرار ملاقات'
  };
  if(!init.whoName&&init.cust){const c=S.customers.find(x=>x.id===init.cust);if(c)init.whoName=c.name}
  if(!init.whoName&&init.lead){const l=S.leads.find(x=>x.id===init.lead);if(l){init.whoName=l.name;if(l.proj&&!init.proj)init.proj=l.proj}}
  const fields=[
    {k:'title',l:'عنوان قرار',r:1,w:1,p:'مثلاً بازدید واحد ۱۲'},
    {k:'kind',l:'نوع قرار',t:'select',o:Object.entries(MEET_KIND)},
    {k:'status',l:'وضعیت',t:'select',o:Object.entries(MEET_ST)},
    {k:'date',l:'تاریخ',r:1,j:1,w:1},
    {t:'html',html:meetTimesHtml(init.start,init.end)},
    {k:'whoName',l:'طرف ملاقات',r:1,w:1,p:'نام را بنویسید'},
    dlgSection('میزبان و محل'),
    {k:'host',l:'میزبان / کارشناس',t:'select',o:meetHosts().map(n=>[n,n]),r:1},
    {k:'guests',l:'سایر حاضرین',w:1,p:'نام افراد دیگر، با ویرگول'},
    {k:'placeKind',l:'نوع محل',t:'select',o:Object.entries(MEET_PLACE)},
    {k:'place',l:'نشانی یا محل دقیق',w:1,p:'دفتر، پروژه، لینک جلسه…'},
    {k:'proj',l:'پروژه مرتبط',t:'search',o:meetProjOpts(),on:m=>meetFillUnits(m)},
    {k:'unit',l:'واحد',t:'select',o:meetUnitOpts(init.proj)},
    {k:'note',l:'یادداشت هماهنگی',t:'area',w:1},
    ...(editing?[{k:'result',l:'نتیجه جلسه',t:'area',w:1}]:[])
  ];
  form(editing?'ویرایش قرار ملاقات':'قرار ملاقات جدید',fields,init,v=>saveMeet(editing,v,pre));
  requestAnimationFrame(()=>{const m=$('#modal');if(m){meetBindTimes(m);meetFillUnits(m)}});
}
function meetFillUnits(m){
  const pid=m.querySelector('[name=proj]')?.value||'';
  const sel=m.querySelector('select[name=unit]');if(!sel)return;
  const cur=sel.value;
  sel.innerHTML=meetUnitOpts(pid).map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('');
  sel.value=[...sel.options].some(o=>o.value===cur)?cur:'';
}
function saveMeet(editing,v,pre){
  const date=normJ(v.date);if(!date){toast('تاریخ معتبر نیست');return false}
  const modal=$('#modal');
  const start=normTime(v.start||modal?.querySelector('input[name=start]')?.value);if(!start){toast('ساعت شروع را انتخاب کنید');return false}
  const endRaw=v.end||modal?.querySelector('input[name=end]')?.value||'';
  const end=endRaw?normTime(endRaw):'';
  if(endRaw&&!end){toast('ساعت پایان معتبر نیست');return false}
  if(end&&end<start){toast('ساعت پایان باید بعد از شروع باشد');return false}
  const whoName=String(v.whoName||'').trim();
  if(!whoName){toast('نام طرف ملاقات را وارد کنید');return false}
  const custId=String(editing?.cust||pre?.cust||'');
  const leadId=String(editing?.lead||pre?.lead||'');
  const withKind=editing?.withKind||(custId?'cust':leadId?'lead':'other');
  const whoPhone=editing?.whoPhone||'';
  const host=String(v.host||actor()).trim();
  const hostUser=(DIR_USERS.length?DIR_USERS:USERS).find(u=>(u.name||u.username)===host);
  const row={
    title:String(v.title||'').trim(),kind:MEET_KIND[v.kind]?v.kind:'meeting',date,start,end,
    place:String(v.place||'').trim(),placeKind:MEET_PLACE[v.placeKind]?v.placeKind:'office',
    status:MEET_ST[v.status]?v.status:'scheduled',withKind,cust:custId,lead:leadId,whoName,whoPhone,
    host,hostId:hostUser?.id||'',guests:String(v.guests||'').trim(),
    proj:String(v.proj||''),unit:String(v.unit||''),note:String(v.note||'').trim(),
    result:String(v.result||editing?.result||'').trim(),by:editing?.by||actor(),log:editing?.log||[]
  };
  if(!row.title){toast('عنوان قرار را وارد کنید');return false}
  const clash=meetConflicts({...row,id:editing?.id},editing?.id);
  const commit=()=>{
    if(editing){
      const cur=meetOf(editing.id);if(!cur)return toast('این قرار پیدا نشد');
      const changed=cur.date!==row.date||cur.start!==row.start||cur.end!==row.end;
      Object.assign(cur,row);
      meetLog(cur,changed?'زمان قرار تغییر کرد':'مشخصات قرار ویرایش شد');
      save();render();toast('قرار ملاقات ذخیره شد');
    }else{
      const created={id:uid(),...row,log:[]};
      meetLog(created,'قرار ملاقات ثبت شد');
      if(!Array.isArray(S.appointments))S.appointments=[];
      S.appointments.push(created);
      MEET_UI.day=created.date;const [y,m]=pj(created.date);MEET_UI.month=fj(y,m,1);
      save();render();toast('قرار ملاقات ثبت شد');
    }
  };
  if(clash.length){
    askConfirm({title:'تداخل زمانی میزبان',body:`<p>برای <b>${esc(host)}</b> در این بازه قرار دیگری ثبت شده است.</p>`,items:clash.map(x=>meetWhen(x)+' — '+x.title+' با '+meetWho(x)),okLabel:'با این حال ذخیره شود',warn:true},()=>{commit();return true});
    return false;
  }
  commit();
}
function addMeet(pre){meetForm(null,pre||{})}
function editMeet(id){const row=meetOf(id);if(!row)return;MEET_UI.menu=false;MEET_UI.pending='';render();meetForm(row)}
function setMeetStatus(id,status){
  if(!canMeetWrite()||!op('meet_status'))return toast('اجازه تغییر وضعیت ندارید');
  const row=meetOf(id);if(!row||!MEET_ST[status])return;
  MEET_UI.menu=false;MEET_UI.pending='';
  if(status==='done'){
    form('ثبت نتیجه جلسه',[{k:'result',l:'نتیجه و جمع‌بندی',t:'area',w:1,r:1}],{result:row.result||'',_okLabel:'ثبت انجام'},v=>{
      row.status='done';row.result=String(v.result||'').trim();meetLog(row,'جلسه انجام شد');save();render();toast('نتیجه جلسه ثبت شد');
    });
    return;
  }
  row.status=status;meetLog(row,'وضعیت به «'+MEET_ST[status]+'» تغییر کرد');save();render();toast('وضعیت به‌روز شد');
}
function delMeet(id){
  if(!canMeetWrite()||!op('meet_remove'))return toast('اجازه حذف قرار ملاقات ندارید');
  const row=meetOf(id);if(!row)return;
  MEET_UI.menu=false;MEET_UI.pending='';render();
  askConfirm({title:'حذف قرار ملاقات',body:`<p>قرار <b>${esc(row.title)}</b> با ${esc(meetWho(row))} حذف شود؟</p>`,okLabel:'بله، حذف شود',danger:true},async()=>{
    S.appointments=meetRows().filter(x=>x.id!==id);
    if(!await persistOk())return false;
    MEET_UI.sel='';MEET_UI.menu=false;MEET_UI.pending='';
    if(V.n==='mv')go('meet');else render();
    toast('قرار ملاقات حذف شد');return true;
  });
}
function meetEventBtn(row){
  const code=meetCode(row);
  return `<span class="ev ${code}"><i>${meetMark(row)}</i><span><span class="t">${esc(row.title)}</span><span class="h num">${row.start?F(row.start):''}</span></span></span>`;
}
function meetCalCell(date,items,{out=false,today=false}={}){
  const [,,d]=pj(date),month=pj(date)[1];
  const label=out?`${F(d)} ماه مجاور`:`${F(d)} ${MN[month-1]}، ${F(items.length)} قرار`;
  const num=today?F(d)+' - امروز':F(d);
  const extra=items.slice(0,2).map(meetEventBtn).join('')+(items.length>2?`<span class="more">${F(items.length-2)} مورد دیگر</span>`:'');
  return `<button type="button" class="cell${out?' out':''}${today?' today':''}" aria-label="${label}" onclick="meetPickDay('${date}')"><span class="day-num num">${num}</span>${extra}</button>`;
}
function meetMonthHtml(list){
  meetEnsureUi();
  const [y,m]=pj(MEET_UI.month),len=mlen(y,m),first=(toDate(fj(y,m,1)).getDay()+1)%7,today=todayJ();
  const byDay=new Map();
  for(const row of list){if(!byDay.has(row.date))byDay.set(row.date,[]);byDay.get(row.date).push(row)}
  let cells=MEET_WD.map(w=>`<div class="wd">${w}</div>`).join('');
  for(let i=0;i<first;i++) cells+=meetCalCell(addD(fj(y,m,1),i-first),[],{out:true});
  for(let d=1;d<=len;d++){
    const date=fj(y,m,d);
    cells+=meetCalCell(date,byDay.get(date)||[],{today:date===today});
  }
  const tail=(7-((first+len)%7))%7;
  for(let i=1;i<=tail;i++) cells+=meetCalCell(addD(fj(y,m,len),i),[],{out:true});
  return `<div class="cal">${cells}</div>`;
}
function meetListHtml(list){
  if(!list.length)return `<p class="empty-note" style="padding:20px">قراری با این فیلتر پیدا نشد.</p>`;
  return list.map(row=>`<button type="button" class="list-row" onclick="meetShow('${row.id}')"><span class="when num">${F(pj(row.date)[2])} ${MN[pj(row.date)[1]-1]}، ${row.start?F(row.start):'—'}</span><span class="main"><b class="${meetCode(row)==='c'?'strike':''}">${esc(row.title)}</b><span class="who">${esc(meetPerson(row))}</span></span><span class="st ${meetCode(row)}">${esc(meetFace(row))}</span></button>`).join('');
}
function meetTodayHtml(){
  const today=todayJ(),[y,m,d]=pj(today);
  const items=meetFiltered().filter(r=>r.date===today);
  return `<aside class="today-box" aria-label="جلسات امروز"><h2>جلسات امروز</h2><p class="sub">${MEET_WD[(toDate(today).getDay()+1)%7]} ${F(d)} ${MN[m-1]}</p>${items.length?items.map(row=>`<button type="button" class="today-item" onclick="meetShow('${row.id}')"><b class="tm num">${row.start?F(row.start):'—'}</b><span><b class="tt">${esc(row.title)}</b><small>با ${esc(meetWho(row))}</small><span class="st ${meetCode(row)}">${meetMark(row)} ${esc(meetFace(row))}</span></span></button>`).join(''):'<p class="empty-note">برای امروز جلسه‌ای ثبت نشده است.</p>'}</aside>`;
}
function meetDayHtml(){
  const date=MEET_UI.openDay,items=meetFiltered().filter(r=>r.date===date).sort((a,b)=>String(a.start||'').localeCompare(String(b.start||'')));
  return `<div class="meet-ui day-page">
    <button type="button" class="back" onclick="meetCloseDay()">→ بازگشت به تقویم</button>
    <div class="day-title"><h1>${esc(meetDayLabel(date))}</h1><p class="num">${F(items.length)} قرار</p></div>
    ${items.map(row=>`<button type="button" class="day-card" onclick="meetShow('${row.id}')"><span class="tm num">${row.start?F(row.start):'—'}<small>${row.end?F(row.end):''}</small></span><span class="body"><b class="tt ${meetCode(row)==='c'?'strike':''}">${esc(row.title)}</b><span class="meta">ملاقات‌کنندگان: ${esc(meetTeam(row))}\nطرف ملاقات: ${esc(meetPerson(row))}\nمحل: ${esc(meetPlace(row))}${row.note?'\n'+esc(row.note):''}</span></span><span class="pill ${meetCode(row)}">${meetMark(row)} ${esc(meetFace(row))}</span></button>`).join('')}
    ${items.length?'':`<div class="day-empty"><p>برای این روز جلسه‌ای ثبت نشده است.</p>${canMeetWrite()?`<button type="button" class="add" onclick="addMeet({date:'${date}'})">+ قرار جدید</button>`:''}</div>`}
    <div class="day-nav"><button type="button" onclick="meetPickDay('${addD(date,-1)}')">→ روز قبل</button><button type="button" onclick="meetPickDay('${addD(date,1)}')">روز بعد ←</button></div>
    ${meetOverlayHtml()}
  </div>`;
}
function meetFact(label,value){return `<div class="fact"><span>${esc(label)}</span><b>${value}</b></div>`}
function meetOverlayHtml(){
  const row=meetOf(MEET_UI.sel);if(!row)return '';
  const customer=row.cust?S.customers.find(c=>c.id===row.cust):null;
  const lead=row.lead?S.leads.find(l=>l.id===row.lead):null;
  const write=canMeetWrite();
  const code=meetCode(row);
  const canCust=!!(customer&&(can('cust')||canAct('cust_write')));
  const canLead=!!(lead&&(can('lead')||canAct('lead_write')));
  const hasMenu=write||canCust||canLead;
  const pendingName={d:'انجام‌شده',c:'لغوشده',u:'پیش رو'}[MEET_UI.pending]||'';
  const choices=[['d','✓ انجام شد'],['c','✕ لغو شد'],['u','● پیش رو']].map(([k,name])=>{
    const on=code===k;
    return `<button type="button" class="choice ${k}${on?' is-on':''}" ${on?'disabled':''} onclick="meetAskStatus('${k}')">${name}${on?' · وضعیت فعلی':''}</button>`;
  }).join('');
  const menuActs=[
    canCust?`<button type="button" onclick="go('cv','${customer.id}')">پرونده مشتری</button>`:'',
    canLead?`<button type="button" onclick="go('lv','${lead.id}')">پرونده سرنخ</button>`:'',
    write?`<button type="button" onclick="editMeet('${row.id}')">ویرایش</button>`:'',
    write&&row.status==='scheduled'?`<button type="button" onclick="setMeetStatus('${row.id}','confirmed')">تأیید قرار</button>`:'',
    write?choices:'',
    write&&meetOpen(row)?`<button type="button" onclick="setMeetStatus('${row.id}','noshow')">عدم حضور</button>`:'',
    write?`<button type="button" class="danger" onclick="delMeet('${row.id}')">حذف</button>`:''
  ].join('');
  const pop=hasMenu&&(MEET_UI.menu||MEET_UI.pending)?`<div class="act-pop">
    <button type="button" class="mask" aria-label="بستن فهرست کارها" onclick="meetCloseMenu()"></button>
    <div class="act-sheet" role="dialog" aria-modal="true" aria-label="کارهای جلسه">
      ${MEET_UI.pending?`<div class="ask" role="alert"><p>وضعیت این جلسه به «${esc(pendingName)}» تغییر کند؟</p><div class="row"><button type="button" class="ok" onclick="meetConfirmStatus()">بله، تأیید</button><button type="button" class="no" onclick="meetCancelAsk()">انصراف</button></div></div>`:`<h3>کارهای جلسه</h3>${menuActs}`}
    </div>
  </div>`:'';
  return `<div class="overlay">
    <button type="button" class="mask" aria-label="بستن پنجره" onclick="meetHide()"></button>
    <div class="dlg" role="dialog" aria-modal="true" aria-label="${esc(row.title)}">
      <button type="button" class="dlg-x" aria-label="بستن" onclick="meetHide()">×</button>
      <div class="dlg-head">
        <span class="pill ${code}">${meetMark(row)} ${esc(meetFace(row))}</span>
        <h2>${esc(row.title)}</h2>
        <div class="when num">${F(pj(row.date)[2])} ${MN[pj(row.date)[1]-1]}، ${row.start?F(row.start):'—'} تا ${row.end?F(row.end):'—'}</div>
      </div>
      <div class="facts">
        ${meetFact('ملاقات‌کنندگان (از طرف ما)',esc(meetTeam(row)))}
        ${meetFact('طرف ملاقات',esc(meetPerson(row)))}
        ${meetFact('محل',esc(meetPlace(row)))}
        ${row.proj?meetFact('پروژه / واحد',esc(unitTxt(row.proj,row.unit||''))):''}
        ${meetFact('نوع قرار',esc((MEET_KIND[row.kind]||'—')+' · '+(MEET_ST[row.status]||'')))}
        ${meetFact('ثبت‌کننده',esc(row.by||'—'))}
      </div>
      <section class="note-box"><h3>توضیح</h3><p>${esc(row.note||'توضیحی ثبت نشده است.')}</p></section>
      ${row.result?`<section class="note-box"><h3>نتیجه جلسه</h3><p>${esc(row.result)}</p></section>`:''}
      <section class="log"><h3>سابقه ثبت و تغییرات</h3>${(row.log||[]).length?(row.log||[]).map(x=>`<div><b>${esc(x.t)}</b><small>${esc(x.by||'—')} · ${F(x.d)}${x.h?' · '+F(x.h):''}</small></div>`).join(''):'<small>سابقه‌ای ثبت نشده است.</small>'}</section>
      <div class="dlg-acts"><button type="button" class="close" onclick="meetHide()">بستن</button>${hasMenu?`<button type="button" class="more" aria-label="کارهای جلسه" aria-expanded="${MEET_UI.menu||MEET_UI.pending?'true':'false'}" onclick="meetToggleMenu()">⋯</button>`:''}</div>
    </div>
    ${pop}
  </div>`;
}
function meetV(){
  if(!canMeet())return empty('به قرار ملاقات‌ها دسترسی ندارید');
  meetEnsureUi();
  if(!DIR_USERS.length)loadDirectory().then(()=>{if(V.n==='meet'||V.n==='mv')render()}).catch(()=>{});
  if(MEET_UI.openDay)return meetDayHtml();
  const all=meetRows(),monthRows=meetMonthRows();
  const [y,m]=pj(MEET_UI.month);
  const scoped=all.filter(meetInScope);
  const filters=[['all','همه'],['upcoming','پیش رو'],['done','انجام‌شده'],['cancelled','لغوشده']];
  const count=k=>scoped.filter(r=>k==='all'||meetCode(r)==={upcoming:'u',done:'d',cancelled:'c'}[k]).length;
  const scopes=[['all','همه جلسات'],['mine','جلسات من']];
  return `<div class="meet-ui">
    <header class="head"><h1>قرار ملاقات‌ها</h1>
      <div class="head-acts">
        <input id="meetQ" class="search" aria-label="جستجو" placeholder="جستجوی قرار یا شخص" value="${esc(MEET_UI.q)}" oninput="setMeetUi({q:this.value})">
        ${canMeetWrite()?`<button type="button" class="add" onclick="addMeet()">+ قرار جدید</button>`:''}
      </div>
    </header>
    <div class="scope" role="tablist" aria-label="نمایش جلسات">
      ${scopes.map(([k,l])=>`<button type="button" role="tab" aria-selected="${MEET_UI.scope===k?'true':'false'}" aria-pressed="${MEET_UI.scope===k}" onclick="setMeetUi({scope:'${k}'})">${l}  ${F(all.filter(r=>k==='all'||meetMine(r)).length)}</button>`).join('')}
    </div>
    <div class="layout">
      <section class="board">
        <div class="board-h">
          <div class="month"><button type="button" onclick="meetShift(-1)" aria-label="ماه قبل">›</button><h2>${MN[m-1]} ${F(y)}</h2><button type="button" onclick="meetShift(1)" aria-label="ماه بعد">‹</button></div>
          <div class="filters">${filters.map(([k,l])=>`<button type="button" aria-pressed="${MEET_UI.status===k}" onclick="setMeetUi({status:'${k}'})">${l}  ${F(count(k))}</button>`).join('')}</div>
          <div class="views">
            <button type="button" aria-pressed="${MEET_UI.view==='month'}" onclick="setMeetUi({view:'month'})">ماه</button>
            <button type="button" aria-pressed="${MEET_UI.view==='list'}" onclick="setMeetUi({view:'list'})">فهرست</button>
          </div>
        </div>
        ${MEET_UI.view==='list'?meetListHtml(monthRows):meetMonthHtml(monthRows)}
      </section>
      ${meetTodayHtml()}
    </div>
    ${meetOverlayHtml()}
  </div>`;
}
function meetDetail(){
  if(!canMeet())return empty('به قرار ملاقات‌ها دسترسی ندارید');
  const row=meetOf(V.id);
  if(row){
    MEET_UI.sel=row.id;
    if(row.date){MEET_UI.day=row.date;const [y,m]=pj(row.date);MEET_UI.month=fj(y,m,1)}
  }
  return meetV();
}
function custMeetsPane(rows){
  if(!rows.length)return typeof custEmptyPane==='function'?custEmptyPane('قرار ملاقاتی برای این مشتری ثبت نشده است.'):'<p>قرار ملاقاتی ثبت نشده است.</p>';
  return rows.map(row=>`<div class="card it"><div class="hd"><div><h4>${esc(row.title)}</h4><p>${esc(meetWhen(row))} · ${esc(MEET_ST[row.status]||'')}</p></div><button type="button" class="btn sm" onclick="go('mv','${row.id}')">مشاهده قرار</button></div><div class="vals"><div><small>میزبان</small><b>${esc(row.host||'—')}</b></div><div><small>محل</small><b>${esc(meetPlace(row))}</b></div></div></div>`).join('');
}
