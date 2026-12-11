/* HealthDock year share cards: pure helpers (no DOM, no network).
 * Input is the `card` field from computeYearReview() plus its `stats`.
 * Browser: exposes window.YearCardCore. Node: module.exports.
 */

'use strict';

(function (root) {
  const MARATHON_KM = 42.195;
  const KM_TO_MI = 0.621371;

  function marathons(km) {
    if (typeof km !== 'number' || !Number.isFinite(km) || km <= 0) return 0;
    const n = Math.floor(km / MARATHON_KM);
    return n < 1 ? 0 : n;
  }

  // 1234567 -> "1,234,567" (fixed separators, independent of the runtime locale)
  function groupDigits(n) {
    const v = Math.round(Math.abs(n));
    const s = String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return n < 0 && v !== 0 ? `-${s}` : s;
  }

  // Large numbers split into the digits and a short unit, so cards can draw the unit smaller.
  function bigNumberParts(n, lang) {
    const v = Math.round(Number(n) || 0);
    if (lang === 'zh') {
      if (v >= 1000000) return { num: String(Math.round(v / 10000)), unit: '万' };
      if (v >= 10000) {
        const tenths = Math.round(v / 1000) / 10;
        if (tenths >= 100) return { num: '100', unit: '万' };
        return { num: tenths.toFixed(1), unit: '万' };
      }
      return { num: groupDigits(v), unit: '' };
    }
    if (v >= 1000000) return { num: (v / 1000000).toFixed(2), unit: 'M' };
    return { num: groupDigits(v), unit: '' };
  }

  function formatBig(n, lang) {
    const p = bigNumberParts(n, lang);
    if (!p.unit) return p.num;
    return lang === 'zh' ? `${p.num} ${p.unit}` : `${p.num}${p.unit}`;
  }

  function distanceIn(km, unit) {
    if (typeof km !== 'number' || !Number.isFinite(km)) return null;
    return unit === 'mi' ? km * KM_TO_MI : km;
  }

  function stepDays(card) {
    if (!card || !Array.isArray(card.dailySteps)) return 0;
    let n = 0;
    for (let i = 0; i < card.dailySteps.length; i++) if (card.dailySteps[i] !== null) n += 1;
    return n;
  }

  function hasStepData(card) {
    return stepDays(card) >= 30;
  }

  function meanSteps(card) {
    if (!card || !Array.isArray(card.dailySteps)) return null;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < card.dailySteps.length; i++) {
      const v = card.dailySteps[i];
      if (v !== null) {
        sum += v;
        n += 1;
      }
    }
    return n ? sum / n : null;
  }

  function monthExtremes(card) {
    let best = null;
    let worst = null;
    let count = 0;
    const monthly = card && Array.isArray(card.monthly) ? card.monthly : [];
    for (let m = 0; m < monthly.length; m++) {
      const v = monthly[m] && monthly[m].avgSteps;
      if (v === null || v === undefined) continue;
      count += 1;
      if (best === null || v > monthly[best].avgSteps) best = m;
      if (worst === null || v < monthly[worst].avgSteps) worst = m;
    }
    return { best, worst, count };
  }

  function bestMonthIndex(card) {
    return monthExtremes(card).best;
  }

  // Month start offsets (day index of the 1st) for a 365/366-day year.
  function monthStarts(daysInYear) {
    const len = [31, daysInYear === 366 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const out = [];
    let acc = 0;
    for (let m = 0; m < 12; m++) {
      out.push(acc);
      acc += len[m];
    }
    return out;
  }

  // Calendar facts for day `index` of `year`, by the date itself (UTC).
  function dayInfo(year, index) {
    const dt = new Date(Date.UTC(year, 0, 1 + index));
    return { month: dt.getUTCMonth(), day: dt.getUTCDate(), weekday: dt.getUTCDay() };
  }

  function workoutsCount(stats) {
    return stats && Number.isFinite(stats.workouts_count) ? stats.workouts_count : 0;
  }

  /* Persona: a title from step / workout patterns only. Same input -> same output. */
  const PERSONA_ORDER = ['workout_type', 'weekend', 'weekday', 'steady', 'big_day', 'month_peak'];

  function computePersona(card, stats) {
    if (!card || !stats || !(stats.days >= 90)) return null;
    const ext = monthExtremes(card);
    if (ext.count < 3) return null;

    const candidates = [];
    const totalWorkouts = workoutsCount(stats);
    const topType = Array.isArray(card.workoutTypes) && card.workoutTypes.length ? card.workoutTypes[0] : null;

    if (topType && totalWorkouts >= 24) {
      const share = topType.count / totalWorkouts;
      if (share >= 0.5) {
        candidates.push({ id: 'workout_type', score: share / 0.5, params: { type: topType.typeName, share } });
      }
    }

    const ratio = card.weekendRatio;
    if (typeof ratio === 'number' && Number.isFinite(ratio)) {
      if (ratio >= 1.2) candidates.push({ id: 'weekend', score: (ratio - 1) / 0.2, params: { ratio } });
      if (ratio <= 0.85) candidates.push({ id: 'weekday', score: (1 - ratio) / 0.15, params: { ratio } });
    }

    const cv = card.stepsCv;
    if (typeof cv === 'number' && Number.isFinite(cv) && cv <= 0.3) {
      candidates.push({ id: 'steady', score: 1 + (0.3 - cv) / 0.1, params: { cv } });
    }

    const mean = meanSteps(card);
    if (card.bestDayIndex !== null && card.bestDayIndex !== undefined && mean > 0) {
      const best = card.dailySteps[card.bestDayIndex];
      const multiple = best / mean;
      if (multiple >= 3) {
        candidates.push({ id: 'big_day', score: multiple / 3, params: { steps: best, index: card.bestDayIndex, multiple } });
      }
    }

    const maxAvg = card.monthly[ext.best].avgSteps;
    const minAvg = card.monthly[ext.worst].avgSteps;
    const pct = minAvg > 0 ? Math.round(((maxAvg - minAvg) / minAvg) * 100) : 0;
    const monthPeak = { id: 'month_peak', score: (pct / 100) / 0.3, params: { month: ext.best, pct } };
    candidates.push(monthPeak);

    // Highest score wins; ties go to the earlier entry in PERSONA_ORDER.
    const ranked = candidates
      .slice()
      .sort((a, b) => (b.score - a.score) || (PERSONA_ORDER.indexOf(a.id) - PERSONA_ORDER.indexOf(b.id)));
    const main = ranked[0];

    const traits = [{ id: 'month_peak', params: { month: ext.best, pct } }];
    for (let i = 0; i < ranked.length && traits.length < 3; i++) {
      const c = ranked[i];
      if (c === main || c.id === 'month_peak') continue;
      traits.push({ id: c.id, params: c.params });
    }
    if (traits.length < 3 && totalWorkouts >= 5 && topType && !traits.some((t) => t.id === 'workout_type')) {
      traits.push({ id: 'workout_type', params: { type: topType.typeName } });
    }

    return { id: main.id, params: main.params, traits };
  }

  /* Which numbers go in the bottom rows, in priority order, skipping missing ones. */
  function statValue(key, card, stats) {
    switch (key) {
      case 'marathons': {
        const n = card ? marathons(card.distanceKm) : 0;
        return n >= 1 ? n : null;
      }
      case 'distance':
        return card && typeof card.distanceKm === 'number' ? card.distanceKm : null;
      case 'steps':
        return stats && Number.isFinite(stats.steps_total) ? stats.steps_total : null;
      case 'workouts':
        return stats && Number.isFinite(stats.workouts_count) ? stats.workouts_count : null;
      case 'streak':
        return stats && Number.isFinite(stats.workout_streak) ? stats.workout_streak : null;
      case 'days':
        return stats && Number.isFinite(stats.days) && stats.days > 0 ? stats.days : null;
      default:
        return null;
    }
  }

  function pickStats(keys, card, stats, limit) {
    const out = [];
    for (let i = 0; i < keys.length && out.length < limit; i++) {
      const value = statValue(keys[i], card, stats);
      if (value !== null) out.push({ key: keys[i], value });
    }
    return out;
  }

  // Orbit: marathons, workouts, streak; distance only stands in when marathons can't be shown.
  function orbitStats(card, stats) {
    const keys = statValue('marathons', card, stats) !== null
      ? ['marathons', 'workouts', 'streak', 'days']
      : ['distance', 'workouts', 'streak', 'days'];
    return pickStats(keys, card, stats, 3);
  }

  function posterBigKey(card) {
    return card && typeof card.distanceKm === 'number' ? 'distance' : 'steps';
  }

  // Poster: the big number is distance (or steps without distance); the fact row skips it.
  function posterFacts(card, stats) {
    const big = posterBigKey(card);
    const keys = ['steps', 'workouts', 'streak', 'days'].filter((k) => k !== big);
    return pickStats(keys, card, stats, 3);
  }

  function personaStats(card, stats) {
    return pickStats(['steps', 'distance', 'workouts', 'days'], card, stats, 3);
  }

  // null = available; otherwise a reason id for the UI.
  function templateAvailability(card, persona) {
    const steps = hasStepData(card);
    return {
      orbit: steps ? null : 'no_steps',
      poster: steps ? null : 'no_steps',
      persona: !steps ? 'no_steps' : (persona ? null : 'no_persona'),
      classic: null,
    };
  }

  // Vertical story set: which slides, in order.
  function storyKinds(card, stats, persona, includeEnd) {
    if (!hasStepData(card)) return includeEnd ? ['end'] : [];
    const kinds = ['cover', 'steps', 'best'];
    if (workoutsCount(stats) >= 5) kinds.push('workouts');
    if (persona) kinds.push('persona');
    if (includeEnd) kinds.push('end');
    return kinds;
  }

  const api = {
    MARATHON_KM,
    marathons,
    groupDigits,
    bigNumberParts,
    formatBig,
    distanceIn,
    stepDays,
    hasStepData,
    meanSteps,
    bestMonthIndex,
    monthStarts,
    dayInfo,
    computePersona,
    orbitStats,
    posterBigKey,
    posterFacts,
    personaStats,
    templateAvailability,
    storyKinds,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.YearCardCore = api;
  }
})(typeof self !== 'undefined' ? self : this);
