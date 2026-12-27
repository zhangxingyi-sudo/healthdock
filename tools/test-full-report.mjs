#!/usr/bin/env node
/**
 * Unit & integration tests for HealthDock Full Report (computeFullReport, worker action, unlock.js, full-report.js UI).
 * Uses only Node built-in modules. Zero network requests.
 *
 * Usage: node tools/test-full-report.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);
const {
  computeYearReview,
  buildSyntheticYear,
  computeFullReport,
} = require(path.join(REPO_ROOT, 'assets', 'year-review-core.js'));

function pad2(n) {
  return String(n).padStart(2, '0');
}

function makeDate(year, month, day) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function addDays(ymd, delta) {
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7)) - 1;
  const d = Number(ymd.slice(8, 10));
  const ms = Date.UTC(y, m, d) + delta * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

let passed = 0;
const securityViolations = [];
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

// 1. Monthly threshold (< 5 valid days -> null; workouts -> 0) and missing days excluded from average
await test('computeFullReport monthly threshold (< 5 -> null, workouts = 0) and missing != 0', () => {
  const days = [];
  // Month 1: 4 days with steps, sleep, rhr, hrv (< 5 -> all null)
  for (let d = 1; d <= 4; d++) {
    days.push({
      date: makeDate(2026, 1, d),
      values: { steps: 9000, sleep_min: 420, resting_hr_avg: 60, hrv_sdnn_ms: 50 },
      workouts: [],
    });
  }
  // Month 2: 5 days with steps (10000 each) + 21 days with only rhr (steps missing) -> 26 days in Feb
  // Total days in 2026 = 4 + 26 = 30 days (qualifies as a year)
  for (let d = 1; d <= 5; d++) {
    days.push({
      date: makeDate(2026, 2, d),
      values: { steps: 10000, sleep_min: 450, resting_hr_avg: 58, hrv_sdnn_ms: 55 },
      workouts: [],
    });
  }
  for (let d = 6; d <= 26; d++) {
    days.push({
      date: makeDate(2026, 2, d),
      values: { resting_hr_avg: 58 },
      workouts: [],
    });
  }
  const workouts = [
    { date: '2026-02-02', typeName: 'Running', minutes: 35 },
    { date: '2026-02-04', typeName: 'Running', minutes: 40 },
  ];

  const report = computeFullReport({ days, workouts });
  assert.equal(report.years.length, 1);
  assert.equal(report.years[0].year, 2026);

  const jan = report.years[0].months[0];
  assert.equal(jan.month, 1);
  assert.equal(jan.stepsAvg, null);
  assert.equal(jan.stepsDays, 4);
  assert.equal(jan.sleepAvgMin, null);
  assert.equal(jan.rhrAvg, null);
  assert.equal(jan.hrvAvg, null);
  assert.equal(jan.workouts, 0);

  const feb = report.years[0].months[1];
  assert.equal(feb.month, 2);
  assert.equal(feb.stepsAvg, 10000); // missing days not counted as 0
  assert.equal(feb.stepsDays, 5);
  assert.equal(feb.sleepAvgMin, 450);
  assert.equal(feb.rhrAvg, 58);
  assert.equal(feb.rhrDays, 26);
  assert.equal(feb.hrvAvg, 55);
  assert.equal(feb.workouts, 2);

  // Month 3 has no data at all
  const mar = report.years[0].months[2];
  assert.equal(mar.stepsAvg, null);
  assert.equal(mar.workouts, 0);
});

// 2. Yearly threshold (< 30 total days excluded; < 30 valid days for a metric -> null in trend)
await test('computeFullReport yearly threshold (< 30 total days excluded, < 30 metric days -> null in trend)', () => {
  const days = [];
  // 2024: only 29 days total -> excluded completely
  for (let d = 1; d <= 29; d++) {
    days.push({
      date: makeDate(2024, 1, d),
      values: { steps: 7000, distance_km: 5, sleep_min: 430, resting_hr_avg: 61, hrv_sdnn_ms: 48 },
      workouts: [],
    });
  }
  // 2025: 35 days with steps & rhr, only 29 days with sleep, distance, hrv
  for (let i = 0; i < 35; i++) {
    const dt = addDays('2025-03-01', i);
    const values = { steps: 8000, resting_hr_avg: 60 };
    if (i < 29) {
      values.distance_km = 6.0;
      values.sleep_min = 440;
      values.hrv_sdnn_ms = 52;
    }
    days.push({ date: dt, values, workouts: [] });
  }
  // 2026: 30 days with all metrics
  for (let i = 0; i < 30; i++) {
    const dt = addDays('2026-04-01', i);
    days.push({
      date: dt,
      values: { steps: 10000, distance_km: 7.5, sleep_min: 460, resting_hr_avg: 57, hrv_sdnn_ms: 58 },
      workouts: [],
    });
  }

  const report = computeFullReport({ days, workouts: [] });
  // Descending order for years
  assert.deepEqual(report.years.map((y) => y.year), [2026, 2025]);
  assert.equal(report.range.yearsCount, 2);

  // Trend rows (chronological ascending)
  assert.deepEqual(report.trend.map((t) => t.year), [2025, 2026]);
  const t2025 = report.trend[0];
  assert.equal(t2025.stepsAvg, 8000);
  assert.equal(t2025.rhrAvg, 60);
  assert.equal(t2025.distanceKm, null);
  assert.equal(t2025.sleepAvgMin, null);
  assert.equal(t2025.hrvAvg, null);

  const t2026 = report.trend[1];
  assert.equal(t2026.stepsAvg, 10000);
  assert.equal(t2026.distanceKm, 30 * 7.5);
  assert.equal(t2026.sleepAvgMin, 460);
  assert.equal(t2026.rhrAvg, 57);
  assert.equal(t2026.hrvAvg, 58);
});

// 3. Recent 90d vs preceding 365d baseline (both segments must have >= 30 valid days)
await test('computeFullReport recent 90d vs 365d baseline requires >= 30 valid days in both segments', () => {
  const endDate = '2026-12-09';
  const days = [];
  const workouts = [];

  // Baseline window: 30 days with steps/sleep/rhr, only 29 days with hrv
  for (let i = 0; i < 30; i++) {
    const dt = addDays(endDate, -100 - i); // squarely inside [end-454, end-90]
    const values = { steps: 8000, sleep_min: 420, resting_hr_avg: 62 };
    if (i < 29) values.hrv_sdnn_ms = 50;
    days.push({ date: dt, values, workouts: [] });
    if (i < 10) workouts.push({ date: dt, typeName: 'Running', minutes: 30 });
  }

  // Recent window: 30 days with steps/rhr/hrv, only 29 days with sleep
  for (let i = 0; i < 30; i++) {
    const dt = addDays(endDate, -i); // squarely inside [end-89, end]
    const values = { steps: 9500, resting_hr_avg: 58, hrv_sdnn_ms: 60 };
    if (i < 29) values.sleep_min = 450;
    days.push({ date: dt, values, workouts: [] });
    if (i < 15) workouts.push({ date: dt, typeName: 'Running', minutes: 35 });
  }

  const report = computeFullReport({ days, workouts });
  const byKey = new Map(report.recent.metrics.map((m) => [m.key, m]));

  // steps: 30 recent & 30 baseline -> included
  assert.ok(byKey.has('steps'));
  assert.equal(byKey.get('steps').recent, 9500);
  assert.equal(byKey.get('steps').baseline, 8000);
  assert.equal(byKey.get('steps').diff, 1500);
  assert.equal(byKey.get('steps').recentDays, 30);
  assert.equal(byKey.get('steps').baselineDays, 30);

  // resting_hr_avg: 30 & 30 -> included
  assert.ok(byKey.has('resting_hr_avg'));
  assert.equal(byKey.get('resting_hr_avg').diff, -4);

  // sleep_min: 29 recent (< 30) -> omitted
  assert.equal(byKey.has('sleep_min'), false);

  // hrv_sdnn_ms: 29 baseline (< 30) -> omitted
  assert.equal(byKey.has('hrv_sdnn_ms'), false);

  // workouts_per_week: 30 active days in both -> included
  assert.ok(byKey.has('workouts_per_week'));
  // Calendar weeks: 90 days for the recent window; the baseline window starts at the
  // first day of data (end-129) and ends at end-90, i.e. 40 days.
  assert.ok(Math.abs(byKey.get('workouts_per_week').recent - 15 / (90 / 7)) < 1e-6);
  assert.ok(Math.abs(byKey.get('workouts_per_week').baseline - 10 / (40 / 7)) < 1e-6);
});

// 4. workoutTypes top 8 cap & ordering
await test('computeFullReport workoutTypes keeps top 8 by total count', () => {
  const days = [];
  for (let i = 0; i < 35; i++) {
    days.push({ date: addDays('2026-01-01', i), values: { steps: 7000 }, workouts: [] });
  }
  const workouts = [];
  const types = [
    'Running', 'Cycling', 'Walking', 'Yoga', 'Swimming',
    'Hiking', 'Rowing', 'Pilates', 'Boxing', 'Tennis',
  ];
  types.forEach((t, idx) => {
    const count = 20 - idx; // Running=20 ... Tennis=11
    for (let k = 0; k < count; k++) {
      workouts.push({ date: '2026-01-10', typeName: t, minutes: 30 });
    }
  });
  const report = computeFullReport({ days, workouts });
  assert.equal(report.workoutTypes.length, 8);
  assert.equal(report.workoutTypes[0].typeName, 'Running');
  assert.equal(report.workoutTypes[0].totalCount, 20);
  assert.equal(report.workoutTypes[0].byYear['2026'].count, 20);
  assert.equal(report.workoutTypes[0].byYear['2026'].minutes, 600);
  assert.equal(report.workoutTypes[7].typeName, 'Pilates');
});

// 5. buildSyntheticYear() computes complete Full Report structure & reuses computeYearReview
await test('computeFullReport(buildSyntheticYear()) returns complete structure', () => {
  const ds = buildSyntheticYear();
  const report = computeFullReport(ds);
  const directReview = computeYearReview(ds, 2026);

  assert.equal(report.range.from, '2026-01-01');
  assert.equal(report.range.to, '2026-12-09');
  assert.equal(report.range.yearsCount, 1);

  assert.equal(report.years.length, 1);
  assert.equal(report.years[0].year, 2026);
  assert.deepEqual(report.years[0].review, directReview.stats);
  assert.equal(report.years[0].months.length, 12);
  for (let m = 0; m < 12; m++) {
    assert.equal(report.years[0].months[m].month, m + 1);
    assert.ok(report.years[0].months[m].stepsAvg > 0);
    assert.ok(report.years[0].months[m].sleepAvgMin > 0);
    assert.ok(report.years[0].months[m].rhrAvg > 0);
    assert.ok(report.years[0].months[m].hrvAvg > 0);
  }

  assert.equal(report.trend.length, 1);
  assert.equal(report.trend[0].year, 2026);
  assert.ok(report.trend[0].stepsAvg > 0);
  assert.ok(report.trend[0].distanceKm > 0);
  assert.ok(report.trend[0].workouts >= 100);
  assert.ok(report.trend[0].workoutMin > 0);
  assert.ok(report.trend[0].sleepAvgMin > 0);
  assert.ok(report.trend[0].rhrAvg > 0);
  assert.ok(report.trend[0].hrvAvg > 0);

  assert.ok(report.workoutTypes.length >= 3 && report.workoutTypes.length <= 4);
  assert.equal(report.recent.metrics.length, 5);
});

// 6. Worker fullReport action
await test('worker fullReport returns error without cache and report after sampleYear', async () => {
  const coreCode = fs.readFileSync(path.join(REPO_ROOT, 'assets', 'year-review-core.js'), 'utf8');
  const workerCode = fs.readFileSync(path.join(REPO_ROOT, 'assets', 'health-worker.js'), 'utf8');

  let pendingResolve = null;
  const selfObj = {
    onmessage: null,
    postMessage(msg) {
      if (msg && msg.type === 'progress') return;
      if (pendingResolve) {
        const res = pendingResolve;
        pendingResolve = null;
        res(msg);
      }
    },
  };

  const sandbox = {
    self: selfObj,
    importScripts() {
      vm.runInContext(coreCode, sandbox, { filename: 'assets/year-review-core.js' });
    },
    console,
    performance,
    TextDecoder,
    DecompressionStream,
    Blob,
    File,
    Uint8Array,
    DataView,
    ArrayBuffer,
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    RegExp,
    Error,
    JSON,
    parseFloat,
    parseInt,
  };

  vm.createContext(sandbox);
  vm.runInContext(workerCode, sandbox, { filename: 'assets/health-worker.js' });

  function send(data) {
    return new Promise((resolve, reject) => {
      pendingResolve = resolve;
      Promise.resolve(selfObj.onmessage({ data })).catch(reject);
    });
  }

  const errMsg = await send({ action: 'fullReport' });
  assert.equal(errMsg.type, 'error');

  const sampleMsg = await send({ action: 'sampleYear' });
  assert.equal(sampleMsg.type, 'done');

  const repMsg = await send({ action: 'fullReport' });
  assert.equal(repMsg.type, 'fullReport');
  assert.equal(repMsg.report.years.length, 1);
  assert.equal(repMsg.report.range.yearsCount, 1);
});

/* ---- unlock.js VM Harness ---- */

