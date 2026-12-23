#!/usr/bin/env node
/**
 * Tests for the year share cards: card data, pure helpers, persona rules, and a drawing smoke test
 * against a stub canvas (no browser). Uses only Node built-in modules; no network.
 *
 * Usage: node tools/test-year-card.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), '..');
const require = createRequire(import.meta.url);
const { computeYearReview, buildSyntheticYear } = require(path.join(REPO_ROOT, 'assets', 'year-review-core.js'));
const YC = require(path.join(REPO_ROOT, 'assets', 'year-card-core.js'));
const TEXT = require(path.join(REPO_ROOT, 'assets', 'year-card-text.js'));
const DRAW = require(path.join(REPO_ROOT, 'assets', 'year-card-draw.js'));

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

const pad2 = (n) => String(n).padStart(2, '0');

// A minimal card for persona rules. monthAvgs: 12 entries (null = month without enough data).
function makeCard(opts) {
  const monthAvgs = opts.monthAvgs || [1000, 1010, 1020, null, null, null, null, null, null, null, null, null];
  const daily = opts.dailySteps || [];
  const dailySteps = new Array(365).fill(null);
  daily.forEach((v, i) => { dailySteps[i] = v; });
  let best = null;
  dailySteps.forEach((v, i) => { if (v !== null && (best === null || v > dailySteps[best])) best = i; });
  return {
    daysInYear: 365,
    dailySteps,
    monthly: monthAvgs.map((v) => ({ avgSteps: v, days: v === null ? 0 : 20 })),
    bestDayIndex: best,
    weekendRatio: opts.weekendRatio === undefined ? null : opts.weekendRatio,
    stepsCv: opts.stepsCv === undefined ? null : opts.stepsCv,
    workoutTypes: opts.workoutTypes || [],
    distanceKm: opts.distanceKm === undefined ? null : opts.distanceKm,
  };
}
const FLAT = [2000, 2000, 2000, 2000, 2000]; // best day = mean, no big_day
const baseStats = (extra) => Object.assign({ days: 120 }, extra || {});

test('marathons(km)', () => {
  assert.equal(YC.marathons(0), 0);
  assert.equal(YC.marathons(42.194), 0);
  assert.equal(YC.marathons(42.195), 1);
  assert.equal(YC.marathons(2595.11), 61);
  assert.equal(YC.marathons(null), 0);
  assert.equal(YC.marathons(-5), 0);
});

test('big number formatting (en / zh)', () => {
  assert.equal(YC.formatBig(3389288, 'en'), '3.39M');
  assert.equal(YC.formatBig(12345678, 'en'), '12.35M');
  assert.equal(YC.formatBig(999999, 'en'), '999,999');
  assert.equal(YC.formatBig(812345, 'en'), '812,345');
  assert.equal(YC.formatBig(4321, 'en'), '4,321');
  assert.equal(YC.formatBig(3389288, 'zh'), '339 万');
  assert.equal(YC.formatBig(12345678, 'zh'), '1235 万');
  assert.equal(YC.formatBig(812345, 'zh'), '81.2 万');
  assert.equal(YC.formatBig(10000, 'zh'), '1.0 万');
  assert.equal(YC.formatBig(999999, 'zh'), '100 万');
  assert.equal(YC.formatBig(9999, 'zh'), '9,999');
  assert.deepEqual(YC.bigNumberParts(3389288, 'zh'), { num: '339', unit: '万' });
});

test('persona candidate: workout_type', () => {
  const card = makeCard({ dailySteps: FLAT, workoutTypes: [{ typeName: 'Running', count: 20, minutes: 800 }] });
  const p = YC.computePersona(card, baseStats({ workouts_count: 24 }));
  assert.equal(p.id, 'workout_type');
  assert.equal(p.params.type, 'Running');
  // fewer than 24 workouts in the year: no workout_type title
  const q = YC.computePersona(card, baseStats({ workouts_count: 23 }));
  assert.notEqual(q.id, 'workout_type');
});

test('persona candidate: weekend', () => {
  const p = YC.computePersona(makeCard({ dailySteps: FLAT, weekendRatio: 1.5 }), baseStats());
  assert.equal(p.id, 'weekend');
});

test('persona candidate: weekday', () => {
  const p = YC.computePersona(makeCard({ dailySteps: FLAT, weekendRatio: 0.7 }), baseStats());
  assert.equal(p.id, 'weekday');
});

test('persona candidate: steady', () => {
  const p = YC.computePersona(makeCard({ dailySteps: FLAT, stepsCv: 0.1 }), baseStats());
  assert.equal(p.id, 'steady');
});

test('persona candidate: big_day', () => {
  const p = YC.computePersona(makeCard({ dailySteps: [9000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 2000, 2000] }), baseStats());
  assert.equal(p.id, 'big_day');
  assert.equal(p.params.steps, 9000);
});

test('persona candidate: month_peak, and traits', () => {
  const card = makeCard({
    dailySteps: FLAT,
    monthAvgs: [8000, 8000, 8000, 8000, 8000, 8000, 8000, 8000, 8000, 12800, 8000, 8000],
    workoutTypes: [{ typeName: 'Cycling', count: 3, minutes: 200 }],
  });
  const p = YC.computePersona(card, baseStats({ workouts_count: 6 }));
  assert.equal(p.id, 'month_peak');
  assert.deepEqual(p.params, { month: 9, pct: 60 });
  assert.deepEqual(p.traits[0], { id: 'month_peak', params: { month: 9, pct: 60 } });
  // fewer than 3 traits and >= 5 workouts: top workout type is added
  assert.deepEqual(p.traits[1], { id: 'workout_type', params: { type: 'Cycling' } });
  assert.equal(TEXT.en.persona.trait.month_peak(p.traits[0].params), 'OCT +60%');
  assert.equal(TEXT.zh.persona.trait.month_peak(p.traits[0].params), '10 月 +60%');
});

test('persona: equal scores go to the earlier candidate (workout_type before big_day)', () => {
  // workout share 18/24 = 0.75 -> 1.5; best day 9000 / mean 2000 = 4.5x -> 1.5
  const card = makeCard({
    dailySteps: [9000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 2000, 2000],
    workoutTypes: [{ typeName: 'Hiking', count: 18, minutes: 900 }],
  });
  const p = YC.computePersona(card, baseStats({ workouts_count: 24 }));
  assert.equal(p.id, 'workout_type');
  assert.equal(p.traits[1].id, 'big_day');
});

test('persona: preconditions not met -> null', () => {
  assert.equal(YC.computePersona(makeCard({ dailySteps: FLAT, weekendRatio: 1.5 }), { days: 89 }), null);
  const twoMonths = makeCard({ dailySteps: FLAT, weekendRatio: 1.5, monthAvgs: [1000, 1200, null, null, null, null, null, null, null, null, null, null] });
  assert.equal(YC.computePersona(twoMonths, baseStats()), null);
  assert.equal(YC.computePersona(null, baseStats()), null);
});

test('card data: leap year has 366 days, missing days are null, weekday by UTC date', () => {
  const days = [];
  // 2024-02-20 .. 2024-03-31 (41 days): weekend days 12000 steps, weekdays 10000
  for (let t = Date.UTC(2024, 1, 20); t <= Date.UTC(2024, 2, 31); t += 86400000) {
    const dt = new Date(t);
    const dow = dt.getUTCDay();
    const date = `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
    days.push({ date, values: { steps: dow === 0 || dow === 6 ? 12000 : 10000 }, workouts: [] });
  }
  const ratioOnly = computeYearReview({ days: days.slice(), workouts: [] }, 2024);
  assert.ok(Math.abs(ratioOnly.card.weekendRatio - 1.2) < 1e-12);
  days.push({ date: '2024-04-02', values: { steps: 0 }, workouts: [] });
  const res = computeYearReview({ days, workouts: [] }, 2024);
  const c = res.card;
  assert.equal(c.daysInYear, 366);
  assert.equal(c.dailySteps.length, 366);
  assert.equal(c.dailySteps[0], null); // Jan 1: no record
  assert.equal(c.dailySteps[59], 10000); // Feb 29, 2024 (a Thursday)
  assert.equal(c.dailySteps[60], 10000); // Mar 1 (Friday)
  assert.equal(c.dailySteps[61], 12000); // Mar 2 (Saturday)
  assert.equal(c.dailySteps[92], 0); // Apr 2 recorded as 0 stays 0
  assert.equal(c.dailySteps[91], null);
  assert.equal(c.monthly[1].days, 10);
  assert.equal(c.monthly[3].avgSteps, null); // April: 1 step day (< 5)
  assert.equal(c.distanceKm, null);
  assert.deepEqual(c.workoutTypes, []);
});

test('card data on the synthetic year', () => {
  const res = computeYearReview(buildSyntheticYear(), 2026);
  const c = res.card;
  assert.equal(c.daysInYear, 365);
  assert.equal(YC.stepDays(c), 343);
  assert.equal(c.dailySteps[364], null); // Dec 31 is after the sample ends
  assert.equal(c.bestDayIndex, 290); // 2026-10-18
  assert.equal(c.dailySteps[290], 21640);
  assert.equal(c.monthly.length, 12);
  assert.ok(c.stepsCv > 0 && c.stepsCv < 1);
  assert.ok(c.workoutTypes.length <= 4 && c.workoutTypes[0].typeName === 'Running');
  assert.ok(Math.abs(c.distanceKm - res.stats.distance_total) < 1e-9);
  assert.deepEqual(YC.dayInfo(2026, 290), { month: 9, day: 18, weekday: 0 });
});

test('same input gives deeply equal results', () => {
  const a = computeYearReview(buildSyntheticYear(), 2026);
  const b = computeYearReview(buildSyntheticYear(), 2026);
  assert.deepEqual(a.card, b.card);
  assert.deepEqual(YC.computePersona(a.card, a.stats), YC.computePersona(b.card, b.stats));
  const card = makeCard({ dailySteps: FLAT, weekendRatio: 1.3, stepsCv: 0.25 });
  assert.deepEqual(YC.computePersona(card, baseStats()), YC.computePersona(card, baseStats()));
});

test('bottom-row picks skip missing numbers', () => {
  const res = computeYearReview(buildSyntheticYear(), 2026);
  assert.deepEqual(YC.orbitStats(res.card, res.stats).map((s) => s.key), ['marathons', 'workouts', 'streak']);
  assert.deepEqual(YC.personaStats(res.card, res.stats).map((s) => s.key), ['steps', 'distance', 'workouts']);
  const noDist = Object.assign({}, res.card, { distanceKm: null });
  assert.deepEqual(YC.orbitStats(noDist, res.stats).map((s) => s.key), ['workouts', 'streak', 'days']);
  assert.equal(YC.posterBigKey(noDist), 'steps');
  assert.deepEqual(YC.posterFacts(noDist, res.stats).map((s) => s.key), ['workouts', 'streak', 'days']);
  const shortDist = Object.assign({}, res.card, { distanceKm: 30 });
  assert.deepEqual(YC.orbitStats(shortDist, res.stats).map((s) => s.key), ['distance', 'workouts', 'streak']);
  const p = YC.computePersona(res.card, res.stats);
  assert.deepEqual(YC.storyKinds(res.card, res.stats, p, true), ['cover', 'steps', 'best', 'workouts', 'persona', 'end']);
  assert.deepEqual(YC.storyKinds(res.card, { days: 343 }, null, false), ['cover', 'steps', 'best']);
});

test('every persona id and trait has en and zh copy', () => {
  for (const lang of ['en', 'zh']) {
    for (const id of ['workout_type', 'weekend', 'weekday', 'steady', 'big_day', 'month_peak']) {
      const params = { type: 'Running', month: 0, pct: 10 };
      const lines = TEXT[lang].persona.title[id](params);
      assert.equal(lines.length, 2);
      assert.ok(typeof TEXT[lang].persona.trait[id](params) === 'string');
    }
  }
  for (const s of [TEXT.en, TEXT.zh].flatMap((t) => [t.brand, t.url, t.platforms])) assert.ok(!/wrapped/.test(s.replace('GETHEALTHDOCK.COM/WRAPPED', '')));
});

/* ---------- worker flow ---------- */
async function testWorker() {
  const coreCode = fs.readFileSync(path.join(REPO_ROOT, 'assets', 'year-review-core.js'), 'utf8');
  const workerCode = fs.readFileSync(path.join(REPO_ROOT, 'assets', 'health-worker.js'), 'utf8');
  let pending = null;
  const selfObj = { onmessage: null, postMessage(msg) { if (msg && msg.type === 'progress') return; if (pending) { const r = pending; pending = null; r(msg); } } };
  const sandbox = {
    self: selfObj, console, performance, TextDecoder, DecompressionStream, Blob, File, Uint8Array, DataView, ArrayBuffer,
    Date, Math, Number, String, Boolean, Array, Object, Map, Set, RegExp, Error, JSON, parseFloat, parseInt,
  };
  sandbox.importScripts = () => vm.runInContext(coreCode, sandbox, { filename: 'assets/year-review-core.js' });
  vm.createContext(sandbox);
  vm.runInContext(workerCode, sandbox, { filename: 'assets/health-worker.js' });
  const send = (data) => new Promise((resolve, reject) => { pending = resolve; Promise.resolve(selfObj.onmessage({ data })).catch(reject); });
  await send({ action: 'sampleYear' });
  const msg = await send({ action: 'yearReview', year: 2026, lang: 'en' });
  assert.equal(msg.type, 'yearReview');
  assert.deepEqual(Object.keys(msg).sort(), ['card', 'stats', 'type', 'year', 'years']);
  assert.equal(msg.card.daysInYear, 365);
  assert.equal(msg.card.dailySteps.length, 365);
  passed++;
  console.log('PASS: worker yearReview message carries card (existing fields unchanged)');
}

