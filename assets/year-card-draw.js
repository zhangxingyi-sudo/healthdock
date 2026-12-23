/* HealthDock year share cards: canvas drawing only (numbers come from year-card-core.js,
 * words from year-card-text.js). Zero network calls, system fonts only, no Math.random().
 * Layout units follow the approved mock: summary cards 400×500 (export 1080×1350 = ×2.7),
 * story slides 216×384 (export 1080×1920 = ×5).
 * Browser: window.YearCardDraw. Node: module.exports (tests pass a stub canvas).
 */

'use strict';

(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Core = () => (isNode ? require('./year-card-core.js') : root.YearCardCore);
  const Text = () => (isNode ? require('./year-card-text.js') : root.YearCardText);

  /* ---------- fonts ---------- */
  // "HD Card ..." are the small bundled fonts (assets/fonts, same origin). loadFonts() fetches one only where the
  // system font before it in the stack is missing, so Apple devices keep Avenir Next Condensed and Didot.
  const F_DISPLAY = '"Avenir Next Condensed", "HD Card Display", "Bahnschrift Condensed", "Roboto Condensed", "Arial Narrow", sans-serif';
  const F_ZH = '"HD Card CJK", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif';
  const F_MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "Roboto Mono", monospace';
  const F_MONO_ZH = 'ui-monospace, "SF Mono", Menlo, Consolas, "Roboto Mono", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", monospace';
  const F_SERIF = 'Didot, "Bodoni 72", "HD Card Serif", Georgia, serif';
  const F_SERIF_ZH = '"Songti SC", "STSong", serif';

  /* ---------- color schemes ---------- */
  const THEMES = {
    midnight: {
      bg: '#04060c', ink: '#f4f7fb', sub: '#8fa3bd', accent: '#7fe9d6', best: '#ffd27a', bestRay: '#ffffff', brandInk: '#7fe9d6',
      glows: [
        { c: 'rgba(120,110,255,.34)', x: 0.5, y: 0.43, r: 0.46, fade: 0.7 },
        { c: 'rgba(45,212,191,.30)', x: 0.12, y: 0.04, r: 0.6, fade: 0.7 },
        { c: 'rgba(244,114,182,.26)', x: 0.96, y: 0.96, r: 0.55, fade: 0.7 },
      ],
      ray: { mode: 'hue', hues: [168, 250, 328], sat: 92, light: [52, 26] },
      grain: 'overlay', numShadow: 'rgba(0,0,0,.35)', chipInk: '#04060c', stampInk: '#04060c', stampRing: '#5b54e6', stampShadow: 'rgba(0,0,0,.35)',
    },
    sunset: {
      bg: '#ff5a4e', ink: '#ffffff', sub: 'rgba(255,255,255,.85)', accent: '#ffffff', best: '#ffe27a', bestRay: '#ffe27a', brandInk: '#ffffff',
      glows: [
        { c: '#ffb347', x: 0, y: 0, r: 0.7, fade: 0.62 },
        { c: '#ff3d77', x: 1, y: 0.18, r: 0.8, fade: 0.64 },
        { c: '#5b2bff', x: 0.3, y: 1, r: 0.9, fade: 0.66 },
      ],
      ray: { mode: 'white' },
      grain: 'overlay', numShadow: 'rgba(120,0,90,.35)', chipInk: '#ff3d77', stampInk: '#5b2bff', stampRing: '#ff3d77', stampShadow: 'rgba(70,0,80,.35)',
    },
    cobalt: {
      bg: '#1f2cff', ink: '#f5f3ea', sub: 'rgba(245,243,234,.8)', accent: '#d9ff3f', best: '#d9ff3f', bestRay: '#d9ff3f', brandInk: '#f5f3ea',
      glows: [
        { c: '#6a3dff', x: 1, y: 0, r: 0.7, fade: 0.7 },
        { c: '#0a12b8', x: 0, y: 1, r: 0.6, fade: 0.7 },
      ],
      ray: { mode: 'ink' },
      grain: 'overlay', numShadow: 'rgba(5,10,90,.35)', chipInk: '#10142e', stampInk: '#1f2cff', stampRing: '#6a3dff', stampShadow: 'rgba(5,10,90,.35)',
    },
    forest: {
      bg: '#0c2b24', ink: '#eafff5', sub: '#9fc7b6', accent: '#baff5c', best: '#baff5c', bestRay: '#baff5c', brandInk: '#baff5c',
      glows: [{ c: '#1b7a5b', x: 1, y: 0, r: 0.8, fade: 0.7 }],
      ray: { mode: 'hue', hues: [150, 95], sat: 70, light: [38, 32] },
      grain: 'overlay', numShadow: 'rgba(0,0,0,.3)', chipInk: '#0c2b24', stampInk: '#0c2b24', stampRing: '#1b7a5b', stampShadow: 'rgba(0,0,0,.3)',
    },
    paper: {
      bg: '#f2ecdf', ink: '#17130d', sub: '#7a6c58', accent: '#e8452c', best: '#e8452c', bestRay: '#e8452c', brandInk: '#17130d',
      glows: [],
      ray: { mode: 'ink', alpha: [0.25, 0.85] },
      light: true, grain: 'multiply', numShadow: null, chipInk: '#f2ecdf', stampInk: '#f2ecdf', stampRing: '#e8452c', stampShadow: 'rgba(60,40,10,.22)',
    },
    christmas: {
      bg: '#081f18', ink: '#fbf5e8', sub: '#b8ccbe', accent: '#f3c669', best: '#ffd97d', bestRay: '#fff4d2', brandInk: '#f3c669',
      glows: [
        { c: 'rgba(243,198,105,0.28)', x: 0.14, y: 0.06, r: 0.62, fade: 0.7 },
        { c: 'rgba(28,112,78,0.34)', x: 0.5, y: 0.44, r: 0.56, fade: 0.72 },
        { c: 'rgba(196,42,54,0.27)', x: 0.94, y: 0.94, r: 0.64, fade: 0.7 },
      ],
      swatch: 'radial-gradient(circle at 22% 20%, rgba(247,204,108,0.86), rgba(247,204,108,0) 58%), radial-gradient(circle at 84% 84%, rgba(214,48,60,0.88), rgba(214,48,60,0) 62%), #0b2b20',
      ray: { mode: 'hue', hues: [146, 44, 4], sat: 78, light: [38, 28] },
      grain: 'overlay', numShadow: 'rgba(3,12,9,0.42)', chipInk: '#081f18', stampInk: '#9e1f28', stampRing: '#b82934', stampShadow: 'rgba(3,12,9,0.4)',
      decor: 'christmas',
    },
  };
  const THEME_IDS = ['midnight', 'sunset', 'cobalt', 'forest', 'paper', 'christmas'];
  const TEMPLATE_IDS = ['orbit', 'poster', 'persona'];
  const DEFAULT_THEME = { orbit: 'midnight', poster: 'sunset', persona: 'cobalt' };

  function isChristmasSeason(date) {
    const d = date instanceof Date ? date : new Date();
    return d.getMonth() === 11 && d.getDate() >= 20 && d.getDate() <= 26;
  }

  function defaultTheme(template, date) {
    if (isChristmasSeason(date)) return 'christmas';
    return DEFAULT_THEME[template] || 'midnight';
  }

  // Story slides use fixed schemes; some swap in the mock's own glow layout.
  const STORY_LOOK = {
    cover: { theme: 'midnight' },
    steps: {
      theme: 'sunset',
      glows: [
        { c: '#ffb347', x: 0, y: 0, r: 0.85, fade: 0.62 },
        { c: '#ff3d77', x: 1, y: 0.3, r: 0.95, fade: 0.64 },
        { c: '#5b2bff', x: 0.3, y: 1, r: 0.95, fade: 0.66 },
      ],
    },
    best: { theme: 'paper' },
    workouts: { theme: 'forest', glows: [{ c: '#1b7a5b', x: 1, y: 0, r: 0.85, fade: 0.7 }] },
    persona: { theme: 'cobalt' },
    end: {
      theme: 'midnight',
      glows: [
        { c: 'rgba(120,110,255,.32)', x: 0.5, y: 0.3, r: 0.75, fade: 0.7 },
        { c: 'rgba(45,212,191,.26)', x: 0, y: 1, r: 0.65, fade: 0.7 },
      ],
    },
  };

  /* ---------- small helpers ---------- */
  function rgbOf(c) {
    if (c[0] === '#') {
      return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    }
    const m = /rgba?\(([^)]+)\)/.exec(c);
    const p = m ? m[1].split(',').map((s) => parseFloat(s)) : [0, 0, 0];
    return [p[0], p[1], p[2]];
  }

  function withAlpha(c, a) {
    const [r, g, b] = rgbOf(c);
    return `rgba(${r},${g},${b},${a})`;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hueAt(hues, t) {
    if (hues.length === 3) return t < 0.5 ? lerp(hues[0], hues[1], t / 0.5) : lerp(hues[1], hues[2], (t - 0.5) / 0.5);
    return lerp(hues[0], hues[1], t);
  }

  // Color of a ray (rays: one per day) or a petal (one per month). t = position in the year, r = relative steps.
  function markColor(theme, t, r, kind) {
    const m = theme.ray;
    if (m.mode === 'hue') {
      const l = m.light[0] + m.light[1] * r;
      return {
        color: `hsl(${hueAt(m.hues, t).toFixed(0)}, ${m.sat}%, ${l.toFixed(0)}%)`,
        alpha: kind === 'ray' ? 0.55 + 0.45 * r : 0.35 + 0.5 * r,
      };
    }
    const color = m.mode === 'white' ? '#ffffff' : theme.ink;
    if (m.alpha) return { color, alpha: lerp(m.alpha[0], m.alpha[1], r) };
    return { color, alpha: kind === 'ray' ? 0.35 + 0.65 * r : 0.16 + 0.42 * r };
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  let canvasFactory = null;
  function makeCanvas(w, h) {
    if (canvasFactory) return canvasFactory(w, h);
    if (typeof document !== 'undefined' && document.createElement) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    }
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    return null;
  }

  /* ---------- per-draw state: device pixels per layout unit, and the language ---------- */
  let S = 1;
  let LANG = 'en';

  function setShadow(ctx, color, ox, oy, blur) {
    ctx.shadowColor = color;
    ctx.shadowOffsetX = ox * S;
    ctx.shadowOffsetY = oy * S;
    ctx.shadowBlur = blur * S;
  }

  function clearShadow(ctx) {
    ctx.shadowColor = 'rgba(0,0,0,0)';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.shadowBlur = 0;
  }

  function setSpacing(ctx, px) {
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`;
  }

  /* ---------- text: every string is measured and shrunk until it fits ---------- */
  const CJK_RE = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/;

  function splitRuns(text) {
    const out = [];
    let cur = '';
    let curCjk = null;
    for (const ch of text) {
      const c = CJK_RE.test(ch);
      if (curCjk === null || c === curCjk) {
        cur += ch;
        curCjk = c;
      } else {
        out.push({ t: cur, cjk: curCjk });
        cur = ch;
        curCjk = c;
      }
    }
    if (cur) out.push({ t: cur, cjk: Boolean(curCjk) });
    return out;
  }

  function fontFor(part, size, cjk) {
    if (part.kind === 'display') return cjk ? `600 ${size}px ${F_ZH}` : `800 ${size}px ${F_DISPLAY}`;
    if (part.kind === 'serif') return LANG === 'zh' ? `600 ${size}px ${F_SERIF_ZH}` : `italic 400 ${size}px ${F_SERIF}`;
    return `${part.weight || 600} ${size}px ${LANG === 'zh' ? F_MONO_ZH : F_MONO}`;
  }

  // parts: [{ text, size, kind: 'display'|'mono'|'serif', weight, color, alpha, spacing (em), gap (units before) }]
  function layoutParts(ctx, parts, k) {
    const items = [];
    let total = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!p || !p.text) continue;
      const s = p.size * k;
      const gap = (p.gap || 0) * k;
      total += gap;
      const runs = p.kind === 'display' ? splitRuns(p.text) : [{ t: p.text, cjk: false }];
      for (let j = 0; j < runs.length; j++) {
        const font = fontFor(p, s, runs[j].cjk);
        ctx.font = font;
        setSpacing(ctx, (p.spacing || 0) * s);
        const w = ctx.measureText(runs[j].t).width;
        items.push({ p, t: runs[j].t, cjk: runs[j].cjk, s, w, font, gap: j === 0 ? gap : 0 });
        total += w;
      }
    }
    return { items, total };
  }

  function fitK(ctx, parts, maxW) {
    let k = 1;
    for (let it = 0; it < 12; it++) {
      const w = layoutParts(ctx, parts, k).total;
      if (w <= maxW || k < 0.12) return k;
      k *= Math.max(0.5, (maxW / w) * 0.99);
    }
    return k;
  }

  // Draws one line; returns its width. opts.k forces a scale (used to keep several lines the same size).
  function drawParts(ctx, parts, x, y, maxW, align, opts) {
    const k = opts && opts.k ? opts.k : fitK(ctx, parts, maxW);
    const lay = layoutParts(ctx, parts, k);
    let cx = align === 'center' ? x - lay.total / 2 : align === 'right' ? x - lay.total : x;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    for (let i = 0; i < lay.items.length; i++) {
      const it = lay.items[i];
      cx += it.gap;
      ctx.font = it.font;
      setSpacing(ctx, (it.p.spacing || 0) * it.s);
      ctx.globalAlpha = it.p.alpha === undefined ? 1 : it.p.alpha;
      ctx.fillStyle = it.p.color;
      if (it.p.shadow) setShadow(ctx, it.p.shadow, 0, 10, 40);
      ctx.fillText(it.t, cx, y);
      if (it.p.shadow) clearShadow(ctx);
      if (it.p.kind === 'display' && it.cjk && !cjkHeavyLoaded) {
        // No heavy Chinese font available: same-color stroke on top of the fill (~4% of the font size).
        ctx.strokeStyle = it.p.color;
        ctx.lineWidth = it.s * 0.04;
        ctx.lineJoin = 'round';
        ctx.strokeText(it.t, cx, y);
      }
      cx += it.w;
    }
    ctx.globalAlpha = 1;
    setSpacing(ctx, 0);
    return lay.total;
  }

  // Same scale for several lines (e.g. both lines of a title).
  function commonK(ctx, lines, maxW) {
    let k = 1;
    for (let i = 0; i < lines.length; i++) k = Math.min(k, fitK(ctx, lines[i], maxW));
    return k;
  }

  // Several items spread across [x0, x1] with equal gaps (flex space-between).
  function drawJustified(ctx, rows, x0, x1, y, minGap) {
    const avail = x1 - x0;
    const n = rows.length;
    if (!n) return;
    const gaps = (n - 1) * minGap;
    let k = 1;
    for (let it = 0; it < 12; it++) {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += layoutParts(ctx, rows[i], k).total;
      if (sum + gaps <= avail || k < 0.12) break;
      k *= Math.max(0.5, ((avail - gaps) / sum) * 0.99);
    }
    const widths = rows.map((r) => layoutParts(ctx, r, k).total);
    const sum = widths.reduce((a, b) => a + b, 0);
    if (n === 1) {
      drawParts(ctx, rows[0], x0, y, Infinity, 'left', { k });
      return;
    }
    const gap = (avail - sum) / (n - 1);
    let x = x0;
    for (let i = 0; i < n; i++) {
      drawParts(ctx, rows[i], x, y, Infinity, 'left', { k });
      x += widths[i] + gap;
    }
  }

  const mono = (text, size, color, extra) => Object.assign({ text, size, kind: 'mono', weight: 600, color, spacing: 0 }, extra || {});
  const disp = (text, size, color, extra) => Object.assign({ text, size, kind: 'display', color, spacing: 0 }, extra || {});

  /* ---------- background, glow, grain ---------- */
  function paintBackground(ctx, theme, glows, W, H) {
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);
    const list = glows || theme.glows;
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      const cx = g.x * W;
      const cy = g.y * H;
      const r = g.r * W;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, g.c);
      grad.addColorStop(g.fade || 0.7, withAlpha(g.c, 0));
      grad.addColorStop(1, withAlpha(g.c, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }
  }

  const grainTiles = {};
  function grainTile(mode) {
    if (grainTiles[mode] !== undefined) return grainTiles[mode];
    const c = makeCanvas(128, 128);
    if (!c) {
      grainTiles[mode] = null;
      return null;
    }
    const g = c.getContext('2d');
    const img = g.createImageData(128, 128);
    let seed = 20261211; // fixed seed: the same card exports to the same pixels every time
    for (let i = 0; i < 128 * 128; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const r = seed / 4294967296;
      const v = mode === 'multiply' ? 255 - Math.round(r * 56) : Math.round(128 + (r - 0.5) * 112);
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grainTiles[mode] = c;
    return c;
  }

  function paintGrain(ctx, theme, canvasW, canvasH) {
    const tile = grainTile(theme.grain);
    if (!tile) return;
    const pattern = ctx.createPattern(tile, 'repeat');
    if (!pattern) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = theme.grain;
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.restore();
  }

  /* ---------- shared pieces ---------- */
  function iconReady(img) {
    if (!img) return false;
    if (typeof img.complete === 'boolean' && !img.complete) return false;
    if (typeof img.naturalWidth === 'number' && img.naturalWidth === 0) return false;
    return true;
  }

  function drawIcon(ctx, img, x, y, size, radius, theme) {
    if (iconReady(img)) {
      ctx.save();
      roundRect(ctx, x, y, size, size, radius);
      ctx.clip();
      ctx.drawImage(img, x, y, size, size);
      ctx.restore();
      return;
    }
    // No icon available: a small diamond in the accent color, as in the mock.
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = theme.brandInk;
    roundRect(ctx, -size * 0.3, -size * 0.3, size * 0.6, size * 0.6, size * 0.15);
    ctx.fill();
    ctx.restore();
  }

  // Top-left: app icon + name. Returns the right edge of the name.
  function drawBrand(ctx, o, cy) {
    drawIcon(ctx, o.icon, 24, cy - 8, 16, 4, o.theme);
    const w = drawParts(ctx, [mono(o.T.brand, 10, o.theme.brandInk, { spacing: LANG === 'zh' ? 0.08 : 0.16 })], 47, cy + 3.5, 170, 'left');
    return 47 + w;
  }

  function drawHeaderRight(ctx, o, text, cy, brandRight) {
    drawParts(ctx, [mono(text, 10, o.theme.sub, { spacing: LANG === 'zh' ? 0.08 : 0.16 })], 376, cy + 3.5, 376 - brandRight - 14, 'right');
  }

  function drawFooter(ctx, o) {
    const sp = LANG === 'zh' ? 0.08 : 0.1;
    const a = { alpha: 0.85, spacing: sp };
    drawJustified(ctx, [[mono(o.T.url, 9.5, o.theme.sub, a)], [mono(o.T.platforms, 9.5, o.theme.sub, a)]], 24, 376, 480, 14);
  }

  function fmtStat(key, value, o) {
    const C = Core();
    if (key === 'distance') return C.groupDigits(C.distanceIn(value, o.unit));
    if (key === 'steps') return C.formatBig(value, LANG);
    return C.groupDigits(value);
  }

  /* ---------- Orbit rays (one per day) ---------- */
  function drawRays(ctx, o, cx, cy, r0, len, labels) {
    const C = Core();
    const theme = o.theme;
    const card = o.card;
    const N = card.daysInYear;
    const best = card.bestDayIndex;
    const max = best !== null && best !== undefined ? card.dailySteps[best] : 0;

    ctx.strokeStyle = withAlpha(theme.ink, theme.light ? 0.14 : 0.12);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r0 - 7, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineCap = 'round';
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 - Math.PI / 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const v = card.dailySteps[i];
      if (v === null) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = withAlpha(theme.ink, 0.22);
        ctx.beginPath();
        ctx.arc(cx + (r0 + 2) * c, cy + (r0 + 2) * s, 0.9, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      if (i === best) continue; // drawn last, on top
      const r = max > 0 ? Math.min(1, v / max) : 0;
      const L = Math.max(4, r * len);
      const mc = markColor(theme, N > 1 ? i / (N - 1) : 0, r, 'ray');
      ctx.globalAlpha = mc.alpha;
      ctx.strokeStyle = mc.color;
      ctx.lineWidth = 1.55;
      ctx.beginPath();
      ctx.moveTo(cx + r0 * c, cy + r0 * s);
      ctx.lineTo(cx + (r0 + L) * c, cy + (r0 + L) * s);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (best !== null && best !== undefined) {
      const a = (best / N) * Math.PI * 2 - Math.PI / 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const L = len + 10;
      ctx.strokeStyle = theme.bestRay;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + r0 * c, cy + r0 * s);
      ctx.lineTo(cx + (r0 + L) * c, cy + (r0 + L) * s);
      ctx.stroke();
      ctx.fillStyle = theme.best;
      ctx.beginPath();
      ctx.arc(cx + (r0 + L + 5) * c, cy + (r0 + L + 5) * s, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineCap = 'butt';

    if (labels && o.T.monthLetters) {
      const starts = C.monthStarts(N);
      const R = r0 - 19;
      for (let m = 0; m < 12; m++) {
        const a = ((starts[m] + 15) / N) * Math.PI * 2 - Math.PI / 2;
        drawParts(ctx, [mono(o.T.monthLetters[m], 8, withAlpha(theme.ink, 0.46), { weight: 700 })], cx + R * Math.cos(a), cy + R * Math.sin(a) + 3, 12, 'center');
      }
    }
  }

  /* ---------- Persona petals (one per month) ---------- */
  function drawBloom(ctx, o, cx, cy, scale) {
    const theme = o.theme;
    const monthly = o.card.monthly;
    let min = null;
    let max = null;
    for (let m = 0; m < 12; m++) {
      const v = monthly[m].avgSteps;
      if (v === null) continue;
      if (min === null || v < min) min = v;
      if (max === null || v > max) max = v;
    }
    const best = Core().bestMonthIndex(o.card);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    for (let m = 0; m < 12; m++) {
      const v = monthly[m].avgSteps;
      let L;
      let color;
      let alpha;
      if (v === null) {
        L = 40;
        color = theme.ink;
        alpha = 0.08;
      } else {
        const r = max > min ? (v - min) / (max - min) : 1;
        L = 62 + r * 78;
        if (m === best) {
          color = theme.accent;
          alpha = 1;
        } else {
          const mc = markColor(theme, m / 11, r, 'petal');
          color = mc.color;
          alpha = mc.alpha;
        }
      }
      ctx.save();
      ctx.rotate((m / 12) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.bezierCurveTo(20, -22 - L * 0.45, 15, -22 - L * 0.92, 0, -22 - L);
      ctx.bezierCurveTo(-15, -22 - L * 0.92, -20, -22 - L * 0.45, 0, -22);
      ctx.closePath();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function personaLines(o) {
    const p = o.persona;
    const lines = o.T.persona.title[p.id](p.params || {});
    return { lines, eyebrow: o.T.persona.eyebrow(String(lines[0]).split(' ')[0]) };
  }

  function traitTexts(o) {
    return (o.persona.traits || []).map((t) => o.T.persona.trait[t.id](t.params || {}));
  }

  /* ---------- summary card: Orbit ---------- */
  function drawOrbitCard(ctx, o) {
    const C = Core();
    const { theme, T, stats, card } = o;
    const zh = LANG === 'zh';
    const brandRight = drawBrand(ctx, o, 30);
    drawHeaderRight(ctx, o, T.orbit.top(o.year, C.groupDigits(stats.days || 0)), 30, brandRight);

    drawRays(ctx, o, 200, 216, 96, 62, !zh);

    // Center: total steps
    const big = C.bigNumberParts(stats.steps_total || 0, LANG);
    const numParts = zh && big.unit
      ? [disp(big.num, 58, theme.ink), disp(big.unit, 30, theme.ink, { gap: 2 })]
      : [disp(big.num + big.unit, zh ? 58 : 62, theme.ink, { spacing: -0.01 })];
    drawParts(ctx, numParts, 200, zh ? 221 : 224, zh ? 150 : 132, 'center'); // English cards keep clear of the month letters
    drawParts(ctx, [mono(T.orbit.unit, 10, theme.sub, { spacing: 0.22 })], 200, 244, 120, 'center');

    // Best day: label sits in the free corner nearest to the lit ray, clear of the ring
    if (card.bestDayIndex !== null && card.bestDayIndex !== undefined) {
      const info = C.dayInfo(o.year, card.bestDayIndex);
      const sp = { weight: 700, spacing: 0.08 };
      const ang = (card.bestDayIndex / card.daysInYear) * Math.PI * 2 - Math.PI / 2;
      const onLeft = Math.cos(ang) < 0;
      const onTop = Math.sin(ang) < 0;
      const lx = onLeft ? 24 : 376;
      const ly = onTop ? 58 : 366;
      const la = onLeft ? 'left' : 'right';
      drawParts(ctx, [mono(T.orbit.bestDate(info.month, info.day), 9.5, theme.ink, sp)], lx, ly, 112, la);
      drawParts(ctx, [mono(T.orbit.bestValue(C.groupDigits(card.dailySteps[card.bestDayIndex])), 9.5, theme.best, sp)], lx, ly + 13, 112, la);
    }

    // Bottom: three numbers (grid 1.2fr 1fr 1fr)
    const items = C.orbitStats(card, stats);
    const cols = [120.7, 100.65, 100.65];
    let x = 24;
    for (let i = 0; i < items.length; i++) {
      const pad = i === 0 ? 0 : 12;
      if (i > 0) {
        ctx.strokeStyle = withAlpha(theme.ink, 0.16);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 404);
        ctx.lineTo(x + 0.5, 456);
        ctx.stroke();
      }
      const it = items[i];
      const raw = it.key === 'streak' || it.key === 'marathons';
      const s = T.orbitStat[it.key](raw ? it.value : fmtStat(it.key, it.value, o), o.unit);
      const maxW = cols[i] - pad - 6;
      drawParts(ctx, [disp(s.num, 30, theme.ink, { spacing: 0.005 }), s.small ? disp(s.small, 16, theme.ink, { gap: zh ? 2 : 0 }) : null], x + pad, 429, maxW, 'left');
      drawParts(ctx, [mono(s.label, 9, theme.sub, { spacing: zh ? 0.06 : 0.14 })], x + pad, 448, maxW, 'left');
      x += cols[i];
    }
    drawFooter(ctx, o);
  }

  /* ---------- summary card: Poster ---------- */
  function drawRingText(ctx, text, r, size, color) {
    const chars = Array.from(text);
    let s = size;
    let widths;
    let natural;
    const circ = Math.PI * 2 * r;
    const minSpace = 2.1;
    for (let it = 0; it < 8; it++) {
      ctx.font = `700 ${s}px ${LANG === 'zh' ? F_MONO_ZH : F_MONO}`;
      setSpacing(ctx, 0);
      widths = chars.map((ch) => ctx.measureText(ch).width);
      natural = widths.reduce((a, b) => a + b, 0);
      if (natural + minSpace * chars.length <= circ || s < 3) break;
      s *= (circ / (natural + minSpace * chars.length)) * 0.99;
    }
    const extra = (circ - natural) / chars.length; // spread evenly so the ring closes
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    let angle = Math.PI; // start at the left, run clockwise over the top
    for (let i = 0; i < chars.length; i++) {
      const mid = angle + widths[i] / 2 / r;
      ctx.save();
      ctx.translate(r * Math.cos(mid), r * Math.sin(mid));
      ctx.rotate(mid + Math.PI / 2);
      ctx.fillText(chars[i], 0, 0);
      ctx.restore();
      angle += (widths[i] + extra) / r;
    }
    ctx.textAlign = 'left';
  }

  function drawStamp(ctx, o, cx, cy, n) {
    const { theme, T } = o;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((14 * Math.PI) / 180);
    ctx.scale(112 / 122, 112 / 122);
    setShadow(ctx, theme.stampShadow, 0, 8, 18);
    ctx.fillStyle = theme.ink;
    ctx.beginPath();
    ctx.arc(0, 0, 59, 0, Math.PI * 2);
    ctx.fill();
    clearShadow(ctx);
    ctx.strokeStyle = theme.stampRing;
    ctx.lineWidth = 1.2;
    if (ctx.setLineDash) ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);

    const seg = T.poster.stampRing(n);
    ctx.font = `700 9.2px ${LANG === 'zh' ? F_MONO_ZH : F_MONO}`;
    const segW = ctx.measureText(seg).width + 2.1 * Array.from(seg).length;
    const copies = Math.max(1, Math.round((Math.PI * 2 * 41) / segW));
    drawRingText(ctx, seg.repeat(copies), 41, LANG === 'zh' ? 10 : 9.2, theme.stampRing);

    drawParts(ctx, [disp(T.poster.stampCenter(n), LANG === 'zh' ? 36 : 40, theme.stampInk)], 0, 12, 84, 'center');
    ctx.restore();
  }

  function drawMonthBars(ctx, o) {
    const C = Core();
    const { theme, T, card } = o;
    const x0 = 24;
    const bottom = 436;
    const H = 84;
    const gap = 5;
    const bw = (352 - gap * 11) / 12;
    let min = null;
    let max = null;
    for (let m = 0; m < 12; m++) {
      const v = card.monthly[m].avgSteps;
      if (v === null) continue;
      if (min === null || v < min) min = v;
      if (max === null || v > max) max = v;
    }
    const best = C.bestMonthIndex(card);
    let bestTop = bottom;
    for (let m = 0; m < 12; m++) {
      const v = card.monthly[m].avgSteps;
      const x = x0 + m * (bw + gap);
      let h;
      if (v === null) {
        h = H * 0.1;
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = theme.ink;
      } else {
        const r = max > min ? (v - min) / (max - min) : 1;
        h = H * (0.22 + 0.78 * r);
        if (m === best) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = theme.accent;
          setShadow(ctx, withAlpha(theme.accent, 0.7), 0, 0, 24);
          bestTop = bottom - h;
        } else {
          ctx.globalAlpha = 0.3;
          ctx.fillStyle = theme.ink;
        }
      }
      roundRect(ctx, x, bottom - h, bw, h, bw / 2);
      ctx.fill();
      clearShadow(ctx);
    }
    ctx.globalAlpha = 1;
    if (best !== null) {
      const parts = [mono(T.poster.bestMonth(best), 9, theme.ink, { weight: 700, spacing: LANG === 'zh' ? 0.06 : 0.12 })];
      const k = fitK(ctx, parts, 352);
      const w = layoutParts(ctx, parts, k).total;
      let right = x0 + best * (bw + gap) + bw + 2;
      right = Math.min(376, Math.max(24 + w, right));
      drawParts(ctx, parts, right, bestTop - 8, Infinity, 'right', { k });
    }
  }

  function drawPosterCard(ctx, o) {
    const C = Core();
    const { theme, T, stats, card } = o;
    const zh = LANG === 'zh';
    const brandRight = drawBrand(ctx, o, 30);
    drawHeaderRight(ctx, o, T.poster.top(o.year), 30, brandRight);

    drawParts(ctx, [disp(T.poster.lead, zh ? 27 : 30, theme.ink, { spacing: zh ? 0.04 : 0.02 })], 24, 100, 352, 'left');

    const bigKey = C.posterBigKey(card);
    let numText;
    let unitText;
    if (bigKey === 'distance') {
      numText = C.groupDigits(C.distanceIn(card.distanceKm, o.unit));
      unitText = o.unit === 'mi' ? T.poster.unitMi : T.poster.unitKm;
    } else {
      numText = C.groupDigits(stats.steps_total || 0);
      unitText = T.poster.unitSteps;
    }
    drawParts(ctx, [disp(numText, 152, theme.ink, { spacing: -0.03, shadow: theme.numShadow })], 16, 227, 368, 'left');
    drawParts(ctx, [disp(unitText, zh ? 40 : 44, theme.ink, { spacing: 0.02 })], 24, 294, 236, 'left');
    drawParts(ctx, [mono(T.poster.inDays(C.groupDigits(stats.days || 0)), 10, theme.ink, { alpha: 0.92, spacing: zh ? 0.08 : 0.18 })], 24, 316, 236, 'left');

    const n = bigKey === 'distance' ? C.marathons(card.distanceKm) : 0;
    if (n >= 1) drawStamp(ctx, o, 328, 278, n);

    drawMonthBars(ctx, o);

    const facts = C.posterFacts(card, stats).map((f) => [
      mono(T.posterFact[f.key](f.key === 'streak' ? f.value : fmtStat(f.key, f.value, o)), 10, theme.ink, { weight: 700, spacing: zh ? 0.06 : 0.1 }),
    ]);
    drawJustified(ctx, facts, 24, 376, 458, 12);
    drawFooter(ctx, o);
  }

  /* ---------- summary card: Persona ---------- */
  function drawChip(ctx, o, text, right, cy, maxW) {
    const { theme } = o;
    const parts = [mono(text, 10, theme.chipInk, { spacing: LANG === 'zh' ? 0.08 : 0.12 })];
    const k = fitK(ctx, parts, maxW);
    const w = layoutParts(ctx, parts, k).total;
    ctx.fillStyle = theme.accent;
    roundRect(ctx, right - w - 18, cy - 11, w + 18, 22, 11);
    ctx.fill();
    drawParts(ctx, parts, right - 9, cy + 3.5, Infinity, 'right', { k });
  }

  function drawTraitChips(ctx, o, texts, x0, x1, top) {
    const { theme } = o;
    const zh = LANG === 'zh';
    const rows = texts.map((t) => [mono(t, 9.5, theme.ink, { weight: 700, spacing: zh ? 0.06 : 0.1 })]);
    const gap = 6;
    const padX = 10;
    let k = 1;
    for (let it = 0; it < 12; it++) {
      let sum = 0;
      for (let i = 0; i < rows.length; i++) sum += layoutParts(ctx, rows[i], k).total + padX * 2;
      sum += gap * (rows.length - 1);
      if (sum <= x1 - x0 || k < 0.12) break;
      k *= Math.max(0.5, ((x1 - x0) / sum) * 0.99);
    }
    let x = x0;
    const h = 24.5;
    for (let i = 0; i < rows.length; i++) {
      const w = layoutParts(ctx, rows[i], k).total;
      ctx.strokeStyle = withAlpha(theme.ink, 0.55);
      ctx.lineWidth = 1.5;
      roundRect(ctx, x + 0.75, top + 0.75, w + padX * 2 - 1.5, h - 1.5, h / 2);
      ctx.stroke();
      drawParts(ctx, rows[i], x + padX, top + h / 2 + 3.3, Infinity, 'left', { k });
      x += w + padX * 2 + gap;
    }
  }

  function drawPersonaCard(ctx, o) {
    const C = Core();
    const { theme, T, stats, card } = o;
    const zh = LANG === 'zh';
    const brandRight = drawBrand(ctx, o, 31);
    drawChip(ctx, o, T.persona.chip(o.year), 376, 31, 376 - brandRight - 14 - 18);

    drawBloom(ctx, o, 312, 172, 1);

    const pl = personaLines(o);
    drawParts(ctx, [{ text: pl.eyebrow, size: zh ? 17 : 21, kind: 'serif', color: theme.ink }], 24, zh ? 223 : 232, 352, 'left');

    const size = zh ? 74 : 86;
    const lh = zh ? 0.98 : 0.84;
    const sp = zh ? 0.01 : -0.012;
    const l1 = [disp(pl.lines[0], size, theme.ink, { spacing: sp })];
    const l2 = [disp(pl.lines[1], size, theme.accent, { spacing: sp })];
    const k = commonK(ctx, [l1, l2], 356);
    const top = zh ? 234 : 238;
    const b1 = top + (size * k * lh) / 2 + size * k * (zh ? 0.38 : 0.36);
    drawParts(ctx, l1, 22, b1, Infinity, 'left', { k });
    drawParts(ctx, l2, 22, b1 + size * k * lh, Infinity, 'left', { k });

    drawTraitChips(ctx, o, traitTexts(o), 24, 376, 387.5);

    const rows = C.personaStats(card, stats).map((it) => {
      const s = T.personaStat[it.key](fmtStat(it.key, it.value, o), o.unit);
      return [disp(s.num, 22, theme.ink), mono(s.small, 9, theme.ink, { alpha: 0.8, spacing: zh ? 0.06 : 0.14, gap: 5 })];
    });
    drawJustified(ctx, rows, 24, 376, 452, 12);
    drawFooter(ctx, o);
  }

  /* ---------- Christmas botanical, ornament & snow decorations (empty margins only) ---------- */
  function drawWarmBokeh(ctx, x, y, r, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, withAlpha('#ffe5a3', alpha));
    g.addColorStop(0.55, withAlpha('#f3c669', alpha * 0.42));
    g.addColorStop(1, 'rgba(243,198,105,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawChristmasBackdrop(ctx, Hu) {
    ctx.save();
    drawWarmBokeh(ctx, 26, 18, 28, 0.2);
    drawWarmBokeh(ctx, 374, 22, 32, 0.22);
    drawWarmBokeh(ctx, 198, 8, 24, 0.14);
    drawWarmBokeh(ctx, 22, Hu - 18, 28, 0.16);
    drawWarmBokeh(ctx, 378, Hu - 22, 34, 0.18);
    if (Hu > 540) {
      drawWarmBokeh(ctx, 96, 44, 26, 0.18);
      drawWarmBokeh(ctx, 202, 30, 30, 0.17);
      drawWarmBokeh(ctx, 308, 48, 28, 0.19);
      drawWarmBokeh(ctx, 112, Hu - 44, 26, 0.15);
      drawWarmBokeh(ctx, 294, Hu - 40, 28, 0.16);
    }
    ctx.restore();
  }

  // Hand-drawn curved pine sprig with layered needles and light snow frost.
  function drawPineSprig(ctx, x0, y0, cx, cy, x1, y1, scale) {
    ctx.save();
    ctx.lineCap = 'round';
    const steps = 16;
    for (let pass = 0; pass < 3; pass++) {
      ctx.strokeStyle = pass === 0 ? '#124a36' : pass === 1 ? '#257554' : 'rgba(245,239,220,0.42)';
      ctx.lineWidth = (pass === 0 ? 1.35 : pass === 1 ? 1.05 : 0.72) * scale;
      for (let i = 1; i <= steps; i++) {
        if (pass === 2 && i % 3 !== 0) continue;
        const t = 0.05 + (0.91 * i) / steps;
        const u = 1 - t;
        const px = u * u * x0 + 2 * u * t * cx + t * t * x1;
        const py = u * u * y0 + 2 * u * t * cy + t * t * y1;
        const tx = 2 * u * (cx - x0) + 2 * t * (x1 - cx);
        const ty = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
        const ang = Math.atan2(ty, tx);
        const len = scale * (11.2 - 5.2 * t) * (0.86 + 0.07 * ((i * 5 + pass) % 3));
        const spread = 0.48 + 0.14 * u + (pass === 1 ? -0.05 : 0.03);
        for (let side = -1; side <= 1; side += 2) {
          const a = ang + side * spread;
          const mx = px + Math.cos(a - side * 0.12) * len * 0.55;
          const my = py + Math.sin(a - side * 0.12) * len * 0.55;
          const ex = px + Math.cos(a) * len;
          const ey = py + Math.sin(a) * len;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.bezierCurveTo(mx, my, mx, my, ex, ey);
          ctx.stroke();
        }
      }
    }
    // Tip needles
    const tipAng = Math.atan2(y1 - cy, x1 - cx);
    ctx.strokeStyle = '#257554';
    ctx.lineWidth = 1.0 * scale;
    for (let k = -1; k <= 1; k++) {
      const a = tipAng + k * 0.24;
      const len = scale * (k === 0 ? 6.5 : 5.4);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + Math.cos(a) * len, y1 + Math.sin(a) * len);
      ctx.stroke();
    }
    // Woody twig spine
    const c1x = x0 + (2 / 3) * (cx - x0);
    const c1y = y0 + (2 / 3) * (cy - y0);
    const c2x = x1 + (2 / 3) * (cx - x1);
    const c2y = y1 + (2 / 3) * (cy - y1);
    ctx.strokeStyle = '#5c3e28';
    ctx.lineWidth = 1.35 * scale;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x1, y1);
    ctx.stroke();
    ctx.restore();
  }

  function drawHollyBerries(ctx, x, y, s) {
    ctx.save();
    const pts = [
      [0, 0],
      [3.3 * s, 1.5 * s],
      [1.2 * s, 3.4 * s],
    ];
    for (let i = 0; i < pts.length; i++) {
      const bx = x + pts[i][0];
      const by = y + pts[i][1];
      const r = 2.25 * s;
      ctx.fillStyle = '#991824';
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e03543';
      ctx.beginPath();
      ctx.arc(bx - 0.25 * s, by - 0.25 * s, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,238,240,0.85)';
      ctx.beginPath();
      ctx.arc(bx - 0.7 * s, by - 0.7 * s, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHangingOrnament(ctx, ax, ay, bx, by, r, kind) {
    ctx.save();
    // Golden hanging thread
    ctx.strokeStyle = 'rgba(243,198,105,0.78)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by - r - 2.1);
    ctx.stroke();

    // Ring & crown cap
    ctx.strokeStyle = '#f3c669';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(bx, by - r - 2.7, 1.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f3c669';
    roundRect(ctx, bx - r * 0.28, by - r - 1.8, r * 0.56, 2.5, 0.7);
    ctx.fill();

    // Sphere with warm highlight
    setShadow(ctx, 'rgba(0,0,0,0.34)', 0, 3, 7);
    const g = ctx.createRadialGradient(bx - r * 0.34, by - r * 0.34, r * 0.08, bx, by, r);
    if (kind === 'red') {
      g.addColorStop(0, '#ff7882');
      g.addColorStop(0.46, '#cf2433');
      g.addColorStop(1, '#6c0d16');
    } else {
      g.addColorStop(0, '#fff8df');
      g.addColorStop(0.48, '#e8b44c');
      g.addColorStop(1, '#8c5a12');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    clearShadow(ctx);

    // Filigree band clipped to sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = kind === 'red' ? 'rgba(243,198,105,0.9)' : 'rgba(180,32,45,0.85)';
    ctx.lineWidth = Math.max(0.85, r * 0.12);
    for (let k = -1; k <= 1; k += 2) {
      const oy = k * r * 0.16;
      ctx.beginPath();
      ctx.moveTo(bx - r * 1.1, by + oy - r * 0.08);
      ctx.bezierCurveTo(bx - r * 0.35, by + oy + r * 0.14, bx + r * 0.35, by + oy + r * 0.14, bx + r * 1.1, by + oy - r * 0.08);
      ctx.stroke();
    }
    ctx.fillStyle = kind === 'red' ? '#fff2c6' : '#fff8e6';
    for (let d = -1; d <= 1; d++) {
      ctx.beginPath();
      ctx.arc(bx + d * r * 0.44, by + (d === 0 ? r * 0.08 : r * 0.03), Math.max(0.7, r * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Specular shine
    ctx.fillStyle = 'rgba(255,250,238,0.74)';
    ctx.beginPath();
    ctx.arc(bx - r * 0.36, by - r * 0.36, Math.max(0.9, r * 0.16), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStarSparkle(ctx, cx, cy, r, color, alpha) {
    ctx.save();
    drawWarmBokeh(ctx, cx, cy, r * 2.4, alpha * 0.35);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const c = r * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.bezierCurveTo(cx + c, cy - c, cx + c, cy - c, cx + r, cy);
    ctx.bezierCurveTo(cx + c, cy + c, cx + c, cy + c, cx, cy + r);
    ctx.bezierCurveTo(cx - c, cy + c, cx - c, cy + c, cx - r, cy);
    ctx.bezierCurveTo(cx - c, cy - c, cx - c, cy - c, cx, cy - r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawSnowCrystal(ctx, cx, cy, r, alpha, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot || 0);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#fbf5e8';
    ctx.lineWidth = Math.max(0.75, r * 0.14);
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r);
      ctx.moveTo(0, -r * 0.48);
      ctx.lineTo(r * 0.24, -r * 0.66);
      ctx.moveTo(0, -r * 0.48);
      ctx.lineTo(-r * 0.24, -r * 0.66);
      ctx.moveTo(0, -r * 0.76);
      ctx.lineTo(r * 0.15, -r * 0.89);
      ctx.moveTo(0, -r * 0.76);
      ctx.lineTo(-r * 0.15, -r * 0.89);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawSnowDot(ctx, x, y, r, alpha, warm) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = warm ? '#ffe5a3' : '#fbf5e8';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawChristmasForeground(ctx, template, o, Hu) {
    const tall = Hu > 540;
    const offsetY = (Hu - 500) / 2;

    if (tall) {
      // 9:16 tall poster: lush top canopy (-offsetY..-18) and winter bottom border (518..500+offsetY), clear of 0..500 content.
      const topY = -offsetY;
      const botY = 500 + offsetY;

      drawPineSprig(ctx, -6, topY + 14, 48, topY + 10, 146, topY + 28, 1.06);
      drawPineSprig(ctx, 12, topY + 16, 56, topY + 32, 102, topY + 44, 0.8);
      drawHollyBerries(ctx, 18, topY + 18, 1.05);

      drawPineSprig(ctx, 406, topY + 14, 352, topY + 10, 254, topY + 28, 1.06);
      drawPineSprig(ctx, 388, topY + 16, 344, topY + 32, 298, topY + 44, 0.8);
      drawHollyBerries(ctx, 378, topY + 18, 1.05);

      drawHangingOrnament(ctx, 54, topY + 18, 54, topY + 62, 8.2, 'gold');
      drawHangingOrnament(ctx, 106, topY + 24, 106, topY + 54, 10.0, 'red');
      drawStarSparkle(ctx, 200, topY + 36, 7.2, '#ffd97d', 0.92);
      drawHangingOrnament(ctx, 294, topY + 24, 294, topY + 56, 9.6, 'red');
      drawHangingOrnament(ctx, 348, topY + 18, 348, topY + 64, 8.0, 'gold');

      drawSnowCrystal(ctx, 156, topY + 58, 5.4, 0.62, 0.2);
      drawSnowCrystal(ctx, 244, topY + 52, 5.0, 0.58, 0.45);
      drawSnowCrystal(ctx, 28, topY + 80, 4.4, 0.48, 0.1);
      drawSnowCrystal(ctx, 372, topY + 82, 4.6, 0.5, 0.35);

      drawPineSprig(ctx, -6, botY - 12, 44, botY - 16, 122, botY - 26, 0.94);
      drawHollyBerries(ctx, 20, botY - 17, 0.96);
      drawPineSprig(ctx, 406, botY - 12, 356, botY - 16, 278, botY - 26, 0.94);
      drawHollyBerries(ctx, 376, botY - 17, 0.96);

      drawSnowCrystal(ctx, 200, botY - 34, 6.0, 0.64, 0.26);
      drawSnowCrystal(ctx, 148, botY - 46, 4.5, 0.48, 0.12);
      drawSnowCrystal(ctx, 254, botY - 44, 4.6, 0.5, 0.4);
      drawStarSparkle(ctx, 82, botY - 50, 4.4, '#ffd97d', 0.8);
      drawStarSparkle(ctx, 318, botY - 48, 4.4, '#ffd97d', 0.8);

      // Gentle margin snow along the middle frame
      drawSnowCrystal(ctx, 11, 136, 4.4, 0.46, 0.18);
      drawSnowCrystal(ctx, 389, 152, 4.4, 0.46, 0.36);
      drawSnowCrystal(ctx, 11, 304, 4.2, 0.42, 0.44);
      drawSnowCrystal(ctx, 389, 318, 4.6, 0.46, 0.12);
      if (template === 'persona') {
        drawSnowCrystal(ctx, 48, 118, 5.6, 0.52, 0.22);
        drawStarSparkle(ctx, 98, 94, 4.6, '#ffd97d', 0.82);
      }
      return;
    }

    // 4:5 portrait: subtle corner pine kisses in outer margins (y <= 15 and y >= 489)
    drawPineSprig(ctx, -4, 2, 18, 4, 50, 8, 0.62);
    drawHollyBerries(ctx, 10, 4, 0.72);
    drawPineSprig(ctx, 404, 2, 382, 4, 350, 8, 0.62);
    drawHollyBerries(ctx, 387, 4, 0.72);
    drawPineSprig(ctx, -4, 499, 18, 496, 48, 493, 0.56);
    drawPineSprig(ctx, 404, 499, 382, 496, 352, 493, 0.56);
    drawHollyBerries(ctx, 388, 494, 0.68);
    drawSnowCrystal(ctx, 198, 10, 4.4, 0.52, 0.26);

    if (template === 'orbit') {
      // Avoid whichever corner holds the best-day label.
      let bestOnRightTop = false;
      let bestOnLeftBottom = false;
      if (o.card && o.card.bestDayIndex !== null && o.card.bestDayIndex !== undefined) {
        const ang = (o.card.bestDayIndex / o.card.daysInYear) * Math.PI * 2 - Math.PI / 2;
        const onLeft = Math.cos(ang) < 0;
        const onTop = Math.sin(ang) < 0;
        bestOnRightTop = !onLeft && onTop;
        bestOnLeftBottom = onLeft && !onTop;
      }
      if (!bestOnRightTop) {
        drawPineSprig(ctx, 404, 48, 378, 46, 336, 54, 0.86);
        drawPineSprig(ctx, 392, 47, 372, 56, 354, 63, 0.64);
        drawHollyBerries(ctx, 388, 49, 0.88);
        drawHangingOrnament(ctx, 352, 52, 352, 76, 8.4, 'red');
        drawHangingOrnament(ctx, 378, 49, 378, 90, 6.6, 'gold');
        drawStarSparkle(ctx, 330, 72, 4.0, '#ffd97d', 0.84);
      } else {
        drawPineSprig(ctx, -4, 48, 22, 46, 64, 54, 0.86);
        drawPineSprig(ctx, 8, 47, 28, 56, 46, 63, 0.64);
        drawHollyBerries(ctx, 10, 49, 0.88);
        drawHangingOrnament(ctx, 48, 52, 48, 76, 8.4, 'red');
        drawHangingOrnament(ctx, 22, 49, 22, 90, 6.6, 'gold');
        drawStarSparkle(ctx, 70, 72, 4.0, '#ffd97d', 0.84);
      }
      if (!bestOnLeftBottom) {
        drawPineSprig(ctx, -4, 384, 18, 378, 48, 368, 0.7);
        drawHollyBerries(ctx, 10, 380, 0.8);
        drawSnowCrystal(ctx, 34, 348, 5.0, 0.52, 0.24);
      } else {
        drawPineSprig(ctx, 404, 384, 382, 378, 352, 368, 0.7);
        drawHollyBerries(ctx, 387, 380, 0.8);
        drawSnowCrystal(ctx, 366, 348, 5.0, 0.52, 0.24);
      }
      drawSnowCrystal(ctx, 11, 136, 4.6, 0.5, 0.18);
      drawSnowCrystal(ctx, 389, 148, 4.4, 0.48, 0.38);
      drawSnowCrystal(ctx, 11, 294, 4.2, 0.46, 0.42);
      drawSnowCrystal(ctx, 389, 304, 4.8, 0.5, 0.12);
      drawSnowDot(ctx, 14, 198, 1.5, 0.42, false);
      drawSnowDot(ctx, 387, 224, 1.6, 0.48, true);
    } else if (template === 'poster') {
      // Upper-right (318..400, 44..100) is always clear above the big distance/steps number.
      drawPineSprig(ctx, 404, 48, 376, 46, 326, 55, 0.86);
      drawPineSprig(ctx, 392, 47, 370, 57, 348, 64, 0.64);
      drawHollyBerries(ctx, 388, 49, 0.88);
      drawHangingOrnament(ctx, 348, 52, 348, 76, 8.4, 'red');
      drawHangingOrnament(ctx, 377, 49, 377, 89, 6.6, 'gold');
      drawStarSparkle(ctx, 316, 73, 4.0, '#ffd97d', 0.84);
      drawSnowCrystal(ctx, 272, 60, 5.0, 0.52, 0.22);
      drawSnowCrystal(ctx, 11, 58, 4.5, 0.48, 0.16);
      drawSnowCrystal(ctx, 11, 336, 4.6, 0.48, 0.36);
      drawSnowCrystal(ctx, 390, 344, 4.5, 0.48, 0.14);
      drawSnowDot(ctx, 294, 88, 1.6, 0.48, true);
      drawSnowDot(ctx, 12, 266, 1.5, 0.4, false);
    } else {
      // Persona: upper-left (0..130, 48..178) sits open to the left of the monthly bloom and above eyebrow copy.
      drawPineSprig(ctx, -4, 54, 28, 50, 96, 62, 0.92);
      drawPineSprig(ctx, 10, 53, 36, 65, 62, 74, 0.66);
      drawHollyBerries(ctx, 12, 55, 0.92);
      drawHangingOrnament(ctx, 68, 58, 68, 88, 9.2, 'red');
      drawHangingOrnament(ctx, 34, 54, 34, 103, 7.2, 'gold');
      drawStarSparkle(ctx, 112, 82, 4.5, '#ffd97d', 0.86);
      drawSnowCrystal(ctx, 50, 146, 5.6, 0.54, 0.2);
      drawSnowCrystal(ctx, 102, 134, 4.4, 0.44, 0.48);
      drawSnowCrystal(ctx, 11, 368, 4.4, 0.46, 0.32);
      drawSnowCrystal(ctx, 390, 366, 4.5, 0.46, 0.15);
      drawSnowDot(ctx, 24, 132, 1.6, 0.48, true);
      drawSnowDot(ctx, 84, 164, 1.5, 0.4, false);
    }
  }

  /* ---------- entry: summary cards ---------- */
  function prepareCanvas(canvas, width, height) {
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    return canvas.getContext('2d');
  }

  function draw(canvas, opts) {
    const C = Core();
    const template = TEMPLATE_IDS.indexOf(opts.template) >= 0 ? opts.template : 'orbit';
    const themeId = THEMES[opts.theme] ? opts.theme : DEFAULT_THEME[template];
    const theme = THEMES[themeId];
    const width = opts.width || 1080;
    const height = opts.height || 1350;
    const ctx = prepareCanvas(canvas, width, height);
    if (!ctx) return;

    LANG = opts.lang === 'zh' ? 'zh' : 'en';
    S = width / 400;
    const Hu = height / S;
    const o = {
      theme,
      T: Text()[LANG],
      year: opts.year,
      stats: opts.stats || {},
      card: opts.card,
      persona: opts.persona || (template === 'persona' ? C.computePersona(opts.card, opts.stats || {}) : null),
      unit: opts.unit === 'mi' ? 'mi' : 'km',
      icon: opts.iconImage || null,
    };

    ctx.save();
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    paintBackground(ctx, theme, null, 400, Hu);
    if (theme.decor === 'christmas') drawChristmasBackdrop(ctx, Hu);
    ctx.translate(0, (Hu - 500) / 2); // 9:16: the 4:5 layout sits in the vertical middle
    if (o.card && C.hasStepData(o.card) && !(template === 'persona' && !o.persona)) {
      if (template === 'orbit') drawOrbitCard(ctx, o);
      else if (template === 'poster') drawPosterCard(ctx, o);
      else drawPersonaCard(ctx, o);
    }
    if (theme.decor === 'christmas') drawChristmasForeground(ctx, template, o, Hu);
    paintGrain(ctx, theme, width, height);
    setSpacing(ctx, 0);
    ctx.restore();
  }

  /* ---------- story slides (216×384 layout units) ---------- */
  function drawStoryBars(ctx, theme, index, total) {
    const x0 = 12;
    const x1 = 204;
    const gap = 4;
    const w = (x1 - x0 - gap * (total - 1)) / total;
    for (let i = 0; i < total; i++) {
      ctx.fillStyle = i <= index ? theme.ink : withAlpha(theme.ink, 0.3);
      roundRect(ctx, x0 + i * (w + gap), 10, w, 2.5, 1.25);
      ctx.fill();
    }
  }

  function drawStoryFrame(ctx, o, kicker, footLeft) {
    const { theme, T } = o;
    drawStoryBars(ctx, theme, o.index, o.total);
    if (kicker) drawParts(ctx, [mono(kicker, 8.5, theme.ink, { spacing: LANG === 'zh' ? 0.1 : 0.18 })], 16, 35.5, 184, 'left');
    const a = { alpha: 0.75, spacing: LANG === 'zh' ? 0.06 : 0.12 };
    drawJustified(ctx, [[mono(footLeft, 8, theme.ink, a)], [mono(T.story.pageOf(o.index + 1, o.total), 8, theme.ink, a)]], 16, 200, 368.4, 12);
  }

  // Two big lines with one shared size; anchor = 'top' (y = top of the block) or 'bottom'.
  function drawTwoLines(ctx, lines, x, y, size, lh, maxW, align, anchor) {
    const k = commonK(ctx, lines, maxW);
    const s = size * k;
    const zh = LANG === 'zh';
    const off = s * (zh ? 0.38 : 0.36);
    const b1 = anchor === 'bottom' ? y - s * lh * 1.5 + off : y + (s * lh) / 2 + off;
    drawParts(ctx, lines[0], x, b1, Infinity, align, { k });
    drawParts(ctx, lines[1], x, b1 + s * lh, Infinity, align, { k });
  }

  function storyCover(ctx, o) {
    const C = Core();
    const { theme, T } = o;
    drawStoryFrame(ctx, o, T.story.coverKicker(o.year), T.story.coverFoot(C.groupDigits(o.stats.days || 0)));
    // The whole ring stays inside the frame, the year sits in its center, the title goes below it.
    drawRays(ctx, o, 108, 138, 58, 36, false);
    drawParts(ctx, [disp(String(o.year), 34, theme.ink, { spacing: -0.01 })], 108, 150, 92, 'center');
    const t = T.story.coverTitle;
    drawTwoLines(ctx, [[disp(t[0], 50, theme.ink)], [disp(t[1], 50, theme.accent)]], 16, 338, 50, LANG === 'zh' ? 1.08 : 0.84, 184, 'left', 'bottom');
  }

  function storySteps(ctx, o) {
    const C = Core();
    const { theme, T, stats, card } = o;
    drawStoryFrame(ctx, o, T.story.stepsKicker, T.url);
    const big = C.bigNumberParts(stats.steps_total || 0, LANG);
    drawParts(ctx, [disp(big.num, 98, theme.ink, { spacing: -0.02 })], 12, 188.5, 192, 'left');
    drawParts(ctx, [disp(T.story.stepsUnit(big.unit), 30, theme.ink)], 16, 237.8, 184, 'left');
    const lines = [];
    if (typeof card.distanceKm === 'number') {
      lines.push(T.story.stepsDistance(C.groupDigits(C.distanceIn(card.distanceKm, o.unit)), o.unit));
      const n = C.marathons(card.distanceKm);
      if (n >= 1) lines.push(T.story.stepsMarathons(n));
    }
    const sp = { weight: 700, spacing: LANG === 'zh' ? 0.06 : 0.1 };
    for (let i = 0; i < lines.length; i++) drawParts(ctx, [mono(lines[i], 9.5, theme.ink, sp)], 16, 262.5 + i * 14.25, 184, 'left');
  }

  function storyBest(ctx, o) {
    const C = Core();
    const { theme, T, card } = o;
    drawStoryFrame(ctx, o, T.story.bestKicker, T.url);
    const idx = card.bestDayIndex;
    if (idx === null || idx === undefined) return;
    const info = C.dayInfo(o.year, idx);

    // Desk calendar, tilted -4°
    ctx.save();
    ctx.translate(108, 164);
    ctx.rotate((-4 * Math.PI) / 180);
    setShadow(ctx, 'rgba(60,40,10,.22)', 0, 18, 40);
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, -80, -86, 160, 172, 14);
    ctx.fill();
    clearShadow(ctx);
    ctx.save();
    roundRect(ctx, -80, -86, 160, 172, 14);
    ctx.clip();
    ctx.fillStyle = theme.accent;
    ctx.fillRect(-80, -86, 160, 27);
    ctx.restore();
    drawParts(ctx, [mono(T.story.bestMonth(info.month), 12, '#ffffff', { weight: 700, spacing: LANG === 'zh' ? 0.12 : 0.3 })], 0, -86 + 17.8, 150, 'center');
    drawParts(ctx, [disp(String(info.day), 118, theme.ink, { spacing: -0.02 })], 0, -86 + 132.5, 150, 'center');
    drawParts(ctx, [mono(T.story.bestWeekday(info.weekday, o.year), 9, theme.sub, { spacing: LANG === 'zh' ? 0.1 : 0.2 })], 0, -86 + 160, 150, 'center');
    ctx.restore();

    drawParts(ctx, [mono(T.story.bestStepsLabel, 9, theme.sub, { spacing: LANG === 'zh' ? 0.06 : 0.14 })], 16, 280, 184, 'left');
    drawParts(ctx, [disp(C.groupDigits(card.dailySteps[idx]), 52, theme.ink)], 16, 330.4, 184, 'left');
  }

  function storyWorkouts(ctx, o) {
    const C = Core();
    const { theme, T, stats, card } = o;
    drawStoryFrame(ctx, o, T.story.workoutsKicker, T.url);
    drawParts(ctx, [disp(C.groupDigits(stats.workouts_count || 0), 112, theme.accent)], 14, 147.3, 188, 'left');
    drawParts(ctx, [disp(T.story.workoutsUnit, 30, theme.ink)], 16, 188, 184, 'left');

    const types = (card.workoutTypes || []).slice(0, 4);
    const rowH = 23.5;
    const gap = 9;
    const total = 9.5 + types.length * (rowH + gap);
    const top = 340 - total;
    const sp = { weight: 700, spacing: LANG === 'zh' ? 0.06 : 0.1 };
    const hours = Math.round((stats.workouts_time || 0) / 60);
    drawParts(ctx, [mono(T.story.workoutsHours(C.groupDigits(hours)), 9.5, theme.ink, Object.assign({ alpha: 0.75 }, sp))], 16, top + 8, 184, 'left');
    const maxCount = types.length ? types[0].count : 1;
    for (let i = 0; i < types.length; i++) {
      const rowTop = top + 9.5 + gap + i * (rowH + gap);
      drawParts(ctx, [mono(T.story.workoutRow(types[i].typeName, C.groupDigits(types[i].count)), 9.5, theme.ink, sp)], 16, rowTop + 8, 184, 'left');
      ctx.fillStyle = theme.accent;
      roundRect(ctx, 16, rowTop + 14.5, Math.max(9, (184 * types[i].count) / maxCount), 9, 4.5);
      ctx.fill();
    }
  }

  function storyPersona(ctx, o) {
    const { theme, T } = o;
    const zh = LANG === 'zh';
    drawStoryFrame(ctx, o, T.persona.chip(o.year), T.url);
    drawBloom(ctx, o, 161, 131, 250 / 300);
    const pl = personaLines(o);
    drawParts(ctx, [{ text: pl.eyebrow, size: zh ? 13 : 16, kind: 'serif', color: theme.ink }], 16, 217.6, 184, 'left');
    drawTwoLines(ctx, [[disp(pl.lines[0], zh ? 42 : 49, theme.ink)], [disp(pl.lines[1], zh ? 42 : 49, theme.accent)]], 14, 224, zh ? 42 : 49, zh ? 0.98 : 0.86, 188, 'left', 'top');

    // Traits joined with " · ", wrapped by whole trait, bottom-aligned
    const texts = traitTexts(o);
    const sp = { weight: 700, spacing: zh ? 0.04 : 0.08 };
    const lines = [];
    let cur = '';
    for (let i = 0; i < texts.length; i++) {
      const next = cur ? `${cur} · ${texts[i]}` : texts[i];
      const w = layoutParts(ctx, [mono(next, 9.5, theme.ink, sp)], 1).total;
      if (cur && w > 184) {
        lines.push(cur);
        cur = texts[i];
      } else {
        cur = next;
      }
    }
    if (cur) lines.push(cur);
    const last = 337.7;
    for (let i = 0; i < lines.length; i++) {
      drawParts(ctx, [mono(lines[i], 9.5, theme.ink, sp)], 16, last - (lines.length - 1 - i) * 14.25, 184, 'left');
    }
  }

  function storyEnd(ctx, o) {
    const { theme, T } = o;
    const zh = LANG === 'zh';
    drawStoryFrame(ctx, o, '', T.story.endFoot);
    if (iconReady(o.icon)) {
      ctx.save();
      setShadow(ctx, 'rgba(90,80,255,.5)', 0, 14, 40);
      ctx.fillStyle = theme.bg;
      roundRect(ctx, 72, 84, 72, 72, 17);
      ctx.fill();
      clearShadow(ctx);
      ctx.restore();
    }
    drawIcon(ctx, o.icon, 72, 84, 72, 17, theme);
    const t = T.story.endTitle;
    const size = zh ? 30 : 27;
    drawTwoLines(ctx, [[disp(t[0], size, theme.ink)], [disp(t[1], size, theme.accent)]], 108, 172, size, zh ? 1.12 : 0.95, 184, 'center', 'top');

    ctx.fillStyle = theme.ink;
    roundRect(ctx, 20, 250, 176, 27.5, 13.75);
    ctx.fill();
    drawParts(ctx, [mono(T.url, 9.5, theme.bg, { weight: 700, spacing: 0.06 })], 108, 267, 164, 'center');
    const sp = { spacing: zh ? 0.06 : 0.1 };
    drawParts(ctx, [mono(T.story.endLines[0], 8.5, theme.sub, sp)], 108, 301.8, 184, 'center');
    drawParts(ctx, [mono(T.story.endLines[1], 8.5, theme.sub, sp)], 108, 315.4, 184, 'center');
  }

  const STORY_DRAW = { cover: storyCover, steps: storySteps, best: storyBest, workouts: storyWorkouts, persona: storyPersona, end: storyEnd };

  function drawStory(canvas, opts) {
    const C = Core();
    const kind = STORY_DRAW[opts.kind] ? opts.kind : 'end';
    const look = STORY_LOOK[kind];
    const theme = THEMES[look.theme];
    const width = opts.width || 1080;
    const height = opts.height || 1920;
    const ctx = prepareCanvas(canvas, width, height);
    if (!ctx) return;

    LANG = opts.lang === 'zh' ? 'zh' : 'en';
    S = width / 216;
    const Hu = height / S;
    const o = {
      theme,
      T: Text()[LANG],
      year: opts.year,
      stats: opts.stats || {},
      card: opts.card,
      persona: opts.persona || null,
      unit: opts.unit === 'mi' ? 'mi' : 'km',
      icon: opts.iconImage || null,
      index: opts.index || 0,
      total: Math.max(1, opts.total || 1),
    };

    ctx.save();
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    paintBackground(ctx, theme, look.glows || null, 216, Hu);
    ctx.translate(0, (Hu - 384) / 2);
    const needsData = kind !== 'end';
    const ok = !needsData || (o.card && C.hasStepData(o.card) && (kind !== 'persona' || o.persona));
    if (ok) STORY_DRAW[kind](ctx, o);
    paintGrain(ctx, theme, width, height);
    setSpacing(ctx, 0);
    ctx.restore();
  }

  // CSS background for the color swatches in the page controls.
  function swatchCss(themeId) {
    const t = THEMES[themeId];
    if (!t) return '';
    if (t.swatch) return t.swatch;
    const layers = t.glows.map((g) => `radial-gradient(circle at ${g.x * 100}% ${g.y * 100}%, ${g.c}, ${withAlpha(g.c, 0)} ${Math.round((g.fade || 0.7) * 100)}%)`);
    layers.push(t.bg);
    return layers.join(', ');
  }

  /* ---------- bundled fonts ---------- */
  let cjkHeavyLoaded = false;
  let fontsPromise = null;

  function hasLocalFont(family, weight) {
    const ctx = root.document.createElement('canvas').getContext('2d');
    const probe = 'HdCard 0123 RQGS';
    ctx.font = `${weight} 72px monospace`;
    const base = ctx.measureText(probe).width;
    ctx.font = `${weight} 72px "${family}", monospace`;
    return ctx.measureText(probe).width !== base;
  }

  // Resolves to true when at least one bundled font was loaded, so the caller knows to draw again.
  function loadFonts(assetsBase, lang) {
    if (fontsPromise) return fontsPromise;
    if (isNode || !root.document || !root.document.fonts || typeof root.FontFace !== 'function') {
      fontsPromise = Promise.resolve(false);
      return fontsPromise;
    }
    const jobs = [];
    const add = (family, file, desc, done) => {
      const face = new root.FontFace(family, `url("${assetsBase}fonts/${file}")`, desc);
      jobs.push(face.load().then(() => {
        root.document.fonts.add(face);
        if (done) done();
        return true;
      }).catch(() => false));
    };
    if (!hasLocalFont('Avenir Next Condensed', 800)) add('HD Card Display', 'card-display.woff', { weight: '100 900' });
    if (lang !== 'zh' && !hasLocalFont('Didot', 400) && !hasLocalFont('Bodoni 72', 400)) {
      add('HD Card Serif', 'card-serif-italic.woff', { style: 'italic', weight: '100 900' });
    }
    if (lang === 'zh') add('HD Card CJK', 'card-cjk-heavy.woff', { weight: '100 900' }, () => { cjkHeavyLoaded = true; });
    fontsPromise = Promise.all(jobs).then((r) => r.some(Boolean));
    return fontsPromise;
  }

  const api = {
    THEMES,
    THEME_IDS,
    TEMPLATE_IDS,
    DEFAULT_THEME,
    STORY_LOOK,
    isChristmasSeason,
    defaultTheme,
    draw,
    drawStory,
    loadFonts,
    swatchCss,
    setCanvasFactory(fn) {
      canvasFactory = fn;
    },
  };

  if (isNode) {
    module.exports = api;
  } else {
    root.YearCardDraw = api;
  }
})(typeof self !== 'undefined' ? self : this);