const unlockCode = fs.readFileSync(path.join(REPO_ROOT, 'assets', 'unlock.js'), 'utf8');
const ALLOWED_BODY_KEYS = new Set(['license_key', 'name', 'license_key_instance_id']);
const TEST_API_PREFIX = 'https://test.dodopayments.com/licenses/';
const LIVE_API_PREFIX = 'https://live.dodopayments.com/licenses/';

function makeStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    _map: store,
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
  };
}

function runUnlockInVm(opts = {}) {
  const storage = makeStorage(opts.storage || {});
  const events = [];
  const fetchCalls = [];
  let searchReadCount = 0;

  const loc = {
    hostname: opts.hostname || 'gethealthdock.com',
    origin: opts.origin || 'https://gethealthdock.com',
    pathname: opts.pathname || '/en/tools/apple-health-year-in-review/',
    get search() {
      searchReadCount += 1;
      return opts.search || '';
    },
  };

  const historyObj = {
    replaceState(state, title, url) {
      events.push({ kind: 'replaceState', url });
    },
  };

  const cryptoObj = {
    getRandomValues(arr) {
      for (let i = 0; i < arr.length; i++) {
        arr[i] = (i * 37 + 11) & 0xff;
      }
      return arr;
    },
  };

  const fakeFetch = async (url, init) => {
    events.push({ kind: 'fetch', url, init });
    fetchCalls.push({ url, init });

    // Record rule violations instead of throwing here: unlock.js catches fetch errors,
    // so an assert inside fetch would be swallowed. Checked once at the end of the file.
    if (!String(url).startsWith(TEST_API_PREFIX) && !String(url).startsWith(LIVE_API_PREFIX)) {
      securityViolations.push(`Unexpected fetch URL: ${url}`);
    }
    let parsedBody = {};
    try {
      parsedBody = JSON.parse(init.body);
    } catch {
      securityViolations.push(`Non-JSON request body for ${url}`);
    }
    for (const k of Object.keys(parsedBody)) {
      if (!ALLOWED_BODY_KEYS.has(k)) securityViolations.push(`Unexpected request body key: ${k}`);
    }

    if (typeof opts.fetchHandler === 'function') {
      return opts.fetchHandler(url, init, parsedBody);
    }
    throw new Error('Unexpected fetch');
  };

  const fakeNow = opts.nowMs !== undefined ? opts.nowMs : Date.UTC(2026, 11, 9);
  class FakeDate extends Date {
    static now() {
      return fakeNow;
    }
  }

  const windowListeners = {};
  const sandbox = {
    addEventListener(type, fn) {
      (windowListeners[type] = windowListeners[type] || []).push(fn);
    },
    fetch: fakeFetch,
    localStorage: storage,
    location: loc,
    history: historyObj,
    crypto: cryptoObj,
    URLSearchParams,
    encodeURIComponent,
    Uint8Array,
    Date: FakeDate,
    JSON,
    Object,
    Array,
    Set,
    Map,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Promise,
    console,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  vm.createContext(sandbox);
  // opts.unlockMode swaps the UNLOCK_MODE constant so the off switch stays tested while the file ships as live.
  let code = unlockCode;
  if (opts.unlockMode) {
    code = code.replace(/const UNLOCK_MODE = '[a-z]+';/, `const UNLOCK_MODE = '${opts.unlockMode}';`);
    assert.ok(code.includes(`const UNLOCK_MODE = '${opts.unlockMode}';`), 'UNLOCK_MODE constant not found');
  }
  vm.runInContext(code, sandbox, { filename: 'assets/unlock.js' });

  return {
    api: sandbox.HealthDockUnlock,
    storage,
    events,
    fetchCalls,
    getSearchReadCount: () => searchReadCount,
    dispatch: (type, ev) => (windowListeners[type] || []).forEach((fn) => fn(ev)),
    listenerCount: (type) => (windowListeners[type] || []).length,
  };
}

// 7. unlock.js: off mode makes no fetch, does not read URL params
await test('unlock.js off mode never calls fetch and does not read location.search', async () => {
  const env = runUnlockInVm({
    unlockMode: 'off',
    hostname: 'gethealthdock.com',
    search: '?status=succeeded&license_key=KEY123&email=user@example.com&payment_id=pay_1',
  });
  await env.api.ready;
  assert.equal(env.api.getMode(), 'off');
  assert.equal(env.api.isUnlocked(), false);
  assert.equal(env.api.getCheckoutUrl(), null);
  assert.equal(env.fetchCalls.length, 0);
  assert.equal(env.getSearchReadCount(), 0);
  assert.equal(env.events.length, 0);
});

// 8. unlock.js: non-localhost hostname ignores hd_unlock_mode override
await test('unlock.js ignores hd_unlock_mode=test on non-localhost hostnames', async () => {
  for (const host of ['gethealthdock.com', 'localhost.evil.com', '127.0.0.2', 'example.com']) {
    const env = runUnlockInVm({
      hostname: host,
      storage: { hd_unlock_mode: 'test' },
    });
    await env.api.ready;
    assert.equal(env.api.getMode(), 'live', `host ${host} must not switch to test`);
    assert.equal(env.fetchCalls.length, 0);
    assert.ok(env.api.getCheckoutUrl().startsWith('https://checkout.dodopayments.com/buy/pdt_0Ntqsi0yZT8iBaARxNG5i?'));
  }
});

// 8b. unlock.js: shipped file is live; redirect return activates against the live API only
await test('unlock.js live mode activates against live API and builds live checkout URL', async () => {
  assert.ok(unlockCode.includes("const UNLOCK_MODE = 'live';"), 'shipped unlock.js must be live');
  const env = runUnlockInVm({
    hostname: 'gethealthdock.com',
    search: '?status=succeeded&license_key=LIC_LIVE_1&email=buyer@example.com&payment_id=pay_1',
    fetchHandler: async (url, init, body) => {
      assert.equal(url, 'https://live.dodopayments.com/licenses/activate');
      assert.deepEqual(Object.keys(body).sort(), ['license_key', 'name']);
      return { status: 201, ok: true, async json() { return { id: 'lki_live_001' }; } };
    },
  });
  await env.api.ready;
  assert.equal(env.api.getMode(), 'live');
  assert.equal(env.api.isUnlocked(), true);
  assert.equal(env.fetchCalls.length, 1);
  assert.equal(env.fetchCalls[0].url, 'https://live.dodopayments.com/licenses/activate');
  const rawStored = env.storage.getItem('hd_full_report');
  assert.equal(rawStored.includes('buyer@example.com'), false);
  assert.equal(
    env.api.getCheckoutUrl(),
    'https://checkout.dodopayments.com/buy/pdt_0Ntqsi0yZT8iBaARxNG5i?quantity=1&redirect_url=' +
      encodeURIComponent('https://gethealthdock.com/en/tools/apple-health-year-in-review/')
  );
});

// 9. unlock.js: redirect return clears URL BEFORE fetch, discards email/payment_id, saves on 201
await test('unlock.js redirect clears URL before fetch, discards email/payment_id, activates on 201', async () => {
  const env = runUnlockInVm({
    hostname: 'localhost',
    origin: 'http://localhost:8000',
    pathname: '/en/tools/apple-health-year-in-review/',
    storage: { hd_unlock_mode: 'test' },
    search: '?status=succeeded&license_key=LIC_ABC_123&email=buyer@example.com&payment_id=pay_999',
    fetchHandler: async (url, init, body) => {
      assert.equal(url, 'https://test.dodopayments.com/licenses/activate');
      assert.equal(init.method, 'POST');
      assert.deepEqual(Object.keys(body).sort(), ['license_key', 'name']);
      assert.equal(body.license_key, 'LIC_ABC_123');
      assert.match(body.name, /^web-[0-9a-f]{12}$/);
      return {
        status: 201,
        ok: true,
        async json() {
          return { id: 'lki_inst_001' };
        },
      };
    },
  });
  await env.api.ready;

  assert.equal(env.api.getMode(), 'test');
  assert.equal(env.api.isUnlocked(), true);
  assert.equal(env.api.getLastNotice(), 'unlocked');

  // Assert replaceState happened strictly before fetch
  const replaceIdx = env.events.findIndex((e) => e.kind === 'replaceState');
  const fetchIdx = env.events.findIndex((e) => e.kind === 'fetch');
  assert.ok(replaceIdx !== -1, 'replaceState must be called');
  assert.ok(fetchIdx !== -1, 'fetch must be called');
  assert.ok(replaceIdx < fetchIdx, 'replaceState must be called before fetch');
  assert.equal(env.events[replaceIdx].url, '/en/tools/apple-health-year-in-review/');

  // Stored record matches expected schema and contains no email or payment_id
  const rawStored = env.storage.getItem('hd_full_report');
  assert.ok(rawStored);
  assert.equal(rawStored.includes('buyer@example.com'), false);
  assert.equal(rawStored.includes('pay_999'), false);
  const parsed = JSON.parse(rawStored);
  assert.equal(parsed.key, 'LIC_ABC_123');
  assert.equal(parsed.instanceId, 'lki_inst_001');
  assert.equal(typeof parsed.checkedAt, 'number');

  // Checkout URL format check
  const checkoutUrl = env.api.getCheckoutUrl();
  assert.equal(
    checkoutUrl,
    'https://test.checkout.dodopayments.com/buy/pdt_0Ntik79J8tyqBZ4RYI88x?quantity=1&redirect_url=' +
      encodeURIComponent('http://localhost:8000/en/tools/apple-health-year-in-review/')
  );
});

// 10. unlock.js: activation failures (404, 422, network error) do NOT write to localStorage
await test('unlock.js 404, 422, and network error do not write localStorage', async () => {
  // 404 (also verify whitespace trimming on manual license key input)
  const env404 = runUnlockInVm({
    hostname: '127.0.0.1',
    storage: { hd_unlock_mode: 'test' },
    fetchHandler: async (url, init, body) => {
      assert.equal(body.license_key, 'BAD_KEY');
      return { status: 404, ok: false, async json() { return {}; } };
    },
  });
  await env404.api.ready;
  const r404 = await env404.api.activate('  BAD_KEY  ');
  assert.equal(r404.ok, false);
  assert.equal(r404.reason, 'invalid');
  assert.equal(env404.api.isUnlocked(), false);
  assert.equal(env404.storage.getItem('hd_full_report'), null);

  // 422
  const env422 = runUnlockInVm({
    hostname: 'localhost',
    storage: { hd_unlock_mode: 'test' },
    fetchHandler: async () => ({ status: 422, ok: false, async json() { return {}; } }),
  });
  await env422.api.ready;
  const r422 = await env422.api.activate('FULL_KEY');
  assert.equal(r422.ok, false);
  assert.equal(r422.reason, 'limit');
  assert.equal(env422.api.isUnlocked(), false);
  assert.equal(env422.storage.getItem('hd_full_report'), null);

  // Network error
  const envNet = runUnlockInVm({
    hostname: 'localhost',
    storage: { hd_unlock_mode: 'test' },
    fetchHandler: async () => {
      throw new Error('offline');
    },
  });
  await envNet.api.ready;
  const rNet = await envNet.api.activate('ANY_KEY');
  assert.equal(rNet.ok, false);
  assert.equal(rNet.reason, 'network');
  assert.equal(envNet.api.isUnlocked(), false);
  assert.equal(envNet.storage.getItem('hd_full_report'), null);
});

// 11. unlock.js: within 30 days does not revalidate
await test('unlock.js does not revalidate within 30 days', async () => {
  const now = Date.UTC(2026, 11, 9);
  const twentyNineDaysAgo = now - 29 * 86400000;
  const env = runUnlockInVm({
    hostname: 'localhost',
    nowMs: now,
    storage: {
      hd_unlock_mode: 'test',
      hd_full_report: JSON.stringify({
        key: 'LIC_OK',
        instanceId: 'lki_1',
        checkedAt: twentyNineDaysAgo,
      }),
    },
  });
  await env.api.ready;
  assert.equal(env.api.isUnlocked(), true);
  assert.equal(env.fetchCalls.length, 0);
});

// 12. unlock.js: after > 30 days -> valid:true updates checkedAt; valid:false clears; network error keeps unlocked
await test('unlock.js revalidation after >30 days handles valid:true, valid:false, and network error', async () => {
  const now = Date.UTC(2026, 11, 9);
  const thirtyOneDaysAgo = now - 31 * 86400000;
  const initialRecord = JSON.stringify({
    key: 'LIC_OLD',
    instanceId: 'lki_old_1',
    checkedAt: thirtyOneDaysAgo,
  });

  // valid: true -> updates checkedAt
  const envTrue = runUnlockInVm({
    hostname: 'localhost',
    nowMs: now,
    storage: { hd_unlock_mode: 'test', hd_full_report: initialRecord },
    fetchHandler: async (url, init, body) => {
      assert.equal(url, 'https://test.dodopayments.com/licenses/validate');
      assert.deepEqual(Object.keys(body).sort(), ['license_key', 'license_key_instance_id']);
      assert.equal(body.license_key, 'LIC_OLD');
      assert.equal(body.license_key_instance_id, 'lki_old_1');
      return { status: 200, ok: true, async json() { return { valid: true }; } };
    },
  });
  await envTrue.api.ready;
  assert.equal(envTrue.api.isUnlocked(), true);
  assert.equal(envTrue.fetchCalls.length, 1);
  assert.equal(JSON.parse(envTrue.storage.getItem('hd_full_report')).checkedAt, now);

  // valid: false -> removes localStorage and locks
  const envFalse = runUnlockInVm({
    hostname: 'localhost',
    nowMs: now,
    storage: { hd_unlock_mode: 'test', hd_full_report: initialRecord },
    fetchHandler: async () => ({ status: 200, ok: true, async json() { return { valid: false }; } }),
  });
  await envFalse.api.ready;
  assert.equal(envFalse.api.isUnlocked(), false);
  assert.equal(envFalse.storage.getItem('hd_full_report'), null);

  // network error -> keeps unlocked, does not update checkedAt
  const envErr = runUnlockInVm({
    hostname: 'localhost',
    nowMs: now,
    storage: { hd_unlock_mode: 'test', hd_full_report: initialRecord },
    fetchHandler: async () => {
      throw new Error('network down');
    },
  });
  await envErr.api.ready;
  assert.equal(envErr.api.isUnlocked(), true);
  assert.equal(JSON.parse(envErr.storage.getItem('hd_full_report')).checkedAt, thirtyOneDaysAgo);
});

// 13. Checkout runs in a second tab; the tab holding the loaded export follows it through the storage event
await test('unlock.js follows a license stored or removed by another tab, without any fetch', async () => {
  const env = runUnlockInVm({ hostname: 'gethealthdock.com' });
  await env.api.ready;
  assert.equal(env.api.isUnlocked(), false);
  const snapshots = [];
  env.api.subscribe((snap) => snapshots.push(snap));

  // Unrelated keys are ignored
  env.dispatch('storage', { key: 'something_else' });
  assert.equal(snapshots.length, 0);

  // Other tab activated and stored the record
  env.storage.setItem('hd_full_report', JSON.stringify({ key: 'KEY-OTHER-TAB', instanceId: 'lki_other', checkedAt: Date.UTC(2026, 11, 9) }));
  env.dispatch('storage', { key: 'hd_full_report' });
  assert.equal(env.api.isUnlocked(), true);
  assert.equal(env.api.getLastNotice(), 'unlocked');
  assert.equal(snapshots.length, 1);
  assert.equal(snapshots[0].unlocked, true);

  // Other tab removed the record (license no longer valid)
  env.storage.removeItem('hd_full_report');
  env.dispatch('storage', { key: 'hd_full_report' });
  assert.equal(env.api.isUnlocked(), false);
  assert.equal(snapshots.length, 2);

  assert.equal(env.fetchCalls.length, 0);

  // Off mode registers no listener
  const off = runUnlockInVm({ unlockMode: 'off', hostname: 'gethealthdock.com' });
  await off.api.ready;
  assert.equal(off.listenerCount('storage'), 0);
});

/* ---- full-report.js UI harness: minimal fake DOM, real unlock.js in the same context ---- */

const fullReportCode = fs.readFileSync(path.join(REPO_ROOT, 'assets', 'full-report.js'), 'utf8');

class FakeNode {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.childNodes = [];
    this.attributes = {};
    this.listeners = {};
    this.ownText = '';
    this.className = '';
    this.id = '';
    this.hidden = false;
  }
  appendChild(child) {
    this.childNodes.push(child);
    return child;
  }
  get textContent() {
    return this.ownText + this.childNodes.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this.childNodes = [];
    this.ownText = String(v);
  }
  setAttribute(k, v) {
    this.attributes[k] = String(v);
  }
  getAttribute(k) {
    return k in this.attributes ? this.attributes[k] : null;
  }
  addEventListener(type, fn) {
    (this.listeners[type] = this.listeners[type] || []).push(fn);
  }
}