/* ---------- drawing smoke test on a stub canvas ---------- */
const CJK = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/;
class StubCtx {
  constructor(canvas) {
    this.canvas = canvas;
    this.m = [1, 0, 0, 1, 0, 0];
    this.stack = [];
    this.font = '10px sans-serif';
    this.letterSpacing = '0px';
    this.globalAlpha = 1;
    this.globalCompositeOperation = 'source-over';
    this.fillStyle = '#000';
    this.strokeStyle = '#000';
    this.texts = [];
    this.problems = [];
  }
  save() { this.stack.push({ m: this.m.slice(), font: this.font, ls: this.letterSpacing, ga: this.globalAlpha, gco: this.globalCompositeOperation }); }
  restore() { const s = this.stack.pop(); if (s) { this.m = s.m; this.font = s.font; this.letterSpacing = s.ls; this.globalAlpha = s.ga; this.globalCompositeOperation = s.gco; } }
  setTransform(a, b, c, d, e, f) { this.m = [a, b, c, d, e, f]; }
  translate(x, y) { const [a, b, c, d, e, f] = this.m; this.m = [a, b, c, d, e + a * x + c * y, f + b * x + d * y]; }
  scale(sx, sy) { const [a, b, c, d, e, f] = this.m; this.m = [a * sx, b * sx, c * sy, d * sy, e, f]; }
  rotate(t) { const cs = Math.cos(t); const sn = Math.sin(t); const [a, b, c, d, e, f] = this.m; this.m = [a * cs + c * sn, b * cs + d * sn, -a * sn + c * cs, -b * sn + d * cs, e, f]; }
  measureText(t) {
    const size = parseFloat(/([\d.]+)px/.exec(this.font)[1]);
    const ls = parseFloat(this.letterSpacing) || 0;
    let w = 0;
    for (const ch of t) w += (CJK.test(ch) ? 1.0 : 0.6) * size + ls;
    return { width: w };
  }
  check(label, v) { if (/NaN|undefined|null|Infinity/.test(String(v))) this.problems.push(`${label}: ${v}`); }
  fillText(t, x, y) {
    this.check('text', t);
    this.check('fill', this.fillStyle);
    this.check('font', this.font);
    if (!Number.isFinite(x) || !Number.isFinite(y)) this.problems.push(`text position ${t} ${x},${y}`);
    const [a, b, , , e, f] = this.m;
    if (Math.abs(b) > 1e-9) return; // rotated text (stamp ring, calendar): not bounds-checked
    const w = this.measureText(t).width;
    this.texts.push({ t, left: a * x + e, right: a * (x + w) + e, y: a * y + f });
  }
  strokeText() {}
  fill() { this.check('fill', this.fillStyle); }
  stroke() { this.check('stroke', this.strokeStyle); }
  createRadialGradient() { const self = this; return { addColorStop(o, c) { self.check('stop', c); if (!(o >= 0 && o <= 1)) self.problems.push(`stop offset ${o}`); } }; }
  createPattern() { return {}; }
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; }
  putImageData() {}
  drawImage() {}
  fillRect() {} beginPath() {} closePath() {} moveTo() {} lineTo() {} arc() {} arcTo() {} bezierCurveTo() {} clip() {} setLineDash() {}
}
function stubCanvas(w, h) {
  return { width: w, height: h, _ctx: null, getContext() { if (!this._ctx) this._ctx = new StubCtx(this); return this._ctx; } };
}
DRAW.setCanvasFactory(stubCanvas);

