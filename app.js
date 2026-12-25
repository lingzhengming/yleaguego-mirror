(function () {
  'use strict';
var D = window.YLG_CORE ? window.YLG_CORE.buildViewDataFromStorage() : (window.YLG_DATA || {});
if (window.YLG_FEATURES) D.features = window.YLG_FEATURES;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var num = function (n) { n = Number(n); return isFinite(n) ? n : 0; };
  var fmtInt = function (n) { return Math.round(num(n)).toLocaleString('en-US'); };
  var fmtPt = function (n) { n = num(n); return (n > 0 ? '+' : '') + n.toFixed(1); };
  var fmtPct = function (n, d) { return num(n).toFixed(d == null ? 1 : d) + '%'; };
  var signCls = function (n) { return num(n) >= 0 ? 'pos' : 'neg'; };
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function currentMonthStr() { return todayStr().slice(0, 7); }
  function dayStartMs(iso) {
    var p = window.YLG_CORE && window.YLG_CORE.dateParts ? window.YLG_CORE.dateParts(String(iso || '')) : null;
    if (p) return new Date(p.year, p.month - 1, p.day).getTime();
    var d = new Date(String(iso || '') + 'T00:00:00');
    return isFinite(d.getTime()) ? d.getTime() : 0;
  }
  function firstChar(s) {
    var arr = Array.from(String(s || ''));
    return arr.length ? arr[0] : '?';
  }
  var DAY = 86400000;
  var GAMES = (D.games || []).slice().sort(function (a, b) { return (a.t || 0) - (b.t || 0) || (a.id || 0) - (b.id || 0); });
  var RANKED_GAMES = GAMES.filter(function (g) { return !g.excludeFromTotal; });
  var EXCLUDED_COUNT = GAMES.length - RANKED_GAMES.length;
  var ATH = D.athletes || [];
  var ATH_BY_NAME = Object.create(null);
  ATH.forEach(function (a) { ATH_BY_NAME[a.name] = a; });
  var ROSTER_BY_NAME = Object.create(null);
  (D.roster || []).forEach(function (r) { ROSTER_BY_NAME[r.name] = r; });
  var SEASON_NOW = D.summary && D.summary.season ? D.summary.season : null;
  var VIEWS = [
    { id: 'home', nav: '主页', label: '主页' },
    { id: 'rank', nav: '总积分', label: '总积分榜' },
    { id: 'ladder', nav: '天梯', label: '天梯榜' },
    { id: 'month', nav: '月度', label: '月度榜单' },
    { id: 'season', nav: '赛季', label: '赛季榜' },
    { id: 'player', nav: '雀士', label: '雀士档案' },
    { id: 'detail', nav: '明细', label: '对局明细' },
    { id: 'yakuman', nav: '役满', label: '役满殿堂' },
    { id: 'rules', nav: '规则', label: '规则说明' },
{ id: 'features', nav: '版本特性', label: '版本特性' }
  ];
  var RANK_SORTS = [
    { key: 'score', label: '累计 pt' },
    { key: 'max', label: '最高分' },
    { key: 'avg', label: '平均得分' },
    { key: 'avgRank', label: '均顺' },
    { key: 'firstRate', label: '1位率' }
  ];
  var LOGOS = {
    a: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="5" y="5" width="24" height="24" rx="7" fill="currentColor"/><rect x="35" y="5" width="24" height="24" rx="7" fill="currentColor"/><rect x="5" y="35" width="24" height="24" rx="7" fill="currentColor"/><rect x="35" y="35" width="24" height="24" rx="7" fill="#b3382c"/></svg>',
    b: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="4" y="4" width="56" height="56" rx="14" fill="#b3382c"/><rect x="9" y="9" width="46" height="46" rx="10" fill="none" stroke="rgba(255,255,255,.36)" stroke-width="1.4"/><text x="32" y="46" text-anchor="middle" font-family="\'Songti SC\',\'STSong\',\'SimSun\',serif" font-size="36" font-weight="700" fill="#fff8ee">立</text></svg>',
    c: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="4" y="4" width="56" height="56" rx="14" fill="#1f6b4c"/><rect x="11" y="11" width="42" height="42" rx="9" fill="#fbf7ec"/><text x="32" y="45" text-anchor="middle" font-family="\'Songti SC\',\'STSong\',\'SimSun\',serif" font-size="32" font-weight="700" fill="#15523a">平</text></svg>'
  };
var state = {
  view: 'home',
  player: (ATH[0] && ATH[0].name) || '',
  playerReady: false,
  playerRange: { kind: 'all', from: '', to: '' },
    comparePlayer: '',
    detailRange: { kind: 'all', from: '', to: '' },
    detailSort: 'desc',
    rankMetric: 'score',
    rankDir: 'desc',
    rankDensity: 'comfort',
  seasonId: SEASON_NOW ? SEASON_NOW.id : ''
};
var THEME_KEY = '__ylg_local__theme';
function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}
function applyTheme(theme, persist) {
  theme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', theme);
  var label = document.querySelector('#themeToggle .theme-text');
  if (label) label.textContent = theme === 'dark' ? '白天' : '夜间';
  var btn = document.getElementById('themeToggle');
  if (btn) {
    btn.title = theme === 'dark' ? '切换到白天模式' : '切换到夜间模式';
    btn.setAttribute('aria-label', theme === 'dark' ? '切换到白天模式' : '切换到夜间模式');
  }
  var mm = document.querySelector('.mm-theme');
  if (mm) mm.textContent = theme === 'dark' ? '切换到白天模式' : '切换到夜间模式';
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#000000' : '#f5f5f7');
  if (persist) { try { localStorage.setItem(THEME_KEY, theme); } catch (e) {} }
}
function toggleTheme() {
  applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
}

  // ---------- small helpers ----------
  function dateStr(d) {
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function quickRange(kind) {
    if (kind === 'all') return { from: '', to: '' };
    var today = todayStr();
    if (kind === 'month') return { from: today.slice(0, 7) + '-01', to: today };
    var days = kind === '7' ? 6 : 29;
    var d = new Date(dayStartMs(today) - days * DAY);
    return { from: dateStr(d), to: today };
  }
  function filterByRange(games, from, to) {
    return games.filter(function (g) { return (!from || g.day >= from) && (!to || g.day <= to); });
  }
  function seasonCalc(s) {
    if (!s || !s.start || !s.end) return { total: 0, elapsed: 0, left: 0, progress: 0 };
    var startMs = dayStartMs(s.start);
    var endMs = dayStartMs(s.end);
    var todayMs = dayStartMs(todayStr());
    var total = Math.max(1, Math.round((endMs - startMs) / DAY) + 1);
    var elapsed = todayMs < startMs ? 0 : Math.min(total, Math.round((todayMs - startMs) / DAY) + 1);
    return { total: total, elapsed: elapsed, left: total - elapsed, progress: Math.round(elapsed / total * 100) };
  }
  function seasonStatus(s) {
    if (!s || !s.start || !s.end) return '未设置';
    var today = todayStr();
    if (today < s.start) return '未开始';
    if (today > s.end) return '已结束';
    return '进行中';
  }
  function monthLabel(key) {
    var p = key.split('-');
    return p[0] + '年' + Number(p[1]) + '月';
  }
  function pageHead(eyebrow, title, lead, meta) {
    return '<header class="page-head"><div class="page-head-main"><p class="eyebrow">' + eyebrow + '</p><h1 class="page-title">' + title + '</h1><p class="lead">' + lead + '</p></div>' + (meta ? '<div class="page-meta">' + meta + '</div>' : '') + '</header>';
  }
  function eventTitle(e) {
    if (!e) return '';
    if (e.label) return e.label;
    if (e.type === 'promote') return e.ten ? '十段战晋级' : (e.early ? '提前晋级' : '晋级');
    if (e.type === 'demote') return '降级';
    if (e.type === 'placement') return '新人定级';
    if (e.type === 'tenfail') return '十段战未达标';
    if (e.type === 'hold') return '段位保持';
    return '';
  }
  function yakForGame(g) {
    return D.yakumans.filter(function (y) { return (y.game != null && String(y.game) === String(g.id)) || (y.line && y.line === g.line); });
  }
  function recentRanks() {
    var m = Object.create(null);
    RANKED_GAMES.forEach(function (g) {
      g.arr.forEach(function (p, i) {
        (m[p.name] || (m[p.name] = [])).push({ rank: i + 1, date: g.date });
      });
    });
    Object.keys(m).forEach(function (k) { m[k] = m[k].slice(-5); });
    return m;
  }
  function lastDates() {
    var m = Object.create(null);
    RANKED_GAMES.forEach(function (g) { g.arr.forEach(function (p) { m[p.name] = g.date; }); });
    return m;
  }
  var RECENT5 = recentRanks();
  var LASTDATE = lastDates();

  function computeStandings(games) {
    var m = Object.create(null);
    games.forEach(function (g) {
      g.arr.forEach(function (p, idx) {
        if (!p || !p.name) return;
        var x = m[p.name];
        if (!x) {
          var a = ATH_BY_NAME[p.name] || {};
          x = m[p.name] = { name: p.name, tier: a.tier || '新人', n: 0, score: 0, r: [0, 0, 0, 0], pts: [] };
        }
        x.n++; x.score += num(p.score); x.r[idx]++; x.pts.push(num(p.pts));
      });
    });
    return Object.keys(m).map(function (k) {
      var x = m[k], n = x.n;
      var sumRank = x.r.reduce(function (s, v, i) { return s + v * (i + 1); }, 0);
      var avgPts = x.pts.reduce(function (a, b) { return a + b; }, 0);
      return {
        name: x.name, tier: x.tier, n: n, score: x.score, ranks: x.r, r: x.r,
        avgRank: sumRank / n, max: Math.max.apply(null, x.pts), min: Math.min.apply(null, x.pts),
        avg: avgPts / n, firstRate: x.r[0] / n * 100,
        secondRate: x.r[1] / n * 100, thirdRate: x.r[2] / n * 100,
        fourthRate: x.r[3] / n * 100, top2Rate: (x.r[0] + x.r[1]) / n * 100,
        top3Rate: (x.r[0] + x.r[1] + x.r[2]) / n * 100
      };
    }).sort(function (a, b) { return b.score - a.score || a.avgRank - b.avgRank || a.name.localeCompare(b.name, 'zh-CN'); })
      .map(function (x, i) { x.rank = i + 1; return x; });
  }

  function sparkSvg(vals) {
    if (!vals || vals.length < 2) return '';
    var w = 120, h = 32, pad = 3;
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), span = (max - min) || 1;
    var pts = vals.map(function (v, i) {
      return [(pad + i * (w - pad * 2) / (vals.length - 1)).toFixed(1), (h - pad - ((v - min) / span) * (h - pad * 2)).toFixed(1)];
    });
    var last = pts[pts.length - 1];
    return '<svg class="sparkline" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts.map(function (p) { return p.join(','); }).join(' ') + '"></polyline><circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.4"></circle></svg>';
  }

  // ---------- home ----------
  function homeCardsHTML() {
    var curMonth = currentMonthStr();
    var sc = SEASON_NOW ? seasonCalc(SEASON_NOW) : { total: 0, elapsed: 0, left: 0, progress: 0 };
    var seasonGames = SEASON_NOW ? GAMES.filter(function (g) { return g.day >= SEASON_NOW.start && g.day <= SEASON_NOW.end; }).length : GAMES.length;
    var top3 = ATH.slice(0, 3);
    var ladder3 = (D.ladder || []).slice(0, 3);
    var monthRows = computeStandings(GAMES.filter(function (g) { return g.month === curMonth; }));
    var latestYk = (D.yakumans || []).slice().sort(function (a, b) { return dayStartMs(b.date) - dayStartMs(a.date); })[0];
    var latestGame = GAMES[GAMES.length - 1];
    var rosterList = (D.roster && D.roster.length ? D.roster : ATH);
    var roster = rosterList.slice(0, 8).map(function (a) { return '<span>' + esc(a.name) + '</span>'; }).join('') + (rosterList.length > 8 ? '<span>+' + (rosterList.length - 8) + '</span>' : '');
    var feat = D.features || { version: '3.0', headline: '版本特性', groups: [] };

    return '<a class="hcard span-7" href="#season" data-goto="season">' +
      '<div class="hc-head"><span class="hc-label">赛季进度</span><span class="hc-arrow">查看赛季 →</span></div>' +
      '<h2 class="hc-title">' + esc(SEASON_NOW ? SEASON_NOW.name : '暂无赛季') + '</h2>' +
      '<div class="hc-big">' + sc.progress + '<small>%</small></div>' +
      '<div class="hc-progress"><i style="width:' + sc.progress + '%"></i></div>' +
      '<div class="hc-sub">' + (SEASON_NOW ? (esc(SEASON_NOW.start) + ' — ' + esc(SEASON_NOW.end) + ' · 已进行 ' + sc.elapsed + ' 天 · 还剩 ' + sc.left + ' 天') : '请在管理后台创建赛季') + '</div>' +
      '<div class="hc-minis"><span><b>' + seasonGames + '</b>正式半庄</span><span><b>' + D.summary.players + '</b>位雀士</span><span><b>' + D.summary.yakumans + '</b>座役满</span></div>' +
      '</a>' +

      '<a class="hcard span-5" href="#rank" data-goto="rank">' +
      '<div class="hc-head"><span class="hc-label">总积分榜</span><span class="hc-arrow">查看全部 →</span></div>' +
      '<div class="hc-rows">' + top3.map(function (a) {
        return '<div class="hc-row"><span class="hc-rank">' + a.rank + '</span><span class="hc-name">' + esc(a.name) + '<span class="hc-tier">' + esc(a.tier) + '</span></span><span class="hc-pt">' + fmtPt(a.score) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="hc-foot">共 ' + ATH.length + ' 位雀士 · 累计 pt 排序' + (EXCLUDED_COUNT ? '（不含 BETA）' : '') + '</div>' +
      '</a>' +

      '<a class="hcard span-4" href="#ladder" data-goto="ladder">' +
      '<div class="hc-head"><span class="hc-label">天梯榜</span><span class="hc-arrow">查看全部 →</span></div>' +
      '<div class="hc-rows">' + ladder3.map(function (x, i) {
        return '<div class="hc-row"><span class="hc-rank">' + (i + 1) + '</span><span class="hc-name">' + esc(x.name) + '<span class="hc-tier">' + esc(x.tier) + '</span></span><span class="hc-pt">' + Number(x.rate).toFixed(1) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="hc-foot">' + (D.ladder || []).length + ' 人上榜 · 门槛 5 半庄 · 起始 1000 分</div>' +
      '</a>' +

      '<a class="hcard span-4" href="#month" data-goto="month">' +
      '<div class="hc-head"><span class="hc-label">月度榜单</span><span class="hc-arrow">查看全部 →</span></div>' +
      '<h2 class="hc-title">' + monthLabel(curMonth) + '</h2>' +
      '<div class="hc-rows">' + monthRows.slice(0, 3).map(function (a) {
        return '<div class="hc-row"><span class="hc-rank">' + a.rank + '</span><span class="hc-name">' + esc(a.name) + '<span class="hc-tier">' + esc(a.tier) + '</span></span><span class="hc-pt">' + fmtPt(a.score) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="hc-foot">' + (D.summary.months[curMonth] || 0) + ' 局 · ' + monthRows.length + ' 位雀士参与</div>' +
      '</a>' +

      '<a class="hcard span-4" href="#yakuman" data-goto="yakuman">' +
      '<div class="hc-head"><span class="hc-label">役满殿堂</span><span class="hc-arrow">查看全部 →</span></div>' +
      '<div class="hc-big">' + D.yakumans.length + '<small>座</small></div>' +
      (latestYk ? '<div class="hc-yk">最新：<b>' + esc(latestYk.player) + '</b> · ' + esc(latestYk.type) + '<br>' + esc(latestYk.date) + '</div>' : '<div class="hc-yk">还没有记录</div>') +
      '<div class="hc-foot">全部役满记录均在役满殿堂</div>' +
      '</a>' +

      '<a class="hcard span-3" href="#player" data-goto="player">' +
      '<div class="hc-head"><span class="hc-label">雀士档案</span><span class="hc-arrow">进入 →</span></div>' +
      '<div class="hc-big">' + rosterList.length + '<small>位</small></div>' +
      '<div class="hc-roster">' + roster + '</div>' +
      '<div class="hc-foot">完整雀士名单与历史数据</div>' +
      '</a>' +

      '<a class="hcard span-3" href="#detail" data-goto="detail">' +
      '<div class="hc-head"><span class="hc-label">对局明细</span><span class="hc-arrow">进入 →</span></div>' +
      '<div class="hc-big">' + GAMES.length + '<small>局</small></div>' +
      '<div class="hc-sub">最近 ' + esc(latestGame ? latestGame.date : '—') + (EXCLUDED_COUNT ? '<br>正式 ' + RANKED_GAMES.length + ' · BETA ' + EXCLUDED_COUNT : '') + '</div>' +
      '<div class="hc-foot">默认显示全部历史 · 支持日期筛选</div>' +
      '</a>' +

      '<a class="hcard span-3" href="#rules" data-goto="rules">' +
      '<div class="hc-head"><span class="hc-label">规则说明</span><span class="hc-arrow">进入 →</span></div>' +
      '<div class="hc-big">2<small>章</small></div>' +
      '<div class="hc-sub">段位体系与升段要求<br>平江公式规则简章</div>' +
      '<div class="hc-foot">计分、段位、天梯与统计口径</div>' +
      '</a>' +

'<a class="hcard span-3" href="#features" data-goto="features">' +
'<div class="hc-head"><span class="hc-label">版本特性</span><span class="hc-arrow">进入 →</span></div>' +
'<h2 class="hc-title">' + esc(feat.version || '3.0') + ' 全新改版</h2>' +
'<div class="hc-sub">' + esc(feat.headline || '') + '</div>' +
'<div class="hc-foot">' + (feat.groups ? feat.groups.length : 0) + ' 组更新要点</div>' +
'</a>' +

'<a class="hcard span-12" href="condition.html">' +
'<div class="hc-head"><span class="hc-label">实战工具 · All Last</span><span class="hc-arrow">打开计算器 ↗</span></div>' +
'<h2 class="hc-title">南四条件战计算器</h2>' +
'<div class="hc-sub">尾位逆三避四 / 逆二 / 逆一、三位 / 二位 / 一位防守预警全视角推演；支持比赛总 PT 条件计算与自定义顺位马点。</div>' +
'<div class="hc-foot">默认平江公式规则 · 支持切上满贯 / 西入线 / 同分顺位 / 流局听牌模拟</div>' +
'</a>';
  }
  function buildHomeView() {
    return '<section class="view" data-view="home"><div class="wrap">' +
      pageHead('平江立直麻将研习社 · 牌桌总览', '牌桌总览', '赛季、榜单、雀士与对局，每一块内容都在下面的卡片里。卡片是精简摘要，点进去看完整数据。', '<b>' + GAMES.length + '</b> 局 · <b>' + D.roster.length + '</b> 位雀士 · <b>' + D.yakumans.length + '</b> 座役满<br>数据截至 ' + esc(D.summary.latest || '—')) +
      '<div class="home-grid">' + homeCardsHTML() + '</div>' +
    '</div></section>';
  }

  // ---------- ranking ----------
  function buildRankView() {
    return '<section class="view" data-view="rank"><div class="wrap">' +
      pageHead('总积分榜 · ' + RANKED_GAMES.length + ' 局', '总积分榜', '全历史正式局累计 pt 排序，同分按平均顺位。' + (EXCLUDED_COUNT ? '（不含 ' + EXCLUDED_COUNT + ' 局 BETA 试运行对局）' : '') + '点任意一位雀士，查看他的完整档案与全部对局。', '<b>' + RANKED_GAMES.length + '</b> 局 · <b>' + ATH.length + '</b> 位雀士<br>当前赛季 ' + esc(SEASON_NOW ? SEASON_NOW.name : '未设置')) +
      '<div class="toolbar">' +
        '<div class="seg" id="rankSort" aria-label="排序指标"></div>' +
        '<div class="seg" id="rankDensity" aria-label="显示密度"><button type="button" data-density="comfort"' + (state.rankDensity === 'comfort' ? ' class="active"' : '') + '>舒适</button><button type="button" data-density="compact"' + (state.rankDensity === 'compact' ? ' class="active"' : '') + '>紧凑</button></div>' +
        '<span class="tool-note" id="rankNote"></span>' +
      '</div>' +
      '<div id="rankList" class="rank-list"></div>' +
    '</div></section>';
  }
  function updateRankToolbar() {
    var sort = $('#rankSort'); if (sort) sort.innerHTML = RANK_SORTS.map(function (s) {
      var on = state.rankMetric === s.key;
      var arrow = on ? (state.rankDir === 'desc' ? '↓' : '↑') : '';
      return '<button type="button" data-rank-metric="' + s.key + '"' + (on ? ' class="active"' : '') + '>' + s.label + (arrow ? '<i>' + arrow + '</i>' : '') + '</button>';
    }).join('');
    var dens = $('#rankDensity');
    if (dens) $$('button', dens).forEach(function (b) { b.classList.toggle('active', b.dataset.density === state.rankDensity); });
    var s = RANK_SORTS.filter(function (x) { return x.key === state.rankMetric; })[0];
    var note = $('#rankNote');
    if (note) note.textContent = '当前按' + (s ? s.label : '') + (state.rankDir === 'desc' ? '降序' : '升序') + '排列';
  }
  function buildRankRow(a, position) {
    var rec = RECENT5[a.name] || [];
    var recent = rec.map(function (x) { return '<span class="r' + x.rank + '" title="' + esc(x.date) + ' · ' + x.rank + '位">' + x.rank + '</span>'; }).join('');
    var last = LASTDATE[a.name] || '';
    return '<a class="rank-row" href="#player" data-goto="player" data-player="' + esc(a.name) + '">' +
      '<span class="rk-no">' + (position < 10 ? '0' + position : position) + '</span>' +
      '<div class="rk-main">' +
        '<span class="rk-head"><span class="rk-name">' + esc(a.name) + '</span><span class="tag">' + esc(a.tier) + '</span>' +
          (recent ? '<span class="recent5" title="最近 5 局（旧 → 新）">近5局 ' + recent + '</span>' : '') +
          (last ? '<span class="rk-last">最近 ' + esc(last.slice(5)) + '</span>' : '') +
        '</span>' +
        '<div class="rk-meta"><b>' + a.n + '</b> 局 · 均顺 <b>' + num(a.avgRank).toFixed(2) + '</b> · 均分 <b>' + fmtInt(a.avg) + '</b> · 最高 <b>' + fmtInt(a.max) + '</b> · 最低 <b>' + fmtInt(a.min) + '</b></div>' +
        '<div class="rk-bar" aria-hidden="true"><span class="s1" style="width:' + a.firstRate + '%"></span><span class="s2" style="width:' + a.secondRate + '%"></span><span class="s3" style="width:' + a.thirdRate + '%"></span><span class="s4" style="width:' + a.fourthRate + '%"></span></div>' +
        '<div class="rk-legend"><span>1位 <b>' + fmtPct(a.firstRate) + '</b></span><span>2位 <b>' + fmtPct(a.secondRate) + '</b></span><span>3位 <b>' + fmtPct(a.thirdRate) + '</b></span><span>4位 <b>' + fmtPct(a.fourthRate) + '</b></span><span>连对 <b>' + fmtPct(a.top2Rate) + '</b></span></div>' +
      '</div>' +
      '<div class="rk-side"><span class="rk-pt ' + signCls(a.score) + '">' + fmtPt(a.score) + '<small>PT</small></span></div>' +
    '</a>';
  }
  function renderRankList() {
    var list = $('#rankList'); if (!list) return;
    var sorted = ATH.slice().sort(function (a, b) {
      var key = state.rankMetric;
      var d = num(a[key]) - num(b[key]);
      if (state.rankDir === 'desc') d = -d;
      return d || a.rank - b.rank;
    });
    list.className = 'rank-list' + (state.rankDensity === 'compact' ? ' compact' : '');
    list.innerHTML = sorted.map(function (a, i) { return buildRankRow(a, i + 1); }).join('');
    updateRankToolbar();
  }

  // ---------- ladder ----------
function buildLadderView() {
var rows = D.ladder.map(function (x, i) {
      var pos = i + 1;
      var dlt = num(x.delta);
      var cls = dlt > 0.05 ? 'up' : (dlt < -0.05 ? 'down' : '');
      var dtxt = Math.abs(dlt) < 0.05 ? '±0.0' : (dlt > 0 ? '+' : '') + dlt.toFixed(1);
      var meta = esc(x.tier) + ' · ' + x.n + ' 半庄 · 均顺 ' + num(x.avgRank).toFixed(2) + ' · 一位 ' + Math.round(num(x.firstRate)) + '%';
      var split = (pos > 1 && x.rate < 1000 && D.ladder[i - 1].rate >= 1000) ? '<div class="ld-split"><span>起始 1000 分</span></div>' : '';
      return split + '<a class="ld-row" href="#player" data-goto="player" data-player="' + esc(x.name) + '">' +
        '<span class="ld-no">' + (pos < 10 ? '0' + pos : pos) + '</span>' +
        '<span class="ld-who"><span class="ld-name">' + esc(x.name) + '</span><span class="ld-meta">' + meta + '</span></span>' +
        '<span class="ld-cell">' + x.n + '</span>' +
        '<span class="ld-cell">' + num(x.avgRank).toFixed(2) + '</span>' +
        '<span class="ld-cell">' + Math.round(num(x.firstRate)) + '%</span>' +
        '<span class="ld-spark">' + sparkSvg(x.spark) + '</span>' +
        '<span class="ld-rate"><b>' + num(x.rate).toFixed(1) + '</b><span class="delta ' + cls + '">' + dtxt + '</span></span>' +
'</a>';
}).join('');
var cards = D.ladder.map(function (x, i) {
var pos = i + 1;
var dlt = num(x.delta);
var cls = dlt > 0.05 ? 'up' : (dlt < -0.05 ? 'down' : '');
var dtxt = Math.abs(dlt) < 0.05 ? '±0.0' : (dlt > 0 ? '+' : '') + dlt.toFixed(1);
var split = (pos > 1 && x.rate < 1000 && D.ladder[i - 1].rate >= 1000) ? '<div class="ld-split"><span>起始 1000 分</span></div>' : '';
return split + '<a class="ladder-card" href="#player" data-goto="player" data-player="' + esc(x.name) + '">' +
'<div class="lc-top"><span class="lc-rank">' + (pos < 10 ? '0' + pos : pos) + '</span><span class="lc-who"><span class="lc-name">' + esc(x.name) + '</span><span class="lc-tier">' + esc(x.tier) + '</span></span><span class="lc-rate">' + num(x.rate).toFixed(1) + '<small>Rate</small></span></div>' +
'<div class="lc-stats"><span>半庄 <b>' + x.n + '</b></span><span>均顺 <b>' + num(x.avgRank).toFixed(2) + '</b></span><span>一位率 <b>' + Math.round(num(x.firstRate)) + '%</b></span><span class="delta ' + cls + '">近 5 局 ' + dtxt + '</span></div>' +
'<div class="lc-spark">' + sparkSvg(x.spark) + '</div></a>';
}).join('');
return '<section class="view" data-view="ladder"><div class="wrap">' +
      pageHead('天梯榜 · ' + D.ladder.length + ' 人上榜', '天梯榜', '从 1000 分起算，每局都在重新排列。打满 5 个半庄即可上榜，天梯分不影响段位。', '<b>' + D.ladder.length + '</b> 人上榜<br>门槛 5 半庄') +
      '<div class="formula"><code>Δ = 0.2 ×【 顺位分 +（max(1000, 桌均) − 自己）÷ 40 】</code> · 一位 +30 / 二位 +10 / 三位 −10 / 四位 −30 · 起始 <b>1000</b> 分 · 满 <b>5</b> 半庄进榜</div>' +
      '<div class="ladder-table"><div class="ladder-inner">' +
'<div class="ld-head"><span>#</span><span>雀士</span><span class="ld-cell">半庄</span><span class="ld-cell">均顺</span><span class="ld-cell">一位</span><span>走势</span><span class="ld-cell">Rate</span></div>' +
rows +
'</div></div>' +
'<div class="ladder-cards">' + cards + '</div>' +
'<div class="ladder-foot"><b>进榜门槛</b>：累计满 5 个半庄才显示，未满的照样在累计，打满自动出现。<br><b>起始分</b>：每人的第一局从 1000 起算，高于 1000 为净胜，低于为净负；虚线以上是净胜区。<br><b>独立体系</b>：天梯分不参与升降段，段位仍按原滑动窗口判定。</div>' +
'</div></section>';
}

  // ---------- monthly ----------
function monthRowsTable(rows) {
return '<div class="table-scroll month-table"><table class="data-table"><thead><tr><th>排名</th><th>雀士</th><th class="num">局数</th><th class="num">均顺</th><th class="num">均分</th><th class="num">累计 pt</th><th class="num">最高</th><th class="num">1位率</th><th class="num">连对率</th></tr></thead><tbody>' +
rows.map(function (x) {
        var roster = ROSTER_BY_NAME[x.name] || {};
        return '<tr><td class="num">' + x.rank + '</td><td><a class="player-link" href="#player" data-goto="player" data-player="' + esc(x.name) + '">' + esc(x.name) + '</a> <span class="tag">' + esc(x.tier) + '</span></td>' +
          '<td class="num">' + x.n + '</td><td class="num">' + num(x.avgRank).toFixed(2) + '</td><td class="num">' + fmtInt(x.avg) + '</td><td class="num ' + signCls(x.score) + '">' + fmtPt(x.score) + '</td><td class="num">' + fmtInt(x.max) + '</td><td class="num">' + fmtPct(x.firstRate) + '</td><td class="num">' + fmtPct(x.top2Rate) + '</td></tr>';
}).join('') + '</tbody></table></div>' + standingsCards(rows);
}
function standingsCards(rows) {
return '<div class="mobile-card-list">' + rows.map(function (x) {
var rk = x.rank <= 4 ? ' r' + x.rank : '';
return '<a class="stand-card" href="#player" data-goto="player" data-player="' + esc(x.name) + '">' +
'<div class="sc-top"><span class="sc-rank' + rk + '">' + (x.rank < 10 ? '0' : '') + x.rank + '</span><span class="sc-who"><span class="sc-name">' + esc(x.name) + '</span><span class="sc-tier">' + esc(x.tier) + '</span></span><span class="sc-score ' + signCls(x.score) + '">' + fmtPt(x.score) + '<small>pt</small></span></div>' +
'<div class="sc-stats"><span><small>局数</small><b>' + x.n + '</b></span><span><small>均顺</small><b>' + num(x.avgRank).toFixed(2) + '</b></span><span><small>均分</small><b>' + fmtInt(x.avg) + '</b></span><span><small>最高</small><b>' + fmtInt(x.max) + '</b></span></div>' +
'<div class="sc-rates"><span>1位率 <b>' + fmtPct(x.firstRate) + '</b></span><span>连对率 <b>' + fmtPct(x.top2Rate) + '</b></span></div>' +
'</a>';
}).join('') + '</div>';
}
  function buildMonthView() {
    var keys = Object.keys(D.summary.months).sort().reverse();
    var cards = keys.map(function (key) {
      var mg = GAMES.filter(function (g) { return g.month === key; });
      var exCnt = mg.filter(function (g) { return g.excludeFromTotal; }).length;
      var exBadge = exCnt ? (' <span class="tag">' + (exCnt === mg.length ? 'BETA · 不计总榜' : '含 BETA ' + exCnt + ' 局') + '</span>') : '';
      var rows = computeStandings(mg);
      return '<div class="month-card" id="month-' + key + '"><div class="month-head"><h2 class="month-title">' + monthLabel(key) + exBadge + '</h2><span class="month-meta">' + (D.summary.months[key] || 0) + ' 局 · ' + rows.length + ' 位雀士</span></div>' + monthRowsTable(rows) + '</div>';
    }).join('');
    return '<section class="view" data-view="month"><div class="wrap">' +
      pageHead('月度榜单 · 全部月份', '月度榜单', '按自然月统计累计 pt。默认列出全部月份，不隐藏历史月份。', '<b>' + keys.length + '</b> 个月份<br>共 ' + GAMES.length + ' 局') +
      '<div class="month-jump">' + keys.map(function (key) { return '<button type="button" data-jump="#month-' + key + '">' + monthLabel(key) + '</button>'; }).join('') + '</div>' +
      cards +
    '</div></section>';
  }

  // ---------- season ----------
  function seasonOrder() {
    var arr = D.seasons.slice().sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
    if (SEASON_NOW) {
      arr = arr.filter(function (s) { return s.id !== SEASON_NOW.id; });
      arr.unshift(SEASON_NOW);
    }
    return arr;
  }
  function buildSeasonView() {
    var seasons = seasonOrder();
    return '<section class="view" data-view="season"><div class="wrap">' +
      pageHead('赛季榜 · 区间统计', '赛季榜', '按自定义赛季区间统计累计 pt。可以切换赛季查看该区间的全部场次与完整榜单。', '<b>' + seasons.length + '</b> 个赛季<br>当前赛季 ' + esc(SEASON_NOW ? SEASON_NOW.name : '未设置')) +
      '<div class="seg" id="seasonSeg" aria-label="选择赛季">' + seasons.map(function (s) {
        return '<button type="button" data-season="' + esc(s.id) + '"' + (s.id === state.seasonId ? ' class="active"' : '') + '>' + esc(s.name) + '</button>';
      }).join('') + '</div>' +
      '<div id="seasonPanel"></div>' +
    '</div></section>';
  }
  function renderSeasonPanel() {
    var panel = $('#seasonPanel'); if (!panel) return;
    var seg = $('#seasonSeg'); if (seg) $$('button', seg).forEach(function (b) { b.classList.toggle('active', b.dataset.season === state.seasonId); });
    var s = D.seasons.filter(function (x) { return x.id === state.seasonId; })[0] || SEASON_NOW;
    if (!s) { panel.innerHTML = '<div class="empty-state">还没有创建赛季</div>'; return; }
    var rows = computeStandings(GAMES.filter(function (g) { return g.day >= s.start && g.day <= s.end; }));
    var calc = seasonCalc(s);
    var meta = '<div class="season-meta"><span>日期：<b>' + s.start + ' — ' + s.end + '</b></span><span>共 <b>' + calc.total + '</b> 天</span><span>已进行 <b>' + calc.progress + '%</b>（' + calc.elapsed + ' 天）· 还剩 <b>' + calc.left + '</b> 天</span><span>状态：<b>' + seasonStatus(s) + '</b></span>' + (s.excludeFromTotal ? '<span>口径：<b>不计总积分榜 / 段位 / 天梯</b></span>' : '') + (s.note ? '<span>备注：<b>' + esc(s.note) + '</b></span>' : '') + '</div>';
    if (!rows.length) {
      panel.innerHTML = meta + '<div class="empty-state">这个赛季还没有正式对局</div>';
      return;
    }
panel.innerHTML = meta + '<div class="table-scroll season-table"><table class="data-table"><thead><tr><th>排名</th><th>雀士</th><th class="num">局数</th><th class="num">均顺</th><th class="num">均分</th><th class="num">累计 pt</th><th class="num">最高</th><th class="num">1位率</th><th class="num">连对率</th></tr></thead><tbody>' +
      rows.map(function (x) {
        return '<tr><td class="num">' + x.rank + '</td><td><a class="player-link" href="#player" data-goto="player" data-player="' + esc(x.name) + '">' + esc(x.name) + '</a> <span class="tag">' + esc(x.tier) + '</span></td>' +
          '<td class="num">' + x.n + '</td><td class="num">' + num(x.avgRank).toFixed(2) + '</td><td class="num">' + fmtInt(x.avg) + '</td><td class="num ' + signCls(x.score) + '">' + fmtPt(x.score) + '</td><td class="num">' + fmtInt(x.max) + '</td><td class="num">' + fmtPct(x.firstRate) + '</td><td class="num">' + fmtPct(x.top2Rate) + '</td></tr>';
}).join('') + '</tbody></table></div>' + standingsCards(rows);
}

  // ---------- player metrics & charts ----------
  var AXES = [
    { key: 'firstRate', label: '一位率', higher: true, format: function (v) { return fmtPct(v); } },
    { key: 'avoidFourthRate', label: '避四率', higher: true, format: function (v) { return fmtPct(v); } },
    { key: 'averageScore', label: '平均得分', higher: true, format: function (v) { return fmtInt(v); } },
    { key: 'highestScore', label: '最高得分', higher: true, format: function (v) { return fmtInt(v); } },
    { key: 'averageRank', label: '均顺', higher: false, format: function (v) { return num(v).toFixed(2); } },
    { key: 'totalPt', label: '总分（pt）', higher: true, format: function (v) { return fmtPt(v); } }
  ];
  function metricsAll(name) {
    var a = ATH_BY_NAME[name]; if (!a) return { name: name, n: 0 };
    return {
      name: name, n: a.n, firstRate: a.firstRate, avoidFourthRate: 100 - a.fourthRate,
      averageScore: a.avg, highestScore: a.max, averageRank: a.avgRank, totalPt: a.score
    };
  }
  function compareNorm(value, axis) {
    var vals = ATH.map(function (a) {
      if (axis.key === 'avoidFourthRate') return 100 - a.fourthRate;
      if (axis.key === 'averageScore') return a.avg;
      if (axis.key === 'highestScore') return a.max;
      if (axis.key === 'averageRank') return a.avgRank;
      if (axis.key === 'totalPt') return a.score;
      if (axis.key === 'firstRate') return a.firstRate;
      return null;
    }).filter(function (v) { return Number.isFinite(v); });
    if (!Number.isFinite(value) || !vals.length) return null;
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    if (Math.abs(hi - lo) < 1e-9) return 50;
    var raw = (value - lo) / (hi - lo) * 100;
    return Math.max(0, Math.min(100, axis.higher ? raw : 100 - raw));
  }
  function radarSvg(players, width, height) {
    var W = width || 200, H = height || 180, cx = W / 2, cy = H / 2 + 4, R = Math.min(W, H) * 0.27, labelR = R + 22;
    var point = function (r, i) {
      var a = (-90 + i * 60) * Math.PI / 180;
      return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
    };
    var s = '<svg class="radar-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="六维数据雷达图">';
    for (var lv = 1; lv <= 4; lv++) {
      var r = R * lv / 4;
      var pts = AXES.map(function (_, i) { var p = point(r, i); return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
      s += '<polygon class="grid" points="' + pts + '"/>';
    }
    AXES.forEach(function (axis, i) {
      var p = point(R, i), lp = point(labelR, i);
      s += '<line class="axis" x1="' + cx + '" y1="' + cy + '" x2="' + p.x.toFixed(1) + '" y2="' + p.y.toFixed(1) + '"/>';
      var anchor = 'middle';
      if (lp.x < cx - 10) anchor = 'end'; else if (lp.x > cx + 10) anchor = 'start';
      s += '<text x="' + lp.x.toFixed(1) + '" y="' + (lp.y + 3).toFixed(1) + '" text-anchor="' + anchor + '">' + axis.label + '</text>';
    });
    players.forEach(function (pl) {
      var m = metricsAll(pl.name);
      if (!m.n) return;
      var vals = AXES.map(function (axis) { return compareNorm(m[axis.key], axis); });
      if (vals.some(function (v) { return v === null; })) return;
      var coords = vals.map(function (v, i) { return point(R * v / 100, i); });
      var pts = coords.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
      s += '<polygon class="poly ' + (pl.cls || '') + '" points="' + pts + '"/>';
      coords.forEach(function (p) { s += '<circle class="dot ' + (pl.cls || '') + '" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="2.4"/>'; });
    });
    return s + '</svg>';
  }
  function recordsFor(name, from, to) {
    var out = [];
    GAMES.forEach(function (g) {
      if (from && g.day < from) return;
      if (to && g.day > to) return;
      var idx = g.arr.findIndex(function (p) { return p.name === name; });
      if (idx < 0) return;
      var p = g.arr[idx];
      var seatIdx = Array.isArray(g.seatOrder) ? g.seatOrder.indexOf(name) : -1;
      out.push({
        gameId: g.id, date: g.date, day: g.day, place: idx + 1, pts: num(p.pts), score: num(p.score),
        tier: p.tier || '新人', event: p.event || null, note: g.note || '',
        excludeFromTotal: !!g.excludeFromTotal, excludedSeason: g.excludedSeason || '',
        seat: seatIdx >= 0 ? ['东', '南', '西', '北'][seatIdx] : '', yakumans: yakForGame(g)
      });
    });
    return out;
  }
  function recordStats(records) {
    var n = records.length;
    if (!n) return { n: 0, score: 0, avgRank: 0, max: 0, min: 0, avg: 0, firstRate: 0, secondRate: 0, thirdRate: 0, fourthRate: 0, top2Rate: 0, top3Rate: 0 };
    var r = [0, 0, 0, 0], ptsSum = 0, score = 0;
    records.forEach(function (x) { r[x.place - 1]++; ptsSum += x.pts; score += x.score; });
    return {
      n: n, score: +score.toFixed(1), avgRank: +(r.reduce(function (s, v, i) { return s + v * (i + 1); }, 0) / n).toFixed(2),
      max: Math.max.apply(null, records.map(function (x) { return x.pts; })), min: Math.min.apply(null, records.map(function (x) { return x.pts; })),
      avg: Math.round(ptsSum / n), firstRate: +(r[0] / n * 100).toFixed(1), secondRate: +(r[1] / n * 100).toFixed(1),
      thirdRate: +(r[2] / n * 100).toFixed(1), fourthRate: +(r[3] / n * 100).toFixed(1),
      top2Rate: +((r[0] + r[1]) / n * 100).toFixed(1), top3Rate: +((r[0] + r[1] + r[2]) / n * 100).toFixed(1)
    };
  }
  function cumulativeChartSvg(records) {
    var W = 720, H = 200, L = 48, R = 16, T = 14, B = 28;
    var cum = 0, vals = records.map(function (r) { cum += r.score; return +cum.toFixed(1); });
    var lo = Math.min.apply(null, [0].concat(vals)), hi = Math.max.apply(null, [0].concat(vals)), span = (hi - lo) || 1;
    var x = function (i) { return records.length === 1 ? (L + W - R) / 2 : L + i * (W - L - R) / (records.length - 1); };
    var y = function (v) { return T + (hi - v) / span * (H - T - B); };
    var ticks = Array.from(new Set([hi, 0, lo])).sort(function (a, b) { return b - a; });
    var parts = [];
    ticks.forEach(function (v) {
      parts.push('<line class="' + (v === 0 ? 'zero-line' : 'grid-line') + '" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/>');
      parts.push('<text x="' + (L - 8) + '" y="' + (y(v) + 3).toFixed(1) + '" text-anchor="end">' + (v > 0 ? '+' : '') + v.toFixed(1) + '</text>');
    });
    var pts = vals.map(function (v, i) { return x(i).toFixed(1) + ',' + y(v).toFixed(1); }).join(' ');
    parts.push('<polygon class="area" points="' + x(0).toFixed(1) + ',' + y(0).toFixed(1) + ' ' + pts + ' ' + x(vals.length - 1).toFixed(1) + ',' + y(0).toFixed(1) + '"/>');
    parts.push('<polyline class="line" points="' + pts + '"/>');
    vals.forEach(function (v, i) { if (vals.length <= 1 || i === 0 || i === vals.length - 1 || i % Math.max(1, Math.floor(vals.length / 26)) === 0) parts.push('<circle class="dot" cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="' + (vals.length > 30 ? 1.7 : 2.3) + '"/>'); });
    var idxs = records.length === 1 ? [0] : (records.length === 2 ? [0, 1] : [0, Math.floor((records.length - 1) / 2), records.length - 1]);
    idxs.forEach(function (idx, k) {
      if (idx < 0 || !records[idx]) return;
      var anchor = records.length === 1 ? 'middle' : (k === 0 ? 'start' : k === idxs.length - 1 ? 'end' : 'middle');
      var lbl = (records[idx].day || String(records[idx].date || '')).slice(5, 10);
      parts.push('<text x="' + x(idx).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + anchor + '">' + esc(lbl) + '</text>');
    });
    var last = vals[vals.length - 1];
    parts.push('<text x="' + (x(vals.length - 1) - 4).toFixed(1) + '" y="' + (y(last) - 8).toFixed(1) + '" text-anchor="end" style="font-weight:600;fill:var(--ink)">' + fmtPt(last) + '</text>');
    return '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="个人积分变化折线图">' + parts.join('') + '</svg>';
  }
  function rankChartSvg(records) {
    var W = 720, H = 176, L = 48, R = 16, T = 14, B = 28;
    var x = function (i) { return records.length === 1 ? (L + W - R) / 2 : L + i * (W - L - R) / (records.length - 1); };
    var y = function (place) { return T + (place - 1) * (H - T - B) / 3; };
    var parts = [];
    for (var p = 1; p <= 4; p++) {
      parts.push('<line class="grid-line" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(p).toFixed(1) + '" y2="' + y(p).toFixed(1) + '"/>');
      parts.push('<text x="' + (L - 8) + '" y="' + (y(p) + 3).toFixed(1) + '" text-anchor="end">' + p + '位</text>');
    }
    var pts = records.map(function (r, i) { return x(i).toFixed(1) + ',' + y(r.place).toFixed(1); }).join(' ');
    parts.push('<polyline class="rank-line" points="' + pts + '"/>');
    records.forEach(function (r, i) { if (records.length <= 1 || i === 0 || i === records.length - 1 || i % Math.max(1, Math.floor(records.length / 26)) === 0) parts.push('<circle class="rank-dot" cx="' + x(i).toFixed(1) + '" cy="' + y(r.place).toFixed(1) + '" r="' + (records.length > 30 ? 1.7 : 2.3) + '"/>'); });
    var idxs = records.length === 1 ? [0] : (records.length === 2 ? [0, 1] : [0, Math.floor((records.length - 1) / 2), records.length - 1]);
    idxs.forEach(function (idx, k) {
      if (idx < 0 || !records[idx]) return;
      var anchor = records.length === 1 ? 'middle' : (k === 0 ? 'start' : k === idxs.length - 1 ? 'end' : 'middle');
      var lbl = (records[idx].day || String(records[idx].date || '')).slice(5, 10);
      parts.push('<text x="' + x(idx).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + anchor + '">' + esc(lbl) + '</text>');
    });
    return '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="每局顺位曲线图">' + parts.join('') + '</svg>';
  }
  function h2hRows(name) {
    var stats = new Map();
    GAMES.forEach(function (g) {
      var idx = g.arr.findIndex(function (p) { return p.name === name; });
      if (idx < 0) return;
      var place = idx + 1;
      var opps = new Set();
      g.arr.forEach(function (p) { if (p.name !== name) opps.add(p.name); });
      opps.forEach(function (opp) {
        var s = stats.get(opp);
        if (!s) { s = { name: opp, n: 0, r: [0, 0, 0, 0], sum: 0 }; stats.set(opp, s); }
        s.n++; s.r[place - 1]++; s.sum += place;
      });
    });
    return Array.from(stats.values()).sort(function (a, b) { return b.n - a.n || a.sum / a.n - b.sum / b.n || a.name.localeCompare(b.name, 'zh-CN'); }).map(function (s) {
      return { name: s.name, n: s.n, ranks: s.r, rates: s.r.map(function (v) { return v / s.n * 100; }), avgRank: s.sum / s.n };
    });
  }
  function rankProgressHTML(name) {
    var st = D.rankState[name] || { tier: '新人', tierIndex: 0, totalN: 0, totalS: 0, newcomerN: 0, newcomerS: 0, cycleN: 0, cycleS: 0, tenN: 0, tenS: 0 };
    var idx = st.tierIndex || 0;
    var tier = st.tier || D.riichiRanks[idx] || '新人';
    var pct = 0, facts = [], note = '', tag = '';
    if (idx === 0) {
      var n0 = st.newcomerN || 0;
      pct = Math.min(100, n0 / 5 * 100);
      facts = [['新人期进度', n0 + ' / 5 局'], ['累计顺位和', String(st.newcomerS || 0)], ['定级规则', '第 5 局结束后按 S 定级 3级–6级']];
      note = '新人至五段不降段。完成前 5 个正式半庄后确定初始级位。';
    } else if (idx === 15) {
      var n15 = st.tenN || 0;
      var cfg15 = D.rankConfigs[15] || { n: 25, down: 67 };
      pct = Math.min(100, n15 / D.tenBattleN * 100);
      facts = [
        ['十段战进度', n15 + ' / ' + D.tenBattleN + ' 局（S=' + (st.tenS || 0) + '，需 < ' + D.tenBattleLimit + '）'],
        ['常规保段窗口', (st.cycleN || 0) + ' / ' + cfg15.n + ' 局（S=' + (st.cycleS || 0) + '）'],
        ['降段线', 'S ≥ ' + cfg15.down + ' 降八段']
      ];
      note = '同桌 4 人全九段时计入十段战（满 ' + D.tenBattleN + ' 局且 S < ' + D.tenBattleLimit + ' 升十段）；非全九段局计入 25 局常规窗口，满窗且 S ≥ ' + cfg15.down + ' 降为八段。';
      tag = '九段 · 十段战';
    } else if (idx === 16) {
      var cfg16 = D.rankConfigs[16] || { n: 25, down: 61 };
      var n16 = st.cycleN || 0;
      pct = cfg16.n ? Math.min(100, n16 / cfg16.n * 100) : 100;
      facts = [
        ['保段窗口', n16 + ' / ' + cfg16.n + ' 局'],
        ['当前窗口顺位和', String(st.cycleS || 0)],
        ['降段线', 'S ≥ ' + cfg16.down + ' 降九段']
      ];
      note = '十段为最高段位，无更高段位可升；但仍适用 ' + cfg16.n + ' 局滑动窗口，满窗且 S ≥ ' + cfg16.down + ' 将降为九段。';
      tag = '最高段位';
    } else {
      var cfg = D.rankConfigs[idx] || {};
      var n = st.cycleN || 0, target = cfg.n || 0, sum = st.cycleS || 0, up = cfg.up;
      pct = target ? Math.min(100, n / target * 100) : 0;
      facts = [['最近窗口', n + ' / ' + target + ' 局'], ['当前窗口顺位和', String(sum)], ['升段条件', up === null || up === undefined ? '—' : 'S ≤ ' + up]];
      note = '窗口未满时只累计；窗口满 ' + target + ' 局后每局重新判定，未达标不清零、窗口右移。' + (idx <= 11 ? '新人至五段不降段。' : '六段及以上适用降段规则（S ≥ ' + cfg.down + ' 降段）。');
      tag = D.riichiRanks[idx + 1] ? '目标：' + D.riichiRanks[idx + 1] : '';
    }
    note += ' 历史累计：' + (st.totalN || 0) + ' 局，顺位和 ' + (st.totalS || 0) + '。';
    var events = D.rankEvents.filter(function (e) { return e.name === name; }).slice().sort(function (a, b) { return (b.gameId || 0) - (a.gameId || 0); }).slice(0, 5);
    var evHTML = events.length ? '<div class="rank-events">' + events.map(function (e) {
      return '<div class="rank-event"><time>' + esc(e.date.slice(5)) + '</time><span><b>' + esc(e.from) + ' → ' + esc(e.to) + '</b> · ' + esc(eventTitle(e)) + '</span></div>';
    }).join('') + '</div>' : '';
    return '<div class="progress-card"><div class="progress-top"><div><p class="eyebrow">段位进度</p><div class="tier-big">' + esc(tier) + '</div></div>' + (tag ? '<span class="tag">' + esc(tag) + '</span>' : '') + '</div>' +
      '<div class="progress-track"><i style="width:' + pct + '%"></i></div>' +
      '<div class="progress-facts">' + facts.map(function (f) { return '<div>' + f[0] + '<b>' + f[1] + '</b></div>'; }).join('') + '</div>' +
      '<p class="progress-note">' + esc(note) + '</p>' + evHTML + '</div>';
  }
  function playerRecordsTable(records) {
    if (!records.length) return '<div class="empty-state">所选日期区间内没有对局</div>';
    var cum = 0;
    return '<div class="table-scroll records-scroll"><table class="data-table"><thead><tr><th>个人局次</th><th>日期</th><th>顺位</th><th>段位</th><th class="num">终局点数</th><th class="num">本局 PT</th><th class="num">区间累计 PT</th></tr></thead><tbody>' +
      records.map(function (r, i) {
        cum += r.score;
        var yk = r.yakumans.length ? '<span class="tag">役满</span>' : '';
        var exTag = r.excludeFromTotal ? ' <span class="tag">BETA</span>' : '';
        return '<tr><td class="num">' + (i + 1) + '</td><td>' + esc(r.date) + exTag + (r.note ? '<div style="font-size:11.5px;color:var(--muted)">' + esc(r.note) + '</div>' : '') + '</td>' +
          '<td>' + r.place + ' 位</td><td>' + esc(r.tier) + (r.event ? ' <span class="tag">' + esc(eventTitle(r.event)) + '</span>' : '') + '</td>' +
          '<td class="num">' + fmtInt(r.pts) + '</td><td class="num ' + signCls(r.score) + '">' + fmtPt(r.score) + '</td><td class="num ' + signCls(cum) + '">' + fmtPt(cum) + ' ' + yk + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function comparePanelHTML(name) {
    var other = state.comparePlayer;
    if (!other || other === name || !ATH_BY_NAME[other]) {
      var pick = ATH.filter(function (a) { return a.name !== name; })[0];
      other = pick ? pick.name : '';
      state.comparePlayer = other;
    }
    if (!other) return '';
    var a = metricsAll(name), b = metricsAll(other);
    var rows = AXES.map(function (axis) {
      return '<tr><td>' + axis.label + '</td><td class="num">' + axis.format(a[axis.key]) + '</td><td class="num">' + axis.format(b[axis.key]) + '</td></tr>';
    }).join('') + '<tr><td>对局数</td><td class="num">' + a.n + '</td><td class="num">' + b.n + '</td></tr>';
    var opts = ATH.filter(function (x) { return x.name !== name; }).map(function (x) { return '<option value="' + esc(x.name) + '"' + (x.name === other ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('');
    return '<div class="player-section"><h3>数据对比</h3>' +
      '<div class="compare-select"><label for="comparePlayer">对比雀士</label><select id="comparePlayer">' + opts + '</select><span>全部历史 · 六维相对表现</span></div>' +
      '<div class="compare-grid">' +
        '<div class="compare-radar">' + radarSvg([{ name: name, cls: '' }, { name: other, cls: 'compare' }], 300, 250) +
          '<div class="compare-legend"><span><i style="background:var(--accent)"></i>' + esc(name) + '</span><span><i style="background:var(--red)"></i>' + esc(other) + '</span></div></div>' +
        '<div class="table-scroll"><table class="data-table"><thead><tr><th>指标</th><th class="num">' + esc(name) + '</th><th class="num">' + esc(other) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '</div></div>';
  }
function buildPlayerView() {
return '<section class="view" data-view="player"><div class="wrap">' +
'<div class="player-gate-wrap" id="playerGate">' +
'<div class="player-gate">' +
'<h2>查询雀士档案</h2>' +
'<form class="player-gate-form" id="playerGateForm" autocomplete="off">' +
'<input id="playerGateInput" type="search" enterkeyhint="search" placeholder="输入雀士ID 或名称" aria-label="输入雀士ID 或名称" aria-describedby="playerGateNote">' +
'<button type="submit" class="player-gate-btn">查询档案</button>' +
'</form>' +
'<p class="player-gate-note" id="playerGateNote">输入雀士ID 或名称，查询后查看个人档案。</p>' +
'<p class="player-gate-error" id="playerGateError" aria-live="polite"></p>' +
'</div>' +
'</div>' +
'<div class="player-profile" id="playerProfile" hidden>' +
'<div class="player-profile-head"><button type="button" class="player-back-btn" data-player-back>← 重新查询</button><span class="player-profile-title">雀士档案 · 完整历史</span></div>' +
'<div id="playerPanel"></div>' +
'</div>' +
'</div></section>';
}
  function filteredPlayerRecords(name, range) {
    return recordsFor(name, range.from, range.to);
  }
function playerExists(name) {
  return !!(name && (ATH_BY_NAME[name] || ROSTER_BY_NAME[name]));
}
function renderPlayer() {
var gate = $('#playerGate'), profile = $('#playerProfile');
if (!gate || !profile) return;
if (!state.playerReady) {
  gate.hidden = false; profile.hidden = true;
  var gateErr = $('#playerGateError'); if (gateErr) gateErr.textContent = '';
  return;
}
var name = state.player;
if (!playerExists(name)) {
  var fallback = (ATH[0] && ATH[0].name) || (D.roster[0] && D.roster[0].name) || '';
  if (!fallback) {
    state.playerReady = false;
    gate.hidden = false; profile.hidden = true;
    return;
  }
  name = fallback; state.player = name;
}
gate.hidden = true; profile.hidden = false;
    var a = ATH_BY_NAME[name] || { name: name, tier: '新人', n: 0, avg: 0, score: 0, avgRank: 0, firstRate: 0, fourthRate: 0, max: 0 };
    var roster = ROSTER_BY_NAME[name] || {};
    var range = state.playerRange;
    var allRecords = recordsFor(name, '', '');
    var records = filteredPlayerRecords(name, range);
    var stats = recordStats(records);
    var h2h = h2hRows(name);
    var rankedCount = a.n || 0;
    var betaCount = allRecords.filter(function (r) { return r.excludeFromTotal; }).length;
var hero = '<div class="profile-hero">' +
      '<div class="profile-identity"><div class="avatar">' + esc(firstChar(name)) + '</div><div><div class="profile-name">' + esc(name) + ' <span class="tag">' + esc(a.tier) + '</span></div><div class="profile-sub">雀士ID ' + esc(roster.id || '—') + ' · 正式 ' + rankedCount + ' 局' + (betaCount ? ' · BETA ' + betaCount + ' 局' : '') + ' · 当前区间 ' + records.length + ' 局</div></div></div>' +
      '<div class="pm"><span>正式对局数</span><b>' + rankedCount + '</b></div>' +
      '<div class="pm"><span>平均终局点数</span><b>' + (rankedCount ? fmtInt(a.avg) : '—') + '</b></div>' +
      '<div class="pm"><span>总榜累计 pt</span><b class="' + signCls(a.score) + '">' + (rankedCount ? fmtPt(a.score) : '—') + '</b></div>' +
      '<div class="pm"><span>平均顺位</span><b>' + (rankedCount ? num(a.avgRank).toFixed(2) : '—') + '</b></div>' +
      '<div class="radar-box">' + (rankedCount ? radarSvg([{ name: name, cls: '' }], 190, 176) : '<div class="muted" style="font-size:12px;padding:18px 0">暂无正式总榜数据</div>') + '<span>六维数据 · 正式总榜</span></div>' +
    '</div>';

    var rangeFromMs = range.from ? dayStartMs(range.from) : 0;
    var rangeToMs = range.to ? dayStartMs(range.to) : 0;
    var rangeYkCount = (D.yakumans || []).filter(function (y) {
      if (!y || y.player !== name) return false;
      var ym = dayStartMs(y.date);
      if (rangeFromMs && (!ym || ym < rangeFromMs)) return false;
      if (rangeToMs && (!ym || ym > rangeToMs)) return false;
      return true;
    }).length;
    var rangeRow = '<div class="player-section"><h3>个人数据</h3>' +
      '<div class="range-row"><span>日期区间</span><input type="date" id="pFrom" value="' + esc(range.from) + '" aria-label="开始日期"><span class="range-sep">至</span><input type="date" id="pTo" value="' + esc(range.to) + '" aria-label="结束日期">' +
        '<div class="quick-btns">' + [['all', '全部'], ['7', '近7天'], ['30', '近30天'], ['month', '本月']].map(function (r) { return '<button type="button" data-prange="' + r[0] + '"' + (range.kind === r[0] ? ' class="active"' : '') + '>' + r[1] + '</button>'; }).join('') + '</div>' +
        '<span>显示 ' + records.length + ' / ' + allRecords.length + ' 局</span>' +
      '</div>' +
      (records.length ? '<div class="chart-grid"><div class="chart-card"><h4>个人积分变化</h4><p>区间累计 pt · 按时间顺序</p>' + cumulativeChartSvg(records) + '</div><div class="chart-card"><h4>每局顺位曲线</h4><p>1 位在上，4 位在下</p>' + rankChartSvg(records) + '</div></div>' : '') +
      '<div class="stat-grid">' +
        [['局数', records.length], ['累计 pt', fmtPt(stats.score)], ['均顺', stats.n ? num(stats.avgRank).toFixed(2) : '—'], ['平均终局', stats.n ? fmtInt(stats.avg) : '—'], ['最高终局', stats.n ? fmtInt(stats.max) : '—'], ['最低终局', stats.n ? fmtInt(stats.min) : '—'],
         ['1位率', stats.n ? fmtPct(stats.firstRate) : '—'], ['2位率', stats.n ? fmtPct(stats.secondRate) : '—'], ['3位率', stats.n ? fmtPct(stats.thirdRate) : '—'], ['4位率', stats.n ? fmtPct(stats.fourthRate) : '—'], ['连对率', stats.n ? fmtPct(stats.top2Rate) : '—'], ['役满', String(rangeYkCount)]]
          .map(function (s) { return '<div class="stat-item"><span>' + s[0] + '</span><b>' + s[1] + '</b></div>'; }).join('') +
      '</div>' +
    '</div>';

    var h2hHTML = '<div class="player-section"><h3>交手记录 <span class="sec-note" style="font-weight:400">最常交手的雀士 · 前 10</span></h3>' +
      (h2h.length ? '<div class="table-scroll"><table class="data-table"><thead><tr><th>常见对手</th><th class="num">交手局数</th><th class="num">1位率</th><th class="num">2位率</th><th class="num">3位率</th><th class="num">4位率</th><th class="num">平均顺位</th></tr></thead><tbody>' +
        h2h.slice(0, 10).map(function (x) {
      var oppId = ROSTER_BY_NAME[x.name] ? ROSTER_BY_NAME[x.name].id : '';
      return '<tr><td><a class="player-link" href="#player" data-goto="player" data-player="' + esc(x.name) + '">' + esc(x.name) + '<span class="pid">雀士ID ' + esc(oppId) + '</span></a></td><td class="num">' + x.n + '</td><td class="num">' + fmtPct(x.rates[0]) + '</td><td class="num">' + fmtPct(x.rates[1]) + '</td><td class="num">' + fmtPct(x.rates[2]) + '</td><td class="num">' + fmtPct(x.rates[3]) + '</td><td class="num">' + num(x.avgRank).toFixed(2) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty-state">暂无共同出战记录</div>') + '</div>';

    var recordsHTML = '<div class="player-section"><div class="records-title"><h3>该雀士全部对局记录</h3><span>当前区间 ' + records.length + ' 局 · 历史总计 ' + allRecords.length + ' 局 · 表内上下滚动</span></div>' + playerRecordsTable(records) + '</div>';

    $('#playerPanel').innerHTML = hero + rangeRow + rankProgressHTML(name) + h2hHTML + (rankedCount ? comparePanelHTML(name) : '') + recordsHTML;
  }
function allQueryablePlayers() {
  var seen = Object.create(null), list = [];
  ATH.forEach(function (a) { if (a && a.name && !seen[a.name]) { seen[a.name] = true; list.push({ name: a.name, id: ROSTER_BY_NAME[a.name] ? ROSTER_BY_NAME[a.name].id : '' }); } });
  (D.roster || []).forEach(function (r) { if (r && r.name && !seen[r.name]) { seen[r.name] = true; list.push({ name: r.name, id: r.id }); } });
  return list;
}
function lookupPlayer(query) {
  var q = (query || '').trim();
  if (!q) return { error: '请输入雀士ID 或名称。' };
  var all = allQueryablePlayers();
  if (/^\d+$/.test(q)) {
    var numId = Number(q);
    var byId = all.filter(function (p) { return p.id !== '' && Number(p.id) === numId; })[0];
    if (byId) return { name: byId.name };
  }
  var exactCase = all.filter(function (p) { return p.name === q; })[0];
  if (exactCase) return { name: exactCase.name };
  var lower = q.toLowerCase();
  var exactCI = all.filter(function (p) { return p.name.toLowerCase() === lower; });
  if (exactCI.length === 1) return { name: exactCI[0].name };
  if (exactCI.length > 1) return { error: '匹配到多位同名雀士，请输入完整的雀士ID。' };
  var matches = all.filter(function (p) { return p.name.toLowerCase().indexOf(lower) >= 0; });
  if (matches.length === 1) return { name: matches[0].name };
  if (matches.length > 1) return { error: '匹配到多位雀士，请输入完整的雀士ID。' };
  return { error: '没有找到这位雀士，请检查雀士ID 或名称。' };
}
function submitPlayerQuery() {
  var input = $('#playerGateInput'), err = $('#playerGateError');
  var res = lookupPlayer(input ? input.value : '');
  if (res.error) { if (err) err.textContent = res.error; if (input) input.focus(); return; }
  if (err) err.textContent = '';
  state.player = res.name;
  state.playerReady = true;
  state.playerRange = { kind: 'all', from: '', to: '' };
  state.comparePlayer = '';
  try { sessionStorage.setItem('__ylg_player', res.name); } catch (e) {}
  renderPlayer();
  window.scrollTo(0, 0);
}
function playerBackToSearch() {
  state.playerReady = false;
  try { sessionStorage.removeItem('__ylg_player'); } catch (e) {}
  renderPlayer();
  var input = $('#playerGateInput');
  if (input) { input.value = ''; input.focus(); }
  window.scrollTo(0, 0);
}

  // ---------- detail ----------
  function buildDetailView() {
    return '<section class="view" data-view="detail"><div class="wrap">' +
      pageHead('对局明细 · 全部 ' + GAMES.length + ' 局', '对局明细', '默认显示全部 ' + GAMES.length + ' 场正式半庄。可按日期区间筛选，支持时间正序/倒序。', '<b>' + GAMES.length + '</b> 局<br>最近 ' + esc(D.summary.latest)) +
      '<div class="detail-toolbar">' +
        '<label for="detailSort">排序</label><select id="detailSort"><option value="desc"' + (state.detailSort === 'desc' ? ' selected' : '') + '>时间倒序（新 → 旧）</option><option value="asc"' + (state.detailSort === 'asc' ? ' selected' : '') + '>时间正序（旧 → 新）</option></select>' +
        '<label for="dtFrom">时间区间</label><input type="date" id="dtFrom" value="' + esc(state.detailRange.from) + '"><span class="range-sep">至</span><input type="date" id="dtTo" value="' + esc(state.detailRange.to) + '">' +
        '<div class="quick-btns">' + [['all', '全部'], ['7', '近7天'], ['30', '近30天'], ['month', '本月']].map(function (r) { return '<button type="button" data-drange="' + r[0] + '"' + (state.detailRange.kind === r[0] ? ' class="active"' : '') + '>' + r[1] + '</button>'; }).join('') + '</div>' +
  '<span class="detail-status" id="detailStatus"></span><span class="detail-scroll-hint">列表内上下滚动</span>' +
      '</div>' +
      '<div class="detail-list" id="detailList"></div>' +
      '<div class="detail-foot">数据来自正式对局记录 · 座位按开局东南西北显示 · 段位为当局结算后的段位</div>' +
    '</div></section>';
  }
  function gameRowHTML(g) {
    var yk = yakForGame(g);
    var ykText = yk.length ? '<div class="gr-yk">役满：' + yk.map(function (y) { return esc(y.player) + ' · ' + esc(y.type); }).join('；') + '</div>' : '';
    var seats = Array.isArray(g.seatOrder) ? g.seatOrder : [];
    var exBadge = g.excludeFromTotal ? ' <span class="tag">BETA · 不计总榜</span>' : '';
    return '<article class="game-row">' +
      '<div class="gr-meta"><div class="gr-date">' + esc(g.date) + exBadge + '</div>' + (g.note ? '<div class="gr-note">' + esc(g.note) + '</div>' : '') + ykText + '</div>' +
      '<div class="gr-players">' + g.arr.map(function (p, i) {
        var seat = seats.indexOf(p.name) >= 0 ? ['东', '南', '西', '北'][seats.indexOf(p.name)] : '';
        var tier = p.tier || '';
        var ev = p.event ? '<span class="gr-ev" title="' + esc(eventTitle(p.event)) + '">' + esc(eventTitle(p.event)) + '</span>' : '';
        return '<div class="gr-player"><span class="gr-place">' + (i + 1) + '</span><div class="gr-top">' +
          (seat ? '<span class="gr-seat">' + seat + '</span>' : '') +
          '<a class="gr-name" href="#player" data-goto="player" data-player="' + esc(p.name) + '">' + esc(p.name) + '</a>' +
          (tier ? '<span class="gr-tier">' + esc(tier) + '</span>' : '') + ev +
          '</div><div class="gr-numbers"><span>' + fmtInt(p.pts) + ' 点</span><span class="gr-pt ' + signCls(p.score) + '">' + fmtPt(p.score) + ' PT</span></div></div>';
      }).join('') + '</div>' +
    '</article>';
  }
  function renderDetail() {
    var list = $('#detailList'); if (!list) return;
    var range = state.detailRange;
    var games = filterByRange(GAMES, range.from, range.to);
    games = games.slice().sort(function (a, b) {
      var d = (a.t || 0) - (b.t || 0) || a.id - b.id;
      return state.detailSort === 'desc' ? -d : d;
    });
    var status = $('#detailStatus');
    if (status) status.textContent = (range.from || range.to) ? ('显示 ' + games.length + ' / ' + GAMES.length + ' 局 · ' + (range.from || '最早') + ' 至 ' + (range.to || '最新')) : ('显示全部 ' + games.length + ' 局');
    $$('.detail-toolbar .quick-btns button').forEach(function (b) { b.classList.toggle('active', b.dataset.drange === range.kind); });
  list.innerHTML = games.length ? games.map(gameRowHTML).join('') : '<div class="empty-state">所选日期区间内没有对局</div>';
  list.scrollTop = 0;
  }

  // ---------- yakuman ----------
  function buildYakumanView() {
    var sorted = D.yakumans.slice().sort(function (a, b) { return dayStartMs(b.date) - dayStartMs(a.date); });
    var counts = Object.create(null);
    D.yakumans.forEach(function (y) { if (y && y.player) counts[y.player] = (counts[y.player] || 0) + 1; });
    var summary = Object.keys(counts).map(function (k) { return '<span class="pill">' + esc(k) + ' ×' + counts[k] + '</span>'; }).join('');
    var cards = sorted.map(function (y) {
      return '<article class="yk-card"><div class="yk-top"><a class="player-link yk-player" href="#player" data-goto="player" data-player="' + esc(y.player) + '">' + esc(y.player) + '</a><span>' + esc(y.date) + '</span></div>' +
        '<h2 class="yk-type">' + esc(y.type) + '</h2>' +
        (y.poem ? '<p class="yk-poem">' + esc(y.poem) + '</p>' : '') +
        '<div class="yk-meta">' + (y.game ? '第 ' + esc(y.game) + ' 局' : '') + (y.game && y.line ? ' · ' : '') + (y.line ? esc(y.line) : '') + '</div></article>';
    }).join('');
    return '<section class="view" data-view="yakuman"><div class="wrap">' +
      pageHead('役满殿堂 · ' + D.yakumans.length + ' 条记录', '役满殿堂', '以役满贯通牌理。每条记录都保留日期、雀士与牌谱文本。', '<b>' + D.yakumans.length + '</b> 条记录<br>按日期倒序') +
      '<div class="yakuman-summary">' + summary + '</div>' +
      '<div class="yakuman-grid">' + cards + '</div>' +
    '</div></section>';
  }

  // ---------- rules ----------
  function sanitizeRule(html) {
    return window.YLG_CORE && typeof window.YLG_CORE.sanitizeRuleHtml === 'function' ? window.YLG_CORE.sanitizeRuleHtml(html) : esc(html);
  }
  function buildRulesView() {
    var r11 = D.rules && D.rules.r11 ? sanitizeRule(D.rules.r11) : '';
    var r12 = D.rules && D.rules.r12 ? sanitizeRule(D.rules.r12) : '';
    return '<section class="view" data-view="rules"><div class="wrap">' +
      pageHead('规则说明 · 2 章', '规则说明', '段位体系与升段要求、平江公式规则简章，完整保留原有规则正文。', '<b>2</b> 个章节<br>与线上规则一致') +
      '<div class="rules-toc"><button type="button" data-scroll="#rule-r11">段位体系与升段要求</button><button type="button" data-scroll="#rule-r12">平江公式规则简章</button></div>' +
      '<section class="rules-card" id="rule-r11"><div class="rules-body">' + r11 + '</div></section>' +
      '<section class="rules-card" id="rule-r12"><div class="rules-body">' + r12 + '</div></section>' +
    '</div></section>';
  }

// ---------- version features ----------
function buildFeaturesView() {
  var f = D.features || { version: '3.0', released: '', headline: '', summary: '', groups: [] };
  var cards = (f.groups || []).map(function (g, i) {
    return '<article class="feature-card"><div class="fc-top"><span class="fc-index">' + (i < 9 ? '0' : '') + (i + 1) + '</span><span class="fc-tag">' + esc(f.version) + '</span></div>' +
      '<h3>' + esc(g.title) + '</h3><p>' + esc(g.summary) + '</p><ul>' + (g.points || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></article>';
  }).join('');
  return '<section class="view" data-view="features"><div class="wrap">' +
    pageHead('版本特性 · ' + esc(f.version), '版本特性', esc(f.summary), '<b>' + esc(f.version) + '</b> 当前版本<br>' + esc(f.released || '')) +
    '<div class="feature-hero"><div><p class="fc-kicker">VERSION ' + esc(f.version) + ' · 重点特性</p><h2>' + esc(f.headline || '版本特性') + '</h2><p class="feature-lead">' + esc(f.summary) + '</p></div><span class="feature-version">' + esc(f.version) + '</span></div>' +
    '<div class="feature-grid">' + cards + '</div>' +
    '</div></section>';
}

  // ---------- apply logo & nav ----------
function applyLogo() {
var key = 'a';
document.body.dataset.logo = key;
    var nav = document.getElementById('navLogo');
    var intro = document.getElementById('introLogo');
    if (nav) nav.innerHTML = LOGOS[key];
    if (intro) intro.innerHTML = LOGOS[key];
  }
  function buildNav() {
    $('#navLinks').innerHTML = VIEWS.map(function (v) { return '<button type="button" class="nav-link" data-goto="' + v.id + '">' + v.nav + '</button>'; }).join('') +
      '<a class="nav-link" href="condition.html">条件战</a>';
    $('#mobileLinks').innerHTML = VIEWS.map(function (v) { return '<button type="button" class="mlink" data-goto="' + v.id + '">' + v.label + '</button>'; }).join('') +
      '<a class="mlink" href="condition.html">南四条件战计算器 ↗</a>';
    var d = $('#footDate'); if (d) d.textContent = D.summary.latest;
  }

  // ---------- view switching ----------
function activateView(id, playerName, fromHash) {
if (!VIEWS.some(function (v) { return v.id === id; })) id = 'home';
state.view = id;
try { sessionStorage.setItem('__ylg_view', id); } catch (e) {}
if (!fromHash) {
  var nextHash = '#' + id;
  if (location.hash !== nextHash) {
    try { history.pushState(null, '', nextHash); } catch (e) { location.hash = nextHash; }
  }
}
    $$('.view').forEach(function (v) { v.classList.toggle('active', v.dataset.view === id); });
    $$('.nav-link').forEach(function (b) { b.classList.toggle('active', b.dataset.goto === id); });
    $$('.mlink').forEach(function (b) { b.classList.toggle('active', b.dataset.goto === id); });
    closeMenu();
if (id === 'player') {
  if (playerName && playerExists(playerName)) {
    state.player = playerName;
    state.playerReady = true;
    state.playerRange = { kind: 'all', from: '', to: '' };
    state.comparePlayer = '';
    try { sessionStorage.setItem('__ylg_player', playerName); } catch (e) {}
  } else if (!playerName) {
    state.playerReady = false;
    try { sessionStorage.removeItem('__ylg_player'); } catch (e) {}
  } else {
    state.playerReady = false;
  }
  renderPlayer();
}
    if (id === 'detail') renderDetail();
    if (id === 'season') renderSeasonPanel();
    if (id === 'rank') renderRankList();
    window.scrollTo(0, 0);
  }
  function closeMenu() {
    var menu = $('#mobileMenu'), btn = $('#menuBtn');
    if (!menu || !menu.classList.contains('open')) return;
    menu.classList.remove('open'); menu.setAttribute('aria-hidden', 'true');
    btn.classList.remove('open'); btn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
  function markRange(kind, context) {
    var r = quickRange(kind);
    if (context === 'player') {
      state.playerRange = { kind: kind, from: r.from, to: r.to };
      renderPlayer();
    } else {
      state.detailRange = { kind: kind, from: r.from, to: r.to };
      var f = $('#dtFrom'), t = $('#dtTo');
      if (f) f.value = r.from; if (t) t.value = r.to;
      renderDetail();
    }
  }

// ---------- mobile entry QR ----------
function isLoopbackHost(host) { return /^(localhost|127\.0\.0\.1|\[::1\]|::1)$/.test(String(host || '').toLowerCase()); }
function closeQrModal() {
  var modal = $('#qrModal'); if (!modal || !modal.classList.contains('open')) return;
  modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}
function qrPngDataUrl(qr) {
  var cell = 6, margin = 4, n = qr.getModuleCount();
  var size = (n + margin * 2) * cell;
  var canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  var ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#000';
  for (var r = 0; r < n; r++) {
    for (var c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect((c + margin) * cell, (r + margin) * cell, cell, cell);
    }
  }
  return canvas.toDataURL('image/png');
}
async function openQrModal() {
  closeMenu();
  var modal = $('#qrModal'); if (!modal) return;
  modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  var img = $('#qrImage'), urlEl = $('#qrUrl'), dl = $('#qrDownload'), openLink = $('#qrOpenLink');
  if (img) { img.removeAttribute('src'); img.alt = '手机录入地址二维码'; }
  if (dl) { dl.removeAttribute('href'); dl.removeAttribute('download'); }
  if (openLink) openLink.removeAttribute('href');
  if (urlEl) urlEl.textContent = '正在获取局域网地址…';
  var urls = [];
  function addUrl(url) {
    if (!url || urls.some(function (x) { return x === url; })) return;
    urls.push(url);
  }
  if (!isLoopbackHost(location.hostname)) addUrl(location.origin + '/mobile-entry.html');
  try {
    var res = await fetch('/api/net', { cache: 'no-store' });
    var data = await res.json();
    (data.ips || []).forEach(function (item) {
      if (!item || !item.ip) return;
      var port = data.port || location.port;
      addUrl('http://' + item.ip + (port && String(port) !== '80' ? ':' + port : '') + '/mobile-entry.html');
    });
  } catch (e) {}
  if (!urls.length) addUrl(location.origin + '/mobile-entry.html');
  var target = urls[0];
  if (urlEl) urlEl.textContent = target.replace(/^https?:\/\//, '');
  if (openLink) openLink.href = target;
  if (!window.qrcode) {
    if (urlEl) urlEl.textContent = '二维码组件未加载，请手动打开：' + target;
    return;
  }
  try {
    var qr = window.qrcode(0, 'M');
    qr.addData(target);
    qr.make();
    var dataUrl = qrPngDataUrl(qr);
    if (img) img.src = dataUrl;
    if (dl) { dl.href = dataUrl; dl.download = '平江立直麻将-手机录入二维码.png'; }
  } catch (e) {
    if (urlEl) urlEl.textContent = '二维码生成失败，请手动打开：' + target;
  }
}

// ---------- events ----------
document.addEventListener('click', function (e) {
var qrClose = e.target.closest('#qrClose');
if (qrClose) { closeQrModal(); return; }
if (e.target.id === 'qrModal') { closeQrModal(); return; }
var qrOpen = e.target.closest('[data-open-qr]');
if (qrOpen) { openQrModal(); return; }
var themeBtn = e.target.closest('#themeToggle') || e.target.closest('.mm-theme');
if (themeBtn) { toggleTheme(); if (themeBtn.classList.contains('mm-theme')) closeMenu(); return; }
var playerBack = e.target.closest('[data-player-back]');
if (playerBack) { playerBackToSearch(); return; }
var replay = e.target.closest('[data-replay]');
if (replay) { try { sessionStorage.removeItem('__ylg_intro_seen'); } catch (e) {} location.reload(); return; }
    var jump = e.target.closest('[data-jump]');
    if (jump) {
      var target = document.querySelector(jump.dataset.jump);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    var scroll = e.target.closest('[data-scroll]');
    if (scroll) {
      e.preventDefault();
      var t = document.querySelector(scroll.dataset.scroll);
      if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
var sort = e.target.closest('[data-rank-metric]');
    if (sort) {
      var key = sort.dataset.rankMetric;
      if (state.rankMetric === key) state.rankDir = state.rankDir === 'desc' ? 'asc' : 'desc';
      else { state.rankMetric = key; state.rankDir = key === 'avgRank' ? 'asc' : 'desc'; }
      renderRankList();
      return;
    }
    var density = e.target.closest('[data-density]');
    if (density) {
      state.rankDensity = density.dataset.density;
      var list = $('#rankList'); if (list) list.classList.toggle('compact', state.rankDensity === 'compact');
      updateRankToolbar();
      return;
    }
    var season = e.target.closest('[data-season]');
    if (season) { state.seasonId = season.dataset.season; renderSeasonPanel(); return; }
    var prange = e.target.closest('[data-prange]');
    if (prange) { markRange(prange.dataset.prange, 'player'); return; }
    var drange = e.target.closest('[data-drange]');
    if (drange) { markRange(drange.dataset.drange, 'detail'); return; }
    var menuBtn = e.target.closest('#menuBtn');
    if (menuBtn) {
      var menu = $('#mobileMenu');
      var open = !menu.classList.contains('open');
      menu.classList.toggle('open', open); menu.setAttribute('aria-hidden', open ? 'false' : 'true');
      menuBtn.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.style.overflow = open ? 'hidden' : '';
      return;
    }
    var goto = e.target.closest('[data-goto]');
    if (goto) {
      e.preventDefault();
      activateView(goto.dataset.goto, goto.dataset.player);
      return;
    }
  });
  document.addEventListener('change', function (e) {
    var id = e.target && e.target.id;
    if (id === 'pFrom' || id === 'pTo') {
      state.playerRange.kind = 'custom';
      state.playerRange.from = $('#pFrom') ? $('#pFrom').value : '';
      state.playerRange.to = $('#pTo') ? $('#pTo').value : '';
      renderPlayer();
    } else if (id === 'dtFrom' || id === 'dtTo') {
      state.detailRange.kind = 'custom';
      state.detailRange.from = $('#dtFrom') ? $('#dtFrom').value : '';
      state.detailRange.to = $('#dtTo') ? $('#dtTo').value : '';
      renderDetail();
    } else if (id === 'comparePlayer') {
      state.comparePlayer = e.target.value;
      renderPlayer();
    } else if (id === 'detailSort') {
      state.detailSort = e.target.value;
      renderDetail();
    }
  });
document.addEventListener('submit', function (e) {
if (e.target && e.target.id === 'playerGateForm') { e.preventDefault(); submitPlayerQuery(); }
});
document.addEventListener('keydown', function (e) {
if (e.key === 'Escape') { closeQrModal(); closeMenu(); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('[href][data-goto]')) {
      // anchor default handles Enter; Space on anchors is not default but harmless
    }
  });
window.addEventListener('resize', function () { if (window.innerWidth > 1220) closeMenu(); });
window.addEventListener('hashchange', function () {
  var h = String(location.hash || '').replace(/^#/, '');
  if (VIEWS.some(function (v) { return v.id === h; }) && h !== state.view) activateView(h, '', true);
});
window.addEventListener('popstate', function () {
  var h = String(location.hash || '').replace(/^#/, '');
  if (VIEWS.some(function (v) { return v.id === h; }) && h !== state.view) activateView(h, '', true);
});
// 前台仅在公开展示数据变化时才刷新，忽略到店/待审核/密码等无关后台变更，避免把访客踢回查询门
var FRONT_RELEVANT_KEYS = {
  mahjong_v1_blank_141a: 1,
  mahjong_game_event_details_v1_blank_141a: 1,
  mahjong_game_notes_v1_blank_141a: 1,
  mahjong_yakuman_v1_blank_141a: 1,
  mahjong_player_roster_v1_blank_141a: 1,
  mahjong_seasons_v1_blank_141a: 1,
  mahjong_placement_config_141a_blank: 1,
  mahjong_rules_content_v142_blank: 1
};
window.YLG_SHARED_APPLY = function (keys) {
  var relevant = Array.isArray(keys) && keys.some(function (k) { return !!FRONT_RELEVANT_KEYS[k]; });
  if (!relevant) return;
  location.reload();
};
window.addEventListener('storage', function (e) {
  if (e.key === THEME_KEY) applyTheme(e.newValue === 'dark' ? 'dark' : 'light', false);
});

  // ---------- intro ----------
  var intro = document.getElementById('intro');
function finishIntro() {
try { sessionStorage.setItem('__ylg_intro_seen', '1'); } catch (e) {}
if (!intro) return;
    intro.classList.add('done');
    document.body.classList.remove('intro-active');
    setTimeout(function () { if (intro && intro.parentNode) intro.parentNode.removeChild(intro); }, 800);
  }
var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var still = /[?&]still=1/.test(location.search);
var introSeen = document.documentElement.classList.contains('intro-seen');
if (still) {
    document.documentElement.classList.add('still');
    window.__setIntro = function (ms) {
      if (!intro) return;
      var list = intro.getAnimations ? intro.getAnimations({ subtree: true }) : [];
      list.forEach(function (a) { try { a.pause(); a.currentTime = ms; } catch (e) {} });
if (ms >= 1600) {
intro.classList.add('done');
intro.style.opacity = String(Math.max(0, 1 - (ms - 1600) / 700));
} else {
intro.classList.remove('done'); intro.style.opacity = '';
}
};
window.__setIntro(0);
} else if (reduceMotion || introSeen) finishIntro();
else {
    document.body.classList.add('intro-active');
    var introTimer = setTimeout(finishIntro, 1600);
    var skip = document.getElementById('skipIntro');
    if (skip) skip.addEventListener('click', function () { clearTimeout(introTimer); finishIntro(); });
  }

  // ---------- boot ----------
applyLogo();
applyTheme(currentTheme(), false);
buildNav();
  $('#app').innerHTML = [
    buildHomeView(), buildRankView(), buildLadderView(), buildMonthView(), buildSeasonView(),
  buildPlayerView(), buildDetailView(), buildYakumanView(), buildRulesView(), buildFeaturesView()
  ].join('');
  // initial renders
renderRankList();
renderSeasonPanel();
renderPlayer();
updateRankToolbar();
  // initial season seg / rank sort html
renderDetail();
var hashView = String(location.hash || '').replace(/^#/, '');
var savedView = '';
var savedPlayer = '';
try {
  savedView = sessionStorage.getItem('__ylg_view') || '';
  savedPlayer = sessionStorage.getItem('__ylg_player') || '';
} catch (e) {}
var initView = VIEWS.some(function (v) { return v.id === hashView; }) ? hashView : (VIEWS.some(function (v) { return v.id === savedView; }) ? savedView : 'home');
activateView(initView, initView === 'player' ? savedPlayer : '', true);
})();
