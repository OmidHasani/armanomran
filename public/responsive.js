// Keep column headings with their values when a table reflows inside a narrow panel.
// Scale A4 document previews to the host width so pages never overflow horizontally.
(() => {
  const selector = '.wrap > table, .table-wrap table, .activity-table table';
  function labelRows(table, rows) {
    const headings = table.tHead?.rows[0]?.cells;
    if (!headings) return;
    for (const row of rows) {
      if (row.parentElement.tagName !== 'TBODY') continue;
      let column = 0;
      for (const cell of row.cells) {
        cell.dataset.column = headings[column]?.textContent.trim() || '';
        column += cell.colSpan;
      }
    }
  }
  function prepare(node) {
    if (node.nodeType !== 1) return;
    const table = node.closest(selector);
    if (table) labelRows(table, node.matches('tr') ? [node] : node.querySelectorAll('tbody tr,tr'));
    for (const child of node.querySelectorAll(selector)) labelRows(child, child.rows);
  }

  let previewHost;
  const fitPreview = new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) {
      const pages = target.querySelectorAll('.source-page-wrapper, .paper.legal');
      const width = contentRect.width;
      if (!width) continue;
      for (const page of pages) {
        const natural = page.scrollWidth || page.offsetWidth;
        if (!natural) continue;
        const zoom = Math.min(1, (width - 4) / natural);
        page.style.setProperty('--preview-zoom', String(zoom > 0.05 ? zoom : 1));
      }
    }
  });
  function observePreview() {
    const page = document.querySelector('.source-page-wrapper, .paper.legal');
    const host = page?.closest('.source-preview, .source-form, #main') || page?.parentElement;
    if (host === previewHost) return;
    fitPreview.disconnect();
    previewHost = host;
    if (host) fitPreview.observe(host);
  }

  const mq = [
    ['phone', '(max-width:560px)'],
    ['tablet', '(min-width:561px) and (max-width:980px)'],
    ['desktop', '(min-width:981px)']
  ].map(([name, q]) => [name, matchMedia(q)]);
  function syncViewport() {
    const hit = mq.find(([, m]) => m.matches)?.[0] || 'desktop';
    if (document.documentElement.dataset.vp !== hit) {
      document.documentElement.dataset.vp = hit;
    }
  }
  for (const [, m] of mq) m.addEventListener?.('change', syncViewport);
  syncViewport();

  prepare(document.body);
  observePreview();
  new MutationObserver(records => {
    observePreview();
    for (const record of records) record.addedNodes.forEach(prepare);
  }).observe(document.body, { childList: true, subtree: true });
})();