function edgeCases() {
  const base = computeYearReview(buildSyntheticYear(), 2026);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const cases = [{ name: 'synthetic', stats: base.stats, card: base.card }];

  const ds = buildSyntheticYear();
  ds.days = ds.days.slice(0, 40);
  ds.workouts = ds.workouts.filter((w) => w.date <= ds.days[39].date);
  const short = computeYearReview(ds, 2026);
  cases.push({ name: '40 days', stats: short.stats, card: short.card });

  const bigSteps = clone(base);
  bigSteps.stats.steps_total = 12345678;
  cases.push({ name: 'steps 12,345,678', stats: bigSteps.stats, card: bigSteps.card });

  const bigDist = clone(base);
  bigDist.card.distanceKm = 12345;
  bigDist.stats.distance_total = 12345;
  cases.push({ name: 'distance 12,345 km', stats: bigDist.stats, card: bigDist.card });

  const noDist = clone(base);
  noDist.card.distanceKm = null;
  delete noDist.stats.distance_total;
  cases.push({ name: 'no distance', stats: noDist.stats, card: noDist.card });

  const noWork = clone(base);
  noWork.card.workoutTypes = [];
  for (const k of ['workouts_count', 'workouts_time', 'workouts_top', 'workout_longest', 'workout_streak']) delete noWork.stats[k];
  cases.push({ name: 'no workouts', stats: noWork.stats, card: noWork.card });

  const longTitle = clone(base);
  cases.push({ name: 'longest title', stats: longTitle.stats, card: longTitle.card, persona: { id: 'workout_type', params: { type: 'Preparation and Recovery' }, traits: [{ id: 'month_peak', params: { month: 8, pct: 137 } }, { id: 'workout_type', params: { type: 'Preparation and Recovery' } }, { id: 'weekday', params: {} }] } });
  return cases;
}

