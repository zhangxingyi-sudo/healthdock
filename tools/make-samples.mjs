#!/usr/bin/env node
/**
 * Generate deterministic synthetic Apple Health sample input (export.zip)
 * and run it through the exact browser Web Worker parser (assets/health-worker.js)
 * to produce real static outputs in samples/.
 *
 * Usage: node tools/make-samples.mjs
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const WORKER_PATH = path.join(REPO_ROOT, 'assets', 'health-worker.js');
const SAMPLES_DIR = path.join(REPO_ROOT, 'samples');

// Deterministic PRNG (LCG)
let seed = 20261129;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatYMD(d) {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function addDaysUTC(ymd, delta) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return formatYMD(dt);
}

function addMinutesToStamp(ymd, hh, mm, addMin) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, hh, mm, 0) + addMin * 60000);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())} ${pad2(dt.getUTCHours())}:${pad2(dt.getUTCMinutes())}:00 +0000`;
}

function buildSyntheticExportXml() {
  const TOTAL_DAYS = 60;
  const END_DAY = '2026-11-28'; // 60 days: 2026-09-30 .. 2026-11-28
  const TZ = '+0000';
  const WATCH = 'Sample Apple Watch';
  const IPHONE = 'Sample iPhone';
  const SCALE = 'Sample Smart Scale';

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE HealthData [',
    '  <!ELEMENT HealthData (ExportDate,Me,Record*,Workout*)>',
    '  <!ATTLIST HealthData locale CDATA #REQUIRED>',
    ']>',
    '<HealthData locale="en_US">',
    ' <ExportDate value="2026-11-29 08:00:00 +0000"/>',
    ' <Me HKCharacteristicTypeIdentifierDateOfBirth="1990-05-14" HKCharacteristicTypeIdentifierBiologicalSex="HKBiologicalSexNotSet" HKCharacteristicTypeIdentifierBloodType="HKBloodTypeNotSet" HKCharacteristicTypeIdentifierFitzpatrickSkinType="HKFitzpatrickSkinTypeNotSet"/>',
  ];

  for (let offset = TOTAL_DAYS - 1; offset >= 0; offset--) {
    const day = addDaysUTC(END_DAY, -offset);
    const prevDay = addDaysUTC(day, -1);
    const [y, m, d] = day.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
    const isWeekend = dow === 0 || dow === 6;
    // Introduce one clear synthetic anomaly day 3 days before END_DAY (2026-11-25)
    const isAnomaly = offset === 3;

    // 1. Resting Heart Rate (1 reading/day)
    const rhr = isAnomaly ? 69 : Math.round((58 + (rand() - 0.5) * 3.6) * 10) / 10;
    lines.push(
      ` <Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="${WATCH}" sourceVersion="11.1" unit="count/min" creationDate="${day} 07:05:00 ${TZ}" startDate="${day} 06:50:00 ${TZ}" endDate="${day} 07:00:00 ${TZ}" value="${rhr.toFixed(1)}"/>`
    );

    // 2. Heart Rate Variability SDNN (4-5 readings/day across morning & daytime)
    const hrvCount = 4 + (offset % 2);
    const hrvCenter = isAnomaly ? 31 : 58 + (rand() - 0.5) * 8;
    const hrvHours = [1, 4, 7, 13, 20];
    for (let i = 0; i < hrvCount; i++) {
      const hrvVal = Math.max(18, hrvCenter + (rand() - 0.5) * 10);
      const hr = pad2(hrvHours[i]);
      lines.push(
        ` <Record type="HKQuantityTypeIdentifierHeartRateVariabilitySDNN" sourceName="${WATCH}" sourceVersion="11.1" unit="ms" creationDate="${day} ${hr}:12:00 ${TZ}" startDate="${day} ${hr}:10:00 ${TZ}" endDate="${day} ${hr}:11:00 ${TZ}" value="${hrvVal.toFixed(2)}"/>`
      );
    }

    // 3. Walking Heart Rate Average (1 reading/day)
    const walkHr = isAnomaly ? 105 : 93 + (rand() - 0.5) * 6;
    lines.push(
      ` <Record type="HKQuantityTypeIdentifierWalkingHeartRateAverage" sourceName="${WATCH}" sourceVersion="11.1" unit="count/min" creationDate="${day} 19:30:00 ${TZ}" startDate="${day} 08:00:00 ${TZ}" endDate="${day} 19:00:00 ${TZ}" value="${walkHr.toFixed(1)}"/>`
    );

    // 4. SleepAnalysis with stages from Watch + overlapping Unspecified & InBed segments from iPhone
    const bedStartHour = isAnomaly ? 1 : 23;
    const bedStartDay = isAnomaly ? day : prevDay;
    const bedStartMin = Math.floor(rand() * 25);
    const totalSleepMin = isAnomaly
      ? 295
      : Math.round((isWeekend ? 462 : 430) + (rand() - 0.5) * 38);
    const deep1 = Math.round(totalSleepMin * (isAnomaly ? 0.06 : 0.11));
    const deep2 = Math.round(totalSleepMin * (isAnomaly ? 0.05 : 0.07));
    const rem1 = Math.round(totalSleepMin * (isAnomaly ? 0.07 : 0.10));
    const rem2 = Math.round(totalSleepMin * (isAnomaly ? 0.08 : 0.12));
    const coreTotal = totalSleepMin - deep1 - deep2 - rem1 - rem2;
    const core1 = Math.round(coreTotal * 0.35);
    const core2 = Math.round(coreTotal * 0.35);
    const core3 = coreTotal - core1 - core2;
    const awakeGap = isAnomaly ? 18 : 8;

    const sleepSegments = [
      { stage: 'HKCategoryValueSleepAnalysisAsleepCore', dur: core1 },
      { stage: 'HKCategoryValueSleepAnalysisAsleepDeep', dur: deep1 },
      { stage: 'HKCategoryValueSleepAnalysisAsleepCore', dur: core2 },
      { stage: 'HKCategoryValueSleepAnalysisAsleepREM', dur: rem1 },
      { stage: 'HKCategoryValueSleepAnalysisAwake', dur: awakeGap }, // Ignored by parser
      { stage: 'HKCategoryValueSleepAnalysisAsleepDeep', dur: deep2 },
      { stage: 'HKCategoryValueSleepAnalysisAsleepCore', dur: core3 },
      { stage: 'HKCategoryValueSleepAnalysisAsleepREM', dur: rem2 },
    ];

    let cursorMin = 0;
    for (const seg of sleepSegments) {
      const s = addMinutesToStamp(bedStartDay, bedStartHour, bedStartMin, cursorMin);
      cursorMin += seg.dur;
      const e = addMinutesToStamp(bedStartDay, bedStartHour, bedStartMin, cursorMin);
      lines.push(
        ` <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="${WATCH}" sourceVersion="11.1" creationDate="${e}" startDate="${s}" endDate="${e}" value="${seg.stage}"/>`
      );
    }

    // Overlapping sleep segments from Sample iPhone (InBed is ignored; AsleepUnspecified overlaps Watch segments)
    const phoneInBedStart = addMinutesToStamp(bedStartDay, bedStartHour, bedStartMin, -12);
    const phoneInBedEnd = addMinutesToStamp(bedStartDay, bedStartHour, bedStartMin, cursorMin + 10);
    lines.push(
      ` <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="${IPHONE}" sourceVersion="18.1" creationDate="${phoneInBedEnd}" startDate="${phoneInBedStart}" endDate="${phoneInBedEnd}" value="HKCategoryValueSleepAnalysisInBed"/>`
    );
    const phoneOverlapStart = addMinutesToStamp(bedStartDay, bedStartHour, bedStartMin, 15);
    const phoneOverlapEnd = addMinutesToStamp(bedStartDay, bedStartHour, bedStartMin, core1 + deep1 + core2);
    lines.push(
      ` <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="${IPHONE}" sourceVersion="18.1" creationDate="${phoneOverlapEnd}" startDate="${phoneOverlapStart}" endDate="${phoneOverlapEnd}" value="HKCategoryValueSleepAnalysisAsleepUnspecified"/>`
    );

    // 5. Overlapping StepCount records from Sample Apple Watch AND Sample iPhone
    const targetWatchSteps = isAnomaly
      ? 4280
      : Math.round((isWeekend ? 10400 : 8650) + (rand() - 0.5) * 2600);
    const stepSlots = [
      { h1: '08:00:00', h2: '08:45:00', w: 0.22 },
      { h1: '12:10:00', h2: '12:50:00', w: 0.28 },
      { h1: '15:30:00', h2: '16:00:00', w: 0.18 },
      { h1: '18:15:00', h2: '19:05:00', w: 0.32 },
    ];
    let watchStepsLeft = targetWatchSteps;
    for (let i = 0; i < stepSlots.length; i++) {
      const slot = stepSlots[i];
      const wSteps = i === stepSlots.length - 1 ? watchStepsLeft : Math.round(targetWatchSteps * slot.w);
      watchStepsLeft -= wSteps;
      lines.push(
        ` <Record type="HKQuantityTypeIdentifierStepCount" sourceName="${WATCH}" sourceVersion="11.1" unit="count" creationDate="${day} ${slot.h2} ${TZ}" startDate="${day} ${slot.h1} ${TZ}" endDate="${day} ${slot.h2} ${TZ}" value="${wSteps}"/>`
      );
      // Overlapping iPhone step records during the same time windows (smaller total, would double-count if summed naively)
      const pSteps = Math.round(wSteps * (0.68 + rand() * 0.18));
      lines.push(
        ` <Record type="HKQuantityTypeIdentifierStepCount" sourceName="${IPHONE}" sourceVersion="18.1" unit="count" creationDate="${day} ${slot.h2} ${TZ}" startDate="${day} ${slot.h1} ${TZ}" endDate="${day} ${slot.h2} ${TZ}" value="${pSteps}"/>`
      );
    }

    // 6. ActiveEnergyBurned (overlapping Watch + iPhone)
    const watchKcal = Math.round(targetWatchSteps * 0.048 + 90 + rand() * 110);
    const watchKcalMorning = Math.round(watchKcal * 0.45);
    const watchKcalEvening = watchKcal - watchKcalMorning;
    lines.push(
      ` <Record type="HKQuantityTypeIdentifierActiveEnergyBurned" sourceName="${WATCH}" sourceVersion="11.1" unit="kcal" creationDate="${day} 13:00:00 ${TZ}" startDate="${day} 07:00:00 ${TZ}" endDate="${day} 13:00:00 ${TZ}" value="${watchKcalMorning}"/>`
    );
    lines.push(
      ` <Record type="HKQuantityTypeIdentifierActiveEnergyBurned" sourceName="${WATCH}" sourceVersion="11.1" unit="kcal" creationDate="${day} 21:00:00 ${TZ}" startDate="${day} 13:00:00 ${TZ}" endDate="${day} 21:00:00 ${TZ}" value="${watchKcalEvening}"/>`
    );
    const phoneKcal = Math.round(watchKcal * 0.62);
    lines.push(
      ` <Record type="HKQuantityTypeIdentifierActiveEnergyBurned" sourceName="${IPHONE}" sourceVersion="18.1" unit="kcal" creationDate="${day} 21:00:00 ${TZ}" startDate="${day} 08:00:00 ${TZ}" endDate="${day} 21:00:00 ${TZ}" value="${phoneKcal}"/>`
    );

    // 7. AppleExerciseTime
    const exMin = isAnomaly ? 12 : Math.max(15, Math.round(32 + (rand() - 0.35) * 30));
    lines.push(
      ` <Record type="HKQuantityTypeIdentifierAppleExerciseTime" sourceName="${WATCH}" sourceVersion="11.1" unit="min" creationDate="${day} 20:00:00 ${TZ}" startDate="${day} 07:00:00 ${TZ}" endDate="${day} 20:00:00 ${TZ}" value="${exMin}"/>`
    );

    // 8. OxygenSaturation (fractional, as Apple Health exports 0.97-0.99) & RespiratoryRate
    const spo2Frac = (97.5 + (rand() - 0.5) * 1.2) / 100;
    lines.push(
      ` <Record type="HKQuantityTypeIdentifierOxygenSaturation" sourceName="${WATCH}" sourceVersion="11.1" unit="%" creationDate="${day} 05:30:00 ${TZ}" startDate="${day} 05:30:00 ${TZ}" endDate="${day} 05:30:00 ${TZ}" value="${spo2Frac.toFixed(4)}"/>`
    );
    const resp = 14.1 + (rand() - 0.5) * 1.0;
    lines.push(
      ` <Record type="HKQuantityTypeIdentifierRespiratoryRate" sourceName="${WATCH}" sourceVersion="11.1" unit="count/min" creationDate="${day} 05:45:00 ${TZ}" startDate="${day} 05:40:00 ${TZ}" endDate="${day} 05:45:00 ${TZ}" value="${resp.toFixed(1)}"/>`
    );

    // 9. BodyMass every 3 days (leaves other days blank to demonstrate missing vs zero)
    if (offset % 3 === 0) {
      const kg = 71.4 - (TOTAL_DAYS - offset) * 0.006 + (rand() - 0.5) * 0.4;
      lines.push(
        ` <Record type="HKQuantityTypeIdentifierBodyMass" sourceName="${SCALE}" sourceVersion="2.0" unit="kg" creationDate="${day} 07:20:00 ${TZ}" startDate="${day} 07:20:00 ${TZ}" endDate="${day} 07:20:00 ${TZ}" value="${kg.toFixed(1)}"/>`
      );
    }

    // 10. Workouts (Mon/Wed/Fri Running, Tue/Thu Strength, Sat Cycling) + VO2Max on run days
    if (dow === 1 || dow === 3 || dow === 5) {
      const mins = 36 + Math.round(rand() * 12);
      const distKm = Number((mins / 5.65).toFixed(2));
      const wKcal = Math.round(mins * 10.1);
      const avgHr = Math.round(147 + (rand() - 0.5) * 8);
      const startStamp = `${day} 07:15:00 ${TZ}`;
      const endStamp = addMinutesToStamp(day, 7, 15, mins);
      lines.push(
        ` <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="${mins.toFixed(1)}" durationUnit="min" totalDistance="${distKm.toFixed(2)}" totalDistanceUnit="km" totalEnergyBurned="${wKcal}" totalEnergyBurnedUnit="kcal" sourceName="${WATCH}" sourceVersion="11.1" creationDate="${endStamp}" startDate="${startStamp}" endDate="${endStamp}">`
      );
      lines.push(
        `  <WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" startDate="${startStamp}" endDate="${endStamp}" average="${avgHr}" minimum="${avgHr - 19}" maximum="${avgHr + 18}" unit="count/min"/>`
      );
      lines.push(
        `  <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" startDate="${startStamp}" endDate="${endStamp}" sum="${wKcal}" unit="kcal"/>`
      );
      lines.push(
        `  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" startDate="${startStamp}" endDate="${endStamp}" sum="${distKm.toFixed(2)}" unit="km"/>`
      );
      lines.push(' </Workout>');

      const vo2 = 45.2 + (TOTAL_DAYS - offset) * 0.012 + (rand() - 0.5) * 0.4;
      lines.push(
        ` <Record type="HKQuantityTypeIdentifierVO2Max" sourceName="${WATCH}" sourceVersion="11.1" unit="mL/min·kg" creationDate="${endStamp}" startDate="${startStamp}" endDate="${endStamp}" value="${vo2.toFixed(1)}"/>`
      );
    } else if (dow === 2 || dow === 4) {
      const mins = 42 + Math.round(rand() * 10);
      const wKcal = Math.round(mins * 5.7);
      const avgHr = Math.round(118 + (rand() - 0.5) * 8);
      const startStamp = `${day} 18:15:00 ${TZ}`;
      const endStamp = addMinutesToStamp(day, 18, 15, mins);
      lines.push(
        ` <Workout workoutActivityType="HKWorkoutActivityTypeTraditionalStrengthTraining" duration="${mins.toFixed(1)}" durationUnit="min" totalEnergyBurned="${wKcal}" totalEnergyBurnedUnit="kcal" sourceName="${WATCH}" sourceVersion="11.1" creationDate="${endStamp}" startDate="${startStamp}" endDate="${endStamp}">`
      );
      lines.push(
        `  <WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" startDate="${startStamp}" endDate="${endStamp}" average="${avgHr}" minimum="${avgHr - 16}" maximum="${avgHr + 22}" unit="count/min"/>`
      );
      lines.push(
        `  <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" startDate="${startStamp}" endDate="${endStamp}" sum="${wKcal}" unit="kcal"/>`
      );
      lines.push(' </Workout>');
    } else if (dow === 6 && offset % 2 === 0) {
      const mins = 64 + Math.round(rand() * 20);
      const distKm = Number((mins * 0.35).toFixed(2));
      const wKcal = Math.round(mins * 8.3);
      const avgHr = Math.round(135 + (rand() - 0.5) * 8);
      const startStamp = `${day} 09:00:00 ${TZ}`;
      const endStamp = addMinutesToStamp(day, 9, 0, mins);
      lines.push(
        ` <Workout workoutActivityType="HKWorkoutActivityTypeCycling" duration="${mins.toFixed(1)}" durationUnit="min" totalDistance="${distKm.toFixed(2)}" totalDistanceUnit="km" totalEnergyBurned="${wKcal}" totalEnergyBurnedUnit="kcal" sourceName="${WATCH}" sourceVersion="11.1" creationDate="${endStamp}" startDate="${startStamp}" endDate="${endStamp}">`
      );
      lines.push(
        `  <WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" startDate="${startStamp}" endDate="${endStamp}" average="${avgHr}" minimum="${avgHr - 18}" maximum="${avgHr + 20}" unit="count/min"/>`
      );
      lines.push(
        `  <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" startDate="${startStamp}" endDate="${endStamp}" sum="${wKcal}" unit="kcal"/>`
      );
      lines.push(
        `  <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceCycling" startDate="${startStamp}" endDate="${endStamp}" sum="${distKm.toFixed(2)}" unit="km"/>`
      );
      lines.push(' </Workout>');
    }
  }

  lines.push('</HealthData>', '');
  return lines.join('\n');
}

function createZipWithExportXml(xmlText, outZipPath) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'healthdock-sample-'));
  try {
    const exportDir = path.join(tmpDir, 'apple_health_export');
    fs.mkdirSync(exportDir, { recursive: true });
    fs.writeFileSync(path.join(exportDir, 'export.xml'), xmlText, 'utf8');

    const tmpZip = path.join(tmpDir, 'sample-apple-health-export.zip');
    // Standard DEFLATE zip containing apple_health_export/export.xml
    execFileSync('zip', ['-q', '-X', tmpZip, 'apple_health_export/export.xml'], {
      cwd: tmpDir,
      stdio: 'inherit',
    });

    fs.mkdirSync(path.dirname(outZipPath), { recursive: true });
    fs.copyFileSync(tmpZip, outZipPath);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function loadWorkerHarness() {
  const code = fs.readFileSync(WORKER_PATH, 'utf8');
  let pendingResolve = null;
  let pendingReject = null;

  const selfObj = {
    onmessage: null,
    postMessage(msg) {
      if (msg && msg.type === 'progress') return;
      if (msg && msg.type === 'error') {
        if (pendingReject) {
          const rej = pendingReject;
          pendingResolve = null;
          pendingReject = null;
          rej(new Error(msg.message || 'Worker error'));
        }
        return;
      }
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
  vm.runInContext(code, sandbox, { filename: 'assets/health-worker.js' });

  if (typeof selfObj.onmessage !== 'function') {
    throw new Error('Failed to bind self.onmessage in health-worker.js');
  }

  return {
    send(data) {
      return new Promise((resolve, reject) => {
        pendingResolve = resolve;
        pendingReject = reject;
        Promise.resolve(selfObj.onmessage({ data })).catch((err) => {
          if (pendingReject) {
            const rej = pendingReject;
            pendingResolve = null;
            pendingReject = null;
            rej(err);
          }
        });
      });
    },
  };
}

async function main() {
  fs.mkdirSync(SAMPLES_DIR, { recursive: true });

  const xmlText = buildSyntheticExportXml();
  const zipPath = path.join(SAMPLES_DIR, 'sample-apple-health-export.zip');
  createZipWithExportXml(xmlText, zipPath);

  const zipBytes = fs.readFileSync(zipPath);
  const zipFile = new File([zipBytes], 'sample-apple-health-export.zip', {
    type: 'application/zip',
  });

  const worker = loadWorkerHarness();

  // 1. Parse through the exact browser code path (action: 'parse', default 90-day baseline window)
  const parsed = await worker.send({
    action: 'parse',
    file: zipFile,
    windowDays: 90,
    profile: '',
    lang: 'en',
  });

  const contextMdPath = path.join(SAMPLES_DIR, 'sample-context.md');
  fs.writeFileSync(contextMdPath, parsed.markdown, 'utf8');

  // 2. Request the exact three exports offered by en/tools/xml-to-csv/
  const bounds = parsed.dateBounds;
  const dailyCsv = await worker.send({
    action: 'export',
    options: { format: 'daily-csv', from: bounds.min, to: bounds.max },
  });
  fs.writeFileSync(path.join(SAMPLES_DIR, 'sample-daily-summary.csv'), dailyCsv.content, 'utf8');

  const workoutsCsv = await worker.send({
    action: 'export',
    options: { format: 'workouts-csv', from: bounds.min, to: bounds.max },
  });
  fs.writeFileSync(path.join(SAMPLES_DIR, 'sample-workouts.csv'), workoutsCsv.content, 'utf8');

  const dailyJson = await worker.send({
    action: 'export',
    options: { format: 'daily-json', from: bounds.min, to: bounds.max },
  });
  fs.writeFileSync(path.join(SAMPLES_DIR, 'sample-daily-summary.json'), dailyJson.content, 'utf8');

  console.log('Generated samples successfully:');
  console.log(`  ZIP:      ${path.relative(REPO_ROOT, zipPath)} (${zipBytes.length} bytes)`);
  console.log(`  Summary:  ${parsed.summary.recordsScanned} records, ${parsed.summary.daysCount} days (${bounds.min}..${bounds.max}), ${parsed.summary.workoutsCount} workouts`);
  console.log(`  Outputs:  sample-context.md, sample-daily-summary.csv (${dailyCsv.rowCount} rows), sample-workouts.csv (${workoutsCsv.rowCount} rows), sample-daily-summary.json (${dailyJson.rowCount} rows)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
