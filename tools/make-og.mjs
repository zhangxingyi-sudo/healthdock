#!/usr/bin/env node
/**
 * Builds the share preview images (1200x630) for the year-in-review pages:
 *   og-year.png     English tool page
 *   og-year-zh.png  Chinese tool page
 *   og-wrapped.png  English Q&A page (/en/apple-health-wrapped/)
 *
 * The cards in the image are drawn by the site's own card code from the built-in synthetic sample year,
 * so no real health data is involved. Needs Google Chrome installed (headless screenshot). No network.
 *
 * Usage: node tools/make-og.mjs [outDir]
 */

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.resolve(process.argv[2] || REPO_ROOT);
const CHROME = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const COPY = {
  en: {
    file: 'og-year.png',
    htmlLang: 'en',
    brand: 'HealthDock',
    pill: '100% BROWSER-LOCAL · ZERO UPLOAD',
    line1: 'Apple Health 2026',
    line2: 'Year in Review',
    sub: 'Drop your <code>export.zip</code>, get a 2026 card to share. Runs in your browser, no account.',
    chips: ['Free', '4 card styles', 'Stories format'],
    sample: 'Cards show sample data',
    unit: 'mi',
  },
  zh: {
    file: 'og-year-zh.png',
    htmlLang: 'zh-Hans',
    brand: '健康坞 HealthDock',
    pill: '浏览器本地计算 · 文件不上传',
    line1: '苹果健康',
    line2: '2026 年度回顾',
    sub: '把 <code>export.zip</code> 拖进网页，生成可以分享的年度卡片。不用注册账号。',
    chips: ['免费', '年轮 · 海报 · 印章', '连续几张'],
    sample: '卡片为示例数据',
    unit: 'km',
  },
  qa: {
    file: 'og-wrapped.png',
    htmlLang: 'en',
    cardLang: 'en',
    brand: 'HealthDock',
    pill: 'CHECKED DECEMBER 2026 · iOS 27.2',
    line1: 'Does Apple Health',
    line2: 'have a Wrapped?',
    sub: 'No. Here are 5 ways to get a year in review, compared side by side.',
    chips: ['5 options', 'Prices', 'Where data goes'],
    sample: 'Cards show sample data',
    unit: 'mi',
  },
};

