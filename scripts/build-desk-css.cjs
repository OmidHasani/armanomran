const fs = require('fs');
const path = require('path');
const src = process.argv[2] || path.join(__dirname, '..', 'public', 'mocks', 'workspace-desk.html');
const dest = path.join(__dirname, '..', 'public', 'desk.css');
const html = fs.readFileSync(src, 'utf8');
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];

const pref = '#main .desk-ui';
const drop =
  /^\.(app|sb|brand|mark|nav|ng-t|ni|me|av|top-m|scrim|thm|toast|ovl|dlg|pop|tt|wrap)\b|^(html|body|\*|main|:root)/;

function prefixChunk(chunk) {
  return chunk.replace(/(^|})([^{}@]+)\{/g, (m, pre, sel) => {
    const trimmed = sel.trim();
    if (!trimmed) return m;
    const parts = trimmed
      .split(',')
      .map((s) => {
        s = s.trim();
        if (!s) return s;
        if (drop.test(s.replace(/\s+/g, ' ').split(' ')[0])) return null;
        if (s.startsWith(pref)) return s;
        if (s.startsWith(':')) return pref + ' ' + s;
        return pref + ' ' + s;
      })
      .filter(Boolean);
    if (!parts.length) return pre;
    return pre + parts.join(',') + '{';
  });
}

function prefixCSS(cssText) {
  let result = '', i = 0;
  while (i < cssText.length) {
    const at = cssText.indexOf('@', i);
    if (at === -1) {
      result += prefixChunk(cssText.slice(i));
      break;
    }
    result += prefixChunk(cssText.slice(i, at));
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
    const block = cssText.slice(at, j);
    const header = block.slice(0, brace - at + 1);
    const inner = block.slice(brace - at + 1, -1);
    if (/^@(media|supports|container)/.test(header)) {
      result += header + prefixChunk(inner) + '}';
    } else {
      // skip @keyframes etc or keep as-is if unused
      result += block;
    }
    i = j;
  }
  return result;
}

const header = `/* Desk UI — ported from workspace-desk mock, scoped to #main .desk-ui */\n`;
const out = header + prefixCSS(css);
fs.writeFileSync(dest, out);
console.log('wrote', dest, out.length, 'chars');
