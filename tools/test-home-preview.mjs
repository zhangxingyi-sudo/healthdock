#!/usr/bin/env node
/**
 * Unit & integration tests for HealthDock Home Preview (`action: 'preview'` in health-worker.js).
 * Uses only Node built-in modules. Zero network requests.
 *
 * Usage: node tools/test-home-preview.mjs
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
const { computeFullReport } = require(path.join(REPO_ROOT, 'assets', 'year-review-core.js'));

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

const ALLOWED_MSG_KEYS = ['type', 'token', 'isSample', 'years'];
const ALLOWED_YEAR_KEYS = ['year', 'days', 'stepsAvg'];

function assertCleanPreviewMessage(msg, expectedToken, expectedIsSample) {
  assert.equal(msg.type, 'preview');
  assert.deepEqual(Object.keys(msg).sort(), ALLOWED_MSG_KEYS.slice().sort());
  assert.equal(msg.token, expectedToken);
  assert.equal(msg.isSample, expectedIsSample);
  assert.ok(Array.isArray(msg.years));

  for (const entry of msg.years) {
    assert.deepEqual(Object.keys(entry).sort(), ALLOWED_YEAR_KEYS.slice().sort());
    assert.equal(typeof entry.year, 'number');
    assert.ok(Number.isInteger(entry.year));
    assert.equal(typeof entry.days, 'number');
    assert.ok(Number.isInteger(entry.days) && entry.days >= 30);
    assert.ok(
      entry.stepsAvg === null || (typeof entry.stepsAvg === 'number' && Number.isInteger(entry.stepsAvg)),
      `stepsAvg must be null or rounded integer, got ${entry.stepsAvg}`
    );
  }
}

function createWorkerHarness() {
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
        res(structuredClone(msg));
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

  return { send, sandbox };
}

function buildStepRecord(day, steps, source = 'Apple Watch') {
  return `<Record type="HKQuantityTypeIdentifierStepCount" sourceName="${source}" unit="count" startDate="${day} 09:00:00 +0000" endDate="${day} 09:30:00 +0000" value="${steps}"/>`;
}

function buildDistRecord(day, km, source = 'Apple Watch') {
  return `<Record type="HKQuantityTypeIdentifierDistanceWalkingRunning" sourceName="${source}" unit="km" startDate="${day} 09:00:00 +0000" endDate="${day} 09:30:00 +0000" value="${km}"/>`;
}

function buildRhrRecord(day, bpm, source = 'Apple Watch') {
  return `<Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="${source}" unit="count/min" startDate="${day} 07:00:00 +0000" endDate="${day} 07:01:00 +0000" value="${bpm}"/>`;
}

function buildWorkoutTag(day, mins = 40, type = 'HKWorkoutActivityTypeRunning') {
  return `<Workout workoutActivityType="${type}" duration="${mins}" durationUnit="min" sourceName="Apple Watch" startDate="${day} 07:00:00 +0000" endDate="${day} 07:40:00 +0000"/>`;
}

function buildXmlFile(records, name = 'export.xml') {
  const xml = ['<?xml version="1.0"?><HealthData>', ...records, '</HealthData>'].join('\n');
  return new File([xml], name, { type: 'application/xml' });
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

// 1. No file loaded -> empty preview (no error, isSample: false, years: [])
await test('preview before loading any file returns empty years and isSample=false without error', async () => {
  const { send } = createWorkerHarness();
  const msg = await send({ action: 'preview', token: 'tok-empty' });
  assertCleanPreviewMessage(msg, 'tok-empty', false);
  assert.deepEqual(msg.years, []);
});

// 2. Multi-year synthetic XML (2025: 36d @ 5432 steps, 2026: 45d @ 8675 steps) + alignment with computeFullReport().trend + privacy shape
await test('preview parses 2025 (36d, 5432 avg) & 2026 (45d, 8675 avg), matches computeFullReport().trend, and exposes zero raw/report/entitlement fields', async () => {
  const { send } = createWorkerHarness();
  const lines = [];
  const manualDays = [];

  for (let i = 0; i < 36; i++) {
    const day = addDays('2025-03-01', i);
    // Alternate 5431 and 5433 (18 pairs) -> exact mean 5432
    const steps = i % 2 === 0 ? 5431 : 5433;
    lines.push(buildStepRecord(day, steps));
    lines.push(buildRhrRecord(day, 60));
    manualDays.push({ date: day, values: { steps, resting_hr_avg: 60 }, workouts: [] });
  }

  for (let i = 0; i < 45; i++) {
    const day = addDays('2026-04-01', i);
    // Vary around 8675 symmetrically: i=0 -> 8675, then pairs 8650/8700 -> exact mean 8675
    const steps = i === 0 ? 8675 : (i % 2 === 1 ? 8650 : 8700);
    lines.push(buildStepRecord(day, steps));
    lines.push(buildDistRecord(day, 6.4));
    manualDays.push({ date: day, values: { steps, distance_km: 6.4 }, workouts: [] });
  }

  const file = buildXmlFile(lines);
  const doneMsg = await send({ action: 'parse', file, token: 'parse-1' });
  assert.equal(doneMsg.type, 'done');
  assert.equal(doneMsg.token, 'parse-1');

  const previewMsg = await send({ action: 'preview', token: 'prev-1' });
  assertCleanPreviewMessage(previewMsg, 'prev-1', false);

  assert.deepEqual(previewMsg.years, [
    { year: 2025, days: 36, stepsAvg: 5432 },
    { year: 2026, days: 45, stepsAvg: 8675 },
  ]);

  // Cross-check against computeFullReport().trend on the same dataset
  const fullMsg = await send({ action: 'fullReport' });
  assert.equal(fullMsg.type, 'fullReport');
  const expectedFromWorkerReport = fullMsg.report.trend.map((t) => ({
    year: t.year,
    days: t.days,
    stepsAvg: t.stepsAvg === null ? null : Math.round(t.stepsAvg),
  }));
  assert.deepEqual(previewMsg.years, expectedFromWorkerReport);

  const directReport = computeFullReport({ days: manualDays, workouts: [] });
  const expectedFromDirectReport = directReport.trend.map((t) => ({
    year: t.year,
    days: t.days,
    stepsAvg: t.stepsAvg === null ? null : Math.round(t.stepsAvg),
  }));
  assert.deepEqual(previewMsg.years, expectedFromDirectReport);

  // Privacy & boundary check: serialized payload must never leak dates, raw records, full report, or license/unlock keys
  const serialized = JSON.stringify(previewMsg);
  for (const forbidden of [
    '2025-03-',
    '2026-04-',
    'resting_hr_avg',
    'distance_km',
    'distanceKm',
    'sleepAvgMin',
    'workoutTypes',
    'recent',
    'months',
    '"review"',
    'card',
    'dailySteps',
    'markdown',
    'summary',
    'license',
    'unlock',
    'entitlement',
    'instanceId',
  ]) {
    assert.equal(serialized.includes(forbidden), false, `preview payload leaked forbidden field/value: ${forbidden}`);
  }
});

// 3. Threshold boundaries: < 30 days omitted, === 30 days included, and rounding alignment with trend
await test('preview omits years with < 30 days and includes years with exactly 30 days', async () => {
  const { send } = createWorkerHarness();
  const lines = [];

  // 2024: 29 days (< 30) -> must be omitted completely
  for (let d = 1; d <= 29; d++) {
    lines.push(buildStepRecord(makeDate(2024, 5, d), 7000));
  }

  // 2025: exactly 30 days; 29 days @ 6000 + 1 day @ 6020 -> mean 6000.666... -> rounds to 6001
  for (let d = 1; d <= 30; d++) {
    lines.push(buildStepRecord(makeDate(2025, 6, d), d === 30 ? 6020 : 6000));
  }

  const parseMsg = await send({ action: 'parse', file: buildXmlFile(lines) });
  assert.equal(parseMsg.type, 'done');

  const previewMsg = await send({ action: 'preview', token: 'tok-boundary' });
  assertCleanPreviewMessage(previewMsg, 'tok-boundary', false);
  assert.deepEqual(previewMsg.years, [
    { year: 2025, days: 30, stepsAvg: 6001 },
  ]);

  // Sub-case: all years < 30 days -> years is []
  const shortLines = [];
  for (let d = 1; d <= 29; d++) {
    shortLines.push(buildStepRecord(makeDate(2026, 1, d), 9000));
  }
  await send({ action: 'parse', file: buildXmlFile(shortLines, 'short.xml') });
  const shortPreview = await send({ action: 'preview', token: 'tok-short' });
  assertCleanPreviewMessage(shortPreview, 'tok-short', false);
  assert.deepEqual(shortPreview.years, []);
});

// 4. Workouts-only, distance-only without steps, and >= 30 active days with < 30 step days
await test('preview handles workouts-only years (stepsAvg: null), ignores distance-only days, and enforces >= 30 step days for stepsAvg', async () => {
  const { send } = createWorkerHarness();
  const lines = [];

  // 2023: 35 days with ONLY distance_km (no steps, no workouts, no other metrics)
  // finalizeDataset excludes distance-only days, so 2023 has 0 active days and must not appear.
  for (let i = 0; i < 35; i++) {
    lines.push(buildDistRecord(addDays('2023-05-01', i), 5.2));
  }

  // 2024: 32 days with ONLY workouts (no step records at all) -> year qualifies (days: 32), stepsAvg: null
  for (let i = 0; i < 32; i++) {
    lines.push(buildWorkoutTag(addDays('2024-07-01', i), 45));
  }

  // 2025: 34 active days (workouts + distance_km), plus 29 days of steps (< 30 step threshold) -> days: 34, stepsAvg: null
  for (let i = 0; i < 34; i++) {
    const day = addDays('2025-08-01', i);
    lines.push(buildWorkoutTag(day, 30));
    lines.push(buildDistRecord(day, 4.5));
    if (i < 29) {
      lines.push(buildStepRecord(day, 8200));
    }
  }

  // 2026: 34 active days (resting_hr_avg + distance_km), with exactly 30 days of steps @ 7500 -> days: 34, stepsAvg: 7500
  for (let i = 0; i < 34; i++) {
    const day = addDays('2026-08-01', i);
    lines.push(buildRhrRecord(day, 59));
    lines.push(buildDistRecord(day, 6.0));
    if (i < 30) {
      lines.push(buildStepRecord(day, 7500));
    }
  }

  const doneMsg = await send({ action: 'parse', file: buildXmlFile(lines) });
  assert.equal(doneMsg.type, 'done');

  const previewMsg = await send({ action: 'preview', token: 'tok-nosteps' });
  assertCleanPreviewMessage(previewMsg, 'tok-nosteps', false);
  assert.deepEqual(previewMsg.years, [
    { year: 2024, days: 32, stepsAvg: null },
    { year: 2025, days: 34, stepsAvg: null },
    { year: 2026, days: 34, stepsAvg: 7500 },
  ]);

  const fullMsg = await send({ action: 'fullReport' });
  const expectedFromTrend = fullMsg.report.trend.map((t) => ({
    year: t.year,
    days: t.days,
    stepsAvg: t.stepsAvg === null ? null : Math.round(t.stepsAvg),
  }));
  assert.deepEqual(previewMsg.years, expectedFromTrend);
});

// 5. Cross-file isolation & sample data switching (`sample` / `sampleYear` / real XML)
await test('preview isolates across consecutive files and returns empty years with isSample=true on sample/sampleYear', async () => {
  const { send } = createWorkerHarness();

  // Load File A (2022 & 2023)
  const fileALines = [];
  for (let i = 0; i < 40; i++) fileALines.push(buildStepRecord(addDays('2022-03-01', i), 6100));
  for (let i = 0; i < 31; i++) fileALines.push(buildStepRecord(addDays('2023-03-01', i), 7200));
  await send({ action: 'parse', file: buildXmlFile(fileALines, 'file-a.xml') });

  const prevA = await send({ action: 'preview', token: 'tok-a' });
  assertCleanPreviewMessage(prevA, 'tok-a', false);
  assert.deepEqual(prevA.years, [
    { year: 2022, days: 40, stepsAvg: 6100 },
    { year: 2023, days: 31, stepsAvg: 7200 },
  ]);

  // Switch to `sample` -> must clear real preview years and report isSample: true
  const sampleDone = await send({ action: 'sample', token: 's1' });
  assert.equal(sampleDone.type, 'done');
  assert.equal(sampleDone.isSample, true);

  const prevSample = await send({ action: 'preview', token: 'tok-sample' });
  assertCleanPreviewMessage(prevSample, 'tok-sample', true);
  assert.deepEqual(prevSample.years, []);

  // Switch to File B (2026 only) -> zero residue from File A or synthetic sample
  const fileBLines = [];
  for (let i = 0; i < 45; i++) fileBLines.push(buildStepRecord(addDays('2026-02-01', i), 8675));
  await send({ action: 'parse', file: buildXmlFile(fileBLines, 'file-b.xml') });

  const prevB = await send({ action: 'preview', token: 'tok-b' });
  assertCleanPreviewMessage(prevB, 'tok-b', false);
  assert.deepEqual(prevB.years, [
    { year: 2026, days: 45, stepsAvg: 8675 },
  ]);

  // Switch to `sampleYear` -> must report isSample: true and empty years
  const sampleYearDone = await send({ action: 'sampleYear' });
  assert.equal(sampleYearDone.type, 'done');
  assert.equal(sampleYearDone.isSample, true);

  const prevSampleYear = await send({ action: 'preview', token: 'tok-sample-year' });
  assertCleanPreviewMessage(prevSampleYear, 'tok-sample-year', true);
  assert.deepEqual(prevSampleYear.years, []);

  // Switch to File C (empty HealthData) -> resets cleanly to isSample: false, years: []
  await send({ action: 'parse', file: buildXmlFile([], 'empty.xml') });
  const prevEmpty = await send({ action: 'preview', token: undefined });
  assertCleanPreviewMessage(prevEmpty, undefined, false);
  assert.deepEqual(prevEmpty.years, []);
});

console.log(`\nALL ${passed} TESTS PASSED`);
