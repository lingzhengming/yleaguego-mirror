/* 平江立直麻将研习社 · 共享数据核心 v3.0
 * Reads the existing localStorage-compatible data keys (through shared-live.js shim
 * in the browser) and computes the same read-only view model used by the
 * production frontend, admin and mobile-entry pages.
 */
(function (root) {
  'use strict';

  var KEYS = {
    games: 'mahjong_v1_blank_141a',
    details: 'mahjong_game_event_details_v1_blank_141a',
    notes: 'mahjong_game_notes_v1_blank_141a',
    yakumans: 'mahjong_yakuman_v1_blank_141a',
    roster: 'mahjong_player_roster_v1_blank_141a',
    visits: 'mahjong_store_visits_v1_blank_141a',
    storeSettings: 'mahjong_store_settings_v1_blank_141a',
    seasons: 'mahjong_seasons_v1_blank_141a',
    placement: 'mahjong_placement_config_141a_blank',
    rules: 'mahjong_rules_content_v142_blank',
    pending: 'mahjong_pending_games_v1_blank_141a',
    adminPassword: 'mahjong_admin_password_v1_blank_141a',
    suspectIgnored: 'mahjong_suspect_ignored_v1_blank_141a',
    snapshotId: 'mahjong_shared_snapshot_id_blank_141a',
    rosterMigrated: 'mahjong_roster_6digit_migrated_v141a_blank'
  };
  var RIICHI_RANKS = ['新人', '6级', '5级', '4级', '3级', '2级', '1级', '初段', '二段', '三段', '四段', '五段', '六段', '七段', '八段', '九段', '十段'];
  var TEN_BATTLE_N = 20;
  var TEN_BATTLE_LIMIT = 30;
  var LADDER_START = 1000;
  var LADDER_MIN_GAMES = 5;
  var DEFAULT_PASSWORD = '205080';
  var PLACEMENT_DEFAULTS = { initialPoints: 25000, returnPoints: 30000, topAward: 20, rankBonus: [30, 10, -5, -35] };
  var YAKUMAN_POEMS = {
    '四暗刻': '三峰隐曜悬双镜，一自天来万象生',
    '四暗刻单骑': '一骑独听定乾坤，四峰暗起孤悬镜',
    '国士无双': '十三天将齐聚首，单刀赴会号无双',
    '国士无双十三面': '孤兵列阵成王势，一击封喉定八方',
    '九莲宝灯': '九莲映月三色净，一灯照夜万古明',
    '纯正九莲宝灯': '九莲纯色天心正，星月齐曜九宫明',
    '大三元': '三元齐列曜中天，一气运化九霄清',
    '大四喜': '东南西北拱辰枢，四风齐聚震八方',
    '小四喜': '三风刻就一风雀，四方来朝半壁尊',
    '字一色': '满庭龙凤自为军，一色通玄非画墨',
    '绿一色': '不染世间半红尘，满庭青翠皆妙道',
    '清老头': '九九归真皆孤老，苍茫独步傲千秋',
    '四杠子': '一雀独尊定九天，门开四度惊牌落',
    '天和': '一荣未动已成局，天降玄牌开造化',
    '地和': '一牌既落定浮生，地听八方待自取',
    '累计役满': '万钧一气转乾坤，数役叠嶂连霄汉'
  };
  var LEGACY_YAKUMAN_POEMS = {
    '四暗刻': '一自天来万象生，三峰隐曜悬双镜',
    '四暗刻单骑': '四峰暗起孤悬镜，一骑独听定乾坤',
    '国士无双': '单刀赴会号无双，十三天将齐聚首',
    '国士无双十三面': '一击封喉定八方，孤兵列阵成王势',
    '九莲宝灯': '一灯照夜万古明，九莲映月三色净',
    '纯正九莲宝灯': '星月齐曜九宫明，九莲纯色天心正',
    '大三元': '一气运化九霄清，三元齐列曜中天',
    '大四喜': '四风齐聚震八方，东南西北拱辰枢',
    '小四喜': '四方来朝半壁尊，三风刻就一风雀',
    '字一色': '一色通玄非画墨，满庭龙凤自为军',
    '绿一色': '满庭青翠皆妙道，不染世间半红尘',
    '清老头': '苍茫独步傲千秋，九九归真皆孤老',
    '四杠子': '门开四度惊牌落，一雀独尊定九天',
    '天和': '天降玄牌开造化，一荣未动已成局',
    '地和': '地听八方待自取，一牌既落定浮生',
    '累计役满': '数役叠嶂连霄汉，万钧一气转乾坤'
  };

  function hasOwn(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }
  function cleanObject(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; }

  function getStorage(ls) {
    if (ls) return ls;
    if (root && root.localStorage) return root.localStorage;
    return null;
  }
  function readJSON(ls, key, fallback) {
    var storage = getStorage(ls);
    if (!storage) return fallback;
    try {
      var raw = storage.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      var val = JSON.parse(raw);
      return val === null || val === undefined ? fallback : val;
    } catch (e) { return fallback; }
  }
  function writeJSON(ls, key, value) {
    var storage = getStorage(ls);
    if (!storage) return false;
    try { storage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function readText(ls, key, fallback) {
    var storage = getStorage(ls);
    if (!storage) return fallback;
    try { var raw = storage.getItem(key); return raw === null || raw === undefined ? fallback : raw; }
    catch (e) { return fallback; }
  }

  function dateParts(s) {
    if (typeof s !== 'string') return null;
    var m = s.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{1,2}))?$/);
    if (m) {
      var parts = { year: +m[1], month: +m[2], day: +m[3], hour: +(m[4] || 0), minute: +(m[5] || 0) };
      return validDate(parts.year, parts.month, parts.day) && parts.hour >= 0 && parts.hour <= 24 && parts.minute >= 0 && parts.minute <= 59 && (parts.hour !== 24 || parts.minute === 0) ? parts : null;
    }
    m = s.trim().match(/^(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?$/);
    if (m) {
      var p2 = { year: 2026, month: +m[1], day: +m[2], hour: +(m[3] || 0), minute: +(m[4] || 0) };
      return validDate(p2.year, p2.month, p2.day) && p2.hour >= 0 && p2.hour <= 24 && p2.minute >= 0 && p2.minute <= 59 && (p2.hour !== 24 || p2.minute === 0) ? p2 : null;
    }
    return null;
  }
  function validDate(year, month, day) {
    if (!isInteger(year) || !isInteger(month) || !isInteger(day) || month < 1 || month > 12 || day < 1 || day > 31) return false;
    var d = new Date(year, month - 1, day);
    return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
  }
  function isInteger(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; }
  function parseTime(s) {
    var p = dateParts(s); if (!p) return 0;
    var t = new Date(p.year, p.month - 1, p.day, p.hour, p.minute).getTime();
    return p.hour === 24 ? t - 1 : t;
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function dateToDay(t) { var p = dateParts(t); return p ? p.year + '-' + pad2(p.month) + '-' + pad2(p.day) : ''; }
  function dateToIso(t) { var p = dateParts(t); return p ? p.year + '-' + pad2(p.month) + '-' + pad2(p.day) : ''; }
  function localDay(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function normalizeLegacyGameDates(lines) {
    return (Array.isArray(lines) ? lines : []).map(function (line) {
      if (typeof line !== 'string') return line;
      var c = line.split(','); if (!c.length) return line;
      var m = c[0].trim().match(/^(\d{1,2})\/(\d{1,2})(\s+\d{1,2}:\d{1,2})$/);
      if (m) { c[0] = '2026-' + pad2(+m[1]) + '-' + pad2(+m[2]) + m[3]; return c.join(','); }
      return line;
    });
  }
  function makeId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function normalizeYakumanDates(items) {
    return (Array.isArray(items) ? items : []).map(function (y) {
      var item = Object.assign({}, y || {});
      delete item.pdf; delete item.place;
      if (typeof item.date === 'string') {
        var m = item.date.trim().match(/^(\d{1,2})\/(\d{1,2})$/);
        if (m) item.date = '2026-' + pad2(+m[1]) + '-' + pad2(+m[2]);
      }
      if (item.type && item.poem && item.poem === LEGACY_YAKUMAN_POEMS[item.type]) item.poem = YAKUMAN_POEMS[item.type];
      if (!item.poem && YAKUMAN_POEMS[item.type]) item.poem = YAKUMAN_POEMS[item.type];
      if (!item.id) item.id = makeId();
      return item;
    });
  }
  function normalizePlayerRoster(items) {
    if (!Array.isArray(items)) return [];
    var ids = {}, names = {}, out = [];
    items.forEach(function (item) {
      if (!item || !isInteger(Number(item.id)) || Number(item.id) < 1 || typeof item.name !== 'string') return;
      var id = Number(item.id), name = item.name.trim();
      if (!name || ids[id] || names[name]) return;
      ids[id] = true; names[name] = true;
      out.push({ id: id, name: name, active: item.active !== false, createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString() });
    });
    return out.sort(function (a, b) { return a.id - b.id; });
  }
  function nextPlayerId(roster, visits) {
    var max = 0;
    (roster || []).forEach(function (item) {
      var id = Number(item && item.id);
      if (Number.isInteger(id) && id > max) max = id;
    });
    var visitList = Array.isArray(visits) ? visits : readJSON(null, KEYS.visits, []);
    (Array.isArray(visitList) ? visitList : []).forEach(function (v) {
      var id = Number(v && v.playerId);
      if (Number.isInteger(id) && id > max) max = id;
    });
    return max + 1;
  }
  function seasonNum(value) {
    var p = dateParts(value); if (p) return p.year * 10000 + p.month * 100 + p.day;
    var m = typeof value === 'string' ? value.trim().match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/) : null;
    return m ? Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]) : 0;
  }
  function seasonIso(num) { var y = Math.floor(num / 10000), m = Math.floor(num / 100) % 100, d = num % 100; return y + '-' + pad2(m) + '-' + pad2(d); }
  function normalizeSeasons(items) {
    if (!Array.isArray(items)) return [];
    var seen = {}, out = [];
    items.forEach(function (item) {
      if (!item || typeof item.name !== 'string') return;
      var name = item.name.trim().slice(0, 40); if (!name) return;
      var s = seasonNum(item.start), e = seasonNum(item.end); if (!s || !e || s > e) return;
      var id = typeof item.id === 'string' && item.id ? item.id : '';
      if (!id || seen[id]) id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      seen[id] = true;
      var rec = { id: id, name: name, start: seasonIso(s), end: seasonIso(e), note: typeof item.note === 'string' ? item.note.trim().slice(0, 60) : '' };
      if (item.excludeFromTotal) rec.excludeFromTotal = true;
      out.push(rec);
    });
    return out.sort(function (a, b) { return seasonNum(b.start) - seasonNum(a.start) || a.name.localeCompare(b.name, 'zh-Hans-CN'); });
  }
  function findExcludedSeason(day, seasons) {
    if (!day || !Array.isArray(seasons)) return null;
    for (var i = 0; i < seasons.length; i++) {
      var s = seasons[i];
      if (s && s.excludeFromTotal && day >= s.start && day <= s.end) return s;
    }
    return null;
  }
  function isGameExcludedFromTotal(game, seasons) {
    return !!findExcludedSeason(game && game.day, seasons);
  }
  function normalizePendingGames(items) {
    if (!Array.isArray(items)) return [];
    var seen = {}, out = [];
    items.forEach(function (item) {
      if (!item || typeof item.id !== 'string' || !item.id || typeof item.line !== 'string') return;
      var check = validateRecordLine(item.line);
      if (!check.ok || check.empty || seen[item.id]) return;
      seen[item.id] = true;
      var normalized = { id: item.id, line: item.line.trim(), createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString() };
      if (Array.isArray(item.events)) normalized.events = item.events;
      if (Array.isArray(item.visitorEvents)) normalized.events = item.visitorEvents;
      if (Array.isArray(item.seatOrder)) normalized.seatOrder = item.seatOrder.slice();
      if (isInteger(item.initialDealer)) normalized.initialDealer = item.initialDealer;
      if (typeof item.note === 'string' && item.note.trim()) normalized.note = item.note.trim().slice(0, 120);
      if (Array.isArray(item.yakumans)) {
        var ys = item.yakumans.filter(function (y) { return y && typeof y === 'object' && y.type; }).map(function (y) { return { player: String(y.player || '').trim().slice(0, 40), type: String(y.type).trim().slice(0, 40) }; });
        if (ys.length) normalized.yakumans = ys;
      }
      if (item.yakuman && typeof item.yakuman === 'object' && item.yakuman.type) normalized.yakuman = { player: String(item.yakuman.player || '').trim().slice(0, 40), type: String(item.yakuman.type).trim().slice(0, 40) };
      out.push(normalized);
    });
    return out.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
  }
  function sanitizeRuleHtml(html) {
    var src = String(html == null ? '' : html);
    if (!src) return '';
    if (typeof document !== 'undefined' && document && typeof document.createElement === 'function') {
      var tpl = document.createElement('template');
      tpl.innerHTML = src;
      var allowedTags = {
        P: 1, BR: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, DEL: 1, SUB: 1, SUP: 1,
        H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1,
        UL: 1, OL: 1, LI: 1, BLOCKQUOTE: 1, PRE: 1, CODE: 1, HR: 1,
        DIV: 1, SPAN: 1, A: 1,
        TABLE: 1, THEAD: 1, TBODY: 1, TFOOT: 1, TR: 1, TH: 1, TD: 1, CAPTION: 1
      };
      var dropWithContent = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, SVG: 1, MATH: 1, TEMPLATE: 1, NOSCRIPT: 1 };
      var walk = function (node) {
        var child = node.firstChild;
        while (child) {
          var next = child.nextSibling;
          if (child.nodeType === 1) {
            var tag = child.tagName.toUpperCase();
            if (dropWithContent[tag]) {
              node.removeChild(child);
            } else if (!allowedTags[tag]) {
              walk(child);
              while (child.firstChild) node.insertBefore(child.firstChild, child);
              node.removeChild(child);
            } else {
              var attrs = Array.prototype.slice.call(child.attributes || []);
              attrs.forEach(function (a) {
                var name = a.name.toLowerCase();
                if (tag === 'A' && (name === 'href' || name === 'title' || name === 'target' || name === 'rel')) {
                  if (name === 'href') {
                    var href = String(a.value || '').trim();
                    if (!/^(https?:|mailto:|#|\/)/i.test(href)) child.removeAttribute(a.name);
                  }
                } else if ((tag === 'TD' || tag === 'TH') && (name === 'colspan' || name === 'rowspan')) {
                  if (!/^\d+$/.test(String(a.value || '').trim())) child.removeAttribute(a.name);
                } else if (name === 'class') {
                  child.setAttribute('class', String(a.value || '').replace(/[^a-zA-Z0-9_\-\s]/g, ''));
                } else {
                  child.removeAttribute(a.name);
                }
              });
              if (tag === 'A' && child.getAttribute('target') === '_blank') {
                child.setAttribute('rel', 'noopener noreferrer');
              }
              walk(child);
            }
          } else if (child.nodeType === 8) {
            node.removeChild(child);
          }
          child = next;
        }
      };
      walk(tpl.content);
      return tpl.innerHTML;
    }
    return src
      .replace(/<\s*(script|style|iframe|object|embed|svg)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript\s*:/gi, '');
  }
  function normalizeRules(raw) {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      var map = {};
      Object.keys(raw).forEach(function (k) { if (typeof raw[k] === 'string') map[k] = raw[k]; });
      if (Object.keys(map).length) return map;
    }
    return {};
  }
  function parsePlacementConfig(raw) {
    if (raw && typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch (e) { raw = null; }
    }
    if (!raw || !Array.isArray(raw.rankBonus) || raw.rankBonus.length !== 4) return { initialPoints: PLACEMENT_DEFAULTS.initialPoints, returnPoints: PLACEMENT_DEFAULTS.returnPoints, topAward: PLACEMENT_DEFAULTS.topAward, rankBonus: PLACEMENT_DEFAULTS.rankBonus.slice() };
    var n = function (v, d) { var x = Number(v); return isFinite(x) ? x : d; };
    return { initialPoints: n(raw.initialPoints, PLACEMENT_DEFAULTS.initialPoints), returnPoints: n(raw.returnPoints, PLACEMENT_DEFAULTS.returnPoints), topAward: n(raw.topAward, PLACEMENT_DEFAULTS.topAward), rankBonus: raw.rankBonus.map(function (v) { return n(v, 0); }) };
  }
  function validateRecordLine(line) {
    var fail = function (msg) { return { ok: false, error: msg }; };
    if (typeof line !== 'string') return fail('记录不是文本');
    var text = line.trim(); if (!text || text.charAt(0) === '#') return { ok: true, empty: true };
    var c = text.split(',').map(function (x) { return x.trim(); });
    if (c.length !== 9) return fail('应为 9 列（日期、4 个雀士名称与点数），当前 ' + c.length + ' 列');
    if (!dateParts(c[0])) return fail('日期格式或日期数值无效，建议使用 YYYY-MM-DD HH:mm');
    var names = [c[1], c[3], c[5], c[7]];
    if (names.some(function (n) { return !n; })) return fail('雀士名称不能为空');
    if (new Set(names).size !== 4) return fail('同一局的 4 个雀士必须互不重复');
    var points = [c[2], c[4], c[6], c[8]].map(function (v) { return v === '' ? NaN : Number(v); });
    if (points.some(function (v) { return !isFinite(v) || Math.floor(v) !== v; })) return fail('终局点数必须是有效整数');
    if (points.some(function (v) { return v % 100 !== 0; })) return fail('终局点数必须以 100 点为单位');
    return { ok: true, empty: false, fields: c, names: names, points: points, sum: points.reduce(function (a, b) { return a + b; }, 0), pointTie: new Set(points).size < 4 };
  }
  function validateRawLines(lines) {
    var errors = [], pointTies = [];
    if (!Array.isArray(lines)) return { ok: false, errors: ['数据记录必须是数组'], pointTies: [] };
    lines.forEach(function (line, i) { var r = validateRecordLine(line); if (!r.ok) errors.push('第 ' + (i + 1) + ' 行：' + r.error); else if (!r.empty && r.pointTie) pointTies.push(i + 1); });
    return { ok: errors.length === 0, errors: errors, pointTies: pointTies };
  }
  function validateNewScoreEntry(year, month, day, time, names, points) {
    if (!isInteger(year) || year < 2000 || year > 2100) return '年份无效（请填写 2000–2100）';
    if (!isInteger(month) || month < 1 || month > 12) return '月份无效';
    if (!isInteger(day) || !validDate(year, month, day)) return '日期无效';
    var tm = String(time || '').trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!tm || +tm[1] < 0 || +tm[1] > 23 || +tm[2] < 0 || +tm[2] > 59) return '时间无效，请使用 00:00–23:59';
    if (names.some(function (n) { return !n; })) return '雀士名称不能为空';
    if (new Set(names).size !== 4) return '同一局的 4 个雀士必须互不重复';
    if (points.some(function (v) { return !isInteger(v); })) return '终局点数必须是整数';
    if (points.some(function (v) { return v % 100 !== 0; })) return '终局点数应以 100 点为单位，请核对输入';
    return null;
  }
  function placementScore(points, rankIndex, config) {
    config = config || PLACEMENT_DEFAULTS;
    if (!isFinite(points) || !isInteger(rankIndex) || rankIndex < 0 || rankIndex > 3) throw new Error('无效的积分计算参数');
    return (points - config.returnPoints) / 1000 + config.rankBonus[rankIndex] + (rankIndex === 0 ? config.topAward : 0);
  }
  function isExpectedPointTotal(total, config) {
    config = config || PLACEMENT_DEFAULTS;
    return total === 100000 || total === config.initialPoints * 4;
  }
  function getRankStageConfig(tierIndex) {
    var configs = {
      1: { n: 6, up: 17, down: null }, 2: { n: 6, up: 16, down: null },
      3: { n: 8, up: 20, down: null }, 4: { n: 8, up: 19, down: null }, 5: { n: 8, up: 19, down: null },
      6: { n: 10, up: 23, down: null }, 7: { n: 10, up: 23, down: 29 }, 8: { n: 12, up: 27, down: 32 },
      9: { n: 15, up: 33, down: 44 }, 10: { n: 20, up: 42, down: 57 }, 11: { n: 21, up: 42, down: 59 },
      12: { n: 22, up: 43, down: 61 }, 13: { n: 23, up: 44, down: 63 }, 14: { n: 24, up: 44, down: 65 },
      15: { n: 25, up: null, down: 67 }, 16: { n: 25, up: null, down: 61 }
    };
    var cfg = configs[tierIndex]; if (!cfg) return null;
    return { n: cfg.n, up: cfg.up, down: cfg.down, upAvg: cfg.up === null ? null : cfg.up / cfg.n, downAvg: cfg.down === null ? null : cfg.down / cfg.n };
  }
  function getNewcomerPlacementTierIndex(sum) {
    if (!isInteger(sum) || sum < 5 || sum > 20) throw new Error('新人前5半庄的顺位和应为 5–20，当前为 ' + sum);
    if (sum <= 7) return 4; if (sum <= 10) return 3; if (sum <= 14) return 2; return 1;
  }

  function parseLines(lines, details, config) {
    var out = [];
    (Array.isArray(lines) ? lines : []).forEach(function (line, li) {
      if (typeof line !== 'string') return;
      line = line.trim(); if (!line || line.charAt(0) === '#') return;
      var valid = validateRecordLine(line); if (!valid.ok) return;
      var c = valid.fields, date = c[0], arr = [];
      for (var i = 1; i < c.length; i += 2) arr.push({ name: c[i], pts: Number(c[i + 1]) });
      arr.sort(function (a, b) {
        var d = b.pts - a.pts; if (d) return d;
        var detail = details && details[line];
        var seatOrder = detail && (detail.seatOrder || detail.players || (detail[0] && (detail[0].seatOrder || detail[0].players)));
        if (Array.isArray(seatOrder)) { var ai = seatOrder.indexOf(a.name), bi = seatOrder.indexOf(b.name); if (ai >= 0 && bi >= 0 && ai !== bi) return ai - bi; }
        return 0;
      });
      arr.forEach(function (p, idx) { p.score = placementScore(p.pts, idx, config); });
      out.push({ src: li, date: date, t: parseTime(date), month: dateToIso(date).slice(0, 7), day: dateToIso(date), time: (String(date).match(/\s(\d{1,2}:\d{1,2})/) || [])[1] || '', arr: arr, sum: arr.reduce(function (a, p) { return a + p.pts; }, 0) });
    });
    out.sort(function (a, b) { return a.t - b.t || a.src - b.src; });
    return out.map(function (g, i) { return Object.assign({}, g, { id: i + 1 }); });
  }

  function computeRankSystem(games) {
    var rankAtGame = Object.create(null), rankEvents = [], currentRankByPlayer = Object.create(null);
    var states = Object.create(null);
    games.slice().sort(function (a, b) { return (Number(a.t) || 0) - (Number(b.t) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0); }).forEach(function (g) {
      var perGame = rankAtGame[g.id] = Object.create(null);
      var tenBattle = g.arr.length === 4 && g.arr.every(function (p) { var s = states[p.name]; return !!s && s.tierIndex === 15; });
      g.arr.forEach(function (p, rankIdx) {
        var name = p.name, place = rankIdx + 1;
        if (!states[name]) states[name] = { tierIndex: 0, newN: 0, newS: 0, cycleN: 0, cycleS: 0, window: [], protect: false, totalN: 0, totalS: 0, tenN: 0, tenS: 0 };
        var st = states[name]; st.totalN++; st.totalS += place;
        var event = null;
        if (st.tierIndex === 0) {
          st.newN++; st.newS += place;
          if (st.newN < 5) { perGame[name] = { tier: '新人', tierIndex: 0, event: null, newcomerN: st.newN, newcomerS: st.newS }; return; }
          var nextIndex = getNewcomerPlacementTierIndex(st.newS);
          var newcomerAverage = st.newS / 5;
          event = { type: 'placement', name: name, from: '新人', to: RIICHI_RANKS[nextIndex], date: g.date, day: g.day, gameId: g.id, n: 5, sum: st.newS, average: newcomerAverage, detail: '新人完成前5半庄，顺位和 S=' + st.newS + '、平均顺位 ' + newcomerAverage.toFixed(2) + '，定级为 ' + RIICHI_RANKS[nextIndex] };
          st.tierIndex = nextIndex; st.cycleN = 0; st.cycleS = 0; st.window = []; st.protect = false;
        } else {
          var cfg = getRankStageConfig(st.tierIndex); if (!cfg) return;
          if (st.tierIndex === 15 && tenBattle) {
            st.tenN = (st.tenN || 0) + 1; st.tenS = (st.tenS || 0) + place;
            if (st.tenN >= TEN_BATTLE_N) {
              var tenSum = st.tenS, tenAvg = tenSum / TEN_BATTLE_N, oldTier = RIICHI_RANKS[15];
              if (tenSum < TEN_BATTLE_LIMIT) {
                st.tierIndex = 16;
                event = { type: 'promote', ten: true, name: name, from: oldTier, to: RIICHI_RANKS[16], date: g.date, day: g.day, gameId: g.id, n: TEN_BATTLE_N, sum: tenSum, average: tenAvg, detail: '十段战打满 ' + TEN_BATTLE_N + ' 个半庄，顺位和 S=' + tenSum + ' < ' + TEN_BATTLE_LIMIT + '（平均顺位 ' + tenAvg.toFixed(2) + '），升为十段' };
                st.window = []; st.cycleN = 0; st.cycleS = 0; st.protect = false;
              } else {
                event = { type: 'tenfail', name: name, from: oldTier, to: oldTier, date: g.date, day: g.day, gameId: g.id, n: TEN_BATTLE_N, sum: tenSum, average: tenAvg, detail: '十段战打满 ' + TEN_BATTLE_N + ' 个半庄，顺位和 S=' + tenSum + ' 未满足 S < ' + TEN_BATTLE_LIMIT + '（平均顺位 ' + tenAvg.toFixed(2) + '），本轮作废，十段战从头重打' };
              }
              st.tenN = 0; st.tenS = 0;
            }
            st.protect = false;
          } else {
            st.window.push(place); while (st.window.length > cfg.n) st.window.shift();
            st.cycleN = st.window.length; st.cycleS = st.window.reduce(function (a, b) { return a + b; }, 0);
            if (st.cycleN >= cfg.n) {
              var n = st.cycleN, sum = st.cycleS, average = sum / n, oldIndex = st.tierIndex, oldTier2 = RIICHI_RANKS[oldIndex];
              var newIndex = oldIndex, type = 'hold';
              if (oldIndex < 16 && cfg.up !== null && sum <= cfg.up) { newIndex = oldIndex + 1; type = 'promote'; }
              else if (oldIndex >= 12 && cfg.down !== null && sum >= cfg.down) { newIndex = oldIndex - 1; type = 'demote'; }
              if (type !== 'hold') {
                st.tierIndex = newIndex;
                event = { type: type, name: name, from: oldTier2, to: RIICHI_RANKS[newIndex], date: g.date, day: g.day, gameId: g.id, n: n, sum: sum, average: average, detail: type === 'promote' ? '最近 ' + n + ' 个半庄顺位和 S=' + sum + ' ≤ ' + cfg.up + '（平均顺位 ' + average.toFixed(2) + '），达到升段要求' : '最近 ' + n + ' 个半庄顺位和 S=' + sum + ' ≥ ' + cfg.down + '（平均顺位 ' + average.toFixed(2) + '），触发降段' };
                st.window = []; st.cycleN = 0; st.cycleS = 0;
                if (oldIndex === 15 && type === 'demote') { st.tenN = 0; st.tenS = 0; }
              }
              st.protect = false;
            } else if (st.tierIndex < 16 && cfg.up !== null) {
              var n2 = st.cycleN, sum2 = st.cycleS, remaining = cfg.n - n2, worst = sum2 + remaining * 4, oldTier3 = RIICHI_RANKS[st.tierIndex];
              if (worst <= cfg.up) {
                st.tierIndex = st.tierIndex + 1;
                event = { type: 'promote', early: true, name: name, from: oldTier3, to: RIICHI_RANKS[st.tierIndex], date: g.date, day: g.day, gameId: g.id, n: n2, sum: sum2, average: sum2 / n2, worst: worst, remaining: remaining, detail: '最近 ' + n2 + ' 个半庄顺位和 S=' + sum2 + '，剩余 ' + remaining + ' 局即使全部 4 位，S 最高也只有 ' + worst + ' ≤ ' + cfg.up + '，升段确定，提前晋级' };
                st.window = []; st.cycleN = 0; st.cycleS = 0;
              }
            }
          }
        }
        if (event) rankEvents.push(event);
        perGame[name] = { tier: RIICHI_RANKS[st.tierIndex], tierIndex: st.tierIndex, event: event ? { type: event.type, label: event.type === 'promote' ? (event.ten ? '十段战晋级' : event.early ? '提前晋级' : '晋级') : event.type === 'demote' ? '降级' : event.type === 'tenfail' ? '十段战失败' : event.type === 'placement' ? '新人定级' : '段位保持', early: !!event.early, from: event.from, to: event.to } : null, cycleN: st.cycleN, cycleS: st.cycleS, tenN: st.tenN || 0, tenS: st.tenS || 0, protect: st.protect };
      });
    });
    Object.keys(states).forEach(function (name) {
      var st = states[name], cfg = st.tierIndex === 0 ? null : getRankStageConfig(st.tierIndex);
      currentRankByPlayer[name] = { tier: RIICHI_RANKS[st.tierIndex], tierIndex: st.tierIndex, totalN: st.totalN, totalS: st.totalS, newcomerN: st.newN, newcomerS: st.newS, cycleN: st.cycleN, cycleS: st.cycleS, cycleTarget: st.tierIndex === 0 ? 5 : (cfg ? cfg.n : 0), protect: st.protect, tenN: st.tenN || 0, tenS: st.tenS || 0 };
    });
    return { rankAtGame: rankAtGame, rankEvents: rankEvents, currentRankByPlayer: currentRankByPlayer };
  }

  function buildRankForGames(sourceGames) {
    var m = Object.create(null);
    sourceGames.forEach(function (g) { (g.arr || []).forEach(function (p, rank) {
      if (!m[p.name]) m[p.name] = { name: p.name, n: 0, score: 0, r: [0, 0, 0, 0], pts: [] };
      var x = m[p.name]; x.n++; x.score += p.score; x.r[rank]++; x.pts.push(p.pts);
    }); });
    return Object.keys(m).map(function (name) {
      var x = m[name], n = x.n;
      return { name: name, n: n, score: x.score, r: x.r, ranks: x.r, pts: x.pts.slice(), avgRank: (x.r[0] + 2 * x.r[1] + 3 * x.r[2] + 4 * x.r[3]) / n, max: Math.max.apply(null, x.pts), min: Math.min.apply(null, x.pts), avg: x.pts.reduce(function (a, b) { return a + b; }, 0) / n, firstRate: x.r[0] / n * 100, secondRate: x.r[1] / n * 100, thirdRate: x.r[2] / n * 100, fourthRate: x.r[3] / n * 100, top3Rate: (x.r[0] + x.r[1] + x.r[2]) / n * 100, top2Rate: (x.r[0] + x.r[1]) / n * 100 };
    }).sort(function (a, b) { return b.score - a.score || a.avgRank - b.avgRank || a.name.localeCompare(b.name, 'zh-CN'); });
  }

  function buildLadder(games) {
    var sorted = games.slice().sort(function (a, b) { return (Number(a.t) || 0) - (Number(b.t) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0); });
    var st = Object.create(null), hist = Object.create(null);
    sorted.forEach(function (g) {
      var arr = (g.arr || []).filter(function (p) { return p && p.name && isFinite(+p.score); });
      var n = arr.length; if (n < 2) return;
      var ordered = arr.slice().sort(function (a, b) { return (+b.score) - (+a.score); });
      ordered.forEach(function (p) { if (!st[p.name]) st[p.name] = { r: LADDER_START, n: 0, rs: 0, top: 0, last: 0, net: 0 }; });
      var avg = Math.max(LADDER_START, ordered.reduce(function (s, p) { return s + st[p.name].r; }, 0) / n);
      ordered.forEach(function (p, place) {
        var o = st[p.name]; var pp = 30 - 60 * place / (n - 1);
        var rawPts = isFinite(+p.pts) ? +p.pts : 25000;
        o.r += 0.2 * (pp + (avg - o.r) / 40); o.n++; o.rs += place + 1; o.net += rawPts - 25000;
        if (place === 0) o.top++; if (place === n - 1) o.last++;
        (hist[p.name] || (hist[p.name] = [])).push(o.r);
      });
    });
    return Object.keys(st).map(function (name) {
      var o = st[name], h = hist[name] || [];
      var prev = h.length > 5 ? h[h.length - 6] : LADDER_START;
      return { name: name, rate: o.r, n: o.n, avgRank: o.rs / o.n, firstRate: o.top / o.n * 100, fourRate: o.last / o.n * 100, net: o.net / 1000, delta: o.r - prev, spark: h.slice(-12) };
    }).filter(function (x) { return x.n >= LADDER_MIN_GAMES; }).sort(function (a, b) { return b.rate - a.rate || b.n - a.n || a.name.localeCompare(b.name); });
  }

  function loadState(ls) {
    var storage = getStorage(ls);
    var originalLines = readJSON(storage, KEYS.games, []);
    if (!Array.isArray(originalLines)) originalLines = [];
    var rawLines = normalizeLegacyGameDates(originalLines);
    var roster = normalizePlayerRoster(readJSON(storage, KEYS.roster, []));
    var seasons = normalizeSeasons(readJSON(storage, KEYS.seasons, []));
    var details = Object.assign({}, cleanObject(readJSON(storage, KEYS.details, {})));
    var notes = Object.assign({}, cleanObject(readJSON(storage, KEYS.notes, {})));
    originalLines.forEach(function (orig, idx) {
      var oldKey = typeof orig === 'string' ? orig.trim() : '';
      var newKey = typeof rawLines[idx] === 'string' ? rawLines[idx].trim() : '';
      if (oldKey && newKey && oldKey !== newKey) {
        if (!hasOwn(details, newKey) && hasOwn(details, oldKey)) details[newKey] = details[oldKey];
        if (!hasOwn(notes, newKey) && hasOwn(notes, oldKey)) notes[newKey] = notes[oldKey];
      }
    });
    var yakumans = normalizeYakumanDates(readJSON(storage, KEYS.yakumans, []));
    var config = parsePlacementConfig(readJSON(storage, KEYS.placement, null));
    var rules = normalizeRules(readJSON(storage, KEYS.rules, {}));
    var pending = normalizePendingGames(readJSON(storage, KEYS.pending, []));
    return { rawLines: rawLines, details: details, notes: notes, yakumans: yakumans, roster: roster, seasons: seasons, placementConfig: config, rules: rules, pending: pending };
  }

  function seasonStatusOf(season, todayNum) {
    if (!season) return '未设置';
    todayNum = todayNum || Number(localDay().replace(/-/g, ''));
    var s = seasonNum(season.start), e = seasonNum(season.end);
    if (todayNum < s) return '未开始'; if (todayNum > e) return '已结束'; return '进行中';
  }
  function seasonDays(season) {
    var s = dateParts(season.start), e = dateParts(season.end);
    if (!s || !e) return 0;
    return Math.round((new Date(e.year, e.month - 1, e.day) - new Date(s.year, s.month - 1, s.day)) / 86400000) + 1;
  }
  function defaultSeasonId(seasons, todayNum) {
    if (!seasons.length) return '';
    var live = seasons.filter(function (s) { return seasonStatusOf(s, todayNum) === '进行中'; })[0];
    if (live) return live.id;
    var ended = seasons.filter(function (s) { return seasonStatusOf(s, todayNum) === '已结束'; })[0];
    return (ended || seasons[0]).id;
  }

  function buildViewData(state, opts) {
    state = state || loadState();
    opts = opts || {};
    var today = opts.today || localDay();
    var todayNum = Number(today.replace(/-/g, ''));
    var games = parseLines(state.rawLines, state.details, state.placementConfig);
    var excludedSeasons = state.seasons.filter(function (s) { return !!s.excludeFromTotal; });
    var rankedGames = games.filter(function (g) { return !findExcludedSeason(g.day, excludedSeasons); });
    var rank = computeRankSystem(rankedGames);
    var rankAtGame = rank.rankAtGame, currentRankByPlayer = rank.currentRankByPlayer;
    var rawLineBySrc = state.rawLines;
    var gamesOut = games.map(function (g) {
      var line = String(rawLineBySrc[g.src] || '').trim();
      var det = (state.details || {})[line] || {};
      var detSeats = det && (det.seatOrder || det.players || (det[0] && (det[0].seatOrder || det[0].players)));
      var exSeason = findExcludedSeason(g.day, excludedSeasons);
      var arr = g.arr.map(function (p) {
        if (exSeason) return Object.assign({}, p, { tier: 'BETA', event: null });
        var r = (rankAtGame[g.id] && rankAtGame[g.id][p.name]) || {};
        return Object.assign({}, p, { tier: r.tier || '新人', event: r.event || null });
      });
      return Object.assign({}, g, { line: line, note: (state.notes || {})[line] || '', seatOrder: Array.isArray(detSeats) ? detSeats.slice() : null, initialDealer: det.initialDealer === undefined || det.initialDealer === null ? null : det.initialDealer, excludeFromTotal: !!exSeason, excludedSeason: exSeason ? exSeason.name : '', arr: arr });
    });
    var athletes = buildRankForGames(rankedGames).map(function (x, i) { return Object.assign({}, x, { rank: i + 1, tier: (currentRankByPlayer[x.name] || { tier: '新人' }).tier }); });
    var ladder = buildLadder(rankedGames).map(function (x) { return Object.assign({}, x, { tier: (currentRankByPlayer[x.name] || { tier: '新人' }).tier }); });
    var roster = state.roster.map(function (p) { return Object.assign({}, p); });
    var seasons = state.seasons.map(function (s) { return Object.assign({}, s, { days: seasonDays(s), games: games.filter(function (g) { return g.day >= s.start && g.day <= s.end; }).length }); });
    var rankedSeasons = seasons.filter(function (s) { return !s.excludeFromTotal; });
    var pickPool = rankedSeasons.length ? rankedSeasons : seasons;
    var season = pickPool.filter(function (s) { return s.start <= today && s.end >= today; })[0] || pickPool.slice().sort(function (a, b) { return String(b.end).localeCompare(String(a.end)); })[0] || null;
    var months = {};
    games.forEach(function (g) { months[g.month] = (months[g.month] || 0) + 1; });
    var rankConfigs = {};
    for (var i = 0; i <= 17; i++) rankConfigs[i] = getRankStageConfig(i) || null;
    var config = state.placementConfig;
    var data = {
      generatedAt: new Date().toISOString(),
      brand: { name: '平江立直麻将研习社', english: 'PINGJIANG RIICHI MAHJONG CLUB', version: '3.0' },
      summary: {
        games: games.length, rankedGames: rankedGames.length, excludedGames: games.length - rankedGames.length,
        players: roster.length, yakumans: state.yakumans.length,
        latest: games.length ? games[games.length - 1].date : '', earliest: games.length ? games[0].date : '',
        months: months, season: season, seasons: seasons
      },
      athletes: athletes, ladder: ladder, games: gamesOut,
      rankState: currentRankByPlayer, rankEvents: rank.rankEvents, rankConfigs: rankConfigs,
      riichiRanks: RIICHI_RANKS.slice(), tenBattleN: TEN_BATTLE_N, tenBattleLimit: TEN_BATTLE_LIMIT,
      roster: roster, seasons: seasons, yakumans: state.yakumans,
      placementConfig: config, rankBonus: config.rankBonus.slice(), rules: state.rules, pendingGames: state.pending
    };
    return data;
  }

  var CORE = {
    KEYS: KEYS, RIICHI_RANKS: RIICHI_RANKS, TEN_BATTLE_N: TEN_BATTLE_N, TEN_BATTLE_LIMIT: TEN_BATTLE_LIMIT,
    LADDER_START: LADDER_START, LADDER_MIN_GAMES: LADDER_MIN_GAMES, PLACEMENT_DEFAULTS: PLACEMENT_DEFAULTS,
    YAKUMAN_POEMS: YAKUMAN_POEMS, DEFAULT_PASSWORD: DEFAULT_PASSWORD,
    readJSON: readJSON, writeJSON: writeJSON, readText: readText, getStorage: getStorage,
    dateParts: dateParts, parseTime: parseTime, localDay: localDay, validDate: validDate,
    normalizeLegacyGameDates: normalizeLegacyGameDates, normalizeYakumanDates: normalizeYakumanDates,
    normalizePlayerRoster: normalizePlayerRoster, nextPlayerId: nextPlayerId, normalizeSeasons: normalizeSeasons, normalizePendingGames: normalizePendingGames,
    normalizeRules: normalizeRules, sanitizeRuleHtml: sanitizeRuleHtml, parsePlacementConfig: parsePlacementConfig,
    validateRecordLine: validateRecordLine, validateRawLines: validateRawLines, validateNewScoreEntry: validateNewScoreEntry,
    placementScore: placementScore, isExpectedPointTotal: isExpectedPointTotal,
    getRankStageConfig: getRankStageConfig, getNewcomerPlacementTierIndex: getNewcomerPlacementTierIndex,
    parseLines: parseLines, computeRankSystem: computeRankSystem, buildRankForGames: buildRankForGames, buildLadder: buildLadder,
    loadState: loadState, seasonStatusOf: seasonStatusOf, seasonDays: seasonDays, defaultSeasonId: defaultSeasonId,
    isGameExcludedFromTotal: isGameExcludedFromTotal,
    buildViewData: buildViewData, buildViewDataFromStorage: function (ls) { return buildViewData(loadState(ls)); },
    makeId: makeId, seasonNum: seasonNum, seasonIso: seasonIso
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = CORE;
  if (root) root.YLG_CORE = CORE;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
