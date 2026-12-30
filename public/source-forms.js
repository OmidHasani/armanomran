/* Native Word templates. The same populated package drives preview, print and download. */
(() => {
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const blank = '................';
  const labels = {
    dueAmount:'مبلغ وعده',dueDate:'تاریخ وعده',finalDate:'تاریخ تعیین تکلیف',face:'جهت جغرافیایی',last:'آخرین سررسید',chequeNo:'شماره قرارداد در بند چک‌ها',rentTotal:'کل مال‌الاجاره',priceSummary:'تفکیک قیمت و برنامه پرداخت',reserveBalance:'وصولی و مانده رزرو',depositStatement:'وضعیت پرداخت اولیه',saleCondition:'مشخصات و وضعیت تکمیل واحد',deedTerms:'شرایط پرداخت و انتقال سند',deedFine:'تعهد پرداخت در دفترخانه',attendance:'شرایط حضور در دفترخانه',saleRefund:'شرایط استرداد وجه',delayFine:'خسارت روزانه',delayDays:'تأخیر در تحویل به ازای هر روز',partyPerson:'نام و عنوان طرف قرارداد',name:'نام مشتری',person:'نام و عنوان طرف قرارداد',nid:'کد ملی',phone:'شماره همراه',floor:'طبقه',unitNo:'شماره واحد',
    loc:'نشانی ملک',total:'مبلغ کل',holder:'نام صاحب حساب',bank:'بانک مقصد',iban:'شبا',card:'شماره کارت',acct:'شماره حساب',
    payAmount:'مبلغ پرداخت',payDate:'تاریخ پرداخت',fromBank:'بانک مبدأ',ref:'شماره پیگیری',schedule:'مبالغ و سررسیدهای رزرو',
    remaining:'مانده رزرو',deadline:'مهلت رزرو',fee:'هزینه انصراف',refund:'مهلت استرداد',support:'تلفن پشتیبانی',
    date:'تاریخ سند',no:'شماره سند',father:'نام پدر',addr:'نشانی',birth:'تاریخ تولد یا ثبت',post:'کد پستی',block:'بلوک',
    builder:'نام و عنوان سازنده',builderFather:'نام پدر سازنده',builderNid:'کد ملی سازنده',builderBirthNo:'شماره شناسنامه سازنده',
    builderCity:'محل صدور شناسنامه',builderPhone:'تلفن سازنده',builderAddr:'نشانی سازنده',parcelSub:'پلاک فرعی',parcelMain:'پلاک اصلی',
    section:'بخش ثبتی',registryCity:'شهر ثبتی',landArea:'مساحت عرصه',deed:'شماره سند',municipal:'کد نوسازی',landPost:'کد پستی ملک',
    water:'انشعاب آب',power:'انشعاب برق',gas:'انشعاب گاز',telephone:'خط تلفن',notary:'شماره دفترخانه',notaryAddr:'نشانی دفترخانه',
    district:'منطقه شهرداری',representative:'نام و عنوان نماینده مالکان',city:'شهر تنظیم سند',dur:'مدت به ماه',area:'متراژ واحد',
    start:'آغاز اجاره',end:'پایان اجاره',handDate:'تاریخ تحویل',depositLabel:'عنوان ودیعه',depositTotal:'مبلغ توافق‌شده قرض‌الحسنه',
    refundCount:'تعداد اقساط استرداد',coolDays:'مهلت فسخ',payer:'نام پرداخت‌کننده',groupTotal:'جمع اقساط',each:'مبلغ هر قسط',
    count:'تعداد اقساط',first:'اولین سررسید',day:'روز پرداخت',lumpDate:'سررسید تسویه',lumpAmount:'مبلغ تسویه'
  };
  const date = s => normJ(s || '') ? F(normJ(s)) : s || '';
  const amount = n => n == null || n === '' || !Number.isFinite(+n) || +n < 0 ? '' : words(+n)+' تومان';
  const totalOf = rows => rows.reduce((n,r)=>n+Number(r.amt||0),0);
  const kindOf = () => V.k==='res'?'res':V.k==='c'?docObj()?.type:'';
  const mapped = () => ['res','partner','lease','invest','sale'].includes(kindOf());
  function model(r,k) {
    const d=r.doc||{}, p=proj(r.proj)||{}, u=unitOf(r.proj,r.unit), c=cust(r.cust);
    const accountId=r.accountId||p.accountId;
    const bank=accountId?{...d,...bankDoc(accountId)}:d;
    const face = c.name==='—'?'':c.name;
    const title=d.title||'';
    const person=[title,face].filter(Boolean).join(' ');
    const start=d.start||r.date, duration=parseInt(N(r.dur||''),10);
    const v={name:face,person,father:c.father,nid:c.nid,phone:c.phone||d.phone,addr:c.addr||d.addr,birth:date(d.birth),
      no:r.no,date:date(r.date),area:u.area||d.area||'',block:u.block||d.block,unitNo:(u.no!=='—'&&u.no)||d.unitNo,floor:u.floor||d.floor,
      loc:(k==='invest'&&d.landAddr)||d.loc||p.addr,post:c.postal||d.postal,start:date(start),end:date(d.end||(normJ(start)&&duration>0?addM(start,duration):'')),
      dur:r.dur&&String(r.dur).replace(/\s*ماه\s*$/,''),handDate:date(r.hand||d.handDate||u.handDate),total:amount(r.total),city:'اصفهان',chequeNo:d.chequeNo||[date(r.date),r.no].filter(Boolean).join(' - '),
      bank:bank.payBank,holder:bank.payName,iban:bank.paySheba,card:bank.payCard,acct:bank.payAcct,
      depositLabel:r.depositLabel||'قرض الحسنه',refundCount:d.qarzRefundCount||'۸',coolDays:d.coolDays?String(d.coolDays).replace(/\s*روز$/,'')+' روز':'سی روز'};
    if(k==='invest'){
      v.coolDays=d.coolDays ? String(d.coolDays).replace(/\s*روز$/,'')+' روز' : 'یکماه';
      v.delayFine=amount(d.delayFineDaily??150000);
      v.delayDays=d.delayExtraDays ? String(d.delayExtraDays).replace(/\s*روز$/,'')+' روز' : 'پانزده روز';
    }
    const groups={partyPerson:[],ownerIndex:[]};
    const row=(id,caption,values)=>({id,caption,values});
    if(['lease','invest','sale'].includes(k)){
      const owners=ownerList(r), parties=owners.map(o=>cust(o.customer));
      v.name=parties.map(a=>a.name).join(' و ');
      v.person=parties.map(a=>[a.id===r.cust?title:'',a.name].filter(Boolean).join(' ')).join(' و ');
      parties.forEach((a,i)=>{
        const primary=a.id===r.cust;
        groups.partyPerson.push(row('o'+a.id,'طرف قرارداد '+F(i+1),{
          partyPerson:[primary?title:'',a.name].filter(Boolean).join(' ')+(owners.length>1?' (سهم '+F(owners[i].share/1000)+' دانگ)':''),father:a.father,nid:a.nid,
          phone:a.phone||(primary?d.phone:''),addr:a.addr||(primary?d.addr:''),
          birth:primary?v.birth:'',post:a.postal||(primary?d.postal:'')}));
      });
    }
    if(k==='partner'){
      ownerList(r).forEach((o,i)=>{
        const a=cust(o.customer);
        groups.ownerIndex.push(row('o'+o.customer,'مالک '+F(i+1),{ownerIndex:F(i+1),person:[o.customer===r.cust?title:'',a.name].filter(Boolean).join(' ')+(ownerList(r).length>1?' (سهم '+F(o.share/1000)+' دانگ)':''),father:a.father,nid:a.nid,addr:a.addr,phone:a.phone}));
      });
    }
    const notes=[];
    const paymentLines=groups.paymentLine=[], receiptLines=groups.receiptLine=[];
    groups.depositReceipt=[];groups.depositDue=[];
    function line(list,key,description){
      list.push(row(key+list.length,'',{[key]:description}));
    }
    const obligation=text=>line(paymentLines,'paymentLine',text);
    function receipt(x,label,deposit=false){
      const details=[x.paymentCheck&&chequeLabel(paymentCheckList().find(c=>c.id===x.paymentCheck)||{id:x.paymentCheck}),x.payer||x.name, x.accountId&&'حساب دریافت '+bankName(x.accountId), x.acct&&'حساب مبدأ '+F(x.acct),
        (x.bank||d.fromBank)&&'بانک مبدأ '+(x.bank||d.fromBank), x.ref&&'شماره پیگیری '+F(x.ref)].filter(Boolean);
      line(deposit?groups.depositReceipt:receiptLines,deposit?'depositReceipt':'receiptLine','وصول بابت '+label+'، '+amount(x.amt)+' در تاریخ '+(date(x.date)||blank)+(details.length?'، '+details.join('، '):'')+'؛ ثبت شد.');
    }
    const describe=(pairs)=>pairs.filter(([,n])=>n>0).map(([label,n])=>label+' '+amount(n)).join('، ');
    if(k==='res'){
      const total=reserveTotal(r);
      v.total=amount(total);
      (r.pays||[]).forEach((pay,index)=>{
        if(!paymentSettlement.settled(pay)){
          line(receiptLines,'receiptLine',F(index+1)+'- '+pendingCheckText(pay)+'؛ در مانده رزرونامه منظور شده است.');
          return;
        }
        const account=pay.accountId?bankDoc(pay.accountId):bank;
        const details=[d.fromBank&&'از بانک '+d.fromBank,pay.acct&&'از حساب '+F(pay.acct),pay.payer&&'به نام '+pay.payer,
          pay.ref&&'به شماره پیگیری '+F(pay.ref),account.payName&&'به حساب '+account.payName,
          account.payBank&&'نزد بانک '+account.payBank,account.paySheba&&'به شماره شبا '+F(account.paySheba)].filter(Boolean);
        line(receiptLines,'receiptLine',F(index+1)+'- مبلغ '+amount(pay.amt)+' در تاریخ '+date(pay.date)+' '+details.join('، ')+' واریز گردیده است. '+declaredReservationPayment);
      });
      const terms=reservationTerms(r,bank);
      for(const promise of terms.promises)obligation(promise);
      v.reserveBalance=terms.final;
      Object.assign(v,{deadline:date(r.deadline),fee:amount(r.fine??S.cfg.fine),refund:words(num(d.refundMonths)||3)+' ماه',support:d.supportPhone||'۰۹۱۳۳۲۰۶۶۲۵'});
    }else{
      const items=(r.inst||[]).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));
      const isDeposit=i=>i.kind==='deposit'||(!i.kind&&/پیش.پرداخت|قرض.الحسنه/.test(i.title||''));
      const deposits=items.filter(isDeposit), down=totalOf(deposits);
      const cash=totalOf(items.filter(i=>!isDeposit(i)&&isLumpInst(i)));
      const regular=items.filter(i=>!isDeposit(i)&&!isLumpInst(i));
      const scheduled=totalOf(regular);
      const legacy=k==='lease'&&!deposits.length;
      const older=(d.qarzPays||[]).filter(x=>num(x.amt)>0);
      const legacyDeposit=legacy?(num(d.qarzTotal)||totalOf(older)):0;
      const rent=num(r.total)-down-legacyDeposit;
      const general=movementSum(r,'in');
      const budget=Math.max(0,rent-cash-general);
      v.rentTotal=amount(rent);
      const label=r.depositLabel||(legacy?'قرض‌الحسنه':'پیش‌پرداخت');
      v.depositLabel=label;
      const split=describe([[label,down||legacyDeposit],['اقساط',scheduled],['تسویه نقدی',cash],['واریز عمومی بابت قرارداد',general]]);
      v.priceSummary='قیمت کل '+amount(num(r.total))+(split?'؛ '+split:'')+'.';
      let received=0, paidTotal=movementSum(r,'in');
      const linked=r.reservationId&&S.reservations.find(x=>x.id===r.reservationId);
      for(const i of items){
        const dep=isDeposit(i);
        let parts=receipts(r,i);
        if(dep&&linked&&!Array.isArray(i.parts)&&i.paid&&!i.ref&&totalOf(linked.pays||[])===i.amt)parts=linked.pays;
        for(const x of parts){
          if(!paymentSettlement.settled(x)){
            line(dep&&k==='lease'?groups.depositReceipt:receiptLines,dep&&k==='lease'?'depositReceipt':'receiptLine',pendingCheckText(x));
            continue;
          }
          paidTotal+=num(x.amt);
          if(dep)received+=num(x.amt);
          if(dep||isLumpInst(i))receipt(x.reservePayId?{...x,ref:receiptReference(r,x)}:x,dep?label:(i.title||'قسط'),dep&&k==='lease');
        }
      }
      if(legacy){
        for(const x of older)receipt(x,label,true);
        received=totalOf(older);paidTotal+=received;
      }else if(k==='lease'&&older.some(x=>!x.ref||!deposits.some(i=>receipts(r,i).some(y=>y.ref&&N(y.ref)===N(x.ref)&&num(y.amt)===num(x.amt))))){
        notes.push('اطلاعات قدیمی ودیعه با ردیف‌های مالی یکی نیست. متن از واریزهای پرونده ساخته شده است.');
      }
      const outstanding=num(r.total)-paidTotal;
      v.priceSummary+=' جمع وصولی '+amount(paidTotal)+'، '+(outstanding>=0?'مانده پرداخت':'مازاد واریزی')+' '+amount(Math.abs(outstanding))+'.';
      v.depositStatement=down||legacyDeposit?'مبلغ توافق‌شده بابت '+label+' '+amount(down||legacyDeposit)+' است. مبلغ وصول‌شده '+amount(received)+' است.':'برای این قرارداد مبلغی بابت '+label+' ثبت نشده است.';
      for(const i of items){
        const dep=isDeposit(i);
        if(!dep&&!isLumpInst(i))continue;
        const description=(dep?label:(i.title||'تسویه نقدی'))+' به مبلغ '+amount(i.amt)+(i.date?' با سررسید '+date(i.date):'')+'.';
        if(dep&&k==='lease')line(groups.depositDue,'depositDue',description);
        else obligation(description);
      }
      installmentClauses(r).forEach(obligation);
      for(const m of r.movements||[]){
        if(m.type==='in'&&!paymentSettlement.settled(m))line(receiptLines,'receiptLine',pendingCheckText(m));
      }
      if(budget&&!regular.length)obligation('سهم اقساط '+amount(budget)+' است. تعداد و سررسید اقساط در پرونده ثبت نشده است.');
      if(rent<0)notes.push('مبلغ پرداخت اولیه از قیمت کل پرونده بیشتر است.');
      const gap=rent-cash-general-scheduled;
      if(gap){
        const message=(gap>0?'مانده سهم اقساط برای زمان‌بندی: ':'مازاد برنامه پرداخت بر قیمت کل: ')+amount(Math.abs(gap))+'.';
        notes.push(message);
      }
    }
    return {v,groups,notes};
  }
  const titles={sale:'فروش قطعی',res:'متن رزرونامه',partner:'مشارکت در ساخت',invest:'سرمایه‌گذاری در ساخت',lease:'اجاره به شرط تملیک'};
  const cache=new Map();
  function formatPage(xml, resize){
    const elements=(root,name)=>Array.from(root.getElementsByTagNameNS(W,name));
    function property(parent,name,first=false){
      let node=Array.from(parent.children).find(el=>el.namespaceURI===W&&el.localName===name);
      if(!node){
        node=xml.createElementNS(W,'w:'+name);
        parent.insertBefore(node,first?parent.firstChild:null);
      }
      return node;
    }
    const value=(el,v)=>el.setAttributeNS(W,'w:val',v);
    if(resize){
      for(const size of elements(xml,'pgSz')){
        size.setAttributeNS(W,'w:w','11906');size.setAttributeNS(W,'w:h','16838');
        size.removeAttributeNS(W,'orient');size.setAttributeNS(W,'w:code','9');
      }
    }
    // تاریخ و شمارهٔ مورب در بند راست‌به‌چپ ورد جابه‌جا می‌شود (۱۴۰۵/۰۶/۰۲ به شکل ۰۲/۰۶/۱۴۰۵).
    // قطعه باید داخل w:dir چپ‌به‌راست باشد؛ فقط برداشتن rtl برای رقم فارسی کافی نیست.
    // نویسهٔ جهت‌نما در قلم نستعلیق مربع نشان داده می‌شود و تاریخ را از جایش تکان می‌دهد.
    for(const t of elements(xml,'t')){
      const clean=t.textContent.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'');
      if(clean!==t.textContent)t.textContent=clean;
    }
    const token=/([0-9۰-۹٠-٩]{1,4}(?:\/[0-9۰-۹٠-٩A-Za-z\u0600-\u06FF]{1,8}){1,3}|(?:[A-Za-z]{1,6})?[0-9۰-۹٠-٩]{6,})/g;
    for(const t of elements(xml,'t')){
      if(t.parentNode?.parentNode?.localName==='dir')continue;
      const raw=t.textContent.replace(/[\u200e\u200f\u202a\u202c\u2066\u2069]/g,'');
      const parts=raw.split(token);
      if(parts.length<2)continue;
      const run=t.parentNode;
      if(run.localName!=='r')continue;
      const tail=run.cloneNode(false),props=Array.from(run.children).find(el=>el.localName==='rPr');
      if(props)tail.append(props.cloneNode(true));
      while(t.nextSibling)tail.append(t.nextSibling);
      const fragment=xml.createDocumentFragment();
      parts.forEach((part,index)=>{
        if(!part)return;
        const copy=run.cloneNode(false),text=t.cloneNode(false);
        if(props)copy.append(props.cloneNode(true));
        if(index%2){
          const rPr=property(copy,'rPr',true);
          value(property(rPr,'rtl'),'0');
          for(const hint of Array.from(rPr.getElementsByTagNameNS(W,'hint')))hint.remove();
          const lang=property(rPr,'lang');
          lang.setAttributeNS(W,'w:val','en-US');
          lang.setAttributeNS(W,'w:eastAsia','en-US');
          lang.setAttributeNS(W,'w:bidi','en-US');
        }
        text.textContent=part;
        text.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');
        copy.append(text);
        if(index%2){
          const dir=xml.createElementNS(W,'w:dir');
          dir.setAttributeNS(W,'w:val','ltr');
          dir.append(copy);fragment.append(dir);
        }else fragment.append(copy);
      });
      if(Array.from(tail.children).some(n=>n.localName!=='rPr'))fragment.append(tail);
      run.after(fragment);t.remove();
      if(!Array.from(run.children).some(n=>n.localName!=='rPr'))run.remove();
    }
  }
  function approvedModel(r,k){
    const res=k==='res', d=r.doc||{}, p=proj(r.proj)||{}, u=unitOf(r.proj,r.unit);
    const c=cust(r.cust), notes=[], groups={};
    const moneyWords=value=>value==null||value===''?'':words(num(value));
    const start=d.start||r.date, months=parseInt(N(r.dur||''),10);
    const cleanName=a=>a.name==='—'?'':a.name;
    const person=[d.title==='آقای/خانم'?'':d.title,cleanName(c)].filter(Boolean).join(' ');
    const v={no:r.no,date:date(r.date),name:cleanName(c),person,father:c.father,nid:c.nid,
      birth:date(d.birth||c.birth),addr:d.addr||c.addr,phone:d.phone||c.phone,loc:d.loc||p.addr,
      floor:d.floor??u.floor,block:d.block||u.block,unitNo:d.unitNo||(u.no==='—'?'':u.no),
      area:d.area||u.area||'',face:u.face,start:date(start),dur:Number.isFinite(months)?F(months):'',
      end:date(d.end||(months>0&&normJ(start)?addM(start,months):'')),
      handDate:date(d.handDate||r.hand||u.handDate),deadline:date(r.deadline)};
    const row=(id,caption,values)=>({id,caption,values});
    const defaultBank={payName:'فریده بهزادی',payBank:'مسکن',payCard:'6280231545915190',paySheba:'IR930140040000013010694761',payAcct:'13010694761'};
    const keys={holder:'payName',bank:'payBank',card:'payCard',iban:'paySheba',acct:'payAcct'};
    const accountId=r.accountId||p.accountId;
    const hasBank=b=>Object.values(keys).some(key=>b[key]);
    const base=hasBank(d)?d:accountId?bankDoc(accountId):defaultBank;
    function bankValues(account){
      return Object.fromEntries(Object.entries(keys).map(([field,key])=>[field,res&&account[key]?F(account[key]):account[key]]));
    }
    Object.assign(v,bankValues(base));
    if(res){
      v.total=moneyWords(reserveTotal(r));
      const pays=(r.pays||[]).filter(pay=>paymentSettlement.settled(pay));
      if(pays.length!==(r.pays||[]).length)notes.push('فقط پرداخت‌های وصول‌شده در بندهای واریز درج شده‌اند.');
      function payment(pay,i,key){
        const account=pay.accountId?bankDoc(pay.accountId):base;
        return row('payment'+(pay.id||i),'واریز '+F(i+1),{[key]:F(i+1),payAmount:moneyWords(pay.amt),payDate:date(pay.date),payer:pay.payer||pay.name,ref:pay.ref,...bankValues(account)});
      }
      groups.receiptOne=pays[0]?[payment(pays[0],0,'receiptOne')]:[];
      groups.receiptNext=pays.slice(1).map((pay,i)=>payment(pay,i+1,'receiptNext'));
      const schedule=(d.schedule||[]).filter(s=>s.amt||s.date);
      const n=Math.max(pays.length,1);
      groups.promiseNo=schedule.map((s,i)=>row('promise'+i,'وعده '+F(i+1),{
        promiseNo:String(n+i+1),dueAmount:moneyWords(s.amt),dueDate:date(s.date),...bankValues(hasBank(s)?s:base)}));
      v.finalNo=String(n+groups.promiseNo.length+1);
      v.remaining=moneyWords(d.finalAmount!=null&&d.finalAmount!==''?d.finalAmount:Math.max(0,reserveTotal(r)-rPaid(r)-totalOf(schedule)));
      v.finalDate=date(d.finalDate||r.deadline);
      if(r.fine!=null&&num(r.fine)!==40000000)notes.push('مبلغ انصراف پرونده با چهل میلیون تومانِ بند ۳ نسخه حقوقی متفاوت است.');
    }else{
      const owners=ownerList(r);
      groups.partyPerson=owners.map(o=>{
        const a=cust(o.customer), primary=o.customer===r.cust;
        return row('o'+o.customer,'مستأجر '+cleanName(a),{partyPerson:(primary?person:cleanName(a))+(owners.length>1?' (سهم '+F(o.share/1000)+' دانگ)':''),
          nid:a.nid,father:a.father,birth:primary?v.birth:date(a.birth),phone:primary?v.phone:a.phone,addr:primary?v.addr:a.addr});
      });
      v.name=owners.map(o=>cleanName(cust(o.customer))).filter(Boolean).join(' و ');
      const plan=currentLeasePlan(r);
      // فقط حروف؛ «تومان» در متن قالب بعد از جای‌گذاری می‌آید.
      const cash=n=>n==null||n===''||!Number.isFinite(+n)?'':words(num(n));
      Object.assign(v,bankValues(base),{start:date(plan.start),end:date(plan.end),handDate:date(plan.hand),
        rentTotal:cash(plan.due),depositTotal:cash(plan.pledged),face:u.face||d.face||'',
        floor:d.floor||String(u.floor??''),loc:d.loc||[p.name,p.addr].filter(Boolean).join(' - ')});
      notes.push(...plan.issues);
      groups.count=plan.lines.map((g,i)=>({
        ...row('series'+i,'تعهد '+F(i+1),{count:F(g.count),each:cash(g.amt),first:date(g.first),groupTotal:cash(g.amt*g.count)}),
        extra:g.type==='monthly'?'':(g.type==='lump'?'مانده تسویه یکجا':'مانده قرض‌الحسنه')+' به مبلغ {{groupTotal}} تومان با سررسید {{first}}.'
      }));
      if(!plan.due)groups.count=[{id:'paid',values:{},extra:'مانده بدهی بابت مال‌الاجاره صفر تومان است.'}];

    }
    return {v,groups,notes};
  }
  async function populate(r,k,raw=false){
    if(!cache.has(k)){
      const response=await fetch('/templates/'+k+'.docx?v=legal7');
      if(!response.ok)throw Error('قالب Word در دسترس نیست');
      cache.set(k,await response.arrayBuffer());
    }
    const approved=k==='res'||k==='lease';
    const zip=await JSZip.loadAsync(cache.get(k)), {v,groups,notes}=approved?approvedModel(r,k):model(r,k);
    const clauses=new Map();
    const fields=new Map(),overrides=r.sourceFields||{};
    const calculated=new Set(['paymentLine','receiptLine','priceSummary','reserveBalance','depositStatement','rentTotal','depositLabel','dur','area','unitNo','block','floor','phone','addr','acct','card','bank','iban','holder','name','person','partyPerson','nid','father','total','remaining','payAmount','payDate','ref','count','each','groupTotal','first','day','lumpAmount','lumpDate','fee','deadline','depositTotal','schedule','date','no']);
    const token=/\{\{(\w+)\}\}/g;
    const filled=new WeakSet();
    function fill(el,values,scope){
      for(const t of el.getElementsByTagNameNS(W,'t')){
        if(filled.has(t)||!t.textContent.includes('{{'))continue;
        filled.add(t);
        t.textContent=t.textContent.replace(token,(_,key)=>{
          const local=scope&&Object.hasOwn(values,key), id=local?scope.id+'_'+key:key;
          const val=local?values[key]:v[key];
          const locked=approved ? (val!=null&&val!==''||k==='lease'&&['date','no','start','end','first','handDate','rentTotal','depositTotal','dur','bank','holder','acct','card','iban'].includes(key)) : ['total','rentTotal','depositStatement','reserveBalance','priceSummary','date','no','deadline','fee'].includes(key)||
            (calculated.has(key)&&val!=null&&val!=='');
          const storedId=approved?'legal_'+id.replace(/[^A-Za-z0-9_-]/gu,ch=>'_'+ch.codePointAt(0).toString(16)+'_'):id;
          const result=!locked&&Object.hasOwn(overrides,storedId)?overrides[storedId]:val;
          if(labels[key]&&(result||key!=='priceSummary'))fields.set(storedId,{key,id:storedId,locked,label:(local?scope.caption+' · ':'')+labels[key],base:val??'',value:result??''});
          if(raw){
            const hint={paymentLine:'مبلغ و سررسید تعهد',receiptLine:'شرح واریز، مبلغ، تاریخ و شماره پیگیری',depositReceipt:'رسید پرداخت اولیه',depositDue:'مبلغ و سررسید پرداخت اولیه',reserveBalance:'وصولی و مانده رزرو',priceSummary:'تفکیک مبالغ',depositStatement:'مبلغ توافق‌شده و وصول‌شده'};
            return hint[key]?hint[key]+' '+blank:blank;
          }
          // فقط مقدار واقعی؛ جای خالی را نقطه‌چین نگذار تا متن قرارداد تمیز بماند.
          return result==null||result===''?'':String(result);
        });
      }
    }
    // پرانتز و برچسب‌های دور فیلد خالی را برمی‌دارد؛ اگر مقدار باشد همان می‌ماند.
    function tidyLine(s){
      return String(s)
        .replace(/\(\s*\.{2,}\s*\)/g,'')
        .replace(/\(\s*\)/g,'')
        .replace(/به نام\s*[،,]/g,'')
        .replace(/،?\s*به شماره پیگیری\s*[،,]/g,'،')
        .replace(/،?\s*بلوک\s*(?=[،,]|\s*واحد)/g,' ')
        .replace(/طبقه\s*[،,]\s*/g,'')
        .replace(/[،,]\s*[،,]+/g,'،')
        .replace(/\s{2,}/g,' ')
        .replace(/\s+([،.؛])/g,'$1')
        .replace(/^[،,\s]+|[،,\s]+$/g,'')
        .replace(/\s+\)/g,')')
        .replace(/\(\s+/g,'(');
    }
    function tidyXml(xml){
      for(const para of Array.from(xml.getElementsByTagNameNS(W,'p'))){
        const runs=Array.from(para.getElementsByTagNameNS(W,'t'));
        if(!runs.length)continue;
        const joined=runs.map(t=>t.textContent).join('');
        const cleaned=tidyLine(joined);
        if(cleaned===joined)continue;
        runs[0].textContent=cleaned;
        runs[0].setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');
        for(const t of runs.slice(1))t.textContent='';
      }
    }
    for(const path of Object.keys(zip.files).filter(n=>/^word\/(document|header\d+|footer\d+)\.xml$/.test(n))){
      const xml=new DOMParser().parseFromString(await zip.file(path).async('string'),'application/xml');
      for(const [index,para] of Array.from(xml.getElementsByTagNameNS(W,'p')).entries()){
        const runs=Array.from(para.getElementsByTagNameNS(W,'t'));
        const original=runs.map(t=>t.textContent).join('').trim();
        if(!approved&&!raw&&path==='word/document.xml'&&!original.includes('{{')&&original.length>=35&&original.length<=1000&&
           !para.getElementsByTagNameNS(W,'p').length&&!para.getElementsByTagNameNS(W,'br').length){
          // Keep saved edits attached to the same clause of the previous reservation template.
          const legacyIndex=k==='res'?({5:7,6:8,7:9,8:10,9:11,10:12,11:13,12:16,13:17,14:18,15:19,16:20,17:21}[index]??index):index;
          const id='clause_'+k+'_'+legacyIndex, value=overrides[id]||original;
          clauses.set(id,{original,value});
          if(value!==original){
            runs[0].textContent=value;
            for(const t of runs.slice(1))t.textContent='';
          }
        }
        const marker=Object.keys(groups).find(key=>para.textContent.includes('{{'+key+'}}'));
        if(!raw&&para.textContent.trim()==='{{priceSummary}}'&&!v.priceSummary){para.remove();continue}
        if(!marker)continue;
        const rows=raw?[rowBlank()]:(groups[marker]||[]);
        if(!rows.length){
          if(marker==='count'){
            runs[0].textContent='ماده 5) نحوه پرداخت اجاره بهاء:';
            for(const t of runs.slice(1))t.textContent='';
          }else para.remove();
          continue;
        }
        for(const entry of rows){
          const copy=para.cloneNode(true);
          if(entry.extra){
            const texts=Array.from(copy.getElementsByTagNameNS(W,'t'));
            texts.forEach((t,i)=>t.textContent=i?'':entry.extra);
          }
          fill(copy,entry.values,entry);para.before(copy);
        }
        para.remove();
      }
      fill(xml,{},null);
      if(!raw&&k!=='lease')tidyXml(xml);
      formatPage(xml,!approved);
      zip.file(path,new XMLSerializer().serializeToString(xml));
    }
    return {blob:await zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}),fields,notes,clauses};
  }
  async function previewBlob(blob){
    // پیش‌نمایش مرورگر محتوای داخل w:dir را نشان نمی‌دهد؛ برای چاپ همان متن ورد با جهت درست رقم می‌ماند.
    const zip=await JSZip.loadAsync(blob);
    for(const path of Object.keys(zip.files).filter(n=>/^word\/(document|header\d+|footer\d+)\.xml$/.test(n))){
      const xml=new DOMParser().parseFromString(await zip.file(path).async('string'),'application/xml');
      for(const dir of Array.from(xml.getElementsByTagNameNS(W,'dir'))){
        while(dir.firstChild)dir.parentNode.insertBefore(dir.firstChild,dir);
        dir.remove();
      }
      zip.file(path,new XMLSerializer().serializeToString(xml));
    }
    return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  }
  function rowBlank(){return {id:'',caption:'',values:{}}}
  const view=()=>`<section class="source-form"><header class="source-toolbar"><div><button data-action="back">بازگشت به پرونده</button><h2>${titles[kindOf()]}</h2></div><div><button data-action="raw">فرم خام Word</button><button data-action="print" disabled>چاپ</button><button class="pri" data-action="word" disabled>دانلود Word</button></div></header><details open class="source-editor"><summary>اطلاعات درج‌شده در سند</summary><form></form></details><p role="status" class="source-status">در حال آماده‌سازی سند…</p><div class="source-preview" dir="ltr"></div></section>`;
  // docx-preview honors Word breaks; payment lists still need runtime A4 fitting.
  async function paginatePreview(preview){
    await document.fonts.load('12pt ContractNazanin');
    await document.fonts.ready;
    let number=0;
    const kind=preview.dataset.kind;
    for(const source of [...preview.querySelectorAll('section.source-page')]){
      const blocks=[...source.querySelectorAll(':scope > article > *')];
      const header=source.querySelector(':scope > header'),footer=source.querySelector(':scope > footer');
      let body;
      function newPage(){
        const page=source.cloneNode(false);
        if(header)page.append(header.cloneNode(true));
        body=document.createElement('article');
        page.append(body);
        const foot=footer?footer.cloneNode(true):document.createElement('footer');
        number++;
        const line=foot.querySelector('p')||foot;
        if(kind==='lease'||kind==='res'){
          const walker=document.createTreeWalker(line,NodeFilter.SHOW_TEXT);
          for(let node;node=walker.nextNode();)node.data=node.data.replace(/(صفحه\s*)[0-9۰-۹]*$|^[0-9۰-۹]+$/u,(match,prefix)=>prefix===undefined?'':prefix);
          line.append(document.createTextNode(' '+F(number)));
        }else line.append(document.createTextNode(' '+F(number)));
        page.append(foot);
        source.before(page);
      }
      function fits(){return body.scrollHeight<=body.clientHeight+1}
      function splitOversized(block){
        let tail=block;
        while(!fits()){
          const walker=document.createTreeWalker(tail,NodeFilter.SHOW_TEXT);
          const ends=[];
          for(let node;node=walker.nextNode();){
            for(const word of node.data.matchAll(/\S+\s*/gu))ends.push([node,word.index+word[0].length]);
          }
          if(ends.length<2){
            // بند تک‌تکه را به صفحه بعد ببر؛ پرتاب خطا نکن تا چاپ قفل نشود.
            if(body.children.length>1){newPage();body.append(tail)}
            break;
          }
          let lo=0,hi=ends.length-1;
          const range=document.createRange();
          range.selectNodeContents(tail);
          const bottom=body.getBoundingClientRect().bottom-2;
          while(lo<hi){
            const mid=Math.ceil((lo+hi)/2);
            range.setEnd(...ends[mid]);
            if(range.getBoundingClientRect().bottom<=bottom)lo=mid;else hi=mid-1;
          }
          if(lo===ends.length-1){
            if(body.children.length>1){newPage();body.append(tail)}
            break;
          }
          range.selectNodeContents(tail);
          range.setStart(...ends[Math.max(1,lo)]);
          const rest=tail.cloneNode(false);
          rest.append(range.extractContents());
          newPage();body.append(rest);tail=rest;
        }
      }
      newPage();
      for(const block of blocks){
        if(!block.textContent.trim()&&!block.querySelector('img,svg,table'))continue;
        body.append(block);
        if(fits())continue;
        if(body.children.length>1){
          const heading=block.previousElementSibling;
          const keep=body.children.length>2&&/^ماده\s*[0-9۰-۹]+/.test((heading?.textContent||'').trim());
          newPage();if(keep)body.append(heading);body.append(block);
          if(keep&&!fits()&&block.scrollHeight>body.clientHeight-70){newPage();body.append(block)}
        }
        if(!fits())splitOversized(block);
      }
      source.remove();
    }
  }
  async function mount(){
    const host=document.querySelector('.source-form');if(!host)return;
    const r=docObj(),k=kindOf(), status=host.querySelector('[role=status]'),form=host.querySelector('form'), preview=host.querySelector('.source-preview');
    preview.dataset.kind=k;
    const btn=a=>host.querySelector('[data-action="'+a+'"]');
    btn('back').onclick=()=>{if(typeof goBack==='function')goBack();else go(k==='res'?'rd':'cd',r.id)};
    function download(blob,raw){
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=titles[k]+'-'+(raw?'خام':r.no)+'.docx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }
    btn('raw').onclick=async()=>{try{if(k==='res'||k==='lease'){const response=await fetch('/templates/'+k+'-blank.docx?v=legal7');if(!response.ok)throw Error();download(await response.blob(),true);return;}download((await populate(r,k,true)).blob,true)}catch{toast('دریافت فرم خام انجام نشد')}};
    try{
      const {blob,fields,notes,clauses}=await populate(r,k);
      if(!host.isConnected)return;
      const missing=[...fields.values()].filter(f=>!String(f.value).trim());
      status.textContent=missing.length?F(missing.length)+' فیلد بدون مقدار است و در متن سند درج نشده.':'اطلاعات سند جای‌گذاری شد.';
      status.textContent=[...notes,status.textContent].join(' ');
      const write=k==='res'?(op('reserve_terms')&&r.st==='active'&&canAct('res_write')):op('contract_terms')&&canAct('cont_edit');
      const incomplete=k==='lease'&&(missing.length||notes.length);
      if(k==='lease'){
        host.classList.remove('draft-only');
        const plan=currentLeasePlan(r);
        status.textContent=['مانده بدهی '+T(plan.due),'شروع '+(date(plan.start)||'—'),'پایان '+(date(plan.end)||'—'),'تحویل '+(date(plan.hand)||'—'),...notes,
          missing.length?'تکمیل شود — '+missing.map(f=>f.label).join('، '):'',incomplete?'برخی مشخصات هنوز کامل نیست؛ چاپ و دریافت فایل فعال است.':'آماده چاپ'].filter(Boolean).join('  ·  ');
      }
      const config={res:window.editReserveDoc,lease:window.editLeaseDoc,invest:window.editInvestDoc}[k];
      form.innerHTML=(write?'<button type="button" data-agreement>ویرایش اطلاعات پرونده و مبالغ</button>':'')+(write&&config?'<button type="button" data-config>'+(k==='res'?'مشخصات تکمیلی رزرونامه':'مشخصات تکمیلی و برنامه پرداخت')+'</button>':'')+'<div class="source-grid">'+[...fields.values()].map(f=>`<label>${esc(f.label)}<input data-id="${esc(f.id)}" maxlength="1000" value="${esc(String(f.value))}" ${write&&!f.locked?'':'readonly'}></label>`).join('')+'</div>'+(write?'<button class="pri">ذخیره اطلاعات سند</button>':'');
      if(k==='lease'){
        host.querySelector('.source-editor').before(status);
        const grid=form.querySelector('.source-grid');
        const groups=[
          ['اطلاعات ضروری برای تکمیل',''],
          ['طرفین و مشخصات سند','partyPerson name father birth nid addr phone no date'],
          ['مشخصات ملک','area floor face loc unitNo'],
          ['مدت اجاره و تحویل','start end dur handDate'],
          ['مال‌الاجاره و شرایط پرداخت','rentTotal depositTotal groupTotal count each first'],
          ['حساب مقصد','bank card holder acct iban']
        ];
        const all=[...form.querySelectorAll('input')];
        for(const [index,[title,keys]] of groups.entries()){
          const rows=all.filter(input=>index?input.value.trim()&&keys.split(' ').includes(fields.get(input.dataset.id).key):!input.value.trim());
          if(!rows.length)continue;
          const part=document.createElement('details');part.className='lease-fields';part.open=index===0||index===3;
          const label=document.createElement('summary');label.textContent=title+'  ·  '+F(rows.length);
          const section=document.createElement('div');section.className='source-grid';
          for(const input of rows)section.append(input.closest('label'));
          part.append(label,section);grid.before(part);
        }
        if(!grid.children.length)grid.remove();
        if(write&&!all.some(i=>!i.readOnly))form.querySelector('button.pri')?.remove();
        for(const input of all){
          if(!input.value.trim())input.closest('label').classList.add('needs-value');
          if(!input.readOnly&&fields.get(input.dataset.id)?.key==='birth')bindDate(input);
        }
        form.oninput=()=>{btn('word').disabled=btn('print').disabled=true;host.classList.add('draft-only');status.textContent='تغییرات را قبل از دریافت سند ذخیره کنید.'};
      }
      if(write&&clauses.size){
        const body=document.createElement('details');
        body.className='source-clauses';
        body.innerHTML='<summary>ویرایش بندهای ثابت همین سند</summary>'+[...clauses].map(([id,c])=>
          '<label>'+esc(c.original.slice(0,65))+'…<textarea rows="3" maxlength="1000" data-clause="'+id+'">'+esc(c.value)+'</textarea></label>').join('');
        form.insertBefore(body,form.lastElementChild);
      }
      if(write)form.querySelector('[data-agreement]').onclick=()=>k==='res'?addR({editId:r.id}):editC(r.id);
      if(write&&config)form.querySelector('[data-config]').onclick=()=>config(r.id);
      form.onsubmit=async e=>{
        e.preventDefault();if(!write)return;
        const next={...r.sourceFields};
        for(const input of form.querySelectorAll('input')){
          const f=fields.get(input.dataset.id), value=input.value.trim();
          if(f.locked)continue;
          if(k==='lease'&&value){
            if(f.key==='birth'&&!normJ(value))return toast('تاریخ تولد یا ثبت معتبر نیست');
            if(f.key==='phone'&&!/^09[0-9]{9}$/.test(N(value)))return toast('شماره همراه معتبر نیست');
            if(f.key==='nid'&&!/^[0-9]{10,11}$/.test(N(value)))return toast('کد ملی یا شناسه ملی معتبر نیست');
          }
          if(!value||value===String(f.base))delete next[f.id];else next[f.id]=value;
        }
        for(const input of form.querySelectorAll('[data-clause]')){
          const id=input.dataset.clause,value=input.value.trim();
          if(!value||value===clauses.get(id).original)delete next[id];else next[id]=value;
        }
        r.sourceFields=next;if(await persistOk('اطلاعات سند ذخیره شد'))render();
      };
      btn('word').disabled=false;btn('word').onclick=()=>download(blob,false);
      await docx.renderAsync(await previewBlob(blob),preview,preview,{className:'source-page',useBase64URL:true,ignoreLastRenderedPageBreak:true});
      preview.dataset.paginating='';
      try{await paginatePreview(preview)}
      catch(err){status.textContent=(status.textContent+' — صفحه‌بندی: '+err.message).trim()}
      finally{delete preview.dataset.paginating}
      btn('print').disabled=host.classList.contains('draft-only');
      btn('print').onclick=()=>{
        const prev=document.title;
        document.title=titles[k]+(r.no?' '+r.no:'');
        try{window.print()}finally{setTimeout(()=>{document.title=prev},800)}
      };
    }catch(err){status.textContent='نمایش سند انجام نشد. '+err.message}
  }
  window.SourceForms={view,mount,mapped};
})();
