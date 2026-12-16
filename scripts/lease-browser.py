from playwright.sync_api import sync_playwright
from pathlib import Path
import os,tempfile,mimetypes
os.chdir(Path(__file__).resolve().parents[1])
out=Path(os.environ.get('SAMPLE_DIR',tempfile.mkdtemp()))
out.mkdir(exist_ok=True,parents=True)
errors=[]
from urllib.parse import urlparse
from zipfile import ZipFile
from lxml import etree as E
data=dict(customers=[dict(id='cust01',name='آرش آزمایشی',phone='09120000000',birth='1370/01/21',father='پدر نمونه',nid='0013542419',addr='نشانی آزمایشی')],projects=[dict(id='proj01',name='پروژه نمونه',addr='اصفهان',units=[dict(id='unit01',no='22',area=120,face='غربی',floor='2')])],contracts=[dict(id='cont01',cust='cust01',type='lease',unit='unit01',proj='proj01',no='1234',date='1404/12/02',total=300000000,dur='2',inst=[dict(id='dep001',amt=100000000,kind='deposit',date='1404/12/03',parts=[dict(id='paid01',amt=100000000,date='1404/12/28',ref='123456')]),dict(id='inst01',amt=100000000,date='1405/01/12',parts=[dict(id='paid02',amt=20000000,date='1405/01/12')]),dict(id='inst02',amt=100000000,date='1405/02/12')])],reservations=[],leads=[],parties=[],checks=[],ledger=[],cfg=dict(accounts=[],drafts=[]))
me=dict(id='operator',role='staff',name='کاربر آزمایشی',perms=['cont','cont_edit'],unitIds=[])
def route(r):
 path=urlparse(r.request.url).path
 if path.startswith('/api/'):
  value={'/api/auth/me':{'user':me},'/api/state':{'data':data,'version':1},'/api/meta/options':{}}.get(path,[])
  return r.fulfill(json=value)
 f=Path({'/workspace-policy.js':'server/workspace-policy.cjs','/settlement.js':'server/settlement.cjs','/vendor/jszip.js':'node_modules/jszip/dist/jszip.min.js','/vendor/docx.js':'node_modules/docx-preview/dist/docx-preview.min.js'}.get(path,'public'+path+('index.html' if path.endswith('/') else '')))
 if f.is_file():return r.fulfill(path=f,content_type='application/javascript' if path.endswith('.js') else mimetypes.guess_type(str(f))[0] or 'application/octet-stream')
 r.fulfill(status=404)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1380,'height':940})
 page.set_default_timeout(3000)
 page.route('**/*',route);page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto('http://localhost/');page.wait_for_timeout(350)
 page.evaluate("openDoc('cont01','c')")
 page.wait_for_timeout(650)
 assert page.locator('[data-action=word]:enabled').count()
 print(page.evaluate("Array.from(document.querySelectorAll('section.source-page article'),a=>[a.clientHeight,a.scrollHeight,a.innerText.slice(-42)])"))
 if page.locator('[data-action=word]:enabled').count():
  with page.expect_download() as dl:page.locator('[data-action=word]').click()
  dl.value.save_as(out/'Lease-Sample.docx')
  page.pdf(path=out/'Lease-Sample.pdf',prefer_css_page_size=True,print_background=True)
  z=ZipFile(out/'Lease-Sample.docx')
  texts=lambda name:[''.join(p.itertext()) for p in E.fromstring(z.read(name)).findall('.//{*}p')]
  txt=texts('word/document.xml')
  assert 'صد و هشتاد میلیون' in txt[10] and '۱۴۰۵/۰۱/۱۲' in txt[8] and '۱۴۰۵/۰۲/۱۲' in txt[8]
  assert '۱۸۰٬۰۰۰٬۰۰۰' not in ''.join(txt)
  assert '۱۴۰۵/۰۱/۰۴' in txt[16] and '۱۴۰۴/۱۲/۰۲' in txt[47]
  print([s for s in txt if 'مال‌الاجاره' in s or 'مستاجر متعهد است مبلغ' in s or 'مورد اجاره در تاریخ' in s or 'در صحت' in s][:5]);print(texts('word/header1.xml'))
  with ZipFile('public/templates/lease-blank.docx') as raw:
   body=E.fromstring(raw.read('word/document.xml'))
   for i,p in enumerate(body.findall('.//{*}p')):
     if i not in (4,6,8,10,12,15,17,23,46,48):
       clean=lambda x:''.join(x.split()).replace('\u202c','').replace('\u200e','').replace('\u200f','')
       assert clean(txt[i+int(i>12)])==clean(''.join(p.itertext())),i
 assert len(txt)==50 and '{{' not in ''.join(txt)
 page.evaluate("editLeaseDoc('cont01')");print(page.locator('#modal').inner_text()[:90])
 assert page.locator('#modal [name=start]').is_disabled()
 assert page.locator('#modal [name=handDate]').input_value()=='۱۴۰۵/۰۱/۰۴'
 page.evaluate("closeM();S.projects[0].units[0].face='';openDoc('cont01','c')")
 page.wait_for_selector('.draft-only .needs-value input')
 assert page.locator('[data-action=word]').is_disabled()
 assert page.locator('[data-action=print]').is_disabled()
 page.evaluate("S.projects[0].units[0].face='شرق';ME.blocked=['contract_terms'];openDoc('cont01','c')")
 page.wait_for_selector('[data-action=print]:enabled')
 assert not page.locator('[data-config]').count()
 assert page.evaluate('''()=>{const before=ME;try{
 const cases=[
   [[],[],[]],[['cust'],[],['cust']],[['cont','pay_add'],[],['cont']],
   [['write','res','cont','cust_write'],['cont','cust'],['res']],
   [['lead_write'],[],['lead']],[['acct'],[],['acct']],[['dash','inbox'],['dash'],['inbox']],
   [['rep'],[],['rep']],[['brief'],[],['brief']],[['legal'],[],['dash','inbox']]];
 return cases.every(([perms,blocked,want])=>{ME={role:'staff',perms,blocked,unitIds:[]};return firstNav().map(x=>x[0]).join()==want.join()})
 }finally{ME=before}}''')
 assert page.evaluate('''()=>!overlaps({leads:{put:[{id:'a'}],remove:[]}},{leads:{put:[{id:'b'}],remove:[]}})&&overlaps({customers:{put:[{id:'x'}],remove:[]}},{customers:{put:[],remove:['x']}})''')
 page.goto('http://localhost/admin/');page.wait_for_timeout(300)
 page.evaluate("""()=>{state.units=[{id:'one',name:'فروش',active:true,perms:['cont','write']}];userForm({role:'staff',perms:[],unitIds:['one'],blocked:['cont_edit']})}""")
 print(page.locator('.effective-preview').text_content())
 page.locator('[data-permission=cont]').select_option('deny')
 print(page.locator('.effective-preview').text_content())
 assert 'مشاهده قراردادها' not in page.locator('.effective-preview').text_content()
 page.get_by_text('تنظیم حسابداری فقط برای مشاهده',exact=True).evaluate('(b)=>b.click()')
 assert 'فقط مشاهده' in page.locator('.effective-preview').text_content()
 assert page.locator('[data-operation=check_change]').is_checked()==False
 assert not errors,errors
 b.close()
 print('Browser checks passed')
