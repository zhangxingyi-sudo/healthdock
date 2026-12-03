/* HealthDock post-export reminder — 100% local DOM only, zero timers/storage/network. */
(() => {
  'use strict';

  const note = document.querySelector('.after-export');
  const panel = note && (note.closest('.output-panel') || document.getElementById('outputPanel') || note.parentElement);
  if (!note || !panel) return;

  function isExportButton(btn) {
    if (!btn || btn.disabled || btn.id === 'copyOllamaBtn') return false;
    if (btn.classList.contains('copy-both') || btn.classList.contains('copy-only')) return true;
    return /^(download|copy)/i.test(btn.id || '');
  }

  panel.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest && e.target.closest('button');
    if (!btn || !panel.contains(btn) || !isExportButton(btn)) return;
    const anchor = btn.closest('.toolbar-bar') || btn.closest('#promptGrid') || btn.closest('.btn-row');
    if (anchor && panel.contains(anchor) && anchor.nextElementSibling !== note) {
      anchor.insertAdjacentElement('afterend', note);
    }
    note.hidden = false;
  });
})();
