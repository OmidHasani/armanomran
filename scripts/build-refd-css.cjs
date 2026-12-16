const fs = require('fs');
const path = require('path');

const src = process.argv[2] || path.join(process.env.USERPROFILE || '', 'Downloads', 'referral-detail-ui.html');
const dest = path.join(__dirname, '..', 'public', 'refd.css');
const html = fs.readFileSync(src, 'utf8');
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const scope = '#main .refd-ui';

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
    } else {
      // leave @keyframes etc. unscoped but rare in this mock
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
  .replace(/body\{[^}]*\}/g, '')
  .replace(/h1,h2,h3,p,dl,dd,dt,ul\{[^}]*\}/g, '')
  .replace(/button,input,select,textarea\{[^}]*\}/g, '')
  .replace(/button\{cursor:pointer\}/g, '')
  .replace(/svg\{flex:none;display:block\}/g, '')
  .replace(/:focus-visible\{[^}]*\}/g, '')
  /* Shell/chrome from standalone mock — app provides chrome */
  .replace(/\.shell\{[^}]*\}/g, '')
  .replace(/\.top\{[^}]*\}/g, '')
  .replace(/\.toast\{[^}]*\}/g, '')
  .replace(/html\[dir="rtl"\]\s*\.toast\{[^}]*\}/g, '')
  .replace(/\.toast\.on\{[^}]*\}/g, '')
  .replace(/html\[dir="rtl"\]\s*\.toast\.on\{[^}]*\}/g, '')
  /* Dialog overlay lives globally in app — skip mock ov/dlg to avoid clash */
  .replace(/\.ov\{[^}]*\}/g, '')
  .replace(/\.ov\.on\{[^}]*\}/g, '')
  .replace(/\.ov\.on\s*\.dlg\{[^}]*\}/g, '')
  .replace(/\.dlg\{[^}]*\}/g, '')
  .replace(/\.dlg-ic\{[^}]*\}/g, '')
  .replace(/\.dlg\.danger\s*\.dlg-ic\{[^}]*\}/g, '')
  .replace(/\.dlg\.warn\s*\.dlg-ic\{[^}]*\}/g, '')
  .replace(/\.dlg\s+h3\{[^}]*\}/g, '')
  .replace(/\.dlg-tx\{[^}]*\}/g, '')
  .replace(/\.dlg-body\{[^}]*\}/g, '')
  .replace(/\.dlg-body\s+label\{[^}]*\}/g, '')
  .replace(/\.dlg-body\s+select,\.dlg-body\s+textarea\{[^}]*\}/g, '')
  .replace(/\.dlg-body\s+textarea\{[^}]*\}/g, '')
  .replace(/\.dlg-body\s+select:focus,\.dlg-body\s+textarea:focus\{[^}]*\}/g, '')
  .replace(/\.sumbox\{[^}]*\}/g, '')
  .replace(/\.sumbox\s+div\{[^}]*\}/g, '')
  .replace(/\.sumbox\s+div:first-child\{[^}]*\}/g, '')
  .replace(/\.sumbox\s+span\{[^}]*\}/g, '')
  .replace(/\.sumbox\s+b\{[^}]*\}/g, '')
  .replace(/\.dlg-f\{[^}]*\}/g, '')
  .replace(/\.dlg-f\s+\.btn\{[^}]*\}/g, '')
  .replace(/\.btn\.danger\{[^}]*\}/g, '')
  .replace(/\.btn\.danger:hover\{[^}]*\}/g, '')
  .replace(/\.gone\{[^}]*\}/g, '')
  .replace(/\.gone\s+h3\{[^}]*\}/g, '')
  .replace(/\.gone\s+h2\{[^}]*\}/g, '')
  .replace(/\.gone\s+\.btn\{[^}]*\}/g, '')
  /* Drop any leftover dialog / toast / gone fragments */
  .replace(/\.dlg[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.sumbox[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.ov[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.gone[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.toast[^{\n]*\{[^}]*\}/g, '')
  .replace(/html\[dir="rtl"\][^{\n]*\{[^}]*\}/g, '')
  .replace(/^[ \t]*\.dlg[^\n{]*$/gm, '')
  .replace(/^[ \t]*html\[dir="rtl"\][^\n{]*$/gm, '')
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
  '--shadow:0 1px 2px rgba(17,24,39,.04),0 8px 24px rgba(17,24,39,.05)',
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
  '--shadow:none',
].join(';');

const out = [];
out.push('/* Exact port of referral-detail-ui.html — scoped under #main .refd-ui */');
out.push(`${scope}{`);
out.push('  color-scheme:light;');
out.push(`  ${lightTokens};`);
out.push('  max-width:1120px;margin:0 auto;padding:0 0 72px;');
out.push('  color:var(--ink);background:transparent;');
out.push('  font:14px/1.75 Vazirmatn,Tahoma,sans-serif;-webkit-font-smoothing:antialiased;');
out.push('  box-sizing:border-box;');
out.push('}');
/* Dark via explicit theme + system preference (same as styles.css / theme.js) */
out.push(`html.theme-dark ${scope},html[data-theme="dark"] ${scope}{color-scheme:dark;${darkTokens}}`);
out.push(`@media(prefers-color-scheme:dark){html:not([data-theme="light"]):not(.theme-light) ${scope}{color-scheme:dark;${darkTokens}}}`);
out.push('html.theme-light #main[data-view=wd],html.theme-light #main[data-view=ld],html[data-theme="light"] #main[data-view=wd],html[data-theme="light"] #main[data-view=ld]{background:#F7F8F8!important}');
out.push('#main[data-view=wd],#main[data-view=ld]{max-width:1120px!important;background:#F7F8F8}');
out.push(`@media(prefers-color-scheme:dark){html:not([data-theme="light"]):not(.theme-light) #main[data-view=wd],html:not([data-theme="light"]):not(.theme-light) #main[data-view=ld]{background:#0B0E0E!important}}`);
out.push('html.theme-dark #main[data-view=wd],html.theme-dark #main[data-view=ld],html[data-theme="dark"] #main[data-view=wd],html[data-theme="dark"] #main[data-view=ld]{background:#0B0E0E!important}');
out.push(`${scope} *, ${scope} *::before, ${scope} *::after{box-sizing:border-box}`);
out.push(`${scope} h1,${scope} h2,${scope} h3,${scope} p,${scope} dl,${scope} dd,${scope} dt,${scope} ul{margin:0}`);
out.push(`${scope} button,${scope} input,${scope} select,${scope} textarea{font:inherit;color:inherit}`);
out.push(`${scope} button{cursor:pointer}`);
out.push(`${scope} svg{flex:none;display:block}`);
out.push(`${scope} :focus-visible{outline:2px solid var(--acc);outline-offset:2px}`);
out.push(prefixCSS(s, scope));

/* Beat global .btn / .pri / .grid rules inside detail */
out.push(`${scope} .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:38px;padding:0 16px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-weight:500;font-size:13.5px;transition:background .15s,border-color .15s,transform .05s;box-shadow:none}`);
out.push(`${scope} .btn:hover{background:var(--hover);border-color:var(--line);color:var(--ink);opacity:1}`);
out.push(`${scope} .btn:active{transform:translateY(1px)}`);
out.push(`${scope} .btn.pri{background:var(--acc);border-color:var(--acc);color:var(--acc-ink);font-weight:600}`);
out.push(`${scope} .btn.pri:hover{filter:brightness(1.06);background:var(--acc);color:var(--acc-ink);opacity:1}`);
out.push(`${scope} .btn.icon{width:38px;padding:0}`);
out.push(`${scope} .btn.sm{height:30px;padding:0 12px;font-size:12.5px;border-radius:8px}`);
out.push(`${scope} .grid{display:grid;grid-template-columns:minmax(0,1fr) 304px;gap:28px;align-items:start}`);
out.push(`${scope} .card{background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);color:var(--ink)}`);
out.push(`${scope} .desc{background:var(--hover);border:1px solid var(--line);color:var(--ink2);box-shadow:none}`);
out.push(`${scope} .sum{background:var(--card);border:1px solid var(--line);box-shadow:var(--shadow)}`);
out.push(`${scope} .crumb{display:flex;align-items:center;gap:8px;color:var(--mut);font-size:13px;min-width:0;margin-bottom:28px}`);
out.push(`${scope} .crumb button{background:none;border:0;padding:4px 0;color:var(--mut);display:inline-flex;align-items:center;gap:6px;box-shadow:none}`);
out.push(`${scope} .crumb button:hover{color:var(--ink);background:none}`);
out.push(`${scope} .crumb i{font-style:normal;opacity:.5}`);
out.push(`${scope} .crumb span{color:var(--ink2);white-space:nowrap}`);
out.push(`${scope} .head h1{color:var(--ink)}`);
out.push(`${scope} .meta{color:var(--mut)}`);
out.push(`${scope} .sec>h2{color:var(--mut)}`);
out.push(`${scope} .status{background:var(--card);color:var(--ink);border-color:var(--line)}`);
out.push(`${scope} .d.waiting{background:var(--warn)!important;box-shadow:0 0 0 3px var(--warn-soft)!important}`);
out.push(`${scope} .d.working{background:var(--acc)!important;box-shadow:0 0 0 3px var(--acc-soft)!important}`);
out.push(`${scope} .flag.warn{background:var(--warn-soft);color:var(--warn)}`);
out.push(`${scope} .flag.late{background:var(--bad-soft);color:var(--bad)}`);
out.push(`${scope} .sum .amt{color:var(--ink)}`);
out.push(`${scope} .sum .due{color:var(--bad)}`);
out.push(`${scope} .kv dt{color:var(--mut)}`);
out.push(`${scope} .kv dd{color:var(--ink)}`);
out.push(`${scope} .rel-tx b,.rel-val{color:var(--ink)}`);
out.push(`${scope} .rel-tx small,.rel-tx em{color:var(--mut)}`);
out.push(`${scope} .ev-h b{color:var(--ink)}`);
out.push(`${scope} .ev-h time,.ev-by{color:var(--mut)}`);
out.push(`${scope} .ev p{color:var(--ink2)}`);
/* Files panel inside mock look */
out.push(`${scope} .file-fold{border:0!important;background:transparent!important;margin:0!important;padding:0!important;border-radius:0!important;box-shadow:none!important}`);
out.push(`${scope} .file-fold>summary{display:none}`);
out.push(`${scope} .files-body{padding:0}`);
out.push(`${scope} .file-results .bank-row,${scope} .file-results>div{display:flex;align-items:center;gap:14px;padding:14px 20px;border-top:1px solid var(--line2);background:transparent;border-inline:0;border-block-end:0;border-radius:0;margin:0}`);
out.push(`${scope} .file-results .bank-row:first-child,${scope} .file-results>div:first-child{border-top:0}`);
out.push(`${scope} .file-results a{font-weight:500;color:var(--ink);text-decoration:none}`);
out.push(`${scope} .file-results a:hover{color:var(--acc)}`);
out.push(`${scope} .file-results small{display:block;color:var(--mut);font-size:12px}`);
out.push(`${scope} .upload-row{display:flex;flex-wrap:wrap;align-items:end;gap:10px;margin:4px 20px 20px;padding:14px;border:1.5px dashed var(--line);border-radius:12px}`);
out.push(`${scope} .upload-row:hover{border-color:var(--acc);background:var(--acc-soft)}`);
out.push(`${scope} .upload-row label{display:grid;gap:4px;font-size:12px;color:var(--mut);flex:1;min-width:140px}`);
out.push(`${scope} .upload-row select,${scope} .upload-row input[type=file]{width:100%;border:1px solid var(--line);background:var(--card);border-radius:8px;padding:8px 10px;font:inherit;color:var(--ink)}`);
out.push(`${scope} .upload-row button{height:36px;padding:0 14px;border-radius:10px;border:0;background:var(--acc);color:var(--acc-ink);font:inherit;font-weight:600;cursor:pointer}`);
out.push(`${scope} .files-body>p[role=status]{padding:0 20px 16px;margin:0;color:var(--mut);font-size:12.5px}`);
out.push(`${scope} .files-body>p[role=status]:empty{display:none}`);
/* Linked rows when rendered as buttons */
out.push(`${scope} .rel-row{width:100%}`);
out.push(`${scope} details.stwrap>summary,${scope} details.more-wrap>summary{list-style:none;cursor:pointer}`);
out.push(`${scope} details.stwrap>summary::-webkit-details-marker,${scope} details.more-wrap>summary::-webkit-details-marker{display:none}`);
out.push(`${scope} details.stwrap[open] .status svg,${scope} details.more-wrap[open] .status svg{transform:rotate(180deg)}`);
out.push(`${scope} details.stwrap .stm,${scope} details.more-wrap .menu{display:block;position:absolute}`);
out.push(`${scope} details.stwrap:not([open]) .stm,${scope} details.more-wrap:not([open]) .menu{display:none}`);
out.push(`${scope} .menu{inset-inline-end:0;inset-inline-start:auto}`);
out.push(`${scope} .comp input,${scope} .comp textarea{box-shadow:none}`);
out.push(`${scope} .refd-field,${scope} .field{display:inline-flex!important;flex-direction:row!important;align-items:center!important;height:36px!important;width:auto!important}`);
out.push(`${scope} .refd-field select,${scope} .field select{width:auto!important;max-width:14rem;border:0!important;background:none!important;box-shadow:none;padding:0 4px 0 0!important;height:100%!important}`);
out.push(`${scope} .file .btn.sm{text-decoration:none;color:var(--ink)}`);
out.push(`${scope} .file-tx a{color:inherit;text-decoration:none}`);
out.push(`${scope} .file-tx a:hover{color:var(--acc)}`);
out.push(`${scope} .comp-title,${scope} .comp-note{width:100%;box-sizing:border-box;background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important}`);
out.push(`${scope} .comp-box{display:flex;flex-direction:column;gap:6px}`);
out.push(`${scope} .chipsel label{margin:0;display:inline-flex}`);
out.push(`${scope} .more-wrap{position:relative}`);
out.push(`${scope} .more-wrap>summary.btn.icon{list-style:none;display:inline-grid;place-items:center}`);
out.push(`${scope} details.stwrap>summary.status{list-style:none;display:inline-flex}`);
out.push(`${scope} .ev .refd-ic{padding:0!important;box-shadow:none!important;display:inline-grid!important;place-items:center!important}`);
out.push(`${scope} .ev.t-transfer .refd-ic,${scope} .ev.t-assign .refd-ic{background:var(--warn-soft);color:var(--warn);border-color:transparent}`);

fs.writeFileSync(dest, out.join('\n'));
console.log('wrote', dest, fs.statSync(dest).size, 'bytes');
