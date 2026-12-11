// 今日即時情報流：分類篩選、展開更多，以及依台灣時間動態標註「今日／昨日」新鮮度徽章（符合 CSP script-src 'self'）
// Live feed stream: topic filter, show-more pagination, and dynamic TODAY / YESTERDAY badges in Taiwan time (CSP-safe)
(function () {
  var STEP = 15;
  var nowTw = new Date(Date.now() + 8 * 3600000);
  var todayIso = nowTw.toISOString().slice(0, 10);
  var yesterdayIso = new Date(nowTw.getTime() - 86400000).toISOString().slice(0, 10);

  document.querySelectorAll('[data-live-feed]').forEach(function (sec) {
    var list = sec.querySelector('[data-live-list]');
    if (!list) return;
    var tabs = sec.querySelectorAll('.tab');
    var empty = sec.querySelector('[data-live-empty]');
    var moreBtn = sec.querySelector('[data-live-more]');
    var rows = Array.prototype.slice.call(list.querySelectorAll('.row'));

    // 動態標註「今日」與「昨日」徽章 / Tag TODAY and YESTERDAY badges dynamically
    rows.forEach(function (row) {
      var d = row.getAttribute('data-date') || '';
      var badge = row.querySelector('[data-fresh-badge]');
      if (!badge || !d) return;
      if (d >= todayIso) {
        badge.textContent = badge.getAttribute('data-today-label') || '今日';
        badge.setAttribute('data-fresh-kind', 'today');
        badge.hidden = false;
      } else if (d === yesterdayIso) {
        badge.textContent = badge.getAttribute('data-yesterday-label') || '昨日';
        badge.setAttribute('data-fresh-kind', 'yesterday');
        badge.hidden = false;
      }
    });

    var bucket = '';
    var limit = STEP;

    function apply() {
      var matched = 0;
      rows.forEach(function (row) {
        var listStr = ' ' + (row.getAttribute('data-buckets') || '') + ' ';
        var ok = !bucket || listStr.indexOf(' ' + bucket + ' ') !== -1;
        if (!ok) {
          row.hidden = true;
          return;
        }
        matched++;
        row.hidden = matched > limit;
      });
      if (empty) empty.hidden = matched > 0;
      if (moreBtn) moreBtn.hidden = matched <= limit;
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        bucket = tab.getAttribute('data-bucket') || '';
        limit = STEP;
        tabs.forEach(function (x) { x.setAttribute('aria-pressed', String(x === tab)); });
        apply();
      });
    });

    if (moreBtn) {
      moreBtn.addEventListener('click', function () {
        limit += STEP;
        apply();
      });
    }

    apply();
  });
})();
