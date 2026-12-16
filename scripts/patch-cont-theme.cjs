const fs = require('fs');
const p = require('path').join(__dirname, '..', 'public', 'cont.css');
let s = fs.readFileSync(p, 'utf8');

s = s.replace(
  /#main \.cont-ui \.pj\.cur\{background:var\(--card\);color:var\(--ink\);font-weight:600;box-shadow:0 0 0 1px var\(--line\)\}/,
  '#main .cont-ui .pj.cur{background:var(--acc-soft);color:var(--ink);font-weight:600;box-shadow:0 0 0 1px var(--acc),0 0 0 4px var(--ring);border-color:transparent}'
);

s = s.replace(
  /#main \.cont-ui \.cchip\.cur,#main \.cont-ui \.fc\.cur\{background:var\(--ink\);border-color:var\(--ink\);color:var\(--bg\);font-weight:600\}/,
  '#main .cont-ui .cchip.cur,#main .cont-ui .fc.cur{background:var(--acc-soft);border-color:var(--acc);color:var(--acc);font-weight:600;box-shadow:0 0 0 3px var(--ring)}'
);

s = s.replace(
  /#main \.cont-ui \.cchip\.cur em,#main \.cont-ui \.fc\.cur small\{background:rgba\(255,255,255,\.16\);color:inherit;opacity:1\}/,
  '#main .cont-ui .cchip.cur em,#main .cont-ui .fc.cur small{background:rgba(15,118,110,.14);color:var(--acc);opacity:1}'
);

const marker = '/* Dark + selection polish */';
if (!s.includes(marker)) {
  s += `
${marker}
#main .cont-ui input,
#main .cont-ui select{
  background:var(--card)!important;
  color:var(--ink)!important;
  border-color:var(--line);
  box-shadow:none;
  -webkit-appearance:none;
  appearance:none;
}
#main .cont-ui .search input,
#main .cont-ui .sort select{
  background:transparent!important;
  color:var(--ink)!important;
  border:0!important;
  box-shadow:none!important;
}
#main .cont-ui .search,
#main .cont-ui .sort,
#main .cont-ui .card,
#main .cont-ui .kpi,
#main .cont-ui .file-fold{
  background:var(--card);
  border-color:var(--line);
  color:var(--ink);
}
#main .cont-ui .row .cno,
#main .cont-ui .row .sb{
  background:transparent!important;
  color:var(--mut)!important;
  border:0!important;
  box-shadow:none!important;
  max-width:none!important;
  margin:1px 0 0!important;
  padding:0!important;
}
#main .cont-ui .cchip.cur,
#main .cont-ui .fc.cur{
  background:var(--acc-soft)!important;
  border-color:var(--acc)!important;
  color:var(--acc)!important;
  box-shadow:0 0 0 3px var(--ring)!important;
}
#main .cont-ui .cchip.cur em,
#main .cont-ui .fc.cur small{
  background:color-mix(in srgb, var(--acc) 16%, transparent);
  color:var(--acc)!important;
}
#main .cont-ui .pj.cur{
  background:var(--acc-soft)!important;
  color:var(--ink)!important;
  border-color:transparent!important;
  box-shadow:0 0 0 1px var(--acc),0 0 0 4px var(--ring)!important;
}
#main .cont-ui .pj.cur .n{color:var(--acc)!important;opacity:1;font-weight:700}
#main .cont-ui .btn.pri{
  background:var(--acc)!important;
  border-color:var(--acc)!important;
  color:var(--acc-ink)!important;
  box-shadow:0 0 0 3px var(--ring);
}
#main .cont-ui input:-webkit-autofill,
#main .cont-ui input:-webkit-autofill:hover,
#main .cont-ui input:-webkit-autofill:focus{
  -webkit-text-fill-color:var(--ink);
  caret-color:var(--ink);
  transition:background-color 99999s ease-out;
  box-shadow:0 0 0 40px var(--card) inset;
}
`;
}

fs.writeFileSync(p, s);
console.log('patched', fs.statSync(p).size);
