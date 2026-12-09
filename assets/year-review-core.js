/* HealthDock Year in Review pure statistics & synthetic 2026 dataset generator.
 * Pure JS, zero network calls, zero DOM/Worker-global dependencies.
 * Loaded by assets/health-worker.js via importScripts and directly testable in Node.
 */

'use strict';

function ymdToUtcDay(ymd) {
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

function isValidYmd(str) {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

function hasAnyDayData(day) {
  if (!day || !isValidYmd(day.date)) return false;
  if (Array.isArray(day.workouts) && day.workouts.length > 0) return true;
  if (day.values && typeof day.values === 'object') {
    const keys = Object.keys(day.values);
    for (let i = 0; i < keys.length; i++) {
      const v = day.values[keys[i]];
      if (v !== undefined && v !== null && Number.isFinite(v)) return true;
    }
  }
  return false;
}

function collectDatasetWorkouts(dataset) {
  if (Array.isArray(dataset.workouts) && dataset.workouts.length > 0) {
    return dataset.workouts;
  }
  const out = [];
  const days = Array.isArray(dataset.days) ? dataset.days : [];
  for (let i = 0; i < days.length; i++) {
    const dw = days[i] && days[i].workouts;
    if (Array.isArray(dw)) {
      for (let j = 0; j < dw.length; j++) out.push(dw[j]);
    }
  }
  return out;
}

function computeYearReview(dataset, year) {
  const days = dataset && Array.isArray(dataset.days) ? dataset.days : [];
  const allWorkouts = dataset ? collectDatasetWorkouts(dataset) : [];

  // Count unique days with data per calendar year
  const datesByYear = new Map();
  function markDate(ymd) {
    if (!isValidYmd(ymd)) return;
    const y = Number(ymd.slice(0, 4));
    let set = datesByYear.get(y);
    if (!set) {
      set = new Set();
      datesByYear.set(y, set);
    }
    set.add(ymd);
  }

  for (let i = 0; i < days.length; i++) {
    if (hasAnyDayData(days[i])) markDate(days[i].date);
  }
  for (let i = 0; i < allWorkouts.length; i++) {
    const w = allWorkouts[i];
    if (w && isValidYmd(w.date)) markDate(w.date);
  }

  const years = Array.from(datesByYear.entries())
    .map(([y, set]) => ({ year: y, days: set.size }))
    .sort((a, b) => b.year - a.year);

  let targetYear = Number(year);
  if (!Number.isInteger(targetYear)) {
    targetYear = years.length ? years[0].year : new Date().getFullYear();
  }
  const yearStr = String(targetYear);

  const yearDatesSet = datesByYear.get(targetYear);
  const stats = {
    days: yearDatesSet ? yearDatesSet.size : 0,
  };

  let stepsSum = 0;
  let stepsCount = 0;
  let stepsBest = null; // { date, value }
  const stepsByMonth = Array.from({ length: 12 }, () => ({ sum: 0, days: 0 }));

  let distSum = 0;
  let distCount = 0;

  let energySum = 0;
  let energyCount = 0;

  let sleepSum = 0;
  let sleepNights = 0;

  let rhrQ1Sum = 0;
  let rhrQ1Days = 0;
  let rhrQ4Sum = 0;
  let rhrQ4Days = 0;

  let hrvQ1Sum = 0;
  let hrvQ1Days = 0;
  let hrvQ4Sum = 0;
  let hrvQ4Days = 0;

  for (let i = 0; i < days.length; i++) {
    const d = days[i];
    if (!d || !isValidYmd(d.date) || d.date.slice(0, 4) !== yearStr) continue;
    const v = d.values || {};
    const month = Number(d.date.slice(5, 7)); // 1..12

    if (v.steps !== undefined && v.steps !== null && Number.isFinite(v.steps)) {
      stepsSum += v.steps;
      stepsCount += 1;
      if (!stepsBest || v.steps > stepsBest.value) {
        stepsBest = { date: d.date, value: Math.round(v.steps) };
      }
      if (month >= 1 && month <= 12) {
        stepsByMonth[month - 1].sum += v.steps;
        stepsByMonth[month - 1].days += 1;
      }
    }

    if (v.distance_km !== undefined && v.distance_km !== null && Number.isFinite(v.distance_km)) {
      distSum += v.distance_km;
      distCount += 1;
    }

    if (v.active_kcal !== undefined && v.active_kcal !== null && Number.isFinite(v.active_kcal)) {
      energySum += v.active_kcal;
      energyCount += 1;
    }

    if (v.sleep_min !== undefined && v.sleep_min !== null && Number.isFinite(v.sleep_min) && v.sleep_min > 0) {
      sleepSum += v.sleep_min;
      sleepNights += 1;
    }

    if (v.resting_hr_avg !== undefined && v.resting_hr_avg !== null && Number.isFinite(v.resting_hr_avg)) {
      if (month >= 1 && month <= 3) {
        rhrQ1Sum += v.resting_hr_avg;
        rhrQ1Days += 1;
      } else if (month >= 10 && month <= 12) {
        rhrQ4Sum += v.resting_hr_avg;
        rhrQ4Days += 1;
      }
    }

    if (v.hrv_sdnn_ms !== undefined && v.hrv_sdnn_ms !== null && Number.isFinite(v.hrv_sdnn_ms)) {
      if (month >= 1 && month <= 3) {
        hrvQ1Sum += v.hrv_sdnn_ms;
        hrvQ1Days += 1;
      } else if (month >= 10 && month <= 12) {
        hrvQ4Sum += v.hrv_sdnn_ms;
        hrvQ4Days += 1;
      }
    }
  }

  if (stepsCount >= 30) {
    stats.steps_total = Math.round(stepsSum);
    stats.steps_avg = stepsSum / stepsCount;
    stats.steps_best = stepsBest;
  }

  const qualifyingMonths = [];
  for (let m = 0; m < 12; m++) {
    if (stepsByMonth[m].days >= 15) {
      qualifyingMonths.push({
        month: m + 1,
        avgSteps: stepsByMonth[m].sum / stepsByMonth[m].days,
        days: stepsByMonth[m].days,
      });
    }
  }
  if (qualifyingMonths.length >= 6) {
    let bestMonth = qualifyingMonths[0];
    for (let i = 1; i < qualifyingMonths.length; i++) {
      if (qualifyingMonths[i].avgSteps > bestMonth.avgSteps) {
        bestMonth = qualifyingMonths[i];
      }
    }
    stats.active_month = bestMonth;
  }

  if (distCount >= 30) {
    stats.distance_total = distSum;
  }

  if (energyCount >= 30) {
    stats.energy_total = energySum;
  }

  if (sleepNights >= 30) {
    stats.sleep_avg = {
      minutes: sleepSum / sleepNights,
      nights: sleepNights,
    };
  }

  if (rhrQ1Days >= 20 && rhrQ4Days >= 20) {
    stats.rhr_q1_q4 = {
      q1: rhrQ1Sum / rhrQ1Days,
      q4: rhrQ4Sum / rhrQ4Days,
      q1Days: rhrQ1Days,
      q4Days: rhrQ4Days,
    };
  }

  if (hrvQ1Days >= 20 && hrvQ4Days >= 20) {
    stats.hrv_q1_q4 = {
      q1: hrvQ1Sum / hrvQ1Days,
      q4: hrvQ4Sum / hrvQ4Days,
      q1Days: hrvQ1Days,
      q4Days: hrvQ4Days,
    };
  }

  // Workouts for target year
  const yearWorkouts = [];
  for (let i = 0; i < allWorkouts.length; i++) {
    const w = allWorkouts[i];
    if (w && isValidYmd(w.date) && w.date.slice(0, 4) === yearStr) {
      yearWorkouts.push(w);
    }
  }

  if (yearWorkouts.length >= 5) {
    stats.workouts_count = yearWorkouts.length;

    let totalMinutes = 0;
    let longest = null;
    const byType = new Map();
    const workoutDateSet = new Set();

    for (let i = 0; i < yearWorkouts.length; i++) {
      const w = yearWorkouts[i];
      const mins = Number.isFinite(w.minutes) && w.minutes > 0 ? w.minutes : 0;
      const typeName = w.typeName || 'Other';
      totalMinutes += mins;
      workoutDateSet.add(w.date);

      let rec = byType.get(typeName);
      if (!rec) {
        rec = { typeName, count: 0, minutes: 0 };
        byType.set(typeName, rec);
      }
      rec.count += 1;
      rec.minutes += mins;

      if (!longest || mins > longest.minutes) {
        longest = { minutes: mins, typeName, date: w.date };
      }
    }

    stats.workouts_time = totalMinutes;

    const rankedTypes = Array.from(byType.values()).sort((a, b) =>
      (b.count - a.count) || (b.minutes - a.minutes) || a.typeName.localeCompare(b.typeName)
    );
    stats.workouts_top = {
      typeName: rankedTypes[0].typeName,
      count: rankedTypes[0].count,
    };
    stats.workout_longest = longest;

    const sortedWorkoutDays = Array.from(workoutDateSet).sort();
    let maxStreak = 0;
    let curStreak = 0;
    let prevDayNum = null;
    for (let i = 0; i < sortedWorkoutDays.length; i++) {
      const dayNum = ymdToUtcDay(sortedWorkoutDays[i]);
      if (prevDayNum !== null && dayNum === prevDayNum + 1) {
        curStreak += 1;
      } else {
        curStreak = 1;
      }
      if (curStreak > maxStreak) maxStreak = curStreak;
      prevDayNum = dayNum;
    }
    stats.workout_streak = maxStreak;
  }

  return {
    year: targetYear,
    years,
    stats,
  };
}

/* Deterministic synthetic 2026 dataset (2026-01-01 .. 2026-12-09) for Year in Review demo */
function buildSyntheticYear() {
  let seed = 20261209;
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  const startUtc = Date.UTC(2026, 0, 1);
  const endUtc = Date.UTC(2026, 11, 9); // 2026-12-09 inclusive (343 days)
  const days = [];
  const workouts = [];

  // Seasonal daily step baseline by month (0=Jan .. 11=Dec)
  const monthStepBase = [7900, 8200, 8800, 9400, 10200, 9800, 9300, 9100, 9900, 11100, 9200, 8600];

  for (let ms = startUtc, idx = 0; ms <= endUtc; ms += 86400000, idx++) {
    const dt = new Date(ms);
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth(); // 0..11
    const d = dt.getUTCDate();
    const dow = dt.getUTCDay(); // 0=Sun..6=Sat
    const date = `${y}-${pad2(m + 1)}-${pad2(d)}`;
    const isWeekend = dow === 0 || dow === 6;

    const progress = idx / 342; // 0..1 across 2026
    const isPeakDay = date === '2026-10-18';
    const isStreakWindow = date >= '2026-10-10' && date <= '2026-10-18'; // 9-day streak

    const steps = isPeakDay
      ? 21640
      : Math.round(monthStepBase[m] + (isWeekend ? 1650 : 0) + (rand() - 0.5) * 3000);
    const distanceKm = Number((steps * (0.00074 + rand() * 0.00005)).toFixed(2));
    const activeKcal = Math.round(steps * 0.048 + 115 + rand() * 120);
    const sleepMin = Math.round((isWeekend ? 462 : 428) + (rand() - 0.5) * 44);
    const deepMin = Math.round(sleepMin * (0.17 + (rand() - 0.5) * 0.03));
    const remMin = Math.round(sleepMin * (0.21 + (rand() - 0.5) * 0.03));
    const rhr = Number((60.8 - progress * 3.6 + (rand() - 0.5) * 3.0).toFixed(1));
    const hrv = Number((51.5 + progress * 7.2 + (rand() - 0.5) * 9.0).toFixed(1));

    const dayWorkouts = [];
    let workoutSpec = null;
    const rWorkout = rand();

    if (isStreakWindow) {
      if (date === '2026-10-18') {
        workoutSpec = { typeName: 'Running', mins: 78, startTime: '07:30:00', hr: 151, dist: 13.8, kcal: 790 };
      } else if (dow === 6) {
        workoutSpec = { typeName: 'Cycling', mins: 94, startTime: '08:40:00', hr: 136, dist: 33.4, kcal: 780 };
      } else if (dow === 2 || dow === 4) {
        workoutSpec = { typeName: 'Traditional Strength Training', mins: 45, startTime: '18:15:00', hr: 118, dist: null, kcal: 265 };
      } else if (dow === 0) {
        workoutSpec = { typeName: 'Yoga', mins: 35, startTime: '09:10:00', hr: 96, dist: null, kcal: 120 };
      } else {
        workoutSpec = { typeName: 'Running', mins: 42, startTime: '07:20:00', hr: 147, dist: 7.4, kcal: 425 };
      }
    } else if (dow === 1 || dow === 4) {
      if (rWorkout < 0.56) {
        const mins = 34 + Math.round(rand() * 18);
        workoutSpec = {
          typeName: 'Running',
          mins,
          startTime: '07:15:00',
          hr: Math.round(146 + (rand() - 0.5) * 8),
          dist: Number((mins / 5.7).toFixed(2)),
          kcal: Math.round(mins * 10.1),
        };
      }
    } else if (dow === 3) {
      if (rWorkout < 0.56) {
        const mins = 40 + Math.round(rand() * 14);
        workoutSpec = {
          typeName: 'Traditional Strength Training',
          mins,
          startTime: '18:20:00',
          hr: Math.round(118 + (rand() - 0.5) * 8),
          dist: null,
          kcal: Math.round(mins * 5.8),
        };
      }
    } else if (dow === 6) {
      if (rWorkout < 0.44) {
        const mins = 56 + Math.round(rand() * 26);
        workoutSpec = {
          typeName: 'Cycling',
          mins,
          startTime: '09:00:00',
          hr: Math.round(134 + (rand() - 0.5) * 10),
          dist: Number((mins * 0.35).toFixed(2)),
          kcal: Math.round(mins * 8.3),
        };
      }
    } else if (dow === 0) {
      if (rWorkout < 0.28) {
        const mins = 30 + Math.round(rand() * 15);
        workoutSpec = {
          typeName: 'Yoga',
          mins,
          startTime: '09:30:00',
          hr: Math.round(95 + (rand() - 0.5) * 8),
          dist: null,
          kcal: Math.round(mins * 3.4),
        };
      }
    }

    if (workoutSpec) {
      const w = {
        date,
        start: `${date} ${workoutSpec.startTime}`,
        typeName: workoutSpec.typeName,
        minutes: workoutSpec.mins,
        activeKcal: workoutSpec.kcal,
        hrAvg: workoutSpec.hr,
        distanceKm: workoutSpec.dist,
        source: 'Sample Watch',
      };
      dayWorkouts.push(w);
      workouts.push(w);
    }

    const values = {
      steps,
      distance_km: distanceKm,
      active_kcal: activeKcal,
      resting_hr_avg: rhr,
      hrv_sdnn_ms: hrv,
    };
    if (idx % 29 !== 7) {
      values.sleep_min = sleepMin;
      values.deep_min = deepMin;
      values.rem_min = remMin;
    }

    days.push({ date, values, workouts: dayWorkouts });
  }

  return {
    now: new Date(endUtc),
    days,
    workouts: workouts.sort((a, b) => (a.start < b.start ? 1 : -1)),
    ignoredSleep: {},
    recordsScanned: 248600,
    bytesTotal: 62 * 1024 * 1024,
    sourceLabel: 'sample-2026-export.zip (synthetic demo)',
    dateBounds: {
      min: days[0].date,
      max: days[days.length - 1].date,
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { computeYearReview, buildSyntheticYear };
}
