/* HealthDock year share cards: every word drawn on the new cards and shown in the new controls.
 * Draft copy — replace this object as a whole when the copy is final. Code elsewhere has no literal copy.
 * Browser: window.YearCardText. Node: module.exports.
 */

'use strict';

(function (root) {
  const EN_MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const EN_MONTHS_LONG = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  const EN_WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const ZH_MONTHS = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
  const ZH_WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  // Same official Apple Health workout names as assets/year-review.js
  const ZH_WORKOUTS = {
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

  const EN_TYPE_TITLE = {
    Running: ['RUNNER', 'AT HEART'],
    Cycling: ['CYCLIST', 'AT HEART'],
    Walking: ['WALKER', 'AT HEART'],
    Hiking: ['HIKER', 'AT HEART'],
    Swimming: ['SWIMMER', 'AT HEART'],
    Yoga: ['YOGI', 'AT HEART'],
    'Traditional Strength Training': ['LIFTER', 'AT HEART'],
    'Functional Strength Training': ['LIFTER', 'AT HEART'],
  };
  const EN_TYPE_TRAIT = {
    Running: 'RUNS MOST',
    Cycling: 'RIDES MOST',
    Walking: 'WALKS MOST',
    Hiking: 'HIKES MOST',
    Swimming: 'SWIMS MOST',
    Yoga: 'YOGA MOST',
    'Traditional Strength Training': 'LIFTS MOST',
    'Functional Strength Training': 'LIFTS MOST',
  };

  // Chinese persona titles exist only for these types; every other type falls back to a generic title.
  const ZH_TYPE_TITLE = {
    Running: '跑步', Cycling: '骑行', Walking: '步行', Hiking: '徒步', Swimming: '游泳', Yoga: '瑜伽',
    'Traditional Strength Training': '力量', 'Functional Strength Training': '力量',
  };

  const enType = (t) => String(t || 'Other').toUpperCase();
  const zhType = (t) => ZH_WORKOUTS[t] || t || ZH_WORKOUTS.Other;
  const plural = (n, one, many) => (n === 1 ? one : many);

  const YearCardText = {
    en: {
      brand: 'HEALTHDOCK',
      url: 'GETHEALTHDOCK.COM/WRAPPED',
      platforms: 'IPHONE · MAC · WEB',
      monthLetters: ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
      workoutType: enType,

      orbit: {
        top: (year, days) => `MY ${year} · ${days} DAYS`,
        unit: 'STEPS',
        bestDate: (month, day) => `${EN_MONTHS_SHORT[month]} ${day}`,
        bestValue: (steps) => `${steps} · BEST DAY`,
      },
      // Bottom numbers on Orbit: big part, smaller unit after it, label under it.
      orbitStat: {
        marathons: (n) => ({ num: `${n}×`, small: '', label: 'MARATHONS ON FOOT' }),
        distance: (v, unit) => ({ num: v, small: unit === 'mi' ? ' MI' : ' KM', label: 'ON FOOT' }),
        workouts: (v) => ({ num: v, small: '', label: 'WORKOUTS' }),
        streak: (n) => ({ num: `${n} ${plural(n, 'day', 'days')}`, small: '', label: 'WORKOUT STREAK' }),
        days: (v) => ({ num: v, small: '', label: 'DAYS RECORDED' }),
      },

      poster: {
        top: (year) => `MY ${year} ON FOOT`,
        lead: 'I WALKED & RAN',
        unitKm: 'KILOMETERS',
        unitMi: 'MILES',
        unitSteps: 'STEPS',
        inDays: (days) => `IN ${days} DAYS`,
        stampRing: (n) => `THAT IS · ${n} ${plural(n, 'MARATHON', 'MARATHONS')} · `,
        stampCenter: (n) => `${n}×`,
        bestMonth: (month) => `${EN_MONTHS_SHORT[month]} · BEST MONTH`,
      },
      posterFact: {
        steps: (v) => `${v} STEPS`,
        workouts: (v) => `${v} WORKOUTS`,
        streak: (n) => `${n}-DAY STREAK`,
        days: (v) => `${v} DAYS`,
      },

      persona: {
        chip: (year) => `MY ${year} PERSONA`,
        eyebrow: (firstWord) => `This year I was ${/^[AEIOU]/i.test(firstWord) ? 'an' : 'a'}`,
        title: {
          month_peak: (p) => [EN_MONTHS_LONG[p.month], 'PEAKER'],
          weekend: () => ['WEEKEND', 'WANDERER'],
          weekday: () => ['WEEKDAY', 'REGULAR'],
          steady: () => ['STEADY', 'STEPPER'],
          big_day: () => ['BIG DAY', 'CHASER'],
          workout_type: (p) => EN_TYPE_TITLE[p.type] || (enType(p.type).length <= 9 ? [enType(p.type), 'REGULAR'] : ['WORKOUT', 'REGULAR']),
        },
        trait: {
          month_peak: (p) => `${EN_MONTHS_SHORT[p.month]} +${p.pct}%`,
          weekend: () => 'WEEKEND WALKER',
          weekday: () => 'WEEKDAY WALKER',
          steady: () => 'STEADY PACE',
          big_day: () => 'ONE BIG DAY',
          workout_type: (p) => EN_TYPE_TRAIT[p.type] || `MOSTLY ${enType(p.type)}`,
        },
      },
      personaStat: {
        steps: (v) => ({ num: v, small: 'STEPS' }),
        distance: (v, unit) => ({ num: v, small: unit === 'mi' ? 'MI' : 'KM' }),
        workouts: (v) => ({ num: v, small: 'WORKOUTS' }),
        days: (v) => ({ num: v, small: 'DAYS' }),
      },

      story: {
        pageOf: (i, n) => `${i} / ${n}`,
        coverKicker: (year) => `HEALTHDOCK · ${year}`,
        coverTitle: ['MY YEAR', 'ON FOOT'],
        coverFoot: (days) => `${days} DAYS RECORDED`,
        stepsKicker: 'TOTAL STEPS',
        stepsUnit: (bigUnit) => (bigUnit === 'M' ? 'MILLION STEPS' : 'STEPS'),
        stepsDistance: (v, unit) => `${v} ${unit === 'mi' ? 'MI' : 'KM'} ON FOOT`,
        stepsMarathons: (n) => `THAT IS ${n} ${plural(n, 'MARATHON', 'MARATHONS')}`,
        bestKicker: 'MY BIGGEST DAY',
        bestMonth: (month) => EN_MONTHS_LONG[month],
        bestWeekday: (weekday, year) => `${EN_WEEKDAYS[weekday]} · ${year}`,
        bestStepsLabel: 'STEPS THAT DAY',
        workoutsKicker: 'WORKOUTS',
        workoutsUnit: 'WORKOUTS',
        workoutsHours: (h) => `${h} ${plural(h, 'HOUR', 'HOURS')} IN TOTAL`,
        workoutRow: (type, n) => `${enType(type)} · ${n}`,
        endTitle: ['MAKE YOURS', 'IN 2 MINUTES'],
        endLines: ['FREE · RUNS LOCALLY IN YOUR BROWSER', 'DAILY SYNC: HEALTHDOCK FOR IPHONE & MAC'],
        endFoot: 'NOTHING UPLOADED',
      },

      ui: {
        styleLabel: 'Card style',
        themeLabel: 'Colors',
        styles: { orbit: 'Orbit', poster: 'Poster', persona: 'Stamp', classic: 'Classic' },
        themes: { midnight: 'Midnight', sunset: 'Sunset', cobalt: 'Cobalt', forest: 'Forest', paper: 'Paper', christmas: 'Christmas' },
        preHintHoliday: 'Christmas theme is on for Dec 20–26 · Click any color to preview sample:',
        preHint: 'Card colors · Click any theme to preview sample:',
        sampleCaption: (style, theme) => `${style} · ${theme}`,
        samplePreviewLabel: (label) => `Preview ${label} with sample data`,
        sampleChristmasAlt: 'Sample Year Card in the Orbit style with Christmas colors, built from sample data',
        reasons: { no_steps: 'Needs 30+ days of steps', no_persona: 'Not enough records yet' },
        stories: 'Stories',
        saveOne: 'Save this one',
        saveAll: 'Save all',
        includeEnd: 'Include end card',
        // d: { year, days, steps, distance, marathons, workouts, persona }; steps and distance arrive formatted, missing ones are null.
        shareText: (d) => {
          const far = d.distance ? ` (${d.distance}${d.marathons >= 1 ? `, or ${d.marathons} ${plural(d.marathons, 'marathon', 'marathons')}` : ''})` : '';
          const wk = d.workouts ? ` and ${d.workouts} ${plural(d.workouts, 'workout', 'workouts')}` : '';
          return `My ${d.year} in Apple Health: ${d.steps} steps${far}${wk} across ${d.days} days. Built locally in my browser: gethealthdock.com/wrapped #AppleHealth`;
        },
      },
    },

    zh: {
      brand: '健康坞 HEALTHDOCK',
      url: 'GETHEALTHDOCK.COM/WRAPPED',
      platforms: 'IPHONE · MAC · 网页',
      monthLetters: null, // month letters are drawn on English cards only
      workoutType: zhType,

      orbit: {
        top: (year, days) => `我的 ${year} · ${days} 天`,
        unit: '步',
        bestDate: (month, day) => `${month + 1} 月 ${day} 日`,
        bestValue: (steps) => `${steps} 步 · 全年最高`,
      },
      orbitStat: {
        marathons: (n) => ({ num: String(n), small: '场', label: '全程马拉松的距离' }),
        distance: (v, unit) => ({ num: v, small: unit === 'mi' ? '英里' : '公里', label: '步行跑步距离' }),
        workouts: (v) => ({ num: v, small: '次', label: '训练' }),
        streak: (n) => ({ num: String(n), small: '天', label: '连续训练' }),
        days: (v) => ({ num: v, small: '天', label: '有记录天数' }),
      },

      poster: {
        top: (year) => `我的 ${year}`,
        lead: '这一年连走带跑',
        unitKm: '公里',
        unitMi: '英里',
        unitSteps: '步',
        inDays: (days) => `${days} 天的记录`,
        stampRing: () => '相当于 · 全程马拉松 · ',
        stampCenter: (n) => `${n}场`,
        bestMonth: (month) => `${month + 1} 月 · 最活跃`,
      },
      posterFact: {
        steps: (v) => `${v}步`,
        workouts: (v) => `${v} 次训练`,
        streak: (n) => `连续训练 ${n} 天`,
        days: (v) => `${v} 天有记录`,
      },

      persona: {
        chip: (year) => `我的 ${year} 称号`,
        eyebrow: () => '这一年，我是',
        title: {
          month_peak: (p) => [`${p.month + 1}月`, '活跃派'],
          weekend: () => ['周末', '出门派'],
          weekday: () => ['平日', '多走派'],
          steady: () => ['步数', '稳定派'],
          big_day: () => ['单日', '暴走派'],
          workout_type: (p) => (ZH_TYPE_TITLE[p.type] ? [ZH_TYPE_TITLE[p.type], '专一派'] : ['训练', '常客']),
        },
        trait: {
          month_peak: (p) => `${p.month + 1} 月 +${p.pct}%`,
          weekend: () => '周末出动',
          weekday: () => '工作日多走',
          steady: () => '每天差不多',
          big_day: () => '单日特别多',
          workout_type: (p) => `${zhType(p.type)}最多`,
        },
      },
      personaStat: {
        steps: (v) => ({ num: v, small: '步' }),
        distance: (v, unit) => ({ num: v, small: unit === 'mi' ? '英里' : '公里' }),
        workouts: (v) => ({ num: v, small: '次训练' }),
        days: (v) => ({ num: v, small: '天' }),
      },

      story: {
        pageOf: (i, n) => `${i} / ${n}`,
        coverKicker: (year) => `健康坞 · ${year}`,
        coverTitle: ['这一年', '走了多远'],
        coverFoot: (days) => `${days} 天有记录`,
        stepsKicker: '全年总步数',
        stepsUnit: (bigUnit) => (bigUnit === '万' ? '万步' : '步'),
        stepsDistance: (v, unit) => `步行跑步 ${v} ${unit === 'mi' ? '英里' : '公里'}`,
        stepsMarathons: (n) => `相当于 ${n} 场全程马拉松`,
        bestKicker: '走得最多的一天',
        bestMonth: (month) => `${month + 1} 月`,
        bestWeekday: (weekday, year) => `${ZH_WEEKDAYS[weekday]} · ${year}`,
        bestStepsLabel: '当天步数',
        workoutsKicker: '训练',
        workoutsUnit: '次训练',
        workoutsHours: (h) => `共 ${h} 小时`,
        workoutRow: (type, n) => `${zhType(type)} · ${n}`,
        endTitle: ['做一张', '你自己的'],
        endLines: ['免费 · 浏览器本地生成 · 不上传', '每天自动同步：健康坞 IPHONE 与 MAC 版'],
        endFoot: '数据不上传',
      },

      ui: {
        styleLabel: '卡片样式',
        themeLabel: '配色',
        styles: { orbit: '年轮', poster: '海报', persona: '印章', classic: '经典' },
        themes: { midnight: '深夜', sunset: '落日', cobalt: '钴蓝', forest: '森林', paper: '素纸', christmas: '圣诞' },
        preHintHoliday: '12 月 20–26 日默认开启圣诞主题 · 点配色可看示例预览：',
        preHint: '卡片配色 · 点任一主题可看示例预览：',
        sampleCaption: (style, theme) => `${style} · ${theme}`,
        samplePreviewLabel: (label) => `用示例数据预览「${label}」`,
        sampleChristmasAlt: '年轮样式、圣诞配色的年度卡片示例（示例数据）',
        reasons: { no_steps: '步数记录不足 30 天', no_persona: '记录还不够，暂时没有称号' },
        stories: '连续几张',
        saveOne: '保存这一张',
        saveAll: '保存全部',
        includeEnd: '带上结尾卡',
        // d: { year, days, steps, distance, marathons, workouts, persona }; steps and distance arrive formatted, missing ones are null.
        shareText: (d) => {
          const dist = d.distance ? `（${d.distance}）` : '';
          const tail = d.persona ? `，年度称号是「${d.persona}」` : '';
          return `把 ${d.year} 年苹果健康的数据导出来看了一眼：${d.days} 天走了 ${d.steps} 步${dist}${tail}。`;
        },
      },
    },
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = YearCardText;
  } else {
    root.YearCardText = YearCardText;
  }
})(typeof self !== 'undefined' ? self : this);
