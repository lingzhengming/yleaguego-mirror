/* 平江立直麻将研习社 · 南四条件战计算器（核心引擎 + 页面交互）
 * 100% 精确离散模拟引擎：支持单局顺位条件（尾位逆三避四/逆二/逆一、三位/二位/一位全视角）
 * 与比赛总 PT 条件（可自定义原点、返点、头名赏、顺位马点 UMA、切上满贯、西入线、同分规则）。
 */
(function (root) {
  'use strict';

  var WINDS = ['东', '南', '西', '北'];
  var WIND_CLS = ['e', 's', 'w', 'n'];
  var ROUNDS = [
    { id: 'S4', label: '南 4 局（All Last）', dealer: 3 },
    { id: 'W1', label: '西 1 局（西入）', dealer: 0 },
    { id: 'W2', label: '西 2 局（西入）', dealer: 1 },
    { id: 'W3', label: '西 3 局（西入）', dealer: 2 },
    { id: 'W4', label: '西 4 局（西入）', dealer: 3 }
  ];

  var PRESETS = {
    pingjiang: {
      name: '平江公式规则',
      initialPoints: 25000, returnPoints: 30000, topAward: 20,
      rankBonus: [30, 10, -5, -35], kiriage: true, westEntryLine: 30000, tieRule: 'seat'
    },
    mleague: {
      name: 'M-League 规则',
      initialPoints: 25000, returnPoints: 30000, topAward: 20,
      rankBonus: [30, 10, -10, -30], kiriage: true, westEntryLine: 0, tieRule: 'split'
    },
    majsoul: {
      name: '雀魂 / 天凤标准',
      initialPoints: 25000, returnPoints: 30000, topAward: 20,
      rankBonus: [15, 5, -5, -15], kiriage: false, westEntryLine: 30000, tieRule: 'seat'
    },
    ema: {
      name: '竞技 10-30（无头名赏）',
      initialPoints: 30000, returnPoints: 30000, topAward: 0,
      rankBonus: [30, 10, -10, -30], kiriage: true, westEntryLine: 30000, tieRule: 'seat'
    }
  };

  function ceil100(n) { return Math.ceil(n / 100) * 100; }
  function round1(n) { return Math.round(n * 10) / 10; }
  function fmtInt(n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); }
  function fmtPt(n) { var v = round1(Number(n) || 0); return (v > 0 ? '+' : '') + v.toFixed(1); }

  function calcBasePoints(han, fu, kiriage) {
    if (han >= 26) return { base: 16000, tier: '双倍役满' };
    if (han >= 13) return { base: 8000, tier: '役满' };
    if (han >= 11) return { base: 6000, tier: '三倍满' };
    if (han >= 8) return { base: 4000, tier: '倍满' };
    if (han >= 6) return { base: 3000, tier: '跳满' };
    if (han === 5) return { base: 2000, tier: '满贯' };
    var raw = fu * Math.pow(2, han + 2);
    if (raw >= 2000) return { base: 2000, tier: '满贯' };
    if (kiriage && ((han === 4 && fu === 30) || (han === 3 && fu === 60))) {
      return { base: 2000, tier: '满贯（切上）' };
    }
    return { base: raw, tier: '' };
  }

  // 构建全量合法和牌打点目录（按打点从低到高排序，区分主流常见符数与罕见高符）
  function buildScoreCatalog(isDealer, isTsumo, kiriage) {
    var specs = [];
    if (isTsumo) {
      [30, 40, 50, 60, 70, 80, 90, 100].forEach(function (f) { specs.push([1, f, f <= 50]); });
      [20, 30, 40, 50, 60, 70, 80, 90, 100].forEach(function (f) { specs.push([2, f, f <= 50]); });
      [20, 25, 30, 40, 50, 60].forEach(function (f) { specs.push([3, f, f <= 50]); });
      [20, 25, 30].forEach(function (f) { specs.push([4, f, true]); });
    } else {
      [30, 40, 50, 60, 70, 80, 90, 100, 110].forEach(function (f) { specs.push([1, f, f <= 50]); });
      [25, 30, 40, 50, 60, 70, 80, 90, 100, 110].forEach(function (f) { specs.push([2, f, f <= 50]); });
      [25, 30, 40, 50, 60].forEach(function (f) { specs.push([3, f, f <= 50]); });
      [25, 30].forEach(function (f) { specs.push([4, f, true]); });
    }
    specs.push([5, 30, true], [6, 30, true], [8, 30, true], [11, 30, true], [13, 30, true], [26, 30, true]);

    var byKey = {};
    specs.forEach(function (sp) {
      var han = sp[0], fu = sp[1], common = sp[2];
      var bp = calcBasePoints(han, fu, kiriage);
      var key, total, parentPay = 0, childPay = 0, payText = '', label = '';
      if (isTsumo) {
        if (isDealer) {
          childPay = ceil100(bp.base * 2);
          total = childPay * 3;
          payText = fmtInt(childPay) + ' all';
        } else {
          parentPay = ceil100(bp.base * 2);
          childPay = ceil100(bp.base);
          total = parentPay + childPay * 2;
          payText = fmtInt(childPay) + ' / ' + fmtInt(parentPay);
        }
        key = isDealer ? ('D' + childPay) : ('C' + childPay + '_' + parentPay);
      } else {
        total = ceil100(bp.base * (isDealer ? 6 : 4));
        payText = fmtInt(total) + ' 点';
        key = 'R' + total;
      }
      if (bp.tier) {
        label = bp.tier === '满贯（切上）' ? (han + '番' + fu + '符（切上满贯）') : bp.tier;
      } else {
        label = han + '番' + fu + '符';
      }
      var item = {
        han: han, fu: fu, common: common, tier: bp.tier, label: label,
        total: total, parentPay: parentPay, childPay: childPay, payText: payText,
        sortVal: total * 10 + (bp.tier ? 0 : 1)
      };
      // 同一打点优先保留最常见、易理解的表示（如 满贯 优先于 4番40符；2番30符 优先于 1番60符）
      if (!byKey[key]) {
        byKey[key] = item;
      } else {
        var prev = byKey[key];
        var preferNew = false;
        if (item.tier === '满贯' && prev.tier !== '满贯') preferNew = true;
        else if (item.common && !prev.common) preferNew = true;
        else if (item.common === prev.common && item.fu < prev.fu && !prev.tier) preferNew = true;
        if (preferNew) {
          item.alt = prev.label;
          byKey[key] = item;
        } else if (!prev.tier && !prev.alt && item.label !== prev.label) {
          prev.alt = item.label;
        }
      }
    });

    return Object.keys(byKey).map(function (k) { return byKey[k]; }).sort(function (a, b) {
      return a.total - b.total || a.han - b.han || a.fu - b.fu;
    });
  }

  // 结算四家顺位与本局/总 PT
  function settleState(pts, prevPt, cfg) {
    var arr = [0, 1, 2, 3].map(function (seat) {
      return { seat: seat, pts: Math.round(Number(pts[seat]) || 0), prevPt: Number(prevPt[seat]) || 0 };
    });
    // 本局按终局点数降序，同分按起家顺序（东0 > 南1 > 西2 > 北3）
    var byGame = arr.slice().sort(function (a, b) { return b.pts - a.pts || a.seat - b.seat; });
    var bonus = cfg.rankBonus || [30, 10, -5, -35];
    var topAward = Number(cfg.topAward) || 0;
    var ret = Number(cfg.returnPoints) || 30000;

    if (cfg.tieRule === 'split') {
      var idx = 0;
      while (idx < 4) {
        var end = idx + 1;
        while (end < 4 && byGame[end].pts === byGame[idx].pts) end++;
        var sumBonus = 0;
        for (var k = idx; k < end; k++) sumBonus += (Number(bonus[k]) || 0) + (k === 0 ? topAward : 0);
        var avgBonus = sumBonus / (end - idx);
        for (var j = idx; j < end; j++) {
          byGame[j].gamePlace = idx + 1;
          byGame[j].gamePt = round1((byGame[j].pts - ret) / 1000 + avgBonus);
        }
        idx = end;
      }
    } else {
      byGame.forEach(function (x, i) {
        x.gamePlace = i + 1;
        x.gamePt = round1((x.pts - ret) / 1000 + (Number(bonus[i]) || 0) + (i === 0 ? topAward : 0));
      });
    }

    arr.forEach(function (x) { x.totalPt = round1(x.prevPt + x.gamePt); });
    // 总 PT 排名：按 totalPt 降序，同总 PT 按本局顺位，再按起家顺序
    var byTotal = arr.slice().sort(function (a, b) {
      if (Math.abs(b.totalPt - a.totalPt) > 1e-9) return b.totalPt - a.totalPt;
      return a.gamePlace - b.gamePlace || a.seat - b.seat;
    });
    byTotal.forEach(function (x, i) { x.totalPlace = i + 1; });

    var maxPts = Math.max(arr[0].pts, arr[1].pts, arr[2].pts, arr[3].pts);
    var westLine = Number(cfg.westEntryLine) || 0;
    return {
      seats: arr,
      byGame: byGame,
      byTotal: byTotal,
      maxPts: maxPts,
      endsWithoutWest: westLine <= 0 || maxPts >= westLine
    };
  }

  // 计算应用立直后的桌面实际点数与供托数
  function effectiveBoard(input) {
    var pts = input.pts.map(function (v) { return Math.round(Number(v) || 0); });
    var kyoutaku = Math.max(0, Math.round(Number(input.kyoutaku) || 0));
    var riichiFlags = input.riichiFlags || [false, false, false, false];
    for (var i = 0; i < 4; i++) {
      if (riichiFlags[i]) {
        pts[i] -= 1000;
        kyoutaku += 1;
      }
    }
    return { pts: pts, kyoutaku: kyoutaku };
  }

  function applyRon(basePts, kyoutaku, honba, winner, loser, ronScore) {
    var next = basePts.slice();
    var transfer = ronScore + honba * 300;
    next[winner] += transfer + kyoutaku * 1000;
    next[loser] -= transfer;
    return next;
  }

  function applyTsumo(basePts, kyoutaku, honba, winner, dealer, entry) {
    var next = basePts.slice();
    var gain = kyoutaku * 1000;
    for (var s = 0; s < 4; s++) {
      if (s === winner) continue;
      var pay = (winner === dealer) ? (entry.childPay + honba * 100) : ((s === dealer ? entry.parentPay : entry.childPay) + honba * 100);
      next[s] -= pay;
      gain += pay;
    }
    next[winner] += gain;
    return next;
  }

  // 查找满足 predicate(settled, nextPts) 的最低打点（同时区分主流符数与罕见高符）
  function findMinScore(catalog, simFn, predicate) {
    var firstAny = null;
    var firstCommon = null;
    for (var i = 0; i < catalog.length; i++) {
      var entry = catalog[i];
      var out = simFn(entry);
      if (predicate(out.settled, out.nextPts)) {
        if (!firstAny) firstAny = { entry: entry, settled: out.settled, nextPts: out.nextPts };
        if (entry.common && !firstCommon) {
          firstCommon = { entry: entry, settled: out.settled, nextPts: out.nextPts };
          break;
        }
      }
    }
    if (!firstCommon && firstAny) firstCommon = firstAny;
    if (!firstCommon) return null;
    return {
      main: firstCommon,
      rareAlt: (firstAny && firstAny.entry !== firstCommon.entry) ? firstAny : null
    };
  }

  // 评估流局听牌各种组合
  function analyzeDraw(basePts, prevPt, cfg, actorSeat, dealer, mode, checkGoal) {
    // 枚举所有 16 种听牌组合（仅看有意义的非0/非4人听，以及全员不听/全员听）
    var results = [];
    for (var mask = 0; mask < 16; mask++) {
      var tenpai = [];
      for (var s = 0; s < 4; s++) if (mask & (1 << s)) tenpai.push(s);
      var cnt = tenpai.length;
      var next = basePts.slice();
      if (cnt > 0 && cnt < 4) {
        var gain = 3000 / cnt;
        var loss = 3000 / (4 - cnt);
        for (var i = 0; i < 4; i++) next[i] += (mask & (1 << i)) ? gain : -loss;
      }
      var settled = settleState(next, prevPt, cfg);
      if (checkGoal(settled, next)) {
        results.push({
          mask: mask,
          tenpai: tenpai,
          cnt: cnt,
          actorTenpai: !!(mask & (1 << actorSeat)),
          dealerTenpai: !!(mask & (1 << dealer)),
          settled: settled
        });
      }
    }
    return results;
  }

  // 计算某位选手达成某目标名次（<= targetPlace）的完整条件
  function solveAttackGoal(params) {
    var base = params.base;
    var prevPt = params.prevPt;
    var cfg = params.cfg;
    var mode = params.mode; // 'game' | 'total'
    var actor = params.actor;
    var dealer = params.dealer;
    var honba = params.honba;
    var targetPlace = params.targetPlace;
    var targetSeat = params.targetSeat;

    var isDealer = actor === dealer;
    var ronCat = buildScoreCatalog(isDealer, false, cfg.kiriage);
    var tsumoCat = buildScoreCatalog(isDealer, true, cfg.kiriage);
    var westLine = Number(cfg.westEntryLine) || 0;

    function meetsRank(settled) {
      var s = settled.seats[actor];
      return (mode === 'total' ? s.totalPlace : s.gamePlace) <= targetPlace;
    }
    function meetsRankAndEnd(settled) {
      return meetsRank(settled) && settled.endsWithoutWest;
    }

    // 1. 自摸
    var tsumoAny = findMinScore(tsumoCat, function (e) {
      var np = applyTsumo(base.pts, base.kyoutaku, honba, actor, dealer, e);
      return { nextPts: np, settled: settleState(np, prevPt, cfg) };
    }, meetsRank);

    var tsumoEnd = (westLine > 0 && targetPlace === 1) ? findMinScore(tsumoCat, function (e) {
      var np = applyTsumo(base.pts, base.kyoutaku, honba, actor, dealer, e);
      return { nextPts: np, settled: settleState(np, prevPt, cfg) };
    }, meetsRankAndEnd) : null;

    // 2. 分别计算荣和 3 位对手
    var rons = [];
    for (var opp = 0; opp < 4; opp++) {
      if (opp === actor) continue;
      (function (loser) {
        var rAny = findMinScore(ronCat, function (e) {
          var np = applyRon(base.pts, base.kyoutaku, honba, actor, loser, e.total);
          return { nextPts: np, settled: settleState(np, prevPt, cfg) };
        }, meetsRank);
        var rEnd = (westLine > 0 && targetPlace === 1) ? findMinScore(ronCat, function (e) {
          var np = applyRon(base.pts, base.kyoutaku, honba, actor, loser, e.total);
          return { nextPts: np, settled: settleState(np, prevPt, cfg) };
        }, meetsRankAndEnd) : null;
        rons.push({
          loser: loser,
          isDirectTarget: loser === targetSeat,
          any: rAny,
          end: rEnd
        });
      })(opp);
    }

    // 3. 流局听牌分析（筛选 actor 听牌、目标家不听牌的经典场景）
    var drawHits = analyzeDraw(base.pts, prevPt, cfg, actor, dealer, mode, meetsRank);
    var drawClean = drawHits.filter(function (d) { return d.actorTenpai && d.cnt > 0 && d.cnt < 4; });
    var drawOneOnly = drawClean.filter(function (d) { return d.cnt === 1; })[0] || null;
    var drawWithTargetNoten = drawClean.filter(function (d) { return targetSeat == null || !(d.mask & (1 << targetSeat)); });
    var drawAllTargetNotenWorks = drawWithTargetNoten.length > 0 && [1, 2, 3].some(function (c) {
      return drawWithTargetNoten.some(function (d) { return d.cnt === c; });
    });

    return {
      targetPlace: targetPlace,
      targetSeat: targetSeat,
      tsumo: { any: tsumoAny, end: tsumoEnd },
      rons: rons,
      draw: {
        possible: drawClean.length > 0,
        oneTenpai: drawOneOnly,
        examples: drawWithTargetNoten.slice(0, 3),
        allTargetNotenWorks: drawAllTargetNotenWorks,
        endsWithoutWest: drawClean.some(function (d) { return d.settled.endsWithoutWest; })
      }
    };
  }

  // 主分析入口：给定完整场况，返回四家当前态势 + 所选视角的全部进攻目标与防守预警
  function analyzeCondition(input) {
    var cfg = Object.assign({}, PRESETS.pingjiang, input.cfg || {});
    var mode = input.mode === 'total' ? 'total' : 'game';
    var roundObj = ROUNDS.filter(function (r) { return r.id === input.round; })[0] || ROUNDS[0];
    var dealer = roundObj.dealer;
    var honba = Math.max(0, Math.round(Number(input.honba) || 0));
    var me = Math.max(0, Math.min(3, Number(input.me) || 0));
    var prevPt = (input.prevPt || [0, 0, 0, 0]).map(function (v) { return mode === 'total' ? (Number(v) || 0) : 0; });
    var base = effectiveBoard(input);
    var current = settleState(base.pts, prevPt, cfg);

    var orderList = mode === 'total' ? current.byTotal : current.byGame;
    var myInfo = current.seats[me];
    var myPlace = mode === 'total' ? myInfo.totalPlace : myInfo.gamePlace;

    // 进攻目标：把所有高于我当前名次的位置都算出来（4位 -> 逆三避四、逆二、逆一；3位 -> 逆二、逆一；2位 -> 逆一）
    var attacks = [];
    for (var tp = myPlace - 1; tp >= 1; tp--) {
      var targetSeat = orderList[tp - 1].seat;
      var res = solveAttackGoal({
        base: base, prevPt: prevPt, cfg: cfg, mode: mode,
        actor: me, dealer: dealer, honba: honba,
        targetPlace: tp, targetSeat: targetSeat
      });
      res.label = tp === 1 ? '逆转 1 位' : (tp === 2 ? '逆转 2 位' : '逆三避四（逃离尾位）');
      attacks.push(res);
    }

    // 若我已在 1 位且开启西入线、当前最高分未满西入线，额外计算“直接终局（满西入线）”条件
    var closeGameGoal = null;
    if (myPlace === 1 && Number(cfg.westEntryLine) > 0 && !current.endsWithoutWest) {
      closeGameGoal = solveAttackGoal({
        base: base, prevPt: prevPt, cfg: cfg, mode: mode,
        actor: me, dealer: dealer, honba: honba,
        targetPlace: 1, targetSeat: null
      });
      closeGameGoal.label = '保 1 位直接终局（满 ' + fmtInt(cfg.westEntryLine) + ' 不西入）';
    }

    // 防守预警：对每一位排在我后面的对手，计算他反超我（打到 <= myPlace 且超过我）的最低条件
    var defenses = [];
    for (var pIdx = myPlace; pIdx < 4; pIdx++) {
      var oppSeat = orderList[pIdx].seat;
      var oppPlace = pIdx + 1;
      // 模拟对手超越我（在赛后排名上严格排在我前面）
      var oppIsDealer = oppSeat === dealer;
      var oppRonCat = buildScoreCatalog(oppIsDealer, false, cfg.kiriage);
      var oppTsumoCat = buildScoreCatalog(oppIsDealer, true, cfg.kiriage);
      var beatsMe = (function (os) {
        return function (settled) {
          var oppR = mode === 'total' ? settled.seats[os].totalPlace : settled.seats[os].gamePlace;
          var myR = mode === 'total' ? settled.seats[me].totalPlace : settled.seats[me].gamePlace;
          return oppR < myR;
        };
      })(oppSeat);

      var oppTsumo = findMinScore(oppTsumoCat, function (e) {
        var np = applyTsumo(base.pts, base.kyoutaku, honba, oppSeat, dealer, e);
        return { nextPts: np, settled: settleState(np, prevPt, cfg) };
      }, beatsMe);

      var oppDirectMe = findMinScore(oppRonCat, function (e) {
        var np = applyRon(base.pts, base.kyoutaku, honba, oppSeat, me, e.total);
        return { nextPts: np, settled: settleState(np, prevPt, cfg) };
      }, beatsMe);

      var oppSideRons = [];
      for (var s = 0; s < 4; s++) {
        if (s === oppSeat || s === me) continue;
        (function (loser) {
          var r = findMinScore(oppRonCat, function (e) {
            var np = applyRon(base.pts, base.kyoutaku, honba, oppSeat, loser, e.total);
            return { nextPts: np, settled: settleState(np, prevPt, cfg) };
          }, beatsMe);
          oppSideRons.push({ loser: loser, hit: r });
        })(s);
      }

      var oppDraws = analyzeDraw(base.pts, prevPt, cfg, oppSeat, dealer, mode, beatsMe)
        .filter(function (d) { return d.actorTenpai && !(d.mask & (1 << me)) && d.cnt > 0 && d.cnt < 4; });

      defenses.push({
        oppSeat: oppSeat,
        oppPlace: oppPlace,
        tsumo: oppTsumo,
        directMe: oppDirectMe,
        sideRons: oppSideRons,
        drawThreat: oppDraws.length > 0,
        drawSamples: oppDraws.slice(0, 2)
      });
    }

    var rawSum = input.pts.reduce(function (s, v) { return s + (Math.round(Number(v) || 0)); }, 0) + (Math.round(Number(input.kyoutaku) || 0)) * 1000;
    var expectedSum = (Number(cfg.initialPoints) || 25000) * 4;

    return {
      mode: mode,
      round: roundObj,
      dealer: dealer,
      me: me,
      myPlace: myPlace,
      honba: honba,
      base: base,
      current: current,
      orderList: orderList,
      attacks: attacks,
      closeGameGoal: closeGameGoal,
      defenses: defenses,
      sumCheck: { actual: rawSum, expected: expectedSum, diff: rawSum - expectedSum, ok: rawSum === expectedSum }
    };
  }

  var ENGINE = {
    WINDS: WINDS, ROUNDS: ROUNDS, PRESETS: PRESETS,
    buildScoreCatalog: buildScoreCatalog,
    settleState: settleState,
    analyzeCondition: analyzeCondition
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ENGINE;
    return;
  }
  root.YLG_COND_ENGINE = ENGINE;

  // ===================== 浏览器 UI 渲染与交互 =====================
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };

  var uiState = {
    mode: 'game', // 'game' | 'total'
    preset: 'pingjiang',
    round: 'S4',
    me: 1, // 默认南家
    honba: 1,
    kyoutaku: 1,
    names: ['东家', '南家', '西家', '北家'],
    pts: [29200, 21100, 25300, 23400],
    prevPt: [0, 0, 0, 0],
    riichiFlags: [false, false, false, false],
    cfg: Object.assign({}, PRESETS.pingjiang, { rankBonus: PRESETS.pingjiang.rankBonus.slice() }),
    rulesOpen: false
  };

  function seatLabel(seat) {
    var nm = (uiState.names[seat] || '').trim();
    var w = WINDS[seat] + '家';
    return nm && nm !== w ? (WINDS[seat] + '·' + nm) : w;
  }

  function formatHit(hitObj, isTsumo, winnerSeat, res) {
    if (!hitObj || !hitObj.main) return '<span class="cond-impossible">双倍役满内无法达成</span>';
    var e = hitObj.main.entry;
    var s = hitObj.main.settled;
    var meAfter = s.seats[winnerSeat];
    var sub = isTsumo ? e.payText : e.payText;
    var rare = hitObj.rareAlt ? '<span class="cond-rare">（高符最低：' + esc(hitObj.rareAlt.entry.label) + ' ' + esc(hitObj.rareAlt.entry.payText) + '）</span>' : '';
    var afterStr = '和后 ' + fmtInt(meAfter.pts) + ' 点' + (res.mode === 'total' ? (' / 总 ' + fmtPt(meAfter.totalPt) + ' pt') : '');
    var westBadge = (res.cfg && res.cfg.westEntryLine > 0 && !s.endsWithoutWest) ? ' <span class="c-badge warn">触发西入</span>' : '';
    return '<div class="cond-hit-main"><b>' + esc(e.label) + '</b> <span class="cond-pay">' + esc(sub) + '</span>' + westBadge + '</div>' +
      '<div class="cond-hit-sub">' + esc(afterStr) + (e.alt ? ' · 同分：' + esc(e.alt) : '') + rare + '</div>';
  }

  function renderAttackCard(atk, res) {
    var targetTxt = atk.targetSeat != null ? ('超越 ' + seatLabel(atk.targetSeat)) : '';
    var westLine = Number(uiState.cfg.westEntryLine) || 0;
    var needTwoTiers = westLine > 0 && atk.targetPlace === 1 && atk.tsumo.any && atk.tsumo.end &&
      atk.tsumo.any.main.entry.total !== atk.tsumo.end.main.entry.total;

    var tsumoHtml = '';
    if (!atk.tsumo.any) {
      tsumoHtml = '<span class="cond-impossible">双倍役满内无法达成</span>';
    } else if (needTwoTiers) {
      tsumoHtml = '<div class="cond-tier-row"><span class="c-badge warn">仅反超（西入）</span>' + formatHit(atk.tsumo.any, true, res.me, res) + '</div>' +
        '<div class="cond-tier-row"><span class="c-badge ok">直接终局（≥' + fmtInt(westLine) + '）</span>' + formatHit(atk.tsumo.end, true, res.me, res) + '</div>';
    } else {
      tsumoHtml = formatHit(atk.tsumo.end || atk.tsumo.any, true, res.me, res);
    }

    // 组织荣和条件：直击目标家放第一位，其余旁家若条件完全一致则合并
    var direct = atk.rons.filter(function (r) { return r.isDirectTarget; })[0];
    var sides = atk.rons.filter(function (r) { return !r.isDirectTarget; });

    function ronBlock(r) {
      var anyH = r.any, endH = r.end;
      var two = westLine > 0 && atk.targetPlace === 1 && anyH && endH && anyH.main.entry.total !== endH.main.entry.total;
      if (!anyH) return '<span class="cond-impossible">双倍役满内无法达成</span>';
      if (two) {
        return '<div class="cond-tier-row"><span class="c-badge warn">仅反超（西入）</span>' + formatHit(anyH, false, res.me, res) + '</div>' +
          '<div class="cond-tier-row"><span class="c-badge ok">直接终局（≥' + fmtInt(westLine) + '）</span>' + formatHit(endH, false, res.me, res) + '</div>';
      }
      return formatHit(endH || anyH, false, res.me, res);
    }

    var ronRows = '';
    if (direct) {
      ronRows += '<div class="cond-path"><div class="cond-path-name"><span class="c-dot direct"></span>直击 ' + esc(seatLabel(direct.loser)) + '</div><div class="cond-path-val">' + ronBlock(direct) + '</div></div>';
    }
    var canMergeSides = sides.length >= 2 && sides.every(function (sr) {
      var sameAny = (sr.any && sides[0].any && sr.any.main.entry.total === sides[0].any.main.entry.total) || (!sr.any && !sides[0].any);
      var sameEnd = (sr.end && sides[0].end && sr.end.main.entry.total === sides[0].end.main.entry.total) || (!sr.end && !sides[0].end);
      return sameAny && sameEnd;
    });
    if (canMergeSides) {
      var sideLabel = sides.length === 3 ? '荣和任意家' : '旁家放铳';
      ronRows += '<div class="cond-path"><div class="cond-path-name"><span class="c-dot side"></span>' + sideLabel + '（' + sides.map(function (sr) { return esc(seatLabel(sr.loser)); }).join(' / ') + '）</div><div class="cond-path-val">' + ronBlock(sides[0]) + '</div></div>';
    } else {
      sides.forEach(function (sr) {
        ronRows += '<div class="cond-path"><div class="cond-path-name"><span class="c-dot side"></span>荣和 ' + esc(seatLabel(sr.loser)) + '</div><div class="cond-path-val">' + ronBlock(sr) + '</div></div>';
      });
    }

    // 流局听牌
    var drawHtml = '';
    if (atk.draw.possible) {
      var ex = atk.draw.examples[0] || atk.draw.oneTenpai;
      var desc = '';
      if (ex) {
        var names = ex.tenpai.map(seatLabel).join('、');
        desc = '例：' + ex.cnt + '人听牌（' + names + '）→ 我方 ' + fmtInt(ex.settled.seats[res.me].pts) + ' 点' +
          (res.mode === 'total' ? (' / 总 ' + fmtPt(ex.settled.seats[res.me].totalPt) + ' pt') : '') +
          (ex.dealerTenpai ? '（亲家听牌连庄）' : '');
      }
      drawHtml = '<div class="cond-hit-main"><b class="ok-txt">可行</b> <span class="cond-pay">我听牌且对手不听牌时可达成</span></div>' + (desc ? '<div class="cond-hit-sub">' + esc(desc) + '</div>' : '');
    } else {
      drawHtml = '<span class="cond-impossible">单靠流局罚符无法达成</span>';
    }

    return '<article class="cond-card">' +
      '<div class="cond-card-head"><div><span class="cond-goal-badge p' + atk.targetPlace + '">' + esc(atk.label) + '</span>' +
      (targetTxt ? '<span class="cond-target-note">' + esc(targetTxt) + '</span>' : '') + '</div>' +
      '<span class="cond-role-tag">' + (res.me === res.dealer ? '亲家打点' : '子家打点') + '</span></div>' +
      '<div class="cond-paths">' +
        '<div class="cond-path"><div class="cond-path-name"><span class="c-dot tsumo"></span>自摸</div><div class="cond-path-val">' + tsumoHtml + '</div></div>' +
        ronRows +
        '<div class="cond-path"><div class="cond-path-name"><span class="c-dot draw"></span>流局听牌</div><div class="cond-path-val">' + drawHtml + '</div></div>' +
      '</div></article>';
  }

  function renderDefenseCard(def, res) {
    var opp = def.oppSeat;
    var diffTxt = res.mode === 'total'
      ? ('落后 ' + fmtPt(res.current.seats[res.me].totalPt - res.current.seats[opp].totalPt) + ' pt')
      : ('落后 ' + fmtInt(res.current.seats[res.me].pts - res.current.seats[opp].pts) + ' 点');

    function miniHit(h) {
      if (!h || !h.main) return '<span class="cond-safe">基本安全（双倍役满难翻）</span>';
      return '<b>' + esc(h.main.entry.label) + '</b> <span class="cond-pay">' + esc(h.main.entry.payText) + '</span>';
    }

    var sideHtml = '';
    var s0 = def.sideRons[0], s1 = def.sideRons[1];
    var same = s0 && s1 && ((s0.hit && s1.hit && s0.hit.main.entry.total === s1.hit.main.entry.total) || (!s0.hit && !s1.hit));
    if (same) {
      sideHtml = '<div class="def-row"><span>荣和旁家（' + esc(seatLabel(s0.loser)) + '/' + esc(seatLabel(s1.loser)) + '）</span><div>' + miniHit(s0.hit) + '</div></div>';
    } else {
      def.sideRons.forEach(function (sr) {
        sideHtml += '<div class="def-row"><span>荣和 ' + esc(seatLabel(sr.loser)) + '</span><div>' + miniHit(sr.hit) + '</div></div>';
      });
    }

    return '<article class="def-card">' +
      '<div class="def-head"><div><span class="me-wind ' + WIND_CLS[opp] + '">' + WINDS[opp] + '</span><b>' + esc(seatLabel(opp)) + '</b> <span class="def-place">当前 ' + def.oppPlace + ' 位</span>' + (opp === res.dealer ? ' <span class="c-badge dealer">亲家</span>' : '') + '</div><span class="def-diff">' + esc(diffTxt) + '</span></div>' +
      '<div class="def-rows">' +
        '<div class="def-row"><span>自摸反超</span><div>' + miniHit(def.tsumo) + '</div></div>' +
        '<div class="def-row danger"><span>直击我（放铳给 TA）</span><div>' + miniHit(def.directMe) + '</div></div>' +
        sideHtml +
        '<div class="def-row"><span>流局听牌（TA 听我不听）</span><div>' + (def.drawThreat ? '<b class="warn-txt">会被反超（注意保听）</b>' : '<span class="cond-safe">安全（流局无法反超）</span>') + '</div></div>' +
      '</div></article>';
  }

  function renderAll() {
    var res = analyzeCondition({
      mode: uiState.mode,
      round: uiState.round,
      me: uiState.me,
      honba: uiState.honba,
      kyoutaku: uiState.kyoutaku,
      pts: uiState.pts,
      prevPt: uiState.prevPt,
      riichiFlags: uiState.riichiFlags,
      cfg: uiState.cfg
    });
    res.cfg = uiState.cfg;

    // 同步模式按钮与总PT列显示
    $$('[data-mode]').forEach(function (b) { b.classList.toggle('active', b.dataset.mode === uiState.mode); });
    $$('[data-preset]').forEach(function (b) { b.classList.toggle('active', b.dataset.preset === uiState.preset); });
    var shell = $('#condApp');
    if (shell) shell.classList.toggle('mode-total', uiState.mode === 'total');

    // 本场与供托显示
    var hEl = $('#honbaVal'), kEl = $('#kyoutakuVal');
    if (hEl) hEl.textContent = String(uiState.honba);
    if (kEl) kEl.textContent = String(uiState.kyoutaku);

    // 点数合计校验条
    var sumEl = $('#sumBar');
    if (sumEl) {
      var sc = res.sumCheck;
      sumEl.className = 'sum-bar' + (sc.ok ? ' ok' : ' warn');
      sumEl.innerHTML = '<span>四家点数 + 供托合计：<b>' + fmtInt(sc.actual) + '</b> / ' + fmtInt(sc.expected) + (sc.ok ? ' ✓' : ('（差 ' + (sc.diff > 0 ? '+' : '') + fmtInt(sc.diff) + '）')) + '</span>' +
        (!sc.ok ? '<button type="button" class="sum-fix-btn" data-action="autofill-diff">自动补齐到选中家</button>' : '');
    }

    // 渲染四家当前状态徽章与投影总 PT
    for (var s = 0; s < 4; s++) {
      var info = res.current.seats[s];
      var row = document.querySelector('.seat-row[data-seat="' + s + '"]');
      if (!row) continue;
      row.classList.toggle('is-me', s === uiState.me);
      row.classList.toggle('is-dealer', s === res.dealer);
      var meBtn = row.querySelector('[data-action="set-me"]');
      if (meBtn) { meBtn.classList.toggle('active', s === uiState.me); meBtn.textContent = s === uiState.me ? '我方视角' : '设为我方'; }
      var dealerTag = row.querySelector('.dealer-pill');
      if (dealerTag) dealerTag.hidden = s !== res.dealer;
      var rkEl = row.querySelector('.seat-rank-pill');
      if (rkEl) {
        var pl = uiState.mode === 'total' ? info.totalPlace : info.gamePlace;
        rkEl.className = 'seat-rank-pill p' + pl;
        rkEl.textContent = (uiState.mode === 'total' ? '总' : '') + pl + '位';
      }
      var ptEl = row.querySelector('.seat-proj-pt');
      if (ptEl) {
        ptEl.innerHTML = uiState.mode === 'total'
          ? ('本局 ' + fmtPt(info.gamePt) + ' → <b>总 ' + fmtPt(info.totalPt) + ' pt</b>')
          : ('本局投影 <b>' + fmtPt(info.gamePt) + ' pt</b>');
      }
      var rBtn = row.querySelector('[data-action="toggle-riichi"]');
      if (rBtn) {
        rBtn.classList.toggle('on', !!uiState.riichiFlags[s]);
        rBtn.setAttribute('aria-pressed', uiState.riichiFlags[s] ? 'true' : 'false');
      }
    }

    // 渲染顶部态势总览条
    var overview = $('#statusBanner');
    if (overview) {
      var mySeatInfo = res.current.seats[res.me];
      var placeText = (uiState.mode === 'total' ? '当前总排名 ' : '当前本局 ') + '<b>' + res.myPlace + ' 位</b>';
      var roleText = res.me === res.dealer ? '亲家（连庄权）' : '子家';
      var westInfo = uiState.cfg.westEntryLine > 0
        ? (res.current.endsWithoutWest ? ('最高分 ' + fmtInt(res.current.maxPts) + ' ≥ ' + fmtInt(uiState.cfg.westEntryLine) + '（不西入）') : ('最高分 ' + fmtInt(res.current.maxPts) + ' < ' + fmtInt(uiState.cfg.westEntryLine) + '（当前将西入）'))
        : '无西入线';
      overview.innerHTML = '<div class="sb-main"><span class="me-wind ' + WIND_CLS[res.me] + '">' + WINDS[res.me] + '</span><div><div class="sb-title">' + esc(seatLabel(res.me)) + ' · ' + placeText + ' · ' + roleText + '</div>' +
        '<div class="sb-sub">' + esc(res.round.label) + ' · ' + res.honba + ' 本场 · 场上有效供托 ' + res.base.kyoutaku + ' 根（' + fmtInt(res.base.kyoutaku * 1000) + ' 点）· ' + westInfo + '</div></div></div>' +
        '<div class="sb-pts">' + fmtInt(mySeatInfo.pts) + ' <small>点</small>' + (uiState.mode === 'total' ? ('<div class="sb-tpt">投影总 ' + fmtPt(mySeatInfo.totalPt) + ' pt</div>') : '') + '</div>';
    }

    // 渲染进攻目标区
    var atkBox = $('#attackResults');
    if (atkBox) {
      var cards = [];
      if (res.closeGameGoal) cards.push(renderAttackCard(res.closeGameGoal, res));
      res.attacks.forEach(function (a) { cards.push(renderAttackCard(a, res)); });
      if (cards.length) {
        atkBox.innerHTML = '<div class="res-sec-head"><h2>进攻逆转条件</h2><span>' + (res.myPlace === 4 ? '尾位全目标：逆三避四 / 逆二 / 逆一' : (res.myPlace === 3 ? '三位目标：逆二 / 逆一' : (res.myPlace === 2 ? '二位目标：逆一' : '一位直接终局条件'))) + '</span></div><div class="cond-grid">' + cards.join('') + '</div>';
      } else {
        atkBox.innerHTML = '<div class="res-sec-head"><h2>当前已居 1 位且满足终局条件</h2><span>无需额外进攻，重点查看下方防守预警</span></div>';
      }
    }

    // 渲染防守预警区
    var defBox = $('#defenseResults');
    if (defBox) {
      if (res.defenses.length) {
        defBox.innerHTML = '<div class="res-sec-head"><h2>防守预警（谁能反超我）</h2><span>列出排在我身后的每位对手反超所需的最低打点</span></div><div class="def-grid">' +
          res.defenses.map(function (d) { return renderDefenseCard(d, res); }).join('') + '</div>';
      } else {
        defBox.innerHTML = '';
      }
    }
  }

  function syncRuleInputs() {
    var c = uiState.cfg;
    var set = function (id, v) { var el = $(id); if (el) el.value = v; };
    set('#cfgInitial', c.initialPoints);
    set('#cfgReturn', c.returnPoints);
    set('#cfgTopAward', c.topAward);
    set('#cfgUma1', c.rankBonus[0]);
    set('#cfgUma2', c.rankBonus[1]);
    set('#cfgUma3', c.rankBonus[2]);
    set('#cfgUma4', c.rankBonus[3]);
    set('#cfgWestLine', c.westEntryLine);
    var kir = $('#cfgKiriage'); if (kir) kir.checked = !!c.kiriage;
    var tie = $('#cfgTieRule'); if (tie) tie.value = c.tieRule || 'seat';
  }

  function syncSeatInputs() {
    for (var s = 0; s < 4; s++) {
      var nm = document.querySelector('.seat-name-input[data-seat="' + s + '"]');
      var pt = document.querySelector('.seat-pts-input[data-seat="' + s + '"]');
      var pr = document.querySelector('.seat-prev-input[data-seat="' + s + '"]');
      if (nm) nm.value = uiState.names[s];
      if (pt) pt.value = uiState.pts[s];
      if (pr) pr.value = uiState.prevPt[s];
    }
  }

  function buildSeatRows() {
    var wrap = $('#seatInputs');
    if (!wrap) return;
    wrap.innerHTML = [0, 1, 2, 3].map(function (s) {
      return '<div class="seat-row" data-seat="' + s + '">' +
        '<div class="seat-row-top">' +
          '<div class="seat-who"><span class="me-wind ' + WIND_CLS[s] + '">' + WINDS[s] + '</span>' +
            '<input type="text" class="seat-name-input" data-seat="' + s + '" maxlength="16" value="' + esc(uiState.names[s]) + '" aria-label="' + WINDS[s] + '家名称">' +
            '<span class="dealer-pill" hidden>亲家</span>' +
          '</div>' +
          '<div class="seat-badges">' +
            '<span class="seat-rank-pill">—</span>' +
            '<button type="button" class="seat-me-btn" data-action="set-me" data-seat="' + s + '">设为我方</button>' +
          '</div>' +
        '</div>' +
        '<div class="seat-row-fields">' +
          '<label class="f-box"><span>当前点数</span><input type="number" step="100" inputmode="numeric" class="seat-pts-input" data-seat="' + s + '" value="' + uiState.pts[s] + '"></label>' +
          '<label class="f-box prev-pt-box"><span>赛前总 PT</span><input type="number" step="0.1" inputmode="decimal" class="seat-prev-input" data-seat="' + s + '" value="' + uiState.prevPt[s] + '"></label>' +
          '<button type="button" class="riichi-btn" data-action="toggle-riichi" data-seat="' + s + '" aria-pressed="false" title="模拟本局该家宣告立直（点数-1000，供托+1）">立直</button>' +
        '</div>' +
        '<div class="seat-proj-pt"></div>' +
      '</div>';
    }).join('');
  }

  function bindEvents() {
    document.addEventListener('click', function (e) {
      var modeBtn = e.target.closest('[data-mode]');
      if (modeBtn) {
        uiState.mode = modeBtn.dataset.mode;
        renderAll();
        return;
      }
      var presetBtn = e.target.closest('[data-preset]');
      if (presetBtn) {
        var key = presetBtn.dataset.preset;
        if (PRESETS[key]) {
          uiState.preset = key;
          uiState.cfg = Object.assign({}, PRESETS[key], { rankBonus: PRESETS[key].rankBonus.slice() });
          syncRuleInputs();
          renderAll();
        }
        return;
      }
      var act = e.target.closest('[data-action]');
      if (!act) return;
      var a = act.dataset.action;
      if (a === 'set-me') { uiState.me = Number(act.dataset.seat); renderAll(); return; }
      if (a === 'toggle-riichi') {
        var s = Number(act.dataset.seat);
        uiState.riichiFlags[s] = !uiState.riichiFlags[s];
        renderAll();
        return;
      }
      if (a === 'honba-dec') { uiState.honba = Math.max(0, uiState.honba - 1); renderAll(); return; }
      if (a === 'honba-inc') { uiState.honba = Math.min(20, uiState.honba + 1); renderAll(); return; }
      if (a === 'kyoutaku-dec') { uiState.kyoutaku = Math.max(0, uiState.kyoutaku - 1); renderAll(); return; }
      if (a === 'kyoutaku-inc') { uiState.kyoutaku = Math.min(20, uiState.kyoutaku + 1); renderAll(); return; }
      if (a === 'autofill-diff') {
        var expected = (Number(uiState.cfg.initialPoints) || 25000) * 4;
        var curSum = uiState.pts.reduce(function (acc, v) { return acc + (Math.round(Number(v) || 0)); }, 0) + uiState.kyoutaku * 1000;
        uiState.pts[uiState.me] += (expected - curSum);
        syncSeatInputs();
        renderAll();
        return;
      }
      if (a === 'reset-demo') {
        uiState.round = 'S4'; uiState.me = 1; uiState.honba = 1; uiState.kyoutaku = 1;
        uiState.pts = [29200, 21100, 25300, 23400];
        uiState.prevPt = uiState.mode === 'total' ? [45.0, -18.5, 22.0, -48.5] : [0, 0, 0, 0];
        uiState.riichiFlags = [false, false, false, false];
        var rs = $('#roundSelect'); if (rs) rs.value = 'S4';
        syncSeatInputs();
        renderAll();
        return;
      }
      if (a === 'reset-equal') {
        var init = Number(uiState.cfg.initialPoints) || 25000;
        uiState.honba = 0; uiState.kyoutaku = 0;
        uiState.pts = [init, init, init, init];
        uiState.prevPt = [0, 0, 0, 0];
        uiState.riichiFlags = [false, false, false, false];
        syncSeatInputs();
        renderAll();
        return;
      }
      if (a === 'toggle-theme') {
        var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        try { localStorage.setItem('__ylg_local__theme', next); } catch (err) {}
        var tBtn = $('#themeBtn'); if (tBtn) tBtn.textContent = next === 'dark' ? '白天' : '夜间';
        return;
      }
    });

    document.addEventListener('input', function (e) {
      var t = e.target;
      if (!t) return;
      if (t.classList.contains('seat-name-input')) {
        uiState.names[Number(t.dataset.seat)] = t.value;
        renderAll();
      } else if (t.classList.contains('seat-pts-input')) {
        var v = Number(t.value);
        uiState.pts[Number(t.dataset.seat)] = isFinite(v) ? Math.round(v) : 0;
        renderAll();
      } else if (t.classList.contains('seat-prev-input')) {
        var pv = Number(t.value);
        uiState.prevPt[Number(t.dataset.seat)] = isFinite(pv) ? pv : 0;
        renderAll();
      } else if (t.closest && t.closest('#rulePanel')) {
        uiState.preset = 'custom';
        uiState.cfg.initialPoints = Number($('#cfgInitial').value) || 25000;
        uiState.cfg.returnPoints = Number($('#cfgReturn').value) || 30000;
        uiState.cfg.topAward = Number($('#cfgTopAward').value) || 0;
        uiState.cfg.rankBonus = [
          Number($('#cfgUma1').value) || 0,
          Number($('#cfgUma2').value) || 0,
          Number($('#cfgUma3').value) || 0,
          Number($('#cfgUma4').value) || 0
        ];
        uiState.cfg.westEntryLine = Math.max(0, Number($('#cfgWestLine').value) || 0);
        uiState.cfg.kiriage = !!$('#cfgKiriage').checked;
        uiState.cfg.tieRule = $('#cfgTieRule').value || 'seat';
        renderAll();
      }
    });

    // 百点快捷输入：失焦时如果输入绝对值在 1~999 之间且非 0，自动 ×100（如输入 211 → 21100）
    document.addEventListener('blur', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('seat-pts-input')) {
        var raw = Number(t.value);
        if (isFinite(raw) && raw !== 0 && Math.abs(raw) < 1000) {
          var scaled = Math.round(raw) * 100;
          t.value = scaled;
          uiState.pts[Number(t.dataset.seat)] = scaled;
          renderAll();
        }
      }
    }, true);

    var roundSel = $('#roundSelect');
    if (roundSel) {
      roundSel.addEventListener('change', function () {
        uiState.round = roundSel.value;
        renderAll();
      });
    }
  }

  function init() {
    if (typeof document === 'undefined') return;
    var tBtn = $('#themeBtn');
    if (tBtn) tBtn.textContent = document.documentElement.getAttribute('data-theme') === 'dark' ? '白天' : '夜间';
    buildSeatRows();
    syncRuleInputs();
    bindEvents();
    renderAll();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
