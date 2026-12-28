/* HealthDock Homepage Limited Report Preview & Full Report Bridge
 * Zero network calls, zero storage/cookies, zero innerHTML.
 * Connects homepage Worker cache to limited personal preview and existing assets/full-report.js + assets/unlock.js.
 */

(() => {
  'use strict';

  const gate = document.getElementById('homeReportGate');
  const slot = document.getElementById('full-report-slot');
  if (!gate || !slot) return;

  const errorBox = document.getElementById('errorBox');
  const isZh = /^zh/i.test(document.documentElement.lang || '');
  const locale = isZh ? 'zh-CN' : 'en-US';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const COPY = isZh
    ? {
        pillPersonal: '个人报告',
        pillSample: '合成示例',
        rangeMulti: (n, from, to, days) =>
          `${from}–${to} 可预览 ${n} 年，共 ${days.toLocaleString('zh-CN')} 天记录`,
        rangeSingle: (year, days) =>
          `${year} 年可预览，共 ${days.toLocaleString('zh-CN')} 天记录`,
        noReuploadHint: '基于刚导入的文件在本地计算，无需重新选择文件。',
        previewBtn: '预览我的报告',
        hideBtn: '收起预览',
        multiTitle: '你的多年趋势预览',
        multiMeta: '每年至少 30 天记录 · 步数满 30 天才有日均值',
        singleTitle: (year) => `你的 ${year} 年度概况预览`,
        singleMeta: '该年至少 30 天记录 · 步数满 30 天才有日均值',
        chartMetric: '日均步数',
        chartUnit: '（步/天）',
        chartBadge: '本地数据',
        chartFootLeft: '步数满 30 天才算日均值',
        chartFootRight: '缺项留空，不按 0 计',
        chartAria: (n, from, to) => `${from} 至 ${to} 年共 ${n} 年个人日均步数趋势预览`,
        colYear: '年份',
        colDays: '记录天数',
        colSteps: '日均步数',
        yearCell: (y) => `${y}`,
        singleYearVal: (y) => `${y} 年`,
        daysCell: (d) => `${d.toLocaleString('zh-CN')} 天`,
        stepsWithUnit: (s) => `${s.toLocaleString('zh-CN')} 步/天`,
        noData: '不足 30 天 / 暂无',
        labelQualYear: '可报告年份',
        labelRecDays: '记录天数',
        labelStepsAvg: '日均步数（满 30 天步数）',
        ctaMultiLocked: (n, from, to) =>
          `完整报告（$6.99 一次性）：按当前文件生成 ${from}–${to} 共 ${n} 年的年度专页与月度图表；距离、训练、睡眠、静息心率、HRV 及近 90 天基线对比按实际记录达到统计天数才显示，可通过浏览器打印存为 PDF。`,
        ctaSingleLocked: (year) =>
          `你的导出文件目前可生成 ${year} 年这一年的报告。完整报告（$6.99 一次性）包含 ${year} 年度专页与按月图表；距离、训练、睡眠、静息心率、HRV 及近 90 天基线对比按实际记录达到统计天数才显示，可通过浏览器打印存为 PDF。`,
        ctaMultiUnlocked: (n, from, to) =>
          `当前浏览器已解锁完整报告，无需再次购买。可直接按已载入文件生成 ${from}–${to} 共 ${n} 年报告（各项指标按实际记录显示），并用浏览器打印存为 PDF。`,
        ctaSingleUnlocked: (year) =>
          `当前浏览器已解锁完整报告，无需再次购买。可直接生成你的 ${year} 年度报告（各项指标按实际记录显示），并用浏览器打印存为 PDF。`,
        ctaUnlockBtn: '查看解锁方式 · $6.99',
        ctaDetailsBtn: '查看完整报告说明 ↓',
        ctaGenerateBtn: '立即生成完整报告 ↓',
        shortNote: '完整年度报告需单年至少 30 天记录；当前文件每年记录均不足 30 天，暂无法生成报告预览。',
        sampleSummary: '当前为合成示例数据（非你的个人健康记录）',
        sampleHint: '在上方拖入你自己的 export.zip 可预览个人报告；示例模式下仅展示合成报告样张。',
        sampleViewBtn: '查看合成报告样张 ↓',
        sampleCannotGenerate: '当前载入的是合成示例数据。请在上方拖入你自己的 export.zip 或 export.xml 后再生成个人完整报告。',
        loadRealFileFirst: '请先在上方选择你的 Apple 健康 export.zip 或 export.xml 文件。',
      }
    : {
        pillPersonal: 'Personal Report',
        pillSample: 'Synthetic Demo',
        rangeMulti: (n, from, to, days) =>
          `${n} years available (${from}–${to}, ${days.toLocaleString('en-US')} recorded days)`,
        rangeSingle: (year, days) =>
          `1 year available (${year}, ${days.toLocaleString('en-US')} recorded days)`,
        noReuploadHint: 'Computed locally from your loaded export—no re-upload needed.',
        previewBtn: 'Preview My Report',
        hideBtn: 'Hide Preview',
        multiTitle: 'Your Multi-Year Trend Preview',
        multiMeta: '30+ recorded days/yr · Daily step average needs 30+ step days',
        singleTitle: (year) => `Your ${year} Summary Preview`,
        singleMeta: '30+ recorded days · Daily step average needs 30+ step days',
        chartMetric: 'Avg Daily Steps',
        chartUnit: '(steps/day)',
        chartBadge: 'Your Data',
        chartFootLeft: 'Needs 30+ step days/yr',
        chartFootRight: 'Missing left blank, never 0',
        chartAria: (n, from, to) => `Your daily step average across ${n} years from ${from} to ${to}`,
        colYear: 'Year',
        colDays: 'Recorded Days',
        colSteps: 'Avg Daily Steps',
        yearCell: (y) => String(y),
        singleYearVal: (y) => String(y),
        daysCell: (d) => `${d.toLocaleString('en-US')} days`,
        stepsWithUnit: (s) => `${s.toLocaleString('en-US')} / day`,
        noData: '<30 step days / none',
        labelQualYear: 'Year',
        labelRecDays: 'Recorded Days',
        labelStepsAvg: 'Avg Daily Steps (30+ step days)',
        ctaMultiLocked: (n, from, to) =>
          `Full Report ($6.99 one-time): builds annual pages and monthly charts for ${from}–${to} (${n} years) from this file. Distance, workouts, sleep, resting HR, HRV, and 90-day baseline sections appear only where your file has enough recorded data. Save as PDF via browser print.`,
        ctaSingleLocked: (year) =>
          `This export covers a single report year (${year}). Full Report ($6.99 one-time) builds your ${year} annual page and monthly charts—distance, workouts, sleep, resting HR, HRV, and 90-day baseline sections appear only where your file has enough recorded data. Save as PDF via browser print.`,
        ctaMultiUnlocked: (n, from, to) =>
          `Full Report is unlocked on this browser—no repurchase needed. Generate your ${from}–${to} (${n}-year) report with the metrics present in this file and save as PDF via browser print.`,
        ctaSingleUnlocked: (year) =>
          `Full Report is unlocked on this browser—no repurchase needed. Generate your ${year} report with the metrics present in this file and save as PDF via browser print.`,
        ctaUnlockBtn: 'See unlock options · $6.99',
        ctaDetailsBtn: 'See Full Report Details ↓',
        ctaGenerateBtn: 'Generate Full Report ↓',
        shortNote: 'Annual reports need at least 30 recorded days in a calendar year; this file has fewer than 30 days per year, so no report preview is available.',
        sampleSummary: 'Viewing synthetic sample data — not your personal records',
        sampleHint: 'Drop your own export.zip above to preview your personal report. Sample mode shows only the synthetic sample.',
        sampleViewBtn: 'View Synthetic Sample ↓',
        sampleCannotGenerate: 'Synthetic sample data is loaded. Drop your own export.zip or export.xml above to generate a personal Full Report.',
        loadRealFileFirst: 'Select your Apple Health export.zip or export.xml file above first.',
      };

  const unlockApi = window.HealthDockUnlock || {
    getMode: () => 'off',
    isUnlocked: () => false,
    getLastNotice: () => null,
    subscribe: () => () => {},
  };

  const state = {
    mode: 'none', // 'none' | 'personal' | 'sample' | 'short'
    token: 0,
    dateBounds: null,
    years: [], // Array<{ year: number, days: number, stepsAvg: number | null }>
    expanded: false,
    pendingScrollToReport: false,
  };

  function hasRenderedPersonalReport() {
    if (state.mode !== 'personal') return false;
    const reportEl = document.getElementById('fr-report');
    return Boolean(reportEl && !reportEl.hidden && reportEl.children.length > 0);
  }

  function syncReportPrintState() {
    const canPrintReport = !slot.hidden &&
      !slot.hasAttribute('data-sample-only') &&
      hasRenderedPersonalReport();
    document.documentElement.classList.toggle('fr-has-report', canPrintReport);
  }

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

  function prefersReducedMotion() {
    return typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function smoothScrollTo(target) {
    if (!target || typeof target.scrollIntoView !== 'function') return;
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  }

  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.classList.add('visible');
  }

  function getDatasetState() {
    if (state.mode !== 'personal' || !state.years.length) return null;
    return {
      hasData: true,
      isSample: false,
      dateBounds: state.dateBounds,
      years: state.years.map((y) => ({ year: y.year, days: y.days })),
    };
  }

  function requestFullReport() {
    if (state.mode === 'sample') {
      showError(COPY.sampleCannotGenerate);
      return;
    }
    if (state.mode !== 'personal' || !state.years.length) {
      showError(COPY.loadRealFileFirst);
      return;
    }
    // Never request or expose full statistics to main thread while locked
    if (!unlockApi.isUnlocked()) return;
    slot.removeAttribute('data-sample-only');
    slot.hidden = false;
    if (window.__hdHomeWorker && typeof window.__hdHomeWorker.requestFullReport === 'function') {
      window.__hdHomeWorker.requestFullReport(state.token);
    }
  }

  // Expose bridge expected by assets/full-report.js before full-report.js runs
  window.__hdYearReview = {
    getDatasetState,
    requestFullReport,
    showError,
  };

  function buildMultiYearChart(years) {
    const valid = [];
    for (let i = 0; i < years.length; i++) {
      if (years[i].stepsAvg !== null && Number.isFinite(years[i].stepsAvg)) {
        valid.push({ idx: i, year: years[i].year, val: years[i].stepsAvg });
      }
    }
    if (valid.length === 0) return null;

    const sheet = el('div', 'hr-chart-sheet');
    const head = el('div', 'hr-chart-head');
    const metricSpan = el('span', 'hr-chart-metric', COPY.chartMetric + ' ');
    metricSpan.appendChild(el('span', 'hr-chart-unit', COPY.chartUnit));
    head.appendChild(metricSpan);
    head.appendChild(el('span', 'hr-chart-badge', COPY.chartBadge));
    sheet.appendChild(head);

    const W = 296;
    const H = 104;
    const padL = 26;
    const padR = 26;
    const padT = 22;
    const padB = 22;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const svg = svgEl('svg', {
      viewBox: `0 0 ${W} ${H}`,
      class: 'hr-svg',
      role: 'img',
      'aria-label': COPY.chartAria(years.length, years[0].year, years[years.length - 1].year),
    });

    svg.appendChild(svgEl('line', {
      x1: padL, y1: padT, x2: padL + plotW, y2: padT, class: 'hr-svg-grid',
    }));
    svg.appendChild(svgEl('line', {
      x1: padL, y1: padT + plotH, x2: padL + plotW, y2: padT + plotH, class: 'hr-svg-axis',
    }));

    const n = years.length;
    const xPos = (i) => (n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);

    let minV = valid[0].val;
    let maxV = valid[0].val;
    let peakIdx = valid[0].idx;
    for (let i = 1; i < valid.length; i++) {
      if (valid[i].val < minV) minV = valid[i].val;
      if (valid[i].val > maxV) {
        maxV = valid[i].val;
        peakIdx = valid[i].idx;
      }
    }
    if (maxV === minV) {
      const pad = Math.max(200, Math.abs(maxV) * 0.12);
      minV = Math.max(0, minV - pad);
      maxV = maxV + pad;
    } else {
      const span = maxV - minV;
      minV = Math.max(0, minV - span * 0.18);
      maxV = maxV + span * 0.15;
    }
    const yPos = (val) => padT + plotH - ((val - minV) / (maxV - minV)) * plotH;

    // Contiguous segments only; breaks cleanly on null without dropping to 0
    let seg = [];
    const flushSeg = () => {
      if (seg.length >= 2) {
        const lineD = seg.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
        const areaD = `${lineD} L ${seg[seg.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${seg[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
        svg.appendChild(svgEl('path', { d: areaD, class: 'hr-svg-area' }));
        svg.appendChild(svgEl('path', { d: lineD, class: 'hr-svg-line' }));
      }
      seg = [];
    };

    for (let i = 0; i < n; i++) {
      const v = years[i].stepsAvg;
      if (v === null || !Number.isFinite(v)) {
        flushSeg();
      } else {
        seg.push({ x: xPos(i), y: yPos(v) });
      }
    }
    flushSeg();

    // Value labels: show all when <=5 valid points, otherwise first, last, and spaced peak
    const firstValidIdx = valid[0].idx;
    const lastValidIdx = valid[valid.length - 1].idx;
    const showAllVals = valid.length <= 5 && n <= 6;

    for (let i = 0; i < n; i++) {
      const v = years[i].stepsAvg;
      if (v === null || !Number.isFinite(v)) continue;
      const cx = xPos(i);
      const cy = yPos(v);
      svg.appendChild(svgEl('circle', {
        cx: cx.toFixed(1),
        cy: cy.toFixed(1),
        r: n <= 6 ? 3 : 2.5,
        class: 'hr-svg-dot',
      }));

      let drawVal = showAllVals || i === firstValidIdx || i === lastValidIdx;
      if (!drawVal && i === peakIdx) {
        const distFirst = Math.abs(cx - xPos(firstValidIdx));
        const distLast = Math.abs(cx - xPos(lastValidIdx));
        if (distFirst >= 38 && distLast >= 38) drawVal = true;
      }
      if (drawVal) {
        svg.appendChild(svgEl('text', {
          x: cx.toFixed(1),
          y: Math.max(11, cy - 7).toFixed(1),
          'text-anchor': 'middle',
          class: 'hr-svg-val',
        }, v.toLocaleString(locale)));
      }
    }

    // X-axis year ticks thinned cleanly on mobile when many years exist
    const tickStep = n <= 6 ? 1 : (n <= 10 ? 2 : 3);
    for (let i = 0; i < n; i++) {
      const isLast = i === n - 1;
      if (!isLast && i % tickStep !== 0) continue;
      if (!isLast && n > 6 && (n - 1 - i) < tickStep && Math.abs(xPos(n - 1) - xPos(i)) < 28) continue;
      svg.appendChild(svgEl('text', {
        x: xPos(i).toFixed(1),
        y: H - 5,
        'text-anchor': 'middle',
        class: 'hr-svg-yr',
      }, String(years[i].year)));
    }

    sheet.appendChild(svg);

    const foot = el('div', 'hr-chart-foot');
    foot.appendChild(el('span', '', COPY.chartFootLeft));
    foot.appendChild(el('span', '', COPY.chartFootRight));
    sheet.appendChild(foot);
    return sheet;
  }

  function buildMultiYearTable(years) {
    const wrap = el('div', 'hr-table-wrap');
    const table = el('table', 'hr-table');
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    headRow.appendChild(el('th', '', COPY.colYear));
    headRow.appendChild(el('th', '', COPY.colDays));
    headRow.appendChild(el('th', '', COPY.colSteps));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (let i = 0; i < years.length; i++) {
      const row = years[i];
      const tr = document.createElement('tr');
      tr.appendChild(el('td', 'hr-td-year', COPY.yearCell(row.year)));
      tr.appendChild(el('td', '', COPY.daysCell(row.days)));
      const hasSteps = row.stepsAvg !== null && Number.isFinite(row.stepsAvg);
      tr.appendChild(el(
        'td',
        hasSteps ? '' : 'hr-td-muted',
        hasSteps ? row.stepsAvg.toLocaleString(locale) : COPY.noData
      ));
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function buildSingleYearStats(item) {
    const grid = el('div', 'hr-single-stats');

    const cYear = el('div', 'hr-stat-card');
    cYear.appendChild(el('div', 'hr-stat-k', COPY.labelQualYear));
    cYear.appendChild(el('div', 'hr-stat-v', COPY.singleYearVal(item.year)));
    grid.appendChild(cYear);

    const cDays = el('div', 'hr-stat-card');
    cDays.appendChild(el('div', 'hr-stat-k', COPY.labelRecDays));
    cDays.appendChild(el('div', 'hr-stat-v', COPY.daysCell(item.days)));
    grid.appendChild(cDays);

    const hasSteps = item.stepsAvg !== null && Number.isFinite(item.stepsAvg);
    const cSteps = el('div', 'hr-stat-card');
    cSteps.appendChild(el('div', 'hr-stat-k', COPY.labelStepsAvg));
    cSteps.appendChild(el(
      'div',
      hasSteps ? 'hr-stat-v' : 'hr-stat-v is-empty',
      hasSteps ? COPY.stepsWithUnit(item.stepsAvg) : COPY.noData
    ));
    grid.appendChild(cSteps);

    return grid;
  }

  function openSyntheticSampleInSlot() {
    slot.setAttribute('data-sample-only', '1');
    slot.hidden = false;
    syncReportPrintState();
    const wrap = slot.querySelector('.fr-preview-wrap[data-unlocked-sample]') ||
      slot.querySelector('.fr-preview-wrap');
    if (!wrap) {
      smoothScrollTo(slot);
      return;
    }
    if (wrap.hidden) wrap.hidden = false;
    const toggle = wrap.querySelector('.fr-preview-toggle');
    if (toggle && toggle.getAttribute('aria-expanded') !== 'true' && !wrap.classList.contains('fr-preview-open')) {
      toggle.click();
    }
    smoothScrollTo(wrap);
  }

  function handleCtaAction() {
    slot.removeAttribute('data-sample-only');
    slot.hidden = false;
    syncReportPrintState();
    if (unlockApi.isUnlocked()) {
      const existingReport = document.getElementById('fr-report');
      if (existingReport && !existingReport.hidden) {
        smoothScrollTo(existingReport);
        return;
      }
      state.pendingScrollToReport = true;
      requestFullReport();
    } else {
      // Strictly scroll to the on-page #full-report-slot panel; never auto-initiate checkout
      smoothScrollTo(slot);
    }
  }

  function renderGate() {
    gate.textContent = '';

    if (state.mode === 'sample') {
      gate.hidden = false;
      gate.classList.remove('is-short');
      gate.classList.add('is-sample');

      const bar = el('div', 'hr-bar');
      const copy = el('div', 'hr-bar-copy');
      const top = el('div', 'hr-bar-top');
      top.appendChild(el('span', 'hr-pill hr-pill-sample', COPY.pillSample));
      top.appendChild(el('p', 'hr-summary', COPY.sampleSummary));
      copy.appendChild(top);
      copy.appendChild(el('p', 'hr-hint', COPY.sampleHint));
      bar.appendChild(copy);

      const btn = el('button', 'btn btn-secondary btn-sm hr-toggle-btn', COPY.sampleViewBtn);
      btn.type = 'button';
      btn.id = 'hrSamplePreviewBtn';
      btn.addEventListener('click', openSyntheticSampleInSlot);
      bar.appendChild(btn);

      gate.appendChild(bar);
      return;
    }

    if (state.mode === 'short') {
      gate.hidden = false;
      gate.classList.remove('is-sample');
      gate.classList.add('is-short');
      const note = el('p', 'hr-short-note', COPY.shortNote);
      note.setAttribute('role', 'status');
      gate.appendChild(note);
      return;
    }

    if (state.mode !== 'personal' || !state.years.length) {
      gate.classList.remove('is-sample', 'is-short');
      gate.hidden = true;
      return;
    }

    gate.classList.remove('is-sample', 'is-short');
    gate.hidden = false;

    const years = state.years;
    const isMulti = years.length > 1;
    let totalDays = 0;
    for (let i = 0; i < years.length; i++) totalDays += years[i].days;

    const summaryText = isMulti
      ? COPY.rangeMulti(years.length, years[0].year, years[years.length - 1].year, totalDays)
      : COPY.rangeSingle(years[0].year, years[0].days);

    const bar = el('div', 'hr-bar');
    const copy = el('div', 'hr-bar-copy');
    const top = el('div', 'hr-bar-top');
    top.appendChild(el('span', 'hr-pill', COPY.pillPersonal));
    top.appendChild(el('p', 'hr-summary', summaryText));
    copy.appendChild(top);
    copy.appendChild(el('p', 'hr-hint', COPY.noReuploadHint));
    bar.appendChild(copy);

    const toggleBtn = el(
      'button',
      state.expanded ? 'btn btn-secondary btn-sm hr-toggle-btn' : 'btn btn-primary btn-sm hr-toggle-btn',
      state.expanded ? COPY.hideBtn : COPY.previewBtn
    );
    toggleBtn.type = 'button';
    toggleBtn.id = 'hrPreviewBtn';
    toggleBtn.setAttribute('aria-expanded', state.expanded ? 'true' : 'false');
    if (state.expanded) toggleBtn.setAttribute('aria-controls', 'hrPreviewBody');

    toggleBtn.addEventListener('click', () => {
      state.expanded = !state.expanded;
      if (state.expanded) {
        slot.removeAttribute('data-sample-only');
        slot.hidden = false;
      } else {
        slot.hidden = true;
      }
      syncReportPrintState();
      renderGate();
      const nextBtn = document.getElementById('hrPreviewBtn');
      if (nextBtn) nextBtn.focus({ preventScroll: true });
    });

    bar.appendChild(toggleBtn);
    gate.appendChild(bar);

    if (!state.expanded) return;

    const body = el('div', 'hr-body');
    body.id = 'hrPreviewBody';

    const head = el('div', 'hr-body-head');
    head.appendChild(el('h3', 'hr-body-title', isMulti ? COPY.multiTitle : COPY.singleTitle(years[0].year)));
    head.appendChild(el('span', 'hr-body-meta', isMulti ? COPY.multiMeta : COPY.singleMeta));
    body.appendChild(head);

    if (isMulti) {
      const chart = buildMultiYearChart(years);
      const grid = el('div', 'hr-multi-grid');
      if (chart) grid.appendChild(chart);
      grid.appendChild(buildMultiYearTable(years));
      body.appendChild(grid);
    } else {
      body.appendChild(buildSingleYearStats(years[0]));
    }

    const unlocked = unlockApi.isUnlocked();
    const modeOff = unlockApi.getMode() === 'off';
    const cta = el('div', 'hr-cta-bar');
    const firstYear = years[0].year;
    const lastYear = years[years.length - 1].year;
    const ctaText = unlocked
      ? (isMulti ? COPY.ctaMultiUnlocked(years.length, firstYear, lastYear) : COPY.ctaSingleUnlocked(firstYear))
      : (isMulti ? COPY.ctaMultiLocked(years.length, firstYear, lastYear) : COPY.ctaSingleLocked(firstYear));
    cta.appendChild(el('p', 'hr-cta-text', ctaText));

    const ctaLabel = unlocked
      ? COPY.ctaGenerateBtn
      : (modeOff ? COPY.ctaDetailsBtn : COPY.ctaUnlockBtn);
    const ctaBtn = el('button', 'btn btn-primary btn-sm hr-cta-btn', ctaLabel);
    ctaBtn.type = 'button';
    ctaBtn.id = 'hrCtaBtn';
    ctaBtn.addEventListener('click', handleCtaAction);
    cta.appendChild(ctaBtn);

    body.appendChild(cta);
    gate.appendChild(body);
  }

  function resetAll(nextToken) {
    state.mode = 'none';
    if (typeof nextToken === 'number') state.token = nextToken;
    state.dateBounds = null;
    state.years = [];
    state.expanded = false;
    state.pendingScrollToReport = false;
    gate.textContent = '';
    gate.classList.remove('is-sample', 'is-short');
    gate.hidden = true;
    slot.removeAttribute('data-sample-only');
    slot.hidden = true;
    document.documentElement.classList.remove('fr-has-report');
    window.dispatchEvent(new CustomEvent('hd:dataset-loaded', { detail: null }));
  }

  window.addEventListener('hd:home-reset', (ev) => {
    const detail = (ev && ev.detail) || {};
    resetAll(detail.token);
  });

  window.addEventListener('hd:home-parsed', (ev) => {
    const detail = (ev && ev.detail) || {};
    if (typeof detail.token === 'number') state.token = detail.token;
    state.dateBounds = detail.dateBounds || null;
    if (detail.isSample) {
      state.mode = 'sample';
      state.years = [];
      state.expanded = false;
      slot.setAttribute('data-sample-only', '1');
      slot.hidden = true;
      document.documentElement.classList.remove('fr-has-report');
      window.dispatchEvent(new CustomEvent('hd:dataset-loaded', { detail: null }));
      renderGate();
    }
  });

  window.addEventListener('hd:home-preview', (ev) => {
    const detail = (ev && ev.detail) || {};
    if (typeof detail.token === 'number' && detail.token !== state.token) return;
    if (detail.isSample) return;

    const years = Array.isArray(detail.years) ? detail.years : [];
    if (!years.length) {
      // Insufficient recorded days (<30 days in every calendar year): show neutral helper note only
      state.mode = 'short';
      state.years = [];
      state.expanded = false;
      slot.removeAttribute('data-sample-only');
      slot.hidden = true;
      document.documentElement.classList.remove('fr-has-report');
      window.dispatchEvent(new CustomEvent('hd:dataset-loaded', { detail: null }));
      renderGate();
      return;
    }

    state.mode = 'personal';
    state.years = years;
    state.expanded = false;
    slot.removeAttribute('data-sample-only');
    slot.hidden = true;
    document.documentElement.classList.remove('fr-has-report');
    window.dispatchEvent(new CustomEvent('hd:dataset-loaded', { detail: getDatasetState() }));
    renderGate();
  });

  window.addEventListener('hd:full-report', (ev) => {
    const rep = ev && ev.detail;
    if (rep && Array.isArray(rep.years) && rep.years.length && state.mode === 'personal') {
      slot.removeAttribute('data-sample-only');
      if (state.expanded) {
        slot.hidden = false;
      }
      setTimeout(() => {
        syncReportPrintState();
        if (state.pendingScrollToReport) {
          state.pendingScrollToReport = false;
          if (!slot.hidden) {
            const reportEl = document.getElementById('fr-report');
            smoothScrollTo(reportEl && !reportEl.hidden ? reportEl : slot);
          }
        }
      }, 0);
    } else {
      state.pendingScrollToReport = false;
      setTimeout(syncReportPrintState, 0);
    }
  });

  window.addEventListener('hd:worker-error', () => {
    resetAll();
  });

  // If this tab just completed license activation via checkout return URL, surface the confirmation notice
  if (unlockApi.getLastNotice() === 'unlocked' && state.mode === 'none') {
    slot.hidden = false;
  }

  unlockApi.subscribe((snapshot) => {
    if (state.mode === 'personal' && state.years.length > 0) {
      if (snapshot.unlocked && state.expanded) {
        slot.hidden = false;
      }
      renderGate();
      setTimeout(syncReportPrintState, 0);
    } else if (state.mode === 'none' && snapshot.notice === 'unlocked') {
      slot.hidden = false;
    } else {
      setTimeout(syncReportPrintState, 0);
    }
  });
})();
