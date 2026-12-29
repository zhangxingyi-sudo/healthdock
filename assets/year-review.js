/* HealthDock Year in Review — 100% browser-local canvas card generator & UI.
 * Zero network calls, zero third-party libraries, zero external fonts.
 * Shared by en/tools/apple-health-year-in-review/ and zh/year-in-review/.
 */

(() => {
  'use strict';

  const isZh = /^zh/i.test(document.documentElement.lang || '');
  const locale = isZh ? 'zh-CN' : 'en-US';
  const mainEl = document.querySelector('main[data-worker]');
  const workerPath = mainEl ? mainEl.getAttribute('data-worker') : '../../../assets/health-worker.js';
  const worker = new Worker(workerPath);

  // Brand colors from assets/site.css (dark theme + brand accents)
  const PALETTE = {
    bgDark: '#0a1017',
    bgNavy: '#0b1b33',
    bgElev: '#111923',
    bgSubtle: '#182330',
    ink: '#eef3f8',
    ink2: '#9fb0c4',
    ink3: '#788ba1',
    line: '#223042',
    accentA: '#14c1b2',
    accentB: '#4f6bff',
  };

  const FONT_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", sans-serif';

  const MONTHS_EN = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const MONTHS_EN_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

  // Same official Apple Health workout translations as assets/health-worker.js
  const WORKOUT_ZH_BY_EN = {
    Archery: '射箭', Badminton: '羽毛球', Basketball: '篮球', Boxing: '拳击', Climbing: '攀岩',
    'Cross Training': '混合训练', Cycling: '骑行', Elliptical: '椭圆机',
    'Functional Strength Training': '功能性力量训练', Hiking: '徒步', 'Martial Arts': '武术',
    'Mind and Body': '身心训练', 'Preparation and Recovery': '热身与恢复', Rowing: '划船',
    Running: '跑步', Soccer: '足球', Squash: '壁球', 'Stair Climbing': '爬楼梯',
    Swimming: '游泳', 'Table Tennis': '乒乓球', Tennis: '网球',
    'Traditional Strength Training': '传统力量训练', Walking: '步行', Yoga: '瑜伽',
    'Core Training': '核心训练', Flexibility: '柔韧训练', HIIT: '高强度间歇训练',
    'Jump Rope': '跳绳', Pilates: '普拉提', 'Mixed Cardio': '混合有氧',
    'Fitness Gaming': '健身游戏', 'Cardio Dance': '有氧舞蹈', Pickleball: '匹克球',
    Cooldown: '整理放松', Other: '其他训练',
  };

  const COPY = isZh
    ? {
        cardTitle: (y) => `${y}健康回顾`,
        cardFooter: '浏览器生成·未上传 · gethealthdock.com',
        labels: {
          steps_total: '全年总步数',
          steps_avg: '日均步数',
          steps_best: '单日最高步数',
          distance_total: '步行跑步距离',
          energy_total: '活动能量',
          workouts_count: '训练次数',
          workouts_time: '训练总时长',
          workouts_top: '最常做的训练',
          workout_longest: '单次最长训练',
          active_month: '最活跃月份',
          workout_streak: '最长连续训练',
          sleep_avg: '每晚平均睡眠',
          rhr_q1_q4: '静息心率年初→末',
          hrv_q1_q4: 'HRV年初→末',
          days: '有记录天数',
        },
        streamingFile: (name) => `正在本地流式解析 ${name}…`,
        starting: '开始中…',
        generatingSample: '正在生成模拟演示数据…',
        sampleBadge: '示例',
        scanned: (n, mbps) => `已扫描 ${n.toLocaleString('zh-CN')} 条记录（${mbps.toFixed(1)} MB/s）`,
        mbProgress: (done, total, pct) => `${done} / ${total} MB（${pct}%）`,
        loadedSample: '已加载模拟演示数据',
        finishedLocal: (name) => `本地解析完成：${name}`,
        yearOption: (y, d) => `${y}（${d} 天）`,
        noYearData: '未找到可用的年度健康记录。',
      }
    : {
        cardTitle: (y) => `My ${y} in Health`,
        cardFooter: 'Made in browser, no upload · gethealthdock.com',
        labels: {
          steps_total: 'Total Steps',
          steps_avg: 'Avg Daily Steps',
          steps_best: 'Top Step Day',
          distance_total: 'Total Distance',
          energy_total: 'Active Energy',
          workouts_count: 'Total Workouts',
          workouts_time: 'Workout Time',
          workouts_top: 'Top Workout Type',
          workout_longest: 'Longest Workout',
          active_month: 'Most Active Month',
          workout_streak: 'Workout Streak',
          sleep_avg: 'Average Sleep',
          rhr_q1_q4: 'Resting HR Q1→Q4',
          hrv_q1_q4: 'HRV Q1→Q4',
          days: 'Days Recorded',
        },
        streamingFile: (name) => `Streaming ${name} locally…`,
        starting: 'Starting…',
        generatingSample: 'Generating synthetic demo dataset…',
        sampleBadge: 'Sample',
        scanned: (n, mbps) => `Scanned ${n.toLocaleString('en-US')} records (${mbps.toFixed(1)} MB/s)`,
        mbProgress: (done, total, pct) => `${done} / ${total} MB (${pct}%)`,
        loadedSample: 'Loaded synthetic sample data',
        finishedLocal: (name) => `Finished streaming ${name} locally`,
        yearOption: (y, d) => `${y} (${d} days)`,
        noYearData: 'No health records found in this file.',
      };

  const METRIC_ORDER = [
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
    'days',
  ];

  const DEFAULT_ON = new Set([
    'steps_total',
    'steps_best',
    'distance_total',
    'workouts_count',
    'active_month',
    'workout_streak',
  ]);

  const MAX_SELECTED = 6;

  // DOM elements
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const chooseFileBtn = document.getElementById('chooseFileBtn');
  const sampleBtn = document.getElementById('sampleBtn');
  const errorBox = document.getElementById('errorBox');
  const progressWrap = document.getElementById('progressWrap');
  const progressFill = document.getElementById('progressFill');
  const progressStatus = document.getElementById('progressStatus');
  const progressStats = document.getElementById('progressStats');
  const outputPanel = document.getElementById('outputPanel');
  const yearSelect = document.getElementById('yearSelect');
  const size45Btn = document.getElementById('size45Btn');
  const size916Btn = document.getElementById('size916Btn');
  const unitMiBtn = document.getElementById('unitMiBtn');
  const unitKmBtn = document.getElementById('unitKmBtn');
  const cardCanvas = document.getElementById('cardCanvas');
  const saveBtn = document.getElementById('saveBtn');
  const shareBtn = document.getElementById('shareBtn');
  const metricToggles = document.getElementById('metricToggles');
  const limitHint = document.getElementById('limitHint');

  // New share-card styles (assets/year-card-*.js). "Classic" is the original card drawn by drawClassic().
  const YCT = window.YearCardText ? window.YearCardText[isZh ? 'zh' : 'en'] : null;
  const YCC = window.YearCardCore || null;
  const YCD = window.YearCardDraw || null;
  const cardsReady = Boolean(YCT && YCC && YCD);
  const ycPickers = document.getElementById('ycPickers');
  const yrLayout = document.querySelector('.yr-layout');
  const brandIcon = document.querySelector('.topbar .brand img');
  const STYLE_IDS = ['orbit', 'poster', 'persona', 'classic'];
  const styleButtons = {};
  const themeButtons = {};
  const pageDate = new Date();
  const isHolidaySeason = Boolean(cardsReady && typeof YCD.isChristmasSeason === 'function' && YCD.isChristmasSeason(pageDate));
  let classicThumbSource = null;
  let cardStyle = isHolidaySeason ? 'orbit' : 'classic';
  let styleTouched = false;
  let cardTheme = isHolidaySeason ? 'christmas' : 'midnight';
  let themeTouched = false;
  let ycPreThemes = null;
  const preThemeButtons = [];
  const heroSampleItems = [];
  let heroChristmasCanvas = null;
  let heroSampleReview = null;
  let heroSamplePersona = null;
  let pendingScrollToCard = false;
  let pendingResetMode = null;
  let activeSource = 'none'; // 'none' | 'sample' | 'personal'
  let isBusy = false;
  let currentCard = null;
  let currentPersona = null;
  // Story set (vertical slides)
  const ycStories = document.getElementById('ycStories');
  const previewCol = document.querySelector('.yr-preview-col');
  const storyItems = [];
  let storiesBtn = null;
  let includeEndCard = true;

  // State
  let currentYear = pageDate.getFullYear();
  let availableYears = [];
  let currentStats = null;
  let selectedIds = new Set();
  let hasCustomizedSelection = false;
  let pendingInitialYearPick = false;
  let cardSize = '4:5';
  let distUnit = isZh ? 'km' : 'mi';
  let pendingLoadMeta = null;
  let loadedMeta = null;

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.add('visible');
  }

  function clearError() {
    errorBox.textContent = '';
    errorBox.classList.remove('visible');
  }

  function canNativeSharePng() {
    if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' || typeof File !== 'function') {
      return false;
    }
    try {
      const probe = new File([new Uint8Array(1)], 'health-year.png', { type: 'image/png' });
      return navigator.canShare({ files: [probe] }) === true;
    } catch {
      return false;
    }
  }

  if (shareBtn && canNativeSharePng()) {
    shareBtn.hidden = false;
  }

  function pickDefaultYear(years, refYear) {
    if (!Array.isArray(years) || !years.length) return refYear;
    const current = years.find((item) => item.year === refYear);
    if (current && current.days >= 30) return refYear;
    let recent = null;
    let best = years[0];
    for (let i = 0; i < years.length; i++) {
      if (years[i].days >= 30 && (!recent || years[i].year > recent.year)) recent = years[i];
      if (years[i].days > best.days || (years[i].days === best.days && years[i].year > best.year)) {
        best = years[i];
      }
    }
    return (recent || best).year;
  }

  function formatDuration(minutes) {
    const total = Math.max(0, Math.round(minutes));
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (isZh) {
      if (h > 0 && m > 0) return `${h.toLocaleString(locale)}小时 ${m}分`;
      if (h > 0) return `${h.toLocaleString(locale)}小时`;
      return `${m}分`;
    }
    if (h > 0 && m > 0) return `${h.toLocaleString(locale)}h ${m}m`;
    if (h > 0) return `${h.toLocaleString(locale)}h`;
    return `${m}m`;
  }

  function formatMonthDay(ymd) {
    if (!ymd || ymd.length < 10) return '';
    const m = Number(ymd.slice(5, 7));
    const d = Number(ymd.slice(8, 10));
    if (!Number.isFinite(m) || !Number.isFinite(d) || m < 1 || m > 12) return '';
    if (isZh) return `${m}月${d}日`;
    return `${MONTHS_EN_SHORT[m - 1]} ${d}`;
  }

  function formatWorkoutType(typeName) {
    if (!typeName) return isZh ? '其他训练' : 'Other';
    return isZh ? (WORKOUT_ZH_BY_EN[typeName] || typeName) : typeName;
  }

  function formatStatDisplay(id, stats) {
    const val = stats[id];
    if (val === undefined || val === null) return null;

    switch (id) {
      case 'steps_total':
        return { main: Math.round(val).toLocaleString(locale), sub: '' };
      case 'steps_avg':
        return { main: Math.round(val).toLocaleString(locale), sub: '' };
      case 'steps_best':
        return {
          main: Math.round(val.value).toLocaleString(locale),
          sub: formatMonthDay(val.date),
        };
      case 'distance_total': {
        const useMiles = !isZh && distUnit === 'mi';
        const num = useMiles ? val * 0.621371 : val;
        const formatted = num >= 100
          ? Math.round(num).toLocaleString(locale)
          : num.toLocaleString(locale, { maximumFractionDigits: 1 });
        const unitText = isZh ? '公里' : (useMiles ? 'mi' : 'km');
        return { main: `${formatted} ${unitText}`, sub: '' };
      }
      case 'energy_total':
        return { main: `${Math.round(val).toLocaleString(locale)} kcal`, sub: '' };
      case 'workouts_count':
        return { main: Math.round(val).toLocaleString(locale), sub: '' };
      case 'workouts_time':
        return { main: formatDuration(val), sub: '' };
      case 'workouts_top':
        return {
          main: formatWorkoutType(val.typeName),
          sub: isZh ? `${val.count.toLocaleString(locale)} 次` : `${val.count.toLocaleString(locale)}×`,
        };
      case 'workout_longest': {
        const parts = [formatWorkoutType(val.typeName), formatMonthDay(val.date)].filter(Boolean);
        return {
          main: formatDuration(val.minutes),
          sub: parts.join(' · '),
        };
      }
      case 'active_month': {
        const monthText = isZh ? `${val.month}月` : (MONTHS_EN[val.month - 1] || String(val.month));
        const avgStr = Math.round(val.avgSteps).toLocaleString(locale);
        return {
          main: monthText,
          sub: isZh ? `日均 ${avgStr}` : `${avgStr} / day`,
        };
      }
      case 'workout_streak': {
        const n = Math.round(val);
        return {
          main: isZh ? `${n.toLocaleString(locale)} 天` : `${n.toLocaleString(locale)} ${n === 1 ? 'day' : 'days'}`,
          sub: '',
        };
      }
      case 'sleep_avg':
        return {
          main: formatDuration(val.minutes),
          sub: isZh ? `${val.nights.toLocaleString(locale)} 晚` : `${val.nights.toLocaleString(locale)} nights`,
        };
      case 'rhr_q1_q4':
        return {
          main: `${Math.round(val.q1)}→${Math.round(val.q4)} bpm`,
          sub: '',
        };
      case 'hrv_q1_q4':
        return {
          main: `${Math.round(val.q1)}→${Math.round(val.q4)} ms`,
          sub: '',
        };
      case 'days':
        return { main: Math.round(val).toLocaleString(locale), sub: '' };
      default:
        return null;
    }
  }

  function getAvailableMetricIds(stats) {
    if (!stats) return [];
    return METRIC_ORDER.filter((id) => stats[id] !== undefined && stats[id] !== null);
  }

  function initSelectionForStats(stats) {
    const avail = getAvailableMetricIds(stats);
    const availSet = new Set(avail);
    if (!hasCustomizedSelection) {
      selectedIds = new Set();
      for (const id of avail) {
        if (DEFAULT_ON.has(id) && selectedIds.size < MAX_SELECTED) {
          selectedIds.add(id);
        }
      }
    } else {
      const next = new Set();
      for (const id of selectedIds) {
        if (availSet.has(id)) next.add(id);
      }
      selectedIds = next;
    }
  }

  function renderYearSelect() {
    yearSelect.innerHTML = '';
    availableYears.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = String(item.year);
      opt.textContent = COPY.yearOption(item.year, item.days);
      if (item.year === currentYear) opt.selected = true;
      yearSelect.appendChild(opt);
    });
  }

  function renderToggles() {
    metricToggles.innerHTML = '';
    if (!currentStats) return;
    const avail = getAvailableMetricIds(currentStats);

    avail.forEach((id) => {
      const display = formatStatDisplay(id, currentStats);
      if (!display) return;
      const label = document.createElement('label');
      label.className = 'yr-toggle-item';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = id;
      cb.checked = selectedIds.has(id);

      const textWrap = document.createElement('span');
      textWrap.className = 'yr-toggle-text';

      const nameEl = document.createElement('span');
      nameEl.className = 'yr-toggle-label';
      nameEl.textContent = COPY.labels[id] || id;

      const valEl = document.createElement('span');
      valEl.className = 'yr-toggle-val';
      valEl.textContent = display.sub ? `${display.main} · ${display.sub}` : display.main;

      textWrap.appendChild(nameEl);
      textWrap.appendChild(valEl);
      label.appendChild(cb);
      label.appendChild(textWrap);

      cb.addEventListener('change', () => {
        if (cb.checked) {
          if (selectedIds.size >= MAX_SELECTED) {
            cb.checked = false;
            limitHint.hidden = false;
            return;
          }
          selectedIds.add(id);
          hasCustomizedSelection = true;
          limitHint.hidden = true;
        } else {
          selectedIds.delete(id);
          hasCustomizedSelection = true;
          limitHint.hidden = true;
        }
        drawCard();
      });

      metricToggles.appendChild(label);
    });
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function fitFont(ctx, text, weight, maxPx, minPx, maxWidth) {
    let size = maxPx;
    while (size > minPx) {
      ctx.font = `${weight} ${size}px ${FONT_STACK}`;
      if (ctx.measureText(text).width <= maxWidth) return size;
      size -= 2;
    }
    ctx.font = `${weight} ${minPx}px ${FONT_STACK}`;
    return minPx;
  }

  function drawClassic(canvas, tall) {
    if (!canvas) return;
    const W = 1080;
    const H = tall ? 1920 : 1350;
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Dark gradient background using site.css brand colors
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, PALETTE.bgDark);
    bgGrad.addColorStop(0.52, PALETTE.bgNavy);
    bgGrad.addColorStop(1, PALETTE.bgElev);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Soft ambient brand glows
    const glowA = ctx.createRadialGradient(W * 0.16, H * 0.12, 20, W * 0.16, H * 0.12, W * 0.68);
    glowA.addColorStop(0, 'rgba(20, 193, 178, 0.22)');
    glowA.addColorStop(1, 'rgba(20, 193, 178, 0)');
    ctx.fillStyle = glowA;
    ctx.fillRect(0, 0, W, H);

    const glowB = ctx.createRadialGradient(W * 0.88, H * 0.86, 20, W * 0.88, H * 0.86, W * 0.72);
    glowB.addColorStop(0, 'rgba(79, 107, 255, 0.24)');
    glowB.addColorStop(1, 'rgba(79, 107, 255, 0)');
    ctx.fillStyle = glowB;
    ctx.fillRect(0, 0, W, H);

    // Top accent bar
    const barGrad = ctx.createLinearGradient(0, 0, W, 0);
    barGrad.addColorStop(0, PALETTE.accentA);
    barGrad.addColorStop(1, PALETTE.accentB);
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, W, 12);

    const padX = 68;
    const innerW = W - padX * 2;
    const isTall = H === 1920;

    // 2. Top main title (C1, >= 64px at 1080 width)
    const titleText = COPY.cardTitle(currentYear);
    const titleY = isTall ? 176 : 138;
    const titleSize = fitFont(ctx, titleText, '700', isTall ? 84 : 78, 44, innerW);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${titleSize}px ${FONT_STACK}`;
    ctx.fillText(titleText, W / 2, titleY);

    // Short accent underline beneath title
    const lineW = 148;
    ctx.fillStyle = barGrad;
    drawRoundedRect(ctx, (W - lineW) / 2, titleY + (isTall ? 66 : 56), lineW, 6, 3);
    ctx.fill();

    // 3. Selected stats in a 2-column grid (only drawn if >= 1 item selected)
    const activeItems = currentStats
      ? METRIC_ORDER
          .filter((id) => selectedIds.has(id) && currentStats[id] !== undefined && currentStats[id] !== null)
          .map((id) => ({
            id,
            label: COPY.labels[id] || id,
            display: formatStatDisplay(id, currentStats),
          }))
          .filter((item) => item.display)
      : [];

    const footerY = H - (isTall ? 92 : 74);

    if (activeItems.length > 0) {
      const gridTop = isTall ? 320 : 254;
      const gridBottom = footerY - (isTall ? 110 : 88);
      const gridH = gridBottom - gridTop;

      const cols = 2;
      const rows = Math.ceil(activeItems.length / cols);
      const gapX = 28;
      const gapY = isTall ? 34 : 26;
      const maxRowH = isTall ? 420 : 320;
      const cellH = Math.min(maxRowH, (gridH - gapY * (rows - 1)) / rows);
      const totalGridH = cellH * rows + gapY * (rows - 1);
      const startY = gridTop + (gridH - totalGridH) / 2;
      const colW = (innerW - gapX) / 2;

      for (let i = 0; i < activeItems.length; i++) {
        const item = activeItems[i];
        const row = Math.floor(i / cols);
        const col = i % cols;
        const isLastLone = i === activeItems.length - 1 && activeItems.length % 2 === 1;

        const x = isLastLone ? padX : padX + col * (colW + gapX);
        const w = isLastLone ? innerW : colW;
        const y = startY + row * (cellH + gapY);

        // Card container
        drawRoundedRect(ctx, x, y, w, cellH, 28);
        ctx.fillStyle = 'rgba(24, 35, 48, 0.74)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(159, 176, 196, 0.22)';
        ctx.stroke();

        // Subtle left accent stripe inside card
        const stripeGrad = ctx.createLinearGradient(x, y, x, y + cellH);
        stripeGrad.addColorStop(0, PALETTE.accentA);
        stripeGrad.addColorStop(1, PALETTE.accentB);
        drawRoundedRect(ctx, x + 22, y + 28, 6, cellH - 56, 3);
        ctx.fillStyle = stripeGrad;
        ctx.fill();

        const contentX = x + 52;
        const contentW = w - 82;
        const hasSub = Boolean(item.display.sub);

        // Big number (>= 88px base; shrinks cleanly if needed, never truncates)
        const valBasePx = isLastLone ? 104 : (rows <= 2 ? 96 : 92);
        const valPx = fitFont(ctx, item.display.main, '700', valBasePx, 26, contentW);

        // Label (>= 34px base; shrinks cleanly if needed)
        const labelPx = fitFont(ctx, item.label, '600', 36, 24, contentW);

        // Optional sub-detail
        const subPx = hasSub ? fitFont(ctx, item.display.sub, '500', 30, 22, contentW) : 0;

        // Vertical positioning inside cell
        const gapValLabel = isTall ? 20 : 14;
        const gapLabelSub = isTall ? 14 : 10;
        const blockH = valPx + gapValLabel + labelPx + (hasSub ? gapLabelSub + subPx : 0);
        let cursorY = y + (cellH - blockH) / 2;

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        // Draw big number
        ctx.font = `700 ${valPx}px ${FONT_STACK}`;
        ctx.fillStyle = PALETTE.ink;
        ctx.fillText(item.display.main, contentX, cursorY);
        cursorY += valPx + gapValLabel;

        // Draw C2 label
        ctx.font = `600 ${labelPx}px ${FONT_STACK}`;
        ctx.fillStyle = PALETTE.ink2;
        ctx.fillText(item.label, contentX, cursorY);
        cursorY += labelPx;

        // Draw sub-detail (date / nights / count / avg)
        if (hasSub) {
          cursorY += gapLabelSub;
          ctx.font = `500 ${subPx}px ${FONT_STACK}`;
          ctx.fillStyle = PALETTE.accentA;
          ctx.fillText(item.display.sub, contentX, cursorY);
        }
      }
    }

    // 4. Bottom footer (C3, >= 28px at 1080 width)
    ctx.strokeStyle = 'rgba(159, 176, 196, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padX, footerY - 38);
    ctx.lineTo(W - padX, footerY - 38);
    ctx.stroke();

    const footerPx = fitFont(ctx, COPY.cardFooter, '500', 30, 22, innerW);
    ctx.font = `500 ${footerPx}px ${FONT_STACK}`;
    ctx.fillStyle = PALETTE.ink2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(COPY.cardFooter, W / 2, footerY);
  }

  /* ---------- new card styles: Orbit / Poster / Persona ---------- */
  function cardAvailability() {
    if (!cardsReady || !currentCard) return { orbit: 'no_steps', poster: 'no_steps', persona: 'no_steps', classic: null };
    return YCC.templateAvailability(currentCard, currentPersona);
  }

  function activeStyle() {
    return cardAvailability()[cardStyle] ? 'classic' : cardStyle;
  }

  function firstThemedStyle(avail) {
    const ids = ['orbit', 'poster', 'persona'];
    for (let i = 0; i < ids.length; i++) {
      if (!avail[ids[i]]) return ids[i];
    }
    return 'classic';
  }

  function orderedThemeIds() {
    if (!cardsReady) return [];
    if (!isHolidaySeason) return YCD.THEME_IDS.slice();
    return ['christmas'].concat(YCD.THEME_IDS.filter((id) => id !== 'christmas'));
  }

  function themeFor(style) {
    if (themeTouched) return cardTheme;
    if (typeof YCD.defaultTheme === 'function') return YCD.defaultTheme(style, pageDate);
    return YCD.DEFAULT_THEME[style];
  }

  function newCardOptions(style, w, h) {
    return {
      template: style,
      theme: themeFor(style),
      lang: isZh ? 'zh' : 'en',
      unit: distUnit,
      year: currentYear,
      stats: currentStats || {},
      card: currentCard,
      persona: currentPersona,
      width: w,
      height: h,
      iconImage: brandIcon,
    };
  }

  function drawCard() {
    if (!cardCanvas) return;
    const stories = cardSize === 'stories';
    if (previewCol) previewCol.classList.toggle('yc-story-mode', stories);
    if (ycStories) ycStories.hidden = !stories;
    if (stories) {
      drawStories();
      renderPickers();
      return;
    }
    const tall = cardSize === '9:16';
    const style = activeStyle();
    if (style === 'classic') {
      drawClassic(cardCanvas, tall);
    } else {
      YCD.draw(cardCanvas, newCardOptions(style, 1080, tall ? 1920 : 1350));
    }
    cardCanvas.classList.toggle('is-tall', tall);
    renderPickers();
  }

  function drawThumb(id, canvas) {
    if (!currentStats) return;
    if (id === 'classic') {
      if (!classicThumbSource) classicThumbSource = document.createElement('canvas');
      drawClassic(classicThumbSource, false);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(classicThumbSource, 0, 0, canvas.width, canvas.height);
      return;
    }
    YCD.draw(canvas, newCardOptions(id, canvas.width, canvas.height));
  }

  function renderPickers() {
    if (!cardsReady || !ycPickers) return;
    const avail = cardAvailability();
    const style = activeStyle();
    STYLE_IDS.forEach((id) => {
      const item = styleButtons[id];
      if (!item) return;
      const reason = avail[id];
      item.btn.disabled = Boolean(reason);
      item.btn.setAttribute('aria-pressed', id === style ? 'true' : 'false');
      item.note.textContent = reason ? YCT.ui.reasons[reason] : '';
      item.note.hidden = !reason;
      drawThumb(id, item.canvas);
    });
    const themeLocked = style === 'classic' || cardSize === 'stories';
    YCD.THEME_IDS.forEach((id) => {
      const btn = themeButtons[id];
      if (!btn) return;
      btn.disabled = themeLocked;
      btn.setAttribute('aria-pressed', !themeLocked && themeFor(style) === id ? 'true' : 'false');
    });
    if (storiesBtn) storiesBtn.disabled = !storiesAvailable();
    if (yrLayout) yrLayout.classList.toggle('yc-solo', style !== 'classic' || cardSize === 'stories');
  }

  function pickStyle(id) {
    if (cardAvailability()[id]) return;
    cardStyle = id;
    styleTouched = true;
    if (cardSize === 'stories') setSizeState('4:5');
    drawCard();
  }

  function pickTheme(id) {
    if (activeStyle() === 'classic') return;
    cardTheme = id;
    themeTouched = true;
    drawCard();
  }

  function drawHeroChristmasSample() {
    if (!heroChristmasCanvas || !cardsReady) return;
    if (!heroSampleReview) {
      if (typeof window.buildSyntheticYear !== 'function' || typeof window.computeYearReview !== 'function') return;
      heroSampleReview = window.computeYearReview(window.buildSyntheticYear(), 2026);
      heroSamplePersona = YCC.computePersona(heroSampleReview.card, heroSampleReview.stats);
    }
    YCD.draw(heroChristmasCanvas, {
      template: 'orbit',
      theme: 'christmas',
      lang: isZh ? 'zh' : 'en',
      unit: isZh ? 'km' : 'mi',
      year: 2026,
      stats: heroSampleReview.stats,
      card: heroSampleReview.card,
      persona: heroSamplePersona,
      width: 720,
      height: 900,
      iconImage: brandIcon,
    });
  }

  function canPreviewSample() {
    return !isBusy && activeSource !== 'personal';
  }

  function syncEntryControls() {
    if (chooseFileBtn) chooseFileBtn.disabled = isBusy;
    if (fileInput) fileInput.disabled = isBusy;
    if (sampleBtn) sampleBtn.disabled = isBusy;
    if (yearSelect) yearSelect.disabled = isBusy && pendingResetMode !== null;
    if (dropzone) {
      dropzone.classList.toggle('is-busy', isBusy);
      if (isBusy) dropzone.classList.remove('dragover');
    }

    const showPre = !isBusy && activeSource === 'none' && (!outputPanel || !outputPanel.classList.contains('visible'));
    if (ycPreThemes) ycPreThemes.hidden = !showPre;
    preThemeButtons.forEach((btn) => {
      btn.disabled = !showPre;
    });

    const allowHero = canPreviewSample();
    heroSampleItems.forEach((item) => {
      const { fig, labelText } = item;
      if (allowHero) {
        fig.classList.add('yr-sample-btn');
        fig.setAttribute('role', 'button');
        fig.setAttribute('tabindex', '0');
        fig.setAttribute('aria-label', YCT.ui.samplePreviewLabel(labelText));
      } else {
        if (document.activeElement === fig && typeof fig.blur === 'function') fig.blur();
        fig.classList.remove('yr-sample-btn');
        fig.removeAttribute('role');
        fig.removeAttribute('tabindex');
        fig.removeAttribute('aria-label');
        fig.removeAttribute('title');
      }
    });
  }

  function previewWithSample(opts) {
    if (!canPreviewSample()) return;
    const o = opts || {};
    if (o.style) {
      cardStyle = o.style;
      styleTouched = true;
    } else {
      styleTouched = false;
    }
    if (o.theme) {
      cardTheme = o.theme;
      themeTouched = true;
    } else {
      themeTouched = false;
    }
    if (cardSize === 'stories') setSizeState('4:5');

    if (activeSource === 'sample' && currentStats) {
      if (!o.style && activeStyle() === 'classic') {
        const nextStyle = firstThemedStyle(cardAvailability());
        if (nextStyle !== 'classic') cardStyle = nextStyle;
      }
      drawCard();
      if (o.scroll && outputPanel) outputPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    isBusy = true;
    pendingResetMode = 'samplePreview';
    pendingScrollToCard = Boolean(o.scroll);
    clearError();
    pendingInitialYearPick = true;
    limitHint.hidden = true;
    syncEntryControls();
    progressWrap.classList.add('visible');
    progressFill.style.width = '60%';
    progressStatus.textContent = COPY.generatingSample;
    progressStats.textContent = COPY.sampleBadge;
    worker.postMessage({ action: 'sampleYear' });
  }

  function buildPreThemes() {
    if (!cardsReady) return;
    const controlsEl = document.querySelector('.tool-controls');
    if (!controlsEl || !controlsEl.parentNode) return;
    const bar = document.createElement('div');
    bar.className = 'yc-pre-themes';
    const label = document.createElement('span');
    label.className = 'yc-pre-label';
    label.textContent = isHolidaySeason ? YCT.ui.preHintHoliday : YCT.ui.preHint;
    const list = document.createElement('div');
    list.className = 'yc-pre-list';
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', YCT.ui.themeLabel);
    orderedThemeIds().forEach((id) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = id === 'christmas' ? 'yc-pre-chip is-festive' : 'yc-pre-chip';
      const dot = document.createElement('i');
      dot.style.background = YCD.swatchCss(id);
      dot.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      text.textContent = YCT.ui.themes[id];
      btn.appendChild(dot);
      btn.appendChild(text);
      btn.addEventListener('click', () => previewWithSample({ theme: id, scroll: true }));
      list.appendChild(btn);
      preThemeButtons.push(btn);
    });
    bar.appendChild(label);
    bar.appendChild(list);
    controlsEl.parentNode.insertBefore(bar, controlsEl.nextSibling);
    ycPreThemes = bar;
  }

  function initHeroSamples() {
    if (!cardsReady) return;
    const figs = document.querySelectorAll('.yr-samples .yr-sample');
    if (!figs.length) return;
    const specs = [
      { style: 'orbit', theme: isHolidaySeason ? 'christmas' : 'midnight', liveChristmas: isHolidaySeason },
      { style: 'poster', theme: 'sunset', liveChristmas: false },
      { style: 'persona', theme: 'cobalt', liveChristmas: false },
      { style: 'orbit', theme: 'paper', liveChristmas: false },
    ];
    figs.forEach((fig, idx) => {
      const spec = specs[idx];
      if (!spec) return;
      const cap = fig.querySelector('figcaption');
      if (spec.liveChristmas && typeof window.buildSyntheticYear === 'function' && typeof window.computeYearReview === 'function') {
        const img = fig.querySelector('img');
        const canvas = document.createElement('canvas');
        canvas.width = 720;
        canvas.height = 900;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', YCT.ui.sampleChristmasAlt);
        if (img) {
          img.hidden = true;
          fig.insertBefore(canvas, img);
        } else {
          fig.insertBefore(canvas, cap || null);
        }
        if (cap) cap.textContent = YCT.ui.sampleCaption(YCT.ui.styles.orbit, YCT.ui.themes.christmas);
        heroChristmasCanvas = canvas;
        drawHeroChristmasSample();
      }
      const labelText = cap ? cap.textContent.trim() : YCT.ui.styles[spec.style];
      heroSampleItems.push({ fig, spec, labelText });
      const open = () => {
        if (!canPreviewSample()) return;
        previewWithSample({ style: spec.style, theme: spec.theme, scroll: true });
      };
      fig.addEventListener('click', open);
      fig.addEventListener('keydown', (ev) => {
        if (!canPreviewSample()) return;
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          open();
        }
      });
    });
  }

  function makePickerGroup(label, listClass) {
    const group = document.createElement('div');
    group.className = 'yc-group';
    const title = document.createElement('span');
    title.className = 'yc-group-label';
    title.textContent = label;
    const list = document.createElement('div');
    list.className = listClass;
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', label);
    group.appendChild(title);
    group.appendChild(list);
    ycPickers.appendChild(group);
    return list;
  }

  function buildPickers() {
    if (!cardsReady || !ycPickers) return;
    ycPickers.hidden = false;
    const styleList = makePickerGroup(YCT.ui.styleLabel, 'yc-style-list');
    STYLE_IDS.forEach((id) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'yc-style';
      btn.setAttribute('aria-pressed', 'false');
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 160;
      canvas.setAttribute('aria-hidden', 'true');
      const name = document.createElement('span');
      name.className = 'yc-style-name';
      name.textContent = YCT.ui.styles[id];
      const note = document.createElement('span');
      note.className = 'yc-style-note';
      note.hidden = true;
      btn.appendChild(canvas);
      btn.appendChild(name);
      btn.appendChild(note);
      btn.addEventListener('click', () => pickStyle(id));
      styleList.appendChild(btn);
      styleButtons[id] = { btn, canvas, note };
    });
    const themeList = makePickerGroup(YCT.ui.themeLabel, 'yc-theme-list');
    orderedThemeIds().forEach((id) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'yc-swatch';
      btn.setAttribute('aria-pressed', 'false');
      const chip = document.createElement('i');
      chip.style.background = YCD.swatchCss(id);
      const name = document.createElement('span');
      name.textContent = YCT.ui.themes[id];
      btn.appendChild(chip);
      btn.appendChild(name);
      btn.addEventListener('click', () => pickTheme(id));
      themeList.appendChild(btn);
      themeButtons[id] = btn;
    });
    buildPreThemes();
    initHeroSamples();
    syncEntryControls();
    if (brandIcon && !brandIcon.complete) {
      brandIcon.addEventListener('load', () => {
        drawHeroChristmasSample();
        if (currentStats) drawCard();
      }, { once: true });
    }
  }

  // New data for the selected year: default style prioritizes a skinnable main card (Orbit), otherwise Classic.
  function syncCardData(data) {
    currentCard = cardsReady && data.card ? data.card : null;
    currentPersona = currentCard ? YCC.computePersona(currentCard, currentStats) : null;
    const avail = cardAvailability();
    if (!styleTouched || avail[cardStyle]) cardStyle = firstThemedStyle(avail);
    if (cardSize === 'stories' && !storiesAvailable()) setSizeState('4:5');
  }

  /* ---------- story set: vertical slides + end card ---------- */
  function storiesAvailable() {
    return Boolean(cardsReady && currentCard && YCC.hasStepData(currentCard));
  }

  // Prefilled text for the system share sheet, built from the same numbers the cards show.
  function buildShareText() {
    const st = currentStats || {};
    const km = currentCard && typeof currentCard.distanceKm === 'number' ? currentCard.distanceKm : null;
    const unit = isZh ? 'km' : distUnit;
    const unitName = isZh ? ' 公里' : unit === 'mi' ? ' mi' : ' km';
    let persona = null;
    if (currentPersona) {
      const lines = YCT.persona.title[currentPersona.id](currentPersona.params || {});
      persona = isZh ? lines.join('') : lines.map((w) => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
    }
    return YCT.ui.shareText({
      year: currentYear,
      days: YCC.groupDigits(st.days || 0),
      steps: YCC.groupDigits(st.steps_total || 0),
      distance: km !== null ? YCC.groupDigits(YCC.distanceIn(km, unit)) + unitName : null,
      marathons: km !== null ? YCC.marathons(km) : 0,
      workouts: st.workouts_count || 0,
      persona,
    });
  }

  function currentStoryKinds() {
    return YCC.storyKinds(currentCard, currentStats || {}, currentPersona, includeEndCard);
  }

  function drawStories() {
    const kinds = currentStoryKinds();
    storyItems.forEach((item, i) => {
      item.el.hidden = i >= kinds.length;
      if (i >= kinds.length) return;
      YCD.drawStory(item.canvas, {
        kind: kinds[i],
        index: i,
        total: kinds.length,
        lang: isZh ? 'zh' : 'en',
        unit: distUnit,
        year: currentYear,
        stats: currentStats || {},
        card: currentCard,
        persona: currentPersona,
        iconImage: brandIcon,
        width: 1080,
        height: 1920,
      });
    });
  }

  function storyFileName(i) {
    return `healthdock-${currentYear}-${i + 1}.png`;
  }

  function canvasBlob(canvas) {
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
  }

  function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function saveStory(i) {
    if (!currentStats) return;
    drawStories();
    const blob = await canvasBlob(storyItems[i].canvas);
    if (blob) downloadBlob(blob, storyFileName(i));
  }

  async function saveAllStories() {
    if (!currentStats) return;
    drawStories();
    const count = currentStoryKinds().length;
    const blobs = await Promise.all(storyItems.slice(0, count).map((item) => canvasBlob(item.canvas)));
    const files = [];
    blobs.forEach((blob, i) => {
      if (blob) files.push(new File([blob], storyFileName(i), { type: 'image/png' }));
    });
    if (!files.length) return;
    let shareFiles = false;
    try {
      shareFiles = typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files }) === true;
    } catch {
      shareFiles = false;
    }
    if (shareFiles) {
      try {
        await navigator.share({ files, text: buildShareText() });
      } catch (err) {
        if (err && err.name !== 'AbortError') showError(err.message || String(err));
      }
      return;
    }
    files.forEach((file, i) => setTimeout(() => downloadBlob(file, file.name), i * 400));
  }

  function buildStories() {
    if (!cardsReady || !ycStories || !size45Btn || !size45Btn.parentNode) return;
    storiesBtn = document.createElement('button');
    storiesBtn.type = 'button';
    storiesBtn.className = 'tab-btn yc-tab';
    storiesBtn.setAttribute('data-size', 'stories');
    storiesBtn.setAttribute('aria-pressed', 'false');
    storiesBtn.textContent = YCT.ui.stories;
    storiesBtn.disabled = true;
    storiesBtn.addEventListener('click', () => setSize('stories'));
    size45Btn.parentNode.appendChild(storiesBtn);

    const strip = document.createElement('div');
    strip.className = 'yc-story-strip';
    for (let i = 0; i < 6; i++) {
      const fig = document.createElement('figure');
      fig.className = 'yc-story';
      fig.hidden = true;
      const canvas = document.createElement('canvas');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary btn-sm';
      btn.textContent = YCT.ui.saveOne;
      btn.addEventListener('click', () => saveStory(i));
      fig.appendChild(canvas);
      fig.appendChild(btn);
      strip.appendChild(fig);
      storyItems.push({ el: fig, canvas });
    }

    const bar = document.createElement('div');
    bar.className = 'btn-row yc-story-bar';
    const saveAll = document.createElement('button');
    saveAll.type = 'button';
    saveAll.className = 'btn btn-primary btn-sm';
    saveAll.textContent = YCT.ui.saveAll;
    saveAll.addEventListener('click', () => saveAllStories());
    const label = document.createElement('label');
    label.className = 'yc-check';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = true;
    cb.addEventListener('change', () => {
      includeEndCard = cb.checked;
      drawCard();
    });
    label.appendChild(cb);
    label.appendChild(document.createTextNode(YCT.ui.includeEnd));
    bar.appendChild(saveAll);
    bar.appendChild(label);

    ycStories.appendChild(strip);
    ycStories.appendChild(bar);
  }

  function setSizeState(nextSize) {
    cardSize = nextSize;
    size45Btn.classList.toggle('active', nextSize === '4:5');
    size45Btn.setAttribute('aria-pressed', nextSize === '4:5' ? 'true' : 'false');
    size916Btn.classList.toggle('active', nextSize === '9:16');
    size916Btn.setAttribute('aria-pressed', nextSize === '9:16' ? 'true' : 'false');
    if (storiesBtn) {
      storiesBtn.classList.toggle('active', nextSize === 'stories');
      storiesBtn.setAttribute('aria-pressed', nextSize === 'stories' ? 'true' : 'false');
    }
  }

  function setSize(nextSize) {
    if (nextSize === 'stories' && !storiesAvailable()) return;
    setSizeState(nextSize);
    drawCard();
  }

  function setDistUnit(nextUnit) {
    distUnit = nextUnit;
    if (unitMiBtn && unitKmBtn) {
      unitMiBtn.classList.toggle('active', nextUnit === 'mi');
      unitMiBtn.setAttribute('aria-pressed', nextUnit === 'mi' ? 'true' : 'false');
      unitKmBtn.classList.toggle('active', nextUnit === 'km');
      unitKmBtn.setAttribute('aria-pressed', nextUnit === 'km' ? 'true' : 'false');
    }
    renderToggles();
    drawCard();
  }

  // File & sample triggers
  function startFile(file) {
    if (!file || isBusy) return;
    isBusy = true;
    pendingResetMode = 'file';
    clearError();
    pendingScrollToCard = false;
    pendingInitialYearPick = true;
    limitHint.hidden = true;
    syncEntryControls();
    progressWrap.classList.add('visible');
    progressFill.style.width = '2%';
    progressStatus.textContent = COPY.streamingFile(file.name);
    progressStats.textContent = COPY.starting;
    worker.postMessage({ action: 'parse', file, windowDays: 90, profile: '', lang: isZh ? 'zh' : 'en' });
  }

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    fileInput.value = '';
    if (file) startFile(file);
  });

  if (chooseFileBtn) {
    chooseFileBtn.addEventListener('click', () => {
      if (isBusy) return;
      fileInput.value = '';
      fileInput.click();
    });
  }

  ['dragenter', 'dragover'].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      if (!isBusy) dropzone.classList.add('dragover');
    });
  });
  ['dragleave', 'drop'].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
    });
  });
  dropzone.addEventListener('drop', (e) => {
    if (isBusy) return;
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      startFile(e.dataTransfer.files[0]);
    }
  });

  sampleBtn.addEventListener('click', () => {
    if (isBusy) return;
    isBusy = true;
    pendingResetMode = 'sampleBtn';
    clearError();
    pendingScrollToCard = false;
    pendingInitialYearPick = true;
    limitHint.hidden = true;
    syncEntryControls();
    progressWrap.classList.add('visible');
    progressFill.style.width = '60%';
    progressStatus.textContent = COPY.generatingSample;
    progressStats.textContent = COPY.sampleBadge;
    worker.postMessage({ action: 'sampleYear' });
  });

  yearSelect.addEventListener('change', () => {
    if (isBusy) return;
    const picked = Number(yearSelect.value);
    if (!Number.isInteger(picked)) return;
    isBusy = true;
    pendingInitialYearPick = false;
    currentYear = picked;
    limitHint.hidden = true;
    syncEntryControls();
    worker.postMessage({ action: 'yearReview', year: currentYear, lang: isZh ? 'zh' : 'en' });
  });

  size45Btn.addEventListener('click', () => setSize('4:5'));
  size916Btn.addEventListener('click', () => setSize('9:16'));
  if (unitMiBtn) unitMiBtn.addEventListener('click', () => setDistUnit('mi'));
  if (unitKmBtn) unitKmBtn.addEventListener('click', () => setDistUnit('km'));

  saveBtn.addEventListener('click', () => {
    if (!currentStats) return;
    drawCard();
    cardCanvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `health-year-${currentYear}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  });

  if (shareBtn) {
    shareBtn.addEventListener('click', () => {
      if (!currentStats || typeof navigator.share !== 'function') return;
      drawCard();
      cardCanvas.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], `health-year-${currentYear}.png`, { type: 'image/png' });
        try {
          if (!navigator.canShare || navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file] });
          }
        } catch (err) {
          if (err && err.name !== 'AbortError') {
            showError(err.message || String(err));
          }
        }
      }, 'image/png');
    });
  }

  buildPickers();
  buildStories();

  // Bundled card fonts load in the background; cards already on screen are drawn again once they arrive.
  if (cardsReady && typeof YCD.loadFonts === 'function') {
    YCD.loadFonts(workerPath.replace(/[^/]*$/, ''), isZh ? 'zh' : 'en').then((loaded) => {
      if (!loaded) return;
      drawHeroChristmasSample();
      if (!currentStats) return;
      renderPickers();
      drawCard();
      if (cardSize === 'stories') drawStories();
    });
  }

  worker.onmessage = (e) => {
    const data = e.data || {};
    if (data.type === 'progress') {
      progressFill.style.width = data.percent + '%';
      const doneMB = (data.doneBytes / (1024 * 1024)).toFixed(1);
      const totalMB = (data.totalBytes / (1024 * 1024)).toFixed(1);
      progressStatus.textContent = COPY.scanned(data.recordsScanned, data.mbPerSec);
      progressStats.textContent = COPY.mbProgress(doneMB, totalMB, data.percent);
    } else if (data.type === 'done') {
      progressFill.style.width = '100%';
      progressStatus.textContent = data.isSample
        ? COPY.loadedSample
        : COPY.finishedLocal(data.summary.sourceLabel);
      progressStats.textContent = '100%';
      if (pendingResetMode === 'file' || pendingResetMode === 'sampleBtn') {
        hasCustomizedSelection = false;
        styleTouched = false;
        themeTouched = false;
      } else if (pendingResetMode === 'samplePreview') {
        hasCustomizedSelection = false;
      }
      pendingResetMode = null;
      pendingLoadMeta = {
        isSample: Boolean(data.isSample),
        dateBounds: data.dateBounds || null,
      };
      const refYear = pageDate.getFullYear();
      worker.postMessage({ action: 'yearReview', year: refYear, lang: isZh ? 'zh' : 'en' });
    } else if (data.type === 'yearReview') {
      availableYears = Array.isArray(data.years) ? data.years : [];
      if (pendingLoadMeta) {
        loadedMeta = {
          hasData: true,
          isSample: pendingLoadMeta.isSample,
          dateBounds: pendingLoadMeta.dateBounds,
          years: availableYears.slice(),
        };
        pendingLoadMeta = null;
        window.dispatchEvent(new CustomEvent('hd:dataset-loaded', { detail: loadedMeta }));
      }
      if (!availableYears.length) {
        currentStats = null;
        currentCard = null;
        currentPersona = null;
        activeSource = 'none';
        isBusy = false;
        pendingInitialYearPick = false;
        pendingScrollToCard = false;
        outputPanel.classList.remove('visible');
        syncEntryControls();
        showError(COPY.noYearData);
        return;
      }

      if (pendingInitialYearPick) {
        pendingInitialYearPick = false;
        const chosen = pickDefaultYear(availableYears, pageDate.getFullYear());
        if (chosen !== data.year) {
          worker.postMessage({ action: 'yearReview', year: chosen, lang: isZh ? 'zh' : 'en' });
          return;
        }
      }

      currentYear = data.year;
      currentStats = data.stats || {};
      activeSource = loadedMeta && loadedMeta.isSample ? 'sample' : 'personal';
      isBusy = false;
      syncCardData(data);
      initSelectionForStats(currentStats);
      renderYearSelect();
      renderToggles();
      outputPanel.classList.add('visible');
      syncEntryControls();
      drawCard();
      window.dispatchEvent(new CustomEvent('hd:year-card-ready', {
        detail: { isSample: activeSource === 'sample' },
      }));
      if (pendingScrollToCard) {
        pendingScrollToCard = false;
        outputPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } else if (data.type === 'fullReport') {
      window.dispatchEvent(new CustomEvent('hd:full-report', { detail: data.report }));
    } else if (data.type === 'error') {
      isBusy = false;
      pendingResetMode = null;
      pendingLoadMeta = null;
      pendingInitialYearPick = false;
      pendingScrollToCard = false;
      progressWrap.classList.remove('visible');
      syncEntryControls();
      showError(data.message);
      window.dispatchEvent(new CustomEvent('hd:worker-error', { detail: { message: data.message } }));
    }
  };

  window.__hdYearReview = {
    getDatasetState: () => loadedMeta,
    requestFullReport: () => worker.postMessage({ action: 'fullReport' }),
    showError,
  };
})();
