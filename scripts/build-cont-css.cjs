const fs = require('fs');
const path = require('path');

const src = process.argv[2] || path.join(process.env.USERPROFILE || '', 'Downloads', 'contracts-ui (1).html');
const dest = path.join(__dirname, '..', 'public', 'cont.css');
const html = fs.readFileSync(src, 'utf8');
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const scope = '#main .cont-ui';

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
  .replace(/button,input,select\{[^}]*\}/g, '')
  .replace(/button\{cursor:pointer\}/g, '')
  .replace(/svg\{flex:none;display:block\}/g, '')
  .replace(/:focus-visible\{[^}]*\}/g, '')
  /* Shell/chrome from standalone mock — app provides chrome */
  .replace(/\.shell\{[^}]*\}/g, '')
  .replace(/\.top\{[^}]*\}/g, '')
  .replace(/\.brand\{[^}]*\}/g, '')
  .replace(/\.brand i\{[^}]*\}/g, '')
  .replace(/\.toast\{[^}]*\}/g, '')
  .replace(/\.toast\.on\{[^}]*\}/g, '')
  .replace(/\bmain\{min-width:0\}/g, '.cont-body{min-width:0}')
  /* Dialog overlay lives globally in app */
  .replace(/\.ovl\{[^}]*\}/g, '')
  .replace(/\.ovl\.on\{[^}]*\}/g, '')
  .replace(/\.dlg\{[^}]*\}/g, '')
  .replace(/\.ovl\.on \.dlg\{[^}]*\}/g, '')
  .replace(/\.dlg-ic\{[^}]*\}/g, '')
  .replace(/\.dlg h3\{[^}]*\}/g, '')
  .replace(/\.dlg-tx\{[^}]*\}/g, '')
  .replace(/\.dlg-body\{[^}]*\}/g, '')
  .replace(/\.dlg-body label\{[^}]*\}/g, '')
  .replace(/\.dlg-body select\{[^}]*\}/g, '')
  .replace(/\.dlg-body select:focus\{[^}]*\}/g, '')
  .replace(/\.dlg-f\{[^}]*\}/g, '')
  .replace(/\.dlg-f \.btn\{[^}]*\}/g, '')
  .replace(/\.ovl[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.dlg[^{\n]*\{[^}]*\}/g, '')
  .replace(/\.toast[^{\n]*\{[^}]*\}/g, '')
  .replace(/^[ \t]*\.ovl[^\n{]*$/gm, '')
  .replace(/^[ \t]*\.dlg[^\n{]*$/gm, '')
  .replace(/\n{3,}/g, '\n\n');

/* Sharper corners; rename .fc → .cchip to avoid global .fc column-card clash */
s = s
  .replace(/\.fc\b/g, '.cchip')
  .replace(/\.cchip\{([^}]*)border-radius:999px/g, '.cchip{$1border-radius:6px;flex-direction:row;box-shadow:none')
  .replace(/\.st\{([^}]*)border-radius:999px/g, '.st{$1border-radius:6px');

/* Column swap: party first, unit/contract second — update mobile grid areas */
s = s
  .replace(
    /grid-template-areas:"main st" "party party" "money money"/g,
    'grid-template-areas:"party st" "main main" "money money"'
  )
  .replace(/\.row>\.main\{grid-area:main\}/g, '.row>.party{grid-area:party}')
  .replace(/\.row>\.party\{grid-area:party;display:flex;align-items:baseline;gap:8px\}/g,
    '.row>.main{grid-area:main}.row>.party{display:flex;align-items:baseline;gap:8px}');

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
out.push('/* Exact port of contracts-ui — scoped under #main .cont-ui */');
out.push(`${scope}{`);
out.push('  color-scheme:light;');
out.push(`  ${lightTokens};`);
out.push('  max-width:1240px;margin:0 auto;padding:0 0 72px;');
out.push('  color:var(--ink);background:transparent;');
out.push('  font:14px/1.75 Vazirmatn,Tahoma,sans-serif;-webkit-font-smoothing:antialiased;');
out.push('  box-sizing:border-box;');
out.push('}');
out.push(`html.theme-dark ${scope},html[data-theme="dark"] ${scope}{color-scheme:dark;${darkTokens}}`);
out.push(`@media(prefers-color-scheme:dark){html:not([data-theme="light"]):not(.theme-light) ${scope}{color-scheme:dark;${darkTokens}}}`);
out.push('html.theme-light #main[data-view=cont],html[data-theme="light"] #main[data-view=cont]{background:#F7F8F8!important}');
out.push('#main[data-view=cont]{max-width:1240px!important;background:#F7F8F8}');
out.push(`@media(prefers-color-scheme:dark){html:not([data-theme="light"]):not(.theme-light) #main[data-view=cont]{background:#0B0E0E!important}}`);
out.push('html.theme-dark #main[data-view=cont],html[data-theme="dark"] #main[data-view=cont]{background:#0B0E0E!important}');
out.push(`${scope} *, ${scope} *::before, ${scope} *::after{box-sizing:border-box}`);
out.push(`${scope} h1,${scope} h2,${scope} h3,${scope} p,${scope} dl,${scope} dd,${scope} dt,${scope} ul{margin:0;padding:0}`);
out.push(`${scope} button,${scope} input,${scope} select{font:inherit;color:inherit}`);
out.push(`${scope} button{cursor:pointer}`);
out.push(`${scope} svg{flex:none;display:block}`);
out.push(`${scope} :focus-visible{outline:2px solid var(--acc);outline-offset:2px}`);
out.push(prefixCSS(s, scope));

/* Beat global .btn / .pri rules inside contracts UI */
out.push(`${scope} .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:38px;padding:0 16px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-weight:500;font-size:13.5px;transition:background .15s,border-color .15s,transform .05s;box-shadow:none;white-space:nowrap}`);
out.push(`${scope} .btn:hover{background:var(--hover);border-color:var(--line);color:var(--ink);opacity:1}`);
out.push(`${scope} .btn:active{transform:translateY(1px)}`);
out.push(`${scope} .btn.pri{background:var(--acc);border-color:var(--acc);color:var(--acc-ink);font-weight:600}`);
out.push(`${scope} .btn.pri:hover{filter:brightness(1.06);background:var(--acc);color:var(--acc-ink);opacity:1}`);
out.push(`${scope} .btn .cnt{min-width:20px;height:20px;padding:0 6px;border-radius:99px;background:var(--hover);color:var(--mut);font-size:11.5px;display:inline-grid;place-items:center}`);
out.push(`${scope} .head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;flex-wrap:wrap;margin-bottom:28px}`);
out.push(`${scope} .file-fold{margin:0 0 16px;border:1px solid var(--line);border-radius:12px;background:var(--card);padding:0 14px}`);
out.push(`${scope} .file-fold>summary{padding:12px 0;cursor:pointer;font-weight:600;color:var(--ink2)}`);
out.push(`${scope} .file-fold .bank-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--line2)}`);
out.push(`${scope} .file-fold .bank-row button{height:32px;padding:0 12px;border-radius:8px;border:1px solid var(--line);background:var(--card);font-size:12.5px}`);
out.push(`${scope} .file-fold .bank-row button.x{color:var(--bad);border-color:var(--bad-soft)}`);

fs.writeFileSync(dest, out.join('\n'));
console.log('wrote', dest, fs.statSync(dest).size, 'bytes');
