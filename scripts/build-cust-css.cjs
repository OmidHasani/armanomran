const fs = require('fs');
const html = fs.readFileSync('C:/Users/trick/Downloads/customers-ui(3).html', 'utf8');
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const scope = '#main .cust-ui';

function prefixChunk(chunk, pref) {
  return chunk.replace(/(^|})([^{}@]+)\{/g, (m, pre, sel) => {
    const trimmed = sel.trim();
    if (!trimmed) return m;
    const parts = trimmed.split(',').map((s) => {
      s = s.trim();
      if (!s) return s;
      if (s.startsWith(pref)) return s;
      if (s.startsWith(':')) return pref + ' ' + s;
      return pref + ' ' + s;
    }).join(',');
    return pre + parts + '{';
  });
}

function prefixCSS(cssText, pref) {
  let result = '', i = 0;
  while (i < cssText.length) {
    const at = cssText.indexOf('@media', i);
    if (at === -1) {
      result += prefixChunk(cssText.slice(i), pref);
      break;
    }
    result += prefixChunk(cssText.slice(i, at), pref);
    const brace = cssText.indexOf('{', at);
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
    result += header + prefixChunk(body, pref) + '}';
    i = j;
  }
  return result;
}

let s = css
  .replace(/:root\{[^}]*\}/g, '')
  .replace(/@media\(prefers-color-scheme:dark\)\{:root:not\(\[data-theme=light\]\)\{[^}]*\}\}/g, '')
  .replace(/:root\[data-theme=dark\]\{[^}]*\}/g, '')
  .replace(/:root\[data-theme=light\]\{[^}]*\}/g, '')
  .replace(/\*\{box-sizing:border-box\}/g, '')
  .replace(/body\{[^}]*\}/g, '')
  .replace(/\[hidden\]\{[^}]*\}/g, '')
  .replace(/h1,h2,h3,h4,p,ul\{[^}]*\}/g, '')
  .replace(/ul\{list-style:none\}/g, '')
  .replace(/svg\{flex:none\}/g, '')
  .replace(/button\{font:inherit;color:inherit;cursor:pointer\}/g, '')
  .replace(/\.shell\{[^}]*\}/g, '')
  /* Brand/theme chrome from mock shell — not used inside app */
  .replace(/\.bar\{display:flex;justify-content:space-between;align-items:center;margin-bottom:26px\}/g, '')
  .replace(/\.brand\{[^}]*\}/g, '')
  .replace(/\.th\{[^}]*\}/g, '')
  .replace(/\.th:hover\{[^}]*\}/g, '')
  .replace(/@media\(prefers-color-scheme:dark\)\{:root:not\(\[data-theme=light\]\)\{--warn:[^}]*\}\}/g, '')
  .replace(/:root\[data-theme=dark\]\{--warn:[^}]*\}/g, '');

