#!/usr/bin/env node
/**
 * Unit & integration tests for HealthDock Year in Review statistics.
 * Uses only Node built-in modules.
 *
 * Usage: node tools/test-year-review.mjs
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
const { computeYearReview, buildSyntheticYear } = require(path.join(REPO_ROOT, 'assets', 'year-review-core.js'));

function pad2(n) {
  return String(n).padStart(2, '0');
}

function makeDate(year, month, day) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

// 1. Threshold < 30 days: metrics must be omitted entirely
test('metrics with fewer than 30 recorded days are omitted', () => {
  const days = [];
  for (let d = 1; d <= 29; d++) {
    days.push({
      date: makeDate(2026, 1, d),
      values: {
        steps: 8000,
        distance_km: 6.0,
        active_kcal: 450,
        sleep_min: 440,
      },
      workouts: [],
    });
  }
  const res = computeYearReview({ days, workouts: [] }, 2026);
  assert.equal(res.year, 2026);
  assert.equal(res.stats.days, 29);
  assert.equal(res.stats.steps_total, undefined);
  assert.equal(res.stats.steps_avg, undefined);
  assert.equal(res.stats.steps_best, undefined);
  assert.equal(res.stats.distance_total, undefined);
  assert.equal(res.stats.energy_total, undefined);
  assert.equal(res.stats.sleep_avg, undefined);
});

// 2. Missing days do not count as zero in averages
test('missing days are excluded from averages (not counted as zero)', () => {
  const days = [];
  for (let d = 1; d <= 30; d++) {
    days.push({
      date: makeDate(2026, 3, d),
      values: { steps: 10000, sleep_min: 420 },
      workouts: [],
    });
  }
  // 10 additional days in April with resting_hr_avg only (missing steps & sleep)
  for (let d = 1; d <= 10; d++) {
    days.push({
      date: makeDate(2026, 4, d),
      values: { resting_hr_avg: 58 },
      workouts: [],
    });
  }
  const res = computeYearReview({ days, workouts: [] }, 2026);
  assert.equal(res.stats.days, 40);
  assert.equal(res.stats.steps_total, 300000);
  assert.equal(res.stats.steps_avg, 10000);
  assert.equal(res.stats.sleep_avg.minutes, 420);
  assert.equal(res.stats.sleep_avg.nights, 30);
});

// 3. Cross-year data only counts the selected year
test('cross-year data only aggregates the selected year', () => {
  const days = [];
  const workouts = [];
  // 35 days in 2025
  for (let d = 1; d <= 31; d++) {
    days.push({ date: makeDate(2025, 1, d), values: { steps: 5000 }, workouts: [] });
  }
  for (let d = 1; d <= 4; d++) {
    days.push({ date: makeDate(2025, 2, d), values: { steps: 5000 }, workouts: [] });
  }
  for (let d = 1; d <= 6; d++) {
    workouts.push({ date: makeDate(2025, 1, d), typeName: 'Running', minutes: 40 });
  }

  // 30 days in 2026
  for (let d = 1; d <= 30; d++) {
    days.push({
      date: makeDate(2026, 5, d),
      values: { steps: d === 15 ? 18000 : 9000 },
      workouts: [],
    });
  }
  workouts.push({ date: makeDate(2026, 5, 1), typeName: 'Cycling', minutes: 60 });

  const res2026 = computeYearReview({ days, workouts }, 2026);
  assert.equal(res2026.year, 2026);
  assert.equal(res2026.stats.days, 30);
  assert.equal(res2026.stats.steps_total, 29 * 9000 + 18000);
  assert.equal(res2026.stats.steps_best.date, '2026-05-15');
  assert.equal(res2026.stats.steps_best.value, 18000);
  // Only 1 workout in 2026 (< 5 threshold), even though 2025 has 6
  assert.equal(res2026.stats.workouts_count, undefined);
  assert.deepEqual(res2026.years, [
    { year: 2026, days: 30 },
    { year: 2025, days: 35 },
  ]);

  const res2025 = computeYearReview({ days, workouts }, 2025);
  assert.equal(res2025.stats.days, 35);
  assert.equal(res2025.stats.workouts_count, 6);
  assert.equal(res2025.stats.workout_streak, 6);
});

// 4. Workout threshold (<5 hidden) and workout streak (>=5 shown)
test('workout threshold (<5 hidden) and consecutive workout_streak calculation', () => {
  const fourWorkouts = [
    { date: '2026-06-01', typeName: 'Running', minutes: 30 },
    { date: '2026-06-02', typeName: 'Running', minutes: 35 },
    { date: '2026-06-03', typeName: 'Cycling', minutes: 50 },
    { date: '2026-06-04', typeName: 'Yoga', minutes: 25 },
  ];
  const below = computeYearReview({ days: [], workouts: fourWorkouts }, 2026);
  assert.equal(below.stats.workouts_count, undefined);
  assert.equal(below.stats.workouts_time, undefined);
  assert.equal(below.stats.workouts_top, undefined);
  assert.equal(below.stats.workout_longest, undefined);
  assert.equal(below.stats.workout_streak, undefined);

  // 6 workouts across 5 unique dates: June 1-2 (2 days), gap, June 10-12 (3 days, 2 workouts on June 10)
  const sixWorkouts = [
    { date: '2026-06-01', typeName: 'Running', minutes: 30 },
    { date: '2026-06-02', typeName: 'Running', minutes: 35 },
    { date: '2026-06-10', typeName: 'Running', minutes: 40 },
    { date: '2026-06-10', typeName: 'Yoga', minutes: 20 },
    { date: '2026-06-11', typeName: 'Cycling', minutes: 75 },
    { date: '2026-06-12', typeName: 'Yoga', minutes: 25 },
  ];
  const above = computeYearReview({ days: [], workouts: sixWorkouts }, 2026);
  assert.equal(above.stats.workouts_count, 6);
  assert.equal(above.stats.workouts_time, 225);
  assert.deepEqual(above.stats.workouts_top, { typeName: 'Running', count: 3 });
  assert.deepEqual(above.stats.workout_longest, { minutes: 75, typeName: 'Cycling', date: '2026-06-11' });
  assert.equal(above.stats.workout_streak, 3);
});

// 5. Most active month threshold (at least 6 months with >= 15 step days)
test('active_month requires at least 6 months with >= 15 step days each', () => {
  const daysBelow = [];
  for (let m = 1; m <= 5; m++) {
    for (let d = 1; d <= 15; d++) {
      daysBelow.push({ date: makeDate(2026, m, d), values: { steps: 8000 }, workouts: [] });
    }
  }
  // 6th month has only 14 days
  for (let d = 1; d <= 14; d++) {
    daysBelow.push({ date: makeDate(2026, 6, d), values: { steps: 15000 }, workouts: [] });
  }
  assert.equal(computeYearReview({ days: daysBelow, workouts: [] }, 2026).stats.active_month, undefined);

  // Add 15th day to month 6, plus a 2-day month 7 with 30000 steps (should NOT qualify)
  const daysAbove = daysBelow.slice();
  daysAbove.push({ date: makeDate(2026, 6, 15), values: { steps: 15000 }, workouts: [] });
  daysAbove.push({ date: makeDate(2026, 7, 1), values: { steps: 30000 }, workouts: [] });
  daysAbove.push({ date: makeDate(2026, 7, 2), values: { steps: 30000 }, workouts: [] });

  const res = computeYearReview({ days: daysAbove, workouts: [] }, 2026);
  assert.ok(res.stats.active_month);
  assert.equal(res.stats.active_month.month, 6);
  assert.equal(res.stats.active_month.avgSteps, 15000);
  assert.equal(res.stats.active_month.days, 15);
});

// 6. Q1/Q4 RHR & HRV threshold (>= 20 days in BOTH Q1 and Q4)
test('rhr_q1_q4 and hrv_q1_q4 require >= 20 days in both Q1 and Q4', () => {
  const days = [];
  for (let d = 1; d <= 20; d++) {
    days.push({
      date: makeDate(2026, 1, d),
      values: { resting_hr_avg: 62, hrv_sdnn_ms: 48 },
      workouts: [],
    });
  }
  for (let d = 1; d <= 19; d++) {
    days.push({
      date: makeDate(2026, 11, d),
      values: { resting_hr_avg: 56, hrv_sdnn_ms: 60 },
      workouts: [],
    });
  }
  const below = computeYearReview({ days, workouts: [] }, 2026);
  assert.equal(below.stats.rhr_q1_q4, undefined);
  assert.equal(below.stats.hrv_q1_q4, undefined);

  days.push({
    date: makeDate(2026, 11, 20),
    values: { resting_hr_avg: 56, hrv_sdnn_ms: 60 },
    workouts: [],
  });
  const above = computeYearReview({ days, workouts: [] }, 2026);
  assert.deepEqual(above.stats.rhr_q1_q4, { q1: 62, q4: 56, q1Days: 20, q4Days: 20 });
  assert.deepEqual(above.stats.hrv_q1_q4, { q1: 48, q4: 60, q1Days: 20, q4Days: 20 });
});

// 7. buildSyntheticYear() produces all 15 stats for 2026-01-01..2026-12-09
test('buildSyntheticYear() generates 2026-01-01..2026-12-09 and populates all stats', () => {
  const ds = buildSyntheticYear();
  assert.equal(ds.dateBounds.min, '2026-01-01');
  assert.equal(ds.dateBounds.max, '2026-12-09');
  assert.equal(ds.days.length, 343);

  const res = computeYearReview(ds, 2026);
  assert.equal(res.year, 2026);
  assert.deepEqual(res.years, [{ year: 2026, days: 343 }]);

  const expectedKeys = [
    'days',
    'steps_total',
    'steps_avg',
    'steps_best',
    'distance_total',
    'energy_total',
    'workouts_count',
    'workouts_time',
    'workouts_top',
    'workout_longest',
    'active_month',
    'workout_streak',
    'sleep_avg',
    'rhr_q1_q4',
    'hrv_q1_q4',
  ];
  for (const k of expectedKeys) {
    assert.notEqual(res.stats[k], undefined, `missing expected stat: ${k}`);
  }
  assert.ok(res.stats.workouts_count >= 100 && res.stats.workouts_count <= 140);
  const workoutTypes = new Set(ds.workouts.map((w) => w.typeName));
  assert.ok(workoutTypes.size >= 3 && workoutTypes.size <= 4);
});

// 8. Worker message flow (sampleYear, yearReview, error without cache, distance_km XML parsing)
async function testWorkerFlow() {
  const coreCode = fs.readFileSync(path.join(REPO_ROOT, 'assets', 'year-review-core.js'), 'utf8');
  const workerCode = fs.readFileSync(path.join(REPO_ROOT, 'assets', 'health-worker.js'), 'utf8');

  let pendingResolve = null;
  let pendingReject = null;
  const selfObj = {
    onmessage: null,
    postMessage(msg) {
      if (msg && msg.type === 'progress') return;
      if (pendingResolve) {
        const res = pendingResolve;
        pendingResolve = null;
        pendingReject = null;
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
      pendingReject = reject;
      Promise.resolve(selfObj.onmessage({ data })).catch(reject);
    });
  }

  // yearReview before loading any dataset returns error
  const errMsg = await send({ action: 'yearReview', year: 2026, lang: 'en' });
  assert.equal(errMsg.type, 'error');

  // sampleYear -> yearReview
  const doneMsg = await send({ action: 'sampleYear' });
  assert.equal(doneMsg.type, 'done');
  assert.equal(doneMsg.isSample, true);

  const reviewMsg = await send({ action: 'yearReview', year: 2026, lang: 'en' });
  assert.equal(reviewMsg.type, 'yearReview');
  assert.equal(reviewMsg.year, 2026);
  assert.equal(reviewMsg.stats.days, 343);
  assert.ok(reviewMsg.stats.distance_total > 0);

  // XML parsing with HKQuantityTypeIdentifierDistanceWalkingRunning (mi -> km)
  const xmlLines = ['<?xml version="1.0"?><HealthData>'];
  for (let d = 1; d <= 30; d++) {
    const day = makeDate(2026, 3, d);
    xmlLines.push(
      `<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Apple Watch" unit="count" startDate="${day} 08:00:00 +0000" endDate="${day} 08:30:00 +0000" value="5000"/>`
    );
    xmlLines.push(
      `<Record type="HKQuantityTypeIdentifierDistanceWalkingRunning" sourceName="Apple Watch" unit="mi" startDate="${day} 08:00:00 +0000" endDate="${day} 08:30:00 +0000" value="1.0"/>`
    );
  }
  // A day with only distance must not become a day (existing tools' output stays unchanged)
  xmlLines.push(
    `<Record type="HKQuantityTypeIdentifierDistanceWalkingRunning" sourceName="Other App" unit="km" startDate="2026-04-10 08:00:00 +0000" endDate="2026-04-10 08:30:00 +0000" value="9"/>`
  );
  xmlLines.push('</HealthData>');
  const xmlFile = new File([xmlLines.join('\n')], 'export.xml', { type: 'application/xml' });
  const parseDone = await send({ action: 'parse', file: xmlFile, windowDays: 90, profile: '', lang: 'en' });
  assert.equal(parseDone.type, 'done');
  const distReview = await send({ action: 'yearReview', year: 2026, lang: 'en' });
  assert.equal(distReview.type, 'yearReview');
  assert.ok(Math.abs(distReview.stats.distance_total - 30 * 1.609344) < 1e-4);
  assert.equal(distReview.stats.days, 30);
  assert.equal(parseDone.summary.daysCount, 30);

  passed++;
  console.log('PASS: worker sampleYear, yearReview, empty-cache error, and distance_km XML parsing');
}

await testWorkerFlow();
console.log(`\nALL ${passed} TESTS PASSED`);
