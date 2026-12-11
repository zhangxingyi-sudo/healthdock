/* HealthDock Full Report license unlock (browser-local, client-side check).
 * Only network requests allowed: POST {DODO[mode].api}/licenses/activate and /licenses/validate.
 * Request payloads contain only license_key, random device name, or license_key_instance_id.
 * Never sends health data, file names, stats, or email addresses.
 */

const UNLOCK_MODE = 'live';           // 'off' | 'test' | 'live'. Live since 2026-12-11 (payment account approved).
const DODO = {
  test: { api: 'https://test.dodopayments.com', checkout: 'https://test.checkout.dodopayments.com/buy/', product: 'pdt_0Ntik79J8tyqBZ4RYI88x' },
  live: { api: 'https://live.dodopayments.com', checkout: 'https://checkout.dodopayments.com/buy/', product: 'pdt_0Ntqsi0yZT8iBaARxNG5i' },
};

(() => {
  'use strict';

  const STORAGE_KEY = 'hd_full_report';
  const DEVICE_KEY = 'hd_device_name';
  const MODE_OVERRIDE_KEY = 'hd_unlock_mode';
  const REVALIDATE_MS = 30 * 24 * 60 * 60 * 1000;

  function safeGetItem(key) {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  function safeSetItem(key, val) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, val);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  function safeRemoveItem(key) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    } catch {
      // Ignore storage errors
    }
  }

  function resolveMode() {
    let mode = UNLOCK_MODE;
    try {
      const host = typeof location !== 'undefined' ? location.hostname : '';
      if ((host === 'localhost' || host === '127.0.0.1') && safeGetItem(MODE_OVERRIDE_KEY) === 'test') {
        mode = 'test';
      }
    } catch {
      // Keep default mode
    }
    return mode;
  }

  function getOrCreateDeviceName() {
    const existing = safeGetItem(DEVICE_KEY);
    if (existing && /^web-[0-9a-f]{12}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
      hex += bytes[i].toString(16).padStart(2, '0');
    }
    const name = 'web-' + hex;
    safeSetItem(DEVICE_KEY, name);
    return name;
  }

  function readStoredRecord() {
    const raw = safeGetItem(STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.key === 'string' && parsed.key.length > 0 &&
        typeof parsed.instanceId === 'string' && parsed.instanceId.length > 0 &&
        typeof parsed.checkedAt === 'number' && Number.isFinite(parsed.checkedAt)
      ) {
        return parsed;
      }
    } catch {
      // Malformed JSON
    }
    return null;
  }

  const mode = resolveMode();
  let unlocked = false;
  let lastNotice = null; // 'unlocked' | 'invalid' | 'limit' | 'network' | null
  const listeners = new Set();

  function notify() {
    const snapshot = { unlocked, mode, notice: lastNotice };
    listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch {
        // Isolate subscriber errors
      }
    });
  }

  function getCheckoutUrl() {
    if (mode !== 'test' && mode !== 'live') return null;
    const cfg = DODO[mode];
    if (!cfg || !cfg.checkout || !cfg.product) return null;
    const redirectTarget = location.origin + location.pathname;
    return cfg.checkout + cfg.product + '?quantity=1&redirect_url=' + encodeURIComponent(redirectTarget);
  }

  async function activate(rawKey) {
    if (mode !== 'test' && mode !== 'live') {
      return { ok: false, reason: 'off' };
    }
    const cfg = DODO[mode];
    if (!cfg || !cfg.api) {
      return { ok: false, reason: 'network' };
    }
    const key = typeof rawKey === 'string' ? rawKey.trim() : '';
    if (!key) {
      return { ok: false, reason: 'invalid' };
    }
    const deviceName = getOrCreateDeviceName();
    let res;
    try {
      res = await fetch(cfg.api + '/licenses/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ license_key: key, name: deviceName }),
      });
    } catch {
      return { ok: false, reason: 'network' };
    }

    if (res.status === 404 || res.status === 403) {
      return { ok: false, reason: 'invalid' };
    }
    if (res.status === 422) {
      return { ok: false, reason: 'limit' };
    }
    if (res.status === 200 || res.status === 201) {
      let data = null;
      try {
        data = await res.json();
      } catch {
        return { ok: false, reason: 'network' };
      }
      if (data && typeof data.id === 'string' && data.id.length > 0) {
        const record = { key, instanceId: data.id, checkedAt: Date.now() };
        safeSetItem(STORAGE_KEY, JSON.stringify(record));
        unlocked = true;
        lastNotice = 'unlocked';
        notify();
        return { ok: true, instanceId: data.id };
      }
    }
    return { ok: false, reason: 'network' };
  }

  async function revalidate(record) {
    const cfg = DODO[mode];
    if (!cfg || !cfg.api) return;
    let res;
    try {
      res = await fetch(cfg.api + '/licenses/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          license_key: record.key,
          license_key_instance_id: record.instanceId,
        }),
      });
    } catch {
      // Network error: keep unlocked, do not update checkedAt
      return;
    }

    if (!res.ok) {
      // Non-2xx: keep unlocked, do not update checkedAt
      return;
    }

    let data = null;
    try {
      data = await res.json();
    } catch {
      return;
    }

    if (data && data.valid === true) {
      const updated = {
        key: record.key,
        instanceId: record.instanceId,
        checkedAt: Date.now(),
      };
      safeSetItem(STORAGE_KEY, JSON.stringify(updated));
    } else if (data && data.valid === false) {
      safeRemoveItem(STORAGE_KEY);
      unlocked = false;
      lastNotice = null;
      notify();
    }
  }

  async function init() {
    if (mode === 'off') {
      // In 'off' mode: do not read URL query parameters, do not make any requests
      unlocked = false;
      return;
    }

    // Check existing local license immediately so UI reflects unlocked state without delay
    const existing = readStoredRecord();
    if (existing) {
      unlocked = true;
    }

    // Handle redirect return parameters
    const search = typeof location !== 'undefined' ? (location.search || '') : '';
    if (search) {
      const params = new URLSearchParams(search);
      const hasCheckoutParams =
        params.has('license_key') ||
        params.has('status') ||
        params.has('payment_id') ||
        params.has('email');

      const licenseKey = (params.get('license_key') || '').trim();
      const status = params.get('status') || '';
      // Extract and discard sensitive checkout params without storing, displaying, or sending
      void params.get('payment_id');
      void params.get('email');

      if (hasCheckoutParams && typeof history !== 'undefined' && typeof history.replaceState === 'function') {
        history.replaceState(null, '', location.pathname);
      }

      if (status === 'succeeded' && licenseKey) {
        if (existing && existing.key === licenseKey) return;
        const result = await activate(licenseKey);
        if (!result.ok) {
          lastNotice = result.reason;
          notify();
        }
        return;
      }
    }

    if (existing && Date.now() - existing.checkedAt > REVALIDATE_MS) {
      await revalidate(existing);
    }
  }

  const ready = init();

  // Checkout opens in a new tab. When that tab stores the license, the tab that still holds the
  // loaded export unlocks too. Reads local storage only; makes no request.
  if (mode !== 'off' && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', (ev) => {
      if (ev.key !== STORAGE_KEY) return;
      const nowUnlocked = Boolean(readStoredRecord());
      if (nowUnlocked === unlocked) return;
      unlocked = nowUnlocked;
      lastNotice = nowUnlocked ? 'unlocked' : null;
      notify();
    });
  }

  const api = {
    getMode: () => mode,
    isUnlocked: () => unlocked,
    getLastNotice: () => lastNotice,
    getCheckoutUrl,
    activate,
    subscribe(fn) {
      if (typeof fn !== 'function') return () => {};
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    ready,
  };

  const hostGlobal = typeof window !== 'undefined' ? window : globalThis;
  hostGlobal.HealthDockUnlock = api;
})();