const out = [];
out.push('/* Exact port of customers-ui(3).html — scoped under #main .cust-ui */');
out.push(`${scope}{`);
out.push('  color-scheme:light dark;');
out.push('  --card:#fff;--on:#fff;--onc:#fff;--bg:#fff;--ink:#0B0F0E;--mut:#66726F;--line:#E2E8E6;--soft:#F5F8F7;--t:#14B8A6;--td:#0D8F83;--tb:#E7F8F5;--warn:#B45309;--r:10px;');
out.push('  max-width:960px;margin:0 auto;padding:0 0 72px;');
out.push('  background:var(--bg);color:var(--ink);');
out.push('  font:14.5px/1.75 Vazirmatn,Tahoma,sans-serif;-webkit-font-smoothing:antialiased;');
out.push('  box-sizing:border-box;');
out.push('}');
out.push(`@media(prefers-color-scheme:dark){html:not([data-theme=light]) ${scope}{--bg:#0A0F0E;--card:#111918;--on:#0A0F0E;--onc:#04211E;--ink:#EAF1EF;--mut:#8E9B98;--line:#24312F;--soft:#18221F;--t:#2DD4BF;--td:#5EEAD4;--tb:#0F2D29;--warn:#FBBF24}}`);
out.push(`html[data-theme=dark] ${scope}{--bg:#0A0F0E;--card:#111918;--on:#0A0F0E;--onc:#04211E;--ink:#EAF1EF;--mut:#8E9B98;--line:#24312F;--soft:#18221F;--t:#2DD4BF;--td:#5EEAD4;--tb:#0F2D29;--warn:#FBBF24}`);
out.push('#main[data-view=cust],#main[data-view=cv]{max-width:960px!important}');
out.push(`${scope} *, ${scope} *::before, ${scope} *::after{box-sizing:border-box}`);
out.push(`${scope} [hidden]{display:none!important}`);
out.push(`${scope} h1,${scope} h2,${scope} h3,${scope} h4,${scope} p,${scope} ul{margin:0;padding:0}`);
out.push(`${scope} ul{list-style:none}`);
out.push(`${scope} svg{flex:none}`);
out.push(`${scope} button{font:inherit;color:inherit;cursor:pointer;box-shadow:none;background:transparent;border:0}`);
out.push(prefixCSS(s, scope));
/* Beat app global button.pri / .top rules */
out.push(`${scope} .btn{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 16px;border:1.5px solid var(--ink);border-radius:8px;background:var(--card);color:var(--ink);font-weight:600;transition:.15s}`);
out.push(`${scope} .btn:hover{background:var(--ink);color:var(--on);border-color:var(--ink)}`);
out.push(`${scope} .btn.dark{background:var(--ink);color:var(--on);border-color:var(--ink)}`);
out.push(`${scope} .btn.dark:hover{background:var(--td);border-color:var(--td);color:var(--on)}`);
out.push(`${scope} .btn.sm{height:32px;padding:0 12px;font-size:12.5px;border-width:1px;border-color:var(--line);background:var(--card);color:var(--ink)}`);
out.push(`${scope} .btn.sm:hover{background:var(--soft);color:var(--ink);border-color:var(--ink)}`);
out.push(`${scope} .top{display:flex;align-items:baseline;gap:12px;margin-bottom:18px;flex-wrap:wrap;justify-content:flex-start}`);
out.push(`${scope} .top h1{font-size:26px;font-weight:800;letter-spacing:-.02em;margin:0}`);
out.push(`${scope} .top p{color:var(--mut);margin-top:2px}`);
/* Progress bars must win over any leftover .bar chrome rules */
out.push(`${scope} span.bar{display:block!important;height:6px!important;border-radius:6px;background:var(--line);overflow:hidden;margin:0!important;justify-content:unset;align-items:unset}`);
out.push(`${scope} span.bar u{display:block;height:100%;background:var(--t);border-radius:6px}`);
out.push(`${scope} .cu-hit{position:absolute;inset:0;opacity:0;border:0;cursor:pointer;z-index:0}`);
out.push(`${scope} .cu{position:relative}`);
out.push(`${scope} .cu .av,${scope} .cu .cm,${scope} .cu .cs,${scope} .cu .mn{position:relative;z-index:1}`);
out.push(`${scope} .ck label{display:contents;cursor:pointer}`);
out.push(`${scope} .ck input{position:absolute;opacity:0;width:0;height:0;pointer-events:none}`);
out.push(`${scope} .file-fold{border:0!important;background:transparent!important;margin:0!important;padding:0!important;border-radius:0!important;box-shadow:none!important}`);
out.push(`${scope} .file-fold>summary{padding:0 0 10px;color:var(--mut);font-size:13px;font-weight:700}`);
out.push(`${scope} .bank-row{border-color:var(--line);background:transparent}`);
out.push(`${scope} .ev-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}`);
out.push(`${scope} .ev.is-pending strong{color:var(--warn)}`);
out.push(`${scope} #pane > h3,${scope} .pane > h3{font-size:13px;font-weight:700;color:var(--mut);margin:0 0 14px;display:flex;justify-content:space-between;align-items:center;gap:8px}`);
out.push(`${scope} #pane > h3 + *,${scope} .pane > h3 + *{margin-bottom:22px}`);
out.push(`${scope} .action-menu[open]>div{box-shadow:none}`);
out.push(`${scope} .mn summary.btn.ops{border:1.5px solid var(--ink);background:var(--card)}`);
out.push(`${scope} .search input{color:var(--ink)}`);
out.push(`${scope} .chips button{font:inherit;cursor:pointer}`);

fs.writeFileSync('D:/Arman Holding/public/cust.css', out.join('\n'));
console.log('wrote', fs.statSync('D:/Arman Holding/public/cust.css').size, 'bytes');
