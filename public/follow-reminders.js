(()=>{
  let busy=false,dialog=null;
  const tehran=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});
  function pending(){
    const parts=Object.fromEntries(tehran.formatToParts(new Date()).map(p=>[p.type,p.value]));
    const today=[parts.year,parts.month,parts.day].join('/');
    const items=new Map();
    function add(key,title,value){
      const date=normJ(value);
      if(date&&date<=today)items.set(key+'|'+date,{key:key+'|'+date,title,date});
    }
    const id=meId();
    if(!id)return [];
    for(const l of S.leads||[]){
      const rep=(l.rep||'').trim();
      if(rep&&l.stage<8&&ME.leadAliases?.includes(rep))add('lead|'+l.id,l.name,l.next);
    }
    for(const c of [...LEGAL,...WORK]){
      if(!referralParticipant(c,id,ME.unitIds||[]))continue;
      const f=lastFollowOf(c);
      if(f&&c.status!=='done')add('case|'+c.id+'|'+(f.id||''),c.title||c.customer?.name||'پرونده ارجاع',f.next);
    }
    return [...items.values()].sort((a,b)=>a.date.localeCompare(b.date));
  }
  async function poll(){
    if(busy||document.hidden||document.querySelector('#shell').hidden||!ME.username)return;
    const owner=meId(),items=pending();
    if(!items.length){dialog?.close();return}
    if(!dialog&&document.querySelector('#modal.on,.sheet.on'))return;
    busy=true;
    try{
      const hidden=new Set(await api('/api/follow-reminders'));
      if(document.hidden||meId()!==owner)return;
      let row;
      for(const candidate of pending().filter(r=>!hidden.has(r.key))){
        if(await api('/api/follow-reminders/check',{method:'POST',body:JSON.stringify({key:candidate.key})})){row=candidate;break}
      }
      if(owner!==meId()||document.hidden||document.querySelector('#shell').hidden)return;
      if(dialog?.dataset.key===row?.key)return;
      dialog?.close();
      if(!row||document.querySelector('#shell').hidden)return;
      const el=document.createElement('dialog');dialog=el;el.dataset.key=row.key;el.className='follow-reminder';el.dir='rtl';
      el.setAttribute('aria-labelledby','follow-reminder-title');
      el.innerHTML='<button class="dialog-close" aria-label="یادآوری دوباره در نیم ساعت آینده" title="یادآوری پس از ۳۰ دقیقه">×</button><h3 id="follow-reminder-title">موعد پیگیری</h3><strong>'+esc(row.title)+'</strong><p>تاریخ پیگیری <bdi dir="ltr">'+esc(F(row.date))+'</bdi></p><p class="fd">با بستن این پنجره، نیم ساعت دیگر یادآوری می‌شود.</p><p role="alert"></p><button class="pri">متوجه شدم</button>';
      let saving=false;
      async function finish(action){
        if(saving)return;saving=true;
        try{await api('/api/follow-reminders',{method:'POST',body:JSON.stringify({key:row.key,action})});el.close();setTimeout(poll,0)}
        catch(e){el.querySelector('[role=alert]').textContent='ذخیره یادآوری انجام نشد. دوباره تلاش کنید.'}
        finally{saving=false}
      }
      el.querySelector('.dialog-close').onclick=()=>finish('snooze');
      el.querySelector('.pri').onclick=()=>finish('ack');
      el.oncancel=e=>{e.preventDefault();finish('snooze')};
      el.onclose=()=>{el.remove();if(dialog===el)dialog=null};
      document.body.append(el);el.showModal();el.querySelector('.pri').focus();
    }catch{}finally{busy=false}
  }
  setInterval(poll,15000);document.addEventListener('visibilitychange',poll);
})();
