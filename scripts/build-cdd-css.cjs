const fs = require('fs');
const path = require('path');

const src = process.argv[2] || path.join(process.env.USERPROFILE || '', 'Downloads', 'contract-dossier (5).html');
const dest = path.join(__dirname, '..', 'public', 'cdd.css');
const html = fs.readFileSync(src, 'utf8');
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const scope = '#main .cdd-ui';

function prefixChunk(chunk, pref) {
  return chunk.replace(/(^|})([^{}@]+)\{/g, (m, pre, sel) => {
    const trimmed = sel.trim();
    if (!trimmed) return m;
    const parts = trimmed.split(',').map((s) => {
      s = s.trim();
      if (!s) return s;
      if (s.startsWith(pref)) return s;
      if (s.startsWith(':')) return pref + ' ' + s;
      if (s.startsWith('html')) return s.replace(/^html([^\s,]*)/, (h) => h + ' ' + pref);
      return pref + ' ' + s;
    }).join(',');
    return pre + parts + '{';
  });
}

function prefixCSS(cssText, pref) {
  let result = '', i = 0;
  while (i < cssText.length) {
    const at = cssText.indexOf('@', i);
    if (at === -1) {
      result += prefixChunk(cssText.slice(i), pref);
      break;
    }
    result += prefixChunk(cssText.slice(i, at), pref);
    const brace = cssText.indexOf('{', at);
    if (brace === -1) {
      result += cssText.slice(at);
      break;
    }
    let depth = 0, j = brace;
    for (; j < cssText.length; j++) {
      if (cssText[j] === '{') depth++;
      else if (cssText[j] === '}') {
        depth--;
        if (depth === 0) {
          j++;
          break;
        }
      }
    }
    const header = cssText.slice(at, brace + 1);
    const body = cssText.slice(brace + 1, j - 1);
    if (header.startsWith('@media') || header.startsWith('@supports')) {
      result += header + prefixChunk(body, pref) + '}';
    } else if (header.startsWith('@media print')) {
      result += header + prefixChunk(body, pref) + '}';
    } else {
      result += header + body + '}';
    }
    i = j;
  }
  return result;
}