function walkNodes(node, out = []) {
  out.push(node);
  node.childNodes.forEach((c) => walkNodes(c, out));
  return out;
}

function hasClass(node, cls) {
  return (' ' + node.className + ' ').includes(' ' + cls + ' ');
}

const LICENSE_RECORD = JSON.stringify({ key: 'KEY-UI', instanceId: 'lki_ui', checkedAt: Date.now() });
const OWN_FILE = {
  hasData: true,
  isSample: false,
  years: [{ year: 2023, days: 40 }, { year: 2024, days: 12 }, { year: 2025, days: 365 }, { year: 2026, days: 300 }],
};
const SAMPLE_FILE = { hasData: true, isSample: true, years: [{ year: 2026, days: 343 }] };

function runFullReportInVm(opts = {}) {
  const storage = makeStorage(opts.storage || {});
  const windowListeners = {};
  const scrollLog = [];
  const requests = [];
  let printCount = 0;
  let datasetState = opts.datasetState || null;

  function makeNode(tag) {
    const node = new FakeNode(tag);
    node.scrollIntoView = (o) => scrollLog.push({ id: node.id, opts: o });
    return node;
  }

  const slot = makeNode('div');
  slot.id = 'full-report-slot';
  const entryTop = makeNode('p');
  entryTop.id = 'frEntryTop';
  entryTop.hidden = true;
  const entryCard = makeNode('p');
  entryCard.id = 'frEntryCard';
  entryCard.hidden = true;
  const staticEls = { 'full-report-slot': slot, frEntryTop: entryTop, frEntryCard: entryCard };

  const doc = {
    documentElement: { lang: opts.lang || 'en', classList: { toggle() {}, remove() {} } },
    title: '',
    createElement: (tag) => makeNode(tag),
    createElementNS: (ns, tag) => makeNode(tag),
    createTextNode: (text) => {
      const n = makeNode('#text');
      n.ownText = String(text);
      return n;
    },
    getElementById: (id) => staticEls[id] || walkNodes(slot).find((n) => n.id === id) || null,
  };

  const sandbox = {
    document: doc,
    addEventListener(type, fn) {
      (windowListeners[type] = windowListeners[type] || []).push(fn);
    },
    fetch: async (url, init) => {
      if (!String(url).startsWith(LIVE_API_PREFIX)) securityViolations.push(`Unexpected fetch URL: ${url}`);
      const body = JSON.parse(init.body);
      for (const k of Object.keys(body)) {
        if (!ALLOWED_BODY_KEYS.has(k)) securityViolations.push(`Unexpected request body key: ${k}`);
      }
      if (typeof opts.fetchHandler === 'function') return opts.fetchHandler(url, init, body);
      throw new Error('Unexpected fetch');
    },
    localStorage: storage,
    location: {
      hostname: 'gethealthdock.com',
      origin: 'https://gethealthdock.com',
      pathname: '/en/tools/apple-health-year-in-review/',
      search: '',
    },
    history: { replaceState() {} },
    crypto: { getRandomValues(arr) { return arr.fill(7); } },
    URLSearchParams,
    matchMedia: (q) => ({ matches: Boolean(opts.reduceMotion) && q.includes('reduce') }),
    print() { printCount += 1; },
    console,
    __hdYearReview: {
      getDatasetState: () => datasetState,
      requestFullReport: () => requests.push('fullReport'),
      showError() {},
    },
    computeFullReport,
    buildSyntheticYear,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  let code = unlockCode;
  if (opts.unlockMode) {
    code = code.replace(/const UNLOCK_MODE = '[a-z]+';/, `const UNLOCK_MODE = '${opts.unlockMode}';`);
  }
  vm.runInContext(code, sandbox, { filename: 'assets/unlock.js' });
  vm.runInContext(fullReportCode, sandbox, { filename: 'assets/full-report.js' });

  const dispatch = (type, ev) => (windowListeners[type] || []).forEach((fn) => fn(ev));
  return {
    api: sandbox.HealthDockUnlock,
    sample: sandbox.__hdFullReportSample,
    slot,
    entryTop,
    entryCard,
    storage,
    requests,
    scrollLog,
    getPrintCount: () => printCount,
    dispatch,
    indexOfClass: (cls) => walkNodes(slot).findIndex((n) => hasClass(n, cls)),
    findClass: (cls) => walkNodes(slot).find((n) => hasClass(n, cls)) || null,
    loadDataset(ds) {
      datasetState = ds;
      dispatch('hd:dataset-loaded', { detail: ds });
    },
    unlockFromOtherTab() {
      storage.setItem('hd_full_report', LICENSE_RECORD);
      dispatch('storage', { key: 'hd_full_report' });
    },
    lockFromOtherTab() {
      storage.removeItem('hd_full_report');
      dispatch('storage', { key: 'hd_full_report' });
    },
  };
}

// 14. Locked block order: price + buy button and the license key toggle come before the sample preview
await test('full-report.js locked block puts price and buy button before the sample preview', () => {
  const env = runFullReportInVm();
  assert.equal(env.api.getMode(), 'live');
  const order = () => ['fr-desc', 'fr-buy-row', 'fr-key-wrap', 'fr-preview-wrap', 'fr-fine-print', 'fr-legal-links']
    .map((cls) => env.indexOfClass(cls));
  let idx = order();
  assert.ok(idx.every((i) => i !== -1), 'all locked sections render');
  for (let i = 1; i < idx.length; i++) assert.ok(idx[i - 1] < idx[i], `section order at ${i}: ${idx}`);

  // With an own file the coverage line sits between the description and the buy row
  env.loadDataset(OWN_FILE);
  idx = order();
  const coverage = env.indexOfClass('fr-coverage');
  assert.ok(idx[0] < coverage && coverage < idx[1]);
  for (let i = 1; i < idx.length; i++) assert.ok(idx[i - 1] < idx[i]);

  // Off mode: no key toggle, buy row still before the preview
  const off = runFullReportInVm({ unlockMode: 'off' });
  assert.equal(off.indexOfClass('fr-key-wrap'), -1);
  assert.ok(off.indexOfClass('fr-buy-row') < off.indexOfClass('fr-preview-wrap'));
});

// 15. Off switch: neither entry line shows, and neither carries a price
await test('full-report.js off mode keeps both entry lines hidden and price-free', () => {
  for (const lang of ['en', 'zh-CN']) {
    const env = runFullReportInVm({ unlockMode: 'off', lang });
    const check = () => {
      assert.equal(env.entryTop.hidden, true);
      assert.equal(env.entryCard.hidden, true);
      assert.equal(env.entryTop.textContent.includes('$'), false);
      assert.equal(env.entryCard.textContent.includes('$'), false);
    };
    check();
    env.loadDataset(OWN_FILE);
    check();
    env.loadDataset(SAMPLE_FILE);
    check();
  }
});

// 16. Live and locked: the pre-upload entry shows the price and links to the block; hidden once unlocked
await test('full-report.js live locked shows the pre-upload entry with $6.99, hides it when unlocked', () => {
  const env = runFullReportInVm();
  assert.equal(env.entryTop.hidden, false);
  assert.ok(env.entryTop.textContent.includes('$6.99'));
  const link = env.entryTop.childNodes.find((n) => n.tagName === 'A');
  assert.ok(link);
  assert.equal(link.href, '#full-report-slot');
  assert.equal(env.entryTop.textContent, "The card is free. You can also build a multi-year Full Report (PDF) from the same file ($6.99 one-time). See what's in it ↓");
  env.unlockFromOtherTab();
  assert.equal(env.entryTop.hidden, true);
  assert.equal(env.entryTop.textContent, '');

  const zh = runFullReportInVm({ lang: 'zh-CN' });
  assert.equal(zh.entryTop.hidden, false);
  assert.equal(zh.entryTop.textContent, '卡片免费。也可生成多年完整报告 PDF（$6.99 一次性），查看说明 ↓');

  // Already unlocked when the page opens
  const pre = runFullReportInVm({ storage: { hd_full_report: LICENSE_RECORD } });
  assert.equal(pre.api.isUnlocked(), true);
  assert.equal(pre.entryTop.hidden, true);
});

// 17. Card entry: year count matches the coverage line; sample data gets the generic sentence
await test('full-report.js card entry year count matches the coverage line; sample shows the generic line', () => {
  const env = runFullReportInVm();
  assert.equal(env.entryCard.hidden, true, 'hidden before any data');
  env.loadDataset(OWN_FILE);
  const coverage = env.findClass('fr-coverage').textContent;
  assert.equal(coverage, 'Your file covers 3 years (2023–2026).');
  assert.equal(env.entryCard.hidden, false);
  assert.equal(env.entryCard.textContent, 'Your file has 3 years of records. See the Full Report ↓');
  assert.equal(coverage.match(/\d+ years?/)[0], env.entryCard.textContent.match(/\d+ years?/)[0]);
  assert.equal(env.entryCard.childNodes[0].tagName, 'A');
  assert.equal(env.entryCard.childNodes[0].href, '#full-report-slot');

  env.loadDataset({ hasData: true, isSample: false, years: [{ year: 2026, days: 30 }, { year: 2025, days: 29 }] });
  assert.equal(env.findClass('fr-coverage').textContent, 'Your file covers 1 year (2026).');
  assert.equal(env.entryCard.textContent, 'Your file has 1 year of records. See the Full Report ↓');

  env.loadDataset({ hasData: true, isSample: false, years: [{ year: 2026, days: 29 }] });
  assert.equal(env.findClass('fr-coverage'), null);
  assert.equal(env.entryCard.hidden, true, 'no qualifying year: hidden');

  env.loadDataset(SAMPLE_FILE);
  assert.equal(env.findClass('fr-coverage'), null);
  assert.equal(env.entryCard.hidden, false);
  assert.equal(env.entryCard.textContent, 'With your own file you can also get a multi-year Full Report ↓');

  // Still shown after unlocking (no price in it)
  env.loadDataset(OWN_FILE);
  env.unlockFromOtherTab();
  assert.equal(env.entryCard.hidden, false);
  assert.equal(env.entryCard.textContent.includes('$'), false);

  const zh = runFullReportInVm({ lang: 'zh-CN' });
  zh.loadDataset(OWN_FILE);
  assert.equal(zh.findClass('fr-coverage').textContent, '你的文件覆盖 3 年（2023–2026）。');
  assert.equal(zh.entryCard.textContent, '你的文件里有 3 年的记录。看看完整报告 ↓');
  zh.loadDataset(SAMPLE_FILE);
  assert.equal(zh.entryCard.textContent, '换成你自己的文件，还可以生成多年的完整报告 ↓');
});

// 18. Locked -> unlocked with data requests the report once and scrolls to it; no data or already unlocked: no request
await test('full-report.js auto-generates once per locked->unlocked transition when data is loaded', async () => {
  const sampleReport = computeFullReport(buildSyntheticYear());

  // Other tab paid; this tab follows through the storage event
  const env = runFullReportInVm();
  env.loadDataset(OWN_FILE);
  assert.equal(env.requests.length, 0);
  env.unlockFromOtherTab();
  assert.equal(env.requests.length, 1);
  env.dispatch('hd:full-report', { detail: sampleReport });
  assert.equal(env.scrollLog.length, 1);
  assert.equal(env.scrollLog[0].id, 'fr-report');
  assert.equal(env.scrollLog[0].opts.behavior, 'smooth');
  // Re-renders do not request or scroll again
  env.dispatch('hd:full-report', { detail: sampleReport });
  env.dispatch('hd:worker-error', { detail: { message: 'x' } });
  env.unlockFromOtherTab();
  assert.equal(env.requests.length, 1);
  assert.equal(env.scrollLog.length, 1);
  // A new locked -> unlocked transition triggers once more
  env.lockFromOtherTab();
  env.unlockFromOtherTab();
  assert.equal(env.requests.length, 2);

  // License key entered on this page; reduced motion disables smooth scrolling
  const inPage = runFullReportInVm({
    reduceMotion: true,
    fetchHandler: async () => ({ status: 201, ok: true, async json() { return { id: 'lki_ui_1' }; } }),
  });
  inPage.loadDataset(OWN_FILE);
  inPage.findClass('fr-key-toggle').listeners.click[0]();
  const form = inPage.findClass('fr-key-form');
  inPage.findClass('fr-key-input').value = 'LIC-UI-1';
  await form.listeners.submit[0]({ preventDefault() {} });
  assert.equal(inPage.api.isUnlocked(), true);
  assert.equal(inPage.requests.length, 1);
  inPage.dispatch('hd:full-report', { detail: sampleReport });
  assert.equal(inPage.scrollLog.length, 1);
  assert.equal(inPage.scrollLog[0].opts.behavior, 'auto');

  // No data: no request, the return-to-tab hint stays
  const empty = runFullReportInVm();
  empty.unlockFromOtherTab();
  assert.equal(empty.requests.length, 0);
  assert.ok(empty.findClass('fr-return-hint'));

  // Already unlocked when the page opens: no automatic request
  const pre = runFullReportInVm({ storage: { hd_full_report: LICENSE_RECORD }, datasetState: OWN_FILE });
  pre.loadDataset(OWN_FILE);
  assert.equal(pre.requests.length, 0);

  // Manual generation does not scroll
  pre.findClass('btn-primary').listeners.click[0]();
  assert.equal(pre.requests.length, 1);
  pre.dispatch('hd:full-report', { detail: sampleReport });
  assert.equal(pre.scrollLog.length, 0);
});

// 19. Sample preview data: 2023-2025 derived from the synthetic 2026 year, deterministic
await test('full-report.js sample dataset has 4 years, whole earlier years, a rising step trend, and is deterministic', () => {
  const env = runFullReportInVm();
  const ds = env.sample.buildSampleDataset();
  const daysByYear = {};
  ds.days.forEach((d) => {
    const y = d.date.slice(0, 4);
    daysByYear[y] = (daysByYear[y] || 0) + 1;
  });
  assert.deepEqual(Object.keys(daysByYear).sort(), ['2023', '2024', '2025', '2026']);
  for (const y of ['2023', '2024', '2025']) assert.ok(daysByYear[y] >= 360, `${y} has ${daysByYear[y]} days`);

  const report = computeFullReport(ds);
  // Same order rules as a real report: trend ascending, year pages descending
  assert.equal(report.trend.length, 4);
  assert.deepEqual(report.trend.map((t) => t.year), [2023, 2024, 2025, 2026]);
  assert.deepEqual(report.years.map((y) => y.year), [2026, 2025, 2024, 2023]);
  const t2023 = report.trend.find((t) => t.year === 2023);
  const t2026 = report.trend.find((t) => t.year === 2026);
  assert.ok(t2023.stepsAvg < t2026.stepsAvg, `${t2023.stepsAvg} < ${t2026.stepsAvg}`);
  assert.ok(t2023.workouts < t2026.workouts);

  // The 2026 part is the untouched synthetic year
  // (spread first: ds.days is an array from the VM context, so it has a different prototype)
  assert.deepEqual([...ds.days].filter((d) => d.date.startsWith('2026')), buildSyntheticYear().days);

  assert.deepEqual(env.sample.buildSampleDataset(), ds);
});

// 20. Locked preview: trend and all 4 year pages, no cover, readable by screen readers, expand/collapse button
await test('full-report.js locked preview shows trend and all 4 year pages without a cover and toggles open and closed', () => {
  const cases = [
    {
      lang: 'en',
      titles: ['Multi-year trends', '2026', '2025', '2024', '2023', 'Workouts', 'Last 90 days vs. your baseline'],
      expand: 'See the full sample report',
      collapse: 'Collapse the sample',
    },
    {
      lang: 'zh-CN',
      titles: ['多年趋势', '2026 年', '2025 年', '2024 年', '2023 年', '训练汇总', '近 90 天与你的基线'],
      expand: '查看完整示例',
      collapse: '收起示例',
    },
  ];
  for (const c of cases) {
    const env = runFullReportInVm({ lang: c.lang });
    let wrap = env.findClass('fr-preview-wrap');
    const nodes = walkNodes(wrap);
    assert.equal(nodes.some((n) => hasClass(n, 'fr-cover-page')), false, 'no cover page');
    assert.deepEqual(nodes.filter((n) => hasClass(n, 'fr-page-title')).map((n) => n.textContent), c.titles);
    assert.equal(nodes.some((n) => hasClass(n, 'fr-preview-more')), false, 'no omitted-years hint');
    assert.ok(nodes.find((n) => hasClass(n, 'fr-watermark-pill')));
    assert.equal(nodes.some((n) => n.getAttribute('aria-hidden') === 'true'), false, 'preview is not hidden from screen readers');
    // Trend table has one row per year
    const trendTable = nodes.find((n) => n.tagName === 'TABLE');
    assert.equal(trendTable.childNodes[1].childNodes.length, 4);

    let btn = nodes.find((n) => hasClass(n, 'fr-preview-toggle'));
    assert.equal(btn.tagName, 'BUTTON');
    assert.equal(btn.type, 'button');
    assert.equal(btn.getAttribute('aria-expanded'), 'false');
    assert.equal(btn.textContent, c.expand);
    assert.equal(hasClass(wrap, 'fr-preview-open'), false);

    btn.listeners.click[0]();
    assert.equal(btn.getAttribute('aria-expanded'), 'true');
    assert.equal(btn.textContent, c.collapse);
    assert.equal(hasClass(wrap, 'fr-preview-open'), true);
    assert.equal(env.scrollLog.length, 0);

    // A re-render keeps the open state
    env.loadDataset(OWN_FILE);
    wrap = env.findClass('fr-preview-wrap');
    btn = env.findClass('fr-preview-toggle');
    assert.equal(hasClass(wrap, 'fr-preview-open'), true);
    assert.equal(btn.getAttribute('aria-expanded'), 'true');

    // Collapsing scrolls the preview back into view
    btn.listeners.click[0]();
    assert.equal(btn.getAttribute('aria-expanded'), 'false');
    assert.equal(btn.textContent, c.expand);
    assert.equal(hasClass(wrap, 'fr-preview-open'), false);
    assert.equal(env.scrollLog.length, 1);
  }
});

// 20b. Unlocked sample preview: isolated from #fr-report, hidden by default, no payment/print triggers, renders all 4 years
await test('full-report.js unlocked sample preview is isolated from fr-report, hidden by default, and renders 4 years without checkout or print', () => {
  const personalReport = computeFullReport(buildSyntheticYear());
  const cases = [
    {
      lang: 'en',
      titles: ['Multi-year trends', '2026', '2025', '2024', '2023', 'Workouts', 'Last 90 days vs. your baseline'],
      personalTitles: ['Multi-year trends', '2026', 'Workouts', 'Last 90 days vs. your baseline'],
    },
    {
      lang: 'zh-CN',
      titles: ['多年趋势', '2026 年', '2025 年', '2024 年', '2023 年', '训练汇总', '近 90 天与你的基线'],
      personalTitles: ['多年趋势', '2026 年', '训练汇总', '近 90 天与你的基线'],
    },
  ];

  for (const c of cases) {
    const env = runFullReportInVm({
      lang: c.lang,
      storage: { hd_full_report: LICENSE_RECORD },
      datasetState: OWN_FILE,
    });
    assert.equal(env.api.isUnlocked(), true);

    // No purchase UI in unlocked state
    assert.equal(env.findClass('fr-purchase'), null);
    assert.equal(env.findClass('fr-buy-btn'), null);
    assert.equal(env.findClass('fr-key-wrap'), null);

    let reportEl = env.findClass('fr-report');
    let sampleWrap = env.findClass('fr-preview-wrap');
    assert.ok(reportEl && reportEl.id === 'fr-report');
    assert.equal(reportEl.hidden, true, 'fr-report hidden before personal report is generated');
    assert.ok(sampleWrap);
    assert.equal(sampleWrap.getAttribute('data-unlocked-sample'), '1');
    assert.equal(sampleWrap.hidden, true, 'unlocked sample hidden by default until user views it');
    assert.equal(walkNodes(reportEl).includes(sampleWrap), false, 'sampleWrap is outside fr-report');
    assert.equal(walkNodes(sampleWrap).includes(reportEl), false, 'fr-report is outside sampleWrap');

    // Render personal 1-year report into #fr-report and verify strict isolation from 4-year synthetic sample
    env.dispatch('hd:full-report', { detail: personalReport });
    reportEl = env.findClass('fr-report');
    sampleWrap = env.findClass('fr-preview-wrap');
    assert.equal(reportEl.hidden, false);
    assert.equal(sampleWrap.hidden, true, 'generating personal report keeps unlocked sample hidden');
    assert.equal(sampleWrap.getAttribute('data-unlocked-sample'), '1');
    assert.equal(walkNodes(reportEl).includes(sampleWrap), false);
    assert.equal(walkNodes(sampleWrap).includes(reportEl), false);

    const reportNodes = walkNodes(reportEl);
    assert.equal(reportNodes.some((n) => hasClass(n, 'fr-cover-page')), true, 'personal report has cover page');
    assert.deepEqual(
      reportNodes.filter((n) => hasClass(n, 'fr-page-title')).map((n) => n.textContent),
      c.personalTitles
    );

    const sampleNodes = walkNodes(sampleWrap);
    assert.equal(sampleNodes.some((n) => hasClass(n, 'fr-cover-page')), false, 'sample has no cover page');
    assert.equal(sampleNodes.some((n) => hasClass(n, 'fr-preview-more')), false);
    assert.deepEqual(
      sampleNodes.filter((n) => hasClass(n, 'fr-page-title')).map((n) => n.textContent),
      c.titles
    );
    assert.equal(
      sampleNodes.some((n) => hasClass(n, 'fr-buy-btn') || n.id === 'frPrintBtn'),
      false,
      'sample contains no checkout or print controls'
    );

    // User actively reveals and toggles the sample preview: no checkout, worker request, or print triggered
    sampleWrap.hidden = false;
    const toggle = sampleNodes.find((n) => hasClass(n, 'fr-preview-toggle'));
    toggle.listeners.click[0]();
    assert.equal(hasClass(sampleWrap, 'fr-preview-open'), true);
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    toggle.listeners.click[0]();
    assert.equal(hasClass(sampleWrap, 'fr-preview-open'), false);
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(env.requests.length, 0, 'viewing/toggling sample does not request worker fullReport');
    assert.equal(env.getPrintCount(), 0, 'viewing/toggling sample does not trigger window.print');
    assert.equal(reportEl.hidden, false, 'toggling sample does not hide personal fr-report');
  }
});

// 21. The eight sample card images exist and have a sensible size
await test('assets/samples has the 8 sample card images, each between 10 KB and 200 KB', () => {
  for (const lang of ['en', 'zh']) {
    for (const name of ['orbit', 'poster', 'persona', 'orbit-paper']) {
      const file = path.join(REPO_ROOT, 'assets', 'samples', `card-${name}-${lang}.webp`);
      assert.ok(fs.existsSync(file), `${file} exists`);
      const size = fs.statSync(file).size;
      assert.ok(size > 10 * 1024 && size < 200 * 1024, `${file}: ${size} bytes`);
    }
  }
});

assert.deepEqual(securityViolations, [], 'unlock.js made a request outside the allowed endpoints or fields');
console.log(`\nALL ${passed} TESTS PASSED`);
