/* Appearance: light / dark / auto — black & white + turquoise accent */
(function(){
  const KEY='arman-theme-mode';
  const modes=['light','dark','auto'];
  let mode='auto';
  try{const saved=localStorage.getItem(KEY);if(modes.includes(saved))mode=saved}catch(e){}

  function isDark(){
    return mode==='dark'||(mode==='auto'&&window.matchMedia('(prefers-color-scheme:dark)').matches);
  }
  function apply(){
    const root=document.documentElement;
    if(mode==='auto')root.removeAttribute('data-theme');
    else root.dataset.theme=mode;
    const dark=isDark();
    root.style.colorScheme=dark?'dark':'light';
    root.classList.toggle('theme-dark',dark);
    root.classList.toggle('theme-light',!dark);
    document.querySelectorAll('[data-theme-mode]').forEach(btn=>{
      btn.setAttribute('aria-pressed',String(btn.dataset.themeMode===mode));
    });
  }
  function setMode(next){
    if(!modes.includes(next))return;
    mode=next;
    try{localStorage.setItem(KEY,mode)}catch(e){}
    apply();
  }
  function getMode(){return mode}

  window.Theme={apply,setMode,getMode,isDark,modes};
  apply();
  try{
    matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>{if(mode==='auto')apply()});
  }catch(e){}
})();

function openAppearance(){
  const mode=Theme.getMode();
  const m=document.getElementById('modal');
  m.innerHTML=`<div class="box appearance-box" role="dialog" aria-labelledby="appeTitle">
    <h3 id="appeTitle" style="margin-top:0">ظاهر سامانه</h3>
    <p class="fd" style="margin:0 0 16px">پس‌زمینه سفید و مشکی با رنگ اصلی فیروزه‌ای. حالت نمایش را انتخاب کنید.</p>
    <div class="lb2">حالت نمایش</div>
    <div class="theme-seg" role="group" aria-label="حالت نمایش">
      <button type="button" data-theme-mode="light" aria-pressed="${mode==='light'}">روشن</button>
      <button type="button" data-theme-mode="dark" aria-pressed="${mode==='dark'}">تیره</button>
      <button type="button" data-theme-mode="auto" aria-pressed="${mode==='auto'}">خودکار</button>
    </div>
    <p class="fd" style="margin:14px 0 0">در حالت خودکار، ظاهر با تنظیمات سیستم شما هماهنگ می‌شود.</p>
    <div class="act"><button type="button" class="pri" onclick="closeM()">بستن</button></div>
  </div>`;
  openM();
  m.querySelectorAll('[data-theme-mode]').forEach(btn=>{
    btn.onclick=()=>{Theme.setMode(btn.dataset.themeMode);toast(btn.dataset.themeMode==='light'?'حالت روشن':btn.dataset.themeMode==='dark'?'حالت تیره':'حالت خودکار (سیستم)')};
  });
}
