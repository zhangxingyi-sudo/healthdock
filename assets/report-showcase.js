/* HealthDock Report Showcase sample link handler.
 * Expands and scrolls only to the synthetic sample preview (.fr-preview-wrap)
 * rendered by buildSamplePreview() on Year in Review pages. Never triggers checkout,
 * print, or file input, and never falls back to personal report elements (#fr-report)
 * or #full-report-slot.
 */

(() => {
  'use strict';

  const SAMPLE_HASH = '#fr-sample-preview';
  const isZh = /^zh/i.test(document.documentElement.lang || '');
  const SLOT_LINK_TEXT = isZh ? '查看解锁方式 · $6.99' : 'Get your report · $6.99';

  function prefersReducedMotion() {
    return typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function smoothScrollTo(target) {
    if (!target || typeof target.scrollIntoView !== 'function') return;
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  }

  function isReportUnlocked(slot, wrap) {
    if (window.HealthDockUnlock && typeof window.HealthDockUnlock.isUnlocked === 'function' && window.HealthDockUnlock.isUnlocked()) {
      return true;
    }
    if (wrap && wrap.hasAttribute('data-unlocked-sample')) {
      return true;
    }
    return !slot || !slot.querySelector('.fr-buy-btn');
  }

  function createSlotJumpLink() {
    const a = document.createElement('a');
    a.className = 'fr-preview-slot-link';
    a.href = '#full-report-slot';
    a.setAttribute('data-sample-slot-link', '1');
    a.textContent = SLOT_LINK_TEXT;
    a.addEventListener('click', (ev) => {
      const slot = document.getElementById('full-report-slot');
      if (!slot) return;
      ev.preventDefault();
      if (typeof history !== 'undefined' && typeof history.replaceState === 'function' && location.hash !== '#full-report-slot') {
        history.replaceState(null, '', '#full-report-slot');
      }
      smoothScrollTo(slot);
    });
    return a;
  }

  function syncSampleSlotLinks(slot, wrap) {
    if (!wrap) return;
    const unlocked = isReportUnlocked(slot, wrap);
    const existing = wrap.querySelectorAll('a[data-sample-slot-link]');
    if (unlocked) {
      existing.forEach((node) => node.remove());
      return;
    }

    const watermark = wrap.querySelector('.fr-preview-watermark');
    if (watermark && !watermark.querySelector('a[data-sample-slot-link]')) {
      watermark.appendChild(createSlotJumpLink());
    }

    const actions = wrap.querySelector('.fr-preview-actions');
    if (actions && !actions.querySelector('a[data-sample-slot-link]')) {
      actions.appendChild(createSlotJumpLink());
    }
  }

  function openSamplePreview() {
    const slot = document.getElementById('full-report-slot');
    if (!slot) return false;
    if (slot.hidden) slot.hidden = false;

    const wrap = slot.querySelector('.fr-preview-wrap[data-unlocked-sample]') ||
      slot.querySelector('.fr-preview-wrap');
    if (!wrap) return false;

    if (wrap.hasAttribute('data-unlocked-sample') && wrap.hidden) {
      wrap.hidden = false;
    }

    const toggle = wrap.querySelector('.fr-preview-toggle');
    if (toggle && toggle.getAttribute('aria-expanded') !== 'true' && !wrap.classList.contains('fr-preview-open')) {
      toggle.click();
    }

    syncSampleSlotLinks(slot, wrap);
    smoothScrollTo(wrap);
    return true;
  }

  function observeSlotChanges() {
    const slot = document.getElementById('full-report-slot');
    if (!slot || typeof MutationObserver !== 'function') return;
    const observer = new MutationObserver(() => {
      const wrap = slot.querySelector('.fr-preview-wrap[data-unlocked-sample]') ||
        slot.querySelector('.fr-preview-wrap');
      if (!wrap) return;
      if (wrap.classList.contains('fr-preview-open') || wrap.querySelector('a[data-sample-slot-link]')) {
        syncSampleSlotLinks(slot, wrap);
      }
    });
    observer.observe(slot, { childList: true });
  }

  function tryHandleHash() {
    if (typeof location === 'undefined' || location.hash !== SAMPLE_HASH) return;
    if (!openSamplePreview()) {
      window.addEventListener('load', () => {
        if (location.hash === SAMPLE_HASH) openSamplePreview();
      }, { once: true });
    }
  }

  document.addEventListener('click', (ev) => {
    const link = ev.target && ev.target.closest && ev.target.closest('a[data-open-sample], a[href="#fr-sample-preview"]');
    if (!link) return;
    const rawHref = link.getAttribute('href') || '';
    if (rawHref && rawHref.charAt(0) !== '#' && link.pathname !== location.pathname) return;
    const slot = document.getElementById('full-report-slot');
    if (!slot) return; // Cross-page link from homepage: allow normal navigation with #fr-sample-preview
    ev.preventDefault();
    if (typeof history !== 'undefined' && typeof history.replaceState === 'function' && location.hash !== SAMPLE_HASH) {
      history.replaceState(null, '', SAMPLE_HASH);
    }
    openSamplePreview();
  });

  window.addEventListener('hashchange', tryHandleHash);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      observeSlotChanges();
      tryHandleHash();
    });
  } else {
    observeSlotChanges();
    tryHandleHash();
  }
})();
