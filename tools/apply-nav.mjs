// Rewrites the top navigation of every page from one definition, so all pages of a language share the same header.
// Usage: node tools/apply-nav.mjs          (rewrite in place)
//        node tools/apply-nav.mjs --check  (exit 1 if any page is out of date)
// To add a language: add an entry to NAV and LANG_NAMES, and give its pages a language link to their counterparts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');

// Pages left alone. Empty: every page with a header shares the same navigation.
const SKIP = new Set();

const LANG_NAMES = { en: 'English', 'zh-Hans': '中文' };

// Paths are site-root paths; each page gets them rewritten relative to its own folder.
const NAV = {
  en: {
    aria: 'Primary',
    langLabel: 'Language',
    items: [
      { text: 'Year in Review', to: 'en/tools/apple-health-year-in-review/' },
      {
        text: 'AI Tools',
        menu: [
          { text: 'Apple Health to Claude', to: 'en/tools/apple-health-to-claude/' },
          { text: 'Apple Health to ChatGPT', to: 'en/tools/apple-health-to-chatgpt/' },
          { text: 'Apple Health to Gemini', to: 'en/tools/apple-health-to-gemini/' },
          { text: 'XML → CSV', to: 'en/tools/xml-to-csv/' },
          { text: 'HRV & Sleep Analyzer', to: 'en/tools/apple-health-hrv-sleep-analyzer/' },
          { text: 'All tools', to: '', hash: '#all-tools' },
        ],
      },
      { text: 'On Mac', to: 'en/apple-health-on-mac/' },
      { text: 'MCP', to: 'en/apple-health-mcp/' },
    ],
  },
  'zh-Hans': {
    aria: '主导航',
    langLabel: '语言',
    items: [
      { text: '年度回顾', to: 'zh/year-in-review/' },
      { text: '在线转换', to: 'zh/' },
      { text: 'Mac 客户端', to: 'zh/mac/' },
      { text: '接入 AI', to: 'zh/mcp/' },
    ],
  },
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function listPages(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name.startsWith('.') || name.startsWith('_') || name === 'node_modules') continue;
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) listPages(full, out);
    else if (name.endsWith('.html')) out.push(path.relative(ROOT, full).split(path.sep).join('/'));
  }
  return out;
}

function rel(fromFile, to, hash = '') {
  const fromDir = path.posix.dirname(fromFile);
  let r = path.posix.relative(fromDir, to.replace(/\/$/, '') || '.');
  if (r === '') r = '.';
  if (!r.startsWith('.')) r = './' + r;
  return r + '/' + hash;
}

function buildNav(file, html, oldInner) {
  const lang = /^zh/.test((/<html[^>]*\blang="([^"]+)"/.exec(html) || [])[1] || '') ? 'zh-Hans' : 'en';
  const def = NAV[lang];
  const here = path.posix.dirname(file) === '.' ? '' : path.posix.dirname(file) + '/';
  const isHere = (it) => !it.hash && it.to === here;

  // Keep each page's own links to its other-language versions and its own call-to-action.
  const others = [];
  const linkRe = /<a\b([^>]*\bhreflang="([^"]+)"[^>]*)>/g;
  let m;
  while ((m = linkRe.exec(oldInner))) {
    const href = (/\bhref="([^"]*)"/.exec(m[1]) || [])[1];
    if (href && m[2] !== lang && LANG_NAMES[m[2]] && !others.some((o) => o.code === m[2])) others.push({ code: m[2], href });
  }
  const cta = (/<a\b[^>]*\bclass="nav-cta"[^>]*>[\s\S]*?<\/a>/.exec(oldInner) || [])[0];

  const pad = '        ';
  const lines = [];
  for (const it of def.items) {
    if (it.menu) {
      const open = it.menu.some(isHere);
      lines.push(`${pad}<details class="nav-menu">`);
      lines.push(`${pad}  <summary${open ? ' class="active"' : ''}>${esc(it.text)}</summary>`);
      lines.push(`${pad}  <div class="nav-menu-list">`);
      for (const sub of it.menu) {
        lines.push(`${pad}    <a${isHere(sub) ? ' class="active" aria-current="page"' : ''} href="${rel(file, sub.to, sub.hash)}">${esc(sub.text)}</a>`);
      }
      lines.push(`${pad}  </div>`);
      lines.push(`${pad}</details>`);
    } else {
      lines.push(`${pad}<a${isHere(it) ? ' class="active" aria-current="page"' : ''} href="${rel(file, it.to, it.hash)}">${esc(it.text)}</a>`);
    }
  }
  if (others.length) {
    lines.push(`${pad}<details class="nav-menu nav-lang">`);
    lines.push(`${pad}  <summary aria-label="${def.langLabel}">${LANG_NAMES[lang]}</summary>`);
    lines.push(`${pad}  <div class="nav-menu-list">`);
    const self = path.posix.basename(file) === 'index.html' ? './' : './' + path.posix.basename(file);
    lines.push(`${pad}    <a class="active" aria-current="true" href="${self}" hreflang="${lang}">${LANG_NAMES[lang]}</a>`);
    for (const o of others) lines.push(`${pad}    <a href="${o.href}" hreflang="${o.code}">${LANG_NAMES[o.code]}</a>`);
    lines.push(`${pad}  </div>`);
    lines.push(`${pad}</details>`);
  }
  if (cta) lines.push(pad + cta);
  return `<nav class="nav-links" aria-label="${def.aria}">\n${lines.join('\n')}\n      </nav>`;
}

const navRe = /<nav class="nav-links"[^>]*>([\s\S]*?)<\/nav>/;
const scriptTag = (file) => `<script src="${rel(file, 'assets/').replace(/\/$/, '')}/nav.js" defer></script>`;
let changed = 0;
for (const file of listPages(ROOT).sort()) {
  if (SKIP.has(file)) continue;
  const full = path.join(ROOT, file);
  const html = fs.readFileSync(full, 'utf8');
  const m = navRe.exec(html);
  if (!m) continue;
  let next = html.replace(navRe, buildNav(file, html, m[1]));
  if (!/assets\/nav\.js"/.test(next)) next = next.replace('</head>', `  ${scriptTag(file)}\n</head>`);
  if (next !== html) {
    changed += 1;
    if (CHECK) console.log('out of date: ' + file);
    else fs.writeFileSync(full, next);
  }
}
console.log(CHECK ? `${changed} page(s) out of date` : `${changed} page(s) rewritten`);
if (CHECK && changed) process.exit(1);