function page(lang) {
  const c = COPY[lang];
  return `<!DOCTYPE html>
<html lang="${c.htmlLang}">
<head>
<meta charset="utf-8">
<title>og</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  body {
    position: relative;
    color: #eef3f8;
    font-family: -apple-system, "SF Pro Display", "PingFang SC", "Helvetica Neue", sans-serif;
    background:
      radial-gradient(520px 380px at 12% 4%, rgba(45, 212, 191, 0.20), transparent 70%),
      radial-gradient(620px 460px at 92% 100%, rgba(99, 102, 241, 0.26), transparent 70%),
      #0a1017;
  }
  body::before {
    content: "";
    position: absolute; inset: 0;
    background-image:
      linear-gradient(rgba(255, 255, 255, 0.028) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, 0.028) 1px, transparent 1px);
    background-size: 40px 40px;
  }
  .left { position: absolute; left: 58px; top: 0; width: 500px; height: 630px; display: flex; flex-direction: column; justify-content: center; }
  .brand { display: flex; align-items: center; gap: 14px; }
  .brand img { width: 52px; height: 52px; border-radius: 13px; }
  .brand b { display: block; font-size: 25px; font-weight: 700; letter-spacing: -0.01em; }
  .brand span { display: block; font-size: 16px; color: #8ea0b6; margin-top: 2px; }
  .pill {
    align-self: flex-start; margin-top: 24px; padding: 8px 15px 8px 13px; border-radius: 999px;
    font-size: 14px; font-weight: 700; letter-spacing: 0.04em; color: #5eead4;
    background: rgba(45, 212, 191, 0.12); border: 1px solid rgba(45, 212, 191, 0.38);
    display: flex; align-items: center; gap: 9px;
  }
  .pill i { width: 8px; height: 8px; border-radius: 50%; background: #2dd4bf; }
  h1 { margin-top: 22px; font-size: 58px; line-height: 1.08; font-weight: 800; letter-spacing: -0.03em; }
  html[lang^="zh"] h1 { font-size: 62px; letter-spacing: -0.01em; line-height: 1.14; }
  h1 em {
    display: block; font-style: normal; white-space: nowrap;
    background: linear-gradient(90deg, #2dd4bf, #6c8cff 78%);
    -webkit-background-clip: text; background-clip: text; color: transparent;
  }
  p { margin-top: 20px; font-size: 21px; line-height: 1.5; color: #a9b8ca; max-width: 470px; }
  code {
    font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 0.9em; color: #dbe5f0;
    background: rgba(255, 255, 255, 0.08); border-radius: 6px; padding: 2px 7px;
  }
  .chips { display: flex; gap: 10px; margin-top: 26px; }
  .chips span {
    font-size: 15px; font-weight: 600; padding: 7px 13px; border-radius: 9px; color: #dbe5f0;
    background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.13);
  }
  .cards { position: absolute; left: 572px; top: 0; width: 608px; height: 630px; }
  .cards canvas {
    position: absolute; border-radius: 18px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.10);
  }
  #c-poster { width: 222px; height: 278px; left: 0; top: 214px; transform: rotate(-5deg); z-index: 2; }
  #c-persona { width: 222px; height: 278px; left: 386px; top: 214px; transform: rotate(5deg); z-index: 2; }
  #c-orbit { width: 296px; height: 370px; left: 156px; top: 96px; z-index: 1; }
  .note { position: absolute; right: 40px; bottom: 26px; font-size: 13px; color: #6f8197; letter-spacing: 0.02em; }
</style>
</head>
<body>
  <div class="left">
    <div class="brand">
      <img id="icon" src="/icon.png" alt="">
      <div><b>${c.brand}</b><span>gethealthdock.com</span></div>
    </div>
    <div class="pill"><i></i>${c.pill}</div>
    <h1>${c.line1}<em>${c.line2}</em></h1>
    <p>${c.sub}</p>
    <div class="chips">${c.chips.map((t) => `<span>${t}</span>`).join('')}</div>
  </div>
  <div class="cards">
    <canvas id="c-poster"></canvas>
    <canvas id="c-persona"></canvas>
    <canvas id="c-orbit"></canvas>
  </div>
  <div class="note">${c.sample}</div>
  <script src="/assets/year-review-core.js"></script>
  <script src="/assets/year-card-text.js"></script>
  <script src="/assets/year-card-core.js"></script>
  <script src="/assets/year-card-draw.js"></script>
  <script>
    (async function () {
      const lang = ${JSON.stringify(c.cardLang || lang)};
      const review = computeYearReview(buildSyntheticYear(), 2026);
      const persona = YearCardCore.computePersona(review.card, review.stats);
      const icon = document.getElementById('icon');
      if (!icon.complete) await new Promise((r) => { icon.onload = r; icon.onerror = r; });
      await YearCardDraw.loadFonts('/assets/', lang);
      ['orbit', 'poster', 'persona'].forEach((template) => {
        YearCardDraw.draw(document.getElementById('c-' + template), {
          template, theme: YearCardDraw.DEFAULT_THEME[template], lang, unit: ${JSON.stringify(c.unit)},
          year: 2026, stats: review.stats, card: review.card, persona,
          width: 1080, height: 1350, iconImage: icon,
        });
      });
    })();
  </script>
</body>
</html>`;
}

const MIME = { '.js': 'text/javascript', '.png': 'image/png', '.woff': 'font/woff', '.css': 'text/css' };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname === '/__og') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    const key = url.searchParams.get('lang');
    res.end(page(COPY[key] ? key : 'en'));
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
function shoot(url, out, profileDir) {
  return new Promise((resolve, reject) => {
    execFile(CHROME, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profileDir}`,
      '--window-size=1200,630', '--virtual-time-budget=10000',
      `--screenshot=${out}`, url,
    ], { timeout: 60000 }, (err) => (err ? reject(err) : resolve()));
  });
}

server.listen(0, '127.0.0.1', async () => {
  const { port } = server.address();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hd-og-'));
  try {
    for (const lang of Object.keys(COPY)) {
      const out = path.join(OUT_DIR, COPY[lang].file);
      await shoot(`http://127.0.0.1:${port}/__og?lang=${lang}`, out, profileDir);
      console.log(`${COPY[lang].file}  ${fs.statSync(out).size} bytes`);
    }
  } catch (err) {
    console.error(String(err && err.message ? err.message : err));
    process.exitCode = 1;
  } finally {
    fs.rmSync(profileDir, { recursive: true, force: true });
    server.close();
  }
});