let s = css
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/@media\s*\(prefers-color-scheme\s*:\s*dark\)\s*\{\s*:root[^{]*\{[^}]*\}\s*\}/g, '')
  .replace(/:root[^{]*\{[^}]*\}/g, '')
  .replace(/\*\{box-sizing:border-box\}/g, '')
  .replace(/html\{scroll-padding-top:[^}]*\}/g, '')
  .replace(/(^|[{};,\s])body\{[^}]*\}/g, '$1')
  .replace(/h1,h2,h3,p,dl,dd,dt,ul\{[^}]*\}/g, '')
  .replace(/button,input,select,textarea\{[^}]*\}/g, '')
  .replace(/button\{cursor:pointer\}/g, '')
  .replace(/svg\{flex:none;display:block\}/g, '')
  .replace(/:focus-visible\{[^}]*\}/g, '')
  /* Shell/chrome from standalone mock */
  .replace(/\.shell\{[^}]*\}/g, '')
  .replace(/(^|[{};\s])\.top\{[^}]*\}/g, '$1')
  .replace(/\.toast\{[^}]*\}/g, '')
  .replace(/\.toast\.on\{[^}]*\}/g, '')
  /* Dialogs live in app (dlg.css) */
  .replace(/\.ovl\{[^}]*\}/g, '')
  .replace(/\.ovl\.on\{[^}]*\}/g, '')
  .replace(/\.dlg\{[^}]*\}/g, '')
  .replace(/\.dlg\.wide\{[^}]*\}/g, '')
  .replace(/\.ovl\.on \.dlg\{[^}]*\}/g, '')
  .replace(/\.dlg-ic\{[^}]*\}/g, '')
  .replace(/\.dlg\.danger \.dlg-ic\{[^}]*\}/g, '')
  .replace(/\.dlg\.warn \.dlg-ic\{[^}]*\}/g, '')
  .replace(/\.dlg h3\{[^}]*\}/g, '')
  .replace(/\.dlg-tx\{[^}]*\}/g, '')
  .replace(/\.dlg-body\{[^}]*\}/g, '')
  .replace(/\.dlg-body label\{[^}]*\}/g, '')
  .replace(/\.dlg-body select,\.dlg-body textarea,\.dlg-body input\[type=text\],\.dlg-body input:not\(\[type\]\),\.dlg-body input\[type=file\]\{[^}]*\}/g, '')
  .replace(/\.dlg-body textarea\{[^}]*\}/g, '')
  .replace(/\.dlg-body select:focus,\.dlg-body textarea:focus,\.dlg-body input:focus\{[^}]*\}/g, '')
  .replace(/\.amtin\{[^}]*\}/g, '')
  .replace(/\.amtin input\{[^}]*\}/g, '')
  .replace(/\.amtin span\{[^}]*\}/g, '')
  .replace(/\.two-c\{[^}]*\}/g, '')
  .replace(/\.quick\{[^}]*\}/g, '')
  .replace(/\.quick button\{[^}]*\}/g, '')
  .replace(/\.quick button:hover\{[^}]*\}/g, '')
  .replace(/\.sumbox\{[^}]*\}/g, '')
  .replace(/\.sumbox div\{[^}]*\}/g, '')
  .replace(/\.sumbox div:first-child\{[^}]*\}/g, '')
  .replace(/\.sumbox span\{[^}]*\}/g, '')
  .replace(/\.sumbox b\{[^}]*\}/g, '')
  .replace(/\.dlg-f\{[^}]*\}/g, '')
  .replace(/\.dlg-f \.btn\{[^}]*\}/g, '')
  .replace(/\.ctable\{[^}]*\}/g, '')
  .replace(/\.crow\{[^}]*\}/g, '')
  .replace(/\.crow:first-child\{[^}]*\}/g, '')
  .replace(/\.crow input\[type=text\]\{[^}]*\}/g, '')
  .replace(/\.crow input\[type=checkbox\]\{[^}]*\}/g, '')
  .replace(/\.cfoot\{[^}]*\}/g, '')
  .replace(/\.gone\{[^}]*\}/g, '')
  .replace(/\.gone h2\{[^}]*\}/g, '')
  .replace(/\.gone \.btn\{[^}]*\}/g, '')
  .replace(/\.ovl[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.dlg[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.toast[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.gone[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.sumbox[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.amtin[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.two-c[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.quick[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.ctable[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.crow[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.cfoot[^{\n]*\{[^}]*\}/g, '')
  .replace(/^[ \t]*\.ovl[^\n{]*$/gm, '')
  .replace(/^[ \t]*\.dlg[^\n{]*$/gm, '')
  /* Full-page subviews sit inside .cdd-ui, not fixed over body */
  .replace(/\.fp\{position:fixed;inset:0;z-index:40;background:var\(--bg\);overflow:auto;opacity:0;transform:translateX\(-28px\);transition:opacity \.2s,transform \.24s;padding-top:env\(safe-area-inset-top,0px\)\}/g,
    '.fp{background:transparent;overflow:visible;opacity:1;transform:none;padding:0}')
  .replace(/\.fp\.on\{opacity:1;transform:none\}/g, '')
  .replace(/\.dov\.on \.dw\{[^}]*\}/g, '')
  .replace(/\.dov\.on\{[^}]*\}/g, '')
  .replace(/\.dov\{[^}]*\}/g, '')
  .replace(/\.dw-h h3\{[^}]*\}/g, '')
  .replace(/\.dw-b \.dl\{[^}]*\}/g, '')
  .replace(/\.dw-sec\{[^}]*\}/g, '')
  .replace(/\.dw-h\{[^}]*\}/g, '')
  .replace(/\.dw-b\{[^}]*\}/g, '')
  .replace(/\.dw\{[^}]*\}/g, '')
  .replace(/@media\(max-width:560px\)\{\.dw-h,\.dw-b\{[^}]*\}\}/g, '')
  .replace(/@media print\{[^}]*\}/g, '/*print*/')
  .replace(/\.dov\.on\s*/g, '')
  .replace(/@media\([^)]+\)\{\.dw-h,\}/g, '')
  .replace(/\/\*print\*\//g, '')
  .replace(/\n{3,}/g, '\n\n');

const lightTokens = [
  '--bg:#F7F8F8',
  '--card:#FFFFFF',
  '--ink:#14201D',
  '--ink2:#46524F',
  '--mut:#7B8784',
  '--line:#E8ECEB',
  '--line2:#F0F3F2',
  '--acc:#0F766E',
  '--acc-ink:#FFFFFF',
  '--acc-soft:#E6F3F1',
  '--hover:#F4F6F6',
  '--warn:#9A5B0A',
  '--warn-soft:#FBF1DF',
  '--bad:#B3261E',
  '--bad-soft:#FBEAE8',
  '--info:#2A5F7E',
  '--info-soft:#E7F0F6',
  '--ring:rgba(15,118,110,.18)',
].join(';');

const darkTokens = [
  '--bg:#0B0E0E',
  '--card:#121716',
  '--ink:#ECF2F0',
  '--ink2:#B5C0BD',
  '--mut:#7F8C88',
  '--line:#212928',
  '--line2:#1A2120',
  '--acc:#4FD1C5',
  '--acc-ink:#06201D',
  '--acc-soft:#123430',
  '--hover:#171E1D',
  '--warn:#F0B35E',
  '--warn-soft:#33270F',
  '--bad:#FF8F85',
  '--bad-soft:#3A1B19',
  '--info:#8CC4E4',
  '--info-soft:#14293A',
  '--ring:rgba(79,209,197,.22)',
].join(';');

const out = [];
out.push('/* Exact port of contract-dossier (5).html — scoped under #main .cdd-ui */');
out.push(`${scope}{`);
out.push('  color-scheme:light;');
out.push(`  ${lightTokens};`);
out.push('  max-width:1160px;margin:0 auto;padding:0 0 72px;');
out.push('  color:var(--ink);background:transparent;');
out.push('  font:14px/1.75 Vazirmatn,Tahoma,sans-serif;-webkit-font-smoothing:antialiased;');
out.push('  box-sizing:border-box;');
out.push('}');
out.push(`html.theme-dark ${scope},html[data-theme="dark"] ${scope}{color-scheme:dark;${darkTokens}}`);
out.push(`@media(prefers-color-scheme:dark){html:not([data-theme="light"]):not(.theme-light) ${scope}{color-scheme:dark;${darkTokens}}}`);
out.push('html.theme-light #main[data-view=cd],html[data-theme="light"] #main[data-view=cd]{background:#F7F8F8!important}');
out.push('#main[data-view=cd]{max-width:1160px!important;background:#F7F8F8}');
out.push(`@media(prefers-color-scheme:dark){html:not([data-theme="light"]):not(.theme-light) #main[data-view=cd]{background:#0B0E0E!important}}`);
out.push('html.theme-dark #main[data-view=cd],html[data-theme="dark"] #main[data-view=cd]{background:#0B0E0E!important}');
out.push(`${scope} *, ${scope} *::before, ${scope} *::after{box-sizing:border-box}`);
out.push(`${scope} h1,${scope} h2,${scope} h3,${scope} p,${scope} dl,${scope} dd,${scope} dt,${scope} ul{margin:0;padding:0}`);
out.push(`${scope} button,${scope} input,${scope} select,${scope} textarea{font:inherit;color:inherit}`);
out.push(`${scope} button{cursor:pointer}`);
out.push(`${scope} svg{flex:none;display:block}`);
out.push(`${scope} :focus-visible{outline:2px solid var(--acc);outline-offset:2px}`);
out.push(prefixCSS(s, scope));

/* Beat global .btn / .card / .grid */
out.push(`${scope} .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:38px;padding:0 16px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-weight:500;font-size:13.5px;transition:background .15s,border-color .15s,transform .05s;box-shadow:none;white-space:nowrap}`);
out.push(`${scope} .btn:hover{background:var(--hover);border-color:var(--line);color:var(--ink);opacity:1}`);
out.push(`${scope} .btn:active{transform:translateY(1px)}`);
out.push(`${scope} .btn.pri{background:var(--acc);border-color:var(--acc);color:var(--acc-ink);font-weight:600}`);
out.push(`${scope} .btn.pri:hover{filter:brightness(1.06);background:var(--acc);color:var(--acc-ink);opacity:1}`);
out.push(`${scope} .btn.danger{background:var(--bad);border-color:var(--bad);color:#fff;font-weight:600}`);
out.push(`${scope} .btn.ghost-d{color:var(--bad);border-color:color-mix(in srgb,var(--bad) 30%,var(--line))}`);
out.push(`${scope} .btn.icon{width:38px;padding:0}`);
out.push(`${scope} .btn.sm{height:30px;padding:0 12px;font-size:12.5px;border-radius:8px}`);
out.push(`${scope} .btn.xs{height:26px;width:26px;padding:0;border-radius:8px;border-color:transparent;background:none;color:var(--mut);box-shadow:none}`);
out.push(`${scope} .btn.xs:hover{background:var(--hover);color:var(--ink)}`);
out.push(`${scope} .btn[disabled]{opacity:.5;pointer-events:none}`);
out.push(`${scope} .card{background:var(--card);border:1px solid var(--line);border-radius:18px;box-shadow:none;color:var(--ink);overflow:hidden}`);
out.push(`${scope} .grid{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:28px;align-items:start}`);
out.push(`${scope} .main{min-width:0;display:grid;gap:24px}`);
out.push(`${scope} .crumb{display:flex;align-items:center;gap:8px;color:var(--mut);font-size:13px;min-width:0;margin-bottom:28px}`);
out.push(`${scope} .crumb button{background:none;border:0;padding:4px 0;color:var(--mut);display:inline-flex;align-items:center;gap:6px;box-shadow:none}`);
out.push(`${scope} .crumb button:hover{color:var(--ink);background:none}`);
out.push(`${scope} .crumb i{font-style:normal;opacity:.5}`);
out.push(`${scope} .crumb span{color:var(--ink2);white-space:nowrap}`);
out.push(`${scope} .link{background:none;border:0;padding:0;color:var(--acc);font-weight:500;font-size:13px;box-shadow:none}`);
out.push(`${scope} .link:hover{text-decoration:underline;text-underline-offset:4px;background:none}`);
/* Popover menu via details */
out.push(`${scope} .pop{position:absolute;z-index:50;min-width:220px;inset-inline-end:0;top:calc(100% + 6px);background:var(--card);border:1px solid var(--line);border-radius:12px;padding:6px;box-shadow:0 14px 36px rgba(0,0,0,.16)}`);
out.push(`${scope} .pop button{display:flex;width:100%;align-items:center;gap:10px;text-align:start;background:none;border:0;padding:9px 12px;border-radius:8px;font-size:13.5px;color:var(--ink);box-shadow:none}`);
out.push(`${scope} .pop button:hover{background:var(--hover)}`);
out.push(`${scope} .pop .x{color:var(--bad)}`);
out.push(`${scope} .pop hr{border:0;border-top:1px solid var(--line2);margin:4px 6px}`);
out.push(`${scope} details.more-wrap{position:relative}`);
out.push(`${scope} details.more-wrap>summary{list-style:none;cursor:pointer}`);
out.push(`${scope} details.more-wrap>summary::-webkit-details-marker{display:none}`);
out.push(`${scope} details.more-wrap:not([open]) .pop{display:none}`);
/* Files panel inside mock look */
out.push(`${scope} .file-fold{border:0!important;background:transparent!important;margin:0!important;padding:0!important;border-radius:0!important;box-shadow:none!important}`);
out.push(`${scope} .file-fold>summary{display:none}`);
out.push(`${scope} .files-body{padding:0}`);
out.push(`${scope} .file-results .bank-row,${scope} .file-results>div{display:flex;align-items:center;gap:14px;padding:16px 24px;border-top:1px solid var(--line2);background:transparent;margin:0}`);
out.push(`${scope} .file-results .bank-row:first-child,${scope} .file-results>div:first-child{border-top:0}`);
out.push(`${scope} .file-results a{font-weight:500;color:var(--ink);text-decoration:none}`);
out.push(`${scope} .file-results a:hover{color:var(--acc)}`);
out.push(`${scope} .file-results small{display:block;color:var(--mut);font-size:12px}`);
out.push(`${scope} .upload-row{display:flex;flex-wrap:wrap;align-items:end;gap:10px;margin:4px 24px 20px;padding:14px;border:1.5px dashed var(--line);border-radius:12px}`);
out.push(`${scope} .upload-row:hover{border-color:var(--acc);background:var(--acc-soft)}`);
out.push(`${scope} .upload-row label{display:grid;gap:4px;font-size:12px;color:var(--mut);flex:1;min-width:140px}`);
out.push(`${scope} .upload-row select,${scope} .upload-row input[type=file],${scope} .upload-row input[type=text]{width:100%;border:1px solid var(--line);background:var(--card);border-radius:8px;padding:8px 10px;font:inherit;color:var(--ink)}`);
out.push(`${scope} .upload-row button{height:36px;padding:0 14px;border-radius:10px;border:0;background:var(--acc);color:var(--acc-ink);font:inherit;font-weight:600;cursor:pointer}`);
out.push(`${scope} .files-body>p[role=status]{padding:0 24px 16px;margin:0;color:var(--mut);font-size:12.5px}`);
out.push(`${scope} .files-body>p[role=status]:empty{display:none}`);
/* Installment inline edit inside dossier */
out.push(`${scope} .install-line.ic.edit{padding:16px 24px;border-top:1px solid var(--line2)}`);
out.push(`${scope} .uc-edit-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}`);
out.push(`${scope} .uc-edit-grid label{display:grid;gap:6px;font-size:12px;color:var(--mut)}`);
out.push(`${scope} .uc-edit-grid .span2{grid-column:1/-1}`);
out.push(`${scope} .uc-edit-grid input,${scope} .uc-edit-grid select{width:100%;border:1px solid var(--line);background:var(--card);border-radius:10px;padding:10px 12px;font-size:13.5px;color:var(--ink);outline:none}`);
out.push(`${scope} .uc-actions{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}`);
out.push(`@media(max-width:1000px){${scope} .grid{grid-template-columns:minmax(0,1fr);gap:20px}${scope} .side{display:contents}${scope} .side .sum{order:-1}${scope} .side .blk-card{order:1}}`);
out.push(`/* Year bodies collapsed unless .yr.on — print override only inside @media print */`);
out.push(`${scope} .yr-body{display:none!important}`);
out.push(`${scope} .yr.on .yr-body{display:block!important}`);
out.push(`@media print{${scope} .head-acts,${scope} .seg,${scope} .pop,${scope} .tools,${scope} .btn.sm,${scope} .side .blk-card{display:none!important}${scope} .grid{grid-template-columns:1fr}${scope} .pane{display:grid!important}${scope} .yr-body{display:block!important}}`);

fs.writeFileSync(dest, out.join('\n'));
console.log('wrote', dest, fs.statSync(dest).size, 'bytes');
