#!/usr/bin/env node
/**
 * Builds the sample card images shown at the top of the year-in-review pages:
 *   assets/samples/card-{orbit,poster,persona,orbit-paper}-{en,zh}.webp  (720x900 WebP, 8 files)
 *
 * The cards are drawn by the site's own card code (assets/year-card-*.js) from the built-in synthetic
 * sample year (buildSyntheticYear), so every number in the images is sample data, not anyone's health data.
 * Same approach as tools/make-og.mjs: a temporary HTTP server on 127.0.0.1 and headless Google Chrome.
 * Each card is drawn at 1080x1350, scaled down to 720x900 in the page and encoded there as WebP;
 * Chrome's --dump-dom hands the result back. No npm packages, no image tools, no network.
 *
 * Usage: node tools/make-sample-cards.mjs
 */

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(REPO_ROOT, 'assets', 'samples');
const CHROME = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const MAX_BYTES = 140 * 1000;

const CARDS = [
  { name: 'orbit', template: 'orbit', theme: 'midnight' },
  { name: 'poster', template: 'poster', theme: 'sunset' },
  { name: 'persona', template: 'persona', theme: 'cobalt' },
  { name: 'orbit-paper', template: 'orbit', theme: 'paper' },
];

const LANGS = {
  en: { htmlLang: 'en', unit: 'mi' },
  zh: { htmlLang: 'zh-Hans', unit: 'km' },
};

function fileName(card, lang) {
  return `card-${card.name}-${lang}.webp`;
}

function page(lang) {
  const c = LANGS[lang];
  const specs = CARDS.map((card) => ({ file: fileName(card, lang), template: card.template, theme: card.theme }));
  return `<!DOCTYPE html>
<html lang="${c.htmlLang}">
<head>
<meta charset="utf-8">
<title>sample cards</title>
<style>canvas { display: none; }</style>
</head>
<body>
  <img id="icon" src="/icon.png" alt="">
  <pre id="out"></pre>
  <script src="/assets/year-review-core.js"></script>
  <script src="/assets/year-card-text.js"></script>
  <script src="/assets/year-card-core.js"></script>
  <script src="/assets/year-card-draw.js"></script>
  <script>
    (async function () {
      const out = document.getElementById('out');
      try {
        const lang = ${JSON.stringify(lang)};
        const specs = ${JSON.stringify(specs)};
        const review = computeYearReview(buildSyntheticYear(), 2026);
        const persona = YearCardCore.computePersona(review.card, review.stats);
        const icon = document.getElementById('icon');
        if (!icon.complete) await new Promise((r) => { icon.onload = r; icon.onerror = r; });
        await YearCardDraw.loadFonts('/assets/', lang);
        const results = {};
        for (const spec of specs) {
          const big = document.createElement('canvas');
          document.body.appendChild(big);
          YearCardDraw.draw(big, {
            template: spec.template, theme: spec.theme, lang, unit: ${JSON.stringify(c.unit)},
            year: 2026, stats: review.stats, card: review.card, persona,
            width: 1080, height: 1350, iconImage: icon,
          });
          const small = document.createElement('canvas');
          small.width = 720;
          small.height = 900;
          document.body.appendChild(small);
          const ctx = small.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(big, 0, 0, 720, 900);
          results[spec.file] = { q86: small.toDataURL('image/webp', 0.86), q80: small.toDataURL('image/webp', 0.8) };
        }
        out.textContent = JSON.stringify({ ok: true, results });
      } catch (err) {
        out.textContent = JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) });
      }
    })();
  </script>
</body>
</html>`;
}

const MIME = { '.js': 'text/javascript', '.png': 'image/png', '.woff': 'font/woff', '.css': 'text/css' };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname === '/__samples') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    const key = url.searchParams.get('lang');
    res.end(page(LANGS[key] ? key : 'en'));
    return;
  }
  const file = path.join(REPO_ROOT, path.normalize(url.pathname));
  if (!file.startsWith(REPO_ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

// Chrome is started asynchronously: this process also serves the page it loads.
function dumpDom(url, profileDir) {
  return new Promise((resolve, reject) => {
    execFile(CHROME, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profileDir}`,
      '--window-size=800,1000', '--virtual-time-budget=10000',
      '--dump-dom', url,
    ], { timeout: 60000, maxBuffer: 64 * 1024 * 1024 }, (err, stdout) => (err ? reject(err) : resolve(stdout)));
  });
}

function readResult(html) {
  const m = html.match(/<pre id="out">([\s\S]*?)<\/pre>/);
  if (!m || !m[1]) throw new Error('page did not finish drawing');
  const text = m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const data = JSON.parse(text);
  if (!data.ok) throw new Error(`page error: ${data.error}`);
  return data.results;
}

function decodeWebp(dataUrl) {
  const prefix = 'data:image/webp;base64,';
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(prefix)) throw new Error('Chrome did not return WebP');
  return Buffer.from(dataUrl.slice(prefix.length), 'base64');
}

server.listen(0, '127.0.0.1', async () => {
  const { port } = server.address();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hd-samples-'));
  const expected = [];
  const written = new Set();
  const oversize = [];
  try {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    for (const lang of Object.keys(LANGS)) {
      const html = await dumpDom(`http://127.0.0.1:${port}/__samples?lang=${lang}`, profileDir);
      const results = readResult(html);
      for (const card of CARDS) {
        const name = fileName(card, lang);
        expected.push(name);
        const r = results[name];
        if (!r) continue;
        let buf = decodeWebp(r.q86);
        let quality = 0.86;
        if (buf.length > MAX_BYTES) {
          buf = decodeWebp(r.q80);
          quality = 0.8;
        }
        if (buf.length > MAX_BYTES) oversize.push(name);
        fs.writeFileSync(path.join(OUT_DIR, name), buf);
        written.add(name);
        console.log(`assets/samples/${name}  ${buf.length} bytes  (quality ${quality})`);
      }
    }
    const missing = expected.filter((name) => !written.has(name));
    if (expected.length !== CARDS.length * Object.keys(LANGS).length || missing.length) {
      console.error(`Missing: ${missing.join(', ') || 'some cards were not drawn'}`);
      process.exitCode = 1;
    }
    if (oversize.length) console.warn(`Over ${MAX_BYTES} bytes even at quality 0.8: ${oversize.join(', ')}`);
  } catch (err) {
    console.error(String(err && err.message ? err.message : err));
    process.exitCode = 1;
  } finally {
    fs.rmSync(profileDir, { recursive: true, force: true });
    server.close();
  }
});
