/* HealthDock Full Report — 100% browser-local multi-year report renderer & purchase UI.
 * Zero network calls (licensing handled exclusively by assets/unlock.js).
 * All DOM updates use textContent / DOM APIs (no innerHTML).
 * Shared by en/tools/apple-health-year-in-review/ and zh/year-in-review/.
 */

(() => {
  'use strict';

  const slot = document.getElementById('full-report-slot');
  if (!slot) return;

  const isZh = /^zh/i.test(document.documentElement.lang || '');
  const locale = isZh ? 'zh-CN' : 'en-US';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const MONTHS_EN = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const MONTHS_EN_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];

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

  // Labels matching year-review.js for yearly stat cards
  const REVIEW_LABELS = isZh
    ? {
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
      }
    : {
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
      };

  const REVIEW_ORDER = [
    'days',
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
  ];

  // Exact copy from task spec G1, G2, G3 and legal-final.md L4
  const COPY = isZh
    ? {
        // G1
        blockTitle: '完整报告',
        blockDesc: '用同一份导出文件生成一份多年 PDF 报告：每年一页、多年趋势、训练汇总，以及一页近 90 天与你本人基线的对比表。',
        coversYears: (n, from, to) => (n === 1 ? `你的文件覆盖 1 年（${from}）。` : `你的文件覆盖 ${n} 年（${from}–${to}）。`),
        sampleWatermark: '示例预览',
        sampleExpand: '查看完整示例',
        sampleCollapse: '收起示例',
        sampleMoreYears: (from, to) => `示例里 ${from} 到 ${to} 年各有一页这样的内容，这里没有展开。`,
        generateBtn: '生成完整报告',
        printBtn: '存为 PDF',
        // G2
        reportTitle: 'Apple 健康数据报告',
        dataRange: (from, to) => `数据范围：${from} 至 ${to}`,
        generatedDate: (date) => `生成日期：${date}`,
        disclaimer: '数字来自你自己的 Apple 健康导出文件，不是医疗建议。',
        trendsTitle: '多年趋势',
        yearTitle: (year) => `${year} 年`,
        byMonthTitle: '按月',
        workoutsTitle: '训练汇总',
        recentTitle: '近 90 天与你的基线',
        colRecent: '近 90 天',
        colBaseline: '此前 12 个月',
        colDiff: '差值',
        metrics: {
          stepsAvg: '日均步数',
          distance: '步行跑步距离',
          workouts: '训练次数',
          workoutTime: '训练总时长',
          sleep: '平均睡眠',
          rhr: '静息心率',
          hrv: 'HRV',
          workoutsPerWeek: '每周训练次数',
        },
        headers: {
          year: '年份',
          type: '类型',
          count: '次数',
          time: '时长',
        },
        footer: '在浏览器本地生成 · gethealthdock.com',
        // G3
        termsLink: '服务条款',
        refundLink: '退款政策',
        priceLine: '网页版完整报告：$6.99 一次性购买。',
        // L4
        finePrint: [
          '一次性购买，无订阅，包含后续报告功能更新。',
          '付款由登记销售方 Dodo Payments 处理，税费在结账页显示。',
          '购买后 14 天内发邮件即可无理由全额退款。',
          '健康导出文件留在浏览器本地不上传；解锁时仅发送授权码和本机随机设备标识。',
          '报告只展示统计数字，不提供医疗建议；如有健康疑问请咨询医生。',
        ],
        buyBtn: '解锁完整报告 — $6.99',
        alreadyPurchased: '已购买？输入授权码',
        keyPlaceholder: '粘贴你的授权码',
        unlockBtn: '解锁',
        unlockSuccess: '完整报告已在当前浏览器解锁。',
        returnToTabHint: '如果付款前已经在另一个标签页载入了导出文件，回到那个标签页就能直接生成报告，不用重新选择文件。',
        returningLockedHint: '若已付款，请勿重复购买。可在此输入邮件中的授权码。',
        invalidKey: '授权码无效，请核对确认邮件中的授权码，或发邮件至 support@gethealthdock.com。',
        limitReached: '该授权码已达到 5 个浏览器或设备的激活上限，发邮件至 support@gethealthdock.com 即可重置。',
        comingSoon: '暂未开放',
        // Minimal neutral UI copy (not in G or L4)
        verifyFailed: '验证失败，请稍后重试。',
        verifying: '验证中…',
        loadFileFirst: '请先选择导出文件，或点击「先看示例数据」。',
        noQualifyingYears: '未找到记录满 30 天的年份。',
        // Entry lines outside the block
        entryTopText: '卡片免费。也可生成多年完整报告 PDF（$6.99 一次性），',
        entryTopSep: '',
        entryTopLink: '查看说明 ↓',
        entryCardYears: (n) => `你的文件里有 ${n} 年的记录。看看完整报告 ↓`,
        entryCardSample: '换成你自己的文件，还可以生成多年的完整报告 ↓',
      }
    : {
        // G1
        blockTitle: 'Full Report',
        blockDesc: 'A multi-year PDF report from the same file: one page per year, multi-year trends, a workout summary, and a table comparing your last 90 days with your own baseline.',
        coversYears: (n, from, to) => (n === 1 ? `Your file covers 1 year (${from}).` : `Your file covers ${n} years (${from}–${to}).`),
        sampleWatermark: 'Sample preview',
        sampleExpand: 'See the full sample report',
        sampleCollapse: 'Collapse the sample',
        sampleMoreYears: (from, to) => `The sample has one page like this for each year, ${from} to ${to}. They are not shown here.`,
        generateBtn: 'Generate Full Report',
        printBtn: 'Save as PDF',
        // G2
        reportTitle: 'Apple Health Report',
        dataRange: (from, to) => `Data from ${from} to ${to}`,
        generatedDate: (date) => `Generated ${date}`,
        disclaimer: 'Numbers from your own Apple Health export. Not medical advice.',
        trendsTitle: 'Multi-year trends',
        yearTitle: (year) => String(year),
        byMonthTitle: 'By month',
        workoutsTitle: 'Workouts',
        recentTitle: 'Last 90 days vs. your baseline',
        colRecent: 'Last 90 days',
        colBaseline: 'Previous 12 months',
        colDiff: 'Difference',
        metrics: {
          stepsAvg: 'Avg daily steps',
          distance: 'Total distance',
          workouts: 'Workouts',
          workoutTime: 'Workout time',
          sleep: 'Average sleep',
          rhr: 'Resting HR',
          hrv: 'HRV',
          workoutsPerWeek: 'Workouts per week',
        },
        headers: {
          year: 'Year',
          type: 'Type',
          count: 'Count',
          time: 'Time',
        },
        footer: 'Generated locally in your browser · gethealthdock.com',
        // G3
        termsLink: 'Terms of Service',
        refundLink: 'Refund Policy',
        priceLine: 'Full Report on the web: $6.99 one-time.',
        // L4
        finePrint: [
          'One-time purchase. No subscription. Includes future updates.',
          'Processed by Dodo Payments (Merchant of Record). Applicable local taxes are shown at checkout.',
          'Full refund within 14 days of purchase, no reason needed.',
          'Your export file is never uploaded; unlocking sends only your license key and a random local device ID.',
          'Numbers and charts only, not medical advice. Consult a doctor for health questions.',
        ],
        buyBtn: 'Unlock Full Report — $6.99',
        alreadyPurchased: 'Already purchased? Enter license key',
        keyPlaceholder: 'Paste your license key',
        unlockBtn: 'Unlock',
        unlockSuccess: 'Full Report unlocked on this browser.',
        returnToTabHint: 'If you loaded your export in another tab before paying, go back to that tab to generate the report. No need to pick the file again.',
        returningLockedHint: 'If you already paid, please do not purchase again. Enter the license key from your confirmation email below.',
        invalidKey: 'Invalid license key. Check your confirmation email or contact support@gethealthdock.com.',
        limitReached: 'This license key has reached its 5-device limit. Email support@gethealthdock.com to have it reset.',
        comingSoon: 'Coming Soon',
        // Minimal neutral UI copy (not in G or L4)
        verifyFailed: 'Verification failed. Please try again.',
        verifying: 'Verifying…',
        loadFileFirst: 'Load an export file or click Try Sample Data first.',
        noQualifyingYears: 'No year with at least 30 days of data found.',
        // Entry lines outside the block
        entryTopText: 'The card is free. You can also build a multi-year Full Report (PDF) from the same file ($6.99 one-time).',
        entryTopSep: ' ',
        entryTopLink: 'See what\'s in it ↓',
        entryCardYears: (n) => (n === 1
          ? 'Your file has 1 year of records. See the Full Report ↓'
          : `Your file has ${n} years of records. See the Full Report ↓`),
        entryCardSample: 'With your own file you can also get a multi-year Full Report ↓',
      };

  const TERMS_HREF = slot.getAttribute('data-terms-href') || '../../terms.html';
  const REFUND_HREF = slot.getAttribute('data-refund-href') || '../../refund.html';

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      const keys = Object.keys(attrs);
      for (let i = 0; i < keys.length; i++) {
        node.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function todayYmd() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatInt(n) {
    if (n === null || n === undefined || !Number.isFinite(n)) return '—';
    return Math.round(n).toLocaleString(locale);
  }

  function formatDecimal(n, digits) {
    if (n === null || n === undefined || !Number.isFinite(n)) return '—';
    return n.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  function formatDistance(km) {
    if (km === null || km === undefined || !Number.isFinite(km)) return '—';
    const val = isZh ? km : km * 0.621371;
    const formatted = val >= 100
      ? Math.round(val).toLocaleString(locale)
      : val.toLocaleString(locale, { maximumFractionDigits: 1 });
    return isZh ? `${formatted} 公里` : `${formatted} mi`;
  }

  function formatDuration(minutes) {
    if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) return '—';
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

  function formatSignedDurationDiff(diffMin) {
    if (diffMin === null || diffMin === undefined || !Number.isFinite(diffMin)) return '—';
    const rounded = Math.round(diffMin);
    if (rounded === 0) return isZh ? '0分' : '0m';
    const sign = rounded > 0 ? '+' : '−';
    return sign + formatDuration(Math.abs(rounded));
  }

  function formatSignedNumber(val, digits, unit) {
    if (val === null || val === undefined || !Number.isFinite(val)) return '—';
    const factor = Math.pow(10, digits);
    const rounded = Math.round(val * factor) / factor;
    const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
    const absStr = Math.abs(rounded).toLocaleString(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    return unit ? `${sign}${absStr} ${unit}` : `${sign}${absStr}`;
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

  function formatReviewStat(id, stats) {
    const val = stats[id];
    if (val === undefined || val === null) return null;
    switch (id) {
      case 'steps_total':
        return { main: Math.round(val).toLocaleString(locale), sub: '' };
      case 'steps_avg':
        return { main: Math.round(val).toLocaleString(locale), sub: '' };
      case 'steps_best':
        return { main: Math.round(val.value).toLocaleString(locale), sub: formatMonthDay(val.date) };
      case 'distance_total':
        return { main: formatDistance(val), sub: '' };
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
        return { main: formatDuration(val.minutes), sub: parts.join(' · ') };
      }
      case 'active_month': {
        const monthText = isZh ? `${val.month}月` : (MONTHS_EN[val.month - 1] || String(val.month));
        const avgStr = Math.round(val.avgSteps).toLocaleString(locale);
        return { main: monthText, sub: isZh ? `日均 ${avgStr}` : `${avgStr} / day` };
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
        return { main: `${Math.round(val.q1)}→${Math.round(val.q4)} bpm`, sub: '' };
      case 'hrv_q1_q4':
        return { main: `${Math.round(val.q1)}→${Math.round(val.q4)} ms`, sub: '' };
      case 'days':
        return { main: Math.round(val).toLocaleString(locale), sub: '' };
      default:
        return null;
    }
  }

  /* ---- Local Inline SVG Chart Builders (null values left blank, never drawn as 0) ---- */

  function buildLineSvg(points, opts) {
    // points: Array<{ label: string, value: number | null }>
    const W = opts.width || 320;
    const H = opts.height || 104;
    const padL = 36;
    const padR = 12;
    const padT = 12;
    const padB = 22;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const svg = svgEl('svg', {
      viewBox: `0 0 ${W} ${H}`,
      class: 'fr-svg',
      role: 'img',
      'aria-label': opts.title || '',
    });

    const validVals = [];
    for (let i = 0; i < points.length; i++) {
      if (points[i].value !== null && Number.isFinite(points[i].value)) {
        validVals.push(points[i].value);
      }
    }

    // Baseline grid line
    svg.appendChild(svgEl('line', {
      x1: padL, y1: padT + plotH, x2: padL + plotW, y2: padT + plotH,
      class: 'fr-svg-axis',
    }));

    const n = points.length;
    function xPos(idx) {
      if (n <= 1) return padL + plotW / 2;
      return padL + (idx / (n - 1)) * plotW;
    }

    if (validVals.length > 0) {
      let minV = Math.min(...validVals);
      let maxV = Math.max(...validVals);
      if (opts.zeroBased && minV > 0) minV = 0;
      if (maxV === minV) {
        const pad = maxV === 0 ? 1 : Math.abs(maxV) * 0.15;
        minV = opts.zeroBased ? 0 : minV - pad;
        maxV = maxV + pad;
      } else {
        const span = maxV - minV;
        if (!opts.zeroBased) minV -= span * 0.1;
        maxV += span * 0.1;
      }

      const yPos = (val) => padT + plotH - ((val - minV) / (maxV - minV)) * plotH;

      // Top reference line
      svg.appendChild(svgEl('line', {
        x1: padL, y1: padT, x2: padL + plotW, y2: padT,
        class: 'fr-svg-grid',
      }));

      // Y-axis max/min labels
      const fmtY = opts.formatTick || ((v) => Math.round(v).toLocaleString(locale));
      svg.appendChild(svgEl('text', {
        x: padL - 5, y: padT + 4, 'text-anchor': 'end', class: 'fr-svg-tick',
      }, fmtY(maxV)));
      svg.appendChild(svgEl('text', {
        x: padL - 5, y: padT + plotH, 'text-anchor': 'end', class: 'fr-svg-tick',
      }, fmtY(minV)));

      // Draw contiguous line segments, breaking on null
      let seg = [];
      const flushSeg = () => {
        if (seg.length >= 2) {
          const d = seg.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
          svg.appendChild(svgEl('path', { d, class: 'fr-svg-line', fill: 'none' }));
        }
        seg = [];
      };

      for (let i = 0; i < n; i++) {
        const v = points[i].value;
        if (v === null || !Number.isFinite(v)) {
          flushSeg();
        } else {
          seg.push({ x: xPos(i), y: yPos(v) });
        }
      }
      flushSeg();

      // Dots at non-null points
      for (let i = 0; i < n; i++) {
        const v = points[i].value;
        if (v === null || !Number.isFinite(v)) continue;
        svg.appendChild(svgEl('circle', {
          cx: xPos(i).toFixed(1),
          cy: yPos(v).toFixed(1),
          r: n <= 6 ? 3.2 : 2.4,
          class: 'fr-svg-dot',
        }));
      }
    }

    // X-axis labels (thin out if many)
    const step = n > 8 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      if (i % step !== 0 && i !== n - 1) continue;
      svg.appendChild(svgEl('text', {
        x: xPos(i).toFixed(1),
        y: H - 5,
        'text-anchor': 'middle',
        class: 'fr-svg-tick',
      }, points[i].label));
    }

    return svg;
  }

  function buildBarSvg(points, opts) {
    // points: Array<{ label: string, value: number | null }>
    const W = opts.width || 320;
    const H = opts.height || 104;
    const padL = 36;
    const padR = 8;
    const padT = 12;
    const padB = 22;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const svg = svgEl('svg', {
      viewBox: `0 0 ${W} ${H}`,
      class: 'fr-svg',
      role: 'img',
      'aria-label': opts.title || '',
    });

    svg.appendChild(svgEl('line', {
      x1: padL, y1: padT + plotH, x2: padL + plotW, y2: padT + plotH,
      class: 'fr-svg-axis',
    }));

    const validVals = [];
    for (let i = 0; i < points.length; i++) {
      if (points[i].value !== null && Number.isFinite(points[i].value)) {
        validVals.push(points[i].value);
      }
    }

    const n = points.length || 1;
    const slotW = plotW / n;
    const barW = Math.max(4, slotW * 0.62);

    if (validVals.length > 0) {
      let maxV = Math.max(...validVals);
      if (maxV <= 0) maxV = 1;
      const fmtY = opts.formatTick || ((v) => Math.round(v).toLocaleString(locale));

      svg.appendChild(svgEl('line', {
        x1: padL, y1: padT, x2: padL + plotW, y2: padT,
        class: 'fr-svg-grid',
      }));
      svg.appendChild(svgEl('text', {
        x: padL - 5, y: padT + 4, 'text-anchor': 'end', class: 'fr-svg-tick',
      }, fmtY(maxV)));
      svg.appendChild(svgEl('text', {
        x: padL - 5, y: padT + plotH, 'text-anchor': 'end', class: 'fr-svg-tick',
      }, '0'));

      for (let i = 0; i < points.length; i++) {
        const v = points[i].value;
        // Leave null months completely empty (never draw a bar for null)
        if (v === null || !Number.isFinite(v) || v <= 0) continue;
        const h = Math.max(1.5, (v / maxV) * plotH);
        const x = padL + i * slotW + (slotW - barW) / 2;
        const y = padT + plotH - h;
        svg.appendChild(svgEl('rect', {
          x: x.toFixed(1),
          y: y.toFixed(1),
          width: barW.toFixed(1),
          height: h.toFixed(1),
          rx: 2,
          class: 'fr-svg-bar',
        }));
      }
    }

    for (let i = 0; i < points.length; i++) {
      const cx = padL + i * slotW + slotW / 2;
      svg.appendChild(svgEl('text', {
        x: cx.toFixed(1),
        y: H - 5,
        'text-anchor': 'middle',
        class: 'fr-svg-tick',
      }, points[i].label));
    }

    return svg;
  }

  /* ---- Report Page Builders ---- */

  function buildPageFooter() {
    return el('div', 'fr-page-footer', COPY.footer);
  }

  function buildCoverPage(report) {
    const page = el('section', 'fr-page fr-cover-page');
    page.appendChild(el('h2', 'fr-cover-title', COPY.reportTitle));
    const meta = el('div', 'fr-cover-meta');
    if (report.range && report.range.from && report.range.to) {
      meta.appendChild(el('p', 'fr-cover-line', COPY.dataRange(report.range.from, report.range.to)));
    }
    meta.appendChild(el('p', 'fr-cover-line', COPY.generatedDate(todayYmd())));
    page.appendChild(meta);
    page.appendChild(el('p', 'fr-cover-disclaimer', COPY.disclaimer));
    page.appendChild(buildPageFooter());
    return page;
  }

  function buildTrendPage(report) {
    const page = el('section', 'fr-page');
    page.appendChild(el('h3', 'fr-page-title', COPY.trendsTitle));

    const tableWrap = el('div', 'fr-table-wrap');
    const table = el('table', 'fr-table');
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    const cols = [
      COPY.headers.year,
      COPY.metrics.stepsAvg,
      COPY.metrics.distance,
      COPY.metrics.workouts,
      COPY.metrics.workoutTime,
      COPY.metrics.sleep,
      COPY.metrics.rhr,
      COPY.metrics.hrv,
    ];
    cols.forEach((c) => headRow.appendChild(el('th', '', c)));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    report.trend.forEach((row) => {
      const tr = document.createElement('tr');
      tr.appendChild(el('td', '', String(row.year)));
      tr.appendChild(el('td', '', row.stepsAvg !== null ? formatInt(row.stepsAvg) : '—'));
      tr.appendChild(el('td', '', row.distanceKm !== null ? formatDistance(row.distanceKm) : '—'));
      tr.appendChild(el('td', '', formatInt(row.workouts)));
      tr.appendChild(el('td', '', row.workouts > 0 ? formatDuration(row.workoutMin) : '—'));
      tr.appendChild(el('td', '', row.sleepAvgMin !== null ? formatDuration(row.sleepAvgMin) : '—'));
      tr.appendChild(el('td', '', row.rhrAvg !== null ? `${formatDecimal(row.rhrAvg, 1)} bpm` : '—'));
      tr.appendChild(el('td', '', row.hrvAvg !== null ? `${formatDecimal(row.hrvAvg, 1)} ms` : '—'));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    tableWrap.appendChild(table);
    page.appendChild(tableWrap);

    // One sparkline per metric
    const chartDefs = [
      {
        title: COPY.metrics.stepsAvg,
        getVal: (r) => r.stepsAvg,
        zeroBased: true,
        formatTick: (v) => Math.round(v).toLocaleString(locale),
      },
      {
        title: COPY.metrics.distance,
        getVal: (r) => (r.distanceKm === null ? null : (isZh ? r.distanceKm : r.distanceKm * 0.621371)),
        zeroBased: true,
        formatTick: (v) => `${Math.round(v).toLocaleString(locale)}`,
      },
      {
        title: COPY.metrics.workouts,
        getVal: (r) => r.workouts,
        zeroBased: true,
        formatTick: (v) => String(Math.round(v)),
      },
      {
        title: COPY.metrics.workoutTime,
        getVal: (r) => (r.workouts > 0 ? r.workoutMin / 60 : null),
        zeroBased: true,
        formatTick: (v) => `${Math.round(v)}${isZh ? 'h' : 'h'}`,
      },
      {
        title: COPY.metrics.sleep,
        getVal: (r) => (r.sleepAvgMin === null ? null : r.sleepAvgMin / 60),
        zeroBased: false,
        formatTick: (v) => `${v.toFixed(1)}h`,
      },
      {
        title: COPY.metrics.rhr,
        getVal: (r) => r.rhrAvg,
        zeroBased: false,
        formatTick: (v) => `${Math.round(v)}`,
      },
      {
        title: COPY.metrics.hrv,
        getVal: (r) => r.hrvAvg,
        zeroBased: false,
        formatTick: (v) => `${Math.round(v)}`,
      },
    ];

    const grid = el('div', 'fr-charts-grid');
    chartDefs.forEach((def) => {
      const card = el('div', 'fr-chart-card');
      card.appendChild(el('div', 'fr-chart-title', def.title));
      const pts = report.trend.map((r) => ({
        label: String(r.year),
        value: def.getVal(r),
      }));
      card.appendChild(buildLineSvg(pts, {
        title: def.title,
        zeroBased: def.zeroBased,
        formatTick: def.formatTick,
      }));
      grid.appendChild(card);
    });
    if (report.trend.length > 1) page.appendChild(grid);
    page.appendChild(buildPageFooter());
    return page;
  }

  function buildYearPage(yearEntry) {
    const page = el('section', 'fr-page');
    page.appendChild(el('h3', 'fr-page-title', COPY.yearTitle(yearEntry.year)));

    // Yearly stats using review
    const statGrid = el('div', 'fr-stat-grid');
    const stats = yearEntry.review || {};
    REVIEW_ORDER.forEach((id) => {
      const display = formatReviewStat(id, stats);
      if (!display) return;
      const item = el('div', 'fr-stat-item');
      item.appendChild(el('div', 'fr-stat-label', REVIEW_LABELS[id] || id));
      item.appendChild(el('div', 'fr-stat-val', display.main));
      if (display.sub) {
        item.appendChild(el('div', 'fr-stat-sub', display.sub));
      }
      statGrid.appendChild(item);
    });
    page.appendChild(statGrid);

    // 5 monthly charts
    page.appendChild(el('h4', 'fr-sub-title', COPY.byMonthTitle));
    const months = yearEntry.months || [];
    const monthLabel = (m) => (isZh ? `${m}月` : MONTHS_EN_SHORT[m - 1]);

    const chartGrid = el('div', 'fr-charts-grid');

    const stepsCard = el('div', 'fr-chart-card');
    stepsCard.appendChild(el('div', 'fr-chart-title', COPY.metrics.stepsAvg));
    stepsCard.appendChild(buildBarSvg(
      months.map((m) => ({ label: monthLabel(m.month), value: m.stepsAvg })),
      { title: COPY.metrics.stepsAvg, formatTick: (v) => Math.round(v).toLocaleString(locale) }
    ));
    chartGrid.appendChild(stepsCard);

    const woCard = el('div', 'fr-chart-card');
    woCard.appendChild(el('div', 'fr-chart-title', COPY.metrics.workouts));
    woCard.appendChild(buildBarSvg(
      months.map((m) => ({ label: monthLabel(m.month), value: m.workouts })),
      { title: COPY.metrics.workouts, formatTick: (v) => String(Math.round(v)) }
    ));
    chartGrid.appendChild(woCard);

    const sleepCard = el('div', 'fr-chart-card');
    sleepCard.appendChild(el('div', 'fr-chart-title', COPY.metrics.sleep));
    sleepCard.appendChild(buildLineSvg(
      months.map((m) => ({ label: monthLabel(m.month), value: m.sleepAvgMin === null ? null : m.sleepAvgMin / 60 })),
      { title: COPY.metrics.sleep, zeroBased: false, formatTick: (v) => `${v.toFixed(1)}h` }
    ));
    chartGrid.appendChild(sleepCard);

    const rhrCard = el('div', 'fr-chart-card');
    rhrCard.appendChild(el('div', 'fr-chart-title', COPY.metrics.rhr));
    rhrCard.appendChild(buildLineSvg(
      months.map((m) => ({ label: monthLabel(m.month), value: m.rhrAvg })),
      { title: COPY.metrics.rhr, zeroBased: false, formatTick: (v) => String(Math.round(v)) }
    ));
    chartGrid.appendChild(rhrCard);

    const hrvCard = el('div', 'fr-chart-card');
    hrvCard.appendChild(el('div', 'fr-chart-title', COPY.metrics.hrv));
    hrvCard.appendChild(buildLineSvg(
      months.map((m) => ({ label: monthLabel(m.month), value: m.hrvAvg })),
      { title: COPY.metrics.hrv, zeroBased: false, formatTick: (v) => String(Math.round(v)) }
    ));
    chartGrid.appendChild(hrvCard);

    page.appendChild(chartGrid);
    page.appendChild(buildPageFooter());
    return page;
  }

  function buildWorkoutsPage(report) {
    const page = el('section', 'fr-page');
    page.appendChild(el('h3', 'fr-page-title', COPY.workoutsTitle));

    const tableWrap = el('div', 'fr-table-wrap');
    const table = el('table', 'fr-table');
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    [COPY.headers.type, COPY.headers.year, COPY.headers.count, COPY.headers.time].forEach((h) => {
      headRow.appendChild(el('th', '', h));
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    report.workoutTypes.forEach((wt) => {
      const yearKeys = Object.keys(wt.byYear || {}).sort((a, b) => Number(b) - Number(a));
      yearKeys.forEach((yk, idx) => {
        const rec = wt.byYear[yk];
        const tr = document.createElement('tr');
        tr.appendChild(el('td', idx === 0 ? 'fr-cell-strong' : '', idx === 0 ? formatWorkoutType(wt.typeName) : ''));
        tr.appendChild(el('td', '', String(yk)));
        tr.appendChild(el('td', '', formatInt(rec.count)));
        tr.appendChild(el('td', '', formatDuration(rec.minutes)));
        tbody.appendChild(tr);
      });
    });
    table.appendChild(tbody);
    tableWrap.appendChild(table);
    page.appendChild(tableWrap);
    page.appendChild(buildPageFooter());
    return page;
  }

  function buildRecentPage(report) {
    const page = el('section', 'fr-page');
    page.appendChild(el('h3', 'fr-page-title', COPY.recentTitle));

    const tableWrap = el('div', 'fr-table-wrap');
    const table = el('table', 'fr-table');
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    ['', COPY.colRecent, COPY.colBaseline, COPY.colDiff].forEach((h) => {
      headRow.appendChild(el('th', '', h));
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    report.recent.metrics.forEach((m) => {
      let label = '';
      let recentStr = '—';
      let baseStr = '—';
      let diffStr = '—';

      if (m.key === 'steps') {
        label = COPY.metrics.stepsAvg;
        recentStr = formatInt(m.recent);
        baseStr = formatInt(m.baseline);
        diffStr = formatSignedNumber(m.diff, 0, '');
      } else if (m.key === 'sleep_min') {
        label = COPY.metrics.sleep;
        recentStr = formatDuration(m.recent);
        baseStr = formatDuration(m.baseline);
        diffStr = formatSignedDurationDiff(m.diff);
      } else if (m.key === 'resting_hr_avg') {
        label = COPY.metrics.rhr;
        recentStr = `${formatDecimal(m.recent, 1)} bpm`;
        baseStr = `${formatDecimal(m.baseline, 1)} bpm`;
        diffStr = formatSignedNumber(m.diff, 1, 'bpm');
      } else if (m.key === 'hrv_sdnn_ms') {
        label = COPY.metrics.hrv;
        recentStr = `${formatDecimal(m.recent, 1)} ms`;
        baseStr = `${formatDecimal(m.baseline, 1)} ms`;
        diffStr = formatSignedNumber(m.diff, 1, 'ms');
      } else if (m.key === 'workouts_per_week') {
        label = COPY.metrics.workoutsPerWeek;
        recentStr = formatDecimal(m.recent, 1);
        baseStr = formatDecimal(m.baseline, 1);
        diffStr = formatSignedNumber(m.diff, 1, '');
      }

      const tr = document.createElement('tr');
      tr.appendChild(el('td', 'fr-cell-strong', label));
      tr.appendChild(el('td', '', recentStr));
      tr.appendChild(el('td', '', baseStr));
      tr.appendChild(el('td', '', diffStr));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    tableWrap.appendChild(table);
    page.appendChild(tableWrap);
    page.appendChild(buildPageFooter());
    return page;
  }

  function renderFullReportInto(container, report) {
    container.textContent = '';
    if (!report || !Array.isArray(report.years) || !report.years.length) {
      return;
    }
    container.appendChild(buildCoverPage(report));
    if (report.trend && report.trend.length) {
      container.appendChild(buildTrendPage(report));
    }
    report.years.forEach((yearEntry) => {
      container.appendChild(buildYearPage(yearEntry));
    });
    if (report.workoutTypes && report.workoutTypes.length) {
      container.appendChild(buildWorkoutsPage(report));
    }
    if (report.recent && Array.isArray(report.recent.metrics) && report.recent.metrics.length) {
      container.appendChild(buildRecentPage(report));
    }
  }

  // Sample preview only: 2023-2025 are derived from the synthetic 2026 year, scaled so the trend reads like
  // someone getting a little fitter each year. Deterministic, and never used for a loaded file.
  const SAMPLE_PAST_YEARS = [
    { year: 2023, steps: 0.78, sleep: 0.96, rhr: 1.07, hrv: 0.84, dropEvery: 4 },
    { year: 2024, steps: 0.86, sleep: 0.97, rhr: 1.05, hrv: 0.90, dropEvery: 6 },
    { year: 2025, steps: 0.93, sleep: 0.99, rhr: 1.02, hrv: 0.95, dropEvery: 10 },
  ];
  // Day value -> [factor, decimals]; decimals match how buildSyntheticYear() rounds each field.
  const SAMPLE_FIELDS = {
    steps: ['steps', 0],
    distance_km: ['steps', 2],
    active_kcal: ['steps', 0],
    sleep_min: ['sleep', 0],
    deep_min: ['sleep', 0],
    rem_min: ['sleep', 0],
    resting_hr_avg: ['rhr', 1],
    hrv_sdnn_ms: ['hrv', 1],
  };

  function buildSampleDataset() {
    const base = window.buildSyntheticYear();
    const byMonthDay = new Map();
    base.days.forEach((d) => byMonthDay.set(d.date.slice(5), d));
    const days = [];
    const workouts = [];

    SAMPLE_PAST_YEARS.forEach((spec) => {
      const yearWorkouts = [];
      for (let ms = Date.UTC(spec.year, 0, 1); ms <= Date.UTC(spec.year, 11, 31); ms += 86400000) {
        const date = new Date(ms).toISOString().slice(0, 10);
        const md = date.slice(5);
        let src = byMonthDay.get(md);
        // 2026 ends on Dec 9: Dec 10-31 reuse the same day of November (Dec 31 takes Nov 30).
        if (!src && md.slice(0, 2) === '12') {
          src = byMonthDay.get(`11-${String(Math.min(Number(md.slice(3)), 30)).padStart(2, '0')}`);
        }
        if (!src) continue; // Feb 29
        const values = {};
        Object.keys(src.values).forEach((k) => {
          const v = src.values[k];
          const f = SAMPLE_FIELDS[k];
          values[k] = f && Number.isFinite(v) ? Number((v * spec[f[0]]).toFixed(f[1])) : v;
        });
        const day = { date, values, workouts: [] };
        (src.workouts || []).forEach((w) => {
          yearWorkouts.push({ day, w: Object.assign({}, w, { date, start: date + String(w.start || '').slice(10) }) });
        });
        days.push(day);
      }
      // Fewer workouts in earlier years: drop every n-th one, by position.
      yearWorkouts.forEach((item, idx) => {
        if ((idx + 1) % spec.dropEvery === 0) return;
        item.day.workouts.push(item.w);
        workouts.push(item.w);
      });
    });

    base.days.forEach((d) => days.push(d));
    base.workouts.forEach((w) => workouts.push(w));
    workouts.sort((a, b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : 0));
    return Object.assign({}, base, {
      days,
      workouts,
      dateBounds: { min: days[0].date, max: base.dateBounds.max },
    });
  }

  let sampleReport = null;
  let sampleExpanded = false;

  function buildSamplePreview() {
    const wrap = el('div', sampleExpanded ? 'fr-preview-wrap fr-preview-open' : 'fr-preview-wrap');

    const watermark = el('div', 'fr-preview-watermark');
    watermark.appendChild(el('span', 'fr-watermark-pill', COPY.sampleWatermark));
    wrap.appendChild(watermark);

    const paper = el('div', 'fr-preview-paper');
    paper.id = 'fr-preview-paper';

    if (typeof window.buildSyntheticYear === 'function' && typeof window.computeFullReport === 'function') {
      if (!sampleReport) sampleReport = window.computeFullReport(buildSampleDataset());
      const report = sampleReport;
      const years = Array.isArray(report.years) ? report.years : [];
      if (report.trend && report.trend.length) {
        paper.appendChild(buildTrendPage(report));
      }
      years.slice().sort((a, b) => b.year - a.year).forEach((y) => {
        paper.appendChild(buildYearPage(y));
      });
      if (report.workoutTypes && report.workoutTypes.length) {
        paper.appendChild(buildWorkoutsPage(report));
      }
      if (report.recent && Array.isArray(report.recent.metrics) && report.recent.metrics.length) {
        paper.appendChild(buildRecentPage(report));
      }
    }
    wrap.appendChild(paper);

    const actions = el('div', 'fr-preview-actions');
    const toggle = el('button', 'btn btn-secondary btn-sm fr-preview-toggle', sampleExpanded ? COPY.sampleCollapse : COPY.sampleExpand);
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', paper.id);
    toggle.setAttribute('aria-expanded', sampleExpanded ? 'true' : 'false');
    toggle.addEventListener('click', () => {
      sampleExpanded = !sampleExpanded;
      wrap.className = sampleExpanded ? 'fr-preview-wrap fr-preview-open' : 'fr-preview-wrap';
      toggle.textContent = sampleExpanded ? COPY.sampleCollapse : COPY.sampleExpand;
      toggle.setAttribute('aria-expanded', sampleExpanded ? 'true' : 'false');
      if (!sampleExpanded && typeof wrap.scrollIntoView === 'function') {
        const reduce = typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        wrap.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }
    });
    actions.appendChild(toggle);
    wrap.appendChild(actions);
    return wrap;
  }

  // Read-only hook for tools/test-full-report.mjs.
  window.__hdFullReportSample = { buildSampleDataset };

  /* ---- UI State & Rendering ---- */

  const unlockApi = window.HealthDockUnlock || {
    getMode: () => 'off',
    isUnlocked: () => false,
    getLastNotice: () => null,
    getCheckoutUrl: () => null,
    activate: async () => ({ ok: false, reason: 'off' }),
    subscribe: () => () => {},
  };

  let datasetState = window.__hdYearReview ? window.__hdYearReview.getDatasetState() : null;
  let currentReport = null;
  let statusNotice = unlockApi.getLastNotice();
  let keyFormOpen = false;
  let frErrorMsg = '';
  let returningReady = false;
  // Tracks the locked -> unlocked transition so auto-generation fires once per unlock, not per render.
  let wasUnlocked = unlockApi.isUnlocked();
  let scrollOnReport = false;

  function isReturningTab() {
    return slot.getAttribute('data-returning') === '1';
  }

  function hasAnyImportedOrSampleData() {
    if (datasetState && datasetState.hasData) return true;
    if (slot.hasAttribute('data-sample-only')) return true;
    const out = document.getElementById('outputPanel');
    return Boolean(out && out.classList.contains('visible'));
  }

  const entryTop = document.getElementById('frEntryTop');
  const entryCard = document.getElementById('frEntryCard');

  // Years with at least 30 recorded days, ascending. Shared by the coverage line and the card entry.
  function getQualifyingYears(ds) {
    if (!ds || !ds.hasData || ds.isSample || !Array.isArray(ds.years)) return [];
    return ds.years.filter((y) => y.days >= 30).map((y) => y.year).sort((a, b) => a - b);
  }

  function getCoverageLine(ds) {
    const nums = getQualifyingYears(ds);
    if (!nums.length) return '';
    return COPY.coversYears(nums.length, nums[0], nums[nums.length - 1]);
  }

  function getCardEntryText(ds) {
    if (!ds || !ds.hasData) return '';
    if (ds.isSample) return COPY.entryCardSample;
    const n = getQualifyingYears(ds).length;
    return n ? COPY.entryCardYears(n) : '';
  }

  function buildEntryLink(text) {
    const link = el('a', '', text);
    link.href = '#full-report-slot';
    return link;
  }

  // The two entry lines outside the block. Both stay hidden while the switch is off.
  function renderEntries() {
    const off = unlockApi.getMode() === 'off';
    if (entryTop) {
      entryTop.textContent = '';
      entryTop.hidden = off || unlockApi.isUnlocked();
      if (!entryTop.hidden) {
        entryTop.appendChild(document.createTextNode(COPY.entryTopText + COPY.entryTopSep));
        entryTop.appendChild(buildEntryLink(COPY.entryTopLink));
      }
    }
    if (entryCard) {
      const text = off ? '' : getCardEntryText(datasetState);
      entryCard.textContent = '';
      entryCard.hidden = !text;
      if (text) entryCard.appendChild(buildEntryLink(text));
    }
  }

  // Same as clicking Generate, but silent when no file is loaded.
  function autoGenerate() {
    const bridge = window.__hdYearReview;
    const ds = bridge ? bridge.getDatasetState() : datasetState;
    if (!ds || !ds.hasData || !bridge || typeof bridge.requestFullReport !== 'function') return;
    frErrorMsg = '';
    scrollOnReport = true;
    bridge.requestFullReport();
  }

  function scrollToReport() {
    const reportEl = document.getElementById('fr-report');
    if (!reportEl || typeof reportEl.scrollIntoView !== 'function') return;
    const reduce = typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    reportEl.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  function noticeText(code) {
    if (code === 'unlocked') return COPY.unlockSuccess;
    if (code === 'invalid') return COPY.invalidKey;
    if (code === 'limit') return COPY.limitReached;
    if (code === 'network') return COPY.verifyFailed;
    return '';
  }

  function render() {
    slot.textContent = '';

    const panel = el('section', 'card fr-panel');
    panel.setAttribute('aria-label', COPY.blockTitle);

    const header = el('div', 'fr-header');
    header.appendChild(el('h2', 'fr-title', COPY.blockTitle));
    header.appendChild(el('p', 'muted fr-desc', COPY.blockDesc));

    const coverage = getCoverageLine(datasetState);
    if (coverage) {
      header.appendChild(el('p', 'fr-coverage', coverage));
    }
    panel.appendChild(header);

    const mode = unlockApi.getMode();
    const unlocked = unlockApi.isUnlocked();
    const returning = returningReady && isReturningTab();

    if (unlocked) {
      if (statusNotice === 'unlocked' || returning) {
        const okBox = el('p', 'fr-notice fr-notice-ok', COPY.unlockSuccess);
        okBox.setAttribute('role', 'status');
        panel.appendChild(okBox);
        if (!datasetState || !datasetState.hasData) {
          panel.appendChild(el('p', 'muted fr-return-hint', COPY.returnToTabHint));
        }
      }

      const actions = el('div', 'btn-row fr-actions');
      const genBtn = el('button', 'btn btn-primary btn-sm', COPY.generateBtn);
      genBtn.type = 'button';
      genBtn.id = 'frGenerateBtn';
      genBtn.addEventListener('click', () => {
        frErrorMsg = '';
        const bridge = window.__hdYearReview;
        const ds = bridge ? bridge.getDatasetState() : datasetState;
        if (!ds || !ds.hasData) {
          frErrorMsg = COPY.loadFileFirst;
          if (bridge && typeof bridge.showError === 'function') {
            bridge.showError(COPY.loadFileFirst);
          }
          render();
          return;
        }
        if (bridge && typeof bridge.requestFullReport === 'function') {
          bridge.requestFullReport();
        }
      });
      actions.appendChild(genBtn);

      if (currentReport && currentReport.years && currentReport.years.length) {
        const printBtn = el('button', 'btn btn-secondary btn-sm', COPY.printBtn);
        printBtn.type = 'button';
        printBtn.id = 'frPrintBtn';
        printBtn.addEventListener('click', () => {
          // The browser uses the page title as the PDF file name and print header.
          const pageTitle = document.title;
          const range = currentReport.range;
          const span = range && range.from && range.to ? ` ${range.from.slice(0, 4)}-${range.to.slice(0, 4)}` : '';
          window.addEventListener('afterprint', () => { document.title = pageTitle; }, { once: true });
          document.title = COPY.reportTitle + span;
          window.print();
        });
        actions.appendChild(printBtn);
      }
      panel.appendChild(actions);

      if (frErrorMsg) {
        const err = el('div', 'notice-error visible fr-inline-error', frErrorMsg);
        err.setAttribute('role', 'alert');
        panel.appendChild(err);
      }

      const reportContainer = el('div', 'fr-report');
      reportContainer.id = 'fr-report';
      if (currentReport && currentReport.years && currentReport.years.length) {
        renderFullReportInto(reportContainer, currentReport);
      } else {
        reportContainer.hidden = true;
      }
      document.documentElement.classList.toggle('fr-has-report', !reportContainer.hidden);
      panel.appendChild(reportContainer);

      const sampleWrap = buildSamplePreview();
      sampleWrap.hidden = true;
      sampleWrap.setAttribute('data-unlocked-sample', '1');
      panel.appendChild(sampleWrap);
    } else {
      document.documentElement.classList.remove('fr-has-report');
      // Locked state (with or without loaded file): purchase first, then sample preview (Section D)
      const purchase = el('div', 'fr-purchase');

      // 1. Price and buy button (hide duplicate purchase button on returning checkout tab)
      if (!returning) {
        const buyRow = el('div', 'fr-buy-row');
        buyRow.appendChild(el('p', 'fr-price-line', COPY.priceLine));

        if (mode === 'off') {
          const disabledBtn = el('button', 'btn btn-primary fr-buy-btn', COPY.comingSoon);
          disabledBtn.type = 'button';
          disabledBtn.disabled = true;
          buyRow.appendChild(disabledBtn);
        } else {
          const checkoutUrl = unlockApi.getCheckoutUrl();
          if (checkoutUrl) {
            const buyLink = el('a', 'btn btn-primary fr-buy-btn', COPY.buyBtn);
            buyLink.href = checkoutUrl;
            // New tab: a file already loaded on this page stays loaded while the buyer pays.
            buyLink.target = '_blank';
            buyLink.rel = 'noopener';
            buyRow.appendChild(buyLink);
          } else {
            const disabledBtn = el('button', 'btn btn-primary fr-buy-btn', COPY.comingSoon);
            disabledBtn.type = 'button';
            disabledBtn.disabled = true;
            buyRow.appendChild(disabledBtn);
          }
        }
        purchase.appendChild(buyRow);
      } else {
        const safeHint = el('p', 'fr-notice fr-notice-ok', COPY.returningLockedHint);
        safeHint.setAttribute('role', 'status');
        purchase.appendChild(safeHint);
      }

      // 2. Manual license key input ("Already purchased? Enter license key") — hidden in 'off' mode
      if (mode !== 'off') {
        const keyWrap = el('div', 'fr-key-wrap');
        if (!returning) {
          const toggleLink = el('button', 'fr-key-toggle', COPY.alreadyPurchased);
          toggleLink.type = 'button';
          toggleLink.setAttribute('aria-expanded', keyFormOpen ? 'true' : 'false');
          toggleLink.addEventListener('click', () => {
            keyFormOpen = !keyFormOpen;
            render();
          });
          keyWrap.appendChild(toggleLink);
        }

        if (returning || keyFormOpen || (statusNotice && statusNotice !== 'unlocked')) {
          const form = el('form', 'fr-key-form');
          const input = el('input', 'fr-key-input');
          input.type = 'text';
          input.placeholder = COPY.keyPlaceholder;
          input.autocomplete = 'off';
          input.spellcheck = false;
          input.setAttribute('aria-label', COPY.keyPlaceholder);

          const submitBtn = el('button', 'btn btn-secondary btn-sm fr-key-submit', COPY.unlockBtn);
          submitBtn.type = 'submit';

          form.appendChild(input);
          form.appendChild(submitBtn);

          form.addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const trimmed = input.value.trim();
            if (!trimmed) {
              statusNotice = 'invalid';
              render();
              return;
            }
            submitBtn.disabled = true;
            submitBtn.textContent = COPY.verifying;
            const res = await unlockApi.activate(trimmed);
            if (res.ok) {
              statusNotice = 'unlocked';
              keyFormOpen = false;
            } else {
              statusNotice = res.reason || 'network';
            }
            render();
          });

          keyWrap.appendChild(form);
        }

        const msg = noticeText(statusNotice);
        if (msg) {
          const noticeCls = statusNotice === 'unlocked' ? 'fr-notice fr-notice-ok' : 'fr-notice fr-notice-err';
          const noticeEl = el('p', noticeCls, msg);
          noticeEl.setAttribute('role', statusNotice === 'unlocked' ? 'status' : 'alert');
          keyWrap.appendChild(noticeEl);
        }

        purchase.appendChild(keyWrap);
      }

      // 3. Sample preview
      purchase.appendChild(buildSamplePreview());

      // 4. Five fine-print lines (L4-1 through L4-5)
      const fineList = el('ul', 'fr-fine-print');
      COPY.finePrint.forEach((line) => {
        fineList.appendChild(el('li', '', line));
      });
      purchase.appendChild(fineList);

      // 5. Legal links (Terms of Service, Refund Policy — G3)
      const legalRow = el('div', 'fr-legal-links');
      const termsA = el('a', '', COPY.termsLink);
      termsA.href = TERMS_HREF;
      const refundA = el('a', '', COPY.refundLink);
      refundA.href = REFUND_HREF;
      legalRow.appendChild(termsA);
      legalRow.appendChild(el('span', 'fr-dot-sep', '·'));
      legalRow.appendChild(refundA);
      purchase.appendChild(legalRow);

      panel.appendChild(purchase);
    }

    slot.appendChild(panel);
    renderEntries();
  }

  // Subscribe to license status changes
  unlockApi.subscribe((snapshot) => {
    statusNotice = snapshot.notice;
    if (!snapshot.unlocked) {
      currentReport = null;
    }
    const justUnlocked = snapshot.unlocked && !wasUnlocked;
    wasUnlocked = snapshot.unlocked;
    if (justUnlocked) autoGenerate();
    render();
  });

  // Listen to shared worker events from year-review.js
  window.addEventListener('hd:dataset-loaded', (ev) => {
    datasetState = ev.detail || null;
    currentReport = null;
    frErrorMsg = '';
    render();
  });

  window.addEventListener('hd:full-report', (ev) => {
    const rep = ev.detail;
    const shouldScroll = scrollOnReport;
    scrollOnReport = false;
    if (!rep || !Array.isArray(rep.years) || !rep.years.length) {
      currentReport = null;
      frErrorMsg = COPY.noQualifyingYears;
      render();
      return;
    }
    currentReport = rep;
    frErrorMsg = '';
    render();
    if (shouldScroll) scrollToReport();
  });

  window.addEventListener('hd:worker-error', (ev) => {
    scrollOnReport = false;
    if (unlockApi.isUnlocked() && ev.detail && ev.detail.message) {
      frErrorMsg = ev.detail.message;
      render();
    }
  });

  render();

  if (isReturningTab() && slot) {
    Promise.resolve(unlockApi.ready).catch(() => {}).then(() => {
      if (!isReturningTab() || !slot) return;
      returningReady = true;
      statusNotice = unlockApi.getLastNotice() || statusNotice;
      if (!unlockApi.isUnlocked()) {
        keyFormOpen = true;
      }
      render();
      if (!hasAnyImportedOrSampleData()) {
        slot.removeAttribute('data-sample-only');
        slot.hidden = false;
        const confirmTarget = slot.querySelector('.fr-notice') || slot;
        if (confirmTarget && typeof confirmTarget.scrollIntoView === 'function') {
          const reduce = typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          confirmTarget.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        }
      }
    });
  }
})();
