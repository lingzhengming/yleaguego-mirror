/* 公开只读镜像 · 静态数据加载层
 * 由 mirror/mirror-lib.js 生成到外网静态站点。
 * 数据来自 public-data.js 中的 window.__YLG_PUBLIC_SNAPSHOT__，不访问 /api/data，
 * 不建立 SSE，不发送任何写请求；只允许 __ylg_local__ 前缀的个人偏好写入原生 localStorage。
 */
(function () {
  'use strict';
  var LOCAL_PREFIX = '__ylg_local__';
  var cache = {};
  var revs = {};
  var nativeLS = null;
  try { nativeLS = window.localStorage; } catch (e) { nativeLS = null; }
  var localOnly = {};

  function isLocalKey(k) { return k.indexOf(LOCAL_PREFIX) === 0; }
  function localGet(k) {
    if (nativeLS) { try { return nativeLS.getItem(k); } catch (e) { /* ignore */ } }
    return Object.prototype.hasOwnProperty.call(localOnly, k) ? localOnly[k] : null;
  }
  function localSet(k, v) {
    if (nativeLS) { try { nativeLS.setItem(k, v); return; } catch (e) { /* ignore */ } }
    localOnly[k] = v;
  }
  function localRemove(k) {
    if (nativeLS) { try { nativeLS.removeItem(k); return; } catch (e) { /* ignore */ } }
    delete localOnly[k];
  }

  function absorb(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return;
    var data = snapshot.data && typeof snapshot.data === 'object' ? snapshot.data : {};
    Object.keys(data).forEach(function (k) { cache[k] = data[k]; });
    var rs = snapshot.revs && typeof snapshot.revs === 'object' ? snapshot.revs : {};
    Object.keys(rs).forEach(function (k) { revs[k] = rs[k]; });
  }

  var initial = window.__YLG_PUBLIC_SNAPSHOT__ || null;
  absorb(initial);

  var shim = {
    getItem: function (k) {
      k = String(k);
      if (isLocalKey(k)) return localGet(k);
      return Object.prototype.hasOwnProperty.call(cache, k) ? cache[k] : null;
    },
    setItem: function (k, v) {
      k = String(k); v = String(v);
      if (isLocalKey(k)) { localSet(k, v); return; }
      // 公开镜像是只读的：对数据键的写入一律忽略。
    },
    removeItem: function (k) {
      k = String(k);
      if (isLocalKey(k)) localRemove(k);
    },
    clear: function () {
      if (nativeLS) {
        try {
          var keys = [];
          for (var i = 0; i < nativeLS.length; i++) {
            var k = nativeLS.key(i);
            if (k && isLocalKey(k)) keys.push(k);
          }
          keys.forEach(function (k) { nativeLS.removeItem(k); });
        } catch (e) { /* ignore */ }
      }
      localOnly = {};
    },
    key: function (i) { return Object.keys(cache)[i] || null; },
    get length() { return Object.keys(cache).length; }
  };

  try {
    Object.defineProperty(window, 'localStorage', { value: shim, configurable: true, writable: true });
  } catch (e) {
    try { window.localStorage = shim; } catch (e2) { /* ignore */ }
  }

  window.__ylgDebug = {
    cache: cache,
    revs: revs,
    pending: new Map(),
    known: cache,
    get rev() { return initial && typeof initial.__rev === 'number' ? initial.__rev : 0; },
    id: 'public-mirror',
    readOnly: true
  };

  // 外网是静态页面，没有 SSE；用很轻量的版本检查接收新的静态数据。
  // 数据本身仍然由店内服务器在发生变动时事件驱动推送，这里只是在页面打开时发现新版本。
  var loadedRev = initial && typeof initial.__rev === 'number' ? initial.__rev : null;
  var pollMs = typeof window.__YLG_PUBLIC_POLL_MS__ === 'number' ? window.__YLG_PUBLIC_POLL_MS__ : 60000;
  var RELOAD_GUARD_KEY = '__ylg_public_reload_rev__';
  function checkForUpdate() {
    if (!pollMs || !window.fetch || document.visibilityState === 'hidden') return;
    fetch('public-data.json?_=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (obj) {
        if (!obj || typeof obj.__rev !== 'number') return;
        if (loadedRev !== null && obj.__rev !== loadedRev) {
          var targetRev = String(obj.__rev);
          try {
            if (window.sessionStorage && window.sessionStorage.getItem(RELOAD_GUARD_KEY) === targetRev) return;
            if (window.sessionStorage) window.sessionStorage.setItem(RELOAD_GUARD_KEY, targetRev);
          } catch (e) { /* ignore */ }
          location.reload();
        }
      })
      .catch(function () { /* 离线时忽略；页面仍然显示本地已加载的数据 */ });
  }
  if (pollMs && window.fetch) {
    setInterval(checkForUpdate, pollMs);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') checkForUpdate();
    });
  }
})();