function assertDrawn(ctx, label, minTexts) {
  assert.deepEqual(ctx.problems, [], `${label}: bad values`);
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  for (const t of ctx.texts) {
    assert.ok(t.left >= -0.5 && t.right <= W + 0.5, `${label}: text "${t.t}" runs outside the card (${t.left.toFixed(1)}..${t.right.toFixed(1)} of ${W})`);
    assert.ok(t.y >= 0 && t.y <= H, `${label}: text "${t.t}" outside vertically`);
  }
  assert.ok(ctx.texts.length >= (minTexts || 6), `${label}: too little text drawn`);
}

test('christmas theme, localized names, and Dec 20-26 local seasonal default', () => {
  assert.ok(DRAW.THEME_IDS.includes('christmas'));
  assert.ok(DRAW.THEMES.christmas);
  assert.equal(TEXT.en.ui.themes.christmas, 'Christmas');
  assert.equal(TEXT.zh.ui.themes.christmas, '圣诞');
  const sw = DRAW.swatchCss('christmas');
  assert.ok(sw.length > 10 && !/NaN|undefined|null/.test(sw));

  // Before window (Dec 19) and after window (Dec 27) revert to original template defaults
  const dec19 = new Date(2026, 11, 19, 23, 59, 59);
  const dec20 = new Date(2026, 11, 20, 0, 0, 0);
  const dec23 = new Date(2026, 11, 23, 12, 0, 0);
  const dec26 = new Date(2026, 11, 26, 23, 59, 59);
  const dec27 = new Date(2026, 11, 27, 0, 0, 0);
  const jan23 = new Date(2026, 0, 23, 12, 0, 0);

  assert.equal(DRAW.isChristmasSeason(dec19), false);
  assert.equal(DRAW.isChristmasSeason(dec20), true);
  assert.equal(DRAW.isChristmasSeason(dec23), true);
  assert.equal(DRAW.isChristmasSeason(dec26), true);
  assert.equal(DRAW.isChristmasSeason(dec27), false);
  assert.equal(DRAW.isChristmasSeason(jan23), false);

  assert.equal(DRAW.defaultTheme('orbit', dec19), 'midnight');
  assert.equal(DRAW.defaultTheme('poster', dec19), 'sunset');
  assert.equal(DRAW.defaultTheme('persona', dec19), 'cobalt');

  for (const tpl of DRAW.TEMPLATE_IDS) {
    assert.equal(DRAW.defaultTheme(tpl, dec20), 'christmas');
    assert.equal(DRAW.defaultTheme(tpl, dec23), 'christmas');
    assert.equal(DRAW.defaultTheme(tpl, dec26), 'christmas');
  }

  assert.equal(DRAW.defaultTheme('orbit', dec27), 'midnight');
  assert.equal(DRAW.defaultTheme('poster', dec27), 'sunset');
  assert.equal(DRAW.defaultTheme('persona', dec27), 'cobalt');

  // Story slides keep their fixed themes
  assert.equal(DRAW.STORY_LOOK.cover.theme, 'midnight');
  assert.equal(DRAW.STORY_LOOK.steps.theme, 'sunset');
  assert.equal(DRAW.STORY_LOOK.best.theme, 'paper');
  assert.equal(DRAW.STORY_LOOK.workouts.theme, 'forest');
  assert.equal(DRAW.STORY_LOOK.persona.theme, 'cobalt');
  assert.equal(DRAW.STORY_LOOK.end.theme, 'midnight');
});

