// Keep column headings with their values when a table reflows inside a narrow panel.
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
  // Scale the screen preview as its panel changes width, preserving the A4 print layout.
  let previewHost;
  const fitPreview = new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) {
      const page = target.querySelector('.source-page-wrapper, .paper.legal');
      if (page && page.offsetWidth) {
        page.style.setProperty('--preview-zoom', Math.min(1, contentRect.width / page.offsetWidth));
      }
    }
  });
  function observePreview() {
    const page=document.querySelector('.source-page-wrapper, .paper.legal');
    const host=page?.parentElement;
    if(host===previewHost)return;
    fitPreview.disconnect();
    previewHost=host;
    if(host)fitPreview.observe(host);
  }
  prepare(document.body);
  new MutationObserver(records => {
    observePreview();
    for (const record of records) record.addedNodes.forEach(prepare);
  }).observe(document.body, { childList: true, subtree: true });
})();
