#!/usr/bin/env node
/**
 * Unit tests for HealthDock anonymous funnel counter (assets/funnel-count.js).
 * Uses only Node built-in test, vm, assert, fs, path, url. Zero network requests.
 *
 * Usage: node tools/test-funnel-count.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const FUNNEL_CODE = fs.readFileSync(path.join(REPO_ROOT, 'assets', 'funnel-count.js'), 'utf8');

const PAGE_FILES = {
  homeEn: fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8'),
  homeZh: fs.readFileSync(path.join(REPO_ROOT, 'zh', 'index.html'), 'utf8'),
  yearEn: fs.readFileSync(path.join(REPO_ROOT, 'en', 'tools', 'apple-health-year-in-review', 'index.html'), 'utf8'),
  yearZh: fs.readFileSync(path.join(REPO_ROOT, 'zh', 'year-in-review', 'index.html'), 'utf8'),
};

const EXPECTED_FETCH_INIT = {
  method: 'GET',
  credentials: 'omit',
  referrerPolicy: 'no-referrer',
  cache: 'no-store',
  keepalive: true,
  mode: 'same-origin',
  redirect: 'error',
};

const VALID_STATIC_PATHS = new Set([
  '/counts/v1/view-home.txt',
  '/counts/v1/view-year.txt',
  '/counts/v1/home-ready.txt',
  '/counts/v1/card-demo.txt',
  '/counts/v1/card-ready.txt',
  '/counts/v1/save-demo.txt',
  '/counts/v1/save-card.txt',
  '/counts/v1/preview.txt',
  '/counts/v1/checkout.txt',
  '/counts/v1/app.txt',
]);

function splitClasses(cls) {
  return String(cls || '').trim().split(/\s+/).filter(Boolean);
}

class MiniElement {
  constructor(tagName, ownerObserverNotify) {
    this.tagName = String(tagName || 'DIV').toUpperCase();
    this.parentNode = null;
    this.childNodes = [];
    this.attributes = Object.create(null);
    this.listeners = Object.create(null);
    this.disabled = false;
    this._notify = ownerObserverNotify;
    this.classList = {
      contains: (c) => splitClasses(this.className).includes(c),
      add: (...cs) => {
        const set = new Set(splitClasses(this.className));
        cs.forEach((c) => set.add(c));
        this.className = Array.from(set).join(' ');
      },
      remove: (...cs) => {
        const next = splitClasses(this.className).filter((c) => !cs.includes(c));
        this.className = next.join(' ');
      },
      toggle: (c, force) => {
        const has = this.classList.contains(c);
        const on = force === undefined ? !has : Boolean(force);
        if (on) this.classList.add(c);
        else this.classList.remove(c);
        return on;
      },
    };
  }

  get id() {
    return this.attributes.id || '';
  }
  set id(v) {
    if (v === '' || v === null || v === undefined) delete this.attributes.id;
    else this.attributes.id = String(v);
  }

  get className() {
    return this.attributes.class || '';
  }
  set className(v) {
    this.setAttribute('class', String(v || ''));
  }

  get hidden() {
    return Object.prototype.hasOwnProperty.call(this.attributes, 'hidden');
  }
  set hidden(v) {
    if (v) this.setAttribute('hidden', '');
    else this.removeAttribute('hidden');
  }

  get href() {
    return this.attributes.href || '';
  }
  set href(v) {
    if (v === null || v === undefined) this.removeAttribute('href');
    else this.setAttribute('href', String(v));
  }

  get hostname() {
    if (!this.hasAttribute('href')) return '';
    try {
      return new URL(this.attributes.href, 'https://gethealthdock.com').hostname;
    } catch {
      return '';
    }
  }

  setAttribute(name, value) {
    const k = String(name).toLowerCase();
    this.attributes[k] = String(value);
    if (this._notify) this._notify(this, 'attributes', k);
  }

  getAttribute(name) {
    const k = String(name).toLowerCase();
    return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null;
  }

  removeAttribute(name) {
    const k = String(name).toLowerCase();
    if (Object.prototype.hasOwnProperty.call(this.attributes, k)) {
      delete this.attributes[k];
      if (this._notify) this._notify(this, 'attributes', k);
    }
  }

  hasAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, String(name).toLowerCase());
  }

  appendChild(child) {
    if (child.parentNode) {
      const idx = child.parentNode.childNodes.indexOf(child);
      if (idx !== -1) child.parentNode.childNodes.splice(idx, 1);
    }
    child.parentNode = this;
    this.childNodes.push(child);
    if (this._notify) this._notify(this, 'childList', null);
    return child;
  }

  remove() {
    if (!this.parentNode) return;
    const parent = this.parentNode;
    const idx = parent.childNodes.indexOf(this);
    if (idx !== -1) parent.childNodes.splice(idx, 1);
    this.parentNode = null;
    if (this._notify) this._notify(parent, 'childList', null);
  }

  matches(selector) {
    return String(selector)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .some((sel) => matchCompoundChain(this, sel));
  }

  closest(selector) {
    let cur = this;
    while (cur) {
      if (cur.matches(selector)) return cur;
      cur = cur.parentNode;
    }
    return null;
  }

  querySelectorAll(selector) {
    const out = [];
    const walk = (node) => {
      for (const child of node.childNodes) {
        if (child.matches(selector)) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

function matchSingleCompound(el, compound) {
  let rest = compound;
  const attrRe = /\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]/g;
  let m;
  while ((m = attrRe.exec(compound)) !== null) {
    const attr = m[1].toLowerCase();
    const expected = m[2];
    if (!el.hasAttribute(attr)) return false;
    if (expected !== undefined && el.getAttribute(attr) !== expected) return false;
  }
  rest = rest.replace(attrRe, '');

  const idMatch = rest.match(/#([a-zA-Z0-9_-]+)/);
  if (idMatch && el.id !== idMatch[1]) return false;
  rest = rest.replace(/#[a-zA-Z0-9_-]+/g, '');

  const classes = rest.match(/\.[a-zA-Z0-9_-]+/g) || [];
  for (const cls of classes) {
    if (!el.classList.contains(cls.slice(1))) return false;
  }
  rest = rest.replace(/\.[a-zA-Z0-9_-]+/g, '').trim();

  if (rest && rest !== '*' && el.tagName !== rest.toUpperCase()) return false;
  return true;
}

function matchCompoundChain(el, selector) {
  const parts = selector.trim().split(/\s+/);
  if (!matchSingleCompound(el, parts[parts.length - 1])) return false;
  let cur = el.parentNode;
  for (let i = parts.length - 2; i >= 0; i--) {
    while (cur && !matchSingleCompound(cur, parts[i])) {
      cur = cur.parentNode;
    }
    if (!cur) return false;
    cur = cur.parentNode;
  }
  return true;
}

function isDescendantOrSelf(node, root) {
  let cur = node;
  while (cur) {
    if (cur === root) return true;
    cur = cur.parentNode;
  }
  return false;
}

function assertStrictFunnelCall(call, forbiddenSubstrings = []) {
  assert.equal(typeof call.url, 'string');
  assert.ok(VALID_STATIC_PATHS.has(call.url), `Unexpected funnel path: ${call.url}`);
  assert.equal(call.url.includes('?'), false, 'URL must never include query string');
  assert.equal(call.url.includes('#'), false, 'URL must never include hash');
  assert.equal(/^\/counts\/v1\/[a-z-]+\.txt$/.test(call.url), true);

  assert.deepEqual(call.init, EXPECTED_FETCH_INIT);
  assert.equal('body' in call.init, false, 'GET request must have no body');
  assert.equal('headers' in call.init, false, 'GET request must have no custom headers');

  const raw = JSON.stringify(call);
  for (const secret of forbiddenSubstrings) {
    assert.equal(raw.includes(secret), false, `Sensitive token leaked: ${secret}`);
  }
}

function createFunnelEnv(opts = {}) {
  const observers = [];
  const notifyMutation = (target, type, attributeName) => {
    for (const obs of observers) {
      if (!obs.target) continue;
      const onTarget = target === obs.target;
      const inSubtree = Boolean(obs.options.subtree) && isDescendantOrSelf(target, obs.target);
      if (!onTarget && !inSubtree) continue;
      if (type === 'childList' && !obs.options.childList) continue;
      if (type === 'attributes') {
        if (!obs.options.attributes) continue;
        if (Array.isArray(obs.options.attributeFilter) && !obs.options.attributeFilter.includes(attributeName)) {
          continue;
        }
      }
      obs.callback([{ type, target, attributeName }]);
    }
  };

  class FakeMutationObserver {
    constructor(callback) {
      this.callback = callback;
      this.target = null;
      this.options = {};
    }
    observe(target, options = {}) {
      this.target = target;
      this.options = options;
      observers.push(this);
    }
    disconnect() {
      this.target = null;
    }
  }

  const root = new MiniElement('html', notifyMutation);
  root.setAttribute('lang', opts.lang || 'en');
  const body = new MiniElement('body', notifyMutation);
  root.appendChild(body);

  const makeEl = (tag, attrs = {}) => {
    const node = new MiniElement(tag, notifyMutation);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'hidden') node.hidden = Boolean(v);
      else if (k === 'disabled') node.disabled = Boolean(v);
      else node.setAttribute(k, v);
    }
    return node;
  };

  // Populate page marker DOM matching real HTML templates
  const pageKind = opts.page ?? 'home';
  if (pageKind === 'home') {
    body.appendChild(makeEl('div', { id: 'homeReportGate', hidden: true }));
    body.appendChild(makeEl('div', { id: 'outputPanel', class: 'output-panel' }));
    body.appendChild(makeEl('div', { id: 'full-report-slot', hidden: opts.slotHidden !== false }));
  } else if (pageKind === 'year') {
    const out = makeEl('div', { id: 'outputPanel', class: 'output-panel' });
    out.appendChild(makeEl('canvas', { id: 'cardCanvas' }));
    out.appendChild(makeEl('button', { id: 'saveBtn', type: 'button' }));
    out.appendChild(makeEl('button', { id: 'shareBtn', type: 'button', hidden: true }));
    const stories = makeEl('div', { id: 'ycStories' });
    const fig = makeEl('figure', { class: 'yc-story' });
    fig.appendChild(makeEl('button', { id: 'storyOneBtn', type: 'button' }));
    const bar = makeEl('div', { class: 'yc-story-bar' });
    bar.appendChild(makeEl('button', { id: 'storyAllBtn', type: 'button' }));
    stories.appendChild(fig);
    stories.appendChild(bar);
    out.appendChild(stories);
    body.appendChild(out);
    body.appendChild(makeEl('div', { id: 'full-report-slot', hidden: Boolean(opts.slotHidden) }));
  } else if (pageKind === 'bothMarkers') {
    body.appendChild(makeEl('div', { id: 'homeReportGate' }));
    body.appendChild(makeEl('canvas', { id: 'cardCanvas' }));
    body.appendChild(makeEl('div', { id: 'full-report-slot' }));
  } else if (pageKind === 'other') {
    body.appendChild(makeEl('main', { id: 'articleMain' }));
  }

  if (typeof opts.setupDom === 'function') {
    opts.setupDom({ root, body, makeEl });
  }

  const windowListeners = Object.create(null);
  const docListeners = Object.create(null);
  const calls = [];

  const document = {
    documentElement: root,
    body,
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => root.querySelector(`#${id}`),
    querySelector: (sel) => root.querySelector(sel),
    querySelectorAll: (sel) => root.querySelectorAll(sel),
    addEventListener(type, fn) {
      (docListeners[type] = docListeners[type] || []).push(fn);
    },
  };

  const location = {
    origin: opts.origin ?? 'https://gethealthdock.com',
    pathname: opts.pathname ?? (pageKind === 'year' ? '/en/tools/apple-health-year-in-review/' : '/'),
    search: opts.search ?? '',
    hash: opts.hash ?? '',
  };

  const navigator = Object.assign({}, opts.navigator || {});

  const defaultFetch = (url, init) => {
    calls.push({ url, init: init ? Object.assign({}, init) : init });
    if (opts.fetchMode === 'throw') {
      throw new Error('Synchronous network failure');
    }
    if (opts.fetchMode === 'reject') {
      return Promise.reject(new Error('Async network rejection'));
    }
    return Promise.resolve({ ok: true, status: 204 });
  };

  const sandbox = {
    location,
    navigator,
    document: opts.omitDocument ? undefined : document,
    MutationObserver: opts.omitMutationObserver ? undefined : FakeMutationObserver,
    fetch: opts.omitFetch ? undefined : (opts.customFetch || defaultFetch),
    URL,
    addEventListener(type, fn) {
      (windowListeners[type] = windowListeners[type] || []).push(fn);
    },
    dispatchEvent(ev) {
      (windowListeners[ev.type] || []).forEach((fn) => fn(ev));
    },
  };
  if (opts.windowDoNotTrack !== undefined) {
    sandbox.doNotTrack = opts.windowDoNotTrack;
  }
  sandbox.window = opts.omitWindow ? undefined : sandbox;

  vm.createContext(sandbox);
  vm.runInContext(FUNNEL_CODE, sandbox, { filename: 'assets/funnel-count.js' });

  return {
    calls,
    hits: () => calls.map((c) => c.url.replace(/^\/counts\/v1\/|\.txt$/g, '')),
    root,
    body,
    document,
    makeEl,
    emitWindow(type, detail) {
      sandbox.dispatchEvent({ type, detail });
    },
    click(target) {
      (docListeners.click || []).forEach((fn) => fn({ type: 'click', target }));
    },
  };
}

function extractMarkerIdsFromHtml(html) {
  return {
    hasCardCanvas: /\bid=["']cardCanvas["']/.test(html),
    hasHomeReportGate: /\bid=["']homeReportGate["']/.test(html),
    hasFullReportSlot: /\bid=["']full-report-slot["']/.test(html),
    hasFunnelScript: /assets\/funnel-count\.js/.test(html),
    lang: (html.match(/<html[^>]*\blang=["']([^"']+)["']/i) || [])[1] || 'en',
  };
}

test('EN/ZH home and year HTML templates carry expected DOM markers and trigger exact view-* static GETs', () => {
  const homeEnMeta = extractMarkerIdsFromHtml(PAGE_FILES.homeEn);
  const homeZhMeta = extractMarkerIdsFromHtml(PAGE_FILES.homeZh);
  const yearEnMeta = extractMarkerIdsFromHtml(PAGE_FILES.yearEn);
  const yearZhMeta = extractMarkerIdsFromHtml(PAGE_FILES.yearZh);

  assert.equal(homeEnMeta.hasHomeReportGate && !homeEnMeta.hasCardCanvas && homeEnMeta.hasFunnelScript, true);
  assert.equal(homeZhMeta.hasHomeReportGate && !homeZhMeta.hasCardCanvas && homeZhMeta.hasFunnelScript, true);
  assert.equal(yearEnMeta.hasCardCanvas && !yearEnMeta.hasHomeReportGate && yearEnMeta.hasFunnelScript, true);
  assert.equal(yearZhMeta.hasCardCanvas && !yearZhMeta.hasHomeReportGate && yearZhMeta.hasFunnelScript, true);

  const envHomeEn = createFunnelEnv({ page: 'home', lang: homeEnMeta.lang, pathname: '/' });
  const envHomeZh = createFunnelEnv({ page: 'home', lang: homeZhMeta.lang, pathname: '/zh/' });
  const envYearEn = createFunnelEnv({ page: 'year', lang: yearEnMeta.lang, pathname: '/en/tools/apple-health-year-in-review/' });
  const envYearZh = createFunnelEnv({ page: 'year', lang: yearZhMeta.lang, pathname: '/zh/year-in-review/' });

  assert.deepEqual(envHomeEn.calls.map((c) => c.url), ['/counts/v1/view-home.txt']);
  assert.deepEqual(envHomeZh.calls.map((c) => c.url), ['/counts/v1/view-home.txt']);
  assert.deepEqual(envYearEn.calls.map((c) => c.url), ['/counts/v1/view-year.txt']);
  assert.deepEqual(envYearZh.calls.map((c) => c.url), ['/counts/v1/view-year.txt']);

  for (const env of [envHomeEn, envHomeZh, envYearEn, envYearZh]) {
    assertStrictFunnelCall(env.calls[0]);
  }

  // Unmarked content pages do not emit any view hit; if both markers exist, cardCanvas wins as year page
  const envOther = createFunnelEnv({ page: 'other', pathname: '/en/privacy.html' });
  assert.equal(envOther.calls.length, 0);

  const envBoth = createFunnelEnv({ page: 'bothMarkers' });
  assert.deepEqual(envBoth.hits(), ['view-year']);
});

test('DNT, GPC, non-production origins, and missing globals send zero requests across all interactions', () => {
  const blockedConfigs = [
    { origin: 'http://gethealthdock.com' },
    { origin: 'https://www.gethealthdock.com' },
    { origin: 'https://staging.gethealthdock.com' },
    { origin: 'https://gethealthdock.com:8443' },
    { origin: 'http://localhost:8000' },
    { origin: 'http://127.0.0.1:8080' },
    { origin: 'file://' },
    { navigator: { doNotTrack: '1' } },
    { navigator: { doNotTrack: 1 } },
    { navigator: { doNotTrack: 'yes' } },
    { navigator: { doNotTrack: 'YES' } },
    { windowDoNotTrack: '1' },
    { navigator: { msDoNotTrack: '1' } },
    { navigator: { globalPrivacyControl: true } },
    { omitFetch: true },
    { omitWindow: true },
    { omitDocument: true },
  ];

  for (const cfg of blockedConfigs) {
    for (const page of ['home', 'year']) {
      const env = createFunnelEnv(Object.assign({ page }, cfg));
      env.emitWindow('hd:home-parsed', { isSample: false });
      env.emitWindow('hd:year-card-ready', { isSample: false });
      const buy = env.makeEl('a', { class: 'fr-buy-btn', href: 'https://checkout.dodopayments.com/buy/x' });
      const app = env.makeEl('a', { href: 'https://apps.apple.com/app/id6835269846' });
      env.body.appendChild(buy);
      env.body.appendChild(app);
      env.click(buy);
      env.click(app);
      const saveBtn = env.document.getElementById('saveBtn');
      if (saveBtn) env.click(saveBtn);
      assert.equal(env.calls.length, 0, `Expected 0 calls for config ${JSON.stringify(cfg)} on ${page}`);
    }
  }

  // Explicitly disabled DNT / false GPC on production origin still works
  const allowed = createFunnelEnv({
    page: 'home',
    navigator: { doNotTrack: '0', globalPrivacyControl: false },
  });
  assert.deepEqual(allowed.hits(), ['view-home']);
});

test('home-ready fires only on hd:home-parsed with detail.isSample === false, ignoring missing fields, samples, legacy events, and duplicates', () => {
  const env = createFunnelEnv({ page: 'home' });
  assert.deepEqual(env.hits(), ['view-home']);

  // Excluded cases: null/invalid/missing field detail, non-false isSample, sample parse, legacy hd:dataset-loaded, worker error
  env.emitWindow('hd:home-parsed', undefined);
  env.emitWindow('hd:home-parsed', null);
  env.emitWindow('hd:home-parsed', 'invalid');
  env.emitWindow('hd:home-parsed', {});
  env.emitWindow('hd:home-parsed', { isSample: undefined });
  env.emitWindow('hd:home-parsed', { isSample: 0 });
  env.emitWindow('hd:home-parsed', { isSample: true });
  env.emitWindow('hd:dataset-loaded', { isSample: false });
  env.emitWindow('hd:worker-error', { message: 'Corrupt XML' });
  assert.deepEqual(env.hits(), ['view-home']);

  // Year page never emits home-ready even if hd:home-parsed fires
  const yearEnv = createFunnelEnv({ page: 'year' });
  yearEnv.emitWindow('hd:home-parsed', { isSample: false });
  assert.deepEqual(yearEnv.hits(), ['view-year']);

  // Real parse (isSample === false) without reading metadata triggers home-ready once and deduplicates a second real parse
  const firstRealDetail = Object.defineProperties(
    { isSample: false },
    {
      fileName: {
        enumerable: true,
        get() {
          throw new Error('Must not read metadata fileName');
        },
      },
      stepsTotal: {
        enumerable: true,
        get() {
          throw new Error('Must not read metadata stepsTotal');
        },
      },
    }
  );
  env.emitWindow('hd:home-parsed', firstRealDetail);
  env.emitWindow('hd:home-parsed', {
    isSample: false,
    fileName: 'alice-secret-health-export.zip',
    stepsTotal: 4123987,
    hrvAvg: 63.4,
    dateBounds: { min: '2021-01-02', max: '2026-12-28' },
  });

  assert.deepEqual(env.hits(), ['view-home', 'home-ready']);
  assertStrictFunnelCall(env.calls[1], ['alice-secret-health-export', '4123987', '63.4', '2021-01-02']);
});

test('year page separates synthetic demo card/save from personal card/save, handles errors, and deduplicates per page', () => {
  const env = createFunnelEnv({ page: 'year' });
  const saveBtn = env.document.getElementById('saveBtn');
  const shareBtn = env.document.getElementById('shareBtn');
  const storyOneBtn = env.document.getElementById('storyOneBtn');
  const storyAllBtn = env.document.getElementById('storyAllBtn');
  const outputPanel = env.document.getElementById('outputPanel');

  // Before any card is ready, clicking save/share/story buttons sends nothing
  env.click(saveBtn);
  env.click(shareBtn);
  env.click(storyOneBtn);
  env.click(storyAllBtn);
  assert.deepEqual(env.hits(), ['view-year']);

  // Invalid detail ignored
  env.emitWindow('hd:year-card-ready', null);
  assert.deepEqual(env.hits(), ['view-year']);

  // 1. Synthetic sample card ready -> card-demo (deduped on repeat)
  env.emitWindow('hd:year-card-ready', { isSample: true });
  env.emitWindow('hd:year-card-ready', { isSample: true });
  assert.deepEqual(env.hits(), ['view-year', 'card-demo']);

  // Disabled button click does not count
  saveBtn.disabled = true;
  env.click(saveBtn);
  assert.deepEqual(env.hits(), ['view-year', 'card-demo']);
  saveBtn.disabled = false;

  // Clicking save while demo is active -> save-demo (deduped across save/share/story buttons)
  const iconInsideSave = env.makeEl('span');
  saveBtn.appendChild(iconInsideSave);
  env.click(iconInsideSave);
  env.click(shareBtn);
  env.click(storyOneBtn);
  env.click(storyAllBtn);
  assert.deepEqual(env.hits(), ['view-year', 'card-demo', 'save-demo']);

  // 2. Worker error when outputPanel is NOT visible resets currentYearSource to 'none'
  const envErrReset = createFunnelEnv({ page: 'year' });
  envErrReset.emitWindow('hd:year-card-ready', { isSample: false });
  assert.deepEqual(envErrReset.hits(), ['view-year', 'card-ready']);
  // outputPanel lacks 'visible' class -> worker error resets source to 'none', blocking save-card
  envErrReset.emitWindow('hd:worker-error', { message: 'bad zip' });
  envErrReset.click(envErrReset.document.getElementById('saveBtn'));
  assert.deepEqual(envErrReset.hits(), ['view-year', 'card-ready']);

  // If outputPanel IS visible, worker-error preserves current active card source
  outputPanel.classList.add('visible');
  env.emitWindow('hd:year-card-ready', { isSample: false });
  assert.deepEqual(env.hits(), ['view-year', 'card-demo', 'save-demo', 'card-ready']);
  env.emitWindow('hd:worker-error', { message: 'transient error while previous card visible' });
  env.click(storyAllBtn);
  env.click(saveBtn);
  assert.deepEqual(env.hits(), ['view-year', 'card-demo', 'save-demo', 'card-ready', 'save-card']);

  // Unrelated buttons never trigger save-*
  const otherBtn = env.makeEl('button', { id: 'size916Btn', type: 'button' });
  env.body.appendChild(otherBtn);
  env.click(otherBtn);
  assert.equal(env.calls.length, 5);
  env.calls.forEach((c) => assertStrictFunnelCall(c));
});

test('preview fires only when both #full-report-slot and .fr-preview-wrap are visible with aria-expanded="true"', () => {
  // Case A: Initially hidden slot or hidden wrap or aria-expanded="false" does NOT fire
  const env = createFunnelEnv({
    page: 'year',
    slotHidden: true,
    setupDom({ root, makeEl }) {
      const slot = root.querySelector('#full-report-slot');
      const wrap = makeEl('div', { class: 'fr-preview-wrap', hidden: true });
      const toggle = makeEl('button', { class: 'fr-preview-toggle', 'aria-expanded': 'false' });
      wrap.appendChild(toggle);
      slot.appendChild(wrap);
    },
  });
  const slot = env.document.getElementById('full-report-slot');
  const wrap = slot.querySelector('.fr-preview-wrap');
  const toggle = slot.querySelector('.fr-preview-toggle');

  assert.deepEqual(env.hits(), ['view-year']);

  // Expanded while slot and wrap are still hidden -> must not fire
  toggle.setAttribute('aria-expanded', 'true');
  assert.deepEqual(env.hits(), ['view-year']);

  // Unhide slot, but wrap is still hidden (e.g., data-unlocked-sample hidden wrap) -> must not fire
  slot.hidden = false;
  assert.deepEqual(env.hits(), ['view-year']);

  // Collapse toggle, unhide wrap -> still collapsed, must not fire
  toggle.setAttribute('aria-expanded', 'false');
  wrap.hidden = false;
  assert.deepEqual(env.hits(), ['view-year']);

  // Expand toggle while both slot and wrap are visible -> fires preview once
  toggle.setAttribute('aria-expanded', 'true');
  assert.deepEqual(env.hits(), ['view-year', 'preview']);

  // Toggling closed and open again or adding new expanded nodes deduplicates
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-expanded', 'true');
  const extraToggle = env.makeEl('button', { class: 'fr-preview-toggle', 'aria-expanded': 'true' });
  slot.appendChild(extraToggle);
  assert.deepEqual(env.hits(), ['view-year', 'preview']);
  assertStrictFunnelCall(env.calls[1]);

  // Case B: Already expanded & visible at script startup fires immediately
  const preOpen = createFunnelEnv({
    page: 'home',
    slotHidden: false,
    setupDom({ root, makeEl }) {
      const s = root.querySelector('#full-report-slot');
      const w = makeEl('div', { class: 'fr-preview-wrap fr-preview-open' });
      w.appendChild(makeEl('button', { class: 'fr-preview-toggle', 'aria-expanded': 'true' }));
      s.appendChild(w);
    },
  });
  assert.deepEqual(preOpen.hits(), ['view-home', 'preview']);
});

test('checkout and app link clicks fire fixed static paths without leaking query parameters, keys, or targets', () => {
  const env = createFunnelEnv({
    page: 'home',
    search: '?status=succeeded&license_key=LIC_SECRET_999&email=user@example.com&payment_id=pay_777',
  });

  // Disabled or non-anchor buy buttons must NOT fire checkout
  const disabledBuyBtn = env.makeEl('button', { class: 'btn fr-buy-btn', disabled: true });
  const noHrefBuy = env.makeEl('a', { class: 'btn fr-buy-btn' });
  const ariaDisabledBuy = env.makeEl('a', {
    class: 'btn fr-buy-btn',
    href: 'https://checkout.dodopayments.com/buy/pdt_123?redirect_url=https%3A%2F%2Fgethealthdock.com',
    'aria-disabled': 'true',
  });
  env.body.appendChild(disabledBuyBtn);
  env.body.appendChild(noHrefBuy);
  env.body.appendChild(ariaDisabledBuy);
  env.click(disabledBuyBtn);
  env.click(noHrefBuy);
  env.click(ariaDisabledBuy);
  assert.deepEqual(env.hits(), ['view-home']);

  // Active checkout anchor (even clicking nested child span) -> checkout once, no external URL or params sent
  const validBuy = env.makeEl('a', {
    class: 'btn btn-primary fr-buy-btn',
    href: 'https://checkout.dodopayments.com/buy/pdt_0Ntqsi0yZT8iBaARxNG5i?quantity=1&email=user@example.com',
  });
  const buySpan = env.makeEl('span');
  validBuy.appendChild(buySpan);
  env.body.appendChild(validBuy);
  env.click(buySpan);
  env.click(validBuy);
  assert.deepEqual(env.hits(), ['view-home', 'checkout']);

  // Non-App-Store links must NOT fire app
  const otherLinks = [
    env.makeEl('a', { href: 'https://support.apple.com/guide/iphone' }),
    env.makeEl('a', { href: 'https://evilapps.apple.com.attacker.test/id1' }),
    env.makeEl('a', { href: './en/apple-health-on-mac/' }),
    env.makeEl('a', { href: '#app-sync' }),
  ];
  otherLinks.forEach((a) => {
    env.body.appendChild(a);
    env.click(a);
  });
  assert.deepEqual(env.hits(), ['view-home', 'checkout']);

  // App Store links (iPhone / Mac with campaign query params) -> app once, zero campaign params leaked
  const iphoneApp = env.makeEl('a', {
    href: 'https://apps.apple.com/cn/app/apple-store/id6835269846?pt=129807629&ct=site-zh&mt=8',
  });
  const macApp = env.makeEl('a', {
    href: 'https://apps.apple.com/app/apple-store/id6835271429?pt=129807629&ct=site-home&mt=8',
  });
  env.body.appendChild(iphoneApp);
  env.body.appendChild(macApp);
  env.click(iphoneApp);
  env.click(macApp);
  assert.deepEqual(env.hits(), ['view-home', 'checkout', 'app']);

  const secrets = ['LIC_SECRET_999', 'user@example.com', 'pay_777', 'pdt_0Ntqsi', '129807629', 'id6835269846', 'site-zh'];
  env.calls.forEach((call) => assertStrictFunnelCall(call, secrets));
  // Verify 'qa' reserved bucket is never emitted during page usage
  assert.equal(env.hits().includes('qa'), false);
});

test('fetch synchronous throws or rejected promises fail silently without throwing or disrupting page handlers', async () => {
  for (const fetchMode of ['throw', 'reject']) {
    let unhandled = false;
    const onUnhandled = () => { unhandled = true; };
    process.on('unhandledRejection', onUnhandled);
    try {
      const env = createFunnelEnv({ page: 'year', fetchMode });
      assert.doesNotThrow(() => {
        env.emitWindow('hd:year-card-ready', { isSample: false });
        env.click(env.document.getElementById('saveBtn'));
        const appLink = env.makeEl('a', { href: 'https://apps.apple.com/app/id6835269846' });
        env.body.appendChild(appLink);
        env.click(appLink);
      });
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(unhandled, false, `No unhandledRejection allowed in mode=${fetchMode}`);
      assert.deepEqual(env.hits(), ['view-year', 'card-ready', 'save-card', 'app']);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  }
});