test('drawing smoke test: 3 templates x 6 themes x 2 languages x edge data, 4:5 and 9:16, thumbnails', () => {
  for (const c of edgeCases()) {
    const persona = c.persona || YC.computePersona(c.card, c.stats);
    const avail = YC.templateAvailability(c.card, persona);
    for (const template of DRAW.TEMPLATE_IDS) {
      if (avail[template]) continue;
      for (const theme of DRAW.THEME_IDS) {
        for (const lang of ['en', 'zh']) {
          for (const [w, h] of [[1080, 1350], [1080, 1920], [192, 240]]) {
            const canvas = stubCanvas(w, h);
            DRAW.draw(canvas, { template, theme, lang, unit: lang === 'en' ? 'mi' : 'km', year: 2026, stats: c.stats, card: c.card, persona, width: w, height: h, iconImage: null });
            const label = `${c.name} / ${template} / ${theme} / ${lang} / ${w}x${h}`;
            assertDrawn(canvas.getContext('2d'), label);
            const all = canvas.getContext('2d').texts.map((t) => t.t).join(' ');
            assert.ok(!/WRAPPED/i.test(all.replace(/GETHEALTHDOCK\.COM\/WRAPPED/g, '')), `${label}: card says Wrapped`);
          }
        }
      }
    }
  }
});

test('drawing smoke test: story slides, both languages, edge data', () => {
  for (const c of edgeCases()) {
    const persona = c.persona || YC.computePersona(c.card, c.stats);
    for (const lang of ['en', 'zh']) {
      const kinds = YC.storyKinds(c.card, c.stats, persona, true);
      kinds.forEach((kind, i) => {
        const canvas = stubCanvas(1080, 1920);
        DRAW.drawStory(canvas, { kind, index: i, total: kinds.length, lang, unit: 'km', year: 2026, stats: c.stats, card: c.card, persona, iconImage: null });
        assertDrawn(canvas.getContext('2d'), `${c.name} / story ${kind} / ${lang}`, 4);
      });
    }
  }
});

await testWorker();
console.log(`\nALL ${passed} TESTS PASSED`);
