/* 1080P baseline (1920 CSS px) + proportional scaling on 4K / large viewports. */
(function () {
  var BASE = 1920;
  function apply() {
    var w = window.innerWidth || document.documentElement.clientWidth || BASE;
    var z = w > BASE ? Math.min(2.5, w / BASE) : 1;
    document.documentElement.style.zoom = Math.abs(z - 1) < 0.01 ? '' : z.toFixed(4);
    // 100vh 会随 CSS zoom 一起被放大；这里记录按缩放归一化后的可视高度，供需要“视口居中”的区块使用。
    var h = window.innerHeight || document.documentElement.clientHeight || 0;
    if (h > 0) document.documentElement.style.setProperty('--ylg-viewport-height', (h / z).toFixed(2) + 'px');
  }
  apply();
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', apply);
  document.addEventListener('DOMContentLoaded', apply);
  window.addEventListener('load', apply);
})();
