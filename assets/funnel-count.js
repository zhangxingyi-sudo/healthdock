/* HealthDock anonymous static-path funnel counter (same-origin GET only, zero cookies/storage/IDs/params/health data). */
(() => {
  'use strict';

  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof fetch !== 'function') return;
  if (location.origin !== 'https://gethealthdock.com') return;

  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const dnt = String(nav.doNotTrack || window.doNotTrack || nav.msDoNotTrack || '');
  if (dnt === '1' || dnt.toLowerCase() === 'yes' || nav.globalPrivacyControl === true) return;

  const ALLOWED = new Set([
    'view-home',
    'view-year',
    'home-ready',
    'card-demo',
    'card-ready',
    'save-demo',
    'save-card',
    'preview',
    'checkout',
    'app',
    'qa',
  ]);
  const sent = new Set();

  function hit(name) {
    if (!ALLOWED.has(name) || name === 'qa' || sent.has(name)) return;
    sent.add(name);
    try {
      fetch('/counts/v1/' + name + '.txt', {
        method: 'GET',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        keepalive: true,
        mode: 'same-origin',
        redirect: 'error',
      }).catch(() => {});
    } catch {
      // Silent failure: never disrupt user flow
    }
  }

  const isYearPage = Boolean(document.getElementById('cardCanvas'));
  const isHomePage = !isYearPage && Boolean(document.getElementById('homeReportGate'));
  if (!isYearPage && !isHomePage) return;

  let currentYearSource = 'none'; // 'none' | 'demo' | 'card'

  hit(isYearPage ? 'view-year' : 'view-home');

  if (isHomePage) {
    window.addEventListener('hd:home-parsed', (ev) => {
      if (ev && ev.detail && typeof ev.detail === 'object' && ev.detail.isSample === false) {
        hit('home-ready');
      }
    });
  }

  if (isYearPage) {
    window.addEventListener('hd:year-card-ready', (ev) => {
      const d = ev && ev.detail;
      if (!d || typeof d !== 'object') return;
      const isSample = Boolean(d.isSample);
      currentYearSource = isSample ? 'demo' : 'card';
      hit(isSample ? 'card-demo' : 'card-ready');
    });
    window.addEventListener('hd:worker-error', () => {
      if (!document.getElementById('outputPanel')?.classList.contains('visible')) {
        currentYearSource = 'none';
      }
    });
  }

  function checkPreviewExpanded(slot) {
    if (!slot || slot.hidden || sent.has('preview')) return;
    const toggles = slot.querySelectorAll('.fr-preview-toggle[aria-expanded="true"]');
    for (let i = 0; i < toggles.length; i++) {
      const wrap = toggles[i].closest('.fr-preview-wrap');
      if (!wrap || !wrap.hidden) {
        hit('preview');
        return;
      }
    }
  }

  const slot = document.getElementById('full-report-slot');
  if (slot && typeof MutationObserver === 'function') {
    checkPreviewExpanded(slot);
    const observer = new MutationObserver(() => checkPreviewExpanded(slot));
    observer.observe(slot, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-expanded', 'hidden', 'class'],
    });
  }

  document.addEventListener('click', (ev) => {
    const target = ev && ev.target;
    if (!target || typeof target.closest !== 'function') return;

    if (isYearPage && currentYearSource !== 'none') {
      const btn = target.closest('button');
      if (btn && !btn.disabled) {
        const isSave =
          btn.id === 'saveBtn' ||
          btn.id === 'shareBtn' ||
          Boolean(btn.closest('#ycStories .yc-story')) ||
          Boolean(btn.closest('#ycStories .yc-story-bar'));
        if (isSave) {
          hit(currentYearSource === 'demo' ? 'save-demo' : 'save-card');
        }
      }
    }

    const buyLink = target.closest('a.fr-buy-btn');
    if (buyLink && buyLink.hasAttribute('href') && buyLink.getAttribute('aria-disabled') !== 'true') {
      hit('checkout');
      return;
    }

    const link = target.closest('a[href]');
    if (link) {
      let host = '';
      try {
        host = link.hostname || '';
      } catch {
        host = '';
      }
      if (host === 'apps.apple.com') {
        hit('app');
      }
    }
  }, true);
})();
