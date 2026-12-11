// 本月大事記：月份切換、來源與分類篩選、排序切換與展開全部（獨立檔案，符合 CSP script-src 'self'）
// Monthly digest: month switcher, source/category filter, sort order toggle and show-all (CSP-safe)
(function () {
  document.querySelectorAll('[data-digest]').forEach(function (sec) {
    var list = sec.querySelector('[data-digest-list]');
    if (!list) return;
    var limit = Number(sec.getAttribute('data-limit') || '0');
    var monthBtns = sec.querySelectorAll('[data-digest-month]');
    var filterBtns = sec.querySelectorAll('[data-digest-filter]');
    var sortBtn = sec.querySelector('[data-digest-sort]');
    var empty = sec.querySelector('[data-digest-empty]');
    var moreBtn = sec.querySelector('[data-digest-more]');
    var rows = Array.prototype.slice.call(list.querySelectorAll('.d-row'));

    var activeMonth = '';
    monthBtns.forEach(function (b) {
      if (b.getAttribute('aria-pressed') === 'true') activeMonth = b.getAttribute('data-digest-month') || '';
    });
    var activeFilter = 'all';
    var sortDir = 'desc';
    var expanded = limit <= 0;
    var isEn = document.documentElement.lang === 'en';

    function sortRows() {
      rows.sort(function (a, b) {
        var da = a.getAttribute('data-date') || '';
        var db = b.getAttribute('data-date') || '';
        if (da !== db) return sortDir === 'desc' ? db.localeCompare(da) : da.localeCompare(db);
        return Number(a.getAttribute('data-idx')) - Number(b.getAttribute('data-idx'));
      });
      rows.forEach(function (r) { list.appendChild(r); });
    }

    function apply() {
      var matched = 0;
      rows.forEach(function (r) {
        var mOk = !activeMonth || r.getAttribute('data-month') === activeMonth;
        var kind = r.getAttribute('data-kind') || '';
        var cat = r.getAttribute('data-cat') || '';
        var major = r.getAttribute('data-major') === '1';
        var fOk =
          activeFilter === 'all' ||
          (activeFilter === 'timeline' && kind === 'timeline') ||
          (activeFilter === 'major' && major) ||
          cat === activeFilter;
        if (!mOk || !fOk) {
          r.hidden = true;
          return;
        }
        matched++;
        r.hidden = limit > 0 && !expanded && matched > limit;
      });
      if (empty) empty.hidden = matched > 0;
      if (moreBtn) {
        var rest = limit > 0 ? matched - limit : 0;
        if (!expanded && rest > 0) {
          moreBtn.hidden = false;
          moreBtn.textContent = isEn ? 'Show ' + rest + ' more' : '展開其餘 ' + rest + ' 筆';
        } else {
          moreBtn.hidden = true;
        }
      }
    }

    monthBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeMonth = btn.getAttribute('data-digest-month') || '';
        expanded = limit <= 0;
        monthBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === btn)); });
        apply();
      });
    });

    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeFilter = btn.getAttribute('data-digest-filter') || 'all';
        expanded = limit <= 0;
        filterBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === btn)); });
        apply();
      });
    });

    if (sortBtn) {
      sortBtn.addEventListener('click', function () {
        sortDir = sortDir === 'desc' ? 'asc' : 'desc';
        var lbl = sortBtn.getAttribute(sortDir === 'desc' ? 'data-label-desc' : 'data-label-asc') || '';
        sortBtn.textContent = lbl;
        sortBtn.title = lbl;
        sortRows();
        apply();
      });
    }

    if (moreBtn) {
      moreBtn.addEventListener('click', function () {
        expanded = true;
        apply();
      });
    }

    function openFromHash() {
      var id = location.hash.slice(1);
      if (!/^news-[\w-]+$/.test(id)) return;
      var target = document.getElementById(id);
      if (!target) return;
      var m = target.getAttribute('data-month') || '';
      if (m) {
        activeMonth = m;
        monthBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-digest-month') === m)); });
      }
      activeFilter = 'all';
      filterBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-digest-filter') === 'all')); });
      expanded = true;
      apply();
      target.scrollIntoView();
    }

    apply();
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
  });
})();
